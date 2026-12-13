# Phase 2.4 — Independent Technical Review

**Status:** Audit complete. Conditional pass for the design direction; **not** an implementation green light.
**Review date:** 2026-11-22
**Reviewed branch:** `control-panel-prototype`
**Reviewed head:** `f19f486b3ee9e2425663ddbce22b6c61fdfccad1`
**Reviewed PR:** #5 (`open`, unmerged, `mergeable=true` per the owner-provided state)
**Scope:** Phase 2.4 architecture, API contracts, data model/rollout, and security design under `docs/tejaura-forge/`
**Change policy:** Audit only. No production code, database schema, migration, API route, auth, authz, or security control was changed.

This review is independent of the Phase 2.2 audit and the Phase 2.3 QA results. It
re-reads the Phase 2.4 documents and cross-checks their claims against the repository at
`f19f486`. It does not reuse a previous pass/fail conclusion.

The Phase 2.4 documents use `8a595e4` as their code baseline. The reviewed head
`f19f486` is a documentation-only commit after that baseline, so the code evidence below
still applies. No runtime test suite was re-run for this audit; the previously recorded
Phase 2.3 result is cited only as prior evidence, not as a new result.

---

## 1. Verdict

**Conditional pass.** The Phase 2.4 design is substantially grounded in the real
repository. The authors correctly identify that the prototype has no conversation,
message, streaming, work-item, project-read-model, agent-detail, or vault HTTP surface, and
they preserve the existing approval, RBAC, session, and secret boundaries rather than
inventing parallel ones.

The design is **not ready for Phase 2.5 implementation** until the six high-severity
contract gaps in §4 are resolved. The most important are:

1. The SSE stream is specified as read-only while the architecture starts model inference
   on a `GET`.
2. The assistant-message persistence rule contradicts the API response and the data-flow
   transaction boundary.
3. The new `version`/`subject_type`/`subject_id` schema is not wired into existing record
   types or SQL write paths.
4. `ApprovalDetail.decision_reason` has no storage, and the existing decision path
   overwrites the request reason.
5. The existing frontend client cannot send `If-Match` or `Idempotency-Key`, and cannot
   read `ETag`, although the new contract requires all three.
6. Migration 6 (idempotency and artifacts) is not assigned to any rollout phase, even
   though Phase 2.5 and Phase 2.6 require its tables.

No confirmed authentication bypass, secret disclosure, or approval bypass was found in the
current code. The high findings are contract, schema, and integration defects, not proof of
an exploitable vulnerability.

PR #5 should be treated as a design/documentation PR. It is not a production approval.

---

## 2. Scope and method

### 2.1 Documents reviewed

| Document | Reviewed |
|---|---|
| [`PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](./PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md) | Yes |
| [`PHASE_2_4_API_CONTRACTS.md`](./PHASE_2_4_API_CONTRACTS.md) | Yes |
| [`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](./PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md) | Yes |
| [`PHASE_2_4_SECURITY_DESIGN.md`](./PHASE_2_4_SECURITY_DESIGN.md) | Yes |
| [`README.md`](./README.md) Phase 2.4 index | Yes |
| [`CONTROL_PANEL_UX_BLUEPRINT.md`](./CONTROL_PANEL_UX_BLUEPRINT.md) endpoint section | Yes, for reconciliation |
| [`PHASE_2_2_INDEPENDENT_AUDIT.md`](./PHASE_2_2_INDEPENDENT_AUDIT.md) and [`PHASE_2_3_AUTOMATED_QA.md`](./PHASE_2_3_AUTOMATED_QA.md) | Read for context only |

### 2.2 Code inspected

- `control-plane/server/create-control-plane-app.ts`
- `control-plane/db/migrations.ts`
- `control-plane/db/sqlite-store.ts`
- `control-plane/db/store-types.ts`
- `control-plane/management/management-service.ts`
- `core/approvals/approval-service.ts`
- `core/approvals/approval-types.ts`
- `core/auth/auth-service.ts`
- `core/auth/session-manager.ts`
- `core/rbac/rbac-engine.ts`
- `core/rbac/rbac-types.ts`
- `core/secrets/secrets-manager.ts`
- `contracts/types/approval.ts`
- `agents/delegation-engine.ts`
- `src/api/client.ts`
- `src/types/controlPlane.ts`

### 2.3 Checks performed

- Read-only route inventory and service inspection.
- Cross-document comparison of the same claim across architecture, API, data, and security docs.
- Internal Markdown link check for the five Phase 2.4/README files: `bad_links []`.
- Git state check: working tree clean before this report; branch head `f19f486`.
- No migration was applied. No server was started for this review.

### 2.4 Limitations

- The GitHub REST API returned `401 Bad credentials` in this environment. PR #5 state is
  taken from the owner-provided context, not re-read live. I did not push, merge, or modify
  the PR.
- The Phase 2.3 test suite was not re-run. Its recorded result remains 120 passed, 8
  skipped, 0 failed for the unit suite and 72 passed for the browser suite; those are prior
  results, not new evidence from this audit.
- No physical AirLLM inference, Docker sandbox execution, or browser session was exercised.
- No penetration test or exploit attempt was performed. The security findings are design
  and code-path review findings.

---

## 3. What is verified correct

These claims were checked against the repository and are materially accurate.

| Claim in Phase 2.4 | Evidence |
|---|---|
| The control plane has no `/api/conversations`, `/api/messages`, or streaming routes. | Route registry in `control-plane/server/create-control-plane-app.ts`; no matching route was found. |
| Approval decisions require an authenticated, designated, non-self owner. | `core/approvals/approval-service.ts:188-360` checks `authenticated`, owner actor type, `SELF_APPROVAL_FORBIDDEN`, and `NON_DESIGNATED_OWNER_FORBIDDEN`. |
| Wildcard approval scopes are rejected. | `core/approvals/approval-service.ts` rejects wildcard scope before persistence; the reason code is present. |
| Approval expiry is checked before decision. | `core/approvals/approval-service.ts:286-310` transitions an expired request to `expired` and returns `APPROVAL_EXPIRED`. |
| Audit failure blocks an approval decision. | `core/approvals/approval-service.ts:337-357` returns `AUDIT_STORAGE_FAILURE` before `store.save`. |
| Single-use consumption checks task, action, environment, resource, and permission scope. | `core/approvals/approval-service.ts:416-560`. |
| RBAC includes the permissions named in the design. | `core/rbac/rbac-types.ts` includes `governance:read/write`, `approval:decide`, `secrets:*`, `model:registry:write`, and `audit:read`; `core/rbac/rbac-engine.ts:119` emits `AGENT_PRIVILEGED_PERMISSION_FORBIDDEN`. |
| Session cookies are `HttpOnly`, `Secure`, `SameSite`, `Path=/`, and `Partitioned` for the embedded HTTPS mode. | `core/auth/session-manager.ts:48-118`; the embedded iframe test also asserts `SameSite=None; HttpOnly; Secure; Partitioned` in `control-plane/tests/stage45-auth-and-management.test.ts`. |
| CSRF uses a static header plus an Origin/Referer host check. | `control-plane/server/create-control-plane-app.ts:595-665`; the check skips `GET`, `HEAD`, and `OPTIONS`. |
| The API rate limit is 180 requests/minute/IP with a `429 RATE_LIMITED` and `Retry-After`. | `control-plane/server/create-control-plane-app.ts:513-547`. |
| The JSON body limit is 64 KB. | `express.json({ limit: '64kb', strict: true })` in the app factory. |
| Vault values use AES-256-GCM with AAD and atomic file writes. | `core/secrets/secrets-manager.ts:209-305`; `aadFor` is `secret:<key>:<scope>`; failed audit rolls back the write. |
| SQLite uses WAL, foreign keys, and a busy timeout. | `control-plane/db/sqlite-store.ts:694-697`. |
| The security design is candid about residual gaps. | It explicitly lists no CSP/HSTS, no step-up MFA, no passkey HTTP flow, no hash chain, no multi-owner isolation, no egress proxy, and plaintext SQLite/backups in `PHASE_2_4_SECURITY_DESIGN.md:590-600`. |
| Phase 2.4 documents have no broken internal links. | Link check over the four Phase 2.4 docs plus README returned `bad_links []`. |

The documents also correctly avoid claiming that the prototype is connected. The README and
the Phase 2.4 status lines say the integration is design/planning only.

---

## 4. Findings

Severity is based on impact to the next implementation phase and to the owner-authority
boundary. “High” means the contract cannot be implemented as written, or the design would
create a misleading or unsafe integration. “Medium” means an important gap that should be
fixed before the relevant phase. “Low” means documentation or completeness debt.

### Summary

| ID | Severity | Area | Finding |
|---|---|---|---|
| H1 | High | SSE / CSRF | `GET /messages/:id/stream` is state-changing, but the contract calls the stream read-only. |
| H2 | High | Message persistence | “Persist only after terminal” contradicts the pending assistant message and the insert-placeholder transaction. |
| H3 | High | Schema / concurrency | New `version`, `subject_type`, and `subject_id` columns are not wired into record types or SQL write paths. |
| H4 | High | Approvals | `decision_reason` has no storage, and the decision path overwrites the request `reason`. |
| H5 | High | Frontend transport | The existing client cannot send `If-Match`/`Idempotency-Key` or read `ETag`. |
| H6 | High | Rollout | Migration 6 is orphaned; Phase 2.5/2.6 require its idempotency and artifact tables. |
| M1 | Medium | Data model | API fields for attachments, drafts, vault metadata, and evidence versioning lack storage or flow. |
| M2 | Medium | Approvals | Expired approvals are not swept; `expireApproval` has no caller and pending counts can include expired records. |
| M3 | Medium | Error contract | Proposed error codes do not match the codes the existing services return. |
| M4 | Medium | API surface | `/api/v1` is both “new domains only” and a duplicate of existing write domains; `/conversations/search` is ordered after `/:id`. |
| M5 | Medium | Work items | `WorkItemSummary.project_id` conflates managed `proj_` IDs and delegation `dproj_` IDs. |
| M6 | Medium | Security sequencing | Step-up MFA is required by the security design but is not defined in the Phase 2.7/2.10 contracts. |
| M7 | Medium | Audit | The Phase 2.11 hash chain has no columns in Migration 9/10. |
| M8 | Medium | Data protection | Conversation and message content is plaintext at rest; the security doc acknowledges it but does not gate real owner content on it. |
| M9 | Medium | Architecture accuracy | The architecture says the delegation engine calls `preferred_model_ids[0]`; the code only has an unused helper. |
| M10 | Medium | Delivery | PR #5’s title/body do not describe the Phase 2.4 documents on the branch. |
| L1 | Low | Idempotency | `api_idempotency_keys` stores `response_json`, while the contract promises a response body hash. |
| L2 | Low | API completeness | Usage, `needs_rotation`, environment nullability, and draft semantics are under-specified. |
| L3 | Low | Documentation | The UX blueprint still names `/api/conversations`, an old stop path, and a POST-returns-stream flow. |
| L4 | Low | Error catalogue | Several used error codes are missing from the catalogue. |

---

### H1 — The SSE stream is specified as read-only, but `GET` starts model inference

**Severity:** High
**Affects:** Phase 2.6, chat orchestration, CSRF, model cost, audit integrity

**Evidence**

- `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md:351-358` shows the UI calling
  `GET /api/v1/messages/:id/stream`, then the API routing to an enabled verified local
  model and calling `AirLlmModelWorker` to infer.
- `PHASE_2_4_API_CONTRACTS.md:1274` says: “The stream is read-only; all mutations use the
  POST endpoints.”
- `PHASE_2_4_API_CONTRACTS.md` §1.3 says every non-GET/HEAD/OPTIONS request requires
  `X-TEJAURA-CSRF: 1`. The existing middleware confirms that GET is skipped:
  `control-plane/server/create-control-plane-app.ts:595-601`.
- The stream contract has no `Idempotency-Key` and no start/attach distinction.

**Why it matters**

A GET that starts inference is not a safe method. It can be replayed by a browser prefetch,
a link scanner, a reconnect, a second tab, or an owner double-click. Each replay can create
another model call, another audit record, and another terminal state update. The existing
CSRF middleware cannot protect a state-changing GET because it deliberately skips GET.

Even if the current cookie policy makes a cross-site GET difficult, the design is still
incorrect: the contract’s own “read-only” statement is false, and duplicate inference is a
real cost and correctness problem.

**Recommendation**

Choose one model and make it explicit across all four documents:

1. `POST /api/v1/conversations/:id/messages` creates the user message and the pending
   assistant message, and starts exactly one generation job under an idempotency key.
2. `GET /api/v1/messages/:id/stream` only attaches to that job or replays its event buffer.
   It must not start a new model call. A second attach must not create a second generation.
3. If a separate start endpoint is preferred, use `POST /api/v1/messages/:id/start` with
   CSRF and idempotency, and keep GET as a pure attach/replay endpoint.
4. Add a test that two concurrent stream opens produce one model call and one terminal
   event set.

**Phase gate:** Phase 2.6 must not ship until this is resolved.

---

### H2 — Assistant-message persistence rules contradict each other

**Severity:** High
**Affects:** Phase 2.6, message state machine, reconnect, crash recovery

**Evidence**

- `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md:366` says: “Persist the assistant message
  only after a terminal event.”
- `PHASE_2_4_API_CONTRACTS.md` §9.7 returns an `assistant_message` with
  `status: "pending"` and a `stream_url`.
- `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:683` says the transaction inserts an assistant
  placeholder before commit.
- `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:539` says the Phase 2.6 test is “Persist final
  message only after terminal event.”
- The `messages` table allows `status = 'pending'` and empty content
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:125-150`).

**Why it matters**

If the assistant placeholder is not persisted, the `stream_url` points at a message ID that
does not exist. The stream handler cannot perform an owner check against a missing row, a
reconnect cannot find the message, and a model failure cannot update the row. If the
placeholder is persisted, the architecture and the Phase 2.6 test are false.

This is not a wording issue. It determines whether the message state machine has a durable
`pending` row.

**Recommendation**

Persist the assistant placeholder in the same transaction as the user message and the
conversation event. Change the architecture rule from “persist only after terminal” to:

> Do not expose partial assistant text as a completed message. A pending/streaming row may
> exist; only a terminal event may set `complete`, `failed`, or `stopped`.

Update the Phase 2.6 test to assert exactly that. Add a crash-recovery test: kill the process
after commit and before the terminal event, then verify the message is `failed` or
recoverable, never silently `complete`.

**Phase gate:** Phase 2.6 must not ship until this is resolved.

---

### H3 — Version, subject, and ETag columns are added on paper but not wired into write paths

**Severity:** High
**Affects:** Phase 2.5, Phase 2.7, Phase 2.8, Phase 2.9

**Evidence**

- Migration 5 adds `conversations.version`
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:114`).
- Migration 7 adds `approvals.subject_type`, `approvals.subject_id`, and
  `approvals.version` (`:255-258`).
- Migration 8 adds `managed_projects.version` (`:284`).
- The existing `ApprovalRecord` type has no `version`, `subject_type`, or `subject_id`
  (`core/approvals/approval-types.ts:1-5`).
- The existing approval SQL write path does not write those columns:
  `control-plane/db/sqlite-store.ts:1551-1594`.
- The existing `ManagedProjectRecord` has no `version`
  (`control-plane/db/store-types.ts:355-372`), and `saveManagedProject` does not write it
  (`control-plane/db/sqlite-store.ts:2428-2478`).
- `managed_agents` and `managed_models` have no `version` column at all
  (`control-plane/db/migrations.ts:248-278` and the following model table).
- The API nevertheless exposes `version` on `ApprovalDetail` (`:603`), `ProjectSummary`
  (`:751`), `AgentSummary` (`:911`), and `ModelSummary` (`:983`), and requires `If-Match`
  on versioned PATCH/DELETE (`:66`, `:189`).

**Why it matters**

A column added by migration but omitted from the record type and the INSERT/UPDATE statement
is inert. New approvals will have `subject_type`/`subject_id` as `NULL`; the typed subject
routing in Phase 2.7 cannot work. New projects will always have `version = 1`; a stale
`If-Match` can never produce `409 VERSION_CONFLICT`. Agents and models have no column to
store the version the API promises.

This also means the Phase 2.5/2.7/2.8 concurrency tests cannot pass without additional
work that the rollout does not list.

**Recommendation**

For each versioned resource:

1. Add the field to the TypeScript record type.
2. Add the column in the migration (for agents and models, add a migration; do not assume
   it exists).
3. Include the field in INSERT and UPDATE statements.
4. Increment it on every successful mutation.
5. Use an atomic conditional update, for example
   `UPDATE ... SET version = version + 1 ... WHERE id = ? AND version = ?`.
6. Treat zero updated rows as `409 VERSION_CONFLICT`.
7. Return `ETag: "<id>:<version>"` and require `If-Match` on PATCH/DELETE.

For approvals, also write `subject_type` and `subject_id` on create and preserve them on
update. Add a test that a new approval created after Migration 7 has non-null typed subject
fields, not just backfilled old rows.

**Phase gate:** Phase 2.5 (conversations), Phase 2.7 (approvals), Phase 2.8 (projects), and
Phase 2.9 (agents/models) are blocked until this is done.

---

### H4 — `decision_reason` has no storage, and the decision path overwrites the request reason

**Severity:** High
**Affects:** Phase 2.7, approval detail, audit accuracy

**Evidence**

- The API contract exposes both `reason` and `decision_reason` on `ApprovalDetail`
  (`PHASE_2_4_API_CONTRACTS.md:592-593`).
- The `approvals` table has only one `reason TEXT NOT NULL` column
  (`control-plane/db/migrations.ts:132`); Migration 7 does not add `decision_reason`.
- `ApprovalService.decideApproval` writes `reason: input.reason`
  (`core/approvals/approval-service.ts:327`), replacing the request reason.
- `SqliteApprovalStore.save` updates `reason = excluded.reason`
  (`control-plane/db/sqlite-store.ts:1551-1594`).

**Why it matters**

The API cannot return both the request rationale and the owner’s decision rationale. The
request reason is lost when the owner decides. That weakens the approval record and makes
the Phase 2.7 detail view inaccurate.

**Recommendation**

Add `decision_reason` to the approval record and the Migration 7 schema. Keep `reason` as
the request reason and set `decision_reason` on decision. Update the service, store, API
mapping, and tests. Add a test that approves an approval with distinct request and decision
reasons and verifies both survive a reload.

**Phase gate:** Phase 2.7 is blocked until this is resolved.

---

### H5 — The frontend client cannot send `If-Match` or `Idempotency-Key`, and cannot read `ETag`

**Severity:** High
**Affects:** Phase 2.5, Phase 2.6, Phase 2.10, all optimistic-concurrency UI

**Evidence**

- `src/api/client.ts:67-104` defines `apiRequest(path, { method, body })`. It sets only
  `Content-Type` and `X-TEJAURA-CSRF`, and returns `data as T`. It does not accept custom
  headers, an idempotency key, or an `If-Match` value, and it discards response headers.
- The API contract requires `If-Match` on versioned PATCH/DELETE
  (`PHASE_2_4_API_CONTRACTS.md:66`, `:189`) and `Idempotency-Key` on conversation create,
  message send, deploy, and vault create/rotate (`:206-212`).
- The conversation PATCH/DELETE examples require `If-Match`
  (`PHASE_2_4_API_CONTRACTS.md:399`, `:419`), and the approval decide example requires it
  (`:653`).

**Why it matters**

The new UI cannot satisfy the contract with the existing client. Conversation create and
message send cannot be idempotent. Rename, archive, delete, approval decide, and project
update cannot be safely retried or protected against stale writes. The Phase 2.5 test
“`If-Match` conflict” and the Phase 2.6 idempotency tests cannot be exercised through the
real client.

**Recommendation**

Extend the client transport, not just the endpoint wrappers. For example:

```ts
type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  ifMatch?: string;
};
```

Return both the body and the response metadata (`etag`, `requestId`, `apiVersion`), or add a
small `apiRequestV1` wrapper that unwraps `data` and exposes `meta`/`ETag`. Add contract tests
for: idempotent create, same key/different body conflict, stale `If-Match` conflict, and
`ETag` round-trip.

**Phase gate:** Phase 2.5 is blocked until the client can send the required headers.

---

### H6 — Migration 6 is orphaned, but Phase 2.5/2.6 depend on it

**Severity:** High
**Affects:** Phase 2.5, Phase 2.6, idempotency, attachments

**Evidence**

- Migration 6 creates `api_idempotency_keys`, `artifacts`, and `message_attachments`
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:207-250`).
- Phase 2.5 scope lists only “Migration 5” (`:499-503`), yet its create route requires
  `Idempotency-Key` (`PHASE_2_4_API_CONTRACTS.md:206-212`).
- Phase 2.6 scope lists no migration (`:521-526`), yet its message-send route requires
  `Idempotency-Key` and its request accepts `attachment_ids`.
- Phase 2.7 starts with Migration 7 (`:548`). No phase in the rollout applies Migration 6.

**Why it matters**

The rollout cannot be executed as written. Phase 2.5 either applies a migration that is not
in its scope, or it ships a route that violates the API contract. Phase 2.6 has the same
problem and also cannot accept attachments without the artifact tables.

**Recommendation**

Assign Migration 6 to Phase 2.5 (preferred) or split it: put
`api_idempotency_keys` in Phase 2.5 and `artifacts`/`message_attachments` in Phase 2.6.
Update the phase scope, tests, and gate. Add a migration-order test that applies 1–5 and 6
in sequence on a copy of the current database.

**Phase gate:** Phase 2.5 is blocked until the migration order is unambiguous.

---

### M1 — API fields for attachments, drafts, vault metadata, and evidence versioning lack storage or flow

**Severity:** Medium
**Affects:** Phase 2.6, Phase 2.8, Phase 2.10

**Evidence**

- `POST /api/v1/conversations/:id/messages` accepts up to five `attachment_ids`
  (`PHASE_2_4_API_CONTRACTS.md` §9.7), but the `Message` resource has no attachments field
  (`:287-295`) and there is no artifact upload endpoint. Migration 6 creates
  `artifacts` and `message_attachments` (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:224-250`),
  but the API contract never exposes them.
- `ConversationDetail` exposes `draft: string | null`
  (`PHASE_2_4_API_CONTRACTS.md:282-285`), but no draft table or draft endpoint exists. If
  drafts are local-only, the API field is misleading.
- `VaultItem` exposes `last_rotated_at` and `status: 'needs_rotation'`
  (`PHASE_2_4_API_CONTRACTS.md:1044-1045`), but the existing vault entry stores only `key`, `scope`, `envelope`, `created_at`,
  `updated_at`, and `updated_by`; it has no `last_rotated_at` or rotation status, and there
  is no rotation policy or soft-delete field (`core/secrets/secrets-manager.ts:272-279`).
- Retention says project evidence is “versioned/corrected, not silently overwritten”
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:457`), but `project_evidence` has no `version`,
  `superseded_by`, or correction link (`:290-310`). Project decisions are “immutable;
  supersede with a new decision” (`:458`), but the table has no `supersedes_decision_id`.

**Why it matters**

These are not optional polish items. They determine whether the UI can honestly show an
attachment, a saved draft, a rotation-needed secret, or a corrected evidence record. If the
fields are exposed but not stored, the implementation will either fabricate state or
silently drop data.

**Recommendation**

For each field, choose one:

- Add the storage and the flow (artifact upload + attachment mapping; server-side draft
  table or explicitly remove `draft`; vault metadata fields; evidence version/supersedes).
- Or remove the field from the Phase 2.4 contract and state that it is deferred.

Do not expose a field that has no source of truth.

---

### M2 — Expired approvals are not swept, and pending counts can include expired records

**Severity:** Medium
**Affects:** Phase 2.7, approval inbox, pending badge

**Evidence**

- `ApprovalService.expireApproval` exists (`core/approvals/approval-service.ts:367`), but a
  repository search found no caller.
- `decideApproval` transitions an expired request to `expired` only when someone attempts a
  decision (`:286-310`).
- `verifyAndConsume` returns `APPROVAL_EXPIRED` but does not persist the `expired` status
  (`:511-525`).
- `listAll()` returns rows by `requested_at` without filtering or recomputing expiry
  (`control-plane/db/sqlite-store.ts:1593-1597`).

**Why it matters**

An approval whose `expires_at` has passed can remain `pending` in the database. The
Approval Inbox and `pending-count` can show it as actionable. The owner sees a stale card
until they try to decide it. That is a misleading state, even though the decision itself
fails closed.

**Recommendation**

Add a deterministic expiry sweep (scheduler or request-time projection) and make
`pending-count` count only `status = 'pending' AND (expires_at IS NULL OR expires_at > now)`.
Persist `expired` in `verifyAndConsume` as well. Add a test with an expired pending approval
that checks the list, the badge, and the decide path.

---

### M3 — Proposed error codes do not match the codes the existing services return

**Severity:** Medium
**Affects:** API client, contract tests, UI error handling

**Evidence**

| Contract code | Actual code | Evidence |
|---|---|---|
| `UNAUTHENTICATED` | `MISSING_SESSION_COOKIE` | `PHASE_2_4_API_CONTRACTS.md:1161`; `core/auth/auth-service.ts:1024` |
| `AGENT_PRIVILEGE_FORBIDDEN` | `AGENT_PRIVILEGED_PERMISSION_FORBIDDEN` | `PHASE_2_4_API_CONTRACTS.md:1168`; `core/rbac/rbac-engine.ts:119` |
| `APPROVAL_ALREADY_DECIDED` | `INVALID_STATE_TRANSITION` | `PHASE_2_4_API_CONTRACTS.md:1172`; `core/approvals/approval-service.ts:217` |

**Why it matters**

A new `/api/v1` route that wraps the existing service will return the existing code unless
the route translates it. The UI and contract tests will otherwise branch on a code that is
never emitted.

**Recommendation**

Either translate at the route boundary or change the catalogue to the real codes and add
aliases only if needed. Add one test per code against the actual service.

---

### M4 — `/api/v1` is both “new domains only” and a duplicate of existing write domains; `/conversations/search` is ordered after `/:id`

**Severity:** Medium
**Affects:** Phase 2.5–2.9, route maintenance, reviewability

**Evidence**

- `PHASE_2_4_API_CONTRACTS.md:1281` says: “Add `/api/v1/*` for new domains only.”
- The same document proposes `/api/v1/projects` create/update/delete (`:819`),
  `/api/v1/agents` create/update/status (`:890-930`), `/api/v1/models` create/update
  (`:961-999`), and `/api/v1/approvals/:id/decide` (`:653`). These are existing domains,
  not new ones.
- `GET /api/v1/conversations/:id` is documented at `:389`; `GET
  /api/v1/conversations/search` is documented later at `:554`. If implemented in that
  order with Express, `search` is captured by `/:id`.

**Why it matters**

Two write paths for the same domain double the authorization, audit, and test surface. The
`/search` ordering is a classic route-shadowing bug. The contradiction also makes the
“new UI uses v1, old dashboard uses /api” migration rule hard to review.

**Recommendation**

Pick one:

- Restrict `/api/v1` to genuinely new domains and read models (conversations, messages,
  work-items, project read model, vault metadata), and keep existing mutations on `/api`;
  or
- Update §23 to say that selected existing domains are versioned, and explicitly list which
  legacy routes remain the write path.

Register `/conversations/search` before `/conversations/:id`, or remove it and use the list
query. Add a route-order test.

---

### M5 — `WorkItemSummary.project_id` conflates managed project IDs and delegation project IDs

**Severity:** Medium
**Affects:** Phase 2.7 work-item read model, project links

**Evidence**

- `WorkItemSummary.project_id` is a single nullable string
  (`PHASE_2_4_API_CONTRACTS.md:695-705`), and the list filter is
  `project_id=proj_123` (`:712`).
- Managed projects use `proj_` IDs (`control-plane/management/management-service.ts:2043`).
- Delegation projects use `dproj_` IDs (`agents/delegation-engine.ts:428`).

**Why it matters**

A delegation task’s `project_id` is a `dproj_` value, while a managed project’s ID is
`proj_`. A UI that treats both as the same field can link to the wrong project or filter
across domains. The project detail read model already distinguishes
`linked_objectives.delegation_project_id` (`PHASE_2_4_API_CONTRACTS.md:765`), but the
work-item read model does not.

**Recommendation**

Expose separate fields (`managed_project_id` and `delegation_project_id`) or add a
`project_kind` discriminator. Make the filter explicit. Add a test with one managed project
and one delegation project that verifies no cross-link.

---

### M6 — Step-up MFA is required by the security design but not defined in the Phase 2.7/2.10 contracts

**Severity:** Medium
**Affects:** Phase 2.7, Phase 2.10, production deploy, governance changes

**Evidence**

- `PHASE_2_4_SECURITY_DESIGN.md:143` recommends a step-up window for `approval:decide`,
  vault writes, governance changes, and production deploy. It calls this a “Phase 2.7
  decision.”
- `PHASE_2_4_SECURITY_DESIGN.md:597` lists “No step-up MFA for approvals” as a current gap.
- Phase 2.7 scope (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:548-553`) has no MFA item.
- Phase 2.10 scope (`:605-612`) has no MFA item.
- Phase 2.11 scope (`:625-635`) adds “Step-up MFA for L4.”
- The API contract’s `POST /approvals/:id/decide` (`PHASE_2_4_API_CONTRACTS.md:653`) and
  vault write routes (`§15.2`) define no proof header or session-freshness requirement.

**Why it matters**

The security design says these actions need recent MFA, but the rollout places the control
in Phase 2.11. If Phase 2.7 or 2.10 is demonstrated to the owner before 2.11, the most
sensitive actions are available with only a long-lived session. That is a sequencing gap,
not a hidden gap, but it needs an explicit gate.

**Recommendation**

Decide now:

- Add a `mfa_verified_at`/freshness check to the session model and require a proof on
  approval decide, vault writes, production deploy, and governance changes; or
- State that Phase 2.7/2.10 are development-only and must not be exposed to real owner
  data until Phase 2.11.

Add the corresponding API contract field and tests. Do not leave “Phase 2.7 decision”
without a Phase 2.7 deliverable.

---

### M7 — The Phase 2.11 audit hash chain has no columns in Migration 9/10

**Severity:** Medium
**Affects:** Phase 2.11, audit integrity

**Evidence**

- `PHASE_2_4_SECURITY_DESIGN.md:511` requires each event to include `prev_hash` and
  `hash`.
- Phase 2.11 scope includes “Audit query projection and hash chain”
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:630`).
- Migration 9’s `audit_index` has no hash columns
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:350-372`).
- Migration 10 has retention and backup metadata only (`:377-395`).

**Why it matters**

The hash chain cannot be implemented from the proposed schema. The audit index is a
projection, but the source JSONL also has no documented hash field. Phase 2.11 would need an
unlisted migration or an unlisted change to the audit event envelope.

**Recommendation**

Add `prev_hash` and `hash` to the audit event contract and to the index (or a dedicated
`audit_chain` table), with a migration number and a verification test. Update the Phase 2.11
gate to include a tamper-detection test.

---

### M8 — Conversation and message content is plaintext at rest

**Severity:** Medium
**Affects:** Phase 2.5+, real owner content, backups

**Evidence**

- `PHASE_2_4_SECURITY_DESIGN.md:466` says SQLite and management backups are plaintext.
- `PHASE_2_4_SECURITY_DESIGN.md:503` lists “SQLite and management backups are plaintext at
  rest” as a residual gap.
- Migration 5 stores `messages.content` and `conversations.title` as ordinary `TEXT`
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:104-150`).
- The design is single-owner and local, but it does not gate real owner content on
  encryption.

**Why it matters**

Chat content is likely to contain sensitive business context. A host user, a copied state
directory, or a plaintext backup can read it. This is acknowledged, so it is not a hidden
claim, but it becomes more important when the new domain is the owner’s primary chat.

**Recommendation**

State an explicit gate: the prototype may use sample content; real owner content requires
either encrypted storage or an owner-accepted risk decision. Encrypt full backups before
they leave the host, as Phase 2.11 already says. Add the decision to the Phase 2.5 gate.

---

### M9 — The architecture overstates the current delegation model path

**Severity:** Medium
**Affects:** Architecture accuracy, model routing assumptions

**Evidence**

- `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md:492-495` says the delegation engine calls
  `definition.preferred_model_ids[0]`.
- `PHASE_2_4_SECURITY_DESIGN.md:366-367` says the deterministic handlers do not currently
  call `tryModelJson`; the worker is used for health/protocol tests, not general reasoning.
- The only `preferred_model_ids[0]` use in `agents/delegation-engine.ts:808` is inside
  `tryModelJson`, which the deterministic handlers do not call.

**Why it matters**

The architecture is used to justify the chat orchestrator’s model path. If it claims the
delegation engine already routes through `preferred_model_ids[0]`, a reviewer may assume a
tested path exists when it does not. The security doc is more accurate.

**Recommendation**

Correct the architecture wording to say the helper exists but is not on the deterministic
decision path. If the intent is to activate it, add that to the phase scope and tests.

---

### M10 — PR #5’s title and body do not describe the Phase 2.4 documents on the branch

**Severity:** Medium
**Affects:** Review traceability, merge gate

**Evidence**

- Owner-provided PR #5 state: title “feat: complete Phase 2.1 control panel prototype”,
  `body_has_phase24: false`.
- The branch head `f19f486` adds the Phase 2.4 architecture/API/data/security docs.
- The context also records CI run #1 for the head as `in_progress` at capture time.

**Why it matters**

A reviewer opening PR #5 sees a Phase 2.1 title and a body that does not mention Phase 2.4.
The Phase 2.4 design can be merged without the review trail saying so. That is a delivery
governance issue, not a code defect.

**Recommendation**

Update the PR title/body to describe the full 2.1–2.4 documentation set, or split the Phase
2.4 docs into a separate documentation PR. Do not merge until the head CI run is green.

---

### L1 — `api_idempotency_keys` stores `response_json`, while the contract promises a response body hash

**Severity:** Low
**Affects:** Phase 2.5/2.6 idempotency implementation

**Evidence**

- `PHASE_2_4_API_CONTRACTS.md:213-218` says the first request “stores the response status
  and body hash.”
- Migration 6 stores `response_status` and `response_json`
  (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:210-219`), but no `response_body_hash`.

**Why it matters**

Storing the full response is a valid design, but the contract describes a different one. A
test that looks for a body hash will fail, and a retry that needs the original body must
read `response_json`.

**Recommendation**

Either add `response_body_hash` or change the contract to “stores the response status and
body.” Keep the same-key/different-body conflict test.

---

### L2 — Usage, rotation status, environment nullability, and draft semantics are under-specified

**Severity:** Low
**Affects:** Phase 2.6, Phase 2.7, Phase 2.10

- `message.done` includes token usage (`PHASE_2_4_API_CONTRACTS.md:522`), but the
  `messages` table has no usage columns (`PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md:125-150`).
  If usage is event-only, say so; if it is persisted, add the fields.
- `VaultItem.status` includes `needs_rotation` (`:1045`), but no rotation interval or
  policy is defined.
- `ApprovalDetail.environment` is required (`:600`), while the contract `Approval` type
  makes it optional (`contracts/types/approval.ts:27`). Decide whether the API is nullable
  or backfills a default.
- `ConversationDetail.draft` (`:284`) needs a server/local ownership decision.

These are small, but they create “what does this field mean?” questions in the first
implementation phase.

---

### L3 — The UX blueprint still names the old endpoints

**Severity:** Low
**Affects:** Documentation consistency

`CONTROL_PANEL_UX_BLUEPRINT.md:906-913` still lists:

- `/api/conversations` instead of `/api/v1/conversations`;
- `/api/conversations/:id/messages/:messageId/stop` instead of
  `/api/v1/messages/:id/stop`;
- `POST /api/conversations/:id/messages` “returns assistant stream/SSE” instead of the
  Phase 2.4 `202` + separate stream URL.

The Phase 2.4 API contract is the newer document, but the blueprint is still the UI
reference. Mark the old table as superseded or update it.

---

### L4 — Several used error codes are missing from the catalogue

**Severity:** Low
**Affects:** Contract completeness

The API uses `STREAM_TIMEOUT` (`PHASE_2_4_API_CONTRACTS.md` §22), `IDEMPOTENCY_KEY_REQUIRED`
(implied by §7), and `IF_MATCH_REQUIRED` (implied by §6), but the catalogue at `:1155-1190`
does not list them. Vault validation codes (`INVALID_SECRET_KEY`, `INVALID_SECRET_SCOPE`,
`INVALID_SECRET_VALUE`, `SECRET_NOT_FOUND`) are also absent. Add them or state that the
catalogue is not exhaustive.

---

## 5. Security, auth, and approval assessment

### 5.1 Owner authority and approvals

The current approval kernel is stronger than the prototype UI suggests:

- Only the designated owner may decide (`NON_DESIGNATED_OWNER_FORBIDDEN`).
- The requester cannot decide (`SELF_APPROVAL_FORBIDDEN`).
- Agents cannot decide (`AGENT_APPROVAL_FORBIDDEN`).
- Wildcard scopes are forbidden.
- Expiry is checked before decision.
- Single-use approvals bind task, action, environment, resource, and permission.
- Audit failure blocks the decision.

That is a good foundation. The Phase 2.4 design preserves it instead of replacing it.

The gaps are:

- **No step-up MFA** for approval decide, secret writes, production deploy, or governance
  changes. The security doc says this is a Phase 2.7 decision, but the rollout places it in
  Phase 2.11.
- **No hash chain** yet; a privileged host user can edit the JSONL.
- **No execution atomicity**: consumption and effect are separate. The security doc names
  this gap.
- **No expiry sweep**: pending counts can include expired records.
- **No decision reason field**: the request reason is overwritten.
- **No typed subject wiring**: the migration adds columns but the write path does not.

None of these is an approval bypass in the current code. They are reasons not to describe
the current approval path as a complete production approval gate.

### 5.2 Authentication and session controls

Verified:

- `HttpOnly`, `Secure`, `SameSite`, `Path=/`, `Max-Age`.
- `Partitioned` for the embedded HTTPS iframe mode.
- `SESSION_EXPIRED`, `SESSION_REVOKED`, and `MISSING_SESSION_COOKIE` exist.
- Argon2id password hashing and a login rate limiter are present.
- `SameSite` is configurable `strict`/`lax`, with a strict example default.

The security doc correctly says there is no passkey HTTP flow, no per-session CSRF token,
and no CSP/HSTS. It also correctly says the Origin check allows requests where both Origin
and Referer are absent. That is a documented gap, not a hidden one.

### 5.3 CSRF

The existing middleware protects all non-GET/HEAD/OPTIONS `/api` requests with a static
header and an Origin/Referer host check. That is adequate for the current POST/PATCH/DELETE
surface.

It is not adequate for a state-changing GET. H1 must be fixed before the SSE route is
implemented.

### 5.4 Secrets

The vault implementation is materially sound:

- AES-256-GCM with AAD.
- Atomic file write through a `0600` temp file.
- Audit failure rolls back the write.
- Metadata only in the list response.
- No reveal route.

The Phase 2.4 vault API is metadata-only, which is consistent. The missing pieces are
storage/flow for `last_rotated_at`, `needs_rotation`, and soft delete. The security doc
already recommends soft delete; the data model does not implement it.

### 5.5 Residual risks the documents already admit

The security doc is unusually honest. It lists no CSP/HSTS, no step-up MFA, no passkey HTTP
flow, no hash chain, no multi-owner isolation, no egress proxy, no general tool gateway,
plaintext SQLite/backups, and a static CSRF header. This review did not find a hidden claim
that those controls exist.

---

## 6. Data model and rollout assessment

### 6.1 What is sound

- Migrations 5–10 are additive; no destructive rewrite is proposed.
- Migration rules require `BEGIN IMMEDIATE`, one transaction per migration, deterministic
  backfill, and a backup before migration.
- Foreign keys are enabled in the runtime (`control-plane/db/sqlite-store.ts:696`).
- WAL and a 5-second busy timeout are enabled (`:694-697`).
- Indexes cover the main list/thread/approval/evidence/audit queries.
- Feature flags default to `false`.
- Rollback keeps additive tables and does not un-consume approvals.

### 6.2 What blocks the rollout

- **Migration 6 is not assigned to a phase** (H6).
- **Version/subject columns are not wired into types or SQL** (H3).
- **`decision_reason` is missing** (H4).
- **Attachments/drafts/vault metadata/evidence versioning are not modeled** (M1).
- **Expiry is not swept** (M2).
- **Audit hash chain has no schema** (M7).
- **Plaintext chat at rest is acknowledged but not gated** (M8).

### 6.3 Migration-specific notes

- Migration 5’s `conversations.version` is present, but no code path increments it.
- Migration 7’s backfill is deterministic and matches the actual runtime prefix
  `system:management_control_plane:runtime:<workerId>`; that specific claim is correct.
- Migration 7’s `subject_type`/`subject_id`/`version` are not written by the existing
  `SqliteApprovalStore.save`.
- Migration 8’s `delegation_projects.managed_project_id` has no foreign key. That is
  acceptable for a cross-domain link, but the API/UI must not assume referential integrity.
- Migration 9’s `audit_index` is rebuildable, but it has no hash fields for the Phase 2.11
  chain.
- Migration 10’s `backup_artifacts` records `encrypted`, but no encryption key identifier or
  restore verification field is defined.

---

## 7. Cross-document consistency matrix

`ARCH` = `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`; `API` = `PHASE_2_4_API_CONTRACTS.md`; `DATA` = `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`; `SEC` = `PHASE_2_4_SECURITY_DESIGN.md`; `BLUEPRINT` = `CONTROL_PANEL_UX_BLUEPRINT.md`.

| Claim A | Claim B | Status |
|---|---|---|
| `GET /messages/:id/stream` starts inference (`ARCH:351-358`) | “The stream is read-only” (`API:1274`) | **Contradiction** |
| “Persist assistant message only after terminal” (`ARCH:366`) | Pending assistant in `202` (`API:462`); insert placeholder (`DATA:683`) | **Contradiction** |
| `ApprovalDetail.decision_reason` (`API:593`) | One `reason` column (`control-plane/db/migrations.ts:132`); decision overwrites (`core/approvals/approval-service.ts:327`) | **Missing storage / data loss** |
| `version` on approval/project/agent/model (`API:603,751,911,983`) | No version in approval/project types; no columns for agents/models | **Not wired** |
| `If-Match` required (`API:66,189`) | Client sends no headers (`src/api/client.ts:67-104`) | **Not implementable from UI** |
| Migration 6 tables (`DATA:207-250`) | Phase 2.5/2.6 require idempotency; no phase applies Migration 6 | **Orphaned migration** |
| `/api/v1` for “new domains only” (`API:1281`) | `/api/v1` duplicates projects/agents/models/approvals (`API:819,890,961,653`) | **Contradiction** |
| `/api/v1/conversations/:id` (`API:389`) | `/api/v1/conversations/search` (`API:554`) documented after `/:id` | **Route-shadowing hazard** |
| “Delegation engine calls preferred_model_ids[0]” (`ARCH:494`) | Security says handlers do not call it (`SEC:366-367`); only unused helper (`agents/delegation-engine.ts:808`) | **Overstated** |
| Step-up MFA required (`SEC:143`) | Phase 2.7/2.10 no MFA item; Phase 2.11 adds it (`DATA:635`) | **Unscheduled** |
| Audit hash chain (`SEC:511`) | Migration 9/10 no hash columns (`DATA:350-395`) | **Missing schema** |
| Blueprint `/api/conversations` (`BLUEPRINT:906-913`) | API `/api/v1/conversations` (`API:323`) | **Stale reference** |

---

## 8. Test-plan gaps

The Phase 2.4 contract test plan is a good start, but these tests are missing or cannot be
executed with the current client:

1. **Stream start/attach:** two concurrent GETs produce one model call; a reconnect does
   not restart inference; a GET without a started job does not start one.
2. **Placeholder recovery:** process dies after message commit and before terminal event;
   the message is recoverable and never silently complete.
3. **Version write path:** every PATCH/DELETE increments `version`; a stale `If-Match`
   returns `409 VERSION_CONFLICT`; agents and models have a real version column.
4. **Typed subject:** a new approval created after Migration 7 has non-null
   `subject_type`/`subject_id`; backfilled and new records behave the same.
5. **Decision reason:** request and decision reasons both survive a reload.
6. **Client transport:** idempotency key, same-key/different-body conflict, ETag round-trip,
   and stale If-Match through `src/api/client.ts`.
7. **Migration order:** 1–5 then 6 then 7 applies cleanly to a copy of the current DB.
8. **Expiry sweep:** expired pending approvals do not appear in the pending count and
   cannot be decided.
9. **Error codes:** the route returns the catalogue code, not only the underlying service
   code.
10. **Route order:** `/conversations/search` is not captured by `/:id`.
11. **Work-item project IDs:** managed and delegation projects do not cross-link.
12. **Vault metadata:** no value in any response, error, audit, log, or prompt; rotation
    preserves `created_at`; soft delete/status is honest.
13. **Audit chain:** tamper detection after Phase 2.11.
14. **PR/CI:** head CI is green before merge; the PR body names the Phase 2.4 documents.

---

## 9. Prioritized remediation

### P0 — before Phase 2.5

1. **Fix stream semantics (H1/H2).** Decide whether POST starts generation; make GET
   attach/replay only; persist the assistant placeholder; update all four documents and
   tests.
2. **Fix the client transport (H5).** Add `If-Match`, `Idempotency-Key`, and ETag handling.
3. **Fix migration order (H6).** Assign Migration 6 to Phase 2.5 or split it.
4. **Wire version/subject columns (H3).** Add fields, SQL, atomic conditional updates, and
   ETags; add agent/model version columns or remove those fields.
5. **Add `decision_reason` (H4).** Preserve the request reason and store the decision
   reason.

### P1 — before Phase 2.6/2.7/2.8

6. Resolve attachments/drafts/vault metadata/evidence versioning (M1).
7. Add the expiry sweep and correct pending counts (M2).
8. Align error codes (M3).
9. Resolve the `/api/v1` scope and `/search` route order (M4).
10. Separate managed and delegation project IDs in work items (M5).
11. Schedule step-up MFA or explicitly gate real owner data (M6).
12. Add the audit hash-chain schema or move it to an explicit migration (M7).
13. Correct the delegation model-path claim (M9).
14. Update PR #5 title/body and confirm CI (M10).

### P2 — documentation cleanup

15. Add the response body hash or correct the idempotency text (L1).
16. Clarify usage, rotation status, environment nullability, and drafts (L2).
17. Mark the UX blueprint table as superseded or update it (L3).
18. Complete the error catalogue (L4).

---

## 10. Evidence index

| Claim / finding | Evidence |
|---|---|
| No conversation/message/stream routes | `control-plane/server/create-control-plane-app.ts` route registry |
| Approval self/owner/expiry/audit checks | `core/approvals/approval-service.ts:188-360` |
| Approval consume binding | `core/approvals/approval-service.ts:416-560` |
| `expireApproval` has no caller | Repository search; only definition at `core/approvals/approval-service.ts:367` |
| `reason` overwritten on decision | `core/approvals/approval-service.ts:327`; `control-plane/db/sqlite-store.ts:1551-1594` |
| Approval table only has one `reason` | `control-plane/db/migrations.ts:132` |
| Approval record lacks version/subject | `core/approvals/approval-types.ts:1-5` |
| Project record lacks version | `control-plane/db/store-types.ts:355-372` |
| Managed agents/models lack version | `control-plane/db/migrations.ts:248-278` and following |
| Client has no custom headers/ETag | `src/api/client.ts:67-104` |
| GET skips CSRF | `control-plane/server/create-control-plane-app.ts:595-601` |
| Rate limit 180/min | `control-plane/server/create-control-plane-app.ts:513-547` |
| Session cookie flags | `core/auth/session-manager.ts:48-118` |
| Vault AES-GCM/AAD/rollback | `core/secrets/secrets-manager.ts:209-305` |
| SQLite WAL/FK/busy timeout | `control-plane/db/sqlite-store.ts:694-697` |
| Delegation `dproj_` IDs | `agents/delegation-engine.ts:428` |
| Managed `proj_` IDs | `control-plane/management/management-service.ts:2043` |
| Unused model helper | `agents/delegation-engine.ts:808`; `PHASE_2_4_SECURITY_DESIGN.md:366-367` |
| Security residual gaps | `PHASE_2_4_SECURITY_DESIGN.md:590-600` |
| No broken internal links | Link check returned `bad_links []` |

---

## 11. Final assessment

The Phase 2.4 work is a credible architecture package. It identifies the real gaps, keeps
the existing governance kernel, and avoids pretending the prototype is connected. The
security design is candid about what is missing.

It is not implementation-ready. The six high findings are not cosmetic: they decide whether
the stream can start twice, whether a pending assistant message exists, whether optimistic
concurrency works, whether the approval rationale survives, whether the UI can send the
required headers, and whether the idempotency tables exist in the phase that needs them.

**Recommended decision:** keep PR #5 as a design/documentation PR. Fix H1–H6 and add the
missing contract tests before starting Phase 2.5. Do not describe the Phase 2.4 documents as
production approval or as evidence that the live integration exists.
