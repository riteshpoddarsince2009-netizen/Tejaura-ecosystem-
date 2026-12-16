# TEJAURA FORGE — Master Architecture Specification

**Status:** Architecture specification only. TEJAURA FORGE is **not implemented** by this
document set.

**Audited baseline:** Stage 4.6 implementation at commit
`3afebb15f5c51adf7ec356f17355d19d12313863` (`stage-4.6-multi-agent-sandbox`).
The Stage 4.6.1 independent audit branch adds verified fixes; see
[`../STAGE4_6_1_INDEPENDENT_AUDIT.md`](../STAGE4_6_1_INDEPENDENT_AUDIT.md).

**Purpose:** Define a modular, evidence-driven, human-governed AI operating system that
can eventually coordinate an AI-operated technology company without weakening owner
authority, security boundaries, or truthful reporting.

---

## 1. What this specification is

This is the target architecture for TEJAURA FORGE. It describes:

- the eight intelligence systems and their common governance/orchestration layer;
- the owner control plane and mission compiler;
- capability-based agents and the authority model;
- model routing, tool execution, evidence, memory, quality, and product operations;
- the data model, event flows, security model, and implementation roadmap;
- the gap between the working Stage 4.6 foundation and the target system.

It is **not** a claim that the target exists. Existing code is the starting point, not a
finished FORGE.

### Status labels

| Label | Meaning |
|---|---|
| **VERIFIED** | Inspected in the repository and supported by executed tests or direct runtime evidence. |
| **IMPLEMENTED BUT NOT TESTED** | Code exists, but no adequate automated or hardware test was executed here. |
| **PROPOSED** | Designed in this specification; not implemented. |
| **UNVERIFIED** | Claimed or partially present, but not confirmed by code or execution. |
| **BLOCKED** | Cannot be verified in the current environment. |
| **NOT IMPLEMENTED** | Absent from the repository. |

No status in this document should be read as production approval.

---

## 2. Architecture at a glance

```mermaid
flowchart TB
  Owner[Human Owner<br/>Android browser / HTTPS] --> OCP[Owner Control Plane]
  OCP --> GOV[Governance Kernel<br/>policy • approvals • audit • RBAC]
  OCP --> MISSION[Mission Intelligence<br/>compiler + ambiguity gate]
  MISSION --> GRAPH[Task Graph & Coordination]
  GRAPH --> FACTORY[Dynamic Agent Factory]
  FACTORY --> ROUTER[Multi-Model Intelligence Router]
  FACTORY --> TOOLS[Tool Gateway]
  GRAPH --> EVIDENCE[Evidence & Truth Engine]
  GRAPH --> MEMORY[Knowledge & Memory]
  GRAPH --> QA[Independent Quality Intelligence]
  TOOLS --> SANDBOX[Execution Infrastructure<br/>Docker / workspace / browser]
  ROUTER --> AIRLLM[AirLLM Worker<br/>open-weight inference]
  ROUTER --> SECONDARY[Secondary local runtimes]
  GRAPH --> PRODUCT[Product Factory]
  PRODUCT --> TWIN[Digital Twin / Simulation]
  WATCH[Watchdog & Controlled Self-Healing] --> GRAPH
  WATCH --> OCP
  OCP --> STOP[Emergency Stop<br/>independent of agent loop]
  EVOLVE[Engineering & Architecture Evolution Lab] --> GRAPH
  OPPORTUNITY[Opportunity Intelligence] --> MISSION
  BUSINESS[Business Intelligence] --> OPPORTUNITY
  SKILLS[Skill Genome] --> FACTORY
  SKILLS --> TOOLS
  GOV --> ALL[Every privileged operation]
```

The initial deployment is a **modular monolith** plus isolated workers:

- one TypeScript/Node control-plane process (API, orchestration, policy, evidence,
  memory metadata);
- one Python AirLLM worker process per model/compute node;
- a Docker sandbox for bounded engineering execution;
- an optional isolated browser worker for Playwright;
- SQLite/WAL for the first single-node deployment, with a defined PostgreSQL trigger.

Separate services are introduced only for isolation, independent scaling, or independent
lifecycle needs. See [ADRs](ARCHITECTURE_DECISION_RECORDS.md).

---

## 3. The eight intelligence systems

| System | Primary responsibility | Target component(s) | Current status |
|---|---|---|---|
| **1. Opportunity Intelligence Engine** | Discover and rank opportunities with evidence and uncertainty | `opportunity-radar`, `business-intel`, `evidence-engine` | **PROPOSED**; only bounded deterministic research exists |
| **2. Autonomous Execution Engine** | Compile, schedule, execute, recover, and audit mission work | `mission-compiler`, `task-graph`, `watchdog` | **PARTIAL**; Stage 4.6 delegation DAG is real, mission compiler is not |
| **3. Engineering Intelligence** | Design, build, test, and evolve software in isolation | `engineering-lab`, `sandbox`, `tool-gateway` | **PARTIAL**; real container test execution exists, no full engineering agent loop |
| **4. Design Intelligence** | Product, UI/UX, accessibility, and design-system work | `design-intel`, `artifact-store` | **PARTIAL**; deterministic design specification exists |
| **5. Independent Quality Intelligence** | Independently verify correctness, security, performance, reliability, usefulness | `quality-intel`, `benchmark-harness` | **PARTIAL**; deterministic QA/security reviewers exist, no benchmark lab |
| **6. Continuous Improvement and Evolution Engine** | Compare alternatives, prototype, benchmark, propose changes, run architecture tournaments | `evolution-lab`, `digital-twin`, `skill-genome` | **PROPOSED** |
| **7. Business Intelligence** | Market, competitor, cost, revenue, and feasibility analysis with explicit uncertainty | `business-intel`, `opportunity-radar`, `evidence-engine` | **PROPOSED** |
| **8. Knowledge and Memory Intelligence** | Preserve project, decision, failure, procedural, and semantic knowledge | `memory-service`, `evidence-engine` | **PROPOSED**; only task events and audit exist |

---

## 4. Design rules that do not change

1. The human owner is the only `L4` authority. No agent may hold `L4`, grant permissions,
   alter governance, or approve its own high-impact action.
2. Every privileged operation passes through the governance kernel; no client-supplied
   flag can create approval.
3. Unknown actions, invalid configuration, missing evidence, missing approval, and audit
   failure fail closed.
4. No unrestricted terminal, browser, network egress, filesystem, or personal-account
   access. Tools are brokered and scoped.
5. No paid third-party AI API fallback. AirLLM is the preferred local engine, but model
   compatibility is explicit and verified per model.
6. The system must remain useful when models, workers, or external providers are offline.
   Degraded mode queues or narrows work; it does not silently substitute authority.
7. Evidence is separate from model output. A model's confidence is not evidence.
8. Development and final verification are separated. A developer cannot approve its own
   high-impact production change.
9. All important actions are auditable; the emergency stop is independent of the normal
   agent execution loop.
10. Prefer measurable engineering over impressive claims. Mark unverified details as
    **UNVERIFIED** or **UNKNOWN**.

---

## 5. Document index

| Document | What it answers |
|---|---|
| [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md) | Target layers, system boundaries, deployment topology, principles, and failure philosophy |
| [SYSTEM_COMPONENTS.md](SYSTEM_COMPONENTS.md) | Component catalog, interfaces, dependencies, permissions, failure behavior, and extraction triggers |
| [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md) | Mission schema, compilation, ambiguity handling, task graph, retries, recovery, cancellation, and audit |
| [AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md) | Capability Passport, twelve departments, activation, assignment, L1–L4 mapping, and delegation rules |
| [MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md](MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md) | Model categories, AirLLM/ModelScope policy, routing, queueing, compatibility, and compute nodes |
| [TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md](TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md) | Tool manifests, grants, adapters, credentials, egress, sandbox tiers, and failure handling |
| [EVIDENCE_AND_MEMORY_ARCHITECTURE.md](EVIDENCE_AND_MEMORY_ARCHITECTURE.md) | Claim/source model, truth classes, memory categories, retrieval, validation, correction, and expiry |
| [QUALITY_AND_BENCHMARK_FRAMEWORK.md](QUALITY_AND_BENCHMARK_FRAMEWORK.md) | Independent review, reproducible evidence, benchmarks, architecture tournaments, and release gates |
| [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md) | Authority model, threat model, prompt-injection resistance, credential handling, and emergency stop |
| [PRODUCT_FACTORY_ARCHITECTURE.md](PRODUCT_FACTORY_ARCHITECTURE.md) | Product lifecycle, environments, per-product isolation, releases, operations, and portfolio management |
| [DATA_MODEL_AND_EVENT_FLOWS.md](DATA_MODEL_AND_EVENT_FLOWS.md) | Entities, relationships, event envelope, event catalog, outbox, retention, and data flows |
| [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) | Phase 0–8 dependencies, deliverables, acceptance criteria, security gates, tests, and limitations |
| [EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md) | What Stage 4.6 actually implements, what is tested, and what is missing for FORGE |
| [ARCHITECTURE_DECISION_RECORDS.md](ARCHITECTURE_DECISION_RECORDS.md) | Major decisions, alternatives considered, and consequences |

### Core-first implementation set

These documents translate the target architecture into the first reusable core build. They
are planning only; no production code is changed.

| Document | What it answers |
|---|---|
| [core/README.md](core/README.md) | Status labels, baseline, build order, and document index |
| [core/01_CORE_MASTER_ARCHITECTURE.md](core/01_CORE_MASTER_ARCHITECTURE.md) | Target layers, boundaries, deployment topology, and invariants |
| [core/02_CORE_MODULE_MAP.md](core/02_CORE_MODULE_MAP.md) | Every module, responsibility, interface, dependency, and ownership rule |
| [core/03_CORE_DATA_MODEL_PLAN.md](core/03_CORE_DATA_MODEL_PLAN.md) | Entities, keys, ownership, versioning, isolation, and migrations |
| [core/04_CORE_API_AND_EVENT_CONTRACTS.md](core/04_CORE_API_AND_EVENT_CONTRACTS.md) | HTTP conventions, endpoints, events, idempotency, ETag, and SSE |
| [core/05_AI_PROVIDER_ABSTRACTION.md](core/05_AI_PROVIDER_ABSTRACTION.md) | Provider registry, adapters, capabilities, credentials, and routing |
| [core/06_BUSINESS_OPERATING_WORKFLOW.md](core/06_BUSINESS_OPERATING_WORKFLOW.md) | Opportunity-to-operations lifecycle, evidence, and owner gates |
| [core/07_AGENT_INTEGRATION_PLAN.md](core/07_AGENT_INTEGRATION_PLAN.md) | Passports, execution paths, delegation, evaluation, and phases |
| [core/08_SECURITY_AND_APPROVAL_MATRIX.md](core/08_SECURITY_AND_APPROVAL_MATRIX.md) | Authority levels, action matrix, controls, and residual risks |
| [core/09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md](core/09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md) | Dependency-ordered M0–M12 milestones and gates |
| [core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md) | Exact H1–H6 fixes, files, tests, and definition of done |

### Design authority set

These documents define the mandatory visual and interaction direction for the entire
ecosystem. They are design specifications and a standalone review artifact; no production
UI is changed.

| Document | What it answers |
|---|---|
| [design/README.md](design/README.md) | Design status, document index, review screens, and approval gates |
| [design/00_DESIGN_DIRECTION.md](design/00_DESIGN_DIRECTION.md) | Brand idea, visual principles, main experience, workspace identities, interaction, motion, and voice |
| [design/01_DESIGN_SYSTEM.md](design/01_DESIGN_SYSTEM.md) | Colour, typography, spacing, radii, elevation, motion, components, and accessibility standards |
| [design/02_SCREEN_AND_FLOW_SPECS.md](design/02_SCREEN_AND_FLOW_SPECS.md) | Shell, workspace compositions, approval/provider/mission flows, and responsive rules |
| [design/03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md](design/03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md) | Automated axe evidence, contrast decisions, keyboard model, and known limitations |
| [design/preview.html](design/preview.html) | Standalone review artifact with six screens, light/dark, and mobile frame |
| [PHASE_2_5A_VISUAL_CONSTRUCTION.md](PHASE_2_5A_VISUAL_CONSTRUCTION.md) | Running construction workbench, six-screen prototype, screenshots, and verification evidence |

### AI Connections foundation

These documents define the provider-independent connection, model registry, Secret Vault,
and routing-preview design. They are architecture and a representative sample-data UI; no
backend route, migration, provider call, or credential storage is added.

| Document | What it answers |
|---|---|
| [ai-connections/README.md](ai-connections/README.md) | Scope, hard gates, existing controls, and non-claims |
| [ai-connections/00_ARCHITECTURE.md](ai-connections/00_ARCHITECTURE.md) | Connection, discovery, registry, vault, and routing boundaries |
| [ai-connections/01_IMPLEMENTATION_PLAN.md](ai-connections/01_IMPLEMENTATION_PLAN.md) | Phased build plan, tests, gates, and rollback |
| [ai-connections/02_SECURITY_DESIGN.md](ai-connections/02_SECURITY_DESIGN.md) | Credential lifecycle, encryption, masking, SSRF, and audit |
| [ai-connections/03_DATA_MODEL_AND_API.md](ai-connections/03_DATA_MODEL_AND_API.md) | Proposed tables, migrations, endpoints, permissions, and errors |
| [ai-connections/04_UI_SPEC.md](ai-connections/04_UI_SPEC.md) | Representative workspace, add flow, registry, vault, mobile, and accessibility |
| [ai-connections/05_PROVIDER_NOTES.md](ai-connections/05_PROVIDER_NOTES.md) | Groq, Google Gemini, OpenAI-compatible, and custom provider facts |
| [ai-connections/06_REVIEW_CHECKLIST.md](ai-connections/06_REVIEW_CHECKLIST.md) | Owner decisions required before implementation |

### Phase 2.4 integration design

These documents connect the completed chat-first prototype to the existing Stage 4.6
backend. They are architecture and planning only; they do not implement a live integration.

| Document | What it answers |
|---|---|
| [PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md](PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md) | What exists, what the prototype needs, and how the new domains fit the existing governance kernel |
| [PHASE_2_4_API_CONTRACTS.md](PHASE_2_4_API_CONTRACTS.md) | Versioned endpoint contracts, schemas, errors, pagination, idempotency, SSE, and validation |
| [PHASE_2_4_SECURITY_DESIGN.md](PHASE_2_4_SECURITY_DESIGN.md) | Threat model, auth, CSRF, RBAC, approvals, secrets, model safety, sandbox, audit, and residual risks |
| [PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md](PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md) | Existing schema, additive migrations, retention, backup, and phases 2.5–2.11 |

---

## 6. Current baseline and honest limits

**VERIFIED from the repository and the Stage 4.6.1 audit evidence:**

- Owner authentication, CSRF/origin checks, rate limits, 64KB body caps, RBAC, policy
  evaluation, approvals, audit, SQLite persistence, and the mobile-first React UI exist.
- Stage 4.6 delegation DAG, ten department agents, owner cancellation, startup recovery,
  watchdog alerts, and CEO consolidation exist.
- Real Docker execution exists and was tested with a real container: non-root, read-only
  root filesystem, capabilities dropped, `no-new-privileges`, `--network=none`, bounded
  resources, allowlisted test commands, and structured test evidence.
- AirLLM worker protocol exists and is tested against a mock worker. Physical GPU
  inference is **BLOCKED/UNVERIFIED** in this environment.

**Not present or not verified:**

- Mission compiler, capability passport registry, dynamic agent factory, model category
  router with cost/budget policy, tool gateway, evidence ledger, memory service, vector
  retrieval, opportunity radar, product factory, digital twin, architecture tournament,
  skill genome, independent benchmark harness, multi-owner scoping, and production
  hardening.
- No CI workflow is committed. No npm lockfile; `npm audit` is blocked by `ENOLOCK`.
- Docker image is tag-pinned, not digest-pinned; no workspace disk quota; no rootless
  sandbox; no at-rest encryption for project context.
- The current agents are deterministic templates, not general reasoning agents.

See [EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md) for the full
evidence table.

---

## 7. Prototype package: Product Operations

The Product Operations package extends the architecture from product building into
multi-product operation. It is a design and representative-UI package, not an operating
system.

- [product-operations/README.md](product-operations/README.md) — package index and non-claims.
- [product-operations/00_ARCHITECTURE.md](product-operations/00_ARCHITECTURE.md) — three-layer
  model, lifecycle, and failure philosophy.
- [product-operations/01_PRODUCT_AND_TEAM_REGISTRY.md](product-operations/01_PRODUCT_AND_TEAM_REGISTRY.md)
  — product profile, team registry, role catalog, and isolation.
- [product-operations/02_SCHEDULING_AND_TASK_ORCHESTRATION.md](product-operations/02_SCHEDULING_AND_TASK_ORCHESTRATION.md)
  — recurring work, dependencies, evidence, and escalation.
- [product-operations/03_MONITORING_AND_INCIDENT_MANAGEMENT.md](product-operations/03_MONITORING_AND_INCIDENT_MANAGEMENT.md)
  — real signals, incident lifecycle, recovery, and severity.
- [product-operations/04_PERMISSIONS_AND_OWNER_AUTHORITY.md](product-operations/04_PERMISSIONS_AND_OWNER_AUTHORITY.md)
  — product-scoped permissions and owner gates.
- [product-operations/05_DATA_MODEL_AND_API.md](product-operations/05_DATA_MODEL_AND_API.md)
  — additive migrations, routes, and audit events.
- [product-operations/06_INTEGRATION_WITH_CONNECTIONS_AND_MODELS.md](product-operations/06_INTEGRATION_WITH_CONNECTIONS_AND_MODELS.md)
  — AI Connections and model health.
- [product-operations/07_UI_SPEC.md](product-operations/07_UI_SPEC.md) — Central Operations,
  Product Operations, and Team Workspace.
- [product-operations/08_IMPLEMENTATION_PLAN.md](product-operations/08_IMPLEMENTATION_PLAN.md)
  — phased plan, gates, and rollback.
- [product-operations/09_REVIEW_CHECKLIST.md](product-operations/09_REVIEW_CHECKLIST.md)
  — owner decisions required before implementation.

The representative UI is at `/forge-app.html#operations`. It uses sample products, teams,
tasks, schedules, incidents, and reports. It makes no monitoring, deployment, provider, or
credential request.

## 8. Architecture package: Continuous Operations

The Continuous Operations package defines the next phase: Interactive, Background, and
Self-Improvement modes; durable execution; continuous product operations; evidence-based
growth; self-improvement with independent review; owner governance; and the actual runtime
required for persistent execution.

- [continuous-operations/README.md](continuous-operations/README.md) — scope, current
  evidence, non-claims, and migration registry.
- [continuous-operations/00_ARCHITECTURE.md](continuous-operations/00_ARCHITECTURE.md) —
  invariants, layers, topology, current-vs-target.
- [continuous-operations/01_OPERATING_MODES.md](continuous-operations/01_OPERATING_MODES.md)
  — Interactive, Background, and Self-Improvement contracts.
- [continuous-operations/02_FAST_EXECUTION_INFRASTRUCTURE.md](continuous-operations/02_FAST_EXECUTION_INFRASTRUCTURE.md)
  — durable queue, workers, priority, routing, caching, checkpoints, logs, scaling.
- [continuous-operations/03_CONTINUOUS_PRODUCT_OPERATIONS.md](continuous-operations/03_CONTINUOUS_PRODUCT_OPERATIONS.md)
  — product memory, objectives, cadence, support, deployment, publishing.
- [continuous-operations/04_SELF_IMPROVEMENT_ENGINE.md](continuous-operations/04_SELF_IMPROVEMENT_ENGINE.md)
  — detect, evidence, propose, isolate, compare, review, apply, roll back.
- [continuous-operations/05_BUSINESS_GROWTH_OPERATIONS.md](continuous-operations/05_BUSINESS_GROWTH_OPERATIONS.md)
  — SEO, performance, content, social, competitors, feedback, analytics.
- [continuous-operations/06_OWNER_GOVERNANCE_AND_SECURITY.md](continuous-operations/06_OWNER_GOVERNANCE_AND_SECURITY.md)
  — default deny, action matrix, approvals, audit, pause, rollback.
- [continuous-operations/07_DATA_MODEL_AND_API.md](continuous-operations/07_DATA_MODEL_AND_API.md)
  — corrected migration registry, tables, routes, events, errors.
- [continuous-operations/08_DEPENDENCY_MAP_AND_PHASED_PLAN.md](continuous-operations/08_DEPENDENCY_MAP_AND_PHASED_PLAN.md)
  — CO-0 to CO-7, dependencies, gates, rollback.
- [continuous-operations/09_INFRASTRUCTURE_AND_RUNTIME.md](continuous-operations/09_INFRASTRUCTURE_AND_RUNTIME.md)
  — the actual runtime required for persistent execution.
- [continuous-operations/10_TEST_STRATEGY_AND_ACCEPTANCE.md](continuous-operations/10_TEST_STRATEGY_AND_ACCEPTANCE.md)
  — unit, contract, integration, fault, security, load, and acceptance tests.
- [continuous-operations/11_LIMITATIONS_AND_REVIEW_CHECKLIST.md](continuous-operations/11_LIMITATIONS_AND_REVIEW_CHECKLIST.md)
  — honest limits, open decisions, owner review checklist.

This package is design only. It does not add a worker loop, migration, route, connector,
publishing path, or self-improvement runtime.

## 9. Reading order

1. [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md) — target shape and boundaries.
2. [EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md) — what already
   exists and must be preserved.
3. [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md) and
   [AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md)
   — how work is compiled and who may do it.
4. [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md) — non-negotiable
   controls.
5. [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md) — dependency-aware execution.
6. [design/README.md](design/README.md) — mandatory UI/UX direction, system, screens, and
   review evidence.
7. The remaining component documents for implementation detail.

---

## 10. Scope boundary

This specification does **not** authorise:

- rewriting Stage 4.6 code;
- changing authentication, permissions, or production configuration;
- deploying or merging anything;
- adding paid API dependencies;
- downloading model weights;
- building department UI before the design direction is approved;
- claiming benchmark or security results that were not executed.

The next engineering action is Phase 0: baseline verification and gap closure, followed by
Phase 1 owner-control foundation. See [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md).
