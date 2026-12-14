export type ScreenId = 'command' | 'project' | 'research' | 'studio' | 'agents' | 'settings';
export type Theme = 'light' | 'dark';
export type CommandMode = 'Ask' | 'Plan' | 'Build' | 'Review';
export type TaskState = 'done' | 'running' | 'waiting';
export type EvidenceTone = 'verified' | 'stale' | 'neutral';

export interface Workspace {
  id: ScreenId;
  label: string;
  icon: string;
  description: string;
}

export interface Evidence {
  id: string;
  label: string;
  source: string;
  meta: string;
  tone: EvidenceTone;
  body: string;
}

export interface Task {
  id: string;
  title: string;
  meta: string;
  state: TaskState;
}

export interface Decision {
  id: string;
  date: string;
  title: string;
  detail: string;
  owner: string;
  state: string;
}

export interface Project {
  id: string;
  name: string;
  type: string;
  stage: string;
  health: string;
  summary: string;
  evidence: string;
  decisions: number;
  nextGate: string;
  updated: string;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  department: string;
  autonomy: string;
  health: string;
  currentTask: string;
  permitted: string[];
  evidence: string;
}

export interface Provider {
  id: string;
  name: string;
  kind: string;
  endpoint: string;
  status: string;
  capabilities: string[];
  roles: string;
}

export interface Approval {
  id: string;
  title: string;
  requester: string;
  environment: string;
  risk: string;
  age: string;
}
