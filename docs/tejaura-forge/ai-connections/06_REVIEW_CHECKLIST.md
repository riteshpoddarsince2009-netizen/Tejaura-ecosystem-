# AI Connections — Owner Review Checklist

**Status:** Awaiting owner decision. No backend implementation may start from this package
alone.

---

## 1. Architecture decisions

- [ ] Approve the five-entity model: connection, secret reference, discovered model,
      owner-provided metadata, routing assignment.
- [ ] Approve provider-independent profiles and adapters.
- [ ] Approve the initial profiles: Groq, Google Gemini, OpenAI-compatible, local,
      custom.
- [ ] Approve “unknown stays unknown”; no inferred model specifications.
- [ ] Approve the routing interface as a preview only.
- [ ] Approve multiple connections per provider, including multiple keys/accounts.

## 2. Security decisions

- [ ] Approve owner-only connection creation, validation, and probe.
- [ ] Approve `model:invoke:remote` as a separate permission from registry write.
- [ ] Approve no reveal endpoint.
- [ ] Approve no secret in browser storage, source, logs, audit, screenshots, or chat.
- [ ] Approve server-side secret resolution for provider calls.
- [ ] Approve soft-delete for connections and secrets.
- [ ] Approve audit-failure fail-closed behavior.
- [ ] Approve the SSRF policy for custom and local endpoints.
- [ ] Approve the response-probe cost warning and explicit confirmation.
- [ ] Approve the deployment requirement to disable reverse-proxy body logging for
      connection and vault routes.

## 3. Phase gates

- [ ] H3 is closed with code and tests before any versioned connection route.
- [ ] H5 is closed before the production UI uses `If-Match` or `Idempotency-Key`.
- [ ] H6 is closed and Migration 6 is assigned before any idempotent connection route.
- [ ] H1 and H2 remain out of scope for the connection registry and block later chat
      routing.
- [ ] H4 remains out of scope until approval-driven connection enablement is proposed.
- [ ] AC0 passes before AC1 starts.
- [ ] AC1 passes its secret-exposure tests before AC2.
- [ ] AC3 live-provider validation is owner-run, not simulated in CI.

## 4. UI decisions

- [ ] Approve the AI Connections workspace as a dedicated section.
- [ ] Approve the four views: Connections, Model registry, Secret Vault, and Routing preview.
- [ ] Approve the add-connection flow and optional metadata grouping.
- [ ] Approve “Needs validation” instead of “Connected” before real evidence.
- [ ] Approve provenance badges: Discovered, Owner-provided, Unknown, Verified.
- [ ] Approve “Preview only” for routing.
- [ ] Approve the mobile composition and 390px target.
- [ ] Approve the representative UI before wiring the real API.

## 5. Evidence to review

- [ ] Architecture: [`00_ARCHITECTURE.md`](00_ARCHITECTURE.md)
- [ ] Plan: [`01_IMPLEMENTATION_PLAN.md`](01_IMPLEMENTATION_PLAN.md)
- [ ] Security: [`02_SECURITY_DESIGN.md`](02_SECURITY_DESIGN.md)
- [ ] Data and API: [`03_DATA_MODEL_AND_API.md`](03_DATA_MODEL_AND_API.md)
- [ ] UI: [`04_UI_SPEC.md`](04_UI_SPEC.md)
- [ ] Providers: [`05_PROVIDER_NOTES.md`](05_PROVIDER_NOTES.md)
- [ ] Live prototype: `/forge-app.html#connections`
- [ ] Screenshots: [`screenshots/`](screenshots/)

## 6. Questions for the owner

1. Should connection creation require a second owner approval, or is owner-only sufficient
   for the first release?
2. Should the response probe be allowed in the first release, or deferred until after the
   connection and registry foundation?
3. Should `operator_readonly` see connection metadata, or only the owner?
4. Should a deleted connection delete its vault secret automatically, or require a separate
   action?
5. Should custom providers be allowed before an adapter exists, or only stored as drafts?
6. Should local/self-hosted endpoints allow private network ranges by default, or require an
   explicit owner allowlist?
7. Which task classes should the first routing preview support?
8. Is the proposed rate-limit budget acceptable for Groq/Gemini free tiers?

## 7. Approval record

| Decision | Owner | Date | Notes |
|---|---|---|---|
| Architecture approved | | | |
| Security approved | | | |
| UI direction approved | | | |
| AC0 authorised | | | |
| AC1 authorised | | | |
| AC2 authorised | | | |
| AC3 authorised | | | |

No row is pre-filled. Approval is not implied by this document.
