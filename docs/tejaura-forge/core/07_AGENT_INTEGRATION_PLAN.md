# TEJAURA Core — Agent Integration Plan

**Status:** Target agent architecture. Ten deterministic department agents and a real
delegation DAG are **VERIFIED**. General reasoning agents, passports, dynamic assignment,
and performance evaluation are **PARTIAL** or **PROPOSED**.

**Rule:** an agent is real only when it has an execution path, declared permissions, a
model/tool assignment, a task queue, and traceable results. A name and status badge are not
an agent.

---

## 1. What exists today

| Capability | Current implementation | Status |
|---|---|---|
| Department agents | CEO strategy, engineering, design, SEO, content, analytics, security, QA, support, research | **VERIFIED** (deterministic) |
| Agent definitions | Closed actions, schemas, autonomy ceilings, tools, delegate allowlists | **VERIFIED** |
| Delegation DAG | Dependencies, idempotency, retries, depth/children, recovery, watchdog | **VERIFIED** |
| Approval reuse | Sensitive tasks create real approval records | **VERIFIED** |
| Sandbox execution | Container isolation and structured test evidence | **VERIFIED** (Docker-dependent) |
| Model worker | AirLLM worker with untrusted output and heartbeats | **VERIFIED** (mock engine) |
| Agent passports | Static definitions only | **PARTIAL** |
| Dynamic activation | Owner-managed definitions, no factory | **PARTIAL** |
| Performance evaluation | Not implemented | **NOT IMPLEMENTED** |
| General reasoning | Deterministic handlers, not free-form agents | **NOT IMPLEMENTED** |

The existing agents are useful templates and execution fixtures. Do not describe them as
autonomous reasoning agents.

---

## 2. Agent passport

Every agent that can execute must have a passport:

```ts
interface AgentPassport {
  agent_id: string;
  version: number;
  name: string;
  department: string;
  role: string;
  description: string;
  capabilities: AgentCapability[];
  permitted_autonomy: 'L0' | 'L1' | 'L2' | 'L3';
  model_roles: string[];
  allowed_tool_ids: string[];
  allowed_integration_ids: string[];
  memory_scopes: Array<'owner' | 'strategy' | 'project' | 'conversation' | 'evidence' | 'technical' | 'outcome'>;
  project_scope: 'assigned_only' | 'portfolio_read';
  delegation: {
    can_delegate: boolean;
    allowed_agent_ids: string[];
    max_depth: number;
    max_children: number;
  };
  limits: {
    max_concurrent_jobs: number;
    timeout_ms: number;
    max_tokens_per_task?: number;
    max_cost_per_task?: number;
  };
  approvals: {
    required_actions: string[];
    never_self_approve: true;
  };
  health: 'healthy' | 'degraded' | 'offline' | 'unknown';
  status: 'active' | 'paused' | 'disabled' | 'retired';
  created_by: string;
  created_at: string;
  updated_at: string;
}
```

The passport is versioned. Changing capabilities, tools, autonomy, or model roles creates a
new version and an audit event.

---

## 3. Agent lifecycle

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Review: owner creates passport
  Review --> Active: owner approves
  Active --> Paused: owner pauses or health degrades
  Paused --> Active: owner resumes
  Active --> Disabled: owner disables
  Paused --> Disabled: owner disables
  Disabled --> Retired: owner retires
  Active --> Degraded: repeated failures
  Degraded --> Active: health recovers
  Degraded --> Paused: threshold exceeded
  Retired --> [*]
```

Activation is an owner action. An agent cannot activate itself, widen its passport, or add a
tool.

---

## 4. Agent catalog

The target catalog includes the following roles. Each is a proposed passport template, not a
claim that it exists.

| Agent | Primary work | Default autonomy | Key tools/integrations | Approval boundary |
|---|---|---|---|---|
| CEO / Strategy | Portfolio strategy, mission framing, consolidation | `L1` | Memory, evidence, analytics | Cannot approve budget or launch |
| Opportunity Research | Market signals, problem discovery | `L1`/`L2` | Web/research, evidence | No external publish |
| Market Research | Competitors, demand, pricing | `L1`/`L2` | Research, data | No paid data purchase |
| Business Analyst | Cost, revenue, feasibility models | `L1`/`L2` | Spreadsheet/data tools | No financial transaction |
| Product Manager | Requirements, scope, acceptance | `L1`/`L2` | Project, docs | No production deploy |
| Software Engineer | Code, tests, docs | `L2` | Sandbox, repo, test runner | No merge/deploy without gate |
| Code Reviewer | Independent review | `L1`/`L2` | Diff, tests, policy | Cannot approve own code |
| UI/UX Designer | Flows, UI, accessibility | `L1`/`L2` | Design artifacts | No publish |
| QA / Testing | Verification, regression, evidence | `L1`/`L2` | Test runner, sandbox | Cannot waive failures |
| Security | Threat review, secrets, dependency risk | `L1`/`L2` | Security tools | Cannot approve its own finding |
| SEO | Search analysis and recommendations | `L1` | Research, site data | No public publish |
| Content & Social | Drafts, campaigns, claims review | `L1` | Content tools | Publish is `L4` |
| Customer Support | Triage, drafts, knowledge | `L1` | Support integration | Refund/contract is `L4` |
| Finance & Analytics | Metrics, reporting, variance | `L1`/`L2` | Analytics/data | Payment is `L4` |
| Operations | Health, schedules, recovery | `L0`/`L1` | Monitoring | Destructive action is `L4` |
| Monitoring / Watchdog | Detect failures and raise alerts | `L0` | Health/audit | Cannot self-heal destructive action |

The existing ten agents cover CEO/strategy, bounded research, engineering, design, QA,
security, SEO, content, customer support, and analytics with deterministic handlers. The
remaining catalog roles are proposed.

---

## 5. Execution path

```mermaid
sequenceDiagram
  participant Owner
  participant API
  participant Mission
  participant Registry
  participant Queue
  participant Agent
  participant Gateway
  participant Sandbox
  participant Audit
  Owner->>API: submit task/mission
  API->>Mission: validate scope and acceptance
  Mission->>Registry: resolve passport and assignment
  Registry-->>Mission: capabilities, tools, limits
  Mission->>Queue: enqueue task with idempotency
  Queue->>Agent: lease task
  Agent->>Gateway: request model/tool
  Gateway->>Gateway: policy + approval + credential + egress
  Gateway->>Sandbox: execute bounded action
  Sandbox-->>Agent: result + evidence
  Agent->>Audit: record outcome
  Agent-->>Queue: complete/fail
  Queue-->>API: state + evidence
  API-->>Owner: result and approval links
```

Every step has a correlation ID. A failure at policy, approval, audit, sandbox, or evidence
stops the task; it does not silently continue.

---

## 6. Permissions and context

- Agent permissions are the intersection of passport, project assignment, task request, and
  policy.
- An agent cannot widen its own scope, add a tool, add a delegate, or raise autonomy.
- Project context is limited to assigned projects unless the passport grants
  `portfolio_read`.
- Memory retrieval is scoped and logged.
- Tool grants are per project and per integration.
- Credentials are injected by the gateway, never held by the agent.
- Agent output is untrusted data. It cannot modify policy, approvals, registry, or secrets.

---

## 7. Delegation

Existing rules to preserve:

- no self-delegation;
- no delegation outside the allowlist;
- no delegation to an action the target does not have;
- no privilege-field injection;
- dependency cycles rejected;
- depth/child limits enforced;
- owner cancellation and startup recovery;
- approval required for sensitive child tasks;
- consolidation after dependency completion.

New rules:

- a delegation task must carry the project and mission ID;
- a child agent inherits the project scope, not the parent's full context;
- a parent cannot approve a child's approval request;
- delegation cost and token budgets are enforced;
- a child failure propagates to the parent as evidence, not silent retry loops.

---

## 8. Evaluation and health

Each agent records:

- tasks submitted/completed/failed/cancelled;
- latency and token/cost usage where available;
- approval rate and rejection reasons;
- QA/security findings;
- rework rate;
- evidence completeness;
- incident count;
- owner feedback.

Health states:

- `healthy`: recent tasks succeed and evidence is complete;
- `degraded`: elevated failures or missing evidence;
- `offline`: no heartbeat or repeated provider failure;
- `unknown`: insufficient data.

An agent with a failing evaluation is paused or restricted; it is not silently promoted.

---

## 9. Integration phases

### Phase A — Core-ready agents

- Passport schema and registry.
- Project assignment.
- Task queue integration.
- Model role selection.
- Tool grants.
- Audit and evidence.

### Phase B — Read-only specialists

- Research, analytics, QA, security review, code review.
- No external effects.
- Produce evidence and recommendations.

### Phase C — Bounded builders

- Engineering, design, content, support drafts.
- Sandboxed execution.
- Owner-gated deploy/publish/send.

### Phase D — Operations

- Monitoring, watchdog, scheduled analysis.
- No destructive self-healing.
- Alerts and recommendations only.

Do not start Phase B until Phase A can persist, authorize, execute, and audit a task.

---

## 10. Anti-patterns

- Adding agent names without execution paths.
- Giving an agent a generic shell, browser, or network.
- Letting an agent approve its own work.
- Sharing one memory pool across projects.
- Treating a model's self-report as task success.
- Retrying an external effect without idempotency.
- Hiding agent failure behind a “completed” status.

---

## 11. Related documents

- [`02_CORE_MODULE_MAP.md`](02_CORE_MODULE_MAP.md)
- [`05_AI_PROVIDER_ABSTRACTION.md`](05_AI_PROVIDER_ABSTRACTION.md)
- [`06_BUSINESS_OPERATING_WORKFLOW.md`](06_BUSINESS_OPERATING_WORKFLOW.md)
- [`08_SECURITY_AND_APPROVAL_MATRIX.md`](08_SECURITY_AND_APPROVAL_MATRIX.md)
- [`../AGENT_CAPABILITY_AND_PERMISSION_MODEL.md`](../AGENT_CAPABILITY_AND_PERMISSION_MODEL.md)
- [`../TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md`](../TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md)
