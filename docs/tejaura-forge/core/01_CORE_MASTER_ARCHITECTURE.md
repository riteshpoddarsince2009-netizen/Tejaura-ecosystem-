# TEJAURA Core — Master Architecture

**Status:** Target architecture. The core is **PARTIAL**; the governance and execution
foundation is **VERIFIED**, while conversation, provider connection, memory, and business
workflow layers are **PROPOSED** or **NOT IMPLEMENTED**.

**Assessment baseline:** `control-panel-prototype` at `e42295e`. Code is unchanged from
`f19f486`; the later commit adds the Phase 2.4 review only.

---

## 1. Mission and non-goals

TEJAURA is a human-owned, AI-operated business ecosystem. The owner sets vision, risk
tolerance, budgets, permissions, and approval policy. Connected AI systems provide
intelligence and execution, but never sovereignty.

The core must make a newly connected model immediately useful. It must already provide
projects, conversations, workflows, memory, tools, permissions, evidence, and audit. A
connected model must not land in a blank chat application that has to be rebuilt around it.

**Non-goals:**

- A single-provider chatbot.
- A collection of decorative dashboard cards with no persisted workflow behind them.
- Autonomous financial, publishing, production, or governance action.
- Unrestricted shell, browser, filesystem, network, or personal-account access.
- A claim that deterministic Stage 4.6 agents are general reasoning agents.

---

## 2. Architectural invariants

1. **Owner sovereignty.** The human owner is the only `L4` authority. Agents are capped at
   `L3`; the current agent ceiling is `L3` and most agents are `L1`/`L2`.
2. **No self-approval and no self-grant.** No agent may approve its own action, grant itself
   a permission, modify governance, or raise its autonomy ceiling.
3. **One governance path.** Every privileged operation passes through policy, approval,
   audit, and RBAC. Chat, tools, workflows, and agents cannot bypass them.
4. **Fail closed.** Unknown actions, invalid configuration, missing scope, missing approval,
   expired approval, wrong owner, or audit failure deny the operation.
5. **Provider independence.** The core depends on a capability contract, not on a model
   vendor, runtime, endpoint shape, or GPU.
6. **Project isolation.** One project's private context must not silently enter another
   project's prompt, memory, or evidence.
7. **Evidence is not model output.** A model's confidence, prose, or citation claim is not
   evidence. Evidence has a source, retrieval time, truth class, and verifier.
8. **Truthful status.** Implemented, partial, proposed, blocked, and unverified
   capabilities are labelled separately.
9. **Modular monolith first.** One control-plane process, isolated workers, SQLite/WAL,
   and explicit extraction triggers. Do not distribute prematurely.
10. **Owner-gated external effects.** Production deploy, payment, contract, public
    publishing, account/security changes, and destructive operations require explicit
    owner approval.

---

## 3. Layered architecture

```mermaid
flowchart TB
  Owner[Human Owner<br/>browser / desktop companion] --> OCP[Owner Control Plane]
  OCP --> GOV[Governance Kernel<br/>identity • RBAC • policy • approvals • audit • secrets]
  OCP --> CHAT[Conversation & Command Surface]
  CHAT --> MISSION[Mission & Workflow Orchestration]
  MISSION --> PROJECT[Project & Portfolio Core]
  MISSION --> AGENT[Agent Runtime]
  MISSION --> TOOL[Tool & Integration Gateway]
  MISSION --> MEMORY[Memory & Evidence]
  AGENT --> MODEL[Provider-Independent Model Gateway]
  TOOL --> SANDBOX[Sandboxed Execution]
  MODEL --> LOCAL[Local / self-hosted runtimes]
  MODEL --> HOSTED[Owner-connected hosted providers]
  PROJECT --> BIZ[Business Operating Workflows]
  BIZ --> OPPORTUNITY[Opportunity & Research]
  BIZ --> PRODUCT[Product & Engineering]
  BIZ --> GTM[Marketing, Sales, Support]
  BIZ --> ANALYTICS[Analytics & Improvement]
  GOV --> ALL[Every privileged operation]
```

### 3.1 Owner Control Plane

The owner-facing authority surface:

- owner identity, session, MFA, recovery, and session revocation;
- approval inbox and decision history;
- RBAC and policy inspection;
- system configuration, backups, audit inspection, and health;
- project, agent, model, provider, integration, memory, and security administration;
- emergency stop independent of the agent loop.

The control plane is the only place where owner intent becomes authority. A chat message
may request an action; it does not itself authorize one.

### 3.2 Governance Kernel

Existing modules in `core/`:

| Module | Responsibility | Status |
|---|---|---|
| `core/auth` | Owner setup/login, sessions, MFA, recovery, rate limits | **VERIFIED** |
| `core/rbac` | Default-deny roles and permission checks | **VERIFIED** |
| `core/policy` | Closed `L0`–`L4` action catalog and fail-closed evaluator | **VERIFIED** |
| `core/approvals` | Owner-bound, single-use, expiry-aware approval records | **VERIFIED** |
| `core/audit` | Append-only JSONL audit with redaction and directory confinement | **VERIFIED** (local, not WORM) |
| `core/secrets` | AES-256-GCM vault, metadata-only listing, env provider | **VERIFIED** |
| `core/security` | Crypto, transport, and security configuration | **VERIFIED** |

The governance kernel is extended, not replaced. New domains call it; they do not create
parallel permission or approval logic.

### 3.3 Conversation and Command Surface

A durable, owner-scoped conversation layer:

- conversations, messages, citations, attachments, action references;
- streamed assistant output with resumable event IDs;
- model selection and provider status;
- command classification into mission, question, project action, approval request, or
  ordinary chat;
- links from messages to tasks, projects, approvals, evidence, and memory.

Chat is the primary command interface, not the entire intelligence architecture. Dedicated
views remain for projects, agents, models, providers, integrations, approvals, memory,
analytics, security, and operations.

### 3.4 Mission and Workflow Orchestration

The mission compiler turns an owner request into a structured mission:

- objective, scope, constraints, success criteria, budget, deadline;
- ambiguity gate and clarifying questions;
- required capabilities, agents, tools, and approvals;
- task graph with dependencies and acceptance tests;
- evidence requirements and stop conditions.

The existing task orchestrator and delegation DAG are the execution substrate. The mission
compiler and cross-project workflow engine are **PROPOSED**.

### 3.5 Project and Portfolio Core

A project is the durable container for one business, product, or venture:

- owner, members, environment, workspace, and isolation boundary;
- objectives, tasks, milestones, deliverables, decisions, evidence, activity;
- project conversations and project-scoped memory;
- linked delegation projects and managed projects;
- portfolio rollups across ventures.

The current `managed_projects` and `delegation_projects` are separate records. The core must
define one canonical project identity and explicit links, not silently merge them.

### 3.6 Memory and Evidence

Distinct layers, each permission-aware and auditable:

| Layer | Contents | Retrieval |
|---|---|---|
| Owner memory | Preferences, standing instructions, risk tolerance | Owner-authored; agents may read only within an assignment and policy scope |
| Strategy memory | Business policies, boundaries, portfolio strategy | Project/portfolio scoped |
| Project memory | Briefs, decisions, technical docs, operational lessons | Project-scoped |
| Conversation memory | Messages, summaries, action references | Conversation/project scoped |
| Evidence memory | Sources, observations, claims, verifications, contradictions | Evidence-scoped, citable |
| Technical memory | Architecture, APIs, runbooks, test results | Project/team scoped |
| Outcome memory | Decisions and measured results | Portfolio scoped, read-only |

No layer may silently contaminate another project. Every retrieval records what was
retrieved, why, for which project, and under which permission.

### 3.7 Provider-Independent Model Gateway

The core exposes a capability contract, not a vendor SDK:

- text generation and streaming;
- tool/function calling where supported;
- structured output where supported;
- vision/image input where supported;
- embeddings where supported;
- audio input/output where supported;
- model metadata, context limits, cost tier, and health.

The existing `ModelAdapter`, `RuntimeAdapter`, `RuntimeManager`, `ModelRouter`, model
registry, and local OpenAI-compatible adapter are the starting point. The gateway must not
assume every provider supports every capability. See
[`05_AI_PROVIDER_ABSTRACTION.md`](05_AI_PROVIDER_ABSTRACTION.md).

### 3.8 Tool and Integration Gateway

A brokered tool system, not direct agent access:

- tool manifest, risk level, permissions, schemas, and owner grant;
- integration registry with connection status, health, scopes, and credential reference;
- credential injection at execution time only;
- allowlisted egress and SSRF controls;
- sandbox tier selection;
- per-call audit and evidence capture.

The existing sandbox policy and container adapter are the execution foundation. The general
tool broker and integration registry are **NOT IMPLEMENTED**.

### 3.9 Business Operating Workflows

Real persisted workflows for:

- opportunity discovery and ranking;
- market, customer, competitor, and technology research;
- business model, cost, revenue, and feasibility planning;
- product planning and engineering lifecycle;
- design, QA, security, and release;
- marketing, distribution, sales, and support;
- analytics, performance review, and continuous improvement.

Each workflow has a state machine, inputs, artifacts, gates, evidence, and owner decisions.
See [`06_BUSINESS_OPERATING_WORKFLOW.md`](06_BUSINESS_OPERATING_WORKFLOW.md).

---

## 4. Runtime topology

The first deployment remains a **modular monolith plus isolated workers**:

```mermaid
flowchart LR
  Browser[Owner browser / PWA] --> API[Control Plane API]
  API --> DB[(SQLite WAL)]
  API --> AUDIT[(JSONL audit)]
  API --> VAULT[(Encrypted vault)]
  API --> ORCH[Task orchestrator]
  ORCH --> AGENTS[Agent runtime]
  AGENTS --> SANDBOX[Docker sandbox]
  AGENTS --> WORKER[Model worker pool]
  WORKER --> AIRLLM[AirLLM]
  WORKER --> LOCAL[Ollama / llama.cpp / vLLM / SGLang]
  API --> HOSTED[Owner-connected hosted provider]
```

**Why a modular monolith:** the current code already has one Express process, one SQLite
store, one policy kernel, and one orchestrator. Splitting these before the domain boundaries
are stable would add distributed failure modes without user value.

**Extraction triggers:** independent scaling of model workers, independent audit storage,
multi-tenant isolation, or a workflow engine that outgrows SQLite. Extraction requires an
ADR and a data migration plan.

---

## 5. Current versus target

| Capability | Current | Target | Status |
|---|---|---|---|
| Owner auth/session/MFA | Existing | Harden step-up MFA for L4 | **PARTIAL** |
| RBAC/policy/approvals/audit | Existing | Extend subjects, versions, decision reasons | **PARTIAL** |
| Secrets | AES-GCM vault | Provider credentials, integration credentials, rotation | **PARTIAL** |
| Conversations/messages/stream | None | Durable owner-scoped chat | **NOT IMPLEMENTED** |
| Provider connections | Local registry + adapters | Add/validate/test/disconnect any provider | **PARTIAL** |
| Model routing | Local deterministic router | Capability/role/cost/fallback routing | **PARTIAL** |
| Projects | Managed + delegation records | Canonical project, evidence, decisions, activity | **PARTIAL** |
| Memory/evidence | Task events + audit | Layered memory and evidence ledger | **NOT IMPLEMENTED** |
| Tool/integration registry | Sandbox policy only | Brokered tools and integrations | **NOT IMPLEMENTED** |
| Business workflows | Deterministic agent tasks | Persisted opportunity-to-operations workflows | **NOT IMPLEMENTED** |
| Agent runtime | Ten deterministic agents | Real execution paths, passports, evaluation | **PARTIAL** |

---

## 6. Architecture decisions that must be recorded

Before implementation, record ADRs for:

1. **One project identity.** Canonical `project_id`, with `managed_projects` and
   `delegation_projects` as linked records, not competing identities.
2. **API namespace.** `/api` remains the legacy owner API; `/api/v1` is the versioned
   surface for new domains. Do not duplicate write paths. See
   [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md).
3. **Message lifecycle.** A pending assistant message is persisted before streaming; a
   terminal event finalizes it. A GET stream attaches and never starts inference.
4. **Provider policy.** Local/self-hosted remains the default. Hosted providers are
   owner-connected, explicitly enabled, budgeted, and never a silent fallback. Whether paid
   providers are permitted is an owner decision.
5. **Memory isolation.** Retrieval is project-scoped by default; cross-project retrieval
   requires an explicit owner grant and is audited.
6. **At-rest encryption.** SQLite and backups are plaintext today. Decide whether owner
   content is encrypted before Phase 2.5 or accepted as a documented residual risk.
7. **Multi-owner readiness.** Add `owner_id` to new records now; full multi-owner isolation
   can follow without a destructive migration.

---

## 7. Failure philosophy

- **Model offline:** queue or narrow the task; never substitute authority or fabricate
  evidence.
- **Provider error:** surface provider status, retry only safe/idempotent operations, and
  fail closed on ambiguous external effects.
- **Audit failure:** block the action.
- **Approval failure:** block the action.
- **Sandbox failure:** report failure; never claim simulated execution is isolated.
- **Migration failure:** roll back the transaction; do not start with a partially migrated
  schema.
- **Project isolation failure:** deny retrieval rather than risk contamination.

---

## 8. Related documents

- [`02_CORE_MODULE_MAP.md`](02_CORE_MODULE_MAP.md)
- [`03_CORE_DATA_MODEL_PLAN.md`](03_CORE_DATA_MODEL_PLAN.md)
- [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md)
- [`05_AI_PROVIDER_ABSTRACTION.md`](05_AI_PROVIDER_ABSTRACTION.md)
- [`06_BUSINESS_OPERATING_WORKFLOW.md`](06_BUSINESS_OPERATING_WORKFLOW.md)
- [`07_AGENT_INTEGRATION_PLAN.md`](07_AGENT_INTEGRATION_PLAN.md)
- [`08_SECURITY_AND_APPROVAL_MATRIX.md`](08_SECURITY_AND_APPROVAL_MATRIX.md)
- [`09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md`](09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md)
- [`10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)
- [`../MASTER_ARCHITECTURE.md`](../MASTER_ARCHITECTURE.md)
- [`../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md`](../PHASE_2_4_INDEPENDENT_TECHNICAL_REVIEW.md)
