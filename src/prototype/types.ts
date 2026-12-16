export type Theme = 'light' | 'dark';

export type ConversationGroup = 'Today' | 'Yesterday' | 'Previous 7 days' | 'Older';

export interface Citation {
  label: string;
  meta: string;
}

export interface ActionCard {
  kind: 'mission' | 'approval' | 'task';
  title: string;
  description: string;
  meta: string;
}

export interface PrototypeMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  time: string;
  sample?: boolean;
  citations?: Citation[];
  action?: ActionCard;
  attachment?: string;
}

export interface Conversation {
  id: string;
  title: string;
  projectId?: string;
  agentName?: string;
  group: ConversationGroup;
  updatedLabel: string;
  archived?: boolean;
  messages: PrototypeMessage[];
}

export interface ProjectEvidence {
  label: string;
  detail: string;
  verified: boolean;
}

export interface ProjectTask {
  id: string;
  title: string;
  status: 'Complete' | 'In progress' | 'Waiting for approval' | 'Not started';
  owner: string;
  evidence: string;
}

export interface ProjectDecision {
  id: string;
  title: string;
  decision: string;
  owner: string;
  date: string;
}

export interface ProjectActivity {
  id: string;
  time: string;
  title: string;
  detail: string;
}

export interface ProjectProgress {
  completed: number;
  total: number;
  label: string;
  summary: string;
}

export interface Project {
  id: string;
  name: string;
  type: string;
  stage: string;
  status: 'On track' | 'Needs attention' | 'Draft' | 'Approval pending';
  description: string;
  environment: string;
  updatedLabel: string;
  agents: string[];
  progress: ProjectProgress;
  evidence: ProjectEvidence[];
  tasks: ProjectTask[];
  decisions: ProjectDecision[];
  activity: ProjectActivity[];
  pendingApprovals?: number;
  sample: true;
}

export interface AgentTask {
  id: string;
  title: string;
  status: 'Assigned' | 'Running' | 'Waiting for approval' | 'Complete';
  project: string;
  updatedLabel: string;
}

export interface Agent {
  id: string;
  name: string;
  department: string;
  role: string;
  description: string;
  status: string;
  autonomy: 'L1' | 'L2';
  health: 'Healthy' | 'Degraded' | 'Offline';
  currentTask: string;
  capabilities: string[];
  permittedCapabilities: string[];
  assignedTasks: AgentTask[];
  sample: true;
}

export interface VaultItem {
  id: string;
  name: string;
  kind: 'API key' | 'Access token' | 'Connection';
  scope: string;
  maskedValue: string;
  lastRotated: string;
  status: 'Sample record' | 'Needs rotation' | 'Not connected';
}

export interface Model {
  id: string;
  name: string;
  category: string;
  description: string;
  status: string;
  sample: true;
}

export interface Approval {
  id: string;
  title: string;
  description: string;
  meta: string;
  sample: true;
}

export type Route =
  | { name: 'chat'; id?: string }
  | { name: 'projects'; id?: string }
  | { name: 'agents'; id?: string; tab?: 'agents' | 'models' }
  | { name: 'approvals' }
  | { name: 'settings' }
  | { name: 'vault' };
