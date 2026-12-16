export { MockModelAdapter } from './mock/mock-adapter.ts';
export type {
  MockModelAdapterOptions,
  MockResponder,
} from './mock/mock-adapter.ts';

export { OpenAICompatibleLocalAdapter } from './local/openai-compatible-adapter.ts';
export type {
  FetchLike,
  OpenAICompatibleAdapterOptions,
} from './local/openai-compatible-adapter.ts';

export { ProviderIntelligence } from './m2/provider-intelligence.ts';
export type { ProviderIntelligenceOptions } from './m2/provider-intelligence.ts';
export type {
  ModelProviderRecord,
  ProviderGovernanceContext,
  ProviderHealth,
  ProviderHealthReport,
  ProviderInferenceRequest,
  ProviderInferenceResponse,
  ProviderModelDescriptor,
  ProviderModelMetadata,
  ProviderRouteDecision,
  ProviderRoutingRequest,
  ProviderType,
  ProviderUsageRecord,
  ProviderVerificationReport,
  RegisterProviderInput,
} from './m2/provider-types.ts';
export { PROVIDER_TYPES } from './m2/provider-types.ts';
