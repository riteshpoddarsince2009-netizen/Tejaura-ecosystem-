# AI Connections — Provider Notes

**Status:** Design research. No provider was contacted while preparing this document.

**Date checked:** 2026-11-22. Provider APIs change; re-check the official documentation
before implementation and before claiming a capability.

---

## 1. Groq

### Official documentation

- API reference: <https://console.groq.com/docs/api-reference>
- Rate limits: <https://console.groq.com/docs/rate-limits>
- Errors: <https://console.groq.com/docs/errors>

### Connection profile

| Field | Value |
|---|---|
| Provider ID | `groq` |
| Base URL | `https://api.groq.com/openai/v1` |
| Credential header | `Authorization: Bearer <GROQ_API_KEY>` |
| Model discovery | `GET https://api.groq.com/openai/v1/models` |
| Response probe | `POST https://api.groq.com/openai/v1/chat/completions` |
| API shape | OpenAI-compatible |
| Custom endpoint | No for the Groq profile |

### Discovery mapping

- Model list returns model objects with an `id` and provider metadata.
- Use the provider `id` as `provider_model_id`.
- Do not infer context window, parameter count, or capabilities from the model name.
- If the response does not include a field, store `unknown`.
- Capability claims must come from documented provider fields or an explicit test.

### Failure notes

- A 401/403 means the credential is rejected; do not retry automatically.
- A 429 means the rate limit was reached; preserve `Retry-After` when present.
- A 5xx is a provider failure; mark `degraded`, not invalid.
- Provider error bodies can contain request details; truncate and redact before storage.

### Security notes

- Never log the `Authorization` header.
- Never put the key in a query string.
- The base URL is fixed for this profile; do not accept a custom origin.

---

## 2. Google Gemini

### Official documentation

- Models API: <https://ai.google.dev/api/models>
- Generate content: <https://ai.google.dev/api/generate-content>
- API keys: <https://ai.google.dev/gemini-api/docs/api-key>
- Models guide: <https://ai.google.dev/gemini-api/docs/models>
- Embeddings: <https://ai.google.dev/gemini-api/docs/embeddings>

### Connection profile

| Field | Value |
|---|---|
| Provider ID | `google-gemini` |
| Base URL | `https://generativelanguage.googleapis.com/v1beta` |
| Credential header | `x-goog-api-key: <GEMINI_API_KEY>` |
| Model discovery | `GET https://generativelanguage.googleapis.com/v1beta/models` |
| Response probe | `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` |
| Streaming | `POST .../models/{model}:streamGenerateContent` |
| API shape | Gemini, not OpenAI-compatible |
| Custom endpoint | No for the Gemini profile |

### Discovery mapping

The Models API returns a `Model` resource with fields such as:

- `name` — resource name, for example `models/gemini-1.5-flash-001`;
- `baseModelId` — base model name to use in generation;
- `version`;
- `displayName`;
- `description`;
- `inputTokenLimit`;
- `outputTokenLimit`;
- `supportedGenerationMethods` — for example `generateContent`;
- `temperature`, `maxTemperature`, `topP`, `topK`;
- `thinking`.

Map `name` to `provider_model_id` after removing the `models/` prefix if the adapter
requires the bare ID. Store the raw resource name in `details_json` if it is needed for
routing.

Do not assume every Gemini model supports every generation method. Use
`supportedGenerationMethods` as evidence. A model that only supports `embedContent` is not a
text-generation model.

### API key notes

Google’s current documentation distinguishes standard API keys from authorization keys and
states that new keys created in AI Studio are auth keys by default from 28 May 2026.
Unrestricted standard keys are rejected. The UI should not guess the key type; record
`Unknown` unless the provider returns a field that identifies it.

Use the `x-goog-api-key` header. Do not put the key in a query string.

### Failure notes

- A 400 can mean an invalid model name or malformed request; do not mark the credential
  invalid automatically.
- A 401/403 means authentication or authorization failed.
- A 429 means quota/rate limit.
- A 5xx is a provider failure.
- Safety blocks are not connection failures. Record the block reason as a probe result, not
  as an invalid credential.

### Security notes

- Gemini error messages can include model names and request details; sanitize.
- Do not log the full request URL if a key could be present.
- Never store the key in the browser.

---

## 3. OpenAI-compatible endpoint

### Official reference

- Models list: <https://platform.openai.com/docs/api-reference/models/list>
- Chat completions: <https://platform.openai.com/docs/api-reference/chat>

### Connection profile

| Field | Value |
|---|---|
| Provider ID | `openai-compatible` |
| Base URL | Owner-supplied, for example `https://host.example/v1` |
| Credential header | `Authorization: Bearer <key>` by default; configurable |
| Model discovery | `GET {base}/models` if supported |
| Response probe | `POST {base}/chat/completions` if supported |
| API shape | OpenAI-compatible |
| Custom endpoint | Yes, after SSRF validation |

### Rules

- “OpenAI-compatible” is a shape, not a provider identity. Do not assume OpenAI features.
- Some servers implement only `/chat/completions` and not `/models`.
- Some servers require no key.
- Some servers return a different error shape.
- Discovery and probe support are optional and must be recorded honestly.
- A custom endpoint is untrusted until validated.

### Local/self-hosted

- Allowed only through the local profile or an explicit owner setting.
- Loopback and private ranges are permitted only for this profile.
- The endpoint guard must still block cloud metadata and link-local addresses.
- A local endpoint may be HTTP in development; production should prefer HTTPS or a
  loopback-only binding.

---

## 4. Custom provider

### Connection profile

| Field | Value |
|---|---|
| Provider ID | `custom` |
| Base URL | Owner-supplied |
| Credential header | Owner-selected or unsupported |
| Model discovery | None by default |
| Response probe | None by default |
| API shape | Owner-defined |
| Custom endpoint | Yes, after SSRF validation |

A custom provider can be stored with owner-provided metadata, but it cannot be marked
`verified` or routed until an adapter or an explicit test path exists. This is deliberate:
unknown stays unknown.

---

## 5. Future providers

The profile registry is data-driven. Adding a provider should require:

1. a profile entry (ID, label, endpoint, credential header, discovery mode);
2. an adapter if the API shape is not OpenAI-compatible or Gemini;
3. normalization tests;
4. security tests for the endpoint and credential;
5. a real owner-run validation.

Do not add a provider by hardcoding it in the UI or the database schema.

---

## 6. Capability vocabulary

Use one vocabulary across providers:

| Capability | Meaning |
|---|---|
| `text_generation` | Can generate text |
| `reasoning` | Provider documents or tests reasoning behavior |
| `streaming` | Can stream output |
| `tool_calling` | Can call tools/functions |
| `structured_output` | Can return a declared JSON/schema shape |
| `vision` | Can accept images |
| `embeddings` | Can produce embeddings |
| `audio` | Can accept or produce audio |

A provider may use different words. The adapter maps them, and the registry stores the
source of the mapping.

---

## 7. What not to infer

- Do not infer parameter count from a model name.
- Do not infer context window from a family name.
- Do not infer vision from “multimodal”.
- Do not infer tool calling from “chat”.
- Do not infer a free tier from a price page.
- Do not infer availability from a model list.
- Do not infer that a model can respond because it appears in `/models`.

Every one of those must be discovered, owner-provided, or unknown.
