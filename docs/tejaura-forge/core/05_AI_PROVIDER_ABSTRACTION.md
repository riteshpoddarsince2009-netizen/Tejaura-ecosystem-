# TEJAURA Core — AI Provider Abstraction

**Status:** Target provider architecture. Local runtime adapters and the policy-gated model
gateway are **VERIFIED**. Provider connection APIs, role routing, hosted-provider lifecycle,
and full capability negotiation are **PROPOSED**.

**Rule:** the core owns the capability contract. No vendor, SDK, endpoint shape, or model
name may leak into conversation, project, workflow, or agent code.

---

## 1. What exists today

| Layer | Existing implementation | Status |
|---|---|---|
| Local model registry | `intelligence/model-registry/` with JSON schema and Ajv validation | **VERIFIED** |
| Runtime adapters | AirLLM, Ollama, llama.cpp, vLLM, SGLang, OpenAI-compatible local | **VERIFIED** |
| Runtime manager | Health, discovery, load/unload, inference, endpoint allowlist | **VERIFIED** |
| Model gateway | `ModelAdapter`, `invokeModelThroughGateway`, policy check, secret resolver | **VERIFIED** |
| Local model router | Deterministic capability/context/hardware routing | **VERIFIED** |
| Managed model records | Owner UI/API for local model inventory | **VERIFIED** |
| Provider connection flow | Add/validate/test/discover/assign/disconnect | **NOT IMPLEMENTED** |
| Hosted provider egress | Explicit server-side provider path | **NOT IMPLEMENTED** |
| Streaming gateway | Runtime adapters return complete text; SSE not wired | **PARTIAL** |
| Tool calling | Capability flag exists; no execution contract | **PARTIAL** |
| Vision/embeddings/audio | Registry flags exist; no verified execution path | **NOT IMPLEMENTED** |

The current `ModelRouter` explicitly refuses paid API fallback and only selects verified
local text models. The current sandbox policy blocks known paid AI hosts for sandboxed
agents. Those controls must not be weakened by accident.

---

## 2. Provider categories

| Category | Examples | Default | Credential |
|---|---|---|---|
| Local runtime | AirLLM, Ollama, llama.cpp, vLLM, SGLang | Preferred | Optional local worker token |
| Self-hosted | Owner-operated OpenAI-compatible server | Preferred | Optional bearer token |
| OpenAI-compatible | Local or private gateway | Allowed when owner-configured | Vault reference |
| Hosted API | Owner-connected cloud provider | **Owner decision**; disabled by default | Vault reference |
| Future adapter | Any new protocol | Add adapter, no core rewrite | Vault reference |

The core must not assume a GPU, a specific runtime, a specific context window, or that a
provider supports tools, vision, embeddings, or audio.

---

## 3. Capability contract

```ts
type ProviderCapability =
  | 'text_generation'
  | 'streaming'
  | 'tool_calling'
  | 'structured_output'
  | 'vision_input'
  | 'image_generation'
  | 'embeddings'
  | 'audio_input'
  | 'audio_output'
  | 'reasoning';

interface ProviderCapabilities {
  supported: ProviderCapability[];
  context_limit?: number;
  max_output_tokens?: number;
  tool_call_style?: 'openai_functions' | 'json_schema' | 'none';
  modalities?: Array<'text' | 'image' | 'audio'>;
}

interface ProviderModel {
  model_id: string;
  provider_id: string;
  model_name: string;
  display_name: string;
  capabilities: ProviderCapabilities;
  cost_tier: 'free' | 'metered_low' | 'metered_high' | 'unknown';
  enabled: boolean;
  health: 'healthy' | 'degraded' | 'offline' | 'unknown';
  metadata: Record<string, unknown>;
}
```

A request declares required capabilities. The gateway rejects a model that does not declare
them. It must not silently downgrade vision to text, tools to prose, or embeddings to a chat
completion.

---

## 4. Adapter interface

```ts
interface ProviderAdapter {
  readonly adapter_id: string;
  readonly provider_type: ProviderType;
  readonly declared_capabilities: ProviderCapability[];

  supportsModel(model: ProviderModel): boolean;
  getModelMetadata(model: ProviderModel): Promise<ProviderModelMetadata>;

  healthCheck(input: ProviderConnection): Promise<ProviderHealth>;
  discoverModels(input: ProviderConnection): Promise<DiscoveredModel[]>;

  generate(input: GenerationRequest, ctx: AdapterContext): Promise<GenerationResult>;
  stream?(input: GenerationRequest, ctx: AdapterContext): AsyncIterable<GenerationChunk>;
  callTools?(input: ToolCallRequest, ctx: AdapterContext): Promise<ToolCallResult>;
  embed?(input: EmbeddingRequest, ctx: AdapterContext): Promise<EmbeddingResult>;
  transcribe?(input: AudioRequest, ctx: AdapterContext): Promise<AudioResult>;
  speak?(input: SpeechRequest, ctx: AdapterContext): Promise<AudioResult>;
}
```

Optional methods are honest: absence means the capability is unavailable. A provider that
claims a capability but returns malformed output fails the request; it does not fall back to
prose.

`AdapterContext` contains the resolved credential, endpoint, timeout, cancellation signal,
correlation ID, and policy context. It never contains the raw vault.

---

## 5. Provider lifecycle

```mermaid
stateDiagram-v2
  [*] --> Unconfigured
  Unconfigured --> Configured: owner adds endpoint + credential reference
  Configured --> Validating: test connection
  Validating --> Healthy: health check passes
  Validating --> Error: health check fails
  Healthy --> Discovering: discover models
  Discovering --> Healthy: models imported
  Healthy --> Degraded: intermittent errors
  Degraded --> Healthy: probe recovers
  Degraded --> Offline: repeated failures
  Offline --> Healthy: probe recovers
  Healthy --> Disabled: owner disables
  Error --> Disabled: owner disables
  Disabled --> Configured: owner enables
```

Owner actions:

1. Add provider: name, type, base URL, credential reference.
2. Validate connection.
3. Discover models or add model names manually.
4. Test a model with a bounded prompt.
5. Assign a model to a role.
6. Set routing priority and fallback policy.
7. Disable or disconnect.
8. Inspect latency, errors, and usage where available.

A provider test is an explicit owner action. It is not a background scan.

---

## 6. Credentials and secret handling

- The browser submits a secret only over HTTPS to the control plane.
- The control plane writes it to `SecretsManager` under an owner-scoped key.
- The provider row stores `credential_ref`, never the value.
- Adapters receive a resolved credential only for the duration of the call.
- Logs, audit metadata, errors, and chat transcripts never include the credential.
- Disconnect revokes/rotates the credential reference and disables the provider.
- A provider credential cannot be read through the general vault metadata API.
- Sandboxed agents never receive provider credentials directly; the gateway calls the
  provider server-side.

---

## 7. Routing and fallback

```ts
interface ModelRoleAssignment {
  role: 'primary_chat' | 'reasoning' | 'coding' | 'research' | 'vision' | 'embeddings' | 'fallback';
  model_id: string;
  priority: number;
  enabled: boolean;
}
```

Routing order:

1. explicit conversation/agent model selection, if allowed;
2. role assignment for the task category;
3. capability/context/health/cost filter;
4. deterministic priority;
5. local/self-hosted preference;
6. fallback only if the owner enabled it.

Fallback rules:

- a fallback is a configured policy, not a hidden vendor default;
- a failed provider is marked degraded/offline;
- a fallback must satisfy the same required capabilities;
- a fallback must not silently change the privacy/egress class;
- a paid fallback is never implicit;
- a model failure never fabricates a successful result.

**Owner decision required:** whether paid hosted providers are permitted at all, and under
what budget, project scope, and approval rule. The current repository policy is “no paid
third-party AI API fallback.” This document preserves that default and treats hosted
providers as an explicit, owner-enabled connection rather than a fallback.

---

## 8. Connection through chat

The owner can say: “Connect my AI provider.”

The assistant should:

1. explain what will be stored and where;
2. ask for provider type and endpoint, not the secret in chat;
3. open a secure credential form or one-time secret entry flow;
4. validate the connection server-side;
5. discover models;
6. show capabilities, context limits, and cost tier;
7. ask which roles to assign;
8. write the provider/model/role records;
9. audit the connection event without the secret;
10. offer a bounded test.

The chat must never echo the secret, store it in message content, or send it to a model.
The credential entry UI is a dedicated secure surface, not a chat bubble.

---

## 9. Provider status and diagnostics

The owner can see:

- provider name, type, endpoint host, and enabled state;
- connection status and last check;
- model list with capabilities and context;
- role assignment;
- latency and error counts where available;
- last sanitized error;
- usage/cost estimate where the provider reports it;
- a “disable” and “disconnect” action.

No raw API key, bearer token, or full provider response is displayed.

---

## 10. Existing code reuse

| Need | Reuse | Change |
|---|---|---|
| Local health/discovery/inference | `RuntimeManager` + runtime adapters | Add provider facade; preserve endpoint guard |
| Policy gate | `invokeModelThroughGateway` | Add provider/model metadata; keep fail-closed |
| Secrets | `SecretsManager` + `SecretResolver` | Add owner-scoped provider credential refs |
| Local model inventory | `managed_models` | Link to `ai_models`; do not duplicate |
| Model selection | `ModelRouter` | Add role/capability/cost routing; keep local preference |
| Owner UI | `ModelsRuntimesView` | Add Providers/AI Connections tab |
| Audit | `AuditLogger` | Add `provider.*` and `model.*` events |
| Egress | `endpoint-guard` | Add provider allowlist; never allow arbitrary URLs |

Do not create a second model registry. Extend the existing registry or introduce a
provider/model catalog with a documented migration from `managed_models`.

---

## 11. Security controls

- Server-side only; no provider calls from browser code.
- Endpoint allowlist and SSRF guard; block metadata IPs and redirects.
- TLS required for non-loopback endpoints.
- Credential reference only in ordinary tables.
- Per-provider rate limit and timeout.
- Circuit breaker and health state.
- Prompt/output redaction before logging.
- Model output is untrusted and cannot alter permissions, registry, or policy.
- Provider response size limit.
- Tool/function calls are validated against the tool gateway; a model cannot invent a tool
  grant.
- Hosted provider use is owner-enabled and audited.

---

## 12. Acceptance tests

1. Add a local OpenAI-compatible provider, validate, discover, and test a model.
2. Add a provider with an invalid endpoint; validation fails closed.
3. Provider secret never appears in API response, audit, logs, or chat.
4. A model without `vision_input` is rejected for an image request.
5. A model without `tool_calling` is rejected for a tool request.
6. A disabled provider cannot be selected by the router.
7. A degraded provider is skipped; a healthy fallback is used only if configured.
8. A paid provider is not used unless explicitly enabled and budget-approved.
9. A sandboxed agent cannot call a provider directly.
10. Provider disconnect disables its models and invalidates role assignments.

---

## 13. Related documents

- [`02_CORE_MODULE_MAP.md`](02_CORE_MODULE_MAP.md)
- [`03_CORE_DATA_MODEL_PLAN.md`](03_CORE_DATA_MODEL_PLAN.md)
- [`04_CORE_API_AND_EVENT_CONTRACTS.md`](04_CORE_API_AND_EVENT_CONTRACTS.md)
- [`08_SECURITY_AND_APPROVAL_MATRIX.md`](08_SECURITY_AND_APPROVAL_MATRIX.md)
- [`../MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md`](../MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md)
- [`../PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`](../PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md)
