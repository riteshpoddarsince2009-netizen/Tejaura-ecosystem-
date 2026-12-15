# Data Model and API

**Status:** Proposed. No table, migration, route, or client method in this document is
implemented.

---

## 1. Current schema reality

At `3c7c253`, `STAGE3_MIGRATIONS` in `control-plane/db/migrations.ts` contains versions
**1–4** only:

| Version | Contents |
|---|---|
| 1 | `tasks`, `task_events`, `schedules`, `execution_attempts`, approvals, audit index |
| 2 | Stage 3 execution and recovery additions |
| 3 | Stage 4.5 management center: managed agents, models, workers, projects, config |
| 4 | Stage 4.6 delegation, worker heartbeats, execution alerts |

Migrations **5–10** exist only in the Phase 2.4 design. Product Operations proposed 8–11,
which collides with that block. This package corrects the order.

## 2. Migration registry

| Block | Versions | Contents | Gate |
|---|---|---|---|
| Core remediation | 5–10 | Conversations, idempotency, approval subject/version, canonical projects, audit index, backup metadata | H1–H6 closure; owner schema approval |
| Product Operations | 11–14 | Product registry, teams, schedules/tasks, incidents, knowledge/reports | Core 5–10 applied; H3/H5/H6 closed for mutations |
| Continuous Operations | 15–20 | Execution substrate, product context, growth metrics, self-improvement, publishing grants, control state | Core 5–10 and Product Operations 11–14 applied; runtime flags may stay off; owner approval |
| Future | 21+ | Requires a new registry entry and ADR | Owner approval |

Every migration is additive, idempotent, transactional, and backed up before apply. A
migration that cannot be rolled back must have a tested forward-fix and an owner-approved
maintenance window.

## 3. Reuse map

| Need | Existing asset | Decision |
|---|---|---|
| Product identity | `managed_projects` | Link via `product_id`; no duplicate product table |
| Tasks | `tasks` | Extend; one queue |
| Task events | `task_events` | Lifecycle only |
| Leases | `execution_attempts` | Extend; do not duplicate |
| Schedules | `schedules` | Extend recurrence and scope |
| Delegation | `delegation_projects`, `delegation_tasks` | Reuse for dependency graphs |
| Agents | `managed_agents`, `department_agent_state` | Reference by id |
| Agent jobs/logs | `agent_execution_jobs`, `agent_execution_logs` | Reuse |
| Approvals | `core/approvals` | Reuse; no second service |
| Audit | `core/audit` | Reuse; extend event metadata |
| Alerts | `execution_alerts` | Link to incidents |
| Models | `intelligence/model-registry` | Reuse |
| Secrets | `core/secrets` | Reuse |
| Product Operations | `product_operations_profile`, `product_teams`, etc. | Reuse; do not duplicate |
| AI Connections | design only | Consume when implemented |

## 4. Migration 15 — Execution substrate

### 4.1 `tasks` additive columns

Product Operations migration 12 already adds `product_id`, `team_id`, `task_kind`,
`source_schedule_id`, and `source_incident_id`. Do not add them again. Migration 15 adds only
execution-substrate columns.

```sql
ALTER TABLE tasks ADD COLUMN mode TEXT;                    -- interactive | background | self_improvement
ALTER TABLE tasks ADD COLUMN queue_class TEXT;             -- interactive | background | maintenance | experiment
ALTER TABLE tasks ADD COLUMN parent_task_id TEXT;
ALTER TABLE tasks ADD COLUMN root_task_id TEXT;
ALTER TABLE tasks ADD COLUMN correlation_id TEXT;
ALTER TABLE tasks ADD COLUMN causation_id TEXT;
ALTER TABLE tasks ADD COLUMN source_event_id TEXT;
ALTER TABLE tasks ADD COLUMN required_capabilities_json TEXT;
ALTER TABLE tasks ADD COLUMN privacy_class TEXT;           -- local_only | owner_approved_remote
ALTER TABLE tasks ADD COLUMN cost_budget_json TEXT;
ALTER TABLE tasks ADD COLUMN checkpoint_id TEXT;
ALTER TABLE tasks ADD COLUMN progress_seq INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tasks ADD COLUMN dead_lettered_at TEXT;
ALTER TABLE tasks ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
```

SQLite cannot add a `CHECK` constraint to an existing table without a rebuild. Validate new
values in the service layer and add contract tests. Do not rebuild a live table without a
tested migration and backup.

### 4.2 `execution_workers`

This is distinct from `managed_workers`, which is the model-worker inventory.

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

### 4.3 `task_checkpoints`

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
  UNIQUE (task_id, sequence),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);
```

### 4.4 `task_logs`

```sql
CREATE TABLE task_logs (
  log_id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  attempt_id TEXT,
  sequence INTEGER NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('debug','info','warn','error')),
  message TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  secrets_redacted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (task_id, sequence),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);
```

### 4.5 `task_dead_letters`

```sql
CREATE TABLE task_dead_letters (
  dead_letter_id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL UNIQUE,
  reason_code TEXT NOT NULL,
  reason TEXT NOT NULL,
  last_attempt_id TEXT,
  recommended_action TEXT NOT NULL,
  created_at TEXT NOT NULL,
  resolved_at TEXT,
  resolved_by TEXT,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);
```

### 4.6 `resource_leases`

```sql
CREATE TABLE resource_leases (
  lease_id TEXT PRIMARY KEY,
  resource_type TEXT NOT NULL,        -- model_runtime | sandbox | browser | connector | publish_channel
  resource_id TEXT NOT NULL,
  holder_id TEXT NOT NULL,
  task_id TEXT,
  capacity_units INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('active','released','expired')),
  acquired_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  heartbeat_at TEXT NOT NULL,
  released_at TEXT
);
```

### 4.7 `event_outbox` and `event_deliveries`

```sql
CREATE TABLE event_outbox (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  product_id TEXT,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  published_at TEXT,
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE event_deliveries (
  delivery_id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  consumer_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','delivered','failed','dead_lettered')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  delivered_at TEXT,
  UNIQUE (event_id, consumer_id),
  FOREIGN KEY (event_id) REFERENCES event_outbox(event_id) ON DELETE CASCADE
);
```

## 5. Migration 16 — Product context

Product identity, teams, schedules, incidents, knowledge, and reports are defined by Product
Operations migrations 11–14. Continuous Operations adds:

### 5.1 `product_objectives`

```sql
CREATE TABLE product_objectives (
  objective_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  metric_id TEXT NOT NULL,
  baseline_value REAL,
  target_value REAL,
  measurement_window TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  review_cadence TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','active','paused','met','missed','retired')),
  evidence_refs_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (product_id) REFERENCES managed_projects(project_id) ON DELETE CASCADE
);
```

### 5.2 `product_memory_entries`

```sql
CREATE TABLE product_memory_entries (
  memory_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('private','shared','owner_only')),
  truth_class TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  source_refs_json TEXT NOT NULL DEFAULT '[]',
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT,
  superseded_by TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (product_id) REFERENCES managed_projects(project_id) ON DELETE CASCADE
);
```

No raw secret may be stored in `body`. PII requires a retention and redaction policy.

## 6. Migration 17 — Growth metrics and experiments

### 6.1 `metric_definitions`

```sql
CREATE TABLE metric_definitions (
  metric_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  source_connector_id TEXT,
  calculation TEXT NOT NULL,
  window TEXT NOT NULL,
  timezone TEXT NOT NULL,
  freshness_sla_seconds INTEGER,
  owner_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
```

### 6.2 `metric_samples`

```sql
CREATE TABLE metric_samples (
  sample_id TEXT PRIMARY KEY,
  metric_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  value REAL NOT NULL,
  collected_at TEXT NOT NULL,
  window_start TEXT NOT NULL,
  window_end TEXT NOT NULL,
  source_record_id TEXT,
  quality TEXT NOT NULL CHECK (quality IN ('complete','partial','stale','estimated','invalid')),
  evidence_ref TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (metric_id) REFERENCES metric_definitions(metric_id) ON DELETE CASCADE
);
```

### 6.3 `growth_opportunities`

```sql
CREATE TABLE growth_opportunities (
  opportunity_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  title TEXT NOT NULL,
  problem TEXT NOT NULL,
  evidence_refs_json TEXT NOT NULL,
  estimated_impact TEXT NOT NULL,
  effort TEXT NOT NULL,
  risk TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('proposed','approved','experimenting','adopted','rejected','retired')),
  owner_decision_by TEXT,
  owner_decision_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);
```

### 6.4 `experiments` and `experiment_runs`

```sql
CREATE TABLE experiments (
  experiment_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  hypothesis TEXT NOT NULL,
  metric_id TEXT NOT NULL,
  guardrail_metric_ids_json TEXT NOT NULL DEFAULT '[]',
  baseline_version TEXT NOT NULL,
  candidate_version TEXT NOT NULL,
  sample_size INTEGER,
  stop_rule TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','approved','running','stopped','completed','rejected')),
  approval_id TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE experiment_runs (
  run_id TEXT PRIMARY KEY,
  experiment_id TEXT NOT NULL,
  arm TEXT NOT NULL CHECK (arm IN ('baseline','candidate')),
  metrics_json TEXT NOT NULL,
  sample_size INTEGER NOT NULL,
  confidence REAL,
  environment TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  evidence_refs_json TEXT NOT NULL DEFAULT '[]',
  FOREIGN KEY (experiment_id) REFERENCES experiments(experiment_id) ON DELETE CASCADE
);
```

## 7. Migration 18 — Self-improvement

```sql
CREATE TABLE change_proposals (
  proposal_id TEXT PRIMARY KEY,
  product_id TEXT,
  problem TEXT NOT NULL,
  evidence_refs_json TEXT NOT NULL,
  likely_cause TEXT NOT NULL,
  confidence REAL,
  candidate_summary TEXT NOT NULL,
  risk TEXT NOT NULL CHECK (risk IN ('low','medium','high','critical')),
  required_autonomy TEXT NOT NULL,
  test_plan TEXT NOT NULL,
  rollback_plan TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','proposed','testing','review','approved','applied','rejected','rolled_back')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE change_reviews (
  review_id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL,
  review_type TEXT NOT NULL CHECK (review_type IN ('qa','security','owner')),
  reviewer_id TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approve','reject','request_changes')),
  reason TEXT NOT NULL,
  evidence_refs_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  FOREIGN KEY (proposal_id) REFERENCES change_proposals(proposal_id) ON DELETE CASCADE
);

CREATE TABLE change_applications (
  application_id TEXT PRIMARY KEY,
  proposal_id TEXT NOT NULL,
  approval_id TEXT,
  environment TEXT NOT NULL,
  base_version TEXT NOT NULL,
  candidate_artifact TEXT NOT NULL,
  feature_flag TEXT,
  rollback_artifact TEXT NOT NULL,
  applied_by TEXT NOT NULL,
  applied_at TEXT NOT NULL,
  outcome TEXT,
  post_apply_checks_json TEXT NOT NULL DEFAULT '[]',
  FOREIGN KEY (proposal_id) REFERENCES change_proposals(proposal_id) ON DELETE CASCADE
);

CREATE TABLE rollback_events (
  rollback_id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  executed_by TEXT NOT NULL,
  executed_at TEXT NOT NULL,
  result TEXT NOT NULL,
  evidence_refs_json TEXT NOT NULL DEFAULT '[]',
  FOREIGN KEY (application_id) REFERENCES change_applications(application_id) ON DELETE CASCADE
);
```

## 8. Migration 19 — Connectors and publishing

```sql
CREATE TABLE connector_grants (
  grant_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  connector_id TEXT NOT NULL,
  scopes_json TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('read','write')),
  rate_limit_json TEXT,
  secret_ref TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  approved_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT,
  revoked_by TEXT
);

CREATE TABLE publishing_grants (
  grant_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  content_types_json TEXT NOT NULL,
  max_items INTEGER NOT NULL CHECK (max_items >= 0),
  max_per_day INTEGER NOT NULL CHECK (max_per_day >= 0),
  budget_cap_cents INTEGER NOT NULL DEFAULT 0 CHECK (budget_cap_cents >= 0),
  starts_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  approved_by TEXT NOT NULL,
  approved_at TEXT NOT NULL,
  revoked_at TEXT,
  revoked_by TEXT
);

CREATE TABLE publishing_jobs (
  job_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  grant_id TEXT,
  channel TEXT NOT NULL,
  content_ref TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  scheduled_for TEXT,
  status TEXT NOT NULL CHECK (status IN ('draft','pending_approval','approved','scheduled','published','failed','cancelled','revoked')),
  approval_id TEXT,
  external_ref TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  published_at TEXT
);
```

A publishing job must re-check the grant at execution time. A grant does not authorise a
different content hash, product, channel, or audience.

## 9. Migration 20 — Control state and retention

```sql
CREATE TABLE system_control_state (
  control_key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE emergency_pauses (
  pause_id TEXT PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('global','product','team','queue_class')),
  scope_id TEXT,
  reason TEXT NOT NULL,
  paused_by TEXT NOT NULL,
  paused_at TEXT NOT NULL,
  resumed_by TEXT,
  resumed_at TEXT,
  resume_reason TEXT
);

CREATE TABLE retention_policies (
  policy_id TEXT PRIMARY KEY,
  data_class TEXT NOT NULL,
  retention_days INTEGER NOT NULL CHECK (retention_days >= 0),
  action TEXT NOT NULL CHECK (action IN ('delete','archive','redact')),
  owner_id TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

## 10. API namespace

- `/api` remains the legacy owner API.
- `/api/v1` is the versioned surface for new domains.
- Do not duplicate a write path in both namespaces.
- Existing auth/session routes stay on `/api`.
- All new mutations require owner auth, CSRF, `Origin`/`Referer`, rate limits, audit, and
  idempotency where declared.

### 10.1 Common headers

| Header | Use |
|---|---|
| `Cookie` | Owner session |
| `X-TEJAURA-CSRF: 1` | Non-GET mutations |
| `Origin` or `Referer` | Browser mutations |
| `Idempotency-Key` | Declared mutations |
| `If-Match` | Versioned update/delete |
| `Accept: text/event-stream` | Progress stream |

H5 must be closed before the UI can send `If-Match`, `Idempotency-Key`, or read `ETag`.

## 11. Routes

### 11.1 Operations and queue

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/v1/ops/overview` | Central operations read model |
| GET | `/api/v1/ops/queue` | Queue depth, oldest age, classes |
| GET | `/api/v1/ops/workers` | Worker health and capacity |
| POST | `/api/v1/ops/workers/:id/drain` | Owner drains a worker |
| GET | `/api/v1/tasks/:id/progress` | SSE progress attach/replay |
| GET | `/api/v1/tasks/:id/checkpoints` | Checkpoint list |
| POST | `/api/v1/tasks/:id/retry` | Owner retry |
| POST | `/api/v1/tasks/:id/cancel` | Owner cancel |
| POST | `/api/v1/system/pause` | Owner emergency pause |
| POST | `/api/v1/system/resume` | Owner resume |

### 11.2 Product operations

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/v1/products/:id/operations` | Product operations read model |
| GET | `/api/v1/products/:id/objectives` | Objectives |
| POST | `/api/v1/products/:id/objectives` | Create objective |
| PATCH | `/api/v1/products/:id/objectives/:objectiveId` | Update objective |
| GET | `/api/v1/products/:id/incidents` | Incidents |
| POST | `/api/v1/products/:id/incidents` | Open incident |
| POST | `/api/v1/incidents/:id/transition` | Incident transition |
| GET | `/api/v1/products/:id/reports` | Reports |

### 11.3 Growth

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/v1/products/:id/growth` | Growth read model |
| GET | `/api/v1/products/:id/metrics` | Metric definitions and samples |
| POST | `/api/v1/products/:id/metrics` | Define metric |
| GET | `/api/v1/products/:id/opportunities` | Opportunities |
| POST | `/api/v1/products/:id/opportunities` | Create opportunity |
| GET | `/api/v1/products/:id/experiments` | Experiments |
| POST | `/api/v1/products/:id/experiments` | Create experiment |
| POST | `/api/v1/experiments/:id/start` | Start approved experiment |
| POST | `/api/v1/experiments/:id/stop` | Stop experiment |

### 11.4 Self-improvement

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/v1/improvements` | Proposal list |
| POST | `/api/v1/improvements` | Propose change |
| POST | `/api/v1/improvements/:id/evaluate` | Run isolated evaluation |
| POST | `/api/v1/improvements/:id/review` | Independent QA/security review |
| POST | `/api/v1/improvements/:id/apply` | Apply within permission |
| POST | `/api/v1/improvements/:id/rollback` | Roll back |

### 11.5 Publishing and connectors

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/v1/publishing/grants` | Grants |
| POST | `/api/v1/publishing/grants` | Owner creates grant |
| POST | `/api/v1/publishing/grants/:id/revoke` | Owner revokes grant |
| GET | `/api/v1/publishing/jobs` | Jobs |
| POST | `/api/v1/publishing/jobs` | Create draft/schedule |
| POST | `/api/v1/publishing/jobs/:id/approve` | Owner approves |
| POST | `/api/v1/publishing/jobs/:id/revoke` | Revoke before publish |
| GET | `/api/v1/connectors` | Connector grants and health |
| POST | `/api/v1/connectors/:id/revoke` | Owner revokes connector |

## 12. Event catalog additions

| Event | Producer | Consumers |
|---|---|---|
| `task.queued` | task service | queue UI, audit |
| `task.claimed` | worker | UI, audit |
| `task.progress` | worker | UI stream |
| `task.checkpointed` | worker | recovery, UI |
| `task.completed` | worker | product, audit |
| `task.failed` | worker | incident, audit |
| `task.dead_lettered` | worker | owner, audit |
| `worker.registered` | worker | ops UI |
| `worker.degraded` | watchdog | incident |
| `schedule.due` | scheduler | task service |
| `schedule.missed` | scheduler | incident, audit |
| `incident.opened` | monitoring | product, owner |
| `incident.updated` | incident service | product, audit |
| `metric.sampled` | connector | growth read model |
| `metric.invalidated` | connector | growth UI |
| `experiment.started` | experiment service | product, audit |
| `experiment.completed` | experiment service | improvement engine |
| `improvement.proposed` | improvement engine | owner, audit |
| `improvement.applied` | change service | product, audit |
| `improvement.rolled_back` | change service | incident, audit |
| `publish.requested` | publishing | owner inbox |
| `publish.approved` | owner | publishing |
| `publish.executed` | publishing | audit |
| `publish.revoked` | owner | publishing |
| `system.paused` | owner | every worker |
| `system.resumed` | owner | every worker |

## 13. Error catalogue additions

| Code | Meaning |
|---|---|
| `QUEUE_PAUSED` | Global or scoped pause is active |
| `TASK_LEASE_LOST` | Worker no longer holds the lease |
| `TASK_CHECKPOINT_INVALID` | Checkpoint checksum or schema failed |
| `TASK_NOT_RESUMABLE` | No safe checkpoint or non-idempotent effect |
| `WORKER_CAPACITY_EXHAUSTED` | Pool has no capacity |
| `RESOURCE_LEASE_CONFLICT` | Model/sandbox/connector resource is leased |
| `IDEMPOTENCY_KEY_REUSED` | Same key with a different body |
| `VERSION_CONFLICT` | Stale `If-Match` |
| `APPROVAL_REQUIRED` | Action needs approval |
| `APPROVAL_EXPIRED` | Approval expired |
| `SELF_APPROVAL_FORBIDDEN` | Requester is reviewer |
| `PUBLISH_NOT_PREAUTHORIZED` | No valid grant or approval |
| `PUBLISH_GRANT_EXPIRED` | Grant expired |
| `PUBLISH_CONTENT_MISMATCH` | Content hash/product/channel mismatch |
| `EXPERIMENT_NOT_ISOLATED` | Experiment lacks isolation |
| `EVIDENCE_REQUIRED` | Claim or change lacks evidence |
| `DATA_STALE` | Source data exceeds freshness SLA |
| `CONNECTOR_UNAVAILABLE` | Connector failed |
| `BUDGET_EXCEEDED` | Cost or rate budget exceeded |
| `EMERGENCY_PAUSE_ACTIVE` | Owner pause blocks work |
| `ROLLBACK_UNAVAILABLE` | No tested rollback artifact |

## 14. Data retention and deletion

- Audit is append-only and retained per policy.
- Task logs and progress have shorter retention than task state.
- Checkpoints expire after the task is terminal plus a safety window.
- Metric samples may be aggregated and the raw samples archived.
- Product memory expires or is superseded; deletion is soft unless owner requests hard
  deletion.
- Publishing records retain content hash and external reference.
- Secrets are never retained in logs or evidence.
- `data:delete` remains L4 owner-only.

## 15. H1–H6 dependencies

| Finding | Dependency |
|---|---|
| H1 | Progress/stream attach must not start work |
| H2 | Task/assistant terminal state exactly once; no duplicate completion |
| H3 | Versioned resources and typed subjects for approvals/changes |
| H4 | Request reason and decision reason stored separately |
| H5 | Client sends `If-Match`, `Idempotency-Key`; reads `ETag` |
| H6 | Migration 6 assigned before idempotent routes |

No route in this document may ship before the relevant finding is closed and tested.

## 16. Related documents

- [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
- [08_DEPENDENCY_MAP_AND_PHASED_PLAN.md](08_DEPENDENCY_MAP_AND_PHASED_PLAN.md)
- [../core/04_CORE_API_AND_EVENT_CONTRACTS.md](../core/04_CORE_API_AND_EVENT_CONTRACTS.md)
- [../core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md](../core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)
