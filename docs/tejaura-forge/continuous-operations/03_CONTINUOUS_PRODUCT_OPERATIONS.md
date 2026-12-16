# Continuous Product Operations

**Status:** Proposed extension of the Product Operations package. The package already
defines the product/team registry, schedules, incidents, permissions, and sample UI. This
document adds the continuous operating contract and the growth/support/deployment surfaces.

---

## 1. Relationship to the existing package

Do not duplicate the following:

- product identity and team registry — see
  [../product-operations/01_PRODUCT_AND_TEAM_REGISTRY.md](../product-operations/01_PRODUCT_AND_TEAM_REGISTRY.md);
- schedule and task orchestration — see
  [../product-operations/02_SCHEDULING_AND_TASK_ORCHESTRATION.md](../product-operations/02_SCHEDULING_AND_TASK_ORCHESTRATION.md);
- monitoring and incidents — see
  [../product-operations/03_MONITORING_AND_INCIDENT_MANAGEMENT.md](../product-operations/03_MONITORING_AND_INCIDENT_MANAGEMENT.md);
- permissions — see
  [../product-operations/04_PERMISSIONS_AND_OWNER_AUTHORITY.md](../product-operations/04_PERMISSIONS_AND_OWNER_AUTHORITY.md);
- data model — see
  [../product-operations/05_DATA_MODEL_AND_API.md](../product-operations/05_DATA_MODEL_AND_API.md).

This document adds:

- product-scoped memory and objectives;
- continuous operating cadence;
- growth and support workflows;
- deployment and publishing gates;
- central coordination without context mixing.

## 2. Product operating unit

Every website, product, or business has one operating unit:

```text
Product
├── Product profile (identity, owner, lifecycle, criticality)
├── Dedicated operations team
├── Product workspace
├── Product memory and knowledge
├── Objectives and KPIs
├── Schedules and recurring maintenance
├── Health signals and incidents
├── Growth and content work
├── Customer feedback and support
├── Deployment and publishing gates
└── Reports and evidence
```

A product is not a tag on a global task list. Every task, schedule, incident, memory entry,
metric, experiment, report, and approval subject carries a `product_id`.

## 3. Product context and memory

### 3.1 Product memory scopes

| Scope | Contents | Default access |
|---|---|---|
| Product private | Strategy, customer notes, unpublished content, product-specific evidence | Product team + owner |
| Product shared | Public product facts, approved brand assets, published content | Product team + central read model |
| Central aggregate | Counts, health, cost, SLA, cross-product dependencies | Central operations |
| Owner-only | Credentials, contracts, sensitive incidents, financial data | Owner |

### 3.2 Memory rules

- Every memory entry has a source, truth class, created time, expiry, and product id.
- A model-generated summary is not a source.
- Cross-product retrieval requires an explicit owner grant and an audit event.
- A product pause does not delete memory; it blocks new retrieval by background work.
- A deleted or superseded entry is marked, not silently overwritten.
- Secrets never enter product memory.

### 3.3 Objectives

A product objective is measurable:

```text
objective_id
product_id
name
metric_definition_id
baseline_value
target_value
measurement_window
owner_id
review_cadence
status
evidence_refs
```

No objective is "grow traffic" without a metric definition, source, window, and baseline.

## 4. Continuous operating cadence

| Cadence | Work | Default mode |
|---|---|---|
| Continuous | Health checks, error detection, queue monitoring | Background |
| Every 5–15 minutes | Uptime, error rate, queue depth, stale data | Background |
| Hourly | Critical funnel and incident checks | Background |
| Daily | SEO snapshot, content calendar, support queue, cost report | Background |
| Weekly | Growth review, experiment readout, product report | Background + owner review |
| Monthly | Strategy review, objective reset, portfolio review | Owner-led |
| Event-driven | Incident, deployment, feedback spike, competitor change | Background |

Cadence is product-specific. A high-criticality product may need tighter checks than a
low-traffic internal tool.

## 5. Monitoring and incidents

Reuse the product-operations incident model. Continuous operations adds:

- signal freshness and coverage metadata;
- deduplication windows;
- incident-to-task linkage;
- recovery verification;
- post-incident improvement proposal;
- owner escalation for SEV1/SEV2;
- a clear distinction between `unknown`, `not_connected`, `degraded`, and `healthy`.

A missing signal is `unknown`, not `healthy`. A connector failure is `not_connected`, not a
green dashboard.

## 6. Growth operations inside a product

The product workspace exposes:

- **Search visibility** — crawl issues, index coverage, query trends, content gaps.
- **Performance** — Core Web Vitals, server latency, error rate, availability.
- **Conversion** — funnel definitions, drop-off, experiment results.
- **Content** — briefs, drafts, editorial calendar, internal links, freshness.
- **Social** — approved channels, scheduled posts, engagement metrics.
- **Competitor and market** — public sources, changes, positioning, pricing pages.
- **Customer feedback** — themes, sentiment as model output, support drafts, retention.
- **Product opportunities** — evidence-backed ideas linked to experiments.

Every number has a source and a timestamp. A missing or stale number is shown as missing or
stale. See [05_BUSINESS_GROWTH_OPERATIONS.md](05_BUSINESS_GROWTH_OPERATIONS.md).

## 7. Customer feedback and support

### 7.1 Feedback ingestion

Approved sources may include:

- support inbox or helpdesk export;
- public reviews;
- in-product feedback;
- survey responses;
- owner-entered notes.

### 7.2 Rules

- PII is minimised and redacted before model use where possible.
- A support draft is a draft, not a sent message.
- Sending an external reply requires approval or a pre-authorised support grant.
- A customer-facing promise is not made without owner policy.
- Feedback themes cite the underlying items; sentiment is labelled as model output.
- Retention follows the product's data policy.

### 7.3 Escalation

A repeated complaint, security report, or billing issue opens an incident or owner task. It
does not disappear into a content queue.

## 8. Deployment and publishing

### 8.1 Deployment classes

| Class | Example | Default gate |
|---|---|---|
| Sandbox | Build and test in isolation | Policy allow |
| Staging | Deploy to a non-public staging target | L3 owner approval |
| Production | Change a live product | L4 owner only |
| Rollback | Restore a previous known-good version | Owner-approved; may be pre-authorised for incident response |

### 8.2 Publishing classes

| Class | Example | Default gate |
|---|---|---|
| Draft | Create unpublished content | L1 |
| Internal review | Share with owner/team | L1/L2 |
| Scheduled public post | Publish at a future time | L4 or a time-bound pre-authorisation |
| Immediate public post | Publish now | L4 or a narrow pre-authorisation |
| Paid promotion | Spend money | L4 owner only |

### 8.3 Pre-authorisation grant

A publishing grant records:

- channel and account;
- allowed content types;
- maximum posts and frequency;
- start and expiry time;
- budget cap (including zero);
- approver and approval time;
- revocation time and reason;
- audit correlation.

A grant never covers payments, credentials, account changes, or destructive actions.

## 9. Central Operations Control

Central operations coordinates:

- portfolio priorities;
- shared worker and model capacity;
- cross-product dependencies;
- shared incidents;
- cost and SLA reporting;
- owner escalations;
- product health comparisons.

Central operations does **not**:

- read product-private memory without a grant;
- merge product contexts into one prompt;
- reassign an agent without an owner-approved change;
- override a product's approval gate;
- mark a product healthy when its signals are missing.

The central view is a read model over product-scoped records. It is not a second source of
truth.

## 10. Product lifecycle and pause

```mermaid
stateDiagram-v2
  [*] --> build
  build --> test
  test --> release
  release --> monitor
  monitor --> maintain
  maintain --> improve
  improve --> monitor
  monitor --> review
  review --> maintain: continue
  review --> paused: owner pause
  paused --> monitor: owner resume
  review --> retired: owner retire
  retired --> [*]
```

- A paused product creates no new background tasks.
- A paused product may still receive owner interactive work.
- A retired product stops schedules and publishing grants.
- Retirement does not delete evidence or audit.
- A product cannot be retired while an incident is open without an owner decision.

## 11. Operating report

Each product report contains:

- period and timezone;
- health and incident summary;
- task and schedule completion;
- SLA and queue latency;
- cost and resource use;
- growth metrics with source and freshness;
- open opportunities and experiments;
- approvals and owner decisions;
- stale or missing data;
- next actions and owner decisions required.

A report with missing data says what is missing. It does not fill gaps with estimates unless
the estimate is labelled and sourced.

## 12. UI surfaces

The existing `/forge-app.html#operations` workspace is the starting point. Continuous
operations adds:

- a queue and worker strip in Central Operations;
- a visible pause banner and resume action for the owner;
- product objectives, schedule next-run, and incident status in Product Operations;
- a growth tab with source, freshness, and missing-data labels;
- an improvement tab with proposal, evidence, review, and rollback state;
- a publishing inbox with grant, content hash, and revocation state.

Every sample value stays labelled as sample until a real persisted source is connected. The UI
must not imply background execution when the runtime is stopped.

## 13. Test requirements

- Product-scoped task, schedule, incident, memory, metric, and report isolation.
- Cross-product access denied without grant.
- Paused product creates no background work.
- Missing signal shown as unknown, not healthy.
- Support draft cannot send without approval.
- Production deploy and public publish blocked without owner gate.
- Pre-authorisation grant expires and revokes correctly.
- Central aggregate does not expose product-private content.
- Report labels stale and missing data.

## 14. Related documents

- [../product-operations/00_ARCHITECTURE.md](../product-operations/00_ARCHITECTURE.md)
- [04_SELF_IMPROVEMENT_ENGINE.md](04_SELF_IMPROVEMENT_ENGINE.md)
- [05_BUSINESS_GROWTH_OPERATIONS.md](05_BUSINESS_GROWTH_OPERATIONS.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
