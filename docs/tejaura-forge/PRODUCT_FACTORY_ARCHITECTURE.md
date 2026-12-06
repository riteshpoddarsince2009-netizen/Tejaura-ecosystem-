# TEJAURA FORGE — Product Factory Architecture

**Status:** PROPOSED. Stage 4.5 has project records and approval-gated staging/production
deploy requests; Stage 4.6 has a mission-like project and task DAG. There is no product
lifecycle, portfolio isolation, or operations layer yet.

---

## 1. Product lifecycle

```mermaid
flowchart LR
  DISCOVER[Discover] --> VALIDATE[Validate]
  VALIDATE --> ARCHITECT[Architect]
  ARCHITECT --> DESIGN[Design]
  DESIGN --> BUILD[Build]
  BUILD --> TEST[Test]
  TEST --> REVIEW[Review]
  REVIEW --> APPROVE[Owner approve]
  APPROVE --> RELEASE[Release]
  RELEASE --> OPERATE[Operate]
  OPERATE --> IMPROVE[Improve]
  IMPROVE --> BUILD
  OPERATE --> RETIRE[Retire]
  VALIDATE --> STOP[Stop / reject]
  REVIEW --> REWORK[Rework]
  REWORK --> BUILD
```

Each arrow is an explicit mission/task transition with evidence and approval rules. The
factory is a set of reusable workflows, not a single autonomous loop.

---

## 2. Product record

```json
{
  "product_id": "prod_...",
  "owner_id": "owner_primary",
  "name": "Example product",
  "problem": "What problem it solves",
  "target_segment": "Who it is for",
  "status": "discovery | validation | build | staging | production | operating | retired",
  "business_case_id": "case_...",
  "mission_ids": ["mis_..."],
  "environments": {
    "sandbox": { "kind": "isolated", "status": "ready" },
    "staging": { "kind": "staging", "url": null, "status": "not_created" },
    "production": { "kind": "production", "url": null, "status": "not_created" }
  },
  "repositories": [
    { "provider": "github", "repo": "owner/repo", "branch": "main", "app_installation_id": "..." }
  ],
  "data_classification": "public | internal | confidential | restricted",
  "retention_policy_id": "ret_...",
  "credential_scope_id": "scope_...",
  "release_policy": {
    "require_independent_qa": true,
    "require_security_review": true,
    "require_owner_release": true,
    "rollback_required": true
  },
  "cost_model": {
    "currency": "INR",
    "monthly_budget": 0,
    "unit_cost": null
  },
  "created_at": "2026-11-24T00:00:00.000Z",
  "updated_at": "2026-11-24T00:00:00.000Z"
}
```

---

## 3. Stage responsibilities

| Stage | Owner-visible output | Required evidence | Gate |
|---|---|---|---|
| **Discover** | Opportunity record | sources, uncertainty, alternatives | owner decides to validate |
| **Validate** | Validation plan/result | customer/problem evidence, not fabricated demand | owner approves build |
| **Architect** | Architecture + ADRs | trade-offs, benchmark plan, risk | architecture review |
| **Design** | PRD, UX, UI spec, accessibility | design review, prototypes | design review |
| **Build** | Code/artifacts in sandbox | diff, tests, build | engineering review |
| **Test** | Test report | reproducible evidence | QA gate |
| **Review** | Independent verdicts | functional/security/performance/usability | no self-approval |
| **Approve** | Owner release decision | full evidence bundle | L4 owner approval |
| **Release** | Staging/production deployment | deploy log, health, rollback | staging L3; production L4 |
| **Operate** | Health, incidents, support | monitoring, runbooks | owner-defined SLO |
| **Improve** | Improvement mission | measured outcome | owner prioritisation |
| **Retire** | Archived product | data/credential cleanup | L4 destructive approval |

---

## 4. Environment isolation

```mermaid
flowchart TB
  PRODUCT[Product] --> SANDBOX[Sandbox<br/>ephemeral]
  PRODUCT --> STAGING[Staging<br/>non-public]
  PRODUCT --> PROD[Production<br/>public]
  SANDBOX --> DATA1[(ephemeral data)]
  STAGING --> DATA2[(staging data)]
  PROD --> DATA3[(production data)]
  SANDBOX -. no prod creds .-> PROD
  STAGING -. no prod creds .-> PROD
  PROD --> OBS[Monitoring / alerts]
  STAGING --> OBS
```

Rules:

- Each product has separate credentials, data stores, artifacts, and permissions.
- Staging never shares production secrets or customer data.
- Sandbox is ephemeral and destroyed after the task.
- Production access is owner-approved and least-privilege.
- Cross-product data access is denied by default.
- A product cannot read another product's memory/evidence.
- Shared infrastructure (control plane, model workers) is multi-tenant by scope, not by
  trust.

---

## 5. Release process

```mermaid
sequenceDiagram
  participant DEV as Engineering
  participant QA as Independent QA
  participant SEC as Security
  participant O as Owner
  participant ENV as Environment
  DEV->>QA: artifact + evidence
  QA->>SEC: review bundle
  SEC-->>QA: security verdict
  QA-->>O: release recommendation
  O->>O: approve exact release hash
  O->>ENV: deploy staging (L3)
  ENV-->>O: staging health
  O->>ENV: approve production (L4)
  ENV-->>O: production health + rollback ready
```

Release requirements:

- immutable artifact hash;
- changelog and diff;
- test evidence with command/environment;
- independent functional and security verdicts;
- accessibility/performance checks for UI;
- rollback plan and tested rollback;
- owner approval bound to the exact artifact hash;
- health checks and monitoring;
- post-release verification.

Production deploy is L4 and cannot be delegated to an agent. Staging deploy is L3 with
approval. Public publishing is L4 even if the artifact is already deployed.

---

## 6. Operations and support

- Runbooks are versioned skills with tests where possible.
- Monitoring is read-only by default; alerts create owner-visible incidents.
- Support drafts responses; sending requires L4.
- Incident response follows the security model.
- On-call is the owner initially; the system may triage and prepare context, not act
  autonomously on production.
- Cost and usage are tracked per product; a product exceeding budget stops new work until
  the owner raises it.

---

## 7. Portfolio management

The CEO/Strategy capability may propose a portfolio view:

- product stage, evidence strength, cost, revenue (if any), risk, owner attention;
- opportunities ranked by evidence and uncertainty;
- products to pause/retire with reasons;
- dependencies and shared capabilities.

The owner decides. The system cannot kill or launch a product on its own.

---

## 8. Product isolation tests

Every product release should include:

- cross-project access denial test;
- credential scope test;
- data isolation test;
- public/private artifact test;
- rollback test;
- audit completeness test;
- secret non-exposure test;
- cost/budget test.

---

## 9. Failure handling

| Failure | Behaviour |
|---|---|
| Staging unhealthy | Block production; rollback staging |
| Production unhealthy | Rollback; owner alert |
| Missing approval | No deploy/publish |
| Missing evidence | No release |
| Cross-project access attempt | Deny + incident |
| Budget exceeded | Stop new work; owner decision |
| Credential leak | Revoke, rotate, incident, audit |
| Product retired | Archive data per policy; revoke credentials; owner approval |

---

## 10. Related documents

- [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md)
- [QUALITY_AND_BENCHMARK_FRAMEWORK.md](QUALITY_AND_BENCHMARK_FRAMEWORK.md)
- [TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md](TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md)
- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [DATA_MODEL_AND_EVENT_FLOWS.md](DATA_MODEL_AND_EVENT_FLOWS.md)
