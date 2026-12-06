import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import securityConfigDefault from '../../core/security/security-config.example.json' with { type: 'json' };
import type { SecurityConfig } from '../../core/security/index.ts';
import { createControlPlaneApp } from '../server/create-control-plane-app.ts';

const SYNTHETIC_MASTER_KEY = 'synthetic-stage461-audit-master-key-32b';
const OWNER_PASS = 'TejauraStage461Pass!2026';

async function startHarness() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-stage461-api-'));
  const fastSecurityConfig: SecurityConfig = {
    ...(securityConfigDefault as SecurityConfig),
    argon2id: {
      ...(securityConfigDefault as SecurityConfig).argon2id,
      memoryCostKiB: 19456,
      timeCost: 2,
      parallelism: 1,
    },
  };
  const bundle = createControlPlaneApp({
    stateDir,
    masterKeyMaterial: SYNTHETIC_MASTER_KEY,
    securityConfig: fastSecurityConfig,
    environment: 'development',
    sandboxProvider: 'isolated_container_v1',
    allowSimulatedSandbox: false,
    sandboxDockerCommand: ['docker'],
  });
  const server = http.createServer(bundle.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind audit API server');
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    bundle,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      bundle.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
    },
  };
}

async function reqJson(
  url: string,
  init: RequestInit & { cookie?: string } = {},
) {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (init.method && init.method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['X-TEJAURA-CSRF'] = '1';
  }
  if (init.cookie) headers.Cookie = init.cookie;
  const res = await fetch(url, { ...init, headers });
  const setCookie =
    typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, setCookie, data };
}

async function setupOwner(baseUrl: string): Promise<string> {
  const setup = await reqJson(`${baseUrl}/api/auth/setup`, {
    method: 'POST',
    body: JSON.stringify({
      owner_id: 'owner_primary',
      username: 'stage461_owner',
      email: 'owner@tejaura.local',
      password: OWNER_PASS,
    }),
  });
  assert.equal(setup.status, 201);
  const login = await reqJson(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ identifier: 'stage461_owner', password: OWNER_PASS }),
  });
  assert.equal(login.status, 200);
  return login.setCookie.map((header) => header.split(';')[0]).filter(Boolean)[0]!;
}

describe('TEJAURA Stage 4.6.1 — API failure containment', () => {
  const cleanups: Array<() => Promise<void>> = [];
  after(async () => {
    for (const cleanup of cleanups) await cleanup();
  });

  it('returns a bounded JSON error instead of an unhandled rejection when sandbox capabilities fail', async () => {
    const h = await startHarness();
    cleanups.push(h.close);
    const cookie = await setupOwner(h.baseUrl);
    h.bundle.delegationEngine.getSandboxCapabilities = async () => {
      throw new Error('synthetic capability probe failure');
    };

    const unauth = await reqJson(`${h.baseUrl}/api/stage46/agents`);
    assert.equal(unauth.status, 401);

    const agents = await reqJson(`${h.baseUrl}/api/stage46/agents`, { cookie });
    assert.equal(agents.status, 500);
    assert.equal(agents.data.code, 'STAGE46_AGENTS_FAILED');
    assert.equal(typeof agents.data.error, 'string');

    const sandbox = await reqJson(`${h.baseUrl}/api/stage46/sandbox`, { cookie });
    assert.equal(sandbox.status, 500);
    assert.equal(sandbox.data.code, 'STAGE46_SANDBOX_FAILED');
    assert.equal(typeof sandbox.data.error, 'string');
  });

  it('does not expose internal error text or secret-like material to the owner client', async () => {
    const h = await startHarness();
    cleanups.push(h.close);
    const cookie = await setupOwner(h.baseUrl);
    h.bundle.delegationEngine.getOverview = async () => {
      throw new Error('TEJAURA_SECRETS_MASTER_KEY=should-never-leak');
    };
    h.bundle.delegationEngine.processQueue = async () => {
      throw new Error('TEJAURA_AIRLLM_WORKER_TOKEN=should-never-leak');
    };

    const overview = await reqJson(`${h.baseUrl}/api/stage46/overview`, { cookie });
    assert.equal(overview.status, 500);
    assert.equal(overview.data.code, 'STAGE46_OVERVIEW_FAILED');
    assert.ok(!JSON.stringify(overview.data).includes('should-never-leak'));

    const queue = await reqJson(`${h.baseUrl}/api/stage46/queue/process`, {
      method: 'POST',
      cookie,
      body: JSON.stringify({ limit: 1 }),
    });
    assert.equal(queue.status, 500);
    assert.equal(queue.data.code, 'DELEGATION_QUEUE_PROCESS_FAILED');
    assert.ok(!JSON.stringify(queue.data).includes('should-never-leak'));
  });

  it('converts an unexpected synchronous route exception into a bounded JSON error', async () => {
    const h = await startHarness();
    cleanups.push(h.close);
    const cookie = await setupOwner(h.baseUrl);
    h.bundle.delegationEngine.createObjective = () => {
      throw new Error('TEJAURA_SECRETS_MASTER_KEY=should-never-leak');
    };

    const created = await reqJson(`${h.baseUrl}/api/stage46/projects`, {
      method: 'POST',
      cookie,
      body: JSON.stringify({
        name: 'Thrown route error',
        objective: 'This request must not expose an internal stack trace.',
      }),
    });
    assert.equal(created.status, 500);
    assert.equal(created.data.code, 'INTERNAL_CONTROL_PLANE_ERROR');
    assert.ok(!JSON.stringify(created.data).includes('should-never-leak'));
  });
});
