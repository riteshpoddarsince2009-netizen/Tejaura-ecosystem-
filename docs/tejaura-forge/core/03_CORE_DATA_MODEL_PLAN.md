# TEJAURA Core — Data Model Plan

**Status:** Target data model. Existing tables are **VERIFIED**; additive tables and columns
are **PROPOSED** until migrated and tested.

**Baseline:** SQLite/WAL via `node:sqlite`, additive migrations in
`control-plane/db/migrations.ts`. Existing migrations 1–4 are applied in order and recorded
in `schema_migrations`.

---

## 1. Modeling principles

1. **Owner-scoped by default.** Every new owner-facing row carries `owner_id`. The initial
   deployment is single-owner, but the schema must not block multi-owner isolation.
2. **Project-scoped private context.** Conversations, memory, evidence, decisions, and
   artifacts carry `project_id` where they belong to a project. Null project means
   owner-private, not global.
3. **Canonical identity.** One project has one canonical `project_id`. Legacy
   `managed_projects` and `delegation_projects` are linked records, not competing
   identities.
4. **Optimistic concurrency.** Versioned mutable records carry `version INTEGER NOT NULL
   DEFAULT 1`. Updates require the expected version and increment it atomically.
5. **Immutable history.** Decisions, approvals, evidence observations, and audit events are
   append-only or corrected by a new record, never silently overwritten.
6. **Soft delete by default.** `deleted_at` is set before any physical purge. Purge is an
   owner-approved retention action.
7. **No secrets in ordinary rows.** Credentials live in the encrypted vault; rows store a
   reference/key name only.
8. **Timestamps are UTC ISO-8601 strings.** SQLite stores text; the application validates
   and formats.
9. **Foreign keys are enforced.** New tables use `ON DELETE CASCADE` for owned children and
   `ON DELETE SET NULL` for optional links.
10. **Migrations are reversible where feasible.** Each migration has a forward SQL, a
    documented rollback strategy, and a test that applies it to a copy of a baseline DB.

---

## 2. Entity relationship overview

```mermaid
erDiagram
  OWNER ||--o{ CONVERSATION : owns
  OWNER ||--o{ PROJECT : owns
  OWNER ||--o{ APPROVAL : decides
  PROJECT ||--o{ CONVERSATION : contains
  CONVERSATION ||--o{ MESSAGE : contains
  MESSAGE ||--o{ MESSAGE_ATTACHMENT : has
  PROJECT ||--o{ EVIDENCE_ITEM : records
  PROJECT ||--o{ PROJECT_DECISION : records
  PROJECT ||--o{ PROJECT_ACTIVITY : emits
  PROJECT ||--o{ MEMORY_ITEM : scopes
  PROJECT ||--o{ TASK : contains
  TASK ||--o{ TASK_EVENT : emits
  TASK ||--o{ APPROVAL : may_require
  PROJECT ||--o{ AGENT_ASSIGNMENT : assigns
  AGENT_PASSPORT ||--o{ AGENT_ASSIGNMENT : used_by
  PROVIDER ||--o{ AI_MODEL : exposes
  AI_MODEL ||--o{ MODEL_ROLE_ASSIGNMENT : assigned_to
  PROJECT ||--o{ INTEGRATION_GRANT : grants
  INTEGRATION ||--o{ INTEGRATION_GRANT : scoped_by
  TOOL ||--o{ TOOL_GRANT : granted_by
  TOOL ||--o{ TOOL_INVOCATION : invoked_as
```

---

## 3. Existing tables to preserve

| Table | Purpose | Key fields | Change policy |
|---|---|---|---|
| `tasks` | Orchestrated work | `id`, `status`, `autonomy_level`, `environment`, `action`, `input_json` | Add columns only; preserve status semantics |
| `task_events` | Task transition log | `event_id`, `task_id`, `event_type`, `metadata_json` | Append-only |
| `schedules` | Recurring task templates | `id`, `interval_seconds`, `task_template_json` | Add owner/project scope |
| `execution_attempts` | Worker leases/attempts | `attempt_id`, `task_id`, `lease_token` | Append-only |
| `approvals` | Owner approval records | `id`, `task_id`, `reason`, `scope_json`, `status` | Add `decision_reason`, subject/version fields |
| `idempotency_records` | Task-effect idempotency | `idempotency_key`, `task_id`, `effect_state` | Preserve; do not confuse with API idempotency |
| `agent_execution_jobs` | Sandboxed jobs | `job_id`, `task_id`, `agent_id`, `status` | Preserve |
| `agent_execution_logs` | Structured execution logs | `log_id`, `job_id`, `outcome` | Append-only |
| `managed_agents` | Owner-managed agent definitions | `id`, `department`, `preferred_model_ids_json` | Add `version`, passport link |
| `managed_models` | Local model inventory | `model_id`, `runtime_type`, `capabilities_json` | Add `version`, provider link |
| `managed_workers` | Runtime workers | `worker_id`, `base_url`, `health_status` | Preserve; add provider link |
| `managed_projects` | Existing project administration | `project_id`, `workspace_path`, `deployment_status` | Link to canonical project; add version |
| `system_config_kv` | Runtime config | `config_key`, `config_value` | Preserve |
| `system_backups` | Backup metadata | `backup_id`, `filename`, `sha256` | Add verification fields |
| `department_agent_state` | Agent runtime state | agent/department state | Preserve |
| `delegation_projects` | Delegation project records | `project_id` (`dproj_...`) | Link to canonical project |
| `delegation_tasks` | Delegation DAG | `task_id`, dependencies, status | Preserve |
| `delegation_task_events` | Delegation event log | event rows | Append-only |
| `model_worker_heartbeats` | Worker health | heartbeat rows | Append-only |
| `execution_alerts` | Watchdog alerts | alert rows | Append-only |

Do not rename or drop existing columns in the first core migrations. Additive changes keep
the Stage 4.6 tests and rollback path intact.

---

## 4. Proposed core tables

### 4.1 Canonical projects

```sql
CREATE TABLE IF NOT EXISTS projects (
  project_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  project_type TEXT NOT NULL,
  description TEXT NOT NULL,
  environment TEXT NOT NULL
    CHECK (environment IN ('sandbox', 'local', 'staging', 'production')),
  status TEXT NOT NULL
    CHECK (status IN ('draft', 'active', 'paused', 'archived', 'completed')),
  managed_project_id TEXT,
  delegation_project_id TEXT,
  workspace_path TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  UNIQUE (owner_id, slug)
);
```

`managed_project_id` and `delegation_project_id` are nullable links. A project may start as
a delegation project and later gain a managed deployment record.

### 4.2 Conversations and messages

```sql
CREATE TABLE IF NOT EXISTS conversations (
  conversation_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  project_id TEXT,
  title TEXT NOT NULL,
  status TEXT NOT NULL
    CHECK (status IN ('active', 'archived', 'deleted')),
  model_role TEXT,
  agent_id TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  last_message_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS messages (
  message_id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'tool')),
  status TEXT NOT NULL
    CHECK (status IN ('pending', 'streaming', 'complete', 'failed', 'cancelled')),
  content TEXT NOT NULL DEFAULT '',
  finish_reason TEXT,
  model_id TEXT,
  provider_id TEXT,
  usage_json TEXT,
  error_json TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
);
```

The pending assistant row is inserted in the same transaction as the user message and the
generation job. The terminal update sets `status`, `content`, `finish_reason`, `usage_json`,
and `updated_at` once. A conditional update (`WHERE status IN ('pending','streaming')`)
prevents double finalization.

### 4.3 Message attachments and stream events

```sql
CREATE TABLE IF NOT EXISTS message_attachments (
  attachment_id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  artifact_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS message_stream_events (
  event_id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
);
```

The stream is an attach/replay surface. It reads persisted events; it does not start a model
call. See [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md).

### 4.4 Project evidence, decisions, activity

```sql
CREATE TABLE IF NOT EXISTS project_evidence (
  evidence_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  label TEXT NOT NULL,
  detail TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('verified', 'missing', 'stale')),
  source_kind TEXT NOT NULL
    CHECK (source_kind IN ('task', 'approval', 'audit', 'manual', 'artifact', 'research')),
  source_id TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  superseded_by TEXT,
  verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_decisions (
  decision_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  decision TEXT NOT NULL,
  rationale TEXT NOT NULL,
  decided_by TEXT NOT NULL,
  supersedes_decision_id TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_activity (
  activity_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  kind TEXT NOT NULL
    CHECK (kind IN ('project', 'task', 'approval', 'deployment', 'audit', 'memory', 'evidence')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  source_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES projects(project_id) ON DELETE CASCADE
);
```

### 4.5 Memory and evidence

```sql
CREATE TABLE IF NOT EXISTS memory_items (
  memory_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  project_id TEXT,
  layer TEXT NOT NULL
    CHECK (layer IN ('owner', 'strategy', 'project', 'conversation', 'evidence', 'technical', 'outcome')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  source_kind TEXT NOT NULL,
  source_id TEXT,
  sensitivity TEXT NOT NULL CHECK (sensitivity IN ('public', 'internal', 'private', 'secret_reference')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  superseded_by TEXT,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS evidence_sources (
  source_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  project_id TEXT,
  kind TEXT NOT NULL,
  locator TEXT NOT NULL,
  title TEXT NOT NULL,
  retrieved_at TEXT NOT NULL,
  content_hash TEXT,
  trust_class TEXT NOT NULL
    CHECK (trust_class IN ('primary', 'secondary', 'model_output', 'owner_statement')),
  created_at TEXT NOT NULL
);
```

Claims, observations, and verification links follow the evidence architecture in
[`../EVIDENCE_AND_MEMORY_ARCHITECTURE.md`](../EVIDENCE_AND_MEMORY_ARCHITECTURE.md). Do not
store model output as a primary source.

### 4.6 AI providers and models

```sql
CREATE TABLE IF NOT EXISTS ai_providers (
  provider_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  provider_type TEXT NOT NULL
    CHECK (provider_type IN ('local_runtime', 'self_hosted', 'openai_compatible', 'hosted_api', 'future')),
  adapter_id TEXT NOT NULL,
  base_url TEXT,
  credential_ref TEXT,
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  connection_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (connection_status IN ('unverified', 'healthy', 'degraded', 'offline', 'error')),
  capabilities_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  last_checked_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_models (
  model_id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  model_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  context_limit INTEGER,
  capabilities_json TEXT NOT NULL,
  cost_tier TEXT NOT NULL CHECK (cost_tier IN ('free', 'metered_low', 'metered_high', 'unknown')),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  health_status TEXT NOT NULL DEFAULT 'unknown',
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (provider_id) REFERENCES ai_providers(provider_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS model_role_assignments (
  role TEXT PRIMARY KEY
    CHECK (role IN ('primary_chat', 'reasoning', 'coding', 'research', 'vision', 'embeddings', 'fallback')),
  model_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  updated_by TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

`credential_ref` is a vault key, not a secret. A provider row with `enabled = 0` is inert.

### 4.7 Integrations and tools

```sql
CREATE TABLE IF NOT EXISTS integrations (
  integration_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  adapter_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('unconfigured', 'healthy', 'degraded', 'offline', 'disabled')),
  credential_ref TEXT,
  config_json TEXT NOT NULL,
  last_checked_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS integration_grants (
  grant_id TEXT PRIMARY KEY,
  integration_id TEXT NOT NULL,
  project_id TEXT,
  scopes_json TEXT NOT NULL,
  granted_by TEXT NOT NULL,
  granted_at TEXT NOT NULL,
  expires_at TEXT,
  revoked_at TEXT
);
```

Tool grants and invocations follow the same pattern. No grant means deny.

### 4.8 Missions and business workflows

```sql
CREATE TABLE IF NOT EXISTS missions (
  mission_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  project_id TEXT,
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  status TEXT NOT NULL
    CHECK (status IN ('draft', 'clarifying', 'planned', 'approved', 'executing', 'blocked', 'completed', 'cancelled')),
  constraints_json TEXT NOT NULL,
  success_criteria_json TEXT NOT NULL,
  budget_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
```

Business workflow tables are added only when the workflow is implemented. Do not create a
generic `workflow_json` table that hides the domain model.

---

## 5. Ownership and isolation

| Scope | Rule |
|---|---|
| Owner | Every query is filtered by `owner_id` from the session. Request body `owner_id` is ignored. |
| Project | Project-private memory/evidence/conversation queries require `project_id`. |
| Cross-project | Requires an explicit owner grant and produces an audit event. |
| Agent | Agent context is built from its assignment; it cannot widen the scope. |
| Provider | A provider credential is owner-scoped and never returned to the browser. |
| Integration | A grant is project/scope-specific; no global integration token is exposed to agents. |
| Audit | Audit read is owner-only; audit write is append-only. |

The initial single-owner deployment still writes `owner_id` on every new row. This is the
cheapest path to later multi-owner isolation.

---

## 6. Versioning and concurrency

- Mutable API resources expose `version`.
- Update/delete requests require `If-Match: "<version>"` or an explicit `expected_version`
  in the service call.
- SQL update uses `WHERE id = ? AND version = ?` and increments `version`.
- Zero rows updated means `VERSION_CONFLICT` (HTTP 409), not a silent overwrite.
- Child rows that are append-only do not need a version.
- Approval records use a version for decision/consumption transitions.

H3 is resolved only when the columns exist, the TypeScript records include them, the SQL
read/write paths persist them, and tests prove conflict behavior.

---

## 7. Migration plan

| Migration | Purpose | Rollout |
|---|---|---|
| 5 | Conversations, messages, attachments, stream events | M2 |
| 6 | API idempotency and artifacts | M2 (must be assigned before message send) |
| 7 | Approval subject, version, decision reason; project version | M1/M3 |
| 8 | Project evidence, decisions, activity | M3 |
| 9 | Memory items, evidence sources, claims | M4 |
| 10 | AI providers, models, role assignments | M5 |
| 11 | Integrations, grants, tools | M6 |
| 12 | Missions and business workflows | M7/M8 |
| 13 | Audit index, retention metadata | M10 |
| 14 | Backup artifacts and restore verification | M10 |

Migration rules:

1. Apply each migration in a `BEGIN IMMEDIATE` transaction.
2. Record version/name/applied_at in `schema_migrations`.
3. Never edit an applied migration; add a new one.
4. Backfill in a separate, bounded step with an idempotency guard.
5. Test forward migration on a copy of a baseline DB and verify foreign keys.
6. Document rollback: drop new tables/columns only when no production data depends on them;
   otherwise roll back the application and leave additive schema in place.

---

## 8. Retention and deletion

- Conversations/messages: owner-configurable retention; soft-delete first.
- Audit: append-only, retained per policy; purge only by owner-approved retention job.
- Evidence: retained with source hash; corrections are new versions.
- Memory: expiry and supersession supported; hard delete only by owner-approved action.
- Secrets: rotate/revoke; never log values.
- Backups: encrypted if they contain owner content; otherwise label the residual risk.
- Project deletion: soft-delete, then owner-approved purge with audit and backup.

---

## 9. Open decisions

1. Is SQLite at-rest encryption required before conversation persistence, or accepted as a
   documented risk for the single-owner local deployment?
2. Should `projects` replace `managed_projects` or link to it permanently?
3. Is multi-owner a near-term requirement or a schema-readiness requirement only?
4. Are hosted/paid AI providers permitted? Under what budget and approval rule?
5. What is the retention default for chat, evidence, and audit?

These decisions belong in ADRs, not implicit code.

---

## 10. Related documents

- [`02_CORE_MODULE_MAP.md`](02_CORE_MODULE_MAP.md)
- [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md)
- [`08_SECURITY_AND_APPROVAL_MATRIX.md`](08_SECURITY_AND_APPROVAL_MATRIX.md)
- [`10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)
- [`../DATA_MODEL_AND_EVENT_FLOWS.md`](../DATA_MODEL_AND_EVENT_FLOWS.md)
- [`../PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](../PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md)
