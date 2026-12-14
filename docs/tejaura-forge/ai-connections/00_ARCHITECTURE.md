# AI Connections — Architecture

**Status:** Proposed for owner review. No runtime implementation.

**Goal:** A provider-independent foundation for adding, validating, and governing AI
connections, discovering models, storing credentials in the Secret Vault, and preparing
capability-based routing without hardcoding TEJAURA to Groq, Google, or any single vendor.

---

## 1. Principles

1. **Connection is not model.** One connection can expose many models. One provider can have
   many connections. A model belongs to exactly one connection.
2. **Secret value is not connection metadata.** The connection stores a reference such as
   `GROQ_API_KEY`; the value lives only in the vault.
3. **Verified is not owner-provided.** Provider-discovered facts, owner-entered facts, and
   unknown facts are separate fields with separate provenance.
4. **Discovery is evidence, not marketing.** A model is not marked verified because it
   exists in a list. It is verified only for the capabilities the provider actually reports
   or the server actually tests.
5. **Routing is a policy decision, not “first available.”** The interface accepts task
   requirements, capability evidence, health, context, cost, rate limits, owner priority,
   and fallback. The first release implements the interface and preview only.
6. **No secret leaves the server.** No reveal, no browser storage, no prompt injection, no
   log value, no error echo.
7. **Honest failure.** Unknown metadata stays unknown. A failed validation never renders as
   healthy.

---

## 2. Existing foundation

```text
Browser
  │  owner session + CSRF
  ▼
Control plane (Express)
  ├── auth / session / CSRF / rate limit
  ├── approvals / policy / RBAC / audit
  ├── orchestration + management stores (SQLite)
  ├── SecretsManager ── FileEncryptedVaultBackend (AES-256-GCM)
  ├── Local model registry + local router
  └── provider adapters (currently local OpenAI-compatible + mock)
```

Relevant code:

| Area | File | Current state |
|---|---|---|
| Vault | `core/secrets/secrets-manager.ts` | Real AES-256-GCM storage, audit, rotation, deletion, metadata listing |
| Vault backend | `core/secrets/vault-backends.ts` | Atomic file write, `0600`, refuses web-served directories |
| Crypto | `core/security/crypto-utils.ts` | HKDF-derived AES-256 key, random IV, GCM tag |
| RBAC | `core/rbac/rbac-engine.ts` | Owner has secrets and registry permissions; agents blocked |
| Policy | `core/policy/policy-evaluator.ts` | Local and remote model invocation actions exist; remote is L3 |
| Registry | `intelligence/model-registry/` | Local/open-weight registry and JSON schema |
| Router | `intelligence/router/model-router.ts` | Deterministic local-only routing; paid fallback disabled |
| Adapter | `intelligence/providers/local/openai-compatible-adapter.ts` | Server-only, endpoint allowlist, secret resolver, redaction |
| Server | `control-plane/server/create-control-plane-app.ts` | No `/api/v1/connections`, no vault HTTP route |
| UI | `src/prototype/screens/VaultScreen.tsx` | Sample-only vault preview |

The missing pieces are additive: connection persistence, provider adapters, discovery,
registry projection, HTTP routes, and UI.

---

## 3. Component model

```mermaid
flowchart LR
  UI[AI Connections UI] -->|owner session, CSRF, ETag| API[Connections API]
  API --> AUTH[Auth / RBAC / Policy]
  API --> CONN[Connection Service]
  API --> DISC[Discovery Service]
  API --> REG[Model Registry Service]
  API --> ROUTE[Routing Interface]
  CONN --> STORE[(SQLite metadata)]
  CONN --> VAULT[SecretsManager]
  DISC --> ADAPTERS[Provider Adapters]
  ADAPTERS -->|server-side secret resolution| VAULT
  ADAPTERS -->|HTTPS| PROVIDERS[Groq / Gemini / OpenAI-compatible / custom]
  DISC --> STORE
  REG --> STORE
  ROUTE --> REG
  API --> AUDIT[Audit log]
```

### 3.1 Connection Service

Owns the connection lifecycle and metadata. It never sees a raw secret after the create or
rotate request has been handed to `SecretsManager`.

Responsibilities:

- Create a connection with a vault key reference.
- List and detail connections.
- Update non-secret metadata with optimistic concurrency.
- Disable, soft-delete, and rotate.
- Record owner-provided metadata separately from discovered metadata.
- Enforce owner-only access and audit every mutation.

### 3.2 Discovery Service

Runs provider-specific validation and discovery. It is the only component that calls a
provider during setup.

Stages:

1. **Transport check** — HTTPS for remote, endpoint shape, no credentials in URL.
2. **Credential check** — authenticate with the server-side secret.
3. **Provider identity** — confirm the provider response matches the selected profile.
4. **Model list** — call the provider’s model listing endpoint where available.
5. **Normalization** — map provider fields into the registry model.
6. **Capability check** — record only capabilities the provider reports or the server
   explicitly tests.
7. **Optional response probe** — a tiny, owner-triggered generation request. This is a
   separate action because it can cost money and can fail for reasons unrelated to the key.
8. **Persist evidence** — validation run, health, timestamps, limitations, redacted error.

### 3.3 Model Registry Service

Provides a provider-independent view over connected models. It does not replace the
existing local registry; it projects both local and remote models into one read model.

Every model record has three provenance groups:

| Group | Example fields | Rule |
|---|---|---|
| Discovered | model ID, display name, context window, supported methods | Written only from a provider response |
| Owner-provided | parameter count, model size, pricing notes, rate limits, custom notes | Written only by the owner; never overwritten by discovery |
| Unknown | any field the provider did not return | Stored as `null`, displayed as `Unknown` |

### 3.4 Routing Interface

The first release defines and previews routing; it does not autonomously route production
traffic.

```ts
export type TaskClass =
  | 'reasoning'
  | 'coding'
  | 'design'
  | 'fast-general'
  | 'vision'
  | 'embeddings';

export interface RoutingRequest {
  task_class: TaskClass;
  required_capabilities: string[];
  min_context_tokens?: number;
  max_cost_tier?: 'free' | 'metered-low' | 'metered-high';
  preferred_connection_id?: string;
  preferred_model_id?: string;
  allow_fallback: boolean;
}

export interface RoutingDecision {
  decision: 'routed' | 'no_eligible_model';
  selected_model_id: string | null;
  selected_connection_id: string | null;
  paid_api_fallback_used: false;
  rejected_candidates: Array<{
    model_id: string;
    code: string;
    reason: string;
  }>;
}
```

The future engine evaluates:

- task requirements and required capabilities;
- verified capabilities only;
- health, availability, and circuit state;
- context window and output limits;
- rate limits and free-tier limits;
- cost tier and owner budget;
- owner-defined priority and overrides;
- fallback availability.

It must never select the first model in a list. It must return rejected candidates and
reasons. It must not silently use a paid fallback.

### 3.5 Secret Vault

The existing `SecretsManager` remains the only credential store. The connection layer stores
only a key name. The resolver decrypts inside the server process, injects the value into the
outbound provider request, and returns only redacted metadata.

```text
POST /connections
  { provider, name, api_key }
        │
        ├─ SecretsManager.setSecret({ key: "GROQ_API_KEY", scope: "external_credential" })
        │       └─ AES-256-GCM envelope → vault file
        │
        └─ provider_connections row { secret_key: "GROQ_API_KEY", ... }
```

No API response ever contains `api_key`, `value`, ciphertext, or a reveal URL.

---

## 4. Provider abstraction

A provider profile is data plus an adapter. Adding a provider must not require changing the
connection model, registry schema, or UI.

```ts
export interface ProviderProfile {
  provider_id: string;
  label: string;
  default_endpoint: string | null;
  credential_header: 'authorization-bearer' | 'x-goog-api-key' | 'custom';
  discovery: 'openai-models' | 'gemini-models' | 'none';
  response_probe: 'openai-chat' | 'gemini-generate-content' | 'none';
  supports_custom_endpoint: boolean;
  docs_url: string;
}

export interface ProviderAdapter {
  readonly provider_id: string;
  validateCredential(input: AdapterInput): Promise<ValidationResult>;
  discoverModels(input: AdapterInput): Promise<DiscoveredModel[]>;
  probeModel?(input: ProbeInput): Promise<ProbeResult>;
  normalizeError(error: unknown): ProviderError;
}
```

### 4.1 Initial profiles

| Profile | Discovery | Credential header | Endpoint shape | Notes |
|---|---|---|---|---|
| Groq | OpenAI-style `GET /models` | `Authorization: Bearer` | `https://api.groq.com/openai/v1` | OpenAI-compatible chat completions |
| Google Gemini | Gemini `GET /v1beta/models` | `x-goog-api-key` | `https://generativelanguage.googleapis.com/v1beta` | Different response shape and generation method |
| OpenAI-compatible | `GET /models` where supported | `Authorization: Bearer` (configurable) | Owner-supplied base URL | Provider identity is not assumed |
| Custom provider | None by default | Configurable | Owner-supplied | Owner enters metadata; unknown stays unknown |
| Local/self-hosted | OpenAI-compatible `GET /models` | Optional | Loopback or private network | Must pass the endpoint guard |

Provider facts and official links are in [`05_PROVIDER_NOTES.md`](05_PROVIDER_NOTES.md).

### 4.2 Adapter rules

- Server-side only; refuse browser runtime.
- No provider SDK dependency in the first release; use `fetch` with a fixed timeout and
  `AbortSignal`.
- Do not follow redirects.
- Do not put the credential in a query string.
- Do not return raw provider headers, request IDs with secrets, or full error bodies.
- Truncate and redact provider error text before it reaches a log, audit event, or response.
- Treat a provider response that does not match the expected shape as
  `MALFORMED_PROVIDER_RESPONSE`, not as success.
- A model list is not proof of inference. Response probing is separate.

---

## 5. Discovery and validation lifecycle

```text
draft → validating → healthy
                  ├→ degraded   (credential works, discovery partial, probe fails)
                  ├→ invalid    (credential rejected)
                  ├→ unreachable (network/DNS/timeout)
                  └→ unknown    (provider did not answer with usable evidence)
```

| Step | Evidence stored | UI label |
|---|---|---|
| Create | connection metadata, secret reference | `Not validated` |
| Credential check | HTTP status, validation time, redacted error | `Credential verified` or `Credential rejected` |
| Provider identity | profile match, endpoint origin | `Provider identified` |
| Model discovery | model count, discovery time, source | `N models discovered` |
| Capability check | reported capabilities, unknown fields | `Verified` / `Owner-provided` / `Unknown` |
| Response probe | latency, finish reason, usage, redacted error | `Response verified` or `Probe failed` |
| Health update | aggregate status, last validated | `Healthy` / `Degraded` / `Invalid` / `Unreachable` |

A connection can be `healthy` after credential + discovery even if the response probe has not
run. The UI must say which stage was reached. It must not claim “working model” from a model
list alone.

---

## 6. Data ownership and boundaries

| Data | Owner | Storage | Browser access |
|---|---|---|---|
| API key / token | Owner | Secret Vault (encrypted) | Never |
| Connection name, endpoint, notes | Owner | SQLite metadata | Yes |
| Secret reference key name | Owner | SQLite metadata | Yes (name only) |
| Discovered model metadata | Provider | SQLite metadata | Yes |
| Owner-provided model metadata | Owner | SQLite metadata | Yes |
| Validation runs and redacted errors | System | SQLite metadata | Yes |
| Routing assignment | Owner | SQLite metadata | Yes |
| Audit events | System | Audit log | Yes, filtered; no secrets |
| Raw provider response | Provider | Not persisted by default | No |

Do not persist raw provider responses. Persist normalized fields and a redacted error code.
If debugging needs a sample, store it only with an explicit owner action and redaction, or
keep it in memory for the request lifetime.

---

## 7. UI composition

The AI Connections workspace is a dedicated section of the control panel. It has three
working views and one flow:

| View | Purpose |
|---|---|
| Connections | List, health, detail, test, edit, disable, reconnect, delete |
| Model registry | Discovered and owner-provided models, capabilities, context, health, preferences |
| Secret Vault | Metadata-only references, rotation status, deletion, no reveal |
| Add connection | Provider, name, credential, optional metadata, save, validate |

The main interface stays simple. Advanced metadata is behind “Optional details” and
“Provider notes”. The representative UI is documented in [`04_UI_SPEC.md`](04_UI_SPEC.md).

---

## 8. Failure modes and honest states

| Failure | User sees | System does |
|---|---|---|
| Invalid key | “Credential rejected” with provider code | No retry loop; audit `connection.validation_failed` |
| Rate limited | “Provider rate limit; try after Retry-After” | Store `RATE_LIMITED`, do not mark invalid |
| Timeout | “Provider did not respond in time” | Store `TIMEOUT`, health `unreachable` |
| Malformed response | “Provider returned an unexpected response” | Store `MALFORMED_PROVIDER_RESPONSE`; no partial model claims |
| Discovery unsupported | “Model list not available for this provider” | Keep connection, owner-provided models allowed |
| Probe unsupported | “Response test not supported” | Keep discovery evidence, do not fake success |
| Secret missing | “Credential reference missing” | Block provider call, audit |
| Vault decryption failure | “Credential unavailable” | Block call, alert, never log ciphertext |
| Audit failure | “Action blocked because audit is unavailable” | Fail closed, roll back metadata write |

No failure path returns the submitted key. No failure path marks a connection healthy.

---

## 9. Non-goals for the first release

- Autonomous routing of production traffic.
- Automatic purchase, billing, or paid-tier upgrade.
- Model download or weight management.
- Multi-owner tenancy beyond owner-scoped rows.
- Secret reveal or break-glass flow.
- Provider-specific SDKs or vendor lock-in.
- Storing raw provider responses.
- Sending secrets to an AI model, prompt, or agent context.

---

## 10. Owner decisions required

1. Approve the five-entity model: connection, secret reference, discovered model,
   owner-provided metadata, routing assignment.
2. Approve owner-only connection creation and testing for the first release.
3. Approve the blocking order: H3/H5/H6 before any connection route.
4. Approve the response-probe policy: explicit owner action, cost warning, never automatic.
5. Approve the “unknown stays unknown” rule and the separate provenance fields.
6. Approve the initial provider profiles: Groq, Gemini, OpenAI-compatible, custom, local.
7. Approve the representative UI before backend implementation.

See [`06_REVIEW_CHECKLIST.md`](06_REVIEW_CHECKLIST.md).
