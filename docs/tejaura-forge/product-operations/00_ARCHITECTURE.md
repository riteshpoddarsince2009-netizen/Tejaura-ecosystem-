# Product Operations — Architecture

**Status:** Proposed. No runtime implementation.

---

## 1. Goal

Extend TEJAURA from a product-building ecosystem into a continuously operating,
multi-product technology company.

The operating model must let TEJAURA:

- register products and systems independently;
- assign each product a dedicated operational team;
- schedule recurring operations, maintenance, QA, security, backups, and reviews;
- monitor real health signals;
- detect and manage incidents with evidence;
- coordinate shared infrastructure and cross-product dependencies;
- report progress and risk to the owner;
- preserve owner authority and default-deny permissions.

The target is not “an agent that says it is maintaining a product.” The target is a
traceable operating system in which every maintenance action, schedule, incident, and
report is backed by a task, an execution attempt, an approval when required, and an audit
record.

---

## 2. Non-goals for the first implementation

- Autonomous production deployment.
- Autonomous spending or paid infrastructure changes.
- Autonomous public publishing.
- Unbounded cross-product access.
- A second project registry, task queue, agent catalog, scheduler, or approval service.
- Fabricated uptime, latency, cost, user, or incident metrics.
- Replacing product-specific engineering judgment with a central planner.

---

## 3. Three-layer model

```mermaid
flowchart TB
  Owner[Human Owner<br/>L4 authority] --> Central[Central Operations Control Layer]
  Central --> Registry[Product & Team Registry]
  Central --> Scheduler[Scheduling & Task Coordination]
  Central --> Monitor[Monitoring & Incident Management]
  Central --> Reports[Consolidated Reporting]

  Registry --> Atlas[AI ATLAS Operations Team]
  Registry --> Launcher[TEJAURA Launcher Operations Team]
  Registry --> Web[tejaura.com Operations Team]
  Registry --> Platform[Internal Infrastructure Team]

  Atlas --> AtlasWork[Product tasks · schedule · incidents · knowledge]
  Launcher --> LauncherWork[Product tasks · schedule · incidents · knowledge]
  Web --> WebWork[Product tasks · schedule · incidents · knowledge]
  Platform --> Shared[Shared runtime · vault · deploy pipeline · analytics]

  AtlasWork --> Shared
  LauncherWork --> Shared
  WebWork --> Shared

  Shared --> Existing[Existing systems<br/>tasks · schedules · agents · approvals · audit · models]
  AtlasWork --> Existing
  LauncherWork --> Existing
  WebWork --> Existing
```

### 3.1 Product Operations layer

Each product has:

- a product identity and lifecycle stage;
- a dedicated team with explicit responsibilities;
- an isolated task queue and schedule;
- product context, knowledge, incidents, maintenance history, and reports;
- a permission envelope that cannot silently widen.

Teams are scaled to product complexity. A small static website does not need fourteen
agents. A multi-service product may need most of the role catalog.

### 3.2 Central Operations Control Layer

The central layer:

- monitors all registered products and teams;
- coordinates global schedules, priorities, and dependencies;
- allocates available agents and tools within approved limits;
- detects overdue, blocked, failed, and unowned work;
- coordinates shared infrastructure changes;
- escalates important problems to the owner;
- produces consolidated operational reports;
- identifies automation opportunities without inventing work.

It coordinates teams. It does not replace their product-specific context, and it does not
grant itself authority.

### 3.3 Shared infrastructure

Shared infrastructure includes:

- local model runtime and model registry;
- Secret Vault references;
- deployment pipeline and environments;
- analytics and logging;
- design tokens and shared libraries;
- backup and restore tooling.

Shared infrastructure is consumed through explicit interfaces and permissions. A product
team may request a shared change; it may not mutate another product’s resources or the
shared platform without authorization.

---

## 4. Product lifecycle

Every product follows a continuous loop:

```text
Build → Test → Release → Monitor → Maintain → Improve → Review → Repeat
```

| Stage | Operational question | Evidence required |
|---|---|---|
| Build | Is the product being assembled against an approved scope? | Task graph, code changes, design records |
| Test | Does it pass regression, security, accessibility, and performance checks? | Test runs, scan results, review verdicts |
| Release | Is the release approved and reversible? | Owner approval for production, release notes, rollback plan |
| Monitor | Is the live product healthy? | Real health samples, logs, alerts, error budget |
| Maintain | Are dependencies, backups, docs, and infrastructure current? | Maintenance tasks, verification records |
| Improve | Are usability, accessibility, performance, and growth improving? | Before/after evidence, review notes |
| Review | Should the product continue, change, pause, or retire? | Monthly review pack, owner decision |

A stage transition is not a label change. It requires the evidence listed for that stage.
If a signal is unavailable, the UI says “Not connected” or “Unknown.”

---

## 5. Operating loop

1. **Register** the product and choose a team tier.
2. **Assign** roles and agents with explicit scopes.
3. **Schedule** the recurring operating work.
4. **Execute** permitted tasks; request approval for gated actions.
5. **Monitor** real signals and open incidents when thresholds are crossed.
6. **Investigate** with evidence, owner escalation, and a recovery check.
7. **Report** consolidated status to the owner.
8. **Review** the product and adjust the team, schedule, or scope.

Every step writes an audit event. Every external effect has an idempotency key. Every
owner-gated action has an approval record.

---

## 6. Existing foundations and gaps

### 6.1 Reuse

| Capability | Existing system | Reuse rule |
|---|---|---|
| Product identity | `managed_projects` | Canonical record; add a 1:1 operations profile |
| Task queue | `tasks`, `task_events` | Add product/team scope and dependencies; do not create a second queue |
| Recurring work | `schedules` | Extend recurrence and scope; keep idempotent per-slot keys |
| Multi-agent execution | `delegation_projects`, `delegation_tasks` | Use for bounded multi-step work; do not duplicate dependency logic |
| Agents | `managed_agents`, `department_agent_state` | Team membership references existing agents |
| Approvals | `core/approvals` | Reuse the approval service and non-self-approval check |
| Policy | `core/policy` | Reuse action catalog, scopes, and fail-closed evaluation |
| RBAC | `core/rbac` | Add product-scoped permissions; no wildcard |
| Audit | `core/audit` | Mandatory for mutations and incident actions |
| Alerts | `execution_alerts` | Reuse for worker/task alerts; link to incidents |
| Models | `intelligence/model-registry` | Consume model health and routing; no duplicate registry |
| Connections | AI Connections package | Consume connection health and vault references; never read secret values |

### 6.2 Gaps

- `managed_projects` has no team, schedule, incident, knowledge, or lifecycle profile.
- `schedules` has interval semantics only; no product/team scope, timezone, daily/weekly/
  monthly cadence, or maintenance window.
- `tasks` has no product/team scope, dependency table, estimated effort, or completion
  evidence.
- `delegation_projects` is mission-scoped, not product-scoped.
- `managed_agents` has no product membership or product-specific responsibility record.
- There is no incident entity, incident event stream, recovery verification, or preventive
  action record.
- There is no product health sample history.
- There is no product-scoped knowledge index.
- There is no consolidated operations report record.
- The Phase 2.4 H3/H5/H6 contract gaps block safe mutations.

---

## 7. Failure philosophy

- **Fail closed.** Unknown product, missing team, missing approval, ambiguous scope, or audit
  failure blocks the action.
- **No silent substitution.** A missing monitoring integration is shown as “Not connected”;
  it is not replaced by a model’s guess.
- **No fake activity.** A schedule creates a task only when it is due and the task template is
  valid. Empty work is allowed.
- **No auto-close.** An incident closes only after recovery verification.
- **No cross-product write without authorization.** Product scope is part of the approval
  subject.
- **No self-approval.** The requester cannot approve its own gated action.
- **No hidden escalation.** Critical incidents create an owner notification and an audit
  record; they do not disappear into a team queue.

---

## 8. Open architectural questions

1. Should a product be allowed to have more than one operations team during a transition?
2. Should shared infrastructure be modelled as a product with an internal team, or as a
   separate platform domain?
3. Should the central layer be able to reassign an agent between products, or only propose
   the reassignment to the owner?
4. Should product knowledge live in the existing delegation context until the memory service
   exists, or in a dedicated product knowledge table?
5. Should incident severity thresholds be global, per product, or per environment?
6. Should product teams be able to create their own schedules, or only the owner/central
   operations layer?
