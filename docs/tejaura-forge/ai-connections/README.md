# AI Connections, API Registry and Secret Vault

**Status:** Architecture and representative UI submitted for owner review. **No backend
implementation, database migration, HTTP route, provider call, or credential storage has
been added in this package.**

**Program label:** Phase 2.5B — AI Connections Foundation. This is a new program; it does not
renumber the core phases in [`../core/09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md`](../core/09_CORE_PHASED_IMPLEMENTATION_ROADMAP.md).

**Reviewed baseline:** `control-panel-prototype` at `8debe6a` (after Phase 2.5A).

**PR:** #5 remains open and unmerged. The GitHub REST API returned `401 Bad credentials` in
this environment, so the PR state is taken from the owner-provided context and the local
branch, not re-read live.

---

## 1. What this package contains

| Document | Purpose |
|---|---|
| [`00_ARCHITECTURE.md`](00_ARCHITECTURE.md) | Provider-independent connection, discovery, registry, vault, and routing boundaries |
| [`01_IMPLEMENTATION_PLAN.md`](01_IMPLEMENTATION_PLAN.md) | Phased build plan, prerequisites, tests, gates, and rollback |
| [`02_SECURITY_DESIGN.md`](02_SECURITY_DESIGN.md) | Credential lifecycle, encryption, masking, access control, SSRF, audit, and failure handling |
| [`03_DATA_MODEL_AND_API.md`](03_DATA_MODEL_AND_API.md) | Proposed tables, migrations, API contracts, permissions, rate limits, and examples |
| [`04_UI_SPEC.md`](04_UI_SPEC.md) | Representative AI Connections workspace, add flow, registry, vault, mobile, and accessibility |
| [`05_PROVIDER_NOTES.md`](05_PROVIDER_NOTES.md) | Groq, Google Gemini, OpenAI-compatible, and custom provider facts with official links |
| [`06_REVIEW_CHECKLIST.md`](06_REVIEW_CHECKLIST.md) | Owner decisions required before implementation |

The representative UI is integrated into the existing forge prototype at
`/forge-app.html#connections`. It uses sample data only and makes no provider request.

---

## 2. The decision in one page

TEJAURA needs one credential and model registry that works for any provider. The design
therefore separates five things that must not be conflated:

1. **Connection** — an owner-named account or key for a provider.
2. **Secret reference** — a vault key such as `GROQ_API_KEY`; the value never leaves the
   server.
3. **Discovered model** — a model ID and metadata returned by the provider.
4. **Owner-provided metadata** — optional facts the owner enters when the provider does not
   expose them.
5. **Routing assignment** — an owner preference or future capability-based decision.

The first implementation is a **connection and registry foundation**, not autonomous
routing. The routing interface is defined so later work does not have to rewrite the
registry. No routing decision is claimed to be operational until it is implemented and
tested against real models.

---

## 3. What is already real in the repository

| Existing control | Evidence | How this design uses it |
|---|---|---|
| AES-256-GCM vault with AAD and HKDF-derived key | `core/secrets/secrets-manager.ts`, `core/security/crypto-utils.ts` | Reuse; do not create a second vault |
| Atomic `0600` file vault that refuses web-served directories | `core/secrets/vault-backends.ts` | Reuse; add metadata and references, not raw values |
| Secret access audit and rollback on audit failure | `core/secrets/secrets-manager.ts` | Extend event names for connection validation |
| RBAC with `secrets:*`, `model:registry:write` | `core/rbac/rbac-types.ts`, `core/rbac/rbac-engine.ts` | Add connection-specific permissions; keep agents blocked |
| Model registry and local-only router | `intelligence/model-registry/`, `intelligence/router/` | Extend with a provider-independent registry view; keep local router intact |
| OpenAI-compatible local adapter with endpoint allowlist and server-side secret resolver | `intelligence/providers/local/openai-compatible-adapter.ts` | Reuse the pattern for remote providers |
| Session, CSRF, rate limit, audit | `control-plane/server/create-control-plane-app.ts` | Add routes behind the same controls |
| Existing Secret Vault preview UI | `src/prototype/screens/VaultScreen.tsx` | Replace the sample-only boundary with a real metadata API in a later phase |

The vault is not a fake. The missing part is the **HTTP surface, connection domain, remote
provider adapters, discovery pipeline, and honest UI states**.

---

## 4. Hard gates

The Phase 2.4 review found six HIGH contract gaps. This program must not bypass them.

| Finding | Effect on AI Connections |
|---|---|
| H3 — version, subject, ETag not wired | **Blocks** connection update/delete, model preference, and routing assignment mutations |
| H5 — client cannot send `If-Match` / `Idempotency-Key` or read `ETag` | **Blocks** the production UI and all retry-safe connection routes |
| H6 — Migration 6 orphaned | **Blocks** idempotent create/test/rotate routes |
| H1 — GET stream starts inference | Blocks later chat/routing integration, not the connection registry |
| H2 — assistant-message lifecycle contradiction | Blocks later chat/routing integration, not the connection registry |
| H4 — decision reason overwritten | Blocks approval-driven connection enablement, not owner-only create |

The implementation plan starts with the blocking fixes. It does not add a parallel
idempotency or versioning mechanism.

---

## 5. Non-claims

- No provider has been contacted by this package.
- No credential has been stored, read, revealed, or copied.
- No model specification is asserted as verified. The UI labels sample discovery results.
- No autonomous routing is operational.
- No merge, deploy, production change, paid API use, or model download is authorised.
- No secret value is present in source, tests, screenshots, local storage, or chat.

---

## 6. Review path

1. Read [`00_ARCHITECTURE.md`](00_ARCHITECTURE.md) and [`02_SECURITY_DESIGN.md`](02_SECURITY_DESIGN.md).
2. Inspect the representative UI at `/forge-app.html#connections`.
3. Review the phased plan and the owner decisions in
   [`06_REVIEW_CHECKLIST.md`](06_REVIEW_CHECKLIST.md).
4. Approve, reject, or narrow the scope before any backend phase starts.
