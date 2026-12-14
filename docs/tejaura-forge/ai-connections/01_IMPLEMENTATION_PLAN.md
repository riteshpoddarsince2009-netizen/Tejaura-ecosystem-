# AI Connections — Implementation Plan

**Status:** Proposed. No phase has started.

**Rule:** Do not implement a connection route before the blocking Phase 2.4 findings are
closed with code and tests. Do not simulate a successful provider connection.

---

## 1. Delivery shape

Seven phases. Each phase is additive, independently reviewable, and reversible. The first
four phases deliver a real connection and registry foundation. The last three add the UI,
routing preview, and hardening.

| Phase | Name | Outcome | Backend? |
|---|---|---|---|
| AC0 | Contract and gate closure | H3/H5/H6 fixed; contracts frozen | Yes, prerequisite |
| AC1 | Vault HTTP surface | Metadata-only vault API; create/rotate/delete; no reveal | Yes |
| AC2 | Connection persistence and API | Owner can create, list, update, disable, delete a connection | Yes |
| AC3 | Provider adapters and discovery | Real credential check and model discovery for Groq, Gemini, OpenAI-compatible | Yes |
| AC4 | Model registry and validation evidence | Verified vs owner-provided vs unknown; validation runs; health | Yes |
| AC5 | Production UI | AI Connections workspace wired to the real API | UI |
| AC6 | Routing preview and owner overrides | Deterministic preview, assignments, no autonomous routing | Yes, preview only |
| AC7 | Hardening and owner acceptance | Security, failure, load, and accessibility evidence | Yes |

---

## 2. AC0 — Contract and gate closure

**Why first:** The Phase 2.4 review blocks new idempotent and versioned routes.

### Scope

1. **H3 — wire version and subject fields**
   - Add `version` to the TypeScript record types and SQL write paths for versioned
     resources.
   - Add `subject_type` and `subject_id` to approval create/read paths.
   - Add atomic conditional updates: `WHERE id = ? AND version = ?`.
   - Return `ETag: "<id>:<version>"`.
   - Add `409 VERSION_CONFLICT` on zero updated rows.

2. **H5 — extend the client transport**
   - Accept `headers`, `idempotencyKey`, `ifMatch`.
   - Return response metadata (`etag`, `requestId`, `apiVersion`) or add a V2 wrapper.
   - Add contract tests for header round-trip, stale `If-Match`, and idempotency replay.

3. **H6 — assign Migration 6**
   - Apply `api_idempotency_keys`, `artifacts`, and `message_attachments` in Phase 2.5, or
     split them explicitly.
   - Add a migration-order test that applies 1–5 then 6 on a copy of the current database.

### Tests

- Version increments on every successful mutation.
- Stale `If-Match` returns `409 VERSION_CONFLICT`.
- Same idempotency key and body replay the stored response.
- Same key and different body return a conflict.
- Migration order test passes.
- Existing approval, project, agent, and model tests still pass.

### Gate

No connection route may be added until AC0 is green. This is a hard gate, not a preference.

---

## 3. AC1 — Vault HTTP surface

**Outcome:** The existing encrypted vault becomes reachable through owner-only metadata
routes. The value never leaves the server.

### Scope

```http
GET    /api/v1/vault
POST   /api/v1/vault
POST   /api/v1/vault/:key/rotate
DELETE /api/v1/vault/:key
```

- Create accepts `{ key, value, scope }` over HTTPS.
- Response is metadata only.
- `GET` never returns a value.
- No reveal endpoint.
- Rotation preserves `created_at`, updates `updated_at`, audits `secret.rotated`.
- Delete is soft-delete by default; hard purge is a separate L4 action.
- Key pattern and scope validation match `SecretsManager`.
- Add `last_rotated_at` and rotation status to metadata, or explicitly defer those fields.
- Audit failure blocks the write and rolls back.

### Tests

- No value in any response, error, audit, or log.
- Invalid key/scope rejected.
- Unauthorized role denied.
- Rotation preserves `created_at`.
- Delete is audited and idempotent.
- Reverse-proxy body logging is disabled for vault routes.
- A test that searches serialized responses and logs for the submitted value finds zero
  matches.

### Gate

No secret value is ever sent to the browser. If this cannot be proven, stop.

---

## 4. AC2 — Connection persistence and API

**Outcome:** The owner can create and manage connections that reference vault secrets.

### Scope

```http
GET    /api/v1/connections
POST   /api/v1/connections
GET    /api/v1/connections/:id
PATCH  /api/v1/connections/:id
DELETE /api/v1/connections/:id
POST   /api/v1/connections/:id/rotate-secret
```

Create request:

```json
{
  "provider_id": "groq",
  "display_name": "Groq — primary",
  "endpoint": "https://api.groq.com/openai/v1",
  "api_key": "<submitted once over HTTPS>",
  "owner_notes": "Free tier for evaluation"
}
```

Create response:

```json
{
  "ok": true,
  "data": {
    "connection_id": "conn_01J...",
    "provider_id": "groq",
    "display_name": "Groq — primary",
    "endpoint": "https://api.groq.com/openai/v1",
    "secret_ref": "GROQ_API_KEY",
    "status": "not_validated",
    "health": "unknown",
    "version": 1,
    "created_at": "2026-11-22T00:00:00.000Z"
  }
}
```

Rules:

- `api_key` is required on create and rotate only.
- The server generates the vault key name from the connection ID and provider, or accepts an
  owner-provided key that matches the vault pattern. Do not use a user-supplied key as a
  path.
- Store only `secret_ref`, never the value.
- PATCH never accepts a secret; use rotate-secret.
- DELETE is soft-delete by default.
- Every mutation requires `Idempotency-Key` and, for PATCH/DELETE, `If-Match`.
- Multiple connections for the same provider are allowed.
- Connection names are unique per owner, not globally.

### Tests

- Create with a valid key stores metadata and a vault reference.
- Response contains no key.
- Duplicate display name rejected.
- Multiple connections for one provider allowed.
- PATCH stale `If-Match` returns `409`.
- Delete removes the connection from the list but preserves audit and vault policy.
- Unauthorized role denied.
- Audit failure rolls back.

### Gate

The owner can manage connections without any provider call. Discovery is still separate.

---

## 5. AC3 — Provider adapters and discovery

**Outcome:** A real provider call validates the credential and discovers models where the
provider supports it.

### Scope

Adapters:

- `groq` — OpenAI-compatible models and chat.
- `google-gemini` — Gemini models and generateContent.
- `openai-compatible` — owner-supplied base URL, OpenAI-style models/chat.
- `custom` — no automatic discovery by default; owner-provided metadata only.
- `local-openai-compatible` — loopback/private endpoint, optional key.

Routes:

```http
POST /api/v1/connections/:id/validate
POST /api/v1/connections/:id/probe
```

`validate`:

- credential check;
- provider identity;
- model discovery where supported;
- capability normalization;
- persist validation run and health;
- no generation by default.

`probe`:

- explicit owner action;
- tiny prompt with a hard token limit;
- records latency, finish reason, usage, redacted error;
- requires `model:invoke:remote`;
- shows a cost warning before the request;
- never runs automatically after create.

### Provider-specific behavior

| Provider | Validation | Discovery | Response probe |
|---|---|---|---|
| Groq | `GET /models` with bearer key | OpenAI-style model list | `POST /chat/completions` with a tiny prompt |
| Gemini | `GET /v1beta/models` with `x-goog-api-key` | Gemini model list | `POST /v1beta/models/{model}:generateContent` |
| OpenAI-compatible | `GET /models` | OpenAI-style list | `POST /chat/completions` |
| Custom | Owner-defined; default unsupported | None | Unsupported unless an adapter is added |
| Local | `GET /models` | OpenAI-style list | `POST /chat/completions` |

### Tests

- Adapter contract tests with recorded response fixtures for parsing only.
- Failure tests: 401, 403, 429, 500, timeout, DNS failure, malformed JSON, unexpected shape.
- SSRF tests: loopback, link-local, metadata IP, redirect, credentials in URL.
- A live-provider test is **not** part of default CI. It runs only with owner-provided test
  keys in a controlled environment and is recorded as manual evidence.
- A fixture test must never mark a connection `verified`; only a real provider response can.

### Gate

A connection is not marked healthy from a fixture. The UI must show which validation stage
was reached.

---

## 6. AC4 — Model registry and validation evidence

**Outcome:** One registry view with provenance and honest unknown fields.

### Scope

- Normalize discovered models into `provider_models`.
- Store `source` per field group: `discovered`, `owner_provided`, `unknown`.
- Store `verification_status`: `unverified`, `verified`, `unsupported`.
- Store capabilities with provenance.
- Store context window, parameter count, size, availability, health, validation timestamp,
  limitations, pricing/usage notes, and owner preferences.
- Merge local registry models into the read model without changing their source.
- Add filters by provider, capability, health, and availability.

Routes:

```http
GET   /api/v1/models
GET   /api/v1/models/:id
PATCH /api/v1/models/:id/preference
```

### Tests

- Discovery fills only discovered fields.
- Owner-provided fields survive a re-discovery.
- Missing fields remain `null` / `Unknown`.
- A provider that returns no context window does not get a guessed value.
- A model that fails probing is not marked `verified` for response generation.
- Duplicate model IDs across connections are allowed; the registry key includes the
  connection.

### Gate

No invented model specification. No silent overwrite of owner metadata.

---

## 7. AC5 — Production UI

**Outcome:** The representative UI is wired to the real API with honest states.

### Scope

- Connections list with health and last validation.
- Add connection flow with provider selection and optional metadata.
- Connection detail with validation stages and test actions.
- Model registry with provenance badges and unknown fields.
- Secret Vault metadata view with rotation and no reveal.
- Owner overrides for model preferences and routing assignments.
- Loading, empty, error, retry, disabled, and offline states.
- Mobile composition and keyboard support.

### Tests

- E2E create connection with a test key in a controlled environment.
- E2E validation success and failure states.
- E2E discovery and unknown metadata display.
- E2E vault metadata only; no value in the DOM or network response.
- axe WCAG 2.2 AA on desktop and mobile.
- 390px no horizontal overflow.
- No secret in `localStorage`, `sessionStorage`, IndexedDB, or console.

### Gate

The UI never displays a raw key, never fakes a healthy state, and never claims routing is
operational.

---

## 8. AC6 — Routing preview and owner overrides

**Outcome:** A deterministic preview that explains its decision. No autonomous routing.

### Scope

```http
GET /api/v1/routing/assignments
PUT /api/v1/routing/assignments/:task_class
GET /api/v1/routing/preview?task_class=reasoning&min_context_tokens=8192
```

Preview response includes selected model, rejected candidates, reasons, and
`paid_api_fallback_used: false`.

### Tests

- Capability mismatch rejects a model.
- Unhealthy/disabled/unverified models reject.
- Context requirement rejects.
- Rate-limit and cost filters reject.
- Owner override wins within policy.
- Preview never calls a model.
- Preview matches the future router’s decision for the same inputs.

### Gate

The UI says “Preview only” until real routing is implemented and tested.

---

## 9. AC7 — Hardening and owner acceptance

- Rate limits per connection route.
- CSRF and origin checks.
- Audit completeness and fail-closed behavior.
- Log redaction tests with known and unknown secret patterns.
- Backup/restore without secret leakage.
- Reverse-proxy body logging disabled for vault and connection routes.
- CSP/HSTS for the production UI.
- Load test for model discovery.
- Manual accessibility and mobile review.
- Owner acceptance with a real test key in a controlled environment.

---

## 10. Test matrix

| Layer | What it proves | Default CI |
|---|---|---|
| Unit | Normalization, validation, redaction, capability mapping | Yes |
| Contract | Request/response shapes, error codes, provenance | Yes |
| Integration | Service + SQLite + vault + fake HTTP server | Yes |
| Provider fixture | Parsing of recorded Groq/Gemini responses | Yes |
| Live provider | Real credential, real discovery, real probe | No; owner-run, manual evidence |
| Security | No secret in response/log/audit/browser, SSRF, CSRF, RBAC | Yes |
| E2E | Real UI against a test server with fake provider | Yes |
| Accessibility | axe WCAG 2.2 AA, keyboard, 390px | Yes |

The live-provider test is required for Definition of Done, but it is not a CI secret. It runs
in a controlled environment with owner-provided test keys and is recorded as evidence.

---

## 11. Rollback

- Each migration is additive.
- Disable the feature flag `TEJAURA_AI_CONNECTIONS_HTTP` to remove the routes.
- Soft-delete connections; do not hard-delete audit records.
- Keep vault entries until the owner explicitly rotates or deletes them.
- A failed discovery does not delete the connection or the secret.
- A failed migration rolls back inside the existing `BEGIN IMMEDIATE` / `COMMIT` pattern.

---

## 12. Definition of Done mapping

| Requirement | Phase |
|---|---|
| Add a real API connection | AC2, AC5 |
| Credentials stored in Secret Vault | AC1, AC2 |
| Validation works against the actual provider | AC3, AC7 |
| Model discovery works where supported | AC3, AC4 |
| Unknown metadata clearly identified | AC4, AC5 |
| Multiple providers and connections | AC2, AC3 |
| Registry records verified capabilities | AC4 |
| No secret leaks | AC1, AC2, AC7 |
| Automated security and failure tests | AC1–AC4, AC7 |
| UI and mobile pass independent review | AC5, AC7 |

No phase may be marked complete on a fixture-only success.
