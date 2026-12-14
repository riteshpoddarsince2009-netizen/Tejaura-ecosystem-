# TEJAURA Core — Phased Implementation Roadmap

**Status:** Dependency-ordered plan. Only M0 (assessment) is complete. **M1 is proposed and
requires explicit owner approval before implementation.** Nothing in this roadmap authorizes
a merge or production deploy.

**Baseline:** `control-panel-prototype` at `e42295e`; typecheck passes; `npm test` = 128
tests, 120 pass, 0 fail, 8 skipped (Docker unavailable).

---

## 1. Dependency graph

```mermaid
flowchart LR
  M0[M0 Assessment] --> M1[M1 Phase 2.4 remediation]
  M1 --> M2[M2 Conversation persistence]
  M1 --> M3[M3 Project read model]
  M2 --> M4[M4 Chat orchestration + streaming]
  M3 --> M5[M5 Evidence + memory]
  M4 --> M6[M6 Provider connections]
  M5 --> M7[M7 Integrations + tool gateway]
  M6 --> M8[M8 Mission compiler]
  M7 --> M8
  M8 --> M9[M9 Business workflows]
  M9 --> M10[M10 Specialised agents]
  M10 --> M11[M11 Analytics + improvement]
  M11 --> M12[M12 Hardening + release readiness]
```

Rules:

- Do not start M2 until M1’s contract/schema decisions are frozen.
- Do not start M4 until M2 persistence is proven across restart.
- Do not start M6 until M4 can persist and audit a message.
- Do not start M9 until M8 can compile and track a mission.
- Do not start M10 until M9 can persist a workflow and evidence.
- M12 is not a production approval.

---

## 2. Milestone summary

| Milestone | Outcome | Depends on | Owner gate |
|---|---|---|---|
| M0 | Assessment and 10 core documents | — | Complete |
| M1 | Phase 2.4 H1–H6 remediation and contract freeze | M0 | **Required** |
| M2 | Conversation/message persistence | M1 | Approve schema/retention |
| M3 | Canonical project read model | M1 | Approve project identity |
| M4 | Chat orchestration and SSE | M2 | Approve model/provider path |
| M5 | Evidence and memory | M3 | Approve isolation/retention |
| M6 | Provider connections and model roles | M4 | Approve provider policy/budget |
| M7 | Integrations and tool gateway | M5 | Approve each integration |
| M8 | Mission compiler and workflow orchestration | M6/M7 | Approve mission plans |
| M9 | Business operating workflows | M8 | Approve stage transitions |
| M10 | Specialised agents | M9 | Approve passports |
| M11 | Analytics and improvement | M10 | Approve metrics/decisions |
| M12 | Hardening and release readiness | M11 | Approve release |

---

## 3. M0 — Assessment (complete)

**Objective:** inspect the repository, existing architecture, Phase 2.4 design, audit, and
tests; produce the core document set.

**Deliverables:** this document set; baseline test result; gap list.

**Exit criteria:** documents validated against code; no production code changed.

---

## 4. M1 — Phase 2.4 remediation and contract freeze

**Objective:** resolve H1–H6 and freeze the API/data contract before dependent code.

**Scope:**

- H1: `GET /stream` attaches/replays; `POST /messages` starts generation.
- H2: persist the pending assistant message before streaming; finalize once.
- H3: wire `version`/`subject_type`/`subject_id` through records and SQL.
- H4: persist `decision_reason` independently from request `reason`.
- H5: frontend transport supports `ETag`, `If-Match`, `Idempotency-Key`.
- H6: assign Migration 6 to M2; add `request_hash`/`response_json`.

**Files likely touched:**

- `contracts/types/approval.ts`
- `contracts/types/task.ts` (if subject/version is shared)
- `core/approvals/approval-types.ts`
- `core/approvals/approval-service.ts`
- `control-plane/db/migrations.ts`
- `control-plane/db/sqlite-store.ts`
- `control-plane/db/store-types.ts`
- `control-plane/management/management-service.ts`
- `src/api/client.ts`
- `src/types/controlPlane.ts`
- Phase 2.4 docs (`PHASE_2_4_API_CONTRACTS.md`,
  `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`, `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`)

**Tests:**

- migration forward/rollback on a baseline DB copy;
- approval decision reason preserved;
- version conflict on approval/project update;
- client sends `If-Match`/`Idempotency-Key` and exposes `ETag`;
- contract tests for message start/attach and terminal finalization;
- no duplicate generation on concurrent stream open.

**Exit criteria:** H1–H6 have code/doc evidence and tests; no claim of “fixed” before green
tests; no production behavior regression.

**Owner decision:** approve the first milestone and any schema/API changes.

---

## 5. M2 — Conversation and message persistence

**Objective:** durable, owner-scoped conversations and messages.

**Scope:** Migration 5 and 6; `ConversationService`; list/create/get/update/archive/delete;
message append; attachments metadata; cursor pagination; soft delete.

**Tests:** owner isolation; create/list/get; version conflict; idempotent append; migration
restart; retention soft delete.

**Exit criteria:** restart preserves conversations; cross-owner access denied; no stream
started yet.

---

## 6. M3 — Canonical project read model

**Objective:** one project identity with evidence, decisions, and activity.

**Scope:** `projects` table/link; `ProjectService`; read model; evidence/decision/activity
writes; link `managed_projects`/`delegation_projects`.

**Tests:** project create/read; evidence state; decision supersession; `proj_`/`dproj_`
link; cross-owner denial; version conflict.

**Exit criteria:** project detail is persisted, not sample data; no duplicate write path.

---

## 7. M4 — Chat orchestration and streaming

**Objective:** generation jobs, SSE attach/replay, cancellation, and model selection.

**Scope:** generation job; worker consumption; stream events; stop; provider/model selection;
fallback policy; pending/final message state.

**Tests:** two streams → one model call; reconnect replay; crash recovery; cancel; provider
failure; no inference on GET.

**Exit criteria:** a real model can answer a persisted conversation; terminal state is
exactly once; audit/evidence captured.

---

## 8. M5 — Evidence and memory

**Objective:** permission-aware, project-scoped memory and evidence.

**Scope:** memory items, sources, observations, claims, verification; retrieval; isolation;
retention.

**Tests:** project isolation; cross-project denial; source hash; model output not primary
evidence; correction/supersession; expiry.

**Exit criteria:** retrieval is scoped and audited; no global memory pool.

---

## 9. M6 — Provider connections and model roles

**Objective:** owner can connect, validate, discover, test, assign, and disconnect a
provider.

**Scope:** provider/model/role tables; secure credential flow; health/discovery; role
routing; provider status UI/API; hosted-provider policy.

**Tests:** local provider connect; invalid endpoint; secret never exposed; capability
rejection; disabled provider; fallback policy; paid-provider guard.

**Exit criteria:** owner can connect a provider from the UI/chat; the chat can select a
model; no vendor lock-in.

---

## 10. M7 — Integrations and tool gateway

**Objective:** explicit integrations and brokered tools.

**Scope:** integration registry; grants; health; tool manifests; tool invocation; egress
allowlist; credential injection; audit/evidence.

**Tests:** no grant → deny; expired grant → deny; SSRF; credential not logged; tool schema
validation; integration health.

**Exit criteria:** agents use tools only through the gateway; every invocation is audited.

---

## 11. M8 — Mission compiler and orchestration

**Objective:** turn owner intent into a structured, approval-gated mission and task graph.

**Scope:** mission schema; ambiguity gate; acceptance criteria; budget; task graph;
dependencies; stop conditions; consolidation.

**Tests:** ambiguous request asks; unsupported request rejects; task graph cycles rejected;
approval gate; restart recovery; evidence required.

**Exit criteria:** a mission can be planned, approved, executed, and reviewed with evidence.

---

## 12. M9 — Business operating workflows

**Objective:** implement opportunity → research → thesis → plan → build → launch → operate →
measure → learn as persisted workflows.

**Scope:** opportunity, research brief, thesis, business plan, product plan, launch plan,
experiment, KPI, decision, lesson; stage gates.

**Tests:** stage transition; owner gate; evidence requirement; kill criteria; no auto-publish;
portfolio isolation.

**Exit criteria:** one real venture workflow runs end-to-end with owner gates.

---

## 13. M10 — Specialised agents

**Objective:** activate real agents against the core.

**Scope:** passports; assignments; model roles; tool grants; memory scopes; delegation;
evaluation; health; pause/retire.

**Tests:** passport enforcement; no self-grant; project scope; delegation allowlist; approval
boundary; evaluation; pause on failure.

**Exit criteria:** at least one specialist completes a real task with evidence and no
authority escalation.

---

## 14. M11 — Analytics and improvement

**Objective:** measure portfolio and project outcomes; feed lessons back.

**Scope:** KPI definitions; data sources; dashboards; experiments; decision review;
improvement proposals.

**Tests:** metric definition required; source required; stale data flagged; improvement
proposal requires evidence; no fabricated KPI.

**Exit criteria:** owner can see real, sourced performance and approve improvements.

---

## 15. M12 — Hardening and release readiness

**Objective:** close security/reliability gaps before any release decision.

**Scope:** step-up MFA; CSRF absence fix; encryption/retention decisions; rootless sandbox
or documented risk; digest pinning; disk quota; audit hash chain; multi-owner readiness;
backup restore verification; browser coverage.

**Tests:** security acceptance matrix; restore drill; failure injection; accessibility;
responsive; load/limits.

**Exit criteria:** residual risks documented and accepted by the owner; no production deploy
without explicit approval.

---

## 16. Cross-milestone rules

1. Each milestone is independently reviewable and reversible.
2. Each milestone has a written objective, files, interfaces, tests, and security review.
3. No milestone starts before its dependencies pass.
4. No milestone removes existing functionality without an ADR and tests.
5. No mock is presented as a real integration.
6. No paid service is introduced without owner approval.
7. No agent is added without a passport and execution path.
8. No merge or deploy is performed by the agent.

---

## 17. Proposed first milestone

**M1 — Phase 2.4 remediation and contract freeze.**

It is the smallest milestone that removes the known contradictions blocking M2. It is
documented in detail in
[`10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md).

**Approval requested:** authorize M1 only. Do not authorize M2–M12 yet.

---

## 18. Related documents

- [`01_CORE_MASTER_ARCHITECTURE.md`](01_CORE_MASTER_ARCHITECTURE.md)
- [`02_CORE_MODULE_MAP.md`](02_CORE_MODULE_MAP.md)
- [`10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)
- [`../IMPLEMENTATION_ROADMAP.md`](../IMPLEMENTATION_ROADMAP.md)
- [`../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md`](../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md)
