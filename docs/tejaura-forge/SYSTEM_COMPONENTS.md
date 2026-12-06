# TEJAURA FORGE — System Components

**Status:** PROPOSED target component model, mapped to the existing Stage 4.6 modules.

Each component has one primary responsibility. Components communicate through typed
interfaces and durable events; no component receives ambient authority. The governance
kernel is called by every privileged path.

---

## 1. Component catalog

| ID | Component | Responsibility | Inputs | Outputs | Permissions | Failure behaviour | Current status |
|---|---|---|---|---|---|---|---|
| `OCP-UI` | Owner Control Plane UI | Phone-first mission, approval, budget, audit, stop, configuration | Owner actions, API state | Missions, approvals, policy edits, stop command | Owner session only | Read-only/degraded banner; no optimistic approval | **VERIFIED** Stage 4.6 React UI; mission/budget UI **PROPOSED** |
| `OCP-API` | Authenticated API | Auth, CSRF, rate limits, request validation, route dispatch | HTTPS requests | JSON responses, events | Owner/RBAC | 401/403/413/429; fail closed | **VERIFIED** Stage 3–4.6 |
| `GOV-POLICY` | Policy evaluator | Deterministic action authorization | Actor, action, resource, environment, scopes, approval, budget | allow/deny/require_approval | Governance core | Unknown/error => deny | **VERIFIED** Stage 1/4.6 |
| `GOV-APPROVAL` | Approval service | Single-use owner-bound approval records | Approval request, owner decision | Approved/rejected/expired record | Owner only to decide | Blocking; no client flag bypass | **VERIFIED** |
| `GOV-AUDIT` | Audit logger | Append-only decision/action trail | Audit events | JSONL/durable audit records | Internal write; owner read | Authorization denied if audit write fails | **VERIFIED** (local JSONL; tamper resistance limited) |
| `GOV-RBAC` | RBAC + capability scopes | Role and capability checks | Principal, permission, resource | allow/deny | Governance core | Default deny | **VERIFIED** |
| `GOV-BUDGET` | Budget authority | Per-mission/product/agent spend and resource limits | Budget policy, cost estimates, actuals | allow/reserve/deny, alerts | Owner sets; agents request | Deny new work at limit; no hidden spend | **PROPOSED** |
| `MISSION-COMPILER` | Mission Intelligence / compiler | Convert NL objective to structured mission; detect ambiguity | Owner objective, context, constraints, evidence | Mission draft, questions, risk/budget/capability plan | Read-only research; draft only | `NEEDS_CLARIFICATION`; never execute unclear mission | **PROPOSED** |
| `GRAPH-ENGINE` | Task graph and coordination | DAG, dependencies, scheduling, leases, checkpoints, retries, recovery, cancellation | Mission, task requests, worker state | Task states, events, results | Executes only authorized tasks | Bounded retry; watchdog; no false completion | **PARTIAL** Stage 4.6 delegation DAG |
| `AGENT-FACTORY` | Dynamic agent factory | Instantiate/activate capability-bound agents on demand | Capability requirements, passport, model/tool grants | Agent runtime instance, assignment | Cannot expand its own passport | Refuse if capability/model/tool unavailable | **PROPOSED**; Stage 4.6 has ten static definitions |
| `AGENT-RUNTIME` | Department agent runtime | Execute a bounded role against a task | Task input, passport, model/tool results | Structured result, evidence, delegations | Per-passport scopes only | Return `blocked`/`failed`; no privilege escalation | **PARTIAL** deterministic handlers |
| `MODEL-ROUTER` | Multi-model intelligence router | Select a compatible model/runtime for a capability | Task category, context, hardware, budget, health | Routing decision, inference result or queue | Model invoke within scope | `unavailable`/`queued`; no paid fallback | **PARTIAL** Stage 2 router; categories **PROPOSED** |
| `MODEL-WORKER` | AirLLM / secondary worker | Perform inference on owner compute | Authenticated inference request | Untrusted text, usage, latency | Worker token; no control-plane authority | Timeout/cancel/health alert | **VERIFIED contract; GPU UNVERIFIED** |
| `TOOL-GATEWAY` | Tool gateway / broker | Authorize, scope, execute, and log tool calls | Tool request, grant, arguments | Result, artifact, audit event | Per-tool grant | Deny by default; no broad fallback | **PROPOSED** |
| `EXEC-SANDBOX` | Isolated execution | Run bounded code/tests in a container | Workspace files, allowlisted command | Test evidence, artifacts, logs | Sandbox scope only | Fail closed if no isolation | **VERIFIED** Docker Stage 4.6 |
| `EXEC-BROWSER` | Isolated browser worker | Playwright browsing/search under egress policy | Browsing task, allowed domains | Page artifacts, extracted evidence | Browser grant; egress proxy | Deny/terminate on policy violation | **PROPOSED** |
| `EVIDENCE` | Evidence and truth engine | Record claims, sources, observations, verification status, contradictions | Tool results, documents, test evidence | Claim records, evidence bundles, confidence | Read/write project-scoped | `insufficient_evidence`; never model confidence as evidence | **PROPOSED** |
| `MEMORY` | Knowledge and memory | Store/retrieve working, episodic, semantic, procedural, decision, project, failure memory | Events, decisions, artifacts, queries | Retrieved context, citations | Project/product scoped | Expire/quarantine invalid memory; no cross-project leak | **PROPOSED** |
| `QUALITY` | Independent quality intelligence | Verify correctness, security, performance, reliability, usefulness | Artifacts, tests, acceptance criteria | Verdict, findings, evidence | Reviewer identity; no self-approval | `fail`/`insufficient_evidence` blocks release | **PARTIAL** deterministic QA/security |
| `BENCHMARK` | Benchmark harness | Reproducible benchmarks for code, models, products, architecture | Candidate, suite, environment | Raw results, score, reproducibility bundle | Read-only execution in sandbox | Invalid/missing environment => no score | **PROPOSED** |
| `EVOLVE` | Engineering/architecture evolution lab | Prototype alternatives, compare, propose changes, run tournaments | Hypotheses, benchmarks, architecture candidates | ADRs, prototypes, proposals | L1/L2; no governance changes | Reject unmeasured winner; owner review | **PROPOSED** |
| `TWIN` | Digital twin/simulation lab | Simulate product, workflow, resource, failure scenarios | Scenario, model, configuration | Simulation report, risk | Isolated environment | No production side effects | **PROPOSED** |
| `OPPORTUNITY` | Opportunity intelligence | Discover/rank opportunities with evidence | Market signals, complaints, capabilities, costs | Opportunity records, scores, uncertainty | Research only | `insufficient_evidence`; no fabricated demand | **PROPOSED** |
| `BUSINESS` | Business intelligence | Market, competitor, cost, revenue, acquisition, profitability analysis | Evidence, assumptions, financial model | Business case, sensitivity analysis | Research only | Show uncertainty; no invented numbers | **PROPOSED** |
| `PRODUCT` | Product factory | Manage product lifecycle and portfolio | Approved mission, product manifest | Environments, releases, operations | Per-product scope | Per-product isolation; release gate | **PROPOSED** |
| `WATCHDOG` | Watchdog and self-healing | Detect stuck agents, failures, resource/budget issues | Heartbeats, events, metrics | Alerts, low-risk recovery actions | Predefined recovery allowlist | Escalate high-risk; never mark success | **PARTIAL** Stage 4.6 watchdog |
| `STOP` | Emergency stop | Independent halt of scheduling/tools/models | Owner stop command | Frozen state, cancellation events | Owner only; no agent access | Must work if agent loop is broken | **PROPOSED** |
| `SKILLS` | Skill genome | Versioned reusable skills/workflows/patterns/components | Skill submissions, tests, compatibility | Skill versions, retrieval | Read for agents; owner publish | Quarantine failing/incompatible skills | **PROPOSED** |
| `ARTIFACTS` | Artifact store | Content-addressed files, diffs, reports, backups | Artifact bytes/metadata | Artifact references, checksums | Project-scoped | Immutable; retention/backup | **PROPOSED**; local state exists |
| `EVENT-BUS` | Durable event/outbox | Reliable event publication and consumption | Domain events | Ordered event log | Internal | Retry; dead-letter; no lost audit event | **PROPOSED** |

---

## 2. Module boundaries and dependency direction

```mermaid
flowchart LR
  UI[Owner UI] --> API[API]
  API --> AUTH[Auth/RBAC]
  API --> MISSION[Mission Compiler]
  MISSION --> GRAPH[Task Graph]
  GRAPH --> AGENTS[Agent Factory/Runtime]
  GRAPH --> EVIDENCE[Evidence]
  GRAPH --> MEMORY[Memory]
  GRAPH --> QUALITY[Quality]
  AGENTS --> ROUTER[Model Router]
  AGENTS --> TOOLS[Tool Gateway]
  ROUTER --> WORKERS[Model Workers]
  TOOLS --> SANDBOX[Sandbox]
  TOOLS --> BROWSER[Browser]
  TOOLS --> EXTERNAL[External adapters]
  EVIDENCE --> ARTIFACTS[Artifact Store]
  MEMORY --> ARTIFACTS
  QUALITY --> BENCH[Benchmark]
  PRODUCT[Product Factory] --> GRAPH
  PRODUCT --> TWIN[Digital Twin]
  OPPORTUNITY[Opportunity] --> MISSION
  BUSINESS[Business] --> OPPORTUNITY
  EVOLVE[Evolution] --> BENCH
  EVOLVE --> GRAPH
  SKILLS[Skill Genome] --> AGENTS
  SKILLS --> TOOLS
  WATCH[Watchdog] --> GRAPH
  WATCH --> API
  STOP[Emergency Stop] --> GRAPH
  STOP --> TOOLS
  STOP --> ROUTER
  API --> GOV[Governance Kernel]
  AGENTS --> GOV
  TOOLS --> GOV
  PRODUCT --> GOV
  GRAPH --> GOV
  GOV --> AUDIT[Audit]
```

Rules:

- `GOV-*` depends only on contracts, configuration, and storage; it never imports an agent,
  model adapter, tool adapter, or UI.
- `MISSION-COMPILER` may use a model through `MODEL-ROUTER` but its output is a draft and
  must pass schema validation plus owner review.
- `GRAPH-ENGINE` is the only component that changes task state.
- `TOOL-GATEWAY` is the only component that executes external tools.
- `MODEL-ROUTER` is the only component that selects a model; agents cannot name an
  arbitrary endpoint.
- `EVIDENCE` accepts observations only from validated adapters; raw model text is stored
  as an untrusted observation, not a fact.
- `MEMORY` never becomes an authority source; retrieved memory is context, not approval.

---

## 3. Interface contracts

### 3.1 Command envelope

```ts
interface CommandEnvelope<T> {
  command_id: string;              // UUID, idempotency key
  command_type: string;            // closed catalog
  actor: PolicyActor;              // trusted server-side identity
  resource: PolicyResource;
  environment: 'sandbox' | 'local' | 'staging' | 'production';
  declared_scopes: string[];       // no wildcards
  approval_id?: string;
  budget_reservation_id?: string;
  correlation_id: string;
  payload: T;                      // schema-validated
}
```

### 3.2 Component result

```ts
type ComponentResult<T> =
  | { ok: true; data: T; evidence_ids: string[]; audit_id: string }
  | { ok: false; code: string; message: string; retryable: boolean; audit_id?: string };
```

### 3.3 Mission compiler interface

```ts
interface MissionCompiler {
  compile(input: {
    owner_id: string;
    objective: string;
    context: Record<string, unknown>;
    constraints?: string[];
    budget_hint?: BudgetHint;
  }): Promise<MissionDraft | ClarificationRequest>;
  confirm(input: {
    mission_id: string;
    owner_id: string;
    answers?: Record<string, string>;
    accepted_scope_hash: string;
  }): Promise<Mission>;
}
```

### 3.4 Task graph interface

```ts
interface TaskGraph {
  plan(mission: Mission): Promise<TaskGraphDraft>;
  commit(graph: TaskGraphDraft): Promise<TaskGraphVersion>;
  claimReady(worker_id: string): Promise<TaskLease | null>;
  complete(lease: TaskLease, result: TaskResult): Promise<TaskTransition>;
  fail(lease: TaskLease, error: TaskError): Promise<TaskTransition>;
  cancel(task_id: string, actor: PolicyActor, reason: string): Promise<CancelResult>;
  recover(): Promise<RecoveryReport>;
}
```

### 3.5 Tool gateway interface

```ts
interface ToolGateway {
  listAvailable(actor: PolicyActor, project_id: string): Promise<ToolDescriptor[]>;
  invoke(input: {
    actor: PolicyActor;
    tool_id: string;
    project_id: string;
    arguments: unknown;            // schema-validated per tool
    grant_id: string;
    idempotency_key: string;
    deadline_ms: number;
  }): Promise<ToolResult>;
}
```

### 3.6 Evidence interface

```ts
interface EvidenceEngine {
  recordObservation(input: ObservationInput): Promise<Observation>;
  recordClaim(input: ClaimInput): Promise<Claim>;
  verify(claim_id: string, verification: VerificationInput): Promise<Claim>;
  bundle(project_id: string, claim_ids: string[]): Promise<EvidenceBundle>;
}
```

---

## 4. Component permissions

| Component | May read | May write | May call | Must never |
|---|---|---|---|---|
| `OCP-UI` | Owner-visible project/mission/approval data | Owner commands | `OCP-API` | Hold secrets or call tools directly |
| `OCP-API` | Auth session, project metadata | HTTP responses | Governance, compiler, graph | Execute a tool or model |
| `GOV-POLICY` | Policy config, actor, approval | Decision only | Audit | Mutate policy or approval |
| `GOV-APPROVAL` | Approval records | Approval state | Audit | Be decided by an agent |
| `MISSION-COMPILER` | Owner objective, evidence | Mission draft | Model router, evidence | Create a task before owner confirmation |
| `GRAPH-ENGINE` | Mission, task state, worker health | Task state, events | Agents, tools, evidence | Grant permissions or approve |
| `AGENT-FACTORY` | Capability passport, registry | Agent instance state | Graph, model router, tools | Expand a passport or mint credentials |
| `MODEL-ROUTER` | Registry, hardware, health, budget | Routing decision | Model workers | Fall back to paid APIs |
| `TOOL-GATEWAY` | Tool registry, grants, policy | Tool result, audit | Sandbox, browser, external adapters | Use owner personal credentials |
| `EVIDENCE` | Validated observations, artifacts | Claims, verification | Artifact store | Promote model confidence to fact |
| `MEMORY` | Project-scoped events/artifacts | Memory records | Evidence, artifact store | Cross-project retrieval |
| `QUALITY` | Artifacts, tests, acceptance criteria | Verdict, findings | Benchmark, sandbox | Approve its own work |
| `WATCHDOG` | Health/metrics/events | Alerts, low-risk actions | Graph, API | Perform high-risk recovery |
| `STOP` | Owner command | Frozen state | Graph, tools, router | Be disabled by an agent |

---

## 5. Data ownership

| Store | Owner component | Contents | Retention |
|---|---|---|---|
| `identity.enc.json` | Auth | Owner identity, MFA, recovery hashes | Until owner reset; backups encrypted |
| `secrets.vault.json` | Secrets manager | AES-GCM encrypted credentials | Until rotated/deleted |
| SQLite `tasks`, `task_events`, `execution_attempts` | Stage 3 orchestrator | General task lifecycle | Project retention policy |
| SQLite `delegation_*` | Stage 4.6 delegation | Mission/project DAG and events | Project retention policy |
| SQLite `agent_execution_*` | Execution engine | Jobs and redacted logs | Bounded; audit retention |
| SQLite `approvals` | Approval service | Owner decisions | Audit retention; never deleted casually |
| `audit.jsonl` | Audit | Append-only policy/action trail | Owner-defined; archive/WORM later |
| Artifact store | Product/evidence | Files, diffs, reports, evidence bundles | Per-product policy |
| Memory store | Memory | Structured memories and embeddings | Per-memory expiry/retention |
| Evidence store | Evidence | Claims, sources, verification | Project/legal retention |

---

## 6. Service extraction triggers

| Candidate | Keep in monolith while | Extract when |
|---|---|---|
| Browser worker | no untrusted browsing | Playwright/Chromium must be isolated or scaled |
| Sandbox runner | Docker is local and trusted | multiple hosts, rootless/microVM, or untrusted code scale |
| Model router | one process, one worker | multi-worker/multi-GPU routing, queueing, or independent restart |
| Evidence/memory | SQLite FTS5 is enough | PostgreSQL/pgvector, multi-writer, or large corpus |
| Audit | local append-only is enough | WORM/remote anchoring or compliance requirement |
| External connectors | one or two tools | credential isolation, rate limits, independent lifecycle |
| Product factory | one owner, few products | multi-product isolation, per-product deploy targets |

The governance kernel should not be extracted unless a future compliance model explicitly
requires a separate trust domain and the transaction boundary can be preserved.

---

## 7. Existing Stage 4.6 mapping

| FORGE component | Existing Stage 4.6 asset | Gap |
|---|---|---|
| `OCP-API` | `control-plane/server/create-control-plane-app.ts` | Mission/budget/tool routes absent |
| `GOV-POLICY` | `core/policy/policy-evaluator.ts` | Future action catalog extensions |
| `GOV-APPROVAL` | `core/approvals/approval-service.ts` | Multi-step/human task approvals not modelled |
| `GOV-AUDIT` | `core/audit/audit-logger.ts` | No hash chain/remote anchor |
| `GOV-RBAC` | `core/rbac/rbac-engine.ts` | Capability passport not implemented |
| `GRAPH-ENGINE` | `agents/delegation-engine.ts` + `control-plane/orchestrator` | No mission compiler, no general tool DAG |
| `AGENT-FACTORY` | `agents/agent-definitions.ts` | Static ten agents; no dynamic activation/passport |
| `MODEL-ROUTER` | `intelligence/router/model-router.ts` | No category router, budget, evaluation |
| `MODEL-WORKER` | `workers/airllm/` | GPU unverified; no embedding/vision worker |
| `EXEC-SANDBOX` | `execution/container-*` | No disk quota, rootless, digest pin |
| `TOOL-GATEWAY` | `execution/sandbox-policy.ts` partial | No general broker, GitHub/browser/search/cloud |
| `EVIDENCE` | task outputs + audit only | No claim/source/verification model |
| `MEMORY` | task events only | No memory categories, retrieval, expiry |
| `QUALITY` | deterministic security/QA handlers | No independent reviewer service/benchmark |
| `WATCHDOG` | `delegationEngine.watchdogScan()` | No system-wide health/budget watchdog |
| `STOP` | none | **NOT IMPLEMENTED** |
| `PRODUCT` | Stage 4.5 projects (deploy approvals) | No product lifecycle/portfolio |
| `SKILLS` | docs/code only | No versioned skill registry |

---

## 8. Failure isolation rules

- A failed model worker must not crash the control plane.
- A failed tool adapter returns a typed error; it must not throw across the gateway.
- A failed sandbox removes its workspace and container; the task fails or retries.
- A failed audit write denies the protected operation.
- A failed database transaction rolls back task state and emits no success event.
- A failed memory write does not corrupt task state; it emits a memory-degraded alert.
- A failed browser worker must not leave a live session or credential.
- A failed emergency-stop command must be visible; the owner must be told it did not take
  effect.

---

## 9. Related documents

- [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md)
- [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md)
- [AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md)
- [TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md](TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md)
- [DATA_MODEL_AND_EVENT_FLOWS.md](DATA_MODEL_AND_EVENT_FLOWS.md)
