# TEJAURA Core — Architecture and Implementation Set

**Status:** Assessment and architecture planning. No production code, schema, route, auth,
or security control is changed by this document set.

**Assessment baseline:** branch `control-panel-prototype` at `e42295e` (the Phase 2.4
review commit). The code is unchanged from `f19f486`; `e42295e` adds only the independent
Phase 2.4 review. Baseline checks: `npx tsc --noEmit` passes; `npm test` reports 128 tests,
120 pass, 0 fail, 8 skipped (Docker unavailable).

**Purpose:** Turn the existing Stage 4.6 governance and execution foundation into the
reusable core of an AI-operated business, without rebuilding what already works and
without pretending the target exists.

---

## 1. Status labels

| Label | Meaning |
|---|---|
| **VERIFIED** | Present in code and supported by executed tests or direct runtime evidence. |
| **PARTIAL** | A real foundation exists, but the stated capability is incomplete. |
| **PROPOSED** | Designed here; not implemented. |
| **NOT IMPLEMENTED** | Absent from the repository. |
| **BLOCKED** | Cannot be verified in this environment. |

No label in this set is a production approval.

---

## 2. What exists today

The repository already contains a serious governance kernel and execution foundation:

- Owner authentication, Argon2id passwords, TOTP MFA, recovery codes, session expiry, and
  cookie transport modes.
- Default-deny RBAC, a closed `L0`–`L4` policy action catalog, non-self-approval, single-use
  approval consumption, expiry checks, and audit-failure blocking.
- AES-256-GCM secret vault with metadata-only listing.
- SQLite/WAL persistence, additive migrations, task orchestration, idempotency records,
  leases, retries, recovery, and cancellation.
- Real Docker sandbox execution with non-root UID, read-only root filesystem, dropped
  capabilities, `no-new-privileges`, `--network=none`, and resource limits.
- Ten deterministic department agents, a delegation DAG, approval reuse, and an AI
  Workforce UI.
- Local model registry, runtime adapters (AirLLM, Ollama, llama.cpp, vLLM, SGLang, and an
  OpenAI-compatible local endpoint), policy-gated model gateway, and a deterministic model
  router.

The repository does **not** yet contain conversation persistence, message streaming, a
provider connection UI, a general integration registry, a memory service, an opportunity
engine, a project evidence ledger, or multi-owner isolation.

---

## 3. The ten core documents

| # | Document | Answers |
|---|---|---|
| 1 | [01_CORE_MASTER_ARCHITECTURE.md](01_CORE_MASTER_ARCHITECTURE.md) | What is the target shape, and which boundaries must not move? |
| 2 | [02_CORE_MODULE_MAP.md](02_CORE_MODULE_MAP.md) | Which module owns what, and how do dependencies flow? |
| 3 | [03_CORE_DATA_MODEL_PLAN.md](03_CORE_DATA_MODEL_PLAN.md) | Which entities, keys, ownership, versions, and isolation rules exist? |
| 4 | [04_CORE_API_AND_EVENT_CONTRACTS.md](04_CORE_API_AND_EVENT_CONTRACTS.md) | How do modules communicate over HTTP and events? |
| 5 | [05_AI_PROVIDER_ABSTRACTION.md](05_AI_PROVIDER_ABSTRACTION.md) | How can any local or hosted AI be connected without rewriting the core? |
| 6 | [06_BUSINESS_OPERATING_WORKFLOW.md](06_BUSINESS_OPERATING_WORKFLOW.md) | How does an opportunity become a researched, built, launched, and monitored business? |
| 7 | [07_AGENT_INTEGRATION_PLAN.md](07_AGENT_INTEGRATION_PLAN.md) | How do real agents plug into the core later? |
| 8 | [08_SECURITY_AND_APPROVAL_MATRIX.md](08_SECURITY_AND_APPROVAL_MATRIX.md) | Which actions are automatic, restricted, or owner-approved? |
| 9 | [09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md](09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md) | In what order is this built, with what tests and gates? |
| 10 | [10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md](10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md) | Exactly how are H1–H6 fixed and proven? |
| 11 | [11_M2_CAPABILITY_ACQUISITION_ROADMAP.md](11_M2_CAPABILITY_ACQUISITION_ROADMAP.md) | Which open-source agents and tools should M2 acquire, in what order, and under what controls? |

The deeper target specification remains in the parent set:
[`../MASTER_ARCHITECTURE.md`](../MASTER_ARCHITECTURE.md),
[`../SYSTEM_COMPONENTS.md`](../SYSTEM_COMPONENTS.md),
[`../DATA_MODEL_AND_EVENT_FLOWS.md`](../DATA_MODEL_AND_EVENT_FLOWS.md),
[`../SECURITY_AND_GOVERNANCE_MODEL.md`](../SECURITY_AND_GOVERNANCE_MODEL.md), and
[`../IMPLEMENTATION_ROADMAP.md`](../IMPLEMENTATION_ROADMAP.md).

The Phase 2.4 design and its audit are in
[`../PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](../PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md),
[`../PHASE_2_4_API_CONTRACTS.md`](../PHASE_2_4_API_CONTRACTS.md),
[`../PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`](../PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md),
[`../PHASE_2_4_SECURITY_DESIGN.md`](../PHASE_2_4_SECURITY_DESIGN.md), and
[`../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md`](../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md).

---

## 4. Core-first build order

1. **Freeze the contract.** Resolve the six Phase 2.4 HIGH findings and stop creating
   parallel write paths.
2. **Owner control and identity.** Reuse the existing auth, RBAC, approvals, audit, and
   secrets kernel. Add owner-scoped project and conversation records.
3. **Conversation and message persistence.** Make chat durable, owner-scoped, and
   resumable. Chat is a command surface, not an authority.
4. **AI connections and model gateway.** Add a provider registry, connection validation,
   model catalog, role assignment, and a capability-aware router.
5. **Project workspace and memory.** Add project evidence, decisions, activity, and
   permission-aware memory retrieval.
6. **Integration registry and tool gateway.** Add explicit connection grants, health
   checks, and brokered tools.
7. **Business operating workflows.** Add opportunity, research, strategy, product,
   marketing, customer, analytics, and improvement workflows as real persisted processes.
8. **Specialised agents.** Only after the core can persist, authorize, execute, and audit
   their work.

The first milestone is **M1 — Phase 2.4 remediation and contract freeze**. The M1
implementation and evidence are recorded in the remediation plan; the owner must review and
approve them before M2 starts. M2 acquisition planning is in the capability roadmap.

---

## 5. What this set does not authorize

- Merging PR #5 or deploying to production.
- Changing the owner model, approval rules, or security controls without an explicit
  decision.
- Adding paid AI dependencies or downloading model weights.
- Claiming that H1–H6 are fixed before code and tests prove it.
- Treating the existing deterministic agents as general reasoning agents.
