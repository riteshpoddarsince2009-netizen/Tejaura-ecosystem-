# Business Growth Operations

**Status:** Proposed. No growth connector, metric store, experiment runner, or publishing
workflow is implemented.

---

## 1. Purpose

Growth operations turn product signals into evidence-backed decisions without inventing
traffic, revenue, rankings, conversion, or campaign results.

The unit of work is a **measurement** or an **opportunity**, not a dashboard card.

## 2. Evidence rules

Every growth claim must have:

- metric definition id;
- source and connector id;
- collection timestamp;
- measurement window and timezone;
- product id;
- sample size where relevant;
- freshness state;
- calculation method;
- evidence reference.

If a value is missing, stale, partial, or estimated, it is labelled. A model's guess is not a
metric.

### 2.1 Forbidden claims

- "Traffic increased" without a source and window.
- "Revenue grew" without a financial source and owner approval to read it.
- "Ranked #1" without a search result snapshot and location/time.
- "Conversion improved" without a funnel definition and sample size.
- "Campaign succeeded" without the campaign's own reported metrics.
- "Competitor is losing" without public evidence.

## 3. Metric definitions

```text
metric_definition
├── metric_id
├── product_id
├── name
├── category: traffic | search | conversion | revenue | retention | support | performance | cost
├── unit
├── source_connector_id
├── calculation
├── window
├── timezone
├── owner_id
├── freshness_sla
├── created_at
└── version
```

A metric sample references the definition, source, collection time, value, and quality state:

```text
metric_sample
├── sample_id
├── metric_id
├── product_id
├── value
├── collected_at
├── window_start
├── window_end
├── source_record_id
├── quality: complete | partial | stale | estimated | invalid
├── evidence_ref
└── created_at
```

## 4. Search visibility and SEO

### 4.1 Inputs

- search console or webmaster data, if connected;
- crawl and sitemap checks;
- page metadata and structured data;
- internal link graph;
- content inventory;
- performance data;
- public search result snapshots, subject to terms and rate limits.

### 4.2 Work products

- technical issue list with severity and evidence;
- query and page opportunity list;
- content gap brief;
- internal link proposal;
- metadata and schema proposal;
- stale content list;
- measurement plan.

### 4.3 Boundaries

- No guaranteed ranking claim.
- No cloaking, doorway pages, link buying, or policy-violating automation.
- No automatic public content change without approval.
- Search data is labelled by source and date.
- A content brief is not a published page.

## 5. Website performance and conversion

### 5.1 Performance

- availability and error rate;
- server response time;
- Core Web Vitals where a real measurement source exists;
- asset size and request count;
- mobile behavior;
- third-party script impact.

### 5.2 Conversion

- funnel definition;
- event source and instrumentation status;
- sample size;
- drop-off by step;
- experiment assignment;
- guardrail metrics.

### 5.3 Experiments

- sandbox or staging first;
- production experiment requires owner approval;
- control and treatment are defined;
- sample size and stop rules are set before start;
- no peeking and stopping on a lucky result without correction;
- result includes confidence and limitations;
- a failed experiment is recorded.

## 6. Content strategy and publishing

### 6.1 Content pipeline

```text
idea → brief → draft → factual review → editorial review → approval → schedule → publish → measure
```

### 6.2 Rules

- Drafts are labelled as drafts.
- Claims cite sources.
- Brand and legal constraints are checked.
- A human or independent reviewer checks sensitive content.
- Publishing requires L4 owner approval or a specific grant.
- Scheduled publishing can be revoked before it fires.
- A published item records the exact version and channel.
- Correction and retraction paths exist.

## 7. Social media

### 7.1 Supported work

- content calendar;
- channel-specific drafts;
- approved scheduling;
- engagement and reach metrics from the platform;
- response drafts for owner review;
- campaign measurement.

### 7.2 Boundaries

- No mass unsolicited messaging.
- No fake engagement, bots, or platform manipulation.
- No account or credential change without owner approval.
- No paid promotion without owner approval.
- No auto-reply to sensitive complaints.
- Platform terms and rate limits are respected.

## 8. Competitor and market monitoring

### 8.1 Sources

- public websites and pricing pages;
- public announcements and documentation;
- public job postings;
- public search results;
- owner-provided market reports.

### 8.2 Rules

- Respect robots, terms, rate limits, and copyright.
- No private data, leaked data, or credential-based access.
- Record the URL, timestamp, and snapshot hash.
- Separate observation from interpretation.
- Do not claim a competitor's revenue or internal metrics without a public source.

## 9. Customer feedback and retention

- Ingest from approved sources with PII minimisation.
- Theme extraction cites underlying feedback.
- Sentiment is model output, not fact.
- Support drafts require approval before sending.
- Retention and churn signals need a defined cohort and window.
- A repeated issue becomes an incident or product opportunity.
- No customer-facing promise without owner policy.

## 10. Product improvement opportunities

An opportunity record contains:

- problem and affected segment;
- evidence and frequency;
- estimated impact, labelled as estimate;
- effort and risk;
- proposed experiment;
- owner decision;
- linked product objective;
- status.

An opportunity is not a commitment. A commitment requires an owner-approved plan.

## 11. Analytics and reporting

### 11.1 Report types

- daily operating digest;
- weekly product growth review;
- monthly portfolio review;
- incident and recovery report;
- experiment readout;
- cost and capacity report.

### 11.2 Report rules

- show period and timezone;
- show source and freshness for every metric;
- show missing data explicitly;
- separate measured, estimated, and modelled values;
- show confidence and sample size;
- show decisions and owners;
- do not bury regressions;
- do not compare incompatible windows.

## 12. Connectors and permissions

Each connector is an integration with:

- owner-approved scopes;
- read or write capability;
- rate limits;
- credential reference in the Secret Vault;
- data classification;
- retention;
- revocation path;
- audit.

A read-only analytics connector cannot publish. A publishing connector cannot read private
analytics unless granted. A connector failure marks data stale; it does not produce a green
dashboard.

## 13. Test requirements

- Missing source blocks a metric claim.
- Stale data is labelled.
- A model estimate is labelled as estimate.
- Funnel metric requires a definition and window.
- Experiment requires pre-set sample size and stop rule.
- Publishing requires approval or a valid grant.
- Grant expiry and revocation block publishing.
- Connector revocation blocks reads.
- Report shows missing and stale data.
- No PII or secret appears in a report, log, or model prompt without policy.

## 14. Related documents

- [03_CONTINUOUS_PRODUCT_OPERATIONS.md](03_CONTINUOUS_PRODUCT_OPERATIONS.md)
- [06_OWNER_GOVERNANCE_AND_SECURITY.md](06_OWNER_GOVERNANCE_AND_SECURITY.md)
- [07_DATA_MODEL_AND_API.md](07_DATA_MODEL_AND_API.md)
- [../ai-connections/00_ARCHITECTURE.md](../ai-connections/00_ARCHITECTURE.md)
