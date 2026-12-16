# TEJAURA — Design Authority

**Status:** Proposed for owner review. No production UI has been changed.

**Design language:** Atelier Instrument.

**Review artifact:** [`preview.html`](preview.html) — open it in a browser, switch screens,
toggle light/dark, and toggle the mobile frame.

**Implemented review app (Phase 2.5A):** `/forge.html` is the construction workbench and
`/forge-app.html` is the running six-primary-screen prototype, with AI Connections as a secondary sample workspace. Both are served by the repository's
Vite app. See [`../PHASE_2_5A_VISUAL_CONSTRUCTION.md`](../PHASE_2_5A_VISUAL_CONSTRUCTION.md).

---

## 1. Why this exists

The owner directive makes UI/UX a core product requirement, not final styling. TEJAURA must
feel like a precise instrument for consequential work across the Control Panel, AI workspace,
Business OS, Creative Studios, agent interfaces, model connections, and the future desktop
companion.

This directory defines that direction before department UI is built.

---

## 2. Documents

| Document | What it answers |
|---|---|
| [`00_DESIGN_DIRECTION.md`](00_DESIGN_DIRECTION.md) | Brand idea, visual principles, main experience, workspace identities, interaction and motion language |
| [`01_DESIGN_SYSTEM.md`](01_DESIGN_SYSTEM.md) | Tokens, colour, typography, spacing, radii, motion, components, and accessibility standards |
| [`02_SCREEN_AND_FLOW_SPECS.md`](02_SCREEN_AND_FLOW_SPECS.md) | Shell, representative workspaces, approval and provider flows, responsive rules, and review checklist |
| [`03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md`](03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md) | Automated axe results, contrast changes, keyboard model, responsive evidence, and limitations |
| [`preview.html`](preview.html) | Standalone visual review artifact with six screens, theme switch, and mobile frame |
| [`../PHASE_2_5A_VISUAL_CONSTRUCTION.md`](../PHASE_2_5A_VISUAL_CONSTRUCTION.md) | Running implementation, construction workflow, screenshots, and verification evidence |

### Phase 2.5A running entries

| Entry | Purpose |
|---|---|
| `/forge.html` | Construction workbench with Stage A–D, current activity, quality checks, H1–H6 gate, and a live iframe |
| `/forge-app.html` | Running six-primary-screen prototype with command palette, evidence and approvals sheets, themes, mobile shell, and the AI Connections sample workspace |

---

## 3. Review screens

| Screen | File |
|---|---|
| Mission Canvas (desktop, light) | [`screenshots/workspace-desktop-light.png`](screenshots/workspace-desktop-light.png) |
| Mission Canvas (desktop, dark) | [`screenshots/workspace-desktop-dark.png`](screenshots/workspace-desktop-dark.png) |
| Mission Canvas (mobile frame) | [`screenshots/workspace-mobile-light.png`](screenshots/workspace-mobile-light.png) |
| Mission Canvas (390px viewport) | [`screenshots/workspace-390-responsive.png`](screenshots/workspace-390-responsive.png) |
| Business & Strategy | [`screenshots/strategy-desktop-light.png`](screenshots/strategy-desktop-light.png) |
| UI/UX Design Studio | [`screenshots/studio-desktop-light.png`](screenshots/studio-desktop-light.png) |
| Engineering | [`screenshots/engineering-desktop-light.png`](screenshots/engineering-desktop-light.png) |
| AI Provider Connections | [`screenshots/providers-desktop-light.png`](screenshots/providers-desktop-light.png) |
| Approval Inbox | [`screenshots/approvals-desktop-light.png`](screenshots/approvals-desktop-light.png) |
| Strategy (mobile) | [`screenshots/strategy-mobile-light.png`](screenshots/strategy-mobile-light.png) |
| Approvals (mobile) | [`screenshots/approvals-mobile-light.png`](screenshots/approvals-mobile-light.png) |

### Phase 2.5A captured from the running app

| View | File |
|---|---|
| Construction workbench | [`screenshots/phase-2-5a/workbench-desktop.png`](screenshots/phase-2-5a/workbench-desktop.png) |
| Command (light) | [`screenshots/phase-2-5a/command-desktop-light.png`](screenshots/phase-2-5a/command-desktop-light.png) |
| Command (dark) | [`screenshots/phase-2-5a/command-desktop-dark.png`](screenshots/phase-2-5a/command-desktop-dark.png) |
| Projects | [`screenshots/phase-2-5a/project-desktop-light.png`](screenshots/phase-2-5a/project-desktop-light.png) |
| Research | [`screenshots/phase-2-5a/research-desktop-light.png`](screenshots/phase-2-5a/research-desktop-light.png) |
| Design Studio | [`screenshots/phase-2-5a/studio-desktop-light.png`](screenshots/phase-2-5a/studio-desktop-light.png) |
| Agent Control | [`screenshots/phase-2-5a/agents-desktop-light.png`](screenshots/phase-2-5a/agents-desktop-light.png) |
| Settings & Security | [`screenshots/phase-2-5a/settings-desktop-light.png`](screenshots/phase-2-5a/settings-desktop-light.png) |
| Command (mobile) | [`screenshots/phase-2-5a/command-mobile-light.png`](screenshots/phase-2-5a/command-mobile-light.png) |
| Context drawer (mobile) | [`screenshots/phase-2-5a/context-mobile-light.png`](screenshots/phase-2-5a/context-mobile-light.png) |
| Evidence sheet | [`screenshots/phase-2-5a/evidence-sheet-desktop.png`](screenshots/phase-2-5a/evidence-sheet-desktop.png) |
| Approvals sheet | [`screenshots/phase-2-5a/approvals-sheet-desktop.png`](screenshots/phase-2-5a/approvals-sheet-desktop.png) |

---

## 4. What the direction changes

- The product is an **intelligent business workspace**, not a chat page with a dashboard.
- The shell is a command rail, a contextual index, a work canvas, and a contextual
  workstream.
- Chat is rendered as a **briefing** with evidence, decisions, and next gates.
- Evidence is visible beside claims, not hidden in a drawer.
- Data is presented as readouts and ledgers, not a grid of identical cards.
- One ember signal, warm paper, graphite ink, and verdigris for verified truth.
- Motion is short and purposeful; reduced motion is a first-class mode.
- Each studio and department has its own canvas and readout, not a shared template.

---

## 5. What this is not

- Not a production implementation.
- Not a replacement for the existing React application yet.
- Not a final information architecture.
- Not an accessibility certification; manual screen-reader and device testing remain.
- Not an imitation of Apple’s product interfaces.

---

## 6. Approval gates

1. Owner approves the direction in [`00_DESIGN_DIRECTION.md`](00_DESIGN_DIRECTION.md).
2. Owner approves the system in [`01_DESIGN_SYSTEM.md`](01_DESIGN_SYSTEM.md).
3. Owner reviews the shell and representative screens in [`preview.html`](preview.html).
4. Owner reviews mobile and desktop behavior.
5. Owner reviews the accessibility and responsive report.
6. Only then does production UI implementation begin.

No department UI is built before the core direction is approved.

---

## 7. Related core documents

- [`../core/01_CORE_MASTER_ARCHITECTURE.md`](../core/01_CORE_MASTER_ARCHITECTURE.md)
- [`../core/02_CORE_MODULE_MAP.md`](../core/02_CORE_MODULE_MAP.md)
- [`../core/06_BUSINESS_OPERATING_WORKFLOW.md`](../core/06_BUSINESS_OPERATING_WORKFLOW.md)
- [`../core/08_SECURITY_AND_APPROVAL_MATRIX.md`](../core/08_SECURITY_AND_APPROVAL_MATRIX.md)
