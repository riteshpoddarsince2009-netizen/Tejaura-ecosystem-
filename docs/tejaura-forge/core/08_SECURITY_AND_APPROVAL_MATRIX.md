# TEJAURA Core — Security and Approval Matrix

**Status:** Security target grounded in the existing governance kernel. Existing controls
are **VERIFIED**; gaps are explicitly marked. This document does not claim production
hardening.

**Baseline:** `core/` policy, RBAC, approvals, audit, auth, and secrets; `control-plane/`
CSRF, session, rate-limit, and route middleware; `execution/` sandbox policy and container
adapter.

---

## 1. Authority model

| Level | Name | Who | Examples | Approval |
|---|---|---|---|---|
| `L0` | Observe | Owner, agent, system | Read status, health, audit | None |
| `L1` | Propose | Owner, agent | Draft plan, analysis, content draft | Owner applies |
| `L2` | Bounded local | Owner, agent | Sandbox write/test, local model invoke | Policy scope; no external effect |
| `L3` | Supervised action | Owner, agent | Staging deploy, external API call, runtime manage | Explicit owner approval |
| `L4` | Owner exclusive | Owner only | Production deploy, payment, publish, governance, credentials, destructive | Explicit owner approval; no agent |

The current agent ceiling is `L3`; agents must never hold `L4`. The owner is the only `L4`
authority.

---

## 2. Non-negotiable rules

1. No agent self-approval.
2. No agent self-granted permission, tool, model, or autonomy.
3. No client-supplied flag creates an approval.
4. Unknown action, missing scope, wrong owner, wrong environment, expired/reused approval,
   or audit failure denies.
5. Chat messages cannot bypass policy, approval, RBAC, audit, or secret handling.
6. Secrets never enter frontend code, chat history, logs, audit metadata, or ordinary DB
   columns.
7. Destructive, financial, publishing, contract, account, and security actions require
   explicit owner approval.
8. Project-private context is not shared across projects without an owner grant.
9. Model output is untrusted data, never authority.
10. Sandbox execution cannot claim OS isolation when it is simulated.

---

## 3. Action matrix

The policy catalog is the source of truth. This matrix summarizes the intended authority.
If a new action is added, it must be added to `POLICY_ACTION_CATALOG` with a required
autonomy, scope, environment, and owner-exclusive flag.

| Action | Level | Owner approval | Notes |
|---|---|---|---|
| `workspace:read` | `L0` | No | Approved workspace paths only |
| `governance:read` | `L0` | No | Read policy documents |
| `proposal:draft` | `L1` | No | Non-mutating |
| `sandbox:write` | `L2` | No | Sandbox only |
| `sandbox:execute` | `L2` | No | Sandbox only |
| `agent:plan` | `L1` | No | Non-mutating |
| `agent:delegate` | `L2` | No | Allowlisted agents |
| `agent:write_code` | `L2` | No | Sandbox only |
| `agent:test` | `L2` | No | Allowlisted command |
| `agent:design` | `L1` | No | No external effect |
| `agent:seo_analyze` | `L1` | No | Supplied context |
| `agent:draft_content` | `L1` | No | No publish |
| `agent:support_draft` | `L1` | No | No send |
| `agent:analyze` | `L1` | No | Supplied metrics |
| `agent:security_review` | `L1` | No | Review only |
| `agent:review` | `L1` | No | Review only |
| `agent:research` | `L1` | No | Supplied evidence only |
| `agent:monitor` | `L0` | No | Read-only alerts |
| `model:invoke_local` | `L2` | No | Registered local model |
| `model:discover` | `L0` | No | Trusted runtime |
| `model:load` | `L2` | No | Controlled runtime |
| `model:unload` | `L2` | No | Controlled runtime |
| `external:api_call` | `L3` | Yes | Allowlisted endpoint |
| `deploy:staging` | `L3` | Yes | Staging only |
| `model:invoke_remote` | `L3` | Yes | Owner-controlled remote |
| `model:download` | `L3` | Yes | Open weights |
| `runtime:manage` | `L3` | Yes | Endpoint/runtime change |
| `model:registry_write` | `L4` | Yes | Owner only |
| `deploy:production` | `L4` | Yes | Owner only |
| `billing:transact` | `L4` | Yes | Owner only |
| `publish:public` | `L4` | Yes | Owner only |
| `governance:modify` | `L4` | Yes | Owner only |
| `permission:grant` | `L4` | Yes | Owner only |
| `approval:decide` | `L4` | Yes | Owner only |
| `credential:access` | `L4` | Yes | Owner only |
| `auth:admin` | `L4` | Yes | Owner only |
| `rbac:manage` | `L4` | Yes | Owner only |
| `data:delete` | `L4` | Yes | Owner only |

### 3.1 New core actions to add before use

| Proposed action | Level | Approval | Purpose |
|---|---|---|---|
| `conversation:read` | `L0` | No | Owner conversation access |
| `conversation:write` | `L1` | No | Create/rename/archive |
| `message:send` | `L1` | No | Append message and start generation |
| `message:stop` | `L1` | No | Cancel generation |
| `project:read` | `L0` | No | Owner project access |
| `project:write` | `L1` | No | Project metadata |
| `project:evidence:write` | `L1` | No | Evidence/decision records |
| `memory:read` | `L0` | No | Scoped retrieval |
| `memory:write` | `L1` | No | Scoped memory write |
| `provider:read` | `L0` | No | Provider status |
| `provider:write` | `L4` | Yes | Add/update/disconnect provider |
| `provider:test` | `L3` | Yes | Connection/model test |
| `model:role:assign` | `L4` | Yes | Route model to a role |
| `integration:read` | `L0` | No | Integration status |
| `integration:write` | `L4` | Yes | Add/update integration |
| `integration:grant` | `L4` | Yes | Grant project scopes |
| `tool:invoke` | `L2`/`L3` | Depends | Brokered tool call |
| `mission:write` | `L1` | No | Create/compile mission |
| `mission:approve` | `L4` | Yes | Approve plan/budget |
| `workflow:advance` | `L1`/`L3` | Depends | Stage transition |
| `backup:restore` | `L4` | Yes | Restore data |

Do not implement a route that uses an action absent from the catalog.

---

## 4. Authentication and sessions

**Existing controls (VERIFIED):**

- Argon2id password hashing.
- `HttpOnly`, `Secure`, `SameSite` cookies; `Partitioned` for embedded HTTPS.
- Idle and absolute session expiry.
- Session revocation and logout.
- Login rate limiting.
- TOTP MFA enrollment/verification.
- Single-use recovery codes.
- Passkey verifier module.

**Gaps:**

- No passkey HTTP enrollment/assertion routes; the module is not a user-facing feature.
- No step-up MFA freshness requirement for `L4` approval decisions.
- Recovery and MFA flows need independent security review after any change.
- Multi-owner isolation is not implemented; the schema is being made ready.

**Required before production:**

- Step-up MFA for `L4` decisions, credential changes, and governance changes.
- Session binding/rotation policy review.
- Explicit owner re-authentication for destructive actions.
- Security test for replay, fixation, and cross-site requests.

---

## 5. CSRF and browser origin

**Existing controls (VERIFIED):**

- `X-TEJAURA-CSRF: 1` required on non-GET/HEAD/OPTIONS.
- Origin/Referer host comparison.
- Proxy-aware candidate hosts.
- API cache prevention and frame denial.

**Gap:** if both `Origin` and `Referer` are absent, the middleware currently allows the
request after the CSRF header. This is a known weakness. The target rule is:

- state-changing browser request with neither `Origin` nor `Referer` is rejected;
- a non-browser client must use an explicit, authenticated service credential or a
  documented exception;
- `Sec-Fetch-Site` is checked where available.

Do not “fix” this by trusting a static header alone.

---

## 6. Approvals

**Verified invariants:**

- only the designated owner decides;
- requester cannot decide;
- agent cannot decide;
- only `pending` can transition;
- expiry transitions to `expired` and denies;
- single-use consumption is bound to task/action/environment/resource/permission;
- audit failure aborts the decision.

**Required additions:**

- `subject_type` and `subject_id` for conversations, projects, deployments, vault,
  integrations, missions.
- `version` for optimistic decision concurrency.
- `decision_reason` independent of request `reason`.
- `expireApproval` scheduled sweep and persistence of expired state.
- approval display with exact scope, environment, resource, requester, expiry, and risk.
- step-up MFA freshness for `L4`.
- no approval smuggling through request bodies or agent context.

**Never:**

- auto-approve because the requester is the owner;
- accept a client `approved: true` field;
- reuse a consumed approval;
- approve a different resource/environment than the one displayed;
- let a parent agent approve a child agent's request.

---

## 7. Secrets and credentials

**Existing controls (VERIFIED):**

- AES-256-GCM vault with AAD.
- Atomic `0600` writes.
- Metadata-only listing; no raw secret value API.
- Audit access without values.
- Redaction in logs and errors.
- Worker token isolated from owner password/master key.

**Gaps:**

- Provider credentials are not yet modeled.
- Integration credentials are not yet modeled.
- Vault rotation/status metadata is incomplete.
- SQLite and backups are plaintext at rest.
- Docker socket is privileged; no rootless mode or disk quota.
- Sandbox image is tag-pinned, not digest-pinned.

**Rules:**

- Credentials are owner-scoped and referenced by key.
- A provider/integration never receives more than the scope it needs.
- A secret is resolved at execution time and never persisted in a task payload.
- Disconnect revokes the reference and disables dependent models/tools.
- Backups containing secrets are encrypted or explicitly classified.

---

## 8. Model and prompt security

- Model output is untrusted.
- Prompt injection cannot grant permissions, change policy, approve, or reveal secrets.
- System/developer instructions are separated from retrieved content.
- Retrieved evidence is labelled with source/trust class.
- The model cannot call a tool not granted to the agent.
- Tool arguments are schema-validated and policy-checked.
- Provider responses are size-limited and redacted.
- A model failure is not a success; do not synthesize a fake answer.
- No secret or sensitive project context is sent to a provider outside the approved scope.

---

## 9. Project and memory isolation

- Every owner-facing row has `owner_id`.
- Project-private rows have `project_id`.
- Retrieval filters by owner and project.
- Cross-project retrieval requires an explicit owner grant.
- A project deletion is soft-delete then owner-approved purge.
- A provider/integration grant is project/scope-specific.
- Agent context is built from assignment, not from a global corpus.

Isolation tests must attempt cross-project retrieval and cross-owner access and expect denial.

---

## 10. Execution and network

**Existing controls (VERIFIED):**

- Docker container, non-root UID, read-only root filesystem.
- All capabilities dropped, `no-new-privileges`, `--network=none`.
- PID/memory/CPU limits.
- Path confinement and shell blocking.
- Closed test-command allowlist.
- Structured test evidence.
- Mock provider rejected in production.

**Gaps:**

- Docker daemon is privileged; rootless is not implemented.
- No workspace disk quota.
- No general egress proxy; external integrations need one.
- Browser worker is not implemented.
- Image digest pinning is missing.

**Rules:**

- Untrusted code runs only in the sandbox.
- External calls go through an allowlisted egress proxy.
- SSRF blocks metadata IPs, redirects, credentials in URLs, and unapproved hosts.
- A tool that needs network gets an explicit endpoint grant, not unrestricted network.
- A failed sandbox is a failed task, not a simulated success.

---

## 11. Audit and evidence

**Existing controls (VERIFIED):**

- Append-only JSONL with `0600`.
- Secret redaction.
- Directory confinement; refuses public/web-served directories.
- Approval decisions and policy evaluations are audited.

**Gaps:**

- No cryptographic hash chain or WORM storage.
- Audit resource types do not yet include conversation, message, project, memory, evidence,
  provider, integration, or mission.
- No audit index/retention metadata.
- Host root can alter local JSONL.

**Rules:**

- Every privileged action emits an audit event.
- Audit failure blocks the action.
- Audit metadata never contains a secret.
- Evidence is separate from audit; audit proves what happened, evidence proves what is true.
- Retention and purge are owner-approved.

---

## 12. Data protection and retention

| Data | At rest today | Target |
|---|---|---|
| Owner account | Encrypted identity store | Preserve |
| Secrets | AES-GCM vault | Preserve; add rotation metadata |
| Tasks/approvals | SQLite plaintext | Evaluate encryption/OS protection |
| Conversations/messages | Not implemented | Decide encryption before M2 |
| Project evidence | Not implemented | Project-scoped, retention policy |
| Audit | JSONL plaintext | Hash chain/WORM option |
| Backups | Plaintext SQLite/management backups | Encrypt or classify |
| Provider credentials | Not implemented | Vault reference only |

Retention defaults must be explicit. “Keep forever” is a decision, not a default.

---

## 13. Security acceptance tests

1. Unauthenticated request to every owner route returns `401`.
2. Missing CSRF header returns `403`; absent Origin and Referer returns `403` after hardening.
3. Agent cannot approve, grant, modify governance, or access credentials.
4. Expired/reused/wrong-owner/wrong-resource approval is denied.
5. Audit failure blocks approval and execution.
6. Secret never appears in response, audit, logs, or chat.
7. Cross-project memory retrieval without grant returns `403`.
8. Provider endpoint outside allowlist is rejected.
9. Sandbox path traversal, shell, unrestricted network, and browser are denied.
10. Mock sandbox cannot run in production.
11. `If-Match`/`Idempotency-Key` replay and conflict behavior is correct.
12. `GET /stream` does not start inference.
13. Provider credential cannot be read through metadata APIs.
14. A model cannot invoke a tool without a grant.
15. Owner approval is required for production deploy, payment, publish, and destructive
    action.

---

## 14. Residual risks to disclose

- SQLite and backups are plaintext.
- Docker daemon is privileged; no rootless isolation.
- No workspace disk quota.
- Sandbox image is tag-pinned.
- Audit is not tamper-proof against host root.
- Multi-owner isolation is not implemented.
- Passkey HTTP flow is absent.
- Step-up MFA is not enforced for `L4`.
- Hosted provider egress policy is not implemented.
- Physical GPU inference is unverified.
- Browser/E2E coverage is Chromium-only.

---

## 15. Related documents

- [`03_CORE_DATA_MODEL_PLAN.md`](03_CORE_DATA_MODEL_PLAN.md)
- [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md)
- [`05_AI_PROVIDER_ABSTRACTION.md`](05_AI_PROVIDER_ABSTRACTION.md)
- [`10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)
- [`../SECURITY_AND_GOVERNANCE_MODEL.md`](../SECURITY_AND_GOVERNANCE_MODEL.md)
- [`../PHASE_2_4_SECURITY_DESIGN.md`](../PHASE_2_4_SECURITY_DESIGN.md)
- [`../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md`](../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md)
