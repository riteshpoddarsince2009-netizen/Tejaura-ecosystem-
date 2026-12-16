import type {
  ModelCapability,
  ModelCompatibilityStatus,
} from '../../runtime/index.ts';
import type { PolicyActor } from '../../../core/policy/index.ts';
import type { Approval } from '../../../contracts/types/index.ts';

export const PROVIDER_TYPES = [
  'local',
  'openai_compatible',
  'gemini',
  'groq',
  'custom',
] as const;

export type ProviderType = (typeof PROVIDER_TYPES)[number];

export type ProviderHealth = 'healthy' | 'degraded' | 'offline' | 'unknown';

export interface ModelProviderRecord {
  provider_id: string;
  provider_type: ProviderType;
  name: string;
  base_url: string | null;
  auth_secret_name: string | null;
  enabled: boolean;
  health_status: ProviderHealth;
  declared_capabilities: ModelCapability[];
  verified_capabilities: ModelCapability[];
  model_ids: string[];
  model_metadata: Record<string, ProviderModelMetadata>;
  latency_ms: number | null;
  last_checked_at: string | null;
  last_error: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ProviderModelMetadata {
  declared_capabilities?: ModelCapability[];
  verified_capabilities?: ModelCapability[];
  context_length?: number;
}

export interface ProviderModelDescriptor {
  provider_id: string;
  provider_type: ProviderType;
  model_id: string;
  model_name: string;
  capabilities: ModelCapability[];
  verified_capabilities: ModelCapability[];
  compatibility_status: ModelCompatibilityStatus;
  context_length: number;
  latency_ms: number | null;
  availability: string;
  local_model_id?: string;
}

export interface ProviderUsageRecord {
  usage_id: string;
  provider_id: string;
  model_id: string;
  request_count: number;
  success_count: number;
  failure_count: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  latency_ms_total: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegisterProviderInput {
  provider_type: Exclude<ProviderType, 'local'>;
  name: string;
  base_url: string;
  auth_secret_name?: string | null;
  declared_capabilities?: ModelCapability[];
  model_ids?: string[];
  model_metadata?: Record<string, ProviderModelMetadata>;
  enabled?: boolean;
}

export interface ProviderRoutingRequest {
  task_id: string;
  required_capabilities: ModelCapability[];
  min_context_length: number;
  priority?: 'low' | 'normal' | 'high';
  preferred_model_id?: string;
  preferred_provider_id?: string;
  max_ram_mb?: number;
  max_vram_mb?: number;
  allow_queue?: boolean;
  excluded_model_ids?: string[];
}

export interface ProviderRouteDecision {
  decision: 'routed' | 'queued' | 'unavailable' | 'approval_required';
  code: string;
  reason: string;
  provider: ModelProviderRecord | null;
  model: ProviderModelDescriptor | null;
  rejected_candidates: Array<{
    provider_id: string;
    model_id: string;
    code: string;
    reason: string;
  }>;
  paid_api_fallback_used: false;
}

export interface ProviderInferenceRequest {
  request_id?: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  max_tokens?: number;
  temperature?: number;
  timeout_ms?: number;
  signal?: AbortSignal;
}

export interface ProviderInferenceResponse {
  ok: boolean;
  provider_id: string;
  provider_type: ProviderType;
  model_id: string;
  output_text: string;
  untrusted_model_output: true;
  finish_reason: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  latency_ms: number;
  cancelled?: boolean;
  error_code?: string;
  error?: string;
}

export interface ProviderGovernanceContext {
  actor: PolicyActor;
  declared_scopes: string[];
  environment: 'sandbox' | 'local' | 'staging' | 'production';
  approval?: Approval | null;
  system_config: unknown;
  audit_logger: import('../../../core/audit/index.ts').AuditLogger;
  correlation_id: string;
  now?: Date;
}

export interface ProviderHealthReport {
  provider_id: string;
  provider_type: ProviderType;
  healthy: boolean;
  status: ProviderHealth;
  latency_ms: number;
  model_count: number;
  error?: string;
  checked_at: string;
}

export interface ProviderVerificationReport {
  provider_id: string;
  model_id: string;
  verified: boolean;
  verified_capabilities: ModelCapability[];
  latency_ms: number;
  error?: string;
}
