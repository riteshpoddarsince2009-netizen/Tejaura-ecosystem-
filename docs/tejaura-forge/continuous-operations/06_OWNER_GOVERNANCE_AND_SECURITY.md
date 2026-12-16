# Owner Governance and Security

**Status:** Proposed extension of the existing governance kernel. No new permission, route,
or policy action is implemented by this document.

---

## 1. Authority model

| Level | Authority | Continuous-operations examples |
|---|---|---|
| L0 | Observe | Read health, queue depth, report |
| L1 | Propose | Draft content, propose improvement, analyze SEO |
| L2 | Bounded local | Sandbox experiment, reversible local configuration |
| L3 | Supervised action | Staging deploy, approved external API call |
| L4 | Owner only | Production deploy, public publish, payment, credential, governance |

The system configuration currently caps unattended autonomy at L2. Continuous operations does
not change that cap. Any increase is a separate owner decision with a policy migration and
tests.

## 2. Non-negotiable rules

1. **Default deny.** Unknown action, missing scope, missing approval, stale approval, wrong
   owner, wrong product, or audit failure denies the operation.
2. **No self-approval.** The requester cannot approve its own action.
3. **No self-grant.** No agent can grant itself a permission, tool, model, product scope, or
   higher autonomy.
4. **No governance self-modification.** Policy, approval, audit, RBAC, and emergency pause
   are L4 owner-only.
5. **No bypass path.** Interactive, background, schedule, event, and self-improvement work
   all use the same policy and approval path.
6. **No hidden external effect.** Deploy, publish, payment, credential, and destructive
   actions require an approval or a specific grant.
7. **No secret in a prompt, log, report, checkpoint, or cache.**
8. **No cross-product access without a grant.**
9. **No claim of completion without evidence.**
10. **No emergency control controlled by an agent.**

## 3. Action matrix

The existing policy catalog already includes `agent:monitor`, `agent:seo_analyze`,
`agent:draft_content`, `agent:support_draft`, `agent:analyze`, `agent:security_review`,
`agent:review`, `agent:research`, `deploy:staging`, `deploy:production`, `publish:public`,
`billing:transact`, `credential:access`, `governance:modify`, `permission:grant`,
`approval:decide`, `data:delete`, `external:api_call`, `model:invoke_remote`,
`runtime:manage`, and `model:registry_write`.

Add only the actions that are not already covered:

| Proposed action | Autonomy | Scope | Environments | Owner gate |
|---|---|---|---|---|
| `ops:read` | L0 | `ops:read` | sandbox, local, staging, production | No |
| `ops:schedule:manage` | L2 | `ops:schedule:write` | local, staging | Owner for production schedules |
| `ops:incident:manage` | L2 | `ops:incident:write` | local, staging | Owner for production impact |
| `ops:experiment:run` | L2 | `ops:experiment:run` | sandbox | No external effect |
| `ops:experiment:apply` | L3 | `ops:experiment:apply` | staging | Yes |
| `ops:improvement:propose` | L1 | `ops:improvement:propose` | sandbox, local | No |
| `ops:improvement:apply` | L3/L4 | `ops:improvement:apply` | staging/production | Yes / owner only |
| `ops:worker:scale` | L3 | `ops:worker:scale` | local, staging, production | Yes for material cost |
| `ops:pause` | L4 | `ops:pause` | all | Owner only |
| `ops:publish:grant` | L4 | `ops:publish:grant` | production | Owner only |
| `ops:connector:read` | L2 | `ops:connector:read` | local, staging | Per connector |
| `ops:connector:write` | L3 | `ops:connector:write` | staging | Yes |
| `ops:metric:define` | L2 | `ops:metric:define` | local, staging | No |
| `ops:report:generate` | L1 | `ops:report:generate` | all | No |

Public publishing execution reuses the existing `publish:public` action with a valid grant or
owner approval. Do not add a second publish-execution action. Deployment reuses
`deploy:staging` and `deploy:production`.

The table is a design proposal. Each new action requires a policy catalog entry, a scope, a
contract test, and an audit event before use.

## 4. Approval design

Reuse `core/approvals`. Do not create a second approval service.

An approval must include:

- typed subject: product, task, deployment, publication, experiment, or change;
- subject id and version;
- action and required scope;
- environment;
- resource ids;
- reason;
- decision reason (separate from request reason);
- requester and reviewer;
- expiry;
- single-use consumption;
- evidence references;
- correlation id.

Rules:

- The reviewer must be the owner for L4.
- The reviewer cannot be the requester.
- An agent identity cannot be the reviewer.
- An approval is single-use unless explicitly scoped otherwise.
- An expired or consumed approval is denied.
- A decision without a reason is invalid.
- A stale subject version returns `VERSION_CONFLICT`.
- Audit failure blocks the decision.

H3, H4, and H5 remain open and block the full approval/version/transport path.

## 5. Pre-authorised publishing

A pre-authorisation is a narrow, revocable grant, not a general permission.

It records:

- owner approver;
- product and channel;
- content types;
- maximum items and frequency;
- start and expiry;
- budget cap, including zero;
- allowed audience or region;
- revocation;
- audit correlation.

It never covers:

- payments or paid promotion;
- account or credential changes;
- security settings;
- destructive operations;
- content outside the approved type;
- a different product or channel.

A grant is checked at execution time, not only at scheduling time.

## 6. Audit

Reuse the existing append-only JSONL audit logger. Extend the event schema with:

- `product_id`;
- `team_id`;
- `task_id`;
- `approval_id`;
- `change_id`;
- `connector_id`;
- `environment`;
- `decision` and `reason_code`;
- `evidence_refs`;
- `correlation_id` and `causation_id`;
- `redaction` metadata.

Audit events for continuous operations include:

- task queued, claimed, checkpointed, completed, failed, dead-lettered;
- schedule created, paused, missed, fired;
- worker registered, degraded, drained, restarted;
- incident opened, escalated, resolved, verified;
- metric defined, sampled, invalidated;
- experiment started, stopped, completed;
- improvement proposed, reviewed, applied, rolled back;
- publish requested, approved, executed, revoked;
- system paused and resumed;
- cross-product access requested, granted, denied, revoked.

**Limitation:** the current JSONL audit is append-only by application convention and file
permissions. It is not cryptographically tamper-proof against a privileged host user. A hash
chain is a later hardening item, not a current claim.

## 7. Rollback

Rollback is required for:

- deployment;
- configuration change;
- workflow change;
- prompt or model routing change;
- experiment application;
- data migration where reversible.

A rollback record contains:

- change id;
- previous artifact or version;
- rollback command or procedure;
- approver;
- execution time;
- result;
- post-rollback verification;
- audit event.

A rollback is tested before a production apply. An untested rollback is a plan, not a
verified capability.

## 8. Emergency pause

Emergency pause is owner-only and independent of the agent loop.

It must:

- set a durable `paused` state;
- stop all worker claims;
- stop schedule materialisation;
- signal running tasks to cancel or checkpoint;
- pause publishing jobs;
- keep audit and read-only owner access available;
- survive process restart;
- record who paused, when, and why;
- require an explicit owner resume.

The pause check must occur before claim, before external effect, and before publish.

## 9. Secrets and credentials

- Reuse the AES-GCM Secret Vault.
- No secret in source, config, prompt, log, report, checkpoint, cache, or audit metadata.
- Connector credentials are owner-scoped and never returned to the browser.
- A connector grant references a secret; it does not copy the value.
- Rotation invalidates old use and is audited.
- A self-improvement candidate cannot read production credentials.

## 10. Isolation and egress

- Product memory is product-scoped.
- Cross-product access requires an owner grant.
- Sandbox default network mode is `none`.
- External calls use an allowlisted endpoint and a policy action.
- Browser access is read-only and allowlisted unless a specific task is approved.
- A connector has a declared scope and rate limit.
- SSRF, redirect, and DNS-rebinding protections are required for any URL fetch.
- Untrusted content is data, not instructions.

## 11. Cost and resource governance

- Every task has a timeout and retry cap.
- Every model route has a cost/privacy class.
- Worker scaling has a budget.
- Connector usage has a rate limit.
- Material cost increases require owner approval.
- A budget breach pauses the task or queue class; it does not silently continue.

## 12. Residual risks to disclose

- Single-host SQLite has no multi-host failover.
- In-memory model limits are not shared across processes until resource leases exist.
- JSONL audit is not tamper-proof.
- No step-up MFA for L4 yet.
- CSRF origin enforcement is incomplete per the Phase 2.4 review.
- SQLite content is plaintext at rest.
- External effects cannot be guaranteed exactly once.
- Connector data can be stale or incomplete.
- Model output can be wrong even with evidence.
- Self-improvement evaluation can be gamed if role separation is weak.
- Platform terms and privacy law constrain growth and social automation.

## 13. Test requirements

- Default-deny unknown action.
- Missing scope, wrong product, wrong environment, stale approval denied.
- Self-approval and self-grant denied.
- Agent cannot decide an approval.
- Owner-only pause works across restart.
- Pause stops claim and publish.
- Pre-authorisation expires and revokes.
- Cross-product access denied without grant.
- Secret redaction in logs, reports, checkpoints, and audit.
- Audit failure blocks the action.
- Rollback restores previous behavior.
- Material cost increase requires approval.

## 14. Related documents

- [../core/08_SECURITY_AND_APPROVAL_MATRIX.md](../core/08_SECURITY_AND_APPROVAL_MATRIX.md)
- [../core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md](../core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md)
- [../PHASE_2_5A_H1_H6_RECONCILIATION.md](../PHASE_2_5A_H1_H6_RECONCILIATION.md)
- [07_DATA_MODEL_AND_API.md](07_DATA_MODEL_AND_API.md)
