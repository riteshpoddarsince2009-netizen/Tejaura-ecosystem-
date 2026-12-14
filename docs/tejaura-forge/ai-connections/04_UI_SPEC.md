# AI Connections — UI Specification

**Status:** Representative UI submitted for review. Sample data only. No provider call.

**Design language:** Atelier Instrument — warm paper, graphite ink, one ember signal,
verdigris for verified evidence, editorial hierarchy, and instrument-like readouts.

**Route:** `/forge-app.html#connections`

---

## 1. Information architecture

The AI Connections workspace is a dedicated section of the control panel. It is reachable
from the Settings workspace and by direct hash route. It is not a generic API dashboard.

```text
AI Connections
├── Overview strip
│   ├── Connections
│   ├── Registered models
│   ├── Vault references
│   └── Routing preview
├── Connections
│   ├── Connection list
│   ├── Connection detail
│   ├── Health and validation stages
│   └── Add / edit / disable / reconnect / delete
├── Model registry
│   ├── Provider and capability filters
│   ├── Verified / owner-provided / unknown provenance
│   └── Owner preference
├── Secret Vault
│   ├── Metadata only
│   ├── Rotation status
│   └── No reveal / no copy
└── Add connection flow
    ├── Provider
    ├── Name and endpoint
    ├── Credential
    ├── Optional metadata
    └── Save and validate
```

The main interface shows the four things the owner needs:

1. Which providers are connected.
2. Which models are available and what is actually known about them.
3. Which credentials exist, without showing their values.
4. Which routing preference is proposed, clearly marked as preview only.

Advanced fields are collapsed under “Optional model metadata” and “Owner notes”.

---

## 2. Page header

| Element | Copy |
|---|---|
| Eyebrow | Intelligence workspace · provider-independent |
| H1 | AI Connections |
| Description | Connect providers, verify credentials, discover models, and keep every key in the Secret Vault. |
| Status strip | CONNECTIONS 4 · MODELS 7 · VAULT 4 · ROUTING Preview only |
| Primary action | Add connection |
| Secondary action | Open Secret Vault |
| Quiet action | Refresh discovery |

The header never says “All systems healthy” when a connection is unvalidated or degraded.

---

## 3. Connections view

### 3.1 List

Each connection card shows:

- provider mark and provider label;
- connection name;
- endpoint or “Provider default”;
- health pill: Healthy / Degraded / Needs validation / Invalid / Disabled;
- model count;
- last validated time;
- capability chips;
- vault reference (`vault:GROQ_API_KEY`);
- actions: Test, Edit, Disable/Enable, Delete.

A second connection for the same provider is allowed and shown separately. Example:

```text
Groq — primary          Healthy     4 models
Groq — evaluation       Needs validation
```

### 3.2 Detail

The selected connection detail shows:

| Block | Content |
|---|---|
| Identity | Provider, connection name, endpoint, created date, owner notes |
| Credential | Vault reference name, masked value, last rotated, “Value never leaves the server” |
| Validation stages | Credential · Provider identity · Model discovery · Capability check · Response probe |
| Health | Current health, last validated, latency, redacted error if any |
| Capabilities | Discovered capabilities, owner-provided capabilities, unknown |
| Models | Link to filtered model registry |
| Usage | “Provider usage not connected” or provider-reported usage if available |
| Actions | Test connection, Run response test, Rotate secret, Disable, Delete |

Validation stage states:

- `Complete` — real evidence;
- `Not run` — no claim;
- `Failed` — redacted reason;
- `Unsupported` — provider does not expose it.

### 3.3 Test connection

`Test connection` runs credential check and discovery only. It does not generate text.

The result panel shows:

- credential result;
- provider identity;
- models discovered;
- capabilities discovered;
- limitations;
- validation time;
- next step.

`Run response test` is a separate button. It shows a cost warning and requires explicit
confirmation. It sends a tiny prompt and records latency, finish reason, and usage. It does
not store the model output as a message.

### 3.4 Empty, loading, error

| State | UI |
|---|---|
| Empty | “No connections yet.” Add connection. |
| Loading | Skeleton cards with a text status, not a spinner-only state. |
| Validation running | “Checking credential…” with a stop/retry control. |
| Invalid credential | “Credential rejected” + provider code; no key echo. |
| Rate limited | “Provider rate limit; try after the retry window.” |
| Unreachable | “Provider did not respond.” Retry is manual. |
| Discovery unsupported | “This provider does not expose a model list. Add model details manually.” |

---

## 4. Add connection flow

A modal sheet with four steps. The owner can skip optional metadata.

### Step 1 — Provider

Options:

- Groq
- Google Gemini
- OpenAI-compatible endpoint
- Local / self-hosted endpoint
- Custom provider

Each option shows a one-line description and a documentation link.

### Step 2 — Connection

Fields:

- Connection name (required)
- Endpoint / base URL (required for custom and OpenAI-compatible; prefilled for Groq and
  Gemini)
- Owner notes (optional)

### Step 3 — Credential

Fields:

- API key (required; `type="password"`; paste once)
- Warning: “The key is sent once over HTTPS and stored in the Secret Vault. It is never
  shown again.”
- Prototype warning: “Do not paste a real key into this prototype.”

No reveal, no copy, no “show” toggle.

### Step 4 — Optional model metadata

Collapsed by default:

- Model name or model ID
- Model parameter count (for example 8B, 32B, 70B)
- Model size
- Context window
- Capabilities (text, reasoning, streaming, tool calling, structured output, vision,
  embeddings, audio)
- Provider documentation URL
- Pricing or free-tier notes
- Rate limits or usage restrictions
- Custom notes

Every field is optional except the credential. Unknown fields are not guessed.

### Footer actions

- `Save draft` — sample only in the prototype; real implementation saves without validation.
- `Save and validate` — saves metadata, stores the secret, then runs credential and
  discovery. It does not run a response probe.

In the representative prototype, both actions show “Sample only — no credential stored and
no provider request made.”

---

## 5. Model registry view

### 5.1 List

A table on desktop, stacked rows on mobile.

| Column | Content |
|---|---|
| Model | Display name and provider model ID |
| Provider | Connection name and provider |
| Provenance | Discovered / Owner-provided / Unknown |
| Capabilities | Verified capabilities, with owner-provided marked |
| Context | Number or “Unknown” |
| Size / parameters | Value or “Unknown” |
| Health | Healthy / Degraded / Offline / Unknown |
| Last validated | Timestamp or “Never” |
| Preference | Owner preference or “None” |

### 5.2 Provenance badges

- **Discovered** — returned by the provider.
- **Owner-provided** — entered by the owner; not independently verified.
- **Unknown** — provider did not return it and the owner did not enter it.
- **Verified** — capability was confirmed by a real provider response or explicit test.

A model can have discovered context and owner-provided parameter count. The UI must show
both sources, not merge them into one “verified” badge.

### 5.3 Filters

- Provider
- Connection
- Capability
- Health
- Availability
- “Show unknown fields” toggle

### 5.4 Owner preference

The owner can set:

- preferred task classes;
- avoid task classes;
- notes;
- enable/disable for routing preview.

This is a preference, not a capability claim.

---

## 6. Secret Vault view

### 6.1 List

Metadata only:

- secret key name (`GROQ_API_KEY`);
- connection reference;
- scope (`external_credential`);
- masked value (`••••••••`);
- status: Active / Needs rotation / Missing;
- created, updated, last rotated;
- actions: Rotate, Delete.

No reveal, copy, download, or “show” action.

### 6.2 Security panel

- “Values are encrypted with AES-256-GCM and never returned to the browser.”
- “Provider requests resolve the secret on the server.”
- “No secret is stored in browser storage, source, logs, or chat.”
- “Deleting a connection does not delete the secret automatically.”

### 6.3 Rotation

The rotate sheet asks for the new value once and warns that the connection will return to
“Needs validation” until the new key is tested.

---

## 7. Routing preview

A read-only panel:

- task class selector;
- required capabilities;
- minimum context;
- max cost tier;
- “Preview decision” button.

Result:

- selected model;
- rejected candidates and reasons;
- “Preview only — routing is not operational”;
- “Paid fallback: never”.

The owner can open “Assignments” to set a preferred model per task class. The assignment is
stored as an override, not as proof of capability.

---

## 8. Mobile composition

At 390px:

- page header stacks;
- status strip becomes a two-column grid;
- connection cards stack;
- detail blocks stack below the list;
- model table becomes labelled rows;
- tabs remain reachable with 44px targets;
- Add connection sheet becomes a full-height sheet;
- no horizontal overflow;
- no secret is shown.

The mobile context drawer includes “AI Connections” under Settings.

---

## 9. Accessibility

- One `h1` per route.
- Tabs use `role="tablist"`, `role="tab"`, `aria-selected`, and `role="tabpanel"`.
- Validation stages use text plus icon, never colour alone.
- Masked values have an accessible label: “Masked credential for Groq primary.”
- Health pills have text.
- The add sheet traps focus, closes on Escape, and returns focus to the trigger.
- The sheet is `aria-modal="true"` with an accessible name.
- All controls meet WCAG 2.2 target size.
- axe WCAG 2.2 AA passes on desktop and mobile.
- No motion is required to understand state.

---

## 10. Copy rules

- Say “Needs validation”, not “Connected”, before a real validation succeeds.
- Say “Discovered”, “Owner-provided”, or “Unknown”, not “Verified” for all metadata.
- Say “Preview only” for routing.
- Say “Sample data” in the prototype.
- Say “No provider request was made” in the prototype.
- Never say “Secure” as a slogan; show the control and its evidence.
- Never claim a model specification the provider did not return.

---

## 11. Representative UI boundary

The prototype:

- uses sample connections and models;
- makes no provider request;
- stores no credential;
- has no reveal action;
- has no real Secret Vault route;
- labels all data as sample;
- does not claim routing is operational.

The real UI in AC5 replaces sample data with the API and keeps the same honest states.

---

## 12. Screenshots

Captured from the running forge prototype:

| View | File |
|---|---|
| Connections, desktop | [`screenshots/connections-desktop-light.png`](screenshots/connections-desktop-light.png) |
| Model registry, desktop | [`screenshots/connections-models-desktop.png`](screenshots/connections-models-desktop.png) |
| Secret Vault, desktop | [`screenshots/connections-vault-desktop.png`](screenshots/connections-vault-desktop.png) |
| Routing preview, desktop | [`screenshots/connections-routing-desktop.png`](screenshots/connections-routing-desktop.png) |
| Add connection sheet | [`screenshots/connections-add-sheet.png`](screenshots/connections-add-sheet.png) |
| Connections, dark theme | [`screenshots/connections-desktop-dark.png`](screenshots/connections-desktop-dark.png) |
| Connections, mobile | [`screenshots/connections-mobile-light.png`](screenshots/connections-mobile-light.png) |
| Connection detail, mobile | [`screenshots/connections-mobile-detail.png`](screenshots/connections-mobile-detail.png) |

The screenshots are review evidence, not a production UI.
