# TEJAURA — Design Direction

**Status:** Owner review required before production UI implementation.

**Design language:** **Atelier Instrument** — a quiet, precise instrument for serious work.

**Review artifact:** [`preview.html`](preview.html)

---

## 1. The idea

TEJAURA should feel like a place where consequential work is done: calm, exact, and
legible. Not a demo of artificial intelligence. Not a dashboard with a chat box attached.
Not a futuristic control room.

The product is an **owner's instrument**. It should communicate:

- **Authority** without aggression.
- **Intelligence** without performance.
- **Depth** without clutter.
- **Craft** without decoration.
- **Speed** without haste.

The visual reference is the discipline of a fine editorial system crossed with a precision
instrument: warm paper, graphite ink, a single ember signal, and verdigris for verified
truth. Every mark earns its place.

---

## 2. Brand identity

### 2.1 Name and mark

**TEJAURA** is set in a confident, slightly wide sans with generous letter spacing. The
wordmark is the primary identity.

The mark is a **cut-square monogram**: a square with one corner removed, suggesting an
instrument aperture and an open system. It is drawn with a 1.5px stroke, never filled with a
gradient. The mark can stand alone at small sizes.

```text
┌─────┐
│ T   │
│   ╱ │
└─────┘
```

The cut is always the lower-right corner. It is a structural detail, not an animation.

### 2.2 Brand character

| Dimension | TEJAURA |
|---|---|
| Tone | Composed, direct, owner-first |
| Temperature | Warm neutral, not cold blue |
| Density | Generous at the page level, precise inside data |
| Geometry | Squared instruments, occasional soft controls |
| Motion | Short, purposeful, never theatrical |
| Voice | “Here is what happened. Here is what needs you.” |

### 2.3 What TEJAURA is not

- Not a purple-gradient AI product.
- Not a glassmorphism control room.
- Not a wall of rounded metric cards.
- Not a permanent three-column dashboard.
- Not a chat template with a logo swapped in.
- Not an imitation of Apple’s product interfaces.

---

## 3. Visual principles

### 3.1 Editorial hierarchy

Every screen has one dominant idea. The page title, the active mission, or the current
decision owns the visual weight. Secondary information is quieter, not smaller everywhere.
Use scale, spacing, and alignment before color.

### 3.2 One signal color

Ember is the single action and attention color. It is used for primary actions, active
states, and owner decisions. Verdigris is reserved for verified evidence and healthy state.
Ochre is a caution. Oxblood is a hard stop. Do not use color as decoration.

### 3.3 Evidence is visible

Research, decisions, and work products show their sources, status, and confidence. Evidence
is not buried in a drawer. A claim without a source is visually incomplete.

### 3.4 Instrument, not dashboard

Data is presented as **readouts, ledgers, and evidence strips**, not as a grid of identical
cards. Numbers are tabular. Labels are small caps. Units are explicit. Comparison is
aligned.

### 3.5 Contextual surfaces

The shell is stable; panels are contextual. The owner sees the index, the work canvas, and
the current workstream. Advanced controls appear when relevant. Nothing permanent competes
with the work.

### 3.6 Motion is feedback

Motion confirms a state change, reveals a relationship, or preserves spatial continuity.
It never performs intelligence. Durations are short; reduced motion is a first-class mode.

### 3.7 Craft in the small details

- 1px rules align across panels.
- Focus rings are visible and consistent.
- Empty states are written, not illustrated with generic robots.
- Loading states preserve layout.
- Numbers do not jump.
- Destructive actions are never the primary visual weight.

---

## 4. The main experience

The main TEJAURA experience is an **intelligent business workspace**, not a chat page.

```text
┌────────────┬──────────────────────┬─────────────────────────────┐
│ Command    │ Contextual index     │ Work canvas                 │
│ rail       │ (collapsible)        │                             │
│            │                      │  Mission header             │
│ Workspace  │ Active mission       │  Briefing / conversation    │
│ Projects   │ Projects             │  Structured action blocks   │
│ Studios    │ Recent work          │  Composer                   │
│ Agents     │                      │                             │
│ Providers  │                      │  Workstream (contextual)    │
│ Approvals  │                      │  Next gate / evidence       │
└────────────┴──────────────────────┴─────────────────────────────┘
```

- **Command rail:** narrow, icon-led, always available. It is navigation, not a dashboard.
- **Contextual index:** collapsible. Shows the current domain's index (missions, projects,
  conversations, agents, providers). It is not a permanent mega-sidebar.
- **Work canvas:** the primary surface. It can host a briefing, a document, an artboard, a
  diff, a research board, or a provider matrix.
- **Workstream:** contextual right panel showing the live tasks, next gate, evidence, and
  approvals relevant to the current canvas. It collapses below the canvas on smaller
  screens.
- **Composer:** the primary command surface. It supports modes: Ask, Plan, Build, Review.
  The mode changes the expected output and the approval path, not just a label.

Chat is the primary way to command TEJAURA, but the conversation is rendered as a
**briefing**: prose, evidence, decisions, and actions with clear provenance. It is not an
endless stream of bubbles.

---

## 5. Workspace identities

Each workspace keeps the same shell and tokens but changes its canvas and readouts.

| Workspace | Canvas | Signature readout |
|---|---|---|
| Business & Strategy | Thesis, market evidence, decisions, performance | Decision ledger + unit economics strip |
| Research | Source board, claim graph, confidence | Evidence coverage and contradiction count |
| UI/UX Design Studio | Artboards, flow map, type/color specimen | Artboard index + accessibility checks |
| Graphic & Branding Studio | Brand system, assets, usage rules | Asset shelf + contrast/legibility checks |
| Advertising Studio | Campaign concepts, audience, claims | Claim substantiation + channel fit |
| Video Production Studio | Storyboard, shot list, timeline | Runtime, rights, and review gates |
| Engineering | Code, diff, tests, build evidence | Test evidence + changed files |
| QA & Security | Findings, severity, reproduction, verification | Gate status + residual risk |
| Marketing & SEO | Channel plan, content calendar, search evidence | Claim review + search visibility |
| Finance & Analytics | Ledger, scenarios, cohort, margin | Source-linked metrics + variance |
| AI & Agent Control | Agent passports, assignments, health | Authority matrix + evaluation |
| AI Provider Connections | Providers, models, roles, capability matrix | Connection health + capability gaps |
| Project & Business Management | Portfolio timeline, dependencies, gates | Portfolio risk + next owner decision |

A design studio must look and behave like a studio. An engineering workspace must expose
code, tests, and evidence. A business workspace must show the thesis and the decision, not
a generic card grid.

---

## 6. Interaction model

### 6.1 Command modes

| Mode | Intent | Output | Default authority |
|---|---|---|---|
| Ask | Understand | Answer with sources | Read-only |
| Plan | Shape work | Mission/plan draft | `L1` |
| Build | Execute bounded work | Sandbox artifact/test evidence | `L2` |
| Review | Verify | Findings and gate recommendation | `L1` |

The composer shows the active mode as a quiet instrument switch, not a colorful pill. The
owner can change mode with a keyboard shortcut or the mode control.

### 6.2 Progressive disclosure

- The contextual index collapses to icons on narrow screens.
- The workstream collapses into a “Workstream” disclosure below the canvas.
- Advanced model, provider, and policy controls live in a dedicated panel.
- Approval detail opens as a focused decision surface, not a modal maze.
- Evidence opens in a side sheet that preserves the current canvas.

### 6.3 Feedback

- Every action has an immediate pressed/active state.
- Streaming shows a caret and a “Stop” control; it does not animate a fake thinking orb.
- Long operations show a named stage (“Reading sources”, “Running tests”), not a generic
  spinner.
- Errors state what failed, what is safe, and what the owner can do.
- Offline mode is explicit and preserves drafts.

### 6.4 Keyboard and touch

- `Cmd/Ctrl+K` opens the command index.
- `Cmd/Ctrl+Enter` sends.
- `Esc` closes menus/sheets.
- Arrow keys navigate menus and the index.
- Focus is trapped only in modal surfaces.
- Touch targets are at least 44px on mobile.
- The composer is reachable with one thumb on a phone.

---

## 7. Motion language

| Token | Duration | Use |
|---|---|---|
| `motion-instant` | 90ms | Press, hover, focus |
| `motion-fast` | 140ms | Menu, tooltip, chip |
| `motion-panel` | 200ms | Drawer, sheet, contextual panel |
| `motion-page` | 240ms | Workspace transition |
| `motion-emphasis` | 320ms | Approval arrival, gate change |

Easing: `cubic-bezier(0.2, 0, 0, 1)` for entering; `cubic-bezier(0.4, 0, 1, 1)` for
exiting. No bounce, no spring, no infinite decorative motion. Reduced motion disables all
non-essential transitions.

---

## 8. Voice and copy

- Lead with the decision or state.
- Name the evidence and the gate.
- Use plain language, not AI mystique.
- Never claim work is complete without evidence.
- Say “Needs your approval” rather than “Human in the loop”.
- Say “No source attached” rather than “Confidence: 87%”.

Examples:

- “Three sources support the demand hypothesis. One contradicts it.”
- “The staging deploy is ready for your decision.”
- “This task cannot run because the provider is offline.”
- “No project evidence yet. Add a source or run a verification task.”

---

## 9. Review gates

Before building the full application:

1. Owner approves this direction.
2. Owner approves the design system.
3. Owner reviews the shell and representative screens in
   [`preview.html`](preview.html).
4. Owner reviews mobile and desktop behavior.
5. Owner reviews the accessibility and responsive report.
6. Only then does production UI implementation begin.

No department UI is built before the core direction is approved.

---

## 10. Related documents

- [`01_DESIGN_SYSTEM.md`](01_DESIGN_SYSTEM.md)
- [`02_SCREEN_AND_FLOW_SPECS.md`](02_SCREEN_AND_FLOW_SPECS.md)
- [`03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md`](03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md)
- [`preview.html`](preview.html)
- [`../core/01_CORE_MASTER_ARCHITECTURE.md`](../core/01_CORE_MASTER_ARCHITECTURE.md)
