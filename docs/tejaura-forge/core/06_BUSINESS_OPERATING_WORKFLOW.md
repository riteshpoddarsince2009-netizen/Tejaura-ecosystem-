# TEJAURA Core — Business Operating Workflow

**Status:** Target workflow. No opportunity, research, strategy, product, marketing,
customer, or analytics workflow is implemented today. The existing delegation DAG and
deterministic department agents are the execution substrate, not the business workflow.

**Rule:** a workflow is real only when it has persisted state, defined inputs and outputs,
acceptance criteria, evidence, owner gates, and an audit trail. A dashboard card is not a
workflow.

---

## 1. Operating model

TEJAURA runs a portfolio of ventures, not one product. Each venture is a project. Each
project can move through the same lifecycle with different depth and risk.

```mermaid
flowchart LR
  Signal[Market / owner signal] --> Opportunity[Opportunity]
  Opportunity --> Research[Research & evidence]
  Research --> Thesis[Business thesis]
  Thesis --> Plan[Business & product plan]
  Plan --> Build[Build & verify]
  Build --> Launch[Launch decision]
  Launch --> Operate[Operate & support]
  Operate --> Measure[Measure outcomes]
  Measure --> Learn[Learn / improve / stop]
  Learn --> Opportunity
```

The owner can stop, pause, or re-scope at any gate. No stage auto-advances into an external
effect.

---

## 2. Stage definitions

### 2.1 Opportunity intake

**Input:** owner idea, market signal, customer problem, internal capability, or research
finding.

**Output:** opportunity record with:

- problem statement and affected customer;
- evidence of pain, frequency, willingness to pay, and current alternatives;
- initial market and competitor map;
- feasibility and capability fit;
- risks, assumptions, and unknowns;
- a recommendation: investigate, park, or reject.

**Owner gate:** approve investigation budget and scope.

### 2.2 Research and validation

**Output:**

- source register with retrieval dates and trust classes;
- customer/segment hypotheses;
- competitor and substitute analysis;
- demand signals and counter-evidence;
- technical feasibility notes;
- regulatory, legal, and ethical constraints;
- evidence gaps and confidence level.

**Rule:** model output is not evidence. Every material claim links to a source, observation,
or explicitly labelled assumption.

**Owner gate:** accept the evidence base or request more research. Do not proceed on
unsupported confidence.

### 2.3 Business thesis

**Output:**

- value proposition;
- target customer and wedge;
- business model and revenue engine;
- cost structure and unit economics hypotheses;
- distribution hypothesis;
- defensibility and risk;
- kill criteria and leading indicators;
- a go/investigate/park recommendation.

**Owner gate:** approve the thesis and the next budget.

### 2.4 Business and product plan

**Output:**

- product scope and non-goals;
- requirements and acceptance criteria;
- architecture and build plan;
- milestones, dependencies, and staffing;
- QA, security, privacy, and accessibility plan;
- launch and measurement plan;
- budget and resource limits.

**Owner gate:** approve the plan and any production or financial commitment.

### 2.5 Build and verify

**Output:**

- implementation artifacts;
- test evidence;
- security review;
- accessibility review;
- documentation;
- release candidate;
- known limitations and residual risks.

**Rule:** the builder cannot self-approve the release. Independent QA/security review is
required for material changes.

**Owner gate:** approve staging deploy, production deploy, and public release.

### 2.6 Launch and distribution

**Output:**

- launch checklist;
- audience/channel plan;
- content and claims review;
- support readiness;
- analytics instrumentation;
- rollback plan;
- owner-approved publishing package.

**Rule:** content approval authorizes a manual release package; it does not auto-publish.

**Owner gate:** public publishing, paid acquisition, contracts, and account changes.

### 2.7 Operate and support

**Output:**

- customer issues and resolutions;
- uptime/health signals;
- support macros and knowledge;
- incident records;
- feedback themes;
- cost and usage tracking.

**Owner gate:** refunds, credits, contract changes, and destructive account actions.

### 2.8 Measure and learn

**Output:**

- KPI dashboard with definitions and data sources;
- cohort/retention/revenue/cost analysis;
- experiment results;
- decision review: continue, improve, pivot, pause, or stop;
- lessons written to memory and evidence.

**Owner gate:** pivot/stop/divest decisions and new budget.

---

## 3. Workflow state machine

```mermaid
stateDiagram-v2
  [*] --> Intake
  Intake --> Research: owner approves investigation
  Research --> Thesis: evidence sufficient
  Research --> Intake: evidence insufficient
  Thesis --> Plan: owner approves thesis
  Thesis --> Parked: owner parks
  Plan --> Build: owner approves plan
  Build --> Verify: implementation complete
  Verify --> Build: defects found
  Verify --> LaunchReady: QA/security pass
  LaunchReady --> Operating: owner approves launch
  Operating --> Measuring: stable operation
  Measuring --> Improving: opportunity to improve
  Measuring --> Paused: owner pauses
  Improving --> Build: approved change
  Paused --> Operating: owner resumes
  Paused --> Closed: owner closes
  Operating --> Closed: owner closes
  Closed --> [*]
```

Each transition writes an event and an activity record. A transition that requires owner
approval creates an approval record; it does not proceed on a client flag.

---

## 4. Entities and artifacts

| Entity | Purpose | Key fields |
|---|---|---|
| `opportunity` | Candidate business/problem | problem, segment, evidence, score, status |
| `research_brief` | Structured evidence synthesis | questions, sources, findings, gaps, confidence |
| `business_thesis` | Value proposition and model | customer, wedge, revenue, costs, risks, kill criteria |
| `business_plan` | Execution plan | scope, milestones, budget, dependencies, acceptance |
| `product_plan` | Product requirements | users, jobs, features, non-goals, metrics |
| `build_plan` | Engineering plan | architecture, tasks, tests, risks |
| `launch_plan` | Distribution plan | channels, assets, claims, support, rollback |
| `experiment` | Test with hypothesis and result | hypothesis, method, sample, result, decision |
| `kpi_definition` | Metric contract | name, definition, source, owner, target |
| `decision_record` | Durable decision | options, rationale, evidence, outcome |
| `lesson` | Operational learning | context, action, result, recommendation |

Artifacts are versioned and linked to the project. A decision without evidence is allowed
only if labelled as an owner judgment.

---

## 5. Roles

| Role | Responsibility | Authority |
|---|---|---|
| Owner | Vision, budget, risk, approvals, final decisions | `L4` |
| Strategy agent | Opportunity framing, thesis, portfolio analysis | `L1`/`L2` |
| Research agent | Source collection and synthesis | `L1`/`L2` with bounded tools |
| Business analyst | Market, cost, revenue, feasibility models | `L1`/`L2` |
| Product manager | Requirements, scope, acceptance criteria | `L1`/`L2` |
| Engineering | Build, test, document | `L2` in sandbox |
| Design | UX, UI, accessibility | `L1`/`L2` |
| QA | Independent verification | `L1`/`L2` |
| Security | Threat review and verification | `L1`/`L2` |
| Marketing/content | Distribution drafts | `L1`; publish is `L4` |
| Support | Customer response drafts | `L1`; external send is gated |
| Finance/analytics | Measurement and reporting | `L1`/`L2`; payments are `L4` |
| Operations/watchdog | Health, alerts, recovery | `L0`/`L1` |

An agent's authority comes from its passport and project assignment, not from its name.

---

## 6. Evidence requirements by stage

| Stage | Minimum evidence |
|---|---|
| Opportunity | Problem statement, at least one external signal, explicit assumptions |
| Research | Source register, retrieval dates, counter-evidence, confidence |
| Thesis | Customer/segment evidence, revenue/cost hypotheses, risks |
| Plan | Acceptance criteria, dependencies, test plan, budget |
| Build | Test results, security review, accessibility review, known limits |
| Launch | Claims review, support readiness, rollback plan, owner approval |
| Operate | Health metrics, incident log, support themes |
| Measure | KPI definitions, data sources, actual results, decision |
| Learn | Lesson, context, outcome, recommended change |

Missing evidence is a blocker, not a reason to generate confident prose.

---

## 7. Owner gates

| Gate | Required decision |
|---|---|
| Investigation budget | Approve time/tool/research scope |
| Thesis | Approve or reject the business direction |
| Plan | Approve scope, budget, and resources |
| Staging deploy | Approve non-production deployment |
| Production deploy | `L4` approval |
| Public publishing | `L4` approval |
| Paid acquisition | `L4` budget approval |
| Contract/legal | `L4` owner review |
| Payment/refund | `L4` approval |
| Destructive action | `L4` approval |
| Pivot/stop/divest | `L4` owner decision |

A gate can be delegated only by an explicit owner policy; it cannot be delegated to the
agent that benefits from approval.

---

## 8. Metrics and learning

Each project defines:

- one north-star outcome;
- leading indicators;
- guardrail metrics (quality, security, cost, support load);
- a measurement window;
- a decision rule.

Examples:

- AI ATLAS: qualified referral conversion, content freshness, source quality, cost per
  qualified visitor.
- SaaS: activation, retention, expansion, gross margin, support cost.
- Developer tool: time-to-first-success, API reliability, adoption, documentation gaps.
- Services: pipeline, utilization, delivery margin, client satisfaction.

Metrics are stored with definitions and sources. A dashboard number without a definition is
not evidence.

---

## 9. Failure and stop conditions

Stop or pause when:

- evidence contradicts the core thesis;
- unit economics cannot reach the owner's threshold;
- a legal/ethical/security risk is unresolved;
- the project cannot meet its quality bar;
- the owner's budget or risk tolerance is exceeded;
- the agent cannot produce verifiable evidence;
- an external dependency is unavailable and no safe fallback exists.

A stop is a successful outcome when it prevents wasted capital. Record the lesson.

---

## 10. What not to build

- A generic “business plan generator” that produces prose without sources.
- A dashboard that shows revenue or users without a data source.
- An auto-publisher.
- An agent that can approve its own launch.
- A portfolio view that mixes project-private data.
- A workflow that silently skips evidence or owner gates.

---

## 11. Related documents

- [`01_CORE_MASTER_ARCHITECTURE.md`](01_CORE_MASTER_ARCHITECTURE.md)
- [`03_CORE_DATA_MODEL_PLAN.md`](03_CORE_DATA_MODEL_PLAN.md)
- [`07_AGENT_INTEGRATION_PLAN.md`](07_AGENT_INTEGRATION_PLAN.md)
- [`08_SECURITY_AND_APPROVAL_MATRIX.md`](08_SECURITY_AND_APPROVAL_MATRIX.md)
- [`../MISSION_AND_TASK_LIFECYCLE.md`](../MISSION_AND_TASK_LIFECYCLE.md)
- [`../PRODUCT_FACTORY_ARCHITECTURE.md`](../PRODUCT_FACTORY_ARCHITECTURE.md)
- [`../EVIDENCE_AND_MEMORY_ARCHITECTURE.md`](../EVIDENCE_AND_MEMORY_ARCHITECTURE.md)
