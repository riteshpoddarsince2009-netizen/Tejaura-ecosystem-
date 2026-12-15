export type ScreenId =
  | 'chats'
  | 'projects'
  | 'project'
  | 'studio'
  | 'modules'
  | 'scheduling'
  | 'command'
  | 'research'
  | 'agents'
  | 'settings'
  | 'connections'
  | 'operations';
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


export type OperationsView = 'central' | 'product' | 'team';
export type ProductLifecycleStage = 'build' | 'test' | 'release' | 'monitor' | 'maintain' | 'improve' | 'review';
export type OpsHealth = 'healthy' | 'degraded' | 'incident' | 'unknown' | 'not-connected';
export type OpsSignalStatus = 'healthy' | 'degraded' | 'unknown' | 'not-connected';
export type OpsTaskPriority = 'P0' | 'P1' | 'P2' | 'P3';
export type OpsTaskStatus = 'queued' | 'in-progress' | 'blocked' | 'waiting-approval' | 'done';
export type OpsIncidentSeverity = 'SEV1' | 'SEV2' | 'SEV3' | 'SEV4';
export type OpsIncidentStatus = 'detected' | 'triaged' | 'investigating' | 'mitigated' | 'resolved' | 'verified' | 'closed';
export type OpsTeamTier = 'lite' | 'standard' | 'high';
export type OpsTeamType = 'product' | 'shared-infrastructure' | 'central-operations';

export interface OpsSignal {
  label: string;
  status: OpsSignalStatus;
  source: string;
  checked: string;
  note: string;
}

export interface OpsUpdate {
  id: string;
  summary: string;
  environment: string;
  result: string;
  date: string;
  rollback: string;
}

export interface OpsMaintenanceRecord {
  id: string;
  summary: string;
  date: string;
  result: string;
  evidence: string;
  owner: string;
}

export interface OpsProductReport {
  period: string;
  coverage: string;
  openIncidents: number;
  overdueTasks: number;
  decisions: string[];
}

export interface OpsProduct {
  id: string;
  name: string;
  type: string;
  lifecycle: ProductLifecycleStage;
  health: OpsHealth;
  environment: string;
  owner: string;
  teamId: string;
  summary: string;
  domain: string;
  criticality: string;
  activeTasks: number;
  openIncidents: number;
  nextWindow: string;
  lastDeploy: string;
  uptimeSample: string;
  errorRateSample: string;
  signals: OpsSignal[];
  updates: OpsUpdate[];
  maintenance: OpsMaintenanceRecord[];
  report: OpsProductReport;
}

export interface OpsTeamMember {
  id: string;
  name: string;
  role: string;
  autonomy: string;
  status: 'active' | 'paused' | 'attention';
  tools: string[];
  current: string;
  productId: string | null;
}

export interface OpsResponsibility {
  role: string;
  detail: string;
  owner: string;
}

export interface OpsKnowledgeEntry {
  title: string;
  kind: string;
  owner: string;
  updated: string;
  visibility: string;
}

export interface OpsPerformanceItem {
  label: string;
  value: string;
  note: string;
}

export interface OpsTeam {
  id: string;
  name: string;
  productId: string | null;
  type: OpsTeamType;
  tier: OpsTeamTier;
  mission: string;
  autonomy: string;
  owner: string;
  status: 'active' | 'paused' | 'proposed';
  responsibilities: OpsResponsibility[];
  knowledge: OpsKnowledgeEntry[];
  performance: OpsPerformanceItem[];
}

export interface OpsScheduleItem {
  id: string;
  productId: string;
  teamId: string;
  title: string;
  kind: string;
  cadence: string;
  next: string;
  duration: string;
  owner: string;
  gated: boolean;
}

export interface OpsTask {
  id: string;
  productId: string;
  title: string;
  priority: OpsTaskPriority;
  status: OpsTaskStatus;
  owner: string;
  due: string;
  effort: string;
  evidence: string;
  blockedReason?: string;
}

export interface OpsIncident {
  id: string;
  productId: string;
  severity: OpsIncidentSeverity;
  status: OpsIncidentStatus;
  title: string;
  detected: string;
  detectedBy: string;
  affected: string;
  rootCause: string;
  resolution: string;
  recovery: string;
  escalation: string;
  preventive: string;
}

export interface OpsDependency {
  id: string;
  name: string;
  products: string[];
  owner: string;
  status: OpsSignalStatus;
  nextWindow: string;
  note: string;
}

export interface OpsReport {
  id: string;
  scope: 'central' | 'product';
  period: string;
  generated: string;
  products: number;
  openIncidents: number;
  overdue: number;
  ownerDecisions: string[];
  summary: string;
}

export interface OpsAllocation {
  label: string;
  value: string;
  note: string;
}
