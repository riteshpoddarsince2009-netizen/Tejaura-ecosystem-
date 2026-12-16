# Phase 2.4 — Control Panel Security Architecture Design

**Status:** Security design only. This document does not implement, deploy, or certify the
controls it describes.
**Baseline:** `control-panel-prototype` at
`8a595e40869502f9ca658b5602115f9275a678df`
**Architecture:** [`PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](./PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md)
**API contracts:** [`PHASE_2_4_API_CONTRACTS.md`](./PHASE_2_4_API_CONTRACTS.md)
**Data model:** [`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](./PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md)

The prototype is intentionally inert. This design defines the controls required before it can
show or mutate live owner data. It preserves the existing governance kernel and calls out the
places where the current implementation is narrower or weaker than a production control
plane.

---

## 1. Security objectives

1. **Owner sovereignty.** Only the authenticated human owner can approve L3/L4 work, deploy,
   publish, change governance, access secrets, or manage authentication.
2. **Default deny.** Unknown roles, permissions, actions, fields, and states fail closed.
3. **No self-approval.** The requester cannot satisfy its own approval requirement.
4. **Exact approval binding.** An approval is bound to subject, action, resource, environment,
   scope, reviewer, and expiry; any mismatch fails.
5. **No secret exposure.** The browser and agents never receive raw credentials. Secret values
   are resolved server-side and redacted from logs, prompts, and errors.
6. **Untrusted model output.** Model output cannot change policy, permissions, approvals, or
   configuration, and cannot call tools directly.
7. **Evidence before claims.** A model's confidence is not evidence. The UI must distinguish
   sample, proposed, verified, stale, and missing data.
8. **Auditability.** Privileged actions are recorded; an audit failure blocks the action.
9. **Containment.** Execution runs in a bounded sandbox with no network by default; external
   effects require explicit policy and approval.
10. **Honest failure.** A failed or unavailable dependency produces an honest error, never a
    fabricated success.

---

## 2. Trust boundaries and assets

```mermaid
flowchart TB
  subgraph Untrusted
    Browser[Owner browser]
    Model[Model output]
    Attachment[Attachments and imported files]
    External[External APIs and web content]
  end
  subgraph ControlPlane
    API[Express API]
    Auth[Auth + sessions]
    RBAC[RBAC + policy]
    Approval[Approval service]
    Audit[Audit logger]
    DB[(SQLite)]
    Secrets[Secrets manager]
  end
  subgraph Isolated
    Worker[Local model worker]
    Sandbox[Docker sandbox]
  end
  Browser -->|cookie + CSRF| API
  API --> Auth
  API --> RBAC
  API --> Approval
  API --> Audit
  API --> DB
  API --> Secrets
  API --> Worker
  API --> Sandbox
  Model -->|untrusted text| API
  Attachment -->|untrusted bytes| API
  External -->|untrusted response| API
```

| Asset | Sensitivity | Primary controls |
|---|---|---|
| Owner password hash and recovery codes | Critical | Argon2id, encrypted identity store, rate limiting |
| Session tokens | Critical | Opaque token, hash at rest, HttpOnly/Secure cookie |
| TOTP/passkey secrets | Critical | AES-GCM, AAD, replay protection |
| Vault credentials | Critical | AES-GCM, no browser reveal, server-side resolution |
| Approval records | High | Owner-only decision, non-self, exact binding, audit |
| Audit log | High | Append-only, redaction, confinement, later hash chain |
| Conversation content | High | Owner scoping, retention, redaction, no cross-project leak |
| Project/agent/model state | High | Owner writes, policy, audit, optimistic concurrency |
| Model output | Untrusted | Label, validate, never treat as authority |
| Sandbox artifacts | Untrusted | Isolation, size/type limits, no auto-execution |
| Backups | High | Checksums, restricted directory, encryption gap to close |

---

## 3. Threat model

| # | Threat | Example | Required control | Current state |
|---|---|---|---|---|
| 1 | Session theft | XSS or stolen cookie replays a session | HttpOnly/Secure/SameSite, short idle timeout, revocation, CSP | **PARTIAL**: cookies strong; no CSP |
| 2 | CSRF | A hostile site submits a state-changing request | Same-origin, custom CSRF header, Origin/Referer check | **PARTIAL**: static header + origin; see §5 |
| 3 | Self-approval | Requester approves its own deployment | Requester/reviewer separation, designated owner, audit | **VERIFIED** |
| 4 | Approval replay | A single-use approval is reused | `consumed_at`, exact binding, terminal state | **VERIFIED** |
| 5 | Privilege escalation | Agent claims `owner` or L4 | Role checks, agent prefix block, L4 rejection | **VERIFIED** |
| 6 | IDOR | A client guesses another record ID | Owner-scoped queries, 404 on unowned records | **PARTIAL**: single owner; new tables need `owner_id` |
| 7 | Secret exfiltration | A prompt asks for a vault value | No browser/agent secret path; server-side references; redaction | **PARTIAL**: internal manager strong; no HTTP vault API |
| 8 | Prompt injection | Model output says “approve this” | Output is data; policy re-check; no tool call from model | **VERIFIED** in design; new chat path must preserve |
| 9 | Malicious tool use | Arbitrary shell or HTTP tool | Tool gateway, allowlists, approval, sandbox | **NOT IMPLEMENTED** as a general gateway |
| 10 | SSRF | Owner registers `http://169.254.169.254` | Endpoint validation, private/loopback rules, trusted allowlist | **PARTIAL**: endpoint guard exists; see §11 |
| 11 | Path traversal | Project workspace path `../../etc` | Relative-path validation, sandbox root | **VERIFIED** for managed projects |
| 12 | XSS via model/imported content | Assistant renders raw HTML | Sanitized markdown, no raw HTML, CSP | **NOT IMPLEMENTED** for chat |
| 13 | Audit tampering | Host root edits JSONL | Append-only, permissions, hash chain/WORM later | **PARTIAL**: local append-only only |
| 14 | Backup disclosure | Plaintext snapshot copied off host | Encrypted backup, restricted dir, checksum | **PARTIAL**: checksum, but snapshot is plaintext |
| 15 | DoS | Flood messages or probes | Rate limits, body limits, queue bounds | **PARTIAL**: global limit; route buckets proposed |
| 16 | Stale write | Two tabs overwrite a project | `If-Match` / version conflict | **NOT IMPLEMENTED** |
| 17 | Duplicate effect | Retry creates a second deployment | Idempotency keys, state checks | **PARTIAL**: tasks/delegation have keys; new APIs need them |
| 18 | Model substitution | Local failure silently calls a paid API | No paid fallback, explicit routing metadata | **VERIFIED** in router; chat must reuse |

---

## 4. Authentication

### 4.1 Current controls

| Control | Implementation |
|---|---|
| Owner setup | Once-only `setupInitialOwner`; repeat returns `OWNER_ALREADY_INITIALIZED` |
| Password hashing | Argon2id with per-hash salt; no plaintext storage |
| Password policy | Minimum length and character classes from `security-config.example.json` |
| Login rate limit | Sliding window keyed by identifier/IP/pair; lockout |
| Timing defense | Dummy Argon2id verification for unknown identifiers |
| MFA | RFC 6238 TOTP; encrypted secret; monotonic `last_used_step` |
| Passkeys | Module exists for ES256/EdDSA; no HTTP enrollment/assertion routes |
| Recovery | Single-use recovery codes; revokes all sessions |
| Sessions | Opaque 32-byte token; SHA-256 hash at rest; absolute and idle expiry |
| Session cap | `maxActiveSessionsPerOwner`; oldest active evicted |
| Logout/revoke | Single, others, all |
| Transport | HTTPS required outside loopback dev; 426 on failure |

### 4.2 Gaps and required decisions

1. **No passkey HTTP flow.** The verifier module exists, but there are no enrollment or
   assertion routes. Do not advertise passkeys as available until the routes, challenge
   storage, and tests exist.
2. **MFA freshness.** A valid session can decide an L4 approval without a recent MFA check.
   The security design recommends a step-up window (for example 5 minutes) for
   `approval:decide`, vault writes, governance changes, and production deploy. This is a
   Phase 2.7 decision, not a silent change to current behavior.
3. **Session theft response.** A stolen session can act until expiry or revocation. Add CSP,
   device/session visibility, and an owner-visible “revoke all” path (already present) as
   baseline controls.
4. **Recovery code storage.** Plaintext recovery codes are returned once. The UI must not log
   them, cache them, or send them to analytics.

### 4.3 Transport

- Production/staging must terminate TLS at a trusted reverse proxy and forward the correct
  protocol/host headers.
- `trust proxy` is enabled only when configured.
- The server must not trust arbitrary `X-Forwarded-Proto` from the public internet. The proxy
  must strip client-supplied forwarding headers.
- `426 HTTPS_REQUIRED` is the correct fail-closed response.
- Add HSTS at the proxy or app for production; the current Express app does not set it.

---

## 5. CSRF and browser-origin controls

### 5.1 Current implementation

All non-GET `/api` requests require:

```http
X-TEJAURA-CSRF: 1
```

The server also checks `Origin` or `Referer` against `Host`/`X-Forwarded-Host`. There is no
CORS middleware, so browsers do not receive a cross-origin permission grant. Cookies are
`HttpOnly`, `Secure`, and `SameSite=Strict` by default. Embedded iframe mode uses
`SameSite=None; Secure; Partitioned`.

### 5.2 Caveat

The CSRF header is a **static value**, not a per-session secret. The primary defense is the
same-origin policy plus the custom header forcing a preflight for cross-origin requests. If
an attacker can execute script in the origin (XSS), the header provides no protection.

The origin check currently allows a request when both `Origin` and `Referer` are absent. That
is useful for non-browser clients but weakens browser CSRF defense if a browser omits both.
Browsers normally send `Origin` on POST, but the server should not rely on “normally.”

### 5.3 Required hardening

1. Require `Origin` or `Referer` for cookie-authenticated state changes; reject with
   `403 CSRF_ORIGIN_REQUIRED` if both are absent.
2. Add a per-session CSRF token bound to the session ID, delivered in a readable cookie or a
   same-origin bootstrap response, and require it in `X-TEJAURA-CSRF`.
3. Keep the existing static header as a compatibility path during migration.
4. Add `Content-Security-Policy` with `default-src 'self'`, no `unsafe-inline` scripts, and
   explicit connect/img/font sources.
5. Add `Strict-Transport-Security` in production.
6. Add `X-Frame-Options: DENY` or CSP `frame-ancestors 'none'` for the control panel. The
   current API sets `X-Frame-Options: DENY`; the HTML surface needs an explicit policy.
7. Do not add CORS. If a separate origin is ever required, use an explicit allowlist and a
   separate token design, not `*` with credentials.

---

## 6. Authorization and owner scoping

### 6.1 Roles

| Role | Intended actor | Allowed | Forbidden |
|---|---|---|---|
| `owner` | Human owner | Governance, approvals, auth admin, RBAC, secrets, registry | Nothing within the owner boundary |
| `operator_readonly` | Human inspector | Read governance, model discovery, secret inventory, audit | Mutations, approvals, secret values, auth/RBAC |
| `agent_restricted` | Bounded agent | Read workspace, draft proposals, sandbox write/execute, local model invoke | Approvals, secrets, auth, RBAC, worker token |
| `worker_service` | Internal runtime | Worker token, model discovery | Owner approvals, governance, external credentials |

### 6.2 Hard rules

- An agent or `agent*` actor can never hold `owner`.
- An agent can never receive `approval:decide`, `secrets:*`, `auth:*`, `rbac:manage`, or
  `worker:airllm:token`.
- L4 is owner-exclusive. `managed_agents` rejects `permitted_autonomy_level: "L4"`.
- The client cannot set its own role, autonomy, scopes, or approval status.
- The server resolves the owner from the session; it never trusts `owner_id` in a body.

### 6.3 Owner scoping gap

The current system is single-owner. Most existing tables (`tasks`, `projects`, `agents`,
`models`, `approvals`, `audit`) do not have an `owner_id` column. `delegation_projects` has
`owner_id`, but the rest rely on the single-owner assumption.

For new tables and queries:

- Add `owner_id` to every new owner-scoped table.
- Every read/write filters by the authenticated owner ID.
- An unowned or other-owner record returns `404`, not `403`, to avoid existence disclosure.
- Do not add multi-owner support until row-level isolation, migration, and tests exist.

This is a prerequisite for any future multi-owner or hosted deployment.

---

## 7. Approval security

### 7.1 Verified invariants

- Only `pending` can transition to `approved`/`rejected`.
- Reviewer must be authenticated, `actor_type: owner`, not the requester, and the designated
  owner.
- Expiry is checked before decision.
- Approval is bound to task, action, environment, resource, and required scope.
- Single-use approvals are consumed exactly once.
- Audit failure blocks the decision/consumption.
- The reviewer and executor are separate.

### 7.2 Required additions

1. **Typed subject.** Replace ID-prefix routing (`proj_`, `dtask_`) with explicit
   `subject_type`/`subject_id`. Keep legacy compatibility.
2. **Step-up MFA.** Require a recent MFA verification for L4 approvals, secret writes,
   production deploys, and governance changes.
3. **Decision idempotency.** A repeated decision must not execute twice. Return the terminal
   state or `409 APPROVAL_ALREADY_DECIDED`.
4. **Execution atomicity.** Consuming an approval and applying the effect are not one
   transaction today. If the effect write fails after consumption, the approval is spent and
   the action did not happen. Add a durable execution intent/outbox or a compensating
   re-issue path with audit. Never silently re-use a consumed approval.
5. **Approval detail.** The UI needs `GET /api/v1/approvals/:id`; the list route alone cannot
   safely render the exact scope and subject.
6. **No inline approval in chat.** A message may link to an approval; it cannot decide it.
7. **Destructive-action consistency.** Project delete, model delete, system configuration
   changes, and backup restore are currently owner-only mutations but are not all routed
   through an explicit approval record. Before production, decide which destructive actions
   require a separate L4 approval and enforce it consistently. Do not describe the current
   owner-only check as an approval gate.

### 7.3 Approval display rules

- Show action, resource, environment, scope, requester, reason, expiry, and single-use state.
- Show the exact subject title and current status.
- Show the reviewer as the owner only after decision.
- Never show a secret value in the approval scope.
- A rejected/expired/consumed approval is read-only.

---

## 8. Secrets and credential handling

### 8.1 Current controls

- `SecretsManager` supports environment and encrypted vault sources.
- Values are encrypted with AES-256-GCM using HKDF-derived keys and AAD
  `secret:<key>:<scope>`.
- File vault writes atomically through a `0600` temp file plus rename.
- The vault refuses public/web-served directories and symlinks.
- Metadata listing returns key, source, scope, presence, and timestamps only.
- Agents and `agent_restricted` are blocked from `secrets:*` and `worker:airllm:token`.
- `TEJAURA_AIRLLM_WORKER_TOKEN` is isolated to the worker control plane.
- Audit redacts secret-like keys and known values.

### 8.2 Gaps

- There is no HTTP vault route, so the prototype cannot list or write real secrets.
- There is no reveal route. That is a feature, not a gap, for the first integration.
- The vault file is encrypted, but the SQLite database and management backup are not.
- Secret values may appear in reverse-proxy access logs if request bodies are logged. The
  deployment must disable body logging for vault routes.
- Redaction is pattern-based and known-value based. It cannot catch every encoded or split
  secret.

### 8.3 Required rules

1. **No reveal by default.** `GET /api/v1/vault` returns metadata only.
2. **Write over HTTPS only.** `POST`/rotate reject non-HTTPS transport.
3. **No secret in URL.** Keys are in the path; values are only in the JSON body.
4. **No secret in responses.** Errors must not echo the submitted value.
5. **No secret in audit.** Audit metadata contains key, scope, action, and outcome only.
6. **No secret in prompts.** Chat/agent context uses `vault:KEY` references.
7. **No secret in browser storage.** No `localStorage`, `sessionStorage`, IndexedDB, or cache.
8. **Rotation.** Preserve `created_at`, update `updated_at`, audit `secret.rotated`.
9. **Deletion.** Prefer soft-delete; hard purge requires L4, backup, and audit.
10. **Break-glass.** If ever added, require recent MFA, a one-time token, a short expiry, and
    explicit owner confirmation. Do not build it in Phase 2.5.

### 8.4 Worker token

- The token is read only by the internal worker service principal.
- It is sent as `X-TEJAURA-Worker-Token`, never as a query parameter.
- It is never returned to the browser.
- It is never used as an owner password.
- It is redacted from model-worker errors.

---

## 9. Model and prompt security

### 9.1 Trust rule

Model output is untrusted data. It may be displayed, summarized, or proposed, but it cannot:

- change a role, permission, scope, autonomy level, or policy;
- create or decide an approval;
- mark evidence verified;
- change a project deployment status;
- call a tool or terminal directly;
- write a secret;
- modify the model registry.

### 9.2 Prompt-injection defenses

- Separate system instructions from user content; never concatenate untrusted text into a
  system prompt.
- Treat retrieved web pages, attachments, tool results, and model output as untrusted.
- Do not let a model choose an arbitrary tool name, endpoint, path, or credential.
- Validate structured output against a closed schema.
- Re-authorize every action on the server, after the model proposes it.
- Do not put secrets in context. Use references and server-side resolution.
- Label citations and sources; a model's claim is not evidence.
- Reject tool arguments that contain wildcard scopes, approval flags, or privilege fields.

### 9.3 Current model path

- `ModelRouter` selects only enabled, verified, compatible, available local models and
  reports rejected candidates.
- `paid_api_fallback_used` is always `false`.
- `AirLlmModelWorker` marks output `untrusted_model_output: true`.
- The delegation engine has a `tryModelJson` helper, but the deterministic handlers do not
  currently call it on the decision path. The model worker is used for health and protocol
  tests, not general reasoning.
- `backup_model_ids` exists on managed agents but is not used for fallback.

### 9.4 Required chat-path controls

1. Policy preflight before model invocation.
2. Route through the lifecycle manager and circuit breaker.
3. Bound context and output tokens.
4. Timeout and cancellation.
5. No paid fallback.
6. Explicit fallback metadata if a local backup is used.
7. Persist the final output only after a terminal event.
8. Audit routing and outcome.
9. Do not stream raw provider errors or headers.
10. Do not let a message create an approval or execute a task automatically.

---

## 10. Execution isolation

### 10.1 Verified controls

The Docker sandbox has been tested with:

- non-root user;
- read-only root filesystem;
- dropped capabilities;
- `no-new-privileges`;
- `--network=none`;
- bounded memory/CPU/PID;
- allowlisted `node --test` execution;
- structured test evidence;
- rejection of empty test runs and simulated isolation claims.

### 10.2 Residual risks

| Risk | Status | Required action |
|---|---|---|
| Docker socket is privileged | **OPEN** | Rootless or isolated runner; do not expose the socket to untrusted code |
| Image tag not digest-pinned | **OPEN** | Pin and verify a digest |
| No workspace disk quota | **OPEN** | Add quota/cleanup |
| No general tool gateway | **OPEN** | Build deny-by-default broker before broad tools |
| Allowlisted egress not implemented | **OPEN** | Keep network none until an external egress proxy exists |
| Container escape | **RESIDUAL** | Host hardening, patching, monitoring |

### 10.3 Rule

No model output and no chat message may cause an arbitrary command to run. Engineering work
must enter the existing task/delegation path, pass policy, and run in the isolated executor.

---

## 11. Network and SSRF

### 11.1 Current controls

- No CORS grant; browser access is same-origin.
- Runtime endpoints must be HTTP(S), no embedded credentials.
- Known paid AI hosts and AWS/Azure suffixes are forbidden.
- Non-local HTTP endpoints are rejected; HTTPS is required remotely.
- A runtime endpoint must match a trusted owner-configured endpoint origin/path.
- Worker endpoints are validated before registration.
- The sandbox runs with `--network=none`.

### 11.2 Gaps

- `isPrivateOrLoopbackHost` covers `localhost`, `127.0.0.1`, `::1`, `10.*`, `192.168.*`, and
  `172.16-31.*`. It does not cover every special-use range (for example link-local
  `169.254.0.0/16`, IPv6 ULA, or DNS rebinding).
- A trusted endpoint is an allowlist, but the adapter still performs DNS resolution at call
  time. DNS rebinding is a residual risk.
- General external API/tool egress is not implemented. That is safer than an ad hoc allowlist.

### 11.3 Required controls for any external egress

- Egress proxy outside the sandbox/process.
- Exact host, port, scheme, and path allowlist.
- No wildcard.
- No userinfo in URLs.
- Block link-local, loopback, metadata, and private ranges unless explicitly local.
- Resolve and pin DNS; re-check after redirects.
- Deny redirects to a different origin.
- Log destination and outcome, never credentials.
- Require L3 approval for external side effects.

---

## 12. Data protection

### 12.1 At rest

| Data | Current protection | Gap |
|---|---|---|
| Owner identity | Encrypted file, AES-GCM | Key is host-provided; no HSM/KMS |
| Session hashes | Inside encrypted identity file | Same |
| Vault | Encrypted file, AES-GCM | Same |
| SQLite DB | Plaintext file | No at-rest encryption |
| Audit JSONL | Plaintext, `0600` | No encryption/hash chain |
| Backups | Plaintext JSON snapshot, `0600` | Not encrypted; not full DB |
| Sandbox workspace | Host filesystem | No disk quota/encryption |

### 12.2 Required decisions

- Encrypt backups before they leave the host, or store them only on encrypted volumes.
- **M8 gate:** the prototype may use sample content. Real owner conversation content requires
  either encrypted storage or an explicit owner-accepted risk decision recorded before the
  conversation UI is used for business data. The current SQLite database, audit log, and
  management snapshot remain plaintext.
- Add an at-rest encryption strategy for project/conversation data before multi-owner or
  hosted deployment.
- Keep the master key outside the repository and outside the web root.
- Rotate keys with a documented re-encryption plan.
- Do not put secrets in `.env.example`, docs, test fixtures, or screenshots.

### 12.3 Retention

- Conversation content: owner-defined retention; default proposal 90 days for messages,
  longer for project records.
- Audit: retain per owner/legal policy; archive/WORM later.
- Evidence: retain with project; corrections versioned.
- Attachments: retain while referenced; purge with audit.
- Backups: encrypted, bounded retention, restore tested.

---

## 13. Audit security

### 13.1 Current controls

- Append-only JSONL via `appendFileSync` with `O_APPEND`.
- `0600` file mode.
- Directory confinement and symlink refusal.
- Secret-like keys and raw secret patterns are redacted.
- Audit failure blocks approval decisions/consumption and secret writes.
- Audit query is owner-only (`audit:read`).

### 13.2 Gaps

- No cryptographic hash chain or external anchor; a privileged host user can edit the file.
- The query route returns only the last 100 events.
- Not every mutation path is proven to fail closed on audit failure; new endpoints must.
- No read-audit for sensitive screens (vault metadata, audit itself).
- No alert when audit storage fails outside a blocked action.

### 13.3 Required controls

1. Add a hash chain: each event includes `prev_hash` and `hash`; verify on read.
2. Add an outbox or synchronous write for every privileged mutation.
3. Add `audit.write_failed` alerting and a visible owner banner.
4. Add filtered query with cursor and retention.
5. Add an integrity check endpoint that reports the last verified sequence.
6. Never log request bodies for vault or auth routes.
7. Keep audit metadata free of secrets, tokens, passwords, and raw model prompts.

---

## 14. API hardening

| Control | Current | Required |
|---|---|---|
| Body limit | 64KB JSON | Keep; use artifacts for larger content |
| Rate limit | 180/min/IP global | Add route buckets; keep login lockout |
| Error sanitization | Generic errors for parser/500 | Add `request_id`; never include stack/SQL |
| CORS | None | Keep none |
| Security headers | nosniff, referrer, API frame deny | Add CSP/HSTS/frame policy for HTML |
| Method handling | Explicit routes | Reject unknown methods with 405 |
| Content type | Express JSON | Require JSON for JSON routes; reject form/text |
| Pagination | limit/offset on some | Cursor on new lists |
| Concurrency | None | `If-Match`/version |
| Idempotency | Task/delegation partial | Add for new mutations |
| SSRF | Endpoint guard | Add DNS/metadata hardening |
| Request smuggling | Node/Express defaults | Proxy must normalize headers |

The API must never return a raw provider response, a stack trace, a SQL statement, a
filesystem path outside the state directory, or a secret value.

---

## 15. Privacy and owner data

- Conversation content may contain personal or business-sensitive information. Treat it as
  high sensitivity.
- Do not send conversation content to analytics, error trackers, or third-party logging.
- Do not include message text in URLs.
- Search results are owner-scoped and must not leak snippets across projects.
- Citations store source metadata; do not store full page bodies unless retention and
  copyright rules allow it.
- Attachments are untrusted and may contain malware. Scan and isolate before extraction.
- A future multi-owner deployment requires row-level isolation, per-owner encryption keys or
  equivalent, and a documented data-processing boundary.

---

## 16. Security acceptance tests

Before a live integration is accepted:

1. **Auth:** setup once, login, MFA required, recovery, logout, revoke all, session expiry.
2. **Transport:** HTTP rejected outside loopback; HTTPS accepted; 426 body is safe.
3. **CSRF:** missing header, wrong origin, absent origin/referer, correct origin.
4. **RBAC:** owner allowed; agent/worker denied for every privileged route.
5. **Approvals:** self-approval denied; wrong owner denied; expired denied; replay denied;
   mismatched resource/scope/environment denied; audit failure blocks.
6. **Owner scoping:** other-owner IDs return 404; lists do not leak.
7. **Secrets:** no value in GET, error, audit, log, prompt, or browser storage; rotation
   preserves metadata; delete audited.
8. **Model:** disabled/unverified/offline model denied; no paid fallback; timeout/cancel;
   output cannot create approval or change policy.
9. **Prompt injection:** malicious model output and imported content cannot invoke tools,
   approve, or change config.
10. **Sandbox:** non-root, read-only, no network, dropped caps, no-new-privileges.
11. **SSRF:** metadata/link-local/private/paid hosts denied unless explicitly local and
    trusted.
12. **Audit:** success and denial recorded; tamper check; failure blocks.
13. **Rate limit:** 429 with `Retry-After`; no duplicate mutation after retry.
14. **XSS:** sanitized markdown; raw HTML not rendered; CSP present.
15. **Backup:** checksum verified; restore tested; no secret leak in snapshot.

---

## 17. Residual risks

These remain open even after the proposed integration unless separately closed:

1. Physical GPU inference is unverified.
2. Docker daemon is privileged; no rootless sandbox or disk quota.
3. Sandbox image is tag-pinned, not digest-pinned.
4. SQLite and management backups are plaintext at rest.
5. Audit is local append-only, not WORM or hash-chained.
6. No multi-owner row-level isolation.
7. No general tool gateway or egress proxy.
8. No CSP/HSTS in the Express app.
9. No step-up MFA for approvals.
10. No passkey HTTP flow.
11. CSRF uses a static header value.
12. DNS rebinding is not fully addressed by the endpoint guard.

None of these should be hidden in UI copy. The control panel must show honest “not connected”
or “prototype” labels where a control is absent.

---

## 18. Related documents

- [`PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](./PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md)
- [`PHASE_2_4_API_CONTRACTS.md`](./PHASE_2_4_API_CONTRACTS.md)
- [`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](./PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md)
- [`../SECURITY_MODEL.md`](../SECURITY_MODEL.md)
- [`../AUTH_AND_SECRETS.md`](../AUTH_AND_SECRETS.md)
- [`SECURITY_AND_GOVERNANCE_MODEL.md`](./SECURITY_AND_GOVERNANCE_MODEL.md)
- [`EXISTING_STAGE46_GAP_ANALYSIS.md`](./EXISTING_STAGE46_GAP_ANALYSIS.md)
