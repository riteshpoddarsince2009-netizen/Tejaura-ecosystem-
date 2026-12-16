# Phase 2.4 — Control Panel Backend Integration Architecture

**Status:** Architecture and planning only. No production backend integration is implemented
by this document or this phase.
**Prepared:** 2026-11-22 (environment clock)
**Repository baseline inspected:** `control-panel-prototype` at
`8a595e40869502f9ca658b5602115f9275a678df`
**Pull request:** #5, open, target `main`, not merged
**Prototype specification:** [`CONTROL_PANEL_UX_BLUEPRINT.md`](./CONTROL_PANEL_UX_BLUEPRINT.md)
**API contracts:** [`PHASE_2_4_API_CONTRACTS.md`](./PHASE_2_4_API_CONTRACTS.md)
**Security design:** [`PHASE_2_4_SECURITY_DESIGN.md`](./PHASE_2_4_SECURITY_DESIGN.md)
**Data model and rollout:** [`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](./PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md)

This document maps the completed chat-first prototype to the backend that actually exists in
the repository. It separates **VERIFIED**, **PARTIAL**, and **NOT IMPLEMENTED** capabilities,
then defines the integration architecture required before the prototype can become a live
owner control surface.

The central conclusion is deliberately narrow: the repository already has a credible
governance, authentication, approval, audit, task, project, agent, and model foundation. It
does **not** have conversation persistence, chat streaming, project evidence, a secret-vault
HTTP surface, or a unified work-item API. Those are additive integration work, not a reason
to replace the existing governance kernel.

---

## 1. Evidence basis

### 1.1 What was inspected

| Area | Evidence inspected |
|---|---|
| API | `control-plane/server/create-control-plane-app.ts` route declarations and middleware |
| Auth | `core/auth/`, `core/security/`, `core/rbac/` |
| Approvals | `core/approvals/approval-service.ts` |
| Audit | `core/audit/audit-logger.ts`, `JsonlAuditStorage` |
| Secrets | `core/secrets/secrets-manager.ts`, `vault-backends.ts` |
| Persistence | `control-plane/db/migrations.ts`, `sqlite-store.ts` |
| Orchestration | `control-plane/orchestrator/`, `control-plane/management/` |
| Agents | `agents/delegation-engine.ts`, `agents/delegation-store.ts`, `agents/model-worker/` |
| Models | `intelligence/router/`, `intelligence/lifecycle/`, `intelligence/runtime/` |
| Production UI | `src/App.tsx`, `src/api/client.ts`, `src/components/` |
| Prototype | `src/prototype/*`, `tests/e2e/*` |
| CI | `.github/workflows/phase-2-3-qa.yml` |
| Existing reports | `PHASE_2_2_INDEPENDENT_AUDIT.md`, `PHASE_2_3_AUTOMATED_QA.md` |

The inspection is code-level. It does not claim that every path was exercised at runtime in
this phase. Where a route or service was not executed, this document says so.

### 1.2 Evidence reconciliation

The historical reports are preserved rather than rewritten. Two inconsistencies are visible
and are recorded here so later work does not build on a false timeline:

1. `PHASE_2_3_AUTOMATED_QA.md` records the date `2026-11-22`. The Phase 2.3 implementation
   commit `589dc0a` and CI run `48925991999` are recorded by GitHub on `2026-12-12`.
   The environment clock also reports `2026-11-22`. This is a clock/evidence mismatch, not a
   test failure.
2. `PHASE_2_3_AUTOMATED_QA.md` cites CI run #1 `48925991999` at `589dc0a`. The current
   branch head `8a595e4` has a second successful run, `48926187842`. Both runs completed with
   `conclusion: success`; the report was written before the documentation-only head commit.

Verified repository and GitHub facts:

| Fact | Value |
|---|---|
| Branch | `control-panel-prototype` |
| HEAD | `8a595e40869502f9ca658b5602115f9275a678df` |
| PR #5 | open, base `main`, not merged, mergeable `true` |
| CI run at `589dc0a` | `48925991999`, success |
| CI run at `8a595e4` | `48926187842`, success |
| Full unit suite at audit | 128 tests / 31 suites, 120 pass, 8 skipped, 0 fail |
| Browser suite | 72 passed in both dev and production preview |

The new Phase 2.4 documents use repository timestamps where they are available and label the
environment clock where it differs. They do not change the old reports.

---

## 2. Current system at a glance

### 2.1 Runtime topology that exists today

```mermaid
flowchart TB
  B[Owner browser<br/>same origin] --> RP[Reverse proxy / TLS<br/>deployment responsibility]
  RP --> APP[Express control plane<br/>single Node process]
  APP --> AUTH[Auth + RBAC<br/>owner session cookie]
  APP --> POLICY[Policy evaluator<br/>closed action catalog]
  APP --> APPROVAL[Approval service<br/>owner-bound, single-use]
  APP --> ORCH[Task orchestrator<br/>leases, retries, recovery]
  APP --> MGMT[Management service<br/>agents, models, workers, projects]
  APP --> DELEG[Delegation engine<br/>Stage 4.6 DAG]
  APP --> AUDIT[Audit logger<br/>append-only JSONL]
  APP --> SECRETS[Secrets manager<br/>AES-256-GCM vault]
  APP --> DB[(SQLite WAL<br/>migrations 1-4)]
  DELEG --> SANDBOX[Container sandbox<br/>Docker, network none]
  DELEG --> WORKER[AirLLM worker<br/>X-TEJAURA-Worker-Token]
  ORCH --> ROUTER[Model router<br/>registered local models]
  ROUTER --> WORKER
  AUTH --> ID[Encrypted identity store]
  SECRETS --> VAULT[Encrypted vault file]
```

The current deployment is a **modular monolith**: one TypeScript/Node control-plane process,
one SQLite database, local encrypted identity/vault files, optional local model workers, and a
Docker sandbox for bounded execution. There is no message broker, no conversation service, no
outbox, and no separate API gateway.

### 2.2 Verified backend capabilities

| Capability | Verified state | Notes |
|---|---|---|
| Owner setup/login/logout/recovery | **VERIFIED** | Argon2id, session cookies, recovery codes, MFA TOTP |
| Session and MFA management | **VERIFIED** | Profile, password change, session revoke, MFA enroll/toggle/remove |
| Transport enforcement | **VERIFIED** | HTTPS required outside loopback dev; 426 on failure |
| RBAC | **VERIFIED** | `owner`, `operator_readonly`, `agent_restricted`, `worker_service` |
| CSRF | **VERIFIED (with caveat)** | `X-TEJAURA-CSRF: 1` plus Origin/Referer host check; see security doc |
| API rate limit | **VERIFIED** | In-memory sliding window, 180 requests/minute/IP by default |
| Policy evaluation | **VERIFIED** | Closed action catalog; fail-closed |
| Approvals | **VERIFIED** | Owner-bound, non-self, single-use, expiry, exact resource/scope binding |
| Audit | **VERIFIED (local)** | Append-only JSONL, secret redaction, confined directory |
| Secrets | **VERIFIED (internal)** | Encrypted vault, environment provider, metadata-only inventory |
| SQLite persistence | **VERIFIED** | WAL, foreign keys, additive migrations 1-4 |
| Tasks | **VERIFIED** | Create/list/detail/cancel/retry; leases and recovery |
| Schedules | **VERIFIED** | Create/list/toggle |
| Managed agents | **VERIFIED** | CRUD-ish create/update/status/history |
| Managed models/workers | **VERIFIED** | Registry, enable/role, verify install, probe, worker approval |
| Managed projects | **VERIFIED** | Create/update/deploy/delete; deployment approval |
| Delegation | **VERIFIED** | Objective creation, DAG, queue, cancel, alerts, recovery |
| Execution jobs | **VERIFIED** | List/detail/cancel; logs |
| Audit/log queries | **VERIFIED (bounded)** | Last 100 audit events; system log projection |
| Backups | **VERIFIED (management snapshot)** | SHA-256 checked JSON snapshot; not full DB |

### 2.3 What does not exist

| Missing capability | Consequence for the prototype |
|---|---|
| Conversation and message tables | Chat history is local React state only |
| Conversation/message API | No server persistence, no multi-device continuity |
| SSE or streaming endpoint | Assistant text is a fixed local sample |
| Message citations and action references | Sample cards have no durable IDs |
| Project evidence, decisions, activity tables | Project detail is sample data |
| Project/objective linkage | `managed_projects` and `delegation_projects` are separate |
| Secret-vault HTTP API | Vault preview cannot create, rotate, or list real records |
| Unified work-item API | Tasks, execution jobs, and delegation tasks have separate routes |
| API versioning/OpenAPI | New clients must follow hand-written TypeScript types |
| Durable outbox/event bus | Audit and state changes are direct writes |
| Multi-owner scoping | Single owner assumed; most tables have no `owner_id` |
| Emergency stop | No durable owner-controlled stop path |
| Budget authority | No budget/reservation tables |
| Tool gateway | Sandbox policy exists; general tool broker does not |
| CSP/HSTS | Not set by the Express app; deployment must add them |
| Type drift | The legacy `SecretInventoryItem.source` type says `environment`/`encrypted_vault`, while the backend returns `env`/`vault`; the new contract must use backend values and map explicitly |

---

## 3. Integration principles

These are non-negotiable for Phase 2.5 and later:

1. **Additive first.** Do not replace `core/policy`, `core/approvals`, `core/audit`,
   `core/auth`, or `core/secrets`. Extend them behind their existing interfaces.
2. **The chat surface is not an authority.** A message may propose work. It cannot approve,
   deploy, publish, grant permission, or execute an L3/L4 action.
3. **Server-derived identity.** The client never supplies `owner_id`, `role`,
   `trusted_autonomy_level`, `approval_status`, `scope`, or `approved: true`.
4. **One owner, one control plane, one writer.** Keep the single-owner SQLite model until a
   documented trigger for PostgreSQL and multi-owner isolation is met.
5. **No fake data in production.** If a record is unavailable, show an honest empty/error
   state. Do not fall back to sample conversations, sample approvals, or fabricated health.
6. **Every privileged action is auditable.** A write that cannot be audited must fail closed,
   matching the existing approval and secret behavior.
7. **No paid model fallback.** A local model failure may queue or degrade; it may not silently
   call a paid third-party API.
8. **Model output is untrusted.** It cannot change policy, registry entries, approvals, or
   configuration, and it cannot call tools directly.
9. **Same-origin browser contract.** Keep cookie auth, CSRF header, no CORS, and the 64KB
   default body limit. Large content uses artifacts, not a raised JSON limit.
10. **Explicit status labels.** A document or UI claim is `VERIFIED`, `PROPOSED`,
    `IMPLEMENTED BUT NOT TESTED`, or `NOT IMPLEMENTED`. Never infer production readiness from
    a green prototype test.

---

## 4. Target integration architecture

### 4.1 Logical components

```mermaid
flowchart LR
  UI[Chat-first owner UI] --> API[API boundary<br/>auth • CSRF • limits]
  API --> CONV[Conversation service<br/>new]
  API --> APPROVAL[Approval service<br/>existing]
  API --> PROJECT[Project service<br/>existing + read model]
  API --> AGENT[Agent management<br/>existing]
  API --> MODEL[Model management<br/>existing]
  API --> VAULT[Secret metadata service<br/>new HTTP surface]
  API --> AUDITQ[Audit query service<br/>existing + projection]
  API --> SYS[System overview<br/>existing]

  CONV --> ROUTER[Model router / chat orchestrator<br/>new integration]
  ROUTER --> MW[Model worker client<br/>existing AirLLM path]
  ROUTER --> LIFECYCLE[Lifecycle + circuit breaker<br/>existing]
  ROUTER --> POL[Policy evaluator<br/>existing]

  APPROVAL --> DB[(SQLite WAL)]
  PROJECT --> DB
  AGENT --> DB
  MODEL --> DB
  CONV --> DB
  AUDITQ --> AUD[(JSONL audit)]
  VAULT --> SV[(Encrypted vault)]
  MW --> WORKER[Local model worker]
  CONV -->|action card only| APPROVAL
  PROJECT -->|deploy approval| APPROVAL
  AGENT -->|task approval| APPROVAL
```

### 4.2 New service boundaries

| Component | Responsibility | Must not do |
|---|---|---|
| **Conversation service** | Store conversations/messages, title/search/archive, attach citations and action refs | Approve, execute, or mutate project/agent/model records |
| **Chat orchestrator** | Build bounded prompt, route to an allowed local model, stream result, record routing metadata | Invent approvals, bypass policy, call tools directly |
| **Work-item projection** | Normalize orchestrated tasks, execution jobs, delegation tasks, and project approvals into one read model | Replace the underlying task stores |
| **Project read model** | Add evidence, decisions, activity, and linked objectives | Merge managed projects with delegation objectives silently |
| **Secret metadata service** | List/create/rotate metadata and secret references | Return raw secret values to the browser by default |
| **Audit query projection** | Query audit and task/execution events with filters | Rewrite or delete audit records |

### 4.3 Why a modular monolith remains correct

- The existing control plane is one writer with SQLite WAL. That is appropriate for one owner
  and one node.
- Conversation volume is low compared with evidence/memory workloads that would justify
  PostgreSQL. A separate chat microservice would add auth, deployment, and consistency cost
  without a current scaling need.
- Approvals and audit must stay in the same transaction boundary as state changes where
  possible. Splitting them prematurely creates distributed-consistency failure modes.
- The AirLLM worker and sandbox are already separate for isolation. That is the correct
  boundary.

The migration trigger to PostgreSQL remains the one in
[`DATA_MODEL_AND_EVENT_FLOWS.md`](./DATA_MODEL_AND_EVENT_FLOWS.md): multi-writer/remote
orchestration, evidence/memory corpus requiring pgvector, row-level security or multi-owner,
or a managed backup/replication requirement.

---

## 5. Prototype-to-backend capability map

The prototype has nine user-facing areas. The table below is the integration contract between
the UX and the backend.

| Prototype area | Current prototype behavior | Verified backend | Required addition | Status |
|---|---|---|---|---|
| **Chat home** | Local empty state, suggestions insert text | None | Conversation create/list, model routing | **NOT IMPLEMENTED** |
| **Chat history** | Local sample conversations, rename/archive/delete, search | None | Conversation table, owner-scoped search, soft delete | **NOT IMPLEMENTED** |
| **Chat thread** | Fixed local assistant response, stop timer | No message API | Message table, SSE stream, stop, citations, action refs | **NOT IMPLEMENTED** |
| **Project History** | Sample projects, filters, evidence progress | `managed_projects` + `delegation_projects` | Read model, evidence/decision/activity tables, explicit link | **PARTIAL** |
| **Project detail** | Evidence, tasks, decisions, activity, agents | Project CRUD/deploy; task stores separate | Project read model; optional objective link | **PARTIAL** |
| **AI & Agents — agents** | Sample roster, capabilities, assigned tasks | `managed_agents`, `agent_execution_jobs` | Capability/current-task read model; no fake health | **PARTIAL** |
| **AI & Agents — models** | Category placeholders, no connection | Model registry, workers, probes, lifecycle | Category/capability mapping, routing preview | **PARTIAL** |
| **Approvals** | Inert sample cards | `GET /api/approvals`, `POST /api/approvals/:id/decide` | Detail endpoint, subject typing, pending count, no inline approve | **PARTIAL** |
| **Secret Vault** | Masked sample records | Encrypted vault + metadata inventory | HTTP metadata surface; no reveal by default | **NOT IMPLEMENTED** |
| **Settings / security** | Local preferences, production link | Auth/profile/session/MFA endpoints | Wire owner identity; keep prototype prefs local or persist separately | **PARTIAL** |

### 5.1 Chat is a new domain, not a new authority

The conversation service stores text and references. It does not own execution state. When a
message proposes an action, the server creates a typed `action_ref`:

```ts
type ActionRef =
  | { kind: 'approval'; id: string }
  | { kind: 'task'; id: string }
  | { kind: 'project'; id: string }
  | { kind: 'mission_draft'; id: string }
  | { kind: 'delegation_task'; id: string };
```

The UI renders the reference as a card. Clicking it opens the existing owner surface
(Approval Inbox, Task Center, Project detail, or a future mission review). It never adds an
inline approve button.

### 5.2 Projects must not be silently merged

`managed_projects` is the owner-managed project/site record. `delegation_projects` is a Stage
4.6 objective container. They have different lifecycles and different approval semantics.
The integration must:

- keep them separate;
- add an explicit nullable link (`managed_project_id` on the objective, or a join table);
- show an objective as an objective until the link exists;
- never infer a link from a name or slug.

### 5.3 Agents are definitions plus runtime state

The prototype shows capabilities and assigned tasks. The backend has:

- `managed_agents` for owner-managed definitions;
- `agent_execution_jobs` and `agent_execution_logs` for execution;
- `delegation_tasks` and `department_agent_state` for Stage 4.6 work.

There is no `capabilities` column on `managed_agents` and no `current_task_id` column. The
integration must derive those from the relevant store, or add a read model. It must not copy
a stale `currentTask` string into the agent definition.

### 5.4 Models need a category adapter

The prototype's model categories (reasoning, coding, retrieval, vision, operations,
evaluation) are not columns in `managed_models`. The backend has `modality`, `capabilities`,
`runtime_type`, `compatibility_status`, and `availability`. The integration should map:

| Prototype label | Backend source |
|---|---|
| Reasoning | `capabilities` includes `reasoning` |
| Coding | `capabilities` includes `code` |
| Embedding + retrieval | `capabilities` includes `embeddings` |
| Vision | `modality` is `vision`/multimodal and a verified execution path exists |
| Operations | `capabilities` includes `chat`/`tool_calling` |
| Evaluation | model role / evaluation metadata, not a runtime model by itself |

A category with no registered, enabled, verified model must show **Not connected**, not a
placeholder that looks live.

---

## 6. Primary data flows

### 6.1 Chat message to streamed answer

```mermaid
sequenceDiagram
  participant O as Owner
  participant UI as Chat UI
  participant API as API
  participant C as Conversation service
  participant P as Policy
  participant R as Chat orchestrator
  participant M as Model worker
  participant A as Audit
  O->>UI: Send message
  UI->>API: POST /api/v1/conversations/:id/messages
  API->>API: Authenticate session + CSRF + body limits
  API->>C: Append user message + pending assistant + generation job (idempotency key)
  C->>P: Preflight model:invoke_local
  P-->>C: allow or deny
  C-->>API: message_id + stream_url
  API-->>UI: 202 accepted
  API->>R: Start committed generation job (not the GET stream)
  UI->>API: GET /api/v1/messages/:id/stream (SSE, attach/replay only)
  R->>M: Infer with bounded prompt
  M-->>R: Untrusted output
  R-->>API: delta events
  API-->>UI: message.delta / message.citation / message.done
  R->>A: audit model.routed + message.completed
  C->>C: Conditional terminal update to pending/streaming assistant row
```

Critical ordering:

1. Authenticate and authorize before parsing a model request.
2. Persist the user message, pending assistant placeholder, and generation job in one
   transaction before returning the stream URL.
3. Run policy preflight before the model call.
4. The `GET` stream only attaches or replays. It never starts generation.
5. A terminal transition is conditional on `status IN ('pending','streaming')`, so exactly
   one worker can finalize the assistant row.
6. Audit the routing decision and the terminal outcome.
7. If audit write fails, the terminal state must not claim success.

### 6.2 Approval decision to execution

```mermaid
sequenceDiagram
  participant O as Owner
  participant UI as Approval Inbox
  participant API as API
  participant AP as Approval service
  participant EX as Executor
  participant A as Audit
  O->>UI: Approve exact request
  UI->>API: POST /api/v1/approvals/:id/decide
  API->>API: Owner session + approval:decide
  API->>AP: decideApproval (non-self, designated owner)
  AP->>A: approval.decided
  AP-->>API: approved record
  API->>EX: Consume and execute bound action
  EX->>AP: verifyAndConsumeApproval
  AP-->>EX: exact scope/environment match
  EX->>A: approval.consumed + execution outcome
  API-->>UI: decision + execution state
```

The reviewer and executor are separate. The owner decides; the control-plane requester
consumes and executes. A self-approval or a mismatched resource/scope/environment fails
closed.

### 6.3 Project deployment

Existing behavior is preserved:

1. `POST /api/projects/:id/deploy` with no `approval_id` creates a pending approval for
   staging/production and sets the project to `pending_approval`.
2. The owner decides in the Approval Inbox.
3. Approval of a project request consumes the approval and marks the project deployed.
4. Rejection returns the project to `draft` and records an error entry.

The integration should keep this behavior and add a typed subject field so prefix-based
routing (`proj_`, `dtask_`) is no longer the only discriminator.

### 6.4 Agent/delegation task

1. `POST /api/stage46/projects` creates a delegation project and root task.
2. The owner or scheduler calls `POST /api/stage46/queue/process`.
3. The engine claims queued tasks, re-authorizes each action, and may request approval.
4. `POST /api/approvals/:id/decide` routes a `dtask_` approval to the delegation engine.
5. The engine consumes the approval at execution time and records events.
6. Cancellation cancels the task tree; recovery requeues interrupted work.

### 6.5 Secret metadata

1. The owner lists secret metadata.
2. The owner creates a secret by submitting a value over HTTPS.
3. The server validates the key/scope, encrypts with AES-256-GCM, writes atomically, and
   audits metadata only.
4. The browser receives metadata, never the value.
5. An execution component receives a short-lived reference or resolves the value server-side.
6. No agent and no frontend can read the raw value.

---

## 7. Conversation integration design

### 7.1 Domain model

The proposed additive model is defined in the API contracts and data-model documents. At the
architecture level:

- `conversations` belongs to one owner and optionally one managed project and one agent.
- `messages` belongs to one conversation and has a role, content, status, and timestamps.
- `message_citations` stores source references, not fetched page bodies.
- `message_action_refs` stores a typed reference to an approval/task/project/mission.
- `conversation_events` stores state changes for audit/replay (created, renamed, archived,
  deleted, message appended, stream terminal).

### 7.2 Status model

| Layer | States |
|---|---|
| Conversation | `active`, `archived`, soft-deleted |
| User message | `pending`, `sent`, `failed` |
| Assistant message | `pending`, `streaming`, `complete`, `failed`, `stopped` |
| Stream | `connecting`, `open`, `reconnecting`, `closed` |
| Action ref | `pending`, `approved`, `rejected`, `expired`, `executed`, `failed` |

The UI may optimistically show a pending user message. The server response is authoritative.
A failed send keeps the user text and offers Retry. A stopped stream keeps partial text and
marks it `stopped`; it does not pretend the answer completed.

### 7.3 Search and pagination

- Conversation list: cursor pagination by `(updated_at, conversation_id)`.
- Message list: cursor pagination by `(created_at, message_id)`.
- Search: owner-scoped; searches title and message content; archived results excluded unless
  requested.
- No cross-project or cross-owner retrieval.
- The 150ms debounce and grouping in the prototype are UI behavior, not a backend contract.

### 7.4 Attachments

The prototype shows attachment chips but does not upload. Integration must:

- use an artifact service with a server-generated ID;
- enforce type and size limits;
- store an immutable hash;
- never accept an arbitrary filesystem path;
- never execute an attachment;
- treat extracted text as untrusted input;
- keep the 64KB JSON limit for message text and send binary content separately.

---

## 8. Model routing integration

### 8.1 What exists

- `LocalModelRegistry` stores model metadata.
- `HardwareManager` checks node fit.
- `ModelLifecycleManager` enforces concurrency, queueing, and a circuit breaker.
- `ModelRouter` filters disabled/unverified/unavailable models and routes to an eligible local
  model. It explicitly sets `paid_api_fallback_used: false`.
- `RuntimeManager` talks to trusted local endpoints.
- `AirLlmModelWorker` is a direct worker client. The delegation engine contains an unused
  `tryModelJson` helper that would use `definition.preferred_model_ids[0]` when
  `input.use_model === true`.
- The deterministic delegation handlers do not call `tryModelJson`; they do not currently
  route reasoning through `preferred_model_ids[0]` and do not use `backup_model_ids`.
- The chat orchestrator must use `ModelRouter`, not this helper.

### 8.2 Integration gap

The chat path must not call `AirLlmModelWorker` directly with an arbitrary model name. It
must go through a chat orchestrator that:

1. validates the requested capability and context budget;
2. checks the owner's policy (`model:invoke_local`);
3. asks `ModelRouter` for an eligible model;
4. acquires a lifecycle slot;
5. calls the runtime with the selected model;
6. records routing, rejected candidates, latency, and terminal state;
7. returns an honest `unavailable`/`queued` result when no model is eligible.

### 8.3 Fallback policy

- **Allowed:** fallback from a failed primary to another **registered, enabled, verified,
  compatible** local model, if the owner has enabled that fallback and the model is in the
  agent's `backup_model_ids` or the route's allowlist.
- **Not allowed:** paid third-party API fallback, an unregistered model, an unverified model,
  a disabled model, a model outside the owner's allowlist, or a silent model substitution
  that is not reported to the UI.
- Every fallback must be visible in the response metadata (`fallback_used`, `from_model_id`,
  `to_model_id`, `reason`) and in audit.

### 8.4 Streaming

The current runtime adapters are non-streaming (`supports_chat_inference` is true, streaming
is false). Phase 2.6 should add an SSE stream at the control-plane boundary even if the
worker returns a complete response:

- `message.start`
- `message.delta` (one or more chunks)
- `message.citation`
- `message.action`
- `message.done`
- `message.error`

If the worker cannot stream, the control plane can emit a single delta followed by `done`.
The UI contract does not depend on token-level streaming.

### 8.5 Degraded mode

| Condition | Behavior |
|---|---|
| No registered model | `MODEL_UNAVAILABLE`, no fabricated answer |
| Model disabled | `MODEL_DISABLED`, offer settings link |
| Model unverified | `MODEL_NOT_VERIFIED`, no invocation |
| Worker offline | `WORKER_OFFLINE`, offer retry/queue |
| Circuit open | `CIRCUIT_OPEN`, show cooldown |
| Queue full | `QUEUE_FULL`, retain message as failed/retryable |
| Timeout | `MODEL_TIMEOUT`, retain partial text if any |
| Policy denied | `POLICY_DENIED`, do not call the model |

---

## 9. Work-item and task integration

### 9.1 Three existing task families

| Family | Store | Route family | Use |
|---|---|---|---|
| Orchestrated task | `tasks` | `/api/tasks` | Generic owner-requested work |
| Agent execution job | `agent_execution_jobs` | `/api/execution/jobs` | Sandboxed agent execution |
| Delegation task | `delegation_tasks` | `/api/stage46/tasks` | Multi-agent objective DAG |

### 9.2 Read-model approach

Do not merge the tables. Add a `WorkItemSummary` adapter with:

```ts
interface WorkItemSummary {
  id: string;
  kind: 'task' | 'execution_job' | 'delegation_task';
  title: string;
  status: string;
  project_id: string | null;
  agent_id: string | null;
  approval_id: string | null;
  created_at: string;
  updated_at: string;
  source_route: string;
}
```

The adapter is read-only. Actions still go to the owning route. This avoids a risky rewrite
and preserves existing task semantics.

### 9.3 Status mapping

| UI label | Task | Execution job | Delegation task |
|---|---|---|---|
| Queued | `queued` | `queued` | `CREATED`, `VALIDATING`, `QUEUED` |
| Running | `running` | `running` | `ASSIGNED`, `RUNNING`, `RETRYING` |
| Waiting for approval | `waiting_for_approval` | `permission_decision=require_approval` | `WAITING_FOR_APPROVAL` |
| Complete | `succeeded` | `completed` | `COMPLETED` |
| Failed | `failed` | `failed` | `FAILED` |
| Cancelled | `cancelled` | `cancelled` | `CANCELLED` |

The mapping is a presentation adapter. The source status is always returned alongside the
display label.

---

## 10. Approvals integration

### 10.1 Existing strengths to preserve

- Only the designated owner may decide.
- Requester cannot approve their own request.
- Only `pending` can transition.
- Expiry is enforced before decision.
- Resource, scope, task, and environment must match exactly.
- Single-use consumption is recorded.
- Audit failure blocks the action.

### 10.2 Required additions

1. **Typed subject.** Add `subject_type` (`task`, `project`, `delegation_task`, `mission`,
   `worker`, `model`) and `subject_id`. Keep `task_id` for compatibility.
2. **Detail endpoint.** `GET /api/v1/approvals/:id` for the approval card and decision screen.
3. **Filtered list.** Status, subject type, environment, and date filters with pagination.
4. **Pending count.** A cheap owner-scoped count for the top-bar badge.
5. **Decision idempotency.** A repeated decision returns the existing terminal record or a
   deterministic `409 APPROVAL_ALREADY_DECIDED`; it must not execute twice.
6. **Step-up policy.** The security design proposes an optional recent-MFA requirement for
   L4 approvals; this is a decision for Phase 2.7, not a silent change now.

### 10.3 Routing

Replace string-prefix dispatch with explicit `subject_type`. Keep a compatibility branch for
existing `proj_`/`dtask_` records until migrated. Never infer authority from an ID prefix.

---

## 11. Projects integration

### 11.1 Existing project behavior

`managed_projects` supports:

- name, slug, type, description, domain, workspace path, environment;
- deployment status and health;
- assigned agent IDs;
- recent changes and recent errors;
- pending approval ID;
- deploy and delete actions.

### 11.2 Missing detail data

The prototype's project detail shows:

- evidence checks with verified/missing state;
- tasks with owner and evidence;
- decisions with owner and date;
- activity history;
- progress derived from evidence.

Only tasks/approvals/audit can be derived from existing stores. Evidence, decisions, and
activity need additive tables or a read model. They must not be generated from model output
without evidence semantics.

### 11.3 Project/objective link

Add an explicit link, for example:

```sql
ALTER TABLE delegation_projects ADD COLUMN managed_project_id TEXT NULL;
CREATE INDEX idx_delegation_projects_managed
  ON delegation_projects (managed_project_id);
```

The link is owner-created or owner-confirmed. A project detail page may show linked objectives
only after the link exists.

---

## 12. Vault integration

### 12.1 Current state

- `SecretsManager` supports environment and encrypted vault backends.
- `system/overview` exposes metadata only.
- There is no `/api/secrets` or `/api/vault` route.
- The prototype shows masked sample records only.

### 12.2 Proposed HTTP surface

- `GET /api/v1/vault` — metadata only (`key`, `scope`, `source`, `present`, timestamps).
- `POST /api/v1/vault` — create a secret (value in request body, HTTPS only).
- `POST /api/v1/vault/:key/rotate` — replace value, preserve `created_at`.
- `DELETE /api/v1/vault/:key` — soft-delete or hard-delete with L4 and audit.
- `POST /api/v1/vault/:key/test` — optional connectivity test through the owning adapter, not
  a raw reveal.

**No reveal endpoint in the first integration phase.** The browser never receives a secret
value. If a break-glass reveal is ever added, it must be a separate L4 action with recent
MFA, a short-lived one-time token, explicit audit, and a UI that does not cache the value.

### 12.3 Secret references

Agents and tools receive a reference such as `vault:OPENAI_COMPAT_KEY`, resolved by the
server-side tool gateway. They never receive the value in a prompt, log, event, or model
context.

---

## 13. Audit and observability integration

### 13.1 Existing audit

- JSONL append-only file under the state directory.
- `0600` file mode, directory confinement, symlink refusal.
- Secret-like keys and values are redacted.
- Audit failure blocks approval/secret actions.
- Query route returns the last 100 events, reversed.

### 13.2 Required additions

- A query projection with `actor_id`, `resource_type`, `resource_id`, `action`, `outcome`,
  `from`, `to`, `correlation_id`, cursor, and limit.
- A request/correlation ID returned in every error envelope.
- A hash chain or external anchor for tamper evidence in a later phase.
- Separate retention for audit, conversation content, task events, and artifacts.
- A visible `audit.write_failed` signal and owner alert.

### 13.3 Correlation

Every request already receives `corr_http_*` in the server. The integration should:

- accept an optional `X-Request-Id` from trusted same-origin clients;
- generate one if absent;
- include it in audit metadata and error responses;
- never accept a client-supplied actor or approval identity from the same header.

---

## 14. Failure and degraded-mode behavior

| Failure | UI behavior | Server behavior |
|---|---|---|
| Session expired | Return to auth; preserve draft | `401 SESSION_EXPIRED`; no mutation |
| CSRF missing/mismatch | Inline error; do not retry blindly | `403 CSRF_*` |
| Rate limited | Show countdown; disable send | `429 RATE_LIMITED`, `Retry-After` |
| Payload too large | Inline error; keep text | `413 PAYLOAD_TOO_LARGE` |
| Validation error | Field-level error | `400 VALIDATION_FAILED` with details |
| Not found | Empty/not-found route | `404 *_NOT_FOUND` |
| Conflict | Refresh and show current state | `409 VERSION_CONFLICT` / terminal state |
| Approval required | Show approval card/link | `202 APPROVAL_REQUIRED` with approval ID |
| Policy denied | Show reason; no retry loop | `403 POLICY_DENIED` |
| Model unavailable | Honest unavailable state | `503 MODEL_UNAVAILABLE` |
| Worker offline | Queue/retry affordance | `503 WORKER_OFFLINE` |
| Audit failure | Fail closed; show error | `500 AUDIT_STORAGE_FAILURE` |
| Network offline | Cached read-only + queued draft | No server write |
| SSE disconnect | Reconnect and resume from last event | Stream replay by `Last-Event-ID` |

No failure may cause a duplicate approval decision, a duplicate external effect, or a
fabricated success.

---

## 15. Phased integration plan

Detailed phases and acceptance gates are in
[`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](./PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md). The summary:

| Phase | Scope | Must not do |
|---|---|---|
| 2.5 | Conversation persistence, list/detail, rename/archive/delete | No streaming, no model call |
| 2.6 | Chat orchestration, local model routing, SSE, stop | No paid fallback, no tool execution |
| 2.7 | Approval detail, typed subjects, work-item read model | No inline approval in chat |
| 2.8 | Project read model, evidence/decision/activity, objective link | No silent project merge |
| 2.9 | Agent/model live state, routing preview, health | No fake current task or health |
| 2.10 | Vault metadata API, create/rotate, secret references | No browser secret reveal |
| 2.11 | Hardening, audit query, retention, backup, rollout | No weakening of existing gates |

Each phase is independently shippable behind a feature flag. A failed phase leaves the
existing dashboard and prototype intact.

---

## 16. Acceptance criteria for the integration

A phase is not complete because a screen renders. It is complete only when:

1. The endpoint has a versioned contract and schema validation.
2. The endpoint is owner-authenticated and RBAC-checked.
3. The mutation is CSRF-protected and idempotent where required.
4. The database write and audit write have a defined failure behavior.
5. The UI has loading, empty, error, offline, and retry states.
6. The server rejects client-supplied identity, role, approval, scope, and autonomy fields.
7. The tests cover the happy path and at least one denial/conflict path.
8. The existing auth, approval, audit, policy, and project tests still pass.
9. The status is reported honestly as `VERIFIED` only for executed tests.
10. A rollback path exists (feature flag, additive migration, or both).

---

## 17. Open decisions

These are intentionally unresolved until the owner or a later phase decides them:

1. Should conversation drafts persist server-side or only in browser storage?
2. Should conversations be project-scoped by default or optionally linked?
3. Should the chat path use `ModelRouter` directly or a dedicated `ChatOrchestrator` wrapper?
4. Which model categories are owner-visible before evaluation records exist?
5. Should L4 approvals require recent MFA/step-up, and what freshness window is acceptable?
6. Is a break-glass secret reveal ever allowed, or is server-side resolution sufficient?
7. When does the deployment add PostgreSQL, and what is the dual-run plan?
8. What is the retention period for conversation content, citations, and attachments?
9. Should project evidence be manually entered, task-derived, or both?
10. Should the emergency stop be a database flag, a file flag, or both?

---

## 18. Non-goals

This phase does not:

- implement conversation, message, streaming, vault, or evidence tables;
- change any production route, schema, auth behavior, or UI;
- add a paid model, dependency, or external service;
- deploy or merge anything;
- claim that the prototype is production-ready;
- claim that physical GPU inference, multi-owner isolation, or WORM audit exists.

---

## 19. Related documents

- [`CONTROL_PANEL_UX_BLUEPRINT.md`](./CONTROL_PANEL_UX_BLUEPRINT.md) — UX target.
- [`PHASE_2_4_API_CONTRACTS.md`](./PHASE_2_4_API_CONTRACTS.md) — endpoint and schema design.
- [`PHASE_2_4_SECURITY_DESIGN.md`](./PHASE_2_4_SECURITY_DESIGN.md) — threat model and controls.
- [`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](./PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md) — schema and migration sequence.
- [`EXISTING_STAGE46_GAP_ANALYSIS.md`](./EXISTING_STAGE46_GAP_ANALYSIS.md) — verified baseline.
- [`DATA_MODEL_AND_EVENT_FLOWS.md`](./DATA_MODEL_AND_EVENT_FLOWS.md) — target event/data model.
- [`SECURITY_AND_GOVERNANCE_MODEL.md`](./SECURITY_AND_GOVERNANCE_MODEL.md) — target security model.
