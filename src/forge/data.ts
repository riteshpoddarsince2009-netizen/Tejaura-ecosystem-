import type {
  Agent,
  Approval,
  Decision,
  Evidence,
  Project,
  Provider,
  ScreenId,
  Task,
  Workspace,
} from './types.ts';

export const PRIMARY_WORKSPACES: Workspace[] = [
  { id: 'chats', label: 'Chats', icon: 'message', description: 'Talk to TEJAURA and turn intent into coordinated work' },
  { id: 'projects', label: 'Projects', icon: 'folder', description: 'Websites, products, and business systems' },
  { id: 'scheduling', label: 'Schedules', icon: 'activity', description: 'Schedules & Operations: recurring work, runs, approvals, and results' },
  { id: 'modules', label: 'Modules', icon: 'package', description: 'Modules & Agents: discover, verify, install, and govern capabilities' },
  { id: 'settings', label: 'Settings', icon: 'settings', description: 'Settings & Connections: security, providers, and boundaries' },
];

export const SECONDARY_WORKSPACES: Workspace[] = [
  { id: 'studio', label: 'Design Studio', icon: 'palette', description: 'Project-scoped visual construction workspace' },
  { id: 'command', label: 'Work (legacy)', icon: 'grid', description: 'Legacy mission canvas retained for compatibility' },
  { id: 'research', label: 'Research', icon: 'search', description: 'Sources, claims, and gaps' },
  { id: 'agents', label: 'Agents', icon: 'bot', description: 'Agent passports and authority' },
  { id: 'connections', label: 'AI Connections', icon: 'key', description: 'Connections, models, and Secret Vault references' },
  { id: 'operations', label: 'Ops (legacy)', icon: 'activity', description: 'Legacy product operations workspace' },
];

export const WORKSPACES: Workspace[] = PRIMARY_WORKSPACES;
export const MOBILE_WORKSPACES: Workspace[] = PRIMARY_WORKSPACES;
export const ALL_WORKSPACES: Workspace[] = [...PRIMARY_WORKSPACES, ...SECONDARY_WORKSPACES];

export const SCREEN_META: Record<ScreenId, { eyebrow: string; title: string; description: string }> = {
  chats: {
    eyebrow: 'Owner workspace',
    title: 'Chats',
    description: 'Describe what needs to happen. TEJAURA prepares the plan, capabilities, and project context.',
  },
  projects: {
    eyebrow: 'Portfolio',
    title: 'Projects',
    description: 'Every website, product, and business system in one calm portfolio.',
  },
  project: {
    eyebrow: 'Project workspace',
    title: 'Project',
    description: 'The live product, its work, team, operations, growth, and settings.',
  },
  studio: {
    eyebrow: 'Visual construction',
    title: 'Design Studio',
    description: 'A live canvas for direction, artboards, responsive previews, and review.',
  },
  modules: {
    eyebrow: 'Capability ecosystem',
    title: 'Modules & Agents',
    description: 'Discover, verify, install, test, enable, and govern modules and agents.',
  },
  scheduling: {
    eyebrow: 'Company operations',
    title: 'Schedules & Operations',
    description: 'Recurring work, publishing, maintenance, growth, support, and product operations.',
  },
  command: {
    eyebrow: 'Legacy workspace',
    title: 'Command',
    description: 'The original mission canvas, retained for compatibility.',
  },
  research: {
    eyebrow: 'Evidence',
    title: 'Research',
    description: 'Make sources inspectable, claims traceable, and gaps explicit.',
  },
  agents: {
    eyebrow: 'Intelligence',
    title: 'Agent Control',
    description: 'Passports, authority, health, and assignment without hidden autonomy.',
  },
  settings: {
    eyebrow: 'Governance & connections',
    title: 'Settings & Connections',
    description: 'Appearance, owner authority, security boundaries, providers, and connections.',
  },
  connections: {
    eyebrow: 'Intelligence',
    title: 'AI Connections',
    description: 'Connect providers, verify credentials, discover models, and keep every key in the Secret Vault.',
  },
  operations: {
    eyebrow: 'Legacy operations',
    title: 'Operations Control',
    description: 'The original product operations workspace, retained for compatibility.',
  },
};

export const SAMPLE_PROJECTS: Project[] = [
  {
    id: 'proj-atlas',
    name: 'AI ATLAS',
    type: 'Research product',
    stage: 'Prototype',
    health: 'On track',
    summary: 'A research atlas for decisions that need a source trail.',
    evidence: '3 of 5',
    decisions: 1,
    nextGate: 'Narrative review',
    updated: '2h ago',
  },
  {
    id: 'proj-vault',
    name: 'TEJAURA Model Vault',
    type: 'Platform',
    stage: 'Concept',
    health: 'Approval pending',
    summary: 'A governed home for local models, roles, and provider connections.',
    evidence: '2 of 4',
    decisions: 2,
    nextGate: 'Provider policy',
    updated: '5h ago',
  },
  {
    id: 'proj-site',
    name: 'tejaura.com',
    type: 'Website',
    stage: 'Draft',
    health: 'Waiting',
    summary: 'The public face of the operating environment, built from evidence.',
    evidence: '1 of 3',
    decisions: 0,
    nextGate: 'Positioning review',
    updated: 'Yesterday',
  },
  {
    id: 'proj-brand',
    name: 'TEJAURA Brand System',
    type: 'Creative system',
    stage: 'Direction',
    health: 'On track',
    summary: 'Mark, type, colour, and usage rules for the whole ecosystem.',
    evidence: '4 of 5',
    decisions: 1,
    nextGate: 'Direction approval',
    updated: '3h ago',
  },
];

export const SAMPLE_AGENTS: Agent[] = [
  {
    id: 'agent-strategy',
    name: 'Strategy Lead',
    role: 'Business thesis and decision framing',
    department: 'Strategy',
    autonomy: 'L1 · advise',
    health: 'Healthy',
    currentTask: 'Drafting the AI ATLAS narrative',
    permitted: ['Read project evidence', 'Draft decision records', 'Propose mission scope'],
    evidence: '4 sources attached',
  },
  {
    id: 'agent-research',
    name: 'Research Lead',
    role: 'Source discovery and claim verification',
    department: 'Research',
    autonomy: 'L2 · bounded tools',
    health: 'Healthy',
    currentTask: 'Comparing demand evidence',
    permitted: ['Read approved sources', 'Draft claim graph', 'Request source review'],
    evidence: '7 interviews indexed',
  },
  {
    id: 'agent-design',
    name: 'Design Systems',
    role: 'UI, brand, and accessibility review',
    department: 'Design',
    autonomy: 'L2 · bounded tools',
    health: 'Healthy',
    currentTask: 'Reviewing the launch artboard',
    permitted: ['Read design tokens', 'Draft artboards', 'Run contrast checks'],
    evidence: '12 checks recorded',
  },
  {
    id: 'agent-engineering',
    name: 'Engineering Lead',
    role: 'Implementation and test evidence',
    department: 'Engineering',
    autonomy: 'L2 · sandbox',
    health: 'Healthy',
    currentTask: 'Preparing the staging gate',
    permitted: ['Read code', 'Run tests in sandbox', 'Propose deploy approval'],
    evidence: '128 tests · 0 fail',
  },
  {
    id: 'agent-quality',
    name: 'QA & Security',
    role: 'Independent verification and residual risk',
    department: 'Quality',
    autonomy: 'L1 · verify',
    health: 'Attention',
    currentTask: 'Reviewing the H1–H6 gate',
    permitted: ['Read findings', 'Run verification', 'Block a gate'],
    evidence: '6 HIGH findings open',
  },
  {
    id: 'agent-provider',
    name: 'Provider Steward',
    role: 'Model connections and capability truth',
    department: 'Intelligence',
    autonomy: 'L1 · advise',
    health: 'Healthy',
    currentTask: 'Checking local provider health',
    permitted: ['Read provider registry', 'Test connection', 'Propose role change'],
    evidence: '3 providers checked',
  },
];

export const SAMPLE_EVIDENCE: Evidence[] = [
  {
    id: 'ev-brief',
    label: 'Product brief',
    source: 'Internal',
    meta: 'Primary · 12 Nov',
    tone: 'verified',
    body: 'Defines the evidence-first workflow and the narrow launch scope. Owner-authored.',
  },
  {
    id: 'ev-interviews',
    label: 'Discovery notes',
    source: '7 interviews',
    meta: 'Primary · 14 Nov',
    tone: 'verified',
    body: 'Five participants asked for source inspection; two asked for a faster chat answer.',
  },
  {
    id: 'ev-teardown',
    label: 'Teardown · stale',
    source: 'Competitor review',
    meta: 'Secondary · recheck',
    tone: 'stale',
    body: 'Three research tools reviewed. Pricing changed after retrieval; treat cost comparison as stale.',
  },
  {
    id: 'ev-counter',
    label: 'Counter-evidence',
    source: 'Chat fatigue',
    meta: 'Secondary · unresolved',
    tone: 'neutral',
    body: 'Two sources argue that another chat surface increases fatigue. The narrative must answer this.',
  },
  {
    id: 'ev-feasibility',
    label: 'Feasibility note',
    source: 'Engineering',
    meta: 'Internal · 16 Nov',
    tone: 'verified',
    body: 'A source-linked decision record is feasible without a model connection in the first prototype.',
  },
];

export const SAMPLE_TASKS: Task[] = [
  { id: 'task-1', title: 'Draft launch narrative', meta: 'Strategy Lead · evidence complete', state: 'done' },
  { id: 'task-2', title: 'Attach supporting sources', meta: 'Research Lead · 3 sources', state: 'done' },
  { id: 'task-3', title: 'Review owner-facing copy', meta: 'Design Systems · in progress', state: 'running' },
  { id: 'task-4', title: 'Prepare release checklist', meta: 'QA & Security · waiting on gate', state: 'waiting' },
];

export const SAMPLE_DECISIONS: Decision[] = [
  {
    id: 'dec-1',
    date: '18 NOV',
    title: 'Lead with inspectable sources',
    detail: 'Chosen over “AI research assistant” positioning.',
    owner: 'Owner',
    state: 'Recorded',
  },
  {
    id: 'dec-2',
    date: '15 NOV',
    title: 'Prove one narrow workflow first',
    detail: 'Scope: one decision, one source trail, one owner gate.',
    owner: 'Owner',
    state: 'Recorded',
  },
  {
    id: 'dec-3',
    date: '12 NOV',
    title: 'Reject broad automation claim',
    detail: 'Evidence did not support general research automation.',
    owner: 'Owner',
    state: 'Recorded',
  },
];

export const SAMPLE_PROVIDERS: Provider[] = [
  {
    id: 'provider-airllm',
    name: 'AirLLM local',
    kind: 'Local runtime',
    endpoint: '127.0.0.1:8088',
    status: 'Healthy',
    capabilities: ['Text', 'Stream'],
    roles: 'Primary chat',
  },
  {
    id: 'provider-ollama',
    name: 'Ollama workstation',
    kind: 'Self-hosted',
    endpoint: '192.168.1.24:11434',
    status: 'Healthy',
    capabilities: ['Text', 'Stream', 'Tools'],
    roles: 'Reasoning · Coding',
  },
  {
    id: 'provider-lab',
    name: 'OpenAI-compatible lab',
    kind: 'Local lab',
    endpoint: 'lab.internal:8000',
    status: 'Degraded',
    capabilities: ['Text', 'Stream', 'Tools'],
    roles: 'Fallback',
  },
  {
    id: 'provider-hosted',
    name: 'Hosted provider',
    kind: 'Owner decision',
    endpoint: 'Not configured',
    status: 'Not connected',
    capabilities: [],
    roles: 'Unassigned',
  },
];

export const SAMPLE_APPROVALS: Approval[] = [
  {
    id: 'appr-deploy',
    title: 'Deploy AI ATLAS to staging',
    requester: 'Engineering Lead',
    environment: 'Staging only',
    risk: 'Medium',
    age: '12m ago',
  },
  {
    id: 'appr-publish',
    title: 'Publish launch narrative',
    requester: 'Marketing',
    environment: 'Public',
    risk: 'High',
    age: '1h ago',
  },
  {
    id: 'appr-provider',
    title: 'Connect hosted provider',
    requester: 'Provider Steward',
    environment: 'Owner decision',
    risk: 'High',
    age: '3h ago',
  },
];

export const SAMPLE_BRIEFING = {
  title: 'The narrative is strongest when the sources are visible.',
  body: 'Three sources support the demand hypothesis: the internal product brief, the discovery notes, and the competitor teardown. One source contradicts the claim that teams want another chat interface; it points to a need for inspectable evidence instead.',
  muted: 'The first release should prove one narrow workflow before expanding. The draft below leads with provenance, not model capability.',
};
