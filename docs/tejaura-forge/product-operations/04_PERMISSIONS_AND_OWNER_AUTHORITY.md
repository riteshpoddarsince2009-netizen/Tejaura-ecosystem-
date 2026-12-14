# Permissions and Owner Authority

**Status:** Proposed. No policy, RBAC, or approval code has been changed.

---

## 1. Inherited security model

Product Operations inherits default deny, least privilege, zero self-escalation,
no self-approval, fail-closed behavior, owner-exclusive L4 authority, mandatory audit, and
secret-reference-only access.

See `core/permissions/PERMISSION_POLICY.md`,
`core/constitution/TEJAURA_CONSTITUTION.md`, and
`core/configuration/system.json`.

---

## 2. Product-scoped scopes

Every product permission is explicit:

```text
product:<product_id>:read
product:<product_id>:task:create
product:<product_id>:task:update
product:<product_id>:schedule:manage
product:<product_id>:monitor:read
product:<product_id>:incident:create
product:<product_id>:incident:manage
product:<product_id>:report:read
product:<product_id>:deploy:staging
product:<product_id>:deploy:production
product:<product_id>:secret:reference
product:<product_id>:knowledge:read
product:<product_id>:knowledge:write
```

There is no `product:*` wildcard for agent-held scopes. A cross-product scope must name each
product and carry a recorded reason.

---

## 3. Autonomy levels

| Level | Product Operations use |
|---|---|
| L0 | Read product status, logs, reports, and health samples |
| L1 | Draft plans, tasks, incident summaries, reports, and recommendations |
| L2 | Reversible local/sandbox work: tests, scans, drafts, documentation, non-production builds |
| L3 | Supervised external or side-effecting action with owner approval |
| L4 | Owner-exclusive; agents never hold it |

A product team’s autonomy ceiling is the minimum of:

- the team ceiling;
- the agent’s `permitted_autonomy_level`;
- the action’s required autonomy;
- the product’s policy envelope.

---

## 4. Permitted without owner approval

These actions are allowed only inside the product scope and only when the agent has the
required scope and autonomy:

- internal analysis and read-only reporting;
- documentation updates in the product workspace;
- test execution in sandbox or approved test environment;
- drafting fixes, patches, and plans;
- monitoring and health sampling from configured integrations;
- creating maintenance plans and task proposals;
- creating draft incident summaries;
- running accessibility, lint, typecheck, and unit tests;
- verifying backups in a non-destructive restore target;
- opening a draft pull request in the product repository if the policy allows it.

These permissions do not include merging, deploying, publishing, spending, or changing
permissions.

---

## 5. Owner approval required

| Action | Approval scope |
|---|---|
| Production deployment | `deploy:production` + product id + environment |
| Staging deployment when policy requires it | `deploy:staging` + product id |
| Payment or paid infrastructure change | `billing:transact` + resource |
| External publishing | `publish:public` + destination |
| Destructive database operation | `db:destructive` + product + table scope |
| Major architecture change | `architecture:change` + product |
| Account, security, or permission change | `security:change` / `permission:grant` |
| Action affecting another product | cross-product scope + both product ids |
| Secret rotation or export | `secrets:rotate` / `secrets:export`; export is prohibited |
| Disabling monitoring or a safety check | `monitor:disable` + product + reason |
| Closing a SEV1/SEV2 incident | incident id + owner sign-off |
| Deleting a product or team | `product:delete` / `team:delete` |

The approval request must include requester id, exact action and resource, product and
environment, reason and expected impact, reversibility and rollback plan, scope and expiry,
single-use flag, and evidence links.

---

## 6. Non-self-approval

- The requester cannot approve its own request.
- A team cannot approve a cross-product action that benefits itself.
- The central operations layer cannot approve a product team’s gated action.
- The owner session must be distinct from the agent context.
- Approval consumption is single-use unless the approval explicitly says otherwise.

---

## 7. Cross-product authorization

A cross-product action requires:

1. `product:<source>:<scope>` and `product:<target>:<scope>`;
2. a recorded reason naming both products;
3. owner approval for any write, deploy, destructive, security, or billing action;
4. an audit event with source, target, approval id, and correlation id;
5. a rollback or recovery plan for shared infrastructure changes.

Read-only dependency status may be shared without owner approval if the team has
`shared:dependency:read`.

---

## 8. Data access matrix

| Data | Product team | Central operations | Owner |
|---|---|---|---|
| Product metadata | Read own | Read all | Full |
| Task queue | Read/write own | Read all, propose changes | Full |
| Schedule | Read own; write if granted | Read all; propose changes | Full |
| Health samples | Read own | Read all | Full |
| Incident | Read/write own | Read all; escalate | Full |
| Secret reference | Reference own | Reference metadata only | Full |
| Secret value | Never | Never | Vault operation only |
| Audit log | Read own product scope | Read all operational events | Full |
| Model routing | Read assigned models | Read all; propose | Full |
| Cross-product change | Approval required | Approval required | Full |

---

## 9. Emergency controls

- **Owner stop:** immediately pause all product schedules and running tasks.
- **Product pause:** pause one product’s schedules and new task materialisation.
- **Team pause:** pause one team’s memberships and schedules.
- **Incident freeze:** stop automated remediation for an open incident.
- **Rollback:** use the product’s recorded rollback plan; production rollback is a gated
  action unless the owner has pre-approved a bounded rollback policy.

Every emergency action is audited and reported in the next consolidated report.

---

## 10. Test requirements

- A product team cannot read another product’s tasks.
- A cross-product write without approval is denied.
- A team cannot raise its own autonomy ceiling.
- A requester cannot approve its own gated action.
- A production deploy without a consumed approval is denied.
- A secret value is never returned by a product operations route.
- Audit failure blocks the mutation.
- A paused team cannot create tasks or run schedules.
