# TEJAURA FORGE — Data Model and Event Flows

**Status:** PROPOSED target data model. Existing Stage 4.6 tables are listed in
[EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md).

---

## 1. Modeling principles

- Every record has a stable ID, schema version, created/updated timestamps, and owner/project
  scope.
- State transitions are events; current state is a projection of the event log plus
  transactional tables.
- Idempotency keys are stored for commands with side effects.
- Sensitive payloads are redacted or referenced by artifact/hash, not duplicated in logs.
- Evidence and audit are append-only/versioned; corrections supersede, never overwrite.
- The database is the source of truth for control-plane state; the event log is the source
  of truth for what happened.

---

## 2. Entity overview

```mermaid
erDiagram
  OWNER ||--o{ PRODUCT : owns
  PRODUCT ||--o{ MISSION : has
  MISSION ||--o{ TASK : decomposes
  TASK ||--o{ TASK_ATTEMPT : attempts
  TASK ||--o{ TASK_EVENT : emits
  MISSION ||--o{ APPROVAL : requests
  TASK ||--o{ APPROVAL : requests
  MISSION ||--o{ EVIDENCE_CLAIM : produces
  EVIDENCE_CLAIM }o--o{ SOURCE : cites
  EVIDENCE_CLAIM }o--o{ OBSERVATION : supported_by
  MISSION ||--o{ ARTIFACT : produces
  PRODUCT ||--o{ ENVIRONMENT : has
  PRODUCT ||--o{ RELEASE : releases
  RELEASE ||--o{ DEPLOYMENT : deploys
  PRODUCT ||--o{ MEMORY_RECORD : remembers
  AGENT_PASSPORT ||--o{ AGENT_INSTANCE : instantiates
  AGENT_INSTANCE ||--o{ TASK : assigned
  TOOL_GRANT ||--o{ TOOL_INVOCATION : authorizes
  TASK ||--o{ TOOL_INVOCATION : calls
  PRODUCT ||--o{ SKILL_VERSION : uses
  EXPERIMENT ||--o{ BENCHMARK_RESULT : produces
  OWNER ||--o{ DECISION : decides
```

---

## 3. Core entities

### 3.1 Mission

| Field | Type | Notes |
|---|---|---|
| `mission_id` | text PK | `mis_...` |
| `owner_id` | text | owner scope |
| `product_id` | text nullable | product scope |
| `parent_mission_id` | text nullable | mission hierarchy |
| `version` | integer | increments on material change |
| `title`, `objective` | text | bounded |
| `context_json` | text | redacted, size-limited |
| `constraints_json` | text | explicit |
| `deliverables_json` | text | structured |
| `acceptance_json` | text | verification methods |
| `dependencies_json` | text | mission/task IDs |
| `risks_json` | text | structured |
| `required_capabilities_json` | text | capability IDs |
| `permission_requirements_json` | text | actions/levels/scopes |
| `budget_json` | text | limits |
| `verification_strategy_json` | text | evidence/QA |
| `environment` | text | sandbox/local/staging/production |
| `status` | text | mission state |
| `owner_scope_hash` | text | binds owner approval |
| `schema_version` | text | contract version |
| `created_at`, `updated_at` | text | ISO timestamps |

### 3.2 Task

| Field | Type | Notes |
|---|---|---|
| `task_id` | text PK | `dtask_...` |
| `mission_id`, `mission_version` | text/int | binding |
| `parent_task_id`, `root_task_id` | text nullable | DAG |
| `agent_instance_id` | text | assigned instance |
| `capability_id` | text | required capability |
| `action` | text | closed catalog |
| `resource_type`, `resource_id` | text | policy resource |
| `environment` | text | authority boundary |
| `title`, `description` | text | bounded |
| `input_json`, `output_json`, `error_json` | text | redacted |
| `status` | text | task status |
| `approval_id` | text nullable | approval binding |
| `depth`, `max_depth`, `max_children` | int | bounds |
| `retry_count`, `max_retries` | int | bounds |
| `timeout_ms` | int | bound |
| `dependencies_json`, `child_task_ids_json` | text | DAG |
| `idempotency_key` | text unique nullable | dedupe |
| `correlation_id` | text | tracing |
| `created_at`, `updated_at`, `started_at`, `finished_at` | text | timeline |

### 3.3 Task attempt

| Field | Type | Notes |
|---|---|---|
| `attempt_id` | text PK | |
| `task_id` | text FK | |
| `attempt_number` | int | |
| `status` | text | queued/running/completed/failed/cancelled |
| `worker_id`, `runtime_type` | text | executor |
| `started_at`, `finished_at` | text | |
| `error_code`, `error_message` | text | redacted |
| `evidence_bundle_id` | text nullable | |
| `resource_usage_json` | text | bounded |

### 3.4 Approval

Existing Stage 3/4.6 approval fields plus:

| Field | Type | Notes |
|---|---|---|
| `approval_id` | text PK | `apr_...` |
| `mission_id`, `task_id` | text nullable | binding |
| `action`, `resource_id`, `environment` | text | exact binding |
| `scope_json` | text | permissions/expiry |
| `requested_by` | text | actor |
| `status` | text | pending/approved/rejected/expired |
| `reviewer_id`, `reviewer_type` | text nullable | owner only |
| `reason` | text | required for decision |
| `single_use`, `consumed_at`, `consumed_for_task_id` | bool/text | |
| `created_at`, `decided_at`, `expires_at` | text | |

### 3.5 Evidence

`source`, `observation`, `claim`, `claim_evidence`, `evidence_bundle`, `contradiction` tables.
See [EVIDENCE_AND_MEMORY_ARCHITECTURE.md](EVIDENCE_AND_MEMORY_ARCHITECTURE.md) for fields.

### 3.6 Memory

`memory_record`, `memory_version`, `memory_embedding` (later), `memory_scope`, `memory_link`.
Fields: category, scope, title, content, structured JSON, evidence IDs, confidence, validity,
version, supersedes, tags.

### 3.7 Agent passport and instance

`agent_passport`, `agent_passport_version`, `agent_instance`, `capability`, `agent_metric`.
Fields as in
[AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md).

### 3.8 Tool grant and invocation

`tool_manifest`, `tool_grant`, `tool_invocation`, `tool_credential_ref`.
Invocation stores actor, tool, grant, argument hash, result hash, status, cost, approval,
audit ID.

### 3.9 Product and release

`product`, `environment`, `release`, `deployment`, `release_approval`, `rollback_plan`,
`product_metric`, `incident`.

### 3.10 Experiment and skill

`experiment`, `experiment_candidate`, `benchmark_suite`, `benchmark_run`,
`benchmark_result`, `skill`, `skill_version`, `skill_test`, `skill_compatibility`.

### 3.11 Budget

`budget`, `budget_reservation`, `budget_usage`, `cost_event`.
A reservation is acquired before model/tool spend; unused reservations are released.

### 3.12 Audit

`audit_event` (append-only), with optional hash chain. Existing JSONL remains for the
single-node baseline.

---

## 4. Event envelope

```ts
interface DomainEvent<T> {
  event_id: string;
  event_type: string;
  event_version: number;
  occurred_at: string;
  actor: { id: string; type: 'owner' | 'agent' | 'system' | 'adapter' };
  correlation_id: string;
  causation_id: string | null;
  mission_id: string | null;
  task_id: string | null;
  project_id: string | null;
  product_id: string | null;
  payload: T;
  payload_hash: string;
  audit_id: string | null;
}
```

Events are immutable. Consumers are idempotent by `event_id`. The outbox table stores
events in the same transaction as state changes; a dispatcher publishes them and retries
with backoff. Dead-letter events require owner-visible investigation.

---

## 5. Event catalog

| Event | Producer | Key payload | Consumers |
|---|---|---|---|
| `mission.draft.created` | Compiler | mission draft | Owner UI, audit |
| `mission.clarification.requested` | Compiler | questions | Owner UI |
| `mission.approved` | Approval/Compiler | mission version, scope hash | Graph, audit |
| `mission.rejected` | Approval | reason | Owner UI, audit |
| `task.created` | Graph | task node | Scheduler, audit |
| `task.queued` | Graph | task ID, readiness | Scheduler |
| `task.assigned` | Scheduler | task, lease, worker | Agent runtime |
| `task.started` | Agent runtime | attempt | Audit, watchdog |
| `task.waiting_for_approval` | Graph | approval ID | Owner UI |
| `task.completed` | Graph | result, evidence IDs | Dependents, QA |
| `task.failed` | Graph | error, retryable | Dependents, watchdog |
| `task.retrying` | Graph | attempt, delay | Audit |
| `task.cancelled` | Graph | actor, reason, tree | Dependents, audit |
| `task.recovered` | Recovery | requeued/failed | Dependents, audit |
| `approval.requested` | Approval | exact scope | Owner UI |
| `approval.decided` | Approval | decision, reason | Graph, audit |
| `approval.expired` | Approval | approval ID | Graph, owner |
| `tool.invoked` | Gateway | tool, grant, hash | Audit, evidence |
| `tool.completed` | Gateway | result hash, cost | Audit, evidence |
| `tool.denied` | Gateway | reason | Audit, watchdog |
| `model.routed` | Router | model, node, reason | Audit, cost |
| `model.unavailable` | Router | category, reason | Owner UI, watchdog |
| `evidence.observation.recorded` | Evidence | source, hash | Claims |
| `evidence.claim.updated` | Evidence | truth class, state | QA, decisions |
| `memory.written` | Memory | record, scope | Retrieval |
| `memory.corrected` | Memory | old/new version | Audit |
| `quality.verdict` | Quality | verdict, findings | Graph, owner |
| `benchmark.completed` | Benchmark | suite, raw result | Evolution, owner |
| `release.approved` | Approval | artifact hash | Deployment |
| `release.deployed` | Product | environment, health | Owner, monitoring |
| `release.rolled_back` | Product | reason, artifact | Owner, incident |
| `incident.opened` / `incident.closed` | Watchdog/Ops | severity, scope | Owner |
| `budget.reserved` / `budget.exceeded` | Budget | amount, scope | Graph, owner |
| `emergency_stop.engaged` / `cleared` | Stop | actor, reason | All executors |
| `audit.write_failed` | Audit | error | Policy deny, owner |

---

## 6. Primary data flows

### 6.1 Mission submission and approval

```mermaid
sequenceDiagram
  participant O as Owner
  participant API as API
  participant C as Compiler
  participant DB as DB/Outbox
  participant A as Approval
  O->>API: objective
  API->>C: compile
  C->>DB: mission.draft.created
  C-->>O: draft/questions
  O->>API: approve exact scope
  API->>A: create/decide approval
  A->>DB: approval.decided
  A->>DB: mission.approved
  DB-->>C: event
  C->>DB: task.created...
```

### 6.2 Task execution with tool and evidence

```mermaid
sequenceDiagram
  participant G as Graph
  participant AG as Agent
  participant TG as Tool Gateway
  participant S as Sandbox
  participant E as Evidence
  participant DB as DB
  G->>AG: task lease
  AG->>TG: tool.invoke
  TG->>S: run allowlisted test
  S-->>TG: test evidence
  TG->>E: record observation
  E->>DB: claim/evidence
  AG->>G: result + evidence IDs
  G->>DB: task.completed
```

### 6.3 Production release

```mermaid
sequenceDiagram
  participant Q as QA
  participant O as Owner
  participant A as Approval
  participant P as Product
  participant ENV as Production
  Q-->>O: evidence bundle + verdict
  O->>A: approve exact artifact hash
  A->>P: release.approved
  P->>ENV: deploy
  ENV-->>P: health
  P->>O: release.deployed or rollback
```

---

## 7. SQLite to PostgreSQL migration

### SQLite baseline

- WAL mode, prepared statements, foreign keys, additive migrations.
- Single writer; suitable for one control-plane process.
- FTS5 for lexical search.
- Backup via online backup/copy with WAL checkpoint.

### PostgreSQL trigger

- multi-writer/remote orchestration;
- evidence/memory corpus requiring pgvector;
- row-level security or multi-owner;
- managed backup/replication requirement.

### Migration rules

- Additive schema first; dual-write only with a tested reconciliation.
- IDs remain stable; no data rewrite without a backup.
- JSON columns become `jsonb` with schema validation at the application boundary.
- FTS5 becomes `tsvector`/GIN; embeddings become `pgvector` with model version.
- Row-level security for product/project scope when multi-owner.
- Migration is reversible or has a tested restore path.

---

## 8. Retention and deletion

- Audit: retained per owner/legal policy; archive/WORM later.
- Evidence: retained with project; corrections versioned.
- Memory: expires or is superseded; deletion is L4 if it affects audit/legal.
- Artifacts: per product retention; immutable while referenced.
- Task logs: bounded; secrets redacted.
- Backups: encrypted, retention policy, restore tested.

Deletion is a soft-delete plus a controlled purge; a hard delete requires L4, backup, and
audit.

---

## 9. Failure handling

| Failure | Behaviour |
|---|---|
| DB transaction fails | Roll back; no success event |
| Outbox dispatch fails | Retry; dead-letter; alert |
| Duplicate command | Idempotency key returns prior result |
| Event ordering gap | Rebuild projection from event log; alert |
| Audit write fails | Deny protected action |
| Evidence write fails | Task not verified |
| Memory write fails | Alert; task may continue if non-critical |
| Migration fails | Roll back; restore backup; no partial schema |

---

## 10. Related documents

- [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md)
- [EVIDENCE_AND_MEMORY_ARCHITECTURE.md](EVIDENCE_AND_MEMORY_ARCHITECTURE.md)
- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)
