# TEJAURA — Accessibility and Responsive Review

**Status:** Review evidence for the design direction. This is not a production accessibility
certification.

**Artifact under review:** [`preview.html`](preview.html)

**Running prototype (Phase 2.5A):** `/forge-app.html` — six interactive workspaces, checked
in Playwright at desktop and 390px mobile. The construction workbench at `/forge.html` was
checked separately.

**Screens reviewed:** Mission Canvas, Business & Strategy, UI/UX Design Studio, Engineering,
AI Provider Connections, Approval Inbox, and the six Phase 2.5A workspaces.

---

## 1. What was tested

| Check | Method | Result |
|---|---|---|
| Automated WCAG 2.2 A/AA rules | axe-core via Playwright, six desktop screens | 0 violations |
| Automated WCAG 2.2 A/AA rules | axe-core via Playwright, mobile Mission Canvas | 0 violations |
| Horizontal overflow at 390px | Playwright `scrollWidth` check | 390px = viewport width, no overflow |
| Console/runtime errors | Playwright console and pageerror capture | 0 errors |
| Screen switching and mobile nav | Playwright interaction | working |
| Theme switching | Playwright interaction | working |
| Evidence sheet | Playwright interaction | opens, closes, inert when closed |
| Reduced motion | CSS `prefers-reduced-motion` rule | non-essential transitions disabled |
| Automated WCAG 2.2 A/AA rules | axe-core via Playwright, six Phase 2.5A routes + 390px mobile + workbench | 0 violations |
| Backend boundary | Contract test scanning `src/forge` | no backend or streaming API usage |
| Browser regression | `npm run test:e2e:preview` | 85 tests, 85 pass |

Command used for the automated pass:

```bash
npx playwright test  # existing repository suite is separate
```

The review artifact itself was checked with a Playwright + `@axe-core/playwright` script
using the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and `wcag22aa`.

---

## 2. Contrast decisions

The first pass failed contrast on tertiary metadata. The tokens were changed rather than
weakening the type scale.

| Token | Before | After | Reason |
|---|---|---|---|
| Light `--tj-ink-3` | `#8A8478` | `#6B665C` | 3.53:1 → 5.42:1 on surface |
| Light `--tj-ember` | `#B4532A` | `#A84A24` | 4.00:1 → 4.58:1 on ember-soft |
| Light `--tj-ember-hover` | `#963F1D` | `#963F1D` | unchanged; 5.56:1 on ember-soft |

The light palette now keeps all small text at or above 4.5:1 on its intended surface.
The dark palette already passed and was not changed.

Do not use ember as small text on ember-soft without checking the ratio. For small labels,
use the ember token on paper or use ink-2.

---

## 3. Keyboard and focus

| Requirement | Implementation |
|---|---|
| Skip link | “Skip to main content” is the first focusable element |
| Visible focus | 2px focus ring with 2px offset on all interactive elements |
| Focus order | Rail → contextual index → topbar → canvas → workstream → composer |
| Menus and sheets | `Esc` closes the evidence sheet; focus returns to the trigger |
| Hidden sheet | `inert` while closed, so its close button is not tabbable |
| Code diff | Scrollable diff is keyboard-focusable with a region label |
| Mobile nav | 44px minimum targets; bottom bar is reachable with one thumb |
| Icon-only controls | Every icon button has an accessible name |
| Owner settings | Accessible name includes the visible initials (“Owner settings for RP”) |

---

## 4. Semantic structure

- One `main` landmark per active screen.
- The command rail is a `nav` with an accessible label.
- The contextual index and workstream are `aside` landmarks with labels.
- Each screen has one `h1`; the preview bar is separate from the product hierarchy.
- Status is always text plus colour, never colour alone.
- Evidence chips are buttons with source names.
- The approval decision has a labelled reason field.
- Tables and ledgers use row structure; the review artifact uses semantic rows rather than
  visual-only grids where interaction is needed.

---

## 5. Responsive behaviour

| Width | Behaviour | Evidence |
|---|---|---|
| 1440px | Rail + contextual index + canvas + workstream | `workspace-desktop-light.png` |
| 1024px | Contextual index narrows; workstream moves below canvas | CSS breakpoint |
| 820px | Rail and index hide; bottom command bar appears | CSS breakpoint |
| 390px | Single column; compact topbar; bottom nav; no overflow | `workspace-390-responsive.png` |

### 5.1 Mobile composition

- The topbar keeps one breadcrumb and one primary action.
- Secondary topbar actions are hidden; they remain available in the relevant screen.
- The contextual index becomes a sheet in production; the review artifact hides it.
- The workstream moves below the canvas.
- The composer remains reachable above the bottom bar.
- Tables stack or hide secondary columns; the decision ledger keeps date, decision, and
  status.
- The approval decision remains visible above the fold in the review artifact.

### 5.2 Mobile navigation

The review artifact includes a bottom bar with Work, Business, Studios, and Approvals.
It is a review control, not a final information architecture decision. The production
navigation must be validated with the owner before implementation.

---

## 6. Motion and preference

- All motion uses the token durations in the design system.
- `prefers-reduced-motion` disables non-essential transitions and scroll animation.
- No infinite decorative animation is used.
- Streaming states are represented by text and a caret, not a looping orb.
- The evidence sheet uses a 200ms slide; reduced motion removes it.

---

## 7. Known limitations

1. **Automated checks are not a manual audit.** Screen reader testing (VoiceOver, NVDA),
   switch access, and zoom/reflow testing are still required before production.
2. **The standalone review artifact is static.** It demonstrates composition and interaction
   intent. The Phase 2.5A app at `/forge-app.html` is interactive, but still uses sample data
   and no backend.
3. **Fonts are loaded from Google Fonts in the artifact.** Production should self-host the
   three families or use approved local equivalents.
4. **The mobile bottom bar is a proposal.** It must be reviewed against the owner’s
   information architecture.
5. **No production components were changed.** The current React application still uses its
   existing prototype styles. Phase 2.5A adds separate `forge.html` and `forge-app.html`
   entries; it does not rewrite the Stage 4.6 application.

---

## 8. Owner review gates

Before production implementation:

- [ ] Owner approves the visual direction.
- [ ] Owner approves the token palette and type system.
- [ ] Owner approves the shell and representative screens.
- [ ] Owner approves the mobile composition and navigation.
- [ ] Owner accepts the accessibility evidence and the manual-test plan.
- [ ] Engineering confirms the design can be implemented without compromising the
      governance and approval model.

---

## 9. Phase 2.5A running prototype evidence

| Check | Result |
|---|---|
| axe WCAG 2.2 AA, six desktop workspaces | 0 violations |
| axe WCAG 2.2 AA, 390px Command workspace | 0 violations |
| axe WCAG 2.2 AA, construction workbench (desktop and mobile) | 0 violations |
| 390px horizontal overflow | `scrollWidth = 390`, no overflow |
| Console and page errors | 0 |
| One `h1` per workspace | Pass |
| Target size (WCAG 2.2) | Pass after raising small controls to 24px minimum |
| Keyboard command palette | `Ctrl+K` / `Cmd+K`; `Escape` closes |
| Evidence and approvals sheets | Open, close, labelled, focus moved to close control |
| Mobile context drawer | Opens, closes, backdrop present |

The Phase 2.5A checks are reproducible with:

```bash
npx playwright test tests/e2e/forge.spec.ts
npm test
npm run build
```

Screenshots are in [`screenshots/phase-2-5a/`](screenshots/phase-2-5a/). The full report is
[`../PHASE_2_5A_VISUAL_CONSTRUCTION.md`](../PHASE_2_5A_VISUAL_CONSTRUCTION.md).

---

## 10. Related documents

- [`00_DESIGN_DIRECTION.md`](00_DESIGN_DIRECTION.md)
- [`01_DESIGN_SYSTEM.md`](01_DESIGN_SYSTEM.md)
- [`02_SCREEN_AND_FLOW_SPECS.md`](02_SCREEN_AND_FLOW_SPECS.md)
- [`preview.html`](preview.html)
- [`../core/08_SECURITY_AND_APPROVAL_MATRIX.md`](../core/08_SECURITY_AND_APPROVAL_MATRIX.md)
