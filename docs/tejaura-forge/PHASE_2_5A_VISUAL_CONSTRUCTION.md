# Phase 2.5A — Visual Construction

**Status:** Implemented visual review prototype. Not production. Not connected to a backend.

**Branch:** `control-panel-prototype` (non-default). No pull request was created.

**Purpose:** Make the product visible while it is being built. The owner can open a
construction workbench, see what was built at each stage, and use the running interface in a
live preview.

---

## 1. What changed

Phase 2.5A moves the design direction from a standalone artifact into a running React
prototype with two entries:

| Entry | URL | What it is |
|---|---|---|
| Construction workbench | `/forge.html` | Build sequence, current stage, files, decisions, quality checks, H1–H6 gate, and a live product iframe |
| Live product prototype | `/forge-app.html` | Six working workspaces with sample data, light/dark themes, command palette, evidence sheet, approvals sheet, and mobile shell |

The workbench is the construction view. The app is the product view. They are separate
because the owner asked to see both the current implementation state and the actual running
interface.

---

## 2. Construction workflow

The workbench exposes four real stages. Each stage reports only what was built and checked.

| Stage | Name | Result |
|---|---|---|
| A | Design foundation | **VERIFIED** — Atelier Instrument identity, tokens, type, spacing, components, motion |
| B | Application shell | **VERIFIED** — command rail, contextual index, work canvas, topbar, composer, responsive navigation |
| C | Representative workspaces | **VERIFIED** — six primary screens plus the AI Connections sample surface; no premature department build-out |
| D | Visual quality | **VERIFIED** — rendered screenshots, desktop/mobile inspection, automated checks |

The workbench defaults to Stage D, because that is the current stage. The owner can select
any stage to see its summary, completed items, relevant files, and design decisions.

---

## 3. Six primary workspaces plus AI Connections

| Workspace | Main surface | Primary decision |
|---|---|---|
| Command | Mission briefing, evidence chips, decision card, composer, workstream | Approve the narrative direction |
| Projects | Portfolio ledger, decision ledger, evidence board, activity | Move AI ATLAS to the next owner gate |
| Research | Source register, claim graph, open gaps, research brief | Send a finding to a decision |
| Design Studio | Artboard index, canvas, inspector, asset shelf, review notes | Approve the visual direction |
| Agent Control | Agent passport, authority matrix, assignments, roster | Start, pause, or scope an agent task |
| Settings & Security | Appearance, authority, provider connections, security boundary, H1–H6 | Review the control surface before expanding it |

The screens are not generic dashboard templates. Each has a different composition:

- Command is a briefing plus a persistent composer and a workstream.
- Projects is a ledger-first portfolio with a decision history.
- Research is an evidence board with a claim graph and explicit gaps.
- Studio is a canvas with an inspector and review notes.
- Agent Control is a passport with an authority matrix.
- Settings is a governance readout, not a settings form alone.

---

## 4. Interaction model

| Interaction | Behaviour |
|---|---|
| Rail and mobile bar | Switch between the six primary workspaces; AI Connections is reachable from the rail, Settings, and `#connections` |
| Command palette | `Ctrl+K` / `Cmd+K`; search workspaces; `Escape` closes |
| Evidence chip | Opens an evidence detail sheet with source, recorded date, tone, and a sample-only boundary |
| Approval action | Opens a sample approvals sheet; approve/reject shows a toast and changes no state |
| Theme toggle | Light/dark tokens; workbench can preview either theme |
| Settings | Compact density and reduced motion are local UI preferences |
| Mobile context | The contextual index becomes a drawer with a backdrop and close control |
| Composer | Enter sends a local sample message; Shift+Enter adds a newline; no model is called |
| Workbench preview | Switch workspace, device, and theme; reload the iframe; open the app in a new tab |

Every action that would normally change governed state shows a sample-only notice instead.

---

## 5. Boundary and non-claims

This phase is a visual prototype. It is not a backend integration.

- No model, agent runtime, approval service, database, authentication, or audit service is
  connected.
- No network request is made by the prototype. A contract test scans `src/forge` and rejects
  backend and streaming API usage.
- No secret input, storage, reveal, or copy exists.
- No approval is recorded. Approval buttons are visual only.
- No merge, deploy, production change, or paid API use is authorised by this artifact.
- H1–H6 remain open. The workbench shows all six as open and links the remediation plan.
- Automated accessibility checks are evidence, not a certification. Manual screen-reader and
  physical-device testing remain.

---

## 6. Verification evidence

Run on 22 November 2026 in the repository workspace.

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | Pass |
| Unit and contract tests | `npm test` | 130 tests, 122 pass, 8 skipped, 0 fail |
| Production build | `npm run build` | Pass; `forge.html` and `forge-app.html` emitted |
| Browser regression | `npm run test:e2e:preview` | 88 Playwright tests, 88 pass |
| axe WCAG 2.2 AA | Playwright + `@axe-core/playwright` | 0 violations across six desktop routes, 390px mobile, and the workbench |
| 390px overflow | Browser measurement | `scrollWidth = 390`; no horizontal overflow |
| Backend boundary | `contracts/tests/phase-2-5a-ui-boundary.test.ts` | Pass; no backend or streaming API usage |

The skipped unit tests require Docker, which is unavailable in this environment. The skip is
reported, not hidden.

---

## 7. Screenshots

All screenshots were captured from the running app at `/forge-app.html` and the workbench at
`/forge.html`.

| View | File |
|---|---|
| Construction workbench (desktop) | [`screenshots/phase-2-5a/workbench-desktop.png`](design/screenshots/phase-2-5a/workbench-desktop.png) |
| Construction workbench (mobile) | [`screenshots/phase-2-5a/workbench-mobile.png`](design/screenshots/phase-2-5a/workbench-mobile.png) |
| Command (desktop, light) | [`screenshots/phase-2-5a/command-desktop-light.png`](design/screenshots/phase-2-5a/command-desktop-light.png) |
| Command (desktop, dark) | [`screenshots/phase-2-5a/command-desktop-dark.png`](design/screenshots/phase-2-5a/command-desktop-dark.png) |
| Projects (desktop, light) | [`screenshots/phase-2-5a/project-desktop-light.png`](design/screenshots/phase-2-5a/project-desktop-light.png) |
| Research (desktop, light) | [`screenshots/phase-2-5a/research-desktop-light.png`](design/screenshots/phase-2-5a/research-desktop-light.png) |
| Design Studio (desktop, light) | [`screenshots/phase-2-5a/studio-desktop-light.png`](design/screenshots/phase-2-5a/studio-desktop-light.png) |
| Agent Control (desktop, light) | [`screenshots/phase-2-5a/agents-desktop-light.png`](design/screenshots/phase-2-5a/agents-desktop-light.png) |
| Settings & Security (desktop, light) | [`screenshots/phase-2-5a/settings-desktop-light.png`](design/screenshots/phase-2-5a/settings-desktop-light.png) |
| Command (mobile, light) | [`screenshots/phase-2-5a/command-mobile-light.png`](design/screenshots/phase-2-5a/command-mobile-light.png) |
| Mobile context drawer | [`screenshots/phase-2-5a/context-mobile-light.png`](design/screenshots/phase-2-5a/context-mobile-light.png) |
| Settings & Security (mobile, light) | [`screenshots/phase-2-5a/settings-mobile-light.png`](design/screenshots/phase-2-5a/settings-mobile-light.png) |
| Evidence sheet | [`screenshots/phase-2-5a/evidence-sheet-desktop.png`](design/screenshots/phase-2-5a/evidence-sheet-desktop.png) |
| Approvals sheet | [`screenshots/phase-2-5a/approvals-sheet-desktop.png`](design/screenshots/phase-2-5a/approvals-sheet-desktop.png) |

---

## 8. Files

| Area | Files |
|---|---|
| App entry | `forge.html`, `forge-app.html`, `src/forge/main.tsx`, `src/forge/app-main.tsx` |
| Shell and primitives | `src/forge/components/Shell.tsx`, `src/forge/components/Ui.tsx` |
| Screens | `src/forge/screens/CommandScreen.tsx`, `ProjectScreen.tsx`, `ResearchScreen.tsx`, `StudioScreen.tsx`, `AgentControlScreen.tsx`, `SettingsSecurityScreen.tsx` |
| Workbench | `src/forge/ForgeWorkbench.tsx`, `src/forge/workbench.css` |
| Data and types | `src/forge/data.ts`, `src/forge/types.ts`, `src/forge/construction.ts` |
| Styles | `src/forge/forge.css` |
| Tests | `tests/e2e/forge.spec.ts`, `contracts/tests/phase-2-5a-ui-boundary.test.ts` |
| Vite | `vite.config.ts` multi-page inputs |

---

## 9. Owner review gate

The owner should:

1. Open `/forge.html` and inspect Stage A–D.
2. Use the live preview to switch workspaces, device, and theme.
3. Open `/forge-app.html` directly and use the command palette, evidence sheet, approvals
   sheet, and mobile context drawer.
4. Review the screenshots and the accessibility/responsive evidence.
5. Decide whether the direction is approved before any department UI or backend integration
   is built.

No approval is implied by this document. The next engineering work remains the H1–H6
remediation in [`core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md`](core/10_PHASE_2_4_AUDIT_REMEDIATION_PLAN.md).
