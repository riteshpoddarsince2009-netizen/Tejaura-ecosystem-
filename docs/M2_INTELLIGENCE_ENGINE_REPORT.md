# M2 — Intelligence and Autonomous Execution Engine

Status: implemented and verified locally. Not deployed. Owner review required before M3.

## 1. What M2 delivers

M2 lets the owner describe an outcome in natural language. TEJAURA compiles the
instruction into a bounded mission, selects registered agents and tools, records
permissions and approval checkpoints, executes the work through the existing
delegation engine, reconciles results, and reports real evidence.

The owner keeps L4 authority. Agents remain capped at L3. Sensitive actions stop
at an approval boundary. Paid third-party AI APIs remain disabled.

Core components:

| Component | File | Responsibility |
|---|---|---|
| Mission Compiler | `control-plane/missions/mission-compiler.ts` | Intent, project, capability, tool, dependency and approval planning |
| CEO Orchestrator | `control-plane/missions/ceo-orchestrator.ts` | Starts, monitors, reconciles and reports missions |
| Mission Runtime | `control-plane/missions/mission-runtime.ts` | Durable tick loop, queue processing, schedules, pause/resume |
| Mission Store | `control-plane/missions/sqlite-mission-store.ts` | Missions, steps, events, checkpoints, context, providers, schedules |
| Context Service | `control-plane/context/context-service.ts` | Scoped memory, secret rejection, relevance retrieval |
| Provider Intelligence | `intelligence/providers/m2/provider-intelligence.ts` | Local-first routing, owner providers, verification, approval gate |
| Tool Selector | `agents/tool-selector.ts` | Registered tool lookup and per-agent permission checks |
| Delegation Engine | `agents/delegation-engine.ts` | Task graph, dependencies, retries, approvals, sandbox execution |
| HTTP API | `control-plane/server/m2-routes.ts` | Owner APIs and server-sent mission events |

## 2. Architecture

```mermaid
flowchart TD
  Owner[Owner L4] -->|compile instruction| API[Control-plane API]
  API --> Compiler[Mission Compiler]
  Compiler --> Context[Context Service]
  Context --> Store[(SQLite mission store)]
  Compiler -->|plan: steps, tools, permissions, approvals| Store
  Owner -->|start mission| CEO[CEO Orchestrator]
  CEO -->|create objective| Delegation[Delegation Engine]
  Delegation --> Agents[Department agents]
  Agents --> Sandbox[Isolated container sandbox]
  Agents --> Providers[Provider Intelligence]
  Providers --> Local[Local model registry]
  Providers -->|owner-controlled, approval required| External[External endpoint]
  Delegation --> Store
  Runtime[Mission Runtime tick loop] --> Delegation
  Runtime --> CEO
  CEO -->|events, checkpoints, report| Store
  API -->|SSE mission events| Owner
```

Data flow:

1. The owner compiles an instruction. The compiler resolves a managed project,
   retrieves relevant context, selects tools, builds dependencies, and records
   acceptance criteria and approval checkpoints.
2. The owner starts the compiled mission. The CEO creates a delegation objective
   and queues the bounded department tasks.
3. The runtime processes the queue, runs real sandbox jobs where required,
   reconciles task status into mission steps, and persists events and checkpoints.
4. QA independently reviews upstream outputs. A QA failure blocks completion.
5. The CEO consolidates the final report. The owner reads it through the API or
   the SSE event stream.

Mission states:

```mermaid
stateDiagram-v2
  [*] --> needs_clarification: ambiguous instruction
  [*] --> compiled: clear instruction
  needs_clarification --> compiled: owner correction
  compiled --> running: owner starts
  running --> waiting_for_approval: sensitive action
  waiting_for_approval --> running: owner approves
  waiting_for_approval --> failed: owner rejects
  running --> completed: QA passes
  running --> failed: step or QA fails
  running --> cancelled: owner cancels
  paused --> running: owner resumes
  running --> paused: owner pauses runtime
  completed --> [*]
  failed --> [*]
  cancelled --> [*]
```

## 3. Mission compilation

The compiler is deterministic and host-controlled. Model output cannot grant
permissions, choose unregistered tools, or change delegation targets.

Inputs:

- Natural-language instruction, 8–8,000 characters.
- Optional managed `project_id`.
- Optional `conversation_id`, `environment`, and `autonomy_level`.
- Optional `priority` (−100 to 100) and `deadline_at` (ISO-8601).
- Optional owner-supplied `workspace_files` and allowlisted `test_command`.
- Optional idempotency key.

Outputs:

- Mission type, requirements, constraints and assumptions.
- Ordered execution steps with agent, action, dependencies and expected output.
- Selected registered tools and required permissions.
- Parallel execution groups.
- Acceptance criteria and approval checkpoints.
- A hard budget: `max_cost_usd: 0`, `paid_api_allowed: false`, bounded steps and
  parallel tasks.
- Owner workspace file count and test command.
- Delegation envelopes for the CEO.

Ambiguity handling: a short or under-specified instruction produces
`needs_clarification` with concrete questions. A follow-up correction creates a
linked mission and records both sides of the correction in mission events.

## 4. Autonomous execution

The runtime is a server-side tick loop. It does not depend on a browser tab.

- Durable mission, step, event, checkpoint, schedule and context records in SQLite.
- Bounded parallel workers (`maxConcurrentTasks`, default 4; runtime batch default 6).
- Dependency-aware queueing. A task runs only when its dependencies are terminal.
- Mission priority is mapped into the delegation queue (migration 9). The queue
  claims higher-priority work first and uses deadline as a tie-breaker.
- Per-task timeout, cancellation and bounded retry.
- Recurring schedules with idempotent slot keys.
- Reconciliation of delegation task state into mission steps.
- Checkpoints at start, reconciliation and cancellation.
- Emergency pause/resume. Pause stops queue processing and the task worker.
- Owner cancellation cancels the delegation tree and remaining mission steps.
- SSE stream for live mission snapshots and persisted events.

Failure behavior is explicit. A failed engineering test is retried within the
task retry limit, then the mission becomes `failed` with a real error code, a
checkpoint, and an `owner_action_required` report. The owner can compile a
corrected recovery mission. There is no silent success and no fabricated step
completion.

### Fast execution

- Parallel workers run independent tasks concurrently.
- Context is retrieved once per mission and reused through the plan snapshot and
  per-step context selections.
- Mission and task idempotency keys prevent duplicate work on retries.
- The runtime is asynchronous and does not block the HTTP request path.
- Worker heartbeats, queue metrics, provider health and usage are persisted.
- Priority and deadline ordering reduce latency for urgent owner work.
- There is no cross-request model-response cache. Duplicate suppression is
  idempotency-based, not a semantic cache.

## 5. Context and memory

Scopes: owner, company, business, project, conversation, mission, task, research,
agent, decision and lesson.

- Owner can write every scope, including restricted.
- Agents may write only project, mission, task, research, agent and lesson scopes.
- Non-owner writes require an explicit `project_id`.
- Restricted context is owner-only.
- Secret-like content is rejected at write and update time.
- Retrieval filters expired entries, enforces project isolation, excludes
  restricted context from agents, scores lexical overlap with title, tags and
  content, applies recency and scope weights, and enforces item and character
  budgets.
- Context selections are recorded in the mission plan and step records.

Current retrieval is lexical, not vector-based. This is documented as a
limitation, not presented as semantic search.

## 6. Provider-independent intelligence

Routing order:

1. Local model registry, when the request does not force an external provider.
2. Owner-registered external providers, only if enabled, healthy, capability
   verified and context length verified.
3. No paid API fallback. `paid_api_fallback_used` is always `false`.

External provider registration:

- Owner-only.
- Endpoint must pass the controlled-endpoint guard. Paid hosts are rejected.
- Credentials are referenced by secret name only. Raw credentials are rejected.
- Health checks and model verification are explicit.
- Verification marks only `chat` and `text_generation` after a real inference.
- Remote invocation requires an owner approval. Policy denial returns
  `approval_required`, not a hidden retry.

Local inference supports fallback across local models and records per-model usage.

## 7. Tool selection and execution

- Every tool is registered with input/output schema references, permission scope,
  risk level and enabled state.
- The selector rejects unknown agents, disallowed actions, unregistered tools and
  disabled tools.
- Tool schemas are verified on disk by `ToolSelector.verifyAll()`.
- Engineering work executes in the isolated container sandbox and must return
  real test evidence: `executed: true`, numeric `exit_code: 0`, and at least one
  test run.
- Research, design, content, analytics and security outputs are host-generated
  bounded artifacts. They state when evidence is missing. They do not claim an
  external integration ran.
- Content publication never auto-publishes. Approval marks a package for manual
  release only.
- QA records independent findings for engineering test evidence, security
  verdicts, content deliverables, research evidence gaps, unauthorized research
  collection, design specifications, accessibility, and acceptance criteria.
  The creating agent is never the only reviewer.

## 8. Owner API

All routes require an authenticated owner session. Mutations also require
`X-TEJAURA-CSRF: 1`.

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/missions/compile` | Compile an instruction into a mission |
| POST | `/api/missions/trigger` | Compile from an event, optionally auto-start |
| GET | `/api/missions` | List owner missions |
| GET | `/api/missions/:id` | Mission detail, steps, events, checkpoints, tasks, report |
| GET | `/api/missions/:id/events` | Poll events after an event ID |
| GET | `/api/missions/:id/events/stream` | SSE snapshot, events and terminal event |
| POST | `/api/missions/:id/start` | Start with optional expected version |
| POST | `/api/missions/:id/correct` | Correct a pre-execution mission |
| POST | `/api/missions/:id/cancel` | Cancel mission and delegation tree |
| GET | `/api/missions/schedules` | List recurring schedules |
| POST | `/api/missions/schedules/:id/toggle` | Enable or disable a schedule |
| GET | `/api/missions/metrics` | Mission, queue and provider metrics |
| GET/POST/PATCH | `/api/context` | List, write and update context |
| GET | `/api/context/retrieve` | Retrieve relevant context |
| GET | `/api/tools` | List tools and verification |
| GET/POST | `/api/providers` | List or register providers |
| POST | `/api/providers/route` | Preview a routing decision |
| POST | `/api/providers/:id/health-check` | Check provider health |
| POST | `/api/providers/:id/verify` | Verify a model capability |
| POST | `/api/providers/:id/toggle` | Enable or disable a provider |
| POST | `/api/providers/invoke` | Invoke with routing and optional approval |
| GET | `/api/runtime/status` | Runtime status |
| POST | `/api/runtime/pause` | Emergency pause |
| POST | `/api/runtime/resume` | Resume |
| POST | `/api/runtime/tick` | Run one deterministic tick |

Detailed request and response fields are in `docs/M2_API_CONTRACTS.md`.

## 9. Verification evidence

Commands run in this workspace:

```bash
npx tsc --noEmit
npm test
npm run build
npm run bench:m2
```

Results:

- Typecheck: pass.
- Full test suite: **166 tests, 166 pass, 0 fail, 0 skipped**.
- M2 engine suite: **11 tests, 11 pass**, including:
  - research mission with tools, dependencies, permissions, QA and idempotency;
  - clarification and linked correction;
  - context isolation, sensitivity and secret rejection;
  - unauthorized tool selection rejection;
  - autonomous research mission through delegation, QA and consolidation;
  - recurring schedule triggering;
  - priority, deadline, budget and workspace input propagation;
  - **website improvement mission with design, real Docker sandbox engineering
    and QA**;
  - **failed engineering retry and corrected recovery mission**;
  - pause, resume, cancellation and checkpoint recovery;
  - mission-priority queue ordering.
- M2 API suite: **5 tests, 5 pass**, including the SSE stream.
- M2 provider suite: **3 tests, 3 pass**, including local fallback, owner
  provider registration, remote approval and unhealthy/unverified rejection.
- Production build: pass.
- Benchmark (`npm run bench:m2`, 30 research missions, 4 workers):

```json
{
  "missions": 30,
  "compile": { "total_ms": 38, "average_ms": 1.27, "p50_ms": 0.93, "p95_ms": 2.2 },
  "execution": {
    "total_ms": 3071,
    "ticks": 7,
    "missions_per_second": 9.77,
    "average_mission_ms": 102,
    "completed": 30,
    "failed": 0,
    "steps": 90
  }
}
```

The benchmark measures the deterministic host path, not model inference or
container startup.

## 10. Scenario coverage

| Scenario | Coverage |
|---|---|
| A. Simple research mission | Engine test compiles and completes research → analytics → QA |
| B. Website improvement | Engine test compiles design → engineering → QA and runs real Docker tests |
| C. Recurring operations | Engine and API tests trigger a daily schedule and complete the mission |
| D. Provider failure | Provider test falls back from a failed local model to a healthy local model |
| E. Agent failure | Engine test exhausts engineering retries, reports failure, then completes a corrected recovery mission |

## 11. Honest limitations

1. The runtime is an in-process server loop, not a separate operating-system
   service. It survives browser closure but not a server process crash. Missions,
   events and checkpoints persist, and the next runtime reconciles active
   missions.
2. Mission SSE streams persisted mission events and snapshots. It does not stream
   token-by-token model output.
3. Context retrieval is lexical scoring, not embeddings or a vector database.
4. Automatic recovery retries the same task. It does not reassign a failed task to
   a different agent. The owner can compile a corrected mission.
5. Mission priority is enforced when the delegation queue claims work. A deadline
   orders tasks at the same priority but does not preempt running work.
6. External providers are supported for chat/text after explicit owner approval.
   Tool calling, vision and structured-output capabilities are not claimed unless
   separately verified.
7. Research uses owner- or upstream-supplied sources only. There is no autonomous
   web collection.
8. Monetary budget is fixed at zero because paid third-party AI APIs are disabled.
   There is no paid fallback path to budget.
9. No UI was added in M2. The APIs and SSE contract are ready for a future UI.
10. Container image tags are not digest-pinned and there is no workspace disk quota.
   These are pre-existing platform limitations.
11. No real GPU inference test was run in this environment.

## 12. Changed files

Core:

- `control-plane/missions/mission-types.ts`
- `control-plane/missions/mission-compiler.ts`
- `control-plane/missions/ceo-orchestrator.ts`
- `control-plane/missions/mission-runtime.ts`
- `control-plane/missions/mission-store.ts`
- `control-plane/missions/sqlite-mission-store.ts`
- `control-plane/context/context-service.ts`
- `control-plane/context/context-types.ts`
- `intelligence/providers/m2/provider-intelligence.ts`
- `intelligence/providers/m2/provider-types.ts`
- `agents/tool-selector.ts`
- `agents/delegation-engine.ts`
- `agents/delegation-store.ts`
- `agents/delegation-types.ts`
- `control-plane/db/migrations.ts` (migration 9 adds delegation priority/deadline)
- `control-plane/server/m2-routes.ts`
- `control-plane/server/create-control-plane-app.ts`

Tests and measurement:

- `control-plane/tests/m2-mission-engine.test.ts`
- `control-plane/tests/m2-mission-api.test.ts`
- `intelligence/tests/m2-provider-intelligence.test.ts`
- `control-plane/tests/m1-migrations.test.ts`
- `scripts/m2-benchmark.ts`

Docs:

- `docs/M2_INTELLIGENCE_ENGINE_REPORT.md`
- `docs/M2_API_CONTRACTS.md`
- `AGENTS.md`

## 13. Owner review checklist

- Confirm the mission lifecycle and approval boundaries.
- Confirm the local-first provider policy and paid-host rejection.
- Confirm the workspace file and test-command input model.
- Confirm the SSE event contract before UI work.
- Decide whether M2 is approved before M3 starts.
