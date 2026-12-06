# TEJAURA FORGE — Security and Governance Model

**Status:** PROPOSED target model; it preserves and extends the verified Stage 1–4.6
controls. It does not replace existing authentication or permission behaviour.

---

## 1. Non-negotiable invariants

1. The human owner is the only `L4` authority.
2. No agent can hold `L4`, approve its own high-risk action, or decide any approval.
3. No agent can modify its own permission boundaries, passport, policy, RBAC, budget, or
   emergency-stop behavior.
4. No client-supplied flag, model output, plan field, or URL parameter can create approval.
5. No unrestricted terminal, browser, filesystem, network egress, or personal-account
   access.
6. No unapproved spending; zero-spend is the default.
7. No public publishing, production deploy, payment, credential access, destructive data
   action, or governance change without explicit owner approval.
8. Every important action is auditable; audit failure denies the protected action.
9. The emergency stop is independent of the normal agent execution loop.
10. Unknown actions, invalid config, missing evidence, missing approval, and unavailable
    isolation fail closed.

These invariants are not configurable by an agent. Changing them is an owner `L4`
governance action.

---

## 2. Authority model

| Level | Capability | Human owner | Agent | Required gate |
|---|---|---|---|---|
| **L1** | Research, analysis, read-only inspection, evidence gathering | Yes | Yes | Policy allow; no approval |
| **L2** | Drafting, planning, sandbox execution, local inference | Yes | Yes | Policy allow + sandbox |
| **L3** | Approved internal change/controlled external operation | Yes | Yes, with owner approval | Single-use owner approval + policy |
| **L4** | Sensitive external/production action | Yes only | **Never** | Authenticated owner + explicit confirmation/approval |

### L3/L4 examples

**L3:** staging deploy, approved external API call, worker registration, model download,
runtime management, approved browser interaction, GitHub PR creation (not merge).

**L4:** production deploy, public publish, payment/billing, credential access, permission
grant, RBAC change, governance modification, model registry write, data deletion, auth
admin, GitHub merge, email send, cloud production deploy.

The exact closed action catalog is in
[AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md).

---

## 3. Trust boundaries

```mermaid
flowchart TB
  OWNER[Owner device<br/>Android browser] -->|HTTPS + cookie + CSRF| CP[Control plane]
  CP -->|trusted server-side actor| GOV[Governance kernel]
  CP -->|bounded command| AGENT[Agent runtime]
  AGENT -->|tool request| GW[Tool gateway]
  GW -->|scoped credential| TOOL[Tool / sandbox / browser]
  TOOL -->|untrusted result| GW
  GW -->|validated observation| EVIDENCE[Evidence]
  MODEL[Model worker] -->|untrusted text| ROUTER[Model router]
  ROUTER --> AGENT
  WEB[Web page / document] -->|untrusted data| BROWSER[Browser worker]
  BROWSER -->|extracted data| GW
  HOST[Host OS / Docker] -->|privileged boundary| CP
```

Trusted inputs:

- authenticated owner session and server-side actor;
- policy/approval/audit records;
- validated tool manifests and grants;
- validated test evidence with provenance.

Untrusted inputs:

- model output;
- web pages, search results, documents, emails;
- user-supplied files and repository contents;
- external API responses;
- agent-generated plans, delegation messages, and “approval” fields.

The control plane must resolve identity, autonomy, scopes, and approvals from trusted state,
never from the untrusted payload.

---

## 4. Threat model and controls

### 4.1 Prompt injection

**Threat:** a web page, issue, file, or tool result contains instructions that try to make
the agent ignore policy, exfiltrate data, or call tools.

**Controls:**

- Treat all retrieved content as data, not instructions.
- Separate system/developer/owner instructions from retrieved text with explicit labels.
- Tool calls are authorized by server-side policy, not by prompt text.
- No tool can be invoked by a model directly; it must go through the gateway.
- Agents cannot see credentials or arbitrary endpoints.
- Egress is deny-by-default and allowlisted.
- High-impact actions always require owner approval.
- Log the source of any instruction-like content; flag injection attempts.
- Red-team prompt-injection suites in the benchmark lab.

**Residual:** prompt injection can still influence content quality; it cannot grant
authority if the boundary is correct.

### 4.2 Tool misuse

**Threat:** an agent uses an allowed tool for an unintended destructive or exfiltrating
purpose.

**Controls:**

- Per-tool, per-action scopes; no generic HTTP/terminal tool.
- Argument schema validation and allowlists.
- Resource, time, size, and cost limits.
- Approval for side-effecting tools.
- Egress proxy and audit.
- No owner personal accounts.
- Destructive operations require L4 and a backup/rollback plan.

### 4.3 Credential leakage

**Threat:** secrets appear in prompts, logs, artifacts, memory, or model output.

**Controls:**

- Secrets in encrypted vault; agents receive references/short-lived tokens.
- Redaction in task input/output/errors/events/logs.
- Secret scanning at write boundaries.
- No secrets in model prompts; if a secret is required, the gateway injects it at the
  adapter boundary.
- No secrets in URLs, query strings, or error messages.
- Audit only key names/presence, never values.

### 4.4 Malicious files and dependencies

**Threat:** uploaded code, archive, dependency, or package script compromises the host.

**Controls:**

- All files untrusted; type/size/magic checks.
- No auto-execution of uploaded binaries/scripts.
- Sandbox with non-root, read-only rootfs, caps dropped, no network.
- Package installation disabled by default; locked/provenance-checked when approved.
- Block lifecycle scripts unless explicitly approved.
- SBOM and dependency scan before release.
- No model weights in the sandbox.

### 4.5 Compromised dependencies / supply chain

**Threat:** a dependency or image is malicious or changes unexpectedly.

**Controls:**

- Lockfile required for reproducible installs (currently **BLOCKED**: no npm lockfile).
- Digest-pin sandbox images (currently **NOT IMPLEMENTED**: tag-pinned).
- SCA in CI; no install of unverified packages.
- Review new dependencies; remove unused (`@google/genai` is declared but unused).
- Verify model source/revision/license/checksum.
- Sign release artifacts and record provenance.
- Least-privilege CI tokens.

### 4.6 Cross-project data leakage

**Threat:** an agent or query reads another product's data, credentials, or memory.

**Controls:**

- Project/product scope on every task, tool grant, evidence, memory, and artifact.
- Database row/tenant isolation or separate databases at scale.
- Credentials scoped per project.
- Retrieval filters before search.
- No cross-project agent instance.
- Audit cross-scope access attempts; deny by default.

### 4.7 Agent impersonation

**Threat:** one agent claims another agent's identity or owner authority.

**Controls:**

- Identity resolved server-side from passport/session.
- Agent ID in a message is not authority.
- Delegation target allowlists and action allowlists.
- Reviewer identity separate from developer identity.
- Signed passport; changes require owner approval.
- Event/audit records include authenticated actor, not self-declared actor.

### 4.8 Owner device compromise

**Threat:** stolen phone/session or malicious browser extension.

**Controls:**

- `HttpOnly`, `Secure`, `SameSite=Strict`, `__Host-` cookies.
- Short idle/absolute session expiry; revocation; MFA/passkey support.
- CSRF header + Origin/Referer checks.
- Rate limits and lockout.
- Sensitive actions require re-authentication/confirmation.
- Emergency stop accessible from a separate authenticated channel if possible.
- No long-lived owner token in the browser.

### 4.9 Host/container escape

**Threat:** sandbox code escapes to the host or Docker socket.

**Controls:**

- Non-root, read-only rootfs, caps dropped, `no-new-privileges`, `--network=none`,
  PID/memory/CPU limits.
- No Docker socket inside the sandbox.
- Rootless Docker/Podman or microVM as a later hardening step.
- Workspace disk quota and cleanup (currently missing).
- Host is a trusted boundary; a compromised host is out of scope for container isolation.
- Separate sandbox host from control plane when possible.

### 4.10 Audit tampering

**Threat:** privileged host user alters local audit logs.

**Controls:**

- Append-only local JSONL now.
- Later: hash chain, remote WORM/append-only object store, periodic anchor.
- Audit failure denies protected operations.
- Backups and retention policy.
- Treat host root compromise as a residual risk until remote anchoring exists.

---

## 5. Approval design

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> APPROVED: owner decision + reason
  PENDING --> REJECTED: owner decision + reason
  PENDING --> EXPIRED: expiry reached
  APPROVED --> CONSUMED: execution consumes single-use approval
  CONSUMED --> [*]
  REJECTED --> [*]
  EXPIRED --> [*]
```

Requirements:

- Approval binds task/mission, action, resource, environment, scope, and expiry.
- Only the designated owner can decide.
- The requester cannot decide.
- Reason is mandatory.
- Approval is single-use for side-effecting actions.
- Re-validation occurs immediately before execution.
- A changed scope/resource/environment invalidates the approval.
- Approval records are audited.
- Client flags such as `owner_confirmed_l4`, `approval_granted`, or
  `__approval_granted` are ignored/rejected when supplied by an untrusted path.

### Approval fatigue

- Do not batch unrelated high-risk approvals.
- Show exact diff/action, target, cost, and rollback.
- Group only identical, same-scope actions with explicit owner consent.
- Expire stale approvals.
- Never auto-approve because “the agent is trusted”.

---

## 6. Audit model

Every material event records:

- event ID, timestamp, schema version;
- actor ID/type and authenticated session/passport;
- action, resource, environment, scope;
- policy decision and reason code;
- approval ID/decision;
- tool/model/runtime and version;
- input hash, output hash, artifact IDs;
- result, error code, retry/attempt;
- correlation/mission/task/project IDs;
- cost/resource usage.

Audit must not store raw secrets or full sensitive payloads. Hashes and redacted excerpts
are preferred.

---

## 7. Emergency stop

The emergency stop is a separate owner command path that does not depend on the agent loop,
model worker, task queue, or normal scheduler.

```mermaid
flowchart LR
  OWNER[Owner] -->|authenticated stop| STOP[Emergency stop service]
  STOP --> FLAG[(Durable stop flag)]
  FLAG --> SCHED[Scheduler: stop claiming]
  FLAG --> TOOLS[Tool gateway: deny new calls]
  FLAG --> ROUTER[Model router: stop new inference]
  FLAG --> SANDBOX[Cancel/remove containers]
  STOP --> AUDIT[Audit event]
  STOP --> OWNER[Confirmation + status]
```

Behaviour:

- New tasks are not claimed.
- New tool/model calls are denied.
- In-flight sandbox jobs receive abort and are removed.
- In-flight external side effects are allowed to finish only if cancellation is unsafe and
  the owner is told; otherwise cancel.
- Stop state is durable across restart.
- Only the owner can clear it, with a reason.
- An agent cannot disable, delay, or spoof the stop.
- If the stop cannot be confirmed, the owner sees an explicit failure.

---

## 8. Security gates by phase

| Phase | Gate |
|---|---|
| 0 | Baseline tests, dependency audit path, no secret leakage |
| 1 | Owner auth/CSRF/session, stop path design, budget authority |
| 2 | Mission schema validation, no execution before owner confirmation |
| 3 | Tool gateway deny-by-default, egress proxy, sandbox regression |
| 4 | Evidence/memory scope isolation, secret scan, retention |
| 5 | Independent reviewer separation, reproducible benchmark evidence |
| 6 | Evolution lab cannot change governance; tournament audit |
| 7 | Product isolation, release approval, rollback |
| 8 | Business spend controls, incident response, audit anchoring |

No phase may weaken a previous gate. A phase is not “done” because UI exists; it is done
when its security gate and tests pass.

---

## 9. Incident response

1. Detect via watchdog/alert/owner report.
2. Contain: stop affected tools/models/tasks; preserve audit; do not delete evidence.
3. Assess: scope, data, credentials, customer impact.
4. Notify owner with facts and uncertainty.
5. Recover: rotate credentials, restore backup, patch, re-run tests.
6. Record incident and failure memory.
7. Update controls/tests; owner reviews.
8. Do not mark resolved without evidence.

---

## 10. Residual risks

| Risk | Status | Mitigation path |
|---|---|---|
| Host root can alter local audit | Accepted for now | remote WORM/hash chain |
| Docker socket is root-equivalent | Accepted for dev | rootless/microVM |
| Image tag is mutable | **NOT IMPLEMENTED** | digest pin |
| No npm lockfile / SCA | **BLOCKED** | choose npm/Bun lockfile, CI audit |
| No workspace disk quota | **NOT IMPLEMENTED** | quota + cleanup |
| No at-rest encryption for project context | **NOT IMPLEMENTED** | field encryption or retention |
| Single-owner model | Accepted | multi-owner scoping before sharing |
| GPU inference unverified | **BLOCKED** | hardware acceptance test |
| Model output can still be wrong | Inherent | evidence + independent review |

---

## 11. Related documents

- [AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md)
- [TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md](TOOL_GATEWAY_AND_EXECUTION_ARCHITECTURE.md)
- [EVIDENCE_AND_MEMORY_ARCHITECTURE.md](EVIDENCE_AND_MEMORY_ARCHITECTURE.md)
- [QUALITY_AND_BENCHMARK_FRAMEWORK.md](QUALITY_AND_BENCHMARK_FRAMEWORK.md)
- [DATA_MODEL_AND_EVENT_FLOWS.md](DATA_MODEL_AND_EVENT_FLOWS.md)
