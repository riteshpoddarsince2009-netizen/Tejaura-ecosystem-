# Product Operations — Implementation Plan

**Status:** Proposed. No phase has started. No merge or deployment is authorised.

---

## 1. Preconditions

Before any product operations code:

1. Re-read the current repository and PR #5.
2. Confirm the Phase 2.4 H1–H6 status.
3. Close H3, H5, and H6 for the routes this program needs.
4. Approve the product/team registry model.
5. Approve the product-scoped permission names.
6. Approve the team tiers and role catalog.
7. Confirm the monitoring integrations and their real signal sources.
8. Confirm incident severity thresholds and escalation windows.

If a precondition is unresolved, the phase does not start.

---

## 2. Phases

### Phase PO-0 — Design review

**Goal:** Owner approves or narrows the architecture.

Deliverables: this document set, representative UI at `#operations`, owner decision record,
and accepted open questions.

Exit gate: owner signs the architecture and permission model; no unresolved blocking
question.

---

### Phase PO-1 — Read-only registry and central view

**Goal:** Register products and teams; show real records without mutations.

Scope: Migration 11; read routes for products, teams, and central view; product/team scope
enforcement; UI wired to real read-only data behind a feature flag; sample mode remains the
default for the prototype.

Tests: product/team scope isolation; no secret value in any response; unknown product
returns 404; central view aggregates only authorized products; audit read access.

Exit gate: no mutation route; no monitoring claim; owner review of real records.

---

### Phase PO-2 — Schedules and tasks

**Goal:** Create and run recurring operational work with evidence.

Scope: Migration 12; schedule materialisation with per-slot idempotency; task create/update
with scope and evidence; overdue/blocked queries; UI for schedule and task coordination.

Tests: duplicate slot prevention; missed-slot record; paused team creates no tasks;
cross-product dependency rejected; completion without evidence rejected; production-gated
task waits for approval.

Exit gate: H6 closed; scheduler and task tests pass; owner review of a real maintenance plan.

---

### Phase PO-3 — Monitoring and incidents

**Goal:** Connect at least one real signal and manage incidents honestly.

Scope: Migration 13; one real health integration per approved signal type; incident
lifecycle and owner escalation; recovery verification; UI for incidents and health.

Tests: unknown signal is not healthy; duplicate alert dedupe; SEV1/SEV2 close requires
owner; resolved cannot verify without signal; audit and approval path.

Exit gate: one real signal connected and verified; owner accepts severity policy; no
fabricated metric in the UI.

---

### Phase PO-4 — Team workspace, knowledge, and reports

**Goal:** Give each team its operational context and reporting surface.

Scope: Migration 14; team responsibilities, assignments, history; product and consolidated
reports; evidence links; owner decision record.

Tests: knowledge visibility; report evidence references; cross-product report aggregation;
no secret in knowledge or report; accessibility and responsive tests.

Exit gate: owner review of a real report; no unsupported performance score.

---

### Phase PO-5 — Controlled automation

**Goal:** Allow bounded autonomous work for low-risk tasks.

Scope: approved low-risk task execution; automatic incident creation from real alerts;
automatic maintenance task creation from schedules; owner escalation; rollback and pause
controls.

Tests: low-risk task executes and records evidence; gated action stops for approval; owner
stop pauses all schedules; failed automation opens an incident; no self-approval.

Exit gate: owner approves the automation scope; independent review; rollback drill passed.

---

## 3. Test matrix

| Area | Required tests |
|---|---|
| Registry | create/read/update, unique product, team membership, scope |
| Isolation | product A cannot read/write product B |
| Permissions | default deny, no wildcard, no self-escalation, no self-approval |
| Scheduling | due slot, duplicate slot, missed slot, paused team, maintenance window |
| Tasks | priority, due date, dependency, blocked, evidence, failure |
| Monitoring | connected, unknown, not connected, stale, degraded |
| Incidents | severity, transition, escalation, recovery, close gate, dedupe |
| Connections | model health propagation, no secret value, routing approval |
| Audit | mutation event, denial event, report generation, incident action |
| UI | route, tabs, product/team selection, axe, 390px overflow, dark mode |

---

## 4. Rollback

- Feature flag per phase.
- Migrations are additive; no destructive change.
- Read routes can be disabled without data loss.
- Schedule materialisation can be paused per team or globally.
- Incident automation can be frozen per product.
- Production deploy remains on the existing approved path.
- A failed phase is rolled back to the previous flag state; data is retained.

---

## 5. Definition of Done mapping

| Requirement | Evidence |
|---|---|
| Register multiple products | Product registry with at least two real products |
| Dedicated operational team per product | Team registry and membership with explicit responsibilities |
| Schedules and recurring tasks | Real schedule records and materialised tasks |
| Monitoring health | At least one real signal and honest unknown states |
| Coordinated maintenance | Central task coordination and dependency view |
| Reporting to owner | Product and consolidated reports with evidence |
| Two product workspaces + central view | Representative UI and, later, real routes |
| No false autonomy claim | UI copy and docs state what is not connected |
| Owner authority | Approval records for gated actions |
| Tests and independent review | Passing test matrix and review record |

---

## 6. What this package does not authorise

- merging PR #5;
- deploying to production;
- creating real teams or schedules;
- monitoring a real product;
- opening a real incident;
- spending money;
- publishing externally;
- changing credentials or permissions;
- claiming autonomous operations.

---

## 7. Review sequence

1. Owner reviews the architecture and UI.
2. Owner answers the open questions in [`09_REVIEW_CHECKLIST.md`](09_REVIEW_CHECKLIST.md).
3. Phase PO-0 is recorded as approved, narrowed, or rejected.
4. Only then does PO-1 start.
