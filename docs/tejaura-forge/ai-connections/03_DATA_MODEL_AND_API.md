# AI Connections — Data Model and API Contracts

**Status:** Proposed. No table, migration, or route has been added.

**Database:** SQLite through `node:sqlite` `DatabaseSync`, additive migrations inside
`BEGIN IMMEDIATE` / `COMMIT`.

---

## 1. Migration strategy

### 1.1 Prerequisite

H6 must be resolved first. Migration 6 (`api_idempotency_keys`, `artifacts`,
`message_attachments`) is assigned to core Phase 2.5, or split explicitly. Connection
create, validate, probe, and rotate require idempotency, so they cannot ship before H6.

### 1.2 Proposed migration

The AI Connections tables use the next free migration number after the core rollout is
frozen. This document labels it **Migration 11** for review. The number is assigned in AC0
and must not be hardcoded in code before the rollout table is approved.

Migration 11 is additive:

- `provider_connections`
- `provider_models`
- `connection_validation_runs`
- `model_routing_assignments`

No existing table is rewritten. No secret value is stored in any of these tables.

### 1.3 Indexes

```sql
CREATE INDEX idx_provider_connections_owner
  ON provider_connections (owner_id, status, updated_at DESC);

CREATE INDEX idx_provider_connections_provider
  ON provider_connections (owner_id, provider_id, status);

CREATE INDEX idx_provider_models_connection
  ON provider_models (connection_id, verification_status, health);

CREATE INDEX idx_provider_models_capability
  ON provider_models (owner_id, availability, health);

CREATE INDEX idx_connection_runs_connection
  ON connection_validation_runs (connection_id, started_at DESC);

CREATE INDEX idx_routing_assignments_owner
  ON model_routing_assignments (owner_id, task_class);
```

### 1.4 Rollback

- Feature flag `TEJAURA_AI_CONNECTIONS_HTTP=false` removes the routes.
- Tables remain; no destructive down migration.
- Soft-deleted connections are excluded from lists and routing.
- Vault entries remain until the owner rotates or deletes them.
- A failed migration rolls back inside the existing transaction pattern.

---

## 2. Tables

### 2.1 `provider_connections`

```sql
CREATE TABLE IF NOT EXISTS provider_connections (
  connection_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  provider_label TEXT NOT NULL,
  display_name TEXT NOT NULL,
  endpoint TEXT,
  secret_ref TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('draft', 'active', 'disabled', 'deleted')
  ),
  health TEXT NOT NULL DEFAULT 'unknown' CHECK (
    health IN ('unknown', 'healthy', 'degraded', 'invalid', 'unreachable')
  ),
  validation_stage TEXT NOT NULL DEFAULT 'none' CHECK (
    validation_stage IN ('none', 'credential', 'discovery', 'probe')
  ),
  owner_notes TEXT,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_validated_at TEXT,
  last_validation_run_id TEXT,
  deleted_at TEXT,
  UNIQUE (owner_id, display_name),
  UNIQUE (owner_id, secret_ref)
);

CREATE INDEX IF NOT EXISTS idx_provider_connections_owner
  ON provider_connections (owner_id, status, updated_at DESC);
```

Rules:

- `secret_ref` is a vault key name, never a value.
- `provider_id` is a stable profile ID (`groq`, `google-gemini`, `openai-compatible`,
  `custom`, `local-openai-compatible`).
- `endpoint` is `NULL` for providers that use a fixed origin.
- `status='deleted'` is a soft delete; `deleted_at` is set.
- `version` increments on every successful mutation.
- `last_validation_run_id` points to the latest run; the run table is the evidence.

### 2.2 `provider_models`

```sql
CREATE TABLE IF NOT EXISTS provider_models (
  model_row_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  provider_model_id TEXT NOT NULL,
  display_name TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
    verification_status IN ('unverified', 'verified', 'unsupported')
  ),
  capabilities_json TEXT NOT NULL DEFAULT '[]',
  capability_sources_json TEXT NOT NULL DEFAULT '{}',
  context_window INTEGER CHECK (context_window IS NULL OR context_window > 0),
  context_window_source TEXT NOT NULL DEFAULT 'unknown' CHECK (
    context_window_source IN ('discovered', 'owner', 'unknown')
  ),
  parameter_count TEXT,
  parameter_count_source TEXT NOT NULL DEFAULT 'unknown' CHECK (
    parameter_count_source IN ('discovered', 'owner', 'unknown')
  ),
  model_size TEXT,
  model_size_source TEXT NOT NULL DEFAULT 'unknown' CHECK (
    model_size_source IN ('discovered', 'owner', 'unknown')
  ),
  availability TEXT NOT NULL DEFAULT 'unknown',
  health TEXT NOT NULL DEFAULT 'unknown' CHECK (
    health IN ('unknown', 'healthy', 'degraded', 'offline')
  ),
  limitations_json TEXT NOT NULL DEFAULT '[]',
  pricing_json TEXT NOT NULL DEFAULT '{}',
  rate_limits_json TEXT NOT NULL DEFAULT '{}',
  owner_notes TEXT,
  owner_preference_json TEXT NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_validated_at TEXT,
  UNIQUE (connection_id, provider_model_id)
);

CREATE INDEX IF NOT EXISTS idx_provider_models_connection
  ON provider_models (connection_id, verification_status, health);
```

Provenance rules:

- A `_source='discovered'` value is written only from a provider response.
- A `_source='owner'` value is written only by the owner.
- `unknown` is stored as `NULL` and displayed as `Unknown`.
- Re-discovery must not overwrite an owner-provided value.
- `verification_status='verified'` requires a successful real validation or probe, not a
  fixture and not a model-list entry alone.

### 2.3 `connection_validation_runs`

```sql
CREATE TABLE IF NOT EXISTS connection_validation_runs (
  run_id TEXT PRIMARY KEY,
  connection_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (
    kind IN ('credential', 'discovery', 'probe')
  ),
  status TEXT NOT NULL CHECK (
    status IN ('running', 'succeeded', 'failed')
  ),
  stage TEXT NOT NULL,
  http_status INTEGER,
  latency_ms INTEGER CHECK (latency_ms IS NULL OR latency_ms >= 0),
  discovered_model_count INTEGER NOT NULL DEFAULT 0 CHECK (
    discovered_model_count >= 0
  ),
  error_code TEXT,
  error_message_redacted TEXT,
  details_json TEXT NOT NULL DEFAULT '{}',
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_connection_runs_connection
  ON connection_validation_runs (connection_id, started_at DESC);
```

`details_json` is an allowlist. It may contain provider ID, model count, capability names,
and redacted status codes. It must never contain the key, ciphertext, raw provider body, or
prompt text.

### 2.4 `model_routing_assignments`

```sql
CREATE TABLE IF NOT EXISTS model_routing_assignments (
  assignment_id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  task_class TEXT NOT NULL CHECK (
    task_class IN ('reasoning', 'coding', 'design', 'fast-general', 'vision', 'embeddings')
  ),
  model_row_id TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 50 CHECK (priority >= 0 AND priority <= 100),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (owner_id, task_class)
);
```

This table stores owner overrides. It does not make routing operational.

---

## 3. API conventions

### 3.1 Envelope

Success:

```json
{
  "ok": true,
  "data": {},
  "meta": {
    "request_id": "req_01J...",
    "api_version": "1"
  }
}
```

Error:

```json
{
  "ok": false,
  "code": "CREDENTIAL_REJECTED",
  "error": "The provider rejected the credential.",
  "request_id": "req_01J...",
  "api_version": "1"
}
```

### 3.2 Headers

| Header | When |
|---|---|
| `X-TEJAURA-CSRF: 1` | Every non-GET |
| `Idempotency-Key` | Create, validate, probe, rotate |
| `If-Match: "<id>:<version>"` | PATCH/DELETE, preference, assignment |
| `ETag` | Response on versioned resources |
| `X-TEJAURA-API-Version: 1` | All `/api/v1` responses |

### 3.3 Error codes

See [`02_SECURITY_DESIGN.md`](02_SECURITY_DESIGN.md) §7.2. Add
`CONNECTION_NAME_TAKEN`, `INVALID_PROVIDER`, `INVALID_ENDPOINT`, `SECRET_REF_TAKEN`.

---

## 4. Connection routes

### 4.1 `GET /api/v1/connections`

Query: `status`, `provider_id`, `health`, `limit`, `cursor`.

Response item:

```json
{
  "connection_id": "conn_01J8F",
  "provider_id": "groq",
  "provider_label": "Groq",
  "display_name": "Groq — primary",
  "endpoint": "https://api.groq.com/openai/v1",
  "secret_ref": "GROQ_API_KEY",
  "status": "active",
  "health": "healthy",
  "validation_stage": "discovery",
  "model_count": 4,
  "last_validated_at": "2026-11-22T10:00:00.000Z",
  "version": 3
}
```

No secret value. `secret_ref` is the key name only.

### 4.2 `POST /api/v1/connections`

Headers: `Idempotency-Key`.

Request:

```json
{
  "provider_id": "groq",
  "display_name": "Groq — primary",
  "endpoint": "https://api.groq.com/openai/v1",
  "api_key": "<submitted once over HTTPS>",
  "owner_notes": "Free tier for evaluation",
  "owner_metadata": {
    "pricing_notes": "Free tier; see provider docs",
    "rate_limit_notes": "Provider-managed"
  }
}
```

Response `201`:

```json
{
  "ok": true,
  "data": {
    "connection_id": "conn_01J8F",
    "provider_id": "groq",
    "display_name": "Groq — primary",
    "endpoint": "https://api.groq.com/openai/v1",
    "secret_ref": "GROQ_API_KEY",
    "status": "active",
    "health": "unknown",
    "validation_stage": "none",
    "version": 1,
    "created_at": "2026-11-22T10:00:00.000Z"
  },
  "meta": { "request_id": "req_01J...", "api_version": "1" }
}
```

Rules:

- The server generates `secret_ref` from a safe pattern, or validates an owner-provided key.
- The key is passed to `SecretsManager.setSecret` and is not stored in the connection table.
- The response contains no key.
- Create does not call the provider. Validation is a separate action.

### 4.3 `GET /api/v1/connections/:id`

Returns connection metadata, latest validation run summary, model count, and health. No
secret value.

### 4.4 `PATCH /api/v1/connections/:id`

Headers: `If-Match`.

Allowed fields: `display_name`, `endpoint`, `owner_notes`, `status` (`active`/`disabled`).
Not allowed: `api_key`, `secret_ref`, `provider_id` after creation.

Stale version returns `409 VERSION_CONFLICT`.

### 4.5 `DELETE /api/v1/connections/:id`

Headers: `If-Match`.

Soft delete by default. The response returns `{ deleted: true, deleted_at }`. The secret is
not automatically deleted; a separate vault action is required.

### 4.6 `POST /api/v1/connections/:id/rotate-secret`

Headers: `Idempotency-Key`, `If-Match`.

Request:

```json
{ "api_key": "<new value, submitted once>" }
```

Response metadata only. The connection returns to `health='unknown'` and
`validation_stage='none'` until revalidated.

---

## 5. Validation and probe routes

### 5.1 `POST /api/v1/connections/:id/validate`

Headers: `Idempotency-Key`.

Request:

```json
{ "mode": "credential_and_discovery" }
```

Response:

```json
{
  "ok": true,
  "data": {
    "connection_id": "conn_01J8F",
    "health": "healthy",
    "validation_stage": "discovery",
    "models_discovered": 4,
    "capabilities": ["text_generation", "streaming", "tool_calling"],
    "limitations": [],
    "last_validated_at": "2026-11-22T10:01:00.000Z"
  }
}
```

No model generation. A model list is not a response test.

### 5.2 `POST /api/v1/connections/:id/probe`

Headers: `Idempotency-Key`.

Request:

```json
{
  "model_row_id": "pm_01J8G",
  "max_output_tokens": 16,
  "confirm_paid_call": true
}
```

Response:

```json
{
  "ok": true,
  "data": {
    "connection_id": "conn_01J8F",
    "model_row_id": "pm_01J8G",
    "health": "healthy",
    "validation_stage": "probe",
    "latency_ms": 412,
    "finish_reason": "stop",
    "usage": { "input_tokens": 12, "output_tokens": 8, "total_tokens": 20 },
    "response_preview": "OK",
    "last_validated_at": "2026-11-22T10:02:00.000Z"
  }
}
```

Rules:

- `confirm_paid_call` is required.
- `max_output_tokens` is capped (for example 32).
- The preview is truncated and sanitized; it is not stored as a message.
- A failed probe does not delete discovery evidence; it sets `probe` failure and
  `health='degraded'` or `invalid` depending on the error.
- The route requires `connections:probe` and `model:invoke:remote`.

---

## 6. Model registry routes

### 6.1 `GET /api/v1/models`

Query: `provider_id`, `connection_id`, `capability`, `health`, `availability`, `limit`,
`cursor`.

Response item:

```json
{
  "model_row_id": "pm_01J8G",
  "connection_id": "conn_01J8F",
  "provider_id": "groq",
  "provider_label": "Groq",
  "provider_model_id": "llama-3.3-70b-versatile",
  "display_name": "Llama 3.3 70B Versatile",
  "verification_status": "verified",
  "capabilities": ["text_generation", "streaming", "tool_calling", "json_mode"],
  "capability_sources": {
    "text_generation": "discovered",
    "streaming": "discovered",
    "tool_calling": "discovered",
    "json_mode": "owner"
  },
  "context_window": 131072,
  "context_window_source": "discovered",
  "parameter_count": "70B",
  "parameter_count_source": "owner",
  "model_size": null,
  "model_size_source": "unknown",
  "availability": "available",
  "health": "healthy",
  "limitations": [],
  "owner_preference": { "preferred_for": ["fast-general"] },
  "last_validated_at": "2026-11-22T10:01:00.000Z",
  "version": 2
}
```

`null` plus `_source='unknown'` is the only valid representation for unknown metadata.

### 6.2 `PATCH /api/v1/models/:id/preference`

Headers: `If-Match`.

Request:

```json
{
  "owner_notes": "Use for drafting, not final reasoning.",
  "preferred_for": ["fast-general"],
  "avoid_for": ["reasoning"]
}
```

Only owner preference fields change. Discovered fields are immutable through this route.

---

## 7. Routing preview routes

### 7.1 `GET /api/v1/routing/preview`

Query: `task_class=reasoning&min_context_tokens=8192&max_cost_tier=free`.

Response:

```json
{
  "ok": true,
  "data": {
    "decision": "routed",
    "selected_model_row_id": "pm_01J8H",
    "selected_connection_id": "conn_01J8F",
    "paid_api_fallback_used": false,
    "rejected_candidates": [
      {
        "model_row_id": "pm_01J8G",
        "code": "CONTEXT_LENGTH_INSUFFICIENT",
        "reason": "Context window 32,768 is below required 131,072."
      }
    ],
    "preview_only": true
  }
}
```

`preview_only` is always `true` until autonomous routing is implemented and tested.

### 7.2 `PUT /api/v1/routing/assignments/:task_class`

Headers: `If-Match` (create with `If-None-Match: *` or no header if the contract allows
create).

Request:

```json
{
  "model_row_id": "pm_01J8H",
  "priority": 80,
  "enabled": true
}
```

Owner override. Does not bypass capability, health, or policy checks.

---

## 8. Vault routes

Reuse the Phase 2.4 contract:

```http
GET    /api/v1/vault
POST   /api/v1/vault
POST   /api/v1/vault/:key/rotate
DELETE /api/v1/vault/:key
```

The response shape is metadata only:

```json
{
  "key": "GROQ_API_KEY",
  "source": "vault",
  "scope": "external_credential",
  "present": true,
  "created_at": "2026-11-22T10:00:00.000Z",
  "updated_at": "2026-11-22T10:00:00.000Z",
  "last_rotated_at": "2026-11-22T10:00:00.000Z",
  "status": "active"
}
```

No `value`, no `ciphertext`, no reveal URL.

---

## 9. Permissions

| Route | Permission | CSRF | Idempotent | If-Match | Audit |
|---|---|---|---|---|---|
| `GET /connections` | `connections:read` | N/A | Yes | No | Optional |
| `POST /connections` | `connections:write` | Yes | Required | No | Required |
| `GET /connections/:id` | `connections:read` | N/A | Yes | No | Optional |
| `PATCH /connections/:id` | `connections:write` | Yes | No | Required | Required |
| `DELETE /connections/:id` | `connections:write` | Yes | No | Required | Required |
| `POST /connections/:id/validate` | `connections:validate` | Yes | Required | No | Required |
| `POST /connections/:id/probe` | `connections:probe` + `model:invoke:remote` | Yes | Required | No | Required |
| `POST /connections/:id/rotate-secret` | `connections:write` + `secrets:write` | Yes | Required | Required | Required |
| `GET /models` | `connections:read` | N/A | Yes | No | Optional |
| `PATCH /models/:id/preference` | `connections:write` | Yes | No | Required | Required |
| `GET /routing/preview` | `connections:read` | N/A | Yes | No | Optional |
| `PUT /routing/assignments/:task_class` | `connections:write` | Yes | No | Required | Required |
| `GET /vault` | `secrets:inventory` | N/A | Yes | No | Optional |
| `POST /vault` | `secrets:write` | Yes | Required | No | Required |
| `POST /vault/:key/rotate` | `secrets:rotate` | Yes | Required | No | Required |
| `DELETE /vault/:key` | `secrets:rotate` | Yes | No | No | Required |

Agents never receive `connections:*`, `secrets:*`, or `model:invoke:remote`.

---

## 10. Rate limits

| Bucket | Limit |
|---|---|
| Connection read | 120/min |
| Connection write | 20/min |
| Validation | 10/min per connection |
| Probe | 3/min per connection |
| Vault read | 60/min |
| Vault write | 10/min |
| Model registry read | 120/min |
| Routing preview | 60/min |

All buckets are per owner and IP. Return `429` with `Retry-After`.

---

## 11. Data retention

- Validation runs: 90 days, then aggregate.
- Redacted errors: 90 days.
- Audit events: append-only, retained per policy.
- Connection metadata: until soft-deleted; soft-deleted rows retained for audit.
- Vault entries: until rotated or deleted by the owner.
- No raw provider response or prompt text is retained.

---

## 12. Example failure responses

```json
{
  "ok": false,
  "code": "CREDENTIAL_REJECTED",
  "error": "The provider rejected the credential.",
  "request_id": "req_01J...",
  "api_version": "1"
}
```

```json
{
  "ok": false,
  "code": "PROVIDER_RATE_LIMITED",
  "error": "The provider rate limit was reached. Try again after the retry window.",
  "request_id": "req_01J...",
  "api_version": "1"
}
```

```json
{
  "ok": false,
  "code": "MALFORMED_PROVIDER_RESPONSE",
  "error": "The provider returned an unexpected response shape.",
  "request_id": "req_01J...",
  "api_version": "1"
}
```

No response contains the key, ciphertext, raw provider body, stack, or SQL.
