# AGENTS.md — Repository Knowledge

## Project

TEJAURA is a human-governed, modular AI operating system. The owner retains `L4`
authority; agents are capped at `L3`; sensitive actions require explicit owner
approval. No paid third-party AI APIs are allowed.

## Commands

- Install: `npm ci --legacy-peer-deps` (the existing Vite 8 / esbuild 0.25 peer graph requires the flag)
- Typecheck: `npx tsc --noEmit`
- Full tests: `npm test` (Node test runner via `tsx --test`; includes `agents/tests/*.test.ts`, `control-plane/tests/*.test.ts`, `execution/tests/*.test.ts`)
- Single test: `npx tsx --test path/to/file.test.ts`
- Build: `npm run build`
- Lint: `npm run lint`
- Browser tests (dev server): `npm run test:e2e`
- Browser tests (production build): `npm run build && npm run test:e2e:preview`
- All local checks: `npm run test:qa`
- Browser report: `npm run test:e2e:report`

Full tests take ~30s when Docker is available (128 tests). Container tests add ~6–22s each.
Browser tests use Playwright and Chromium on `127.0.0.1:4173`; install the browser once with
`npx playwright install chromium`.

## Layout

- `core/` — policy, approvals, audit, RBAC, identity, secrets
- `contracts/` — JSON Schemas and TypeScript contracts
- `intelligence/` — local model registry, runtime adapters, AirLLM worker protocol
- `execution/` — agent execution engine, sandbox policy, mock and container sandbox adapters
- `agents/` — Stage 4.6 department agents, delegation engine/store, sandbox executor, model worker
- `control-plane/` — SQLite store, orchestrator, Express API, management services
- `src/` — mobile-first React control plane UI
- `tests/e2e/` — Playwright interaction, responsive, and accessibility tests
- `workers/airllm/` — Python AirLLM worker

## Conventions

- TypeScript ESM with explicit `.ts` import extensions.
- Fail closed: unknown providers, missing approvals, invalid input, or audit failures must deny.
- Never add a paid API fallback. AirLLM is the primary local runtime.
- All owner-facing mutations require authenticated owner session plus `X-TEJAURA-CSRF: 1`.
- Use prepared SQL statements; migrations are additive and idempotent.
- Tests use real code paths. Avoid mocks except for external model workers/protocol fixtures.
- UI uses Tailwind classes and the dark slate/indigo palette in `src/components/`.

## Stage 4.6 Notes

- Real isolation: `execution/container-sandbox-adapter.ts` + `execution/container-runner.mjs`.
  Container runs non-root (host UID, or `10001` if the service is root), read-only rootfs,
  all caps dropped, `no-new-privileges`, `--network=none`, PID/memory/CPU limits.
- Docker access: `docker` if the service user is in the `docker` group, otherwise
  `TEJAURA_CONTAINER_COMMAND="sudo -n docker"` in controlled dev hosts. In the
  current workspace the service user is not in the `docker` group, so container
  tests use the `sudo -n docker` fallback.
- Engineering tasks accept owner-supplied `context.files` (max 50 files, within the
  64KB JSON body limit) and `context.test_command` from the allowlist. Empty test
  runs (`# tests 0`, `# pass 0`, `Ran 0 tests`) are rejected as insufficient evidence.
- Production rejects `mock_sandbox_v1` at app startup. Development defaults to mock.
- Delegation tasks persist in `delegation_*` SQLite tables. Approval records use
  `task_id = dtask_...`; `/api/approvals/:id/decide` routes them back to the engine.
- Agents cannot delegate to themselves, outside their allowlist, outside the target's
  action list, or inject privilege fields. Delegation dependency cycles are rejected.
- Content approval only marks a package `approved_for_manual_publish`; it never
  auto-publishes. Agent-generated approval requests are checked against the policy
  catalog, environment, required scope, and a per-agent approval action allowlist.

## Stage 4.6.1 Audit Notes

- Full audit report: `docs/STAGE4_6_1_INDEPENDENT_AUDIT.md`.
- Regression suites: `agents/tests/stage461-audit.test.ts` and
  `control-plane/tests/stage461-audit.test.ts`.
- Engineering completion now requires real `test_evidence` with `executed: true`
  and numeric `exit_code: 0`; non-mock adapters must report OS isolation.
- QA/security `verdict: 'fail'` is carried into consolidation as
  `completed_with_failures`, not a clean project.
- Cancellation re-evaluates dependents and consolidation; recovery does the same
  after restart.
- Approval-smuggling fields (`__approval_granted`, `approval_granted`,
  `allow_partial_dependencies`) are forbidden in agent/owner context.
- The deterministic CEO planner is authoritative. The AirLLM model worker is not
  on the delegation decision path.
- Known blockers: no real GPU inference test; Bun is not installed; the existing
  Vite 8 / esbuild peer graph requires `--legacy-peer-deps`; sandbox image tag is
  not digest-pinned; and there is no workspace disk quota.
- The ten department agents include a bounded `research` agent that uses only
  supplied sources and reports evidence gaps; it performs no external collection.
- UI entry point: `src/components/AIWorkforceView.tsx` under the `workforce` tab.

## Phase 2.3 QA Notes

- Report: `docs/tejaura-forge/PHASE_2_3_AUTOMATED_QA.md`.
- Browser tests live in `tests/e2e/`; `playwright.config.ts` starts Vite on port 4173.
- Use accessible roles, labels, and names in new tests. Avoid CSS-class selectors except for
  layout measurements.
- `@axe-core/playwright` scans run with WCAG 2.0/2.1/2.2 A and AA tags. They supplement, but do
  not replace, manual accessibility review.
- CI workflow: `.github/workflows/phase-2-3-qa.yml`. It runs typecheck, unit tests, production
  build, and the browser suite against the production preview.
- Browser tests are Chromium-only. Do not describe a green run as full WCAG conformance or
  cross-browser certification.

## Core-First Planning Notes

- The Phase 2.5 core-first document set lives in `docs/tejaura-forge/core/`.
- It is planning only. The six Phase 2.4 HIGH findings remain open until code and tests
  prove them.
- M1 is Phase 2.4 remediation and contract freeze. M2 is the intelligence and
  autonomous execution engine. The owner explicitly authorized M2 work; M1 still
  awaits formal owner approval.
- Current verified baseline (Phase 2.5A): `npx tsc --noEmit` passes; `npm test` = 130 tests,
  122 pass, 0 fail, 8 skipped when Docker is unavailable.
- Preserve the existing `/api` owner API. New core domains use `/api/v1`; do not create
  duplicate write paths for existing resources.

## Design Authority Notes

- The mandatory UI/UX direction lives in `docs/tejaura-forge/design/`. It is a core product
  requirement, not final styling.
- The design language is **Atelier Instrument**: warm paper, graphite ink, one ember signal,
  verdigris for verified evidence, editorial hierarchy, and instrument-like readouts.
- Review artifact: `docs/tejaura-forge/design/preview.html`. It is standalone and covers six
  screens, light/dark themes, and a mobile frame.
- Do not build department UI before the owner approves the direction, system, screens, and
  mobile composition.
- Do not replace the direction with a generic chat template, a metric-card grid, gradients,
  glassmorphism, or an imitation of another product’s interface.
- Automated accessibility evidence is in
  `docs/tejaura-forge/design/03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md`; it is not a manual
  certification. Keep the 390px no-overflow check and axe pass when the artifact changes.

## Phase 2.5A Visual Construction Notes

- Two new entries are served by Vite: `/forge.html` is the construction workbench and
  `/forge-app.html` is the running six-primary-screen prototype plus the AI Connections sample workspace. Sources live in `src/forge/`.
- The workbench shows Stage A–D, current activity, relevant files, design decisions, quality
  checks, all six open H1–H6 findings, and a live iframe of the app.
- The app uses local sample data only. `contracts/tests/phase-2-5a-ui-boundary.test.ts` rejects
  backend and streaming API usage in `src/forge`.
- `tests/e2e/forge.spec.ts` covers route headings, one `h1`, no overflow, command palette,
  evidence and approvals sheets, theme switching, mobile context, and axe WCAG 2.2 AA.
- Full browser suite: 91 Playwright tests pass. `npm run build` emits both forge entries.
- Do not rewrite the Stage 4.6 application, change auth or production paths, deploy, merge,
  use paid APIs, or download model weights for this phase.
- Report: `docs/tejaura-forge/PHASE_2_5A_VISUAL_CONSTRUCTION.md`.

## AI Connections Prototype Notes

- `#connections` is a secondary workspace in `src/forge/`: provider-independent connections,
  model registry, Secret Vault references, and a routing preview. It is reachable from the
  rail, Settings, the command palette, and the hash route.
- Styles live in `src/forge/connections.css` and are imported by `ConnectionsScreen.tsx`.
  Keep them out of `forge.css`; the Vite entry resolves the screen-level import.
- The UI is sample data only. It makes no provider request, stores no credential, and does
  not read browser storage.
- `contracts/tests/phase-2-5a-ui-boundary.test.ts` scans `src/forge` for `/api/`, `fetch`,
  and streaming patterns. Documentation URLs in sample data must avoid a literal `/api/`
  path segment.
- Four tabs: Connections, Model registry, Secret Vault, Routing preview. The add-connection
  sheet is a sample flow with a focus trap, Escape close, and focus restore.
- Playwright coverage is in `tests/e2e/forge.spec.ts`; the full browser suite is 91 tests.

## Verification Checklist

1. `npx tsc --noEmit`
2. `npm test`
3. `npm run build`
4. `npm run test:e2e:preview` for the prototype UI
5. If Docker is available, confirm `execution/tests/stage46-sandbox.test.ts` and
   `execution/tests/stage46-executor-integration.test.ts` actually ran (not skipped).


## Product Operations Prototype Notes

- `#operations` is a primary workspace in `src/forge/` with three tabs: Central Operations,
  Product Operations, and Team Workspace. It is reachable from the rail, the mobile bar, and
  the hash route.
- Sample data lives in `src/forge/operations-data.ts`; styles in
  `src/forge/operations.css`, imported by `OperationsScreen.tsx`.
- The UI is sample data only. It makes no monitoring, scheduling, deployment, provider, or
  credential request. Every product, team, task, schedule, incident, and report is labelled
  as sample.
- Health states include `unknown` and `not-connected`. Do not collapse them into `healthy`.
- Product/team isolation, owner gates, and the no-self-approval rule are described in
  `docs/tejaura-forge/product-operations/04_PERMISSIONS_AND_OWNER_AUTHORITY.md`.
- The package does not implement the registry, scheduler, incident routes, or migrations.
  Phase PO-1 may start only after the owner review in
  `docs/tejaura-forge/product-operations/09_REVIEW_CHECKLIST.md`.
- Forge Playwright coverage is in `tests/e2e/forge.spec.ts`; the forge suite now includes
  `#operations` route, tab switching, mobile overflow, and axe checks.
- Product Operations package commit: `6ece9a2` on `control-panel-prototype`. PR #5 is open
  and unmerged; pushing the branch updated it. Full browser suite: 91/91 pass.

## M2 — Intelligence and Autonomous Execution Engine Notes

- Report: `docs/M2_INTELLIGENCE_ENGINE_REPORT.md`.
- API contracts: `docs/M2_API_CONTRACTS.md`.
- Core files: `control-plane/missions/*`, `control-plane/context/*`,
  `intelligence/providers/m2/*`, `control-plane/server/m2-routes.ts`.
- The Mission Compiler is deterministic and host-controlled. It emits steps,
  tools, permissions, dependencies, parallel groups, acceptance criteria,
  approval checkpoints, priority, deadline, and a zero-cost budget.
- Owner-supplied `workspace_files` (max 20, 200KB each) and an allowlisted
  `test_command` are carried into the engineering delegation envelope. Paths must
  be safe relative paths.
- Mission plan budget is fixed: `max_cost_usd: 0`, `paid_api_allowed: false`.
  Paid third-party AI APIs remain rejected at provider registration.
- `GET /api/missions/:id/events/stream` is a real SSE stream of persisted mission
  snapshots and events. It is not token streaming. It closes on terminal status.
- The runtime is a server-side tick loop. It survives browser closure but not a
  server process crash; missions, events and checkpoints persist and are
  reconciled after restart.
- Context retrieval is lexical scoring, not vector search. Research uses supplied
  sources only. There is no autonomous web collection.
- Recovery retries the same task within its retry limit. There is no automatic
  reassignment to another agent; the owner can compile a corrected mission.
- Mission priority is enforced in the delegation queue (migration 9 adds
  `priority` and `deadline_at`). The queue claims higher priority first and uses
  deadline as a tie-breaker. Deadlines do not preempt running work.
- Verification baseline: `npx tsc --noEmit` passes; `npm test` = 166 tests, 166
  pass, 0 fail, 0 skipped with Docker available; `npm run build` passes.
- Benchmark: `npm run bench:m2` (30 research missions) measured ~1.2ms average
  compile, ~9.8 missions/second on the deterministic host path.
- QA now records independent domain findings for engineering test evidence,
  security verdicts, content deliverables, research evidence gaps/unauthorized
  collection, design specification/accessibility, and acceptance criteria.
- M2 adds no UI. The APIs and SSE contract are ready for future UI work.

## Continuous Operations Architecture Notes

- New design package: `docs/tejaura-forge/continuous-operations/`. It is design-only and
  adds no runtime, migration, route, connector, publishing path, or self-improvement engine.
- Core facts at `3c7c253`: `STAGE3_MIGRATIONS` contained versions 1–4 only. M1 now applies
  migrations 5–7 (conversations/idempotency/approval versioning) and the working tree also
  contains migration 8 (M2 mission engine). H1–H6 are implemented and awaiting owner review.
- The delegation queue is manually triggered by `POST /api/stage46/queue/process`; it is not
  continuously scheduled. `server.ts` starts only the orchestrator worker loop in the API
  process.
- `ModelLifecycleManager` limits are in memory per process. Continuous operations requires
  durable cross-process resource leases before running multiple worker processes.
- Migration order is fixed in the design: core 5–10, Product Operations 11–14 (renumbered
  from 8–11), Continuous Operations 15–20. Do not reuse a migration number.
- Background work does not continue when the host/runtime is stopped. Persistent execution
  requires an always-on host, persistent volume, process supervisor, separate worker,
  durable scheduler, backups, and a watchdog.
- New governance actions are proposals only. Reuse the existing policy catalog, approval
  service, audit logger, Secret Vault, model registry, and product operations registry.
- The self-improvement engine must separate proposer, implementer, evaluator, QA, security,
  and approver. No agent may approve or apply its own sensitive change.
- Before implementation, read
  `docs/tejaura-forge/continuous-operations/11_LIMITATIONS_AND_REVIEW_CHECKLIST.md`.

## Forge UI Restructure Notes

- Primary workspace rail: **Chats → Projects → Schedules → Modules → Settings**. Chats and
  Projects are the two emphasized owner areas. Legacy `Work`, `Research`, `Agents`,
  `Ops`, and `AI Connections` remain reachable from the command palette (`More`).
- Design Studio is project-scoped, not a primary rail item. Open it from a project's
  **Build & preview** tab; it includes a **Back to project** action and live implementation
  progress. The project Work tab contains a scoped local chat.
- New Forge screens live in `src/forge/screens/`: `ChatsScreen`, `ProjectsScreen`,
  `ProjectScreen`, `StudioScreen`, `ModuleCenterScreen`, `SchedulingScreen`.
- Shared redesign model: `src/forge/redesign-data.ts`; design presets:
  `src/forge/design-presets.ts`; live preview component:
  `src/forge/components/DesignPreview.tsx`; styles: `src/forge/redesign.css`.
- The Forge prototype is local-state only. Project creation, schedules, module lifecycle,
  agent controls, chat, and design edits are local. Do not claim a model, agent, scheduler,
  package install, approval, or backend mutation happened unless the code path proves it.
- Review artifacts: `public/ui-review/index.html` gallery plus desktop/mobile PNGs.
- `tests/e2e/forge.spec.ts` covers the five primary routes, project creation, project chat,
  Studio return, schedule category filtering, installed agents, mobile overflow, and axe
  WCAG 2.2 AA scans. Run `npm run build && npm run test:e2e:preview`.

## Foundation Phase A Audit Notes

- Phase A audit: `docs/tejaura-forge/foundation/PHASE_A_ARCHITECTURE_AND_DEPENDENCY_MAP.md`.
- Phase A owner review page: `public/foundation-review/index.html`; screenshots in the same directory.
- Audited baseline: `control-panel-prototype` at `bd35587`; PR #5 open/unmerged; GitHub API
  remains `401 Bad credentials`, so PR state is not re-read live.
- M1 verification: 161 unit/integration/API/Docker tests pass, 0 skipped (Docker daemon
  available), typecheck and production build pass, and 107 Playwright tests pass. Docker
  isolation tests were not skipped in this environment.
- M1 migrations 5–7 add conversations/messages, idempotency keys/artifacts, and approval
  subject/version metadata. Managed agents, models, projects, and workers carry a monotonic
  `version`; approvals carry `subject_type`, `subject_id`, `decision_reason`, and `version`.
- H1/H2/H6 conversation backend is implemented under `control-plane/conversations/` with
  SQLite persistence and owner-scoped APIs. H3/H4/H5 versioning, idempotency, and persisted
  SSE replay are implemented and covered by M1 tests.
- Owner Conversations UI: `src/components/ConversationsView.tsx` (list/create/send/stream/stop,
  pending-stream reattach), wired into `src/App.tsx`. Project, agent, model, and approval
  mutations send `If-Match` version headers from the UI.
- M1 tests: `control-plane/tests/m1-migrations.test.ts`,
  `control-plane/tests/m1-conversations.test.ts`,
  `control-plane/tests/m1-conversation-api.test.ts`,
  `core/tests/m1-approval-versioning.test.ts`.
- Existing runtime is partial: SQLite orchestrator, leases, retries, schedules, delegation
  DAG, and watchdog exist; durable outbox, checkpoints, separate worker service, cross-process
  resource leases, emergency stop, and budget authority do not.
- `cross-spawn` was updated from 7.0.6 to 7.1.2 via `argon2 -> cross-env`. `npm audit` and
  `npm audit --omit=dev` report 0 vulnerabilities. `package-lock.json` is the authoritative
  lockfile (CI, README, and scripts use npm); the stale `bun.lock` was removed in M1.
- Phase B entry requires owner acceptance of the Phase A map, H1–H6 sequencing, runtime
  topology, package manager, and stop/budget scope. Do not start Phase B code before that.

## M2 Intelligence & Autonomous Execution Notes

- Mission subsystem: `control-plane/missions/` (`mission-types`, `mission-store`,
  `sqlite-mission-store`, `mission-compiler`, `ceo-orchestrator`, `mission-runtime`).
  Context subsystem: `control-plane/context/`. Provider intelligence:
  `intelligence/providers/m2/`.
- The owner supplies WHAT. `MissionCompiler` deterministically derives mission type,
  capabilities, dependencies, parallel groups, selected tools, permissions, approval
  checkpoints, context snapshot, clarification questions, delegation requests, and an
  optional recurring schedule. Ambiguous or sub-20-character instructions return
  `needs_clarification`; corrections create a linked child mission.
- Execution is owner-started through `POST /api/missions/:id/start` or schedule
  auto-start. `MissionRuntime` runs the delegation queue, reconciles active missions,
  and triggers due schedules. Pause/resume stops and restarts the existing orchestrator
  worker loop. Mission state is durable in SQLite migration 8.
- Mission APIs: compile, trigger (event idempotency), list/detail/events/metrics,
  start/correct/cancel, schedules and toggle, plus `/api/runtime/{status,pause,resume,tick}`.
  Context APIs support owner writes, validated updates, project-scoped retrieval, and
  reject secret-like content. Tool and provider APIs expose tool verification and
  owner-controlled provider registration, health, verification, routing, and invocation.
- Context is project-isolated. Non-owner writes require an explicit `project_id`;
  restricted context is owner-only; secret-like content is rejected on create and update.
  Context retrieval excludes restricted entries unless the caller is the authenticated
  owner and explicitly requests them.
- Provider selection is local-first. Paid third-party API hosts are rejected. External
  providers must be owner-registered, pass health/capability verification, and remote
  invocation requires an approved policy decision. Local failures fall back to other
  eligible local models, then expose an approval-gated external option instead of using
  a paid fallback. Model output remains untrusted data.
- The runtime is an in-process interval in the API server. It is not a durable external
  worker: if the host stops, ticks stop. Multiple worker processes need a durable lease
  design before deployment.
- M2 regression tests: `control-plane/tests/m2-mission-engine.test.ts`,
  `control-plane/tests/m2-mission-api.test.ts`, and
  `intelligence/tests/m2-provider-intelligence.test.ts`. Current full suite: 161 tests,
  161 pass, 0 fail, 0 skipped. M2 code remains pre-existing working-tree work and is not
  authorized by M1 completion.
