# TEJAURA — M1 Remediation and Verification Report

**Date:** 2026-11-22
**Branch:** `control-panel-prototype`
**Status:** Implementation complete; owner review pending. M2 is not authorized.
**Scope:** H1–H6, conversation persistence foundation, dependency/lockfile remediation,
runtime reliability audit, Docker isolation verification, and the M2 capability roadmap.

---

## 1. Executive summary

M1 closes the six Phase 2.4 HIGH findings in code and tests:

- `GET /api/v1/messages/:id/stream` attaches to an existing generation job and never starts
  inference. A pending assistant row with no job returns `409 MESSAGE_NOT_STREAMING`.
- The assistant-message lifecycle is one conditional state machine: `pending` → `streaming`
  → exactly one of `complete`, `failed`, or `stopped`.
- Approval and managed-resource `version`, `subject_type`, `subject_id`, and
  `decision_reason` are persisted and exposed through SQLite, contracts, API, and UI.
- The browser client sends `Idempotency-Key`, `If-Match`, and CSRF headers and exposes
  `ETag` and replay metadata.
- Migration 6 is explicitly assigned to M2 conversation persistence, with Migrations 5 and 6
  applied before any idempotent write route.
- The `cross-spawn` advisory is fixed (`7.0.6` → `7.1.2`); `npm audit` reports zero
  vulnerabilities. `package-lock.json` is the authoritative lockfile and the stale
  `bun.lock` was removed.
- Docker is available in this environment. The real isolation tests ran and passed; they
  were not skipped.

The owner must still review this report and explicitly approve M1 before M2 starts.

---

## 2. H1–H6 before and after

| Finding | Before | After | Evidence |
|---|---|---|---|
| H1 — GET stream starts inference | The architecture started inference on `GET /messages/:id/stream`; a replay could duplicate generation. | `POST` creates the user message, pending assistant row, and job in one transaction. `GET` only attaches/replays. A pending row without a job returns `409 MESSAGE_NOT_STREAMING`. | `control-plane/conversations/conversation-service.ts` (`getStreamSnapshot`), `control-plane/server/create-control-plane-app.ts` stream route, `control-plane/tests/m1-conversations.test.ts` (zero router calls on two attaches, `409 MESSAGE_NOT_STREAMING` with no job), `m1-conversation-api.test.ts` (SSE). |
| H2 — contradictory message lifecycle | Documentation mixed “persist only after terminal” with a pending assistant placeholder and a stream URL. | The placeholder is committed before `202`; terminal writes use `WHERE status IN ('pending','streaming')`; recovery only finalizes `queued`/`running` jobs; a second worker cannot finalize twice. | `updateConversationMessage`/`updateGenerationJob` expected-status guards; `m1-conversations.test.ts` one-terminal-transition and interrupted-generation tests. |
| H3 — version and subject not wired | Migration 7 columns existed only in design; records and SQL did not carry them. | Approvals carry `subject_type`, `subject_id`, `version`, `decision_reason`; projects/agents/models/workers carry monotonic `version`; API exposes ETags and rejects stale `If-Match` with `409`. | `contracts/types/approval.ts`, `core/approvals/*`, `control-plane/db/sqlite-store.ts`, `management-service.ts`, `m1-migrations.test.ts`, `m1-approval-versioning.test.ts`, `m1-conversation-api.test.ts`. |
| H4 — decision reason overwritten | `decideApproval` overwrote `reason` with the decision reason; SQLite wrote one reason. | `reason` remains the request rationale; `decision_reason` stores the owner decision; both survive reload; the audit event records the decision reason and `request_reason_preserved: true`. | `core/approvals/approval-service.ts`, `sqlite-store.ts` approval upsert/hydration, SQLite reload test, approval history UI. |
| H5 — no client transport | `src/api/client.ts` accepted only method/body and discarded headers. | `apiRequestWithMeta` sends CSRF, `Idempotency-Key`, and `If-Match`; returns `ETag`, status, and replay metadata; `ApiError` preserves code, message, approval ID, MFA, and `retryable`. | `src/api/client.ts`, `contracts/tests/m1-client-transport.test.ts` (2/2 pass). |
| H6 — Migration 6 unassigned | Phase 2.5 listed only Migration 5; Phase 2.6 listed no migration; no phase applied Migration 6. | Phase 2.5 applies Migrations 5 and 6; Phase 2.6 consumes them and adds no migration; rollback keeps additive tables. | `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md` §2.3/§5, `PHASE_2_4_API_CONTRACTS.md` §7, `m1-migrations.test.ts` (versions 1–8 in order). |

Medium findings:

- **M8 plaintext at rest:** explicit gate added. Prototype sample content only until
  encrypted storage or a recorded owner-accepted risk decision. Current SQLite remains
  plaintext.
- **M9 delegation model path:** corrected. `tryModelJson` is an unused helper; deterministic
  handlers do not call `preferred_model_ids[0]`.
- **M10 PR #5 metadata:** not changed. GitHub API authentication returned `401 Bad
  credentials`. All PR refs were fetched (`origin/pr/1`–`origin/pr/5`); PR #5 head remains
  `bd35587` and the local branch is based on it. This remains an owner/reviewer action.
- **L1 idempotency response handling:** atomic reservation, in-progress `409`, safe replay
  parsing, corrupt-record `500`, and reservation rollback on failed effects.

---

## 3. Actual test report

All commands were run in this workspace on 2026-11-22.

| Check | Command | Result |
|---|---|---|
| TypeScript typecheck | `npx tsc --noEmit` | Pass, no errors |
| Full unit/integration/API/Docker suite | `npm test` | **161 tests, 161 pass, 0 fail, 0 skipped** |
| Migration suite | `npx tsx --test control-plane/tests/m1-migrations.test.ts` | 3/3 pass |
| Conversation store suite | `npx tsx --test control-plane/tests/m1-conversations.test.ts` | 7/7 pass |
| Conversation HTTP suite | `npx tsx --test control-plane/tests/m1-conversation-api.test.ts` | 2/2 pass |
| Client transport contract | `npx tsx --test contracts/tests/m1-client-transport.test.ts` | 2/2 pass |
| Approval versioning | `npx tsx --test core/tests/m1-approval-versioning.test.ts` | 3/3 pass |
| Production build | `npm run build` | Pass; 1,722 modules transformed |
| Browser E2E | `npm run test:e2e:preview` | **107 passed (58.0s final run)** |
| Python worker | `python workers/airllm/test_worker.py` | 2 tests, OK |
| Dependency audit | `npm audit` / `npm audit --omit=dev` | 0 vulnerabilities |
| Lockfile reproducibility | `npm ci --dry-run` | Up to date |
| Docker isolation | Included in `npm test` | 6 isolation + 2 executor integration tests passed |

Environment notes:

- The first E2E run failed because Playwright Chromium was not installed. It was installed
  with `npx playwright install chromium`, then the suite passed. The first failure was an
  environment setup failure, not a product regression.
- `pytest` is not installed in this Python environment; the AirLLM worker uses its built-in
  `unittest` runner and passed.
- No tests were skipped in the final full suite. Docker was available and the isolation
  tests ran against `node:22-alpine`.

---

## 4. Security report

### Cross-spawn advisory

Dependency path:

```text
tejaura-core
└── argon2@0.45.2
    └── cross-env@10.1.0
        └── cross-spawn@7.0.6  -> 7.1.2
```

`cross-spawn` was updated to `7.1.2` in `package-lock.json`. The advisory is resolved for
both the full and production dependency trees. `npm audit` reports:

```text
info 0, low 0, moderate 0, high 0, critical 0, total 0
```

### Lockfile strategy

- `package-lock.json` is authoritative. CI, README, and npm scripts use npm.
- `bun.lock` was stale and Bun is not installed. It was removed after confirming no script
  or CI path uses Bun.
- `npm ci --dry-run` succeeds against the lockfile.
- Install scripts for `argon2` and `esbuild` are blocked by the environment's allowScripts
  policy; the existing native modules are already present and the suite passes. CI must
  explicitly approve those install scripts if it performs a clean install.

### Security boundaries preserved

- No paid third-party AI API is used.
- Conversation routes require owner auth and CSRF on mutations.
- Conversation content is owner-scoped; another owner gets `404`.
- Approval decisions require the designated owner, a non-self reviewer, a pending record,
  a matching version, and audit success before persistence.
- The Docker sandbox remains non-root, capability-dropped, network-disabled, and read-only
  for the root filesystem.
- Plaintext-at-rest remains an explicit, documented gate (M8), not a hidden claim.

---

## 5. Database migration report

Current migration order in the working tree:

| Version | Name | Rollout |
|---|---|---|
| 1–4 | Stage 3/4.6 foundation | Existing |
| 5 | `005_m1_conversations_and_messages` | M2 conversation persistence |
| 6 | `006_m1_idempotency_and_artifacts` | M2, before any idempotent write route |
| 7 | `007_m1_approval_subjects_and_versions` | M1 |
| 8 | `008_m2_intelligence_and_execution` | Pre-existing M2 working tree; not authorized by M1 |

Migration tests verify:

- Fresh database applies 1–8 in order.
- Existing database reopens without reapplying migrations.
- `conversations`, `messages`, `conversation_generation_jobs`, `message_stream_events`,
  `api_idempotency_keys`, `artifacts`, and `message_attachments` exist.
- Approval columns `subject_type`, `subject_id`, `decision_reason`, `version` exist.
- `managed_agents`, `managed_models`, `managed_projects`, `managed_workers` expose `version`.
- Managed project updates increment the version.

Rollback:

- Migrations 5–7 are additive. A rollback disables the new routes and leaves the tables.
- Do not drop tables in a rollback.
- Do not delete audit records.
- Migration 6 must exist before an `Idempotency-Key` route is enabled.

Existing database safety:

- `ALTER TABLE ... ADD COLUMN` is used for Migration 7; SQLite applies it without rewriting
  existing rows.
- Migration 7 backfills approval subjects from the legacy `task_id` prefix.
- The migration runner records each version and skips already-applied versions.

---

## 6. Conversation backend verification

| Requirement | Verification |
|---|---|
| Persistent conversations | SQLite `conversations` table; store/restart test in `m1-conversations.test.ts`. |
| Ownership and isolation | Every read/write is scoped by `owner_id`; cross-owner access returns `404`. |
| User/assistant lifecycle | `pending`, `streaming`, `complete`, `failed`, `stopped`; conditional terminal updates. |
| Message ordering | `created_at ASC, message_id ASC` index and list query. |
| Project association | `conversations.project_id` stored and returned; project filter supported. |
| History retrieval | `GET /api/v1/conversations/:id/messages` with cursor/limit; UI reloads after stream end. |
| Streaming from existing execution | `GET /api/v1/messages/:id/stream` attaches to the persisted job; `Last-Event-ID`/`after` replay. |
| Error and cancellation | `message.error`, `message.stopped`, `GENERATION_INTERRUPTED` recovery, stop endpoint. |
| Authorization and audit | Owner auth, CSRF on mutations, audit events for create/message/stop/failure. |
| Real UI, not fake chat | `src/components/ConversationsView.tsx` calls `controlPlaneApi` list/create/message/stream/stop. The Forge sample prototype remains local-state and is not claimed as real chat. |

---

## 7. Runtime reliability audit

Existing:

- SQLite task/job persistence, retry limits, leases, schedules, delegation DAG, watchdog.
- Interrupted execution recovery for idempotent jobs.
- Cancellation and emergency stop hooks for running sandbox jobs.
- Audit events for execution start, success, failure, denial, and cancellation.

Missing or partial:

- Durable outbox with an independent dispatcher.
- Per-task checkpoints and resumable work units.
- Cross-process resource leases (current lifecycle limits are in-process).
- Separate worker service; the runtime currently ticks inside the API process.
- Budget authority and hard cost/resource ceilings.
- Emergency stop across all processes and external effects.
- Full background execution after the host stops.

These are M2+ requirements. M1 does not claim them as complete.

---

## 8. Docker and isolation verification

Docker Engine 29.10.0 was available. `node:22-alpine` was pulled. The real tests verified:

- Non-root execution.
- Read-only root filesystem.
- Network disabled.
- Capabilities dropped.
- Allowlisted `node --test` execution with real evidence.
- Timeout handling with no container left behind.
- Cancellation with no container left behind.
- Path traversal, arbitrary shell, and unconfigured egress fail closed.

The final `npm test` run reported 0 skipped. The earlier 8 skipped Docker tests were an
environment limitation, not a product result; they were re-run here.

---

## 9. M2 capability roadmap

The complete 22-category roadmap is
[`docs/tejaura-forge/core/11_M2_CAPABILITY_ACQUISITION_ROADMAP.md`](tejaura-forge/core/11_M2_CAPABILITY_ACQUISITION_ROADMAP.md).

It covers CEO/strategy, opportunity intelligence, market research, product management,
software engineering, frontend/backend, UI/UX, graphic design, advertising, video, QA,
security, SEO, content, social, email, support, analytics, DevOps, automation, maintenance,
and documentation. Each category records candidate OSS agents/tools, official source,
license, dependencies, hardware, install complexity, security concerns, permissions,
integration, compatibility, and necessity.

Recommended M2 order:

1. QA/testing, security scanning, maintenance, documentation/retrieval.
2. Software engineering worker behind the existing sandbox adapter.
3. Content, analytics, support, email with draft-only defaults.
4. Research, SEO, social, automation, DevOps, product management.
5. Creative/GPU and strategy last.

No candidate is installed or executed in M1.

---

## 10. Changed files

Core M1 changes:

- `contracts/types/approval.ts`, `contracts/schemas/approval.schema.json`
- `contracts/tests/m1-client-transport.test.ts`
- `core/approvals/approval-types.ts`, `approval-service.ts`
- `core/tests/m1-approval-versioning.test.ts`
- `control-plane/conversations/conversation-store.ts`,
  `sqlite-conversation-store.ts`, `conversation-service.ts`
- `control-plane/server/create-control-plane-app.ts`
- `control-plane/db/migrations.ts`, `sqlite-store.ts`, `store-types.ts`
- `control-plane/management/management-service.ts`
- `control-plane/tests/m1-migrations.test.ts`, `m1-conversations.test.ts`,
  `m1-conversation-api.test.ts`
- `src/api/client.ts`, `src/types/controlPlane.ts`
- `src/components/ConversationsView.tsx`, `ApprovalInboxView.tsx`,
  `ProjectsManagementView.tsx`, `AgentsManagementView.tsx`, `ModelsRuntimesView.tsx`
- `package-lock.json`; deleted `bun.lock`
- `AGENTS.md`
- `docs/tejaura-forge/PHASE_2_4_API_CONTRACTS.md`,
  `PHASE_2_4_BACKEND_INTEGRATION_ARCHITECTURE.md`,
  `PHASE_2_4_DATA_MODEL_AND_ROLLOUT.md`, `PHASE_2_4_SECURITY_DESIGN.md`
- `docs/tejaura-forge/core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`,
  `11_M2_CAPABILITY_ACQUISITION_ROADMAP.md`, `README.md`
- `docs/M1_REMEDIATION_REPORT.md`

Pre-existing M2 working-tree files (not authorized by this report):

- `control-plane/missions/`, `control-plane/context/`,
  `control-plane/server/m2-routes.ts`, `intelligence/providers/m2/`,
  `control-plane/tests/m2-*`, and related wiring.

Commit references: **none created in this session.** No commit, push, PR update, merge, or
deployment was performed. The evidence is the working tree and the test logs. This avoids
mixing the pre-existing M2 working tree into an M1 commit.

---

## 11. Remaining gaps and owner decisions

1. **M10 PR #5 metadata:** GitHub API auth returned 401. PR refs 1–5 were fetched; PR #5
   head is still `bd35587`. The owner or a credentialed reviewer must update the PR
   title/body and confirm CI on the current head.
2. **M8 plaintext at rest:** the owner must either accept the prototype risk or authorize
   encrypted conversation/message storage before real business content is used.
3. **M2 authorization:** M1 is not approved yet. Do not start M2 implementation, install
   agents, download models, or connect external accounts.
4. **Runtime:** outbox, checkpoints, cross-process leases, budgets, and a separate worker
   remain M2+ work.
5. **Clean-install scripts:** CI must approve the `argon2`/`esbuild` install scripts if it
   performs a clean install; the current environment blocks them.
6. **Preview URL:** a local preview is running on port 12000 with a fresh temporary state
   directory (`/tmp/tejaura-m1-preview`), so it does not touch production data:
   `https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/`. It currently shows the
   one-time owner setup screen; no owner account was created during verification. E2E used
   the ephemeral `http://127.0.0.1:4173` preview server.

---

## 12. Recommended owner decision

Approve M1 only after reviewing:

- The H1–H6 evidence in
  `docs/tejaura-forge/core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`.
- The 161-test, 107-E2E, typecheck, build, audit, and Docker results above.
- The M8 plaintext-at-rest decision.
- The M2 roadmap and the proposed first wave.

If approved, M2 should start with verification and security tooling, not with mass agent
installation. If any item is rejected, return it to M1 with the exact acceptance criterion
that failed.
