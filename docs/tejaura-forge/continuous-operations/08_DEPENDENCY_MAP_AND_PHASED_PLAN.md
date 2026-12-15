# Dependency Map and Phased Plan

**Status:** Proposed. No phase has started. This is not a production-readiness claim.

---

## 1. Dependency graph

```mermaid
flowchart TB
  H[H1–H6 closure] --> M2[M2 conversation persistence]
  H --> M3[M3 project read model]
  M2 --> M4[M4 chat orchestration]
  M3 --> M5[M5 evidence and memory]
  M4 --> M6[M6 provider connections]
  M5 --> M7[M7 tool gateway]
  M6 --> M8[M8 mission compiler]
  M7 --> M8
  M8 --> M9[M9 business workflows]
  M9 --> M10[M10 specialised agents]
  M10 --> M11[M11 analytics and improvement]
  M9 --> PO[Product Operations PO-1..PO-5]
  M11 --> CO1[CO-1 Execution substrate]
  PO --> CO2[CO-2 Product operations runtime]
  CO1 --> CO3[CO-3 Background scheduling and triggers]
  CO2 --> CO3
  CO3 --> CO4[CO-4 Monitoring, incidents, growth signals]
  CO4 --> CO5[CO-5 Self-improvement engine]
  CO5 --> CO6[CO-6 Business growth operations]
  CO6 --> CO7[CO-7 Integration and production readiness]
```

Rules:

- Do not start CO-1 until H1–H6 are closed for the dependent domain and the core task/lease
  contract is frozen.
- Do not start CO-2 until the Product Operations registry read model exists.
- Do not start CO-3 until the execution substrate has a supervised worker and durable outbox.
- Do not start CO-5 until evidence, independent review, and rollback exist.
- Do not start CO-6 until publishing grants and connector permissions exist.
- CO-7 is not a production deploy. It is the evidence package the owner reviews before any
  release decision.

## 2. Separation of concerns

| Layer | What it means | Deliverable |
|---|---|---|
| Architecture design | Contracts, invariants, data model, threat model, non-claims | This package |
| Implementation | Code, migrations, routes, workers, tests behind feature flags | CO-1 to CO-6 |
| Integration | API/UI/worker/connector integration; real data paths | CO-3, CO-4, CO-6 |
| Production readiness | Security, backup, load, fault, observability, owner acceptance | CO-7 |

Design approval does not authorise implementation. Implementation does not authorise
production. Integration does not authorise public operation.

## 3. Phase summary

| Phase | Outcome | Depends on | Owner gate | Exit evidence |
|---|---|---|---|---|
| CO-0 | Architecture review | This package | Approve scope | Signed review checklist |
| CO-1 | Durable execution substrate | H1–H6, core task/lease contract, migrations 11–14 applied with runtime off | Approve schema | Two-worker crash/recovery tests |
| CO-2 | Product operations runtime | Product Operations registry | Approve product scope | Product isolation tests |
| CO-3 | Background scheduling and triggers | CO-1, CO-2 | Approve background work | 24h background test |
| CO-4 | Monitoring, incidents, growth signals | CO-3, connectors | Approve each connector | Real signal with provenance |
| CO-5 | Self-improvement engine | CO-4, QA/security, rollback | Approve change policy | Baseline vs candidate evidence |
| CO-6 | Business growth operations | CO-4, publishing grants | Approve channels/budgets | Draft-to-publish audit trail |
| CO-7 | Integration and production readiness | CO-1..CO-6 | Owner release decision | Security, load, fault, restore evidence |

### 3.1 Migration order versus feature order

Migration order is fixed: core 5–10, Product Operations 11–14, Continuous Operations 15–20.
Feature enablement order is different: Interactive Mode (CO-1) is enabled before Background
Mode (CO-3), and Self-Improvement (CO-5) comes later.

The Product Operations schema (11–14) may be applied before CO-1 while its runtime feature
flag stays off. Applying a schema does not enable a mode, a connector, or a public surface.

## 4. CO-0 — Architecture review

**Objective:** approve, reject, or narrow this design before code.

**Deliverables:**

- this package;
- owner decisions on products, connectors, budgets, hosting, and risk;
- migration registry approval;
- threat model review;
- explicit non-claims.

**Exit criteria:**

- owner signs the review checklist;
- H1–H6 dependency is accepted;
- no code, migration, or route has been added.

## 5. CO-1 — Durable execution substrate

**Objective:** make the queue, workers, leases, checkpoints, logs, and resource limits
durable across processes, and deliver **Interactive Mode first**. Background and
self-improvement feature flags stay off.

**Scope:**

- migration 15;
- worker registry;
- cross-process resource leases;
- task checkpoints;
- task logs and progress;
- dead-letter;
- outbox and idempotent consumers;
- global pause;
- feature flags default off;
- Interactive Mode enabled behind its own flag;
- Background and Self-Improvement modes disabled.

**Tests:**

- two workers cannot claim the same task;
- worker crash and lease expiry recovery;
- checkpoint replay;
- resource lease conflict;
- pause stops claims;
- duplicate event delivery has one effect;
- no secret in logs/checkpoints.

**Exit criteria:**

- a task survives an API restart and a worker crash;
- a task does not survive a host stop, and the system says so;
- no task executes twice from the same lease;
- owner can inspect progress and checkpoints;
- interactive requests meet the agreed latency budget on the tested host;
- no background or self-improvement work runs yet.

## 6. CO-2 — Product operations runtime

**Objective:** turn the Product Operations registry and sample UI into a product-scoped read
model and task/schedule scope.

**Scope:**

- product operations migrations 11–14 (renumbered);
- product/team read model;
- product-scoped tasks and schedules;
- product memory and objectives;
- central aggregate read model;
- product pause.

**Tests:**

- product isolation;
- cross-product access denied;
- paused product creates no background work;
- central aggregate does not expose private content;
- schedule slot idempotency.

**Exit criteria:**

- owner can see each product's operations from real persisted data;
- no product context leaks into another product;
- the UI labels sample vs real data honestly.

## 7. CO-3 — Background scheduling and triggers

**Objective:** run scheduled and event-driven work continuously on the supported runtime.

**Scope:**

- cron/interval/timezone schedules;
- missed-run policy;
- event subscriptions from outbox;
- approval resume;
- worker supervisor integration;
- queue classes and aging;
- background runner independent of the browser.

**Tests:**

- due schedule creates one task per slot;
- missed schedule is recorded;
- event delivery is idempotent;
- approval resume executes once;
- interactive work is not starved;
- host restart recovery;
- global pause.

**Exit criteria:**

- background work continues after the browser closes;
- background work recovers after a worker/API restart;
- background work stops when the host stops, and the UI says so;
- no duplicate schedule slot.

## 8. CO-4 — Monitoring, incidents, and growth signals

**Objective:** ingest real product and growth signals with provenance, open incidents, and
produce evidence-backed reports.

**Scope:**

- read-only connectors;
- health samples;
- incident lifecycle;
- metric definitions and samples;
- freshness and missing-data states;
- product and central reports.

**Tests:**

- missing source is `unknown`, not healthy;
- stale data is labelled;
- incident deduplication;
- recovery verification;
- connector revocation;
- product isolation;
- no fabricated metric.

**Exit criteria:**

- at least one real signal per approved product;
- every metric has a source and window;
- incidents are actionable and audited;
- reports show missing and stale data.

## 9. CO-5 — Self-improvement engine

**Objective:** detect, diagnose, propose, evaluate, review, apply, and roll back changes
within permission.

**Scope:**

- failure taxonomy and detector;
- proposal and evidence records;
- isolated experiment runner;
- baseline vs candidate comparison;
- independent QA/security review;
- change application and rollback;
- post-apply monitoring.

**Tests:**

- proposal cannot apply itself;
- implementer cannot edit tests;
- reviewer cannot be implementer;
- L2 cannot escape sandbox;
- L3/L4 requires owner;
- rollback restores behavior;
- regression triggers pause/rollback.

**Exit criteria:**

- one real sandbox improvement completes the full loop;
- a failed candidate is recorded and rejected;
- a rollback is exercised;
- no sensitive change applied by an agent.

## 10. CO-6 — Business growth operations

**Objective:** support SEO, performance, content, social, competitor, feedback, and analytics
work with evidence and publishing gates.

**Scope:**

- growth read models;
- content pipeline;
- social scheduling;
- competitor monitoring;
- feedback and support drafts;
- experiments;
- publishing grants and jobs;
- analytics reports.

**Tests:**

- missing source blocks claim;
- draft cannot publish without approval/grant;
- grant expiry/revocation;
- content hash mismatch denied;
- social rate limit;
- competitor source terms;
- PII redaction;
- report freshness.

**Exit criteria:**

- one draft-to-approved-publish flow is audited;
- one experiment produces a readout;
- one report cites every metric source;
- no paid promotion without owner approval.

## 11. CO-7 — Integration and production readiness

**Objective:** assemble the evidence needed for an owner release decision. This phase does
not deploy.

**Scope:**

- end-to-end integration;
- security review;
- backup and restore drill;
- load and soak tests;
- fault injection;
- observability and alerts;
- accessibility and mobile UI;
- runbooks;
- residual risk register;
- owner acceptance.

**Tests:**

- full browser suite;
- security acceptance matrix;
- restore from backup;
- 24h/72h soak within test budget;
- worker/host failure;
- database contention;
- secret redaction;
- emergency pause;
- no production deploy by an agent.

**Exit criteria:**

- owner reviews evidence and residual risks;
- rollback is tested;
- monitoring alerts are live in the test environment;
- production deployment remains a separate owner action.

## 12. Mapping to existing milestones

| Continuous phase | Core milestone | Product Operations phase |
|---|---|---|
| CO-0 | M0/M1 review | PO-0 |
| CO-1 | M2/M4 task/stream foundation | — |
| CO-2 | M3/M5 project and memory | PO-1 |
| CO-3 | M8/M9 workflow and scheduling | PO-2 |
| CO-4 | M9/M11 operations and analytics | PO-3 |
| CO-5 | M10/M11 agents and improvement | PO-5 |
| CO-6 | M9/M11 growth | PO-4/PO-5 |
| CO-7 | M12 hardening | — |

## 13. Rollback per phase

| Phase | Rollback |
|---|---|
| CO-1 | Feature flag off; stop worker pool; additive tables remain |
| CO-2 | Feature flag off; product read model hidden; no data deletion |
| CO-3 | Pause schedules; stop background runner; keep task records |
| CO-4 | Disable connector; mark data stale; keep incident history |
| CO-5 | Reject/rollback change; restore previous artifact; pause experiments |
| CO-6 | Revoke publishing grants; pause jobs; keep audit |
| CO-7 | Revert deployment in the test environment; no production action |

## 14. Related documents

- [00_ARCHITECTURE.md](00_ARCHITECTURE.md)
- [02_FAST_EXECUTION_INFRASTRUCTURE.md](02_FAST_EXECUTION_INFRASTRUCTURE.md)
- [09_INFRASTRUCTURE_AND_RUNTIME.md](09_INFRASTRUCTURE_AND_RUNTIME.md)
- [10_TEST_STRATEGY_AND_ACCEPTANCE.md](10_TEST_STRATEGY_AND_ACCEPTANCE.md)
- [11_LIMITATIONS_AND_REVIEW_CHECKLIST.md](11_LIMITATIONS_AND_REVIEW_CHECKLIST.md)
