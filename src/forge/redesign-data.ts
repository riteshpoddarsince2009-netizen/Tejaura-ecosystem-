export type ProjectHealth = 'healthy' | 'attention' | 'blocked' | 'draft';
export type ProjectKind = 'Website' | 'Product' | 'Platform' | 'Business';

export interface ProjectSummary {
  id: string;
  name: string;
  kind: ProjectKind;
  stage: string;
  status: string;
  health: ProjectHealth;
  summary: string;
  liveUrl: string;
  nextAction: string;
  updated: string;
  hasPreview: boolean;
}

export interface ProjectTask {
  id: string;
  title: string;
  status: 'running' | 'queued' | 'waiting' | 'done' | 'blocked';
  owner: string;
  due: string;
  priority: 'P0' | 'P1' | 'P2' | 'P3';
}

export interface ProjectSchedule {
  id: string;
  title: string;
  cadence: string;
  next: string;
  owner: string;
  status: 'active' | 'paused' | 'attention';
  approval: boolean;
  lastResult: string;
  lastError?: string;
}

export interface ProjectIncident {
  id: string;
  title: string;
  severity: 'SEV1' | 'SEV2' | 'SEV3' | 'SEV4';
  status: 'open' | 'investigating' | 'resolved';
  opened: string;
  owner: string;
}

export interface ProjectMember {
  id: string;
  name: string;
  role: string;
  autonomy: string;
  status: 'active' | 'paused' | 'attention';
}

export interface ProjectFile {
  name: string;
  kind: string;
  updated: string;
}

export interface ProjectRelease {
  id: string;
  version: string;
  environment: 'Production' | 'Staging' | 'Preview';
  status: 'live' | 'ready' | 'rolled-back' | 'failed';
  date: string;
  note: string;
}

export interface ProjectMetric {
  label: string;
  value: string;
  note: string;
  source: string;
  freshness: 'fresh' | 'stale' | 'missing';
}

export interface ProjectDetail {
  projectId: string;
  focus: string;
  focusNote: string;
  tasks: ProjectTask[];
  schedules: ProjectSchedule[];
  incidents: ProjectIncident[];
  team: ProjectMember[];
  files: ProjectFile[];
  releases: ProjectRelease[];
  metrics: ProjectMetric[];
  seo: { label: string; value: string; note: string }[];
  support: { label: string; value: string; note: string }[];
  integrations: string[];
  permissions: string[];
  activity: { time: string; text: string; owner: string }[];
}

export const PROJECTS: ProjectSummary[] = [
  { id: 'proj-atlas', name: 'AI ATLAS', kind: 'Product', stage: 'Prototype', status: 'Building', health: 'healthy', summary: 'A research atlas for decisions that need a source trail.', liveUrl: 'atlas.tejaura.dev', nextAction: 'Review the new homepage', updated: '12 min ago', hasPreview: true },
  { id: 'proj-site', name: 'TEJAURA Website', kind: 'Website', stage: 'Live', status: 'Operating', health: 'healthy', summary: 'The public face of the operating environment.', liveUrl: 'tejaura.com', nextAction: 'Approve the homepage release', updated: '38 min ago', hasPreview: true },
  { id: 'proj-vault', name: 'Model Vault', kind: 'Platform', stage: 'Build', status: 'Waiting for approval', health: 'attention', summary: 'A governed home for local models, roles, and provider connections.', liveUrl: 'vault.tejaura.dev', nextAction: 'Resolve provider policy', updated: '1h ago', hasPreview: true },
  { id: 'proj-northstar', name: 'Northstar Studio', kind: 'Website', stage: 'Live', status: 'Optimising', health: 'attention', summary: 'A client studio site with a content and SEO backlog.', liveUrl: 'northstar.studio', nextAction: 'Fix the mobile enquiry form', updated: '2h ago', hasPreview: true },
  { id: 'proj-lumen', name: 'Lumen Notes', kind: 'Product', stage: 'Concept', status: 'Validating', health: 'draft', summary: 'A quiet notes product for deep work.', liveUrl: 'lumen.tejaura.dev', nextAction: 'Validate onboarding', updated: 'Yesterday', hasPreview: true },
  { id: 'proj-fieldnotes', name: 'Field Notes', kind: 'Business', stage: 'Live', status: 'Publishing', health: 'healthy', summary: 'A newsletter business with a weekly publishing rhythm.', liveUrl: 'fieldnotes.tejaura.com', nextAction: 'Prepare issue 14', updated: 'Yesterday', hasPreview: true },
];

const atlasDetail: ProjectDetail = {
  projectId: 'proj-atlas',
  focus: 'Launch the evidence-first homepage',
  focusNote: 'The design is ready for owner review. The live preview renders the current implementation, not a mock animation.',
  tasks: [
    { id: 't1', title: 'Review hero copy and source strip', status: 'running', owner: 'Strategy Lead', due: 'Today', priority: 'P1' },
    { id: 't2', title: 'Run mobile accessibility pass', status: 'queued', owner: 'Design Systems', due: 'Today', priority: 'P1' },
    { id: 't3', title: 'Prepare release notes', status: 'waiting', owner: 'Release Manager', due: 'Tomorrow', priority: 'P2' },
    { id: 't4', title: 'Capture launch evidence', status: 'done', owner: 'Research Lead', due: 'Yesterday', priority: 'P2' },
  ],
  schedules: [
    { id: 's1', title: 'Weekly source freshness check', cadence: 'Every Monday · 08:00', next: 'Mon 08:00', owner: 'Research Lead', status: 'active', approval: false, lastResult: '4 sources rechecked' },
    { id: 's2', title: 'Launch page performance audit', cadence: 'Every 6 hours', next: 'Today 18:00', owner: 'QA Reviewer', status: 'active', approval: false, lastResult: 'All checks passed' },
    { id: 's3', title: 'Release approval reminder', cadence: 'One-time', next: 'Today 16:00', owner: 'Release Manager', status: 'attention', approval: true, lastResult: 'Waiting for owner', lastError: 'Owner approval required' },
  ],
  incidents: [{ id: 'i1', title: 'Source preview timeout on mobile', severity: 'SEV3', status: 'investigating', opened: '2h ago', owner: 'Engineering Lead' }],
  team: [
    { id: 'a1', name: 'Strategy Lead', role: 'Narrative and decision framing', autonomy: 'L1', status: 'active' },
    { id: 'a2', name: 'Research Lead', role: 'Source discovery and claim verification', autonomy: 'L2', status: 'active' },
    { id: 'a3', name: 'Design Systems', role: 'UI, brand, and accessibility review', autonomy: 'L2', status: 'active' },
    { id: 'a4', name: 'Engineering Lead', role: 'Implementation and test evidence', autonomy: 'L2', status: 'active' },
  ],
  files: [
    { name: 'Product brief', kind: 'Document', updated: 'Today' },
    { name: 'Launch narrative', kind: 'Draft', updated: '2h ago' },
    { name: 'Evidence ledger', kind: 'Dataset', updated: 'Yesterday' },
    { name: 'Homepage implementation', kind: 'Code', updated: '12 min ago' },
  ],
  releases: [
    { id: 'r1', version: 'v0.4.2', environment: 'Preview', status: 'ready', date: '12 min ago', note: 'Hero, proof, and mobile navigation' },
    { id: 'r2', version: 'v0.4.1', environment: 'Staging', status: 'live', date: 'Yesterday', note: 'Evidence strip and source sheet' },
    { id: 'r3', version: 'v0.4.0', environment: 'Production', status: 'live', date: '8 Nov', note: 'First private preview' },
  ],
  metrics: [
    { label: 'Preview latency', value: '184 ms', note: 'p95 · local preview', source: 'Preview server', freshness: 'fresh' },
    { label: 'Source coverage', value: '4 / 5', note: 'Current stage', source: 'Evidence ledger', freshness: 'fresh' },
    { label: 'Open incidents', value: '1', note: 'SEV3 · investigating', source: 'Monitoring', freshness: 'fresh' },
  ],
  seo: [
    { label: 'Indexed pages', value: '0', note: 'Private preview; not indexed' },
    { label: 'Content gaps', value: '2', note: 'Pricing and methodology' },
    { label: 'Technical issues', value: '1', note: 'Missing canonical on preview' },
  ],
  support: [
    { label: 'Open conversations', value: '0', note: 'Support inbox not connected' },
    { label: 'Feedback themes', value: '2', note: 'Source trust, mobile reading' },
  ],
  integrations: ['Local preview server', 'Evidence ledger (sample)', 'Secret Vault (reference only)'],
  permissions: ['Owner: full control', 'Design Systems: L2 sandbox', 'Engineering Lead: L2 sandbox', 'Public: no access'],
  activity: [
    { time: '12 min', text: 'Homepage preview rebuilt from the latest implementation.', owner: 'Engineering Lead' },
    { time: '1h', text: 'Mobile navigation simplified after owner feedback.', owner: 'Design Systems' },
    { time: '2h', text: 'Source preview timeout opened as a SEV3 incident.', owner: 'Monitoring' },
  ],
};

const siteDetail: ProjectDetail = {
  projectId: 'proj-site',
  focus: 'Publish the new homepage',
  focusNote: 'The release is waiting for owner approval. The preview is connected to the current local implementation.',
  tasks: [
    { id: 't1', title: 'Approve production release', status: 'waiting', owner: 'Owner', due: 'Today', priority: 'P0' },
    { id: 't2', title: 'Fix mobile navigation overlap', status: 'running', owner: 'Engineering Lead', due: 'Today', priority: 'P1' },
    { id: 't3', title: 'Refresh product screenshots', status: 'queued', owner: 'Content Editor', due: 'Tomorrow', priority: 'P2' },
  ],
  schedules: [
    { id: 's1', title: 'Weekly SEO audit', cadence: 'Every Monday · 09:00', next: 'Mon 09:00', owner: 'SEO Strategist', status: 'active', approval: false, lastResult: '6 opportunities found' },
    { id: 's2', title: 'Uptime and error check', cadence: 'Every 5 minutes', next: 'Today 18:05', owner: 'Monitoring', status: 'active', approval: false, lastResult: 'Healthy' },
    { id: 's3', title: 'Monthly content refresh', cadence: 'First Tuesday · 10:00', next: '3 Dec', owner: 'Content Editor', status: 'active', approval: false, lastResult: '2 pages refreshed' },
  ],
  incidents: [{ id: 'i1', title: 'Mobile navigation overlap at 390px', severity: 'SEV3', status: 'open', opened: '38 min ago', owner: 'Engineering Lead' }],
  team: [
    { id: 'a1', name: 'Content Editor', role: 'Editorial planning and drafts', autonomy: 'L1', status: 'active' },
    { id: 'a2', name: 'SEO Strategist', role: 'Search visibility and technical SEO', autonomy: 'L2', status: 'active' },
    { id: 'a3', name: 'Engineering Lead', role: 'Implementation and release', autonomy: 'L2', status: 'active' },
    { id: 'a4', name: 'QA Reviewer', role: 'Independent release verification', autonomy: 'L1', status: 'active' },
  ],
  files: [
    { name: 'Homepage source', kind: 'Code', updated: '38 min ago' },
    { name: 'Brand assets', kind: 'Assets', updated: '3 days ago' },
    { name: 'Release checklist', kind: 'Document', updated: 'Today' },
  ],
  releases: [
    { id: 'r1', version: '2026.11.22', environment: 'Production', status: 'ready', date: 'Today', note: 'Homepage redesign · waiting approval' },
    { id: 'r2', version: '2026.11.18', environment: 'Production', status: 'live', date: '18 Nov', note: 'Pricing and navigation update' },
    { id: 'r3', version: '2026.11.10', environment: 'Production', status: 'rolled-back', date: '10 Nov', note: 'Reverted after mobile overflow' },
  ],
  metrics: [
    { label: 'Uptime', value: '99.98%', note: '30 days · sample', source: 'Uptime monitor', freshness: 'fresh' },
    { label: 'LCP', value: '1.8 s', note: 'Mobile p75 · sample', source: 'Web vitals', freshness: 'stale' },
    { label: 'Organic clicks', value: '1,284', note: 'Last 28 days · sample', source: 'Search console', freshness: 'fresh' },
  ],
  seo: [
    { label: 'Indexed pages', value: '24', note: 'Search console sample' },
    { label: 'Content gaps', value: '3', note: 'Comparisons, pricing, security' },
    { label: 'Technical issues', value: '2', note: 'Duplicate title, missing alt text' },
  ],
  support: [
    { label: 'Open conversations', value: '4', note: 'Support inbox sample' },
    { label: 'Feedback themes', value: '3', note: 'Pricing clarity, setup time, docs' },
  ],
  integrations: ['Search console (sample)', 'Uptime monitor (sample)', 'Support inbox (sample)'],
  permissions: ['Owner: full control', 'Content Editor: L1 drafts', 'SEO Strategist: L2 read-only analytics', 'Public: read-only'],
  activity: [
    { time: '38 min', text: 'Mobile navigation incident opened after preview check.', owner: 'QA Reviewer' },
    { time: '2h', text: 'Homepage release prepared for owner approval.', owner: 'Release Manager' },
    { time: 'Yesterday', text: 'Weekly SEO audit produced six opportunities.', owner: 'SEO Strategist' },
  ],
};

const vaultDetail: ProjectDetail = {
  projectId: 'proj-vault',
  focus: 'Resolve the provider policy gate',
  focusNote: 'The workspace is built, but provider registration remains owner-gated.',
  tasks: [
    { id: 't1', title: 'Review provider permission matrix', status: 'waiting', owner: 'Owner', due: 'Today', priority: 'P0' },
    { id: 't2', title: 'Verify local runtime compatibility', status: 'running', owner: 'Provider Steward', due: 'Tomorrow', priority: 'P1' },
    { id: 't3', title: 'Draft vault rotation runbook', status: 'queued', owner: 'Security Auditor', due: 'Next week', priority: 'P2' },
  ],
  schedules: [
    { id: 's1', title: 'Provider health check', cadence: 'Every 15 minutes', next: 'Today 18:15', owner: 'Provider Steward', status: 'active', approval: false, lastResult: '2 healthy · 1 unknown' },
    { id: 's2', title: 'Secret rotation review', cadence: 'Monthly', next: '1 Dec', owner: 'Security Auditor', status: 'active', approval: true, lastResult: 'Waiting for owner' },
  ],
  incidents: [{ id: 'i1', title: 'Provider compatibility unknown for one endpoint', severity: 'SEV3', status: 'investigating', opened: '1h ago', owner: 'Provider Steward' }],
  team: [
    { id: 'a1', name: 'Provider Steward', role: 'Connections and capability truth', autonomy: 'L1', status: 'active' },
    { id: 'a2', name: 'Security Auditor', role: 'Secrets, permissions, and residual risk', autonomy: 'L1', status: 'attention' },
    { id: 'a3', name: 'Engineering Lead', role: 'Vault implementation', autonomy: 'L2', status: 'active' },
  ],
  files: [
    { name: 'Provider policy', kind: 'Document', updated: '1h ago' },
    { name: 'Vault implementation', kind: 'Code', updated: 'Yesterday' },
    { name: 'Threat model', kind: 'Document', updated: '3 days ago' },
  ],
  releases: [
    { id: 'r1', version: 'v0.2.0', environment: 'Staging', status: 'ready', date: '1h ago', note: 'Provider policy gate' },
    { id: 'r2', version: 'v0.1.0', environment: 'Preview', status: 'live', date: '5 days ago', note: 'Vault shell' },
  ],
  metrics: [
    { label: 'Providers', value: '3', note: '1 unknown', source: 'Connection registry', freshness: 'fresh' },
    { label: 'Secrets', value: '4', note: 'Metadata only', source: 'Secret Vault', freshness: 'fresh' },
  ],
  seo: [{ label: 'Indexed pages', value: '0', note: 'Private platform' }],
  support: [{ label: 'Open conversations', value: '0', note: 'Not connected' }],
  integrations: ['Local model runtime (sample)', 'Secret Vault (reference only)'],
  permissions: ['Owner: full control', 'Provider Steward: L1 advise', 'Security Auditor: L1 review'],
  activity: [
    { time: '1h', text: 'Provider policy gate prepared for owner review.', owner: 'Provider Steward' },
    { time: '3h', text: 'Unknown compatibility flagged on one endpoint.', owner: 'Monitoring' },
  ],
};

const northstarDetail: ProjectDetail = {
  projectId: 'proj-northstar',
  focus: 'Fix the mobile enquiry form',
  focusNote: 'The form is the only conversion path. The mobile layout is broken at 390px.',
  tasks: [
    { id: 't1', title: 'Fix mobile enquiry form layout', status: 'running', owner: 'Engineering Lead', due: 'Today', priority: 'P0' },
    { id: 't2', title: 'Review form analytics', status: 'queued', owner: 'Analytics Analyst', due: 'Tomorrow', priority: 'P1' },
    { id: 't3', title: 'Draft case-study refresh', status: 'waiting', owner: 'Content Editor', due: 'Next week', priority: 'P2' },
  ],
  schedules: [
    { id: 's1', title: 'Daily conversion check', cadence: 'Daily · 08:00', next: 'Tomorrow 08:00', owner: 'Analytics Analyst', status: 'active', approval: false, lastResult: 'Form drop-off flagged' },
    { id: 's2', title: 'Weekly SEO audit', cadence: 'Every Friday · 09:00', next: 'Fri 09:00', owner: 'SEO Strategist', status: 'active', approval: false, lastResult: '3 opportunities' },
  ],
  incidents: [{ id: 'i1', title: 'Mobile enquiry form submit failure', severity: 'SEV2', status: 'open', opened: '2h ago', owner: 'Engineering Lead' }],
  team: [
    { id: 'a1', name: 'Engineering Lead', role: 'Site implementation', autonomy: 'L2', status: 'active' },
    { id: 'a2', name: 'Analytics Analyst', role: 'Conversion and traffic evidence', autonomy: 'L1', status: 'active' },
    { id: 'a3', name: 'Content Editor', role: 'Case studies and service pages', autonomy: 'L1', status: 'active' },
  ],
  files: [
    { name: 'Enquiry form source', kind: 'Code', updated: '2h ago' },
    { name: 'Client brief', kind: 'Document', updated: 'Last week' },
    { name: 'Analytics export', kind: 'Dataset', updated: 'Today' },
  ],
  releases: [
    { id: 'r1', version: 'v1.8.2', environment: 'Production', status: 'live', date: 'Today', note: 'Form validation update' },
    { id: 'r2', version: 'v1.8.1', environment: 'Production', status: 'live', date: '3 days ago', note: 'Case-study page' },
  ],
  metrics: [
    { label: 'Sessions', value: '8,420', note: 'Last 28 days · sample', source: 'Analytics', freshness: 'fresh' },
    { label: 'Enquiry rate', value: '0.8%', note: 'Down from 1.6% · sample', source: 'Analytics', freshness: 'stale' },
    { label: 'LCP', value: '2.6 s', note: 'Mobile p75 · sample', source: 'Web vitals', freshness: 'fresh' },
  ],
  seo: [
    { label: 'Indexed pages', value: '18', note: 'Search console sample' },
    { label: 'Content gaps', value: '4', note: 'Service pages and FAQs' },
  ],
  support: [
    { label: 'Open conversations', value: '2', note: 'Form and pricing questions' },
    { label: 'Feedback themes', value: '2', note: 'Form errors, pricing clarity' },
  ],
  integrations: ['Analytics (sample)', 'Search console (sample)', 'Support inbox (sample)'],
  permissions: ['Owner: full control', 'Client: read-only reports', 'Engineering Lead: L2 sandbox'],
  activity: [
    { time: '2h', text: 'SEV2 opened for mobile form submit failure.', owner: 'Monitoring' },
    { time: '5h', text: 'Conversion drop detected in daily check.', owner: 'Analytics Analyst' },
  ],
};

const lumenDetail: ProjectDetail = {
  projectId: 'proj-lumen',
  focus: 'Validate onboarding before build',
  focusNote: 'The product is a concept. The next decision is whether to build the onboarding prototype.',
  tasks: [
    { id: 't1', title: 'Draft onboarding hypothesis', status: 'running', owner: 'Strategy Lead', due: 'Tomorrow', priority: 'P1' },
    { id: 't2', title: 'Interview five deep-work users', status: 'queued', owner: 'Research Lead', due: 'Next week', priority: 'P2' },
    { id: 't3', title: 'Design a clickable prototype', status: 'waiting', owner: 'Design Systems', due: 'After research', priority: 'P2' },
  ],
  schedules: [{ id: 's1', title: 'Weekly market scan', cadence: 'Every Monday · 07:00', next: 'Mon 07:00', owner: 'Market Scout', status: 'active', approval: false, lastResult: '2 adjacent launches' }],
  incidents: [],
  team: [
    { id: 'a1', name: 'Strategy Lead', role: 'Product thesis', autonomy: 'L1', status: 'active' },
    { id: 'a2', name: 'Research Lead', role: 'User interviews', autonomy: 'L1', status: 'active' },
    { id: 'a3', name: 'Design Systems', role: 'Prototype design', autonomy: 'L1', status: 'paused' },
  ],
  files: [
    { name: 'Concept brief', kind: 'Document', updated: 'Yesterday' },
    { name: 'Market scan', kind: 'Dataset', updated: '3 days ago' },
  ],
  releases: [],
  metrics: [
    { label: 'Interviews', value: '0 / 5', note: 'Recruiting', source: 'Research plan', freshness: 'fresh' },
    { label: 'Adjacent launches', value: '2', note: 'Last 7 days · sample', source: 'Market scan', freshness: 'stale' },
  ],
  seo: [{ label: 'Indexed pages', value: '0', note: 'Not public' }],
  support: [{ label: 'Open conversations', value: '0', note: 'Not connected' }],
  integrations: ['Market scan (sample)'],
  permissions: ['Owner: full control', 'Strategy Lead: L1', 'Research Lead: L1'],
  activity: [{ time: 'Yesterday', text: 'Onboarding hypothesis added to the concept brief.', owner: 'Strategy Lead' }],
};

const fieldnotesDetail: ProjectDetail = {
  projectId: 'proj-fieldnotes',
  focus: 'Prepare issue 14',
  focusNote: 'The editorial calendar is on track. The next step is a draft and a publish approval.',
  tasks: [
    { id: 't1', title: 'Draft issue 14 opening essay', status: 'running', owner: 'Content Editor', due: 'Tomorrow', priority: 'P1' },
    { id: 't2', title: 'Review subscriber feedback', status: 'queued', owner: 'Support Triage', due: 'Today', priority: 'P2' },
    { id: 't3', title: 'Schedule social excerpts', status: 'waiting', owner: 'Social Planner', due: 'Wednesday', priority: 'P2' },
  ],
  schedules: [
    { id: 's1', title: 'Issue publishing', cadence: 'Every Thursday · 07:00', next: 'Thu 07:00', owner: 'Content Editor', status: 'active', approval: true, lastResult: 'Issue 13 published' },
    { id: 's2', title: 'Subscriber feedback digest', cadence: 'Daily · 17:00', next: 'Today 17:00', owner: 'Support Triage', status: 'active', approval: false, lastResult: '4 replies summarised' },
  ],
  incidents: [],
  team: [
    { id: 'a1', name: 'Content Editor', role: 'Editorial and publishing', autonomy: 'L1', status: 'active' },
    { id: 'a2', name: 'Support Triage', role: 'Subscriber feedback', autonomy: 'L1', status: 'active' },
    { id: 'a3', name: 'Social Planner', role: 'Channel scheduling', autonomy: 'L1', status: 'active' },
  ],
  files: [
    { name: 'Editorial calendar', kind: 'Document', updated: 'Today' },
    { name: 'Issue 13 archive', kind: 'Document', updated: 'Last week' },
    { name: 'Subscriber list', kind: 'Dataset', updated: 'Today' },
  ],
  releases: [{ id: 'r1', version: 'Issue 13', environment: 'Production', status: 'live', date: 'Last Thursday', note: 'Published to 2,140 subscribers' }],
  metrics: [
    { label: 'Subscribers', value: '2,140', note: 'Sample export', source: 'Email platform', freshness: 'fresh' },
    { label: 'Open rate', value: '48%', note: 'Issue 13 · sample', source: 'Email platform', freshness: 'stale' },
  ],
  seo: [{ label: 'Indexed pages', value: '32', note: 'Archive pages' }],
  support: [
    { label: 'Open conversations', value: '6', note: 'Subscriber replies' },
    { label: 'Feedback themes', value: '2', note: 'Length, archive navigation' },
  ],
  integrations: ['Email platform (sample)', 'Support inbox (sample)'],
  permissions: ['Owner: full control', 'Content Editor: L1', 'Support Triage: L1', 'Social Planner: L1'],
  activity: [
    { time: 'Today', text: 'Issue 14 draft started.', owner: 'Content Editor' },
    { time: 'Yesterday', text: 'Subscriber feedback digest produced.', owner: 'Support Triage' },
  ],
};

export const PROJECT_DETAILS: Record<string, ProjectDetail> = {
  'proj-atlas': atlasDetail,
  'proj-site': siteDetail,
  'proj-vault': vaultDetail,
  'proj-northstar': northstarDetail,
  'proj-lumen': lumenDetail,
  'proj-fieldnotes': fieldnotesDetail,
};

export function projectById(id: string): ProjectSummary {
  return PROJECTS.find((project) => project.id === id) ?? PROJECTS[0]!;
}

export function detailForProject(id: string): ProjectDetail {
  return PROJECT_DETAILS[id] ?? atlasDetail;
}

export type ChatRole = 'owner' | 'tejaura' | 'system';

export interface ChatPlanStep {
  label: string;
  capability: string;
  status: 'ready' | 'needs-install' | 'needs-approval';
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  body: string;
  meta?: string;
  plan?: ChatPlanStep[];
  capability?: { name: string; category: string; reason: string; state: string };
}

export interface ChatThread {
  id: string;
  title: string;
  projectId?: string;
  updated: string;
  mode: 'Ask' | 'Plan' | 'Build' | 'Operate';
  messages: ChatMessage[];
}

export const CHAT_THREADS: ChatThread[] = [
  {
    id: 'thread-launch',
    title: 'Design the AI ATLAS homepage',
    projectId: 'proj-atlas',
    updated: '12 min',
    mode: 'Build',
    messages: [
      { id: 'm1', role: 'owner', body: 'Design the AI ATLAS homepage and show me the live preview. Make it feel premium and evidence-first.' },
      {
        id: 'm2',
        role: 'tejaura',
        body: 'I have the project brief, the current implementation, and the verified Design Systems agent. I will prepare a visual plan and open the live canvas.',
        meta: 'Plan prepared · 4 steps · owner review before publish',
        plan: [
          { label: 'Read the project brief and current page structure', capability: 'Project context', status: 'ready' },
          { label: 'Draft a simpler navigation and editorial hero', capability: 'Design Systems', status: 'ready' },
          { label: 'Render desktop and mobile previews', capability: 'Visual construction', status: 'ready' },
          { label: 'Run accessibility and release checks', capability: 'Accessibility Reviewer', status: 'needs-approval' },
        ],
      },
    ],
  },
  {
    id: 'thread-seo',
    title: 'Find and prepare an SEO agent',
    projectId: 'proj-site',
    updated: '38 min',
    mode: 'Operate',
    messages: [
      { id: 'm1', role: 'owner', body: 'Find an SEO agent, verify it, install it and prepare it for the TEJAURA Website.' },
      {
        id: 'm2',
        role: 'tejaura',
        body: 'The verified catalog has SEO Strategist 2.4.0. It requests read access to search analytics and draft-only content access. It is not operational until installation, testing, and owner approval complete.',
        capability: { name: 'SEO Strategist', category: 'SEO & Growth', reason: 'Technical audits, query opportunities, and content briefs', state: 'installed · not tested' },
      },
    ],
  },
  {
    id: 'thread-failed',
    title: 'Which projects need attention?',
    updated: '2h',
    mode: 'Ask',
    messages: [
      { id: 'm1', role: 'owner', body: 'Show me which projects have failed tasks or open incidents.' },
      { id: 'm2', role: 'tejaura', body: 'Two projects need attention: Northstar Studio has a SEV2 mobile form incident, and TEJAURA Website has a mobile navigation overlap plus a release waiting for owner approval. Model Vault has an unknown provider compatibility check.', meta: 'Derived from the current sample project state' },
    ],
  },
  {
    id: 'thread-feedback',
    title: 'Analyse Northstar feedback',
    projectId: 'proj-northstar',
    updated: 'Yesterday',
    mode: 'Ask',
    messages: [
      { id: 'm1', role: 'owner', body: 'Analyse customer feedback for Northstar and suggest improvements.' },
      {
        id: 'm2',
        role: 'tejaura',
        body: 'I can prepare a feedback brief, but the support inbox is only a sample source. I will separate observed themes from model interpretation and flag the missing source.',
        plan: [
          { label: 'Read approved feedback items', capability: 'Support Triage', status: 'ready' },
          { label: 'Cluster themes and cite items', capability: 'Analytics Analyst', status: 'ready' },
          { label: 'Draft improvement opportunities', capability: 'Growth Strategist', status: 'needs-install' },
        ],
      },
    ],
  },
  {
    id: 'thread-schedule',
    title: 'Weekly SEO audit schedule',
    projectId: 'proj-site',
    updated: 'Yesterday',
    mode: 'Operate',
    messages: [
      { id: 'm1', role: 'owner', body: 'Create a weekly SEO audit schedule for the TEJAURA Website every Monday at 9am.' },
      {
        id: 'm2',
        role: 'tejaura',
        body: 'Prepared: weekly SEO audit for TEJAURA Website, Monday 09:00 owner time, assigned to SEO Strategist, priority P1, no approval required for read-only analysis. Publishing changes still require approval.',
        plan: [
          { label: 'Create schedule and idempotency key', capability: 'Scheduling', status: 'ready' },
          { label: 'Assign verified SEO Strategist', capability: 'SEO Strategist', status: 'ready' },
          { label: 'Write report to project workspace', capability: 'Project context', status: 'ready' },
        ],
      },
    ],
  },
];

export const CHAT_PROMPTS = [
  'Create a new website project',
  'Design the AI ATLAS homepage',
  'Find an SEO agent and verify it',
  'Show projects with failed tasks',
  "Prepare next week's social posts",
];

export type ModuleState =
  | 'discovered'
  | 'downloaded'
  | 'installed'
  | 'tested'
  | 'enabled'
  | 'operational'
  | 'update-available'
  | 'incompatible';

export interface ModulePackage {
  id: string;
  name: string;
  category: string;
  publisher: string;
  version: string;
  state: ModuleState;
  summary: string;
  capabilities: string[];
  permissions: { label: string; risk: 'low' | 'medium' | 'high' }[];
  compatibility: string;
  source: string;
  integrity: string;
  dependencies: string[];
  lastTest: string;
  size: string;
  projectScope: string;
}

export const MODULE_CATEGORIES = [
  'All capabilities',
  'Business and Strategy',
  'Opportunity and Market Research',
  'UI/UX Design',
  'Graphic Design and Branding',
  'Advertising and Creative',
  'Video and Motion',
  'Website and Application Development',
  'Engineering and Coding',
  'QA and Testing',
  'Security',
  'SEO and Growth',
  'Content and Social Media',
  'Email Operations',
  'Customer Support',
  'Analytics and Finance',
  'Automation and Integrations',
  'Product Operations',
];

export const MODULES: ModulePackage[] = [
  {
    id: 'mod-seo', name: 'SEO Strategist', category: 'SEO and Growth', publisher: 'TEJAURA Verified', version: '2.4.0', state: 'installed',
    summary: 'Technical SEO audits, query opportunities, and content briefs with source citations.',
    capabilities: ['Crawl audit', 'Query opportunities', 'Content brief', 'Internal link plan'],
    permissions: [{ label: 'Read search analytics', risk: 'medium' }, { label: 'Draft content only', risk: 'low' }, { label: 'No publishing', risk: 'low' }],
    compatibility: 'Control plane 0.4+ · project-scoped', source: 'verified.tejaura.dev/seo-strategist', integrity: 'sha256: 7f3a…b91c',
    dependencies: ['research-core 1.2', 'analytics-reader 1.0'], lastTest: 'Not tested on this host', size: '18.4 MB', projectScope: 'TEJAURA Website',
  },
  {
    id: 'mod-ux', name: 'Design Systems Agent', category: 'UI/UX Design', publisher: 'TEJAURA Verified', version: '1.8.2', state: 'operational',
    summary: 'Visual layout construction, design tokens, responsive review, and accessibility checks.',
    capabilities: ['Layout construction', 'Token management', 'Responsive preview', 'A11y review'],
    permissions: [{ label: 'Read project files', risk: 'low' }, { label: 'Write sandbox preview', risk: 'medium' }, { label: 'No production deploy', risk: 'low' }],
    compatibility: 'Control plane 0.4+ · Studio bridge', source: 'verified.tejaura.dev/design-systems', integrity: 'sha256: 41be…0a72',
    dependencies: ['studio-bridge 2.0'], lastTest: 'Passed 14 checks · 22 Nov', size: '24.1 MB', projectScope: 'AI ATLAS · TEJAURA Website',
  },
  {
    id: 'mod-brand', name: 'Brand Designer', category: 'Graphic Design and Branding', publisher: 'TEJAURA Verified', version: '1.3.0', state: 'tested',
    summary: 'Brand direction, logo exploration, palette, typography, and usage rules.',
    capabilities: ['Brand direction', 'Logo exploration', 'Palette', 'Usage guide'],
    permissions: [{ label: 'Read brand assets', risk: 'low' }, { label: 'Write sandbox assets', risk: 'medium' }],
    compatibility: 'Studio 2.0+', source: 'verified.tejaura.dev/brand-designer', integrity: 'sha256: b2c1…7de0',
    dependencies: ['asset-library 1.4'], lastTest: 'Passed 8 checks · 21 Nov', size: '31.7 MB', projectScope: 'AI ATLAS',
  },
  {
    id: 'mod-content', name: 'Content Editor', category: 'Content and Social Media', publisher: 'TEJAURA Verified', version: '2.0.1', state: 'enabled',
    summary: 'Editorial planning, drafts, fact-check prompts, and publishing checklists.',
    capabilities: ['Editorial calendar', 'Draft', 'Fact-check checklist', 'Publish brief'],
    permissions: [{ label: 'Read project knowledge', risk: 'low' }, { label: 'Draft only', risk: 'low' }, { label: 'Publishing requires approval', risk: 'medium' }],
    compatibility: 'Control plane 0.4+', source: 'verified.tejaura.dev/content-editor', integrity: 'sha256: 9da0…4c18',
    dependencies: ['knowledge-core 1.1'], lastTest: 'Passed 11 checks · 20 Nov', size: '12.3 MB', projectScope: 'TEJAURA Website · Field Notes',
  },
  {
    id: 'mod-social', name: 'Social Planner', category: 'Content and Social Media', publisher: 'Community Verified', version: '0.9.4', state: 'discovered',
    summary: 'Channel-specific drafts, calendar planning, and approved scheduling.',
    capabilities: ['Content calendar', 'Channel drafts', 'Schedule queue', 'Metric read'],
    permissions: [{ label: 'Read approved content', risk: 'low' }, { label: 'Write scheduled posts', risk: 'high' }, { label: 'No paid promotion', risk: 'low' }],
    compatibility: 'Control plane 0.4+ · owner grant required', source: 'community.tejaura.dev/social-planner', integrity: 'sha256: 2e77…9b0a',
    dependencies: ['content-core 2.0'], lastTest: 'Not tested', size: '9.8 MB', projectScope: 'Not assigned',
  },
  {
    id: 'mod-support', name: 'Support Triage', category: 'Customer Support', publisher: 'TEJAURA Verified', version: '1.6.0', state: 'installed',
    summary: 'Feedback ingestion, theme clustering, reply drafts, and escalation.',
    capabilities: ['Inbox triage', 'Theme clustering', 'Reply draft', 'Escalation'],
    permissions: [{ label: 'Read support inbox', risk: 'high' }, { label: 'Draft replies only', risk: 'medium' }, { label: 'No auto-send', risk: 'low' }],
    compatibility: 'Control plane 0.4+ · PII policy required', source: 'verified.tejaura.dev/support-triage', integrity: 'sha256: 5aa2…1cf8',
    dependencies: ['pii-redactor 1.0'], lastTest: 'Not tested on this host', size: '16.9 MB', projectScope: 'Northstar Studio',
  },
  {
    id: 'mod-analytics', name: 'Analytics Analyst', category: 'Analytics and Finance', publisher: 'TEJAURA Verified', version: '3.1.0', state: 'operational',
    summary: 'Metric definitions, funnel analysis, freshness checks, and evidence-backed reports.',
    capabilities: ['Metric definitions', 'Funnel analysis', 'Freshness checks', 'Report'],
    permissions: [{ label: 'Read analytics', risk: 'medium' }, { label: 'No financial transactions', risk: 'low' }],
    compatibility: 'Control plane 0.4+', source: 'verified.tejaura.dev/analytics-analyst', integrity: 'sha256: c731…88aa',
    dependencies: ['metric-core 2.2'], lastTest: 'Passed 19 checks · 22 Nov', size: '22.5 MB', projectScope: 'TEJAURA Website · Northstar Studio',
  },
  {
    id: 'mod-qa', name: 'QA Reviewer', category: 'QA and Testing', publisher: 'TEJAURA Verified', version: '2.2.0', state: 'enabled',
    summary: 'Independent acceptance checks, regression review, and release evidence.',
    capabilities: ['Acceptance tests', 'Regression review', 'Release evidence'],
    permissions: [{ label: 'Read project code', risk: 'low' }, { label: 'Run sandbox tests', risk: 'medium' }],
    compatibility: 'Control plane 0.4+ · sandbox required', source: 'verified.tejaura.dev/qa-reviewer', integrity: 'sha256: 7b13…e0d4',
    dependencies: ['sandbox-runner 1.8'], lastTest: 'Passed 12 checks · 21 Nov', size: '14.2 MB', projectScope: 'AI ATLAS · TEJAURA Website',
  },
  {
    id: 'mod-security', name: 'Security Auditor', category: 'Security', publisher: 'TEJAURA Verified', version: '1.9.1', state: 'update-available',
    summary: 'Permission review, secret redaction checks, dependency risk, and threat modelling.',
    capabilities: ['Permission review', 'Secret redaction', 'Dependency risk', 'Threat model'],
    permissions: [{ label: 'Read policy and code', risk: 'medium' }, { label: 'No credential access', risk: 'low' }],
    compatibility: 'Control plane 0.4+', source: 'verified.tejaura.dev/security-auditor', integrity: 'sha256: 1f0c…6b2a',
    dependencies: ['policy-reader 1.0'], lastTest: 'Passed 17 checks · 18 Nov', size: '19.1 MB', projectScope: 'All projects · read-only',
  },
  {
    id: 'mod-email', name: 'Email Operator', category: 'Email Operations', publisher: 'Community Verified', version: '0.8.2', state: 'tested',
    summary: 'Newsletter assembly, subscriber segments, and send approval preparation.',
    capabilities: ['Newsletter assembly', 'Segments', 'Send approval brief'],
    permissions: [{ label: 'Read subscriber data', risk: 'high' }, { label: 'Draft campaigns', risk: 'medium' }, { label: 'No send without approval', risk: 'low' }],
    compatibility: 'Control plane 0.4+ · email grant required', source: 'community.tejaura.dev/email-operator', integrity: 'sha256: 4c91…d0e3',
    dependencies: ['email-adapter 1.2'], lastTest: 'Passed 6 checks · 19 Nov', size: '11.6 MB', projectScope: 'Field Notes',
  },
  {
    id: 'mod-market', name: 'Market Scout', category: 'Opportunity and Market Research', publisher: 'Community Verified', version: '1.1.0', state: 'installed',
    summary: 'Public market signals, competitor changes, and opportunity briefs.',
    capabilities: ['Public source scan', 'Competitor change', 'Opportunity brief'],
    permissions: [{ label: 'Read public sources', risk: 'low' }, { label: 'No private data', risk: 'low' }],
    compatibility: 'Control plane 0.4+ · egress allowlist', source: 'community.tejaura.dev/market-scout', integrity: 'sha256: a0e4…3f91',
    dependencies: ['web-reader 1.0'], lastTest: 'Not tested on this host', size: '8.4 MB', projectScope: 'Lumen Notes',
  },
  {
    id: 'mod-release', name: 'Release Manager', category: 'Product Operations', publisher: 'TEJAURA Verified', version: '2.0.0', state: 'operational',
    summary: 'Release checklists, owner approvals, deployment evidence, and rollback records.',
    capabilities: ['Release checklist', 'Approval gate', 'Deployment evidence', 'Rollback record'],
    permissions: [{ label: 'Read release state', risk: 'low' }, { label: 'Request production deploy', risk: 'high' }, { label: 'No self-approval', risk: 'low' }],
    compatibility: 'Control plane 0.4+ · owner gate', source: 'verified.tejaura.dev/release-manager', integrity: 'sha256: 6d22…9c47',
    dependencies: ['deploy-reader 1.0'], lastTest: 'Passed 15 checks · 22 Nov', size: '17.3 MB', projectScope: 'AI ATLAS · TEJAURA Website',
  },
  {
    id: 'mod-automation', name: 'Workflow Connector', category: 'Automation and Integrations', publisher: 'Community', version: '0.5.0', state: 'incompatible',
    summary: 'Generic workflow connector; not yet compatible with the current policy kernel.',
    capabilities: ['Webhook trigger', 'Workflow map'],
    permissions: [{ label: 'Network egress', risk: 'high' }, { label: 'Write external systems', risk: 'high' }],
    compatibility: 'Requires control plane 0.6+', source: 'community.tejaura.dev/workflow-connector', integrity: 'Unverified',
    dependencies: ['connector-core 0.9'], lastTest: 'Blocked by compatibility', size: '5.2 MB', projectScope: 'Not assigned',
  },
  {
    id: 'mod-accessibility', name: 'Accessibility Reviewer', category: 'UI/UX Design', publisher: 'TEJAURA Verified', version: '1.4.2', state: 'tested',
    summary: 'WCAG 2.2 review, keyboard checks, contrast, and responsive accessibility evidence.',
    capabilities: ['WCAG review', 'Keyboard check', 'Contrast check', 'Responsive review'],
    permissions: [{ label: 'Read rendered preview', risk: 'low' }, { label: 'No production change', risk: 'low' }],
    compatibility: 'Studio 2.0+', source: 'verified.tejaura.dev/accessibility-reviewer', integrity: 'sha256: 0e17…a6c2',
    dependencies: ['preview-reader 1.0'], lastTest: 'Passed 9 checks · 21 Nov', size: '7.7 MB', projectScope: 'AI ATLAS',
  },
];

export type ScheduleKind = 'Recurring' | 'One-time' | 'Event' | 'Manual';
export type ScheduleCategory = 'Maintenance' | 'Publishing' | 'SEO' | 'Email' | 'Support' | 'Product' | 'Growth' | 'Content';
export const SCHEDULE_CATEGORIES: ScheduleCategory[] = ['Maintenance', 'Publishing', 'SEO', 'Email', 'Support', 'Product', 'Growth', 'Content'];
export type ScheduleStatus = 'active' | 'paused' | 'attention' | 'waiting-approval';

export interface ScheduleItem {
  id: string;
  title: string;
  purpose: string;
  projectId: string;
  category: ScheduleCategory;
  owner: string;
  kind: ScheduleKind;
  cadence: string;
  next: string;
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  status: ScheduleStatus;
  approval: boolean;
  lastResult: string;
  lastError?: string;
  history: { date: string; result: string; detail: string }[];
}

export const SCHEDULES: ScheduleItem[] = [
  { id: 'sch-1', category: 'SEO', title: 'Weekly SEO audit', purpose: 'Find technical issues, query opportunities, and content gaps.', projectId: 'proj-site', owner: 'SEO Strategist', kind: 'Recurring', cadence: 'Every Monday · 09:00', next: 'Mon 09:00', priority: 'P1', status: 'active', approval: false, lastResult: '6 opportunities found', history: [{ date: '18 Nov', result: 'Passed', detail: '6 opportunities · 2 technical issues' }, { date: '11 Nov', result: 'Passed', detail: '4 opportunities · 1 technical issue' }] },
  { id: 'sch-2', category: 'Maintenance', title: 'Uptime and error check', purpose: 'Detect availability, error-rate, and latency regressions.', projectId: 'proj-site', owner: 'Monitoring', kind: 'Recurring', cadence: 'Every 5 minutes', next: 'Today 18:05', priority: 'P0', status: 'active', approval: false, lastResult: 'Healthy', history: [{ date: '18:00', result: 'Passed', detail: '200 OK · 184 ms' }, { date: '17:55', result: 'Passed', detail: '200 OK · 190 ms' }] },
  { id: 'sch-3', category: 'Publishing', title: 'Homepage release approval', purpose: 'Request owner approval before production deployment.', projectId: 'proj-site', owner: 'Release Manager', kind: 'One-time', cadence: 'Today · 16:00', next: 'Today 16:00', priority: 'P0', status: 'waiting-approval', approval: true, lastResult: 'Waiting for owner', lastError: 'Production deploy requires owner approval', history: [{ date: 'Today', result: 'Blocked', detail: 'Approval not yet recorded' }] },
  { id: 'sch-4', category: 'Content', title: 'Source freshness check', purpose: 'Recheck the evidence behind the current narrative.', projectId: 'proj-atlas', owner: 'Research Lead', kind: 'Recurring', cadence: 'Every Monday · 08:00', next: 'Mon 08:00', priority: 'P2', status: 'active', approval: false, lastResult: '4 sources rechecked', history: [{ date: '18 Nov', result: 'Passed', detail: '4 sources · 1 stale' }] },
  { id: 'sch-5', category: 'Maintenance', title: 'Launch page performance audit', purpose: 'Check latency, layout stability, and mobile rendering.', projectId: 'proj-atlas', owner: 'QA Reviewer', kind: 'Recurring', cadence: 'Every 6 hours', next: 'Today 18:00', priority: 'P1', status: 'active', approval: false, lastResult: 'All checks passed', history: [{ date: '12:00', result: 'Passed', detail: 'LCP 1.8 s · CLS 0.02' }] },
  { id: 'sch-6', category: 'Growth', title: 'Daily conversion check', purpose: 'Compare funnel conversion against the rolling baseline.', projectId: 'proj-northstar', owner: 'Analytics Analyst', kind: 'Recurring', cadence: 'Daily · 08:00', next: 'Tomorrow 08:00', priority: 'P1', status: 'attention', approval: false, lastResult: 'Form drop-off flagged', lastError: 'Enquiry rate below baseline', history: [{ date: 'Today', result: 'Warning', detail: 'Enquiry rate 0.8% vs 1.6% baseline' }, { date: 'Yesterday', result: 'Passed', detail: 'Enquiry rate 1.5%' }] },
  { id: 'sch-7', category: 'Growth', title: 'Weekly market scan', purpose: 'Review public market changes and adjacent launches.', projectId: 'proj-lumen', owner: 'Market Scout', kind: 'Recurring', cadence: 'Every Monday · 07:00', next: 'Mon 07:00', priority: 'P3', status: 'active', approval: false, lastResult: '2 adjacent launches', history: [{ date: '18 Nov', result: 'Passed', detail: '2 launches · 1 pricing change' }] },
  { id: 'sch-8', category: 'Publishing', title: 'Issue publishing', purpose: 'Publish the weekly issue after editorial and owner approval.', projectId: 'proj-fieldnotes', owner: 'Content Editor', kind: 'Recurring', cadence: 'Every Thursday · 07:00', next: 'Thu 07:00', priority: 'P1', status: 'active', approval: true, lastResult: 'Issue 13 published', history: [{ date: 'Last Thursday', result: 'Published', detail: 'Issue 13 · 2,140 subscribers' }] },
  { id: 'sch-9', category: 'Support', title: 'Subscriber feedback digest', purpose: 'Summarise replies and flag support or retention issues.', projectId: 'proj-fieldnotes', owner: 'Support Triage', kind: 'Recurring', cadence: 'Daily · 17:00', next: 'Today 17:00', priority: 'P2', status: 'active', approval: false, lastResult: '4 replies summarised', history: [{ date: 'Yesterday', result: 'Passed', detail: '4 replies · 1 escalation' }] },
  { id: 'sch-10', category: 'Maintenance', title: 'Provider health check', purpose: 'Check local model endpoints and connection health.', projectId: 'proj-vault', owner: 'Provider Steward', kind: 'Recurring', cadence: 'Every 15 minutes', next: 'Today 18:15', priority: 'P1', status: 'active', approval: false, lastResult: '2 healthy · 1 unknown', history: [{ date: '18:00', result: 'Warning', detail: '1 endpoint compatibility unknown' }] },
  { id: 'sch-11', category: 'Support', title: 'Incident opened', purpose: 'Prepare an incident brief when a SEV1/SEV2 alert fires.', projectId: 'proj-northstar', owner: 'Monitoring', kind: 'Event', cadence: 'On incident', next: 'When triggered', priority: 'P0', status: 'active', approval: false, lastResult: 'Triggered 2h ago', history: [{ date: '2h ago', result: 'Triggered', detail: 'SEV2 mobile form failure' }] },
  { id: 'sch-12', category: 'Product', title: 'Agent maintenance review', purpose: 'Review agent health, tool grants, and workflow quality.', projectId: 'proj-atlas', owner: 'QA Reviewer', kind: 'Manual', cadence: 'On owner request', next: 'Not scheduled', priority: 'P3', status: 'paused', approval: false, lastResult: 'Last run 8 Nov', history: [{ date: '8 Nov', result: 'Passed', detail: '4 agents reviewed' }] },
  { id: 'sch-13', category: 'Email', title: 'Newsletter send approval', purpose: 'Assemble the weekly issue and request owner approval before send.', projectId: 'proj-fieldnotes', owner: 'Email Operator', kind: 'Recurring', cadence: 'Every Thursday · 06:00', next: 'Thu 06:00', priority: 'P1', status: 'waiting-approval', approval: true, lastResult: 'Draft ready', lastError: 'Send requires owner approval', history: [{ date: 'Last Thursday', result: 'Sent', detail: 'Issue 13 · 2,140 subscribers' }] },
  { id: 'sch-14', category: 'Product', title: 'Product release notes', purpose: 'Draft release notes and update the product changelog after a release.', projectId: 'proj-atlas', owner: 'Content Editor', kind: 'Event', cadence: 'On release', next: 'When triggered', priority: 'P2', status: 'active', approval: false, lastResult: 'Draft prepared', history: [{ date: '12 min ago', result: 'Prepared', detail: 'v0.4.2 release notes' }] },
];

export const DESIGN_VERSIONS = [
  { id: 'v3', label: 'v3 · Owner review', note: 'Simpler navigation and editorial hero', time: '12 min ago' },
  { id: 'v2', label: 'v2 · Mobile pass', note: 'Proof moved below the hero; CTA remains visible', time: '1h ago' },
  { id: 'v1', label: 'v1 · First canvas', note: 'Initial structure and evidence-first copy', time: '3h ago' },
];
