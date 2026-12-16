# TEJAURA Foundation — Phase A Audit, Architecture Map and Dependency Map

**Status:** Phase A complete. Audit and dependency map only. No Phase B–H runtime code was added.
**Audit date:** 2026-11-22
**Repository:** `riteshpoddarsince2009-netizen/Tejaura-ecosystem-`
**Branch audited:** `control-panel-prototype`
**Local HEAD:** `bd35587` (`feat: complete phase 1 owner experience prototype`)
**PR #5:** open, base `main`, unmerged. Not merged, not deployed, not published.
**Baseline main:** `295a0d3`; merge base `fbced14`; local branch is 19 commits ahead of `main`.

---

## 1. Executive summary

The repository already contains a credible, tested governance and execution kernel. It is
not an empty foundation, and Phase B should extend it rather than replace it.

What is genuinely working today:

- Owner authentication, secure sessions, MFA/passkey modules, recovery, rate limiting.
- Default-deny RBAC and a closed policy action catalog with 38 actions.
- Owner-bound, single-use approvals with scope, environment, expiry, and non-self-approval.
- Append-only local JSONL audit with redaction and directory confinement.
- AES-256-GCM Secret Vault with agent/frontend denial and metadata-only listing.
- SQLite WAL persistence, additive migrations 1–4, prepared statements.
- Priority task orchestrator with leases, idempotency, retries, cancellation, recovery,
  interval schedules, and bounded concurrency.
- Persistent agent-execution jobs and structured logs with crash recovery.
- Real Docker container sandbox adapter with non-root execution, read-only rootfs, dropped
  capabilities, `no-new-privileges`, `--network=none`, PID/memory/CPU limits.
- Ten deterministic department agents with a persistent delegation DAG, dependencies,
  retries, cancellation, watchdog alerts, owner approval routing, and consolidation.
- Local model registry, hardware fit checks, model lifecycle, circuit breaker, and a
  provider-independent local router with no paid API fallback.
- AirLLM worker protocol with authenticated health/load/infer/unload/cancel.
- Mobile-first production control plane UI and a separate local Forge prototype.

What is not built yet:

- Mission Compiler, CEO strategy orchestration beyond the deterministic planner, context and
  memory manager, evidence/truth engine, tool gateway, agent/tool/capability registry,
  capability acquisition pipeline, self-improvement engine, independent benchmark harness,
  emergency stop, budget authority, durable event bus/outbox, artifact store, browser worker,
  external integration connectors, product operations runtime, and a real
  implementation-connected visual construction engine.

The main risk is not missing UI. It is **sequence risk**: the repository has strong
governance but only a partial durable runtime, no event/outbox layer, no general capability
registry, and six unresolved HIGH contract findings (H1–H6). Phase B must close the runtime
substrate before Phase C–H can safely depend on it.

**Recommendation:** approve Phase A as the baseline, keep PR #5 as a design/documentation
PR, and enter Phase B only after the Phase A entry gates in §10 are accepted.

---

## 2. Scope, method and limitations

### 2.1 Inspected

- Repository tree, package scripts, Vite entries, CI workflow, lockfiles.
- `contracts/`, `core/`, `intelligence/`, `control-plane/`, `execution/`, `agents/`,
  `workers/airllm/`, `src/`, `tests/e2e/`.
- Existing architecture, security, stage, Forge, product-operations, AI-connections,
  continuous-operations, and audit documents.
- Local git history, branch diff against `main`, and PR #5 branch state.
- Baseline test suite, Python worker tests, production build, and dependency audit.

### 2.2 Not performed

- No merge, deploy, production change, public publishing, or credential operation.
- No live GitHub API read of PR #5: the available token returned `401 Bad credentials` and
  `gh` is unauthenticated. PR #5 state is taken from the owner-provided context, local git
  history, and prior recorded evidence.
- No physical GPU or real AirLLM inference. No model weights are present.
- No Docker execution: the daemon socket is unavailable in this environment. Eight
  Docker-dependent tests were skipped.
- No penetration test or exploit attempt. Security findings are code and contract review
  findings plus existing test evidence.
- No manual Android/HTTPS reverse-proxy QA.

### 2.3 Baseline evidence

| Check | Result |
|---|---|
| `npm run test:qa` | pass |
| Typecheck (`tsc --noEmit`) | pass |
| Unit suite | 130 tests, 122 pass, 8 skipped, 0 fail |
| Production build | pass |
| Playwright production preview | 107 pass |
| Python AirLLM worker tests | 2 pass |
| Docker-dependent tests | 8 skipped; Docker daemon unavailable |
| `npm audit --omit=dev` | 1 critical (`cross-spawn` via `argon2 -> cross-env`) |
| CI workflow | `.github/workflows/phase-2-3-qa.yml` exists |
| Lockfiles | both `package-lock.json` and `bun.lock` exist |

The 8 skipped tests are the real container/delegation integration tests. They are not proof
of failure; they are unexecuted in this environment. The Stage 4.6.1 audit records prior
real-Docker success on a host where Docker was available.

---

## 3. Current architecture map

### 3.1 Runtime topology that exists today

```mermaid
flowchart TB
  B[Owner browser] -->|HttpOnly cookie + X-TEJAURA-CSRF| API[Express control plane]
  API --> AUTH[Auth / sessions / MFA / rate limit]
  API --> RBAC[RBAC]
  API --> POLICY[Policy evaluator]
  API --> APPROVAL[Approval service]
  API --> AUDIT[Audit logger]
  API --> SECRETS[Secret Vault]
  API --> ORCH[Task orchestrator]
  API --> MGMT[Management service]
  API --> DELEG[Delegation engine]
  API --> EXEC[Agent execution engine]
  ORCH --> DB[(SQLite WAL migrations 1-4)]
  MGMT --> DB
  DELEG --> DB
  EXEC --> DB
  ORCH --> ROUTER[Local model router]
  ROUTER --> WORKER[AirLLM worker]
  DELEG --> SANDBOX[Container sandbox]
  DELEG -. optional .-> WORKER
  AUTH --> ID[Encrypted identity store]
  SECRETS --> VAULT[Encrypted vault file]
```

This is a **modular monolith**: one Node/TypeScript process, one SQLite database, local
encrypted identity/vault files, optional model workers, and a Docker sandbox. There is no
message broker, outbox, separate worker service, or external API gateway.

### 3.2 Layer responsibilities

| Layer | Existing modules | Status |
|---|---|---|
| Contracts | `contracts/schemas`, `contracts/types`, `contracts/validation` | Verified |
| Governance | `core/policy`, `core/approvals`, `core/audit`, `core/rbac` | Verified |
| Identity and secrets | `core/auth`, `core/security`, `core/secrets` | Verified |
| Persistence | `control-plane/db` (SQLite WAL, migrations 1–4) | Verified |
| Orchestration | `control-plane/orchestrator` (leases, retries, schedules, recovery) | Verified |
| API | `control-plane/server` (78 routes) | Verified |
| Management | `control-plane/management` (agents/models/workers/projects/backups/logs) | Verified |
| Execution | `execution/` (jobs, logs, policy, mock and container adapters) | Verified; Docker unexecuted here |
| Delegation | `agents/` (10 deterministic agents, DAG, watchdog, consolidation) | Verified; deterministic |
| Intelligence | `intelligence/` (registry, hardware, lifecycle, router, local runtimes) | Verified against stubs/mocks |
| AirLLM worker | `workers/airllm/` | Protocol verified; GPU unverified |
| Production UI | `src/App.tsx`, `src/components/` | Verified render smoke; manual device QA pending |
| Forge prototype | `src/forge/` | Local sample data only |
| Prototype | `src/prototype/` | Local sample data only |

### 3.3 Existing production UI surfaces

`src/App.tsx` exposes: Overview, Task Center, Approval Inbox, Schedules, Agents, AI Workforce,
Projects & Sites, Models & Workers, Policy Inspector, Audit Center, Profile & Security, and
System Admin. Mobile primary tabs are Overview, Tasks, Approvals, Runtimes, and Security.

The Forge app (`/forge-app.html`) is a separate local visual prototype. It is not connected
to the control-plane API. `contracts/tests/phase-2-5a-ui-boundary.test.ts` enforces that
`src/forge` does not use `fetch`, XHR, `EventSource`, WebSocket, or `/api/` calls.

---

## 4. Component status against the target foundation

Status meanings: **VERIFIED** = implemented and covered by executed tests; **PARTIAL** =
real code exists but the target contract or breadth is incomplete; **MISSING** = no
implementation; **DESIGN ONLY** = documents/UI exist without backend behavior.

| Target component | Current reality | Status | Evidence / gap |
|---|---|---|---|
| Owner auth and sessions | Argon2id, secure cookies, idle/absolute expiry, revocation, rate limit | VERIFIED | `core/auth`, `core/security`, Stage 4.5 tests |
| MFA / passkeys | TOTP and WebAuthn verification modules | VERIFIED (module) | Browser ceremony UI still not wired |
| RBAC | Four roles, default deny, agent privilege blocks | VERIFIED | `core/rbac`, tests |
| Policy evaluator | Closed 38-action catalog, L0–L4, fail-closed, audit | VERIFIED | `core/policy`, tests |
| Approvals | Owner-bound, single-use, scope/environment/expiry | VERIFIED | `core/approvals`, tests |
| Approval version/subject/decision reason | No version, subject fields, or independent decision reason | PARTIAL | H3/H4; migration 7 is design only |
| Audit | Append-only JSONL, redaction, path confinement | VERIFIED (local) | No hash chain/WORM/remote anchor |
| Secret Vault | AES-256-GCM, metadata-only listing, agent/frontend denial | VERIFIED | `core/secrets`, tests |
| SQLite persistence | WAL, foreign keys, additive migrations 1–4 | VERIFIED | `control-plane/db` |
| Task orchestrator | Priority queue, leases, idempotency, retries, cancellation, recovery | VERIFIED | `control-plane/orchestrator` |
| Schedules | Interval-only, owner-created, per-slot idempotency | PARTIAL | No cron/timezone/product scope/missed-run policy |
| Agent execution jobs | Durable jobs/logs, retry, recovery, redaction | VERIFIED | `execution/agent-execution-engine.ts` |
| Container sandbox | Real Docker controls, network none, fail closed | VERIFIED on prior Docker host | Docker unavailable here; image tag not digest-pinned |
| Delegation DAG | 10 agents, dependencies, retries, cancel, watchdog, consolidation | VERIFIED | `agents/delegation-engine.ts` |
| General agent reasoning | Deterministic handlers; optional model worker not on decision path | PARTIAL | `model_assisted: false` by default |
| Model router | Local-only, capability/context/hardware/queue, no paid fallback | PARTIAL | No category/cost/budget/evaluation records |
| Model registry | Local model registry, managed model CRUD, disk verify | PARTIAL | Registry is empty; no verified model present |
| AirLLM worker | Auth, health, load, infer, unload, cancel | VERIFIED contract | GPU inference unverified |
| Mission Compiler | No compiler; objective string enters deterministic planner | MISSING | No schema, ambiguity gate, scope hash, acceptance compiler |
| CEO orchestrator | Deterministic `planObjective` and consolidation | PARTIAL | Not a general strategy orchestrator |
| Context / memory manager | Task events and delegation project context only | MISSING | No owner/project/decision/evidence/performance memory |
| Agent registry / factory | Static 10 definitions + managed-agent CRUD | PARTIAL | No passport, version, signature, dynamic activation |
| Tool registry / gateway | Static tool specs; sandbox policy only | PARTIAL | No general broker, grants, credential injection, external adapters |
| Capability registry | No unified capability catalog | MISSING | No passport, compatibility matrix, acquisition states |
| Capability acquisition pipeline | No pipeline | MISSING | No discover → verify → license → dependency → security → test → install → approve → enable |
| Self-improvement engine | Watchdog alerts and failure recovery only | MISSING | No experiment, benchmark, independent review, rollback loop |
| Evidence / truth engine | Task outputs and audit only | MISSING | No sources, claims, truth classes, contradictions |
| Independent QA / benchmark | Deterministic QA/security handlers | PARTIAL | No separate reviewer instance, rubric, benchmark harness |
| Live visual construction | Local React preview with deterministic presets | DESIGN ONLY | Not connected to real implementation or build |
| Product operations runtime | Managed projects, tasks, schedules, alerts | PARTIAL | No product registry extension, team registry, incidents, monitoring, growth |
| Integration framework | Secret Vault and local OpenAI-compatible adapter | PARTIAL | No GitHub/hosting/DB/storage/email/social/analytics/support connectors |
| Emergency stop | None | MISSING | No durable independent stop path |
| Budget authority | None | MISSING | No reservations, spend limits, cost accounting |
| Durable event bus / outbox | None | MISSING | Direct DB/audit writes; no reliable domain event publication |
| Artifact store | Local state only | MISSING | No content-addressed artifact/diff/report store |
| Browser worker | None | MISSING | No isolated browser or egress proxy |
| Multi-owner isolation | Single-owner assumption | MISSING | No owner scoping in project/task queries |
| CI / supply chain | CI exists; two lockfiles; critical audit finding | PARTIAL | Need one package manager, lockfile, SCA, digest pin |

---

## 5. Security and governance audit

### 5.1 Verified controls

- **Owner sovereignty:** `L4` is owner-exclusive; agents cannot hold `L4`, grant permissions,
  approve their own actions, or modify governance.
- **Default deny:** unknown actions, missing identity, missing scope, wildcard scopes,
  invalid environment, expired/reused approvals, and audit failure deny.
- **Approval binding:** approvals bind task, action, resource, environment, scope, reviewer,
  and single-use consumption.
- **Secret isolation:** agents and frontend callers are denied secret access; only metadata is
  listed; values are never returned to the browser.
- **Transport:** secure cookies, HTTPS enforcement in production, CSRF header on mutations,
  Origin/Referer checks, 64KB JSON cap, rate limiting.
- **Execution:** production rejects the mock sandbox; container isolation is real when Docker
  is available; empty test runs are rejected as insufficient evidence.
- **Delegation:** self-delegation, unknown actions, privilege-field injection, depth/child
  overflow, and missing approvals fail closed.
- **Honesty:** model output is tagged `untrusted_model_output`; failed QA/security verdicts
  are carried into consolidation rather than rolled up as clean.

### 5.2 Security gaps that Phase B–H must not ignore

| Gap | Impact | Required action |
|---|---|---|
| No emergency stop | Cannot halt scheduling/tools/models independently of the agent loop | Add durable owner-only stop state checked by scheduler, tool gateway, router, and workers |
| No budget authority | Cannot enforce spend/compute ceilings or reservations | Add owner-set budget policy, reservations, actuals, deny-at-limit |
| No step-up MFA for L4 | Sensitive owner actions rely on session only | Define and schedule step-up MFA before production use |
| Audit is local JSONL | Host root can alter; no cryptographic proof | Add hash chain/WORM/remote anchor or explicitly gate production |
| SQLite content plaintext | Project/task/conversation content at rest is readable | Decide field-level encryption or shorter retention before real owner data |
| Single-owner queries | No owner scoping in project/task reads | Add owner scoping before multi-owner or shared hosting |
| Docker is root-equivalent | Host compromise via daemon/socket | Rootless/user namespace, seccomp, digest pin, disk quota |
| No HSTS/CSP/Permissions-Policy | Reverse proxy must add headers | Define deployment headers and test at edge |
| CSRF origin/referer incomplete per Phase 2.4 review | Some cross-origin paths may be weaker than intended | Close before new write routes |
| No outbox/event bus | Event loss and inconsistent side effects | Add durable outbox and idempotent consumers |
| Duplicate lockfiles / critical audit | Supply-chain reproducibility gap | Choose npm or Bun; fix `cross-spawn`; run SCA in CI |
| CI does not run on feature pushes | PR branch can drift without CI | Trigger on `control-panel-prototype` or require PR checks |

### 5.3 H1–H6 — unresolved HIGH findings

All six remain **OPEN**. No row may be marked closed without code and tests.

| ID | Finding | Current code reality | Blocks | Required remediation gate |
|---|---|---|---|---|
| H1 | `GET /messages/:id/stream` starts inference but is described as read-only | No conversation/message routes exist; defect is in planned Phase 2.4 contract | Chat streaming, duplicate inference, CSRF correctness | POST creates message + job; GET only attaches/replays; two attaches = one generation; `409` on idle |
| H2 | Assistant-message persistence contradicts pending placeholder | No conversation/message persistence exists | Exactly-once terminal message lifecycle | Pending assistant row before `stream_url`; conditional terminal update; crash recovery test |
| H3 | `version`, `subject_type`, `subject_id` not wired into records/SQL | Approvals have no version/subject; projects/agents/models have no version columns; migration 7 is design only | Versioned approvals, projects, agents, models, ETags | Add fields, persist/hydrate, migration test, stale `If-Match` returns `409` |
| H4 | `decision_reason` has no storage; decision overwrites request reason | Approvals table has one `reason`; `decideApproval` overwrites it | Approval history, audit rationale, publishing/connection approvals | Separate request reason and decision reason; both survive reload; migration backfills null |
| H5 | Client cannot send `If-Match`/`Idempotency-Key` or read `ETag` | `src/api/client.ts` accepts only method/body; discards headers | All retry-safe/versioned UI mutations | Add options and response metadata; header round-trip tests; 409 surface |
| H6 | Migration 6 is orphaned from rollout | Current migrations stop at 4; migration 6 is design only | Idempotent create/apply/publish routes | Assign migration 6 to M2 before message send; migration 5→6 order test; replay stored response |

**Important distinction:** H1, H2, and H6 are defects in the planned Phase 2.4 conversation
backend, which does not exist in the current runtime. H3, H4, and H5 are partly applicable to
the current approval/client code but still depend on planned migrations 6/7. They cannot be
closed by documentation alone.

---

## 6. PR #5 assessment

| Fact | Value |
|---|---|
| PR | #5, base `main`, open, unmerged |
| Head branch | `control-panel-prototype` |
| Local HEAD | `bd35587` |
| Base main | `295a0d3` |
| Merge base | `fbced14` |
| Commits ahead of main | 19 |
| Diff scope | 256 files, +58,658 / −59 |
| Live GitHub API | `401 Bad credentials`; PR state not re-read live |
| Merge/deploy | Not performed |

The PR mixes several things: Stage 4.6 foundation code, Phase 2.3 QA, Phase 2.4 design
documents, Phase 2.5A Forge prototype, AI Connections design, Product Operations design,
Continuous Operations design, and the Phase 1 owner-experience prototype. That is too broad
for a single review. Keep it as a design/documentation PR and do not treat it as production
approval. A later integration PR should be narrow and test-backed.

---

## 7. Dependency map for Phase B–H

### 7.1 Hard dependency graph

```mermaid
flowchart LR
  A[Phase A<br/>Audit and baseline] --> G0[Governance fixes<br/>H1-H6, stop, budget, supply chain]
  G0 --> B[Phase B<br/>Core runtime]
  B --> C[Phase C<br/>Intelligence]
  B --> D[Phase D<br/>Capability infrastructure]
  C --> D
  D --> E[Phase E<br/>Self-improvement]
  D --> F[Phase F<br/>Live construction]
  C --> F
  B --> F
  F --> G[Phase G<br/>Business operations]
  D --> G
  H[Phase H<br/>Integration expansion] --> G
  E --> G
  G --> H2[Production hardening<br/>and owner acceptance]
```

### 7.2 Why this order

1. **B before C:** Mission compilation and CEO orchestration need durable task state,
   checkpointing, event publication, cancellation, and a stop path. Without B, C would
   create plans that cannot be reliably executed or halted.
2. **C before D:** The capability registry must be driven by mission requirements and
   capability matching, not by a static list. The Mission Compiler defines what is needed.
3. **D before E/F/G:** Self-improvement, live construction, and business operations all
   depend on a versioned capability/tool registry and scoped execution.
4. **F before G:** Business operations need a real product/build/release path; the current
   Forge preview is not implementation-connected.
5. **H is incremental:** Integrations should be added one category at a time after the tool
   gateway, egress policy, credential injection, and approval grants exist. Do not download
   or install everything at once.

### 7.3 Phase-by-phase scope and entry gates

#### Phase B — Core Runtime

**Objective:** Turn the current partial orchestrator into a durable, resumable, event-driven
execution substrate for both interactive and background work.

**Existing foundation to reuse:** `TaskOrchestrator`, `AgentExecutionEngine`,
`DelegationEngine`, SQLite migrations 1–4, lease recovery, cancellation, retries,
`execution_alerts`.

**Required additions:**

- Durable outbox/event table and idempotent consumers.
- Checkpoint/resume records for long-running tasks and agent loops.
- Separate worker process or supervised worker mode; do not run all work in the API process.
- Durable cross-process resource leases for model slots, sandbox slots, and worker capacity.
- Interactive-vs-background priority policy with anti-starvation.
- Event-triggered execution in addition to interval schedules.
- Owner-only durable emergency stop checked by scheduler, tool gateway, router, and workers.
- Budget reservation hooks (or defer to a governance sub-phase, but define the interface).
- Explicit host-stopped semantics: never claim continuous execution when the host is down.

**Entry gate:** Phase A accepted; H3/H4/H5 remediation sequencing approved; supply-chain
critical fixed or explicitly risk-accepted; owner accepts single-host SQLite or chooses
PostgreSQL.

**Exit gate:** two-worker crash/recovery test, outbox replay test, stop-during-running test,
checkpoint resume test, no lost audit event, no duplicate external effect without
idempotency.

#### Phase C — Intelligence

**Objective:** Convert owner objectives into structured, owner-approved missions and route
model work by capability, not by a hard-coded vendor.

**Required additions:**

- Mission Compiler with objective, requirements, constraints, dependencies, capabilities,
  acceptance criteria, approval requirements, ambiguity gate, and scope hash.
- CEO/Strategy Orchestrator that coordinates departments, projects, budgets, and approvals.
- Model Router extensions: reasoning, coding, vision, tool calling, structured output,
  context, latency, availability, resource needs, cost, owner preference, evaluation records.
- Context and Memory Manager: owner preferences, company strategy, project knowledge, task
  context, research/evidence, decisions, operational history, agent performance, with
  project isolation and access control.
- Memory retrieval (SQLite FTS5 first; PostgreSQL/pgvector only at defined trigger).
- Mission lifecycle states: DRAFT → CLARIFYING → REVIEW → APPROVED → PLANNING → EXECUTING →
  VERIFYING → OWNER_REVIEW → RELEASED/REWORK/FAILED/CANCELLED.

**Entry gate:** Phase B exit gate; H3/H4/H5 closed for approval/version/transport; H1/H2/H6
closed or explicitly excluded from the first C slice.

**Exit gate:** natural-language objective produces a schema-valid mission draft; no execution
before owner scope approval; ambiguous objective returns clarification; model routing records
capability, rejection reasons, latency, and no paid fallback.

#### Phase D — Capability Infrastructure

**Objective:** Replace static agents/tools with a versioned, verifiable capability registry
and a safe acquisition pipeline.

**Required additions:**

- Agent Registry with passports: name, category, purpose, capabilities, I/O contracts,
  supported models/providers, dependencies, permissions, resources, version, compatibility,
  health, test status, execution limits.
- Tool Registry and Tool Gateway with per-tool grants, schema validation, credential
  injection, egress policy, and audit.
- Capability Registry with acquisition states: available, missing, recommended, downloaded,
  installed, tested, enabled, operational, blocked.
- Staged pipeline: DISCOVER → VERIFY SOURCE → INSPECT LICENSE → CHECK DEPENDENCIES →
  SECURITY REVIEW → COMPATIBILITY TEST → ISOLATED INSTALLATION → FUNCTIONAL TEST →
  PERMISSION REVIEW → OWNER APPROVAL → ENABLE.
- Dynamic agent factory/activation; do not grant ambient authority.
- Capability coverage for the 23 requested categories; start with the most useful
  foundational capabilities.

**Entry gate:** Phase C mission compiler can express required capabilities; Phase B can run
isolated installation/tests; owner approves the acquisition policy and license rules.

**Exit gate:** a capability cannot be marked operational because it was downloaded; installed
≠ tested ≠ enabled; each state has evidence; no agent can self-enable or expand its passport.

#### Phase E — Self-Improvement

**Objective:** Detect failures and performance degradation, diagnose, experiment safely,
verify independently, apply permitted corrections, and roll back.

**Required additions:**

- Failure taxonomy and detection from task events, logs, watchdog, benchmarks.
- Evidence collection and probable-cause analysis.
- Correction generation and alternative evaluation.
- Isolated experiment workspaces and benchmark harness.
- Independent reviewer identity and rubric; no self-review.
- Apply only within permission; production code/governance/credentials/infrastructure
  remain owner-gated.
- Durable experiment records, ADRs, rollback, post-apply monitoring.
- Anti-reward-hacking and anti-self-dealing controls.

**Entry gate:** Phase D registry and evidence/benchmark interfaces; Phase B isolation and
rollback; owner approves what may be changed at L2.

**Exit gate:** failed experiment is never concealed; independent review is recorded; rollback
is tested; no self-approval; no governance/credential/infrastructure self-modification.

#### Phase F — Live Construction

**Objective:** Build an implementation-connected visual construction system, not a fake
progress animation or source-only display.

**Current reality:** `src/forge` has a real rendered React preview with local design presets
and natural-language local edits. It is **not** connected to a build pipeline, repository,
component tree, or deployment. It must not be described as implementation-connected.

**Required additions:**

- Project/repository workspace binding.
- Real build/dev server or preview runtime.
- Component/section change detection and live preview updates.
- Responsive desktop/mobile previews.
- Natural-language design corrections mapped to real code/design changes.
- Version history, diff, restore, and rollback.
- Independent visual/functional QA and accessibility checks.
- Owner-visible evidence of what changed.

**Entry gate:** Phase B isolation, Phase C mission/design planning, Phase D design/engineering
capabilities, artifact store, and a real workspace binding.

**Exit gate:** owner sees actual product changes; preview updates from real implementation;
versions restore; visual/functional QA evidence; no fake progress claims.

#### Phase G — Business Operations

**Objective:** Operate multiple websites, products, and businesses with project-scoped teams,
memory, schedules, monitoring, maintenance, incidents, SEO, content, support, email, releases,
and growth.

**Required additions:**

- Product registry extension over `managed_projects`; team registry over managed agents.
- Product-scoped task/schedule/memory/permission runtime.
- Monitoring connectors and health signals; "not connected" instead of invented metrics.
- Incident lifecycle with evidence and owner escalation.
- Content/SEO/social/email/support workflows with approval-gated publishing.
- Release history, rollback, and environment isolation.
- Central Operations Control with portfolio reporting.
- Business reporting from measured data, not fabricated results.

**Entry gate:** Phase B runtime, C mission/context, D capabilities, F build/release path,
H connectors for the first pilot; owner selects the first products and allowed unattended L2
operations.

**Exit gate:** real integration evidence, no fabricated metrics, project isolation, owner
gates for publishing/deploy/payments, incident evidence, and rollback.

#### Phase H — Integration Expansion

**Objective:** Add integrations one category at a time through authorized, verified methods.

**Required additions:**

- Integration registry and capability discovery metadata.
- OAuth/API-key connection lifecycle using the existing Secret Vault.
- Credential injection only at the tool gateway; never in frontend, logs, repo, or chat.
- Egress allowlists and browser worker; no unrestricted host network.
- GitHub, hosting, databases, storage, research, model providers, dev environments, design
  tools, image/video, email, social, analytics, automation, docs, and support connectors.
- Per-connector health, rate limits, scopes, revocation, and audit.

**Entry gate:** Phase D tool gateway and grants; Phase B egress/stop; owner approves each
connector category and write scope.

**Exit gate:** connector cannot exceed granted scopes; secrets never leave the server;
revocation works; health and failures are visible; no external publish/payment without L4.

---

## 8. Existing systems to preserve

1. `core/policy` fail-closed behavior and closed catalog.
2. `core/approvals` owner-bound, single-use semantics.
3. `core/audit` redaction and audit-failure denial.
4. `core/auth` cookie/CSRF/session behavior.
5. `core/secrets` separation and no-secret-to-agent rule.
6. `execution/` container isolation and test-evidence validation.
7. `agents/` delegation validation, cancellation, recovery, and consolidation.
8. `control-plane/` SQLite migrations, prepared statements, API limits.
9. `src/` production control-plane UI and no-fake-data boundary.
10. Existing tests and audit regressions.

Do not replace these with a new framework. Extend them.

---

## 9. Risks and blockers

| Risk | Severity | Current state | Mitigation |
|---|---|---|---|
| H1–H6 unresolved | High | OPEN | Close under remediation plan before dependent routes |
| No durable event/outbox | High | MISSING | Phase B first deliverable |
| No emergency stop | High | MISSING | Phase B owner-only stop path |
| No budget authority | High | MISSING | Phase B/C governance slice |
| Docker unavailable here | High (verification) | 8 tests skipped | Run on Docker host; record evidence |
| GPU AirLLM unverified | High | BLOCKED | Owner hardware acceptance test |
| Critical `cross-spawn` advisory | High (supply chain) | 1 critical | Upgrade argon2/cross-env or override; run SCA |
| Two lockfiles | Medium | npm + Bun | Choose one; align CI |
| Audit local only | Medium | JSONL | Hash chain/WORM or production gate |
| Plaintext SQLite | Medium | No encryption | Decide encryption/retention before real owner data |
| Single-owner assumption | Medium | No owner scoping | Add owner scoping before shared hosting |
| Docker root-equivalent | Medium | Host daemon | Rootless, seccomp, digest pin, disk quota |
| PR #5 too broad | Medium | 256 files | Keep as design/docs; split implementation PRs |
| No CI on feature pushes | Medium | Workflow triggers main/PR only | Add branch trigger or require PR checks |
| Docs drift | Medium | `system.json`, `.env.example`, old counts | Correct in Phase B/0 |
| No manual Android/HTTPS QA | Medium | Unverified | Owner device test before production |

---

## 10. Phase A acceptance and Phase B entry gates

### Phase A acceptance

- [x] Repository, docs, branches, and local PR #5 state inspected.
- [x] Security, identity, approval, audit, secrets, and execution controls mapped.
- [x] Runtime, orchestrator, delegation, model routing, and registries mapped.
- [x] H1–H6 documented with blockers and remediation gates.
- [x] Baseline typecheck, unit, build, e2e, Python worker, and dependency audit recorded.
- [x] Architecture and dependency map produced.
- [ ] Owner accepts this Phase A map.
- [ ] Owner approves the Phase B scope and the H1–H6 sequencing.
- [ ] Owner decides runtime topology and package manager.
- [ ] Owner confirms PR #5 remains design/docs and unmerged.

### Phase B entry gates

1. Phase A accepted.
2. H3/H4/H5 remediation sequencing accepted; H6 assigned to M2; H1/H2 explicitly scoped to
   the conversation slice.
3. One package manager and lockfile chosen; critical advisory fixed or risk-accepted.
4. Docker verification host identified; GPU acceptance test scheduled.
5. Emergency stop and budget interfaces approved as owner-only.
6. Single-host SQLite vs PostgreSQL decision recorded.
7. No paid API, banking, or UPI scope.

---

## 11. Owner decisions required

1. **Phase A acceptance:** approve or reject this map.
2. **H1–H6 sequencing:** close H3/H4/H5 and assign H6 before new versioned/idempotent routes;
   close H1/H2 with the M2 conversation slice. Or narrow Phase B to avoid conversation
   streaming until M2.
3. **Runtime topology:** single-host SQLite with outbox, or PostgreSQL from day one.
4. **Always-on host:** process supervisor, persistent volume, backup target, worker count.
5. **Package manager:** npm or Bun; one lockfile; SCA in CI.
6. **Model/hardware:** which local models, GPU node, acceptable latency, no paid fallback.
7. **Phase B stop/budget:** confirm owner-only durable stop and budget limits are in scope.
8. **PR #5:** keep as design/documentation PR; do not merge or treat as production approval.
9. **First pilot:** which products/websites/businesses are in the first operations pilot.
10. **Autonomy:** which L2 operations may run unattended; which always require L3/L4.

---

## 12. Changed files

This Phase A task adds only audit/documentation:

- `docs/tejaura-forge/foundation/README.md`
- `docs/tejaura-forge/foundation/PHASE_A_ARCHITECTURE_AND_DEPENDENCY_MAP.md`
- `AGENTS.md` (short Phase A memory note)
- `public/foundation-review/index.html` (static owner review artifact)
- `public/foundation-review/phase-a-desktop.png`
- `public/foundation-review/phase-a-mobile.png`

No runtime, API, migration, security, product UI, or deployment code was changed. The review
page is static documentation, not a product UI redesign. No commit or push was performed as
part of Phase A; the working tree contains the audit document and review artifact for owner
review.

---

## 13. Verification commands and raw results

```bash
npm run test:qa
# typecheck: pass
# unit: 130 tests, 122 pass, 8 skipped, 0 fail
# build: pass
# e2e preview: 107 pass

cd workers/airllm && python3 -m unittest -v test_worker.py
# Ran 2 tests, OK

docker version
# failed to connect to /var/run/docker.sock: no such file or directory

npm audit --omit=dev
# 1 critical: cross-spawn 7.0.0-7.1.0 via argon2 -> cross-env -> cross-spawn
```

The Docker and GPU limitations are environmental, not claims that the code is broken. The
Stage 4.6.1 audit records prior real-Docker success on a host where Docker was available.
