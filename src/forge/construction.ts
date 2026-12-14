export type StageStatus = 'verified' | 'in-progress' | 'pending';
export type CheckStatus = 'pass' | 'pending' | 'open';

export interface AuditFinding {
  id: 'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'H6';
  title: string;
  gate: string;
  status: 'open';
  plan: string;
}

export interface BuildStage {
  id: 'A' | 'B' | 'C' | 'D';
  title: string;
  summary: string;
  status: StageStatus;
  items: Array<{ label: string; detail: string; status: StageStatus }>;
  files: string[];
  decisions: string[];
}

export interface QualityCheck {
  label: string;
  detail: string;
  status: CheckStatus;
}

export const AUDIT_FINDINGS: AuditFinding[] = [
  {
    id: 'H1',
    title: 'GET stream must attach or replay, never start inference',
    gate: 'Phase 2.6',
    status: 'open',
    plan: 'core/10 §2',
  },
  {
    id: 'H2',
    title: 'One durable assistant-message lifecycle with exactly one terminal transition',
    gate: 'Phase 2.6',
    status: 'open',
    plan: 'core/10 §3',
  },
  {
    id: 'H3',
    title: 'Version and typed subject fields must be written, hydrated, and conflict-tested',
    gate: 'Phase 2.5 / 2.7 / 2.8 / 2.9',
    status: 'open',
    plan: 'core/10 §4',
  },
  {
    id: 'H4',
    title: 'Request reason and owner decision reason must survive independently',
    gate: 'Phase 2.7',
    status: 'open',
    plan: 'core/10 §5',
  },
  {
    id: 'H5',
    title: 'Client transport must send If-Match / Idempotency-Key and read ETag',
    gate: 'Phase 2.5',
    status: 'open',
    plan: 'core/10 §6',
  },
  {
    id: 'H6',
    title: 'Migration 6 must be assigned to a rollout phase before dependent routes',
    gate: 'Phase 2.5',
    status: 'open',
    plan: 'core/10 §7',
  },
];

export const BUILD_STAGES: BuildStage[] = [
  {
    id: 'A',
    title: 'Design foundation',
    summary: 'Original Atelier Instrument identity, tokens, type, spacing, components, and motion.',
    status: 'verified',
    items: [
      { label: 'Brand identity', detail: 'Cut-square mark, wordmark, editorial voice', status: 'verified' },
      { label: 'Colour and type', detail: 'Warm paper, graphite, one ember signal, verdigris evidence', status: 'verified' },
      { label: 'Spacing and layout', detail: '4–96 scale, 12-column composition, asymmetric canvas', status: 'verified' },
      { label: 'Components', detail: 'Buttons, readouts, ledgers, evidence chips, composer, sheets', status: 'verified' },
      { label: 'Responsive and motion', detail: '390–1440 layouts; 90–320ms purposeful transitions', status: 'verified' },
    ],
    files: [
      'src/forge/forge.css',
      'docs/tejaura-forge/design/01_DESIGN_SYSTEM.md',
    ],
    decisions: [
      'One ember primary action per surface; no decorative gradients or glass.',
      'Instrument Serif is reserved for page and mission titles.',
      'Evidence is visible beside claims, not hidden in a drawer.',
    ],
  },
  {
    id: 'B',
    title: 'Application shell',
    summary: 'Command rail, contextual index, work canvas, topbar, composer, and responsive navigation.',
    status: 'verified',
    items: [
      { label: 'Command rail', detail: 'Six primary workspaces plus AI Connections, approvals count, owner identity', status: 'verified' },
      { label: 'Contextual index', detail: 'Per-workspace index, search, active row rule', status: 'verified' },
      { label: 'Work canvas', detail: 'Mission header, briefing, decision, composer', status: 'verified' },
      { label: 'Workstream', detail: 'Next gate, live tasks, evidence coverage', status: 'verified' },
      { label: 'Mobile shell', detail: 'Bottom command bar, context sheet, compact topbar', status: 'verified' },
    ],
    files: [
      'src/forge/components/Shell.tsx',
      'src/forge/ForgeApp.tsx',
    ],
    decisions: [
      'The shell is stable; panels are contextual.',
      'Chat is rendered as a briefing with provenance, not a stream of bubbles.',
      'Mobile is a deliberate composition, not a shrunken desktop.',
    ],
  },
  {
    id: 'C',
    title: 'Representative workspaces',
    summary: 'Six review screens with distinct canvases and readouts. No premature department build-out.',
    status: 'verified',
    items: [
      { label: 'Command workspace', detail: 'Mission briefing, evidence, decision, composer', status: 'verified' },
      { label: 'Project workspace', detail: 'Stage, task ledger, decisions, activity', status: 'verified' },
      { label: 'Research workspace', detail: 'Source board, claim graph, gaps, brief', status: 'verified' },
      { label: 'Design studio', detail: 'Artboard index, canvas, inspector, assets', status: 'verified' },
      { label: 'Agent control', detail: 'Passport, authority matrix, health, assignments', status: 'verified' },
      { label: 'Settings and security', detail: 'Appearance, approvals, providers, boundaries', status: 'verified' },
    ],
    files: [
      'src/forge/screens/CommandScreen.tsx',
      'src/forge/screens/ProjectScreen.tsx',
      'src/forge/screens/ResearchScreen.tsx',
      'src/forge/screens/StudioScreen.tsx',
      'src/forge/screens/AgentControlScreen.tsx',
      'src/forge/screens/SettingsSecurityScreen.tsx',
    ],
    decisions: [
      'Each workspace has its own canvas and readout, not a shared card template.',
      'Prototype data is labelled Sample data in the shell and on action feedback.',
      'Approval and provider actions do not write state or call a service.',
    ],
  },
  {
    id: 'D',
    title: 'Visual quality',
    summary: 'Run the real app, capture rendered screens, inspect desktop and mobile, fix defects, run checks.',
    status: 'verified',
    items: [
      { label: 'Rendered screenshots', detail: 'Desktop and mobile captures from the running app', status: 'verified' },
      { label: 'Visual inspection', detail: 'Hierarchy, spacing, overflow, focus, responsive composition', status: 'verified' },
      { label: 'Automated checks', detail: 'Typecheck, unit tests, build, axe, route and overflow checks', status: 'verified' },
    ],
    files: [
      'docs/tejaura-forge/design/screenshots/phase-2-5a/',
      'tests/e2e/forge.spec.ts',
    ],
    decisions: [
      'Only genuine tool and test results are reported.',
      'Defects found in rendered output are fixed before the owner review gate.',
    ],
  },
];

export const QUALITY_CHECKS: QualityCheck[] = [
  { label: 'TypeScript', detail: 'npx tsc --noEmit · pass', status: 'pass' },
  { label: 'Unit and contract tests', detail: '130 tests · 122 pass · 8 skipped · 0 fail', status: 'pass' },
  { label: 'Production build', detail: 'Vite build · index, prototype, forge, forge-app', status: 'pass' },
  { label: 'Browser regression', detail: '88 Playwright tests · 88 pass', status: 'pass' },
  { label: 'axe WCAG 2.2 AA', detail: '7 desktop routes + 390px mobile + workbench · 0 violations', status: 'pass' },
  { label: '390px overflow', detail: 'scrollWidth 390 · no horizontal overflow', status: 'pass' },
];
