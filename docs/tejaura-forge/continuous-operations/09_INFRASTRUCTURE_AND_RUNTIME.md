# Infrastructure and Runtime

**Status:** Proposed. The current repository has a development server and an in-process
worker loop. It does not have a production-grade continuous runtime.

---

## 1. The hard truth

Background work continues only while an execution runtime is alive.

It does **not** continue when:

- the laptop sleeps or shuts down;
- the browser closes and the only runtime was a browser tab;
- the Vite dev server stops;
- the API process exits and no separate worker exists;
- the container is stopped or evicted;
- the database volume is unavailable;
- the worker pool has no capacity;
- the owner has paused the system.

A closed browser is not a stopped runtime. A stopped host is a stopped runtime. The design
must state which one is being claimed.

## 2. Current runtime reality

| Component | Current state | Consequence |
|---|---|---|
| API server | `server.ts` starts an Express app | Development process, not a supervised service |
| Worker loop | `bundle.orchestrator.startWorkerLoop(1500)` in the API process | Work stops if the API process stops |
| Delegation queue | Manual `POST /api/stage46/queue/process` | No continuous delegation |
| Database | SQLite file with WAL | Single-host; no multi-host failover |
| Audit | JSONL file | Append-only by convention, not tamper-proof |
| Secrets | AES-GCM vault + env | Provider/integration credentials not fully wired |
| Scheduler | In-process interval tick | No external scheduler; no timezone/cron |
| Process supervision | None in the repository | A crash may leave no worker |
| Backups | Management snapshot, not full disaster recovery | Restore is not proven |
| Observability | Logs and some alerts | No full metrics/tracing/alerting stack |
| Hosting | Local development/preview | Not an always-on service |

The current preview URL is a development preview. It is not a production execution host.

## 3. Minimum persistent-execution topology

```mermaid
flowchart TB
  Internet[Owner browser] --> TLS[TLS reverse proxy]
  TLS --> API[API process]
  API --> DB[(SQLite WAL<br/>persistent volume)]
  API --> AUDIT[(JSONL audit<br/>persistent volume)]
  API --> VAULT[(Encrypted vault)]
  API --> OUTBOX[(Outbox)]
  SUP[Process supervisor] --> API
  SUP --> W1[Worker 1]
  SUP --> W2[Worker 2]
  W1 --> DB
  W2 --> DB
  W1 --> SANDBOX[Docker sandbox]
  W2 --> SANDBOX
  W1 --> MODEL[Local model runtime]
  W2 --> MODEL
  WATCH[External watchdog] --> API
  WATCH --> W1
  WATCH --> W2
  BACKUP[Backup job] --> DB
  BACKUP --> STORE[(Off-host backup storage)]
```

### 3.1 Required components

1. **Always-on host or container service** with restart policy.
2. **Persistent volume** for SQLite, audit, artifacts, and backups.
3. **Process supervisor** (systemd, Docker restart policy, Kubernetes Deployment, or
   equivalent) for API and worker processes.
4. **Separate worker process** or pool.
5. **Durable scheduler** (internal due-work poller plus external watchdog, or an external
   scheduler).
6. **TLS reverse proxy** with secure cookies and origin checks.
7. **Backup job** that checkpoints WAL, copies the database, verifies integrity, encrypts the
   backup, and stores it off-host.
8. **Restore procedure** tested on a clean state directory.
9. **Health checks** for API, worker, database, disk, and model runtime.
10. **External watchdog** that alerts when the host or process is down.
11. **Secret management** with rotation and no secrets in the repository.
12. **Network egress allowlist** and connector-specific controls.
13. **Log and evidence storage** with retention and redaction.
14. **Owner access** with MFA/step-up for L4 and session revocation.

## 4. Single-host baseline

### 4.1 Host

- Linux VM or dedicated container host.
- 2–4 vCPU, 4–8 GB RAM minimum for the control plane; model runtime may need much more.
- Persistent SSD volume.
- Static or stable network identity.
- Timezone set explicitly; store UTC and render owner timezone.
- NTP/clock synchronization.

### 4.2 Processes

| Process | Responsibility | Restart |
|---|---|---|
| `api` | Auth, API, SSE, read models | Always |
| `worker` | Claim, execute, checkpoint, progress | Always |
| `scheduler` | Due schedules, missed-run handling | Always, or leader-elected |
| `model-runtime` | Local inference endpoint | Always if used |
| `backup` | Periodic backup and verification | Scheduled |
| `watchdog` | External health check | Always, outside the host if possible |

The API and worker may share a codebase but must be separately supervised. Do not rely on a
request to start background work.

### 4.3 Database

- SQLite WAL mode.
- `busy_timeout` set.
- Foreign keys enabled.
- One writer at a time; short transactions.
- Backup via SQLite online backup or checkpoint + copy.
- Integrity check after backup.
- Tested restore.
- Disk-space alert at 70% and 85%.

SQLite is acceptable for a single host and modest queue throughput. It is not a multi-host
queue. Move to PostgreSQL before horizontal scaling.

### 4.4 Worker concurrency

- One worker process per CPU-bound pool.
- Model concurrency bounded by GPU/RAM, not by CPU count.
- Sandbox concurrency bounded by Docker and disk.
- Interactive pool reserved.
- Background pool capped.
- Experiment pool isolated.
- A worker drains before shutdown.

## 5. Multi-host extraction

Extraction triggers:

- more than one host must execute work;
- SQLite lock contention or database size exceeds the tested limit;
- model workers need independent scaling;
- audit/evidence needs independent storage;
- multi-tenant isolation is required;
- queue throughput exceeds the single-host budget;
- disaster recovery requires automatic failover.

Target:

- PostgreSQL with row-level locking or `SKIP LOCKED` queue claims;
- object storage for artifacts and logs;
- separate API, scheduler, and worker deployments;
- distributed locks or a queue service;
- central metrics/tracing;
- managed secret store;
- tested failover and restore.

The domain model does not change. Only the storage and transport adapters change.

## 6. Scheduler

### 6.1 Requirements

- interval and calendar schedules;
- timezone and DST handling;
- per-product and per-team scope;
- missed-run policy (`skip`, `run_once`, `catch_up_bounded`);
- deterministic slot idempotency key;
- pause and resume;
- owner-visible next run and last result;
- no duplicate task for a slot.

### 6.2 Missed runs

If the host was stopped, a due schedule is not silently lost. The policy decides:

- `skip`: record the missed slot and move on;
- `run_once`: create one catch-up task;
- `catch_up_bounded`: create at most N catch-up tasks.

The choice is per schedule and is audited.

## 7. Backups and restore

### 7.1 Backup

- Checkpoint WAL.
- Copy database.
- Verify `PRAGMA integrity_check`.
- Hash the backup.
- Encrypt before off-host transfer.
- Record backup id, size, hash, encryption state, and verification.
- Do not store backups in a web-served directory.
- Do not include raw vault values.

### 7.2 Restore drill

1. Stop API and workers.
2. Restore database to a clean state directory.
3. Restore audit and artifacts.
4. Verify integrity and foreign keys.
5. Start API and one worker.
6. Confirm queue recovery and no duplicate external effect.
7. Record the drill result.

A backup that has never been restored is not a verified backup.

## 8. Observability

### 8.1 Metrics

- API latency and error rate;
- queue depth by class;
- oldest queued age;
- claim latency;
- worker heartbeat age;
- task success/failure/retry rate;
- checkpoint rate;
- model slot saturation;
- sandbox slot saturation;
- connector rate-limit state;
- database size and lock time;
- disk, CPU, RAM, GPU;
- audit write failures;
- pause state.

### 8.2 Logs

- structured;
- correlation id;
- task id;
- product id;
- redacted;
- retention policy;
- no secrets or PII.

### 8.3 Alerts

- API down;
- worker down;
- queue backlog;
- oldest queued age over threshold;
- database lock/timeout;
- disk over threshold;
- backup failure;
- restore drill overdue;
- audit failure;
- repeated task failure;
- connector stale;
- incident SEV1/SEV2;
- emergency pause.

## 9. Security infrastructure

- TLS everywhere.
- Secure, HttpOnly, SameSite cookies.
- CSRF header and origin/referer enforcement.
- Rate limits at the edge and API.
- MFA/step-up for L4.
- Secret vault with rotation.
- Network egress allowlist.
- SSRF protections for URL fetch.
- Sandbox isolation and non-root execution.
- Read-only root filesystem where possible.
- Resource limits.
- No secrets in environment dumps or logs.
- Audit append-only storage with restricted permissions.
- Owner-only emergency pause.

## 10. Cost and capacity

- Model runtime is the largest cost.
- Worker concurrency is bounded by hardware.
- Connector rate limits are explicit.
- Paid provider use requires owner approval and a budget.
- Scaling events are audited.
- A budget breach pauses the queue class, not the audit or pause controls.
- Do not auto-scale into a paid service.

## 11. Deployment and release

This document does not authorise deployment. A release requires:

- owner approval;
- migration backup;
- restore drill;
- security review;
- load/fault evidence;
- rollback plan;
- monitoring live;
- on-call/owner notification path.

A development preview URL is not a production deployment.

## 12. Runbooks to write before operation

- API down;
- worker down;
- database locked;
- disk full;
- backup failed;
- restore;
- queue backlog;
- stuck lease;
- model runtime down;
- connector revoked;
- incident escalation;
- emergency pause;
- rollback;
- secret rotation;
- host migration.

## 13. Honest limitations

- The repository has no production process supervisor.
- The repository has no external watchdog.
- The repository has no proven full backup/restore.
- The repository has no multi-host queue.
- The repository has no step-up MFA.
- The repository has no audit hash chain.
- The repository has no real connector or growth data.
- The preview server is not an always-on runtime.
- A stopped host stops all background work.

## 14. Related documents

- [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
- [08_DEPENDENCY_MAP_AND_PHASED_PLAN.md](08_DEPENDENCY_MAP_AND_PHASED_PLAN.md)
- [10_TEST_STRATEGY_AND_ACCEPTANCE.md](10_TEST_STRATEGY_AND_ACCEPTANCE.md)
