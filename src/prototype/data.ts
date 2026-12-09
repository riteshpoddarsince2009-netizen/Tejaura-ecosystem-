import type { Agent, Approval, Conversation, Model, Project } from './types.ts';

export const SAMPLE_PROJECTS: Project[] = [
  {
    id: 'proj-atlas',
    name: 'AI ATLAS',
    type: 'Product',
    stage: 'Prototype',
    description:
      'A sample product workspace for exploring how an AI-assisted research atlas could be shaped.',
    environment: 'Sample workspace',
    updatedLabel: 'Sample record',
    agents: ['Strategy', 'Research', 'Design'],
    sample: true,
  },
  {
    id: 'proj-vault',
    name: 'TEJAURA Model Vault',
    type: 'Platform',
    stage: 'Concept',
    description:
      'A sample record for a future model registry and evaluation workspace. No model is connected in this prototype.',
    environment: 'Sample workspace',
    updatedLabel: 'Sample record',
    agents: ['Engineering', 'Quality', 'Security'],
    sample: true,
  },
  {
    id: 'proj-future',
    name: 'Future TEJAURA product',
    type: 'Experiment',
    stage: 'Idea',
    description:
      'A deliberately empty sample slot for the next product. This is not a real roadmap commitment.',
    environment: 'Sample workspace',
    updatedLabel: 'Sample record',
    agents: ['Strategy'],
    sample: true,
  },
  {
    id: 'proj-site',
    name: 'tejaura.com',
    type: 'Website',
    stage: 'Draft',
    description:
      'A sample web presence record used to demonstrate project detail navigation and metadata.',
    environment: 'Sample workspace',
    updatedLabel: 'Sample record',
    agents: ['Design', 'Engineering'],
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
    capabilities: ['Mission framing', 'Trade-off analysis', 'Decision briefs'],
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
    capabilities: ['Implementation plans', 'Code review', 'Test strategy'],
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
    capabilities: ['UX flows', 'Design critique', 'Accessibility review'],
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
    capabilities: ['Source collection', 'Synthesis', 'Uncertainty notes'],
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
    capabilities: ['Acceptance checks', 'Regression review', 'Evidence review'],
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
    capabilities: ['Threat review', 'Permission review', 'Incident notes'],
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
