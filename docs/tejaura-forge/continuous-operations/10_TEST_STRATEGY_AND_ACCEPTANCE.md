# Test Strategy and Acceptance

**Status:** Proposed. The current suite covers the existing prototype and core foundations,
not the continuous-operations features described here.

---

## 1. Test principles

- Test real code paths; do not replace the system under test with mocks.
- Use real SQLite, real leases, real files, and real process boundaries where possible.
- Use fault injection for failure paths that cannot be produced by normal calls.
- A test that only checks a UI label does not prove a backend capability.
- A green unit test does not prove durability across restart.
- A passing test in a dev process does not prove a supervised production runtime.
- Every security claim needs a negative test.
- Every evidence claim needs a source check.

## 2. Test layers

| Layer | Scope | Examples |
|---|---|---|
| Unit | Pure logic and service rules | priority aging, retry classification, checkpoint checksum |
| Contract | Types, schemas, events, error codes | task event schema, approval subject, metric sample |
| Integration | API + DB + worker + supervisor | two workers, lease expiry, outbox delivery |
| Fault injection | Crash, timeout, lock, disk, network | kill after claim, kill after checkpoint |
| Security | Negative paths and isolation | cross-product denial, self-approval, secret redaction |
| Browser E2E | Owner flows and accessibility | live progress, pause, approve, mobile |
| Load/soak | Throughput and stability | queue depth, p95 claim, 24h soak |
| Evaluation | Self-improvement correctness | baseline vs candidate, holdout, rollback |

## 3. Unit tests

### 3.1 Queue and scheduling

- priority ordering;
- aging prevents starvation;
- interactive reserved capacity;
- queue class weights;
- schedule slot key is deterministic;
- missed-run policy;
- timezone/DST handling;
- pause blocks claim.

### 3.2 Leases and recovery

- one lease per task;
- lease expiry requeues;
- heartbeat extends lease;
- stale lease cannot complete;
- worker drain releases or finishes;
- abandoned lease recovery is idempotent.

### 3.3 Retries and checkpoints

- transient error retries;
- validation error does not retry;
- non-idempotent external effect blocks automatic retry;
- backoff is bounded and jittered;
- deadline prevents useless retry;
- checkpoint checksum validation;
- resume from last checkpoint;
- invalid checkpoint fails closed.

### 3.4 Resources

- model slot lease;
- sandbox slot lease;
- connector rate limit;
- resource lease expiry;
- conflict denied.

### 3.5 Growth and evidence

- metric requires definition and source;
- stale sample labelled;
- missing sample is not zero;
- estimate labelled;
- report shows missing data.

## 4. Contract tests

- task status vocabulary unchanged or explicitly migrated;
- event envelope fields;
- approval subject/version;
- decision reason separate from request reason;
- idempotency key behavior;
- error codes match routes;
- no route returns an undocumented code;
- no client method sends an undocumented header.

H1–H6 contract tests from the core plan remain mandatory.

## 5. Integration tests

### 5.1 API and worker

- API persists task before acknowledgement;
- worker claims and completes;
- progress events replay;
- cancel aborts handler;
- approval resume executes once;
- worker restart recovers;
- API restart does not lose queued work;
- host stop stops work and restart recovers.

### 5.2 Two-worker concurrency

- two workers cannot claim the same task;
- both see one queue item;
- one lease wins;
- the loser retries claim;
- no duplicate terminal event;
- no duplicate external effect.

### 5.3 Outbox

- event written in the same transaction as the task;
- consumer receives once;
- duplicate delivery is idempotent;
- failed delivery retries;
- dead-letter after budget;
- event replay does not duplicate a task.

### 5.4 Product isolation

- product A cannot read product B task;
- product A cannot read product B memory;
- central aggregate excludes private content;
- cross-product grant is explicit and audited;
- paused product creates no new task.

### 5.5 Growth connectors

- connector read success;
- connector timeout;
- connector revocation;
- rate limit;
- stale data;
- source record missing;
- metric calculation failure;
- report labels stale/missing.

## 6. Fault injection

| Fault | Expected behavior |
|---|---|
| Kill worker after claim, before checkpoint | Lease expires; task requeues; no duplicate external effect |
| Kill worker after checkpoint | Task resumes from checkpoint |
| Kill API during task | Worker continues if separate; API recovers read state |
| Stop host | Work stops; on restart, leases recover and schedules catch up by policy |
| Database locked | Claim/complete fails closed or retries; no lost task |
| Disk full | Audit/checkpoint failure blocks privileged action |
| Model timeout | Retry or fail honestly; no fabricated answer |
| Connector 500 | Retry with backoff; mark stale |
| Connector 429 | Respect rate limit; no hammering |
| Audit write failure | Deny action |
| Approval store failure | Deny action |
| Clock skew | Reject invalid timestamps; do not reorder incorrectly |
| Duplicate event | One effect |
| Duplicate idempotency key with different body | `IDEMPOTENCY_KEY_REUSED` |
| Stale `If-Match` | `VERSION_CONFLICT` |
| Emergency pause during run | Stop claim; cancel/checkpoint running work |
| Publish grant expires before execution | `PUBLISH_GRANT_EXPIRED` |
| Content hash changes after approval | `PUBLISH_CONTENT_MISMATCH` |

## 7. Security tests

- unknown action denied;
- missing scope denied;
- wildcard scope denied;
- wrong environment denied;
- cross-product denied;
- self-approval denied;
- self-grant denied;
- agent cannot decide approval;
- expired approval denied;
- consumed approval denied;
- stale approval version denied;
- audit failure blocks;
- secret redaction in logs, checkpoints, reports, events;
- SSRF and redirect blocked;
- connector revocation blocks read;
- publish without grant denied;
- paid provider without budget denied;
- emergency pause owner-only;
- agent cannot pause/resume;
- no production deploy by agent;
- no public publish by agent without grant.

## 8. Browser E2E and accessibility

- owner sees live progress;
- owner cancels;
- owner approves/rejects;
- owner pauses and resumes;
- product switch does not leak context;
- mobile 390px layout;
- keyboard navigation;
- focus trap in approval sheet;
- axe WCAG 2.2 AA;
- no horizontal overflow at 390/768/1024/1440;
- sample data label is honest;
- error states are visible and retryable.

## 9. Load and soak

- queue throughput at expected load;
- p95 claim latency;
- p95 terminal latency for interactive;
- worker saturation;
- database lock time;
- memory growth over 24h;
- checkpoint write rate;
- log volume and retention;
- connector rate limits;
- model slot saturation;
- recovery after load spike.

Use test data, not production data. A load test is not a production readiness claim.

## 10. Self-improvement evaluation

- baseline vs candidate on fixed tests;
- holdout set not visible to implementer;
- multiple trials and confidence;
- guardrail regression rejects;
- independent reviewer separation;
- implementer cannot edit tests;
- security review can block;
- rollback restores previous behavior;
- post-apply regression pauses/rolls back;
- outcome recorded.

## 11. CI and local suite

The existing CI runs typecheck, unit tests, production build, and browser tests. Continuous
operations needs additional jobs:

| Job | Purpose |
|---|---|
| `typecheck` | TypeScript |
| `unit` | Node test suites |
| `contract` | Schema and event contracts |
| `integration-sqlite` | Two-worker, lease, outbox |
| `fault-injection` | Crash/recovery |
| `security` | Negative tests |
| `browser` | Playwright |
| `load` | Bounded load test |
| `docs-lint` | Links and status labels |

CI must not deploy or publish. CI artifacts are test evidence, not production releases.

## 12. Acceptance criteria

### CO-1

- two workers, one task, one execution;
- worker crash recovery;
- checkpoint resume;
- pause stops claims;
- no secret in logs/checkpoints;
- owner can inspect progress.

### CO-2

- product isolation;
- central aggregate no private content;
- paused product no new background work;
- real persisted product operations read model.

### CO-3

- schedule slot once;
- event delivery once;
- approval resume once;
- background survives browser close;
- background survives API/worker restart;
- background stops on host stop and says so.

### CO-4

- one real signal per product;
- source and freshness for every metric;
- incident lifecycle;
- missing data labelled.

### CO-5

- proposal cannot apply itself;
- independent QA/security;
- L2 sandbox only;
- L3/L4 owner gate;
- rollback tested.

### CO-6

- draft-to-publish audited;
- grant expiry/revocation;
- content hash check;
- no paid promotion without owner.

### CO-7

- security acceptance matrix;
- backup/restore drill;
- load/soak evidence;
- fault injection evidence;
- owner acceptance;
- production deploy remains separate.

## 13. Current test baseline

At the inspected baseline:

- `npm test`: 130 tests, 122 pass, 8 skipped, 0 fail;
- `npm run test:e2e`: 91 Playwright tests pass;
- `npm run build`: pass;
- axe: 0 violations on the covered routes;
- no horizontal overflow at the covered viewports.

These results cover the existing prototype and core foundation. They do **not** cover any
continuous-operations feature in this package.

## 14. Related documents

- [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md)
- [04_SELF_IMPROVEMENT_ENGINE.md](04_SELF_IMPROVEMENT_ENGINE.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
- [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md)
