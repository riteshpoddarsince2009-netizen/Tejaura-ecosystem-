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
  group: ConversationGroup;
  updatedLabel: string;
  archived?: boolean;
  messages: PrototypeMessage[];
}

export interface Project {
  id: string;
  name: string;
  type: string;
  stage: string;
  description: string;
  environment: string;
  updatedLabel: string;
  agents: string[];
  sample: true;
}

export interface Agent {
  id: string;
  name: string;
  department: string;
  role: string;
  description: string;
  status: string;
  capabilities: string[];
  sample: true;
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
  | { name: 'settings' };
