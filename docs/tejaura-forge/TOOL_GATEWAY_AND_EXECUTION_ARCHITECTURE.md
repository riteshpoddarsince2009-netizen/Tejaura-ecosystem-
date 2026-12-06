# TEJAURA FORGE — Tool Gateway and Execution Architecture

**Status:** PROPOSED. Stage 4.6 has a verified Docker sandbox and default-deny sandbox
policy, but no general tool broker, browser worker, GitHub adapter, or egress gateway.

---

## 1. Principles

1. **No ambient tools.** An agent gets a named, scoped grant, not a terminal, browser, or
   API key.
2. **Broker, don't embed.** The Tool Gateway is the only component that executes tools and
   holds tool credentials.
3. **Least privilege.** Per-tool, per-project, per-environment scopes; short-lived
   credentials; no wildcard scopes.
4. **Egress is a policy decision.** Network access is denied by default; allowlists are
   explicit and enforced outside the agent process.
5. **Every call is auditable.** Actor, tool, arguments hash, result hash, duration, cost,
   approval, and outcome.
6. **Fail closed.** Unknown tool, missing grant, invalid argument, unavailable isolation,
   or policy error denies the call.
7. **No personal accounts.** Owner personal credentials, devices, email, and cloud accounts
   are not available to agents.

---

## 2. Gateway architecture

```mermaid
flowchart TB
  AGENT[Agent runtime] --> GW[Tool Gateway]
  GW --> POLICY[Policy + approval]
  GW --> GRANT[Grant registry]
  GW --> ROUTE[Adapter router]
  ROUTE --> FS[Workspace / artifact adapter]
  ROUTE --> TERM[Sandbox command adapter]
  ROUTE --> BROWSER[Browser adapter]
  ROUTE --> GH[GitHub adapter]
  ROUTE --> DB[Database adapter]
  ROUTE --> CLOUD[Cloud adapter]
  ROUTE --> API[External API adapter]
  ROUTE --> DESIGN[Design adapter]
  ROUTE --> TEST[Test/benchmark adapter]
  ROUTE --> MON[Monitoring adapter]
  ROUTE --> DOCS[Documentation adapter]
  FS --> SANDBOX[Isolated workspace]
  TERM --> SANDBOX
  BROWSER --> BW[Isolated browser worker]
  BW --> PROXY[Egress proxy]
  GH --> GHAPI[GitHub API]
  DB --> DBHOST[Project database]
  CLOUD --> CLOUDAPI[Cloud API]
  API --> PROXY
  PROXY --> INTERNET[Approved domains only]
  GW --> AUDIT[Audit + evidence]
```

### Invocation envelope

```ts
interface ToolInvocation {
  invocation_id: string;
  actor: PolicyActor;
  agent_instance_id: string;
  project_id: string;
  tool_id: string;
  grant_id: string;
  arguments: unknown;          // schema-validated
  environment: 'sandbox' | 'local' | 'staging' | 'production';
  idempotency_key: string;
  deadline_ms: number;
  approval_id?: string;
}
```

### Result envelope

```ts
interface ToolResult {
  ok: boolean;
  tool_id: string;
  result?: unknown;
  artifact_ids?: string[];
  evidence_ids?: string[];
  error?: { code: string; message: string; retryable: boolean };
  cost?: { compute_ms?: number; external_spend?: number; currency?: string };
  audit_id: string;
}
```

---

## 3. Tool manifest

Every tool is registered with a manifest. A manifest is code-reviewed and owner-enabled.

```json
{
  "tool_id": "github.read_repository",
  "version": "1.0.0",
  "description": "Read repository metadata and files from an owner-approved installation.",
  "adapter": "github",
  "actions": ["tool:github_read"],
  "required_scope": "github:read",
  "environment": ["local", "staging"],
  "input_schema": "schemas/tools/github_read_repository.json",
  "output_schema": "schemas/tools/github_read_repository_result.json",
  "credential_ref": "credential://github/app-installation/project_x",
  "egress": ["api.github.com"],
  "limits": {
    "max_calls_per_task": 100,
    "max_response_bytes": 1048576,
    "timeout_ms": 30000
  },
  "approval": "none",
  "audit": "full",
  "enabled": true
}
```

Manifest rules:

- `tool_id` is stable and versioned.
- The adapter is a registered implementation, not a URL.
- Credentials are references, never values.
- Egress domains are exact; no wildcards.
- Limits are mandatory.
- Approval is explicit; `none` is allowed only for read-only, non-sensitive tools.
- Disabling a tool immediately denies new calls.

---

## 4. Tool adapters

| Adapter | Capabilities | Isolation | Credential model | Default level |
|---|---|---|---|---|
| **Workspace/artifact** | read/write files inside a per-task workspace; store artifacts | per-task directory, path confinement | none | L2 |
| **Terminal/sandbox** | run allowlisted commands inside container | Docker, non-root, no network | none | L2 |
| **Browser/search** | navigate, extract, screenshot, limited interactions | isolated Chromium worker + egress proxy | scoped browsing credential (if required) | L1 read / L3 interact |
| **GitHub** | read repo/issues; create branch/PR; merge only owner | GitHub App installation token | GitHub App, short-lived | L1/L2/L3/L4 |
| **Database** | read project data; migrations; no arbitrary SQL | project-scoped DB user, read/write split | short-lived DB credential | L1/L3 |
| **File storage** | upload/download project artifacts | object-store prefix per project | scoped token | L2 |
| **Cloud** | read inventory; staging deploy; production deploy owner-only | provider API, least-privilege role | short-lived role/credential | L1/L3/L4 |
| **External API** | approved endpoints only | egress proxy + per-endpoint adapter | per-project credential | L3 |
| **Design** | design tokens, asset export, review | API or local tool; no personal account | scoped token | L1/L2 |
| **Testing** | unit/integration/e2e/performance/accessibility | sandbox/browser | none | L2 |
| **Monitoring** | metrics, logs, alerts read | read-only API | scoped read token | L1 |
| **Documentation** | generate docs, update docs branch | workspace/GitHub | none/scoped | L2 |

### Browser and search

- Browser runs in a separate worker, not the control plane.
- Chromium runs with a temporary profile; no owner cookies or saved passwords.
- Egress goes through a proxy that enforces an exact domain allowlist.
- Page content is untrusted; instructions in pages are data, not commands.
- Downloads are quarantined, scanned, size-limited, and never auto-executed.
- Form submission, purchase, account creation, and messaging require L3/L4 approval.
- Screenshots and extracted text are artifacts with source URLs and timestamps.

### GitHub

- Use a GitHub App installation, not a personal access token.
- Permissions: contents read/write on selected repos, issues read/write, pull requests
  read/write; no organization admin, no secrets, no workflows unless separately approved.
- Branch creation and PR opening are L2/L3; merge is L4 owner-only.
- Agents cannot force-push to protected branches or change branch protection.
- Commit identity is the app/bot, not the owner's personal account.

### Terminal

- There is no general terminal tool.
- The sandbox exposes a closed set of operations: write files, read files, list files, run
  allowlisted test commands.
- Shell metacharacters, arbitrary binaries, package installs, and network access are
  rejected.
- Each command has a timeout, output cap, and resource cap.
- The workspace is removed after the task; artifacts are copied out deliberately.

### Databases

- Separate read-only and write credentials per project.
- Agents may read project data within scope; schema migrations require staging + approval.
- Production writes require L4; destructive SQL requires L4 and a backup.
- Query results are size-limited and redacted.
- Cross-project queries are impossible at the credential/row-policy layer.

### Cloud

- Read-only inventory is L1.
- Staging deploy is L3 with approval.
- Production deploy is L4 owner-only.
- No account-wide admin keys; use scoped roles and short-lived credentials.
- Cost limits and resource tags are mandatory.
- Destructive operations (delete database, delete bucket, terminate instance) require L4.

### External APIs

- Each endpoint needs an adapter and an allowlist entry.
- No generic “HTTP request” tool.
- Credentials are per project and scoped.
- Request/response sizes, timeouts, retries, and cost are bounded.
- The gateway records the exact URL, method, status, and response hash.

---

## 5. Credentials

- Secrets live in the existing encrypted vault or a future KMS/OS keyring.
- Agents receive a **credential reference** and a short-lived token from the gateway; they
  never see the long-lived secret.
- Tokens are scoped to tool, project, environment, action, and expiry.
- Tokens are never written to logs, task input/output, memory, or evidence.
- Revocation is immediate; the gateway checks token validity on every call.
- The owner's personal credentials and device access are explicitly prohibited.
- A credential access is an L4 action and is audited.

---

## 6. Egress control

```mermaid
flowchart LR
  TOOL[Tool adapter] --> PROXY[Egress proxy]
  PROXY --> ALLOW{Exact host + method<br/>+ project allowlist?}
  ALLOW -->|yes| DEST[Destination]
  ALLOW -->|no| DENY[Deny + audit]
  DEST --> PROXY
  PROXY --> LOG[Request/response metadata<br/>no secret bodies]
```

- Default deny.
- Exact host allowlists per project/tool; no `*`, no suffix wildcards unless explicitly
  approved and documented.
- TLS inspection is optional and must not weaken security; if used, certificates are
  scoped to the proxy.
- DNS rebinding, redirects to non-allowlisted hosts, private IP ranges, metadata services,
  and localhost from browser/sandbox are blocked.
- Proxy logs are evidence of egress, not proof of safety.

---

## 7. Malicious files and dependencies

- All uploaded files are untrusted.
- File type, size, extension, and magic bytes are checked.
- Archives are not auto-extracted outside a sandbox.
- Executables and scripts are never auto-run.
- Dependency installation is disabled in the default sandbox; if needed, it requires a
  locked manifest, checksum/provenance, and owner approval.
- Package scripts (`postinstall`, etc.) are blocked unless explicitly approved.
- SBOM and dependency scan are required before a product release.
- No model weight download inside the sandbox.

---

## 8. Tool failure and retry

| Failure | Behaviour |
|---|---|
| Invalid arguments | Reject; no retry until corrected |
| Permission denied | Reject; no fallback tool |
| Timeout | Cancel; retry only if idempotent and within budget |
| Rate limit | Backoff; respect provider retry-after; no bypass |
| Auth expired | Refresh via gateway; never expose token |
| Malicious content | Quarantine; alert; do not execute |
| Partial success | Return structured partial result; do not claim full success |
| Gateway crash | In-flight calls fail closed; idempotency keys prevent duplicate side effects |

---

## 9. Tool gateway and Stage 4.6

Stage 4.6 already has:

- default-deny sandbox policy;
- path confinement;
- shell rejection;
- closed test-command allowlist;
- network disabled;
- secret redaction;
- owner approval reuse.

FORGE adds:

- a general tool registry and grant model;
- a broker that holds credentials;
- browser/GitHub/cloud/database adapters;
- egress proxy;
- tool-level budgets and audit;
- per-project isolation;
- a uniform result/evidence envelope.

The existing sandbox should remain the execution substrate for code/tests; do not replace it
with a general agent terminal.

---

## 10. Related documents

- [SECURITY_AND_GOVERNANCE_MODEL.md](SECURITY_AND_GOVERNANCE_MODEL.md)
- [AGENT_CAPABILITY_AND_PERMISSION_MODEL.md](AGENT_CAPABILITY_AND_PERMISSION_MODEL.md)
- [MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md](MODEL_ROUTING_AND_COMPUTE_ARCHITECTURE.md)
- [PRODUCT_FACTORY_ARCHITECTURE.md](PRODUCT_FACTORY_ARCHITECTURE.md)
