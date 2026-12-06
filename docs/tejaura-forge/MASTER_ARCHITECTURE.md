# TEJAURA FORGE — Master Architecture

**Status:** PROPOSED target architecture. The Stage 4.6 foundation is described separately
in [EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md).

---

## 1. Mission and non-goals

TEJAURA FORGE is a human-owned, AI-operated technology company operating system. It
discovers opportunities, researches them, designs and builds products, verifies results,
operates approved businesses, and improves its own methods under owner authority.

**Goals**

- Maximise verified task completion and product quality, not agent count.
- Keep the owner in control of mission, money, permissions, and production.
- Make evidence, uncertainty, cost, and failure visible.
- Work on a phone-first control plane with free/open-source infrastructure.
- Remain useful when models or external services are unavailable.
- Preserve the working Stage 4.6 governance and execution foundation.

**Non-goals**

- A single always-on autonomous loop with unrestricted tools.
- A distributed microservice fleet before scale requires it.
- A general-purpose chatbot.
- A claim that a phone can run large models locally.
- Paid API fallback, hidden spending, or fabricated benchmarks.
- Agent self-modification of governance or permissions.

---

## 2. Architectural principles

| Principle | Consequence |
|---|---|
| **Owner sovereignty** | Only the authenticated owner can authorise L4 actions, budgets, releases, governance changes, and emergency stop. |
| **Governance before intelligence** | Every model, tool, task, and artifact passes through policy, approval, and audit boundaries. |
| **Evidence before assertion** | Claims carry source, timestamp, verification state, and confidence; model output is untrusted input. |
| **Least authority** | Agents receive capability passports and scoped tool grants, not ambient credentials or host access. |
| **Fail closed** | Unknown action, missing evidence, invalid config, unavailable isolation, or audit failure denies execution. |
| **Reversible by default** | Prefer sandboxed, draft, staging, and simulated actions; production changes require explicit gates. |
| **Modular monolith first** | One control plane, isolated workers, clear module boundaries; extract services only for isolation/scale/lifecycle. |
| **Measured, not theatrical** | Benchmarks, tests, costs, and failure rates are recorded; unexecuted claims are labelled. |
| **Degraded mode is explicit** | When a model/worker is offline, queue or narrow scope; never silently substitute a paid or less-safe path. |
| **No self-authority** | No agent may modify its permissions, governance rules, approval policy, or emergency-stop behavior. |

---

## 3. Layered architecture

```mermaid
flowchart TB
  subgraph L0[Human authority]
    OWNER[Owner<br/>Android browser]
  end
  subgraph L1[Owner control plane]
    UI[React PWA<br/>missions • approvals • budgets • audit • stop]
    API[Authenticated API<br/>Express + CSRF + rate limits]
    AUTH[Identity / sessions / MFA]
  end
  subgraph L2[Governance kernel]
    POLICY[Policy evaluator<br/>closed action catalog]
    APPROVAL[Approval service<br/>single-use, owner-bound]
    AUDIT[Append-only audit]
    RBAC[RBAC + capability scopes]
    BUDGET[Budget & spend authority]
  end
  subgraph L3[Mission and coordination]
    COMPILER[Mission compiler]
    GRAPH[Task graph & scheduler]
    WATCH[Watchdog]
    STOP[Emergency stop]
  end
  subgraph L4[Intelligence systems]
    OPPORTUNITY[Opportunity / business intelligence]
    FACTORY[Dynamic agent factory]
    ROUTER[Model router]
    EVIDENCE[Evidence & truth engine]
    MEMORY[Knowledge & memory]
    QUALITY[Independent quality]
    EVOLVE[Evolution lab]
    TWIN[Digital twin]
    PRODUCT[Product factory]
  end
  subgraph L5[Execution]
    TOOLS[Tool gateway]
    SANDBOX[Docker / workspace]
    BROWSER[Isolated browser]
    AIRLLM[AirLLM worker]
    SECONDARY[Secondary local runtimes]
    ARTIFACTS[Artifact / object store]
  end
  OWNER --> UI --> API --> AUTH
  API --> POLICY
  API --> COMPILER
  COMPILER --> GRAPH
  GRAPH --> FACTORY
  GRAPH --> ROUTER
  GRAPH --> TOOLS
  FACTORY --> POLICY
  ROUTER --> AIRLLM
  ROUTER --> SECONDARY
  TOOLS --> SANDBOX
  TOOLS --> BROWSER
  GRAPH --> EVIDENCE
  GRAPH --> MEMORY
  GRAPH --> QUALITY
  PRODUCT --> GRAPH
  PRODUCT --> TWIN
  EVOLVE --> GRAPH
  OPPORTUNITY --> COMPILER
  QUALITY --> APPROVAL
  POLICY --> APPROVAL
  POLICY --> AUDIT
  BUDGET --> POLICY
  WATCH --> GRAPH
  WATCH --> OWNER
  STOP --> GRAPH
  STOP --> TOOLS
  STOP --> ROUTER
  GRAPH --> ARTIFACTS
  EVIDENCE --> ARTIFACTS
```

### Control plane vs data plane

- **Control plane:** owner UI, auth, policy, approvals, mission compiler, task graph
  metadata, evidence metadata, memory metadata, budgets, watchdog, emergency stop.
- **Data plane:** model inference, sandbox processes, browser sessions, artifact bytes,
  database content, external API calls.
- The control plane never trusts data-plane output. Tool results and model output are
  untrusted until validated and recorded as evidence.

### Deployment topology

```mermaid
flowchart LR
  PHONE[Android phone<br/>HTTPS browser] --> EDGE[Cloudflare Tunnel / Caddy<br/>TLS + access policy]
  EDGE --> CP[Control plane<br/>Node/TypeScript<br/>SQLite WAL]
  CP --> DB[(SQLite<br/>later PostgreSQL)]
  CP --> ART[(Local disk / R2<br/>artifacts, backups)]
  CP -->|internal token| LLM[Python AirLLM worker<br/>GPU/NVMe node]
  CP -->|Docker socket| DOCKER[Docker sandbox<br/>node:22-alpine]
  CP -->|Playwright protocol| BROWSER[Browser worker<br/>egress proxy]
  CP -->|GitHub App token| GITHUB[GitHub]
  CP -->|approved egress| EXT[External APIs]
```

The phone is a control device. It never runs model weights or Docker. Heavy inference and
sandboxes run on owner-controlled compute nodes; temporary external compute is allowed
only through an explicit owner-approved worker registration and must not hold persistent
state.

---

## 4. The eight intelligence systems

### 4.1 Opportunity Intelligence Engine

Inputs: owner thesis, market signals, customer complaints, competitor artifacts, internal
capability inventory, budget. Outputs: opportunity records with problem statement, target
segment, evidence, alternatives, estimated effort/cost ranges, uncertainty, and a
recommendation to investigate or reject. It cannot create a mission; it proposes a mission
draft to the Mission Compiler and owner.

### 4.2 Autonomous Execution Engine

Owns mission state, task graph, scheduling, leases, retries, cancellation, recovery,
checkpoints, and audit. It executes only compiled missions with owner-confirmed scope and
budget. It does not invent authority at runtime.

### 4.3 Engineering Intelligence

Turns approved specifications into bounded changes in an isolated workspace, runs
allowlisted tests, produces diffs/artifacts, and hands evidence to independent QA. It cannot
merge, deploy, or publish.

### 4.4 Design Intelligence

Produces product requirements, interaction flows, UI specifications, design tokens,
accessibility criteria, and design review artifacts. It can use design tools only through
the Tool Gateway.

### 4.5 Independent Quality Intelligence

Separate reviewer identities evaluate functional correctness, code quality, UI/UX,
accessibility, security, performance, reliability, usefulness, and market competitiveness.
Reviewers receive evidence, not developer assertions. They cannot approve their own work.

### 4.6 Continuous Improvement and Evolution Engine

Runs controlled experiments, architecture tournaments, benchmark suites, failure
post-mortems, and improvement proposals. It may change *code and methods* through normal
review; it may not change governance, permissions, or the emergency-stop path.

### 4.7 Business Intelligence

Models market size, willingness to pay, operating cost, acquisition cost, retention,
profitability, and risk with explicit assumptions and uncertainty. It never fabricates
demand or revenue; every number links to evidence or is labelled as an assumption.

### 4.8 Knowledge and Memory Intelligence

Stores working, episodic, semantic, procedural, decision, project, and failure memory.
Memory is versioned, validated, deduplicated, expirable, correctable, and scoped by
product/project. Retrieval is evidence-aware and permission-aware.

---


### 4.9 Engineering and Architecture Evolution Lab

The Evolution Lab is a controlled experiment service, not a self-governing agent.

**Workflow**

1. Record a hypothesis, affected component, expected benefit, and risk.
2. Create at least two candidates, including “keep current”.
3. Define criteria and weights before building.
4. Build bounded prototypes in an isolated workspace.
5. Run the same versioned benchmark suite on the same environment.
6. Record raw results, cost, complexity, failure modes, and reproducibility bundle.
7. Independent reviewers score; developers do not select the winner.
8. Create an ADR and regression tests for the winning candidate.
9. Submit the change through normal engineering/QA/owner gates.

**Hard limits**

- It cannot modify policy, RBAC, approvals, budgets, passports, audit, or emergency stop.
- It cannot grant itself capabilities or production credentials.
- It cannot deploy or publish.
- It cannot select a winner without measured evidence.
- It cannot delete losing candidates/results.

### 4.10 Business Intelligence and Opportunity Radar

The Opportunity Radar converts market signals into evidence-backed opportunity records.
It does not create demand or revenue estimates without inputs.

**Opportunity record**

- problem statement and target segment;
- evidence sources with dates and quality;
- existing alternatives and switching cost;
- required capabilities and dependencies;
- estimated effort, operating cost, and time range with uncertainty;
- revenue hypotheses with explicit assumptions (never presented as fact);
- risks, regulatory/legal questions, and unknowns;
- recommendation: reject, investigate, validate, or build;
- owner decision.

**Scoring**

```text
score =
  0.25 * evidence_strength
+ 0.20 * problem_severity
+ 0.15 * willingness_to_pay_evidence
+ 0.15 * capability_fit
+ 0.10 * distribution_fit
+ 0.10 * cost_efficiency
+ 0.05 * strategic_fit
- risk_penalty
```

Every input is either linked to evidence or labelled an assumption. The score includes a
confidence interval and sensitivity notes. A high score is not approval to build; the owner
decides. No fabricated demand, revenue, market size, or customer quotes.

### 4.11 Digital Twin and Simulation Lab

The Digital Twin runs scenarios in an isolated environment:

- product changes and UI flows;
- algorithm/architecture alternatives;
- workflow and resource consumption;
- failure injection (timeouts, worker loss, bad data, budget exhaustion);
- load/cost projections;
- rollout/canary simulation.

**Rules**

- No production write credentials.
- Synthetic or owner-approved data only.
- Every scenario records inputs, assumptions, environment, and results.
- Simulation output is evidence about the simulation, not proof about production.
- Controlled rollout requires health checks, canary/percentage limits, observation window,
  rollback plan, and owner approval for production.
- Rollback is tested before release.

### 4.12 Watchdog and Controlled Self-Healing

**Monitors**

- stuck tasks/leases and queue age;
- failed/unhealthy models and workers;
- database errors/latency/disk;
- API error rates and auth failures;
- CPU/memory/disk/container pressure;
- repeated errors and flapping;
- budget burn and spend anomalies;
- unexpected agent/tool behavior;
- approval backlog and expired approvals.

**Automatic low-risk recovery (predefined allowlist)**

- requeue an expired lease;
- mark a worker offline;
- retry an idempotent transient call;
- open an alert/incident;
- pause a queue or model route;
- clean an orphaned sandbox container/workspace.

**Escalation only**

- cancel a production release;
- spend money;
- delete data;
- change permissions/governance;
- modify a passport;
- bypass approval;
- perform a destructive production operation.

The watchdog never marks a task successful to clear an alert. The emergency stop remains
independent.

### 4.13 Skill Genome

A versioned library of reusable engineering skills, tested workflows, architecture patterns,
code components, testing procedures, research methods, and operational procedures.

Each skill record contains:

- `skill_id`, `version`, `status`, owner, license, provenance;
- description, inputs, outputs, preconditions, failure modes;
- required capabilities/tools/models;
- compatibility (runtime, model family, OS, framework versions);
- documentation and examples;
- tests/benchmarks with reproducible evidence;
- security review and known limitations;
- deprecation/supersession and migration notes.

Rules:

- A skill is not trusted because it is popular; it needs tests and compatibility evidence.
- A skill cannot grant authority or embed credentials.
- Publishing a skill is L4 owner-approved.
- Agents may retrieve skills but cannot modify the registry.
- Failing/incompatible skills are quarantined.
- Skill versions are immutable; fixes create a new version.

## 5. Common governance and orchestration

Every operation follows the same envelope:

```text
Actor + Action + Resource + Environment + Scope + Approval + Budget
  -> Policy evaluation
  -> Approval gate (if required)
  -> Execution through a bounded adapter
  -> Result validation
  -> Evidence record
  -> Audit event
  -> Memory/decision record (if material)
```

The governance kernel is intentionally small and deterministic. It is the only component
allowed to answer “may this actor do this?”. Models, planners, and agents may *propose*
actions; they never authorize them.

### Authority levels

| Level | Meaning | Examples | Default actor |
|---|---|---|---|
| **L1** | Research, analysis, read-only inspection, evidence gathering | market research, code reading, source review, security/QA analysis | Agent |
| **L2** | Drafting, planning, sandbox execution, reversible local work | design draft, test plan, write sandbox files, run allowlisted tests, local model inference | Agent |
| **L3** | Approved internal change or controlled operation | staging deploy, approved external API call, worker registration | Agent + owner approval |
| **L4** | Sensitive external/production action | production deploy, public publish, payment, credential access, permission grant, governance change, data deletion | Owner only |

The exact action-to-level mapping is in
[AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md) and
[SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md).

---


### 5.1 Owner-to-system interaction flow

```mermaid
sequenceDiagram
  participant O as Owner phone
  participant API as Control API
  participant C as Mission Compiler
  participant G as Governance
  participant X as Execution
  participant A as Audit
  O->>API: authenticate (cookie + MFA/passkey)
  O->>API: submit objective / strategic direction
  API->>C: compile draft
  C-->>O: draft + ambiguity + risks + budget
  O->>API: answer questions / edit scope
  O->>G: approve exact scope hash + budget
  G->>A: approval + policy decision
  G->>X: authorize bounded work
  X-->>API: task/evidence/approval events
  API-->>O: activity, costs, alerts, approvals
  O->>G: approve L3/L4 action or release
  O->>API: emergency stop (any time)
```

| Owner control | Interface | Enforcement |
|---|---|---|
| Mission submission | Mission draft API/UI | Mission cannot execute before owner approval |
| Strategic direction | Mission portfolio/priority fields | Owner-set; agent cannot override |
| Permission policies | Policy/RBAC admin | L4 owner-only; versioned and audited |
| Budget limits | Budget policy/reservation | Deny at limit; no hidden spend |
| Sensitive approvals | Approval Inbox | Owner-only, single-use, reason required |
| Production releases | Release approval | Exact artifact hash; L4 |
| Emergency stop | Independent stop endpoint | Durable; no agent access |
| Activity history | Audit/activity timeline | Append-only; owner-readable |
| System configuration | Config admin | Validated, versioned, owner-approved |

## 6. Mission-to-product lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> CLARIFYING: ambiguity detected
  CLARIFYING --> DRAFT: owner answers
  DRAFT --> REVIEW: compiler complete
  REVIEW --> REJECTED: owner rejects
  REVIEW --> APPROVED: owner approves scope/budget
  APPROVED --> PLANNING
  PLANNING --> EXECUTING
  EXECUTING --> BLOCKED: approval / dependency / resource
  BLOCKED --> EXECUTING: unblocked
  EXECUTING --> VERIFYING: work complete
  VERIFYING --> REWORK: failed acceptance
  REWORK --> EXECUTING
  VERIFYING --> OWNER_REVIEW: evidence complete
  OWNER_REVIEW --> RELEASED: owner approves release
  OWNER_REVIEW --> REWORK: owner rejects
  RELEASED --> OPERATING
  OPERATING --> IMPROVING
  IMPROVING --> EXECUTING
  EXECUTING --> FAILED: terminal failure
  BLOCKED --> CANCELLED: owner cancels
  EXECUTING --> CANCELLED: owner cancels
  RELEASED --> RETIRED: owner retires
  FAILED --> [*]
  CANCELLED --> [*]
  RETIRED --> [*]
```

A mission is not a prompt. It is a structured record with objective, context, constraints,
deliverables, acceptance criteria, dependencies, risks, required capabilities, permission
requirements, budget/resource limits, and verification strategy. See
[MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md).

---

## 7. Failure philosophy

| Failure | Behaviour |
|---|---|
| Model offline | Route to configured alternative; if none, queue with explicit `unavailable`/`queued` state. Never call a paid API. |
| Worker unhealthy | Mark heartbeat, create alert, stop routing new work to it; existing work times out or is retried. |
| Sandbox unavailable | Engineering fails closed; no in-process fallback in production. |
| Tool denied | Return structured denial; no silent fallback to a broader tool. |
| Approval missing/expired | Block task; preserve state; notify owner. |
| Evidence missing | Task cannot be marked verified; QA returns `fail` or `insufficient_evidence`. |
| Audit failure | Authorization/execution denied where policy requires audit. |
| Database failure | Control plane enters read-only/degraded mode; no task creation. |
| Budget exceeded | Stop new spend/actions; owner must raise budget. |
| Repeated failure | Watchdog opens incident; bounded retries stop; owner decides. |
| Emergency stop | Independent flag closes tool gateway and scheduler; in-flight work is cancelled or allowed to finish only if explicitly safe. |

---

## 8. Scaling and extraction triggers

Start as a modular monolith. Extract a component only when one of these is true:

1. **Isolation:** it handles untrusted code, credentials, or network egress (sandbox,
   browser, tool gateway).
2. **Scaling:** it needs different CPU/GPU/memory characteristics (model workers,
   embeddings, browser fleet).
3. **Lifecycle:** it must deploy/restart independently (inference runtime, external
   connectors).
4. **Compliance/retention:** data must live in a separate trust domain (audit archive,
   artifact store).

Do **not** extract the policy evaluator, approval service, or mission compiler into a
network service merely for fashion; they are the governance core and should remain small,
deterministic, and transactionally close to the control-plane database.

Triggers for PostgreSQL + pgvector:

- more than one control-plane writer or a need for remote multi-node orchestration;
- evidence/memory corpus exceeds practical SQLite FTS5 limits or requires concurrent
  vector search;
- need for row-level security or managed backups.

Until then, SQLite/WAL with an outbox table and prepared statements is the correct
single-owner choice.

---

## 9. What must never be built

- An “auto-approve” flag accepted from a client, agent, plan, or model.
- An agent that can edit policy, RBAC, approval rules, budgets, or emergency-stop state.
- A hidden paid API fallback or an unlogged external call.
- A browser/terminal tool with host credentials or unrestricted egress.
- A “self-improvement” loop that changes governance or grants itself capabilities.
- A benchmark result without a reproducible command, environment, and raw evidence.
- A production deploy or public post without an owner approval record.

---

## 10. Related documents

- [SYSTEM_COMPONENTS.md](SYSTEM_COMPONENTS.md)
- [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md)
- [AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md)
- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [DATA_MODEL_AND_EVENT_FLOWS.md](DATA_MODEL_AND_EVENT_FLOWS.md)
- [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)
