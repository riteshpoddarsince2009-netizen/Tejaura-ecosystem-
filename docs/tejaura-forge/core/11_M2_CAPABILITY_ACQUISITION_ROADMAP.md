# TEJAURA — M2 Capability Acquisition Roadmap

**Status:** Planning only. Nothing in this document is installed, executed, or approved in M1.
**Scope:** 22 business and engineering capability categories for the future TEJAURA ecosystem.
**Selection rule:** prefer free and open-source software, local execution, no paid third-party AI
API, no hidden telemetry, and no production write without owner approval.

License values were checked against the official repository license file or GitHub license
metadata where available. Re-verify the exact license and transitive dependencies at
acquisition time. A permissive license on the main repository does not make plugins, model
weights, or hosted services safe.

## 1. Acquisition principles

1. **TEJAURA remains the control plane.** External agents and tools are workers behind a
   typed adapter; they never receive owner credentials or direct production access.
2. **No mass installation.** Each candidate is acquired only after a threat model, license
   review, dependency audit, sandbox test, and owner approval.
3. **No paid AI API fallback.** Any model used by a candidate must be local, registered,
   enabled, verified, and routed through `ModelRouter`.
4. **Least authority.** A worker gets a narrow token, a workspace path, and an explicit
   permission set. It does not get the owner session cookie.
5. **Human gate for external effects.** Publish, send, deploy, purchase, delete, and
   production changes require an approval or an L4 owner action.
6. **One capability, one adapter.** Do not let two tools own the same state. Choose a
   canonical system and make the other a read-only or draft-only adapter.
7. **Exit plan.** Every acquired service must be removable without corrupting TEJAURA's
   tasks, approvals, audit log, or project records.

## 2. Master acquisition table

Legend: `Necessity` is for the TEJAURA mission, not for the candidate's popularity.
`Install` is `L` (single binary/container), `M` (service plus database), `H` (GPU, cluster,
or multi-service stack).

| # | Category | Candidate OSS agents / frameworks | Candidate tools | Official source | License | Runtime dependencies | Hardware | Install | Necessity |
|---|---|---|---|---|---|---|---|---|---|
| 1 | CEO and Strategy | LangGraph, CrewAI | Pydantic, SQLite/Postgres, existing mission compiler | github.com/langchain-ai/langgraph, github.com/crewAIInc/crewAI | MIT, MIT | Python 3.10+, Node optional | 4 CPU / 8 GB | M | Medium; build in-house first |
| 2 | Opportunity Intelligence | No mature dedicated OSS agent | SearXNG, feedparser, DuckDB, sentence-transformers | github.com/searxng/searxng, github.com/kurtmckee/feedparser, github.com/duckdb/duckdb, github.com/UKPLab/sentence-transformers | AGPL-3.0, BSD-2-Clause, MIT, Apache-2.0 | Python, optional GPU | 8 GB; GPU optional | M | High, custom scoring |
| 3 | Market Research | No mature dedicated OSS agent | Crawl4AI, Playwright, SearXNG, trafilatura | github.com/unclecode/crawl4ai, github.com/microsoft/playwright, github.com/searxng/searxng, github.com/adbar/trafilatura | Apache-2.0, Apache-2.0, AGPL-3.0, Apache-2.0 | Python/Node, browser | 8 GB | M | High |
| 4 | Product Management | No dedicated OSS agent | Plane, Vikunja, Taiga | github.com/makeplane/plane, github.com/go-vikunja/vikunja, github.com/taigaio/taiga | AGPL-3.0, AGPL-3.0, MPL-2.0 | Postgres, Redis, Node/Python | 4 GB | M | Medium; avoid duplicate project state |
| 5 | Software Engineering | OpenHands, Aider, SWE-agent, Cline, Continue | Git, Docker, ripgrep, tree-sitter | github.com/All-Hands-AI/OpenHands, github.com/Aider-AI/aider, github.com/SWE-agent/SWE-agent, github.com/cline/cline, github.com/continuedev/continue | MIT, Apache-2.0, MIT, Apache-2.0, Apache-2.0 | Python/Node, Docker, Git | 16 GB; GPU optional | H | High |
| 6 | Frontend and Backend Development | Existing TEJAURA stack | Vite, React, Express, TypeScript, FastAPI/Django/NestJS, PostgreSQL | github.com/vitejs/vite, github.com/facebook/react, github.com/expressjs/express, github.com/fastapi/fastapi, github.com/django/django, github.com/nestjs/nest | MIT, MIT, MIT, MIT, BSD-3-Clause, MIT | Node 22, Python 3.12, Postgres | 8 GB | L/M | High; no new core install |
| 7 | UI/UX Design | No dedicated OSS agent | Penpot, Excalidraw, Storybook, axe-core | github.com/penpot/penpot, github.com/excalidraw/excalidraw, github.com/storybookjs/storybook, github.com/dequelabs/axe-core | MPL-2.0, MIT, MIT, MPL-2.0 | Node, browser, Postgres optional | 4 GB | M | Medium |
| 8 | Graphic Design and Branding | No dedicated OSS agent | GIMP, Inkscape, Krita, ImageMagick, Sharp, SVGO | github.com/GNOME/gimp, github.com/inkscape/inkscape, github.com/KDE/krita, github.com/ImageMagick/ImageMagick, github.com/lovell/sharp, github.com/svg/svgo | GPL-3.0, GPL-2.0+, GPL-3.0, ImageMagick License, Apache-2.0, MIT | Native libs, Node/Python | CPU; 8 GB | M | Medium |
| 9 | Advertising and Creative Production | No dedicated OSS agent | ComfyUI, Stable Diffusion WebUI, Remotion, FFmpeg, Sharp | github.com/comfyanonymous/ComfyUI, github.com/AUTOMATIC1111/stable-diffusion-webui, github.com/remotion-dev/remotion, github.com/FFmpeg/FFmpeg, github.com/lovell/sharp | GPL-3.0, AGPL-3.0, Remotion License (custom), LGPL/GPL by build, Apache-2.0 | Python, CUDA, Node, FFmpeg | GPU 12–24 GB preferred | H | Medium; defer until GPU |
| 10 | Video and Motion | No dedicated OSS agent | FFmpeg, Blender, OpenShot, Shotcut, Remotion | github.com/FFmpeg/FFmpeg, github.com/blender/blender, github.com/OpenShot/openshot-qt, github.com/mltframework/shotcut, github.com/remotion-dev/remotion | LGPL/GPL by build, GPL-3.0, GPL-3.0, GPL-3.0, Remotion License (custom) | Native codecs, Python/Node | 8 GB; GPU optional | M/H | Low–medium |
| 11 | QA and Testing | No dedicated OSS agent | Playwright, Vitest, Jest, pytest, Cypress, k6, OWASP ZAP | github.com/microsoft/playwright, github.com/vitest-dev/vitest, github.com/jestjs/jest, github.com/pytest-dev/pytest, github.com/cypress-io/cypress, github.com/grafana/k6, github.com/zaproxy/zaproxy | Apache-2.0, MIT, MIT, MIT, MIT, AGPL-3.0, Apache-2.0 | Node/Python, browsers | 8 GB | L/M | High |
| 12 | Security | No dedicated OSS agent | Trivy, Grype, Syft, Semgrep, Gitleaks, OWASP ZAP, OpenSCAP | github.com/aquasecurity/trivy, github.com/anchore/grype, github.com/anchore/syft, github.com/semgrep/semgrep, github.com/gitleaks/gitleaks, github.com/zaproxy/zaproxy, github.com/OpenSCAP/openscap | Apache-2.0, Apache-2.0, Apache-2.0, LGPL-2.1, MIT, Apache-2.0, LGPL-2.1 | Native/Go/Python, image access | 8 GB | L/M | High |
| 13 | SEO and Growth | No dedicated OSS agent | Lighthouse, Unlighthouse, SearXNG, Playwright | github.com/GoogleChrome/lighthouse, github.com/harlan-zw/unlighthouse, github.com/searxng/searxng, github.com/microsoft/playwright | Apache-2.0, MIT, AGPL-3.0, Apache-2.0 | Node, browser | 4 GB | M | Medium |
| 14 | Content and Publishing | No dedicated OSS agent | Ghost, Strapi, Payload, Hugo, MkDocs, Pandoc | github.com/TryGhost/Ghost, github.com/strapi/strapi, github.com/payloadcms/payload, github.com/gohugoio/hugo, github.com/mkdocs/mkdocs, github.com/jgm/pandoc | MIT, MIT, MIT, Apache-2.0, BSD-2-Clause, GPL-2.0+ | Node/Python/Haskell, database | 4 GB | M | High |
| 15 | Social Media | No dedicated OSS agent | Postiz, Mixpost, Mastodon, Misskey | github.com/gitroomhq/postiz-app, github.com/inovector/mixpost, github.com/mastodon/mastodon, github.com/misskey-dev/misskey | AGPL-3.0, MIT, AGPL-3.0, AGPL-3.0 | Node/Ruby, Postgres, Redis | 4 GB | M | Medium; high external risk |
| 16 | Email Operations | No dedicated OSS agent | Listmonk, Mautic, Postal, Postfix, Dovecot, Mailpit | github.com/knadh/listmonk, github.com/mautic/mautic, github.com/postalserver/postal, github.com/vdukhovni/postfix, github.com/dovecot/core, github.com/axllent/mailpit | AGPL-3.0, GPL-3.0, MIT, IPL-1.0, LGPL-2.1, MIT | Postgres/MySQL, DNS, TLS | 4 GB | M | Medium; compliance heavy |
| 17 | Customer Support | No dedicated OSS agent | Chatwoot, Zammad, FreeScout | github.com/chatwoot/chatwoot, github.com/zammad/zammad, github.com/freescout-helpdesk/freescout | MIT, AGPL-3.0, AGPL-3.0 | Ruby/Node/Postgres/Redis | 4 GB | M | Medium–high |
| 18 | Analytics | No dedicated OSS agent | Plausible, Umami, Matomo, Metabase, Grafana, PostHog | github.com/plausible/analytics, github.com/umami-software/umami, github.com/matomo-org/matomo, github.com/metabase/metabase, github.com/grafana/grafana, github.com/PostHog/posthog | AGPL-3.0, MIT, GPL-3.0, AGPL-3.0, AGPL-3.0, MIT core | Postgres/ClickHouse/Redis | 8 GB | M | High |
| 19 | DevOps and Infrastructure | No dedicated OSS agent | Docker, Kubernetes, OpenTofu, Ansible, Traefik, Caddy, Prometheus, Grafana, Loki | github.com/moby/moby, github.com/kubernetes/kubernetes, github.com/opentofu/opentofu, github.com/ansible/ansible, github.com/traefik/traefik, github.com/caddyserver/caddy, github.com/prometheus/prometheus, github.com/grafana/grafana, github.com/grafana/loki | Apache-2.0, Apache-2.0, MPL-2.0, GPL-3.0, MIT, Apache-2.0, Apache-2.0, AGPL-3.0, AGPL-3.0 | Linux, container runtime, cluster | 16 GB+ | H | High later |
| 20 | Automation and Integrations | No dedicated OSS agent | Node-RED, Activepieces, Windmill, Huginn, Temporal, Airflow, Prefect | github.com/node-red/node-red, github.com/activepieces/activepieces, github.com/windmill-labs/windmill, github.com/huginn/huginn, github.com/temporalio/temporal, github.com/apache/airflow, github.com/PrefectHQ/prefect | Apache-2.0, MIT, Apache-2.0, MIT, MIT, Apache-2.0, Apache-2.0 | Node/Python/Go, Postgres/Redis | 8 GB | M/H | High; choose one |
| 21 | Product Maintenance | No dedicated OSS agent | Renovate, Dependabot, Trivy, Uptime Kuma, Sentry, OpenTelemetry | github.com/renovatebot/renovate, github.com/dependabot/dependabot-core, github.com/aquasecurity/trivy, github.com/louislam/uptime-kuma, github.com/getsentry/sentry, github.com/open-telemetry/opentelemetry-collector | AGPL-3.0, MIT, Apache-2.0, MIT, FSL-1.1, Apache-2.0 | Node/Python/Go, Postgres | 4 GB | M | High |
| 22 | Documentation and Knowledge Management | No dedicated OSS agent | MkDocs, Docusaurus, BookStack, Outline, Wiki.js, Pandoc | github.com/mkdocs/mkdocs, github.com/facebook/docusaurus, github.com/BookStackApp/BookStack, github.com/outline/outline, github.com/requarks/wiki, github.com/jgm/pandoc | BSD-2-Clause, MIT, MIT, BSL-1.1, AGPL-3.0, GPL-2.0+ | Node/PHP/Python, database | 4 GB | M | High |

Notes:

- `n8n` is deliberately excluded from the preferred automation row: its Sustainable Use
  License is not an OSI open-source license. It can be evaluated later as a hosted or
  separately licensed product, not as the default.
- `Remotion` uses a custom license with commercial conditions. It is not an OSI license.
- `Sentry` uses the Functional Source License, not an OSI license.
- `Outline` uses the Business Source License, not an OSI license.
- `FFmpeg`, `Postfix`, and `Dovecot` have build- or version-dependent license terms.
- Model weights have separate licenses. A GPL runtime does not grant rights to every model.

## 3. Per-category integration, security, and necessity

### 1. CEO and Strategy

- **Existing TEJAURA compatibility:** high. `mission-compiler.ts` already decomposes owner
  objectives; `ceo-orchestrator.ts` already tracks plans, steps, checkpoints, and approvals.
- **Security:** goal drift, prompt injection through business context, unbounded delegation,
  and budget exhaustion. Require an objective hash, step budget, cost budget, and owner
  approval for irreversible steps.
- **Required permissions:** read projects, read analytics, create mission drafts. No direct
  execution, no secret access.
- **Integration:** keep the in-house mission engine as the authority. Use LangGraph only if a
  graph runtime is needed; do not make it the owner of mission state.
- **Necessity:** medium. Build the strategy loop in-house first; acquire a framework only
  when the mission graph exceeds the current compiler.

### 2. Opportunity Intelligence

- **Existing compatibility:** medium. `context-service` and mission steps can store signals;
  no scoring model exists.
- **Security:** SSRF, scraping terms, poisoned sources, and citation fabrication. Every signal
  must carry a source URL, retrieval time, and confidence.
- **Required permissions:** allowlisted network read; no posting; no credential access.
- **Integration:** scheduled research mission writes evidence to the context store; owner
  reviews opportunities before project creation.
- **Necessity:** high, but custom scoring is the differentiator. Do not acquire a black-box
  opportunity SaaS.

### 3. Market Research

- **Existing compatibility:** high. The research mission can call a sandboxed crawler and
  store citations in `message_citations` or context entries.
- **Security:** browser sandbox escape, SSRF, robots/ToS violations, malicious PDFs, and
  indirect prompt injection from page text.
- **Required permissions:** network read through an allowlist, ephemeral browser profile,
  no cookies from the owner session.
- **Integration:** Crawl4AI or Playwright behind a `ResearchAdapter`; SearXNG as the search
  boundary; citations mandatory.
- **Necessity:** high. Prefer Crawl4AI + Playwright + SearXNG over a paid research API.

### 4. Product Management

- **Existing compatibility:** medium. TEJAURA already owns projects and approvals; a second
  project system creates duplicate state.
- **Security:** cross-project leakage, webhook forgery, and attachment malware.
- **Required permissions:** project read, issue draft/write in a sandbox workspace, no
  production deployment.
- **Integration:** choose one canonical project store. If Plane is acquired, TEJAURA syncs a
  read model and never writes the same field from two systems.
- **Necessity:** medium. Do not acquire until the project read model and ownership rules are
  stable.

### 5. Software Engineering

- **Existing compatibility:** high. `ContainerSandboxAdapter`, `DelegationEngine`, and
  `AgentSandboxExecutor` already provide isolated execution and task evidence.
- **Security:** arbitrary code execution, supply-chain install scripts, secret exfiltration,
  and escape from the container. Keep network `none`, read-only rootfs, non-root user,
  dropped capabilities, and no owner cookies.
- **Required permissions:** workspace read/write, sandbox execute, test run, diff creation.
  No production deploy, no secret read, no remote push without approval.
- **Integration:** use OpenHands or Aider as an external coding worker behind a typed adapter;
  TEJAURA keeps task state, approvals, and audit. Do not embed an agent loop that bypasses
  `ModelRouter`.
- **Necessity:** high. This is the first M2 acquisition wave.

### 6. Frontend and Backend Development

- **Existing compatibility:** very high. Vite, React, Express, TypeScript, and the existing
  test stack are already in use.
- **Security:** dependency confusion, install scripts, XSS, CSRF, and unsafe HTML rendering.
- **Required permissions:** repository write in a sandbox; package installation only from
  approved registries with a lockfile diff.
- **Integration:** keep the current stack. Add FastAPI/Django/NestJS only for a specific
  service, not as a second control plane.
- **Necessity:** high, but this category is mostly maintenance rather than acquisition.

### 7. UI/UX Design

- **Existing compatibility:** medium. The control panel is React/Tailwind; design artifacts
  are not yet part of the project record.
- **Security:** SVG/HTML injection, malicious design files, and asset upload abuse.
- **Required permissions:** design artifact read/write, no runtime execution.
- **Integration:** Penpot or Excalidraw for owner-facing design drafts; export artifacts into
  the existing artifact store; Storybook and axe-core for component QA.
- **Necessity:** medium. Use only when the owner wants visual collaboration.

### 8. Graphic Design and Branding

- **Existing compatibility:** medium. The artifact store can hold generated assets, but no
  image pipeline exists.
- **Security:** image parser CVEs, SVG scripts, font licensing, and unbounded CPU/memory.
- **Required permissions:** file read/write in a sandbox, no network.
- **Integration:** Sharp for deterministic transforms; GIMP/Inkscape/Krita as optional
  human-in-the-loop tools; ImageMagick only with a hardened policy.
- **Necessity:** medium. Start with Sharp and SVGO; add desktop tools only for owner use.

### 9. Advertising and Creative Production

- **Existing compatibility:** low until GPU capacity and artifact review exist.
- **Security:** model license restrictions, unsafe custom nodes, NSFW output, prompt
  injection, and supply-chain risk in ComfyUI extensions.
- **Required permissions:** GPU access, artifact write, no auto-publish.
- **Integration:** generate candidates in a sandbox; store provenance (model, prompt, seed,
  license); require owner approval before external use.
- **Necessity:** medium. Defer until a local GPU node is registered and verified.

### 10. Video and Motion

- **Existing compatibility:** low–medium. Artifact storage exists; no render queue.
- **Security:** codec parser CVEs, untrusted media, huge disk usage, and license traps in
  codecs.
- **Required permissions:** media read/write, CPU/GPU render, no external upload.
- **Integration:** FFmpeg for deterministic transforms; Blender/OpenShot/Shotcut as optional
  human tools; Remotion only after legal review.
- **Necessity:** low–medium. Build a render job only when a content workflow needs it.

### 11. QA and Testing

- **Existing compatibility:** very high. Playwright, Vitest, Jest, pytest, and the existing
  browser suite are already used.
- **Security:** test credentials in logs, network access to non-test targets, and flaky-test
  suppression hiding real failures.
- **Required permissions:** test environment only, read-only production telemetry if needed.
- **Integration:** QA agent runs the existing commands in a sandbox and returns evidence;
  ZAP/k6 only against owner-approved test targets.
- **Necessity:** high. This is part of the M2 verification spine.

### 12. Security

- **Existing compatibility:** high. The audit logger, policy evaluator, and approval service
  already provide the governance hooks.
- **Security:** scanners must not upload source or secrets; findings must not auto-remediate
  production; scanner databases need controlled updates.
- **Required permissions:** read-only repository/image access, `security:scan`, no secret
  read.
- **Integration:** Trivy/Grype/Syft in CI, Semgrep/Gitleaks on diffs, ZAP on staging. Findings
  become work items, not silent auto-fixes.
- **Necessity:** high. This is an M2 first-wave capability.

### 13. SEO and Growth

- **Existing compatibility:** medium. Analytics and content projects can consume audit
  results.
- **Security:** crawling third-party sites, rate-limit abuse, and fabricated ranking claims.
- **Required permissions:** network read, no posting, no paid rank APIs.
- **Integration:** Lighthouse/Unlighthouse on owner sites; SearXNG for research; results are
  evidence with timestamps, not guarantees.
- **Necessity:** medium. Add after content publishing is stable.

### 14. Content and Publishing

- **Existing compatibility:** high. Projects, artifacts, approvals, and audit already fit a
  draft-review-publish flow.
- **Security:** CMS auth, stored XSS, malware uploads, and accidental publication.
- **Required permissions:** draft write; publish is L3/L4 with approval.
- **Integration:** choose one CMS or static site generator. TEJAURA drafts and stores
  artifacts; publication is a separate approved action.
- **Necessity:** high for the business operating loop.

### 15. Social Media

- **Existing compatibility:** medium. The approval inbox can gate posts; no social adapter
  exists.
- **Security:** OAuth token theft, platform ToS, rate limits, impersonation, and accidental
  public posts.
- **Required permissions:** draft only by default; publish requires explicit owner approval
  per post or per campaign.
- **Integration:** Postiz or Mixpost as a draft/scheduling adapter behind an outbox; never
  give an agent a raw long-lived token.
- **Necessity:** medium. High external risk; acquire last in the content wave.

### 16. Email Operations

- **Existing compatibility:** medium. Notifications can use SMTP; no campaign system.
- **Security:** SPF/DKIM/DMARC, phishing, PII, unsubscribe compliance, and reputation damage.
- **Required permissions:** send only to opted-in lists; bulk send requires owner approval.
- **Integration:** Listmonk for lists/campaigns, Mailpit for local tests, Postfix/Dovecot only
  on owner-controlled infrastructure.
- **Necessity:** medium. Compliance work is larger than the install.

### 17. Customer Support

- **Existing compatibility:** medium. A support agent can use projects and knowledge; no
  ticket store exists.
- **Security:** PII, account takeover, prompt injection in tickets, and auto-replies that
  create contractual commitments.
- **Required permissions:** read tickets, draft replies; send requires approval or a narrow
  auto-reply policy.
- **Integration:** Chatwoot or Zammad behind a support adapter; knowledge retrieval from the
  documentation store; escalation to owner.
- **Necessity:** medium–high once there are real customers.

### 18. Analytics

- **Existing compatibility:** high. Mission outcomes and audit events can feed a read model.
- **Security:** PII, consent, cross-site tracking, and misleading metrics.
- **Required permissions:** read aggregate metrics; no raw PII export.
- **Integration:** Umami or Plausible for product analytics; Metabase/Grafana for internal
  dashboards; PostHog only if its feature set is genuinely needed.
- **Necessity:** high. Start with aggregate event tables before adding a platform.

### 19. DevOps and Infrastructure

- **Existing compatibility:** medium. Docker execution exists; no cluster or deployment
  control plane.
- **Security:** cluster-admin blast radius, secret exposure, and production outage.
- **Required permissions:** staging deploy at L3; production deploy at L4 with approval.
- **Integration:** OpenTofu/Ansible for declarative infrastructure, Traefik/Caddy for ingress,
  Prometheus/Grafana/Loki for observability. Do not give an agent unrestricted kubectl.
- **Necessity:** high later, after the runtime has durable outbox and budgets.

### 20. Automation and Integrations

- **Existing compatibility:** high. The delegation engine and task queue can call adapters;
  a general workflow engine is not yet present.
- **Security:** webhook forgery, SSRF, credential sprawl, and runaway loops.
- **Required permissions:** per-connector scopes; write actions require approval.
- **Integration:** choose one workflow engine. Activepieces or Windmill are OSI-licensed;
  Node-RED is mature but low-code. n8n is not OSI and should not be the default.
- **Necessity:** high, but do not run two automation engines.

### 21. Product Maintenance

- **Existing compatibility:** high. CI, audit, and project records already exist.
- **Security:** auto-merge supply-chain attacks, telemetry PII, and alert fatigue.
- **Required permissions:** open PRs, never auto-merge; read-only production health.
- **Integration:** Renovate/Dependabot for dependency PRs, Trivy for images, Uptime Kuma for
  availability, OpenTelemetry for traces. Sentry only after its FSL terms are accepted.
- **Necessity:** high. This is how the ecosystem stays alive without constant owner work.

### 22. Documentation and Knowledge Management

- **Existing compatibility:** high. Docs already live in the repository; agents need a
  retrieval interface.
- **Security:** stored XSS, auth bypass, and untrusted content entering the knowledge base.
- **Required permissions:** read docs, draft updates; publish requires approval.
- **Integration:** MkDocs or Docusaurus for public/internal docs, BookStack for owner wiki,
  Outline/Wiki.js only after license review. Index docs into the context store with source
  links.
- **Necessity:** high. Without a knowledge base, specialist agents repeat the same mistakes.

## 4. Recommended M2 acquisition order

### Wave 1 — verification and safe execution

1. QA and Testing (Playwright, Vitest, pytest, k6, ZAP).
2. Security (Trivy, Grype, Syft, Semgrep, Gitleaks).
3. Product Maintenance (Renovate, Uptime Kuma, OpenTelemetry).
4. Documentation and Knowledge Management (MkDocs/BookStack + retrieval).

**Gate:** no new runtime, no external writes, no production access.

### Wave 2 — software delivery

5. Software Engineering (OpenHands/Aider behind sandbox adapter).
6. Frontend and Backend Development (existing stack only).
7. UI/UX Design (Storybook, axe-core, optional Penpot).
8. Graphic Design and Branding (Sharp, SVGO, optional GIMP/Inkscape).

**Gate:** sandbox isolation tests pass; owner approves the coding worker's permissions.

### Wave 3 — business operations

9. Content and Publishing.
10. Analytics.
11. Customer Support.
12. Email Operations.

**Gate:** draft-only by default; every publish/send requires approval; PII review complete.

### Wave 4 — growth and infrastructure

13. Market Research.
14. Opportunity Intelligence.
15. SEO and Growth.
16. Social Media.
17. Automation and Integrations.
18. DevOps and Infrastructure.
19. Product Management.

**Gate:** outbox, budgets, and cross-process coordination exist before external effects.

### Wave 5 — creative and strategy

20. Advertising and Creative Production.
21. Video and Motion.
22. CEO and Strategy.

**Gate:** GPU node, artifact provenance, cost controls, and owner review are in place.

## 5. Acquisition checklist

Before any candidate is installed:

- [ ] Official repository and release are identified; no fork or unofficial mirror.
- [ ] License and model-weight terms are reviewed and recorded.
- [ ] Transitive dependencies are scanned with `npm audit`, `pip-audit`, Trivy, or Grype.
- [ ] Install scripts and post-install hooks are reviewed.
- [ ] The service runs as a non-root user with a read-only root filesystem where possible.
- [ ] Network egress is `none` or allowlisted.
- [ ] Credentials come from the vault, not environment files or source.
- [ ] The adapter has a typed request/response and a timeout.
- [ ] Audit events cover start, success, failure, denial, and cancellation.
- [ ] A kill switch and uninstall path exist.
- [ ] The owner approves the permission set and the first external effect.
- [ ] The candidate is tested in a sandbox with synthetic data before real business data.

## 6. Explicit non-goals for M1

- No agent or tool installation.
- No model download.
- No external account connection.
- No production data access.
- No automatic publishing, emailing, deployment, or purchasing.
- No claim that a category is operational because a repository exists.
