# TEJAURA — Control Panel UX Blueprint (Phase 1)

**Status:** UX specification only. This document does **not** claim that the chat-first
interface exists.

**Inspected implementation:** React 19 + Vite + TypeScript + Tailwind CSS 4 owner control
plane in `src/`, backed by the existing Express/SQLite control plane. The current UI is a
governance dashboard, not a chat application.

**Design target:** A premium, minimalist, chat-first AI operating interface that feels
immediately familiar to people who use modern AI chat products, while preserving TEJAURA's
owner authority, approvals, audit, and existing backend contracts.

---

## 1. Design philosophy

TEJAURA should feel calm, precise, and trustworthy. The interface is a workspace, not a
dashboard and not a showcase.

### Principles

1. **Minimalist, never empty.** Every screen has one clear purpose and enough context to act.
2. **Powerful, never overwhelming.** Advanced operations exist, but they are progressively
   disclosed. The default surface is conversation.
3. **Beautiful through restraint.** Typography, spacing, and hierarchy carry the design.
   No decorative gradients, glass panels, floating cards, or ornamental charts.
4. **Predictable navigation.** The same action always behaves the same way. Pages are pages;
   panels are panels; dialogs are dialogs.
5. **Comfortable for long sessions.** Low visual noise, readable line length, soft contrast,
   stable layout, and no aggressive animation.
6. **Mobile-first, desktop-excellent.** The phone is a first-class control device; desktop
   adds a persistent history rail and optional context panel.
7. **Immediate feedback.** Sending, streaming, saving, approving, and failing are visible
   without a full-page spinner.
8. **No fake affordances.** If a feature is not implemented, it is disabled with an honest
   explanation; it is never simulated as working.

### What this is not

- Not a copy of Apple's proprietary layouts, icons, or visual assets.
- Not a statistics dashboard.
- Not an autonomous-agent control room with dozens of permanent panels.
- Not a replacement for the owner approval model.
- Not a reason to rewrite the existing backend.

---

## 2. Current implementation baseline

| Area | Current state | Status |
|---|---|---|
| Framework | React 19, Vite, TypeScript, Tailwind CSS 4 | **VERIFIED** |
| Icons | `lucide-react` | **VERIFIED** |
| Animation library | `motion` is declared but not imported in `src/` | **VERIFIED (unused)** |
| App shell | `src/App.tsx` uses `activeTab` state, not URL routes | **VERIFIED** |
| Navigation | 12 views in a left rail; 5 mobile bottom tabs; paired sub-switchers | **VERIFIED** |
| Default screen | `OverviewView` dashboard with metric cards | **VERIFIED** |
| Chat | No chat, conversation, message, or streaming UI | **NOT IMPLEMENTED** |
| Chat backend | No conversation/message API in `src/api/client.ts` or server routes | **NOT IMPLEMENTED** |
| Project history | `ProjectsManagementView` manages projects/sites; not a separate history page | **PARTIAL** |
| AI & Agents | `AgentsManagementView` and `AIWorkforceView` exist as separate tabs | **VERIFIED** |
| Design tokens | Only font variables in `src/index.css`; colors are hard-coded Tailwind arbitrary values | **PARTIAL** |
| Themes | Dark-only; no light theme or theme switch | **NOT IMPLEMENTED** |
| Shared UI primitives | Views are large files; no shared Button/Dialog/Menu/Tooltip library | **NOT IMPLEMENTED** |
| Accessibility | Many `aria-*`/`role` attributes and 44px targets exist; no route focus management or dialog primitive | **PARTIAL** |
| Fonts | Plus Jakarta Sans + JetBrains Mono loaded from Google Fonts | **VERIFIED** |
| Auth screen | `AuthScreen` supports setup/login/recovery/MFA | **VERIFIED** |

**Important:** the existing `OverviewView` is useful but should become a secondary
operations page. The new default route should be the conversation surface.

---


### 2.1 Engineering constraints

- Keep the existing React 19 + Vite + TypeScript + Tailwind 4 + lucide-react stack.
- Reuse existing views and API methods; do not replace `AIWorkforceView`,
  `AgentsManagementView`, `ApprovalInboxView`, `TaskCenterView`, or
  `ProjectsManagementView` wholesale.
- Keep authentication, CSRF, session, policy, approval, audit, and owner-gating behavior
  unchanged.
- Do not change database schemas or backend contracts in the UX design task. Any
  conversation/message API is an additive, separately reviewed implementation.
- Do not add a paid dependency or a paid font/service.
- Do not add a second animation library; the existing `motion` package is unused and the
  proposed motion can be implemented with CSS transitions.
- Use the existing icon library; do not introduce a second icon set.
- The chat surface is a proposal/assistant surface, not an authority. It cannot approve or
  execute L3/L4 actions.

## 3. Main-screen information architecture

### Desktop (≥ 1024px)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ TEJAURA       [ AI & Agents ]                    [ Project History ]   [◉]  │
├───────────────────┬──────────────────────────────────────────────────────────┤
│ + New chat        │  Conversation title                            [⋯]       │
│ Search…           │                                                          │
│                   │  Assistant: concise answer, citations, status            │
│ Pinned            │                                                          │
│  • Conversation   │                              User: message               │
│ Today             │                                                          │
│  • Conversation   │  [Mission draft card / approval request / task link]     │
│ Yesterday         │                                                          │
│  • Conversation   │                                                          │
│                   │  ┌────────────────────────────────────────────────────┐  │
│ ─────────────     │  │ Ask TEJAURA…                    [attach] [send ↑] │  │
│ Approvals   2     │  └────────────────────────────────────────────────────┘  │
│ More              │  Actions that change things require owner approval.      │
│ Account           │                                                          │
└───────────────────┴──────────────────────────────────────────────────────────┘
```

### Mobile (< 768px)

```text
┌──────────────────────────────────────┐
│ ☰  TEJAURA          [Projects]  [◉] │
│ [ AI & Agents ]                      │
├──────────────────────────────────────┤
│  Conversation title                  │
│                                      │
│  Assistant answer                    │
│  with citations                      │
│                                      │
│                       User message   │
│                                      │
│  [Approval request card]             │
│                                      │
│                                      │
├──────────────────────────────────────┤
│ Ask TEJAURA…             [attach][↑] │
│ Actions require owner approval.      │
└──────────────────────────────────────┘
```

### Regions

| Region | Purpose | Persistent? |
|---|---|---|
| Top bar | Brand, AI & Agents, Project History, account | Yes |
| Left rail | New chat, search, conversation history, account/settings | Desktop; drawer on mobile |
| Main column | Active conversation, empty state, or page content | Yes |
| Composer | Message input, attachments, send/stop | Sticky at bottom of chat |
| Context drawer | Optional project/agent/approval context | Desktop overlay or right panel |
| Mobile drawer | Conversation history | Overlay, closes on navigation |
| Mobile bottom nav | Chats, Projects, Agents | Only on primary tabs; hidden in focused chat if space is tight |

### Primary destinations

| Destination | Route | Type | Notes |
|---|---|---|---|
| Chat home | `/` or `/chat` | Page | Empty state + composer |
| Conversation | `/chat/:conversationId` | Page | Deep-linkable |
| Project History | `/projects` | Page | Separate from chats |
| Project detail | `/projects/:projectId` | Page | Existing project management data |
| AI & Agents | `/agents` | Page | Agent roster + active runs |
| Agent detail | `/agents/:agentId` | Page | Capabilities, history, recent tasks |
| Approvals | `/approvals` | Page | Existing approval inbox |
| Task Center | `/tasks` | Page | Existing task center |
| Settings | `/settings` | Page | Profile, security, preferences |
| Models & Workers | `/models` | Page | Existing view |
| Policy | `/policy` | Page | Existing view |
| Audit | `/audit` | Page | Existing view |
| System Admin | `/admin` | Page | Existing view |

**No route should be a dead end.** Every page has a back affordance or a primary
destination in the top bar/sidebar.

---

## 4. Top bar

Height: **56px desktop**, **56px mobile** plus safe-area inset.

### Left

- Mobile: menu button (opens conversation drawer), TEJAURA wordmark.
- Desktop: compact TEJAURA wordmark; no large logo block.
- The wordmark returns to `/` (chat home).

### Center / primary navigation

- **AI & Agents** horizontal button with a small `Sparkles`/`Bot` icon.
- Desktop: text + icon, sits after the brand, visually secondary to chat.
- Mobile: compact pill under the top row or an icon+label button; it must remain reachable
  without opening the history drawer.
- Clicking opens the **AI & Agents page**, not a modal.
- The composer also has an **agent chip** for the active agent; clicking it opens a small
  panel, not the full page.

### Right

- **Project History** text button with `FolderKanban`/`History` icon.
- **Approvals** icon button with a count badge; only shown when pending approvals exist.
- **Account avatar** (initials or owner image) opens an account menu:
  - Profile & Security
  - Settings
  - Sign out
- On mobile, Project History becomes an icon button with an accessible label; the account
  menu holds less-frequent items.

### Rules

- Do not put more than four top-level actions in the top bar.
- Do not use a hamburger on desktop.
- Do not hide pending approvals behind a menu; the badge must be visible.
- The top bar is flat: one background, one bottom border, no blur/glass.

---

## 5. Left rail and chat history

### Width and structure

- Desktop expanded: **272px**.
- Desktop collapsed (optional later): **72px** icon rail.
- Mobile: hidden by default; opens as a **drawer** from the left with a scrim.
- The rail scrolls independently; the composer and main chat do not scroll with it.

### Contents

1. **New chat** button (primary, full width).
2. **Search conversations** field.
3. **Pinned** conversations (optional, max 5 visible).
4. **Today**, **Yesterday**, **Previous 7 days**, **Older** groups.
5. Bottom utility area:
   - Approvals with pending count.
   - More (opens a menu: Tasks, Models, Policy, Audit, Admin).
   - Account row: avatar, owner name, settings icon.

### Conversation item

```text
┌────────────────────────────────────┐
│  Title of the conversation      ⋯  │
│  2h ago · Project: AI ATLAS        │
└────────────────────────────────────┘
```

- Height: 52–56px minimum.
- One line of title, one line of metadata.
- Active state: subtle accent-soft background + 2px inset accent bar or left border; no
  heavy shadow.
- Hover/focus: neutral surface; action menu appears on hover/focus, but is always reachable
  by keyboard.
- Long titles truncate with ellipsis; full title in tooltip/accessible name.
- Status dot only when meaningful (e.g., waiting for approval); never decorative.

### Conversation naming

- A new conversation is titled **“New chat”** until the first user message.
- After the first assistant response, auto-title from the first user message:
  - trim, collapse whitespace, remove trailing punctuation;
  - max 56 characters;
  - fallback: “Untitled conversation”.
- The owner can rename at any time.
- Renaming does not change the URL or message history.
- Project-linked conversations show the project name as metadata, not as the title.

### Search

- Desktop: search field at top of rail; `⌘K` / `Ctrl+K` focuses it.
- Mobile: search icon opens a search sheet.
- Debounce 150ms; search titles and message text (server-side when available).
- Results grouped by conversation; matched text is highlighted.
- Empty query restores grouped history.
- No results: “No conversations match ‘…’” with a clear action.
- Search must be scoped to the owner and must not leak archived/other-project conversations
  unless the filter explicitly includes them.

### Rename, archive, delete

| Action | Behaviour |
|---|---|
| **Rename** | Inline edit in the list or title; Enter/blur saves; Esc cancels; empty name rejected. |
| **Archive** | Removes from the default list; shows a toast with Undo; archived items appear under “Archived” filter. |
| **Delete** | Opens a confirmation dialog: “Delete this conversation? This cannot be undone.” Destructive action is visually distinct; focus starts on Cancel. |
| **Restore** | Archived items can be restored from the Archived filter. |
| **Open** | Navigates to `/chat/:id`; loads messages; preserves draft; focuses composer. |

Deleting the active conversation navigates to `/chat` and shows a neutral toast. Do not
delete a conversation while a message is streaming without confirming; stop the stream
first.

### Empty and loading states

- **No conversations:** “No conversations yet” + “Start a new chat” button.
- **Loading:** 3–5 skeleton rows matching item height; no spinner-only screen.
- **Error:** inline banner at top of rail with Retry; existing history remains visible.
- **Offline:** “You’re offline. History may be stale.” Cached items remain readable; new
  messages are disabled or queued with a clear label.

---

## 6. Main conversation area

### Layout

- Message column max width: **760px**; centered in the main pane.
- Horizontal padding: 24px desktop, 16px mobile.
- Composer max width: 760px; aligned with messages.
- The conversation header is minimal: title, optional project chip, overflow menu.
- No page-level card around the conversation.

### Message types

| Type | Appearance | Behaviour |
|---|---|---|
| **User message** | Right-aligned, soft accent surface, 16px radius | Copy; edit only if product supports regeneration |
| **Assistant message** | Left-aligned, plain text on canvas, no heavy bubble | Copy, retry, cite sources |
| **System/status** | Centered, small muted text | Non-interactive; e.g., “Conversation archived” |
| **Tool activity** | Compact row with icon + verb + result | Expand for details; never pretend a tool ran |
| **Mission draft** | Inline bordered card with objective, scope, budget, “Review mission” | Opens mission review; does not execute |
| **Approval request** | Inline card with action, resource, environment, reason, “Review approval” | Opens Approval Inbox; owner-only |
| **Error** | Inline error block with code and Retry | Does not erase the user message |
| **Citation** | Small source chip/list under assistant text | Opens source details in a side panel |

### Message rendering rules

- Assistant text uses readable prose width; code blocks use mono and a copy button.
- Markdown is sanitized; raw HTML is never rendered.
- Long messages collapse with “Show more” only after a reasonable threshold (e.g., 24
  lines); the full content remains accessible.
- Timestamps are available on hover/focus or in the message menu, not repeated on every
  message.
- Streaming text is announced politely; do not move focus during streaming.
- A stopped/failed stream leaves the partial text and a clear “Response stopped” state.
- No fake typing indicators that imply work is happening when no request is active.

### Empty state

```text
What should we work on?

Ask TEJAURA to research, plan, build, or review something.
[Research a market] [Draft a product plan] [Review a project]
```

- One short headline, one sentence, three suggestion chips.
- No metric cards, no decorative illustration, no fake conversation.
- Suggestions insert text into the composer; they do not auto-send.

### Conversation header

- Title (editable by owner).
- Optional project chip: `AI ATLAS` with a link to `/projects/:id`.
- Overflow menu: Rename, Archive, Delete, Copy link.
- No large action toolbar; operations live in the overflow menu.

---

## 7. Composer

### Anatomy

```text
┌──────────────────────────────────────────────────────────────┐
│ [Agent chip] [Project chip]                                  │
│ Ask TEJAURA to research, plan, build, or review…             │
│                                                              │
│ [Attach] [Model/context]                         [Stop] [↑]  │
└──────────────────────────────────────────────────────────────┘
```

- Minimum height: 56px; auto-grow to 8 lines; then internal scroll.
- Rounded 16px; 1px border; flat surface; no glass.
- Send button: 40–44px circle/square; disabled when empty or offline.
- Stop button replaces Send while streaming.
- Attachments: file picker, drag/drop on desktop, paste image where supported; show chips
  with remove; upload progress; size/type errors inline.
- Agent chip: shows the active agent or “Auto”; opens a compact panel to choose an agent.
- Project chip: optional; links the conversation to a project; never changes project
  permissions.
- Helper line below: “Actions that change things require owner approval.” Do not repeat it
  on every message; show it in the composer and in approval cards.

### Keyboard

| Shortcut | Action |
|---|---|
| `Enter` | Send (when composer focused) |
| `Shift+Enter` | New line |
| `⌘Enter` / `Ctrl+Enter` | Send from anywhere in composer |
| `Esc` | Close panel/dialog; if streaming, focus Stop (do not silently cancel) |
| `⌘K` / `Ctrl+K` | Search conversations |
| `⌘Shift+O` / `Ctrl+Shift+O` | New chat |
| `↑` on empty composer | Edit last user message only if supported; otherwise no-op |

Do not use `Enter` to send on mobile if the keyboard’s return key is needed for new lines;
use the explicit Send button and keep `Shift+Enter` behavior consistent.

### Drafts

- Drafts persist per conversation in local storage or server draft state.
- Switching conversations does not lose an unsent draft.
- A draft is not a message; it is never sent automatically.
- If the user signs out, clear drafts unless the owner explicitly opts into local drafts.

### Send behavior

1. Validate non-empty, size, attachment state.
2. Optimistically append the user message with a `pending` state.
3. POST to the conversation endpoint with an idempotency key.
4. Stream the assistant response.
5. Mark the user message `sent`; on failure, show Retry and keep the text.
6. Any proposed action is rendered as a draft/approval card, never executed inline.

---

## 8. Project History

Project History is a **separate page**, not the conversation list.

### Entry

- Top-right **Project History** button.
- Route `/projects`.
- Mobile: icon button with accessible label “Project History”.

### Page structure

```text
Project History
Projects are long-lived records, separate from chat conversations.

[Search projects…] [All types ▾] [All environments ▾] [New project]

AI ATLAS
Product · Production · Healthy · Updated 2h ago          [Open →]
TEJAURA Model Vault
Platform · Staging · 1 approval pending                  [Open →]
Future TEJAURA product
Experiment · Sandbox · Draft                             [Open →]
```

### Rules

- Project rows use a conversation-list rhythm: one primary line, one metadata line, one
  trailing action.
- Do **not** mix conversations into this page.
- Do **not** show a project as a chat bubble.
- Search by name, slug, domain, description.
- Filters: type, environment, status, pending approval.
- Empty: “No projects yet” + “Create project”.
- Loading: skeleton rows.
- Error: inline banner + Retry.
- Clicking a row opens `/projects/:id` (existing project detail/management).
- A project with a pending approval shows a status chip and links to `/approvals`.
- Project examples are illustrative; do not hard-code fake projects in production.

### Data sources

**Existing:** `GET /api/projects` returns managed projects with name, slug, type,
environment, deployment status, health, assigned agents, recent changes/errors, and pending
approval ID. `GET /api/stage46/projects` returns delegation objectives.

**Proposed:** a read-only `ProjectHistoryItem` adapter that maps existing records to the
list view. It must not merge a Stage 4.6 objective into a managed project unless the records
are explicitly linked. If no link exists, show the objective as a separate “Objective”
record or omit it from Project History.

---

## 9. AI & Agents navigation

### Top button

- **AI & Agents** is a top-level horizontal button, not a permanent dashboard.
- Clicking opens `/agents`.
- It does not replace the conversation; it is a peer destination.

### Agents page

```text
AI & Agents
[All] [Strategy] [Engineering] [Design] [Research] [Quality] [Security] …

Active runs (2)
  Engineering · Task “Landing page” · Running · 4m
  QA · Review “Checkout” · Waiting for approval

Agents
  CEO Strategy       L2   Healthy   3 tasks    [Open]
  Engineering        L2   Healthy   12 tasks   [Open]
  QA Reviewer        L1   Healthy   8 tasks    [Open]
```

- Department chips filter the list.
- Active runs show real task state; no fake progress.
- Agent rows show role, autonomy, health, recent verified completion, and current task.
- Clicking an agent opens `/agents/:id` with capabilities, recent runs, approvals, and
  execution history.
- The existing `AgentsManagementView` and `AIWorkforceView` can be reused inside tabs or
  detail pages; do not duplicate their API calls.
- The composer’s agent chip opens a compact selection panel, not the full page.

---

## 10. Navigation and interaction specification

### Page vs panel vs dialog

| Surface | Type | Why |
|---|---|---|
| Conversation | Page | Deep-linkable, back/forward, shareable |
| Project History | Page | Long-lived records, search/filter |
| Project detail | Page | Existing management surface |
| AI & Agents | Page | Roster and active runs |
| Agent detail | Page | History/capabilities |
| Approvals | Page | Owner decision workflow |
| Settings | Page | Stable configuration |
| Conversation history | Panel/drawer | Contextual navigation |
| Agent picker | Panel | Lightweight selection |
| Project context | Panel | Optional side context |
| Rename | Inline | Low-friction |
| Delete | Dialog | Destructive confirmation |
| Command palette | Dialog | Keyboard-first search |
| Attachment preview | Dialog/panel | Focused preview |
| Toast | Transient | Feedback/undo |

### Back behaviour

- Browser back/forward must work for all pages; do not trap the user in a single state.
- A page header back button returns to the logical parent:
  - conversation → chat home/history;
  - project detail → project history;
  - agent detail → agents;
  - settings subpage → settings.
- Panels/dialogs close on Esc, scrim click (non-destructive only), or explicit Close.
- Destructive dialogs do not close on scrim click.
- Back from a conversation with an unsent draft preserves the draft; it does not silently
  discard it.
- If the user opens a conversation from search, back returns to search results with the
  query preserved.

### Loading, error, empty, offline

| Surface | Loading | Empty | Error | Offline |
|---|---|---|---|---|
| Chat list | Skeleton rows | “No conversations yet” | Inline retry banner | Cached list + offline label |
| Conversation | Message skeletons | Welcome state | Inline error + Retry | Disable send; show queued/draft state |
| Project History | Skeleton rows | “No projects yet” | Inline retry | Cached list + label |
| Agents | Skeleton rows | “No agents active” | Inline retry | Last known state + stale label |
| Approvals | Skeleton rows | “No pending approvals” | Inline retry | Read-only cached state |
| Search | Inline progress | “No matches” | Inline retry | Search local cache only |

No full-screen spinner for a section that can show a skeleton. No blank white screen.

### Focus and keyboard

- On route change, focus the page heading or main region, not the browser body.
- On opening a dialog, focus the first meaningful control; trap focus; restore focus on
  close.
- On opening a panel, focus its heading/close button; Esc closes.
- Conversation list supports arrow-key navigation and Enter to open.
- All icon-only buttons have `aria-label`.
- Skip link: “Skip to conversation”.
- `prefers-reduced-motion` disables page/slide animations.

---

## 11. Responsive behaviour

### Breakpoints

| Name | Width | Layout |
|---|---|---|
| Mobile | 0–767px | Single column; top bar; history drawer; composer sticky; bottom nav on primary tabs |
| Tablet | 768–1023px | Single column; history drawer/overlay; optional compact rail |
| Desktop | 1024–1279px | Persistent 248px history rail; chat max 760px; context drawer overlay |
| Wide | ≥1280px | 272px rail; 760px chat; optional 320px context panel |

### Mobile specifics

- Top bar 56px + safe area.
- History drawer width: `min(88vw, 340px)`.
- Composer fixed above the keyboard; use `env(safe-area-inset-bottom)`.
- Touch targets ≥44×44px; no hover-only actions.
- Message actions use a long-press/menu or an always-visible overflow button.
- Bottom nav: Chats, Projects, Agents; Approvals accessible from top bar badge/menu.
- Avoid horizontal scrolling; code blocks scroll internally.
- Test at 320px, 375px, 390px, 430px, 768px, 1024px, 1440px.

### Desktop specifics

- Left rail persistent; main column centered.
- Context panel optional; do not reserve width when closed.
- Hover states are enhancements; keyboard/focus states are required.
- Max text width 760px; do not stretch chat to the full 4K width.

---

## 12. Visual system

### 12.1 Typography

Font families:

- UI: **Plus Jakarta Sans** (existing), fallback system sans.
- Code/metrics: **JetBrains Mono** (existing), fallback monospace.

Scale:

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `text-display` | 28 / 36 | 600 | Empty-state headline only |
| `text-h1` | 24 / 32 | 600 | Page title |
| `text-h2` | 20 / 28 | 600 | Section title |
| `text-h3` | 16 / 24 | 600 | Card/row title |
| `text-body` | 15 / 24 | 400 | Chat and prose |
| `text-body-mobile` | 16 / 26 | 400 | Chat on mobile |
| `text-ui` | 13 / 18 | 500 | Controls, metadata |
| `text-caption` | 12 / 16 | 500 | Secondary metadata |
| `text-micro` | 11 / 14 | 500 | Dense labels; use sparingly |
| `text-mono` | 12 / 18 | 400/500 | Code, IDs, metrics |

Rules:

- Body text never below 14px on mobile; 15px preferred.
- Do not use all-caps for sentences; uppercase only for short labels (e.g., status).
- Maximum 3 weights per screen: 400, 500, 600.
- Letter spacing: normal for body; `-0.01em` for large headings; no wide tracking except
  micro labels.

### 12.2 Spacing

Base unit: **4px**.

| Token | Value | Use |
|---|---|---|
| `space-1` | 4 | Icon/text gap |
| `space-2` | 8 | Compact padding |
| `space-3` | 12 | Control padding |
| `space-4` | 16 | Standard padding |
| `space-5` | 20 | Section padding |
| `space-6` | 24 | Page padding |
| `space-8` | 32 | Section gap |
| `space-10` | 40 | Large gap |
| `space-12` | 48 | Page top spacing |
| `space-16` | 64 | Empty-state breathing room |

Layout constants:

- Top bar: 56px.
- Left rail: 272px wide; 16px inner padding.
- Chat column: 760px max; 24px horizontal padding.
- Composer: 760px max; 16px inner padding; 56px min height.
- Context panel: 320px.
- Mobile page padding: 16px; desktop 24–32px.

### 12.3 Colour

Use flat colours; no gradients, no glass, no glow. Colour communicates state and hierarchy,
not decoration.

#### Light theme

| Token | Value | Use |
|---|---|---|
| `--tj-canvas` | `#F7F7F3` | Page background |
| `--tj-surface` | `#FFFFFF` | Main surfaces |
| `--tj-surface-raised` | `#FCFCFA` | Menus, popovers |
| `--tj-surface-muted` | `#F1F2EE` | Secondary rows, hover |
| `--tj-text` | `#17191E` | Primary text |
| `--tj-text-secondary` | `#5D6370` | Secondary text |
| `--tj-text-tertiary` | `#878D99` | Metadata |
| `--tj-border` | `#E5E6E0` | Subtle borders |
| `--tj-border-strong` | `#D2D5CC` | Strong borders |
| `--tj-accent` | `#4F46E5` | Primary action/brand |
| `--tj-accent-hover` | `#4338CA` | Hover |
| `--tj-accent-soft` | `#EEF0FF` | Selected/soft background |
| `--tj-success` | `#137A5B` | Success text/icon |
| `--tj-warning` | `#9A5B00` | Warning text/icon |
| `--tj-danger` | `#B42318` | Destructive/error |
| `--tj-focus` | `#4F46E5` | Focus ring |

#### Dark theme

| Token | Value | Use |
|---|---|---|
| `--tj-canvas` | `#0B0D12` | Page background |
| `--tj-surface` | `#11141B` | Main surfaces |
| `--tj-surface-raised` | `#171B24` | Menus, popovers |
| `--tj-surface-muted` | `#0F1218` | Secondary rows, hover |
| `--tj-text` | `#F3F4F6` | Primary text |
| `--tj-text-secondary` | `#A8AEBA` | Secondary text |
| `--tj-text-tertiary` | `#7D8492` | Metadata |
| `--tj-border` | `#242A35` | Subtle borders |
| `--tj-border-strong` | `#343C4A` | Strong borders |
| `--tj-accent` | `#8B93FF` | Accent text/icon |
| `--tj-accent-solid` | `#4F46E5` | Primary button background |
| `--tj-accent-soft` | `#1B1F3A` | Selected/soft background |
| `--tj-success` | `#4CC79B` | Success text/icon |
| `--tj-warning` | `#F0B45A` | Warning text/icon |
| `--tj-danger` | `#FF8A80` | Destructive/error |
| `--tj-focus` | `#A5B4FC` | Focus ring |

Rules:

- Body text contrast ≥4.5:1; large text/UI ≥3:1.
- Do not use pure black/white for large surfaces; use near-black/near-paper.
- Status is never conveyed by colour alone; include text/icon.
- Accent is used for primary action, focus, and selection only.
- No more than one accent-filled button per region.

### 12.4 Borders and radii

- Border width: 1px.
- Radius:
  - 8px: buttons, inputs, small controls.
  - 12px: rows, cards, menus.
  - 16px: composer, panels, dialogs.
  - 999px: pills/avatars.
- Avoid nested cards. Use borders and spacing instead.
- No drop shadows on every card; use one subtle shadow only for overlays/dialogs.

### 12.5 Iconography

- Library: `lucide-react` (existing).
- Sizes: 16px inline, 18px controls, 20px navigation.
- Stroke: 1.75 (or library default; keep consistent).
- Icons are supporting, not the only label for destructive/important actions.
- Use familiar metaphors: history, folder, bot, plus, search, settings, arrow-left,
  chevron-down, more-horizontal, paperclip, send, stop.
- Do not mix filled and outline styles in the same context.

### 12.6 Motion

| Token | Duration | Use |
|---|---|---|
| `motion-fast` | 120ms | Hover, focus, message appear |
| `motion-base` | 180ms | Panel/drawer, page transition |
| `motion-slow` | 240ms | Dialog, larger layout change |

- Easing: `cubic-bezier(0.2, 0, 0, 1)` (ease-out).
- Page transition: opacity + 4px vertical shift; no slide across the whole screen.
- Drawer: translate X; scrim fade.
- Message: opacity + 2px shift; no bounce.
- Skeleton: subtle pulse; no shimmer gradient.
- Respect `prefers-reduced-motion`: remove transforms and shorten to 0ms/1ms.
- Never animate layout-critical dimensions (composer height can transition, but avoid
  jumping the message list).

---

## 13. Component guidelines

| Component | Variants | Key states | Rules |
|---|---|---|---|
| `AppShell` | desktop, mobile | loading, ready | Owns landmarks, skip link, theme class |
| `TopBar` | default, conversation | offline, streaming | Max four actions; no glass |
| `Sidebar` | expanded, drawer | loading, empty, error | Scrolls independently; focus trap in drawer |
| `NewChatButton` | primary | default, focus | Always visible at top of rail |
| `SearchField` | inline, sheet | idle, typing, no results | Debounce; clear button |
| `ConversationList` | grouped | loading, empty, error | Sections by date; no mixed projects |
| `ConversationItem` | default, active | hover, focus, menu | 52px min; truncation; accessible name |
| `ChatHeader` | default | editing title | Title + project chip + overflow |
| `MessageList` | default | streaming, error | `role="log"`, polite live region |
| `MessageItem` | user, assistant, system, tool, error | pending, sent, failed | No heavy bubbles for assistant |
| `MissionDraftCard` | compact | draft, needs review | Does not execute; opens review |
| `ApprovalCard` | compact | pending, approved, rejected, expired | Owner-only action; no inline approve |
| `Composer` | default, streaming, offline | empty, disabled, error | Auto-grow; send/stop; draft |
| `AttachmentChip` | file, image | uploading, ready, error | Remove; size/type feedback |
| `AgentChip` | auto, selected | default | Opens picker panel |
| `ProjectChip` | linked, none | default | Links; does not grant access |
| `ProjectHistoryPage` | list | loading, empty, error | Separate from chats |
| `ProjectRow` | default | hover, focus | One primary + one metadata line |
| `AgentsPage` | roster | loading, empty, error | Real state only |
| `AgentRow` | default | healthy, degraded, offline | No fake progress |
| `Dialog` | confirm, form | open, busy, error | Focus trap; restore focus |
| `Toast` | info, success, error, undo | visible | 4–6s; dismissible; not for critical errors |
| `StatusBadge` | neutral, info, success, warning, danger | — | Text + dot/icon; no colour-only |
| `Skeleton` | text, row, block | — | Match final layout; reduced motion |
| `EmptyState` | chat, history, projects, agents | — | Short copy + one action |
| `ErrorBanner` | inline, page | — | Human message + code + Retry |

### Shared primitive requirements

- One `Button` with `primary`, `secondary`, `ghost`, `danger` variants and `sm/md/lg`.
- One `IconButton` with mandatory `aria-label`.
- One `Dialog` with focus trap and scroll lock.
- One `Menu`/`Popover` with keyboard navigation and outside-click close.
- One `Tooltip` that is not the only label.
- One `StatusBadge` and one `Toast`.
- No new component library dependency; build these with React + Tailwind + lucide.

---

## 14. Accessibility requirements

Target: **WCAG 2.2 AA**.

1. **Landmarks:** one `<main>`, one `<nav aria-label="Primary">`, one
   `<aside aria-label="Conversation history">` where present.
2. **Headings:** one `h1` per page; logical order; page title reflects route.
3. **Focus:** visible 2px focus ring; never remove outline without replacement; focus moves
   to page heading on route change; dialogs trap and restore focus.
4. **Keyboard:** all actions reachable; no keyboard trap; Escape closes non-destructive
   overlays; arrow keys in lists/menus; Enter/Space activate.
5. **Screen readers:** message list is a log/live region; streaming announced politely;
   status badges have text; icons `aria-hidden` when decorative; icon-only buttons labelled.
6. **Contrast:** body text 4.5:1; large text/UI 3:1; focus ring 3:1 against adjacent colors.
7. **Target size:** 44×44px minimum on touch; 24×24px minimum on desktop pointer, with
   spacing.
8. **Text scaling:** usable at 200% zoom and 200% text size; no fixed-height clipping.
9. **Motion:** honor `prefers-reduced-motion`; no flashing; no auto-playing motion.
10. **Forms:** labels, descriptions, error associations (`aria-describedby`), inline
    validation, no placeholder-only labels.
11. **Status:** never colour-only; use text + icon.
12. **Timeouts:** session expiry is announced; drafts are not lost silently.
13. **Dialogs:** `role="dialog"`, `aria-modal="true"`, labelled title, initial focus,
    Escape behavior, focus return.
14. **Mobile:** no hover-only actions; safe-area padding; keyboard does not cover composer.
15. **Content:** sanitized markdown; links have discernible names; code blocks have language
    labels and copy buttons.

### Test matrix

- Keyboard-only pass for chat, history, project history, agents, settings.
- Screen reader smoke test (VoiceOver/TalkBack/NVDA) for message log, dialogs, menus.
- Contrast audit for both themes.
- 200% zoom and 320px width.
- Reduced-motion pass.
- Touch target audit on 375px and 430px.

---

## 15. Existing frontend gap analysis

| Target capability | Current state | Gap | Status |
|---|---|---|---|
| Chat-first home | Dashboard `OverviewView` is default | New default chat route and shell | **NOT IMPLEMENTED** |
| Conversation history | No conversation model/list | New conversation data model, API, list UI | **NOT IMPLEMENTED** |
| Message composer | No composer | New composer, streaming, attachments | **NOT IMPLEMENTED** |
| Conversation naming | No conversations | Auto-title + rename | **NOT IMPLEMENTED** |
| Search conversations | No search | Server/local search + UI | **NOT IMPLEMENTED** |
| Archive/delete | No conversations | Soft archive + confirm delete | **NOT IMPLEMENTED** |
| Project History | `ProjectsManagementView` management page | Separate list-first page and route | **PARTIAL** |
| AI & Agents top nav | Separate `Agents`/`AI Workforce` tabs | Top-level horizontal button + page | **PARTIAL** |
| Page/panel model | `activeTab` state, no URL routes | Router + back/forward + panels | **NOT IMPLEMENTED** |
| Mobile history | Bottom tabs + sub-switchers | Drawer + focused chat layout | **PARTIAL** |
| Light theme | Dark-only | Tokenized themes + switch | **NOT IMPLEMENTED** |
| Design tokens | Only fonts; hard-coded hex | Full token system | **PARTIAL** |
| Shared primitives | View-local markup | Button/Dialog/Menu/Toast/etc. | **NOT IMPLEMENTED** |
| Motion | `motion` unused; CSS transitions ad hoc | Tokenized, reduced-motion-aware motion | **PARTIAL** |
| Accessibility | Some ARIA, 44px targets | Route focus, dialog trap, live regions, contrast audit | **PARTIAL** |
| Chat backend | None | Additive conversation/message API + SSE | **NOT IMPLEMENTED** |
| Owner approvals | Existing Approval Inbox | Inline approval cards, no inline approve | **PARTIAL** |
| Project isolation | Existing project records | Ensure project history does not mix objectives | **PARTIAL** |
| No new paid dependency | Existing stack is free/open-source; `@google/genai` is declared but unused | Remove the unused SDK in Phase 0; do not add paid services | **PARTIAL** |

### Important non-gaps

- Authentication, CSRF, owner sessions, approval semantics, audit, and policy evaluation
  are already implemented and must not be changed by this UX work.
- The existing `AIWorkforceView`, `AgentsManagementView`, `ApprovalInboxView`,
  `TaskCenterView`, and `ProjectsManagementView` should be reused, not rewritten, unless a
  concrete accessibility or layout reason requires extraction.

---

## 16. Proposed data and API additions

These are **additive** and must not replace existing contracts. They are not implemented by
this document.

### Conversation model

```ts
interface Conversation {
  conversation_id: string;
  owner_id: string;
  title: string;
  project_id: string | null;
  agent_id: string | null;
  status: 'active' | 'archived';
  created_at: string;
  updated_at: string;
  last_message_at: string | null;
}

interface ConversationMessage {
  message_id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  status: 'pending' | 'streaming' | 'complete' | 'failed' | 'stopped';
  citations: Array<{ source_id: string; title: string; url: string | null }>;
  action_ref: {
    kind: 'mission_draft' | 'approval' | 'task' | 'project';
    id: string;
  } | null;
  created_at: string;
}
```

### Endpoints (proposed)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/conversations` | List owner conversations, with `q`, `archived`, `project_id` |
| `POST` | `/api/conversations` | Create a conversation (optional title/project) |
| `GET` | `/api/conversations/:id` | Conversation + messages |
| `PATCH` | `/api/conversations/:id` | Rename, archive/restore, link project |
| `DELETE` | `/api/conversations/:id` | Soft delete; owner only |
| `POST` | `/api/conversations/:id/messages` | Append user message; returns assistant stream/SSE |
| `POST` | `/api/conversations/:id/messages/:messageId/stop` | Stop generation |
| `GET` | `/api/conversations/search` | Search titles/messages |

### Streaming

- Prefer **Server-Sent Events** over WebSocket for one-way assistant streaming:
  same-origin, cookie auth, simple reconnect, no extra protocol.
- The POST creates the user message and returns a stream ID or starts an SSE response.
- Events: `message.start`, `message.delta`, `message.citation`, `message.action`,
  `message.done`, `message.error`.
- On reconnect, the client fetches the message state and resumes from the last complete
  event; do not duplicate the user message (idempotency key).
- If SSE is unavailable, fall back to polling with a visible “reconnecting” state.

### Safety rules

- A chat message is **not** an approval and cannot execute L3/L4 work.
- Any action card links to the existing mission/approval/task services.
- The server resolves owner identity; the client cannot set `owner_id`, `role`, approval
  status, autonomy, or scopes.
- Conversation data is owner-scoped and project-scoped; no cross-project retrieval.
- Attachments are uploaded to the existing artifact/workspace path with size/type limits;
  no arbitrary filesystem paths.
- Do not store secrets in message content; redact at write/read boundaries.
- Existing 64KB API limit should not be silently raised for chat; large content uses
  attachments/artifacts and a separate reviewed limit.

---

## 17. Implementation roadmap (small phases)

No completion dates are asserted.

### Phase A — Design tokens and shell foundation

**Scope**

- Add token variables in `src/index.css` (or a new `src/styles/tokens.css`) and map Tailwind
  theme colors/fonts.
- Add `AppShell`, `TopBar`, `Sidebar`, `MobileDrawer`, `SkipLink`.
- Keep existing views reachable under a temporary “More” menu.
- Add light/dark theme switch with persisted preference.

**Files (proposed)**

- `src/index.css`, `src/App.tsx`
- `src/components/shell/*`
- `src/components/ui/Button.tsx`, `IconButton.tsx`, `Dialog.tsx`, `Menu.tsx`,
  `Tooltip.tsx`, `Skeleton.tsx`, `StatusBadge.tsx`, `Toast.tsx`

**Acceptance**

- Desktop/mobile shell renders with no existing view regression.
- Theme switch works; contrast passes; no hard-coded page colors in new shell.
- Keyboard focus visible; skip link works.

### Phase B — Routing and navigation

**Scope**

- Add URL routes for chat, projects, agents, approvals, tasks, settings, existing operations.
- Replace `activeTab`-only navigation with route state while preserving current views.
- Recommended router: **React Router (MIT, free)** because the current state-only tabs
  cannot provide deep links, browser back/forward, or route-level focus restoration. If a
  dependency-free approach is mandatory, use a small History API router with the same route
  table; do not build a custom framework.
- Self-host Plus Jakarta Sans and JetBrains Mono if offline/third-party font requests are
  undesirable; do not add a paid font service.
- Add browser back/forward, page headings, focus management.
- Add top bar actions: AI & Agents, Project History, account menu, approval badge.

**Acceptance**

- Every existing view is reachable by URL.
- Back/forward works; no dead ends.
- Mobile drawer and panels close correctly; focus returns.

### Phase C — Conversation data and history

**Scope**

- Add additive conversation/message persistence and API (backend).
- Build conversation list, search, grouping, rename, archive, delete confirmation.
- Add empty/loading/error/offline states.

**Acceptance**

- Owner can create, open, rename, archive, restore, delete conversations.
- Search returns scoped results; delete is confirmed; active conversation handled.
- No existing task/approval records are altered.

### Phase D — Chat surface and composer

**Scope**

- Build `ChatView`, `MessageList`, `MessageItem`, `Composer`.
- Add streaming, stop, retry, attachments, drafts, citations, action cards.
- Add inline mission/approval/task cards that link to existing services.
- Add empty state and suggestions.

**Acceptance**

- Sending a message works with optimistic UI and failure recovery.
- Streaming is announced; stop/retry works; drafts persist.
- No chat action bypasses owner approval.
- Message content is sanitized; secrets are not rendered/stored.

### Phase E — Project History

**Scope**

- Add `/projects` list-first page using existing project records.
- Add search/filter/empty/error states; link to project detail.
- Keep project records separate from conversations.
- Add “New project” entry using existing project creation flow.

**Acceptance**

- Project rows use conversation-list rhythm.
- No conversation appears in Project History.
- Pending approvals link to Approval Inbox.
- Existing project management still works.

### Phase F — AI & Agents

**Scope**

- Add `/agents` page with department filters, active runs, agent rows.
- Reuse `AgentsManagementView`/`AIWorkforceView` data and detail surfaces.
- Add composer agent picker panel.
- Add agent detail route.

**Acceptance**

- Agent state is real; no fake progress.
- Active runs link to task detail.
- Agent selection does not change permissions.
- Existing workforce actions remain owner-gated.

### Phase G — Visual and accessibility polish

**Scope**

- Typography, spacing, radii, icon consistency.
- Motion tokens and reduced-motion.
- Contrast, 200% zoom, 320px width, touch targets.
- Dialog/menu focus traps, live regions, screen reader labels.
- Empty/loading/error state audit.

**Acceptance**

- WCAG 2.2 AA checklist passes for primary flows.
- Keyboard-only and screen reader smoke tests pass.
- Reduced-motion and light/dark themes pass.
- No horizontal scroll at 320px.

### Phase H — Regression, performance, and rollout

**Scope**

- Add UI render tests for shell, chat, history, projects, agents.
- Add interaction tests for rename/archive/delete/search/composer.
- Add API contract tests for conversations.
- Add route/back/refresh tests.
- Add feature flag/rollout and rollback plan.
- Verify bundle size and first-load performance on mobile.

**Acceptance**

- Existing control-plane tests still pass.
- New tests cover empty/loading/error/offline/streaming.
- No paid dependency; no auth/approval regression.
- Rollback is a feature flag, not a database rollback.

---

## 18. Security and governance constraints for this UX

- The chat composer is **not** an authority. It can request a mission draft; it cannot
  approve or execute L3/L4 actions.
- Approval cards link to the existing Approval Inbox; do not add an inline “Approve” button
  to chat.
- No client-supplied owner/role/approval/autonomy fields.
- Conversation and project data are owner-scoped; no cross-project context.
- Attachments are untrusted; enforce type/size and never auto-execute.
- Do not display secrets, tokens, or raw credentials in messages, citations, or previews.
- Do not weaken CSRF, session, rate-limit, or 64KB limits for chat without a security
  review.
- Offline mode must not queue an action that later executes without fresh owner approval.
- Emergency stop, audit, and approval behavior remain unchanged.

---

## 19. Acceptance checklist for the implementation agent

- [ ] The default route is chat, not the Overview dashboard.
- [ ] Chat history is on the left on desktop and in a drawer on mobile.
- [ ] Project History is a top-right entry and a separate page.
- [ ] AI & Agents is a top horizontal entry and a separate page.
- [ ] New Chat, composer, account, and settings are reachable in one step.
- [ ] Conversations are named, searchable, renameable, archivable, and deletable with
  confirmation.
- [ ] Projects never mix with conversations.
- [ ] Every page has back/forward and a focus target.
- [ ] Light and dark themes pass contrast.
- [ ] Keyboard, screen reader, reduced motion, 200% zoom, and 320px width pass.
- [ ] Existing auth, policy, approval, audit, task, project, model, and workforce behavior
  is unchanged.
- [ ] No paid dependency is added.
- [ ] No production code, schema, or deployment is changed by the design task itself.

---

## 20. Related documents

- [README.md](README.md)
- [MASTER_ARCHITECTURE.md](MASTER_ARCHITECTURE.md)
- [SYSTEM_COMPONENTS.md](SYSTEM_COMPONENTS.md)
- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)
