# TEJAURA FORGE — Model Routing and Compute Architecture

**Status:** PROPOSED routing model built on the verified Stage 2/2A local model
infrastructure. AirLLM contract tests exist; physical GPU inference is **UNVERIFIED**.

---

## 1. Requirements

- Provider-independent interface; no agent may name an arbitrary endpoint.
- Open-weight/open-source first; AirLLM preferred where compatible.
- ModelScope preferred for discovery/sourcing; Hugging Face secondary.
- No paid third-party API fallback; no hidden spend.
- Explicit compatibility per model; do not assume every model works with AirLLM.
- Degraded mode when a model, worker, or provider is offline.
- Separate model categories so one model is not forced to do everything.
- Phone-first control plane; heavy inference on owner-controlled compute nodes.
- Every routing decision and failure is auditable.

---

## 2. Model categories

| Category | Typical work | Preferred characteristics | Fallback policy |
|---|---|---|---|
| **Reasoning** | mission decomposition, architecture trade-offs, complex planning | long context, strong instruction following, structured output | queue or use a smaller verified reasoning model; no paid API |
| **Coding** | code generation, refactoring, tests, review support | code training, tool use, 16k+ context | queue; use a verified coding model only |
| **Research** | source extraction, summarization, evidence mapping | long context, citation discipline | deterministic extraction; queue |
| **Vision** | screenshots, UI review, diagrams | multimodal vision | **not enabled** until a verified vision runtime exists |
| **Lightweight operations** | classification, routing, short summaries | low latency, low memory | deterministic rules first; small local model |
| **Independent evaluation** | review, rubric scoring, contradiction checks | different model family from the developer; low temperature | deterministic checks first; queue |
| **Embeddings/retrieval** | memory and evidence retrieval | embedding model, stable vectors | lexical/FTS fallback; no fabricated vectors |
| **Speech/audio/image generation** | not in initial scope | — | **disabled** |

Category routing prevents a general chat model from being treated as a coding, vision, or
evaluation model without evidence.

---

## 3. Provider and runtime abstraction

```mermaid
flowchart TB
  REQ[Model request<br/>category • capabilities • context • budget] --> ROUTER[Model Router]
  ROUTER --> REG[Local model registry]
  ROUTER --> HW[Hardware/compute inventory]
  ROUTER --> HEALTH[Worker health]
  ROUTER --> BUDGET[Budget authority]
  ROUTER --> POLICY[Policy preflight]
  ROUTER --> DEC{Compatible<br/>verified model?}
  DEC -->|yes| RUNTIME[Runtime adapter]
  DEC -->|no, queue allowed| QUEUE[Queued request]
  DEC -->|no| UNAVAILABLE[unavailable]
  RUNTIME --> AIRLLM[AirLLM worker]
  RUNTIME --> OLLAMA[Ollama]
  RUNTIME --> LLAMACPP[llama.cpp]
  RUNTIME --> VLLM[vLLM]
  RUNTIME --> SGLANG[SGLang]
  RUNTIME --> OAI[Local OpenAI-compatible]
  AIRLLM --> RESULT[Untrusted result + usage]
  OLLAMA --> RESULT
  LLAMACPP --> RESULT
  VLLM --> RESULT
  SGLANG --> RESULT
  OAI --> RESULT
  QUEUE --> OWNER[Owner-visible queue state]
  UNAVAILABLE --> OWNER
```

### Existing verified contract

`intelligence/router/model-router.ts` already returns `routed`, `queued`, or `unavailable`,
with `paid_api_fallback_used: false`, selected model/node, and rejected candidates. The
AirLLM adapter and Python worker use `X-TEJAURA-Worker-Token`, `/internal/health`,
`/internal/models`, `/internal/infer`, `/internal/models/load`, `/internal/models/unload`,
and `/internal/requests/cancel`.

### Target additions

- category-aware routing (reasoning/coding/research/evaluation/lightweight);
- budget reservation before inference;
- per-category model evaluation records;
- worker pools with queue limits and fair scheduling;
- independent evaluation model selection that avoids the developer's model family;
- embedding runtime and vector store integration (Phase 4);
- explicit degraded-mode policy per mission.

---

## 4. Routing algorithm

1. **Validate request:** category, required capabilities, context length, output schema,
   deadline, budget, data classification.
2. **Policy preflight:** actor must have `model:invoke_local` (L2) or approved
   `model:invoke_remote` (L3); no paid API action exists.
3. **Candidate filter:**
   - `enabled: true`;
   - `compatibility_status: verified`;
   - modality matches;
   - capabilities include all required;
   - context length sufficient;
   - hardware fits RAM/VRAM/storage;
   - runtime healthy;
   - model license allows the intended use;
   - data classification permits the compute node.
4. **Score candidates:** capability fit, verified benchmark score, latency, cost/compute,
   queue depth, freshness, independence requirement. Scores are explainable and stored.
5. **Reserve budget:** compute/token reservation; deny if it exceeds mission budget.
6. **Route:** selected runtime and node; record decision and rejected candidates.
7. **Execute:** timeout, cancellation, health check, output validation.
8. **Record:** latency, tokens, outcome, error, model version, runtime, node, and evidence.
9. **Fallback:** only to another explicitly configured verified model in the same category;
   otherwise `queued` or `unavailable`. No paid API, no silent downgrade to an unverified
   model.

### Scoring example

```text
score =
  0.35 * capability_fit
+ 0.20 * verified_benchmark_score
+ 0.15 * reliability
+ 0.10 * latency_fit
+ 0.10 * cost_fit
+ 0.10 * freshness_or_independence
- penalties (queue, thermal, memory pressure, recent failure)
```

Weights are configuration, not model output. A score is a decision aid, not evidence.

---

## 5. AirLLM policy

AirLLM is the preferred engine for compatible open-weight text models because it can run
large models with limited VRAM by streaming layers from disk.

**Mandatory caveats:**

- AirLLM is not universally compatible. Each model must be registered with
  `compatibility_status` and a verified test.
- Layer streaming is slow; latency and disk I/O must be measured, not assumed.
- The worker requires free disk for shards and a pre-staged model path.
- Automatic hub downloads are disabled by the existing worker; model download is an
  owner-approved L3 action.
- GPU/VRAM/NVMe requirements must be recorded per model.
- CPU-only fallback is not promised; if it is used, label it and expect very high latency.
- A model that fails load/health/infer is marked unhealthy; routing stops.

**Not supported initially:** image generation, audio, and unverified multimodal vision.
The existing registry disables these paths.

---

## 6. ModelScope and Hugging Face policy

- **ModelScope** is the preferred discovery/sourcing catalog for open-weight models.
- **Hugging Face** is a secondary source when ModelScope lacks the model or revision.
- Discovery is metadata-only until the owner approves download.
- Registry entries record source, repo ID, revision, license, checksum where available, and
  local path.
- Downloads are L3, bounded, resumable, checksum-verified where possible, and never
  automatic.
- License and commercial-use flags are required; unknown license blocks enablement.
- A model is not “verified” because it is popular or because a vendor claims support.

---

## 7. Compute topology

```mermaid
flowchart LR
  PHONE[Android phone<br/>control only] --> CP[Control plane<br/>no large models]
  CP --> NODE1[Owner GPU/NVMe node<br/>AirLLM primary]
  CP --> NODE2[Secondary local runtime<br/>Ollama/llama.cpp/vLLM/SGLang]
  CP --> TEMP[Temporary external compute<br/>owner-approved, no persistent data]
  CP --> SANDBOX[Docker sandbox<br/>CPU-only, no network]
  CP --> BROWSER[Browser worker<br/>egress proxy]
  NODE1 --> ART[(Model shards / artifacts)]
  NODE2 --> ART
  TEMP --> ART
```

### Control-plane requirements

- Node.js 22+, low CPU/RAM, SQLite, HTTPS endpoint, Docker socket or remote sandbox API.
- Must run on a small VPS or home server; the phone only renders the UI.
- Must not load model weights.

### Inference-node requirements

- CPU, RAM, optional GPU/VRAM, NVMe/free disk for shards, stable power/network.
- Python worker with the model runtime and an internal auth token.
- No public inbound access; control plane connects over private network or authenticated
  tunnel.
- A worker may be temporarily unavailable; the control plane remains usable.

### Phone limits

- The phone does not run AirLLM, Docker, Playwright, or a database server.
- The phone may cache the PWA shell and display queued/offline state.
- Large uploads/downloads should use artifact links, not phone memory.

---

## 8. Queueing and degraded mode

| Condition | Behaviour |
|---|---|
| No compatible model | `unavailable`; mission/task stays queued or is blocked; owner sees reason |
| Model busy | `queued` with position/estimate if known; no fake ETA |
| Worker offline | health alert; no routing; retry after recovery |
| Budget exhausted | deny new inference; existing reservations finish or cancel |
| Context too long | reject with `CONTEXT_TOO_LONG`; do not truncate silently |
| Output schema invalid | one bounded repair attempt if configured; otherwise fail |
| Thermal/memory pressure | route to another node or queue; do not ignore |
| Independent reviewer unavailable | release is blocked; do not let developer self-review |

**No paid fallback:** there is no code path that turns a local failure into a paid API
call. The only allowed external model action is `model:invoke_remote` at L3 to an
owner-configured, owner-approved endpoint, and it must be auditable.

---

## 9. Model lifecycle

1. **Discover** metadata (L0).
2. **Evaluate license/compatibility** (L1).
3. **Owner approves download** (L3).
4. **Download/verify** checksum and disk (L3).
5. **Register** with revision, path, hardware requirements (L4 for registry write).
6. **Load/test** with a bounded smoke test (L2).
7. **Benchmark** on the target category (Phase 5).
8. **Enable** for routing only after verification.
9. **Monitor** health, latency, failures, drift.
10. **Disable/retire** on failure, license change, or owner decision.

A model can be registered but not enabled. “Registered” is not “trusted”.

---

## 10. Failure handling

- Timeouts cancel the request and release the budget reservation.
- Worker crash marks the worker unhealthy and requeues only idempotent work.
- Invalid output is untrusted; it is not stored as fact.
- A repeated model failure opens an alert and removes the model from routing.
- A routing decision is recorded even when it fails, including rejected candidates.
- A model cannot approve, delegate, or change permissions based on its output.
- If all models are unavailable, deterministic handlers continue where they exist; the
  owner sees which tasks are blocked.

---

## 11. Related documents

- [MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md](MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md)
- [TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md](TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md)
- [EVIDENCE_AND_MEMORY_ARCHITECTURE.md](EVIDENCE_AND_MEMORY_ARCHITECTURE.md)
- [QUALITY_AND_BENCHMARK_FRAMEWORK.md](QUALITY_AND_BENCHMARK_FRAMEWORK.md)
- [EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md)
