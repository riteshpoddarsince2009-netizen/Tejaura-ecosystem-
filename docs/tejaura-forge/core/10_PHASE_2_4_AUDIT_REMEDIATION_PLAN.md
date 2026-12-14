# TEJAURA Core — Phase 2.4 Audit Remediation Plan

**Status:** Remediation plan. H1–H6 are **OPEN** until code and tests prove otherwise. This
document does not claim they are fixed.

**Source audit:** [`../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md`](../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md)

**Scope:** the six HIGH findings plus the medium contract gaps that must be closed before
M2 conversation persistence.

---

## 1. Remediation order

```mermaid
flowchart LR
  H1[H1 stream start] --> H2[H2 message lifecycle]
  H2 --> H6[H6 migration assignment]
  H3[H3 version/subject] --> H4[H4 decision reason]
  H4 --> H5[H5 client transport]
  H1 --> T[Contract tests]
  H2 --> T
  H3 --> T
  H4 --> T
  H5 --> T
  H6 --> T
```

H1/H2/H6 are primarily contract and schema-assignment changes. H3/H4/H5 require code
changes and regression tests. Do not start M2 until all six are closed.

---

## 2. H1 — GET stream must not start inference

### Current defect

- Architecture starts model inference on `GET /messages/:id/stream`
  (`PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md:351-358`).
- API says the stream is read-only (`PHASE_2_4_API_CONTRACTS.md:1274`).
- CSRF middleware skips GET (`create-control-plane-app.ts:595-601`).
- A replay/prefetch/reconnect can trigger duplicate generation.

### Target contract

1. `POST /api/v1/conversations/:id/messages` creates the user message, pending assistant
   message, and generation job under an idempotency key.
2. `GET /api/v1/messages/:id/stream` only attaches/replays.
3. If a separate start endpoint is used, it must be `POST`, CSRF-protected, and idempotent.
4. A second stream open never starts a second generation.
5. A GET on a message with no job returns `409 MESSAGE_NOT_STREAMING` or `404`; it does not
   create one.

### Files to change

- `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md` §6.1, §8.4.
- `PHASE_2_4_API_CONTRACTS.md` §9.7, §9.9, §22.
- `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md` §9.1.
- New conversation/stream service tests when implemented.

### Acceptance

- Two concurrent `GET /stream` calls produce one model call and one terminal event set.
- A GET on an idle message produces no job.
- A reconnect with `Last-Event-ID` replays without inference.
- The API contract no longer says “read-only” while starting work.

---

## 3. H2 — One assistant-message lifecycle

### Current defect

- Architecture says persist only after terminal (`ARCH:366`).
- API returns a pending assistant with a `stream_url` (`API §9.7`).
- Data flow inserts a placeholder (`DATA:683`).
- Phase 2.6 test says persist final only (`DATA:539`).

### Target lifecycle

```text
POST message
  -> transaction: user message (complete) + assistant message (pending) + job
  -> 202: assistant_id + stream_url
  -> worker appends stream events
  -> terminal event: conditional update to complete/failed/cancelled
  -> exactly one terminal transition
```

Rules:

- The pending assistant row exists before the stream URL is returned.
- Empty content is allowed only while `status = pending`.
- A terminal update uses `WHERE message_id = ? AND status IN ('pending','streaming')`.
- A crash after commit leaves a recoverable pending/streaming message.
- A failed generation stores `error_json` and a terminal status.
- A cancelled generation is terminal and idempotent.

### Files to change

- `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md` §6.1.
- `PHASE_2_4_API_CONTRACTS.md` §9.7, §9.9, §22.
- `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md` §2.2, §5 Phase 2.6, §9.1.
- Conversation/message schema and service in M2.

### Acceptance

- A stream URL always points to an existing assistant row.
- A process kill after commit and before terminal event is recoverable.
- Two terminal workers cannot both finalize the row.
- The Phase 2.6 test wording matches the implementation.

---

## 4. H3 — Wire version and subject fields

### Current defect

- Migration 7 adds `approvals.subject_type`, `subject_id`, `version` and
  `managed_projects.version` (`DATA:255-258`, `DATA:284`).
- `ApprovalRecord` and `ManagedProjectRecord` do not contain them.
- SQL read/write paths do not persist them.
- `managed_agents` and `managed_models` have no `version` column.
- The API exposes `version` on projects/agents/models (`API:751,911,983`) and
  `If-Match` requirements (`API:66,189`).

### Target

1. Add `version` to approval, project, agent, and model records where the API exposes it.
2. Add `subject_type` and `subject_id` to approvals.
3. Add `version` to `managed_agents` and `managed_models` if those resources remain
   versioned; otherwise remove `version` from their API contracts.
4. Persist the fields in every INSERT/UPDATE and hydrate them on read.
5. Add `If-Match`/ETag tests.

### Files to change

- `contracts/types/approval.ts`
- `core/approvals/approval-types.ts`
- `core/approvals/approval-service.ts`
- `control-plane/db/migrations.ts`
- `control-plane/db/sqlite-store.ts`
- `control-plane/db/store-types.ts`
- `control-plane/management/management-service.ts`
- `src/types/controlPlane.ts`
- `src/api/client.ts` (ETag/If-Match)

### Acceptance

- Creating an approval writes subject/version.
- Reading an approval returns them.
- Updating a project with the correct version increments it; a stale version returns `409`.
- Agent/model API version claims match the schema.
- A migration test proves columns exist and are populated.

---

## 5. H4 — Persist decision reasons independently

### Current defect

- API exposes `reason` and `decision_reason` (`API:592-593`).
- The table has one `reason` column (`migrations.ts:132`).
- `decideApproval` overwrites `reason` with the decision reason
  (`approval-service.ts:327`).
- `sqlite-store.ts:1551-1594` writes one reason.

### Target

- `reason` = why the approval was requested.
- `decision_reason` = why the owner approved/rejected.
- `decided_by`/`decided_at` = existing `reviewed_by`/`reviewed_at`.
- `version` increments on decision.
- The audit event records both reasons or references the record; it never loses the request
  rationale.

### Files to change

- `contracts/types/approval.ts`
- `core/approvals/approval-types.ts`
- `core/approvals/approval-service.ts`
- `control-plane/db/migrations.ts`
- `control-plane/db/sqlite-store.ts`
- `src/types/controlPlane.ts`
- approval UI if it displays reasons

### Acceptance

- Create with request reason; decide with decision reason; both survive a reload.
- A rejected decision keeps the request reason.
- The API response and DB row agree.
- A migration backfills `decision_reason` as `NULL` for existing records.

---

## 6. H5 — Frontend transport for ETag, If-Match, Idempotency-Key

### Current defect

- `src/api/client.ts:67-104` accepts only `method` and `body`.
- It sends no `If-Match` or `Idempotency-Key`.
- It discards response headers, so it cannot read `ETag`.
- Phase 2.5 create/rename/delete and Phase 2.6 message send cannot satisfy the contract.

### Target

```ts
interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  ifMatch?: string | number;
  idempotencyKey?: string;
  headers?: Record<string, string>;
}

interface ApiResponse<T> {
  data: T;
  etag?: string;
  status: number;
}
```

Rules:

- `If-Match` is sent when `ifMatch` is present.
- `Idempotency-Key` is sent when `idempotencyKey` is present.
- `ETag` is read from the response and exposed to the caller.
- The client still sends CSRF on mutations.
- Errors preserve `code`, `message`, `approval_id`, and `retryable`.

### Files to change

- `src/api/client.ts`
- `src/types/controlPlane.ts`
- relevant views that update/delete versioned resources
- e2e/unit tests for headers

### Acceptance

- A request with `ifMatch` sends the header.
- A response with `ETag` exposes it.
- A 409 `VERSION_CONFLICT` surfaces a user-visible retry path.
- A duplicate idempotency key does not create a duplicate effect.

---

## 7. H6 — Assign Migration 6 to a rollout phase

### Current defect

- Migration 6 creates `api_idempotency_keys`, `artifacts`, and `message_attachments`
  (`DATA:207-250`).
- Phase 2.5 lists only Migration 5 (`DATA:499-503`).
- Phase 2.6 lists no migration (`DATA:521-526`).
- Phase 2.7 starts at Migration 7 (`DATA:548`).
- No phase applies Migration 6.

### Target

- Assign Migration 6 to **M2** (conversation persistence), before message send is enabled.
- Add `request_hash` and `response_json` to the idempotency table.
- Keep `artifacts` and `message_attachments` in the same migration or split them with
  explicit versions.
- Document the rollback: additive tables can remain if the application rolls back.

### Files to change

- `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md` §2.3, §5.
- `PHASE_2_4_API_CONTRACTS.md` §7.
- `control-plane/db/migrations.ts` when M2 starts.

### Acceptance

- The rollout table shows Migration 6 under M2.
- A migration test applies 5 and 6 in order.
- A duplicate idempotency request replays the stored response.
- No phase can require idempotency before its table exists.

---

## 8. Medium gaps to close before M2

| Gap | Required action |
|---|---|
| `/api/v1` duplicates existing resources | Adopt namespace policy; no duplicate writes |
| `/conversations/search` shadowed by `/:id` | Register exact route first or use a router |
| `decision_reason`/`reason` mismatch | H4 |
| `version`/ETag mismatch | H3/H5 |
| Expired approvals not swept | Add scheduled expiry and persist `expired` |
| Error code drift | Normalize catalogue against service returns |
| Vault `last_rotated_at`/`needs_rotation` absent | Add metadata or remove from contract |
| Project evidence/decision versioning absent | Add version/supersedes fields |
| `proj_`/`dproj_` conflation | Add canonical project link and explicit ID types |
| Attachments no upload path | Add artifact API or remove attachment claim |
| Draft no storage | Add draft table or make draft client-only and say so |
| Audit hash chain absent | Schedule for M12; do not claim it |
| Step-up MFA absent | Schedule for M12; do not claim it |
| CSRF absent Origin/Referer allowed | Harden in M1/M12; add test |

---

## 9. Test plan

### 9.1 Migration tests

- Apply migrations to a fresh DB.
- Apply to a copy of the Stage 4.6 DB.
- Verify `schema_migrations` order.
- Verify foreign keys.
- Verify rollback strategy.

### 9.2 Approval tests

- Create request reason; decide with decision reason; reload.
- Expired/reused/wrong-owner/wrong-resource denial.
- Version conflict.
- Audit failure blocks.

### 9.3 Client transport tests

- `If-Match` header sent.
- `Idempotency-Key` header sent.
- `ETag` read.
- 409 surfaces conflict.
- CSRF still sent.

### 9.4 Conversation/stream tests (M2/M4)

- Idempotent append.
- Pending assistant exists before stream URL.
- GET stream does not start inference.
- Two streams → one generation.
- Terminal finalization once.
- Crash recovery.

### 9.5 Security tests

- Owner isolation.
- Cross-project denial.
- Secret redaction.
- CSRF absence rejection.
- Provider endpoint allowlist.
- No agent self-approval.

---

## 10. Definition of done

H1–H6 are closed only when:

1. The contract documents are internally consistent.
2. The schema and TypeScript records agree.
3. The SQL read/write paths persist and hydrate the fields.
4. The frontend transport sends/reads the required headers.
5. The migration is assigned to a rollout phase.
6. Tests listed above pass in CI or the local suite.
7. The final report states exactly what changed and what remains.

Until then, the audit findings remain **OPEN**.

---

## 11. Proposed M1 implementation sequence

1. Freeze the contract decisions in this document set.
2. Add migration and record fields for H3/H4.
3. Update approval service and SQL paths.
4. Add client transport for H5.
5. Update Phase 2.4 docs for H1/H2/H6.
6. Add tests.
7. Run typecheck, unit tests, build, and relevant e2e.
8. Report evidence; do not merge or deploy.

**Owner approval required before step 2.**

---

## 12. Related documents

- [`09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md`](09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md)
- [`03_CORE_DATA_MODEL_PLAN.md`](03_CORE_DATA_MODEL_PLAN.md)
- [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md)
- [`08_SECURITY_AND_APPROVAL_MATRIX.md`](08_SECURITY_AND_APPROVAL_MATRIX.md)
- [`../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md`](../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md)
