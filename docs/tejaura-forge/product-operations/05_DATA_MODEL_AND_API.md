# Data Model and API

**Status:** Proposed. No migration, route, or schema file has been added.

---

## 1. Reuse map

| Need | Existing asset | Decision |
|---|---|---|
| Product identity | `managed_projects` | Extend with 1:1 profile |
| Tasks | `tasks`, `task_events` | Add product/team scope, kind, evidence, dependencies |
| Schedules | `schedules` | Add recurrence and product/team scope |
| Multi-agent execution | `delegation_projects`, `delegation_tasks` | Use for execution graphs; no duplicate |
| Agents | `managed_agents`, `department_agent_state` | Reference by id |
| Approvals | `approvals`, `core/approvals` | Reuse |
| Audit | audit log | Reuse |
| Alerts | `execution_alerts` | Link to incidents |
| Models | `intelligence/model-registry` | Consume |
| Connections | AI Connections design | Consume |

No table in this design duplicates a name, slug, task status, agent identity, or approval
record that already exists.

---

## 2. Migration sequence

Phase 2.4 already reserves Migrations 5–10. Product Operations must not renumber them. The original 8–11 numbering collided with the core block; this package now uses 11–14. See [../continuous-operations/README.md](../continuous-operations/README.md) §7.

| Migration | Name | Contents | Gate |
|---|---|---|---|
| 11 | `011_product_operations_registry` | `product_operations_profile`, `product_teams`, `product_team_members` | H3/H5/H6 closed for mutations |
| 12 | `012_product_operations_scheduling` | `schedules` additive columns, `task_dependencies`, `tasks` additive columns | H6 closed; schedule idempotency tested |
| 13 | `013_product_operations_incidents` | `incidents`, `incident_events`, `incident_actions`, `product_health_samples` | Audit and approval path tested |
| 14 | `014_product_operations_knowledge_reports` | `product_knowledge_entries`, `operations_reports` | Read-only reports tested |

All migrations are additive, idempotent, and reversible by feature flag. No destructive
`ALTER TABLE` and no data loss.

---

## 3. Tables

### 3.1 `product_operations_profile`

```sql
CREATE TABLE IF NOT EXISTS product_operations_profile (
  project_id TEXT PRIMARY KEY,
  lifecycle_stage TEXT NOT NULL CHECK (lifecycle_stage IN
    ('build','test','release','monitor','maintain','improve','review')),
  operations_tier TEXT NOT NULL CHECK (operations_tier IN ('lite','standard','high')),
  owner_id TEXT NOT NULL,
  team_id TEXT,
  criticality TEXT NOT NULL CHECK (criticality IN ('low','normal','high','critical')),
  support_window TEXT NOT NULL,
  maintenance_window TEXT,
  repository_url TEXT,
  runbook_url TEXT,
  rollback_plan_url TEXT,
  monitoring_mode TEXT NOT NULL CHECK (monitoring_mode IN ('none','manual','connected')),
  last_reviewed_at TEXT,
  next_review_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0',
  FOREIGN KEY (project_id) REFERENCES managed_projects(project_id) ON DELETE CASCADE
);
```

### 3.2 `product_teams`

```sql
CREATE TABLE IF NOT EXISTS product_teams (
  team_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  product_id TEXT,
  team_type TEXT NOT NULL CHECK (team_type IN
    ('product','shared_infrastructure','central_operations')),
  mission TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('lite','standard','high')),
  owner_id TEXT NOT NULL,
  autonomy_ceiling TEXT NOT NULL CHECK (autonomy_ceiling IN ('L0','L1','L2','L3')),
  status TEXT NOT NULL CHECK (status IN ('proposed','active','paused','retired')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0',
  FOREIGN KEY (product_id) REFERENCES managed_projects(project_id) ON DELETE SET NULL
);
```

### 3.3 `product_team_members`

```sql
CREATE TABLE IF NOT EXISTS product_team_members (
  membership_id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  role_key TEXT NOT NULL,
  responsibilities_json TEXT NOT NULL,
  autonomy_ceiling TEXT NOT NULL CHECK (autonomy_ceiling IN ('L0','L1','L2','L3')),
  allowed_tool_ids_json TEXT NOT NULL,
  product_scope_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','paused','removed')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0',
  FOREIGN KEY (team_id) REFERENCES product_teams(team_id) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES managed_agents(id) ON DELETE RESTRICT,
  UNIQUE (team_id, agent_id, role_key)
);
```

### 3.4 Schedule and task additions

```sql
ALTER TABLE schedules ADD COLUMN product_id TEXT;
ALTER TABLE schedules ADD COLUMN team_id TEXT;
ALTER TABLE schedules ADD COLUMN schedule_kind TEXT;
ALTER TABLE schedules ADD COLUMN recurrence_json TEXT;
ALTER TABLE schedules ADD COLUMN window_start TEXT;
ALTER TABLE schedules ADD COLUMN window_end TEXT;
ALTER TABLE schedules ADD COLUMN estimated_effort_minutes INTEGER;
ALTER TABLE schedules ADD COLUMN required_approval INTEGER NOT NULL DEFAULT 0;
ALTER TABLE schedules ADD COLUMN last_missed_at TEXT;

ALTER TABLE tasks ADD COLUMN product_id TEXT;
ALTER TABLE tasks ADD COLUMN team_id TEXT;
ALTER TABLE tasks ADD COLUMN task_kind TEXT;
ALTER TABLE tasks ADD COLUMN estimated_effort_minutes INTEGER;
ALTER TABLE tasks ADD COLUMN completion_evidence_json TEXT;
ALTER TABLE tasks ADD COLUMN blocked_reason TEXT;
ALTER TABLE tasks ADD COLUMN source_schedule_id TEXT;
ALTER TABLE tasks ADD COLUMN source_incident_id TEXT;
```

SQLite does not support adding a `CHECK` constraint to an existing table without a table
rebuild. Validate new values in the service layer and add a contract test. Do not rebuild a
live table without a tested migration and backup.

### 3.5 `task_dependencies`

```sql
CREATE TABLE IF NOT EXISTS task_dependencies (
  task_id TEXT NOT NULL,
  depends_on_task_id TEXT NOT NULL,
  dependency_type TEXT NOT NULL CHECK (dependency_type IN
    ('finish_to_start','start_to_start','blocks_release')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (task_id, depends_on_task_id),
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (depends_on_task_id) REFERENCES tasks(id) ON DELETE CASCADE
);
```

### 3.6 Incidents

```sql
CREATE TABLE IF NOT EXISTS incidents (
  incident_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  team_id TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('SEV1','SEV2','SEV3','SEV4')),
  status TEXT NOT NULL CHECK (status IN
    ('detected','triaged','investigating','mitigated','resolved','verified','closed')),
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  detected_at TEXT NOT NULL,
  detected_by TEXT NOT NULL CHECK (detected_by IN ('monitor','agent','owner','customer')),
  affected_surface TEXT NOT NULL,
  root_cause TEXT,
  resolution TEXT,
  recovery_verified_at TEXT,
  preventive_actions_json TEXT NOT NULL DEFAULT '[]',
  owner_escalated_at TEXT,
  approval_id TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0'
);
```

`incident_events`, `incident_actions`, and `product_health_samples` follow the design in
[`03_MONITORING_AND_INCIDENT_MANAGEMENT.md`](03_MONITORING_AND_INCIDENT_MANAGEMENT.md).

### 3.7 Knowledge and reports

```sql
CREATE TABLE IF NOT EXISTS product_knowledge_entries (
  entry_id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  team_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN
    ('runbook','architecture','decision','incident_review','maintenance','context')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  source_url TEXT,
  visibility TEXT NOT NULL CHECK (visibility IN ('team','central','owner')),
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0.0'
);

CREATE TABLE IF NOT EXISTS operations_reports (
  report_id TEXT PRIMARY KEY,
  scope TEXT NOT NULL CHECK (scope IN ('product','central')),
  product_id TEXT,
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  generated_by TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  evidence_json TEXT NOT NULL,
  owner_decisions_json TEXT NOT NULL DEFAULT '[]',
  schema_version TEXT NOT NULL DEFAULT '1.0.0'
);
```

The knowledge table is a scoped index, not a second memory service. If the core memory
service is approved, it becomes the body store and this table keeps references and
visibility. Until then, do not claim persistent semantic memory.

---

## 4. API

All routes are owner-authenticated. Product-team routes also require product scope.
Mutation routes require CSRF, `If-Match` (after H3/H5), and `Idempotency-Key` (after H6).

### 4.1 Read routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/v1/products` | Product registry with operations summary |
| GET | `/api/v1/products/:id/operations` | Product operations profile and status |
| GET | `/api/v1/products/:id/team` | Assigned team and members |
| GET | `/api/v1/products/:id/schedule` | Product schedules |
| GET | `/api/v1/products/:id/tasks` | Product tasks with filters |
| GET | `/api/v1/products/:id/incidents` | Product incidents |
| GET | `/api/v1/products/:id/reports` | Product reports |
| GET | `/api/v1/operations/central` | All products, teams, health, escalations |
| GET | `/api/v1/operations/schedule` | Global schedule |
| GET | `/api/v1/operations/tasks` | Cross-product task coordination |
| GET | `/api/v1/operations/incidents` | Cross-product incident queue |
| GET | `/api/v1/operations/reports` | Consolidated reports |

### 4.2 Mutation routes

| Method | Route | Approval |
|---|---|---|
| POST | `/api/v1/products/:id/operations` | Owner; profile change |
| PATCH | `/api/v1/products/:id/operations` | Owner; `If-Match` |
| POST | `/api/v1/products/:id/team` | Owner; team creation |
| PATCH | `/api/v1/teams/:id` | Owner; membership/permission change |
| POST | `/api/v1/products/:id/schedules` | Owner or operations manager with scope |
| PATCH | `/api/v1/schedules/:id` | Scope + `If-Match` |
| POST | `/api/v1/products/:id/tasks` | Scope; gated if deploy/security |
| PATCH | `/api/v1/tasks/:id` | Scope + `If-Match` |
| POST | `/api/v1/products/:id/incidents` | Scope |
| PATCH | `/api/v1/incidents/:id` | Scope; SEV1/SEV2 close requires owner |
| POST | `/api/v1/products/:id/reports` | Scope; read-only generation |
| POST | `/api/v1/operations/reports` | Owner or central read scope |

### 4.3 Error model

```json
{
  "ok": false,
  "code": "PRODUCT_SCOPE_DENIED",
  "error": "The requested product is outside this team's scope.",
  "details": {
    "requested_product_id": "prod_launcher",
    "team_product_id": "prod_atlas"
  }
}
```

Common codes:

- `PRODUCT_NOT_FOUND`
- `PRODUCT_SCOPE_DENIED`
- `TEAM_NOT_ACTIVE`
- `SCHEDULE_SCOPE_MISMATCH`
- `TASK_DEPENDENCY_CROSS_PRODUCT`
- `TASK_EVIDENCE_REQUIRED`
- `INCIDENT_TRANSITION_INVALID`
- `INCIDENT_OWNER_SIGNOFF_REQUIRED`
- `APPROVAL_REQUIRED`
- `APPROVAL_INVALID`
- `AUDIT_UNAVAILABLE`
- `VERSION_CONFLICT`
- `IDEMPOTENCY_CONFLICT`
- `MONITORING_NOT_CONNECTED`

### 4.4 Versioning and idempotency

- `ETag` on every mutable resource.
- `If-Match` required for PATCH/DELETE after H3/H5.
- `Idempotency-Key` required for schedule materialisation, task creation, incident creation,
  deploy requests, and report generation after H6.
- The idempotency record stores the response hash and the resulting resource id.
- A replay with a different body returns `IDEMPOTENCY_CONFLICT`.

### 4.5 Audit events

| Event | Fields |
|---|---|
| `product.operations.updated` | product id, actor, changed fields, approval id |
| `team.created` / `team.updated` | team id, members, scope, approval id |
| `schedule.created` / `schedule.updated` | schedule id, product, cadence, actor |
| `task.created` / `task.transitioned` | task id, from/to, actor, evidence |
| `incident.created` / `incident.transitioned` | incident id, severity, from/to, actor |
| `incident.escalated` | incident id, recipient, reason |
| `report.generated` | report id, scope, period, actor |

Audit failure blocks the mutation.

---

## 5. API boundary

The product operations API is read-mostly in the first phase. It does not:

- deploy;
- restart infrastructure;
- run arbitrary commands;
- read secret values;
- mutate another product;
- approve its own gated action;
- generate a report without evidence references.

Production deploy remains on the existing `/api/projects/:id/deploy` path with the existing
approval logic. Do not create a second deploy route.
