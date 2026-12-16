# Limitations and Review Checklist

**Status:** Review gate. Nothing in this package authorises implementation, merge, deploy,
publish, payment, credential change, or destructive action.

---

## 1. Honest limitations

### 1.1 Current repository

- `STAGE3_MIGRATIONS` contains versions 1–4 only. Migrations 5–10 are design only.
- There is no conversation/message persistence or chat streaming implementation.
- H1–H6 remain open.
- The delegation queue is manually triggered; it is not continuously scheduled.
- The orchestrator worker loop runs inside the API process, not a supervised worker service.
- `ModelLifecycleManager` concurrency limits are in memory and per process.
- There is no worker registry, checkpoint table, task log table, resource lease table, or
  event outbox.
- Schedules are interval-only and owner-created; there is no cron, timezone, product scope, or
  missed-run policy.
- There is no product-scoped task/schedule/memory runtime.
- There is no monitoring connector, growth metric store, experiment runner, publishing
  workflow, or self-improvement engine.
- The JSONL audit is append-only by convention, not cryptographically tamper-proof.
- There is no step-up MFA for L4.
- CSRF origin/referer enforcement is incomplete per the Phase 2.4 review.
- SQLite content is plaintext at rest.
- There is no proven full backup/restore or disaster recovery.
- There is no production process supervisor, external watchdog, or multi-host queue.
- The preview URL is a development preview, not an execution host.

### 1.2 Design limits

- No exactly-once external effect is claimed.
- At-least-once execution requires idempotency or reconciliation.
- A stopped host stops background work.
- A model can be wrong even with evidence.
- A connector can be stale, incomplete, or revoked.
- A metric can be misleading without a definition and window.
- An experiment can be underpowered or confounded.
- A self-improvement evaluation can be gamed if role separation fails.
- A rollback that is not tested is not verified.
- A publishing grant is not a payment authorization.
- A policy action table is not implemented until the catalog, scope, tests, and audit exist.

### 1.3 Business and legal limits

- Search ranking, traffic, revenue, conversion, and campaign results are not guaranteed.
- Social automation must respect platform terms and rate limits.
- Competitor monitoring must use public sources and respect terms/copyright.
- Customer feedback may contain PII and requires retention/redaction policy.
- Financial actions remain L4 owner-only.
- Public publishing remains owner-gated or grant-gated.
- Jurisdiction-specific privacy and marketing law is not designed here.

## 2. Unresolved H1–H6

| ID | Finding | Status | Blocks |
|---|---|---|---|
| H1 | GET stream starts inference but is described as read-only | **OPEN** | Progress/stream contracts |
| H2 | Assistant-message persistence contradicts pending placeholder | **OPEN** | Terminal-once task/message lifecycle |
| H3 | Version, subject type, subject id not wired into records/SQL | **OPEN** | Approvals, changes, experiments, publishing |
| H4 | Decision reason has no storage and request reason is overwritten | **OPEN** | Approval history and audit |
| H5 | Client cannot send `If-Match`/`Idempotency-Key` or read `ETag` | **OPEN** | All versioned/idempotent UI mutations |
| H6 | Migration 6 orphaned from rollout | **OPEN** | Idempotent create/apply/publish routes |

No row may be marked closed until code and tests prove it.

## 3. Medium gaps that still matter

- attachments/drafts/vault metadata/evidence versioning;
- expired approval sweep;
- error-code alignment;
- `/api/v1` namespace duplication;
- `/conversations/search` route order;
- managed vs delegation project id conflation;
- step-up MFA scheduling;
- audit hash chain schema;
- plaintext data at rest;
- PR #5 title/body mismatch;
- stale test counts in some UI sample data.

## 4. Open owner decisions

### 4.1 Scope

- Which products, websites, and businesses are in the first continuous-operations pilot?
- Which products are high-criticality and need tighter cadence?
- Which shared services are products and which are infrastructure?
- Which operations are allowed to run unattended at L2?

### 4.2 Runtime

- What always-on host or container platform will be used?
- Is the first deployment single-host SQLite, or is PostgreSQL required from day one?
- What is the worker count and model/sandbox capacity?
- Who supervises processes and receives alerts?
- What is the backup target and restore drill cadence?
- What is the maximum acceptable queue latency and backlog?

### 4.3 Models and cost

- Which local models are approved?
- Are hosted providers allowed? If yes, which, with what budget and privacy class?
- What is the monthly cost ceiling?
- What happens when the budget is exhausted?

### 4.4 Connectors and publishing

- Which search, analytics, support, social, and competitor sources are approved?
- Which channels are read-only vs write?
- Which publishing channels, if any, get a pre-authorisation?
- What content types, frequency, audience, and budget are allowed?
- Who can revoke a grant?
- What is the correction/retraction policy?

### 4.5 Self-improvement

- Which changes may an agent apply at L2 without approval?
- Which changes always require the owner?
- Who is the independent QA reviewer?
- Who is the independent security reviewer?
- What is the holdout test policy?
- What regression threshold triggers automatic rollback?
- How long is post-apply monitoring?

### 4.6 Data and retention

- What is the retention for task logs, checkpoints, metrics, feedback, and reports?
- What PII is allowed in product memory?
- What is the deletion policy?
- Is at-rest encryption required before real owner content?
- Is an audit hash chain required before operation?

### 4.7 Governance

- Is step-up MFA required for every L4 action?
- Who can pause/resume?
- What is the incident escalation path?
- What is the owner notification channel?
- What is the release approval record?

## 5. Review checklist

### Architecture

- [ ] The three modes share one task model, policy path, and audit path.
- [ ] The product operations package is extended, not duplicated.
- [ ] The AI Connections package is reused, not duplicated.
- [ ] Migration numbering is accepted: core 5–10, product 11–14, continuous 15–20.
- [ ] The current schema reality (1–4 only) is acknowledged.
- [ ] H1–H6 dependencies are accepted.
- [ ] The runtime topology is appropriate for the owner's host.
- [ ] The multi-host extraction triggers are acceptable.

### Execution

- [ ] Queue classes and priority aging are approved.
- [ ] Interactive reserved capacity is approved.
- [ ] Worker registry and drain behavior are approved.
- [ ] Cross-process resource leases are approved.
- [ ] Checkpoint and resume semantics are approved.
- [ ] Dead-letter and manual retry are approved.
- [ ] Outbox and idempotent consumers are approved.
- [ ] Progress/log retention and redaction are approved.

### Product operations

- [ ] Product isolation model is approved.
- [ ] Product memory scopes are approved.
- [ ] Objectives and metric definitions are approved.
- [ ] Pause/retire semantics are approved.
- [ ] Central aggregate cannot read private content.
- [ ] Support drafts cannot send without approval.
- [ ] Deployment and publishing gates are approved.

### Growth

- [ ] Every metric has a source, window, and freshness rule.
- [ ] Missing and stale data are labelled.
- [ ] SEO claims are evidence-based.
- [ ] Conversion experiments have sample-size and stop rules.
- [ ] Social publishing respects platform terms.
- [ ] Competitor monitoring uses public sources.
- [ ] Feedback PII is handled.
- [ ] Reports separate measured, estimated, and modelled values.

### Self-improvement

- [ ] Detector creates a proposal, not a change.
- [ ] Evidence is required.
- [ ] Implementer cannot edit tests or holdout data.
- [ ] Evaluator is independent.
- [ ] QA and security reviewers are independent.
- [ ] L2 changes cannot escape sandbox.
- [ ] L3/L4 changes require owner approval.
- [ ] Rollback is designed and tested.
- [ ] Post-apply regression handling is approved.

### Security and governance

- [ ] Default deny remains.
- [ ] No self-approval.
- [ ] No self-grant.
- [ ] No agent L4.
- [ ] Audit failure blocks.
- [ ] Approval failure blocks.
- [ ] Secret redaction is enforced.
- [ ] Cross-product access requires a grant.
- [ ] Emergency pause is owner-only and durable.
- [ ] Publishing grants are time-bound and revocable.
- [ ] Paid provider use requires budget approval.
- [ ] Production deploy remains owner-only.

### Production readiness

- [ ] Always-on host and supervisor exist.
- [ ] Persistent volume and backup exist.
- [ ] Restore drill passed.
- [ ] External watchdog exists.
- [ ] Metrics and alerts exist.
- [ ] Load and soak evidence exists.
- [ ] Fault injection evidence exists.
- [ ] Security acceptance matrix passed.
- [ ] Runbooks exist.
- [ ] Residual risks are accepted by the owner.
- [ ] Production deployment is a separate owner action.

## 6. What this package does not authorise

- No code change.
- No migration.
- No route.
- No worker loop.
- No connector.
- No publishing.
- No deployment.
- No payment.
- No credential change.
- No destructive action.
- No merge.
- No production release.
- No claim that background work continues while the host is stopped.
- No claim that H1–H6 are fixed.
- No claim that any product is operating.

## 7. Recommended next action

The owner reviews this package and returns one of:

1. **Approve design and start CO-1.**
2. **Approve with narrowed scope.**
3. **Reject or defer.**
4. **Require a different runtime topology or migration order.**

Until then, the correct status is **design review**, not implementation.
