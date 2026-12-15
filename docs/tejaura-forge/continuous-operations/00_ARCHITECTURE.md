# Continuous Operations — Architecture

**Status:** Proposed. No code or schema in this document is implemented.

---

## 1. Mission

TEJAURA must operate continuously across independent websites, products, and businesses
without losing owner sovereignty, product isolation, or truthful reporting.

The target is not "a chatbot with cron jobs". The target is a governed operating system that
can:

- answer an owner request quickly;
- keep scheduled and event-driven work moving without an open chat session;
- observe product health and business signals;
- propose and test improvements;
- require independent review before sensitive changes;
- record evidence, outcomes, and rollbacks.

## 2. Non-goals

- Autonomous production deployment.
- Autonomous public publishing without a specific owner grant.
- Autonomous payments, contracts, or financial commitments.
- Unrestricted browser, shell, filesystem, network, or personal-account access.
- A claim that an in-process timer is a durable distributed scheduler.
- A claim that the current deterministic agents are general reasoning agents.
- A claim that a sample-data prototype is an operating product.

## 3. Architectural invariants

1. **Owner sovereignty.** The human owner is the only L4 authority. Agents remain capped by
   their passport and by the system ceiling.
2. **No self-approval, no self-grant.** No agent may approve its own sensitive action, grant
   itself a permission, raise its autonomy, or modify the evaluator that judges it.
3. **One governance path.** Interactive, background, and self-improvement work all pass
   through policy, approval, audit, and RBAC. There is no fast path around governance.
4. **Default deny.** Unknown action, missing scope, missing approval, stale approval, wrong
   owner, wrong product, or audit failure denies the operation.
5. **Product isolation.** Product memory, context, objectives, tasks, incidents, and reports
   are product-scoped. Central operations sees aggregates unless an owner grant widens scope.
6. **Evidence before claim.** A model output is not evidence. A metric needs a source,
   timestamp, window, and definition. A change needs a before/after comparison.
7. **Durability before background work.** A task that must survive a closed browser must be
   persisted before acknowledgement. A task that must survive a host restart requires an
   always-on runtime, durable storage, and recovery.
8. **At-least-once execution, idempotent effects.** Leases and retries can repeat work.
   External effects must be idempotent or manually reconciled.
9. **Reversible by default.** Prefer feature flags, additive migrations, sandboxed changes,
   and rollback artifacts over irreversible operations.
10. **Truthful status.** Implemented, partial, proposed, blocked, and unverified are separate
    labels. A green UI does not prove a working backend.
11. **No hidden cost.** Model, worker, connector, and infrastructure cost is bounded,
    visible, and owner-approved where material.
12. **Modular monolith first.** One control plane, isolated worker processes, SQLite/WAL on
    one host, explicit extraction triggers. Do not distribute prematurely.

## 4. Three operating modes

| Mode | Primary goal | Trigger | Persistence | Autonomy ceiling |
|---|---|---|---|---|
| Interactive | Fast feedback for an owner request | Owner action | Task persisted before work; may be cancelled | Same passport; no implicit raise |
| Background | Continue scheduled or event-driven work | Schedule, event, approval resume, incident | Must survive browser close; host restart requires infrastructure | L0–L2 unattended; L3/L4 gated |
| Self-Improvement | Improve workflows safely | Failure, incident, metric, review, owner request | Durable proposal and evaluation records | Proposal L1/L2; apply L2 only if reversible; L3/L4 owner-gated |

Mode is a property of the task, not a separate queue implementation. The same durable task
record, policy evaluator, approval service, audit logger, model router, and sandbox are used.

## 5. Layered architecture

```mermaid
flowchart TB
  Owner[Human Owner] --> OCP[Owner Control Plane]
  OCP --> GOV[Governance Kernel<br/>identity • RBAC • policy • approvals • audit • secrets]
  OCP --> OPS[Operations Control]
  OPS --> PROD[Product Operations]
  OPS --> GROWTH[Business Growth Operations]
  OPS --> IMPROVE[Self-Improvement Engine]

  PROD --> REG[Product and Team Registry]
  PROD --> SCHED[Scheduling and Triggers]
  PROD --> MON[Monitoring and Incidents]
  PROD --> SUPPORT[Feedback and Support]
  PROD --> DEPLOY[Deployment and Publishing Gates]

  GROWTH --> SEO[Search and Content]
  GROWTH --> PERF[Performance and Conversion]
  GROWTH --> MARKET[Market and Competitor]
  GROWTH --> ANALYTICS[Analytics and Reporting]

  IMPROVE --> SIGNAL[Failure and Signal Analysis]
  IMPROVE --> EXP[Isolated Experiments]
  IMPROVE --> QA[Independent QA and Security]
  IMPROVE --> CHANGE[Change Application and Rollback]

  OPS --> EXEC[Execution Substrate]
  EXEC --> QUEUE[Durable Queue]
  EXEC --> WORKERS[Worker Pools]
  EXEC --> ROUTER[Model and Tool Routing]
  EXEC --> CACHE[Cache and Deduplication]
  EXEC --> CHECKPOINT[Checkpoints and Recovery]
  EXEC --> LOGS[Progress and Logs]

  GOV --> ALL[Every privileged operation]
  EXEC --> SANDBOX[Sandboxed Execution]
  EXEC --> CONNECTORS[Approved Connectors]
  CONNECTORS --> EVIDENCE[Evidence Ledger]
  EVIDENCE --> IMPROVE
```

## 6. Runtime topology

### 6.1 Single-host baseline

```mermaid
flowchart LR
  Browser[Owner browser / PWA] --> API[API process]
  API --> DB[(SQLite WAL<br/>persistent volume)]
  API --> AUDIT[(JSONL audit<br/>restricted storage)]
  API --> VAULT[(Encrypted vault)]
  API --> OUTBOX[(Durable outbox)]
  WORKER1[Worker process 1] --> DB
  WORKER2[Worker process N] --> DB
  WORKER1 --> SANDBOX[Docker sandbox]
  WORKER2 --> SANDBOX
  WORKER1 --> MODEL[Model runtime pool]
  WORKER2 --> MODEL
  SUP[Process supervisor] --> API
  SUP --> WORKER1
  SUP --> WORKER2
  WATCH[External watchdog] --> API
```

The API process and worker processes share a durable database on one host. The worker is not
started by a browser request. The process supervisor restarts crashed processes. The
external watchdog alerts when the host, API, worker, or database is unavailable.

### 6.2 Multi-host extraction

Move to a shared database and queue only when one or more extraction triggers are met:

- multiple hosts must execute work;
- SQLite write contention or database size exceeds the tested limit;
- model workers must scale independently of the API;
- audit or evidence needs independent storage;
- multi-tenant isolation is required;
- queue throughput exceeds the single-host budget.

Target shape: PostgreSQL with row-level locking or a durable queue service, object storage
for artifacts, a separate worker deployment, and a central scheduler. The domain contracts
must not change; only the storage and transport adapters.

## 7. Current versus target

| Capability | Current | Target | Status |
|---|---|---|---|
| Durable task queue | `tasks` + `execution_attempts` + leases | Queue classes, worker registry, dead-letter, checkpoints | **PARTIAL** |
| Background delegation | Manual `POST /api/stage46/queue/process` | Supervised background runner | **MISSING** |
| Schedules | Interval-only, owner-created | Cron/interval/timezone, product scope, missed-run policy | **PARTIAL** |
| Priority | Numeric priority, queue order | Priority classes, aging, reserved interactive capacity | **PARTIAL** |
| Model routing | Local capability/context/hardware routing | Task requirement routing plus budget and privacy constraints | **PARTIAL** |
| Tool routing | Sandbox policy only | Tool gateway with per-task grants | **MISSING** |
| Caching/dedupe | Idempotency key on task create | Content cache, result cache, event dedupe | **PARTIAL** |
| Retries/backoff | Per-task retry cap and exponential backoff | Error classification, jitter, retry budget, dead-letter | **PARTIAL** |
| Checkpoints | No task checkpoint table | Append-only checkpoint and resume | **MISSING** |
| Live progress | Task events | Progress stream, logs, retention | **PARTIAL** |
| Cross-process resource limits | In-memory model lifecycle | Durable resource leases | **MISSING** |
| Product operations | Sample UI and design docs | Product-scoped runtime and evidence | **DESIGN ONLY** |
| Growth operations | None | Read-only connectors, metrics, experiments | **MISSING** |
| Self-improvement | None | Proposal, evaluation, review, apply, rollback | **MISSING** |
| Owner pause | No global pause | Durable emergency pause | **MISSING** |

## 8. Architecture decisions to record before implementation

1. **ADR-CO-01: One task model.** Interactive, background, and self-improvement tasks share
   `tasks`; no parallel queue table with different status names.
2. **ADR-CO-02: One scheduler.** Schedules produce tasks through the same policy and
   idempotency path; they do not call handlers directly.
3. **ADR-CO-03: One worker protocol.** All workers claim via lease, heartbeat, checkpoint,
   and terminal completion. No handler writes terminal state directly.
4. **ADR-CO-04: Cross-process resource leases.** Model, sandbox, browser, and connector
   capacity is leased durably, not only limited in one process's memory.
5. **ADR-CO-05: Outbox events.** Event-triggered work is delivered through a transactional
   outbox with idempotent consumers.
6. **ADR-CO-06: Product context isolation.** Product memory and evidence are scoped by
   `product_id`; central aggregation is a separate read model.
7. **ADR-CO-07: Self-improvement separation.** Proposer, executor, evaluator, QA, security,
   and approver are separate roles; no role can approve itself.
8. **ADR-CO-08: Publishing grants.** Public publishing is owner-gated or covered by a
   time-bound, revocable grant with channel and content limits.
9. **ADR-CO-09: Persistent runtime.** Background work is hosted on an always-on runtime with
   durable storage and supervision; serverless request lifetimes and sleeping laptops are not
   continuous execution.
10. **ADR-CO-10: Migration registry.** Core 5–10, Product Operations 11–14, Continuous
    Operations 15–20. A single registry prevents collisions.

## 9. Failure philosophy

| Failure | Required behavior |
|---|---|
| Worker crash | Lease expires; task is recovered and retried if safe; checkpoint is used |
| Host stop | Work stops; on restart, leases recover and due schedules catch up by policy |
| Database unavailable | Fail closed; do not acknowledge a task as durable |
| Audit unavailable | Deny the privileged action |
| Approval unavailable or stale | Deny or wait; never self-approve |
| Model unavailable | Queue, narrow, or fail honestly; no paid fallback without approval |
| Connector unavailable | Mark data stale; do not fabricate a metric |
| External effect ambiguous | Stop automatic retry; require reconciliation or owner decision |
| Experiment regression | Roll back; record the result; do not hide it |
| Cross-product access attempt | Deny; audit; notify owner |
| Emergency pause | Stop claiming, cancel or checkpoint running work, pause schedules |

## 10. Related documents

- [01_OPERATING_MODES.md](01_OPERATING_MODES.md)
- [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
- [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md)
- [../core/01_CORE_MASTER_ARCHITECTURE.md](../core/01_CORE_MASTER_ARCHITECTURE.md)
- [../product-operations/00_ARCHITECTURE.md](../product-operations/00_ARCHITECTURE.md)
