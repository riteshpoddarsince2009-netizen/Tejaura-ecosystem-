# Phase 2.4 — Data Model and Integration Rollout

**Status:** Planning only. No migration in this document has been applied.
**Baseline:** `control-panel-prototype` at
`8a595e40869502f9ca658b5602115f9275a678df`
**Architecture:** [`PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](./PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md)
**API contracts:** [`PHASE_2_4_API_CONTRACTS.md`](./PHASE_2_4_API_CONTRACTS.md)
**Security:** [`PHASE_2_4_SECURITY_DESIGN.md`](./PHASE_2_4_SECURITY_DESIGN.md)

This document inventories the database that exists, proposes the additive schema needed for
the chat-first control panel, and defines a phase-by-phase rollout with tests and rollback
gates. It does not change the existing migrations or production behavior.

---

## 1. Existing persistence

### 1.1 Engine and settings

- SQLite through Node's built-in `node:sqlite` `DatabaseSync`.
- WAL journal mode.
- Foreign keys enabled.
- 5-second busy timeout.
- Additive migrations applied inside `BEGIN IMMEDIATE` / `COMMIT`.
- Default state directory `.tejaura-state`.
- Default database `.tejaura-state/tejaura-control-plane.db`.

### 1.2 Existing tables (migrations 1–4)

| Migration | Table | Purpose |
|---|---|---|
| 1 | `schema_migrations` | Applied migration records |
| 1 | `tasks` | Orchestrated task queue |
| 1 | `task_events` | Task state transitions |
| 1 | `schedules` | Recurring task templates |
| 1 | `execution_attempts` | Leases and attempts |
| 1 | `approvals` | Owner-bound approvals |
| 1 | `idempotency_records` | Task-side-effect idempotency |
| 2 | `agent_execution_jobs` | Sandboxed agent jobs |
| 2 | `agent_execution_logs` | Agent job logs |
| 3 | `managed_agents` | Owner-managed agent definitions |
| 3 | `managed_models` | Owner-managed model registry |
| 3 | `managed_workers` | Runtime workers/endpoints |
| 3 | `managed_projects` | Owner-managed projects/sites |
| 3 | `system_config_kv` | Runtime system configuration |
| 3 | `system_backups` | Management backup records |
| 4 | `department_agent_state` | Stage 4.6 agent state |
| 4 | `delegation_projects` | Stage 4.6 objective containers |
| 4 | `delegation_tasks` | Stage 4.6 task DAG |
| 4 | `delegation_task_events` | Delegation task events |
| 4 | `model_worker_heartbeats` | Worker health snapshots |
| 4 | `execution_alerts` | Watchdog alerts |

### 1.3 What is not persisted

- Conversations.
- Messages.
- Message citations.
- Message action references.
- Conversation drafts.
- Project evidence.
- Project decisions.
- Project activity.
- A unified work-item read model.
- API idempotency keys for new endpoints.
- A durable outbox.
- Multi-owner scoping on most tables.
- A secret metadata table (the vault file is the source).

### 1.4 Ownership reality

`delegation_projects.owner_id` exists. Most other tables do not have an `owner_id` column and
assume one owner. New tables must include `owner_id` even while the deployment is
single-owner, so a later migration does not require a destructive rewrite.

The default owner identifier is `owner_primary` unless setup supplied another value.

---

## 2. Proposed additive schema

### 2.1 Entity relationship diagram

```mermaid
erDiagram
  OWNER ||--o{ CONVERSATION : owns
  CONVERSATION ||--o{ MESSAGE : contains
  MESSAGE ||--o{ MESSAGE_CITATION : cites
  MESSAGE ||--o| MESSAGE_ACTION_REF : proposes
  CONVERSATION ||--o{ CONVERSATION_EVENT : emits
  OWNER ||--o{ API_IDEMPOTENCY_KEY : retries
  PROJECT ||--o{ PROJECT_EVIDENCE : has
  PROJECT ||--o{ PROJECT_DECISION : has
  PROJECT ||--o{ PROJECT_ACTIVITY : has
  PROJECT ||--o{ DELEGATION_PROJECT : optionally_links
  APPROVAL ||--o| PROJECT : governs
  APPROVAL ||--o| TASK : governs
  APPROVAL ||--o| DELEGATION_TASK : governs
  ARTIFACT ||--o{ MESSAGE : attached_to
```

### 2.2 Migration 5 — conversations and messages

```sql
CREATE TABLE IF NOT EXISTS conversations (
  conversation_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  project_id TEXT,
  agent_id TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived')),
  deleted_at TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_message_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_conversations_owner_updated
  ON conversations (owner_id, deleted_at, updated_at DESC, conversation_id DESC);

CREATE INDEX IF NOT EXISTS idx_conversations_owner_project
  ON conversations (owner_id, project_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  message_id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  role TEXT NOT NULL
    CHECK (role IN ('user', 'assistant', 'system', 'tool')),
  content TEXT NOT NULL,
  status TEXT NOT NULL
    CHECK (status IN ('pending', 'sent', 'streaming', 'complete', 'failed', 'stopped')),
  model_id TEXT,
  runtime_type TEXT,
  fallback_used INTEGER NOT NULL DEFAULT 0 CHECK (fallback_used IN (0, 1)),
  error_code TEXT,
  error_message TEXT,
  error_retryable INTEGER,
  client_message_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_id
  ON messages (conversation_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON messages (conversation_id, created_at ASC, message_id ASC);

CREATE INDEX IF NOT EXISTS idx_messages_owner_created
  ON messages (owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS message_citations (
  citation_id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT,
  retrieved_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_message_citations_message
  ON message_citations (message_id, created_at ASC);

CREATE TABLE IF NOT EXISTS message_action_refs (
  action_ref_id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL
    CHECK (kind IN ('approval', 'task', 'project', 'mission_draft', 'delegation_task')),
  ref_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_message_action_refs_target
  ON message_action_refs (kind, ref_id);

CREATE TABLE IF NOT EXISTS conversation_events (
  event_id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  message_id TEXT,
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_conversation_events_conversation
  ON conversation_events (conversation_id, created_at ASC);
```

Notes:

- `owner_id` is mandatory even in the single-owner deployment.
- `deleted_at` is soft delete; hard purge is a later L4 action.
- `client_message_id` supports optimistic UI and duplicate prevention.
- `fallback_used` is explicit; silent fallback is forbidden.
- `message_action_refs` is a typed reference, not an execution request.

### 2.3 Migration 6 — API idempotency and artifacts (assigned to M2)

```sql
CREATE TABLE IF NOT EXISTS api_idempotency_keys (
  key_hash TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  route TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  response_status INTEGER NOT NULL,
  response_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_api_idempotency_expiry
  ON api_idempotency_keys (expires_at);

CREATE TABLE IF NOT EXISTS artifacts (
  artifact_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
  sha256 TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ready'
    CHECK (status IN ('uploading', 'ready', 'quarantined', 'deleted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_artifacts_owner_created
  ON artifacts (owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS message_attachments (
  message_id TEXT NOT NULL,
  artifact_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (message_id, artifact_id),
  FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE,
  FOREIGN KEY (artifact_id) REFERENCES artifacts(artifact_id) ON DELETE CASCADE
);
```

`storage_path` is server-generated and confined. The client never supplies a path.

### 2.4 Migration 7 — approval subjects and versions

```sql
ALTER TABLE approvals ADD COLUMN subject_type TEXT;
ALTER TABLE approvals ADD COLUMN subject_id TEXT;
ALTER TABLE approvals ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

UPDATE approvals
SET subject_type = CASE
  WHEN task_id LIKE 'proj_%' THEN 'project'
  WHEN task_id LIKE 'dtask_%' THEN 'delegation_task'
  WHEN task_id LIKE 'system:management_control_plane:runtime:%' THEN 'worker'
  ELSE 'task'
END,
subject_id = task_id
WHERE subject_type IS NULL;

CREATE INDEX IF NOT EXISTS idx_approvals_subject
  ON approvals (subject_type, subject_id, status);

CREATE INDEX IF NOT EXISTS idx_approvals_status_requested
  ON approvals (status, requested_at DESC, id DESC);
```

The legacy `task_id` column remains. New code reads `subject_type`/`subject_id` and writes
both for compatibility. The backfill is deterministic from existing prefixes, but future
records must set the fields explicitly.

### 2.5 Migration 8 — project read model

```sql
ALTER TABLE managed_projects ADD COLUMN version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE delegation_projects ADD COLUMN managed_project_id TEXT;
CREATE INDEX IF NOT EXISTS idx_delegation_projects_managed
  ON delegation_projects (managed_project_id);

CREATE TABLE IF NOT EXISTS project_evidence (
  evidence_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  label TEXT NOT NULL,
  detail TEXT NOT NULL,
  state TEXT NOT NULL
    CHECK (state IN ('verified', 'missing', 'stale')),
  source_kind TEXT NOT NULL
    CHECK (source_kind IN ('task', 'approval', 'audit', 'manual', 'artifact')),
  source_id TEXT,
  verified_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES managed_projects(project_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_project_evidence_project
  ON project_evidence (project_id, state, created_at ASC);

CREATE TABLE IF NOT EXISTS project_decisions (
  decision_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  decision TEXT NOT NULL,
  decided_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES managed_projects(project_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_project_decisions_project
  ON project_decisions (project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS project_activity (
  activity_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  kind TEXT NOT NULL
    CHECK (kind IN ('project', 'task', 'approval', 'deployment', 'audit')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  source_id TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (project_id) REFERENCES managed_projects(project_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_project_activity_project
  ON project_activity (project_id, created_at DESC);
```

`project_evidence.state = 'verified'` requires an owner-authored record or a deterministic
task/approval/audit fact. Model output cannot set it.

### 2.6 Migration 9 — audit index and retention metadata

The JSONL audit remains the source of truth. An optional projection improves query speed:

```sql
CREATE TABLE IF NOT EXISTS audit_index (
  event_id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  action TEXT NOT NULL,
  outcome TEXT NOT NULL,
  approval_id TEXT,
  correlation_id TEXT,
  metadata_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_index_time
  ON audit_index (timestamp DESC, event_id DESC);

CREATE INDEX IF NOT EXISTS idx_audit_index_resource
  ON audit_index (resource_type, resource_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_audit_index_actor
  ON audit_index (actor_id, timestamp DESC);
```

The index is rebuildable from the JSONL. It is not a replacement for append-only storage.

### 2.7 Migration 10 — retention and backup metadata

```sql
CREATE TABLE IF NOT EXISTS retention_policies (
  policy_key TEXT PRIMARY KEY,
  retain_days INTEGER NOT NULL CHECK (retain_days >= 0),
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS backup_artifacts (
  backup_id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
  sha256 TEXT NOT NULL,
  encrypted INTEGER NOT NULL DEFAULT 0 CHECK (encrypted IN (0, 1)),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  restored_at TEXT
);
```

Existing `system_backups` remains for management snapshots. `backup_artifacts` is for the
future encrypted full-database backup path.

---

## 3. Migration rules

1. **Additive only** in the existing SQLite line. No destructive column rewrite.
2. **Backup before migration.** The operator takes a verified backup; the migration does not
   silently proceed on a corrupt database.
3. **One transaction per migration.** `BEGIN IMMEDIATE`, apply, record version, `COMMIT`;
   rollback on failure.
4. **Idempotent SQL.** `IF NOT EXISTS` where possible.
5. **Backfill deterministically.** `subject_type` from known prefixes; no fuzzy inference.
6. **No data rewrite without a tested restore.**
7. **No dual-write without reconciliation.** If a later phase introduces a projection, it
   must be rebuildable.
8. **Feature flag the read path.** A migration may exist before the UI uses it.
9. **Keep the old routes.** No migration removes or renames an existing column used by the
   dashboard.
10. **Record the applied version and timestamp.** The existing `schema_migrations` table is
    the audit trail.

---

## 4. Index and query plan

| Query | Index |
|---|---|
| Conversation list by owner, updated | `idx_conversations_owner_updated` |
| Conversation by project | `idx_conversations_owner_project` |
| Message thread | `idx_messages_conversation_created` |
| Message idempotency | `idx_messages_client_id` |
| Citations by message | `idx_message_citations_message` |
| Action refs by target | `idx_message_action_refs_target` |
| Approval subject | `idx_approvals_subject` |
| Approval queue | `idx_approvals_status_requested` |
| Project evidence | `idx_project_evidence_project` |
| Project decisions | `idx_project_decisions_project` |
| Project activity | `idx_project_activity_project` |
| Audit by time | `idx_audit_index_time` |
| Audit by resource | `idx_audit_index_resource` |
| Audit by actor | `idx_audit_index_actor` |
| Idempotency expiry | `idx_api_idempotency_expiry` |

Do not add indexes speculatively. Measure with `EXPLAIN QUERY PLAN` on representative data.

---

## 5. Retention and deletion

| Data | Default proposal | Deletion |
|---|---|---|
| Conversations | 90 days after last message, configurable | Soft delete; hard purge L4 + backup + audit |
| Messages | Same as conversation | Cascade with conversation purge |
| Citations | Same as message | Cascade |
| Action refs | Same as message | Cascade |
| Project evidence | Project lifetime | Versioned/corrected, not silently overwritten |
| Project decisions | Project lifetime | Immutable; supersede with a new decision |
| Project activity | 1 year | Archive, then purge with audit |
| Audit | Owner/legal policy | Append-only; archive/WORM later |
| Attachments | While referenced | Purge with audit and hash record |
| Backups | 30 days default | Encrypted, restore-tested |
| API idempotency | 24 hours | Expiry cleanup |

Deletion is not a normal UI action. A hard delete requires L4 authority, a verified backup,
and an audit record.

---

## 6. Backup and restore

### 6.1 Existing

- `createSystemBackup` writes a plaintext JSON management snapshot.
- It stores a SHA-256 checksum.
- It confines the file to the state directory and uses `0600`.
- Restore verifies the checksum before applying.
- It is not a full database backup and it is not encrypted.

### 6.2 Required

1. Add a full SQLite online backup path (checkpoint WAL, copy, verify integrity).
2. Encrypt the backup before it leaves the host.
3. Record the backup hash and encryption state.
4. Test restore on a clean state directory.
5. Keep a restore audit event.
6. Do not store backups in a web-served directory.
7. Do not include raw vault values in a management snapshot.

Until the encrypted full backup exists, the UI must label the current backup as a
**management snapshot**, not a complete disaster-recovery backup.

---

## 7. Rollout phases

Each phase is additive and independently reversible. The UI must show honest states while a
phase is incomplete.

### Phase 2.5 — Conversation persistence

**Scope**

- Migration 5 (conversations, messages, stream events).
- Migration 6 (API idempotency keys, artifacts, message attachments).
- `GET/POST /api/v1/conversations`.
- `GET/PATCH/DELETE /api/v1/conversations/:id`.
- Rename, archive, soft delete, search, cursor pagination.
- No model call, no streaming, no approval execution.

**Tests**

- Owner-scoped list/detail.
- Rename/archive/delete state machine.
- Search excludes deleted/archived unless requested.
- `If-Match` conflict.
- CSRF and rate limits.
- UI loading/empty/error/retry states.
- Existing dashboard tests still pass.

**Gate:** No assistant message can be created. A conversation is a container only.
Migrations 5 and 6 must both be applied before any write route that requires an
`Idempotency-Key` is enabled. Migration 6 is additive and can remain in place if the
application rolls back; no rollback drops either table.

**M8 gate:** the prototype may use sample content. Real owner content requires either
encrypted conversation/message storage or a recorded owner-accepted plaintext-at-rest risk
decision. This gate is not satisfied by the current plaintext SQLite schema.

### Phase 2.6 — Chat orchestration and streaming

**Scope**

- Consumes Migration 6; adds no new migration.
- `POST /api/v1/conversations/:id/messages`.
- `GET /api/v1/messages/:id/stream` SSE.
- `POST /api/v1/messages/:id/stop`.
- Policy preflight, `ModelRouter`, lifecycle slot, circuit breaker, timeout.
- Citations and action refs.
- No tool execution and no approval creation.

**Tests**

- Policy denial before model call.
- Disabled/unverified/offline model errors.
- No paid fallback.
- Timeout, stop, reconnect, duplicate event IDs.
- Audit routing and terminal outcome.
- Persist user message, pending assistant placeholder, and generation job before `202`.
- `GET` stream attaches/replays only and never starts generation.
- Conditional terminal update (`status IN ('pending','streaming')`) allows exactly one
  terminal transition.
- UI streaming/stopped/error/retry.

**Gate:** A model failure produces an honest error; it never produces a fabricated answer.

### Phase 2.7 — Approval detail and work items

**Scope**

- Migration 7.
- Approval list/detail/decide contracts.
- Typed subject routing; legacy prefix compatibility.
- `GET /api/v1/work-items`.
- Pending count.
- No inline approval in chat.

**Tests**

- Non-self, wrong owner, expired, replay, mismatched scope/resource/environment.
- Audit failure blocks decision.
- Duplicate decision does not execute twice.
- Work-item status mapping for all three task families.
- Existing project/delegation approval paths still pass.

**Gate:** Every approval decision has an exact subject and a non-self reviewer.

### Phase 2.8 — Project read model

**Scope**

- Migration 8.
- `GET /api/v1/projects` and detail with evidence, decisions, activity.
- Explicit project/objective link.
- Evidence/decision write endpoints.
- No silent merge.

**Tests**

- Unlinked objectives do not appear as projects.
- Linked objectives appear only after explicit link.
- Evidence verified requires owner-authored or deterministic source.
- Progress derives from evidence.
- Missing evidence is `missing`, not a fake percentage.
- Existing project deploy/approval tests still pass.

**Gate:** No fabricated progress or activity.

### Phase 2.9 — Live agent and model state

**Scope**

- `GET /api/v1/agents/:id` with derived capabilities and current work.
- `GET /api/v1/agents/:id/work`.
- Model summary and `routing-preview`.
- No fake health.

**Tests**

- Current work comes from the owning store.
- Health comes from worker heartbeat/probe.
- Disabled/retired agents cannot receive work.
- Routing preview matches the router's actual decision.
- No paid fallback.

**Gate:** A “healthy” label is backed by a real heartbeat/probe.

### Phase 2.10 — Vault metadata and references

**Scope**

- `GET/POST /api/v1/vault`.
- Rotate/delete metadata.
- Server-side secret references for adapters.
- No browser reveal.

**Tests**

- No value in any response, error, audit, or log.
- Key/scope validation.
- Rotation preserves `created_at`.
- Unauthorized role denied.
- Secret value never reaches a prompt.
- Reverse-proxy body logging is disabled for vault routes.

**Gate:** No secret value is ever sent to the browser.

### Phase 2.11 — Hardening and rollout

**Scope**

- Migration 9/10.
- Audit query projection and hash chain.
- Retention jobs.
- Encrypted full backup.
- CSP/HSTS.
- Per-session CSRF token.
- Step-up MFA for L4.
- Rate buckets.
- Load/performance checks.
- Owner acceptance.

**Tests**

- Full security acceptance suite.
- Restore drill.
- Audit tamper detection.
- No duplicate effects after retries.
- No regression in the existing 128 unit tests or 72 browser tests.

**Gate:** Owner sign-off. No phase claims production readiness before this gate.

---

## 8. Feature flags and rollback

Proposed flags (configuration, not a new framework):

| Flag | Default | Purpose |
|---|---|---|
| `TEJAURA_CONVERSATIONS_ENABLED` | `false` | Enable conversation routes |
| `TEJAURA_CHAT_STREAMING_ENABLED` | `false` | Enable SSE/model call |
| `TEJAURA_APPROVAL_SUBJECTS_V1` | `false` | Use typed subject routing |
| `TEJAURA_PROJECT_READ_MODEL` | `false` | Use evidence/decision/activity |
| `TEJAURA_VAULT_HTTP` | `false` | Enable vault metadata routes |
| `TEJAURA_AUDIT_INDEX` | `false` | Query the projection |

Rollback rules:

- Disable the flag; keep the additive tables.
- Do not drop tables in a rollback.
- Do not delete audit records.
- Keep the old `/api` routes available.
- A rollback must not re-open an approval or un-consume a single-use approval.

---

## 9. Data-flow and transaction boundaries

### 9.1 Message append

1. Authenticate and authorize.
2. Validate content and attachment references.
3. Check idempotency key.
4. Insert user message.
5. Insert assistant placeholder.
6. Insert conversation event.
7. Commit.
8. Return `202` and stream URL.

The model call happens after commit. A model failure updates the assistant message and emits
an error event. The user message remains.

### 9.2 Approval decision

1. Authenticate, authorize, CSRF, `If-Match`.
2. Validate decision and reason.
3. Load approval; check pending, owner, non-self, expiry.
4. Write decision + audit in a transaction where possible.
5. Return the approved/rejected record.
6. Execute the bound effect in a separate, idempotent step.
7. Consume the approval exactly once; record the execution outcome.

If step 6 fails after step 4, the approval is approved but not executed. The UI must show
“approved, execution failed” and provide a safe re-execution path. It must not ask the owner
to approve again without a new approval.

### 9.3 Project deploy

1. Validate project and target environment.
2. If staging/production and no `approval_id`, create a pending approval and set
   `pending_approval`.
3. On decision, consume the exact approval.
4. Apply the deployment state.
5. Audit.
6. Never mark deployed if consumption failed.

### 9.4 Secret write

1. Authenticate owner and permission.
2. Validate key/scope/value length.
3. Encrypt with AES-GCM.
4. Write atomically.
5. Audit metadata.
6. If audit fails, roll back.
7. Return metadata only.

---

## 10. Observability

Add structured fields without logging sensitive content:

| Field | Purpose |
|---|---|
| `request_id` | Trace a request |
| `correlation_id` | Link audit/task/model events |
| `route` | Endpoint |
| `method` | HTTP method |
| `status` | HTTP status |
| `latency_ms` | Performance |
| `owner_id` | Owner scope (not a secret) |
| `resource_type` / `resource_id` | Audit target |
| `model_id` / `runtime_type` | Routing |
| `fallback_used` | Model substitution |
| `queue_depth` | Degraded mode |
| `audit_write_ok` | Fail-closed signal |

Never log:

- passwords, recovery codes, TOTP codes, session tokens;
- secret values, vault ciphertext, encryption keys;
- raw model prompts or completions by default;
- attachment contents;
- authorization headers or cookies.

---

## 11. Acceptance checklist

- [ ] Migration 5 applies cleanly to a copy of the current DB.
- [ ] Existing migrations 1–4 and their data are unchanged.
- [ ] Conversation/message queries are owner-scoped.
- [ ] No message can create an approval or execute work.
- [ ] Model route uses only enabled/verified/local models.
- [ ] No paid fallback exists.
- [ ] Approval decision is non-self, exact, single-use, and audited.
- [ ] Project evidence is not fabricated.
- [ ] Vault returns metadata only.
- [ ] Audit query is owner-only and bounded.
- [ ] Existing 128 unit tests and 72 browser tests still pass.
- [ ] New tests cover denial, conflict, retry, and offline states.
- [ ] Restore from backup is tested.
- [ ] Owner accepts residual risks in writing.

---

## 12. Open questions

1. Is 90 days the right default conversation retention?
2. Should drafts be server-side or browser-local?
3. Should attachments be stored in the state directory or an artifact store?
4. Should project evidence be manually authored, task-derived, or both?
5. Should `subject_type` backfill use prefixes or a one-time manual mapping?
6. When does the deployment add encrypted full backups?
7. When does the deployment add PostgreSQL/pgvector?
8. Is a break-glass secret reveal ever allowed?
9. Should the audit hash chain be local or externally anchored?
10. What is the owner's acceptable recovery time for a failed deployment approval?

---

## 13. Related documents

- [`PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](./PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md)
- [`PHASE_2_4_API_CONTRACTS.md`](./PHASE_2_4_API_CONTRACTS.md)
- [`PHASE_2_4_SECURITY_DESIGN.md`](./PHASE_2_4_SECURITY_DESIGN.md)
- [`DATA_MODEL_AND_EVENT_FLOWS.md`](./DATA_MODEL_AND_EVENT_FLOWS.md)
- [`IMPLEMENTATION_ROADMAP.md`](./IMPLEMENTATION_ROADMAP.md)
- [`EXISTING_STAGE46_GAP_ANALYSIS.md`](./EXISTING_STAGE46_GAP_ANALYSIS.md)
