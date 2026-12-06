# TEJAURA FORGE — Agent Capability and Permission Model

**Status:** PROPOSED target model. Existing Stage 4.6 has ten static department definitions
and a working policy/approval/RBAC foundation; capability passports and dynamic activation
are not implemented.

---

## 1. Capability Passport

Every agent instance is created from a signed, versioned Capability Passport. A passport is
not a prompt and not a role name; it is the complete bounded authority of one agent
instance.

```json
{
  "passport_id": "cap_...",
  "passport_version": 3,
  "agent_instance_id": "agent_...",
  "identity": {
    "agent_id": "engineering_web",
    "display_name": "Engineering — Web",
    "department": "engineering",
    "role": "web_implementation",
    "parent_passport_id": "cap_department_engineering"
  },
  "capabilities": [
    "engineering.web",
    "engineering.testing",
    "quality.unit_test_design"
  ],
  "model_assignment": {
    "category": "coding",
    "preferred_model_ids": ["qwen2.5-coder-7b"],
    "fallback_model_ids": ["qwen2.5-7b"],
    "allow_paid_api": false,
    "max_context_tokens": 32768,
    "max_output_tokens": 4096
  },
  "tool_grants": [
    {
      "tool_id": "sandbox.workspace",
      "scopes": ["fs:read:workspace", "fs:write:sandbox"],
      "environment": "sandbox",
      "max_calls_per_task": 50
    },
    {
      "tool_id": "sandbox.test_runner",
      "scopes": ["exec:run:sandbox"],
      "allowed_commands": ["node --test", "python3 -m unittest discover -v", "pytest -q"],
      "timeout_ms": 120000
    }
  ],
  "permission_scope": {
    "max_autonomy": "L2",
    "allowed_actions": ["agent:write_code", "agent:test", "sandbox:write", "sandbox:execute"],
    "forbidden_actions": ["deploy:production", "publish:public", "permission:grant", "approval:decide"],
    "environments": ["sandbox"]
  },
  "resource_limits": {
    "max_compute_ms": 600000,
    "max_model_tokens": 200000,
    "max_artifact_mb": 256,
    "max_external_spend": 0,
    "max_concurrent_tasks": 1
  },
  "supported_tasks": [
    "implement_web_feature",
    "write_tests",
    "produce_diff"
  ],
  "verification_requirements": {
    "self_review_allowed": false,
    "independent_review_required": true,
    "required_evidence": ["diff", "test_evidence"],
    "required_reviewers": ["quality.code", "security.web"]
  },
  "performance_history": {
    "tasks_completed": 0,
    "tasks_failed": 0,
    "median_cycle_time_ms": null,
    "review_pass_rate": null,
    "incident_count": 0
  },
  "provenance": {
    "created_by": "owner",
    "created_at": "2026-11-24T00:00:00.000Z",
    "source_template": "engineering_web_v1",
    "signature": "ed25519:..."
  }
}
```

### Passport invariants

1. A passport cannot grant an action outside its parent template or the policy catalog.
2. A passport cannot grant `L4`, `approval:decide`, `permission:grant`,
   `governance:modify`, `rbac:manage`, `credential:access`, or `data:delete`.
3. A passport cannot grant a tool not registered and enabled.
4. A passport cannot grant an environment not permitted by the action catalog.
5. A passport's `max_autonomy` is capped by the department and system configuration.
6. A passport cannot be modified by the agent that holds it.
7. A passport change is an owner-approved `L4` governance action.
8. A passport is invalid if its model, tool, or required runtime is unavailable; the agent
   is not activated or is activated in a reduced capability mode with explicit labels.

---

## 2. Departments are logical boundaries

The following twelve departments are **organisational labels**, not twelve permanent
services. Agents are instantiated only when a mission requires their capabilities.

| # | Department | Typical capabilities | Typical outputs | Cannot |
|---|---|---|---|---|
| 1 | CEO and Strategy | mission decomposition, prioritisation, consolidation, portfolio review | plans, decisions, consolidated reports | approve its own work, deploy, spend |
| 2 | Mission Intelligence | objective clarification, constraint extraction, acceptance design | mission drafts, clarification questions | execute unclear missions |
| 3 | Global Research | source collection, synthesis, evidence mapping | research briefs, source tables, gap reports | fabricate sources, publish |
| 4 | Architecture Lab | alternatives, trade-off analysis, prototypes, ADRs | architecture proposals, benchmarks | change governance, merge |
| 5 | Engineering | code, tests, build, diff, sandbox execution | patches, test evidence, build artifacts | deploy, publish, access secrets |
| 6 | Product and Design | PRD, UX flows, UI specs, accessibility, design review | specs, prototypes, design findings | ship without engineering/QA |
| 7 | QA and Evaluation | functional, regression, performance, reliability, usability review | verdicts, findings, evidence bundles | approve own development |
| 8 | Security and Trust | threat model, secure code review, dependency and sandbox review | security verdict, findings, incident notes | grant permissions, access secrets |
| 9 | Business Intelligence | market, competitor, cost, revenue, feasibility | business cases, sensitivity analysis | invent demand/revenue |
| 10 | Growth and Partnerships | acquisition experiments, partnership drafts, channel analysis | campaign drafts, partner briefs | publish, contact externally without approval |
| 11 | Operations and Support | runbooks, support triage, monitoring, incident drafts | runbooks, tickets, status reports | production mutation without approval |
| 12 | Memory and Knowledge | memory curation, deduplication, taxonomy, retrieval quality | memory records, corrections, knowledge maps | rewrite audit/evidence |

### Existing Stage 4.6 department mapping

The current ten definitions map to the target as follows:

| Stage 4.6 agent | Target department | Gap |
|---|---|---|
| `ceo_strategy` | CEO and Strategy | keep; add portfolio/budget decisions |
| `engineering` | Engineering | keep; add capability passport and richer tools |
| `design` | Product and Design | keep; add UX/accessibility review |
| `seo` | Growth and Partnerships | keep as bounded SEO capability |
| `content_social` | Growth and Partnerships | keep; publish remains L4/manual |
| `customer_support` | Operations and Support | keep; add ticketing tool gateway |
| `analytics` | Business Intelligence | keep; add evidence and cost models |
| `security` | Security and Trust | keep; strengthen independence |
| `qa_reviewer` | QA and Evaluation | keep; separate reviewer identity |
| `research` | Global Research | keep; add source registry and collection approval |

Mission Intelligence, Architecture Lab, and Memory and Knowledge are **PROPOSED** additions;
they should be capabilities/tasks first, not new always-on services.

---

## 3. Dynamic activation

```mermaid
flowchart LR
  MISSION[Mission requirements] --> MATCH[Capability matcher]
  MATCH --> REG[Capability registry]
  REG --> PASSPORT[Select/instantiate passport]
  PASSPORT --> CHECK{Model + tool + runtime<br/>available?}
  CHECK -->|yes| ACTIVE[Activate agent instance]
  CHECK -->|no| REDUCED[Activate reduced mode<br/>or queue]
  ACTIVE --> TASK[Bind to task lease]
  TASK --> RUN[Run bounded task]
  RUN --> DONE[Release instance]
  REDUCED --> OWNER[Owner visible limitation]
```

Rules:

- An agent is activated per mission/task, not permanently running.
- A department may have zero active agents.
- An agent instance cannot serve two missions with different data scopes.
- Idle instances are released; long-running services are reserved for infrastructure
  (router, sandbox, browser), not department agents.
- Activation requires a valid passport, available model/tool, and policy preflight.
- If a required capability is missing, the mission is `BLOCKED` or the owner is asked to
  approve a new capability/passport.

---

## 4. Assignment rules

1. **Capability match:** task requires capabilities; candidate passports must include all
   mandatory capabilities.
2. **Authority match:** task action/environment must be within the passport.
3. **Independence:** a reviewer cannot be the developer or share the same agent instance;
   high-impact review requires a separate reviewer passport.
4. **Availability:** model, tool, runtime, and budget must be available.
5. **Performance:** prefer passports with better verified pass rate and lower cost, but
   never sacrifice mandatory capability or independence.
6. **No self-dealing:** an agent cannot assign itself, approve itself, or evaluate its own
   output.
7. **Project isolation:** an agent instance is bound to one project/product; cross-project
   context requires a new instance and explicit permission.

---

## 5. Authority model and exact action mapping

### 5.1 Target level definitions

FORGE adopts the owner-requested four-level semantic model. TEJAURA's existing `L0` is
retained as the read-only sub-level of L1 for backward compatibility.

| Level | Name | Meaning | Who may execute |
|---|---|---|---|
| **L1** | Research and analysis | Read-only inspection, research, evidence gathering, security/QA analysis; no side effects | Agent or owner |
| **L2** | Drafting, planning, and sandbox execution | Drafts, plans, specs, reversible sandbox writes/tests, local model inference, isolated workspace operations | Agent or owner |
| **L3** | Approved internal change/controlled operation | Staging deploy, approved external API call, worker registration, approved internal change | Agent with explicit owner approval |
| **L4** | Sensitive external/production action | Production deploy, public publish, payment, credential access, permission/governance change, destructive data action | Owner only |

### 5.2 Target FORGE action mapping

This is the **target** mapping. It is not a claim that the current code already uses it.
Every action remains in the closed catalog; unknown actions deny.

| Action | Target level | Required scope | Environment | Owner-only |
|---|---|---|---|---|
| `workspace:read` | L1 (L0 compatibility) | `fs:read:workspace` | sandbox/local/staging | no |
| `governance:read` | L1 (L0 compatibility) | `governance:read` | all | no |
| `proposal:draft` | L2 | `proposal:draft` | sandbox/local/staging | no |
| `sandbox:write` | L2 | `fs:write:sandbox` | sandbox | no |
| `sandbox:execute` | L2 | `exec:run:sandbox` | sandbox | no |
| `agent:plan` | L2 | `agent:plan` | sandbox/local/staging | no |
| `agent:delegate` | L2 | `delegation:create` | sandbox/local/staging | no |
| `agent:write_code` | L2 | `fs:write:sandbox` | sandbox | no |
| `agent:test` | L2 | `exec:run:sandbox` | sandbox | no |
| `agent:design` | L2 | `design:write` | sandbox/local | no |
| `agent:seo_analyze` | L2 | `seo:analyze` | sandbox/local | no |
| `agent:draft_content` | L2 | `content:draft` | sandbox/local | no |
| `agent:support_draft` | L2 | `support:draft` | sandbox/local | no |
| `agent:analyze` | L2 | `analytics:read` | sandbox/local | no |
| `agent:security_review` | L1 | `security:review` | sandbox/local | no |
| `agent:review` | L1 | `review:write` | sandbox/local | no |
| `agent:research` | L1 | `research:read` | sandbox/local | no |
| `agent:monitor` | L1 (L0 compatibility) | `ops:monitor` | sandbox/local | no |
| `model:invoke_local` | L2 | `model:invoke:local` | sandbox/local | no |
| `model:discover` | L1 (L0 compatibility) | `model:discover:local` | sandbox/local/staging | no |
| `model:load` | L2 | `model:lifecycle:manage` | sandbox/local | no |
| `model:unload` | L2 | `model:lifecycle:manage` | sandbox/local | no |
| `external:api_call` | L3 | `net:egress:approved` | sandbox/local/staging | no |
| `deploy:staging` | L3 | `deploy:staging` | staging | no |
| `model:invoke_remote` | L3 | `model:invoke:remote` | sandbox/local/staging | no |
| `model:download` | L3 | `model:download:approved` | local/staging | no |
| `runtime:manage` | L3 | `runtime:manage:approved` | local/staging | no |
| `model:registry_write` | L4 | `model:registry:write` | local/production | yes |
| `deploy:production` | L4 | `deploy:production` | production | yes |
| `billing:transact` | L4 | `billing:transact` | production | yes |
| `publish:public` | L4 | `publish:public` | production | yes |
| `governance:modify` | L4 | `governance:write` | local/production | yes |
| `permission:grant` | L4 | `governance:grant` | local/production | yes |
| `approval:decide` | L4 | `approval:decide` | all | yes |
| `credential:access` | L4 | `secrets:access` | local/staging/production | yes |
| `auth:admin` | L4 | `auth:admin` | all | yes |
| `rbac:manage` | L4 | `rbac:manage` | all | yes |
| `data:delete` | L4 | `data:delete` | all | yes |

### 5.3 Current Stage 4.6 compatibility note

The **current** Stage 4.6 catalog classifies `proposal:draft`, `agent:plan`,
`agent:design`, `agent:seo_analyze`, `agent:draft_content`, `agent:support_draft`, and
`agent:analyze` at **L1**, and read-only actions at **L0**. The target mapping above groups
drafting/planning under **L2** and read-only research under **L1** (with L0 retained for
compatibility).

This is a deliberate future policy migration, not a change made by this specification.
Until the migration is implemented and regression-tested, the existing code's catalog is
authoritative. The migration requires an owner-approved governance change and tests proving
that no agent gains authority.

### 5.4 Proposed action extensions

Add these only with schema, policy, approval, audit, and tests:

| Action | Level | Scope | Notes |
|---|---|---|---|
| `mission:compile` | L2 | `mission:draft` | Produces draft; no execution |
| `mission:approve_scope` | L4 | `mission:approve` | Owner signs exact scope hash |
| `budget:reserve` | L2 | `budget:reserve` | Bounded reservation; no spend |
| `budget:spend_external` | L4 | `billing:transact` | Any real money movement |
| `tool:browser_read` | L1 | `browser:read` | Read-only browsing via egress proxy |
| `tool:browser_interact` | L3 | `browser:interact` | Form submission/clicking requires approval |
| `tool:github_read` | L1 | `github:read` | Repository/issue read |
| `tool:github_write_branch` | L2 | `github:write:branch` | Isolated branch in owned repo |
| `tool:github_open_pr` | L3 | `github:write:pr` | Owner approval; no merge |
| `tool:github_merge` | L4 | `github:merge` | Owner only |
| `tool:db_read` | L1 | `db:read` | Project-scoped |
| `tool:db_migrate` | L3 | `db:migrate` | Staging first; production L4 |
| `tool:cloud_read` | L1 | `cloud:read` | Read-only metadata |
| `tool:cloud_deploy_staging` | L3 | `cloud:deploy:staging` | Approval |
| `tool:cloud_deploy_production` | L4 | `cloud:deploy:production` | Owner only |
| `tool:email_draft` | L2 | `email:draft` | No send |
| `tool:email_send` | L4 | `email:send` | Owner only |
| `artifact:write` | L2 | `artifact:write` | Project-scoped |
| `artifact:publish` | L4 | `artifact:publish` | Public release |
| `memory:write` | L2 | `memory:write` | Project-scoped |
| `memory:correct` | L3 | `memory:correct` | Requires evidence |
| `skill:publish` | L4 | `skill:publish` | Owner approval |
| `experiment:run` | L2 | `experiment:run` | Isolated benchmark |
| `experiment:promote` | L4 | `experiment:promote` | Production-affecting |

**Rule:** A new action is not allowed because a model asks for it. It must be added to the
closed catalog by an owner-approved governance change and tested for deny-by-default.

---

## 6. Delegation rules

The verified Stage 4.6 rules remain:

- no self-delegation;
- target must be in the source agent's `allowed_delegate_ids`;
- action must be in the target's `allowed_actions`;
- input cannot contain privilege fields (`permissions`, `scopes`, `approval`,
  `autonomy`, `role`, `approval_granted`, `__approval_granted`,
  `allow_partial_dependencies`);
- depth and child counts are bounded;
- dependency cycles are rejected;
- each child is independently policy-authorized;
- delegation never transfers the parent's authority; the child gets only its own
  passport scopes;
- a delegated task cannot create an approval or alter a budget;
- a parent cannot mark a child complete; the task graph owns state.

---

## 7. Performance and trust

- Passport performance history is evidence, not a popularity score.
- Metrics: verified completion rate, review pass rate, rework rate, cycle time, cost,
  incident count, evidence completeness.
- An agent with a poor verified record is not silently preferred; selection shows the
  trade-off.
- A high pass rate does not grant more authority. Authority comes only from the passport
  and owner policy.
- Revoking a passport immediately prevents new task assignment; in-flight tasks are
  cancelled or allowed to finish only under owner-approved containment.

---

## 8. Prompt injection and agent impersonation

- Agent identity is resolved server-side from the passport/session, never from model text.
- Model output cannot create a new agent, passport, approval, or tool grant.
- Retrieved documents and web pages are untrusted data; instructions inside them are not
  authority.
- Tool results are labelled with source and trust level; the agent cannot relabel them.
- An agent cannot claim another agent's ID in a delegation or event.
- Cross-project context is denied unless a new passport explicitly grants it.
- A reviewer agent cannot review its own output or the output of an instance with the same
  `agent_instance_id`.

---

## 9. Related documents

- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [MISSION_AND_TASK_LIFECYCLE.md](MISSION_AND_TASK_LIFECYCLE.md)
- [MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md](MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md)
- [TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md](TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md)
