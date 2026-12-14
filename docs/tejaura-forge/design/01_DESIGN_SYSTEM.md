# TEJAURA — Design System

**Status:** Proposed for owner review. Tokens are implemented only in the review artifact,
not in the production app.

**Design language:** Atelier Instrument.

**Review artifact:** [`preview.html`](preview.html)

---

## 1. Token architecture

Use three layers:

1. **Primitive tokens** — raw values (`--tj-paper-50`, `--tj-ember-600`).
2. **Semantic tokens** — role-based (`--tj-canvas`, `--tj-text`, `--tj-accent`).
3. **Component tokens** — local aliases (`--button-primary-bg`).

Components consume semantic tokens, not raw palette values. Themes swap semantic tokens.

---

## 2. Colour system

### 2.1 Light theme

| Token | Value | Use |
|---|---|---|
| `--tj-canvas` | `#F4F1EA` | Page canvas |
| `--tj-surface` | `#FBF9F4` | Panels, sheets |
| `--tj-raised` | `#FFFFFF` | Raised controls, focused surfaces |
| `--tj-muted` | `#ECE8DE` | Quiet fills, hover |
| `--tj-ink` | `#1B1A17` | Primary text |
| `--tj-ink-2` | `#5E5A52` | Secondary text |
| `--tj-ink-3` | `#6B665C` | Tertiary text, metadata |
| `--tj-line` | `#DED8CB` | Default rule |
| `--tj-line-strong` | `#C8C0B0` | Strong rule, control border |
| `--tj-ember` | `#A84A24` | Primary action, active signal |
| `--tj-ember-hover` | `#963F1D` | Hover/pressed |
| `--tj-ember-soft` | `#F4E3D8` | Selected fill, quiet accent |
| `--tj-ember-line` | `#E3C4B2` | Accent border |
| `--tj-verdigris` | `#2F6B5E` | Verified/healthy |
| `--tj-verdigris-soft` | `#E3EFEA` | Verified fill |
| `--tj-verdigris-line` | `#B9D5CB` | Verified border |
| `--tj-ochre` | `#8A5A12` | Caution/pending |
| `--tj-ochre-soft` | `#F7ECD7` | Caution fill |
| `--tj-ochre-line` | `#E6CFA5` | Caution border |
| `--tj-oxblood` | `#A33A32` | Danger/destructive |
| `--tj-oxblood-soft` | `#F8E4E1` | Danger fill |
| `--tj-oxblood-line` | `#E6B8B2` | Danger border |
| `--tj-focus` | `#B4532A` | Focus ring |

### 2.2 Dark theme

| Token | Value | Use |
|---|---|---|
| `--tj-canvas` | `#12110F` | Page canvas |
| `--tj-surface` | `#191815` | Panels |
| `--tj-raised` | `#211F1B` | Raised controls |
| `--tj-muted` | `#151411` | Quiet fills |
| `--tj-ink` | `#F3EFE6` | Primary text |
| `--tj-ink-2` | `#B8B1A4` | Secondary text |
| `--tj-ink-3` | `#8E877A` | Tertiary text |
| `--tj-line` | `#302D27` | Default rule |
| `--tj-line-strong` | `#464138` | Strong rule |
| `--tj-ember` | `#E08A5B` | Primary action |
| `--tj-ember-hover` | `#F0A47A` | Hover/pressed |
| `--tj-ember-soft` | `#2D1D15` | Selected fill |
| `--tj-ember-line` | `#553324` | Accent border |
| `--tj-verdigris` | `#6FB8A4` | Verified |
| `--tj-verdigris-soft` | `#14241F` | Verified fill |
| `--tj-verdigris-line` | `#2E4E45` | Verified border |
| `--tj-ochre` | `#D6A45C` | Caution |
| `--tj-ochre-soft` | `#2A2114` | Caution fill |
| `--tj-ochre-line` | `#584321` | Caution border |
| `--tj-oxblood` | `#E07A70` | Danger |
| `--tj-oxblood-soft` | `#2B1716` | Danger fill |
| `--tj-oxblood-line` | `#5A2D2A` | Danger border |
| `--tj-focus` | `#F0A47A` | Focus ring |

### 2.3 Colour rules

- Ember is for one primary action per surface.
- Verdigris is for verified evidence and healthy state only.
- Ochre is for pending, stale, or needs-attention state.
- Oxblood is for destructive or blocked state.
- Never use colour as the only status signal; pair it with text and an icon.
- No gradients. No glow shadows. No coloured ambient backgrounds.

---

## 3. Typography

### 3.1 Families

| Role | Family | Fallback |
|---|---|---|
| UI / body | Instrument Sans | `"Helvetica Neue", Arial, sans-serif` |
| Editorial display | Instrument Serif | `Georgia, "Times New Roman", serif` |
| Code / data | IBM Plex Mono | `"SFMono-Regular", Consolas, monospace` |

Instrument Serif is used for page titles, mission titles, and large editorial statements.
It is not used for controls, labels, or body copy. Instrument Sans carries the product.

### 3.2 Scale

| Token | Size / line-height | Use |
|---|---|---|
| `--text-display` | 44 / 1.02 | Desktop page title, mission title |
| `--text-display-mobile` | 34 / 1.05 | Mobile page title |
| `--text-h1` | 30 / 1.1 | Section title |
| `--text-h2` | 22 / 1.2 | Panel title |
| `--text-h3` | 17 / 1.35 | Card/row title |
| `--text-body` | 15 / 1.55 | Body |
| `--text-small` | 13 / 1.5 | Secondary body, table |
| `--text-micro` | 11 / 1.4 | Labels, metadata |
| `--text-code` | 12 / 1.6 | Code, IDs, numbers |

Micro labels use uppercase, `letter-spacing: 0.12em`, and medium weight. Do not use
uppercase for long text.

### 3.3 Type rules

- Maximum body measure: 68 characters.
- Maximum editorial measure: 24 characters for display, 52 for lead paragraphs.
- Use tabular numerals for all metrics, timestamps, and IDs.
- Never use more than three weights on one screen.
- Avoid font sizes below 11px.
- Do not use italics for emphasis; use weight or spacing.

---

## 4. Spacing and layout

### 4.1 Spacing scale

`4, 8, 12, 16, 24, 32, 48, 64, 96`

Use 4/8 for control internals, 12/16 for component rhythm, 24/32 for section rhythm, and
48/64/96 for page composition.

### 4.2 Grid

- 12-column grid.
- Max content width: 1440px.
- Desktop margin: 32px.
- Tablet margin: 24px.
- Mobile margin: 20px.
- Gutter: 24px desktop, 16px mobile.
- The work canvas may use an asymmetric 8/4 split, not a 6/6 split.

### 4.3 Breakpoints

| Name | Width | Behaviour |
|---|---|---|
| `sm` | 480px | Single column, compact controls |
| `md` | 768px | Context panel becomes drawer, workstream below |
| `lg` | 1024px | Rail + contextual index + canvas |
| `xl` | 1280px | Workstream can sit beside canvas |
| `2xl` | 1440px | Maximum composition width |

### 4.4 Radii

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 2px | Instrument chips, data tags |
| `--radius-sm` | 6px | Inputs, buttons, menu items |
| `--radius-md` | 10px | Panels, sheets, message blocks |
| `--radius-lg` | 14px | Large surfaces |
| `--radius-pill` | 999px | Status pills only |

Do not round every container. A square instrument edge is part of the identity.

### 4.5 Elevation

Only two shadows:

- `--shadow-overlay`: `0 24px 80px rgba(20, 16, 10, 0.18)` for sheets/menus.
- `--shadow-dialog`: `0 32px 120px rgba(20, 16, 10, 0.28)` for dialogs.

No card shadows. Cards use rules and spacing.

---

## 5. Iconography

- 1.5px stroke, round caps, 16/20/24px sizes.
- Icons are functional, not decorative.
- Use icons for navigation, actions, and status only.
- Pair an unfamiliar icon with a text label.
- Never use an icon as the only indicator of a destructive action.
- The brand mark is the only filled geometric symbol.

---

## 6. Motion

| Token | Value | Use |
|---|---|---|
| `--motion-instant` | 90ms | Press/hover |
| `--motion-fast` | 140ms | Menus, chips |
| `--motion-panel` | 200ms | Drawers, sheets |
| `--motion-page` | 240ms | Workspace transition |
| `--motion-emphasis` | 320ms | Gate/approval arrival |

Easing:

- Enter: `cubic-bezier(0.2, 0, 0, 1)`
- Exit: `cubic-bezier(0.4, 0, 1, 1)`

Rules:

- Animate opacity and transform only.
- Do not animate layout properties.
- Do not use infinite loops except a reduced-motion-safe skeleton.
- Respect `prefers-reduced-motion` and the app's reduced-motion setting.
- Streaming uses a caret and stage text, not an animated orb.

---

## 7. Components

### 7.1 Button

| Variant | Use | Visual |
|---|---|---|
| Primary | One main action | Ember fill, paper text |
| Secondary | Supporting action | Surface fill, strong rule |
| Quiet | Tertiary action | Transparent, ink-2 text |
| Danger | Destructive action | Oxblood text on danger-soft |

Sizes: 36px compact, 44px default, 48px large touch. Radius 6px. Focus ring 2px with 2px
offset. Loading state preserves width and replaces the label with a named stage.

### 7.2 Icon button

36px desktop, 44px mobile. Square with 6px radius. Tooltip on hover/focus. Accessible label
required.

### 7.3 Mode switch

A segmented control for Ask / Plan / Build / Review. Active segment uses ember-soft with an
ember underline or left rule, not a heavy filled pill. Keyboard arrow navigation.

### 7.4 Status pill

Small, uppercase, 2px radius or pill only for status. Always includes text. Tones:
neutral, ember, verdigris, ochre, oxblood. No dot-only status.

### 7.5 Readout

A data strip with a micro label, a large tabular number, and a unit/source line. Used in
business, finance, and engineering. Not a card grid.

```text
QUALIFIED DEMAND            +18.4%
12 sources · updated 2h ago
```

### 7.6 Ledger row

A horizontal row with title, owner, status, evidence, and date. Rules separate rows. Hover
reveals actions. Used for decisions, tasks, approvals, and assets.

### 7.7 Evidence chip

A compact source reference: source name, trust class, and retrieval date. Verdigris for
verified, ochre for stale, neutral for unverified. Clicking opens the evidence sheet.

### 7.8 Briefing block

The assistant's answer is a briefing, not a bubble:

- a small “TEJAURA” label and timestamp;
- a lead statement;
- structured sections;
- evidence chips;
- a decision/action block when needed;
- a clear next gate.

The owner's message is a quiet right-aligned block with a paper surface, not a saturated
chat bubble.

### 7.9 Composer

- Mode switch at the top or left.
- Multiline input with a 68-character measure.
- Attachment, project, and agent context as quiet chips.
- Send button is ember and only enabled when there is content.
- Stop replaces Send during streaming.
- Keyboard: `Cmd/Ctrl+Enter` sends; `Esc` cancels a menu, not the message.

### 7.10 Contextual index

- Collapsible.
- Sections: active mission, projects, recent work, archived.
- Search at the top with `Cmd/Ctrl+K`.
- Rows show title and one metadata line.
- Active row uses an ember left rule, not a filled card.

### 7.11 Workstream

- Contextual right panel.
- Sections: next gate, live tasks, evidence, approvals.
- Each item links to its detail.
- Collapses below the canvas on `md`.
- Never duplicates the entire project dashboard.

### 7.12 Approval card

- Request title, requester, action, environment, resource, expiry.
- Risk and scope in a compact matrix.
- Primary decision: Approve; secondary: Reject; quiet: Request changes.
- Decision reason is required for reject and optional for approve.
- Destructive approval uses oxblood only on the risk label, not the whole card.

### 7.13 Provider card

- Provider name, type, endpoint host, status.
- Capability matrix: text, streaming, tools, vision, embeddings, audio.
- Model roles assigned.
- Last check and latency.
- Actions: Test, Discover, Disable.
- No secret value is ever shown.

### 7.14 Empty, loading, error, offline

- Empty: a written next step and one action. No generic robot illustration.
- Loading: preserve layout; use a named stage and a quiet skeleton.
- Error: what failed, what is safe, what to do next, correlation ID.
- Offline: explicit banner, drafts preserved, queued actions marked.

---

## 8. Accessibility standards

- WCAG 2.2 AA minimum.
- Body text contrast at least 4.5:1; large text at least 3:1.
- Focus visible on every interactive element.
- 44px minimum touch target on mobile.
- Semantic landmarks: banner, navigation, main, complementary.
- One `h1` per screen; heading order preserved.
- Live regions for streaming and async status.
- No keyboard traps; menus support arrows, Home, End, Escape.
- Reduced motion respected.
- Colour never the only status signal.
- Form errors linked with `aria-describedby`.
- Tables have captions and headers.
- Icon-only buttons have accessible names.

---

## 9. Do and do not

| Do | Do not |
|---|---|
| Use warm paper and graphite | Use blue-purple AI gradients |
| Use one ember signal | Use five accent colours |
| Use editorial serif for titles | Use serif for body copy |
| Use rules and spacing | Use card shadows everywhere |
| Use asymmetric 8/4 layouts | Use a grid of equal metric cards |
| Show evidence next to claims | Hide sources in a drawer |
| Use named stages for loading | Use a generic spinner |
| Collapse context on mobile | Shrink a desktop dashboard |
| Use purposeful 140–240ms motion | Use decorative infinite animation |
| Use square instrument edges | Round every container |

---

## 10. Related documents

- [`00_DESIGN_DIRECTION.md`](00_DESIGN_DIRECTION.md)
- [`02_SCREEN_AND_FLOW_SPECS.md`](02_SCREEN_AND_FLOW_SPECS.md)
- [`03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md`](03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md)
- [`preview.html`](preview.html)
