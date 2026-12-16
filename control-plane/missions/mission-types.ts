import type {
  AutonomyLevel,
  ExecutionEnvironment,
} from '../../contracts/types/index.ts';
import type { PolicyActor } from '../../core/policy/index.ts';
import type { DelegationRequest } from '../../agents/index.ts';

export const MISSION_STATUSES = [
  'needs_clarification',
  'compiled',
  'running',
  'paused',
  'waiting_for_approval',
  'completed',
  'failed',
  'cancelled',
] as const;

export type MissionStatus = (typeof MISSION_STATUSES)[number];

export const MISSION_STEP_STATUSES = [
  'planned',
  'queued',
  'running',
  'waiting_for_approval',
  'succeeded',
  'failed',
  'cancelled',
  'blocked',
] as const;

export type MissionStepStatus = (typeof MISSION_STEP_STATUSES)[number];

export type MissionType =
  | 'research'
  | 'website'
  | 'content'
  | 'analytics'
  | 'support'
  | 'security'
  | 'operations'
  | 'general';

export type MissionRequirementKind =
  | 'functional'
  | 'constraint'
  | 'evidence'
  | 'quality'
  | 'delivery';

export interface MissionRequirement {
  id: string;
  description: string;
  kind: MissionRequirementKind;
  mandatory: boolean;
}

export interface MissionStepDefinition {
  key: string;
  sequence: number;
  title: string;
  description: string;
  department: string;
  agent_id: string;
  action: string;
  depends_on: string[];
  parallelizable: boolean;
  expected_output: string;
  acceptance_criteria: string[];
  required_permissions: string[];
  approval_checkpoint: boolean;
  selected_tools: string[];
  context_entry_ids: string[];
}

export interface MissionStepRecord extends MissionStepDefinition {
  step_id: string;
  mission_id: string;
  status: MissionStepStatus;
  delegation_task_id: string | null;
  orchestration_task_id: string | null;
  result: Record<string, unknown> | null;
  error: { code: string; message: string; retryable: boolean } | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MissionContextEntrySnapshot {
  entry_id: string;
  scope: string;
  title: string;
  content: string;
  sensitivity: string;
}

export interface MissionContextSnapshot {
  entries: MissionContextEntrySnapshot[];
  total_chars: number;
  truncated: boolean;
}

export interface MissionBudget {
  max_cost_usd: number;
  paid_api_allowed: false;
  max_steps: number;
  max_parallel_tasks: number;
}

export interface MissionWorkspaceFile {
  path: string;
  content: string;
}

export interface MissionPlan {
  objective: string;
  project_id: string | null;
  project_name: string | null;
  mission_type: MissionType;
  priority: number;
  deadline_at: string | null;
  budget: MissionBudget;
  workspace_file_count: number;
  test_command: string | null;
  requirements: MissionRequirement[];
  constraints: string[];
  required_capabilities: string[];
  available_agents: string[];
  selected_tools: string[];
  dependencies: Array<{ step_key: string; depends_on: string[] }>;
  execution_steps: MissionStepDefinition[];
  parallel_groups: string[][];
  expected_outputs: string[];
  acceptance_criteria: string[];
  required_permissions: string[];
  approval_checkpoints: string[];
  assumptions: string[];
  context_snapshot: MissionContextSnapshot;
  delegation_requests: DelegationRequest[];
  recurrence: {
    detected: boolean;
    interval_seconds: number | null;
    reason: string;
  };
}

export interface MissionRecord {
  mission_id: string;
  owner_id: string;
  parent_mission_id: string | null;
  project_id: string | null;
  delegation_project_id: string | null;
  objective: string;
  instruction: string;
  mission_type: MissionType;
  status: MissionStatus;
  confidence: number;
  environment: ExecutionEnvironment;
  autonomy_level: AutonomyLevel;
  plan: MissionPlan;
  clarification_questions: string[];
  assumptions: string[];
  required_capabilities: string[];
  required_permissions: string[];
  approval_checkpoints: string[];
  acceptance_criteria: string[];
  expected_outputs: string[];
  context_snapshot: MissionContextSnapshot;
  result: Record<string, unknown> | null;
  error: { code: string; message: string; retryable: boolean } | null;
  checkpoint: Record<string, unknown> | null;
  idempotency_key: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  compiled_at: string | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface MissionEventRecord {
  event_id: number;
  mission_id: string;
  event_type: string;
  actor_id: string;
  data: Record<string, unknown>;
  created_at: string;
}

export interface MissionCheckpointRecord {
  checkpoint_id: string;
  mission_id: string;
  sequence: number;
  state: Record<string, unknown>;
  created_at: string;
}

export interface MissionProgress {
  total_steps: number;
  succeeded: number;
  failed: number;
  running: number;
  queued: number;
  waiting_for_approval: number;
  blocked: number;
  cancelled: number;
  percent_complete: number;
  current_step_keys: string[];
  blockers: Array<{ step_key: string; code: string; message: string }>;
}

export interface MissionDetail {
  mission: MissionRecord;
  steps: MissionStepRecord[];
  events: MissionEventRecord[];
  checkpoints: MissionCheckpointRecord[];
  progress: MissionProgress;
  delegation_tasks: Array<Record<string, unknown>>;
  final_report: Record<string, unknown> | null;
}

export interface MissionCompileInput {
  instruction: string;
  project_id?: string | null;
  conversation_id?: string | null;
  environment?: ExecutionEnvironment;
  autonomy_level?: AutonomyLevel;
  idempotency_key?: string | null;
  parent_mission_id?: string | null;
  deadline_at?: string | null;
  priority?: number;
  create_schedule?: boolean;
  correction_mode?: boolean;
  workspace_files?: MissionWorkspaceFile[];
  test_command?: string | null;
}

export interface MissionCompileContext {
  actor: PolicyActor;
  correlation_id: string;
}

export type MissionCompileOutcome =
  | {
      ok: true;
      mission: MissionRecord;
      steps: MissionStepRecord[];
      duplicate: boolean;
      clarification_questions: string[];
      schedule: MissionScheduleRecord | null;
    }
  | {
      ok: false;
      code: string;
      error: string;
      clarification_questions?: string[];
    };

export type MissionOperationOutcome<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; error: string; http_status?: number };

export interface MissionStartOptions {
  expected_version?: number;
  correlation_id: string;
  actor: PolicyActor;
}

export interface MissionScheduleRecord {
  schedule_id: string;
  name: string;
  instruction: string;
  project_id: string | null;
  interval_seconds: number;
  next_run_at: string;
  enabled: boolean;
  auto_start: boolean;
  last_mission_id: string | null;
  last_run_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface MissionMetrics {
  missions: Record<MissionStatus, number>;
  active_missions: number;
  completed_missions: number;
  failed_missions: number;
  average_compile_ms: number | null;
  average_execution_ms: number | null;
  average_steps_per_mission: number | null;
  queue: Record<string, unknown>;
  providers: Array<Record<string, unknown>>;
  generated_at: string;
}
