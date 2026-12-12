# Phase 2.3 — Permanent Automated UI Testing & Accessibility Verification

**Status:** Implemented and verified locally against both the Vite development server and the
production build.
**Date:** 2026-11-22
**Baseline:** `1b22959` (`control-panel-prototype`) plus the Phase 2.3 changes on the same branch.
**Implementation commit:** `589dc0a`
**CI run:** Phase 2.3 QA #1, success —
<https://github.com/riteshpoddarsince2009-netizen/Tejaura-ecosystem-/actions/runs/48925991999>
**Prototype:** `prototype.html` / `src/prototype/*`
**Specification:** [`CONTROL_PANEL_UX_BLUEPRINT.md`](./CONTROL_PANEL_UX_BLUEPRINT.md)
**Prior audit:** [`PHASE_2_2_INDEPENDENT_AUDIT.md`](./PHASE_2_2_INDEPENDENT_AUDIT.md)

This phase converts the temporary Phase 2.2 browser audit into a repeatable test system. It
adds Playwright interaction tests, axe accessibility scans, responsive layout checks, a
production-build test run, and a GitHub Actions workflow.

No backend, model, agent, approval service, database, or live AI API is connected. Every
conversation, project, agent, approval, and vault record remains local sample data.

---

## 1. What was added

| Area | Location |
|---|---|
| Playwright configuration | `playwright.config.ts` |
| Shared test helpers | `tests/e2e/helpers.ts` |
| Route and fallback coverage | `tests/e2e/routes.spec.ts` |
| Chat, send, stop, drafts, concurrent conversations | `tests/e2e/chat.spec.ts` |
| Rename, archive, restore, delete | `tests/e2e/conversations.spec.ts` |
| Project filters, project detail, agent filters, agent detail, tabs | `tests/e2e/projects-agents.spec.ts` |
| Theme, density, reduced motion, sample-data reset | `tests/e2e/settings.spec.ts` |
| Menus, dialogs, mobile drawer, focus return | `tests/e2e/overlays.spec.ts` |
| Skip link, Tab order, route focus, `Ctrl+K` | `tests/e2e/keyboard.spec.ts` |
| Six viewport widths, touch targets, clipped/overflowing content | `tests/e2e/responsive.spec.ts` |
| axe WCAG scans, headings, labels, contrast, reduced motion | `tests/e2e/accessibility.spec.ts` |
| CI workflow | `.github/workflows/phase-2-3-qa.yml` |
| Reproducible dependency lock | `package-lock.json` |

The suite uses accessible roles, names, labels, and text rather than brittle CSS selectors
wherever possible. Layout-only assertions use a small number of structural locators.

### Commands

```bash
# Reproducible install. The existing Vite/esbuild peer graph requires this flag.
npm ci --legacy-peer-deps

# Existing checks.
npm run lint
npm test
npm run build

# Browser tests against the development server.
npm run test:e2e

# Browser tests against the production build (what CI runs).
npm run build
npm run test:e2e:preview

# All local checks in one command.
npm run test:qa

# Inspect the HTML report after a run.
npm run test:e2e:report
```

Playwright starts its own server on `127.0.0.1:4173`. It does not use the owner preview on
port 12000. `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` can point the runner at a system Chromium
when the bundled browser is unavailable.

---

## 2. Verified results

All results below were produced locally on 2026-11-22.

| Check | Result |
|---|---|
| TypeScript typecheck (`npm run lint`) | Passed |
| Existing unit suite (`npm test`) | 128 tests: 120 passed, 8 skipped, 0 failed |
| Production build (`npm run build`) | Passed |
| Browser suite, development server | 72 passed, 0 failed |
| Browser suite, production preview | 72 passed, 0 failed |
| axe WCAG 2.2 AA scans | 0 violations on 11 routes in dark theme, 6 key routes in light theme, the delete dialog, and the mobile drawer |
| Responsive widths | 320, 375, 430, 768, 1024, 1440 px; no document/main overflow and no element outside the viewport |
| Touch targets | 44 × 44 px minimum at 320, 375, and 430 px on primary routes, the delete dialog, and the drawer |
| Reduced motion | App switch and `prefers-reduced-motion: reduce` both suppress message and drawer animation |
| Live AI/API dependency | None; the prototype has no `fetch`, XHR, or external API call |

The 8 unit tests were skipped in this environment, which lacks the Docker/GPU conditions some
tests require. Phase 2.3 does not change unit-test code. The first CI run on PR #5 passed both
jobs, including the production-preview browser suite.

---

## 3. Defects found and fixed

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | High | The skip link used `href="#prototype-main"`. The hash router interpreted that as a route change, so activating the link did not reliably focus main and could navigate away from the current view. | The link keeps its semantic target but now prevents the hash change, focuses `main`, and scrolls it into view. Covered by `keyboard.spec.ts`. |
| 2 | Medium | The agent picker had `aria-label="Choose a sample agent"` while its visible text was the current agent name. This failed WCAG 2.5.3 Label in Name. | The accessible name now includes the visible current agent, for example `Choose a sample agent: Auto agent`. |
| 3 | Medium | Dark-theme tertiary text measured 4.28:1 on the selected accent surface, below the 4.5:1 AA threshold for small text. | Dark `--tj-text-tertiary` changed from `#7d8492` to `#8b93a3`, measuring 5.22:1 on the same surface. |

No live service, authentication path, approval path, or security control was changed.

---

## 4. Coverage map

### Routes and fallbacks

- Chat conversation, new chat, project history, project detail, agents, models tab, agent
  detail, approvals, settings, vault, unknown top-level route.
- Missing conversation, project, and agent routes.
- One `main` landmark, one `h1`, labelled complementary region, and banner.

### Interaction

- Send with button and Enter; Shift+Enter inserts a newline.
- Stop only the active sample response.
- Preserve the new-chat draft and per-conversation drafts.
- Keep two simultaneous conversations independent.
- Rename, archive, show archived, restore, and delete with confirmation.
- Project search, type filter, status filter, empty state, and detail navigation.
- Agent department filter, detail navigation, tab clicks, and tab keyboard navigation.
- Theme, compact density, reduced motion, and reset sample data.
- No `fetch` or XHR request is made while sending a message.

### Responsive and touch

- All routes at 320, 375, 430, 768, 1024, and 1440 px.
- No horizontal document or main overflow; no visible element outside the viewport.
- Composer stays inside the viewport on chat routes.
- Mobile drawer switches to the desktop rail at 1024 px.
- Delete dialog and history drawer stay inside the viewport.
- Primary controls meet 44 × 44 px at touch widths.

### Accessibility

- axe WCAG 2.0/2.1/2.2 A and AA rule tags, including color contrast.
- Dark and light themes.
- One `h1` per route and no skipped heading levels.
- Visible controls have accessible names; form controls have labels.
- Menus: initial focus, ArrowUp/Down, Escape, and focus return.
- Dialog: `role="dialog"`, `aria-modal`, labelled name, initial focus, Escape behavior, focus
  return, and no Escape dismissal for the destructive confirmation.
- Mobile drawer: `role="dialog"`, `aria-modal`, background `inert` and `aria-hidden`, focus
  trap, Escape close, and focus return.
- Tabs: `tablist`/`tab`/`tabpanel`, `aria-selected`, `aria-controls`, roving `tabIndex`,
  ArrowLeft/Right, Home/End, and `aria-labelledby`.
- Skip link, route focus, composer focus, visible focus ring, and `Ctrl+K` search focus.

---

## 5. CI workflow

`.github/workflows/phase-2-3-qa.yml` runs on pull requests to `main`, pushes to `main`, and
manual dispatch. It has two jobs:

1. **Typecheck, unit tests, production build** — `npm ci --legacy-peer-deps`, `npm run lint`,
   `npm test`, `npm run build`, upload `dist`.
2. **Browser interaction and accessibility tests** — install Chromium, build, run
   `npm run test:e2e:preview`, and upload `playwright-report` and `test-results` even when the
   job fails.

The workflow uses `permissions: contents: read`, does not use `pull_request_target`, does not
require secrets, and does not publish comments or artifacts outside the repository's Actions
storage.

---

## 6. Limitations

- **Chromium only.** Firefox and WebKit are not part of this phase. Cross-browser behavior is
  not verified.
- **Automated accessibility is not a full audit.** axe finds rule violations; it does not
  replace manual screen-reader testing, keyboard-only review, zoom/text-spacing checks, or
  cognitive-load review. No claim of full WCAG conformance is made.
- **Prototype scope.** Authentication, authorization, MFA, CSRF, approval enforcement, audit
  persistence, and secret handling remain production-control-plane responsibilities and are not
  exercised here.
- **Sample data only.** The tests prove the prototype's local UI behavior, not real model,
  agent, approval, or vault behavior.
- **Color contrast is computed-style based.** The scans cover both themes and the main routes,
  but new colors or components need new scans.
- **Dependency resolution.** The repository already had a Vite 8 / esbuild 0.25 peer conflict.
  The workflow uses `npm ci --legacy-peer-deps`; this phase does not change that dependency
  graph. The existing `npm audit` advisory in `argon2 -> cross-env -> cross-spawn` is also
  unchanged and was not upgraded here.
- **CI status is not a deployment approval.** A green workflow means the automated checks
  passed. Owner review and the limitations above still apply.
