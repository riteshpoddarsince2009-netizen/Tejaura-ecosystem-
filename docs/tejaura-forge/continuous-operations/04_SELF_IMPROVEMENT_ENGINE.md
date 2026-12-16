# Self-Improvement Engine

**Status:** Proposed. No detector, experiment runner, change application, or rollback path is
implemented.

---

## 1. Objective

The self-improvement engine finds failures and underperforming workflows, proposes
corrections, tests them in isolation, obtains independent review, applies only what is
allowed, and records the outcome with rollback.

It is not an autonomous self-modification loop. It is a governed change pipeline.

## 2. Eight-step loop

```mermaid
flowchart LR
  D[1 Detect] --> E[2 Gather evidence]
  E --> C[3 Diagnose and propose]
  C --> I[4 Isolate and test]
  I --> B[5 Compare with baseline]
  B --> Q[6 Independent QA + security]
  Q --> A[7 Apply within permission]
  A --> R[8 Record outcome + rollback]
  R --> D
```

### Step 1 — Detect

Signals:

- failed or repeatedly retried tasks;
- incidents and recovery failures;
- QA or security findings;
- stale or missing data;
- conversion or performance regressions;
- support themes;
- owner feedback;
- experiment readouts;
- cost or latency anomalies.

Detection creates a proposal candidate, not a change.

### Step 2 — Gather evidence

Evidence may include:

- task events, logs, attempts, and checkpoints;
- error codes and stack traces, redacted;
- model/routing decisions;
- tool and connector responses;
- before/after metrics with source and window;
- test results and coverage;
- incident timeline;
- owner or customer reports.

A model's explanation is a hypothesis, not evidence. Every evidence item has a source,
timestamp, and truth class.

### Step 3 — Diagnose and propose

The proposal records:

- problem statement;
- affected product or shared service;
- evidence references;
- likely cause and confidence;
- candidate correction;
- expected effect and measurement;
- risk and blast radius;
- required permissions and approvals;
- test plan;
- rollback plan;
- owner decision required.

The proposal is immutable after submission except for appended review events.

### Step 4 — Isolate and test

- Use a separate branch, worktree, container, or sandbox.
- No production credentials.
- No production data unless explicitly approved and redacted.
- No write access to the policy catalog, approval service, audit log, or evaluator.
- Fixed acceptance tests are read-only.
- The candidate must include a reproducible test command.
- The environment records the base commit and dependency lock.

### Step 5 — Compare with baseline

Compare candidate vs baseline on:

- correctness and acceptance tests;
- regression suite;
- performance and latency;
- cost;
- security checks;
- failure rate;
- user-facing behavior.

Rules:

- Run multiple trials where variance matters.
- Report confidence and sample size.
- Do not cherry-pick a single metric.
- A regression on a guardrail rejects the candidate even if another metric improves.
- A missing measurement is reported as missing, not as success.

### Step 6 — Independent QA and security review

The reviewer must be independent of the implementer:

- different agent identity and passport;
- different task and context;
- preferably a different model or provider;
- no ability to edit the candidate during review;
- read-only access to evidence and diff;
- a signed review record.

QA checks behavior and acceptance criteria. Security checks:

- permission and scope changes;
- secret handling and redaction;
- prompt injection and untrusted input;
- network egress and SSRF;
- destructive or irreversible effects;
- approval and audit bypass;
- dependency and supply-chain changes;
- data isolation.

A sensitive change also requires the human owner. An agent never approves its own change.

### Step 7 — Apply within permission

| Change class | Who may apply | Conditions |
|---|---|---|
| Analysis, report, proposal | Agent L1 | No mutation |
| Sandbox experiment | Agent L2 | Isolated; no external effect |
| Reversible local configuration | Agent L2 | Feature flag; tested rollback |
| Staging deploy | Owner-approved L3 | Approval record; staging only |
| Production deploy | Owner L4 | Explicit approval; rollback ready |
| Public publish | Owner L4 or grant | Channel, content, time, budget limits |
| Payment, credential, governance | Owner L4 | Never delegated to an agent |

Application is a recorded transaction:

```text
change_application
├── proposal_id
├── candidate_artifact
├── base_version
├── approval_id
├── applied_by
├── applied_at
├── environment
├── feature_flag
├── rollback_artifact
├── post_apply_checks
└── outcome
```

### Step 8 — Record outcome and rollback

- Record whether the expected effect occurred.
- Record side effects and regressions.
- Keep the previous artifact and rollback command.
- Watch post-apply metrics for a defined window.
- Roll back automatically only for pre-approved safety thresholds; otherwise notify the
  owner.
- Record the rollback as a first-class event, not a deletion.

## 3. Failure taxonomy

| Class | Examples | Typical response |
|---|---|---|
| Execution | Worker crash, timeout, lease loss | Retry, checkpoint, infra fix |
| Policy | Missing scope, denied action | Correct request or owner decision |
| Model | Unsupported capability, hallucinated output | Route, retest, add guardrail |
| Tool/connector | Rate limit, schema change, outage | Backoff, stale label, connector fix |
| Data | Missing, stale, contradictory | Source repair, evidence gap |
| Workflow | Wrong order, missing approval, duplicate step | Workflow change proposal |
| Product | Regression, UX defect, broken funnel | Incident and product change |
| Human | Ambiguous request, wrong approval | Clarify, improve interface |

## 4. Experiment design

An experiment record contains:

- hypothesis;
- baseline and candidate versions;
- fixed test set and holdout set;
- metrics and guardrails;
- sample size and duration;
- environment and seed;
- cost and time budget;
- stop conditions;
- result and confidence;
- decision.

Experiments that affect real users require owner approval. Sandbox-only experiments may run
at L2 if policy allows.

## 5. Anti-reward-hacking and anti-self-dealing

- The implementer cannot edit the tests that judge it.
- The implementer cannot see the holdout set.
- The evaluator cannot be the implementer.
- The QA reviewer cannot be the implementer.
- The security reviewer cannot be the implementer.
- The approver cannot be the requester.
- The candidate cannot change the policy catalog, approval service, audit logger, or
  permission checks.
- The candidate cannot disable logging or redaction.
- The candidate cannot add a hidden network path or credential.
- The candidate cannot improve a metric by hiding failures.
- The candidate cannot self-grant a tool, model, or autonomy level.
- A human owner reviews any change that affects money, production, publishing, credentials,
  or governance.

## 6. Rollback

Rollback must be designed before apply:

- previous artifact or commit;
- feature flag off switch;
- database migration rollback or forward-fix;
- configuration snapshot;
- secret rotation rollback where applicable;
- traffic or publishing pause;
- owner notification.

Rollback is tested in staging or sandbox before a production apply. A rollback that has
never been exercised is a plan, not a verified capability.

## 7. Post-apply monitoring

Watch for:

- error rate;
- latency;
- queue depth;
- conversion or engagement;
- cost;
- security alerts;
- support themes;
- data freshness.

If a guardrail is breached, pause the change, roll back if pre-approved, and open an
incident. Do not wait for a scheduled report.

## 8. Current limitations

- No failure detector exists.
- No proposal or experiment tables exist.
- No independent reviewer role exists.
- No change application or rollback path exists.
- No evaluation harness exists for this loop.
- The current sandbox is suitable for bounded execution, not for arbitrary self-modification.
- The current audit log is append-only by convention, not tamper-proof.
- No production change may be applied by an agent.

## 9. Test requirements

- Detector creates a proposal, not a change.
- Evidence is required; missing evidence blocks apply.
- Candidate cannot edit acceptance tests or holdout data.
- Independent reviewer cannot be the implementer.
- Security review can block a change.
- L2 change cannot escape sandbox.
- L3/L4 change requires owner approval.
- Self-approval and self-grant are denied.
- Rollback restores the previous behavior.
- Post-apply regression triggers pause or rollback.
- Outcome and rollback are audited.

## 10. Related documents

- [01_OPERATING_MODES.md](01_OPERATING_MODES.md)
- [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
- [10_TEST_STRATEGY_AND_ACCEPTANCE.md](10_TEST_STRATEGY_AND_ACCEPTANCE.md)
