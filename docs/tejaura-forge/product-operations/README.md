# Product Operations & Multi-System Management

**Status:** Architecture and representative UI submitted for owner review. **No product
registry, team registry, scheduler, monitoring integration, incident route, database
migration, deployment, or autonomous operation has been added in this package.**

**Program label:** Phase 2.5C — Product Operations Foundation. This is a new program; it does
not renumber the core phases in
[`../core/09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md`](../core/09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md).

**Reviewed baseline:** `control-panel-prototype` at `08ade17` (after the AI Connections
package). **Package commit:** `6ece9a2`; pushed to `control-panel-prototype`, so PR #5
updates by push. PR #5 remains open and unmerged.

**PR:** #5 is open and unmerged. The GitHub API token available in this environment returns
`401 Bad credentials`; the local branch and public PR page are the evidence used here. No
merge or deployment is authorised.

---

## 1. What this package contains

| Document | Purpose |
|---|---|
| [`00_ARCHITECTURE.md`](00_ARCHITECTURE.md) | Multi-product operations model, central control layer, lifecycle, and boundaries |
| [`01_PRODUCT_AND_TEAM_REGISTRY.md`](01_PRODUCT_AND_TEAM_REGISTRY.md) | Product registry, team registry, role scaling, and isolation |
| [`02_SCHEDULING_AND_TASK_ORCHESTRATION.md`](02_SCHEDULING_AND_TASK_ORCHESTRATION.md) | Recurring schedules, task dependencies, evidence, and resource allocation |
| [`03_MONITORING_AND_INCIDENT_MANAGEMENT.md`](03_MONITORING_AND_INCIDENT_MANAGEMENT.md) | Health signals, incident lifecycle, escalation, and recovery verification |
| [`04_PERMISSIONS_AND_OWNER_AUTHORITY.md`](04_PERMISSIONS_AND_OWNER_AUTHORITY.md) | Default-deny permissions, product isolation, and owner gates |
| [`05_DATA_MODEL_AND_API.md`](05_DATA_MODEL_AND_API.md) | Additive migrations, tables, endpoints, events, and audit requirements |
| [`06_INTEGRATION_WITH_CONNECTIONS_AND_MODELS.md`](06_INTEGRATION_WITH_CONNECTIONS_AND_MODELS.md) | How product operations consume AI Connections and the Model Registry |
| [`07_UI_SPEC.md`](07_UI_SPEC.md) | Central Operations, Product Operations, and Team Workspace |
| [`08_IMPLEMENTATION_PLAN.md`](08_IMPLEMENTATION_PLAN.md) | Phased delivery, gates, tests, rollback, and definition of done |
| [`09_REVIEW_CHECKLIST.md`](09_REVIEW_CHECKLIST.md) | Owner decisions required before implementation |

The representative UI is integrated into the forge prototype at
`/forge-app.html#operations`. It uses sample data only and performs no monitoring,
scheduling, deployment, or provider request.

---

## 2. The decision in one page

TEJAURA already has a project registry, task queue, schedule table, agent catalog,
approval service, audit log, policy engine, RBAC, execution alerts, and a model registry.
It does **not** have a product-scoped operational layer that binds those pieces together.

This program adds that layer without duplicating the existing systems:

1. **Product Registry** — the canonical product identity extends
   `managed_projects`; operational profile data is a 1:1 extension, not a second project
   table.
2. **Team Registry** — product teams reference existing managed agents through membership
   records; they do not create a second agent catalog.
3. **Scheduling Engine** — extends the existing `schedules` table with product/team scope and
   recurrence metadata; it does not add a parallel scheduler.
4. **Task Orchestrator** — reuses `tasks`, `task_events`, `delegation_tasks`, and the existing
   approval/policy path; it adds product scope, dependencies, effort, and completion evidence.
5. **Monitoring System** — consumes real health signals and existing
   `execution_alerts`; it shows “not connected” instead of inventing a metric.
6. **Incident Management** — adds an evidence-based incident lifecycle and owner escalation.
7. **Central Operations Control Layer** — coordinates the product teams, schedules,
   dependencies, incidents, and consolidated reporting. It does not replace product-specific
   expertise or authority.

The first implementation is **read-only and sample-data-first**. Live monitoring, automatic
task creation, and autonomous maintenance require real integrations and tests.

---

## 3. What is already real in the repository

| Existing control | Evidence | How this design uses it |
|---|---|---|
| Managed product records | `managed_projects`, `/api/projects`, `control-plane/management/management-service.ts` | Canonical product identity, environment, deployment status, health, recent changes/errors |
| Task queue and events | `tasks`, `task_events`, `control-plane/orchestrator/task-orchestrator.ts` | Operational tasks, priorities, deadlines, status, audit trail |
| Recurring schedules | `schedules`, `src/components/SchedulesView.tsx` | Extend with product/team scope and recurrence; keep per-slot idempotency |
| Multi-agent delegation | `delegation_projects`, `delegation_tasks`, `agents/delegation-engine.ts` | Bounded execution for product work; dependencies and child tasks already exist |
| Agent catalog and state | `managed_agents`, `department_agent_state` | Team membership references; no duplicate agent registry |
| Approvals | `core/approvals/approval-service.ts` | Owner gates for production, cross-product, destructive, and security actions |
| Policy and RBAC | `core/policy`, `core/rbac` | Default-deny evaluation and scoped permissions |
| Audit | `core/audit/audit-logger.ts` | Every mutation, approval, incident action, and report generation |
| Execution alerts | `execution_alerts` | Existing alert channel for worker and task failures |
| Model registry and AI Connections | `intelligence/model-registry`, `docs/tejaura-forge/ai-connections` | Model routing, provider health, provenance, and vault references |
| Secret Vault | `core/secrets`, `docs/tejaura-forge/ai-connections` | Reference-only access; no secret value reaches a product team |

The missing part is the **product-scoped operational domain, the central coordination
surface, the scheduling semantics, the incident lifecycle, and the honest UI states**.

---

## 4. Hard gates

The Phase 2.4 review found six HIGH contract gaps. Product Operations must not bypass them.

| Finding | Effect on Product Operations |
|---|---|
| H3 — version, subject, ETag not wired | **Blocks** product/team/schedule/incident update and delete mutations |
| H5 — client cannot send `If-Match` / `Idempotency-Key` or read `ETag` | **Blocks** production UI and retry-safe operational routes |
| H6 — Migration 6 orphaned | **Blocks** idempotent schedule materialisation, incident creation, and report generation |
| H1 — GET stream starts inference | Blocks live operational chat/routing, not the read-only operations registry |
| H2 — assistant-message lifecycle contradiction | Blocks live operational chat/routing, not the read-only operations registry |
| H4 — decision reason overwritten | Blocks approval-driven cross-product or deployment actions, not read-only views |

The implementation plan starts with the blocking fixes. It does not add a parallel
idempotency or versioning mechanism.

---

## 5. Non-claims

- No product has been registered, deployed, monitored, or maintained by this package.
- No team has been created, scheduled, assigned, or activated.
- No incident has been detected, investigated, or resolved.
- No provider or model has been contacted.
- No credential has been stored, read, revealed, or copied.
- No autonomous operation is claimed.
- No merge, deploy, production change, paid API use, or model download is authorised.

The representative UI is a design artifact. Every number in it is sample data and is
labelled as such.

---

## 6. Review path

1. Read [`00_ARCHITECTURE.md`](00_ARCHITECTURE.md) and
   [`04_PERMISSIONS_AND_OWNER_AUTHORITY.md`](04_PERMISSIONS_AND_OWNER_AUTHORITY.md).
2. Inspect the representative UI at `/forge-app.html#operations`.
3. Review the phased plan and the owner decisions in
   [`09_REVIEW_CHECKLIST.md`](09_REVIEW_CHECKLIST.md).
4. Approve, reject, or narrow the scope before any backend phase starts.

---

## 7. Verification for this package

Executed on 2026-11-22 against the local working tree:

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Pass |
| `npm test` | 130 tests, 122 pass, 8 skipped, 0 fail |
| `npm run build` | Pass; both forge entries emitted |
| `npm run test:e2e` | 91 Playwright tests, 91 pass |
| axe WCAG 2.2 AA | 0 violations on desktop and 390px mobile |
| Horizontal overflow | 0 at 390, 768, 1024, and 1440px |
| Backend requests from `#operations` | None |
| Credential or provider calls | None |

The UI is a design artifact. These checks prove the prototype renders, remains accessible,
and keeps the sample boundary. They do **not** prove that any product is operated,
monitored, scheduled, or maintained.

Screenshots are in [`screenshots/`](screenshots/). The full browser suite also covers the
existing prototype routes, so the Operations additions did not regress the shell, command
palette, evidence sheets, approvals, AI Connections, or mobile navigation.

Independent human review of this package has not happened yet. The owner checklist in
[`09_REVIEW_CHECKLIST.md`](09_REVIEW_CHECKLIST.md) is the next required step.
