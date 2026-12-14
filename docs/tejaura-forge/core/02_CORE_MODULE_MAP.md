# TEJAURA Core — Module Map

**Status:** Target module map. Existing modules are marked **VERIFIED** or **PARTIAL**;
new modules are **PROPOSED** unless stated otherwise.

**Rule:** a module owns its data and its invariants. Other modules call its interface; they
do not write its tables or bypass its policy checks.

---

## 1. Dependency direction

```mermaid
flowchart TB
  UI[src/ Owner UI] --> API[control-plane/server]
  API --> APP[Application services]
  APP --> GOV[core governance kernel]
  APP --> DOMAIN[Domain modules]
  DOMAIN --> GOV
  DOMAIN --> REPO[Persistence repositories]
  REPO --> DB[(SQLite WAL)]
  GOV --> AUDIT[(Audit storage)]
  GOV --> VAULT[(Secret vault)]
  APP --> ORCH[control-plane/orchestrator]
  ORCH --> EXEC[execution]
  EXEC --> SANDBOX[Docker sandbox]
  APP --> MODEL[intelligence gateway]
  MODEL --> RUNTIME[intelligence/runtime]
  RUNTIME --> WORKERS[Local model workers]
  MODEL --> HOSTED[Hosted providers]
```

Allowed direction: UI → API → application → domain/governance → persistence/infrastructure.
Infrastructure must not call the UI. Domain modules must not import the Express server.
Governance is a dependency of every privileged domain operation.

---

## 2. Existing modules

| Module | Owns | Key interfaces | Depends on | Status |
|---|---|---|---|---|
| `core/identity` | Owner identity document and invariants | Identity contracts | contracts | **VERIFIED** |
| `core/auth` | Owner account, sessions, MFA, recovery, rate limits | `AuthService`, `SessionManager`, HTTP handlers | identity, secrets, audit | **VERIFIED** |
| `core/rbac` | Roles, permissions, default-deny checks | `authorizeRbac`, `RbacPrincipal` | audit, policy | **VERIFIED** |
| `core/policy` | Closed action catalog, `L0`–`L4`, fail-closed evaluation | `evaluatePolicy`, `evaluatePolicyWithAudit` | contracts, audit | **VERIFIED** |
| `core/approvals` | Approval records, owner decision, expiry, single-use consumption | `ApprovalService` | policy, audit | **VERIFIED** |
| `core/audit` | Append-only audit events, redaction, directory confinement | `AuditLogger`, `AuditStorage` | contracts | **VERIFIED** |
| `core/secrets` | AES-256-GCM vault, env secrets, redaction | `SecretsManager`, `SecretResolver` | crypto, audit | **VERIFIED** |
| `core/security` | Crypto utilities and security config validation | `TejauraRole`, validators | contracts | **VERIFIED** |
| `contracts` | JSON Schemas, TypeScript contracts, Ajv validation | `validate*` functions | none | **VERIFIED** |
| `intelligence/model-registry` | Local model/provider registry | `LocalModelRegistry`, `validateModelRegistry` | contracts | **VERIFIED** |
| `intelligence/runtime` | Local runtime adapters, endpoint guard, health/discovery/inference | `RuntimeManager`, `RuntimeAdapter` | policy, secrets | **VERIFIED** |
| `intelligence/gateway` | Policy-gated model adapter contract | `ModelAdapter`, `invokeModelThroughGateway` | policy, secrets | **VERIFIED** |
| `intelligence/router` | Deterministic local model selection | `ModelRouter` | registry, hardware, lifecycle, runtime | **VERIFIED** |
| `intelligence/lifecycle` | Load/unload, circuit breaker, concurrency | `ModelLifecycleManager` | runtime | **VERIFIED** |
| `intelligence/hardware` | Compute node fit checks | `HardwareManager` | registry | **VERIFIED** |
| `execution` | Sandbox policy, container adapter, execution jobs | `AgentExecutionEngine`, `SandboxAdapter` | policy, approvals, audit | **VERIFIED** |
| `agents` | Department definitions, delegation DAG, model worker | `DelegationEngine`, `AgentDefinition` | execution, intelligence, approvals | **VERIFIED** (deterministic) |
| `control-plane/db` | SQLite schema, repositories, migrations | `SqliteStore` | contracts | **VERIFIED** |
| `control-plane/orchestrator` | Task queue, leases, retries, recovery | `TaskOrchestrator` | db, policy | **VERIFIED** |
| `control-plane/management` | Owner management for agents/models/workers/projects/backups | `ManagementService` | db, approvals, policy | **VERIFIED** |
| `control-plane/server` | Express API, auth/CSRF/rate limits | `createControlPlaneApp` | all application services | **VERIFIED** |
| `src` | Owner UI | React views, API client | control-plane API | **VERIFIED** (prototype chat is sample) |

---

## 3. Proposed modules

| Module | Responsibility | Primary data | Key interface | First milestone |
|---|---|---|---|---|
| `core/conversations` | Conversation/message lifecycle, ownership, citations, attachments | `conversations`, `messages`, `message_attachments` | `ConversationService` | M2 |
| `core/streaming` | SSE attach/replay, event buffer, cancellation | `message_stream_events` | `StreamService` | M2 |
| `core/projects` | Canonical project identity, evidence, decisions, activity | `projects`, `project_evidence`, `project_decisions`, `project_activity` | `ProjectService` | M3 |
| `core/memory` | Layered memory, retrieval, versioning, isolation | `memory_items`, `memory_links` | `MemoryService` | M4 |
| `core/evidence` | Sources, observations, claims, verification, contradictions | `evidence_sources`, `claims`, `claim_links` | `EvidenceService` | M4 |
| `core/providers` | Provider registry, connection validation, model catalog, role routing | `ai_providers`, `ai_models`, `model_roles` | `ProviderService`, `ModelCatalog` | M5 |
| `core/integrations` | Integration registry, connection grants, health | `integrations`, `integration_grants` | `IntegrationService` | M6 |
| `core/tools` | Tool manifests, grants, brokered invocation | `tools`, `tool_grants`, `tool_invocations` | `ToolGateway` | M6 |
| `core/missions` | Mission compilation, acceptance criteria, task graph | `missions`, `mission_artifacts` | `MissionService` | M7 |
| `core/business` | Opportunity, research, strategy, product, GTM, analytics workflows | workflow tables | `BusinessWorkflowService` | M8 |
| `core/agents` | Agent passport, lifecycle, assignment, evaluation | `agent_passports`, `agent_instances` | `AgentRegistry` | M9 |
| `core/notifications` | Owner notifications, reminders, alerts | `notifications` | `NotificationService` | M6 |
| `core/backup` | Backup metadata, restore verification | `backup_artifacts` | `BackupService` | M10 |

The names are proposals. The first implementation may place small modules under
`control-plane/` until they earn independent boundaries. Do not create empty packages.

---

## 4. Interface contracts

### 4.1 Application service shape

Every owner-facing service returns a typed result and never throws an untyped error across
the HTTP boundary:

```ts
interface ServiceResult<T> {
  ok: true;
  data: T;
  correlation_id: string;
}

interface ServiceFailure {
  ok: false;
  code: string;
  message: string;
  correlation_id: string;
  retryable?: boolean;
  approval_id?: string;
  details?: Record<string, unknown>;
}
```

### 4.2 Conversation service

```ts
interface ConversationService {
  create(input: CreateConversationInput, ctx: OwnerContext): Promise<ServiceResult<Conversation>>;
  list(query: ConversationQuery, ctx: OwnerContext): Promise<ServiceResult<Page<ConversationSummary>>>;
  get(id: string, ctx: OwnerContext): Promise<ServiceResult<ConversationDetail>>;
  update(id: string, input: UpdateConversationInput, expectedVersion: number, ctx: OwnerContext): Promise<ServiceResult<Conversation>>;
  archive(id: string, expectedVersion: number, ctx: OwnerContext): Promise<ServiceResult<Conversation>>;
  delete(id: string, expectedVersion: number, ctx: OwnerContext): Promise<ServiceResult<void>>;
  appendMessage(id: string, input: AppendMessageInput, idempotencyKey: string, ctx: OwnerContext): Promise<ServiceResult<AppendMessageResult>>;
  listMessages(id: string, query: MessageQuery, ctx: OwnerContext): Promise<ServiceResult<Page<Message>>>;
}
```

Invariants:

- every conversation has an `owner_id`;
- every message belongs to exactly one conversation and owner;
- `owner_id` is derived from the authenticated session, never from the request body;
- a pending assistant message is persisted before the stream is exposed;
- a terminal assistant message is finalized exactly once;
- delete is soft-delete unless an owner-approved retention purge runs.

### 4.3 Project service

```ts
interface ProjectService {
  create(input: CreateProjectInput, ctx: OwnerContext): Promise<ServiceResult<Project>>;
  get(id: string, ctx: OwnerContext): Promise<ServiceResult<ProjectDetail>>;
  update(id: string, input: UpdateProjectInput, expectedVersion: number, ctx: OwnerContext): Promise<ServiceResult<Project>>;
  linkDelegationProject(projectId: string, delegationProjectId: string, ctx: OwnerContext): Promise<ServiceResult<Project>>;
  addEvidence(projectId: string, input: EvidenceInput, ctx: OwnerContext): Promise<ServiceResult<EvidenceItem>>;
  recordDecision(projectId: string, input: DecisionInput, ctx: OwnerContext): Promise<ServiceResult<DecisionItem>>;
  listActivity(projectId: string, query: ActivityQuery, ctx: OwnerContext): Promise<ServiceResult<Page<ActivityItem>>>;
}
```

`managed_projects` and `delegation_projects` are linked records. `ProjectService` owns the
canonical project identity; it does not silently rewrite either legacy table.

### 4.4 Provider service

```ts
interface ProviderService {
  create(input: CreateProviderInput, ctx: OwnerContext): Promise<ServiceResult<Provider>>;
  validateConnection(id: string, ctx: OwnerContext): Promise<ServiceResult<ConnectionTestResult>>;
  discoverModels(id: string, ctx: OwnerContext): Promise<ServiceResult<DiscoveredModel[]>>;
  testModel(id: string, modelId: string, ctx: OwnerContext): Promise<ServiceResult<ModelTestResult>>;
  assignRole(role: ModelRole, modelId: string, ctx: OwnerContext): Promise<ServiceResult<ModelRoleAssignment>>;
  disable(id: string, ctx: OwnerContext): Promise<ServiceResult<Provider>>;
}
```

Credentials are written to the vault and referenced by key. The provider record stores the
reference, never the secret value.

### 4.5 Memory and evidence services

```ts
interface MemoryService {
  remember(input: MemoryWrite, ctx: OwnerContext): Promise<ServiceResult<MemoryItem>>;
  search(query: MemoryQuery, ctx: OwnerContext): Promise<ServiceResult<MemoryHit[]>>;
  forget(id: string, ctx: OwnerContext): Promise<ServiceResult<void>>;
}

interface EvidenceService {
  addSource(input: SourceInput, ctx: OwnerContext): Promise<ServiceResult<Source>>;
  recordObservation(input: ObservationInput, ctx: OwnerContext): Promise<ServiceResult<Observation>>;
  assertClaim(input: ClaimInput, ctx: OwnerContext): Promise<ServiceResult<Claim>>;
  verifyClaim(claimId: string, verdict: VerificationInput, ctx: OwnerContext): Promise<ServiceResult<Claim>>;
}
```

Retrieval returns the project, scope, permission basis, and retrieval reason. A model
cannot request memory outside its assigned project scope.

### 4.6 Tool gateway

```ts
interface ToolGateway {
  listAvailable(ctx: OwnerContext): Promise<ServiceResult<ToolManifest[]>>;
  invoke(input: ToolInvocation, ctx: OwnerContext): Promise<ServiceResult<ToolResult>>;
}
```

`invoke` performs: manifest validation, owner grant check, policy evaluation, approval
resolution, credential injection, sandbox/egress enforcement, execution, audit, and
evidence capture. No agent calls a tool adapter directly.

### 4.7 Agent registry

```ts
interface AgentRegistry {
  getPassport(agentId: string): Promise<AgentPassport | null>;
  listAssignments(projectId: string): Promise<AgentAssignment[]>;
  submitTask(input: AgentTaskInput, ctx: OwnerContext): Promise<ServiceResult<AgentTask>>;
  evaluate(agentId: string, window: EvaluationWindow): Promise<AgentEvaluation>;
}
```

A passport declares role, capabilities, autonomy ceiling, allowed tools, model roles,
memory scope, delegation rules, resource limits, and approval requirements. An agent
without a passport cannot execute.

---

## 5. Module ownership rules

| Data | Owner | Other modules may |
|---|---|---|
| Owner identity/session | `core/auth` | read authenticated context only |
| Approval record | `core/approvals` | create request, decide through service, consume through service |
| Audit event | `core/audit` | append through logger; read through audit query |
| Secret value | `core/secrets` | resolve through injected resolver; never read raw |
| Conversation/message | `core/conversations` | link by ID; no direct table writes |
| Project identity | `core/projects` | link by ID; no direct table writes |
| Evidence/claim | `core/evidence` | add through service; no direct table writes |
| Provider/model catalog | `core/providers` | route through catalog; no direct table writes |
| Tool grant | `core/tools` | invoke through gateway; no direct adapter call |
| Task/execution | `control-plane/orchestrator` | submit/cancel through service |

---

## 6. Dependency rules

1. `contracts` has no dependency on runtime modules.
2. `core` governance modules may depend on `contracts` and audit, but not on
   `control-plane/server`, `src`, or `agents`.
3. `intelligence` may depend on `core/policy`, `core/secrets`, and `contracts`; it must not
   depend on the UI.
4. `execution` may depend on `core/policy`, `core/approvals`, and `core/audit`; it must not
   depend on `agents`.
5. `agents` may depend on `execution`, `intelligence`, and governance; it must not depend
   on `control-plane/server`.
6. `control-plane/server` is the composition root. It may depend on everything; nothing may
   depend on it.
7. `src` depends only on the HTTP contract and shared UI types.

Violations are architecture defects, not style issues.

---

## 7. Related documents

- [`01_CORE_MASTER_ARCHITECTURE.md`](01_CORE_MASTER_ARCHITECTURE.md)
- [`03_CORE_DATA_MODEL_PLAN.md`](03_CORE_DATA_MODEL_PLAN.md)
- [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md)
- [`07_AGENT_INTEGRATION_PLAN.md`](07_AGENT_INTEGRATION_PLAN.md)
- [`../SYSTEM_COMPONENTS.md`](../SYSTEM_COMPONENTS.md)
