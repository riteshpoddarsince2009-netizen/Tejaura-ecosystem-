# TEJAURA — Screen and Flow Specifications

**Status:** Proposed for owner review. These are design specifications, not implemented
production screens.

**Review artifact:** [`preview.html`](preview.html)

---

## 1. Shell

### 1.1 Desktop (`lg` and above)

```text
┌──────┬────────────────────┬──────────────────────────────────────────────┐
│ Rail │ Contextual index   │ Work canvas                                  │
│ 72px │ 280–320px          │ Flexible, max 1440px                         │
│      │ collapsible        │                                              │
│      │                    │ Topbar: breadcrumb + actions                 │
│      │                    │ Content: mission/briefing/composer           │
│      │                    │ Workstream: 300–360px when relevant          │
└──────┴────────────────────┴──────────────────────────────────────────────┘
```

- Rail: 72px, icon + short label on hover/focus. The active item uses an ember left rule.
- Contextual index: 288px default, collapsible to 0. It is not permanent on `md`.
- Work canvas: primary surface.
- Workstream: 320px when the canvas has live work; otherwise hidden.
- Topbar: 64px, 1px bottom rule, breadcrumb left, actions right.

### 1.2 Tablet (`md`)

- Rail remains 64px.
- Contextual index becomes a slide-over from the left.
- Workstream moves below the canvas as a disclosure.
- Topbar actions collapse into a quiet overflow menu.

### 1.3 Mobile (`sm`)

- Bottom command bar: Workspace, Projects, Studios, More.
- Contextual index opens as a full-height sheet.
- Workstream is a disclosure below the canvas.
- Composer is sticky above the bottom bar.
- Page title uses `--text-display-mobile`.
- Touch targets are 44px minimum.

### 1.4 Focus and keyboard

- Skip link to main canvas.
- `Cmd/Ctrl+K` command index.
- `Cmd/Ctrl+Enter` send.
- `Esc` closes the topmost sheet/menu.
- Arrow keys navigate menus and the index.
- Focus returns to the trigger when a sheet closes.

---

## 2. Main workspace — “Mission Canvas”

### 2.1 Purpose

The default owner experience. It answers: what is the active mission, what has TEJAURA
learned, what needs my decision, and what should I say next?

### 2.2 Composition

```text
Mission header
  eyebrow: ACTIVE MISSION · AI ATLAS
  title: Shape the AI ATLAS launch narrative
  lead: One sentence on the objective.
  status strip: stage · owner gate · evidence coverage · last activity

Briefing
  assistant briefing blocks with evidence chips
  owner command blocks (quiet)
  decision/action block
  “next gate” line

Composer
  mode switch (Ask / Plan / Build / Review)
  project/agent context chips
  input + send/stop

Workstream (right or below)
  Next gate
  Live tasks (3–5)
  Evidence coverage
  Pending approvals
```

### 2.3 Interaction

- Sending a command creates a pending assistant block with a named stage.
- Streaming shows a caret and “Stop”; no fake thinking animation.
- Evidence chips open a side sheet; the canvas stays in place.
- The workstream updates live but does not steal focus.
- A gate change creates a quiet inline notice and a persistent approval link.

### 2.4 Empty state

“No active mission. Start with a business objective, or open a project.” Primary action:
“Start a mission”. Secondary: “Open a project”.

---

## 3. Business & Strategy workspace

### 3.1 Purpose

Show the thesis, market evidence, decisions, and performance without turning them into a
card grid.

### 3.2 Composition

- **Thesis strip:** one-sentence value proposition, target customer, wedge.
- **Decision ledger:** date, decision, owner, evidence, status. Rows, not cards.
- **Evidence board:** sources grouped by demand, competition, feasibility, risk.
- **Performance readouts:** a horizontal strip of 3–4 source-linked metrics.
- **Open questions:** owner decisions needed, with an “Open” action.

### 3.3 Interaction

- Clicking a decision opens the decision record with options, rationale, and evidence.
- Clicking a metric opens its definition and source.
- “Challenge thesis” opens a research task draft; it does not auto-run.
- Owner can approve a stage gate from the decision ledger.

### 3.4 Mobile

Thesis first, decision ledger second, evidence collapsed, performance as a horizontally
scrollable readout strip. No dense table.

---

## 4. Research workspace

### 4.1 Purpose

Make evidence inspectable, not decorative.

### 4.2 Composition

- **Question header:** the research question and confidence.
- **Source board:** source, trust class, retrieved date, excerpt.
- **Claim graph:** claims linked to sources; contradictions flagged.
- **Gaps:** unanswered questions and missing evidence.
- **Brief:** a written synthesis with citations.

### 4.3 Interaction

- Selecting a claim highlights its sources.
- Selecting a source highlights the claims it supports or contradicts.
- “Add source” opens a secure form; no source is fabricated.
- “Verify claim” creates a review task with a gate.

---

## 5. UI/UX Design Studio

### 5.1 Purpose

A real studio, not a chat page with buttons.

### 5.2 Composition

```text
┌─────────────────────────────────────────────────────────────┐
│ Project / screen / breakpoint selector     Review gate      │
├──────────────┬──────────────────────────────┬───────────────┤
│ Artboard     │ Canvas                       │ Inspector     │
│ index        │                              │ tokens        │
│              │  live artboard / flow        │ type / color  │
│              │                              │ a11y checks   │
├──────────────┴──────────────────────────────┴───────────────┤
│ Asset shelf: components, imagery, references, versions      │
└─────────────────────────────────────────────────────────────┘
```

- Canvas uses a warm paper background, not a dark void.
- Artboards have a 1px rule and a label, no heavy shadows.
- Inspector shows type, colour, spacing, and accessibility checks.
- Asset shelf is horizontal and collapsible.
- Version history is a quiet timeline.

### 5.3 Interaction

- Drag artboards only when the tool supports it; otherwise use keyboard-accessible
  reordering.
- Selecting an element shows its token, not a raw CSS dump.
- “Request review” creates a review task with a checklist.
- “Approve direction” is an owner gate.

---

## 6. Graphic & Branding Studio

- Brand system: mark, wordmark, palette, type, usage rules.
- Asset shelf: logos, textures, templates, exports.
- Contrast and legibility checks visible next to the palette.
- Export presets with dimensions and format.
- No decorative gradient generator.

---

## 7. Advertising Studio

- Campaign concept board: audience, proposition, proof, channel.
- Claim substantiation panel: every claim linked to evidence or marked as an assumption.
- Channel fit matrix: channel, audience, format, budget, status.
- “Prepare launch package” creates an owner approval; it does not publish.

---

## 8. Video Production Studio

- Storyboard strip with shot, duration, status.
- Timeline with scenes, voice, music, captions.
- Rights and consent checklist.
- Review gate: script, rough cut, final cut, publish.
- No auto-publish.

---

## 9. Engineering workspace

### 9.1 Purpose

Expose code, tasks, tests, and build evidence without becoming an IDE clone.

### 9.2 Composition

```text
┌─────────────────────────────────────────────────────────────┐
│ Project / branch / environment        Build evidence        │
├──────────────┬──────────────────────────────┬───────────────┤
│ Task graph   │ Diff / file / test output    │ Checks        │
│              │                              │ tests         │
│              │                              │ security      │
│              │                              │ a11y          │
├──────────────┴──────────────────────────────┴───────────────┤
│ Evidence strip: commit, test run, container, timestamp       │
└─────────────────────────────────────────────────────────────┘
```

- Diff uses a quiet syntax palette, not neon.
- Test output is monospace with clear pass/fail marks and a summary.
- Build evidence is always visible: commit, test command, exit code, container image.
- “Deploy” is a gated action with environment and approval.
- A failed test is never shown as “complete”.

### 9.3 Mobile

Task list and checks first; diff opens in a full-width sheet. Test summary is a sticky
strip. No horizontal code scrolling without a clear affordance.

---

## 10. QA & Security Centre

- Findings list: severity, area, reproduction, evidence, status.
- Gate summary: quality, security, accessibility, performance.
- Residual risk register with owner acceptance.
- “Verify fix” creates a re-test task.
- A finding cannot be closed by the agent that introduced it.

---

## 11. Marketing & SEO workspace

- Channel plan with audience and budget.
- Content calendar with draft/review/approved/published states.
- Search evidence: query, volume source, difficulty source, date.
- Claim review: claim, source, status.
- Publish is an owner gate; no auto-publish.

---

## 12. Finance & Analytics workspace

- Ledger-style readouts, not a grid of cards.
- Every metric has a definition, source, period, and owner.
- Scenario comparison: base, upside, downside.
- Variance and unit economics.
- Payment/refund actions are owner-gated and visually distinct.
- No fabricated revenue or user numbers.

---

## 13. AI & Agent Control

- Agent roster with passport status, autonomy, health, assignment.
- Authority matrix: actions vs autonomy.
- Evaluation: tasks, success, rework, evidence completeness.
- Pause/disable/retire actions.
- “Create agent” requires a passport and owner approval.

---

## 14. AI Provider Connections

- Provider list with status, endpoint host, last check.
- Capability matrix per model.
- Model role assignments: primary chat, reasoning, coding, research, vision, embeddings,
  fallback.
- “Test connection” and “Discover models” actions.
- Credential entry is a secure form, never a chat bubble.
- Hosted provider use is explicitly enabled and labelled with cost tier.

---

## 15. Project & Business Management

- Portfolio timeline with stages and gates.
- Project rows with owner, stage, health, next decision.
- Dependency view.
- Risk and attention strip.
- “Open workspace” and “Review gate” actions.
- No duplicate project identity; `proj_` and `dproj_` are labelled.

---

## 16. Approval inbox and decision flow

### 16.1 List

- Pending first, then recent decisions.
- Row: request, action, requester, environment, age, risk.
- Filter: pending, approved, rejected, expired.
- A pending count is visible in the rail.

### 16.2 Decision surface

```text
Approval
  Title / action
  Requester / owner
  Environment / resource / scope
  Risk and evidence
  Expiry
  Decision reason
  [Reject] [Request changes] [Approve]
```

- Approve is primary only when the action is not destructive.
- Reject and Request changes are always available.
- Decision reason is required for reject.
- The owner sees exactly what will happen, where, and for how long.
- No auto-approval.

### 16.3 Mobile

Full-height sheet with the decision fixed at the bottom. The scope and evidence scroll
above. No tiny checkboxes.

---

## 17. Provider connection flow

1. Owner opens AI Provider Connections.
2. “Connect provider” opens a secure form: type, endpoint, credential reference.
3. Owner tests the connection.
4. TEJAURA discovers models and shows capabilities.
5. Owner assigns roles and saves.
6. The provider appears in chat model selection.
7. A failed test shows a sanitized error and does not save a broken provider.

No secret is displayed after submission. No model is called until the owner explicitly
tests it.

---

## 18. Mission creation flow

1. Owner selects “Plan” mode.
2. Owner states an objective.
3. TEJAURA asks at most three clarifying questions.
4. TEJAURA drafts scope, constraints, success criteria, budget, and task graph.
5. Owner reviews and approves the plan.
6. Work is queued; gates appear in the workstream.
7. Owner sees evidence and decides at each gate.

No mission auto-approves its own budget or external effect.

---

## 19. Responsive rules

| Element | Desktop | Tablet | Mobile |
|---|---|---|---|
| Rail | 72px icon rail | 64px icon rail | Bottom command bar |
| Context index | 288px, collapsible | Sheet | Full-height sheet |
| Workstream | 320px beside canvas | Disclosure below | Disclosure below |
| Composer | Inline | Inline | Sticky above bottom bar |
| Tables | Full ledger | Horizontal scroll with sticky first column | Stacked rows |
| Code | Split diff | Full-width sheet | Full-width sheet |
| Approval | Side panel | Sheet | Full-height sheet |
| Typography | Display 44 | Display 38 | Display 34 |

---

## 20. Review checklist

- [ ] One dominant idea per screen.
- [ ] No generic chat template.
- [ ] No metric-card grid.
- [ ] No gradients or glows.
- [ ] One ember primary action per surface.
- [ ] Evidence visible beside claims.
- [ ] Contextual panels, not permanent clutter.
- [ ] Mobile is a deliberate composition, not a shrunken desktop.
- [ ] Keyboard and touch paths are clear.
- [ ] Empty/loading/error/offline states are written.
- [ ] Owner gates are visually explicit.

---

## 21. Related documents

- [`00_DESIGN_DIRECTION.md`](00_DESIGN_DIRECTION.md)
- [`01_DESIGN_SYSTEM.md`](01_DESIGN_SYSTEM.md)
- [`03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md`](03_ACCESSIBILITY_AND_RESPONSIVE_REVIEW.md)
- [`preview.html`](preview.html)
- [`../core/06_BUSINESS_OPERATING_WORKFLOW.md`](../core/06_BUSINESS_OPERATING_WORKFLOW.md)
