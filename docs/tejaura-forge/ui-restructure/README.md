# TEJAURA UI Restructuring — Phase 1

Status: **working local prototype, stopped for owner visual review**.
No merge, deployment, production data change, credential use, or backend integration was performed.

## Live preview

- Prototype: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/forge-app.html#chats>
- Visual review gallery: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/ui-review/index.html>
- Projects: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/forge-app.html#projects>
- AI ATLAS workspace: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/forge-app.html#project>
- Design Studio: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/forge-app.html#studio>
- Schedules & Operations: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/forge-app.html#scheduling>
- Modules & Agents: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/forge-app.html#modules>
- Settings & Connections: <https://work-1-yoachsjkrbjaizdj.prod-runtime.all-hands.dev/forge-app.html#settings>

The same routes are responsive down to 320px. Desktop captures use 1440×1000; mobile captures use 390×844.

## Completed screens

1. **Chats** (`#chats`) — primary owner entry point, conversation history, project context, local plan response, composer, capability readiness.
2. **Projects** (`#projects`) — searchable portfolio, kind filters, local project creation dialog, representative AI ATLAS and TEJAURA Website projects.
3. **Project workspace** (`#project`) — live website preview, current focus, project pulse, tasks, recurring work, incidents, team, files, releases, SEO, support, integrations, permissions, activity, project-scoped chat, and progressive tabs.
4. **Design Studio** (`#studio`) — project-scoped visual construction, real rendered preview, desktop/mobile viewport, inspector controls, natural-language edits, version restore, implementation progress, and **Back to project**.
5. **Schedules & Operations** (`#scheduling`) — recurring work, publishing, maintenance, SEO, email, support, product updates, and growth; project/category/status filters; run history; approval and error states; local draft creation.
6. **Modules & Agents** (`#modules`) — discovery, module detail, permissions, compatibility, integrity, dependencies, download/install/test/enable/disable/update/uninstall states, installed-agent roster, authority and current assignment.
7. **Settings & Connections** (`#settings`) — appearance, owner authority, security boundary, AI connection summary, provider/model/vault entry point, and review gate.
8. **Legacy compatibility screens** — Work, Research, Agent Control, Operations Control, and AI Connections remain reachable from the command palette (`More`), not the primary rail.

## Prototype-only features

- Project creation writes a local draft only. It does not create a backend project, repository, domain, deployment, or audit record.
- Chats, project chat, and Design Studio natural-language edits use deterministic local responses. No model or AI generation service is called.
- Schedule drafting, approval state, run history, and errors are local sample data. No scheduler runs.
- Module download/install/test/enable/disable/update/uninstall changes a local inventory only. No package is fetched or executed.
- Agent pause, authority review, and task actions show local notices only.
- Connections, models, Secret Vault references, and routing previews are sample data. No credential is stored, revealed, or sent.
- Metrics, incidents, SEO, support, releases, and project activity are representative sample data.

## Known limitations

- State is in-memory and resets on reload. There is no persistence or backend contract yet.
- The preview is a rendered React implementation, not an iframe of an external website.
- Design Studio natural-language parsing is a small deterministic command matcher, not a design model.
- The project creation flow does not validate domain ownership or provision infrastructure.
- Module lifecycle is a UI state machine, not a package manager.
- Schedules are visual records, not cron jobs.
- The mobile navigation intentionally exposes five primary areas; legacy screens require the command palette.
- Axe scans cover WCAG 2.2 A/AA automation only; they are not full WCAG conformance or cross-browser certification.

## Next implementation steps

1. Owner visual review and approval of the five-area information architecture.
2. Freeze the project workspace tab model and the Design Studio ↔ Project handoff.
3. Define backend contracts for projects, project chat, schedules, module lifecycle, and agent authority.
4. Add persistence and audit events behind owner-authenticated, CSRF-protected APIs.
5. Connect real preview/build status before claiming implementation progress.
6. Add package verification, signing, and sandbox execution for the module lifecycle.
7. Add real scheduler execution with approval gates and run evidence.
8. Expand automated coverage to Firefox/WebKit and add manual accessibility review.

## Verification

- `npx tsc --noEmit` — pass
- `npm test` — 122 pass, 8 skipped, 0 fail
- `npm run build` — pass
- `npm run test:e2e:preview` — 107 pass
- New browser coverage: five primary routes, project creation, project-scoped chat, Studio return, schedule category filtering, installed agents, mobile overflow, and axe WCAG 2.2 AA.

## Review artifacts

- Gallery: `public/ui-review/index.html`
- Desktop/mobile captures: `public/ui-review/*.png`
- Source: `src/forge/screens/`, `src/forge/redesign.css`, `src/forge/redesign-data.ts`, `src/forge/design-presets.ts`
- Tests: `tests/e2e/forge.spec.ts`
