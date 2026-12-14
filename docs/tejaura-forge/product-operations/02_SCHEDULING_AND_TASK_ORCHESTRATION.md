# Scheduling and Task Orchestration

**Status:** Proposed. No scheduler or task route has been added.

---

## 1. Scheduling principles

- A schedule exists because a real operating requirement exists.
- A schedule creates a task only when it is due and the template is valid.
- A schedule never fabricates completion, progress, or health.
- An empty queue is a valid state.
- Every materialised task has an idempotency key derived from schedule id + slot.
- A missed slot is recorded as missed, not silently skipped.
- A maintenance window is an explicit interval, not an implied “whenever.”

---

## 2. Schedule types

| Type | Cadence | Typical owner | Evidence |
|---|---|---|---|
| Daily operations review | Daily | Operations manager | Task summary, incidents, deploy status |
| Weekly maintenance plan | Weekly | Operations manager / planner | Maintenance tasks, owners, windows |
| Monthly product review | Monthly | Product manager | Review pack, metrics, owner decisions |
| Scheduled update | Per release | DevOps/SRE / engineer | Compatibility check, security check, rollback plan |
| Maintenance window | Explicit window | DevOps/SRE | Window record, change list, verification |
| Recurring QA | Weekly / per release | QA | Test run, pass/fail, defects |
| Security check | Weekly / monthly | Security | Scan result, findings, remediation tasks |
| Backup verification | Weekly / monthly | DevOps/SRE | Restore drill evidence, checksum, duration |
| Dependency check | Weekly | Engineer / security | Version delta, advisory review, compatibility |
| Performance review | Monthly | Analytics / SRE | Real samples, trend, threshold decision |
| Customer feedback review | Weekly / monthly | Support / product | Feedback themes, linked issues |
| Planned feature development | Per roadmap | Product manager | Scoped tasks, design review, release gate |

---

## 3. Extend the existing schedule table

Do not create a second scheduler. Extend `schedules` with optional product operations
columns:

```text
schedules
├── ... existing columns ...
├── product_id             nullable FK → managed_projects
├── team_id                nullable FK → product_teams
├── schedule_kind          daily | weekly | monthly | maintenance_window | recurring_check | release
├── recurrence_json        { frequency, interval, byweekday, bymonthday, timezone }
├── window_start           nullable
├── window_end             nullable
├── estimated_effort_minutes nullable
├── required_approval      boolean
├── last_missed_at         nullable
└── schema_version
```

Compatibility:

- Existing interval schedules keep working with `schedule_kind = recurring_check`.
- `interval_seconds` remains the fallback when `recurrence_json` is null.
- Existing per-slot idempotency keys remain the source of duplicate prevention.
- A schedule with `product_id` must also have `team_id`, and the team must be active.
- A product schedule cannot target another product’s environment or resources.

---

## 4. Task model

Reuse `tasks` and `task_events`. Add product operations fields:

```text
tasks
├── ... existing columns ...
├── product_id             nullable FK → managed_projects
├── team_id                nullable FK → product_teams
├── task_kind              operations | maintenance | qa | security | backup | release | review | incident
├── estimated_effort_minutes nullable
├── completion_evidence_json nullable
├── blocked_reason         nullable
├── source_schedule_id     nullable FK → schedules
├── source_incident_id     nullable FK → incidents
└── schema_version
```

Dependencies get their own additive table:

```text
task_dependencies
├── task_id                FK → tasks
├── depends_on_task_id     FK → tasks
├── dependency_type        finish_to_start | start_to_start | blocks_release
├── created_at
└── PRIMARY KEY (task_id, depends_on_task_id)
```

Why not reuse `delegation_tasks.dependencies_json`: delegation tasks are a bounded
multi-agent execution graph, not the product operations backlog. Product tasks may spawn a
delegation project when execution needs multiple agents. The dependency table gives the
operations layer queryable blocking and overdue detection without overloading the
delegation payload.

---

## 5. Task lifecycle

```text
queued → running → waiting_for_approval → succeeded
                 ↘ blocked ↗
                 ↘ failed → retrying → running
                 ↘ cancelled
```

Product Operations adds `blocked` as a first-class reason while preserving the existing
task status contract. If the existing contract cannot accept `blocked` without a breaking
change, use `waiting_for_approval` plus a structured `blocked_reason` and add `blocked` in
the next contract version.

### 5.1 Required fields

- title and description;
- product and team;
- task kind;
- priority (P0–P3 mapped to existing numeric priority);
- owner/assignee;
- due date or explicit “no deadline”;
- estimated effort, or explicit “unknown”;
- dependencies;
- acceptance evidence;
- environment;
- required scopes and autonomy;
- approval requirement, if any.

### 5.2 Completion evidence

A task is not complete because an agent says so. Completion requires:

- a result record;
- an execution attempt with a terminal status;
- the acceptance evidence named by the task (test output, deploy record, scan result,
  document link, backup checksum, or owner sign-off);
- an audit event.

If evidence is missing, the task stays open or moves to `failed` with a reason.

---

## 6. Central coordination

The central layer computes:

| View | Rule |
|---|---|
| Overdue | `due_at < now` and status not terminal |
| Blocked | dependency unresolved or explicit blocked reason |
| Due today | `due_at` within the owner’s timezone day |
| Waiting approval | approval pending and action gated |
| Unowned | no active assignee and no team owner |
| Failed recently | terminal failure inside the review window |
| Schedule gaps | required operating schedule missing for the product tier |
| Dependency risk | shared dependency degraded or change window conflicts |

These are queries, not separate stores. The central layer does not copy task state into a
second database.

---

## 7. Resource allocation

Available resources:

- active agents and their current jobs;
- allowed tools and model connections;
- environment capacity;
- maintenance windows;
- owner approval bandwidth.

Allocation rules:

1. Never assign an agent outside its product scope.
2. Never exceed an agent’s concurrent job limit.
3. Never assign a gated task without the approval path.
4. Prefer the product team; use shared platform only through an explicit request.
5. Surface a conflict instead of silently reassigning across products.
6. If no resource is available, leave the task queued and report the constraint.

The central layer may **propose** a reassignment. It may not silently move an agent from one
product team to another.

---

## 8. Missed work and escalation

| Condition | Action |
|---|---|
| Schedule slot missed | Record `last_missed_at`, create a missed-run event, do not backfill silently |
| Task overdue by one interval | Notify team operations manager |
| Task overdue by two intervals or P0/P1 | Escalate to central operations |
| Blocked dependency older than threshold | Escalate to dependency owner |
| Repeated failure | Stop retrying, open an incident, escalate |
| No owner for a required schedule | Report a schedule gap to the owner |

Escalation is a recorded event with a recipient, reason, and timestamp. It is not a chat
message that can be lost.

---

## 9. Anti-fabrication rules

- Do not create a task just to show activity.
- Do not mark a task complete without evidence.
- Do not invent a due date for a schedule that has no cadence.
- Do not report uptime, latency, cost, or usage without a connected source.
- Do not let a model-generated summary replace a task record.
- Do not let a schedule run in production because the team is idle.

---

## 10. Test requirements

- Schedule materialisation is idempotent per slot.
- A missed slot is recorded and does not create duplicate tasks.
- Product/team scope is enforced on create, read, update, and delete.
- A task cannot depend on a task from another product without an approved cross-product
  scope.
- Blocked and overdue queries return only real records.
- Completion without evidence is rejected.
- A paused team creates no new tasks.
- A production-gated task cannot execute without a consumed approval.
