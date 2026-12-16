# Operating Modes

**Status:** Proposed. No mode is implemented as described.

---

## 1. Why modes exist

The same governance kernel can serve very different latency and durability needs. A mode is
an execution policy, not a separate security path.

| Mode | Optimise for | Not optimise for |
|---|---|---|
| Interactive | Time to first useful feedback | Maximum throughput |
| Background | Durability and steady progress | Sub-second response |
| Self-Improvement | Evidence and safety | Speed of application |

All three modes use the same task record, policy evaluator, approval service, audit logger,
model router, sandbox, and evidence ledger.

## 2. Interactive Mode

### 2.1 Contract

- The owner submits a request from chat, a product workspace, or a command.
- TEJAURA persists the task before starting work.
- The request receives an immediate acknowledgement with a task id and a live progress
  channel.
- Policy runs before any model, tool, or external call.
- Approval-required work enters the inbox and does not execute.
- Cancellation is owner-only and aborts the active handler.
- The task remains inspectable after the session closes.

### 2.2 Target interaction budget

These are design targets, not current guarantees:

| Stage | Target |
|---|---|
| Acknowledgement after durable persist | ≤ 250 ms p95 |
| First progress event | ≤ 500 ms p95 |
| First model token, when a model is used | ≤ 2 s p95 on a warm local runtime |
| Tool acknowledgement | ≤ 500 ms p95 |
| Cancel acknowledgement | ≤ 250 ms p95 |
| Terminal result | Bounded by task timeout, default 30 s, maximum 5 min |

The budget is measured on the owner's actual host. It is not a cloud SLA.

### 2.3 Fast path rules

The fast path may:

- skip non-essential retrieval;
- use a smaller local model if the task allows it;
- return a cached, non-stale result with provenance;
- show partial progress before completion.

The fast path may not:

- skip policy, approval, audit, or product isolation;
- use an unregistered model or tool;
- write an external effect before approval;
- present a partial result as complete;
- continue as background work without an explicit promotion record.

### 2.4 Promotion to background

An interactive task may be promoted to background when:

- the owner explicitly asks to continue later;
- the task exceeds its interactive deadline but is safe to continue;
- a long-running tool or model call supports checkpointing;
- the work is waiting for an approval.

Promotion writes a `mode_changed` event with actor, reason, and new deadline. It does not
change the task's autonomy ceiling or approval requirements.

## 3. Background Mode

### 3.1 Contract

- A schedule, event, approval resume, incident, or owner action creates a durable task.
- The task is claimed by a worker through a lease.
- The worker heartbeats while running.
- Progress and checkpoints are persisted.
- The task survives a closed browser.
- The task survives an API process restart if a separate worker and durable database exist.
- The task does **not** run while the host, database, worker pool, or process supervisor is
  stopped.

### 3.2 Trigger sources

| Trigger | Example | Deduplication |
|---|---|---|
| Interval schedule | Every 15 minutes, check product health | Schedule slot key |
| Calendar schedule | Daily report at 07:00 owner time | Schedule slot key plus timezone |
| Domain event | Incident opened, deployment completed | Event id plus consumer id |
| Approval resume | Owner approved a production deploy | Approval id plus task id |
| Manual owner action | Run a maintenance task now | Idempotency key |
| Threshold alert | Error rate above threshold | Alert id plus cooldown window |

### 3.3 Background guarantees

- At-least-once claim, not exactly-once execution.
- Lease expiry returns abandoned work to the queue.
- A checkpoint is the only safe resume point.
- External effects require idempotency or manual reconciliation.
- A missed schedule is recorded; it is not silently skipped.
- A paused product or team creates no new work.
- A global emergency pause stops all claims.

### 3.4 Background non-guarantees

- No execution while the runtime is stopped.
- No guarantee that a retried external call happened once.
- No guarantee that a connector's data is complete or fresh.
- No guarantee that a long-running model call can resume mid-token.
- No guarantee of unlimited queue depth or worker capacity.

## 4. Self-Improvement Mode

### 4.1 Contract

Self-improvement is a governed background workflow that can change a workflow, prompt,
configuration, test, or code path only after evidence and review.

It must:

1. detect a failure or underperforming workflow;
2. gather evidence and identify likely causes;
3. propose a correction;
4. test it in an isolated environment;
5. compare against the previous version;
6. request independent QA and security review;
7. apply only within its permission level;
8. record the outcome and enable rollback.

### 4.2 Role separation

| Role | May do | May not do |
|---|---|---|
| Detector | Read signals, open a proposal | Change code or approve |
| Diagnostician | Analyze evidence, propose causes | Apply a change |
| Implementer | Produce a candidate in isolation | Approve its own candidate |
| Evaluator | Run fixed tests and compare results | Edit the tests to pass |
| QA reviewer | Independently verify behavior | Be the implementer |
| Security reviewer | Check policy, secrets, egress, permissions | Be the implementer |
| Owner | Approve L3/L4 changes, grant exceptions | Delegate sovereignty to an agent |

A single agent identity cannot hold two conflicting roles for the same change.

### 4.3 Permission levels

| Change | Default ceiling | Requirement |
|---|---|---|
| Read-only analysis, report, proposal | L1 | Policy allow; evidence recorded |
| Reversible sandbox change, experiment | L2 | Isolated environment; no production effect |
| Staging deployment or external side effect | L3 | Explicit owner approval |
| Production deploy, public publish, payment, credential, governance | L4 | Owner only; no agent approval |

A self-improvement agent may not raise its own ceiling, grant itself a tool, disable audit,
change the policy catalog, or modify the evaluator.

### 4.4 Anti-reward-hacking rules

- Fixed acceptance tests are read-only to the implementer.
- A holdout test set is not visible to the implementer.
- Multiple metrics are reported; no single cherry-picked metric decides success.
- The evaluator records failures and regressions, not only wins.
- The candidate cannot change the scoring script, test fixtures, or approval logic.
- A human owner reviews any change that affects security, money, publishing, or production.
- A candidate that improves the metric but violates a guardrail is rejected.

## 5. Mode isolation and fairness

| Rule | Purpose |
|---|---|
| Interactive work gets reserved worker capacity | Prevent background backlog from blocking the owner |
| Background work has a maximum share of model slots | Prevent starvation of interactive work |
| Low-priority work has an aging rule | Prevent indefinite starvation |
| A paused product gets no new background tasks | Respect product state |
| A global pause stops all claims | Emergency control |
| A self-improvement experiment cannot use production credentials | Contain blast radius |
| A background task cannot read another product's memory | Preserve isolation |

## 6. Mode state machine

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> waiting_for_approval: policy requires approval
  waiting_for_approval --> queued: owner approves
  waiting_for_approval --> cancelled: owner rejects
  queued --> running: worker lease
  running --> checkpointed: safe checkpoint
  checkpointed --> running: resume
  running --> waiting_for_approval: handler needs approval
  running --> succeeded: terminal success
  running --> failed: terminal failure
  running --> queued: retry with backoff
  running --> cancelled: owner cancel or pause
  failed --> dead_lettered: retry budget exhausted
  succeeded --> [*]
  cancelled --> [*]
  dead_lettered --> queued: owner retry
```

The existing task status set does not include `checkpointed` or `dead_lettered`. The design
uses separate checkpoint and dead-letter records so the existing contract status set is not
silently changed. If a status is added later, it requires a contract migration and tests.

## 7. Mode examples

### Example A — Owner asks for a landing-page audit

1. Interactive task is persisted.
2. Policy allows read-only analysis.
3. A local model and a read-only crawler are routed.
4. Progress events show each section.
5. The result is a report with source URLs and timestamps.
6. No page is changed.

### Example B — Nightly SEO check

1. Schedule creates one task per product with a slot idempotency key.
2. Background worker claims the task.
3. Connector data is read; stale data is labelled.
4. The task writes a report and an opportunity list.
5. No content is published.

### Example C — Production error rate regression

1. Monitoring opens an incident.
2. Self-improvement detector creates a proposal.
3. Diagnostician gathers logs and a failing test.
4. Implementer produces a candidate in a sandbox.
5. Evaluator runs baseline and candidate tests.
6. Independent QA and security review the candidate.
7. Owner approves a production change.
8. Change is applied with a rollback artifact; post-change metrics are watched.

## 8. Rollout order

The first user-visible increment is **Interactive Mode** on the durable substrate. It proves
the request path, policy, progress, cancellation, and persistence without claiming continuous
background operation.

Then:

1. **Background Mode** adds schedules, event triggers, worker supervision, and recovery.
2. **Self-Improvement Mode** adds proposals, experiments, independent review, and rollback.

Do not enable a later mode while an earlier mode's safety gates are open. A feature flag that
turns on background work must not silently turn on self-improvement or publishing.

## 9. Related documents

- [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md)
- [04_SELF_IMPROVEMENT_ENGINE.md](04_SELF_IMPROVEMENT_ENGINE.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
- [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md)
