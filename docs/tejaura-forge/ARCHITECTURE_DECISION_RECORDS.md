# TEJAURA FORGE — Architecture Decision Records

**Status:** PROPOSED decisions for the target architecture. Accepted decisions that already
exist in Stage 4.6 are marked accordingly. No decision here authorises code changes by
itself.

ADR format: context → decision → alternatives → consequences → status.

---

## ADR-001 — Modular monolith first, isolated workers

**Context:** The owner is one person with a phone and a ₹0 budget. A microservice fleet
would add deployment, auth, and observability burden before scale.

**Decision:** Keep one TypeScript control-plane process with strong module boundaries.
Run inference, sandbox, and browser as isolated workers. Extract services only for
isolation, scaling, or independent lifecycle.

**Alternatives:** microservices from day one; single process including model inference;
serverless functions for orchestration.

**Rejected because:** microservices add operational complexity and network trust
boundaries; embedding inference bloats the control plane; serverless breaks durable
sandbox/long-running work.

**Consequences:** simpler deployment and transactions; module discipline is mandatory;
extraction triggers documented in [SYSTEM_COMPONENTS.md](SYSTEM_COMPONENTS.md).

**Status:** Accepted for target; Stage 4.6 is already a monolith + Python worker + Docker.

---

## ADR-002 — Keep TypeScript/Node/Express/React for the control plane

**Context:** The working owner UI, API, policy, approvals, SQLite, and tests are TypeScript.

**Decision:** Retain TypeScript/Node 22 + Express + React/Vite for the control plane and
owner UI.

**Alternatives:** Python/FastAPI control plane; Go control plane; a new full-stack framework.

**Rejected because:** rewriting would discard verified governance/auth/UI work and add
migration risk; Python is better reserved for model workers; Go has no concrete advantage
for this scale.

**Consequences:** Node remains the governance runtime; Python stays isolated for inference;
shared contracts must be versioned across the boundary.

**Status:** Accepted; **VERIFIED** existing implementation.

---

## ADR-003 — Do not use LangGraph as the governance/orchestration core

**Context:** LangGraph is a capable Python graph framework, but TEJAURA already has a
durable SQLite task graph, policy gates, approvals, audit, and owner UI in TypeScript.

**Decision:** Keep the existing TypeScript task/delegation engine as the authoritative
orchestrator. LangGraph may be used only inside a bounded experimental agent prototype in
the Evolution Lab, never as the authority/state owner.

**Alternatives:** LangGraph for all orchestration; a second Python orchestrator; a workflow
engine such as Temporal.

**Rejected because:** a second orchestrator would duplicate state, approvals, and audit;
LangGraph does not provide TEJAURA’s owner-bound policy semantics; adding a Python control
plane increases trust boundaries.

**Consequences:** custom code must be maintained; the graph engine must be well tested;
future extraction to Temporal requires a durable-state migration ADR.

**Status:** Proposed; existing Stage 4.6 engine is the baseline.

---

## ADR-004 — SQLite/WAL first; PostgreSQL + pgvector at a defined trigger

**Context:** One owner, one node, modest data. SQLite is already verified with additive
migrations, WAL, and backups.

**Decision:** Use SQLite/WAL for Phase 0–3 and early Phase 4. Migrate to PostgreSQL 16 +
pgvector when multi-writer, remote orchestration, large evidence/memory corpus, or
row-level security is required.

**Alternatives:** PostgreSQL immediately; MongoDB; vector database as primary store.

**Rejected because:** PostgreSQL adds operational cost now; a vector DB alone cannot hold
governance state; MongoDB weakens relational integrity for approvals/tasks.

**Consequences:** define migration triggers and backup/restore tests; avoid SQLite-specific
SQL in domain logic; use repository interfaces.

**Status:** Accepted for baseline; migration **PROPOSED**.

---

## ADR-005 — AirLLM primary, but compatibility is per model

**Context:** AirLLM can run large open-weight models with limited VRAM by streaming layers,
but not every model/architecture works and latency can be high.

**Decision:** Prefer AirLLM for compatible text models. Require
`compatibility_status: verified` per model and a hardware smoke test before routing.
Keep secondary local runtimes (Ollama, llama.cpp, vLLM, SGLang, local OpenAI-compatible).

**Alternatives:** cloud inference; one runtime for all models; assume family compatibility.

**Rejected because:** cloud inference violates no-paid-fallback; one runtime cannot cover
all hardware/models; family-level assumptions are unsafe.

**Consequences:** model onboarding is deliberate; GPU/disk/latency must be measured; some
models will be unsupported.

**Status:** Accepted; **VERIFIED contract, GPU UNVERIFIED**.

---

## ADR-006 — ModelScope first, Hugging Face secondary

**Context:** The owner prefers ModelScope for open-weight discovery; Hugging Face is a
secondary catalog.

**Decision:** Use ModelScope as the primary discovery/sourcing source; Hugging Face as a
fallback source. Record source, revision, license, checksum, and local path.

**Alternatives:** Hugging Face only; arbitrary URLs; automatic downloads.

**Rejected because:** arbitrary URLs are a supply-chain risk; automatic downloads bypass
owner approval; a single source limits availability.

**Consequences:** discovery is metadata-only; download is L3; license/compatibility checks
are mandatory.

**Status:** Accepted policy; discovery tooling **PROPOSED**.

---

## ADR-007 — No paid third-party AI API fallback

**Context:** The owner’s budget is ₹0 and the architecture must remain useful offline.

**Decision:** There is no code path that silently falls back to a paid API. External model
use requires an explicit owner-configured/approved `model:invoke_remote` L3 action and is
auditable.

**Alternatives:** paid fallback for reliability; hidden provider failover; “free tier” API
fallback.

**Rejected because:** violates cost/authority constraints, hides spend, and creates
unreviewed data egress.

**Consequences:** some tasks queue or fail when local models are unavailable; degraded mode
must be visible; model quality may be lower.

**Status:** Accepted; **VERIFIED** existing router policy.

---

## ADR-008 — Docker sandbox now; rootless/microVM later

**Context:** Stage 4.6 has a verified Docker boundary. The owner has no dedicated laptop and
may use a small server.

**Decision:** Keep Docker with non-root, read-only rootfs, caps dropped,
`no-new-privileges`, `--network=none`, and resource limits. Move to rootless Docker/Podman
or a microVM when multi-tenant/untrusted scale requires it.

**Alternatives:** run code in-process; Firecracker immediately; Kubernetes now.

**Rejected because:** in-process is unsafe; Firecracker/Kubernetes add operational burden
before scale.

**Consequences:** Docker socket is a privileged host dependency; image digest pinning and
disk quota are required; host compromise remains residual.

**Status:** Accepted; **VERIFIED** Docker; rootless **NOT IMPLEMENTED**.

---

## ADR-009 — Evidence ledger separate from model output

**Context:** Model output is untrusted and can be confidently wrong.

**Decision:** Store sources, observations, claims, truth classes, verification states,
contradictions, and confidence basis separately. Model output is an observation at most,
never a verified fact by itself.

**Alternatives:** store model answers as truth; use a single confidence score; rely on
prompt instructions to be honest.

**Rejected because:** all three conflate generation with verification.

**Consequences:** more schema/storage work; decisions can be blocked by insufficient
evidence; QA must verify claims.

**Status:** Proposed.

---

## ADR-010 — Memory categories, not one vector blob

**Context:** Working, episodic, semantic, procedural, decision, project, and failure memory
have different lifecycles and trust.

**Decision:** Use typed memory records with scope, evidence links, validity, versioning,
and correction. Add vector retrieval only when justified; FTS5 first.

**Alternatives:** one vector store for everything; no memory; raw transcript replay.

**Rejected because:** one blob loses lifecycle/trust; no memory repeats mistakes; raw
transcripts leak and scale poorly.

**Consequences:** memory curation and dedupe are required; vector index is an optional
index, not truth.

**Status:** Proposed.

---

## ADR-011 — Capability Passport is the unit of agent authority

**Context:** Role names/prompts are not enforceable authority. The current static agent
definitions need a dynamic, auditable model.

**Decision:** Every agent instance gets a signed, versioned passport with capabilities,
model assignment, tool grants, permission scope, resource limits, supported tasks,
verification requirements, and performance history.

**Alternatives:** role-based prompts only; per-task ad hoc permissions; one global agent
with all tools.

**Rejected because:** prompts are not enforcement; ad hoc permissions are unauditable; a
global agent violates least privilege.

**Consequences:** passport registry/versioning/signing required; dynamic activation adds
complexity; owner approval for passport changes.

**Status:** Proposed; static definitions exist.

---

## ADR-012 — Independent QA is a separate authority

**Context:** A developer agent evaluating its own work is not independent verification.

**Decision:** Final review uses a separate reviewer passport/instance; high-impact changes
require functional, security, and owner review. Developer self-approval is forbidden.

**Alternatives:** self-review with a checklist; one reviewer for everything; owner reviews
everything manually.

**Rejected because:** self-review misses defects; one reviewer lacks dimension coverage;
manual owner review does not scale and lacks evidence.

**Consequences:** reviewer availability can block release; benchmark/evidence work
increases; quality improves.

**Status:** Proposed; deterministic QA/security handlers exist.

---

## ADR-013 — Durable outbox/event log

**Context:** State changes and audit/evidence events must not diverge.

**Decision:** Write domain events to an outbox in the same transaction as state changes;
dispatch idempotently; dead-letter and alert on failure.

**Alternatives:** publish directly to a message broker; fire-and-forget audit; no events.

**Rejected because:** direct broker writes can diverge from DB transactions; fire-and-forget
loses audit; no events prevents recovery/observability.

**Consequences:** outbox dispatcher/consumer idempotency required; eventual consistency is
explicit; no Kafka needed initially.

**Status:** Proposed.

---

## ADR-014 — Tool gateway with scoped credentials, not ambient tools

**Context:** Agents must not receive terminals, browsers, or API keys directly.

**Decision:** All tools go through a broker with manifests, grants, short-lived credentials,
schema validation, egress policy, budgets, and audit.

**Alternatives:** give agents a shell/browser and rely on prompts; per-agent API keys; no
external tools.

**Rejected because:** prompts are not a security boundary; per-agent long-lived keys leak;
no tools prevents useful work.

**Consequences:** gateway is a critical component; adapters need isolation; owner must
approve new tools/grants.

**Status:** Proposed; sandbox policy is a partial precursor.

---

## ADR-015 — Playwright in an isolated browser worker

**Context:** Browser automation is needed for research/UI QA but is a high-risk tool.

**Decision:** Run Playwright/Chromium in a separate worker with a temporary profile, no
owner cookies, egress proxy, download quarantine, and approval for interactions.

**Alternatives:** browser in the control plane; owner’s personal browser profile; no browser.

**Rejected because:** control-plane browser risks host compromise; personal profile leaks
accounts; no browser blocks research/UI verification.

**Consequences:** extra service and egress proxy; read vs interact levels; no personal
accounts.

**Status:** Proposed.

---

## ADR-016 — GitHub App, not personal access tokens

**Context:** Agents need repository read/branch/PR access, but owner personal credentials
must not be exposed.

**Decision:** Use a GitHub App installation with least-privilege repository permissions;
short-lived installation tokens; merge is L4 owner-only.

**Alternatives:** personal PAT; deploy keys; no GitHub integration.

**Rejected because:** PAT/deploy keys are broad/long-lived and tie to a person; no integration
blocks engineering workflow.

**Consequences:** app registration/installation management; per-repo scoping; no org admin.

**Status:** Proposed.

---

## ADR-017 — Cloudflare Tunnel/R2 as optional edge, not a dependency

**Context:** The owner needs phone access without a laptop and free-tier storage/backups.

**Decision:** Use Cloudflare Tunnel for HTTPS ingress and R2 for optional artifact/backup
mirroring behind an S3-compatible interface. Keep origin standard HTTP and local disk
fallback.

**Alternatives:** expose the server directly; require a VPN; use a proprietary backend.

**Rejected because:** direct exposure is unsafe; VPN adds phone friction; proprietary
backend creates lock-in.

**Consequences:** external dependency for convenience, not authority; R2 outage falls back
to local; tunnel credentials are secrets.

**Status:** Proposed.

---

## ADR-018 — OpenHands as an optional coding worker, never the governor

**Context:** OpenHands is a capable agent harness for software tasks; TEJAURA has its own
governance and task graph.

**Decision:** OpenHands may run as an optional engineering worker inside a sandbox/tool
gateway. It cannot own policy, approvals, budgets, audit, or production access.

**Alternatives:** make OpenHands the control plane; build a custom coding agent from scratch;
no external coding harness.

**Rejected because:** ceding governance to an external harness violates owner authority;
building everything delays value; no harness limits capability.

**Consequences:** adapter/containment work; output is untrusted; no secrets; owner approval
for any external action.

**Status:** Proposed.

---

## ADR-019 — n8n is not the control plane

**Context:** n8n is useful for integrations/automation but is not a governance or durable
task authority.

**Decision:** Do not use n8n for policy, approvals, audit, mission state, or task graph.
It may be an optional owner-facing connector later, behind the Tool Gateway.

**Alternatives:** n8n for all workflows; no workflow tool.

**Rejected because:** visual workflows are hard to test/audit as a security boundary;
duplicate state; plugin supply-chain risk.

**Consequences:** custom orchestrator maintenance; n8n only if a concrete connector need
appears.

**Status:** Proposed.

---

## ADR-020 — No self-modification of governance

**Context:** An evolution/improvement engine could otherwise grant itself authority.

**Decision:** The Evolution Lab may propose code/method changes but cannot modify policy,
RBAC, approvals, budgets, passports, emergency stop, or audit. Those are owner L4 changes.

**Alternatives:** let the system rewrite its own rules; use a separate “meta-agent” with
authority; no evolution.

**Rejected because:** self-modifying governance is an unacceptable authority escalation;
a meta-agent is still an agent; no evolution wastes the learning loop.

**Consequences:** all governance changes are human-reviewed; evolution focuses on code,
tests, architecture, and procedures; owner remains sovereign.

**Status:** Accepted principle; enforcement **PROPOSED**.

---

## ADR-021 — Benchmark-driven architecture tournaments

**Context:** Architecture decisions can be driven by popularity/complexity rather than
measured fit.

**Decision:** For important decisions, run at least two candidates (including “keep
current”) through the same versioned benchmark suite/environment; independent reviewers
score; owner approves the ADR.

**Alternatives:** senior-agent opinion; popularity; always choose the simplest.

**Rejected because:** opinion/popularity are not evidence; “simplest” can be wrong without
measurement.

**Consequences:** more upfront work; results are archived; losing candidates remain
available.

**Status:** Proposed.

---

## ADR-022 — Budget authority is a first-class control

**Context:** “No unapproved spending” cannot be enforced by prompts or logs.

**Decision:** Add budget policy, reservations, usage records, and deny-at-limit behavior
before any external spend/tool. Zero-spend is default.

**Alternatives:** track spend after the fact; rely on provider limits; no budget.

**Rejected because:** after-the-fact tracking allows overspend; provider limits are external;
no budget violates owner control.

**Consequences:** every tool/model call needs a cost estimate/reservation; some work blocks
at limit; owner can raise budget.

**Status:** Proposed.

---

## ADR-023 — Emergency stop independent of the agent loop

**Context:** If the scheduler/agent loop is stuck or compromised, a normal “cancel task”
command may not work.

**Decision:** Implement a durable stop flag/service that denies new claims/tool/model calls
and cancels containers, reachable through a separate authenticated owner path.

**Alternatives:** rely on task cancellation; kill the process; no stop.

**Rejected because:** task cancellation depends on the loop; process kill may leave external
side effects; no stop is unacceptable.

**Consequences:** stop state must be durable/tested; in-flight external calls need a safe
cancellation policy; owner must see confirmation.

**Status:** Proposed.

---

## ADR-024 — No claim of FORGE implementation

**Context:** Architecture documents can be mistaken for delivered capability.

**Decision:** Every capability is labelled VERIFIED, IMPLEMENTED BUT NOT TESTED, PROPOSED,
UNVERIFIED, BLOCKED, or NOT IMPLEMENTED. The final report states FORGE is a specification.

**Alternatives:** present the target as complete; hide gaps; use vague “in progress”.

**Rejected because:** false claims destroy trust and violate the evidence principle.

**Consequences:** documents are longer; status must be maintained; unverified work is
visible.

**Status:** Accepted for this document set.

---


## ADR-025 — Align authority semantics with FORGE levels

**Context:** The owner-requested authority model groups drafting/planning with sandbox
execution at Level 2. Stage 4.6 currently classifies `proposal:draft`, `agent:plan`, and
several drafting actions at L1, with read-only actions at L0.

**Decision:** Adopt the target mapping in
[AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md):
L1 research/analysis (L0 retained as a read-only sub-level), L2 drafting/planning/sandbox,
L3 approved internal/controlled operations, L4 owner-only sensitive actions. Migrate the
current catalog only through an owner-approved governance change with regression tests.

**Alternatives:** keep the current mapping and document the mismatch; reclassify actions
without tests; collapse L0 into L1 immediately.

**Rejected because:** an undocumented mismatch confuses implementers; untested
reclassification can change agent authority; collapsing L0 breaks existing contracts.

**Consequences:** the target semantics are explicit; current code remains authoritative
until migration; migration must prove no agent gains authority.

**Status:** Proposed; **NOT IMPLEMENTED**.

## 26. Technology evaluation summary

Scores are qualitative and context-specific, not benchmark results.

| Candidate | Functional fit | Security | Reliability | Performance | Resources | Cost | Maintenance | Mobile fit | Lock-in | Integration | Decision |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **TypeScript/Node 22 + Express + React** | Strong: existing governance/UI | Strong with current auth/CSRF | Strong for single node | Good | Low | Free | Moderate | Excellent (PWA) | Low | Excellent with existing code | **Keep** control plane |
| **Python + FastAPI** | Strong for model/tool services | Good, but another trust boundary | Good | Good | Moderate | Free | Moderate | N/A | Low | Good | Use only for inference/embedding services, not governance |
| **LangGraph** | Strong agent graphs | Weak as authority; needs wrappers | Moderate | Good | Moderate | Free | Moderate | N/A | Moderate | Good with Python | **Reject as core**; optional lab prototype |
| **SQLite/WAL** | Strong single-node | Good file permissions; no RLS | Strong with backups | Good for small data | Very low | Free | Low | N/A | Low | Excellent | **Keep** until trigger |
| **PostgreSQL 16** | Strong multi-writer/relational | Strong RLS/roles | Strong | Strong | Moderate | Free/self-host | Moderate | N/A | Low | Good | Adopt at multi-writer/vector trigger |
| **pgvector** | Strong vector search | Inherits Postgres | Strong | Good | Moderate | Free | Moderate | N/A | Low | Good | Adopt with Postgres, not before |
| **Cloudflare Tunnel** | Strong HTTPS ingress | Strong edge, but external | Strong | Good | Low | Free tier | Low | Excellent | Moderate | Easy | Optional edge; local fallback |
| **Cloudflare R2** | Strong object storage | Good, scoped tokens | Strong | Good | Low | Free tier/egress | Low | N/A | Moderate | S3-compatible | Optional artifact/backup mirror |
| **GitHub + App** | Strong code/PR integration | Strong if least privilege | Strong | Good | Low | Free tier | Low | Good | Moderate | Strong | Adopt for engineering; no personal PAT |
| **Docker** | Strong isolation now | Medium: daemon privileged | Strong | Good | Moderate | Free | Moderate | N/A | Low | Strong | **Keep**; harden/rootless later |
| **Playwright** | Strong browser automation | High risk; isolate | Good | Good | High (Chromium) | Free | Moderate | N/A | Low | Strong | Isolated browser worker only |
| **n8n** | Strong generic automation | Weak as security boundary | Moderate | Moderate | Moderate | Free/self-host | Moderate | N/A | Low | Good | **Reject as control plane**; optional connector |
| **AirLLM** | Strong for compatible text models | Good with worker auth | Moderate | Slow layer streaming | High disk/VRAM | Free | Moderate | N/A | Low | Strong with existing worker | **Primary** for compatible text |
| **ModelScope** | Strong open-weight catalog | Supply-chain checks needed | Good | N/A | N/A | Free | Low | N/A | Moderate | Good | **Primary discovery** |
| **Hugging Face** | Broad catalog | Same | Good | N/A | N/A | Free | Low | N/A | Low | Good | Secondary discovery |
| **OpenHands** | Strong coding harness | Must be sandboxed | Moderate | Good | Moderate | Free/self-host | Moderate | N/A | Low | Good | Optional coding worker, never governor |
| **Temporal** | Strong durable workflows | Strong but operational | Strong | Strong | High | Self-host/cloud | High | N/A | Moderate | Moderate | Reject until multi-service workflow need |
| **Kafka/RabbitMQ** | Strong event streaming | Good but complex | Strong | Strong | High | Self-host | High | N/A | Moderate | Moderate | Reject; DB outbox first |
| **Kubernetes** | Strong orchestration | Complex | Strong | Strong | High | High ops | High | N/A | Low | Moderate | Reject until multi-node scale |

### Rejected alternatives and reasons

- **LangGraph/Temporal as the authority:** duplicate state/governance; migration risk.
- **Kafka/RabbitMQ/NATS now:** operational cost without a multi-service need; outbox first.
- **Kubernetes now:** too much operational surface for one owner/one node.
- **MongoDB/vector-only store:** weak relational integrity for approvals/tasks/audit.
- **Cloud-only model APIs:** violates no-paid-fallback and data/authority constraints.
- **n8n as governance:** visual workflows are not an enforceable security boundary.
- **Personal GitHub token / owner browser profile:** violates personal-account isolation.
- **MicroVM/Firecracker now:** strong isolation but too much operational complexity before
  multi-tenant need; revisit at Phase 3/6.

## 27. Related documents

- [README.md](README.md)
- [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md)
- [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)
- [EXISTING_STAGE46_GAP_ANALYSIS.md](EXISTING_STAGE46_GAP_ANALYSIS.md)
