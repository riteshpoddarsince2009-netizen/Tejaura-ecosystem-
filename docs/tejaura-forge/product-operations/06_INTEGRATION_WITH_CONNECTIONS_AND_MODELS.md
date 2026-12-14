# Integration with AI Connections and the Model Registry

**Status:** Proposed. No integration code has been added.

---

## 1. Boundary

AI Connections and the Model Registry are **shared intelligence infrastructure**. Product
Operations consumes them. It does not duplicate them.

| Capability | Owner | Product Operations use |
|---|---|---|
| Provider connection records | AI Connections | Read health, provider label, endpoint metadata |
| Credential references | Secret Vault / AI Connections | Reference name only; never a value |
| Model registry | `intelligence/model-registry` | Read model id, provenance, capabilities, context, health |
| Routing preview | AI Connections | Read proposed task-class assignment; no live routing |
| Model worker health | `model_worker_heartbeats` | Dependency signal for products that use local models |
| Connection validation | AI Connections | Dependency signal and incident input |

A product team cannot read a provider secret or change a connection. A connection change is
an owner-gated, audited action.

---

## 2. How operations consumes the model layer

### 2.1 Product-to-model assignment

A product may declare:

- preferred model ids for task classes;
- allowed providers or local runtimes;
- a maximum cost tier;
- a fallback policy that is explicitly “none” by default;
- a routing preview reference.

The assignment is metadata. It does not call a model.

### 2.2 Health propagation

```text
Connection validation fails
        ↓
AI Connections records health = invalid / degraded
        ↓
Product Operations marks the shared dependency degraded
        ↓
Affected products show "degraded dependency"
        ↓
If a product surface is affected, an incident may be opened
        ↓
Owner escalation if severity requires it
```

A degraded shared dependency does not automatically create a product incident. The product
team must establish impact.

### 2.3 Model provenance in reports

Product reports may include model id, provider label, provenance (discovered,
owner-provided, unknown), capability source, last validation time, and routing preview
decision. Reports must not claim a model specification the provider did not return.

### 2.4 Model routing changes

A change to a product’s model assignment is proposed by the product team or central
operations, reviewed against capability, health, context, and cost, owner-approved when it
changes production behavior or paid usage, audited, and rolled back by restoring the
previous assignment. There is no silent paid fallback.

---

## 3. Example: AI ATLAS

AI ATLAS uses a reasoning model for synthesis and a local model for private evidence work.

| Task class | Proposed assignment | Evidence |
|---|---|---|
| Synthesis | Gemini 2.5 Pro | Connection healthy; context 1,048,576; parameter count unknown |
| Private evidence classification | Local Qwen coder | Local endpoint healthy; model loaded |
| Embeddings | Text Embedding 004 | Connection healthy |

If Gemini is degraded, AI Connections marks the connection degraded, AI ATLAS operations
shows “degraded dependency,” local-only work may continue, the synthesis task is blocked
rather than silently sent to a paid fallback, and an incident opens only if the atlas surface
is affected.

---

## 4. Example: TEJAURA Launcher

The Launcher uses a local coding model for build assistance and a cloud model for release
notes. If the local model worker queue is saturated, the shared runtime dependency is
`degraded`, build-assistance tasks wait, release-note drafting may continue if its model is
healthy, the platform team owns the runtime fix, and the Launcher team does not restart the
shared worker without authorization.

---

## 5. Secret handling

- Product teams receive `vault:<reference>` only.
- A product operations report may show the reference name and rotation status.
- A product operations route never returns a secret value.
- A product team cannot rotate a shared secret without the owner and the connection owner.
- Deleting a product does not delete a shared secret automatically.

---

## 6. Data flow

```mermaid
sequenceDiagram
  participant Ops as Product Operations
  participant Conn as AI Connections
  participant Reg as Model Registry
  participant Worker as Model Runtime
  participant Owner as Owner

  Ops->>Conn: Read connection health and vault reference metadata
  Ops->>Reg: Read model provenance and capabilities
  Ops->>Worker: Read worker heartbeat and queue depth
  Conn-->>Ops: degraded / healthy / not connected
  Reg-->>Ops: model metadata with provenance
  Worker-->>Ops: runtime health
  Ops->>Ops: Mark shared dependency status
  alt product impact confirmed
    Ops->>Owner: Escalate incident
    Owner-->>Ops: Approval or instruction
  else no product impact
    Ops->>Ops: Record dependency note only
  end
```

---

## 7. Anti-duplication rules

- Do not create a product-level provider table.
- Do not copy model capabilities into a product table as if they were verified.
- Do not create a second routing engine.
- Do not store a secret in a product task, report, incident, or knowledge entry.
- Do not let a product team change a shared connection.
- Do not treat connection health as product uptime.

---

## 8. Test requirements

- A product operations route cannot return a secret value.
- A degraded connection marks the dependency, not the product, unless impact is recorded.
- A routing change without approval is denied.
- A model with unknown parameter count stays unknown in the report.
- A missing connection renders as `not_connected`, not `healthy`.
- A product task cannot select a model outside its allowed assignment without approval.
