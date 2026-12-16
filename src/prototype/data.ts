import type { Agent, Approval, Conversation, Model, Project, VaultItem } from './types.ts';

export const SAMPLE_PROJECTS: Project[] = [
  {
    id: 'proj-atlas',
    name: 'AI ATLAS',
    type: 'Product',
    stage: 'Prototype',
    status: 'On track',
    description:
      'A sample product workspace for exploring how an AI-assisted research atlas could be shaped.',
    environment: 'Sample workspace',
    updatedLabel: 'Sample record · 2h ago',
    agents: ['Strategy', 'Research', 'Design'],
    progress: {
      completed: 3,
      total: 5,
      label: 'evidence checks',
      summary: 'Three of five checks have sample evidence.',
    },
    evidence: [
      { label: 'Launch narrative', detail: 'Sample draft reviewed by Strategy', verified: true },
      { label: 'Source trail', detail: 'Two illustrative citations attached', verified: true },
      { label: 'Owner review', detail: 'Sample review step recorded', verified: true },
      { label: 'Design pass', detail: 'Not started in this prototype', verified: false },
      { label: 'Release checklist', detail: 'Not started in this prototype', verified: false },
    ],
    tasks: [
      { id: 'task-atlas-1', title: 'Draft launch narrative', status: 'Complete', owner: 'Strategy', evidence: 'Sample draft' },
      { id: 'task-atlas-2', title: 'Attach supporting sources', status: 'Complete', owner: 'Research', evidence: '2 sample citations' },
      { id: 'task-atlas-3', title: 'Review owner-facing copy', status: 'In progress', owner: 'Design', evidence: 'Sample review' },
      { id: 'task-atlas-4', title: 'Prepare release checklist', status: 'Not started', owner: 'QA Reviewer', evidence: 'No evidence yet' },
    ],
    decisions: [
      { id: 'decision-atlas-1', title: 'Narrative angle', decision: 'Lead with inspectable sources rather than model claims.', owner: 'Owner', date: 'Sample · 2 days ago' },
      { id: 'decision-atlas-2', title: 'First release scope', decision: 'Prove one narrow research workflow before expanding.', owner: 'Owner', date: 'Sample · 5 days ago' },
    ],
    activity: [
      { id: 'activity-atlas-1', time: 'Sample · 2h ago', title: 'Project updated', detail: 'Owner reviewed the launch narrative draft.' },
      { id: 'activity-atlas-2', time: 'Sample · yesterday', title: 'Evidence added', detail: 'Research attached two illustrative citations.' },
      { id: 'activity-atlas-3', time: 'Sample · 5 days ago', title: 'Stage changed', detail: 'Moved from Idea to Prototype.' },
    ],
    sample: true,
  },
  {
    id: 'proj-vault',
    name: 'TEJAURA Model Vault',
    type: 'Platform',
    stage: 'Concept',
    status: 'Approval pending',
    description:
      'A sample record for a future model registry and evaluation workspace. No model is connected in this prototype.',
    environment: 'Sample staging',
    updatedLabel: 'Sample record · 1 day ago',
    agents: ['Engineering', 'Quality', 'Security'],
    progress: {
      completed: 2,
      total: 4,
      label: 'evidence checks',
      summary: 'Two of four checks have sample evidence; one approval is illustrative.',
    },
    evidence: [
      { label: 'Registry schema', detail: 'Sample field map only', verified: true },
      { label: 'Evaluation checklist', detail: 'Sample checklist exists', verified: true },
      { label: 'Owner approval', detail: 'Sample pending approval, no decision recorded', verified: false },
      { label: 'Runtime verification', detail: 'No runtime is connected', verified: false },
    ],
    tasks: [
      { id: 'task-vault-1', title: 'Outline registry fields', status: 'Complete', owner: 'Engineering', evidence: 'Sample schema' },
      { id: 'task-vault-2', title: 'Review evaluation checklist', status: 'In progress', owner: 'QA Reviewer', evidence: 'Sample checklist' },
      { id: 'task-vault-3', title: 'Request owner decision', status: 'Waiting for approval', owner: 'Security', evidence: 'Sample approval only' },
    ],
    decisions: [
      { id: 'decision-vault-1', title: 'Registry boundary', decision: 'Keep model metadata separate from runtime availability.', owner: 'Owner', date: 'Sample · 4 days ago' },
    ],
    activity: [
      { id: 'activity-vault-1', time: 'Sample · 1 day ago', title: 'Sample approval created', detail: 'An illustrative approval request is shown for layout review.' },
      { id: 'activity-vault-2', time: 'Sample · 3 days ago', title: 'Checklist updated', detail: 'Quality added a sample verification step.' },
      { id: 'activity-vault-3', time: 'Sample · 6 days ago', title: 'Project created', detail: 'Sample record added to the prototype.' },
    ],
    pendingApprovals: 1,
    sample: true,
  },
  {
    id: 'proj-future',
    name: 'Future TEJAURA product',
    type: 'Experiment',
    stage: 'Idea',
    status: 'Draft',
    description:
      'A deliberately empty sample slot for the next product. This is not a real roadmap commitment.',
    environment: 'Sample sandbox',
    updatedLabel: 'Sample record · 8 days ago',
    agents: ['Strategy'],
    progress: {
      completed: 0,
      total: 3,
      label: 'evidence checks',
      summary: 'No evidence is attached to this sample placeholder.',
    },
    evidence: [
      { label: 'Problem statement', detail: 'Not started in this prototype', verified: false },
      { label: 'Owner brief', detail: 'Not started in this prototype', verified: false },
      { label: 'First experiment', detail: 'Not started in this prototype', verified: false },
    ],
    tasks: [
      { id: 'task-future-1', title: 'Write a problem statement', status: 'Not started', owner: 'Strategy', evidence: 'No evidence yet' },
      { id: 'task-future-2', title: 'Define the first experiment', status: 'Not started', owner: 'Research', evidence: 'No evidence yet' },
    ],
    decisions: [
      { id: 'decision-future-1', title: 'Placeholder only', decision: 'Keep this slot empty until the owner defines a real objective.', owner: 'Owner', date: 'Sample · 8 days ago' },
    ],
    activity: [
      { id: 'activity-future-1', time: 'Sample · 8 days ago', title: 'Sample placeholder created', detail: 'No work, deployment, or roadmap commitment is implied.' },
    ],
    sample: true,
  },
  {
    id: 'proj-site',
    name: 'tejaura.com',
    type: 'Website',
    stage: 'Draft',
    status: 'On track',
    description:
      'A sample web presence record used to demonstrate project detail navigation and metadata.',
    environment: 'Sample preview',
    updatedLabel: 'Sample record · 3 days ago',
    agents: ['Design', 'Engineering'],
    progress: {
      completed: 4,
      total: 5,
      label: 'evidence checks',
      summary: 'Four of five checks have sample evidence.',
    },
    evidence: [
      { label: 'Page outline', detail: 'Sample outline reviewed', verified: true },
      { label: 'Copy review', detail: 'Sample copy checked for claims', verified: true },
      { label: 'Responsive layout', detail: 'Sample breakpoints documented', verified: true },
      { label: 'Accessibility pass', detail: 'Sample keyboard notes recorded', verified: true },
      { label: 'Publish approval', detail: 'No publish action is connected', verified: false },
    ],
    tasks: [
      { id: 'task-site-1', title: 'Review homepage outline', status: 'Complete', owner: 'Design', evidence: 'Sample outline' },
      { id: 'task-site-2', title: 'Check responsive breakpoints', status: 'Complete', owner: 'Engineering', evidence: 'Sample notes' },
      { id: 'task-site-3', title: 'Prepare publish approval', status: 'Not started', owner: 'Owner', evidence: 'No approval created' },
    ],
    decisions: [
      { id: 'decision-site-1', title: 'Tone', decision: 'Use calm, evidence-based copy without growth claims.', owner: 'Owner', date: 'Sample · 3 days ago' },
      { id: 'decision-site-2', title: 'Publishing', decision: 'Publishing remains an owner decision in production.', owner: 'Owner', date: 'Sample · 7 days ago' },
    ],
    activity: [
      { id: 'activity-site-1', time: 'Sample · 3 days ago', title: 'Copy review completed', detail: 'Sample claims were checked against the brief.' },
      { id: 'activity-site-2', time: 'Sample · 7 days ago', title: 'Sample project opened', detail: 'Design reviewed the first layout direction.' },
    ],
    sample: true,
  },
];

export const SAMPLE_CONVERSATIONS: Conversation[] = [
  {
    id: 'conv-atlas',
    title: 'Shape the AI ATLAS launch narrative',
    projectId: 'proj-atlas',
    group: 'Today',
    updatedLabel: 'Sample · just now',
    messages: [
      {
        id: 'm-atlas-1',
        role: 'user',
        text: 'Help me shape a clear launch narrative for AI ATLAS. Keep it grounded and avoid hype.',
        time: '09:38',
      },
      {
        id: 'm-atlas-2',
        role: 'assistant',
        text:
          'Start with the problem the atlas solves, then show the smallest useful proof. A grounded narrative has three beats:\n\n1. The owner needs a reliable map of a changing space.\n2. AI ATLAS makes the map inspectable, with sources and confidence visible.\n3. The first release proves one narrow workflow before expanding.\n\nThis is a sample response. No model is connected in this prototype.',
        time: '09:39',
        sample: true,
        citations: [
          { label: 'Sample source · internal product brief', meta: 'Prototype citation' },
          { label: 'Sample source · discovery notes', meta: 'Prototype citation' },
        ],
        action: {
          kind: 'mission',
          title: 'Sample mission draft: launch narrative',
          description:
            'Draft a one-page narrative, collect five supporting sources, and prepare a review checklist.',
          meta: 'Sample only · no mission was created',
        },
      },
      {
        id: 'm-atlas-3',
        role: 'user',
        text: 'Make the first beat more concrete.',
        time: '09:41',
      },
      {
        id: 'm-atlas-4',
        role: 'assistant',
        text:
          'The first beat could be: “A team can find, compare, and cite the sources behind a decision in one place, instead of rebuilding that context in scattered documents.”\n\nThat keeps the claim testable. The next step is to show the workflow with a real, small example. This is a sample response only.',
        time: '09:42',
        sample: true,
      },
    ],
  },
  {
    id: 'conv-vault',
    title: 'Model Vault onboarding flow',
    projectId: 'proj-vault',
    group: 'Today',
    updatedLabel: 'Sample · 2h ago',
    messages: [
      {
        id: 'm-vault-1',
        role: 'user',
        text: 'What should the first-run experience for Model Vault explain?',
        time: '07:15',
      },
      {
        id: 'm-vault-2',
        role: 'assistant',
        text:
          'A first-run experience should answer three questions: what the vault stores, what it does not do, and how a model becomes trusted. Keep the first screen short and make the evaluation path visible. This is sample content for the prototype.',
        time: '07:16',
        sample: true,
      },
    ],
  },
  {
    id: 'conv-pricing',
    title: 'Pricing page critique',
    projectId: 'proj-site',
    group: 'Yesterday',
    updatedLabel: 'Sample · yesterday',
    messages: [
      {
        id: 'm-pricing-1',
        role: 'user',
        text: 'Review the pricing page for clarity, not conversion tricks.',
        time: '16:04',
      },
      {
        id: 'm-pricing-2',
        role: 'assistant',
        text:
          'Start by making the unit of value explicit. Then remove claims that cannot be verified. A calm pricing page should let the owner compare options without pressure. This is a sample review in the prototype.',
        time: '16:06',
        sample: true,
      },
    ],
  },
  {
    id: 'conv-research',
    title: 'Research: open-weight model hosting',
    group: 'Yesterday',
    updatedLabel: 'Sample · yesterday',
    messages: [
      {
        id: 'm-research-1',
        role: 'user',
        text: 'List the questions we should answer before choosing a local model host.',
        time: '11:20',
      },
      {
        id: 'm-research-2',
        role: 'assistant',
        text:
          'Ask about hardware fit, quantization support, license terms, offline operation, observability, upgrade path, and failure behavior. Do not treat a benchmark number as a deployment decision. This is sample content; no research was performed.',
        time: '11:21',
        sample: true,
      },
    ],
  },
  {
    id: 'conv-qa',
    title: 'QA checklist for checkout',
    group: 'Previous 7 days',
    updatedLabel: 'Sample · 4 days ago',
    messages: [
      {
        id: 'm-qa-1',
        role: 'user',
        text: 'Draft a QA checklist for a checkout flow.',
        time: '10:02',
      },
      {
        id: 'm-qa-2',
        role: 'assistant',
        text:
          'Cover empty carts, failed payments, duplicate submissions, retry behavior, keyboard-only completion, and clear error recovery. Keep the checklist short enough to run. This is a sample checklist in the prototype.',
        time: '10:03',
        sample: true,
      },
    ],
  },
  {
    id: 'conv-support',
    title: 'Support response templates',
    group: 'Previous 7 days',
    updatedLabel: 'Sample · 5 days ago',
    messages: [
      {
        id: 'm-support-1',
        role: 'user',
        text: 'Write a calm response for a delayed feature request.',
        time: '14:10',
      },
      {
        id: 'm-support-2',
        role: 'assistant',
        text:
          'Acknowledge the wait, state what is known, avoid promising a date that is not committed, and offer the next useful action. This is sample copy for the prototype.',
        time: '14:11',
        sample: true,
      },
    ],
  },
  {
    id: 'conv-domain',
    title: 'Domain shortlist',
    group: 'Older',
    updatedLabel: 'Sample · older',
    messages: [
      {
        id: 'm-domain-1',
        role: 'user',
        text: 'Summarize the domain shortlist criteria.',
        time: '09:00',
      },
      {
        id: 'm-domain-2',
        role: 'assistant',
        text:
          'Use memorability, spelling, trademark risk, availability, and long-term brand fit. This is a sample summary; no domain lookup was performed.',
        time: '09:01',
        sample: true,
      },
    ],
  },
  {
    id: 'conv-archived',
    title: 'Old experiment notes',
    group: 'Older',
    updatedLabel: 'Sample · archived',
    archived: true,
    messages: [
      {
        id: 'm-archived-1',
        role: 'user',
        text: 'Keep this as a sample archived conversation.',
        time: '08:00',
      },
    ],
  },
];

export const SAMPLE_AGENTS: Agent[] = [
  {
    id: 'agent-ceo',
    name: 'CEO Strategy',
    department: 'Strategy',
    role: 'Mission framing and prioritisation',
    description:
      'Turns an owner objective into a scoped mission draft, explicit assumptions, and a review path.',
    status: 'Sample status: available',
    autonomy: 'L2',
    health: 'Healthy',
    currentTask: 'Sample mission: launch narrative',
    capabilities: ['Mission framing', 'Trade-off analysis', 'Decision briefs'],
    permittedCapabilities: [
      'Read sample project context',
      'Draft missions and decision briefs',
      'Request owner approval',
    ],
    assignedTasks: [
      { id: 'agent-task-ceo-1', title: 'Frame AI ATLAS launch narrative', status: 'Running', project: 'AI ATLAS', updatedLabel: 'Sample · 12m ago' },
      { id: 'agent-task-ceo-2', title: 'Review first-release scope', status: 'Complete', project: 'AI ATLAS', updatedLabel: 'Sample · 2 days ago' },
    ],
    sample: true,
  },
  {
    id: 'agent-engineering',
    name: 'Engineering',
    department: 'Engineering',
    role: 'Implementation planning and code review',
    description:
      'Plans technical work, identifies verification steps, and prepares changes for owner review.',
    status: 'Sample status: available',
    autonomy: 'L2',
    health: 'Healthy',
    currentTask: 'Sample task: Model Vault onboarding flow',
    capabilities: ['Implementation plans', 'Code review', 'Test strategy'],
    permittedCapabilities: [
      'Read sample implementation context',
      'Draft implementation plans',
      'Request owner approval for changes',
    ],
    assignedTasks: [
      { id: 'agent-task-eng-1', title: 'Plan Model Vault onboarding', status: 'Running', project: 'TEJAURA Model Vault', updatedLabel: 'Sample · 25m ago' },
      { id: 'agent-task-eng-2', title: 'Review sample responsive layout', status: 'Waiting for approval', project: 'tejaura.com', updatedLabel: 'Sample · 3h ago' },
      { id: 'agent-task-eng-3', title: 'Document verification steps', status: 'Complete', project: 'AI ATLAS', updatedLabel: 'Sample · yesterday' },
    ],
    sample: true,
  },
  {
    id: 'agent-design',
    name: 'Product Design',
    department: 'Design',
    role: 'Interface and interaction design',
    description:
      'Shapes flows, states, and visual hierarchy while keeping accessibility and clarity in view.',
    status: 'Sample status: available',
    autonomy: 'L1',
    health: 'Healthy',
    currentTask: 'Sample review: pricing page critique',
    capabilities: ['UX flows', 'Design critique', 'Accessibility review'],
    permittedCapabilities: [
      'Read sample interface context',
      'Draft flows and design critiques',
      'Request owner review',
    ],
    assignedTasks: [
      { id: 'agent-task-design-1', title: 'Review pricing page hierarchy', status: 'Assigned', project: 'tejaura.com', updatedLabel: 'Sample · 1h ago' },
      { id: 'agent-task-design-2', title: 'Check mobile drawer focus states', status: 'Complete', project: 'AI ATLAS', updatedLabel: 'Sample · 2 days ago' },
    ],
    sample: true,
  },
  {
    id: 'agent-research',
    name: 'Global Research',
    department: 'Research',
    role: 'Evidence gathering and synthesis',
    description:
      'Collects sources, separates claims from evidence, and surfaces uncertainty for owner review.',
    status: 'Sample status: available',
    autonomy: 'L2',
    health: 'Healthy',
    currentTask: 'Sample brief: open-weight model hosting',
    capabilities: ['Source collection', 'Synthesis', 'Uncertainty notes'],
    permittedCapabilities: [
      'Read sample research context',
      'Draft source summaries',
      'Flag uncertainty for owner review',
    ],
    assignedTasks: [
      { id: 'agent-task-research-1', title: 'Outline local hosting questions', status: 'Running', project: 'TEJAURA Model Vault', updatedLabel: 'Sample · 40m ago' },
      { id: 'agent-task-research-2', title: 'Attach illustrative citations', status: 'Complete', project: 'AI ATLAS', updatedLabel: 'Sample · yesterday' },
    ],
    sample: true,
  },
  {
    id: 'agent-qa',
    name: 'QA Reviewer',
    department: 'Quality',
    role: 'Independent verification',
    description:
      'Checks acceptance criteria, test evidence, and failure states before work is considered complete.',
    status: 'Sample status: available',
    autonomy: 'L1',
    health: 'Healthy',
    currentTask: 'Sample review: checkout checklist',
    capabilities: ['Acceptance checks', 'Regression review', 'Evidence review'],
    permittedCapabilities: [
      'Read sample acceptance criteria',
      'Draft verification findings',
      'Request owner decision on failures',
    ],
    assignedTasks: [
      { id: 'agent-task-qa-1', title: 'Review checkout checklist', status: 'Assigned', project: 'tejaura.com', updatedLabel: 'Sample · 30m ago' },
      { id: 'agent-task-qa-2', title: 'Verify project evidence labels', status: 'Complete', project: 'AI ATLAS', updatedLabel: 'Sample · 3 days ago' },
    ],
    sample: true,
  },
  {
    id: 'agent-security',
    name: 'Security',
    department: 'Security',
    role: 'Risk and permission review',
    description:
      'Reviews scope, sensitive actions, and approval boundaries. It cannot approve its own work.',
    status: 'Sample status: available',
    autonomy: 'L1',
    health: 'Healthy',
    currentTask: 'Sample review: approval boundaries',
    capabilities: ['Threat review', 'Permission review', 'Incident notes'],
    permittedCapabilities: [
      'Read sample permission boundaries',
      'Draft risk notes',
      'Escalate sensitive actions to the owner',
    ],
    assignedTasks: [
      { id: 'agent-task-security-1', title: 'Review Model Vault approval boundary', status: 'Waiting for approval', project: 'TEJAURA Model Vault', updatedLabel: 'Sample · 2h ago' },
      { id: 'agent-task-security-2', title: 'Document sample secret-handling rules', status: 'Complete', project: 'AI ATLAS', updatedLabel: 'Sample · 4 days ago' },
    ],
    sample: true,
  },
];

export const SAMPLE_MODELS: Model[] = [
  {
    id: 'model-reasoning',
    name: 'Open-weight reasoning',
    category: 'Reasoning',
    description: 'Sample category placeholder for a local reasoning model. Not connected.',
    status: 'Sample status: not connected',
    sample: true,
  },
  {
    id: 'model-coding',
    name: 'Open-weight coding',
    category: 'Coding',
    description: 'Sample category placeholder for a code-focused model. Not connected.',
    status: 'Sample status: not connected',
    sample: true,
  },
  {
    id: 'model-research',
    name: 'Embedding + retrieval',
    category: 'Research',
    description: 'Sample category placeholder for retrieval and evidence work. Not connected.',
    status: 'Sample status: not connected',
    sample: true,
  },
  {
    id: 'model-vision',
    name: 'Vision',
    category: 'Multimodal',
    description: 'Sample category placeholder for image understanding. Not connected.',
    status: 'Sample status: not connected',
    sample: true,
  },
  {
    id: 'model-ops',
    name: 'Operations',
    category: 'Operations',
    description: 'Sample category placeholder for routing and classification. Not connected.',
    status: 'Sample status: not connected',
    sample: true,
  },
  {
    id: 'model-eval',
    name: 'Evaluation',
    category: 'Evaluation',
    description: 'Sample category placeholder for benchmark scoring. Not connected.',
    status: 'Sample status: not connected',
    sample: true,
  },
];

export const SAMPLE_APPROVALS: Approval[] = [
  {
    id: 'approval-1',
    title: 'Publish a sample project note',
    description:
      'This sample request demonstrates where an owner decision would appear. No approval service is connected.',
    meta: 'Sample approval · no action available',
    sample: true,
  },
  {
    id: 'approval-2',
    title: 'Deploy a sample staging change',
    description:
      'This sample request is intentionally inert. Production approvals remain in the real control plane.',
    meta: 'Sample approval · no action available',
    sample: true,
  },
];

export const PROJECT_TYPES = ['All types', ...new Set(SAMPLE_PROJECTS.map((p) => p.type))];

export const PROJECT_STATUSES = ['All statuses', 'On track', 'Needs attention', 'Approval pending', 'Draft'];

export const SAMPLE_VAULT_ITEMS: VaultItem[] = [
  {
    id: 'vault-model-provider',
    name: 'Model provider key',
    kind: 'API key',
    scope: 'Project · AI ATLAS',
    maskedValue: '••••••••••••••••',
    lastRotated: 'Sample · 12 days ago',
    status: 'Sample record',
  },
  {
    id: 'vault-deploy-token',
    name: 'Staging deploy token',
    kind: 'Access token',
    scope: 'Environment · sample staging',
    maskedValue: '••••••••••••',
    lastRotated: 'Sample · 46 days ago',
    status: 'Needs rotation',
  },
  {
    id: 'vault-research-connection',
    name: 'Research source connection',
    kind: 'Connection',
    scope: 'Agent · Global Research',
    maskedValue: '••••••••',
    lastRotated: 'Sample · not connected',
    status: 'Not connected',
  },
  {
    id: 'vault-notification-webhook',
    name: 'Notification webhook',
    kind: 'Access token',
    scope: 'Owner · prototype',
    maskedValue: '••••••••••••',
    lastRotated: 'Sample · 5 days ago',
    status: 'Sample record',
  },
];
