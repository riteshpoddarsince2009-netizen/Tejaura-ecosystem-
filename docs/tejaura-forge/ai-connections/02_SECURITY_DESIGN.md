# AI Connections — Security Design

**Status:** Proposed. No secret has been stored or transmitted by this package.

**Scope:** Credential intake, vault storage, provider calls, discovery, model registry
metadata, browser boundary, audit, and failure handling for AI Connections.

---

## 1. Security invariants

1. A raw API key never reaches the browser after submission.
2. A raw API key never appears in a response, error, log, audit event, analytics event,
   screenshot, chat message, or model prompt.
3. The vault stores ciphertext, not plaintext.
4. The connection table stores a secret reference, not the value.
5. Provider calls resolve the secret server-side, per request.
6. Agents cannot read secrets or call connection-admin routes.
7. Discovery failure is reported as failure, never as healthy.
8. Unknown metadata is never invented.
9. Audit failure blocks the mutation.
10. A provider test is not a proxy for arbitrary URL fetching.

---

## 2. Threat model

| Threat | Example | Control |
|---|---|---|
| Secret exfiltration through UI | A reveal button or raw key in a JSON response | No reveal route; response DTOs omit value; browser tests scan DOM/network |
| Secret in logs | Provider error includes the key | Redact known values and key-like patterns; truncate; never log request bodies |
| Secret in audit | Metadata includes `api_key` | Audit allowlist: key name, scope, action, outcome only |
| Secret in prompts | Agent asks for the key | Agents blocked from `secrets:*`; context uses `vault:KEY` references |
| Vault file theft | Host user reads `secrets.vault.json` | AES-256-GCM; master key outside vault; `0600`; no web-served directory |
| Master key theft | Key in source or repo | Env var or `0600` dev key; production requires env var; no commit |
| SSRF | Custom endpoint points to cloud metadata | HTTPS-only remote; DNS/IP checks; block link-local, metadata, loopback unless local profile; no redirects |
| Credential in URL | `?key=...` in Gemini call | Use `x-goog-api-key`; reject endpoints with credentials; never log URL query |
| Provider impersonation | Malformed response from a proxy | Provider identity check; expected shape; TLS verification |
| Replay / duplicate create | Double-click creates two connections | `Idempotency-Key`; unique owner/name; audit |
| Stale update | Two tabs edit the same connection | `If-Match` / version / `409 VERSION_CONFLICT` |
| CSRF | Cross-site POST creates a connection | `X-TEJAURA-CSRF` + Origin/Referer check |
| Rate-limit abuse | Repeated validation drains quota | Per-route buckets; cooldown; no automatic retry |
| Cost abuse | Automatic probe on every page load | Probe is explicit, owner-triggered, tiny token limit |
| Audit tampering | Delete the audit line | Append-only file; later hash chain; fail closed |
| Browser storage leak | Key cached in localStorage | No secret in local/session/IndexedDB; no service worker cache |
| Screenshot leak | Key visible in a screenshot | Masked input; never render value after submit; test fixture keys only |
| Dependency compromise | Malicious provider SDK | No provider SDK in first release; direct `fetch`; pinned dependencies |

---

## 3. Credential lifecycle

### 3.1 Intake

- HTTPS only in production; loopback HTTP only in development.
- JSON body only; reject form/text.
- 64 KB body limit.
- `api_key` is accepted only on create and rotate.
- The value is passed directly to `SecretsManager.setSecret` and not retained in the
  connection service.
- The input is `type="password"`, `autocomplete="new-password"`, `spellcheck="false"`.
- The UI warns: “Paste once. It will not be shown again.”
- The UI never offers copy or reveal.
- A prototype must warn: “Do not paste a real key into this prototype.”

### 3.2 Transit

- TLS to the browser.
- TLS to the provider.
- No credential in URL, query, fragment, or referrer.
- No credential in a redirect.
- No credential in a proxy log. Deployment must disable body logging for
  `/api/v1/connections` and `/api/v1/vault`.

### 3.3 Storage

- `SecretsManager` derives a 32-byte key with HKDF-SHA256 and domain separation.
- AES-256-GCM with a random 12-byte IV.
- AAD binds `secret:<key>:<scope>`.
- Vault file is written atomically with `0600` and a `0700` directory.
- The backend refuses `public`, `dist`, `build`, `src`, `static`, and `www` directories.
- The connection table stores `secret_ref` only.
- No secret in SQLite, JSON metadata, backups, or exports.

### 3.4 Retrieval

- Server-side only.
- `SecretsManager.getSecret` requires an authenticated owner principal with `secrets:read`.
- The resolved value is placed in the provider request header, never in a log.
- The resolver returns a string to the adapter and is not exposed to the browser.
- The adapter clears the local variable after the request where practical.
- Errors use `CREDENTIAL_UNAVAILABLE`, not the value.

### 3.5 Rotation

- `POST /api/v1/connections/:id/rotate-secret` with a new value.
- The old value is replaced atomically.
- `created_at` is preserved; `updated_at` changes.
- Audit `secret.rotated` with key name, connection ID, and outcome.
- The connection is revalidated; a failed revalidation does not restore the old value
  silently.
- The UI shows “Rotation complete; validation pending” until the new key is verified.

### 3.6 Deletion

- Connection delete is soft-delete by default.
- Secret delete is a separate owner action with audit.
- Hard purge requires L4, a backup, and explicit confirmation.
- A deleted connection cannot be used for routing.
- Audit records remain.

---

## 4. Access control

### 4.1 Roles

| Role | Connections read | Connections write | Validate | Probe | Vault metadata | Vault write |
|---|---|---|---|---|---|---|
| owner | Yes | Yes | Yes | Yes | Yes | Yes |
| operator_readonly | Yes | No | No | No | Yes | No |
| agent_restricted | No | No | No | No | No | No |
| worker_service | No | No | No | No | No | No |

### 4.2 New permissions

Proposed additions to `RbacPermission`:

```ts
| 'connections:read'
| 'connections:write'
| 'connections:validate'
| 'connections:probe'
| 'model:discover:remote'
| 'model:invoke:remote'
```

Owner receives all six. `operator_readonly` receives `connections:read` and
`model:discover:remote` only for metadata views if the owner approves; otherwise read-only
connection metadata without remote discovery. Agents receive none.

`model:invoke:remote` must not be implied by `model:registry:write`. The probe is a paid
external call and a separate permission.

### 4.3 Policy

- Creating or rotating a connection is an owner action; audit required.
- Enabling a connection for production routing may require an approval in a later phase.
- The probe action requires `model:invoke:remote` and an explicit owner confirmation.
- Agents never call `/api/v1/connections` or `/api/v1/vault`.
- Internal worker identities use a separate token path, not owner cookies.

---

## 5. API hardening

| Control | Requirement |
|---|---|
| CSRF | `X-TEJAURA-CSRF: 1` plus Origin/Referer host check on every non-GET |
| Idempotency | `Idempotency-Key` on create, validate, probe, rotate |
| Concurrency | `If-Match` on PATCH/DELETE and preference updates |
| Body limit | 64 KB JSON |
| Content type | JSON only |
| Rate limits | Separate buckets for connection writes, validation, probe, vault writes |
| Error shape | Stable code, safe message, `request_id`, no stack/SQL/secret |
| Redirects | Do not follow provider redirects |
| Timeouts | Fixed connect/read timeout; abort on client disconnect |
| Response size | Cap provider response size before parsing |
| Logging | No request/response bodies for connection or vault routes |
| CORS | None |
| Security headers | nosniff, referrer policy, frame deny, CSP/HSTS in production |
| Method handling | 405 for unknown methods |
| Audit | Synchronous; fail closed |

### 5.1 Rate limits

| Bucket | Limit | Notes |
|---|---|---|
| Connection read | 120/min | Lists/details |
| Connection write | 20/min | Create/update/disable/delete |
| Validation | 10/min per connection | Prevent quota drain |
| Probe | 3/min per connection | Paid call; explicit |
| Vault write | 10/min | Create/rotate |
| Vault read | 60/min | Metadata only |

---

## 6. SSRF and endpoint validation

Custom and OpenAI-compatible endpoints are owner-supplied, so they are a classic SSRF risk.

### 6.1 Rules

- Remote endpoints must be `https://`.
- Local endpoints may be `http://` only for loopback/private profiles, and only in
  development or explicitly enabled local mode.
- Reject credentials in the URL (`user:pass@host`).
- Reject fragments and query strings unless a provider profile explicitly requires a fixed
  query shape. Never put the key in a query.
- Resolve DNS and reject:
  - loopback (`127.0.0.0/8`, `::1`) unless local profile;
  - link-local (`169.254.0.0/16`, `fe80::/10`);
  - cloud metadata (`169.254.169.254`, `fd00:ec2::254`);
  - unspecified (`0.0.0.0`, `::`);
  - multicast and broadcast;
  - private ranges unless the local/self-hosted profile is explicitly selected.
- Re-check the resolved IP after DNS resolution and before connect.
- Do not follow redirects.
- Do not use a proxy that can bypass the allowlist.
- Keep the existing `EndpointGuard` and extend it; do not create a weaker parallel check.

### 6.2 Provider allowlist

| Profile | Allowed origin | Custom path |
|---|---|---|
| Groq | `https://api.groq.com` | No |
| Google Gemini | `https://generativelanguage.googleapis.com` | No |
| OpenAI-compatible | Owner-supplied | Yes, after validation |
| Custom | Owner-supplied | Yes, after validation |
| Local | Loopback/private | Yes, local mode |

A custom endpoint does not inherit the trust of a known provider. It starts as
`not_validated`.

---

## 7. Redaction and error handling

### 7.1 Redaction layers

1. **Known-value redaction** — the resolved secret is added to the request-scoped redaction
   list.
2. **Pattern redaction** — bearer tokens, `sk-`, `AIza`, GitHub tokens, and long opaque
   strings.
3. **Field allowlist** — response DTOs include only known fields; unknown provider fields are
   dropped.
4. **Error truncation** — provider error text is truncated and sanitized before storage.
5. **Log exclusion** — request/response bodies are never logged for connection or vault
   routes.

### 7.2 Error codes

| Code | Meaning | Retry? |
|---|---|---|
| `CONNECTION_NOT_FOUND` | Unknown connection | No |
| `CONNECTION_DISABLED` | Owner disabled it | No |
| `CREDENTIAL_MISSING` | Vault reference missing | No |
| `CREDENTIAL_UNAVAILABLE` | Decryption or resolution failed | No |
| `CREDENTIAL_REJECTED` | Provider returned 401/403 | No |
| `PROVIDER_UNREACHABLE` | DNS/TCP/TLS failure | Maybe |
| `PROVIDER_TIMEOUT` | Timeout | Maybe |
| `PROVIDER_RATE_LIMITED` | 429 | After `Retry-After` |
| `PROVIDER_HTTP_ERROR` | Other non-2xx | Depends |
| `MALFORMED_PROVIDER_RESPONSE` | Shape mismatch | No |
| `DISCOVERY_UNSUPPORTED` | Provider has no discovery | No |
| `PROBE_UNSUPPORTED` | Provider has no probe | No |
| `PROBE_FAILED` | Model could not answer | No |
| `ENDPOINT_FORBIDDEN` | SSRF/allowlist rejection | No |
| `AUDIT_STORAGE_FAILURE` | Audit failed; action blocked | Yes after fix |
| `VERSION_CONFLICT` | Stale `If-Match` | Re-read and retry |
| `RATE_LIMITED` | Local API bucket | After `Retry-After` |

Errors never include the key, ciphertext, raw provider body, stack, SQL, or filesystem path.

---

## 8. Audit

Every privileged action emits an audit event with:

- actor type and ID;
- connection ID and secret key name;
- action (`connection.create`, `connection.validate`, `connection.probe`,
  `connection.rotate`, `connection.disable`, `connection.delete`);
- outcome (`success`, `failure`, `denied`);
- correlation ID;
- timestamp;
- safe metadata (provider ID, model count, error code).

Never include:

- the key value;
- ciphertext;
- full provider response;
- prompt text;
- raw error body.

Audit failure blocks the action. The UI shows “Action blocked because audit storage is
unavailable.”

---

## 9. Browser boundary

- No `localStorage`, `sessionStorage`, IndexedDB, or Cache API for credentials.
- No secret in URL, hash, or query.
- No secret in React state after submit; clear the input immediately.
- No reveal or copy action.
- Masked display only, for example `••••••••`.
- The UI may show the key name (`GROQ_API_KEY`), never the value.
- No secret in screenshots. Use fixture keys only.
- No secret in client-side error reporting.
- No secret in analytics.
- The API response DTO is metadata-only.

---

## 10. Provider-specific security

### Groq

- Bearer token in `Authorization`.
- Base URL `https://api.groq.com/openai/v1`.
- Do not log the `Authorization` header.
- Rate-limit errors are provider-specific; preserve `Retry-After` when present.

### Google Gemini

- Use `x-goog-api-key` header, not `?key=`.
- Base URL `https://generativelanguage.googleapis.com/v1beta`.
- Model names are resource names (`models/...`); normalize them before storage.
- Gemini API key types and restrictions are changing; record the key type only if the
  provider exposes it, otherwise `Unknown`.
- Do not log the request URL if it could contain a key.

### OpenAI-compatible

- Owner-supplied base URL is untrusted until validated.
- Bearer token is optional for local endpoints.
- Discovery may be unavailable or non-standard; treat as `DISCOVERY_UNSUPPORTED`.
- Do not assume `GET /models` exists.

### Custom

- No automatic trust.
- No automatic discovery unless an adapter is added.
- Owner-provided metadata is labelled as such.
- The connection can be stored and edited, but cannot be routed until a verification path
  exists.

---

## 11. Security tests

### 11.1 Secret exposure

- Create a connection with a unique sentinel value; assert it appears in zero response
  bodies, zero logs, zero audit events, and zero DOM nodes.
- Assert `GET /api/v1/vault` has no `value` field.
- Assert no `localStorage`/`sessionStorage`/IndexedDB entry contains the sentinel.
- Assert a provider error containing the sentinel is redacted.
- Assert a thrown error containing the sentinel is redacted.
- Assert a screenshot test never renders the sentinel.

### 11.2 Access control

- Agent principal denied on every connection and vault route.
- Operator read-only denied on write/validate/probe.
- Unauthenticated denied.
- CSRF missing/wrong origin denied.
- Wrong owner denied.
- Audit failure blocks create/rotate/delete.

### 11.3 SSRF

- `http://169.254.169.254` rejected.
- `http://127.0.0.1` rejected for remote profile.
- `https://user:pass@example.com` rejected.
- Redirect to a metadata IP rejected.
- DNS rebinding to a private IP rejected.
- Custom endpoint with a valid HTTPS origin accepted only after validation.

### 11.4 Concurrency and replay

- Stale `If-Match` returns `409`.
- Same idempotency key and body replays one connection.
- Same key and different body conflicts.
- Two concurrent validations do not create two active runs.

### 11.5 Provider failure

- 401 → `CREDENTIAL_REJECTED`, health `invalid`.
- 429 → `PROVIDER_RATE_LIMITED`, health `degraded`, no invalid mark.
- 500 → `PROVIDER_HTTP_ERROR`, health `degraded`.
- Timeout → `PROVIDER_TIMEOUT`, health `unreachable`.
- Malformed JSON → `MALFORMED_PROVIDER_RESPONSE`, no partial model claims.
- Empty model list → `0 models discovered`, not an error unless the provider requires one.

---

## 12. Residual risks

| Risk | Status | Mitigation |
|---|---|---|
| Host user can read vault file | Residual | Encryption; master key separation; `0600` |
| Host user can read process memory | Residual | OS-level isolation; production host hardening |
| Provider compromise | Residual | TLS; response validation; no raw response storage |
| Prompt injection from model output | Residual | Treat model output as untrusted; no tool execution from output |
| Redaction misses encoded secrets | Residual | Known-value + pattern + allowlist; test with sentinel |
| SQLite and backups are plaintext | Existing gap | Do not store secrets there; encrypt backups in AC7 |
| No hash-chained audit yet | Existing gap | AC7 hardening |
| No step-up MFA yet | Existing gap | AC7; require for vault write in production |
| Reverse proxy body logging | Deployment gap | Disable for connection/vault routes; verify |

---

## 13. Security gate

The security design is not satisfied until:

1. A sentinel secret cannot be found in any response, log, audit, DOM, or browser storage.
2. Agent and operator roles are denied on every privileged route.
3. SSRF tests pass for metadata, loopback, redirect, and DNS rebinding.
4. Audit failure blocks the mutation.
5. A real provider validation succeeds with an owner-provided test key.
6. The UI never reveals a key.
7. Mobile and axe checks pass.
