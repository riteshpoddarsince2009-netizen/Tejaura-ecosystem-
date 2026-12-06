# TEJAURA FORGE — Existing Stage 4.6 Gap Analysis

**Baseline inspected:** `stage-4.6-multi-agent-sandbox` at
`3afebb15f5c51adf7ec356f17355d19d12313863`.
**Audit evidence:** Stage 4.6.1 branch `b38fbc4`, which adds verified fixes and regression
tests without changing the Stage 4.6 branch. This document does not claim the target
architecture is implemented.

---


## 0. Inspection evidence

| Check | Result |
|---|---|
| `git rev-parse 3afebb1` | `3afebb15f5c51adf7ec356f17355d19d12313863` |
| Remote `stage-4.6-multi-agent-sandbox` | Same commit `3afebb1` (unchanged) |
| Audit branch | `stage-4.6.1-independent-audit` at `b38fbc4` |
| `git diff --stat 3afebb1..b38fbc4` | 13 files, +1746/−84: isolation/evidence/verdict/recovery/redaction/API fixes, audit tests, report |
| Full suite at audit | 128 tests / 31 suites, 128 pass, 0 fail, 0 skipped |
| Typecheck/lint/build | Pass |
| Python worker | 2 tests pass (mock engine) |
| Real Docker suites | 18/18 pass |
| CI workflow | **NOT PRESENT** (`.github/` absent) |
| npm lockfile / SCA | **BLOCKED** (`bun.lock` only; `npm audit` `ENOLOCK`) |

The target documents do not re-run the suite; they cite the audit evidence and label new
claims as **PROPOSED** or **UNVERIFIED**.

## 1. What the repository actually contains

| Layer | Existing implementation | Evidence | Status |
|---|---|---|---|
| Contracts | JSON Schema Draft 2020-12 + TypeScript contracts + Ajv validation | `contracts/` tests | **VERIFIED** |
| Policy | Closed action catalog, L0–L4, fail-closed evaluator, audit integration | `core/policy/`, `core/tests/` | **VERIFIED** |
| Approvals | Owner-bound, single-use, expiry/scope checks, non-self-approval | `core/approvals/`, tests | **VERIFIED** |
| Audit | Append-only JSONL, redaction, directory confinement | `core/audit/`, tests | **VERIFIED** (local; no WORM) |
| Auth | Owner setup/login, Argon2id, secure cookies, sessions, MFA/passkey modules, recovery, rate limiting | `core/auth/`, Stage 3/4.5 tests | **VERIFIED** |
| RBAC | Default-deny roles; agent privilege blocks | `core/rbac/`, tests | **VERIFIED** |
| Secrets | AES-256-GCM vault, env provider, metadata-only listing | `core/secrets/`, tests | **VERIFIED** |
| Persistence | SQLite WAL, additive migrations 1–4, tasks/events/attempts/approvals/schedules | `control-plane/db/` | **VERIFIED** |
| Orchestrator | Priority queue, leases, idempotency, retries, cancellation, recovery | `control-plane/orchestrator/`, tests | **VERIFIED** |
| API | Express, cookie auth, CSRF/origin, rate limit, 64KB cap, owner routes | `control-plane/server/`, tests | **VERIFIED** |
| UI | Mobile-first React control plane, owner management, AI Workforce | `src/`, UI render tests | **VERIFIED** (render smoke; manual Android QA pending) |
| Local models | Registry, hardware abstraction, router, AirLLM + secondary adapters | `intelligence/`, tests | **VERIFIED** against mocks/local stubs |
| AirLLM worker | Auth token, health/models/infer/load/unload/cancel, compatibility checks | `workers/airllm/`, Python tests | **VERIFIED contract; GPU UNVERIFIED** |
| Sandbox | Docker container, non-root, read-only, caps dropped, no-new-privileges, network none, limits | `execution/container-*`, real Docker tests | **VERIFIED** |
| Delegation | 10 agents, DAG, dependencies, retries, depth/children, owner cancel, recovery, watchdog, consolidation | `agents/`, tests | **VERIFIED** (deterministic handlers) |
| Model worker integration | AirLLM via RuntimeManager, heartbeats, alerts, untrusted output | `agents/model-worker/`, tests | **VERIFIED contract** |
| Stage 4.6.1 audit | Isolation/evidence/verdict/recovery/redaction/API fixes | `docs/STAGE4_6_1_INDEPENDENT_AUDIT.md` | **VERIFIED** by tests |

---

## 2. Verified Stage 4.6 capabilities

The following are supported by executed tests or direct runtime evidence in the Stage 4.6.1
audit:

- **Real container execution** with a real Docker daemon and `node:22-alpine`; tests assert
  non-root UID, read-only root filesystem, dropped capabilities, `no-new-privileges`,
  `--network=none`, and allowlisted `node --test`.
- **Structured test evidence**: `executed: true`, numeric `exit_code: 0`, no timeout, no
  test failure; empty test runs rejected.
- **Isolation honesty**: non-mock providers must support OS isolation; mock/simulated
  execution cannot masquerade as isolated.
- **Ten department agents** with closed actions, scoped tools, autonomy ceilings, retry/depth
  limits, delegate allowlists, and JSON schemas.
- **Delegation DAG** with idempotency, dependencies, bounded retries, depth/children, owner
  cancellation, startup recovery, watchdog alerts, and CEO consolidation.
- **Approval reuse** for sensitive delegation tasks; owner-only decision; content approval
  marks a manual-release package and does not publish.
- **Security controls**: self-delegation, unknown action, privilege-field injection,
  wildcard scope, missing approval, and L4-for-agent paths fail closed.
- **AirLLM worker contract**: authenticated health/infer, untrusted output, timeout,
  cancellation, heartbeat, offline alert; mock engine only.
- **Owner API/UI**: `/api/stage46/*`, AI Workforce view, task events, sandbox status,
  worker health, alerts.
- **Stage 4.5 security regression**: auth transport modes, CSRF, sessions, password
  rotation, MFA/recovery, SSRF/secret/probe protections, production approval gate, backups,
  persistence, audit.
- **Full test suite at audit time**: 128 tests / 31 suites, 128 pass, 0 fail; typecheck,
  lint, build pass; Python worker 2 tests pass; real Docker suites executed (not skipped).
- **Real API/container E2E**: 10 tasks, real `node --test` evidence, owner approval,
  security/QA pass, consolidation, no external publish.

**Important:** these results were executed in the audit environment. They are not a
production guarantee, and GPU inference was not tested.

---

## 3. Implemented but not tested / unverified

| Capability | Status | Why |
|---|---|---|
| Real GPU AirLLM inference | **BLOCKED / UNVERIFIED** | Python tests use `MockAirLlmEngine`; no physical GPU/model weights here |
| AirLLM throughput/latency | **UNVERIFIED** | No benchmark on owner hardware |
| Multi-model routing under load | **UNVERIFIED** | Router tests use stubs; no multi-worker stress |
| Android browser end-to-end | **UNVERIFIED** | No physical device/HTTPS proxy QA |
| Production deployment | **NOT PERFORMED** | Out of scope |
| Docker image digest integrity | **NOT IMPLEMENTED** | Tag `node:22-alpine`, no digest pin |
| Dependency SCA | **BLOCKED** | `bun.lock` only; `npm audit` `ENOLOCK`; Bun not installed |
| Workspace disk quota | **NOT IMPLEMENTED** | Container memory/CPU/PID limits only |
| Rootless sandbox | **NOT IMPLEMENTED** | Docker socket is privileged |
| Audit tamper resistance | **PARTIAL** | Append-only local JSONL; host root can alter |
| At-rest project context encryption | **NOT IMPLEMENTED** | SQLite plaintext |
| Multi-owner isolation | **NOT IMPLEMENTED** | Single owner assumed |

---

## 4. Missing FORGE capabilities

| FORGE capability | Current state | Gap |
|---|---|---|
| Mission compiler | none | No structured mission schema, ambiguity gate, owner scope hash, or acceptance compiler |
| Capability Passport | static agent definitions | No passport/version/signature/performance history |
| Dynamic agent factory | ten static agents | No on-demand activation/release, capability matching, or instance isolation |
| Model category router | capability router exists | No reasoning/coding/research/vision/evaluation categories, budget, or evaluation records |
| Tool gateway | sandbox policy only | No general broker, tool registry, grants, credential injection, GitHub/browser/cloud/DB adapters |
| Egress proxy | none | No allowlisted external network; browser/sandbox always no-network |
| Evidence/truth engine | task outputs + audit | No sources, observations, claims, truth classes, contradictions, verification |
| Memory service | task events only | No working/episodic/semantic/procedural/decision/project/failure memory, retrieval, expiry, correction |
| Vector retrieval | none | No embeddings/pgvector/FTS memory index |
| Independent QA service | deterministic handlers | No separate reviewer instance/passport, rubric, benchmark harness, or reviewer separation enforcement |
| Architecture evolution lab | none | No experiment/tournament/ADR workflow |
| Digital twin | none | No simulation environment, shadow traffic, scenario runner |
| Opportunity radar | bounded research only | No market/customer/competitor evidence pipeline, scoring, uncertainty |
| Business intelligence | bounded analytics only | No financial model, cost/revenue/acquisition analysis |
| Product factory | project records/deploy approvals | No lifecycle, portfolio, environment isolation, release/rollback/operations |
| Skill genome | docs/code only | No versioned skill registry, compatibility, tests, provenance |
| Budget authority | no budget engine | No reservations, spend limits, cost accounting |
| Emergency stop | none | No independent durable stop path |
| Outbox/event bus | direct DB/audit | No durable domain event publication/consumers |
| CI | no `.github/` | No automated CI; tests are local scripts |

---

## 5. Architecture gaps and risks

### 5.1 Governance is strong but narrow

The verified policy catalog is closed and deterministic. That is correct. FORGE must extend
it carefully: every new tool/action needs a level, scope, environment, approval rule, audit,
and deny-by-default test. Do not let a mission compiler invent actions.

### 5.2 Delegation is real but deterministic

The Stage 4.6 “agents” are deterministic handlers. They do not reason generally, browse, or
write arbitrary code. The CEO planner is authoritative; the AirLLM worker is not on the
decision path. FORGE can add model-assisted reasoning, but it must preserve deterministic
validation, evidence, and approval boundaries.

### 5.3 Execution is verified, operations are not

The container boundary is real, but the host Docker socket is privileged, the image is
tag-pinned, and there is no disk quota. Treat Stage 4.6 as a development-grade isolated
executor, not a production multi-tenant sandbox.

### 5.4 The “AI workforce” label overstates current intelligence

The current system is a governed workflow engine with deterministic department templates.
It is not an autonomous technology company. This is an honest scope statement, not a
criticism of the foundation.

### 5.5 Documentation drift

`core/configuration/system.json` still says `stage-0-foundation`, `status:
specification-only`, `auditTrail.enabled: false`, and `modules.runtime.status: planned`,
despite later implementation. `.env.example` mentions `GEMINI_API_KEY` though the code does
not use a paid Gemini API and `@google/genai` is declared but unused. These should be
corrected in Phase 0/1 without changing security behavior.

### 5.6 No CI / lockfile

There is no `.github/` workflow. `bun.lock` exists, but the project uses npm scripts and has
no `package-lock.json`; `npm audit` fails with `ENOLOCK`. This blocks reproducible
supply-chain verification. Choose one package manager and enforce it in CI.

### 5.7 Single process / SQLite

The in-memory queue and SQLite store are appropriate for one owner/one node. They do not
support multi-instance scheduling, distributed leases, or row-level multi-tenancy. Do not
pretend otherwise; migrate to PostgreSQL only at a defined trigger.

---

## 6. What must be preserved

1. `core/policy` fail-closed behavior and closed catalog.
2. `core/approvals` owner-bound, single-use semantics.
3. `core/audit` redaction and audit-failure denial.
4. `core/auth` cookie/CSRF/session behavior.
5. `core/secrets` separation and no-secret-to-agent rule.
6. `execution/` container isolation and test-evidence validation.
7. `agents/` delegation validation, cancellation, recovery, and consolidation.
8. `control-plane/` SQLite migrations, prepared statements, API limits.
9. `src/` mobile-first owner control and no fake data.
10. Existing tests and audit regressions.

FORGE extends these; it does not replace them with a new framework.

---

## 7. Migration approach

1. **Phase 0:** fix documentation drift, add CI/lockfile decision, preserve tests, verify
   baseline again.
2. **Phase 1:** owner control plane extensions (mission/budget/stop) behind existing auth.
3. **Phase 2:** mission compiler + model category router; no execution before owner
   confirmation.
4. **Phase 3:** task graph generalization + tool gateway; reuse Stage 4.6 DAG/sandbox.
5. **Phase 4:** evidence/memory; SQLite FTS5 first, PostgreSQL/pgvector at trigger.
6. **Phase 5:** independent QA/benchmarks; separate reviewer passports.
7. **Phase 6:** evolution lab/watchdog; no governance self-modification.
8. **Phase 7:** opportunity/product factory; per-product isolation.
9. **Phase 8:** business operations/continuous improvement; spend controls and audit
   anchoring.

No phase may break a prior security gate. Each phase ends with executable acceptance tests,
not a document claim.

---

## 8. Test evidence reference

The Stage 4.6.1 audit report records:

- full suite: 128 tests / 31 suites, 128 pass;
- typecheck/lint/build pass;
- Python worker 2 tests pass (mock engine);
- real Docker suites: 18/18 pass;
- real API/container E2E pass.

See [`../STAGE4_6_1_INDEPENDENT_AUDIT.md`](../STAGE4_6_1_INDEPENDENT_AUDIT.md) for the
detailed table and residual risks. This FORGE specification does not rerun those tests; it
uses their recorded evidence and marks anything else **PROPOSED** or **UNVERIFIED**.

---

## 9. Related documents

- [README.md](README.md)
- [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md)
- [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)
- [ARCHITECTURE_DECISION_RECORDS.md](ARCHITECTURE_DECISION_RECORDS.md)
