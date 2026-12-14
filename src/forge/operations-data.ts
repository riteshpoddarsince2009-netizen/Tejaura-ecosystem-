import type {
  OpsAllocation,
  OpsDependency,
  OpsIncident,
  OpsProduct,
  OpsReport,
  OpsScheduleItem,
  OpsTask,
  OpsTeam,
  OpsTeamMember,
} from './types.ts';

export const SAMPLE_PRODUCTS: OpsProduct[] = [
  {
    id: 'prod-atlas',
    name: 'AI ATLAS',
    type: 'Research product',
    lifecycle: 'monitor',
    health: 'healthy',
    environment: 'production',
    owner: 'Owner',
    teamId: 'team-atlas',
    summary: 'A research atlas for decisions that need a source trail.',
    domain: 'atlas.tejaura.local',
    criticality: 'High',
    activeTasks: 3,
    openIncidents: 0,
    nextWindow: 'Tue 02:00–03:00 UTC',
    lastDeploy: 'Sample · 2d ago',
    uptimeSample: '99.95% sample',
    errorRateSample: '0.12% sample',
    signals: [
      { label: 'Deployment', status: 'healthy', source: 'Deployment record', checked: 'Sample · 2d ago', note: 'Production release recorded; rollback plan on file.' },
      { label: 'Monitoring', status: 'healthy', source: 'HTTP probe + error budget', checked: 'Sample · 4 min ago', note: 'Six routes within threshold.' },
      { label: 'Backup', status: 'healthy', source: 'Nightly snapshot', checked: 'Sample · 6h ago', note: 'Restore drill passed 14 days ago.' },
      { label: 'Security', status: 'healthy', source: 'Dependency and secret scan', checked: 'Sample · 1d ago', note: 'No open HIGH findings.' },
      { label: 'Accessibility', status: 'healthy', source: 'axe WCAG 2.2 AA', checked: 'Sample · 8d ago', note: '0 violations on six routes.' },
      { label: 'Model connection', status: 'healthy', source: 'AI Connections', checked: 'Sample · 22 min ago', note: 'Reasoning connection healthy; local fallback not enabled.' },
      { label: 'Customer feedback', status: 'not-connected', source: 'Support feed', checked: 'Not connected', note: 'No support integration configured. Unknown stays unknown.' },
    ],
    updates: [
      { id: 'up-atlas-1', summary: 'Evidence index cache refresh', environment: 'production', result: 'Passed', date: 'Sample · 2d ago', rollback: 'Restore previous index snapshot' },
      { id: 'up-atlas-2', summary: 'Accessibility copy fixes', environment: 'staging', result: 'Passed', date: 'Sample · 8d ago', rollback: 'Previous content revision' },
    ],
    maintenance: [
      { id: 'maint-atlas-1', summary: 'Dependency refresh', date: 'Sample · 4d ago', result: 'Passed', evidence: 'Lockfile diff + regression tests', owner: 'Atlas backend' },
      { id: 'maint-atlas-2', summary: 'Accessibility review', date: 'Sample · 8d ago', result: 'Passed', evidence: 'axe report · 0 violations', owner: 'Atlas design' },
      { id: 'maint-atlas-3', summary: 'Backup restore drill', date: 'Sample · 14d ago', result: 'Passed', evidence: 'Checksum + restore log', owner: 'Platform SRE' },
    ],
    report: {
      period: 'Sample · 1–30 Nov',
      coverage: '6 of 7 signals connected',
      openIncidents: 0,
      overdueTasks: 0,
      decisions: ['Keep monitoring. No owner gate is open.'],
    },
  },
  {
    id: 'prod-launcher',
    name: 'TEJAURA Launcher',
    type: 'Desktop app',
    lifecycle: 'improve',
    health: 'incident',
    environment: 'staging',
    owner: 'Owner',
    teamId: 'team-launcher',
    summary: 'A governed desktop entry point for the TEJAURA workspace.',
    domain: 'launcher.tejaura.local',
    criticality: 'High',
    activeTasks: 4,
    openIncidents: 1,
    nextWindow: 'Thu 01:00–03:00 UTC',
    lastDeploy: 'Sample · 6h ago',
    uptimeSample: '99.72% sample',
    errorRateSample: '0.48% sample',
    signals: [
      { label: 'Deployment', status: 'degraded', source: 'Deployment record', checked: 'Sample · 6h ago', note: 'Staging deploy passed; production is held.' },
      { label: 'Monitoring', status: 'healthy', source: 'Desktop telemetry sample', checked: 'Sample · 12 min ago', note: 'Crash-free sessions at 99.1% sample.' },
      { label: 'Backup', status: 'healthy', source: 'Nightly snapshot', checked: 'Sample · 7h ago', note: 'No restore issue recorded.' },
      { label: 'Security', status: 'degraded', source: 'Dependency scan', checked: 'Sample · 1d ago', note: 'One medium advisory in the native bridge.' },
      { label: 'Accessibility', status: 'unknown', source: 'Desktop accessibility audit', checked: 'Not connected', note: 'No desktop audit integration exists yet.' },
      { label: 'Dependencies', status: 'degraded', source: 'Shared deploy pipeline', checked: 'Sample · 18 min ago', note: 'Staging retry rate elevated.' },
      { label: 'Model runtime', status: 'healthy', source: 'Model worker heartbeat', checked: 'Sample · 3 min ago', note: 'Local build assistance available.' },
    ],
    updates: [
      { id: 'up-launcher-1', summary: 'v0.9.4 staging build', environment: 'staging', result: 'Passed', date: 'Sample · 6h ago', rollback: 'Restore v0.9.3' },
      { id: 'up-launcher-2', summary: 'Native bridge patch', environment: 'local', result: 'Failed', date: 'Sample · 1d ago', rollback: 'Revert patch' },
    ],
    maintenance: [
      { id: 'maint-launcher-1', summary: 'Staging deploy', date: 'Sample · 6h ago', result: 'Passed', evidence: 'CI run + smoke test', owner: 'Launcher SRE' },
      { id: 'maint-launcher-2', summary: 'Security scan', date: 'Sample · 1d ago', result: '1 medium', evidence: 'Scan report · native bridge', owner: 'Launcher security' },
      { id: 'maint-launcher-3', summary: 'Rollback drill', date: 'Sample · 9d ago', result: 'Passed', evidence: 'Drill log · v0.9.2 → v0.9.3', owner: 'Launcher SRE' },
    ],
    report: {
      period: 'Sample · 1–30 Nov',
      coverage: '5 of 7 signals connected',
      openIncidents: 1,
      overdueTasks: 1,
      decisions: ['Owner approval is required before any production deploy.'],
    },
  },
  {
    id: 'prod-site',
    name: 'tejaura.com',
    type: 'Website',
    lifecycle: 'maintain',
    health: 'healthy',
    environment: 'production',
    owner: 'Owner',
    teamId: 'team-web',
    summary: 'The public face of the operating environment, built from evidence.',
    domain: 'tejaura.com',
    criticality: 'Normal',
    activeTasks: 2,
    openIncidents: 0,
    nextWindow: 'First Monday 09:00 UTC',
    lastDeploy: 'Sample · 12d ago',
    uptimeSample: '99.99% sample',
    errorRateSample: '0.02% sample',
    signals: [
      { label: 'Deployment', status: 'healthy', source: 'Deployment record', checked: 'Sample · 12d ago', note: 'Production content release recorded.' },
      { label: 'Monitoring', status: 'healthy', source: 'HTTP probe + error budget', checked: 'Sample · 5 min ago', note: 'All public routes within threshold.' },
      { label: 'Backup', status: 'healthy', source: 'Nightly snapshot', checked: 'Sample · 6h ago', note: 'Static content and configuration covered.' },
      { label: 'Security', status: 'healthy', source: 'TLS and dependency scan', checked: 'Sample · 2d ago', note: 'Certificate valid; no open HIGH finding.' },
      { label: 'Accessibility', status: 'healthy', source: 'axe WCAG 2.2 AA', checked: 'Sample · 9d ago', note: '0 violations on public routes.' },
      { label: 'SEO', status: 'healthy', source: 'Crawl report', checked: 'Sample · 5d ago', note: 'No broken canonical or index issue.' },
      { label: 'Customer feedback', status: 'not-connected', source: 'Support feed', checked: 'Not connected', note: 'No support integration configured.' },
    ],
    updates: [
      { id: 'up-site-1', summary: 'Pricing copy update', environment: 'production', result: 'Passed', date: 'Sample · 12d ago', rollback: 'Previous content revision' },
      { id: 'up-site-2', summary: 'TLS certificate rotation', environment: 'production', result: 'Passed', date: 'Sample · 20d ago', rollback: 'Previous certificate bundle' },
    ],
    maintenance: [
      { id: 'maint-site-1', summary: 'Content update', date: 'Sample · 12d ago', result: 'Passed', evidence: 'Content review + link check', owner: 'Web content' },
      { id: 'maint-site-2', summary: 'SEO crawl', date: 'Sample · 5d ago', result: 'Passed', evidence: 'Crawl report · 0 errors', owner: 'Web growth' },
      { id: 'maint-site-3', summary: 'TLS rotation', date: 'Sample · 20d ago', result: 'Passed', evidence: 'Certificate chain + probe', owner: 'Platform SRE' },
    ],
    report: {
      period: 'Sample · 1–30 Nov',
      coverage: '6 of 7 signals connected',
      openIncidents: 0,
      overdueTasks: 0,
      decisions: ['Continue the monthly review cadence.'],
    },
  },
  {
    id: 'prod-platform',
    name: 'Internal Infrastructure',
    type: 'Platform',
    lifecycle: 'maintain',
    health: 'degraded',
    environment: 'production',
    owner: 'Owner',
    teamId: 'team-platform',
    summary: 'Shared runtime, vault references, deploy pipeline, and analytics.',
    domain: 'platform.tejaura.local',
    criticality: 'Critical',
    activeTasks: 2,
    openIncidents: 1,
    nextWindow: 'Sun 00:00–02:00 UTC',
    lastDeploy: 'Sample · 5d ago',
    uptimeSample: '99.90% sample',
    errorRateSample: '0.21% sample',
    signals: [
      { label: 'Deployment', status: 'healthy', source: 'Deployment record', checked: 'Sample · 5d ago', note: 'Shared services release recorded.' },
      { label: 'Monitoring', status: 'degraded', source: 'Queue depth + worker health', checked: 'Sample · 2 min ago', note: 'Model runtime queue above target.' },
      { label: 'Backup', status: 'healthy', source: 'Nightly snapshot', checked: 'Sample · 6h ago', note: 'Restore drill scheduled this week.' },
      { label: 'Security', status: 'healthy', source: 'Secret and dependency scan', checked: 'Sample · 1d ago', note: 'No open HIGH finding.' },
      { label: 'Dependencies', status: 'degraded', source: 'Deploy pipeline', checked: 'Sample · 18 min ago', note: 'Retry rate elevated; under investigation.' },
      { label: 'Model runtime', status: 'degraded', source: 'Model worker heartbeat', checked: 'Sample · 3 min ago', note: 'Queue saturated; build tasks paused.' },
      { label: 'Customer feedback', status: 'not-connected', source: 'Internal support feed', checked: 'Not connected', note: 'No internal feedback integration configured.' },
    ],
    updates: [
      { id: 'up-platform-1', summary: 'Model runtime queue cap', environment: 'production', result: 'Degraded', date: 'Sample · 2h ago', rollback: 'Restore previous queue configuration' },
      { id: 'up-platform-2', summary: 'Deploy pipeline retry patch', environment: 'staging', result: 'Passed', date: 'Sample · 1d ago', rollback: 'Previous pipeline image' },
    ],
    maintenance: [
      { id: 'maint-platform-1', summary: 'Queue cap change', date: 'Sample · 2h ago', result: 'Degraded', evidence: 'Queue-depth trace + alert', owner: 'Platform SRE' },
      { id: 'maint-platform-2', summary: 'Backup verification', date: 'Sample · 6d ago', result: 'Passed', evidence: 'Checksum + restore log', owner: 'Platform SRE' },
      { id: 'maint-platform-3', summary: 'Dependency audit', date: 'Sample · 8d ago', result: 'Passed', evidence: 'Audit report · 0 critical', owner: 'Platform security' },
    ],
    report: {
      period: 'Sample · 1–30 Nov',
      coverage: '6 of 7 signals connected',
      openIncidents: 1,
      overdueTasks: 0,
      decisions: ['Owner escalation for the SEV2 runtime saturation.'],
    },
  },
];

export const SAMPLE_TEAM_MEMBERS: OpsTeamMember[] = [
  { id: 'm-atlas-pm', name: 'Atlas Product Manager', role: 'Product Manager', autonomy: 'L1 · advise', status: 'active', tools: ['Roadmap', 'Task board'], current: 'Monthly review pack', productId: 'prod-atlas' },
  { id: 'm-atlas-ops', name: 'Atlas Operations Manager', role: 'Operations Manager', autonomy: 'L2 · bounded', status: 'active', tools: ['Scheduler', 'Incident board'], current: 'Daily operations review', productId: 'prod-atlas' },
  { id: 'm-atlas-fe', name: 'Atlas Frontend Engineer', role: 'Frontend Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Code', 'Playwright'], current: 'Accessibility regression', productId: 'prod-atlas' },
  { id: 'm-atlas-be', name: 'Atlas Backend Engineer', role: 'Backend Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Code', 'Test runner'], current: 'Evidence cache refresh', productId: 'prod-atlas' },
  { id: 'm-atlas-qa', name: 'Atlas QA Engineer', role: 'QA Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Playwright', 'axe'], current: 'Regression suite', productId: 'prod-atlas' },
  { id: 'm-atlas-analytics', name: 'Atlas Analytics Specialist', role: 'Analytics Specialist', autonomy: 'L1 · advise', status: 'active', tools: ['Read reports'], current: 'Quality report', productId: 'prod-atlas' },
  { id: 'm-launcher-pm', name: 'Launcher Product Manager', role: 'Product Manager', autonomy: 'L1 · advise', status: 'active', tools: ['Roadmap', 'Task board'], current: 'v0.9.4 release scope', productId: 'prod-launcher' },
  { id: 'm-launcher-ops', name: 'Launcher Operations Manager', role: 'Operations Manager', autonomy: 'L2 · bounded', status: 'active', tools: ['Scheduler', 'Incident board'], current: 'SEV2 coordination', productId: 'prod-launcher' },
  { id: 'm-launcher-fe', name: 'Launcher Frontend Engineer', role: 'Frontend Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Code', 'Playwright'], current: 'Windows shell polish', productId: 'prod-launcher' },
  { id: 'm-launcher-be', name: 'Launcher Backend Engineer', role: 'Backend Engineer', autonomy: 'L2 · sandbox', status: 'attention', tools: ['Code', 'Crash traces'], current: 'Windows ARM investigation', productId: 'prod-launcher' },
  { id: 'm-launcher-sre', name: 'Launcher DevOps/SRE', role: 'DevOps/SRE Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['CI', 'Deploy staging'], current: 'Staging deploy hold', productId: 'prod-launcher' },
  { id: 'm-launcher-qa', name: 'Launcher QA Engineer', role: 'QA Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Playwright', 'Crash matrix'], current: 'ARM regression', productId: 'prod-launcher' },
  { id: 'm-launcher-security', name: 'Launcher Security Engineer', role: 'Security Engineer', autonomy: 'L2 · bounded', status: 'active', tools: ['Scan reports', 'Advisory feed'], current: 'Native bridge advisory', productId: 'prod-launcher' },
  { id: 'm-launcher-design', name: 'Launcher UI/UX Designer', role: 'UI/UX Designer', autonomy: 'L1 · advise', status: 'active', tools: ['Design tokens', 'Prototype'], current: 'Desktop onboarding review', productId: 'prod-launcher' },
  { id: 'm-web-content', name: 'Web Content Manager', role: 'Content Manager', autonomy: 'L1 · advise', status: 'active', tools: ['Content editor'], current: 'Pricing copy review', productId: 'prod-site' },
  { id: 'm-web-fe', name: 'Web Frontend Engineer', role: 'Frontend Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Code', 'Lighthouse'], current: 'Public route checks', productId: 'prod-site' },
  { id: 'm-web-growth', name: 'Web SEO/Growth Specialist', role: 'SEO/Growth Specialist', autonomy: 'L1 · advise', status: 'active', tools: ['Crawl report', 'Search console'], current: 'Monthly crawl', productId: 'prod-site' },
  { id: 'm-web-qa', name: 'Web QA Engineer', role: 'QA Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Playwright', 'axe'], current: 'Accessibility spot check', productId: 'prod-site' },
  { id: 'm-platform-sre', name: 'Platform DevOps/SRE', role: 'DevOps/SRE Engineer', autonomy: 'L2 · sandbox', status: 'attention', tools: ['Runtime console', 'Backups'], current: 'Queue saturation mitigation', productId: 'prod-platform' },
  { id: 'm-platform-security', name: 'Platform Security Engineer', role: 'Security Engineer', autonomy: 'L2 · bounded', status: 'active', tools: ['Scan reports', 'Vault metadata'], current: 'Dependency audit', productId: 'prod-platform' },
  { id: 'm-platform-be', name: 'Platform Backend Engineer', role: 'Backend Engineer', autonomy: 'L2 · sandbox', status: 'active', tools: ['Code', 'Test runner'], current: 'Deploy pipeline retry patch', productId: 'prod-platform' },
  { id: 'm-platform-analytics', name: 'Platform Analytics Specialist', role: 'Analytics Specialist', autonomy: 'L1 · advise', status: 'active', tools: ['Read reports'], current: 'Consolidated operations report', productId: 'prod-platform' },
];

export const SAMPLE_TEAMS: OpsTeam[] = [
  {
    id: 'team-atlas',
    name: 'AI ATLAS Operations Team',
    productId: 'prod-atlas',
    type: 'product',
    tier: 'standard',
    mission: 'Keep the atlas trustworthy, accessible, and continuously evidenced.',
    autonomy: 'L2 · bounded local work',
    owner: 'Owner',
    status: 'active',
    responsibilities: [
      { role: 'Product Manager', detail: 'Roadmap, narrative priorities, and owner decisions.', owner: 'Atlas Product Manager' },
      { role: 'Operations Manager', detail: 'Daily operations, schedule, and incident coordination.', owner: 'Atlas Operations Manager' },
      { role: 'Frontend Engineer', detail: 'Atlas surfaces, accessibility, and usability fixes.', owner: 'Atlas Frontend Engineer' },
      { role: 'Backend Engineer', detail: 'Evidence index, cache, and API maintenance.', owner: 'Atlas Backend Engineer' },
      { role: 'QA Engineer', detail: 'Regression, accessibility, and release verification.', owner: 'Atlas QA Engineer' },
      { role: 'Analytics Specialist', detail: 'Quality reports and operational insights.', owner: 'Atlas Analytics Specialist' },
    ],
    knowledge: [
      { title: 'Atlas release runbook', kind: 'Runbook', owner: 'Atlas Operations Manager', updated: 'Sample · 3d ago', visibility: 'Team + central' },
      { title: 'Evidence cache architecture', kind: 'Architecture', owner: 'Atlas Backend Engineer', updated: 'Sample · 8d ago', visibility: 'Team' },
      { title: 'Monthly review · October', kind: 'Decision', owner: 'Atlas Product Manager', updated: 'Sample · 20d ago', visibility: 'Owner' },
      { title: 'Backup restore drill', kind: 'Maintenance', owner: 'Platform SRE', updated: 'Sample · 14d ago', visibility: 'Team + central' },
    ],
    performance: [
      { label: 'Release verification', value: '3 of 3', note: 'Last 30 days sample' },
      { label: 'Accessibility', value: '0 violations', note: 'Sample axe scan' },
      { label: 'Open findings', value: '0 HIGH', note: 'Sample review' },
    ],
  },
  {
    id: 'team-launcher',
    name: 'TEJAURA Launcher Operations Team',
    productId: 'prod-launcher',
    type: 'product',
    tier: 'high',
    mission: 'Ship a reliable desktop entry point without bypassing owner gates.',
    autonomy: 'L2 · bounded local work',
    owner: 'Owner',
    status: 'active',
    responsibilities: [
      { role: 'Product Manager', detail: 'Release scope, priorities, and product decisions.', owner: 'Launcher Product Manager' },
      { role: 'Operations Manager', detail: 'Daily operations, incident coordination, and owner escalation.', owner: 'Launcher Operations Manager' },
      { role: 'Frontend Engineer', detail: 'Desktop shell, onboarding, and usability.', owner: 'Launcher Frontend Engineer' },
      { role: 'Backend Engineer', detail: 'Native bridge, local services, and crash investigation.', owner: 'Launcher Backend Engineer' },
      { role: 'DevOps/SRE Engineer', detail: 'Build, staging, release, uptime, and rollback.', owner: 'Launcher DevOps/SRE' },
      { role: 'QA Engineer', detail: 'Platform matrix, regression, and release verification.', owner: 'Launcher QA Engineer' },
      { role: 'Security Engineer', detail: 'Advisory review, signing, and vulnerability management.', owner: 'Launcher Security Engineer' },
      { role: 'UI/UX Designer', detail: 'Desktop usability and accessibility review.', owner: 'Launcher UI/UX Designer' },
    ],
    knowledge: [
      { title: 'Launcher rollback runbook', kind: 'Runbook', owner: 'Launcher DevOps/SRE', updated: 'Sample · 1d ago', visibility: 'Team + central' },
      { title: 'Native bridge architecture', kind: 'Architecture', owner: 'Launcher Backend Engineer', updated: 'Sample · 5d ago', visibility: 'Team' },
      { title: 'SEV2 incident review · ARM crash', kind: 'Incident review', owner: 'Launcher Operations Manager', updated: 'Sample · 4h ago', visibility: 'Owner' },
      { title: 'Windows ARM test plan', kind: 'Context', owner: 'Launcher QA Engineer', updated: 'Sample · 2d ago', visibility: 'Team' },
    ],
    performance: [
      { label: 'Release verification', value: '4 of 5', note: 'One lane blocked by native bridge' },
      { label: 'Crash-free sessions', value: '99.1% sample', note: 'Desktop telemetry sample' },
      { label: 'Open findings', value: '1 medium', note: 'Native bridge advisory' },
    ],
  },
  {
    id: 'team-web',
    name: 'tejaura.com Operations Team',
    productId: 'prod-site',
    type: 'product',
    tier: 'lite',
    mission: 'Keep the public site accurate, fast, accessible, and discoverable.',
    autonomy: 'L1 · propose and draft',
    owner: 'Owner',
    status: 'active',
    responsibilities: [
      { role: 'Content Manager + Product', detail: 'Copy, positioning, and content priorities.', owner: 'Web Content Manager' },
      { role: 'Frontend Engineer', detail: 'Public pages, performance, and accessibility.', owner: 'Web Frontend Engineer' },
      { role: 'SEO/Growth Specialist', detail: 'Crawl health, search performance, and growth.', owner: 'Web SEO/Growth Specialist' },
      { role: 'QA Engineer', detail: 'Link checks, regression, and accessibility spot checks.', owner: 'Web QA Engineer' },
    ],
    knowledge: [
      { title: 'Public content runbook', kind: 'Runbook', owner: 'Web Content Manager', updated: 'Sample · 12d ago', visibility: 'Team + central' },
      { title: 'SEO crawl baseline', kind: 'Context', owner: 'Web SEO/Growth Specialist', updated: 'Sample · 5d ago', visibility: 'Team' },
      { title: 'TLS rotation record', kind: 'Maintenance', owner: 'Platform SRE', updated: 'Sample · 20d ago', visibility: 'Team + central' },
    ],
    performance: [
      { label: 'Accessibility', value: '0 violations', note: 'Sample axe scan' },
      { label: 'Crawl health', value: '0 errors', note: 'Sample crawl report' },
      { label: 'Open findings', value: '0 HIGH', note: 'Sample review' },
    ],
  },
  {
    id: 'team-platform',
    name: 'Internal Infrastructure Operations Team',
    productId: 'prod-platform',
    type: 'shared-infrastructure',
    tier: 'standard',
    mission: 'Operate shared runtime, vault references, deploy pipeline, and analytics.',
    autonomy: 'L2 · bounded local work',
    owner: 'Owner',
    status: 'active',
    responsibilities: [
      { role: 'DevOps/SRE Engineer', detail: 'Runtime, queue health, deploy pipeline, backups.', owner: 'Platform DevOps/SRE' },
      { role: 'Security Engineer', detail: 'Vault references, dependency audit, and incident support.', owner: 'Platform Security Engineer' },
      { role: 'Backend Engineer', detail: 'Shared services and pipeline maintenance.', owner: 'Platform Backend Engineer' },
      { role: 'Analytics Specialist', detail: 'Cross-product operational reporting.', owner: 'Platform Analytics Specialist' },
    ],
    knowledge: [
      { title: 'Shared runtime runbook', kind: 'Runbook', owner: 'Platform DevOps/SRE', updated: 'Sample · 2h ago', visibility: 'Team + central' },
      { title: 'Queue saturation review', kind: 'Incident review', owner: 'Platform DevOps/SRE', updated: 'Sample · 1h ago', visibility: 'Owner' },
      { title: 'Backup and restore policy', kind: 'Architecture', owner: 'Platform DevOps/SRE', updated: 'Sample · 6d ago', visibility: 'Team + central' },
    ],
    performance: [
      { label: 'Backup verification', value: 'Passed', note: 'Sample restore drill' },
      { label: 'Runtime health', value: 'Degraded', note: 'Queue above target' },
      { label: 'Open findings', value: '1 SEV2', note: 'Owner notified' },
    ],
  },
];

export const SAMPLE_SCHEDULES: OpsScheduleItem[] = [
  { id: 'sch-atlas-daily', productId: 'prod-atlas', teamId: 'team-atlas', title: 'Daily operations review', kind: 'Daily operations', cadence: 'Every day · 08:00 UTC', next: 'Sample · Tomorrow 08:00', duration: '20 min', owner: 'Atlas Operations Manager', gated: false },
  { id: 'sch-atlas-weekly', productId: 'prod-atlas', teamId: 'team-atlas', title: 'Weekly maintenance plan', kind: 'Weekly maintenance', cadence: 'Monday · 09:00 UTC', next: 'Sample · Mon 09:00', duration: '30 min', owner: 'Atlas Product Manager', gated: false },
  { id: 'sch-atlas-qa', productId: 'prod-atlas', teamId: 'team-atlas', title: 'Accessibility and regression QA', kind: 'Recurring QA', cadence: 'Wednesday · 14:00 UTC', next: 'Sample · Wed 14:00', duration: '45 min', owner: 'Atlas QA Engineer', gated: false },
  { id: 'sch-atlas-review', productId: 'prod-atlas', teamId: 'team-atlas', title: 'Monthly product review', kind: 'Monthly review', cadence: 'First Monday · 10:00 UTC', next: 'Sample · 2 Dec 10:00', duration: '60 min', owner: 'Atlas Product Manager', gated: true },
  { id: 'sch-launcher-daily', productId: 'prod-launcher', teamId: 'team-launcher', title: 'Daily operations review', kind: 'Daily operations', cadence: 'Every day · 08:30 UTC', next: 'Sample · Tomorrow 08:30', duration: '20 min', owner: 'Launcher Operations Manager', gated: false },
  { id: 'sch-launcher-security', productId: 'prod-launcher', teamId: 'team-launcher', title: 'Security and dependency check', kind: 'Security check', cadence: 'Tuesday · 11:00 UTC', next: 'Sample · Tue 11:00', duration: '30 min', owner: 'Launcher Security Engineer', gated: false },
  { id: 'sch-launcher-window', productId: 'prod-launcher', teamId: 'team-launcher', title: 'Staging maintenance window', kind: 'Maintenance window', cadence: 'Thursday · 01:00–03:00 UTC', next: 'Sample · Thu 01:00', duration: '120 min', owner: 'Launcher DevOps/SRE', gated: true },
  { id: 'sch-launcher-review', productId: 'prod-launcher', teamId: 'team-launcher', title: 'Monthly product review', kind: 'Monthly review', cadence: 'Second Tuesday · 10:00 UTC', next: 'Sample · 9 Dec 10:00', duration: '60 min', owner: 'Launcher Product Manager', gated: true },
  { id: 'sch-web-content', productId: 'prod-site', teamId: 'team-web', title: 'Weekly content review', kind: 'Content review', cadence: 'Friday · 15:00 UTC', next: 'Sample · Fri 15:00', duration: '30 min', owner: 'Web Content Manager', gated: false },
  { id: 'sch-web-performance', productId: 'prod-site', teamId: 'team-web', title: 'Monthly SEO and performance review', kind: 'Performance review', cadence: 'First Monday · 09:00 UTC', next: 'Sample · 2 Dec 09:00', duration: '45 min', owner: 'Web SEO/Growth Specialist', gated: true },
  { id: 'sch-platform-backup', productId: 'prod-platform', teamId: 'team-platform', title: 'Backup verification drill', kind: 'Backup verification', cadence: 'Sunday · 00:30 UTC', next: 'Sample · Sun 00:30', duration: '45 min', owner: 'Platform DevOps/SRE', gated: false },
  { id: 'sch-platform-deps', productId: 'prod-platform', teamId: 'team-platform', title: 'Dependency and integration check', kind: 'Dependency check', cadence: 'Wednesday · 09:00 UTC', next: 'Sample · Wed 09:00', duration: '30 min', owner: 'Platform Security Engineer', gated: false },
];

export const SAMPLE_TASKS: OpsTask[] = [
  { id: 'task-atlas-1', productId: 'prod-atlas', title: 'Refresh evidence index for launch narrative', priority: 'P2', status: 'in-progress', owner: 'Atlas Backend Engineer', due: 'Today', effort: '2h', evidence: 'Cache diff + regression test' },
  { id: 'task-atlas-2', productId: 'prod-atlas', title: 'Run accessibility regression on atlas routes', priority: 'P2', status: 'queued', owner: 'Atlas QA Engineer', due: 'Thu', effort: '1h', evidence: 'axe report · 0 violations' },
  { id: 'task-atlas-3', productId: 'prod-atlas', title: 'Prepare monthly review pack', priority: 'P2', status: 'queued', owner: 'Atlas Product Manager', due: 'Fri', effort: '3h', evidence: 'Review pack + owner decisions' },
  { id: 'task-launcher-1', productId: 'prod-launcher', title: 'Investigate Windows ARM crash', priority: 'P1', status: 'in-progress', owner: 'Launcher Backend Engineer', due: 'Today', effort: '4h', evidence: 'Crash trace + reproduction' },
  { id: 'task-launcher-2', productId: 'prod-launcher', title: 'Prepare v0.9.4 staging deploy', priority: 'P1', status: 'waiting-approval', owner: 'Launcher DevOps/SRE', due: 'Today', effort: '1h', evidence: 'CI run + owner approval' },
  { id: 'task-launcher-3', productId: 'prod-launcher', title: 'Update native bridge dependency after advisory', priority: 'P2', status: 'blocked', owner: 'Launcher Security Engineer', due: 'Wed', effort: '2h', evidence: 'Compatibility test + scan', blockedReason: 'Security review pending' },
  { id: 'task-launcher-4', productId: 'prod-launcher', title: 'Renew code signing certificate', priority: 'P0', status: 'blocked', owner: 'Launcher Operations Manager', due: 'Overdue 2d', effort: '1h', evidence: 'Certificate chain + owner approval', blockedReason: 'Owner approval required' },
  { id: 'task-web-1', productId: 'prod-site', title: 'Refresh pricing copy', priority: 'P3', status: 'queued', owner: 'Web Content Manager', due: 'Next Mon', effort: '1h', evidence: 'Content review' },
  { id: 'task-web-2', productId: 'prod-site', title: 'Run monthly SEO crawl', priority: 'P2', status: 'queued', owner: 'Web SEO/Growth Specialist', due: 'Fri', effort: '30m', evidence: 'Crawl report' },
  { id: 'task-platform-1', productId: 'prod-platform', title: 'Verify backup restore drill', priority: 'P1', status: 'queued', owner: 'Platform DevOps/SRE', due: 'Thu', effort: '2h', evidence: 'Restore log + checksum' },
  { id: 'task-platform-2', productId: 'prod-platform', title: 'Review deploy pipeline degradation', priority: 'P1', status: 'in-progress', owner: 'Platform Backend Engineer', due: 'Today', effort: '3h', evidence: 'Pipeline trace + retry report' },
  { id: 'task-atlas-4', productId: 'prod-atlas', title: 'Rebuild evidence cache after stale-index incident', priority: 'P2', status: 'done', owner: 'Atlas Backend Engineer', due: 'Sample · 2d ago', effort: '2h', evidence: 'Cache diff + regression test' },
  { id: 'task-launcher-5', productId: 'prod-launcher', title: 'Publish v0.9.3 staging release notes', priority: 'P3', status: 'done', owner: 'Launcher Product Manager', due: 'Sample · 3d ago', effort: '45m', evidence: 'Release note + smoke test' },
  { id: 'task-web-3', productId: 'prod-site', title: 'Rotate TLS certificate', priority: 'P2', status: 'done', owner: 'Platform DevOps/SRE', due: 'Sample · 20d ago', effort: '1h', evidence: 'Certificate chain + probe' },
  { id: 'task-platform-3', productId: 'prod-platform', title: 'Complete backup restore drill', priority: 'P1', status: 'done', owner: 'Platform DevOps/SRE', due: 'Sample · 6d ago', effort: '2h', evidence: 'Restore log + checksum' },
];

export const SAMPLE_INCIDENTS: OpsIncident[] = [
  {
    id: 'inc-launcher-arm',
    productId: 'prod-launcher',
    severity: 'SEV2',
    status: 'investigating',
    title: 'Windows ARM crash in native bridge',
    detected: 'Sample · 6h ago',
    detectedBy: 'Monitor',
    affected: 'Desktop app · Windows ARM',
    rootCause: 'Under investigation; native bridge fault suspected',
    resolution: 'Staging rollback prepared; production held',
    recovery: 'Pending',
    escalation: 'Owner notified · sample',
    preventive: 'Add an ARM CI lane and crash-matrix gate',
  },
  {
    id: 'inc-platform-queue',
    productId: 'prod-platform',
    severity: 'SEV2',
    status: 'mitigated',
    title: 'Model runtime queue saturation',
    detected: 'Sample · 2h ago',
    detectedBy: 'Monitor',
    affected: 'Shared local model runtime',
    rootCause: 'Queue cap exceeded by parallel build tasks',
    resolution: 'Build tasks paused; queue drained',
    recovery: 'Monitoring a 30-minute window',
    escalation: 'Owner notified · sample',
    preventive: 'Add queue-depth alert and per-product budget',
  },
  {
    id: 'inc-atlas-cache',
    productId: 'prod-atlas',
    severity: 'SEV3',
    status: 'closed',
    title: 'Stale evidence cache',
    detected: 'Sample · 1d ago',
    detectedBy: 'Agent',
    affected: 'AI ATLAS evidence index',
    rootCause: 'Cache age check missing',
    resolution: 'Cache invalidated; index rebuilt',
    recovery: 'Verified · sample',
    escalation: 'No owner escalation',
    preventive: 'Add cache age check to the maintenance schedule',
  },
];

export const SAMPLE_DEPENDENCIES: OpsDependency[] = [
  { id: 'dep-runtime', name: 'Shared local model runtime', products: ['prod-atlas', 'prod-launcher', 'prod-platform'], owner: 'Internal Infrastructure', status: 'degraded', nextWindow: 'Sun 00:00 UTC', note: 'Queue saturation under review; build tasks paused.' },
  { id: 'dep-vault', name: 'Secret Vault references', products: ['prod-atlas', 'prod-launcher', 'prod-site', 'prod-platform'], owner: 'Internal Infrastructure', status: 'healthy', nextWindow: 'Tue 02:00 UTC', note: 'Reference metadata only. No value access from a product team.' },
  { id: 'dep-deploy', name: 'Shared deploy pipeline', products: ['prod-launcher', 'prod-site', 'prod-platform'], owner: 'Internal Infrastructure', status: 'degraded', nextWindow: 'Thu 01:00 UTC', note: 'Staging retry rate elevated; production path unchanged.' },
  { id: 'dep-analytics', name: 'Operational analytics', products: ['prod-atlas', 'prod-site'], owner: 'Internal Infrastructure', status: 'healthy', nextWindow: 'Monthly review', note: 'Read-only aggregation; no customer data export.' },
  { id: 'dep-design', name: 'Design tokens and shared UI', products: ['prod-atlas', 'prod-launcher', 'prod-site'], owner: 'Design systems', status: 'healthy', nextWindow: 'On release', note: 'Versioned tokens; no cross-product write.' },
];

export const SAMPLE_ALLOCATIONS: OpsAllocation[] = [
  { label: 'Active agents', value: '22 sample', note: 'Across four product teams' },
  { label: 'Available slots', value: '6 sample', note: 'No cross-product reassignment without approval' },
  { label: 'Owner gates', value: '2 sample', note: 'Production deploy and certificate renewal' },
  { label: 'Blocked tasks', value: '2 sample', note: 'Security review and owner approval' },
];

export const SAMPLE_CENTRAL_REPORT: OpsReport = {
  id: 'report-central-1',
  scope: 'central',
  period: 'Sample · 1–30 Nov',
  generated: 'Sample · Today 06:00 UTC',
  products: SAMPLE_PRODUCTS.length,
  openIncidents: SAMPLE_INCIDENTS.filter((incident) => incident.status !== 'closed').length,
  overdue: SAMPLE_TASKS.filter((task) => task.due.startsWith('Overdue')).length,
  ownerDecisions: [
    'Approve Launcher production deploy only after SEV2 recovery.',
    'Approve code-signing certificate renewal.',
    'Accept the platform queue remediation plan.',
  ],
  summary: 'Two products healthy, one product incident, one degraded shared dependency; two open incidents total. No autonomous production change.',
};

export function productById(id: string): OpsProduct {
  return SAMPLE_PRODUCTS.find((product) => product.id === id) ?? SAMPLE_PRODUCTS[0];
}

export function teamById(id: string): OpsTeam {
  return SAMPLE_TEAMS.find((team) => team.id === id) ?? SAMPLE_TEAMS[0];
}

export function teamMembers(teamId: string): OpsTeamMember[] {
  const team = teamById(teamId);
  if (!team.productId) return [];
  return SAMPLE_TEAM_MEMBERS.filter((member) => member.productId === team.productId);
}

export function tasksForProduct(productId: string): OpsTask[] {
  return SAMPLE_TASKS.filter((task) => task.productId === productId);
}

export function activeTasksForProduct(productId: string): OpsTask[] {
  return tasksForProduct(productId).filter((task) => task.status !== 'done');
}

export function completedTasksForProduct(productId: string): OpsTask[] {
  return tasksForProduct(productId).filter((task) => task.status === 'done');
}

export function incidentsForProduct(productId: string): OpsIncident[] {
  return SAMPLE_INCIDENTS.filter((incident) => incident.productId === productId);
}

export function schedulesForProduct(productId: string): OpsScheduleItem[] {
  return SAMPLE_SCHEDULES.filter((schedule) => schedule.productId === productId);
}

export function openIncidentCount(): number {
  return SAMPLE_INCIDENTS.filter((incident) => incident.status !== 'closed').length;
}

export function overdueTaskCount(): number {
  return SAMPLE_TASKS.filter((task) => task.due.startsWith('Overdue')).length;
}

export function activeTaskCount(): number {
  return SAMPLE_TASKS.filter((task) => task.status !== 'done').length;
}
