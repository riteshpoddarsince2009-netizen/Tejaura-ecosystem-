# Product Operations — UI Specification

**Status:** Representative UI submitted for review. Sample data only. No monitoring,
scheduling, deployment, or provider call is connected.

**Design language:** Atelier Instrument — warm paper, graphite ink, one ember signal,
verdigris for verified evidence, editorial hierarchy, and instrument-like readouts.

**Route:** `/forge-app.html#operations`

---

## 1. Navigation model

The Operations workspace is a secondary rail item (`Ops`) in the forge prototype. It is
also reachable from the command palette. It contains three dedicated views:

```text
Operations Control
├── Central Operations
│   ├── Portfolio readouts
│   ├── Product portfolio
│   ├── Global schedule
│   ├── Task coordination
│   ├── Cross-product dependencies
│   ├── Resource allocation
│   ├── Incidents and escalations
│   └── Consolidated report
├── Product Operations
│   ├── Product selector
│   ├── Product identity and lifecycle
│   ├── Assigned team
│   ├── Operational status
│   ├── Upcoming schedule
│   ├── Active tasks
│   ├── Maintenance history
│   ├── Issues and incidents
│   ├── Recent updates
│   └── Product health report
└── Team Workspace
    ├── Team selector
    ├── Responsibilities
    ├── Agents and tools
    ├── Current assignments
    ├── Schedule
    ├── Task history
    ├── Knowledge and documentation
    └── Performance and quality reports
```

The three views share one workspace so the owner can move from company-wide coordination to
a product team without losing context. They remain distinct surfaces with distinct data and
permissions.

---

## 2. Central Operations

### 2.1 Header

| Element | Copy |
|---|---|
| Eyebrow | Company operations · multi-product |
| H1 | Operations Control |
| Description | Coordinate product teams, schedules, incidents, and evidence across every registered product. |
| Status strip | PRODUCTS 4 · TEAMS 4 · ACTIVE TASKS 11 · INCIDENTS 2 · OWNER GATES 2 |
| Primary action | Add product |
| Secondary action | Owner approvals |
| Badge | Sample data |

### 2.2 Readouts

| Readout | Meaning |
|---|---|
| Products | Registered products with an operations profile |
| Healthy | Products with a current healthy signal |
| Attention | Products with a degraded signal or open incident |
| Overdue | Tasks past due and not terminal |
| Blocked | Tasks with an unresolved dependency |
| Owner gates | Pending approvals that block work |

### 2.3 Product portfolio

Each product row shows product name and type, lifecycle stage, health pill, assigned team,
active task count, next maintenance window, open incident count, and owner. Clicking a
product opens Product Operations for that product.

### 2.4 Global schedule

A compact agenda of the next operating events: daily operations review, weekly maintenance
plan, recurring QA and security checks, backup verification, monthly product review, and
maintenance windows. Each item shows product, cadence, next run, duration, owner, and
whether it is gated.

### 2.5 Task coordination

Four columns: Overdue, Blocked, Due today, and Waiting approval. A task row shows priority,
product, title, owner, due, and evidence requirement.

### 2.6 Cross-product dependencies

Rows for shared runtime, Secret Vault, deployment pipeline, analytics, and design tokens.
Each row shows affected products, owner, status, and next change window.

### 2.7 Resource allocation

Shows active agents, assigned products, available slots, and constraints. It does not
invent utilization percentages.

### 2.8 Incidents and escalations

Shows severity, product, status, detected time, owner escalation, and recovery state.
Critical incidents are visually prominent and link to the product view.

### 2.9 Consolidated report

A preview card with period, generated time, products covered, open incidents, overdue tasks,
and owner decisions. It is labelled “Sample report” and has no download action until the
backend exists.

---

## 3. Product Operations

### 3.1 Product selector

Four sample products: AI ATLAS, TEJAURA Launcher, tejaura.com, and Internal Infrastructure.
The selected product changes every block below. The selector is a row of product cards, not
a generic dropdown-only control.

### 3.2 Product identity

Shows name, type, lifecycle, health, environment, owner, and assigned team.

### 3.3 Assigned team

A compact list of roles and agents, with autonomy and current assignment. A link opens the
Team Workspace for that team.

### 3.4 Operational status

Signals: deployment, monitoring, backup, security, accessibility, dependencies, model
runtime. Each shows status, source, last checked, and a plain-language note. Unavailable
signals say “Not connected” or “Unknown.”

### 3.5 Upcoming schedule

The next operating events for the product, with cadence, next run, owner, and gate.

### 3.6 Active tasks

Task rows with priority, title, owner, due, status, and evidence. Blocked and overdue tasks
are visually distinct. No fake progress bars.

### 3.7 Maintenance history

Recent maintenance records with date, change, result, evidence, and owner.

### 3.8 Issues and incidents

Incident rows with severity, status, detected time, root cause, recovery, and preventive
action. A critical incident shows the owner escalation state.

### 3.9 Recent updates

Release and change records with environment, result, and rollback status.

### 3.10 Product health report

A report card with the period, signal coverage, open incidents, overdue tasks, and owner
decisions. It says “Sample report” until real reporting exists.

---

## 4. Team Workspace

### 4.1 Team selector

Sample teams: AI ATLAS Operations Team, TEJAURA Launcher Operations Team, tejaura.com
Operations Team, and Internal Infrastructure Operations Team.

### 4.2 Team identity

Name, mission, product scope, tier, autonomy ceiling, owner, status, and member count.

### 4.3 Responsibilities

Explicit role cards with responsibilities. Combined roles show both responsibilities. No
role is implied by a job title alone.

### 4.4 Agents and tools

Agent rows with role, autonomy, status, allowed tools, and current assignment. A tool is
shown only if the agent is permitted to use it.

### 4.5 Current assignments

Tasks and incidents assigned to the team, with due date and state.

### 4.6 Schedule

The team’s recurring operating schedule.

### 4.7 Task history

Recent completed, failed, and cancelled tasks with evidence.

### 4.8 Knowledge and documentation

Runbooks, architecture notes, decisions, incident reviews, and maintenance records. Each
entry shows kind, owner, updated time, and visibility.

### 4.9 Performance and quality reports

Review cadence, last review, open findings, test evidence, and owner decisions. No invented
scores.

---

## 5. Responsive behavior

- 390px: one column, horizontal product/team selector with scroll snap, no page overflow.
- 768px: two-column readouts and schedule.
- 1024px+: central two-column layout with a sticky product context where appropriate.
- Tables become stacked records below 720px.
- Touch targets are at least 44px.
- The mobile bar does not gain a seventh primary item; Operations is a secondary rail item.

---

## 6. Accessibility

- One `h1` per route.
- Tabs use `role="tablist"`, `role="tab"`, `aria-selected`, and `role="tabpanel"`.
- Product and team selectors use `aria-pressed` or radio semantics.
- Status uses text plus colour, never colour alone.
- Health and severity are readable without icons.
- The selected product/team is announced through a polite status region.
- All controls meet WCAG 2.2 target size.
- axe WCAG 2.2 AA passes on desktop and mobile.
- Reduced motion is respected.
- No motion is required to understand state.

---

## 7. Copy rules

- Say “Sample data” in the prototype.
- Say “Not connected” when a signal has no integration.
- Say “Unknown” when a value is not available.
- Say “Preview only” for routing and consolidated reports until the backend exists.
- Say “Needs owner approval” for gated actions.
- Never say “autonomous operations” until real integrations, agents, scheduling, and
  monitoring are implemented and tested.
- Never claim uptime, latency, cost, or customer numbers without a source.

---

## 8. Representative UI boundary

The prototype uses sample products, teams, tasks, schedules, incidents, and reports; makes
no monitoring, scheduling, deployment, or provider request; stores no credential; has no
reveal action; has no real operations route; labels all data as sample; and does not claim
that any product is actually operated.

The real UI replaces sample data with the API and keeps the same honest states.

---

## 9. Screenshots

Captured from the running forge prototype after implementation.

| View | File |
|---|---|
| Central Operations — desktop light | `screenshots/operations-central-light.png` |
| Central Operations — desktop dark | `screenshots/operations-central-dark.png` |
| Product Operations — AI ATLAS | `screenshots/operations-product-atlas.png` |
| Product Operations — TEJAURA Launcher | `screenshots/operations-product-launcher.png` |
| Team Workspace | `screenshots/operations-team.png` |
| Mobile — Central Operations | `screenshots/operations-mobile-central.png` |
| Mobile — Product Operations | `screenshots/operations-mobile-product.png` |
