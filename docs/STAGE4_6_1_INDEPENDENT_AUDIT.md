# Stage 4.6.1 — Independent Security Audit, Code Review & Verification

Date: 2026-11-24  
Auditor: independent audit pass (OpenHands)  
Repository: `riteshpoddarsince2009-netizen/Tejaura-ecosystem-`

Status labels used in this report:

- **VERIFIED** — inspected and supported by executed tests or direct runtime evidence.
- **TESTED** — a test was executed; result recorded below.
- **IMPLEMENTED BUT NOT TESTED** — code exists, but no adequate test was possible here.
- **FAILED** — reproduced failure; no claim of success.
- **BLOCKED** — cannot be verified in this environment.
- **NOT IMPLEMENTED** — control or feature is absent.

## A. Executive summary

**Conditional pass for a local, owner-gated Stage 4.6 deployment. Not approved for
production or autonomous external actions.**

The architecture is sound: owner-only HTTP control plane, policy-gated actions,
separate owner approval for public publishing, real Docker execution, and
fail-closed handling on the main paths. The audit found and repaired material
defects, including one sandbox-isolation spoofing path, false engineering
completion without test evidence, a QA/security verdict roll-up bug, an
approval-field bypass, and cancellation/recovery propagation bugs.

The final branch was exercised with:

- 128 automated tests / 31 suites, all passing, including real Docker tests.
- A real owner/API/container workflow: 10 tasks, real `node --test` evidence,
  owner approval, security review, QA review, consolidation, no external publish.
- TypeScript typecheck, lint, production build, and Python worker contract tests.

Remaining blockers are verification and operational hardening:

- No physical-GPU AirLLM inference was exercised. The Python worker tests use a
  mock engine.
- The sandbox image is tag-pinned (`node:22-alpine`), not digest-pinned.
- `bun.lock` exists, but there is no `package-lock.json`; `npm audit` cannot run
  and Bun is not installed in this environment, so no SCA was executed.
- There is no workspace disk quota, no rootless/user-namespace sandbox, and no
  field-level encryption for project context at rest.
- The deterministic agents are rule-based, not general LLM reasoning agents.
  Research, analytics, QA, and security are bounded deterministic reviews.
- The single-owner model is assumed; project/task queries are not owner-scoped
  for multi-owner use.

## B. Exact commit and branch audited

| Item | Value |
|---|---|
| Audited implementation branch | `stage-4.6-multi-agent-sandbox` |
| Audited implementation commit | `3afebb15f5c51adf7ec356f17355d19d12313863` |
| Audit branch | `stage-4.6.1-independent-audit` |
| Audit branch base | `3afebb15f5c51adf7ec356f17355d19d12313863` |
| Main baseline | `fbced14` |
| Original Stage 4.6 branch after audit | Still `3afebb1`; unchanged |
| Merge/deploy | Not performed |

The audit branch was created from the Stage 4.6 commit. Fixes and regression
tests were committed only to the audit branch.

## C. Architecture findings

| Area | Finding | Status |
|---|---|---|
| Layering | `agents` uses contracts/policy/execution/control-plane services through explicit imports; no runtime circular dependency found in the exercised build. | VERIFIED |
| Type-only cycle | `intelligence/gateway/model-types.ts` and `model-adapter.ts` have a type-only import cycle. It did not fail the build, but should be removed. | VERIFIED (low risk) |
| Migration naming | `agents/delegation-store.ts` calls `applyStage3Migrations`; that function now applies Stage 4.6 migration 4. The name is stale, but execution is additive and transactional. | VERIFIED |
| Delegation state | SQLite is the durable task/event/project store; the process queue is in-memory and single-process. Multi-instance deployment is not supported. | VERIFIED |
| Model path | The deterministic CEO planner is authoritative. `tryModelJson` is not on the decision path; the AirLLM worker is an optional integration, not a planning dependency. | VERIFIED |
| Model pool | `ModelWorkerPool` bounds concurrent calls but has an unbounded pending queue and is not used by Stage 4.6 delegation. | VERIFIED (low risk) |
| Sandbox boundary | Engineering runs through `AgentExecutionEngine` → `ContainerSandboxAdapter` → `container-runner.mjs`; the runner is inside the container, while the adapter owns Docker lifecycle. | VERIFIED |
| Docker privilege | Docker CLI access is root-equivalent. The `sudo -n docker` fallback used in this environment is acceptable only for controlled development/test hosts. | VERIFIED (deployment risk) |
| Dashboard | `AIWorkforceView` reads real Stage 4.6 API data, shows loading/error/empty states, and routes approval decisions through the existing Approval Inbox. No fake production data or XSS sink was found. | VERIFIED (static + render smoke test) |
| Agent behavior | Department handlers are deterministic templates; they do not perform external research, paid model calls, or publishing. | VERIFIED |
| Backward compatibility | Stage 1–4.5 suites pass unchanged on the audit branch. | TESTED |

## D. Security findings with severity

### D.1 P0 — fake isolation could masquerade as real OS isolation

`AgentSandboxExecutor` accepted a non-mock adapter with
`isolationLevel: 'isolated_container'` even when `supportsOsIsolation` was
false. A successful probe was enough to produce a “completed” engineering task.
This is a sandbox-boundary spoofing defect.

**Repair:** Reject non-mock providers unless `supportsOsIsolation` is true.
Require executed test evidence with numeric exit code `0`, no timeout, and no
failure flag.

**Regression:** `agents/tests/stage461-audit.test.ts` — isolation-spoof,
missing-evidence, false-success, and valid-evidence cases.

### D.2 P1 — engineering completion without test evidence

An isolated provider could return `ok: true` without `test_evidence`; the task
could complete and the project could consolidate without an executed test.

**Repair:** Real-provider completion is rejected unless test evidence is present
and valid. Missing evidence is retryable within the bounded retry policy.

**Regression:** same audit file, missing-evidence and nonzero-exit cases.

### D.3 P1 — QA/security fail verdicts rolled up as a clean project

Security and QA tasks can finish with `status: COMPLETED` while their output
contains `verdict: 'fail'`. Consolidation counted task status only, so a failed
review could still produce `verdict: 'completed'`.

**Repair:** QA treats a security `fail` as a high finding and returns `fail`;
consolidation excludes completed-but-rejected tasks and reports
`completed_with_failures`.

**Regression:** `agents/tests/stage461-audit.test.ts` — fail-verdict roll-up.

### D.4 P1 — cancellation left dependents stuck and skipped consolidation

Canceling a content task before approval canceled the task tree, but QA stayed
`CREATED`; consolidation was not created. The partial-dependency branch also
ran after the cancellation branch, so `allow_partial_dependencies` could not
help consolidation.

**Repair:** Re-evaluate ready tasks after cancellation, allow partial
consolidation after cancellation, and do not consolidate a cancelled/failed
root.

**Regression:** `agents/tests/stage461-audit.test.ts` — dependent cancellation
and failure-verdict consolidation.

### D.5 P1 — restart recovery did not propagate failures to dependents

`recoverOnStartup` requeued or failed interrupted tasks but did not re-evaluate
dependents or consolidation. A recovered engineering task that exhausted retries
could leave security/QA `CREATED`.

**Repair:** After recovery, group affected tasks by root and run ready-task
evaluation plus consolidation checks for each affected project.

**Regression:** `agents/tests/stage461-audit.test.ts` — recovered-task
propagation.

### D.6 P1 — approval-field smuggling was not forbidden

`approval_granted`, `__approval_granted`, and `allow_partial_dependencies` were
not in `FORBIDDEN_DELEGATION_INPUT_KEYS`. A hostile plan could smuggle a
pre-approval flag or force partial execution.

**Repair:** Added all three fields to the forbidden key set; owner context and
agent-generated child inputs are checked.

**Regression:** `agents/tests/stage46-delegation.test.ts` — privilege-field
message case.

### D.7 P1 — worker health fabricated a model name

When a healthy worker omitted its model list, `AirLlmModelWorker` returned
`[this.modelName]`, which is a false capability claim.

**Repair:** Return only models actually reported by the worker; handle string
and `{ model_name }` entries; do not synthesize a list.

**Regression:** `agents/tests/stage46-model-worker.test.ts` — omitted-model
case.

### D.8 P2 — worker health errors could expose the worker token

Health errors were persisted/surfaced without redaction.

**Repair:** Redact health errors against known secret values.

**Regression:** `agents/tests/stage46-model-worker.test.ts` — redacted health
error.

### D.9 P2 — shared object references became `[CIRCULAR_REFERENCE]`

The redactor used a global visited set. Reused `constraints` and
`project_context` objects were replaced with `[CIRCULAR_REFERENCE]` on second
and later occurrences, corrupting persisted plan output.

**Repair:** Track only the current ancestor chain; preserve shared acyclic
references; still detect genuine cycles.

**Regression:** `agents/tests/stage461-audit.test.ts` — shared-reference case;
the real E2E produced zero `CIRCULAR_REFERENCE` markers.

### D.10 P2 — async API failures could become unhandled rejections

`GET /api/stage46/agents` and `GET /api/stage46/sandbox` were async without
`try/catch`.

**Repair:** Both routes return bounded JSON `500` responses; a global API error
handler converts unexpected synchronous exceptions without stack traces.

**Regression:** `control-plane/tests/stage461-audit.test.ts` — bounded error and
unexpected-exception cases.

### D.11 P2 — internal error text and secret-like material could leak

`/api/stage46/overview` and `/api/stage46/queue/process` returned raw
`err.message`.

**Repair:** Return stable generic messages; tests inject secret-like errors and
assert they are absent from responses.

**Regression:** `control-plane/tests/stage461-audit.test.ts` — no internal text
or secret-like material.

### D.12 P2 — cancellation reasons were not redacted

Owner-supplied cancellation reasons were written to task events, task errors,
and audit metadata without redaction.

**Repair:** Redact cancellation reasons against known secrets before persistence
and audit.

**Regression:** `agents/tests/stage461-audit.test.ts` — secret cancellation
reason case.

### D.13 P2 — security review false-positive on safe `no-new-privileges`

The scanner flagged the safe flag itself as an unsafe container setting.

**Repair:** Flag only an explicit false value
(`no-new-privileges: false` / `= false`).

**Regression:** `agents/tests/stage461-audit.test.ts` — safe-flag case.

## E. Docker isolation verification evidence

Real Docker daemon: **29.10.0**. Sandbox image pulled during the audit:
`node:22-alpine`, digest
`sha256:4e5e4d771c83a7427bf92fa7706b43a3bb0e0374ff2583319a4af2e46e05e694`.
The tag is mutable; the digest changed from a previous local image, confirming
the supply-chain concern.

| Control | Evidence | Status |
|---|---|---|
| Non-root execution | Real runner reported UID/GID `10001`; probe and test container ran as non-root. | VERIFIED |
| Read-only root filesystem | `read_only_rootfs: true` in real result; workspace mounted writable. | VERIFIED |
| Capabilities dropped | `--cap-drop ALL`; `capabilities_dropped: true`. | VERIFIED |
| No new privileges | `no_new_privileges: true`; safe flag no longer causes a security false positive. | VERIFIED |
| Network disabled | `network_mode: none`; `network_enforcement: kernel_network_none`; network probe blocked. | VERIFIED |
| Resource limits | `pids_limit: 64`, `memory_limit: 256m`, `cpu_limit: 0.5`; timeout enforced. | VERIFIED |
| Path traversal / shell | Real tests reject traversal, arbitrary shell, and unconfigured egress. | TESTED |
| Cleanup | Real tests confirm no leftover container after success, timeout, and cancellation. | TESTED |
| Malformed output | Nonzero exit / missing evidence / timeout are not treated as success. | TESTED |
| Missing Docker | Capability probe reports unavailable; engineering fails closed. | TESTED |
| Host secret exposure | Docker CLI inherits the service environment; the container does not receive the token via env. This remains a host-level risk. | VERIFIED (residual) |
| Disk quota | Workspace is host-writable without a size quota. | NOT IMPLEMENTED |
| Rootless / userns | Not used; Docker socket access is root-equivalent. | NOT IMPLEMENTED |

The real-container API end-to-end run used `sudo -n docker` because the service
user is not in the `docker` group. This is a test-host fallback, not a
production recommendation.

## F. Agent delegation verification

| Requirement | Evidence | Status |
|---|---|---|
| Ten distinct agents and scoped tools | Agent definition tests; 10 agents exposed by API. | TESTED |
| Autonomy ceilings | Policy and delegation tests; agents capped below owner. | TESTED |
| Delegation allowlists | Unknown target and non-allowed target rejected. | TESTED |
| Self-delegation blocked | Explicit self-target rejection. | TESTED |
| Cycles rejected | Duplicate/self/cycle dependency tests. | TESTED |
| Depth and child limits | `max_depth`, `max_children`, project task cap enforced. | TESTED |
| Retry limits | Bounded retry; interrupted task fails after limit. | TESTED |
| Cancellation propagation | Dependents cancelled; consolidation created with failure verdict. | TESTED |
| Failed tasks not reported complete | QA/security fail verdicts and consolidation rejection. | TESTED |
| Untrusted agent output | Structural validation, redaction, forbidden keys, no privilege escalation. | VERIFIED |
| Cross-project leakage | Task input is assembled from own project/context; no cross-project read path found. Single-owner assumption noted. | VERIFIED |
| Approval invention | Approval requests checked against policy catalog, environment, scope, and per-agent allowlist. | TESTED |
| Approval revalidation | Approval service single-use/expiry/scope checks; task revalidated before execution. | TESTED |

## G. AirLLM worker verification

| Check | Evidence | Status |
|---|---|---|
| Worker auth | Python tests reject missing/invalid internal token; TypeScript tests reject unauthenticated requests. | TESTED |
| Response validation | Health/infer schema checks; untrusted model output marked. | TESTED |
| Missing models reported honestly | Worker omission returns `[]`; no fabricated model name. | TESTED |
| Offline worker | Health failure becomes an alert; control plane stays up. | TESTED |
| Timeout/cancellation | Runtime and worker tests cover bounded timeout and abort. | TESTED |
| Heartbeat persistence | Worker health is persisted and surfaced. | TESTED |
| No paid fallback | No paid API call in the reviewed path; `@google/genai` is unused but declared. | VERIFIED |
| Physical GPU inference | Not available/tested; Python tests use `MockAirLlmEngine`. | BLOCKED |
| Worker TLS | Local loopback worker is HTTP; no TLS in the worker itself. | NOT IMPLEMENTED |

## H. Database and recovery verification

| Check | Evidence | Status |
|---|---|---|
| Migration 4 additive | `CREATE TABLE/INDEX IF NOT EXISTS`; no destructive alteration. | VERIFIED |
| Transactional application | `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`; `schema_migrations` version guard. | VERIFIED |
| Repeated migration | Version already applied is skipped. | TESTED (existing store tests) |
| Foreign keys | Task → project and event → task cascades; `PRAGMA foreign_keys=ON`. | VERIFIED |
| Idempotent requests | Unique `idempotency_key`; duplicate objective returns existing project. | TESTED |
| Recovery after restart | Interrupted tasks requeued or failed; dependents and consolidation re-evaluated. | TESTED |
| Approval-pending tasks | Remain `WAITING_FOR_APPROVAL`; not executed without decision. | TESTED |
| Cancelled tasks | Do not restart; recovery cancels when cancellation was requested. | TESTED |
| Partial writes | Task creation/update/event paths use transactions; no orphan task observed in tests. | VERIFIED |
| Audit events | Task events and audit logger preserve transitions; cancellation/recovery events tested. | TESTED |
| At-rest encryption | Project context and task outputs are plaintext SQLite. | NOT IMPLEMENTED |

## I. API and dashboard verification

| Check | Evidence | Status |
|---|---|---|
| Owner authentication | Stage 3/4.5/4.6 tests reject unauthenticated Stage 4.6 routes. | TESTED |
| CSRF | Missing/mismatched CSRF rejected; Stage 4.6 API test covers missing header. | TESTED |
| Origin/Referer | Stage 3/4.5 multi-hop origin/referer tests pass. | TESTED |
| Session expiry/invalidation | Stage 3/4.5 auth tests pass. | TESTED |
| Agent impersonation | Agents cannot create objectives; owner actor required. | TESTED |
| Privilege fields | Forbidden-key checks and owner-only routes. | TESTED |
| Input validation | Objective name/objective lengths, production environment rejection, task limit caps. | TESTED |
| Request size | 64KB JSON cap and 413 handling in existing tests. | TESTED |
| Rate limiting | Existing auth/API rate-limit tests; Stage 4.6 routes are under the same middleware. | TESTED |
| Error disclosure | Generic Stage 4.6 errors; no stack/secret leakage in audit tests. | TESTED |
| SQL injection | Prepared statements; dynamic SQL only fixed fragments. | VERIFIED |
| Path traversal | Sandbox runner safe-path checks; container tests. | TESTED |
| Unsafe deserialization | JSON parse bounded by body limit; no eval/unsafe deserializer. | VERIFIED |
| Resource exhaustion | Task/child/depth/body caps; workspace disk quota absent. | VERIFIED (partial) |
| Dashboard actual state | `AIWorkforceView` calls real Stage 4.6 API methods; no fake data; render smoke test. | VERIFIED (static + smoke) |
| Dashboard errors/disconnected | Error banner and sandbox-unavailable banner; no auto-retry. | VERIFIED |
| Dashboard approvals | Only opens Approval Inbox; no client-side approval mutation. | VERIFIED |
| Dashboard sensitive data | Raw owner-visible task input/output can include owner-supplied context; no extra redaction at UI. | VERIFIED (owner-only) |
| Dashboard mobile | Responsive grid and horizontal-scroll table; 44px touch targets. | VERIFIED (static) |
| Dashboard refresh | Manual Refresh button; no polling. | IMPLEMENTED BUT NOT TESTED |

No `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or dynamic `href` sink was
found in the reviewed UI paths.

## J. Full test execution table

Primary command:

```bash
npx tsx --test --test-reporter=tap \
  contracts/tests/*.test.ts core/tests/*.test.ts intelligence/tests/*.test.ts \
  control-plane/tests/*.test.ts execution/tests/*.test.ts agents/tests/*.test.ts
```

Result: **128 tests, 31 suites, 128 pass, 0 fail, 0 cancelled, 0 skipped,
29.6s**. The TAP/spec reporter lists 114 nested tests plus 14 top-level
individual security tests; both are included below.

Environment: Node `v24.22.2`, npm `12.2.2`, Docker `29.10.0`,
`node:22-alpine` digest
`sha256:4e5e4d771c83a7427bf92fa7706b43a3bb0e0374ff2583319a4af2e46e05e694`.
Container suites were executed, not skipped. Evidence logs:
`/tmp/stage461-full-test.log`, `/tmp/stage461-full-tap.log`.

| Suite | Discovered | Executed | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|---:|
| TEJAURA Stage 4.6 — Department Agents & Multi-Agent Delegation | 7 | 7 | 7 | 0 | 0 |
| TEJAURA Stage 4.6 — AirLLM Worker Integration & Pooling | 5 | 5 | 5 | 0 | 0 |
| TEJAURA Stage 4.6.1 — Sandbox evidence fail-closed audit | 10 | 10 | 10 | 0 | 0 |
| TEJAURA Core Contracts — Valid Objects | 5 | 5 | 5 | 0 | 0 |
| TEJAURA Core Contracts — Missing Required Properties | 5 | 5 | 5 | 0 | 0 |
| TEJAURA Core Contracts — Enum & Governance Enforcement | 5 | 5 | 5 | 0 | 0 |
| TEJAURA Core Contracts — Timestamp Validation | 1 | 1 | 1 | 0 | 0 |
| TEJAURA Core Contracts — Unexpected Properties & Secret Protection | 2 | 2 | 2 | 0 | 0 |
| TEJAURA Core Contracts — Schema Compilation Verification | 1 | 1 | 1 | 0 | 0 |
| TEJAURA Core Contracts — Malformed Input & Fail-Closed Behavior | 3 | 3 | 3 | 0 | 0 |
| Stage 3 — Control Plane HTTP API, Auth, CSRF, RBAC, Approvals & Secret Isolation | 2 | 2 | 2 | 0 | 0 |
| Stage 3 — SQLite Persistence & TaskOrchestrator Governance | 3 | 3 | 3 | 0 | 0 |
| TEJAURA Stage 4.5 — Owner Management Center & Auth Repair | 2 | 2 | 2 | 0 | 0 |
| TEJAURA Stage 4.6 — Multi-Agent API & Owner Control | 3 | 3 | 3 | 0 | 0 |
| TEJAURA Stage 4.6.1 — API failure containment | 3 | 3 | 3 | 0 | 0 |
| Stage 3 — Frontend UI Rendering & Secret Non-Exposure Guard | 3 | 3 | 3 | 0 | 0 |
| Stage 1 — Approval Gatekeeper State Machine | 3 | 3 | 3 | 0 | 0 |
| Stage 1 — Append-Only JSONL Audit Logger | 2 | 2 | 2 | 0 | 0 |
| Stage 1 — System Configuration Validation | 3 | 3 | 3 | 0 | 0 |
| Stage 1 — Model Registry Validation | 3 | 3 | 3 | 0 | 0 |
| Stage 1 — Deterministic Policy Evaluator | 6 | 6 | 6 | 0 | 0 |
| Stage 4 — Sandboxed Agent Execution Foundation | 10 | 10 | 10 | 0 | 0 |
| TEJAURA Stage 4.6 — Delegation to Real Container Executor | 2 | 2 | 2 | 0 | 0 |
| TEJAURA Stage 4.6 — Real Isolated Container Execution | 6 | 6 | 6 | 0 | 0 |
| Stage 2A — AirLLM Primary Runtime & Python Worker Integration | 3 | 3 | 3 | 0 | 0 |
| Stage 2 — Model Registry Loader | 2 | 2 | 2 | 0 | 0 |
| Stage 2 — Mock Adapter & Policy-Gated Gateway (Zero Network Calls) | 2 | 2 | 2 | 0 | 0 |
| Stage 2 — Local OpenAI-Compatible Adapter | 1 | 1 | 1 | 0 | 0 |
| Stage 2 — Model Lifecycle, Routing, Circuit Breaker & Security Integration | 4 | 4 | 4 | 0 | 0 |
| Stage 2 — Local Model Registry & Hardware Abstraction | 4 | 4 | 4 | 0 | 0 |
| Stage 2 — Direct Local Runtime Adapters & Endpoint Guard | 3 | 3 | 3 | 0 | 0 |
| Top-level individual core/security tests | 14 | 14 | 14 | 0 | 0 |
| **Total** | **128** | **128** | **128** | **0** | **0** |

Additional commands:

| Command | Result | Evidence |
|---|---|---|
| `npx tsc --noEmit` | Pass | `/tmp/stage461-tsc.log` |
| `npm run lint` | Pass | `/tmp/stage461-lint.log` |
| `npm run build` | Pass; 1,675 modules; JS 450.01 kB (111.74 kB gzip) | `/tmp/stage461-build.log` |
| `npx tsx --test control-plane/tests/stage45-auth-and-management.test.ts` | 2/2 pass | `/tmp/stage45-targeted.log` |
| `npx tsx --test control-plane/tests/stage46-api.test.ts` | 3/3 pass | `/tmp/stage46-api-targeted.log` |
| `npx tsx --test agents/tests/stage46-delegation.test.ts agents/tests/stage46-model-worker.test.ts agents/tests/stage461-audit.test.ts` | 22/22 pass | `/tmp/agents-targeted.log` |
| `npx tsx --test execution/tests/stage4-execution.test.ts execution/tests/stage46-executor-integration.test.ts execution/tests/stage46-sandbox.test.ts` | 18/18 pass | `/tmp/execution-targeted.log` |
| `python3 -m unittest -v test_worker.py` | 2/2 pass; mock engine only | `/tmp/stage461-python.log` |
| Real-container API E2E | Pass; 10 tasks; real test evidence; approval; QA/security pass; consolidation; zero circular markers | `/tmp/stage461-real-e2e.log` |
| `npm audit --omit=dev` | **BLOCKED** — `ENOLOCK`; no `package-lock.json`; Bun not installed | `/tmp/stage461-npm-audit.log` |

`npm install` was not run; dependencies were already present and installing
without a lockfile decision would add supply-chain risk.

## K. Confirmed defects and repairs

| ID | Severity | File(s) | Repair | Regression |
|---|---|---|---|---|
| D.1 | P0 | `agents/sandbox-executor.ts` | Require OS-isolation capability and valid test evidence. | `stage461-audit.test.ts` |
| D.2 | P1 | `agents/sandbox-executor.ts` | Reject missing/invalid test evidence. | `stage461-audit.test.ts` |
| D.3 | P1 | `agents/delegation-engine.ts` | QA/security fail blocks clean roll-up. | `stage461-audit.test.ts` |
| D.4 | P1 | `agents/delegation-engine.ts` | Cancellation re-evaluates dependents and consolidation. | `stage461-audit.test.ts` |
| D.5 | P1 | `agents/delegation-engine.ts` | Recovery re-evaluates dependents and consolidation. | `stage461-audit.test.ts` |
| D.6 | P1 | `agents/delegation-engine.ts` | Forbid approval/partial-execution fields. | `stage46-delegation.test.ts` |
| D.7 | P1 | `agents/model-worker/airllm-model-worker.ts` | Do not fabricate model lists. | `stage46-model-worker.test.ts` |
| D.8 | P2 | `agents/model-worker/airllm-model-worker.ts` | Redact health errors. | `stage46-model-worker.test.ts` |
| D.9 | P2 | `execution/secret-redactor.ts` | Preserve shared acyclic references; detect real cycles. | `stage461-audit.test.ts` |
| D.10 | P2 | `control-plane/server/create-control-plane-app.ts` | Bounded API error handling. | `stage461-audit.test.ts` |
| D.11 | P2 | `control-plane/server/create-control-plane-app.ts` | Generic errors; no internal/secret text. | `stage461-audit.test.ts` |
| D.12 | P2 | `agents/delegation-engine.ts` | Redact cancellation reasons. | `stage461-audit.test.ts` |
| D.13 | P2 | `agents/delegation-engine.ts` | Fix safe `no-new-privileges` false positive. | `stage461-audit.test.ts` |

No Stage 4.5 security control was weakened. The fixes are narrow and covered by
regression tests.

## L. Unresolved risks

| Risk | Severity | Status |
|---|---|---|
| Physical-GPU AirLLM inference not tested; Python tests use a mock engine. | High | BLOCKED |
| `bun.lock` exists but no npm lock; `npm audit` cannot run and Bun is not installed. | High | BLOCKED |
| Sandbox image is tag-pinned (`node:22-alpine`), not digest-pinned. | Medium | NOT IMPLEMENTED |
| Docker CLI / `sudo -n docker` is root-equivalent; no rootless or user namespace. | Medium | NOT IMPLEMENTED |
| Workspace has no disk quota; test code can fill the host volume. | Medium | NOT IMPLEMENTED |
| Project context and task outputs are plaintext SQLite; no field-level encryption. | Medium | NOT IMPLEMENTED |
| Project/task queries do not filter by owner; single-owner assumption. | Medium | NOT IMPLEMENTED |
| Deterministic agents are not general reasoning agents; QA/security are rule-based. | Medium | VERIFIED (scope limitation) |
| `@google/genai` is declared but unused; dependency surface is larger than needed. | Low | VERIFIED |
| Pending content approval remains decidable after task cancellation; no execution occurs. | Low | VERIFIED |
| Queued dependent may race cancellation before claim-time revalidation. | Low | VERIFIED |
| `container-runner.mjs` does not catch top-level stdin/JSON errors explicitly. | Low | VERIFIED |
| `ModelWorkerPool` pending queue is unbounded and unused. | Low | VERIFIED |
| `probeWorker` error text is not redacted; not on current route. | Low | VERIFIED |
| Audit metadata sanitizer has the old shared-reference limitation. | Low | VERIFIED |
| Root task remains `COMPLETED` when consolidation is `completed_with_failures`; report is explicit. | Low | VERIFIED |
| No HSTS/CSP/Permissions-Policy on API responses; reverse proxy should add them. | Low | NOT IMPLEMENTED |
| Type-only gateway import cycle. | Low | VERIFIED |

## M. Infrastructure limitations

- Docker daemon was not running at audit start. It was started locally for this
  audit; the service user is not in the `docker` group, so container tests used
  `sudo -n docker`.
- No physical GPU or real AirLLM model was available. The Python worker tests
  exercise the protocol with a mock engine; they do not prove GPU inference.
- No npm lockfile; `npm audit` returned `ENOLOCK`. Bun is not installed, so
  `bun audit` could not be used.
- No external production deployment, DNS, TLS termination, or reverse proxy was
  available; HTTPS/header behavior is tested only through application config.
- No multi-owner fixture exists; the system assumes one designated owner.

## N. Production readiness assessment

| Gate | Status |
|---|---|
| Owner authentication and CSRF | VERIFIED |
| Policy-gated agent actions; no agent L4 | VERIFIED |
| Public publishing requires separate owner approval | VERIFIED |
| Approval single-use, expiry, scope, owner-only | VERIFIED |
| Real container execution; mock rejected in production | VERIFIED |
| Test evidence required for engineering completion | VERIFIED (fixed) |
| QA/security failure blocks clean report | VERIFIED (fixed) |
| Cancellation and restart recovery propagation | VERIFIED (fixed) |
| Secrets redacted from covered outputs/errors/events | VERIFIED (partial) |
| Real GPU AirLLM inference | BLOCKED |
| Dependency lockfile and SCA | BLOCKED |
| Digest-pinned sandbox image | NOT IMPLEMENTED |
| Disk quota for sandbox workspace | NOT IMPLEMENTED |
| At-rest encryption for project context | NOT IMPLEMENTED |
| Multi-owner scoping | NOT IMPLEMENTED |
| Production deployment/approval | NOT PERFORMED |

**Assessment:** suitable for a controlled, single-owner local deployment with
Docker available. Not suitable for production, multi-tenant use, or unattended
external actions until the blocked items are resolved.

## O. Recommended next milestone

**Stage 4.7 — Production Hardening and Real Worker Verification.**

Recommended scope:

1. Real GPU AirLLM acceptance test with recorded latency, VRAM, OOM, and quality
   evidence.
2. Choose npm or Bun, make the lockfile match CI, run SCA, and remove unused
   dependencies.
3. Digest-pin the sandbox image and verify the digest at startup.
4. Add workspace disk quota, rootless/user-namespace execution, and a restrictive
   seccomp profile.
5. Add owner scoping to project/task queries before multi-owner support.
6. Decide on at-rest encryption or shorter retention for project context.
7. Add a regression for the queued-dependent cancellation race.
8. Remove the type-only gateway cycle.

## Appendix — changed files and evidence

Audit fixes and tests:

- `agents/delegation-engine.ts`
- `agents/model-worker/airllm-model-worker.ts`
- `agents/sandbox-executor.ts`
- `agents/tests/stage46-delegation.test.ts`
- `agents/tests/stage46-model-worker.test.ts`
- `agents/tests/stage461-audit.test.ts` (new)
- `control-plane/server/create-control-plane-app.ts`
- `control-plane/tests/stage461-audit.test.ts` (new)
- `execution/secret-redactor.ts`
- `execution/tests/stage46-sandbox.test.ts`
- `docs/STAGE4_6_MULTI_AGENT.md`
- `AGENTS.md`

Temporary E2E harness `.audit-e2e.mts` was used for the real-container API run
and removed before commit. Temporary logs remain outside the repository under
`/tmp/`.
