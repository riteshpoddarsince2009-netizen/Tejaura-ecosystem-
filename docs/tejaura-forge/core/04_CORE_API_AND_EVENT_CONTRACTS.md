# TEJAURA Core — API and Event Contracts

**Status:** Target contracts. The existing `/api` owner API is **VERIFIED**; `/api/v1`
conversation, project, memory, provider, integration, and workflow contracts are
**PROPOSED**.

This document resolves the Phase 2.4 contract contradictions that block implementation:
H1 (state-changing GET stream), H2 (assistant-message persistence), and H6 (idempotency
migration). It also defines the namespace policy that prevents duplicate write paths.

---

## 1. API namespace policy

| Surface | Purpose | Rule |
|---|---|---|
| `/api` | Existing Stage 3–4.6 owner API | Preserve. Do not duplicate existing mutations under `/api/v1`. |
| `/api/v1` | Versioned core API for new domains | Conversations, messages, stream, memory, evidence, providers, integrations, missions, workflows. |
| `/api/v1/read/*` | Optional versioned read models over existing domains | Read-only projections only; no second write path. |

The Phase 2.4 contract duplicated projects, agents, models, and approvals under `/api/v1`.
That is not allowed. Before implementation, choose one of:

1. Keep existing mutations on `/api` and add `/api/v1/read/projects` etc. as projections.
2. Move a resource to `/api/v1` with a documented compatibility alias and a deprecation
   window.

Do not expose two independent write paths for the same record.

---

## 2. Common conventions

### 2.1 Request headers

| Header | Required | Purpose |
|---|---|---|
| `Cookie` | Yes for owner routes | Session cookie; `HttpOnly`, `Secure`, `SameSite` per transport mode |
| `X-TEJAURA-CSRF: 1` | Yes on non-GET/HEAD/OPTIONS | CSRF header |
| `Origin` or `Referer` | Yes on state-changing browser requests | Origin check; absence should not be treated as trusted |
| `Idempotency-Key` | Required on declared mutations | Replay-safe create/send/deploy/vault operations |
| `If-Match` | Required on versioned update/delete | Optimistic concurrency |
| `Accept: text/event-stream` | Required for SSE attach | Stream negotiation |

### 2.2 Response envelope

```json
{
  "ok": true,
  "data": {},
  "correlation_id": "corr_..."
}
```

Errors:

```json
{
  "ok": false,
  "code": "VALIDATION_FAILED",
  "message": "Human-readable, sanitized message.",
  "correlation_id": "corr_...",
  "details": {},
  "retryable": false,
  "approval_id": null
}
```

No stack traces, secrets, raw provider responses, or internal paths.

### 2.3 Idempotency

Required on:

- `POST /api/v1/conversations`
- `POST /api/v1/conversations/:id/messages`
- `POST /api/v1/projects/:id/deploy`
- `POST /api/v1/vault` and `/api/v1/vault/:key/rotate`
- future external-effect endpoints

Rules:

1. Hash `owner_id + route + Idempotency-Key`.
2. Store `request_hash`, `response_status`, `response_json`, `created_at`, `expires_at`.
3. Same key + same body returns the stored response.
4. Same key + different body returns `409 IDEMPOTENCY_KEY_REUSED`.
5. Keys expire after 24 hours by default.
6. A duplicate must never create a second message, deployment, or secret rotation.

The Phase 2.4 schema must add `request_hash` and `response_json`; a `response_body_hash`
alone is insufficient to replay a response. Migration 6 is assigned to M2, before message
send is enabled.

### 2.4 Optimistic concurrency

- Versioned resource responses include `version`.
- `GET`/`HEAD` response includes `ETag: "<version>"`.
- `PATCH`/`DELETE` require `If-Match`.
- Mismatch returns `409 VERSION_CONFLICT`.
- The client transport must expose `etag` and accept `ifMatch`/`idempotencyKey`. H5 is not
  resolved until this is implemented and tested.

---

## 3. Authentication and owner context

- Owner identity comes from the session, never from a request body.
- `owner_id` in a request body is ignored or rejected.
- `GET /api/auth/status`, login, logout, MFA, recovery, and session routes remain on
  `/api`.
- L4 approval decisions require a recent owner session; step-up MFA is **PROPOSED** and
  unscheduled until M1/M8 policy work.
- Passkey HTTP enrollment/assertion routes do **not** exist today; the verifier module is
  not an HTTP feature.

---

## 4. Conversation and message API

### 4.1 Resource shapes

```ts
interface ConversationSummary {
  conversation_id: string;
  title: string;
  project_id: string | null;
  status: 'active' | 'archived';
  model_role: string | null;
  agent_id: string | null;
  last_message_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

interface Message {
  message_id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  status: 'pending' | 'streaming' | 'complete' | 'failed' | 'cancelled';
  content: string;
  finish_reason: string | null;
  model_id: string | null;
  provider_id: string | null;
  usage: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } | null;
  citations: Citation[];
  attachments: Attachment[];
  created_at: string;
  updated_at: string;
}
```

### 4.2 Routes

| Method | Route | Purpose | Idempotency | Concurrency |
|---|---|---|---|---|
| `GET` | `/api/v1/conversations` | List owner conversations | No | No |
| `POST` | `/api/v1/conversations` | Create conversation | Yes | No |
| `GET` | `/api/v1/conversations/:id` | Detail | No | No |
| `PATCH` | `/api/v1/conversations/:id` | Rename/archive | No | `If-Match` |
| `DELETE` | `/api/v1/conversations/:id` | Soft delete | No | `If-Match` |
| `GET` | `/api/v1/conversations/:id/messages` | List messages | No | No |
| `POST` | `/api/v1/conversations/:id/messages` | Append user message and start generation | Yes | No |
| `POST` | `/api/v1/messages/:id/stop` | Stop generation | Yes | No |
| `GET` | `/api/v1/messages/:id/stream` | Attach/replay SSE | No | No |
| `GET` | `/api/v1/conversations/search` | Search owner conversations | No | No |

`/api/v1/conversations/search` must be registered before `/api/v1/conversations/:id` or
served by an exact-match router to avoid route shadowing.

### 4.3 Message append transaction (H1/H2)

`POST /api/v1/conversations/:id/messages` is the only generation start:

1. Authenticate owner and verify conversation ownership.
2. Validate body, idempotency key, and attachment references.
3. In one transaction:
   - insert the user message (`status = complete`);
   - insert the assistant placeholder (`status = pending`, empty content);
   - create the generation job with the idempotency key;
   - append a `message.created` event for both messages;
   - commit.
4. Return `202` with the user message, the pending assistant message, and
   `stream_url = /api/v1/messages/{assistant_id}/stream`.
5. The worker consumes the generation job and appends stream events.
6. On terminal outcome, a conditional update finalizes the assistant message exactly once.

`GET /api/v1/messages/:id/stream`:

- authenticates and authorizes the owner;
- verifies the message exists and belongs to the owner;
- **never starts inference**;
- replays persisted events after `Last-Event-ID` and then attaches to the running job;
- returns `404`/`403` for missing/unowned messages;
- returns `409 MESSAGE_NOT_STREAMING` if the message is already terminal and replay is
  unavailable.

A second concurrent stream open must not create a second generation.

### 4.4 Stop generation

`POST /api/v1/messages/:id/stop`:

- requires CSRF and idempotency;
- verifies owner and message state;
- requests cancellation through the job/worker;
- persists a `message.cancelled` event and finalizes `status = cancelled`;
- is idempotent for an already terminal message.

---

## 5. Approval API

Existing `/api/approvals` and `/api/approvals/:id/decide` remain canonical. Do not add a
second v1 write path.

Required additive fields:

- `subject_type`: `task | project | deployment | vault | agent | model | integration | mission`
- `subject_id`
- `version`
- `decision_reason` (independent of request `reason`)
- `decided_at` / `decided_by` already exist as `reviewed_at` / `reviewed_by`

Decision contract:

```json
{
  "decision": "approved",
  "reason": "Owner-approved staging deploy after reviewing test evidence.",
  "expected_version": 3
}
```

Rules:

- only the designated owner may decide;
- requester cannot decide;
- agent cannot decide;
- expired approval transitions to `expired` and cannot be approved;
- single-use approval is consumed once and bound to task/action/environment/resource/
  permission;
- audit failure blocks the decision;
- `reason` remains the request rationale; `decision_reason` stores the decision rationale.

---

## 6. Project, memory, provider, integration APIs

### 6.1 Projects

| Method | Route | Notes |
|---|---|---|
| `GET` | `/api/v1/read/projects` | Read model; no duplicate write path |
| `GET` | `/api/v1/read/projects/:id` | Detail with evidence, decisions, activity |
| `POST` | `/api/projects` | Existing canonical create/update |
| `POST` | `/api/projects/:id/deploy` | Existing owner-gated deploy |

Project detail exposes `version`, `evidence`, `tasks`, `decisions`, `activity`, and
`linked_delegation_project_id`. `proj_` and `dproj_` identifiers are explicitly labelled.

### 6.2 Memory and evidence

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/v1/memory/search` | Permission-aware retrieval |
| `POST` | `/api/v1/memory` | Owner/agent memory write under policy |
| `DELETE` | `/api/v1/memory/:id` | Soft delete/expiry |
| `GET` | `/api/v1/evidence/sources` | List sources |
| `POST` | `/api/v1/evidence/sources` | Add a source |
| `POST` | `/api/v1/evidence/claims/:id/verify` | Record verification |

Retrieval requires `project_id` for project-private layers. Cross-project retrieval
requires an explicit grant and is audited.

### 6.3 Providers and models

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/v1/providers` | List provider status (no secrets) |
| `POST` | `/api/v1/providers` | Add provider; credential goes to vault |
| `POST` | `/api/v1/providers/:id/test` | Validate connection |
| `POST` | `/api/v1/providers/:id/discover` | Discover models |
| `POST` | `/api/v1/providers/:id/models/:modelId/test` | Test a model |
| `PATCH` | `/api/v1/providers/:id` | Enable/disable/update |
| `POST` | `/api/v1/model-roles/:role` | Assign a model to a role |
| `GET` | `/api/v1/model-roles` | Read role assignments |

Provider add/update requires owner authority. Credentials are never returned. A provider
test must not execute a paid request unless the owner explicitly enabled billing and the
budget policy allows it.

### 6.4 Integrations and tools

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/v1/integrations` | List integrations and health |
| `POST` | `/api/v1/integrations` | Add integration |
| `POST` | `/api/v1/integrations/:id/test` | Health check |
| `POST` | `/api/v1/integrations/:id/grants` | Grant project/scopes |
| `DELETE` | `/api/v1/integrations/:id/grants/:grantId` | Revoke grant |
| `GET` | `/api/v1/tools` | List available tools |
| `POST` | `/api/v1/tools/:id/invoke` | Brokered invocation |

No agent calls an integration adapter directly. The gateway resolves the grant, policy,
approval, credential, egress, and audit.

---

## 7. Event contract

### 7.1 Envelope

```ts
interface CoreEvent<T = unknown> {
  event_id: string;
  event_type: string;
  occurred_at: string;
  owner_id: string;
  project_id: string | null;
  actor: { type: 'owner' | 'agent' | 'system' | 'adapter'; id: string };
  correlation_id: string;
  causation_id: string | null;
  resource: { type: string; id: string };
  payload: T;
  schema_version: string;
}
```

Events are persisted in the domain table and mirrored to the audit/outbox as needed. The
event log is not a substitute for domain state.

### 7.2 Event catalog

| Event | Producer | Consumers |
|---|---|---|
| `conversation.created` | conversations | UI, audit |
| `message.created` | conversations | stream, audit |
| `message.delta` | streaming | stream clients |
| `message.completed` | streaming | conversations, audit |
| `message.failed` | streaming | conversations, audit |
| `message.cancelled` | streaming | conversations, audit |
| `project.created` | projects | UI, audit |
| `project.updated` | projects | UI, audit |
| `project.evidence.added` | projects | UI, audit |
| `project.decision.recorded` | projects | UI, audit |
| `approval.requested` | approvals | inbox, audit |
| `approval.decided` | approvals | task/project, audit |
| `task.queued` | orchestrator | UI, audit |
| `task.completed` | orchestrator | project, audit |
| `provider.connected` | providers | UI, audit |
| `provider.degraded` | providers | UI, alerts |
| `model.role.changed` | providers | router, audit |
| `memory.written` | memory | audit |
| `evidence.verified` | evidence | project, audit |
| `integration.granted` | integrations | audit |
| `tool.invoked` | tools | audit, evidence |
| `mission.compiled` | missions | UI, audit |
| `workflow.stage.changed` | business | UI, audit |

### 7.3 SSE format

```text
id: 42
event: message.delta
data: {"message_id":"msg_...","delta":"..."}

id: 43
event: message.completed
data: {"message_id":"msg_...","status":"complete","finish_reason":"stop","usage":{...}}
```

Terminal events: `message.completed`, `message.failed`, `message.cancelled`. A terminal
event is written once. Reconnect uses `Last-Event-ID` and replays persisted events.

---

## 8. Error catalogue additions

The Phase 2.4 catalogue is missing codes that the services already return or will need:

| Code | HTTP | Meaning |
|---|---|---|
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | Declared mutation missing the key |
| `IF_MATCH_REQUIRED` | 428 | Versioned update missing `If-Match` |
| `VERSION_CONFLICT` | 409 | Expected version mismatch |
| `MESSAGE_NOT_STREAMING` | 409 | Stop/attach on a terminal message |
| `STREAM_TIMEOUT` | 504 | Stream generation timed out |
| `STREAM_REPLAY_UNAVAILABLE` | 409 | Replay window expired |
| `PROVIDER_NOT_CONFIGURED` | 409 | Provider is not connected |
| `PROVIDER_UNHEALTHY` | 503 | Provider health check failed |
| `MODEL_CAPABILITY_UNSUPPORTED` | 409 | Requested capability not supported |
| `CREDENTIAL_REFERENCE_INVALID` | 400 | Vault reference is missing/invalid |
| `PROJECT_SCOPE_REQUIRED` | 400 | Project-private operation lacks project |
| `MEMORY_SCOPE_DENIED` | 403 | Cross-project retrieval not granted |
| `INTEGRATION_NOT_GRANTED` | 403 | No active integration grant |
| `TOOL_NOT_GRANTED` | 403 | No active tool grant |
| `EGRESS_NOT_ALLOWED` | 403 | Endpoint not on the egress allowlist |
| `OWNER_DECISION_REQUIRED` | 409 | Action requires owner approval |

The existing `UNAUTHENTICATED` vs `MISSING_SESSION_COOKIE` and
`APPROVAL_ALREADY_DECIDED` vs `INVALID_STATE_TRANSITION` mismatches must be normalized
before the contract is frozen.

---

## 9. Contract tests

1. Two concurrent `POST /messages` with the same idempotency key create one user message,
   one assistant message, and one generation job.
2. Two concurrent stream opens produce one model call and one terminal event set.
3. `GET /stream` on a message with no job does not start inference.
4. A process crash after commit and before terminal event leaves a recoverable pending
   message.
5. A terminal event finalizes the assistant message exactly once.
6. `PATCH` without `If-Match` returns `428`; stale `If-Match` returns `409`.
7. `POST` without `Idempotency-Key` returns `400`.
8. A duplicate key with a different body returns `409`.
9. `owner_id` in the request body cannot change ownership.
10. Cross-project memory retrieval without a grant returns `403`.

---

## 10. Related documents

- [`03_CORE_DATA_MODEL_PLAN.md`](03_CORE_DATA_MODEL_PLAN.md)
- [`05_AI_PROVIDER_ABSTRACTION.md`](05_AI_PROVIDER_ABSTRACTION.md)
- [`08_SECURITY_AND_APPROVAL_MATRIX.md`](08_SECURITY_AND_APPROVAL_MATRIX.md)
- [`10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)
- [`../PHASE_2_4_API_CONTRACTS.md`](../PHASE_2_4_API_CONTRACTS.md)
- [`../PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](../PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md)
