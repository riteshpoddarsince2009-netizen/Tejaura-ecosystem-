# TEJAURA FORGE — Implementation Roadmap

**Status:** PROPOSED dependency-aware roadmap. No completion dates are asserted. A phase is
complete only when its acceptance tests and security gates pass.

---

## 1. Dependency graph

```mermaid
flowchart LR
  P0[Phase 0<br/>Audit & baseline] --> P1[Phase 1<br/>Foundation & owner control]
  P1 --> P2[Phase 2<br/>Mission intelligence & model routing]
  P2 --> P3[Phase 3<br/>Task graph & tool gateway]
  P3 --> P4[Phase 4<br/>Memory, evidence & capability registry]
  P4 --> P5[Phase 5<br/>Independent QA & benchmarks]
  P5 --> P6[Phase 6<br/>Evolution lab & watchdog]
  P6 --> P7[Phase 7<br/>Opportunity & product factory]
  P7 --> P8[Phase 8<br/>Business ops & continuous improvement]
  P0 --> C1[CI + lockfile + digest pin]
  C1 --> P1
  P3 --> S1[Browser/GitHub/egress adapters]
  S1 --> P4
  P4 --> DB1[PostgreSQL/pgvector trigger]
  DB1 --> P5
```

Parallel work is allowed only when dependencies and security gates are satisfied. Do not
start Phase 4 vector work before evidence semantics are stable.

---

## 2. Phase 0 — Existing system audit and baseline

**Objective:** Establish an honest, reproducible baseline and remove documentation/dependency
drift before adding architecture.

**Deliverables**

- Re-run typecheck, full tests, build, Python worker tests, and Docker tests; record raw
  evidence.
- Add a committed CI workflow that runs the same checks.
- Decide npm vs Bun; commit one lockfile; run SCA in CI.
- Pin the sandbox image by digest; record digest verification.
- Correct `core/configuration/system.json` status drift and `.env.example` legacy Gemini
  references.
- Remove unused `@google/genai` or document why it remains.
- Add an ADR index and link the Stage 4.6.1 audit.
- Record known blockers: GPU, disk quota, rootless, at-rest encryption, multi-owner.

**Dependencies:** none.

**Required modules:** `package.json`, `control-plane/db`, `execution/container-*`, `docs/`,
CI configuration.

**Acceptance criteria**

- CI is green from a clean checkout.
- `npm audit` (or chosen package manager audit) runs and reports.
- Sandbox image digest is pinned and verified at startup.
- No documentation claims a stage/status that contradicts the code.
- The exact test commands and results are recorded.

**Security gates**

- No change to auth/permission behavior.
- No secret in CI logs.
- Docker tests run in a controlled runner, not on a developer’s personal host.
- Image digest is verified, not just recorded.

**Tests**

- Full suite, typecheck, lint, build, Python worker, real Docker suites.
- CI reproducibility test on a clean cache.
- Secret scan of logs/artifacts.

**Resources:** GitHub Actions free tier or a self-hosted runner; Docker; no GPU required.

**Known limitations:** GPU inference remains blocked; rootless/disk quota/at-rest encryption
remain open.

---

## 3. Phase 1 — Foundation and owner control

**Objective:** Extend the verified owner control plane with mission, budget, stop, and
activity surfaces without changing authentication semantics.

**Deliverables**

- Mission list/detail UI and API (draft/review/approve/reject).
- Budget policy and reservation tables; owner-visible spend/compute limits.
- Durable emergency-stop flag and independent stop endpoint/UI.
- Owner activity timeline linking missions, approvals, tasks, incidents, and costs.
- Audit event schema extensions for mission/budget/stop.
- Configuration correction for stage/status/audit flags.

**Dependencies:** Phase 0.

**Required modules:** `OCP-UI`, `OCP-API`, `GOV-BUDGET`, `STOP`, `GOV-AUDIT`,
`control-plane/db`.

**Acceptance criteria**

- Owner can create a draft mission, see ambiguity, approve/reject exact scope.
- No mission executes before owner approval.
- Budget limit blocks new work; no hidden spend.
- Emergency stop prevents new claims/tool/model calls and is durable across restart.
- Only owner can clear stop.
- All actions audited.

**Security gates**

- Owner auth/CSRF/session behavior unchanged.
- Stop path does not depend on the agent loop or model worker.
- Budget fields cannot be set by agents.
- Client-supplied approval flags remain ignored/rejected.

**Tests**

- Auth/CSRF regression; mission state machine; budget deny; stop during idle/running;
  restart persistence; audit completeness; no self-approval.

**Resources:** existing control plane; no new service.

**Known limitations:** Mission compiler may be manual/template-based in this phase; dynamic
agents not yet active.

---

## 4. Phase 2 — Mission intelligence and model routing

**Objective:** Turn natural-language objectives into structured, owner-approved missions and
route model work by category with no paid fallback.

**Deliverables**

- Mission schema + JSON Schema validation.
- Compiler stages: normalize, classify, extract, capability match, policy preflight, budget
  preflight, risk/evidence gaps, draft hash.
- Ambiguity gate with owner questions.
- Capability registry v1 and model category metadata.
- Category-aware router (reasoning/coding/research/evaluation/lightweight).
- Model evaluation records; no “verified” claim without a test.
- Degraded-mode queue/unavailable states.

**Dependencies:** Phase 1.

**Required modules:** `MISSION-COMPILER`, `MODEL-ROUTER`, `MODEL-WORKER`, `GOV-POLICY`,
`GOV-BUDGET`, `EVIDENCE` (minimal).

**Acceptance criteria**

- Ambiguous mission returns `NEEDS_CLARIFICATION`; it never executes.
- Clear mission produces a schema-valid draft with deliverables, acceptance criteria,
  risks, capabilities, permissions, budget, and verification strategy.
- Owner approval binds to `owner_scope_hash`; changing scope invalidates it.
- Router selects only enabled/verified/compatible models; no paid fallback.
- Offline worker yields `unavailable`/`queued`, not a fabricated answer.
- Every routing decision is audited.

**Security gates**

- Model cannot set approval/budget/permission fields.
- Prompt injection cannot invoke a tool or change policy.
- No paid API dependency or hidden fallback.
- Model output remains untrusted.

**Tests**

- Mission schema/ambiguity/approval hash tests.
- Router category/compatibility/no-paid-fallback tests.
- Offline worker and timeout tests.
- Prompt-injection fixtures.
- Budget reservation tests.

**Resources:** one AirLLM worker if available; otherwise mock protocol tests. GPU not
required for code correctness, but real inference remains **BLOCKED** without hardware.

**Known limitations:** Model quality is unverified; compiler may be conservative and ask
many questions; no vision.

---

## 5. Phase 3 — Task graph and tool gateway

**Objective:** Generalize the Stage 4.6 delegation DAG into a mission task graph and add a
deny-by-default tool broker.

**Deliverables**

- Mission/task graph schema, planner, conflict detection, checkpoints, parallel scheduling.
- Tool manifest registry and grant model.
- Gateway adapters: workspace/sandbox first; browser, GitHub, database, cloud, external API,
  design, testing, monitoring, docs incrementally.
- Egress proxy with exact allowlists.
- Tool invocation audit/evidence envelope.
- Browser worker isolation (Playwright) if browser tools are enabled.
- GitHub App integration (read/branch/PR; merge L4).
- Budget per tool call.

**Dependencies:** Phase 2; Phase 0 digest/CI for sandbox.

**Required modules:** `GRAPH-ENGINE`, `TOOL-GATEWAY`, `EXEC-SANDBOX`, `EXEC-BROWSER`,
`GOV-POLICY`, `GOV-APPROVAL`, `GOV-BUDGET`, `ARTIFACTS`.

**Acceptance criteria**

- DAG is acyclic, bounded, recoverable, cancellable.
- Conflicting writes are serialized/rejected.
- Tool calls require a valid grant; unknown tool/grant/argument denies.
- Browser/sandbox egress denied by default; allowlist enforced outside the process.
- GitHub merge and public actions are L4 owner-only.
- Tool results carry source metadata and evidence IDs.
- Real container tests still pass.

**Security gates**

- No general terminal or arbitrary HTTP tool.
- No owner personal accounts or credentials.
- Browser downloads quarantined; no auto-execution.
- Cross-project grants denied.
- Tool gateway failure cannot bypass policy.

**Tests**

- Graph cycle/depth/children/parallel/cancel/recovery tests.
- Tool deny-by-default, schema, grant expiry, credential non-exposure tests.
- Egress allow/deny/redirect/private-IP tests.
- Browser isolation and download quarantine tests.
- GitHub permission tests (no merge without L4).

**Resources:** Docker; optional isolated browser worker (Chromium/Playwright); egress proxy;
GitHub App registration.

**Known limitations:** Browser/cloud adapters increase attack surface; keep them disabled
until their gates pass. No allowlisted egress in Stage 4.6; this phase adds it.

---

## 6. Phase 4 — Memory, evidence, and capability registry

**Objective:** Make knowledge and authority first-class, scoped, and evidence-linked.

**Deliverables**

- Source/observation/claim/evidence bundle schema and service.
- Truth classes and contradiction handling.
- Memory categories, versioning, validation, dedupe, expiry, correction, retrieval.
- SQLite FTS5 retrieval first; PostgreSQL/pgvector at trigger.
- Capability passport registry/versioning/signature; dynamic agent activation.
- Performance history and passport revocation.
- Artifact store with content hashes and retention.

**Dependencies:** Phase 3; stable evidence semantics before vector indexing.

**Required modules:** `EVIDENCE`, `MEMORY`, `AGENT-FACTORY`, `ARTIFACTS`, `GOV-RBAC`,
`GOV-POLICY`.

**Acceptance criteria**

- Claims cannot be created without source/observation or are labelled assumption.
- Contradictions remain visible; decisions depending on them are blocked.
- Memory retrieval is scope-filtered and cites evidence.
- Expired/superseded memory is not returned as current.
- Passport cannot expand its own authority; revocation stops assignment.
- No cross-project memory/evidence access.

**Security gates**

- Secret scan on evidence/memory writes.
- Scope checks at query and storage layers.
- Memory is not authority.
- Passport change is L4 owner-approved.
- Vector similarity is not confidence.

**Tests**

- Claim truth-class tests; contradiction tests; source hash tests.
- Memory scope/expiry/dedupe/correction tests.
- Retrieval citation and no-cross-project tests.
- Passport version/revocation/self-expansion tests.
- FTS5/vector fallback tests.

**Resources:** SQLite first; PostgreSQL/pgvector only at defined trigger. Embedding runtime
if vectors are enabled.

**Known limitations:** Embedding quality unverified; pgvector migration requires backup and
dual-run plan; memory curation may need owner review.

---

## 7. Phase 5 — Independent QA and benchmarking

**Objective:** Separate development from verification and produce reproducible evidence.

**Deliverables**

- Reviewer passports/instances separate from developers.
- Review dimensions and rubrics.
- Benchmark harness with versioned suites and environment capture.
- Raw result storage and reproducibility bundles.
- Release gates and owner waiver records.
- Architecture tournament workflow.
- CI integration for benchmark regressions.

**Dependencies:** Phase 4 (evidence, passports, memory).

**Required modules:** `QUALITY`, `BENCHMARK`, `EVIDENCE`, `GOV-APPROVAL`, `ARTIFACTS`.

**Acceptance criteria**

- A developer cannot be the final reviewer of its own change.
- Missing/skipped/mocked tests are not counted as pass.
- Benchmark environment and raw results are stored.
- Conflicting reviews escalate to owner, not average.
- High-impact release blocks without independent review.

**Security gates**

- Reviewer identity cannot be spoofed.
- Benchmark code runs in sandbox; no production credentials.
- No fabricated scores; unexecuted benchmarks are labelled.
- Owner waiver is explicit and scoped.

**Tests**

- Reviewer separation/self-approval tests.
- Skipped/mock/evidence validation tests.
- Benchmark reproducibility tests.
- Release gate tests.
- Tournament scoring tests.

**Resources:** Docker/CI; optional GPU for model benchmarks (otherwise **BLOCKED**).

**Known limitations:** Human-quality/usability review remains manual; model benchmarks are
hardware-dependent.

---

## 8. Phase 6 — Architecture Evolution Lab and Watchdog

**Objective:** Improve code and methods through measured experiments while keeping
governance immutable.

**Deliverables**

- Experiment/tournament records and ADR workflow.
- Isolated prototypes/benchmarks.
- Failure memory/post-mortems.
- System-wide watchdog: stuck tasks, model/worker health, DB/API errors, resource/budget,
  repeated errors, unexpected behavior.
- Low-risk self-healing allowlist; high-risk escalation.
- No self-modification of policy/permissions/governance.

**Dependencies:** Phase 5.

**Required modules:** `EVOLVE`, `BENCHMARK`, `WATCHDOG`, `MEMORY`, `STOP`.

**Acceptance criteria**

- Every promoted change has benchmark evidence and owner approval.
- A losing candidate is archived; no “complexity wins” path.
- Watchdog recovery actions are predefined and audited.
- High-risk conditions escalate; no silent success.
- Evolution lab cannot modify governance/passports/approval rules.

**Security gates**

- Experiments cannot use production credentials or data.
- No governance self-modification.
- Watchdog cannot approve or deploy.
- Stop remains independent.

**Tests**

- Tournament reproducibility/selection tests.
- Watchdog stale/failed/budget tests.
- Self-modification denial tests.
- Escalation and audit tests.

**Resources:** CI/sandbox; optional dedicated lab node.

**Known limitations:** Evolution quality depends on benchmark quality; no claim of
autonomous safe self-improvement.

---

## 9. Phase 7 — Opportunity Intelligence and Product Factory

**Objective:** Turn evidence-backed opportunities into isolated products with a governed
lifecycle.

**Deliverables**

- Opportunity records, scoring inputs, uncertainty, evidence.
- Business case and sensitivity analysis.
- Product manifest, environments, per-product credentials/data/artifacts.
- Lifecycle state machine and release/rollback.
- Digital twin scenarios and controlled rollout.
- Portfolio view.

**Dependencies:** Phase 6; Phase 3 tool gateway; Phase 5 QA.

**Required modules:** `OPPORTUNITY`, `BUSINESS`, `PRODUCT`, `TWIN`, `TOOL-GATEWAY`,
`QUALITY`, `GOV-APPROVAL`.

**Acceptance criteria**

- Opportunity scores explain inputs/evidence/uncertainty; no fabricated demand/revenue.
- Product data/credentials/permissions are isolated.
- Staging is L3; production is L4.
- Release has evidence, independent review, rollback, health checks.
- Digital twin has no production side effects.
- Owner can pause/retire a product.

**Security gates**

- No cross-product access.
- No production deploy without owner approval.
- No public publish without owner approval.
- Simulation cannot call production write APIs.
- Rollback tested.

**Tests**

- Opportunity scoring/uncertainty tests.
- Cross-product isolation tests.
- Staging/production approval tests.
- Twin isolation tests.
- Rollback/health tests.

**Resources:** per-product environments; optional Cloudflare/R2 free tier; sandbox/browser.

**Known limitations:** Market/revenue estimates are uncertain; product success is not
guaranteed; owner remains the decision-maker.

---

## 10. Phase 8 — Business operations and continuous improvement

**Objective:** Operate approved businesses with measured cost, quality, risk, and owner
oversight.

**Deliverables**

- Cost/revenue tracking, budgets, unit economics.
- Support/incident operations.
- Customer feedback and complaint intake with evidence.
- Continuous improvement missions tied to metrics.
- Audit anchoring/WORM, key management hardening.
- Multi-owner/tenant design if needed.
- Quarterly architecture review and skill retirement.

**Dependencies:** Phase 7.

**Required modules:** `BUSINESS`, `PRODUCT`, `WATCHDOG`, `MEMORY`, `SKILLS`, `GOV-BUDGET`,
`GOV-AUDIT`.

**Acceptance criteria**

- Spend cannot exceed owner budget; every cost is attributable.
- Incidents have owner-visible timelines and post-mortems.
- Improvement claims have measured before/after evidence.
- Audit integrity is stronger than local append-only.
- Skill versions are tested/compatible/retired.

**Security gates**

- Payment/billing remains L4.
- No hidden external spend.
- Customer data policy enforced.
- Audit/key management hardened.
- Multi-tenant isolation proven before enabling.

**Tests**

- Budget/spend tests; incident response; audit anchor verification; skill compatibility;
  multi-tenant isolation (if enabled).

**Resources:** production hosting, monitoring, backups, optional paid infrastructure only
if owner explicitly funds it. No paid AI API is required.

**Known limitations:** Real revenue/customer data is outside this specification; legal,
tax, and compliance obligations require owner/legal review.

---

## 11. Cross-phase acceptance rules

- No phase is complete because UI exists or a document claims it.
- Each phase must add executable tests and update the evidence record.
- Security gates are cumulative; a later phase cannot weaken an earlier one.
- Any change to policy/approval/auth is an L4 owner-approved governance change.
- Any new external dependency is evaluated for cost, lock-in, security, and maintenance.
- Any unverified claim is labelled **UNVERIFIED**; any blocked capability is labelled
  **BLOCKED**.
- The emergency stop and audit path are tested in every phase that adds execution.

---

## 12. Resource assumptions

| Resource | Assumption |
|---|---|
| Owner device | Android phone browser; no laptop required for control |
| Control plane | Small VPS/home server, Node 22+, SQLite, HTTPS |
| Inference | Owner GPU/NVMe node or temporary approved compute; not phone |
| Sandbox | Docker host; later rootless/microVM |
| CI | GitHub Actions free tier or self-hosted |
| Storage | Local disk first; Cloudflare R2 free tier optional |
| Budget | ₹0 baseline; paid infrastructure only with explicit owner funding |
| Models | Open-weight, ModelScope-first; no paid API |

---

## 13. Related documents

- [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md)
- [SYSTEM_COMPONENTS.md](SYSTEM_COMPONENTS.md)
- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md)
- [ARCHITECTURE_DECISION_RECORDS.md](ARCHITECTURE_DECISION_RECORDS.md)
