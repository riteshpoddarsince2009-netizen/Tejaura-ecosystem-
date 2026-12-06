# TEJAURA FORGE — Mission and Task Lifecycle

**Status:** PROPOSED. The Stage 4.6 delegation DAG is the starting point; it has no
mission compiler or general task graph yet.

---

## 1. Mission is not a prompt

A mission is an owner-approved contract between the owner and the system. It is
structured, versioned, hash-addressed, and executable only after confirmation. A raw
prompt may become a mission draft; it never becomes executable work by itself.

```mermaid
flowchart LR
  PROMPT[Owner objective] --> COMPILE[Mission Compiler]
  COMPILE --> DRAFT[Mission draft<br/>schema + evidence]
  DRAFT --> AMBIG{Ambiguity<br/>gate}
  AMBIG -->|questions| OWNER[Owner clarification]
  AMBIG -->|clear| REVIEW[Owner review]
  OWNER --> COMPILE
  REVIEW -->|approve scope/budget| CONTRACT[Signed mission<br/>version + hash]
  REVIEW -->|reject| REJECTED[Rejected]
  CONTRACT --> PLAN[Plan compiler]
  PLAN --> GRAPH[Task graph]
  GRAPH --> EXEC[Execution]
```

---

## 2. Mission schema

```json
{
  "mission_id": "mis_...",
  "version": 1,
  "parent_mission_id": null,
  "owner_id": "owner_primary",
  "title": "Launch a verified landing page for product X",
  "objective": "Design, build, test and prepare a landing page for owner review.",
  "context": {
    "product_id": "prod_...",
    "brand": "Tejaura",
    "existing_assets": ["artifact://..."],
    "constraints": ["no paid services", "mobile-first"]
  },
  "constraints": [
    "No production deploy without L4 approval",
    "No public publish without L4 approval",
    "Total external spend must remain zero"
  ],
  "deliverables": [
    { "id": "del_1", "kind": "code", "description": "Responsive landing page", "required": true },
    { "id": "del_2", "kind": "report", "description": "Test and accessibility evidence", "required": true }
  ],
  "acceptance_criteria": [
    {
      "id": "ac_1",
      "criterion": "All allowlisted tests pass in an isolated container",
      "verification": "test_evidence.exit_code == 0 && executed == true",
      "mandatory": true
    },
    {
      "id": "ac_2",
      "criterion": "Lighthouse accessibility score >= 90 on the target viewport",
      "verification": "benchmark_result(accessibility).score >= 90",
      "mandatory": false
    }
  ],
  "dependencies": [
    { "type": "mission", "id": "mis_...", "required": true }
  ],
  "risks": [
    { "code": "UNVERIFIED_CLAIM", "description": "Marketing claims need sources", "severity": "high" }
  ],
  "required_capabilities": [
    "product.design",
    "engineering.web",
    "quality.accessibility",
    "security.review"
  ],
  "permission_requirements": [
    { "action": "sandbox:execute", "level": "L2", "scope": "exec:run:sandbox" },
    { "action": "deploy:production", "level": "L4", "scope": "deploy:production" }
  ],
  "budget": {
    "currency": "INR",
    "max_external_spend": 0,
    "max_compute_minutes": 120,
    "max_model_tokens": 200000,
    "max_storage_mb": 2048
  },
  "verification_strategy": {
    "independent_review_required": true,
    "required_test_suites": ["unit", "integration", "accessibility"],
    "evidence_required": true,
    "owner_acceptance_required": true
  },
  "environment": "sandbox",
  "status": "DRAFT",
  "created_at": "2026-11-24T00:00:00.000Z",
  "owner_scope_hash": "sha256:...",
  "schema_version": "1.0.0"
}
```

### Required mission fields

| Field | Why it exists | Validation |
|---|---|---|
| `objective` | Defines success | 8–4000 chars; no secret-like content |
| `context` | Bounds interpretation | Plain object; forbidden keys removed; project-scoped |
| `constraints` | Prevents unsafe assumptions | Explicit strings; policy-compatible |
| `deliverables` | Makes completion checkable | At least one required deliverable |
| `acceptance_criteria` | Prevents “looks done” | Each criterion has a verification method |
| `dependencies` | Prevents invalid order | Existing missions/tasks; no cycles |
| `risks` | Makes uncertainty visible | Structured; no free-form “none” without evidence |
| `required_capabilities` | Drives agent activation | Must exist in capability registry |
| `permission_requirements` | Drives approval plan | Must map to closed action catalog |
| `budget` | Prevents unbounded spend | Owner-set; zero-spend default |
| `verification_strategy` | Defines evidence and reviewer separation | Independent review for high-impact work |
| `environment` | Controls authority | `sandbox`, `local`, `staging`, `production` |
| `owner_scope_hash` | Binds approval to exact scope | Recomputed on any material edit |

---

## 3. Mission compiler pipeline

```mermaid
sequenceDiagram
  participant O as Owner
  participant C as Mission Compiler
  participant R as Model Router
  participant E as Evidence Engine
  participant P as Policy
  participant A as Approval
  O->>C: objective + context
  C->>C: normalize, classify, extract constraints
  C->>R: bounded reasoning request (optional)
  R-->>C: untrusted draft
  C->>E: attach supplied evidence / mark gaps
  C->>P: validate requested actions/scopes/environment
  P-->>C: allow/deny/needs approval
  C->>C: build mission draft + ambiguity report
  alt ambiguity blocks execution
    C-->>O: clarification questions
    O->>C: answers
  else clear
    C-->>O: mission draft + risk/budget summary
    O->>A: approve exact scope hash
    A-->>C: owner approval record
    C->>C: sign mission version
  end
```

### Compiler stages

1. **Normalize:** trim, canonicalize, reject secret-like fields, attach owner/project IDs.
2. **Classify:** determine mission type (research, build, operate, improve, business).
3. **Extract:** objective, deliverables, constraints, acceptance criteria, environment.
4. **Capability match:** map to capability registry; mark unavailable capabilities.
5. **Policy preflight:** map proposed actions to levels and required approvals.
6. **Budget preflight:** estimate compute/storage/spend; reject if owner budget is zero and
   the mission requires external spend.
7. **Risk analysis:** identify ambiguous claims, missing evidence, destructive actions,
   external side effects, personal-account access, and production impact.
8. **Evidence gap report:** list what is known, sourced, assumed, or unknown.
9. **Draft and hash:** produce mission draft and `owner_scope_hash`.
10. **Owner review:** show scope, non-goals, risks, budget, approvals, and verification.
11. **Sign:** persist immutable mission version; only then plan tasks.

The compiler may use a model for extraction and suggestion, but the final mission is
schema-validated and owner-approved. A model cannot set the approval, budget, or
permission fields.

---

## 4. Ambiguity handling

| Ambiguity class | Example | Behaviour |
|---|---|---|
| Missing success definition | “Make the product better” | Ask for measurable acceptance criteria; no execution |
| Conflicting constraints | “Free” + “buy a domain” | Ask owner to resolve; block |
| Unknown target | “Fix the app” with multiple products | Ask which product/project; block |
| Missing authority | “Publish it” with no publish approval | Prepare draft; require L4 approval; no publish |
| Missing evidence | “Prove demand” with no sources | Return evidence gap; propose bounded research |
| Unsafe scope | “Use my personal Gmail” | Refuse; require dedicated account/credential |
| Unbounded budget | “Use whatever compute is needed” | Require explicit budget ceiling |
| Destructive request | “Delete the old database” | Require L4 destructive approval and backup plan |
| Irreversible external action | “Email all customers” | Require L4; draft only until approval |
| Ambiguous legal/compliance | “Collect user data” | Block until owner provides policy/legal basis |

Ambiguity is not resolved by model confidence. The compiler returns a
`ClarificationRequest` with specific questions, affected fields, and safe defaults. The
mission stays `CLARIFYING` until answered.

---

## 5. Mission states and transitions

| State | Meaning | Allowed next |
|---|---|---|
| `DRAFT` | Being compiled | `CLARIFYING`, `REVIEW`, `REJECTED` |
| `CLARIFYING` | Owner input required | `DRAFT`, `REJECTED` |
| `REVIEW` | Owner reviewing exact scope | `APPROVED`, `REJECTED`, `DRAFT` |
| `APPROVED` | Signed mission | `PLANNING` |
| `PLANNING` | Task graph being built | `EXECUTING`, `FAILED` |
| `EXECUTING` | Work in progress | `BLOCKED`, `VERIFYING`, `FAILED`, `CANCELLED` |
| `BLOCKED` | Approval/dependency/resource wait | `EXECUTING`, `CANCELLED` |
| `VERIFYING` | Independent QA/evidence | `REWORK`, `OWNER_REVIEW`, `FAILED` |
| `REWORK` | Rework required | `EXECUTING`, `FAILED`, `CANCELLED` |
| `OWNER_REVIEW` | Evidence complete; release decision | `RELEASED`, `REWORK`, `CANCELLED` |
| `RELEASED` | Owner-approved release | `OPERATING`, `RETIRED` |
| `OPERATING` | In production/operation | `IMPROVING`, `RETIRED`, `FAILED` |
| `IMPROVING` | Improvement mission linked | `EXECUTING`, `OPERATING` |
| `REJECTED` | Owner rejected | terminal |
| `FAILED` | Terminal failure | terminal |
| `CANCELLED` | Owner/system cancelled | terminal |
| `RETIRED` | Product/service retired | terminal |

Rules:

- Any material change to objective, deliverables, acceptance criteria, permissions, or
  budget invalidates `owner_scope_hash` and returns the mission to `REVIEW`.
- `RELEASED` requires an owner release approval and independent QA evidence.
- `FAILED` and `CANCELLED` do not auto-retry the whole mission; a new version or new
  mission is required.
- A mission cannot move backward to `APPROVED` from `EXECUTING` without a new version.

---

## 6. Task graph model

A mission is decomposed into a DAG of typed tasks.

```ts
interface TaskNode {
  task_id: string;
  mission_id: string;
  mission_version: number;
  parent_task_id: string | null;
  root_task_id: string;
  type: 'research' | 'design' | 'engineering' | 'review' | 'business' | 'ops' | 'consolidation';
  title: string;
  description: string;
  agent_capability: string;
  action: string;
  resource: PolicyResource;
  environment: 'sandbox' | 'local' | 'staging' | 'production';
  input: Record<string, unknown>;
  acceptance_criteria: string[];
  dependencies: string[];
  required_evidence: string[];
  approval_policy: 'none' | 'owner_l3' | 'owner_l4';
  budget: { max_compute_ms?: number; max_model_tokens?: number; max_external_spend?: number };
  max_retries: number;
  timeout_ms: number;
  status: TaskStatus;
}
```

### Task statuses

`CREATED → VALIDATING → QUEUED → ASSIGNED → RUNNING → COMPLETED | FAILED | CANCELLED`;
`WAITING_FOR_APPROVAL` and `RETRYING` are interrupt states. This aligns with the verified
Stage 4.6 delegation lifecycle.

### Graph rules

- **Acyclic:** dependency cycles are rejected at plan time and again at execution.
- **Bounded:** depth, children, total tasks per mission, fan-out, and retries are capped.
- **Parallel:** independent nodes can run concurrently up to a mission/worker limit.
- **Conflict detection:** two tasks writing the same artifact path, product environment,
  credential scope, or production resource are serialized or rejected.
- **Checkpoints:** each transition is persisted; a restart resumes from durable state.
- **Validation:** a result must match its output schema and evidence requirements before
  the task can complete.
- **Consolidation:** only after terminal children; a failed/cancelled child produces a
  failure verdict, not a clean report.
- **No false completion:** missing test evidence, missing approval, or failed reviewer
  verdict prevents `COMPLETED` for high-impact tasks.

---

## 7. Scheduling and concurrency

- Ready queue is ordered by mission priority, task priority, age, and dependency
  readiness.
- A worker lease has an expiry; expired leases are recovered.
- Per-mission and global concurrency limits prevent a single mission from starving the
  owner.
- Model inference and sandbox jobs have separate pools; a slow model does not block a
  test job.
- Budget reservations are acquired before model/tool calls; unused reservations are
  released.
- A task may be `QUEUED` because a model is unavailable; this is not a failure and must
  be visible to the owner.

---

## 8. Retry, recovery, cancellation, watchdog

### Retry

- Only retryable errors are retried; validation, permission, and evidence failures are
  not silently retried.
- Retries are bounded per task and per mission.
- A retry creates a new attempt record with the same idempotency key where safe; external
  side effects require idempotency support or a new approval.
- Retry backoff is bounded and recorded.

### Recovery

- On startup, `ASSIGNED`/`RUNNING`/`RETRYING` tasks with expired leases are requeued or
  failed according to retry limits.
- Dependents are re-evaluated after recovery; a failed recovered task propagates to
  dependents and consolidation.
- Approval-pending tasks remain pending; recovery must not mint approvals.
- Cancelled tasks remain cancelled; recovery must not restart them.

### Cancellation

- Owner cancellation cascades to descendants.
- In-flight sandbox jobs receive an abort signal; containers are removed.
- Pending approvals are invalidated for execution; they cannot authorize a cancelled task.
- Dependent tasks are re-evaluated; partial consolidation may be allowed only if the
  mission explicitly permits it and the report labels the cancellation.
- Cancellation is audited with actor, reason, and affected task tree.

### Watchdog

- Detects stale leases, stuck agents, repeated failures, unhealthy workers, database
  errors, budget overruns, and queue age.
- Low-risk actions (requeue a stale lease, mark a worker offline, create an alert) may be
  automatic.
- High-risk actions (cancel a production release, spend money, delete data, change
  permissions) require owner approval.
- The watchdog never marks a task successful to clear an alert.

---

## 9. Evidence and completion

A task is complete only when:

1. its result validates against the output schema;
2. required evidence exists and is linked;
3. acceptance criteria are evaluated with evidence;
4. independent review (where required) returns `pass` or an owner-accepted
   `pass_with_findings`;
5. no blocking approval is outstanding;
6. audit events are written.

A completion without evidence is `INSUFFICIENT_EVIDENCE`, not success. A model's
self-assessment is not evidence. A deterministic test result, signed source, or owner
decision may be evidence, subject to the evidence rules in
[EVIDENCE_AND_MEMORY_ARCHITECTURE.md](EVIDENCE_AND_MEMORY_ARCHITECTURE.md).

---

## 10. Event flow

```mermaid
sequenceDiagram
  participant O as Owner
  participant C as Compiler
  participant G as Graph
  participant A as Agent
  participant T as Tool
  participant E as Evidence
  participant Q as Quality
  participant P as Approval
  O->>C: mission objective
  C-->>O: draft + ambiguity
  O->>P: approve exact scope
  P-->>G: mission approved
  G->>A: task lease
  A->>T: scoped tool call
  T-->>A: result + evidence
  A->>E: observations/claims
  A-->>G: result
  G->>Q: independent verification
  Q->>E: verdict + findings
  Q-->>G: pass/fail
  G-->>O: owner review bundle
  O->>P: release approval
  P-->>G: release authorized
```

Events are named in [DATA_MODEL_AND_EVENT_FLOWS.md](DATA_MODEL_AND_EVENT_FLOWS.md). Every
event carries mission/task/project IDs, actor, correlation ID, schema version, and
timestamp.

---

## 11. Related documents

- [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md)
- [AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md)
- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [DATA_MODEL_AND_EVENT_FLOWS.md](DATA_MODEL_AND_EVENT_FLOWS.md)
