export type ScreenId = 'command' | 'project' | 'research' | 'studio' | 'agents' | 'settings' | 'connections';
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

export type ProviderId = 'groq' | 'google-gemini' | 'openai-compatible' | 'local-openai-compatible' | 'custom';
export type ConnectionHealth = 'healthy' | 'degraded' | 'needs-validation' | 'invalid' | 'disabled';
export type ValidationStage = 'complete' | 'not-run' | 'failed' | 'unsupported';
export type MetadataSource = 'discovered' | 'owner' | 'unknown';

export interface ProviderConnection {
  id: string;
  providerId: ProviderId;
  providerLabel: string;
  name: string;
  endpoint: string;
  secretRef: string;
  health: ConnectionHealth;
  modelCount: number;
  lastValidated: string;
  capabilities: string[];
  notes: string;
  validation: Array<{ label: string; state: ValidationStage; detail: string }>;
}

export interface RegisteredModel {
  id: string;
  connectionId: string;
  providerLabel: string;
  providerModelId: string;
  name: string;
  verification: 'verified' | 'owner-provided' | 'unknown';
  capabilities: Array<{ label: string; source: MetadataSource }>;
  contextWindow: number | null;
  contextSource: MetadataSource;
  parameterCount: string | null;
  parameterSource: MetadataSource;
  health: 'healthy' | 'degraded' | 'offline' | 'unknown';
  availability: string;
  lastValidated: string;
  limitations: string[];
  preference: string;
}

export interface VaultReference {
  id: string;
  key: string;
  connectionId: string;
  connectionName: string;
  scope: string;
  status: 'active' | 'needs-rotation' | 'missing';
  lastRotated: string;
  masked: string;
}

export interface RoutingAssignment {
  taskClass: string;
  modelId: string;
  modelName: string;
  priority: number;
  reason: string;
}
