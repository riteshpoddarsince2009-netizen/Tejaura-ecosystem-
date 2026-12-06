# TEJAURA FORGE — Quality and Benchmark Framework

**Status:** PROPOSED. Stage 4.6 has deterministic QA/security review handlers and real
container test evidence; it does not have an independent reviewer service, benchmark lab,
or architecture tournament.

---

## 1. Independence rule

Development and final verification are different authorities.

- The agent that wrote a change cannot be the final reviewer of that change.
- The reviewer uses a separate passport, separate context, and ideally a different model
  family.
- The reviewer receives the artifact, acceptance criteria, and evidence; not the
  developer's self-assessment.
- A high-impact production change requires independent functional, security, and quality
  review before owner approval.
- A reviewer cannot approve its own work, its own agent instance, or a change it helped
  design.

**High-impact** includes production deploy, public publish, payment, credential access,
permission/governance change, data deletion, and any action that can affect customers or
money.

---

## 2. Review dimensions

| Dimension | Questions | Evidence |
|---|---|---|
| **Functional correctness** | Does it meet acceptance criteria? | tests, reproduction, acceptance matrix |
| **Code quality** | Is it maintainable, typed, tested, free of obvious defects? | diff review, lint/typecheck, complexity notes |
| **UI design** | Is it coherent, usable, on-brand? | screenshots, design tokens, visual review |
| **UX** | Can a real user complete the task on a phone? | task-based usability notes, flows |
| **Accessibility** | Keyboard, contrast, labels, screen reader, touch targets | automated checks + manual review |
| **Security** | Injection, authz, secrets, sandbox, dependencies, data exposure | threat review, scans, tests |
| **Performance** | Latency, memory, bundle size, query cost | measured benchmark, budgets |
| **Reliability** | Failure handling, retries, recovery, idempotency | fault tests, restart tests |
| **Product usefulness** | Does it solve the stated problem? | evidence, user/problem fit |
| **Market competitiveness** | Is it meaningfully better than alternatives? | sourced comparison, uncertainty |

A review verdict is `pass`, `pass_with_findings`, `fail`, or `insufficient_evidence`.

---

## 3. Reproducible test evidence

Every claimed test result must include:

- exact command;
- container image digest and runtime version;
- commit/artifact hash;
- environment variables relevant to the test (secrets redacted);
- start/end time and duration;
- exit code;
- stdout/stderr (bounded) or a hash plus artifact reference;
- test count and pass/fail/skip counts;
- whether the test was skipped, mocked, or simulated.

A result without these fields is not release evidence. “Tests pass” without a command and
environment is not evidence.

### Minimum gates

| Gate | Requirement |
|---|---|
| Typecheck | `tsc --noEmit` passes |
| Unit/integration | relevant suites pass, no unexpected skips |
| Container | real isolated execution if code runs in sandbox |
| Security | no critical/high findings unresolved; threat notes updated |
| Accessibility | automated check + manual review for UI changes |
| Performance | within stated budget or explicit owner waiver |
| Dependency | lockfile and SCA (when lockfile exists) |
| Evidence | bundle linked to acceptance criteria |

A skipped test is not a pass. A mocked test is not proof of real integration. A
deterministic handler is not a general reasoning benchmark.

---

## 4. Benchmark harness

```mermaid
flowchart LR
  CAND[Candidate artifact] --> HARNESS[Benchmark harness]
  SUITE[Benchmark suite<br/>versioned] --> HARNESS
  ENV[Isolated environment<br/>image digest + resources] --> HARNESS
  HARNESS --> RAW[Raw results + logs]
  RAW --> SCORE[Scoring + uncertainty]
  SCORE --> REPORT[Reproducibility bundle]
  REPORT --> REVIEW[Independent review]
  REVIEW --> DECISION[Owner decision / ADR]
```

### Benchmark types

- **Code correctness:** unit/integration/e2e, mutation/property tests where useful.
- **Performance:** latency, throughput, memory, bundle size, query plans.
- **Reliability:** failure injection, restart, timeout, concurrency.
- **Security:** dependency scan, secret scan, authz tests, sandbox escape probes.
- **Model quality:** task-specific accuracy, structured-output validity, citation quality,
  refusal/uncertainty behavior.
- **Product quality:** task completion, accessibility, usability, support burden.
- **Business:** cost per task, compute minutes, external spend, cycle time.

### Benchmark rules

- Suites are versioned and immutable per run.
- Environment is recorded; changing hardware/image invalidates comparison.
- Raw results are stored, not just a score.
- Scores include variance/uncertainty; single runs are labelled.
- A benchmark cannot be “won” by a more complex design unless it wins on the stated
  criteria.
- No fabricated numbers. If a benchmark was not run, it is **UNVERIFIED**.

---

## 5. Architecture tournaments

Used for important technical decisions where multiple credible options exist.

1. Define decision criteria and weights before candidates are built.
2. Require at least two candidates, including “keep current”.
3. Build bounded prototypes in the sandbox.
4. Run the same benchmark suite on the same environment.
5. Record raw results, cost, complexity, and failure modes.
6. Independent reviewers score; developers do not select the winner.
7. Owner approves the ADR and any production change.
8. Losing candidates and results remain archived.

Criteria examples: correctness, security, reliability, latency, resource use, operational
complexity, maintainability, vendor lock-in, cost, mobile compatibility, integration effort.
Complexity and popularity are not automatic wins.

---

## 6. Independent reviewer assignment

| Change type | Required reviewers | Cannot be |
|---|---|---|
| Documentation only | none or peer doc review | author only if high-impact claim |
| Internal non-production code | code reviewer | author |
| Sandbox/execution change | code + security | author |
| Auth/permission/approval change | security + owner | author or approver |
| Production deploy | functional + security + owner | developer |
| Public publish | content/quality + owner | author |
| Payment/billing | business + security + owner | developer |
| Data deletion | security + owner | developer |

Reviewer separation is enforced by passport/instance IDs and by the approval service, not by
a prompt instruction.

---

## 7. Release criteria

A release is eligible only if:

- mission scope and acceptance criteria are approved;
- all mandatory tests pass with evidence;
- independent review passes or findings are explicitly accepted by the owner;
- security has no unresolved critical/high finding;
- performance is within budget or waived;
- rollback plan and health checks exist;
- production approval is recorded;
- artifacts are immutable and linked;
- audit is complete.

No release by “looks good”. No release by model confidence. No release by a developer's own
approval.

---

## 8. Quality metrics

Track, but do not game:

- verified task completion rate;
- first-pass review rate;
- rework rate;
- defect escape rate;
- mean time to recovery;
- test flakiness;
- evidence completeness;
- cost per verified task;
- owner intervention rate;
- incident count/severity.

Metrics are evidence, not targets that justify unsafe shortcuts.

---

## 9. Failure handling

| Failure | Behaviour |
|---|---|
| Reviewer unavailable | Block release; do not self-review |
| Test skipped | Not a pass; record skip reason |
| Benchmark environment drift | Invalidate comparison; rerun |
| Conflicting reviews | Escalate to owner with evidence, not average |
| Security finding unresolved | Block release |
| Owner waiver | Record explicit owner decision, scope, expiry |
| Flaky test | Quarantine and fix; do not hide retries |

---

## 10. Related documents

- [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md)
- [EVIDENCE_AND_MEMORY_ARCHITECTURE.md](EVIDENCE_AND_MEMORY_ARCHITECTURE.md)
- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [PRODUCT_FACTORY_ARCHITECTURE.md](PRODUCT_FACTORY_ARCHITECTURE.md)
