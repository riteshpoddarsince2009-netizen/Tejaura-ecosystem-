# M2 Mission Engine Reliability, Failure Recovery & Concurrency Audit

**Status:** AUDIT COMPLETE — findings only. No production fixes were implemented.
**Date:** 2026-11-22
**Repository:** `riteshpoddarsince2009-netizen/Tejaura-ecosystem-`
**Branch audited:** `control-panel-prototype` at `66d96c3` (`feat(m2): enforce priority queue and domain reviews`)
**Owner authority:** L4. Agents remain capped at L3. Sensitive actions still require owner approval.

---

## 1. Executive summary

The Mission Engine can compile, start, persist, reconcile, and complete ordinary missions. The baseline suite passes, and the M2 benchmark completes 30 missions without failure. However, the audit found **two critical cancellation defects** and **several high-severity crash/restart defects** that mean the engine cannot yet be considered reliable under owner cancellation, process restart, or shutdown.

The most serious finding is that **mission cancellation is effectively a no-op for running child work once the root planning task has completed**. The mission is marked `cancelled`, and its steps are marked `cancelled`, but the actual delegation tasks and sandbox job continue and can complete. A second defect means that **even direct task cancellation does not stop the underlying sandbox execution job**, because the delegation cancellation signal is never passed into the execution engine.

The audit produced 10 dedicated audit tests: **8 pass, 2 fail**. The two failures are the cancellation defects, not test flakiness. Baseline tests remain **166/166 passing**.

**Recommendation:** do not start M3 until Critical findings C1 and C2 are fixed and re-tested. High findings H1–H4 should be addressed in the same reliability pass because they share the same missing cancellation/recovery linkage.

---

## 2. Scope and method

### 2.1 In scope

- Mission runtime loop and tick behavior
- CEO orchestrator: compile, start, reconcile, cancel, schedules, metrics
- Mission compiler and SQLite mission store
- Delegation engine: queue, claim, execute, retry, cancel, recovery
- Delegation store and execution-job store
- Sandbox executor and execution engine cancellation path
- Sensitive-action approval binding
- Mission events, checkpoints, and SSE resume
- In-process and multi-process concurrency assumptions

### 2.2 Out of scope

- Production deployment and real customer data
- Paid third-party AI providers (policy requires `false`; baseline tests confirm blocking)
- UI correctness beyond the mission/execution APIs
- Long-duration soak testing
- Horizontal multi-instance deployment (not configured in this environment; reviewed by code inspection only)

### 2.3 Method

1. Static inspection of the mission, delegation, execution, approval, and server-shutdown paths.
2. Targeted automated tests added under `control-plane/tests/audit/mission-reliability-audit.test.ts`.
3. Real Docker execution tests using `node:22-alpine`, `--network=none`, and a deliberately slow test file.
4. Baseline regression run (`npm test`), typecheck (`npx tsc --noEmit`), and M2 benchmark (`npm run bench:m2`).
5. No production code was changed.

### 2.4 Files inspected

- `control-plane/missions/mission-runtime.ts`
- `control-plane/missions/ceo-orchestrator.ts`
- `control-plane/missions/mission-compiler.ts`
- `control-plane/missions/sqlite-mission-store.ts`
- `control-plane/server/m2-routes.ts`
- `control-plane/server/create-control-plane-app.ts`
- `agents/delegation-engine.ts`
- `agents/delegation-store.ts`
- `agents/sandbox-executor.ts`
- `execution/agent-execution-engine.ts`
- `execution/container-sandbox-adapter.ts`
- `execution/container-runner.mjs`
- `core/approvals/approval-service.ts`
- `server.ts`

---

## 3. Findings

| ID | Severity | Finding | Evidence |
|---|---|---|---|
| C1 | Critical | Mission cancellation does not cancel child tasks after root planning completes | Audit test fails: engineering task ends `COMPLETED`, not `CANCELLED`; direct root cancel returns `TASK_ALREADY_TERMINAL` |
| C2 | Critical | Task cancellation does not stop the underlying sandbox execution job | Audit test fails: task is `CANCELLED`, container keeps running, execution job ends `completed` |
| H1 | High | Restart recovery re-executes interrupted work without checking whether the prior execution already completed | Audit test: executor called twice; first call still in flight when recovery requeued |
| H2 | High | Shutdown closes stores without draining or aborting delegation/sandbox work | `bundle.close()` closes stores synchronously; `server.ts` exits without waiting |
| H3 | High | Mission and delegation state are split across databases; start is not atomic | `startMission` creates delegation objective, then updates mission; crash window leaves orphan running tasks |
| H4 | High | No durable lease/owner identity for tasks; recovery assumes any `RUNNING` task belongs to this process | No worker/lease columns; `recoverInterruptedTasks` requeues all `ASSIGNED`/`RUNNING`/`RETRYING` |
| M1 | Medium | Mission status, event, and checkpoint writes are not atomic | `updateMission` → `appendMissionEvent` → `addCheckpoint` are separate writes |
| M2 | Medium | Retries have no backoff and can exhaust in one queue tick | Audit test: two attempts in 155 ms; task `FAILED` with `retry_count=1` |
| M3 | Medium | Restart recovery consumes the normal retry budget | `retry_count >= max_retries` → `RECOVERY_LIMIT_EXCEEDED` |
| M4 | Medium | Schedule advances even when compile/start fails; no retry for missed run | `next_run_at` updated unconditionally after error |
| M5 | Medium | Idempotency is optional; duplicate requests without a key create duplicate missions | Audit test: two identical no-key compiles create two missions |
| M6 | Medium | Approval verification passes approval values back to itself instead of current task values | `action: approval.action`, `environment: approval.environment` in verify call |
| M7 | Medium | Multi-process concurrency is not safe; in-process limit only holds because of single-threaded claim loop | `countActiveTasks()` then `claimNextQueuedTask()` is not atomic across processes |
| L1 | Low | Same idempotency key with a different instruction silently returns the old mission | No payload hash/mismatch check |
| L2 | Low | Mission cancellation does not disable recurring schedules | Cancel only affects the current mission |
| L3 | Low | Checkpoint sequence allocation is read-then-write | Concurrent writers can allocate duplicate sequence numbers |
| L4 | Low | Reconciliation fallback can misattribute tasks when multiple tasks share agent/action | Fallback match by `agent_id` + `action` |

---

## 4. Detailed findings

### C1 — Mission cancellation does not cancel child tasks after planning completes

**Severity:** Critical
**Status:** Confirmed by failing audit test and code inspection.

`CeoOrchestrator.cancelMission` finds the root delegation task and calls `cancelTask(root.task_id)`:

```ts
// control-plane/missions/ceo-orchestrator.ts:751-763
const root = tasks.find((task) => task.parent_task_id === null);
if (root) {
  this.delegationEngine.cancelTask(root.task_id, { actor, correlation_id }, reason);
}
```

The return value is ignored. `DelegationEngine.cancelTask` returns immediately when the task is terminal:

```ts
// agents/delegation-engine.ts:2802-2807
if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(task.status)) {
  return { ok: false, code: 'TASK_ALREADY_TERMINAL', ... };
}
```

The root CEO planning task completes as soon as it has created the child tasks. After that point, every mission cancellation takes the `TASK_ALREADY_TERMINAL` path and **never traverses the root's children**. The mission is still marked `cancelled` and its steps are marked `cancelled`, so the API and UI report success while the real work continues.

**Observed in audit test:**

- Root task status at cancel time: `COMPLETED`
- Direct `cancelTask(root)` result: `TASK_ALREADY_TERMINAL`
- Engineering task status at cancel time: `RUNNING` (not `CANCELLED`)
- Engineering task status after execution: `COMPLETED`
- Sandbox container still present immediately after mission cancellation
- Execution job ended `completed`

**Impact:** An owner can cancel a mission and still have code-writing, test execution, or other delegated work continue and produce side effects. This directly violates the owner-control guarantee.

**Suggested remediation (not implemented):** Cancel all non-terminal tasks in the mission's delegation project, or make `cancelTask` traverse descendants even when the supplied root is terminal. Also treat a failed delegation cancellation as a mission-cancel failure rather than silently marking the mission cancelled.

---

### C2 — Task cancellation does not stop the underlying sandbox execution job

**Severity:** Critical
**Status:** Confirmed by failing audit test and code inspection.

`AgentSandboxExecutor.runEngineeringTask` accepts an `AbortSignal` but never passes it into `AgentExecutionEngine.runJob`:

```ts
// agents/sandbox-executor.ts:49-54
async runEngineeringTask(params: {
  task: DelegationTaskRecord;
  agentId: string;
  input: Record<string, unknown>;
  signal: AbortSignal;
}): Promise<...>

// agents/sandbox-executor.ts:159-163
const outcome = await this.executionEngine.runJob(submit.job.job_id, {
  agent,
  tools,
  correlation_id: params.task.correlation_id,
});
```

The execution engine creates its own controller and only aborts it on execution-job cancellation or timeout:

```ts
// execution/agent-execution-engine.ts:721-747
const controller = new AbortController();
this.activeControllers.set(job.job_id, controller);
...
outcome = await adapter.execute(..., controller.signal);
```

`DelegationEngine.cancelOne` aborts the delegation controller, but that controller is not connected to the execution engine controller:

```ts
// agents/delegation-engine.ts:2869
this.activeControllers.get(latest.task_id)?.abort(new Error(reason));
```

There is an owner-only execution cancellation endpoint:

```ts
// control-plane/server/create-control-plane-app.ts:2928-2951
'/api/execution/jobs/:id/cancel' → executionEngine.cancelJob(...)
```

But mission cancellation never calls it, and the execution job ID is not returned by `runEngineeringTask` or exposed in mission detail. The only way to stop the job today is to discover the job ID separately and call the execution endpoint directly.

**Observed in audit test (direct task cancel):**

- Delegation task status: `CANCELLED`
- Sandbox container still present immediately after cancellation
- Execution job status after completion: `completed`

**Impact:** A cancelled task can still write files and run commands inside the sandbox until the job finishes or times out. This is a sensitive-action idempotency and owner-control failure.

**Suggested remediation (not implemented):** Propagate the delegation `AbortSignal` into the execution engine (or register the execution controller with the delegation controller), return/store the execution job ID on the task, and have mission/task cancellation call `executionEngine.cancelJob` for the linked job before marking the mission cancelled.

---

### H1 — Restart recovery re-executes interrupted work without checking the prior execution

**Severity:** High
**Status:** Confirmed by audit test.

On startup, `recoverInterruptedTasks` requeues every `ASSIGNED`, `RUNNING`, or `RETRYING` task:

```ts
// agents/delegation-store.ts:641-686
const wasExecuting = ['ASSIGNED', 'RUNNING', 'RETRYING'].includes(row.status);
...
status: 'QUEUED',
retryCount: wasExecuting ? row.retry_count + 1 : row.retry_count,
```

The execution job idempotency key includes `retry_count`:

```ts
// agents/sandbox-executor.ts:122
idempotency_key: `${params.task.task_id}:engineering:${params.task.retry_count}`,
```

So after recovery increments `retry_count`, a **new execution job** is created. The engine does not check whether the prior execution job already completed, nor whether its container is still running. A crash after a side effect but before task completion causes the side effect to be repeated.

**Observed in audit test:** a blocked engineering execution was interrupted by closing the delegation store, simulating a crash. Recovery requeued the task with `retry_count=1`. Releasing the first execution and running the new engine produced **two executor calls**; the task then completed. The first call was still in flight when recovery requeued it.

**Impact:** Duplicate file writes, duplicate test runs, and potentially duplicate external side effects after any crash/restart during execution.

**Suggested remediation (not implemented):** Make execution idempotency independent of recovery retry count; reconcile prior execution jobs before requeueing; require an explicit “unknown outcome” state and owner-visible recovery decision for non-idempotent actions.

---

### H2 — Shutdown closes stores without draining or aborting work

**Severity:** High
**Status:** Code-confirmed; not exercised end-to-end as a separate test.

`bundle.close()` stops timers and closes stores synchronously:

```ts
// control-plane/server/create-control-plane-app.ts:3930-3938
close: () => {
  missionRuntime.stop();
  orchestrator.stopWorkerLoop();
  delegationStore.close();
  conversationService.close();
  ...
  missionStore.close();
  store.close();
},
```

There is no delegation-engine shutdown, no abort of active delegation controllers, and no await for in-flight sandbox jobs. `server.ts` calls `bundle.close()` and then exits from the HTTP server close callback:

```ts
// server.ts:68-72
const shutdown = (): void => {
  bundle.close();
  server.close(() => {
    process.exit(0);
  });
};
```

**Impact:** During deploy/restart, an in-flight `docker run` child can be orphaned and continue after Node exits. The task may also attempt to persist to a closed database, producing lost updates or unhandled errors. The next process then requeues the task and can duplicate the side effect (H1).

**Suggested remediation (not implemented):** Add an async shutdown path that stops accepting new work, aborts active delegation/execution controllers, waits for container cleanup, persists terminal or “interrupted” state, and only then closes stores.

---

### H3 — Mission and delegation state are split across databases; start is not atomic

**Severity:** High
**Status:** Code-confirmed.

`startMission` creates the delegation objective first and then updates the mission:

```ts
// control-plane/missions/ceo-orchestrator.ts:267-307
const created = this.delegationEngine.createObjective(...);
...
const updated = this.store.updateMission({
  status: 'running',
  delegationProjectId: created.data.project.project_id,
  ...
});
```

The mission store and delegation store are separate SQLite databases. A crash between these calls leaves:

- the mission still `compiled` with no `delegation_project_id`
- a live delegation project and root task, possibly already executing
- no runtime reconciliation, because the mission is not in `listActiveMissions`

The orphan task can complete, but the mission never reflects it. The owner must manually start the mission again; the idempotency key may recover the existing root task, but only if the owner retries.

**Impact:** Orphaned work and inconsistent mission status after a crash in the start path.

**Suggested remediation (not implemented):** Add a durable “starting” state with recovery, or use a single transactional store/outbox for mission start. On startup, scan for compiled missions with delegation projects and reconcile them.

---

### H4 — No durable lease/owner identity; recovery assumes all running tasks are local

**Severity:** High
**Status:** Code-confirmed.

Delegation tasks have `started_at`, `updated_at`, and `status`, but no `lease_owner`, `worker_id`, or lease expiry. `recoverInterruptedTasks` requeues every `ASSIGNED`/`RUNNING`/`RETRYING` task on any process start. `listStaleTasks` only creates alerts; it does not recover or fence tasks.

**Impact:** If two instances ever share the database, starting the second instance can requeue tasks actively running in the first. Combined with C2 (no execution cancellation), both instances can execute the same task. The current single-process deployment avoids this by convention, not by an enforced lease.

**Suggested remediation (not implemented):** Add a fencing token/lease owner to each task, claim with `UPDATE ... WHERE status='QUEUED' AND lease_owner IS NULL`, recover only expired leases, and reject writes from stale owners.

---

### M1 — Mission status, event, and checkpoint writes are not atomic

**Severity:** Medium
**Status:** Code-confirmed.

Reconciliation updates the mission, then appends an event, then adds a checkpoint:

```ts
// control-plane/missions/ceo-orchestrator.ts:556-613
const updated = this.store.updateMission({...});
if (updated && statusChanged) {
  this.store.appendMissionEvent({...});
  this.auditLogger.logEvent({...});
}
if (updated) {
  this.addCheckpoint({...});
}
```

`cancelMission` has the same pattern. A crash between writes can leave a terminal mission with no terminal event or checkpoint. `createMission` is transactional; delegation `updateTask` is transactional with its event. Mission status transitions are not.

**Impact:** Incomplete audit trail and SSE clients that miss a terminal transition after a crash.

**Suggested remediation (not implemented):** Put mission update, event append, and checkpoint insert in one SQLite transaction.

---

### M2 — Retries have no backoff and can exhaust in one tick

**Severity:** Medium
**Status:** Confirmed by audit test.

`failTask` transitions `RETRYING` → `QUEUED` immediately:

```ts
// agents/delegation-engine.ts:2556-2575
const retrying = this.transition(latest, 'RETRYING', ...);
if (retrying) {
  const queued = this.transition(retrying, 'QUEUED', ...);
}
```

`processQueue` loops and can claim the same task again in the same call:

```ts
// agents/delegation-engine.ts:540-553
while (processedTasks.length < requested) {
  ...
  const processed = await Promise.all(batch.map((task) => this.executeTask(task)));
  ...
}
```

**Observed in audit test:** engineering failed with a retryable sandbox error; two attempts ran in **155 ms**, `retry_count=1`, task `FAILED`. There is no delay or `next_attempt_at`.

**Impact:** A transient failure can burn all retries instantly, and a systemic failure can create a tight retry loop across ticks.

**Suggested remediation (not implemented):** Add exponential backoff with a persisted `next_attempt_at`, and exclude retry-delayed tasks from the current tick.

---

### M3 — Restart recovery consumes the normal retry budget

**Severity:** Medium
**Status:** Code-confirmed.

Recovery treats an interrupted execution as a retry and increments `retry_count`. If the task is already at `max_retries`, it is failed with `RECOVERY_LIMIT_EXCEEDED`:

```ts
// agents/delegation-store.ts:642-665
if (wasExecuting && row.retry_count >= row.max_retries) {
  ... status: 'FAILED', code: 'RECOVERY_LIMIT_EXCEEDED'
}
```

Engineering has `max_retries: 1`. A crash during the first attempt consumes the only retry; a second crash fails the task permanently, even if the work is safe to retry.

**Impact:** Legitimate work is lost after repeated deploys/restarts.

**Suggested remediation (not implemented):** Track recovery attempts separately from business retries, or make recovery policy explicit per action/risk level.

---

### M4 — Schedule advances even when compile/start fails

**Severity:** Medium
**Status:** Code-confirmed.

`tickMissionSchedules` records `error` but always advances `next_run_at`:

```ts
// control-plane/missions/ceo-orchestrator.ts:861-885
if (!compiledMission.ok) {
  error = compiledMission.error;
} else {
  ...
  if (!started.ok) error = started.error;
}
const nextRunAt = new Date(now.getTime() + schedule.interval_seconds * 1000).toISOString();
const updated = this.store.updateMissionSchedule({ nextRunAt, ... });
```

A failed run is skipped until the next interval, with no retry and no owner alert beyond the tick error report.

**Impact:** A transient failure can silently skip a scheduled mission.

**Suggested remediation (not implemented):** Keep the due slot retryable for a bounded number of attempts, or surface a durable schedule failure alert.

---

### M5 — Idempotency is optional; duplicate requests without a key create duplicates

**Severity:** Medium
**Status:** Confirmed by audit test.

The compile route accepts a missing `idempotency_key`:

```ts
// control-plane/server/m2-routes.ts:104-118
idempotency_key: sanitizeString(req.body.idempotency_key, 2, 200) ?? null,
```

The compiler deduplicates only when a key is present:

```ts
// control-plane/missions/mission-compiler.ts:382-395
const existing = input.idempotency_key
  ? this.store.getMissionByIdempotencyKey(ctx.actor.id, input.idempotency_key)
  : null;
```

**Observed in audit test:** two identical compile requests with no key created **two distinct missions**; the same request with a key returned the same mission and `duplicate: true`.

**Impact:** A client retry after a network timeout can create duplicate missions and duplicate work unless every caller supplies a key.

**Suggested remediation (not implemented):** Require an idempotency key for compile/trigger, or derive a server-side request hash for a short deduplication window.

---

### M6 — Approval verification passes approval values back to itself

**Severity:** Medium
**Status:** Code-confirmed.

The delegation engine verifies an approval using values taken from the approval record, not the current task:

```ts
// agents/delegation-engine.ts:645-654
const consumed = this.approvals.verifyAndConsumeApproval({
  approval_id: approval.id,
  task_id: running.task_id,
  action: approval.action,
  resource_id: running.resource_id,
  required_scope: approval.scope.permissions[0] ?? 'agent:plan',
  environment: approval.environment,
  ...
});
```

`verifyAndConsumeApproval` independently checks `task_id` and `resource_id`, and the approval service itself validates action/environment/scope against the supplied values. But because the caller supplies the approval's own action, environment, and first permission, those checks are tautological. If a task's action or environment changes after approval (through a future admin path, direct DB change, or multi-process bug), the old approval can still be accepted as long as the resource ID matches.

**Impact:** Weakened defense-in-depth for sensitive-action approval binding. Not currently reachable through a supported task-update API, but it undermines the “approval is bound to the action” invariant.

**Suggested remediation (not implemented):** Pass `running.action`, `running.environment`, and the action catalog's required scope into verification, and reject if the task changed after approval.

---

### M7 — Multi-process concurrency is not safe

**Severity:** Medium (High if multiple instances are ever deployed)
**Status:** Code-confirmed; in-process limit test passes.

`processQueue` checks the active count and then claims:

```ts
// agents/delegation-engine.ts:542-548
while (
  batch.length < requested - processedTasks.length &&
  this.store.countActiveTasks() < this.maxConcurrentTasks
) {
  const task = this.store.claimNextQueuedTask(this.clock().toISOString());
```

`claimNextQueuedTask` is a `SELECT` followed by an `UPDATE`:

```ts
// agents/delegation-store.ts:458-485
SELECT ... WHERE status = 'QUEUED' ... LIMIT 1
...
UPDATE ... WHERE task_id = ? AND status = 'QUEUED' ...
```

Within one Node process, the synchronous claim loop holds the configured limit. The audit test with two concurrent `processQueue` calls observed exactly **4 active tasks** for `maxConcurrentTasks=4`, and all 8 tasks completed. Across processes, both instances can read the same count and claim different tasks, exceeding the limit. Mission reconciliation and checkpoint sequence allocation are also uncoordinated across processes.

**Impact:** Over-concurrency, duplicate reconciliation events, and duplicate checkpoint sequences if the service is scaled horizontally.

**Suggested remediation (not implemented):** Atomic claim with a lease and a database-enforced concurrency limit; single-writer reconciliation or optimistic version checks on every mission transition.

---

### L1 — Idempotency key does not bind to payload

**Severity:** Low
**Status:** Code-confirmed.

A replay with the same key but a different instruction returns the original mission. This is standard idempotency behavior, but there is no `IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_PAYLOAD` error. A client mistake can silently return an unrelated mission.

**Suggested remediation (not implemented):** Store a request hash and reject mismatches.

---

### L2 — Mission cancellation does not disable recurring schedules

**Severity:** Low
**Status:** Code-confirmed.

Cancelling a mission created by a schedule leaves the schedule enabled. The next interval creates a new mission. This may be intended, but the UI/API should make the distinction explicit.

**Suggested remediation (not implemented):** Offer “cancel mission only” vs “cancel mission and disable schedule”.

---

### L3 — Checkpoint sequence allocation is read-then-write

**Severity:** Low
**Status:** Code-confirmed.

`addCheckpoint` reads the latest sequence and inserts the next one:

```ts
// control-plane/missions/ceo-orchestrator.ts:991-1003
const existing = this.store.listMissionCheckpoints(missionId, 1);
const sequence = (existing[0]?.sequence ?? 0) + 1;
```

There is no unique constraint on `(mission_id, sequence)`. Concurrent writers can duplicate a sequence.

**Suggested remediation (not implemented):** Use a unique constraint and retry, or allocate inside a transaction.

---

### L4 — Reconciliation fallback can misattribute tasks

**Severity:** Low
**Status:** Code-confirmed.

Reconciliation first matches `task.input.mission_step_id === step.step_id`, then falls back to matching `agent_id` + `action`:

```ts
// control-plane/missions/ceo-orchestrator.ts:415-432
const fallback = byId ?? tasks.find(
  (task) => !usedTaskIds.has(task.task_id) &&
    task.agent_id === step.agent_id &&
    task.action === step.action &&
    !(isPlainObject(task.input) && task.input.mode === 'consolidate'),
);
```

If a mission has multiple tasks with the same agent/action, the fallback is order-dependent. The `mission_step_id` link is the reliable path; the fallback should be limited or removed.

**Suggested remediation (not implemented):** Require `mission_step_id` for reconciliation, or include a stable step key in the task input and match on it.

---

## 5. What works (positive controls)

The audit also confirmed several controls that should be preserved:

- **Owner-only cancellation:** `cancelMission` and `cancelTask` require `actor.type === 'owner'` and `trusted_authenticated === true`.
- **Owner-only execution cancellation:** `/api/execution/jobs/:id/cancel` requires owner auth and calls `executionEngine.cancelJob`.
- **Approval replay protection:** single-use approvals reject a second consumption; expired approvals reject; task/resource/scope mismatches reject.
- **Approval reviewer independence:** the approver must be the designated owner, not the requester, and not the executing actor.
- **Paid API blocking:** provider registration rejects paid third-party hosts; baseline tests pass.
- **Mission compile idempotency with a key:** the same key returns the same mission and `duplicate: true`.
- **Start replay:** starting an already-running mission returns the same delegation project and root task.
- **Queued cancellation:** cancelling before the root planning task completes cancels the mission, its steps, and the delegation tasks.
- **Concurrent mission isolation:** two research missions running together kept their tasks in separate projects and both completed.
- **In-process concurrency limit:** two concurrent `processQueue` calls held the configured limit of 4.
- **SSE resume:** reconnecting with `after_event_id`/`Last-Event-ID` replays only later persisted events in ascending order and emits `mission.terminal`.
- **Baseline quality:** `npm test` passes 166/166; `npx tsc --noEmit` passes; M2 benchmark completes 30 missions with 0 failures.

---

## 6. Test evidence

### 6.1 Audit test suite

Command:

```bash
npx tsx --test control-plane/tests/audit/mission-reliability-audit.test.ts
```

Result:

```text
tests 10
pass 8
fail 2
```

Passing audit tests:

1. Deduplicates missions only when an idempotency key is supplied.
2. Returns the same root task when start is replayed for a running mission.
3. Requeues an interrupted task on restart and executes it a second time. (This test passes while demonstrating the duplicate-execution defect.)
4. Retries a failing task immediately without backoff. (Passes while demonstrating the no-backoff defect.)
5. Runs two missions concurrently without crossing project tasks.
6. Keeps the configured concurrency limit for concurrent in-process queue workers.
7. Cancels a mission while the planning task is still queued.
8. Replays persisted SSE events after Last-Event-ID without losing ordering.

Failing audit tests:

**Failure 1 — mission cancellation does not stop the underlying sandbox job**

```text
AssertionError: Expected values to be strictly equal:
+ actual   'COMPLETED'
- expected 'CANCELLED'
```

The test also confirmed:

- root task was `COMPLETED` at cancel time
- direct root cancellation returned `TASK_ALREADY_TERMINAL`
- engineering task was not `CANCELLED` at cancel time
- sandbox container was still running immediately after cancellation
- an execution job ended `completed`

**Failure 2 — direct task cancellation does not stop the underlying sandbox job**

```text
AssertionError: Expected values to be strictly equal:
true !== false
```

The test confirmed:

- the delegation task became `CANCELLED`
- the sandbox container was still running immediately after cancellation
- at least one execution job ended `completed`

These are expected failures for the current implementation; they are the evidence for C1 and C2, not test instability.

### 6.2 Baseline regression

Command:

```bash
npm test
```

Result:

```text
tests 166
suites 40
pass 166
fail 0
```

### 6.3 Typecheck

Command:

```bash
npx tsc --noEmit
```

Result: exit code 0.

### 6.4 Benchmark

Command:

```bash
npm run bench:m2
```

Result:

```json
{
  "missions": 30,
  "compile": { "average_ms": 1.3, "p95_ms": 2.15 },
  "execution": {
    "total_ms": 3176,
    "ticks": 7,
    "missions_per_second": 9.45,
    "completed": 30,
    "failed": 0,
    "steps": 90
  }
}
```

The benchmark confirms the happy path is fast and deterministic. It does not exercise cancellation, crash recovery, or shutdown.

---

## 7. Reproduction notes

The audit tests are intentionally outside the default `npm test` glob (`control-plane/tests/*.test.ts`) so they do not change the standard suite. Run them explicitly:

```bash
npx tsx --test control-plane/tests/audit/mission-reliability-audit.test.ts
```

Docker tests require a working Docker daemon and the `node:22-alpine` image. The suite skips those tests if Docker is unavailable. In this environment, Docker 29.10.0 and `node:22-alpine` were available.

The failing tests use a deliberately slow test file (`setTimeout` 5–6 seconds) so the owner can cancel while the sandbox is genuinely running. The container check uses:

```bash
docker ps --filter name=tejaura-sbx- --format '{{.Names}}'
```

---

## 8. Recommended remediation order

This section is advisory only. No fixes were implemented.

1. **C1 — Fix mission cancellation traversal.** Cancel every non-terminal task in the mission's delegation project, or allow `cancelTask` to traverse descendants of a terminal root. Do not mark the mission cancelled if delegation cancellation failed.
2. **C2 — Link task cancellation to execution cancellation.** Pass the delegation signal into `runJob`, or register the execution job's controller with the delegation controller. Store the execution job ID on the delegation task and call `cancelJob` during mission/task cancellation. Verify the container is gone before returning success.
3. **H1/H2 — Make recovery and shutdown safe.** Add a durable “interrupted/unknown outcome” state, reconcile prior execution jobs before requeueing, and implement an async shutdown that aborts and waits for sandbox cleanup.
4. **H3/H4 — Add atomic start and leases.** Introduce a durable starting state or outbox, and add lease owner/fencing tokens so only one worker can run a task.
5. **M1 — Make mission transitions transactional.** Wrap mission update + event + checkpoint in one transaction.
6. **M2/M3/M4 — Add backoff and recovery policy.** Persist `next_attempt_at`, separate recovery attempts from business retries, and make schedule failures retryable.
7. **M5/M6/M7 — Harden API and multi-process behavior.** Require idempotency keys, bind approvals to current task values, and add atomic claims if horizontal scaling is planned.

Suggested regression tests to add with the fixes:

- Cancel after root planning completes, with a real sandbox job running; assert task `CANCELLED`, container gone, execution job `cancelled`, no file changes after cancel.
- Cancel directly on a running engineering task; same assertions.
- Crash during a sandbox job, restart, and assert the engine reconciles the prior job before re-executing.
- SIGTERM during a sandbox job; assert the process waits for cleanup and the next start does not duplicate work.
- Concurrent start/cancel/reconcile races; assert one terminal state and one terminal event.

---

## 9. Residual risks and limitations

- The audit ran on a single host with a single control-plane process. Multi-process behavior was reviewed by code inspection; it was not deployed or soak-tested.
- Docker was available with `--network=none`; no allowlisted egress was tested.
- The real sandbox tests used a synthetic slow test file, not production workloads.
- The audit did not test long-running missions (hours/days), disk-full conditions, SQLite corruption, or host reboot.
- The audit did not modify production code, so the failing tests remain failing until a remediation milestone is approved.
- PR #5 (`feat: complete Phase 2.1 control panel prototype`) is open on `main` from `control-panel-prototype` at `66d96c3`. This audit did not create a new PR.

---

## 10. Conclusion

The happy path is solid: compile, start, persist, reconcile, complete, SSE resume, owner auth, approval replay protection, and in-process concurrency all behave as designed. The failure paths are not yet safe.

The engine currently cannot guarantee that an owner cancellation stops work, that a restart does not duplicate work, or that shutdown leaves no orphaned sandbox job. Those are core reliability guarantees for an autonomous business-operations platform with L4 owner authority. **M3 should not start until C1 and C2 are fixed and the failing audit tests pass, with H1–H4 addressed in the same reliability pass.**

**Owner decision requested:** approve a remediation milestone for C1/C2/H1–H4, or direct a narrower fix order.
