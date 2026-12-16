import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import systemConfig from '../../core/configuration/system.json' with { type: 'json' };
import { AuditLogger, InMemoryAuditStorage } from '../../core/audit/index.ts';
import { HardwareManager, type ComputeNode } from '../hardware/index.ts';
import { ModelLifecycleManager } from '../lifecycle/index.ts';
import localModelsBaseline from '../model-registry/local-models.json' with { type: 'json' };
import {
  LocalModelRegistry,
  type LocalModelEntry,
} from '../model-registry/local-model-registry.ts';
import { ProviderIntelligence } from '../providers/index.ts';
import { ModelRouter } from '../router/index.ts';
import { RuntimeManager } from '../runtime/index.ts';
import { SqliteMissionStore } from '../../control-plane/missions/index.ts';

function makeNode(): ComputeNode {
  return {
    node_id: 'node-m2',
    name: 'M2 test node',
    location: 'local',
    total_ram_mb: 65536,
    available_ram_mb: 49152,
    total_vram_mb: 24576,
    available_vram_mb: 24576,
    total_storage_mb: 512000,
    available_storage_mb: 256000,
    has_gpu: true,
    supported_runtimes: ['ollama'],
    installed_model_ids: [],
    online: true,
    last_seen_at: '2026-11-22T08:00:00Z',
  };
}

function makeModel(
  id: string,
  endpoint: string,
  overrides: Partial<LocalModelEntry> = {},
): LocalModelEntry {
  return {
    model_id: id,
    model_name: id,
    model_family: 'qwen2.5',
    model_version: '1.0.0',
    model_repository: {
      repo_id: `Qwen/${id}`,
      revision: 'main',
      source: 'huggingface',
    },
    local_model_path: `models/${id}.gguf`,
    controlled_runtime_endpoint: endpoint,
    runtime_type: 'ollama',
    compatibility_status: 'verified',
    modality: 'text',
    capabilities: ['chat', 'text_generation'],
    hardware_requirements: {
      min_ram_mb: 4096,
      min_vram_mb: 2048,
      min_storage_mb: 1024,
      requires_gpu: false,
    },
    quantization: 'Q4_K_M',
    context_length: 8192,
    enabled: true,
    availability: 'available',
    license: {
      name: 'Apache-2.0',
      spdx_id: 'Apache-2.0',
      open_weight: true,
    },
    ...overrides,
  };
}

describe('M2 — provider-independent model intelligence', () => {
  let server: http.Server;
  let serverUrl = '';
  let remoteHealthy = true;
  const cleanups: Array<() => void> = [];

  before(async () => {
    server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.method === 'GET' && req.url === '/api/tags') {
        res.end(JSON.stringify({ models: [{ name: 'local-good' }, { name: 'local-fail' }] }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/chat') {
        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });
        req.on('end', () => {
          const parsed = JSON.parse(body || '{}') as { model?: string };
          if (parsed.model === 'local-fail') {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'simulated model crash' }));
            return;
          }
          res.end(
            JSON.stringify({
              message: { content: 'OK from local fallback' },
              done_reason: 'stop',
            }),
          );
        });
        return;
      }
      if (req.method === 'GET' && req.url === '/v1/models') {
        if (!remoteHealthy) {
          res.statusCode = 503;
          res.end(JSON.stringify({ error: 'remote down' }));
          return;
        }
        res.end(JSON.stringify({ data: [{ id: 'remote-a' }] }));
        return;
      }
      if (req.method === 'POST' && req.url === '/v1/chat/completions') {
        res.end(
          JSON.stringify({
            choices: [{ message: { content: 'OK from remote provider' } }],
          }),
        );
        return;
      }
      res.statusCode = 404;
      res.end('{}');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Failed to bind mock server');
    serverUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    while (cleanups.length > 0) cleanups.pop()!();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  });

  function makeProviderHarness() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m2-provider-'));
    cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
    const now = new Date('2026-11-22T08:00:00Z');
    const clock = () => now;
    let seq = 0;
    const auditLogger = new AuditLogger({
      storage: new InMemoryAuditStorage(),
      clock,
      idGenerator: () => `evt_provider_${++seq}`,
    });
    const registry = new LocalModelRegistry({
      ...(localModelsBaseline as Record<string, unknown>),
      models: [],
    } as never);
    const ownerCtx = {
      actor: {
        id: 'owner_m2',
        type: 'owner' as const,
        trusted_autonomy_level: 'L4' as const,
        trusted_authenticated: true,
      },
      declared_scopes: ['model:registry:write'],
      system_config: systemConfig,
      audit_logger: auditLogger,
      correlation_id: 'corr_provider_registry',
    };
    registry.registerModel(makeModel('local-good', serverUrl), ownerCtx);
    registry.registerModel(makeModel('local-fail', serverUrl), ownerCtx);
    const hardware = new HardwareManager([makeNode()]);
    const runtime = new RuntimeManager({
      trustedEndpoints: [
        {
          endpoint_id: 'ep-m2',
          runtime_type: 'ollama',
          base_url: serverUrl,
          node_id: 'node-m2',
          enabled: true,
        },
      ],
    });
    const lifecycle = new ModelLifecycleManager({ registry, hardware, runtime });
    const router = new ModelRouter({ registry, hardware, lifecycle, runtime });
    const missionStore = new SqliteMissionStore({
      dbPath: path.join(dir, 'providers.db'),
    });
    const provider = new ProviderIntelligence({
      store: missionStore,
      registry,
      hardware,
      lifecycle,
      runtime,
      router,
      clock,
      maxFallbacks: 3,
    });
    cleanups.push(() => missionStore.close());
    return { provider, missionStore, auditLogger, clock };
  }

  function governance(clock: () => Date, auditLogger: AuditLogger) {
    return {
      actor: {
        id: 'owner_m2',
        type: 'owner' as const,
        trusted_autonomy_level: 'L4' as const,
        trusted_authenticated: true,
      },
      declared_scopes: ['model:invoke:local', 'model:invoke:remote', 'net:egress:approved'],
      environment: 'local' as const,
      approval: null,
      system_config: systemConfig,
      audit_logger: auditLogger,
      correlation_id: 'corr_provider_invoke',
      now: clock(),
    };
  }

  it('falls back to an authorized local model when the preferred model becomes unavailable', async () => {
    const h = makeProviderHarness();
    const outcome = await h.provider.invoke(
      {
        task_id: 'task_fallback',
        required_capabilities: ['chat'],
        min_context_length: 4096,
        preferred_model_id: 'local-fail',
      },
      {
        messages: [{ role: 'user', content: 'Say OK.' }],
        max_tokens: 16,
      },
      governance(h.clock, h.auditLogger),
    );
    assert.equal(outcome.ok, true);
    assert.equal(outcome.response?.model_id, 'local-good');
    assert.deepEqual(outcome.fallback_attempts, ['local-fail']);
    const usage = h.provider.getUsage('local_registry');
    assert.equal(usage.find((item) => item.model_id === 'local-fail')?.failure_count, 1);
    assert.equal(usage.find((item) => item.model_id === 'local-good')?.success_count, 1);
  });

  it('registers owner-controlled providers, verifies them, and requires approval before remote invocation', async () => {
    const h = makeProviderHarness();
    const ctx = {
      actor: {
        id: 'owner_m2',
        type: 'owner' as const,
        trusted_autonomy_level: 'L4' as const,
        trusted_authenticated: true,
      },
      correlation_id: 'corr_register',
    };
    const forbidden = h.provider.registerProvider(
      {
        provider_type: 'openai_compatible',
        name: 'Paid API',
        base_url: 'https://api.openai.com/v1',
        model_ids: ['gpt'],
      },
      ctx,
    );
    assert.equal(forbidden.ok, false);
    if (!forbidden.ok) assert.equal(forbidden.code, 'PAID_THIRD_PARTY_API_FORBIDDEN');

    const invalidSecret = h.provider.registerProvider(
      {
        provider_type: 'openai_compatible',
        name: 'Raw key provider',
        base_url: `${serverUrl}/v1`,
        auth_secret_name: 'sk-raw-secret-value',
        model_ids: ['remote-a'],
      },
      ctx,
    );
    assert.equal(invalidSecret.ok, false);
    if (!invalidSecret.ok) assert.equal(invalidSecret.code, 'INVALID_PROVIDER_SECRET_NAME');

    const registered = h.provider.registerProvider(
      {
        provider_type: 'openai_compatible',
        name: 'Owner-controlled gateway',
        base_url: `${serverUrl}/v1`,
        model_ids: ['remote-a'],
        declared_capabilities: ['chat', 'text_generation'],
        model_metadata: {
          'remote-a': {
            declared_capabilities: ['chat', 'text_generation'],
            context_length: 8192,
          },
        },
        enabled: true,
      },
      ctx,
    );
    assert.equal(registered.ok, true);
    if (!registered.ok) return;
    assert.equal(registered.provider.auth_secret_name, null);
    assert.equal(registered.provider.enabled, true);

    const health = await h.provider.healthCheck(registered.provider.provider_id);
    assert.equal(health.healthy, true);
    assert.equal(health.model_count, 1);

    const verification = await h.provider.verifyModel(
      registered.provider.provider_id,
      'remote-a',
    );
    assert.equal(verification.verified, true);
    assert.ok(verification.verified_capabilities.includes('chat'));

    const decision = h.provider.route({
      task_id: 'task_remote',
      required_capabilities: ['chat'],
      min_context_length: 4096,
      preferred_provider_id: registered.provider.provider_id,
      preferred_model_id: 'remote-a',
    });
    assert.equal(decision.decision, 'approval_required');
    assert.equal(decision.provider?.provider_id, registered.provider.provider_id);
    assert.equal(decision.paid_api_fallback_used, false);

    const denied = await h.provider.invoke(
      {
        task_id: 'task_remote',
        required_capabilities: ['chat'],
        min_context_length: 4096,
        preferred_provider_id: registered.provider.provider_id,
        preferred_model_id: 'remote-a',
      },
      { messages: [{ role: 'user', content: 'Say OK.' }] },
      governance(h.clock, h.auditLogger),
    );
    assert.equal(denied.ok, false);
    assert.equal(denied.decision.decision, 'approval_required');
    assert.equal(denied.error_code, 'APPROVAL_REQUIRED');
  });

  it('does not route to an unhealthy external provider or one without verified capabilities', async () => {
    const h = makeProviderHarness();
    const ctx = {
      actor: {
        id: 'owner_m2',
        type: 'owner' as const,
        trusted_autonomy_level: 'L4' as const,
        trusted_authenticated: true,
      },
      correlation_id: 'corr_register_unhealthy',
    };
    const registered = h.provider.registerProvider(
      {
        provider_type: 'openai_compatible',
        name: 'Unverified gateway',
        base_url: `${serverUrl}/v1`,
        model_ids: ['remote-a'],
        declared_capabilities: ['chat'],
        model_metadata: {
          'remote-a': { context_length: 8192 },
        },
        enabled: true,
      },
      ctx,
    );
    assert.equal(registered.ok, true);
    if (!registered.ok) return;
    const decision = h.provider.route({
      task_id: 'task_unverified',
      required_capabilities: ['chat'],
      min_context_length: 4096,
      preferred_provider_id: registered.provider.provider_id,
    });
    assert.equal(decision.decision, 'unavailable');
    assert.ok(
      decision.rejected_candidates.some(
        (item) => item.code === 'PROVIDER_NOT_HEALTHY' || item.code === 'CAPABILITY_NOT_VERIFIED',
      ),
    );
  });
});
