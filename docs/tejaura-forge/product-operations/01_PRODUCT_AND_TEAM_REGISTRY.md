# Product and Team Registry

**Status:** Proposed. No registry route or table has been added.

---

## 1. Product registry

### 1.1 Canonical record

`managed_projects` remains the canonical product identity. It already stores the name,
slug, type, description, domain, workspace path, environment, deployment status, health
status, assigned agent ids, recent changes, recent errors, and pending approval.

Product Operations adds a **1:1 operations profile** keyed by `project_id`:

```text
product_operations_profile
├── project_id            FK → managed_projects.project_id (primary key)
├── lifecycle_stage       build | test | release | monitor | maintain | improve | review
├── operations_tier       lite | standard | high
├── owner_id              human owner accountable for the product
├── team_id               FK → product_teams.team_id
├── criticality           low | normal | high | critical
├── support_window        text, owner-readable
├── maintenance_window    text, e.g. "Tue 02:00–03:00 UTC"
├── repository_url        nullable
├── runbook_url           nullable
├── rollback_plan_url     nullable
├── monitoring_mode       none | manual | connected
├── last_reviewed_at      nullable
├── next_review_at        nullable
└── created_at / updated_at
```

Why an extension instead of a second product table:

- `managed_projects` already owns uniqueness of slug, environment, and deployment state.
- A second product table would create two identities for the same product.
- The extension can be added without rewriting existing project APIs.
- Product Operations can be removed without orphaning the project record.

### 1.2 Product type mapping

| Existing `project_type` | Operations interpretation |
|---|---|
| `website` | Public site, content, SEO, uptime, accessibility |
| `web_app` | Application, release cadence, regression, UX, support |
| `api_service` | API uptime, latency, error budget, dependency health, security |
| `automation` | Scheduled execution, failure rate, data integrity, runbook |

If a product needs a type outside this set, add it additively with a migration and update
the contract, policy catalog, and UI. Do not overload an existing type.

### 1.3 Product lifecycle stage

```text
build → test → release → monitor → maintain → improve → review → build
```

A stage change requires evidence:

| Transition | Evidence |
|---|---|
| build → test | Build tasks complete, test plan exists |
| test → release | Regression, security, accessibility, and performance checks recorded |
| release → monitor | Release approval, deployment record, rollback plan |
| monitor → maintain | Monitoring connected or an explicit manual-review schedule |
| maintain → improve | Maintenance backlog reviewed, no unresolved critical incident |
| improve → review | Change evidence and before/after metrics recorded |
| review → build | Owner decision recorded |

A product can be paused or retired. Retirement requires a data-retention and secret-rotation
decision; it is never a silent delete.

---

## 2. Team registry

### 2.1 Team record

```text
product_teams
├── team_id               primary key
├── name                  e.g. "AI ATLAS Operations Team"
├── product_id            nullable FK → managed_projects; null for shared platform
├── team_type             product | shared_infrastructure | central_operations
├── mission               short text
├── tier                  lite | standard | high
├── owner_id              human owner accountable
├── autonomy_ceiling      L0 | L1 | L2 | L3
├── status                proposed | active | paused | retired
├── created_by / created_at / updated_at
└── schema_version
```

`team_type = central_operations` is a singleton. It coordinates but does not own product
resources.

### 2.2 Team membership

```text
product_team_members
├── membership_id         primary key
├── team_id               FK → product_teams
├── agent_id              FK → managed_agents.id
├── role_key              product_manager | operations_manager | ...
├── responsibilities_json explicit list
├── autonomy_ceiling      L0 | L1 | L2 | L3
├── allowed_tool_ids_json explicit tools
├── product_scope_json    product ids this membership may touch
├── status                active | paused | removed
├── created_by / created_at / updated_at
└── schema_version
```

The agent catalog is not duplicated. `managed_agents` remains the source for agent name,
department, role, permitted autonomy, tools, models, health, and status.

### 2.3 Role catalog

| Role key | Responsibility | Default autonomy | Typical approval gate |
|---|---|---|---|
| `product_manager` | Roadmap, priorities, product decisions | L1 | Major scope or architecture change |
| `operations_manager` | Daily operations and coordination | L2 | Cross-product action |
| `project_planner` | Schedules, milestones, dependencies | L1 | Schedule affecting production |
| `task_coordinator` | Assignment and follow-up | L2 | Reassignment across products |
| `frontend_engineer` | Frontend maintenance and improvements | L2 | Production deploy |
| `backend_engineer` | APIs, databases, backend maintenance | L2 | Destructive DB or production deploy |
| `devops_sre` | Deployment, infrastructure, uptime, reliability | L2 | Production deploy or paid infrastructure |
| `qa_engineer` | Regression and release verification | L2 | None for test execution; release gate is owner |
| `security_engineer` | Security monitoring and vulnerability management | L2 | Security policy or credential change |
| `ui_ux_designer` | Usability and interface improvements | L1 | None for drafts; publish requires owner |
| `seo_growth` | Search performance and growth | L1 | External publishing or paid campaign |
| `content_manager` | Content updates | L1 | Public publishing |
| `customer_support` | Customer issues and feedback | L1 | Refund, account, or data action |
| `analytics_specialist` | Performance reports and insights | L1 | None for read-only reporting |

Roles may be combined. Responsibilities must remain explicit in the membership record.
A combined role does not inherit the union of every permission by default; the permission
envelope is granted explicitly.

---

## 3. Team scaling

### 3.1 Tiers

| Tier | Team size | Use when |
|---|---|---|
| `lite` | 2–3 roles | Static site, small automation, low criticality |
| `standard` | 4–6 roles | Active web app or API with regular maintenance |
| `high` | 7–10 roles | Multi-service product, high criticality, or regulated surface |

### 3.2 Role selection rules

A `lite` team must include at least:

- one product/operations owner;
- one engineering role;
- one verification role (QA or security).

A `standard` team must include:

- product manager or operations manager;
- frontend or backend engineer;
- DevOps/SRE or platform liaison;
- QA or security;
- one growth/content/support role when the product is public.

A `high` team may include the full catalog. The team still cannot exceed the product’s
permission envelope.

### 3.3 Do not create unnecessary agents

- Do not instantiate a role just to fill a grid.
- Do not create a separate agent for each responsibility when one agent can hold explicit,
  non-conflicting responsibilities.
- Do not create a team for a product that is retired or still a concept with no operating
  surface.
- Do not create a `high` team for a static page with no customer data, no deploy pipeline,
  and no recurring incidents.

---

## 4. Isolation

Each product team has isolated:

| Resource | Isolation rule |
|---|---|
| Project context and memory | Scoped by `product_id`; no cross-product retrieval by default |
| Task queue | Every task carries `product_id` and `team_id`; central view is read-only |
| Schedule | Every schedule carries `product_id` and `team_id` |
| Operational records | Incidents, health samples, maintenance history, reports scoped by product |
| Access permissions | `product:<id>:<scope>`; no wildcard |
| Configuration | Product-specific settings; shared config is read-only |
| Deployment environments | Product environment allowlist; no implicit production access |
| Reports and analytics | Product-scoped; central aggregation is read-only |

### 4.1 Cross-product access

Cross-product access requires:

1. an explicit scope covering both products;
2. a recorded reason;
3. owner approval when the action changes another product or shared infrastructure;
4. an audit event with the requesting product, target product, and approval id.

A team may read a shared dependency status. It may not modify the dependency without the
platform team’s authorization and, where required, the owner’s approval.

---

## 5. Team lifecycle

```text
proposed → active → paused → retired
```

- `proposed`: owner is reviewing the team composition. No work runs.
- `active`: schedules and tasks may run within the permission envelope.
- `paused`: no new tasks are materialised; running tasks are cancelled or allowed to finish
  according to an explicit decision.
- `retired`: membership removed, schedules disabled, history retained, secrets rotated by
  the owner.

A team cannot change its own tier, autonomy ceiling, or membership permissions.
