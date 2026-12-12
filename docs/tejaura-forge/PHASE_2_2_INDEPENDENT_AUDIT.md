# Phase 2.2 — Independent Prototype Audit

**Status:** Owner-review ready, with the limitations listed at the end.
**Audit date:** 2026-12-11
**Baseline commit:** `0fb7235` (`control-panel-prototype`), with the Phase 2.2 fixes in the working tree.
**Prototype:** `prototype.html` / `src/prototype/*`
**Specification:** [`CONTROL_PANEL_UX_BLUEPRINT.md`](./CONTROL_PANEL_UX_BLUEPRINT.md)
**Permanent QA system:** [`PHASE_2_3_AUTOMATED_QA.md`](./PHASE_2_3_AUTOMATED_QA.md)

This audit was performed independently against the running production build. It does not
reuse the Phase 2.1 test conclusions. Every result below was produced by loading the
prototype in Chrome through the DevTools protocol, inspecting the rendered DOM, and
exercising the UI with real pointer and keyboard events where relevant.

No backend, model, agent, approval service, or database is connected. All records and
responses are local sample data.

---

## 1. Scope

| Area | Checked |
|---|---|
| Routes | `#/chat/:id`, `#/chat`, `#/projects`, `#/projects/:id`, `#/agents`, `#/agents?tab=models`, `#/agents/:id`, `#/approvals`, `#/settings`, `#/vault`, unknown route, unknown record routes |
| Viewports | 320, 375, 430, 768, 1024, 1440 px |
| Themes | Dark and light |
| Accessibility | Skip link, route focus, headings, labels, contrast, touch targets, menus, dialogs, mobile drawer, tablist, live regions |
| Interaction | Send, stop, concurrent sends, draft preservation, reset, archive/restore, delete, copy link, agent picker, filters, invalid routes |
| Build | `npm run lint`, `npm run build` |

---

## 2. Defects found and fixed

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | High | A single `sendingId`/`timerRef` was shared by every conversation. Sending in a second conversation could stop the first timer or clear the wrong sending state. | Replaced with `sendingIds` and a per-conversation `Map` of timers in `PrototypeApp.tsx`. Delete/reset clear the matching timer. |
| 2 | High | “New chat” called `setDraft('')`, so an in-progress draft was destroyed when the owner opened a new chat. | Removed the draft clear. Drafts are keyed per conversation and the new-chat draft is preserved. |
| 3 | High | “Stop” operated on the single global sending state, not the conversation being viewed. | `stopResponse(conversationId)` now stops only the requested conversation and appends the stop notice there. |
| 4 | Medium | Menus had no focus management or arrow-key navigation; opening a menu left focus behind it. | Added a shared `Menu` primitive in `Ui.tsx` with initial focus, ArrowUp/Down, Home/End, Escape/Tab close, and focus return. Applied to conversation, header, account, destination, and agent menus. |
| 5 | Medium | Dialog focus was inconsistent and the page behind a modal could still scroll. | Modal now focuses `[data-autofocus]` or the first focusable control, traps Tab at the ends, locks body scroll, and restores focus on close. |
| 6 | Medium | The mobile history drawer left the main application exposed to assistive technology. | The main column receives `aria-hidden` and `inert` while the drawer is open; the drawer keeps its own focus trap and restores focus to the trigger. |
| 7 | Medium | The skip link said “Skip to conversation” on every route, was only 20 px tall when focused, and initial main focus meant the first Tab did not reach it. | New `.tj-skip` styles give a 44 px focused target; label is “Skip to main content”; initial main focus is skipped so the first Tab reaches the link. Route changes still focus the main region. |
| 8 | Medium | Agent/Models tabs had `role="tab"` without tab keyboard behaviour or a tab panel. | Added `id`, `aria-controls`, roving `tabIndex`, ArrowLeft/Right/Home/End handling, and a labelled `role="tabpanel"` region. |
| 9 | Medium | “Active sample work” cards overflowed or clipped at 320 px. | Cards now use `grid-cols-1` below `sm`, `min-w-0`, and a stacked title/status layout on narrow screens. |
| 10 | Medium | The new-chat composer placeholder was clipped to two lines at 320 px. | Shortened to “Ask TEJAURA…” and kept the full `aria-label="Message composer"`. |
| 11 | Medium | An archived conversation's header menu still offered “Archive” instead of “Restore”. | Label now follows `conversation.archived`. |
| 12 | Low | Many 10 px metadata labels were small and some tertiary text sat close to the 4.5:1 contrast boundary. | Metadata raised to 11 px; `--tj-text-tertiary` adjusted in both themes. Measured ratios are now 4.90–5.17 (dark) and 4.77–5.36 (light) against the three surfaces. |
| 13 | Low | Opening an agent-specific chat did not restore the selected agent chip. | Conversations store `agentName`; `ChatScreen` initialises and updates the chip from it. |
| 14 | Low | `@google/genai` was declared but never imported. | Removed from `package.json` and `bun.lock`. Reinstall will remove the installed copy. |
| 15 | Low | Opening a conversation or new chat left focus on the main region; keyboard users had to tab through the shell to reach the composer. | Desktop pointer/keyboard navigation now focuses the composer after the route change. The first page load is left untouched so the skip link remains the first Tab stop. Mobile does not auto-focus the composer, avoiding an unsolicited keyboard. |

---

## 3. Verification results

### 3.1 Responsive layout

`66` route/viewport combinations were checked: 11 routes × 6 widths. A check failed if
`document.documentElement.scrollWidth > innerWidth` or if any visible element inside
`main` extended beyond the viewport.

```text
{ "checks": 66, "failures": [] }
```

Widths: 320, 375, 430, 768, 1024, 1440 px.

### 3.2 Touch targets

At 320/375/430 px, all visible interactive controls measured at least 44 × 44 px. The
only reported exception is the skip link while it is intentionally visually hidden
(1 × 1 px). When focused it measures 168 × 44 px and is fully visible.

### 3.3 Contrast

| Theme | Tertiary text | Against canvas | Against surface | Against muted surface |
|---|---|---:|---:|---:|
| Dark | `rgb(125, 132, 146)` | 5.17 | 4.90 | 4.99 |
| Light | `rgb(100, 107, 120)` | 4.99 | 5.36 | 4.77 |

All measured values exceed 4.5:1 for normal text.

### 3.4 Accessibility signals

| Check | Result |
|---|---|
| Skip link is first Tab stop on load | Pass — focus lands on “Skip to main content” |
| Skip link target | Pass — activates `#prototype-main` and focuses the main region |
| Route change focus | Pass — main region focused after navigation |
| Composer focus after opening chat (desktop) | Pass — textarea focused after pointer or keyboard navigation |
| One `h1` per route | Pass |
| Unlabelled icon buttons | 0 |
| Inputs/selects/textareas without labels | 0 |
| Menus: initial focus, arrows, Home/End, Escape, focus return | Pass |
| Dialog: focus inside, Tab trap, body scroll lock, focus return | Pass |
| Mobile drawer: focus trap, background `inert`, `aria-hidden`, focus return | Pass |
| Agent/Models tablist: roving tab stop, arrows, Home/End, labelled panel | Pass |
| Live regions | Route announcement region and message `role="log"` present |
| Console errors/warnings across all routes | 0 |

### 3.5 Interaction checks

| Check | Result |
|---|---|
| Draft survives opening a new chat | Pass |
| Concurrent sends in two conversations | Pass — both conversations receive their own response |
| Stop response | Pass — only the active conversation is stopped; send control returns |
| Reset prototype | Pass — sample conversations restored, timers and sending state cleared |
| Archived conversation sidebar menu | Pass — Rename, Restore, Delete |
| Archived conversation header menu | Pass — Rename, Restore, Copy link, Delete |
| Agent picker | Pass — opens, ArrowDown moves focus, Escape closes |
| Project search and type/status filters | Pass — counts change correctly |
| Agent department filter | Pass — All 9, Engineering 4 |
| Invalid conversation/project/agent record | Pass — dedicated “not found” views with a back action |
| Unknown top-level route | Pass — falls back to the new-chat view |

### 3.6 Build

```text
npm run lint   # tsc --noEmit: pass
npm run build  # vite build: pass
```

---

## 4. Owner-review screenshots

All screenshots are from the current build in this audit.

| File | View |
|---|---|
| [`screenshots/main-chat-dark.png`](./screenshots/main-chat-dark.png) | Focused chat, desktop dark, 1440 px |
| [`screenshots/project-history.png`](./screenshots/project-history.png) | Project History list, desktop dark |
| [`screenshots/project-detail.png`](./screenshots/project-detail.png) | Project detail, desktop dark |
| [`screenshots/ai-agents.png`](./screenshots/ai-agents.png) | AI & Agents, Agents tab |
| [`screenshots/ai-models.png`](./screenshots/ai-models.png) | AI & Agents, Models tab |
| [`screenshots/agent-detail.png`](./screenshots/agent-detail.png) | Agent detail |
| [`screenshots/approvals.png`](./screenshots/approvals.png) | Approvals |
| [`screenshots/settings.png`](./screenshots/settings.png) | Settings |
| [`screenshots/secret-vault.png`](./screenshots/secret-vault.png) | Secret Vault |
| [`screenshots/light-theme.png`](./screenshots/light-theme.png) | Focused chat, light theme |
| [`screenshots/chat-1024.png`](./screenshots/chat-1024.png) | Focused chat, 1024 px |
| [`screenshots/mobile-layout.png`](./screenshots/mobile-layout.png) | Focused chat, 375 px |
| [`screenshots/mobile-new-chat.png`](./screenshots/mobile-new-chat.png) | New chat, 375 px |
| [`screenshots/mobile-history.png`](./screenshots/mobile-history.png) | Mobile history drawer |
| [`screenshots/mobile-project-detail.png`](./screenshots/mobile-project-detail.png) | Project detail, 375 px |
| [`screenshots/mobile-secret-vault.png`](./screenshots/mobile-secret-vault.png) | Secret Vault, 375 px |

---

## 5. Design-token note

`src/prototype/prototype.css` defines a complete light/dark token set for canvas,
surfaces, text, borders, accent, status colours, focus, and shadow. The blueprint table
that says “only font variables” describes the pre-prototype baseline, not this build.
Two modal/toast shadow values remain inline `rgba(...)`; they are the only hard-coded
colour values left in the prototype components.

---

## 6. Limitations and residual risks

1. **Prototype only.** No model, agent runtime, approval service, database, or network
   action is connected. Sample data must not be read as live status.
2. **Browser-based audit.** Results come from Chrome and the DevTools protocol. No NVDA,
   JAWS, VoiceOver, TalkBack, or physical-device pass was performed.
3. **No committed automated UI suite.** The audit scripts were ad hoc and are not part of
   the repository test suite. Build/typecheck are the only committed automated checks.
4. **Mobile composer focus.** Mobile intentionally does not auto-focus the composer, to
   avoid opening the on-screen keyboard on navigation. Desktop does auto-focus it.
5. **Dependency cleanup.** `@google/genai` is removed from the manifests. An existing
   `node_modules` tree may still contain it until the next clean install.
6. **No production approval.** Passing this audit means the prototype is ready for owner
   review, not that it is production-ready or secure for live data.
