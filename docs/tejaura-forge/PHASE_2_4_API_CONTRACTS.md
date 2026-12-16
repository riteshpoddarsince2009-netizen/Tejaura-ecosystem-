# Phase 2.4 — Control Panel API Contracts Design

**Status:** Contract design only. No endpoint in this document is implemented unless it is
explicitly marked **VERIFIED EXISTING**.
**Baseline:** `control-panel-prototype` at
`8a595e40869502f9ca658b5602115f9275a678df`
**Architecture:** [`PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](./PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md)
**Security:** [`PHASE_2_4_SECURITY_DESIGN.md`](./PHASE_2_4_SECURITY_DESIGN.md)
**Data model:** [`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](./PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md)

This document defines the HTTP contract for the backend integration. It preserves the
existing `/api/*` routes and adds a versioned `/api/v1/*` surface for new domains. Existing
clients keep working; new chat, approval-detail, work-item, project-read-model, agent-detail,
and vault clients use the versioned contracts.

---

## 1. Contract principles

1. **Same origin.** The browser calls the control plane on its own origin. There is no CORS
   grant and no browser token in local storage.
2. **Cookie session.** Authentication is the existing `HttpOnly`, `Secure`, `SameSite`
   session cookie. The server resolves the owner; the client never sends `owner_id`.
3. **CSRF header.** Every non-GET/HEAD/OPTIONS request requires `X-TEJAURA-CSRF: 1`, in
   addition to the existing Origin/Referer host check.
4. **Server authority.** Client payloads cannot set `role`, `trusted_autonomy_level`,
   `approval_status`, `reviewed_by`, `scope`, `approved`, or `owner_id`.
5. **Fail closed.** Unknown actions, unknown fields, invalid state transitions, missing
   approval, and audit failure produce deterministic errors.
6. **Additive versioning.** New endpoints live under `/api/v1`. Existing `/api` endpoints are
   not broken by this design.
7. **No secret values in responses.** Vault endpoints return metadata only.
8. **No fake success.** A `202` means accepted and pending, not completed. A stream terminal
   event is required before the UI marks an assistant message complete.

---

## 2. Base URL and compatibility

| Surface | Base | Status |
|---|---|---|
| Existing control plane | `/api` | **VERIFIED EXISTING** |
| New integration | `/api/v1` | **PROPOSED** |
| Health | `/api/health` | **VERIFIED EXISTING** |
| Static UI | `/`, `/prototype.html` | **VERIFIED EXISTING** |

The version is in the path, not a query parameter. A future breaking change creates
`/api/v2`; it does not silently change `/api/v1`.

The existing `/api` routes remain available for the current dashboard. New UI code should
use `/api/v1` only for new domains. A compatibility adapter may call both during the
transition.

---

## 3. Common request headers

| Header | Required | Purpose |
|---|---|---|
| `Cookie` | Yes, for protected routes | Owner session |
| `X-TEJAURA-CSRF: 1` | Yes, non-GET | CSRF defense |
| `Content-Type: application/json` | Yes, JSON body | Body parsing |
| `Accept: application/json` | Recommended | Response type |
| `Accept: text/event-stream` | SSE stream | Streaming |
| `Idempotency-Key` | Required on selected POSTs | Safe retry |
| `If-Match` | Required on versioned PATCH/DELETE | Optimistic concurrency |
| `X-Request-Id` | Optional | Correlation; server generates if absent |
| `Last-Event-ID` | SSE reconnect | Resume point |

`X-Request-Id` is not an identity. The server must ignore any client-supplied actor,
role, owner, approval, or scope header.

---

## 4. Common response envelope

### 4.1 New success envelope

```json
{
  "ok": true,
  "data": {},
  "meta": {
    "request_id": "corr_http_7f4c2d1a9b3e",
    "api_version": "1",
    "next_cursor": null,
    "has_more": false
  }
}
```

`data` is the resource or list. `meta` is optional except `request_id` and `api_version`.
List responses put the array in `data.items` and pagination in `meta`.

### 4.2 Error envelope

```json
{
  "ok": false,
  "code": "VALIDATION_FAILED",
  "error": "One or more fields are invalid.",
  "request_id": "corr_http_7f4c2d1a9b3e",
  "retryable": false,
  "details": [
    { "field": "title", "code": "TOO_LONG", "message": "Maximum 120 characters." }
  ]
}
```

Rules:

- `code` is stable and machine-readable.
- `error` is safe for display; it never contains a secret, stack trace, SQL, or raw provider
  response.
- `details` is optional and must not echo secret values.
- `request_id` is always returned for new endpoints.
- `retryable` is advisory; the server still enforces state.

### 4.3 Legacy response compatibility

Existing routes return `{ok:true, ...fields}` or `{ok:false, code, error}`. They are not
rewritten. New clients may normalize both shapes. A later major version can align them.

---

## 5. Status codes

| Status | Meaning |
|---|---|
| `200` | Read or synchronous update succeeded |
| `201` | Resource created |
| `202` | Accepted; work is pending, approval required, or stream created |
| `204` | No content (used only if the client does not need a body) |
| `400` | Invalid syntax, validation, or state |
| `401` | Missing/expired session |
| `403` | Authenticated but not permitted; CSRF/policy denial |
| `404` | Resource not found or not visible to this owner |
| `409` | Conflict: version, duplicate, terminal state, slug |
| `413` | Body too large |
| `415` | Unsupported media type |
| `422` | Semantically valid but unprocessable (reserved; prefer 400) |
| `426` | HTTPS required |
| `429` | Rate limited |
| `500` | Internal failure |
| `503` | Dependency unavailable (model/worker/audit) |

---

## 6. Pagination, sorting, and concurrency

### 6.1 Cursor pagination

New list endpoints use opaque cursors:

```json
{
  "ok": true,
  "data": { "items": [] },
  "meta": {
    "request_id": "corr_http_...",
    "api_version": "1",
    "next_cursor": "eyJ1cGRhdGVkX2F0Ijoi...",
    "has_more": false
  }
}
```

- Cursor is base64url of a signed or opaque server value.
- Default limit: `30`; maximum: `100`.
- Invalid cursor returns `400 INVALID_CURSOR`.
- Existing limit/offset routes are unchanged.

### 6.2 Sorting

- Conversations: `updated_at DESC, conversation_id DESC`.
- Messages: `created_at ASC, message_id ASC` for thread reads; `DESC` for search.
- Approvals: `requested_at DESC, id DESC`.
- Audit: `timestamp DESC, id DESC`.
- Projects: `updated_at DESC, project_id DESC`.

### 6.3 Optimistic concurrency

Versioned resources expose an `ETag` and a numeric `version`:

```http
ETag: "conv_01J8:7"
```

`PATCH` and `DELETE` require `If-Match`. A mismatch returns:

```json
{
  "ok": false,
  "code": "VERSION_CONFLICT",
  "error": "The record changed since it was loaded.",
  "request_id": "corr_http_...",
  "retryable": true,
  "details": { "current_version": 8 }
}
```

---

## 7. Idempotency

`Idempotency-Key` is required on:

- `POST /api/v1/conversations`
- `POST /api/v1/conversations/:id/messages`
- `POST /api/v1/projects/:id/deploy`
- `POST /api/v1/vault`
- `POST /api/v1/vault/:key/rotate`

Behavior:

1. The server hashes the key with the owner and route.
2. The first request stores the response status and body hash.
3. A retry with the same key and same body returns the stored response.
4. A retry with the same key and a different body returns
   `409 IDEMPOTENCY_KEY_REUSED`.
5. Keys expire after 24 hours by default.
6. A duplicate must never create a second message, deployment, or secret rotation.

Approval decisions are idempotent by state, not by key: a repeated decision on a terminal
approval returns `409 APPROVAL_ALREADY_DECIDED` and never executes twice.

Migration 6 creates `api_idempotency_keys`, `artifacts`, and `message_attachments`. It is
assigned to **M2 — Conversation persistence** and must run before any route that requires
`Idempotency-Key` is enabled. M1 closes this contract gap by assigning the migration; it does
not start M2.

---

## 8. Authentication contract

These routes are **VERIFIED EXISTING** and remain unchanged.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/auth/status` | Initialized/authenticated status |
| `POST` | `/api/auth/setup` | One-time owner setup |
| `POST` | `/api/auth/login` | Password plus optional TOTP |
| `POST` | `/api/auth/logout` | Clear session |
| `POST` | `/api/auth/recover` | Recovery code and new password |
| `GET` | `/api/auth/profile` | Owner profile |
| `PATCH` | `/api/auth/profile` | Display name/email/timezone |
| `POST` | `/api/auth/password` | Change password |
| `GET` | `/api/auth/sessions` | List sessions |
| `POST` | `/api/auth/sessions/revoke-all` | Revoke all |
| `POST` | `/api/auth/sessions/revoke-others` | Revoke others |
| `POST` | `/api/auth/sessions/:id/revoke` | Revoke one |
| `POST` | `/api/auth/mfa/enroll` | Enroll TOTP |
| `GET` | `/api/auth/mfa` | List factors |
| `POST` | `/api/auth/mfa/:id/toggle` | Enable/disable |
| `DELETE` | `/api/auth/mfa/:id` | Remove factor |
| `POST` | `/api/auth/recovery-codes/regenerate` | New recovery codes |

Contract notes:

- Login returns `Set-Cookie`; the browser must not read the cookie value.
- A `426 HTTPS_REQUIRED` response means the deployment transport is unsafe.
- A `429 RATE_LIMITED` response includes `Retry-After`.
- An expired session returns `401`; the client should clear UI state and preserve unsent
  drafts locally.
- There is no client-visible access token.

---

## 9. Conversation API

### 9.1 Resource shapes

```ts
interface ConversationSummary {
  conversation_id: string;
  title: string;
  project_id: string | null;
  agent_id: string | null;
  status: 'active' | 'archived';
  message_count: number;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

interface ConversationDetail extends ConversationSummary {
  messages: Message[];
  draft: string | null;
}

interface Message {
  message_id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  status: 'pending' | 'sent' | 'streaming' | 'complete' | 'failed' | 'stopped';
  citations: Citation[];
  action_ref: ActionRef | null;
  model: {
    model_id: string | null;
    runtime_type: string | null;
    fallback_used: boolean;
  } | null;
  error: { code: string; message: string; retryable: boolean } | null;
  created_at: string;
  updated_at: string;
}

interface Citation {
  source_id: string;
  title: string;
  url: string | null;
  retrieved_at: string | null;
}

type ActionRef =
  | { kind: 'approval'; id: string }
  | { kind: 'task'; id: string }
  | { kind: 'project'; id: string }
  | { kind: 'mission_draft'; id: string }
  | { kind: 'delegation_task'; id: string };
```

### 9.2 List conversations

```http
GET /api/v1/conversations?q=launch&archived=false&project_id=proj_123&limit=30&cursor=...
```

Response:

```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "conversation_id": "conv_01J8A",
        "title": "Shape the AI ATLAS launch narrative",
        "project_id": "proj_atlas",
        "agent_id": "ceo_strategy",
        "status": "active",
        "message_count": 4,
        "last_message_at": "2026-12-12T03:20:00.000Z",
        "created_at": "2026-12-12T03:10:00.000Z",
        "updated_at": "2026-12-12T03:20:00.000Z",
        "version": 3
      }
    ]
  },
  "meta": {
    "request_id": "corr_http_7f4c2d1a9b3e",
    "api_version": "1",
    "next_cursor": null,
    "has_more": false
  }
}
```

Rules:

- `q` searches title and message text; minimum 2 characters if present.
- `archived` defaults to `false`.
- Results are owner-scoped; no cross-project leakage.
- Soft-deleted conversations are never returned.

### 9.3 Create conversation

```http
POST /api/v1/conversations
Idempotency-Key: 8f2f7a7e-...
Content-Type: application/json

{
  "title": "New chat",
  "project_id": "proj_atlas",
  "agent_id": "ceo_strategy"
}
```

Validation:

- `title`: 1–120 characters after trim; optional; default `New chat`.
- `project_id`: optional; must exist and be owner-visible.
- `agent_id`: optional; must be an enabled managed agent or a known department agent.
- No `owner_id`, `status`, `message_count`, or timestamps in the request.

Response `201` with `data: ConversationSummary`.

### 9.4 Get conversation

```http
GET /api/v1/conversations/conv_01J8A?message_limit=50&cursor=...
```

Response `200` with `ConversationDetail`. `messages` are oldest-to-newest for the initial
thread. A missing or unowned conversation returns `404 CONVERSATION_NOT_FOUND`.

### 9.5 Update conversation

```http
PATCH /api/v1/conversations/conv_01J8A
If-Match: "conv_01J8A:3"
Content-Type: application/json

{
  "title": "Launch narrative",
  "status": "archived",
  "project_id": null,
  "agent_id": "ceo_strategy"
}
```

Allowed fields: `title`, `status` (`active`/`archived`), `project_id`, `agent_id`.
Forbidden: `owner_id`, `message_count`, `created_at`, `updated_at`, `version`.

Response `200` with `ConversationSummary` and new `ETag`.

### 9.6 Delete conversation

```http
DELETE /api/v1/conversations/conv_01J8A
If-Match: "conv_01J8A:4"
```

Soft delete. The record is excluded from lists and detail. A later purge is an L4 action with
backup and audit. Response `204` or `200` with `{deleted:true, conversation_id}`.

### 9.7 Append a message

```http
POST /api/v1/conversations/conv_01J8A/messages
Idempotency-Key: 5d0d...
Content-Type: application/json

{
  "content": "Draft a one-page launch narrative.",
  "client_message_id": "local_01J8B",
  "attachment_ids": ["art_01J8C"],
  "requested_agent_id": "ceo_strategy"
}
```

Validation:

- `content`: 1–16,000 characters after trim. The 64KB JSON limit still applies.
- `client_message_id`: optional, 8–128 safe characters, for optimistic UI reconciliation.
- `attachment_ids`: max 5; each must be an owner-visible artifact.
- `requested_agent_id`: optional; cannot widen permissions.
- Forbidden: `role`, `owner_id`, `status`, `approval`, `approved`, `scope`, `autonomy_level`.

Response `202`:

```json
{
  "ok": true,
  "data": {
    "conversation_id": "conv_01J8A",
    "user_message": {
      "message_id": "msg_01J8D",
      "role": "user",
      "status": "sent",
      "content": "Draft a one-page launch narrative.",
      "created_at": "2026-12-12T03:21:00.000Z"
    },
    "assistant_message": {
      "message_id": "msg_01J8E",
      "role": "assistant",
      "status": "pending",
      "content": "",
      "created_at": "2026-12-12T03:21:00.000Z"
    },
    "stream_url": "/api/v1/messages/msg_01J8E/stream"
  },
  "meta": { "request_id": "corr_http_...", "api_version": "1" }
}
```

The server must persist the user message, the pending assistant placeholder, and the
generation job before returning `202`. Generation starts from that committed job, never from
the `GET` stream. If the model cannot be routed, the assistant message moves to `failed` with
a structured error and the stream returns a terminal `message.error`.

### 9.8 List messages

```http
GET /api/v1/conversations/conv_01J8A/messages?limit=50&cursor=...
```

Response `data.items: Message[]`, with cursor metadata. Use this after a reconnect or when the
conversation detail was loaded without messages.

### 9.9 SSE stream

```http
GET /api/v1/messages/msg_01J8E/stream
Accept: text/event-stream
Last-Event-ID: 12
```

Response headers:

```http
Content-Type: text/event-stream
Cache-Control: no-store
Connection: keep-alive
X-Accel-Buffering: no
```

Event format:

```text
id: 13
event: message.delta
data: {"message_id":"msg_01J8E","delta":"A grounded narrative has three beats."}

id: 14
event: message.citation
data: {"message_id":"msg_01J8E","citation":{"source_id":"src_1","title":"Internal brief","url":null}}

id: 15
event: message.action
data: {"message_id":"msg_01J8E","action_ref":{"kind":"mission_draft","id":"mis_draft_1"}}

id: 16
event: message.done
data: {"message_id":"msg_01J8E","status":"complete","finish_reason":"stop","usage":{"prompt_tokens":120,"completion_tokens":80}}
```

Terminal events:

- `message.done` — complete.
- `message.error` — failed; includes `code`, `message`, `retryable`.
- `message.stopped` — owner stopped; partial text retained.

Reconnect rules:

- `Last-Event-ID` resumes after that event.
- If replay is impossible, the server sends `message.error` with
  `code: STREAM_REPLAY_UNAVAILABLE` and the client refetches the message.
- Duplicate deltas must be ignored by `event id`.
- The server must not send a terminal success if the audit write failed.

### 9.10 Stop generation

```http
POST /api/v1/messages/msg_01J8E/stop
Content-Type: application/json

{ "reason": "Owner stopped the response." }
```

Response `202` with `{message_id, status:"stopped"}`. The operation is idempotent: stopping a
terminal message returns `200` with the current state.

### 9.11 Search

```http
GET /api/v1/conversations/search?q=launch&archived=false&limit=20
```

Returns conversation summaries with a `match` object:

```json
{
  "conversation_id": "conv_01J8A",
  "title": "Launch narrative",
  "match": {
    "field": "message",
    "snippet": "…grounded launch narrative…",
    "message_id": "msg_01J8D"
  }
}
```

Search is owner-scoped and excludes deleted records. It must not return another owner's or
another project's content.

---

## 10. Approval API

### 10.1 Resource shape

```ts
interface ApprovalDetail {
  approval_id: string;
  subject_type: 'task' | 'project' | 'delegation_task' | 'mission' | 'worker' | 'model';
  subject_id: string;
  task_id: string; // legacy compatibility
  action: string;
  requested_by: string;
  requested_at: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  reviewed_by: string | null;
  reviewed_at: string | null;
  reason: string;
  decision_reason: string | null;
  scope: {
    resources: string[];
    permissions: string[];
    single_use: boolean;
    expires_at: string | null;
  };
  environment: 'sandbox' | 'local' | 'staging' | 'production';
  consumed_at: string | null;
  consumed_for_task_id: string | null;
  version: number;
}
```

### 10.2 List

```http
GET /api/v1/approvals?status=pending&subject_type=project&environment=production&limit=30&cursor=...
```

Response `data.items: ApprovalDetail[]`. The pending badge uses
`GET /api/v1/approvals/pending-count`.

### 10.3 Detail

```http
GET /api/v1/approvals/apr_01J8F
```

Returns `ApprovalDetail` plus a safe `subject` summary:

```json
{
  "approval_id": "apr_01J8F",
  "subject_type": "project",
  "subject_id": "proj_atlas",
  "subject": {
    "title": "AI ATLAS",
    "environment": "production",
    "current_status": "pending_approval"
  }
}
```

The subject summary is read-only. It must not include secret values or raw model output.

### 10.4 Pending count

```http
GET /api/v1/approvals/pending-count
```

```json
{ "ok": true, "data": { "pending": 2 }, "meta": { "request_id": "corr_http_...", "api_version": "1" } }
```

### 10.5 Decide

```http
POST /api/v1/approvals/apr_01J8F/decide
If-Match: "apr_01J8F:1"
Content-Type: application/json

{
  "decision": "approved",
  "reason": "Reviewed the exact production scope and rollback plan."
}
```

Validation:

- `decision`: `approved` or `rejected`.
- `reason`: 2–500 characters.
- `reviewed_by` and `reviewed_at` are server-assigned.
- `requested_by` cannot decide; only the designated owner can.
- Expired, already-decided, mismatched, or consumed approvals fail closed.

Response `200`:

```json
{
  "ok": true,
  "data": {
    "approval": { "approval_id": "apr_01J8F", "status": "approved" },
    "execution": { "kind": "project_deploy", "status": "started" }
  },
  "meta": { "request_id": "corr_http_...", "api_version": "1" }
}
```

If execution is asynchronous, `execution.status` is `accepted` and the UI polls the subject
or subscribes to events. A rejection never starts execution.

---

## 11. Work-item API

### 11.1 Read model

```ts
interface WorkItemSummary {
  work_item_id: string;
  kind: 'task' | 'execution_job' | 'delegation_task';
  title: string;
  status: string;
  display_status: 'queued' | 'running' | 'waiting_for_approval' | 'complete' | 'failed' | 'cancelled';
  project_id: string | null;
  agent_id: string | null;
  approval_id: string | null;
  environment: 'sandbox' | 'local' | 'staging' | 'production';
  source_route: string;
  created_at: string;
  updated_at: string;
}
```

### 11.2 List

```http
GET /api/v1/work-items?kind=delegation_task&status=waiting_for_approval&project_id=proj_123&limit=30&cursor=...
```

The read model is derived from the owning stores. It does not replace them.

### 11.3 Detail

```http
GET /api/v1/work-items/:kind/:id
```

Returns the summary plus a bounded `events` array and `source_url`. Mutations still go to the
owning route:

- task: `/api/tasks/:id/cancel`, `/api/tasks/:id/retry`
- execution job: `/api/execution/jobs/:id/cancel`
- delegation task: `/api/stage46/tasks/:id/cancel`

---

## 12. Project API

### 12.1 Project summary

```ts
interface ProjectSummary {
  project_id: string;
  name: string;
  slug: string;
  project_type: 'website' | 'web_app' | 'api_service' | 'automation';
  description: string;
  domain_url: string | null;
  environment: 'sandbox' | 'local' | 'staging' | 'production';
  deployment_status: 'draft' | 'pending_approval' | 'deployed' | 'degraded' | 'failed' | 'paused';
  health_status: 'healthy' | 'degraded' | 'offline' | 'unknown';
  assigned_agent_ids: string[];
  pending_approval_id: string | null;
  last_deployed_at: string | null;
  updated_at: string;
  version: number;
}
```

### 12.2 Project detail

```ts
interface ProjectDetail extends ProjectSummary {
  workspace_path: string;
  evidence: EvidenceItem[];
  tasks: WorkItemSummary[];
  decisions: DecisionItem[];
  activity: ActivityItem[];
  linked_objectives: Array<{
    delegation_project_id: string;
    name: string;
    status: string;
  }>;
}

interface EvidenceItem {
  evidence_id: string;
  label: string;
  detail: string;
  state: 'verified' | 'missing' | 'stale';
  source_kind: 'task' | 'approval' | 'audit' | 'manual' | 'artifact';
  source_id: string | null;
  verified_at: string | null;
}

interface DecisionItem {
  decision_id: string;
  title: string;
  decision: string;
  owner_id: string;
  created_at: string;
}

interface ActivityItem {
  activity_id: string;
  kind: 'project' | 'task' | 'approval' | 'deployment' | 'audit';
  title: string;
  detail: string;
  actor_id: string;
  created_at: string;
}
```

### 12.3 List

```http
GET /api/v1/projects?query=atlas&type=website&environment=staging&status=deployed&limit=30&cursor=...
```

Response `data.items: ProjectSummary[]`.

### 12.4 Detail

```http
GET /api/v1/projects/proj_atlas
```

Returns `ProjectDetail`. Missing evidence is `state: "missing"`, not a fabricated verified
check. Progress is computed by the client from the evidence array; the server does not send a
decorative percentage without evidence.

### 12.5 Create/update/delete

Existing semantics are preserved, but the versioned contract uses `If-Match` and validation:

```http
POST /api/v1/projects
PATCH /api/v1/projects/:id
DELETE /api/v1/projects/:id
```

Forbidden fields: `owner_id`, `deployment_status` (unless the action is deploy), `health_status`
(client cannot assert health), `created_at`, `updated_at`, `version`.

### 12.6 Deploy

```http
POST /api/v1/projects/proj_atlas/deploy
Idempotency-Key: ...
Content-Type: application/json

{
  "target_environment": "production",
  "notes": "Release 1.4 after evidence review.",
  "approval_id": null
}
```

Response `202` when approval is required:

```json
{
  "ok": true,
  "data": {
    "project": { "project_id": "proj_atlas", "deployment_status": "pending_approval" },
    "requires_approval": true,
    "approval": { "approval_id": "apr_01J8F", "status": "pending" }
  }
}
```

Response `200` when an approved deployment executes synchronously. The server must never
mark a production deployment deployed without a consumed approval.

### 12.7 Evidence and decisions

These are owner-authored records, not model claims:

```http
POST /api/v1/projects/:id/evidence
POST /api/v1/projects/:id/decisions
```

Evidence request:

```json
{
  "label": "Owner review",
  "detail": "Owner reviewed the release checklist.",
  "state": "verified",
  "source_kind": "manual",
  "source_id": null
}
```

The server sets `verified_at` and the actor. Model output cannot create `verified` evidence.

---

## 13. Agent API

### 13.1 Agent summary

```ts
interface AgentSummary {
  agent_id: string;
  name: string;
  department: string;
  role: string;
  description: string;
  status: 'active' | 'paused' | 'disabled' | 'retired';
  enabled: boolean;
  permitted_autonomy_level: 'L0' | 'L1' | 'L2' | 'L3';
  health: 'healthy' | 'degraded' | 'offline' | 'unknown';
  capabilities: string[];
  allowed_tool_ids: string[];
  preferred_model_ids: string[];
  backup_model_ids: string[];
  current_work: {
    work_item_id: string;
    title: string;
    status: string;
  } | null;
  last_heartbeat_at: string | null;
  updated_at: string;
  version: number;
}
```

`capabilities` and `current_work` are derived. They are not stored as a mutable
`currentTask` string on the agent definition.

### 13.2 Routes

```http
GET /api/v1/agents?department=engineering&status=active&limit=30&cursor=...
GET /api/v1/agents/:id
GET /api/v1/agents/:id/work?limit=30&cursor=...
PATCH /api/v1/agents/:id
POST /api/v1/agents/:id/status
```

`PATCH` cannot set `health`, `current_work`, `owner_id`, `created_at`, or `version`.
`POST /status` accepts `{status, enabled}` and is audited. L4 is rejected for every agent.

### 13.3 Agent detail

```json
{
  "agent_id": "agent_engineering",
  "name": "Engineering",
  "department": "engineering",
  "status": "active",
  "enabled": true,
  "permitted_autonomy_level": "L2",
  "health": "healthy",
  "capabilities": ["Implementation plans", "Code review", "Test strategy"],
  "current_work": {
    "work_item_id": "dtask_01J8G",
    "title": "Plan Model Vault onboarding",
    "status": "RUNNING"
  },
  "recent_work": [],
  "recent_approvals": [],
  "version": 2
}
```

---

## 14. Model API

### 14.1 Model summary

```ts
interface ModelSummary {
  model_id: string;
  model_name: string;
  model_family: string;
  model_version: string;
  source: 'modelscope' | 'huggingface' | 'local_mirror' | 'owner_archive';
  runtime_type: string;
  compatibility_status: 'verified' | 'untested' | 'unsupported';
  modality: 'text' | 'code' | 'vision' | 'audio' | 'multimodal';
  capabilities: string[];
  quantization: string;
  context_length: number;
  size_mb: number;
  install_status: 'not_installed' | 'downloading' | 'installed_unverified' | 'verified' | 'error';
  verified_on_disk: boolean;
  enabled: boolean;
  is_default: boolean;
  is_backup: boolean;
  availability: string;
  breaker: { consecutive_failures: number; circuit_open: boolean };
  best_node_fit: { fits: boolean; code: string; reason: string };
  updated_at: string;
  version: number;
}
```

### 14.2 Routes

```http
GET /api/v1/models?runtime=airllm&capability=reasoning&limit=30&cursor=...
GET /api/v1/models/:id
POST /api/v1/models
PATCH /api/v1/models/:id
POST /api/v1/models/:id/toggle
POST /api/v1/models/:id/role
POST /api/v1/models/:id/probe
POST /api/v1/models/:id/verify-install
GET /api/v1/models/:id/routing-preview?capability=reasoning&min_context_length=8192
```

`routing-preview` is read-only and returns:

```json
{
  "decision": "routed",
  "selected_model_id": "qwen2.5-7b",
  "selected_node_id": "local_host_airllm",
  "paid_api_fallback_used": false,
  "rejected_candidates": [
    { "model_id": "vision-model", "code": "CAPABILITY_MISMATCH", "reason": "Missing reasoning." }
  ]
}
```

It must not call the model.

### 14.3 Model mutation rules

- `compatibility_status: "verified"` requires a real verification path; a client cannot
  assert it on create.
- `verified_on_disk` is server-derived.
- `enabled` can be toggled by the owner only.
- `role` is `default` or `backup`; only one default and one backup.
- Raw secrets are forbidden; only `auth_token_env_var` names are accepted for workers.
- A model cannot be routed if disabled, unverified, unsupported, unavailable, or over budget.

---

## 15. Vault API

### 15.1 Resource shape

```ts
interface VaultItem {
  key: string;
  // The current backend returns 'env' | 'vault'. The legacy frontend type
  // declares 'environment' | 'encrypted_vault'; the new API must use the
  // backend values and the client must map them explicitly.
  source: 'env' | 'vault';
  scope: 'worker_runtime' | 'external_credential' | 'encryption_key' | 'owner_credential';
  present: boolean;
  created_at: string | null;
  updated_at: string | null;
  last_rotated_at: string | null;
  status: 'active' | 'needs_rotation' | 'missing';
}
```

### 15.2 Routes

```http
GET /api/v1/vault
POST /api/v1/vault
POST /api/v1/vault/:key/rotate
DELETE /api/v1/vault/:key
```

Create request:

```json
{
  "key": "OPENAI_COMPAT_KEY",
  "value": "<secret supplied over HTTPS>",
  "scope": "external_credential"
}
```

Rules:

- Key pattern: `^[A-Z][A-Z0-9_]{2,127}$`.
- Value: 1–8192 characters; never logged or echoed.
- Response is metadata only. There is no `value` field.
- `GET` never returns a value.
- There is no reveal endpoint in Phase 2.4/2.5.
- Rotation preserves `created_at`, updates `updated_at`, and audits
  `secret.rotated` without the value.
- Delete is an L4 action with audit; a soft-delete flag is preferred over immediate purge.

### 15.3 Secret reference use

Execution components receive `vault:KEY`, not the value. The server-side resolver checks
RBAC, decrypts, injects into the outbound request, and redacts the value from logs.

---

## 16. Audit API

### 16.1 Query

```http
GET /api/v1/audit?actor_id=owner_primary&resource_type=approval&action=approval.decide&outcome=success&from=2026-12-01T00:00:00Z&to=2026-12-31T23:59:59Z&limit=50&cursor=...
```

Response:

```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "id": "evt_01J8H",
        "timestamp": "2026-12-12T03:25:00.000Z",
        "actor_type": "owner",
        "actor_id": "owner_primary",
        "event_type": "approval.decided",
        "resource_type": "approval",
        "resource_id": "apr_01J8F",
        "action": "approval:decide",
        "outcome": "success",
        "approval_id": "apr_01J8F",
        "metadata": { "decision": "approved", "environment": "production" }
      }
    ]
  },
  "meta": { "request_id": "corr_http_...", "api_version": "1", "next_cursor": null, "has_more": false }
}
```

### 16.2 Detail

```http
GET /api/v1/audit/:id
```

Returns one event. Audit records are immutable; there is no update or delete route.

### 16.3 Existing route

`GET /api/audit` remains and returns the last 100 events. It is not a substitute for the
filtered query.

---

## 17. System and health API

| Method | Path | Status | Notes |
|---|---|---|---|
| `GET` | `/api/health` | **VERIFIED EXISTING** | Liveness only; no auth |
| `GET` | `/api/system/overview` | **VERIFIED EXISTING** | Owner session + counts |
| `GET` | `/api/system/admin` | **VERIFIED EXISTING** | DB/storage/queue health |
| `GET` | `/api/system/logs` | **VERIFIED EXISTING** | Bounded projection |
| `GET` | `/api/system/backups` | **VERIFIED EXISTING** | Backup records |
| `POST` | `/api/system/backups` | **VERIFIED EXISTING** | Management snapshot |
| `POST` | `/api/system/backups/:id/restore` | **VERIFIED EXISTING** | SHA-256 checked |

The health route must not expose model inventory, secrets, or owner identity. A future
readiness route may report model/worker readiness, but it must be authenticated.

---

## 18. Error code catalogue

| Code | Status | Meaning |
|---|---|---|
| `INVALID_BODY` | 400 | Body is not a JSON object |
| `INVALID_JSON` | 400 | Malformed JSON |
| `VALIDATION_FAILED` | 400 | Field validation failed |
| `INVALID_CURSOR` | 400 | Cursor malformed/expired |
| `PAYLOAD_TOO_LARGE` | 413 | Over 64KB JSON limit |
| `UNAUTHENTICATED` | 401 | No valid session |
| `SESSION_EXPIRED` | 401 | Session absolute/idle expiry |
| `SESSION_REVOKED` | 401 | Session revoked |
| `HTTPS_REQUIRED` | 426 | Transport not safe |
| `CSRF_HEADER_REQUIRED` | 403 | Missing CSRF header |
| `CSRF_ORIGIN_MISMATCH` | 403 | Origin host mismatch |
| `PERMISSION_NOT_GRANTED` | 403 | RBAC denial |
| `AGENT_PRIVILEGE_FORBIDDEN` | 403 | Agent attempted privileged action |
| `POLICY_DENIED` | 403 | Policy evaluator denial |
| `SELF_APPROVAL_FORBIDDEN` | 403 | Requester tried to decide |
| `NON_DESIGNATED_OWNER_FORBIDDEN` | 403 | Wrong owner |
| `APPROVAL_ALREADY_DECIDED` | 409 | Terminal approval |
| `APPROVAL_EXPIRED` | 409 | Approval expiry |
| `APPROVAL_NOT_FOUND` | 404 | Missing approval |
| `VERSION_CONFLICT` | 409 | `If-Match` mismatch |
| `IDEMPOTENCY_KEY_REUSED` | 409 | Same key, different body |
| `CONVERSATION_NOT_FOUND` | 404 | Missing/unowned conversation |
| `MESSAGE_NOT_FOUND` | 404 | Missing/unowned message |
| `MESSAGE_NOT_STREAMING` | 409 | Stop requested on terminal message |
| `MODEL_UNAVAILABLE` | 503 | No eligible local model |
| `MODEL_DISABLED` | 409 | Owner disabled model |
| `MODEL_NOT_VERIFIED` | 409 | Compatibility not verified |
| `WORKER_OFFLINE` | 503 | Worker health failed |
| `CIRCUIT_OPEN` | 503 | Circuit breaker open |
| `MODEL_TIMEOUT` | 504 | Inference timeout |
| `QUEUE_FULL` | 503 | Lifecycle queue full |
| `STREAM_REPLAY_UNAVAILABLE` | 409 | SSE resume impossible |
| `AUDIT_STORAGE_FAILURE` | 500 | Audit write failed; action blocked |
| `RATE_LIMITED` | 429 | Request rate exceeded |
| `INTERNAL_CONTROL_PLANE_ERROR` | 500 | Sanitized internal error |

---

## 19. Validation and limits

| Field | Limit |
|---|---|
| JSON body | 64KB existing limit |
| Conversation title | 1–120 chars |
| Message content | 1–16,000 chars |
| Message attachments | max 5 |
| Approval reason | 2–500 chars |
| Project name | 2–120 chars |
| Project description | max 1,000 chars |
| Project slug | `^[a-z0-9][a-z0-9-]{1,80}$` |
| Agent name | 2–100 chars |
| Agent description | max 2,000 chars |
| Model context length | 512–1,048,576 |
| Model size | >= 0 |
| Secret key | `^[A-Z][A-Z0-9_]{2,127}$` |
| Secret value | 1–8,192 chars |
| Pagination limit | 1–100 |
| Request timeout | 30s default; model-specific bounds |

Unknown fields are rejected on new `/api/v1` endpoints (`additionalProperties: false`).
Existing endpoints keep their current permissive/ignored behavior to avoid a breaking change.

---

## 20. Rate limits

Existing global limit: **180 requests/minute/IP**, in memory, 60-second window. Login and
recovery have a separate 5-attempt/15-minute lockout.

Proposed route buckets for Phase 2.5+:

| Bucket | Limit | Applies to |
|---|---|---|
| Read | 120/min | Lists/details/audit |
| Conversation write | 30/min | Create/rename/archive |
| Message send | 12/min | New user messages |
| Stream connect | 30/min | SSE connections |
| Approval decision | 20/min | Decide |
| Secret write | 10/min | Create/rotate |
| Model probe | 20/min | Probe/verify |
| Admin | 10/min | Backups/config |

Buckets are per owner and IP. The server returns `429` with `Retry-After`. The client shows a
countdown and never retries a non-idempotent mutation blindly.

---

## 21. Security requirements per endpoint

| Endpoint family | Auth | Permission | CSRF | Idempotent | Audit |
|---|---|---|---|---|---|
| Auth status/login/recover | Public | — | Yes for POST | Login is rate-limited | Yes |
| Conversations read | Owner | `governance:read` | N/A | Yes | Optional read audit |
| Conversations write | Owner | `governance:write` | Yes | Create/message required | Yes |
| Approvals read | Owner | `governance:read` | N/A | Yes | Optional |
| Approval decide | Owner | `approval:decide` | Yes | State-idempotent | Required |
| Projects write | Owner | `governance:write` | Yes | Deploy required | Required |
| Agents write | Owner | `governance:write` | Yes | No | Required |
| Models write | Owner | `model:registry:write` | Yes | No | Required |
| Vault read | Owner | `secrets:inventory` | N/A | Yes | Optional |
| Vault write/rotate/delete | Owner | `secrets:write` / `secrets:rotate` | Yes | Create/rotate required | Required |
| Audit read | Owner | `audit:read` | N/A | Yes | Optional |
| System admin | Owner | `governance:read` | N/A | Yes | Optional |

Agents never call these HTTP routes. Internal worker calls use the worker service identity
and a separate token path, not an owner cookie.

---

## 22. SSE protocol details

- `Cache-Control: no-store`, `X-Accel-Buffering: no`.
- Heartbeat comment every 15 seconds: `: keep-alive`.
- Maximum stream duration: 10 minutes; then `message.error` with `STREAM_TIMEOUT`.
- The server closes after a terminal event.
- A disconnected client may reconnect with `Last-Event-ID`.
- Event IDs are monotonic per message.
- The server must not include raw model provider headers, tokens, or stack traces.
- The stream is read-only. It attaches or replays existing events and never creates a job,
  starts inference, or mutates the message. All mutations use the POST endpoints.

---

## 23. Backward compatibility and migration

1. Keep `/api/*` routes and their response shapes.
2. Add `/api/v1/*` for new domains only.
3. New UI code uses `/api/v1`; old dashboard code continues using `/api`.
4. A shared TypeScript client can expose both.
5. Add response headers `X-TEJAURA-API-Version: 1` and `ETag` without changing bodies.
6. Add optional `request_id` to legacy error bodies; do not remove fields.
7. Deprecate a legacy route only after the UI and tests migrate and a major version is
   announced.

---

## 24. Contract test plan

For every new endpoint:

1. Schema validation test with valid and invalid payloads.
2. Authentication test: missing cookie, expired session, revoked session.
3. CSRF test: missing header, wrong Origin, correct Origin.
4. RBAC test: owner allowed, agent/worker denied.
5. Owner-scoping test: another owner's ID returns 404.
6. Idempotency test: same key/body returns same result; different body conflicts.
7. Concurrency test: stale `If-Match` returns 409.
8. Audit test: success and denial are recorded; audit failure blocks the write.
9. State-machine test: terminal states reject further transitions.
10. UI integration test: loading, empty, error, retry, offline.

---

## 25. Non-goals

- No WebSocket transport in this phase.
- No public API or third-party OAuth.
- No browser secret reveal.
- No multi-owner or tenant-scoped contract.
- No paid model/provider contract.
- No arbitrary tool/terminal endpoint.
- No production schema change in this phase.
