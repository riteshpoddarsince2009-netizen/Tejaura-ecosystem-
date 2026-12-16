# Phase 2.5A — H1–H6 Reconciliation

**Status:** Visual construction phase. H1–H6 remain **OPEN**. No backend integration is
claimed or attempted in this phase.

**Source review:** [`PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md`](PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md)

**Remediation plan:** [`core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)

---

## 1. Why this record exists

Phase 2.5A builds the visual interface and a live review workbench. It does not connect a
model, agent runtime, approval service, database, or API. The six HIGH findings from the
Phase 2.4 review are therefore not dependencies for the visual prototype, but they must not
be silently skipped.

This record:

1. names every finding;
2. states its current status;
3. points to the remediation section and future contract test;
4. records the boundary that keeps the visual prototype from pretending the backend exists.

---

## 2. Finding status

| ID | Finding | Status | Gate | Remediation | Future contract test |
|---|---|---|---|---|---|
| H1 | `GET /messages/:id/stream` starts inference and is described as read-only | **OPEN** | Phase 2.6 | [Plan §2](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md#2-h1--get-stream-must-not-start-inference) | Two concurrent stream opens produce one model call and one terminal event set; GET on an idle message creates no job |
| H2 | Assistant-message persistence rules contradict the pending placeholder | **OPEN** | Phase 2.6 | [Plan §3](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md#3-h2--one-assistant-message-lifecycle) | Pending row exists before `stream_url`; terminal transition is conditional and exactly once; crash recovery leaves a recoverable row |
| H3 | `version`, `subject_type`, and `subject_id` are not wired into records or SQL | **OPEN** | Phase 2.5 / 2.7 / 2.8 / 2.9 | [Plan §4](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md#4-h3--wire-version-and-subject-fields) | Create/read approval with typed subject and version; stale project version returns `409`; agent/model version claims match schema |
| H4 | `decision_reason` has no storage and the decision path overwrites request `reason` | **OPEN** | Phase 2.7 | [Plan §5](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md#5-h4--persist-decision-reasons-independently) | Create with request reason; decide with a distinct decision reason; both survive reload |
| H5 | Frontend client cannot send `If-Match`/`Idempotency-Key` or read `ETag` | **OPEN** | Phase 2.5 | [Plan §6](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md#6-h5--frontend-transport-for-etag-if-match-idempotency-key) | Header round-trip, `ETag` read, stale `If-Match` conflict, duplicate idempotency key has one effect |
| H6 | Migration 6 is orphaned from every rollout phase | **OPEN** | Phase 2.5 | [Plan §7](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md#7-h6--assign-migration-6-to-a-rollout-phase) | Migration order test applies 5 then 6; duplicate idempotency request replays stored response |

No row may be marked closed until code and tests prove it. This document is a reconciliation
record, not a fix.

---

## 3. Phase 2.5A boundary

The visual prototype:

- has no `fetch`, `EventSource`, WebSocket, or `/api` call;
- has no model adapter, agent runtime, approval writer, audit writer, or database;
- labels sample content as **Sample data**;
- does not change authentication, policy, approvals, audit, CSRF, MFA, or schema;
- does not alter `src/api/client.ts` or the control-plane;
- does not claim that any H1–H6 item is resolved.

The boundary is enforced by
[`contracts/tests/phase-2-5a-ui-boundary.test.ts`](../../contracts/tests/phase-2-5a-ui-boundary.test.ts).

---

## 4. Contract test plan for M1/M2

These are the tests that must exist when the remediation is implemented. They are listed
here so the visual phase cannot quietly drop them.

| Test | Asserts |
|---|---|
| `stream-attach-is-read-only` | A `GET` stream attach on an idle message creates no generation job and no model call |
| `stream-two-attaches-one-generation` | Two concurrent attaches produce one generation and one terminal event set |
| `stream-reconnect-replays` | `Last-Event-ID` replays buffered events without inference |
| `pending-assistant-before-stream-url` | The assistant row exists before the API returns `stream_url` |
| `terminal-transition-once` | Two workers cannot both finalize the same assistant row |
| `crash-after-commit-recovery` | A process kill after commit leaves `failed` or recoverable, never silently `complete` |
| `approval-subject-version-persist` | New approvals write non-null `subject_type`/`subject_id` and a version |
| `project-version-conflict` | A stale `If-Match` returns `409 VERSION_CONFLICT`; a valid one increments version |
| `approval-decision-reason-survives` | Request `reason` and decision `decision_reason` survive reload |
| `client-header-round-trip` | The client sends `If-Match` and `Idempotency-Key`, reads `ETag`, and preserves error codes |
| `migration-5-then-6` | Migrations apply in order on a copy of the current database |
| `idempotent-replay` | The same key and body replay the stored response; a different body conflicts |

---

## 5. Phase gate

Phase 2.5A may be reviewed visually. It may not be described as backend-integrated, and no
dependent backend phase may start until H1–H6 are closed under the remediation plan.

**Owner approval is required before H3/H4/H5 code changes and before any backend
integration.**
