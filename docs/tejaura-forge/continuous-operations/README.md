# TEJAURA Continuous Operations — Architecture Package

**Status:** Architecture and implementation design only. No runtime, migration, route, queue
runner, monitoring connector, publishing path, or self-improvement engine is implemented by
this package.

**Repository baseline inspected:** `control-panel-prototype` at `3c7c253`.

**Scope:** design the next phase after the product-operations prototype: continuous
multi-product operation, fast interactive execution, persistent background work, controlled
self-improvement, business growth operations, and owner governance.

---

## 1. What this package is

This package defines how TEJAURA moves from a product-building ecosystem with a
representative Operations UI into a continuously operating technology company.

It specifies:

- three operating modes: Interactive, Background, and Self-Improvement;
- durable execution infrastructure and the actual hosting required for persistence;
- continuous product operations across independent websites, products, and businesses;
- evidence-based growth operations;
- a self-improvement loop with independent verification and rollback;
- owner governance, approvals, audit, and emergency pause;
- a dependency map, phased plan, database/API changes, test strategy, and honest limits.

## 2. What this package is not

- It is not an implementation.
- It is not a claim that background work continues while the host or runtime is stopped.
- It is not a claim that any product is monitored, scheduled, deployed, published, or
  improved.
- It is not a replacement for the existing core architecture, product-operations package,
  AI Connections package, policy kernel, approval service, audit logger, model router, or
  Secret Vault.
- It is not a production-readiness approval.
- It does not authorise merge, deploy, publish, payment, credential changes, or destructive
  operations.

## 3. Current evidence snapshot

The design below is grounded in the repository at `3c7c253`. The most important facts are:

| Area | Current state | Status |
|---|---|---|
| Durable task table | `tasks`, `task_events`, `execution_attempts`, `schedules` exist in `control-plane/db/migrations.ts` versions 1–4 | **IMPLEMENTED** |
| Worker loop | `TaskOrchestrator.startWorkerLoop()` is started by `server.ts` inside the API process | **IMPLEMENTED, SINGLE-PROCESS** |
| Leases and recovery | `execution_attempts` has lease token, expiry, heartbeat, and abandoned-lease recovery | **IMPLEMENTED** |
| Priority and retries | Priority ordering, per-task timeout, retry cap, exponential backoff, non-idempotent retry guard | **IMPLEMENTED** |
| Schedules | Interval-only schedules; owner-created; no cron, timezone, product scope, or missed-run policy | **PARTIAL** |
| Delegation queue | `DelegationEngine.processQueue()` is called by `POST /api/stage46/queue/process`, not by a background loop | **MANUAL TRIGGER ONLY** |
| Agent execution jobs | Durable jobs, logs, cancellation, and recovery exist in `execution/agent-execution-engine.ts` | **IMPLEMENTED, NOT CONTINUOUSLY SCHEDULED** |
| Model routing | Local-model capability/context/hardware routing, queue, circuit breaker, no paid fallback | **IMPLEMENTED** |
| Model concurrency | `ModelLifecycleManager` limits are in memory per process | **SINGLE-PROCESS ONLY** |
| Policy, approvals, audit | Default-deny policy catalog, approval service, JSONL audit | **IMPLEMENTED WITH OPEN H1–H6 AND MEDIUM GAPS** |
| Product operations | Sample-data UI and design package only | **DESIGN / PROTOTYPE** |
| Monitoring, growth, publishing | No connectors or runtime paths | **NOT IMPLEMENTED** |
| Self-improvement | No failure-analysis, experiment, or change-application runtime | **NOT IMPLEMENTED** |
| Conversation/chat persistence | No implemented conversations/messages API or stream | **NOT IMPLEMENTED** |
| Migrations 5–10 | Phase 2.4 design only; `STAGE3_MIGRATIONS` currently stops at version 4 | **DESIGN ONLY** |

**Critical correction:** the repository does not currently contain migrations 5–10. Any
claim that conversations, idempotency tables, approval subject columns, canonical projects,
audit indexes, or backup metadata already exist is false until the migration and SQL paths
are implemented and tested.

## 4. Document map

| Document | Purpose |
|---|---|
| [00_ARCHITECTURE.md](00_ARCHITECTURE.md) | Invariants, layers, topology, current-vs-target, failure philosophy |
| [01_OPERATING_MODES.md](01_OPERATING_MODES.md) | Interactive, Background, and Self-Improvement mode contracts |
| [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md) | Durable queue, workers, priority, routing, caching, checkpoints, logs, scaling |
| [03_CONTINUOUS_PRODUCT_OPERATIONS.md](03_CONTINUOUS_PRODUCT_OPERATIONS.md) | Product teams, memory, schedules, monitoring, incidents, support, deployment |
| [04_SELF_IMPROVEMENT_ENGINE.md](04_SELF_IMPROVEMENT_ENGINE.md) | Detect, evidence, propose, isolate, compare, review, apply, record, roll back |
| [05_BUSINESS_GROWTH_OPERATIONS.md](05_BUSINESS_GROWTH_OPERATIONS.md) | SEO, performance, content, social, competitors, feedback, analytics |
| [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md) | Default deny, action matrix, approvals, audit, pause, rollback |
| [07_DATA_MODEL_AND_API.md](07_DATA_MODEL_AND_API.md) | Reuse map, migrations, tables, routes, events, errors |
| [08_DEPENDENCY_MAP_AND_PHASED_PLAN.md](08_DEPENDENCY_MAP_AND_PHASED_PLAN.md) | Dependency graph, CO-0 to CO-7, gates, design/integration/production split |
| [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md) | Actual persistent-execution infrastructure and non-claims |
| [10_TEST_STRATEGY_AND_ACCEPTANCE.md](10_TEST_STRATEGY_AND_ACCEPTANCE.md) | Unit, contract, integration, fault, security, load, and acceptance tests |
| [11_LIMITATIONS_AND_REVIEW_CHECKLIST.md](11_LIMITATIONS_AND_REVIEW_CHECKLIST.md) | Honest limits, unresolved findings, open owner decisions, review checklist |

## 5. Three operating modes at a glance

```mermaid
flowchart LR
  Owner[Owner request] --> I[Interactive Mode]
  Schedule[Schedule or event] --> B[Background Mode]
  Signal[Failure, incident, metric, review] --> S[Self-Improvement Mode]
  I --> Q[Durable task queue]
  B --> Q
  S --> Q
  Q --> W[Worker pool]
  W --> G[Policy • approval • audit]
  G --> R[Model and tool routing]
  R --> E[Sandbox / connectors / product surfaces]
  E --> V[Evidence and outcome record]
  V --> S
```

- **Interactive** prioritises latency and immediate feedback. It may use a fast path but
  still persists the task and still passes policy, approval, and audit.
- **Background** prioritises durability and throughput. It survives a closed browser, not a
  stopped host.
- **Self-Improvement** prioritises evidence and independent verification. It may propose
  changes automatically but may not approve or apply sensitive changes.

## 6. Hard non-claims

1. **Stopped runtime means stopped work.** No background task runs when the host, container,
   process supervisor, database, or worker pool is stopped. Persistent execution requires
   the infrastructure in [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md).
2. **No exactly-once external effects.** The design provides idempotency, leases, and
   reconciliation. It does not claim exactly-once delivery to external systems.
3. **No fabricated business results.** Traffic, revenue, growth, rankings, conversion, and
   campaign outcomes require a named source, timestamp, window, and evidence record.
4. **No agent self-approval or self-grant.** Sensitive changes require the human owner or an
   independent reviewer, never the requesting agent.
5. **No autonomous production deploy or public publishing.** These remain owner-gated unless
   a specific, time-bound, revocable pre-authorisation exists.
6. **No hidden autonomy increase.** New background work does not raise any agent's autonomy
   ceiling. The current configuration caps unattended autonomy at L2.
7. **No claim that H1–H6 are fixed.** They remain open and block dependent backend phases.

## 7. Migration numbering note

Phase 2.4 reserves migrations **5–10** for core persistence, idempotency, approvals, project
read model, audit index, and backup metadata. The Product Operations package originally
proposed 8–11; that numbering collides with the core block.

This package records the corrected order:

| Block | Numbers | Status |
|---|---|---|
| Core remediation and persistence | 5–10 | Design only; not in `STAGE3_MIGRATIONS` |
| Product Operations | 11–14 | Design only; renumbered from 8–11 |
| Continuous Operations | 15–20 | Proposed by this package |
| Future | 21+ | Requires a new migration registry entry |

No migration may be applied until the owner approves the schema and the H1–H6 gate is
closed for the dependent domain.

## 8. Review path

1. Read [00_ARCHITECTURE.md](00_ARCHITECTURE.md) and
   [01_OPERATING_MODES.md](01_OPERATING_MODES.md).
2. Read [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md) before
   approving any background capability.
3. Review [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md) and
   [11_LIMITATIONS_AND_REVIEW_CHECKLIST.md](11_LIMITATIONS_AND_REVIEW_CHECKLIST.md).
4. Approve, reject, or narrow the scope before any implementation phase starts.

The next action is an owner design review, not code.
