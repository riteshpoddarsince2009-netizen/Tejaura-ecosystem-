import crypto from 'node:crypto';

import type { Approval } from '../../../contracts/types/index.ts';
import { evaluatePolicyWithAudit } from '../../../core/policy/index.ts';
import type { MissionStore } from '../../../control-plane/missions/mission-store.ts';
import type { HardwareManager } from '../../hardware/index.ts';
import type { ModelLifecycleManager } from '../../lifecycle/index.ts';
import type {
  LocalModelEntry,
  LocalModelRegistry,
} from '../../model-registry/local-model-registry.ts';
import { ModelRouter } from '../../router/index.ts';
import type { RoutingRequest } from '../../router/router-types.ts';
import type { RuntimeManager } from '../../runtime/index.ts';
import { validateControlledEndpointUrl } from '../../runtime/endpoint-guard.ts';
import { performSafeRuntimeHttpCall } from '../../runtime/adapters/http-helper.ts';
import type {
  ModelProviderRecord,
  ProviderGovernanceContext,
  ProviderHealthReport,
  ProviderInferenceRequest,
  ProviderInferenceResponse,
  ProviderModelDescriptor,
  ProviderModelMetadata,
  ProviderRouteDecision,
  ProviderRoutingRequest,
  ProviderUsageRecord,
  ProviderVerificationReport,
  RegisterProviderInput,
} from './provider-types.ts';

const VALID_CAPABILITIES = new Set([
  'text_generation',
  'chat',
  'code',
  'reasoning',
  'embeddings',
  'vision',
  'tool_calling',
  'structured_output',
]);

export interface ProviderIntelligenceOptions {
  store: MissionStore;
  registry: LocalModelRegistry;
  hardware: HardwareManager;
  lifecycle: ModelLifecycleManager;
  runtime: RuntimeManager;
  router?: ModelRouter;
  secretResolver?: (secretName: string) => string | undefined;
  clock?: () => Date;
  maxFallbacks?: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCapabilities(values: unknown): ProviderModelDescriptor['capabilities'] {
  if (!Array.isArray(values)) return [];
  return Array.from(
    new Set(
      values.filter(
        (value): value is ProviderModelDescriptor['capabilities'][number] =>
          typeof value === 'string' && VALID_CAPABILITIES.has(value),
      ),
    ),
  );
}

function authHeaders(secretName: string | null, secretResolver?: (name: string) => string | undefined): {
  headers: Record<string, string>;
  error?: string;
} {
  if (!secretName) return { headers: {} };
  const value = secretResolver?.(secretName);
  if (!value || value.trim().length < 4) {
    return {
      headers: {},
      error: `Provider credential "${secretName}" is not available in the Secret Vault.`,
    };
  }
  return { headers: { Authorization: `Bearer ${value.trim()}` } };
}

function providerApiBase(providerType: string, baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, '');
  if (providerType === 'gemini') {
    return /\/v1beta$/.test(trimmed) ? trimmed : `${trimmed}/v1beta`;
  }
  return /\/v1$/.test(trimmed) ? trimmed : `${trimmed}/v1`;
}

function providerHeaders(
  providerType: string,
  secretName: string | null,
  secretResolver?: (name: string) => string | undefined,
): { headers: Record<string, string>; error?: string } {
  const auth = authHeaders(secretName, secretResolver);
  if (auth.error) return auth;
  if (providerType === 'gemini' && auth.headers.Authorization) {
    return {
      headers: {
        'x-goog-api-key': auth.headers.Authorization.replace(/^Bearer\s+/i, ''),
      },
    };
  }
  return auth;
}

function extractOpenAiText(json: unknown): string {
  if (!isPlainObject(json)) return '';
  const choices = Array.isArray(json.choices) ? json.choices : [];
  const first = choices[0];
  if (!isPlainObject(first)) return '';
  if (isPlainObject(first.message) && typeof first.message.content === 'string') {
    return first.message.content;
  }
  return typeof first.text === 'string' ? first.text : '';
}

function extractGeminiText(json: unknown): string {
  if (!isPlainObject(json)) return '';
  const candidates = Array.isArray(json.candidates) ? json.candidates : [];
  const first = candidates[0];
  if (!isPlainObject(first) || !isPlainObject(first.content)) return '';
  const parts = Array.isArray(first.content.parts) ? first.content.parts : [];
  const text = parts
    .map((part) => (isPlainObject(part) && typeof part.text === 'string' ? part.text : ''))
    .join('');
  return text;
}

export class ProviderIntelligence {
  private readonly store: MissionStore;
  private readonly registry: LocalModelRegistry;
  private readonly hardware: HardwareManager;
  private readonly lifecycle: ModelLifecycleManager;
  private readonly runtime: RuntimeManager;
  private readonly router: ModelRouter;
  private readonly secretResolver?: (secretName: string) => string | undefined;
  private readonly clock: () => Date;
  private readonly maxFallbacks: number;

  constructor(options: ProviderIntelligenceOptions) {
    this.store = options.store;
    this.registry = options.registry;
    this.hardware = options.hardware;
    this.lifecycle = options.lifecycle;
    this.runtime = options.runtime;
    this.router =
      options.router ??
      new ModelRouter({
        registry: options.registry,
        hardware: options.hardware,
        lifecycle: options.lifecycle,
        runtime: options.runtime,
      });
    this.secretResolver = options.secretResolver;
    this.clock = options.clock ?? (() => new Date());
    this.maxFallbacks = Math.max(1, Math.min(5, options.maxFallbacks ?? 3));
  }

  listProviders(): ModelProviderRecord[] {
    return [this.localProvider(), ...this.store.listProviders()];
  }

  getProvider(providerId: string): ModelProviderRecord | null {
    if (providerId === 'local_registry') return this.localProvider();
    return this.store.getProvider(providerId);
  }

  registerProvider(
    input: RegisterProviderInput,
    ctx: { actor: import('../../../core/policy/index.ts').PolicyActor; correlation_id: string },
  ):
    | { ok: true; provider: ModelProviderRecord }
    | { ok: false; code: string; error: string } {
    if (ctx.actor.type !== 'owner' || ctx.actor.trusted_authenticated !== true) {
      return {
        ok: false,
        code: 'OWNER_AUTHENTICATION_REQUIRED',
        error: 'Only the authenticated owner may register model providers.',
      };
    }
    const name = input.name?.trim();
    if (!name || name.length < 2 || name.length > 120) {
      return {
        ok: false,
        code: 'INVALID_PROVIDER_NAME',
        error: 'Provider name must be 2-120 characters.',
      };
    }
    const endpoint = validateControlledEndpointUrl(input.base_url);
    if (!endpoint.valid || !endpoint.normalized_url) {
      return {
        ok: false,
        code: endpoint.code ?? 'INVALID_PROVIDER_ENDPOINT',
        error: endpoint.error ?? 'Provider endpoint is not permitted.',
      };
    }
    if (
      input.auth_secret_name &&
      !/^[A-Z][A-Z0-9_]{2,127}$/.test(input.auth_secret_name)
    ) {
      return {
        ok: false,
        code: 'INVALID_PROVIDER_SECRET_NAME',
        error:
          'auth_secret_name must be an environment/Secret Vault key name, never a raw credential.',
      };
    }
    const modelIds = Array.from(
      new Set((input.model_ids ?? []).map((id) => id.trim()).filter(Boolean)),
    ).slice(0, 100);
    const metadata: Record<string, ProviderModelMetadata> = {};
    for (const [modelId, raw] of Object.entries(input.model_metadata ?? {})) {
      if (!modelIds.includes(modelId) || !isPlainObject(raw)) continue;
      metadata[modelId] = {
        declared_capabilities: normalizeCapabilities(raw.declared_capabilities),
        verified_capabilities: normalizeCapabilities(raw.verified_capabilities),
        context_length:
          typeof raw.context_length === 'number' && raw.context_length > 0
            ? Math.round(raw.context_length)
            : undefined,
      };
    }
    const nowIso = this.clock().toISOString();
    const provider: ModelProviderRecord = {
      provider_id: `prov_${crypto.randomUUID()}`,
      provider_type: input.provider_type,
      name,
      base_url: endpoint.normalized_url,
      auth_secret_name: input.auth_secret_name ?? null,
      enabled: input.enabled === true,
      health_status: 'unknown',
      declared_capabilities: normalizeCapabilities(input.declared_capabilities),
      verified_capabilities: [],
      model_ids: modelIds,
      model_metadata: metadata,
      latency_ms: null,
      last_checked_at: null,
      last_error: null,
      version: 1,
      created_at: nowIso,
      updated_at: nowIso,
    };
    const created = this.store.createProvider(provider);
    return { ok: true, provider: created };
  }

  async healthCheck(
    providerId: string,
    timeoutMs = 5_000,
  ): Promise<ProviderHealthReport> {
    const provider = this.getProvider(providerId);
    if (!provider) {
      return {
        provider_id: providerId,
        provider_type: 'custom',
        healthy: false,
        status: 'unknown',
        latency_ms: 0,
        model_count: 0,
        error: 'Provider not found.',
        checked_at: this.clock().toISOString(),
      };
    }
    if (provider.provider_type === 'local') {
      const models = this.registry.listModels();
      const available = models.filter((model) => model.availability === 'available');
      return {
        provider_id: provider.provider_id,
        provider_type: 'local',
        healthy: available.length > 0,
        status: available.length > 0 ? 'healthy' : 'degraded',
        latency_ms: 0,
        model_count: models.length,
        ...(available.length === 0 ? { error: 'No local models are currently available.' } : {}),
        checked_at: this.clock().toISOString(),
      };
    }
    if (!provider.base_url) {
      return {
        provider_id: provider.provider_id,
        provider_type: provider.provider_type,
        healthy: false,
        status: 'offline',
        latency_ms: 0,
        model_count: provider.model_ids.length,
        error: 'Provider has no base URL.',
        checked_at: this.clock().toISOString(),
      };
    }
    const headers = providerHeaders(
      provider.provider_type,
      provider.auth_secret_name,
      this.secretResolver,
    );
    if (headers.error) {
      const updated = this.store.updateProvider({
        providerId: provider.provider_id,
        healthStatus: 'offline',
        lastError: headers.error,
        lastCheckedAt: this.clock().toISOString(),
        updatedAt: this.clock().toISOString(),
      });
      return {
        provider_id: provider.provider_id,
        provider_type: provider.provider_type,
        healthy: false,
        status: 'offline',
        latency_ms: 0,
        model_count: provider.model_ids.length,
        error: headers.error,
        checked_at: updated?.last_checked_at ?? this.clock().toISOString(),
      };
    }
    const apiBase = providerApiBase(provider.provider_type, provider.base_url);
    const url = `${apiBase}/models`;
    const response = await performSafeRuntimeHttpCall({
      method: 'GET',
      url,
      headers: headers.headers,
      timeoutMs,
    });
    const models = this.parseModelIds(provider.provider_type, response.json);
    const healthy = response.ok;
    const status = healthy ? 'healthy' : response.status === 0 ? 'offline' : 'degraded';
    const updated = this.store.updateProvider({
      providerId: provider.provider_id,
      healthStatus: status,
      modelIds: models.length > 0 ? models : provider.model_ids,
      latencyMs: response.latency_ms,
      lastCheckedAt: this.clock().toISOString(),
      lastError: healthy ? null : response.error ?? 'Provider health check failed.',
      updatedAt: this.clock().toISOString(),
    });
    return {
      provider_id: provider.provider_id,
      provider_type: provider.provider_type,
      healthy,
      status,
      latency_ms: response.latency_ms,
      model_count: (updated?.model_ids ?? provider.model_ids).length,
      ...(healthy ? {} : { error: response.error ?? 'Provider health check failed.' }),
      checked_at: this.clock().toISOString(),
    };
  }

  async verifyModel(
    providerId: string,
    modelId: string,
    timeoutMs = 10_000,
  ): Promise<ProviderVerificationReport> {
    const provider = this.getProvider(providerId);
    if (!provider) {
      return {
        provider_id: providerId,
        model_id: modelId,
        verified: false,
        verified_capabilities: [],
        latency_ms: 0,
        error: 'Provider not found.',
      };
    }
    if (provider.provider_type === 'local') {
      const model = this.registry.listModels().find((item) => item.model_id === modelId);
      if (!model) {
        return {
          provider_id: providerId,
          model_id: modelId,
          verified: false,
          verified_capabilities: [],
          latency_ms: 0,
          error: 'Local model not found.',
        };
      }
      return {
        provider_id: providerId,
        model_id: modelId,
        verified:
          model.compatibility_status === 'verified' && model.availability === 'available',
        verified_capabilities: model.capabilities,
        latency_ms: 0,
        ...(model.compatibility_status !== 'verified'
          ? { error: `Model compatibility is "${model.compatibility_status}".` }
          : {}),
      };
    }
    if (!provider.base_url) {
      return {
        provider_id: providerId,
        model_id: modelId,
        verified: false,
        verified_capabilities: [],
        latency_ms: 0,
        error: 'Provider has no base URL.',
      };
    }
    const inference = await this.callExternal(
      provider,
      modelId,
      {
        messages: [{ role: 'user', content: 'Reply with the single word OK.' }],
        max_tokens: 8,
        timeout_ms: timeoutMs,
      },
    );
    if (!inference.ok) {
      return {
        provider_id: providerId,
        model_id: modelId,
        verified: false,
        verified_capabilities: [],
        latency_ms: inference.latency_ms,
        error: inference.error ?? 'Verification inference failed.',
      };
    }
    const metadata = provider.model_metadata[modelId] ?? {};
    const verified = Array.from(
      new Set([
        ...(metadata.verified_capabilities ?? []),
        'chat' as const,
        'text_generation' as const,
      ]),
    );
    const updatedMetadata = {
      ...provider.model_metadata,
      [modelId]: {
        ...metadata,
        verified_capabilities: verified,
        context_length: metadata.context_length,
      },
    };
    this.store.updateProvider({
      providerId,
      verifiedCapabilities: Array.from(
        new Set([...provider.verified_capabilities, ...verified]),
      ),
      modelMetadata: updatedMetadata,
      healthStatus: 'healthy',
      latencyMs: inference.latency_ms,
      lastCheckedAt: this.clock().toISOString(),
      lastError: null,
      updatedAt: this.clock().toISOString(),
    });
    return {
      provider_id: providerId,
      model_id: modelId,
      verified: true,
      verified_capabilities: verified,
      latency_ms: inference.latency_ms,
    };
  }

  route(request: ProviderRoutingRequest): ProviderRouteDecision {
    const preferredExternal =
      request.preferred_provider_id &&
      request.preferred_provider_id !== 'local_registry'
        ? this.store.getProvider(request.preferred_provider_id)
        : null;
    if (!preferredExternal) {
      const local = this.routeLocal(request);
      if (local.decision === 'routed' || local.decision === 'queued') {
        return local;
      }
    }
    const external = this.routeExternal(request);
    if (external.decision !== 'unavailable') return external;
    if (preferredExternal) {
      return {
        ...external,
        code: 'PREFERRED_PROVIDER_UNAVAILABLE',
        reason: `Preferred provider "${preferredExternal.provider_id}" did not satisfy the request.`,
      };
    }
    return external;
  }

  async invoke(
    request: ProviderRoutingRequest,
    inference: ProviderInferenceRequest,
    governance: ProviderGovernanceContext,
  ): Promise<{
    ok: boolean;
    decision: ProviderRouteDecision;
    response?: ProviderInferenceResponse;
    error_code?: string;
    error?: string;
    fallback_attempts: string[];
  }> {
    const decision = this.route(request);
    if (decision.provider && decision.provider.provider_type !== 'local') {
      return this.invokeExternalDecision(decision, inference, governance, []);
    }

    const fallbackAttempts: string[] = [];
    const excluded = [...(request.excluded_model_ids ?? [])];
    let last: ProviderRouteDecision | null =
      decision.decision === 'unavailable' ? decision : null;
    if (decision.decision !== 'unavailable') {
      for (let attempt = 0; attempt < this.maxFallbacks; attempt += 1) {
        const routed = this.routeLocal({ ...request, excluded_model_ids: excluded });
        if (routed.decision !== 'routed' || !routed.model) {
          last = routed;
          break;
        }
        const local = this.registry.listModels().find(
          (model) => model.model_id === routed.model!.model_id,
        );
        if (!local) {
          excluded.push(routed.model.model_id);
          continue;
        }
        const result = await this.router.routeAndInfer(
          this.toRoutingRequest({ ...request, excluded_model_ids: excluded }),
          {
            request_id: inference.request_id,
            messages: inference.messages,
            max_tokens: inference.max_tokens,
            temperature: inference.temperature,
            timeout_ms: inference.timeout_ms,
            signal: inference.signal,
          },
          {
            actor: governance.actor,
            declared_scopes: governance.declared_scopes,
            environment: governance.environment,
            approval: governance.approval ?? null,
            system_config: governance.system_config,
            audit_logger: governance.audit_logger,
            correlation_id: governance.correlation_id,
            now: governance.now ?? this.clock(),
          },
        );
        const response = result.response;
        this.store.recordProviderUsage({
          providerId: 'local_registry',
          modelId: routed.model.model_id,
          success: result.ok,
          promptTokens: response?.usage?.prompt_tokens,
          completionTokens: response?.usage?.completion_tokens,
          totalTokens: response?.usage?.total_tokens,
          latencyMs: response?.latency_ms ?? 0,
          usedAt: this.clock().toISOString(),
        });
        if (result.ok) {
          return {
            ok: true,
            decision: routed,
            response: {
              ok: true,
              provider_id: 'local_registry',
              provider_type: 'local',
              model_id: routed.model.model_id,
              output_text: response?.output_text ?? '',
              untrusted_model_output: true,
              finish_reason: response?.finish_reason ?? 'stop',
              usage: response?.usage,
              latency_ms: response?.latency_ms ?? 0,
              cancelled: response?.cancelled,
              error_code: response?.error_code,
              error: response?.error,
            },
            fallback_attempts: fallbackAttempts,
          };
        }
        fallbackAttempts.push(routed.model.model_id);
        excluded.push(routed.model.model_id);
        last = routed;
      }
    }

    const external = this.routeExternal({
      ...request,
      excluded_model_ids: [...(request.excluded_model_ids ?? []), ...excluded],
    });
    if (external.decision !== 'unavailable') {
      return this.invokeExternalDecision(
        external,
        inference,
        governance,
        fallbackAttempts,
      );
    }
    return {
      ok: false,
      decision: last ?? decision,
      error_code: last?.code ?? 'PROVIDER_FALLBACK_EXHAUSTED',
      error:
        fallbackAttempts.length > 0
          ? `Provider fallback exhausted after local models: ${fallbackAttempts.join(', ')}.`
          : last?.reason ?? 'No provider could satisfy the request.',
      fallback_attempts: fallbackAttempts,
    };
  }

  private async invokeExternalDecision(
    decision: ProviderRouteDecision,
    inference: ProviderInferenceRequest,
    governance: ProviderGovernanceContext,
    fallbackAttempts: string[],
  ): Promise<{
    ok: boolean;
    decision: ProviderRouteDecision;
    response?: ProviderInferenceResponse;
    error_code?: string;
    error?: string;
    fallback_attempts: string[];
  }> {
    if (!decision.provider || !decision.model) {
      return {
        ok: false,
        decision,
        error_code: decision.code,
        error: decision.reason,
        fallback_attempts: fallbackAttempts,
      };
    }
    const policy = evaluatePolicyWithAudit({
      actor: governance.actor,
      action: 'model:invoke_remote',
      resource: {
        id: `provider:${decision.provider.provider_id}:model:${decision.model.model_id}`,
        type: 'model',
      },
      environment: governance.environment,
      declared_scopes: governance.declared_scopes,
      approval: governance.approval ?? null,
      system_config: governance.system_config,
      audit_logger: governance.audit_logger,
      correlation_id: governance.correlation_id,
      now: governance.now ?? this.clock(),
    });
    if (!policy.allowed) {
      return {
        ok: false,
        decision: {
          ...decision,
          decision: policy.decision === 'require_approval' ? 'approval_required' : 'unavailable',
          code: policy.reason_code,
          reason: policy.reason,
        },
        error_code: policy.reason_code,
        error: policy.reason,
        fallback_attempts: fallbackAttempts,
      };
    }
    const response = await this.callExternal(
      decision.provider,
      decision.model.model_id,
      inference,
    );
    this.recordUsage(decision.provider.provider_id, decision.model.model_id, response);
    return {
      ok: response.ok,
      decision,
      response,
      error_code: response.error_code,
      error: response.error,
      fallback_attempts: fallbackAttempts,
    };
  }

  getUsage(providerId?: string): ProviderUsageRecord[] {
    return this.store.listProviderUsage(providerId);
  }

  private localProvider(): ModelProviderRecord {
    const models = this.registry.listModels();
    const capabilities = Array.from(
      new Set(models.flatMap((model) => model.capabilities)),
    );
    const nowIso = this.clock().toISOString();
    return {
      provider_id: 'local_registry',
      provider_type: 'local',
      name: 'Owner Local Model Registry',
      base_url: null,
      auth_secret_name: null,
      enabled: true,
      health_status: models.some((model) => model.availability === 'available')
        ? 'healthy'
        : 'degraded',
      declared_capabilities: capabilities,
      verified_capabilities: capabilities,
      model_ids: models.map((model) => model.model_id),
      model_metadata: {},
      latency_ms: null,
      last_checked_at: nowIso,
      last_error: null,
      version: 1,
      created_at: nowIso,
      updated_at: nowIso,
    };
  }

  private routeLocal(request: ProviderRoutingRequest): ProviderRouteDecision {
    const decision = this.router.route(this.toRoutingRequest(request));
    const rejected = decision.rejected_candidates.map((candidate) => ({
      provider_id: 'local_registry',
      model_id: candidate.model_id,
      code: candidate.code,
      reason: candidate.reason,
    }));
    if (decision.decision === 'unavailable' || !decision.selected_model) {
      return {
        decision: 'unavailable',
        code: decision.code,
        reason: decision.reason,
        provider: null,
        model: null,
        rejected_candidates: rejected,
        paid_api_fallback_used: false,
      };
    }
    const model = this.localDescriptor(decision.selected_model);
    return {
      decision: decision.decision === 'queued' ? 'queued' : 'routed',
      code: decision.code,
      reason: decision.reason,
      provider: this.localProvider(),
      model,
      rejected_candidates: rejected,
      paid_api_fallback_used: false,
    };
  }

  private routeExternal(request: ProviderRoutingRequest): ProviderRouteDecision {
    const rejected: ProviderRouteDecision['rejected_candidates'] = [];
    const providers = this.store.listProviders().filter((provider) => {
      if (!provider.enabled) {
        rejected.push({
          provider_id: provider.provider_id,
          model_id: '',
          code: 'PROVIDER_DISABLED',
          reason: 'Provider is disabled.',
        });
        return false;
      }
      if (provider.health_status !== 'healthy') {
        rejected.push({
          provider_id: provider.provider_id,
          model_id: '',
          code: 'PROVIDER_NOT_HEALTHY',
          reason: `Provider health is "${provider.health_status}".`,
        });
        return false;
      }
      return true;
    });
    const preferredProviderId = request.preferred_provider_id;
    const preferredModelId = request.preferred_model_id;
    const candidates: Array<{
      provider: ModelProviderRecord;
      model: ProviderModelDescriptor;
      score: number;
    }> = [];
    for (const provider of providers) {
      for (const modelId of provider.model_ids) {
        const metadata = provider.model_metadata[modelId] ?? {};
        const capabilities = metadata.verified_capabilities ?? provider.verified_capabilities;
        const missing = request.required_capabilities.filter(
          (capability) => !capabilities.includes(capability),
        );
        if (missing.length > 0) {
          rejected.push({
            provider_id: provider.provider_id,
            model_id: modelId,
            code: 'CAPABILITY_NOT_VERIFIED',
            reason: `Unverified or missing capabilities: ${missing.join(', ')}.`,
          });
          continue;
        }
        const contextLength = metadata.context_length ?? 0;
        if (contextLength < request.min_context_length) {
          rejected.push({
            provider_id: provider.provider_id,
            model_id: modelId,
            code: 'CONTEXT_LENGTH_UNVERIFIED',
            reason: `Verified context length (${contextLength}) is below required ${request.min_context_length}.`,
          });
          continue;
        }
        if (request.excluded_model_ids?.includes(modelId)) {
          rejected.push({
            provider_id: provider.provider_id,
            model_id: modelId,
            code: 'MODEL_EXCLUDED',
            reason: 'Model was excluded after a prior fallback failure.',
          });
          continue;
        }
        let score = 0;
        if (preferredProviderId === provider.provider_id) score += 10_000;
        if (preferredModelId === modelId) score += 20_000;
        if (provider.latency_ms !== null) score -= provider.latency_ms;
        candidates.push({
          provider,
          model: {
            provider_id: provider.provider_id,
            provider_type: provider.provider_type,
            model_id: modelId,
            model_name: modelId,
            capabilities,
            verified_capabilities: capabilities,
            compatibility_status: 'verified',
            context_length: contextLength,
            latency_ms: provider.latency_ms,
            availability: provider.health_status,
          },
          score,
        });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    if (!best) {
      return {
        decision: 'unavailable',
        code: 'NO_ELIGIBLE_PROVIDER',
        reason:
          'No enabled, healthy, capability-verified provider satisfied the request.',
        provider: null,
        model: null,
        rejected_candidates: rejected,
        paid_api_fallback_used: false,
      };
    }
    return {
      decision: 'approval_required',
      code: 'REMOTE_PROVIDER_APPROVAL_REQUIRED',
      reason: `Provider "${best.provider.name}" can serve the request but remote model invocation requires explicit owner approval.`,
      provider: best.provider,
      model: best.model,
      rejected_candidates: rejected,
      paid_api_fallback_used: false,
    };
  }

  private localDescriptor(model: LocalModelEntry): ProviderModelDescriptor {
    return {
      provider_id: 'local_registry',
      provider_type: 'local',
      model_id: model.model_id,
      model_name: model.model_name,
      capabilities: model.capabilities,
      verified_capabilities:
        model.compatibility_status === 'verified' ? model.capabilities : [],
      compatibility_status: model.compatibility_status,
      context_length: model.context_length,
      latency_ms: null,
      availability: model.availability,
      local_model_id: model.model_id,
    };
  }

  private toRoutingRequest(request: ProviderRoutingRequest): RoutingRequest {
    return {
      task_id: request.task_id,
      required_capabilities: request.required_capabilities,
      min_context_length: request.min_context_length,
      priority: request.priority ?? 'normal',
      preferred_model_id: request.preferred_model_id,
      max_ram_mb: request.max_ram_mb,
      max_vram_mb: request.max_vram_mb,
      allow_queue: request.allow_queue,
      excluded_model_ids: request.excluded_model_ids,
    };
  }

  private async callExternal(
    provider: ModelProviderRecord,
    modelId: string,
    request: ProviderInferenceRequest,
  ): Promise<ProviderInferenceResponse> {
    if (!provider.base_url) {
      return {
        ok: false,
        provider_id: provider.provider_id,
        provider_type: provider.provider_type,
        model_id: modelId,
        output_text: '',
        untrusted_model_output: true,
        finish_reason: 'error',
        latency_ms: 0,
        error_code: 'PROVIDER_ENDPOINT_MISSING',
        error: 'Provider has no base URL.',
      };
    }
    const headers = providerHeaders(
      provider.provider_type,
      provider.auth_secret_name,
      this.secretResolver,
    );
    if (headers.error) {
      return {
        ok: false,
        provider_id: provider.provider_id,
        provider_type: provider.provider_type,
        model_id: modelId,
        output_text: '',
        untrusted_model_output: true,
        finish_reason: 'error',
        latency_ms: 0,
        error_code: 'PROVIDER_SECRET_NOT_CONFIGURED',
        error: headers.error,
      };
    }
    const apiBase = providerApiBase(provider.provider_type, provider.base_url);
    const isGemini = provider.provider_type === 'gemini';
    const url = isGemini
      ? `${apiBase}/models/${encodeURIComponent(modelId)}:generateContent`
      : `${apiBase}/chat/completions`;
    const body = isGemini
      ? {
          contents: request.messages.map((message) => ({
            role: message.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: message.content }],
          })),
          generationConfig: {
            maxOutputTokens: request.max_tokens ?? 256,
            ...(request.temperature !== undefined
              ? { temperature: request.temperature }
              : {}),
          },
        }
      : {
          model: modelId,
          messages: request.messages,
          stream: false,
          ...(request.max_tokens !== undefined ? { max_tokens: request.max_tokens } : {}),
          ...(request.temperature !== undefined
            ? { temperature: request.temperature }
            : {}),
        };
    const response = await performSafeRuntimeHttpCall({
      method: 'POST',
      url,
      body,
      headers: headers.headers,
      timeoutMs: request.timeout_ms ?? 30_000,
      signal: request.signal,
    });
    if (!response.ok) {
      return {
        ok: false,
        provider_id: provider.provider_id,
        provider_type: provider.provider_type,
        model_id: modelId,
        output_text: '',
        untrusted_model_output: true,
        finish_reason: 'error',
        latency_ms: response.latency_ms,
        cancelled: response.cancelled,
        error_code: response.error_code ?? 'PROVIDER_INFERENCE_FAILED',
        error: response.error ?? 'Provider inference failed.',
      };
    }
    const output = isGemini
      ? extractGeminiText(response.json)
      : extractOpenAiText(response.json);
    return {
      ok: true,
      provider_id: provider.provider_id,
      provider_type: provider.provider_type,
      model_id: modelId,
      output_text: output,
      untrusted_model_output: true,
      finish_reason: 'stop',
      latency_ms: response.latency_ms,
    };
  }

  private parseModelIds(providerType: string, json: unknown): string[] {
    if (!isPlainObject(json)) return [];
    if (providerType === 'gemini') {
      const models = Array.isArray(json.models) ? json.models : [];
      return models
        .map((model) =>
          isPlainObject(model) && typeof model.name === 'string'
            ? model.name.replace(/^models\//, '')
            : '',
        )
        .filter(Boolean);
    }
    const data = Array.isArray(json.data) ? json.data : [];
    return data
      .map((model) =>
        isPlainObject(model) && typeof model.id === 'string' ? model.id : '',
      )
      .filter(Boolean);
  }

  private recordUsage(
    providerId: string,
    modelId: string,
    response: ProviderInferenceResponse,
  ): void {
    this.store.recordProviderUsage({
      providerId,
      modelId,
      success: response.ok,
      promptTokens: response.usage?.prompt_tokens,
      completionTokens: response.usage?.completion_tokens,
      totalTokens: response.usage?.total_tokens,
      latencyMs: response.latency_ms,
      usedAt: this.clock().toISOString(),
    });
  }
}
