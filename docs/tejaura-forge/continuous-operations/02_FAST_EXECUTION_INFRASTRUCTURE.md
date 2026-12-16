# Fast Execution Infrastructure

**Status:** Proposed. The current repository has a useful single-process foundation, but not
the full durable, cross-process execution substrate described here.

---

## 1. Existing foundation to reuse

| Need | Existing asset | Decision |
|---|---|---|
| Durable task record | `tasks` in `control-plane/db/migrations.ts` | Extend; do not create a parallel task table |
| Lifecycle events | `task_events` | Reuse for lifecycle; add high-volume progress logs separately |
| Lease and recovery | `execution_attempts` | Reuse and extend with heartbeat/worker metadata |
| Priority queue | `idx_tasks_queue` and `acquireNextTaskLease()` | Extend with queue classes and aging |
| Retries/backoff | `TaskOrchestrator.runWorkerTick()` | Extend with error classification and dead-letter |
| Schedules | `schedules` and `tickSchedules()` | Extend recurrence and missed-run policy |
| Delegation graph | `delegation_tasks`, `task_dependencies` proposal | Reuse for dependency-aware execution |
| Agent jobs | `agent_execution_jobs`, `agent_execution_logs` | Reuse for agent-specific attempts |
| Model routing | `ModelRouter`, `ModelLifecycleManager` | Extend requirements; add cross-process leases |
| Alerts | `execution_alerts` | Reuse and link to incidents |
| Policy/approval/audit | `core/policy`, `core/approvals`, `core/audit` | Reuse; no bypass |

**Do not create:** a second task status vocabulary, a second approval service, a second audit
log, a second model registry, or a second secret store.

## 2. Target execution path

```mermaid
sequenceDiagram
  participant Owner
  participant API
  participant DB
  participant Scheduler
  participant Worker
  participant Policy
  participant Router
  participant Handler
  participant Audit
  Owner->>API: request or schedule fires
  API->>DB: persist task + outbox event
  API-->>Owner: task id + progress stream
  Scheduler->>DB: claim due work
  Worker->>DB: acquire lease
  Worker->>Policy: evaluate action, scope, approval
  Policy-->>Worker: allow / require_approval / deny
  Worker->>Router: route model and tools
  Router-->>Worker: selected model/tool or unavailable
  Worker->>Handler: execute with timeout and signal
  Handler-->>DB: checkpoint + progress event
  Handler-->>Worker: result or error
  Worker->>DB: terminal state, release lease
  Worker->>Audit: outcome event
```

The API only accepts and reads work. It does not need to execute long tasks. Workers execute.
A worker crash is recoverable through leases. A host stop is not recoverable until the host
returns.

## 3. Durable task queue

### 3.1 Queue classes

| Class | Use | Default share |
|---|---|---|
| `interactive` | Owner is waiting | Reserved capacity; highest claim weight |
| `background` | Scheduled and event-driven work | Main capacity |
| `maintenance` | Cleanup, reports, low-risk upkeep | Lowest weight; aging prevents starvation |
| `experiment` | Self-improvement evaluations | Isolated pool; cannot starve product work |

Queue class is a scheduling hint, not a permission. Policy and approval still apply.

### 3.2 Claim query

The claim must be atomic and return exactly one task per worker slot:

```sql
-- Illustrative; exact SQL depends on the migration.
UPDATE tasks
SET status = 'running', updated_at = :now
WHERE id = (
  SELECT id FROM tasks
  WHERE status = 'queued'
    AND next_run_at <= :now
    AND (:paused = 0)
  ORDER BY
    queue_weight DESC,
    effective_priority DESC,
    next_run_at ASC,
    created_at ASC
  LIMIT 1
)
RETURNING *;
```

The real implementation uses the existing `acquireNextTaskLease()` transaction and
`execution_attempts` row. It must not use a read-then-write race.

### 3.3 Priority and aging

- `priority` remains 0–100 for compatibility.
- `queue_class` adds scheduling intent.
- `effective_priority` increases with waiting time to prevent starvation.
- Interactive work has reserved capacity; background work cannot consume every slot.
- A maximum high-priority share prevents priority inflation.
- Aging is computed at claim time and recorded in the attempt for audit.

### 3.4 Dead-letter

A task that exhausts retries or hits a non-retryable failure is marked `failed` in the
existing status set and recorded in `task_dead_letters` with reason, last attempt, and
recommended owner action. The task is not silently deleted. An owner can retry it.

## 4. Worker orchestration

### 4.1 Worker process model

- Worker processes are separate from the API process.
- Each worker has a stable `worker_id`, pool name, capabilities, max concurrency, and version.
- A process supervisor restarts crashed workers.
- A worker registers a heartbeat and drains on shutdown.
- A worker never writes a terminal task state without holding the lease.
- A worker checks the global pause before every claim.

### 4.2 Worker registry

Proposed `execution_workers`. This is not `managed_workers`, which is the model-worker
inventory. `execution_workers` tracks task-execution processes and their capacity.

```sql
CREATE TABLE execution_workers (
  worker_id TEXT PRIMARY KEY,
  pool_name TEXT NOT NULL,
  version TEXT NOT NULL,
  capabilities_json TEXT NOT NULL,
  max_concurrency INTEGER NOT NULL CHECK (max_concurrency >= 1),
  active_leases INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('starting','ready','draining','offline','degraded')),
  started_at TEXT NOT NULL,
  last_heartbeat_at TEXT NOT NULL,
  stopped_at TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);
```

The registry supports health, capacity, draining, and debugging. It does not replace leases.

### 4.3 Cross-process resource leases

`ModelLifecycleManager` limits are in memory. With two worker processes, each process could
believe it has capacity for the same GPU. Add durable `resource_leases` for:

- model runtime slots;
- sandbox slots;
- browser sessions;
- connector rate limits;
- publishing channel limits.

A lease has resource type, resource id, holder, capacity units, expiry, and heartbeat. The
claim fails closed if the resource cannot be leased. The existing in-process manager remains
as a fast local guard, not the sole authority.

## 5. Model and tool routing

### 5.1 Task requirements

A task declares:

- required capabilities (text, code, vision, embedding, tool use);
- minimum context length;
- latency class (interactive, standard, batch);
- privacy class (local-only, owner-approved remote);
- cost ceiling;
- required tool grants;
- product scope;
- approval state.

### 5.2 Routing rules

1. Policy must allow the model or tool action.
2. Local/self-hosted models are preferred.
3. A hosted provider is used only if the owner enabled it, the budget allows it, and the
   privacy class permits it.
4. No paid fallback is silent.
5. No model is used if compatibility is untested or unsupported.
6. A circuit breaker removes a failing model from selection.
7. The routing decision is recorded with rejected candidates and reason.
8. A tool is routed only through the tool gateway with an explicit grant.

### 5.3 Current limitation

The current `ModelRouter` selects local models only. It does not implement the AI
Connections provider registry, hosted routing, or tool gateway. Those remain design-only.

## 6. Caching and deduplication

### 6.1 Deduplication

- `Idempotency-Key` on task creation returns the existing task for the same key and body.
- Schedule slot keys are deterministic per schedule and slot.
- Event consumers deduplicate by `event_id + consumer_id`.
- Approval resume uses `approval_id + task_id`.
- A duplicate never creates a second external effect.

### 6.2 Cache

A cache entry has a key, source, value, created time, expiry, provenance, and product scope.

Cache may be used for:

- read-only research results;
- public page snapshots;
- model responses that are safe to reuse;
- connector data with a freshness label.

Cache may not be used for:

- secrets or credentials;
- approval decisions;
- policy decisions;
- product-private data across products;
- stale data presented as current.

### 6.3 Invalidation

Invalidate on source change, TTL expiry, explicit owner action, product pause, or connector
revocation. A cache hit must show its age and source. A stale hit is a warning, not a silent
success.

## 7. Timeouts, retries, backoff, recovery

### 7.1 Error classes

| Class | Retry? | Example |
|---|---|---|
| Transient infrastructure | Yes, with jitter | Worker restart, temporary DB lock |
| Model/runtime transient | Yes, bounded | Model timeout, runtime unavailable |
| Connector transient | Yes, bounded | 429/503 from an approved endpoint |
| Validation or policy | No | Missing scope, unknown action |
| Approval | No until owner decides | Pending or rejected approval |
| Non-idempotent external effect | No automatic retry | Payment, publish, deploy |
| Ambiguous external state | No automatic retry | Timeout after a side effect may have occurred |

### 7.2 Retry policy

- Per-task `max_retries`, bounded.
- Exponential backoff with jitter.
- Retry budget per product and per queue class.
- Deadline-aware: no retry that cannot finish before the deadline.
- Non-idempotent guard: if an external effect may have been dispatched, require manual
  reconciliation.
- Dead-letter after exhaustion; record the reason.

### 7.3 Recovery

- On startup, recover abandoned leases.
- Resume from the last valid checkpoint.
- Re-run only the steps after the checkpoint.
- If no checkpoint exists, restart the task from the beginning only if safe.
- Record every recovery attempt and outcome.

## 8. Checkpoints and resumability

### 8.1 Checkpoint record

```sql
CREATE TABLE task_checkpoints (
  checkpoint_id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  attempt_id TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  state_json TEXT NOT NULL,
  evidence_refs_json TEXT NOT NULL DEFAULT '[]',
  idempotency_key TEXT,
  checksum TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT,
  UNIQUE (task_id, sequence)
);
```

### 8.2 Rules

- A checkpoint is append-only.
- A checkpoint must be safe to replay.
- A checkpoint never contains a raw secret.
- A checkpoint records the step, inputs hash, outputs hash, and next step.
- A side-effecting step must record an idempotency key or external reference.
- A task resumes only from a checkpoint whose checksum validates.
- If the checkpoint is invalid, fail closed and require owner review.

## 9. Live progress and logs

### 9.1 Progress events

Use the existing `task_events` for lifecycle transitions. Add a separate high-volume
`task_logs` table for progress, tool output, and redacted error detail.

Progress events are:

- sequenced per task;
- redacted for secrets and PII;
- retained by policy;
- streamed to the owner UI;
- replayable after reconnect;
- not a substitute for terminal state.

### 9.2 Stream

- SSE or equivalent server-pushed stream.
- `Last-Event-ID` replay.
- A stream attach never starts execution.
- A stream attach on an idle task returns the current state and ends or waits, depending on
  the contract.
- A terminal event is written once.

This directly inherits the H1/H2 lesson: a read must not create work.

## 10. Resource-aware scaling

### 10.1 Signals

- queue depth by class;
- oldest queued age;
- claim latency;
- active leases by pool;
- worker heartbeat age;
- CPU, RAM, GPU, disk;
- model slot saturation;
- sandbox slot saturation;
- connector rate-limit state;
- failure rate and retry rate.

### 10.2 Scaling policy

- Scale workers only within the host's tested capacity.
- Reserve capacity for interactive work.
- Do not scale beyond model or sandbox capacity.
- A scale event is audited.
- Material cost increase requires owner approval.
- Scale down only after draining.
- Never auto-scale into a paid provider without approval.

## 11. Actual infrastructure required for persistence

Persistent background execution requires all of:

1. An always-on host or container platform with restart policy.
2. A persistent volume for SQLite, audit, artifacts, and backups.
3. A process supervisor for API and worker processes.
4. A durable database with WAL and tested backup/restore.
5. A separate worker process or pool, not only an in-request loop.
6. A scheduler or due-work poller that runs while no browser is open.
7. Health checks and an external watchdog.
8. Durable logs and evidence storage.
9. Secret management and network egress controls.
10. A tested recovery path for crash, restart, and lease expiry.

Without these, TEJAURA can run interactive requests, but it cannot truthfully claim
continuous background operation. See [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md).

## 12. Test requirements

- Atomic claim under concurrent workers.
- Priority ordering and aging.
- Interactive reserved capacity.
- Lease expiry and recovery.
- Cross-process resource lease conflict.
- Duplicate idempotency key.
- Retry classification, jitter, and deadline awareness.
- Checkpoint replay and checksum failure.
- Progress stream replay and terminal-once.
- Global pause stops claims.
- Worker drain and restart.
- No secret in logs, checkpoints, or progress events.

## 13. Related documents

- [01_OPERATING_MODES.md](01_OPERATING_MODES.md)
- [07_DATA_MODEL_AND_API.md](07_DATA_MODEL_AND_API.md)
- [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md)
- [10_TEST_STRATEGY_AND_ACCEPTANCE.md](10_TEST_STRATEGY_AND_ACCEPTANCE.md)
