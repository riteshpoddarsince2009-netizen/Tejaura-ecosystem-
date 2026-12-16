# Monitoring and Incident Management

**Status:** Proposed. No monitoring integration or incident route has been added.

---

## 1. Monitoring principles

- Monitor only real signals from real integrations.
- If a signal is unavailable, show “Not connected” or “Unknown.”
- Never infer uptime, latency, error rate, cost, or user count.
- A health status without a sample, check, or owner confirmation is `unknown`.
- A degraded dependency is not a product incident until it affects the product.
- An incident is not closed because a timer expired.

---

## 2. Signal catalog

| Signal | Source | Product scope | Evidence |
|---|---|---|---|
| Deployment status | `managed_projects.deployment_status`, deploy records | Per product | Deploy id, environment, result |
| Health check | HTTP/TCP probe or platform health endpoint | Per product | Status code, latency, timestamp |
| Error rate | Application logs or metrics integration | Per product | Window, count, threshold |
| Latency | Metrics integration | Per product | p50/p95/p99, window |
| Backup status | Backup job record | Per product / shared | Backup id, checksum, restore drill |
| Security scan | Scanner integration | Per product | Scan id, findings, severity |
| Dependency status | Package and runtime checks | Per product / shared | Version, advisory, compatibility |
| Accessibility | Automated axe or manual review | Per product | Route, violations, reviewer |
| Performance | Lighthouse or metrics | Per product | Score, sample, route |
| Model runtime | `model_worker_heartbeats`, connection validation | Shared / product routing | Worker health, queue depth, last error |
| Connection health | AI Connections validation record | Shared / product routing | Connection id, stage, timestamp |
| Customer feedback | Support integration | Per product | Ticket id, theme, severity |

### 2.1 Health states

| State | Meaning |
|---|---|
| `healthy` | Latest real signal is within threshold |
| `degraded` | Signal exists and is outside threshold, but service is available |
| `incident` | An open incident affects the product |
| `unknown` | No current signal or integration |
| `not_connected` | No integration is configured |
| `paused` | Monitoring intentionally paused by owner |

The UI must not collapse `unknown` and `not_connected` into `healthy`.

---

## 3. Health samples

```text
product_health_samples
├── sample_id              primary key
├── product_id             FK → managed_projects
├── signal_key             uptime | latency | error_rate | backup | security | ...
├── value_json             real measured value
├── unit                   ms | percent | count | status | score
├── source                 integration id
├── observed_at            timestamp
├── expires_at             nullable
├── created_at
└── schema_version
```

Retention is owner-configurable. Old samples are aggregated, not silently deleted without a
retention decision.

---

## 4. Incident lifecycle

```text
detected → triaged → investigating → mitigated → resolved → verified → closed
                                              ↘ reopened
```

| State | Required fields | Owner action |
|---|---|---|
| `detected` | product, severity, signal, first observed time, detector | None |
| `triaged` | impact, affected surface, incident owner, priority | None unless critical |
| `investigating` | hypotheses, evidence links, actions taken | None unless critical |
| `mitigated` | mitigation, current customer impact, rollback state | Owner notified |
| `resolved` | fix, deploy/change reference, residual risk | Owner notified |
| `verified` | recovery check, monitoring window, evidence | Owner may accept |
| `closed` | closure reason, preventive actions, review date | Owner sign-off for SEV1/SEV2 |

### 4.1 Severity

| Severity | Definition | Escalation |
|---|---|---|
| SEV1 | Product unavailable, data loss, security breach, or critical owner impact | Immediate owner escalation |
| SEV2 | Major feature unavailable or severe degradation | Owner escalation within the configured window |
| SEV3 | Partial degradation or workaround available | Team operations manager; central summary |
| SEV4 | Minor issue or cosmetic defect | Product backlog |

Thresholds are configured per product and environment. A default is not a substitute for
an owner decision.

### 4.2 Incident record

```text
incidents
├── incident_id            primary key
├── product_id             FK → managed_projects
├── team_id                FK → product_teams
├── severity               SEV1 | SEV2 | SEV3 | SEV4
├── status                 detected | triaged | investigating | mitigated | resolved | verified | closed
├── title / summary
├── detected_at            timestamp
├── detected_by            monitor | agent | owner | customer
├── affected_surface       text
├── root_cause             nullable
├── resolution             nullable
├── recovery_verified_at   nullable
├── preventive_actions_json
├── owner_escalated_at     nullable
├── approval_id            nullable
├── created_by / created_at / updated_at
└── schema_version
```

### 4.3 Incident events

Every transition writes an event:

```text
incident_events
├── event_id               primary key
├── incident_id            FK → incidents
├── event_type             detected | triaged | investigating | mitigated | resolved | verified | closed | reopened | escalated
├── actor_id
├── message
├── evidence_json
├── created_at
└── schema_version
```

### 4.4 Preventive actions

```text
incident_actions
├── action_id              primary key
├── incident_id            FK → incidents
├── action_type            prevent | detect | mitigate | document | test
├── description
├── owner_id
├── due_at
├── status                 open | in_progress | done | cancelled
├── completion_evidence_json
└── created_at / updated_at
```

A preventive action is a task-like record. It can be linked to a product task, but it is not
marked done without evidence.

---

## 5. Detection and deduplication

- Alerts from `execution_alerts` may open an incident.
- Repeated identical alerts update the existing incident; they do not create duplicates.
- Deduplication key: product + signal + affected surface + open state.
- A resolved incident can reopen with a new event, not a new incident id, when the same
  root cause recurs inside the review window.
- A critical incident creates one owner escalation and one audit event, not a message storm.

---

## 6. Recovery verification

An incident moves to `verified` only when:

- the fix is deployed or the mitigation is confirmed;
- the original signal is back within threshold for the verification window;
- the affected surface is checked;
- rollback or forward-fix evidence is recorded;
- the owner accepts the verification for SEV1/SEV2.

If the signal is unavailable, the incident cannot be verified. It stays `resolved` with an
explicit “verification blocked” reason.

---

## 7. Escalation policy

```text
SEV1 → owner immediately; central operations; product team
SEV2 → owner within configured window; central operations
SEV3 → product operations manager; central daily report
SEV4 → product backlog
```

Escalation must include:

- incident id and severity;
- affected product and surface;
- current impact;
- what is known and what is not known;
- immediate mitigation;
- owner decision required, if any.

No team may downgrade a severity to avoid escalation without a recorded owner decision.

---

## 8. Audit and reporting

- Incident creation, transition, escalation, and closure are audited.
- The consolidated report includes open incidents, severity, age, owner, and recovery state.
- The product report includes incident history and preventive actions.
- A closed incident with an open preventive action is flagged.
- A SEV1/SEV2 without a post-incident review date is flagged.

---

## 9. Test requirements

- Unknown signals render as `unknown` or `not_connected`, never `healthy`.
- Incident transition requires valid evidence and an actor.
- SEV1/SEV2 cannot close without owner sign-off.
- Duplicate alerts update one incident.
- A resolved incident cannot verify while the signal is unavailable.
- Cross-product incident access requires scope and audit.
- No monitoring route exists until a real integration is configured.
