# Product Operations — Owner Review Checklist

**Status:** Awaiting owner decision. No implementation may start from this package alone.

---

## 1. Architecture decisions

- [ ] Approve the three-layer model: product teams, central operations, shared infrastructure.
- [ ] Approve `managed_projects` as the canonical product identity with a 1:1 operations profile.
- [ ] Approve the team registry referencing existing managed agents.
- [ ] Approve the lifecycle stages and evidence requirements.
- [ ] Approve the central layer as a coordinator, not a product owner.
- [ ] Approve shared infrastructure as a separate team/domain.
- [ ] Approve the anti-fabrication rules.

## 2. Team decisions

- [ ] Approve the role catalog.
- [ ] Approve the `lite` / `standard` / `high` tiers.
- [ ] Approve the rule that roles may combine but responsibilities stay explicit.
- [ ] Approve the rule that no agent is created just to fill a role.
- [ ] Approve the product isolation model.
- [ ] Approve the cross-product authorization rule.

## 3. Scheduling decisions

- [ ] Approve extending `schedules` instead of adding a second scheduler.
- [ ] Approve the schedule types and default cadences.
- [ ] Approve the task evidence requirement.
- [ ] Approve the dependency model.
- [ ] Approve the missed-slot behavior.
- [ ] Approve the resource allocation constraints.

## 4. Monitoring and incident decisions

- [ ] Approve the signal catalog.
- [ ] Approve the health states, including `unknown` and `not_connected`.
- [ ] Approve the incident lifecycle.
- [ ] Approve SEV1–SEV4 definitions and escalation windows.
- [ ] Approve owner sign-off for SEV1/SEV2 closure.
- [ ] Approve recovery verification rules.
- [ ] Approve the first real monitoring integration.

## 5. Permission decisions

- [ ] Approve product-scoped permission names.
- [ ] Approve the list of actions allowed without owner approval.
- [ ] Approve the owner-gated action list.
- [ ] Approve the cross-product approval requirement.
- [ ] Approve the emergency stop and product pause controls.
- [ ] Confirm no agent receives L4 authority.

## 6. Data and API decisions

- [ ] Approve Migration 11–14 scope.
- [ ] Approve the additive schedule/task columns.
- [ ] Approve the dependency table.
- [ ] Approve the incident and health sample tables.
- [ ] Approve the knowledge index and report tables.
- [ ] Approve the read-only first phase.
- [ ] Confirm H3/H5/H6 gates before mutation routes.

## 7. AI Connections integration decisions

- [ ] Approve connection and model health as shared dependency signals.
- [ ] Approve reference-only secret access.
- [ ] Approve routing changes as owner-gated.
- [ ] Approve no paid fallback by default.
- [ ] Approve model provenance in reports.

## 8. UI decisions

- [ ] Approve the Operations workspace and three views.
- [ ] Approve the product selector with at least two product workspaces.
- [ ] Approve the central portfolio and coordination layout.
- [ ] Approve the team workspace composition.
- [ ] Approve the mobile composition and 390px target.
- [ ] Approve the sample-data boundary and copy rules.

## 9. Evidence to review

- [ ] Architecture: [`00_ARCHITECTURE.md`](00_ARCHITECTURE.md)
- [ ] Registry: [`01_PRODUCT_AND_TEAM_REGISTRY.md`](01_PRODUCT_AND_TEAM_REGISTRY.md)
- [ ] Scheduling: [`02_SCHEDULING_AND_TASK_ORCHESTRATION.md`](02_SCHEDULING_AND_TASK_ORCHESTRATION.md)
- [ ] Monitoring: [`03_MONITORING_AND_INCIDENT_MANAGEMENT.md`](03_MONITORING_AND_INCIDENT_MANAGEMENT.md)
- [ ] Permissions: [`04_PERMISSIONS_AND_OWNER_AUTHORITY.md`](04_PERMISSIONS_AND_OWNER_AUTHORITY.md)
- [ ] Data/API: [`05_DATA_MODEL_AND_API.md`](05_DATA_MODEL_AND_API.md)
- [ ] Connections: [`06_INTEGRATION_WITH_CONNECTIONS_AND_MODELS.md`](06_INTEGRATION_WITH_CONNECTIONS_AND_MODELS.md)
- [ ] UI: [`07_UI_SPEC.md`](07_UI_SPEC.md)
- [ ] Plan: [`08_IMPLEMENTATION_PLAN.md`](08_IMPLEMENTATION_PLAN.md)
- [ ] Live prototype: `/forge-app.html#operations`
- [ ] Screenshots: [`screenshots/`](screenshots/)

## 10. Questions for the owner

1. Should a product have one team, or can it have multiple teams during a transition?
2. Should shared infrastructure be a product with an internal team, or a separate domain?
3. May central operations reassign an agent between products, or only propose it?
4. Should product teams create their own schedules, or only the owner/central layer?
5. Which real monitoring signal should be connected first?
6. What are the owner escalation windows for SEV1 and SEV2?
7. Should SEV3 incidents appear in the owner’s daily report?
8. Should a product team be able to open a draft PR in its repository without approval?
9. Should a retired product retain its team history indefinitely?
10. Which product should be the first real pilot: AI ATLAS, TEJAURA Launcher, or tejaura.com?

## 11. Approval record

| Decision | Owner | Date | Notes |
|---|---|---|---|
| Architecture approved | | | |
| Team model approved | | | |
| Scheduling approved | | | |
| Monitoring approved | | | |
| Permissions approved | | | |
| Data/API approved | | | |
| UI direction approved | | | |
| PO-1 authorised | | | |
| PO-2 authorised | | | |
| PO-3 authorised | | | |
| PO-4 authorised | | | |
| PO-5 authorised | | | |

No row is pre-filled. Approval is not implied by this document.
