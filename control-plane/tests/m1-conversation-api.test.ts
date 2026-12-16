import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import securityConfigDefault from '../../core/security/security-config.example.json' with { type: 'json' };
import type { SecurityConfig } from '../../core/security/index.ts';
import { createControlPlaneApp } from '../server/create-control-plane-app.ts';

const OWNER_PASS = 'TejauraOwnerPass!987654';

async function startHarness() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m1-api-'));
  const securityConfig: SecurityConfig = {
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
    masterKeyMaterial: 'synthetic-m1-control-plane-master-key-32',
    securityConfig,
    environment: 'development',
    clock: () => new Date('2026-11-22T08:00:00.000Z'),
  });
  const server = http.createServer(bundle.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to bind test server');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    bundle,
    close: async () => {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
      bundle.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
    },
  };
}

function headers(cookie?: string, csrf = false): Record<string, string> {
  const value: Record<string, string> = {};
  if (cookie) value.Cookie = cookie;
  if (csrf) {
    value['Content-Type'] = 'application/json';
    value['X-TEJAURA-CSRF'] = '1';
  }
  return value;
}

describe('M1 — conversation HTTP contract', () => {
  const cleanups: Array<() => Promise<void>> = [];
  after(async () => {
    while (cleanups.length > 0) await cleanups.pop()!();
  });

  it('requires idempotency keys, enforces If-Match, replays safely, and streams without starting work', async () => {
    const harness = await startHarness();
    cleanups.push(harness.close);

    const setup = await fetch(`${harness.baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: headers(undefined, true),
      body: JSON.stringify({
        owner_id: 'owner_m1',
        username: 'owner_m1',
        email: 'owner_m1@example.com',
        password: OWNER_PASS,
      }),
    });
    assert.equal(setup.status, 201);

    const login = await fetch(`${harness.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: headers(undefined, true),
      body: JSON.stringify({ identifier: 'owner_m1', password: OWNER_PASS }),
    });
    assert.equal(login.status, 200);
    const cookie = (login.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
    assert.ok(cookie.length > 0);

    const missingKey = await fetch(`${harness.baseUrl}/api/v1/conversations`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({ title: 'No key' }),
    });
    assert.equal(missingKey.status, 400);

    const createBody = JSON.stringify({ title: 'M1 HTTP conversation' });
    const created = await fetch(`${harness.baseUrl}/api/v1/conversations`, {
      method: 'POST',
      headers: { ...headers(cookie, true), 'Idempotency-Key': 'm1-create-key-0001' },
      body: createBody,
    });
    assert.equal(created.status, 201);
    const createdJson = (await created.json()) as {
      ok: true;
      conversation: { conversation_id: string; version: number; title: string };
    };
    const conversationId = createdJson.conversation.conversation_id;
    assert.equal(createdJson.conversation.version, 1);
    assert.match(created.headers.get('ETag') ?? '', /"conv_.*:1"/);

    const replay = await fetch(`${harness.baseUrl}/api/v1/conversations`, {
      method: 'POST',
      headers: { ...headers(cookie, true), 'Idempotency-Key': 'm1-create-key-0001' },
      body: createBody,
    });
    assert.equal(replay.status, 201);
    assert.equal(replay.headers.get('Idempotent-Replayed'), 'true');
    const replayJson = (await replay.json()) as { conversation: { conversation_id: string } };
    assert.equal(replayJson.conversation.conversation_id, conversationId);

    const noPrecondition = await fetch(
      `${harness.baseUrl}/api/v1/conversations/${conversationId}`,
      {
        method: 'PATCH',
        headers: headers(cookie, true),
        body: JSON.stringify({ title: 'Missing precondition' }),
      },
    );
    assert.equal(noPrecondition.status, 428);

    const stale = await fetch(
      `${harness.baseUrl}/api/v1/conversations/${conversationId}`,
      {
        method: 'PATCH',
        headers: { ...headers(cookie, true), 'If-Match': '"2"' },
        body: JSON.stringify({ title: 'Stale' }),
      },
    );
    assert.equal(stale.status, 409);

    const updated = await fetch(
      `${harness.baseUrl}/api/v1/conversations/${conversationId}`,
      {
        method: 'PATCH',
        headers: { ...headers(cookie, true), 'If-Match': '"1"' },
        body: JSON.stringify({ title: 'M1 HTTP conversation updated' }),
      },
    );
    assert.equal(updated.status, 200);
    const updatedJson = (await updated.json()) as {
      conversation: { version: number; title: string };
    };
    assert.equal(updatedJson.conversation.version, 2);
    assert.equal(updatedJson.conversation.title, 'M1 HTTP conversation updated');

    const appended = await fetch(
      `${harness.baseUrl}/api/v1/conversations/${conversationId}/messages`,
      {
        method: 'POST',
        headers: {
          ...headers(cookie, true),
          'Idempotency-Key': 'm1-message-key-0001',
        },
        body: JSON.stringify({
          content: 'Hello local model',
          client_message_id: 'client-http-1',
        }),
      },
    );
    assert.equal(appended.status, 202);
    const appendedJson = (await appended.json()) as {
      assistant_message: { message_id: string };
    };
    const assistantId = appendedJson.assistant_message.message_id;

    await new Promise((resolve) => setTimeout(resolve, 150));

    const stream = await fetch(
      `${harness.baseUrl}/api/v1/messages/${assistantId}/stream`,
      { headers: headers(cookie) },
    );
    assert.equal(stream.status, 200);
    assert.match(stream.headers.get('content-type') ?? '', /text\/event-stream/);
    const streamText = await stream.text();
    assert.match(streamText, /event: message\.error/);
    assert.match(streamText, /event: stream\.end/);

    const beforeDelete = await fetch(
      `${harness.baseUrl}/api/v1/conversations/${conversationId}`,
      { headers: headers(cookie) },
    );
    const beforeDeleteJson = (await beforeDelete.json()) as {
      conversation: { version: number };
    };
    const deleted = await fetch(
      `${harness.baseUrl}/api/v1/conversations/${conversationId}`,
      {
        method: 'DELETE',
        headers: {
          ...headers(cookie, true),
          'If-Match': `"${beforeDeleteJson.conversation.version}"`,
        },
      },
    );
    assert.equal(deleted.status, 200);

    const afterDelete = await fetch(
      `${harness.baseUrl}/api/v1/conversations/${conversationId}`,
      { headers: headers(cookie) },
    );
    assert.equal(afterDelete.status, 404);
  });

  it('increments managed resource versions and rejects stale If-Match updates', async () => {
    const harness = await startHarness();
    cleanups.push(harness.close);

    const setup = await fetch(`${harness.baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: headers(undefined, true),
      body: JSON.stringify({
        owner_id: 'owner_version',
        username: 'owner_version',
        email: 'owner_version@example.com',
        password: OWNER_PASS,
      }),
    });
    assert.equal(setup.status, 201);

    const login = await fetch(`${harness.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: headers(undefined, true),
      body: JSON.stringify({ identifier: 'owner_version', password: OWNER_PASS }),
    });
    assert.equal(login.status, 200);
    const cookie = (login.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';

    const projectCreate = await fetch(`${harness.baseUrl}/api/projects`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        name: 'Versioned Project',
        slug: 'versioned-project-m1',
        project_type: 'web_app',
        environment: 'sandbox',
      }),
    });
    assert.equal(projectCreate.status, 201);
    const projectJson = (await projectCreate.json()) as {
      project: { project_id: string; version: number };
    };
    const projectId = projectJson.project.project_id;
    assert.equal(projectJson.project.version, 1);

    const firstUpdate = await fetch(
      `${harness.baseUrl}/api/projects/${encodeURIComponent(projectId)}`,
      {
        method: 'PATCH',
        headers: { ...headers(cookie, true), 'If-Match': '"1"' },
        body: JSON.stringify({ name: 'Versioned Project Updated' }),
      },
    );
    assert.equal(firstUpdate.status, 200);
    const firstJson = (await firstUpdate.json()) as {
      project: { name: string; version: number };
    };
    assert.equal(firstJson.project.name, 'Versioned Project Updated');
    assert.equal(firstJson.project.version, 2);

    const staleUpdate = await fetch(
      `${harness.baseUrl}/api/projects/${encodeURIComponent(projectId)}`,
      {
        method: 'PATCH',
        headers: { ...headers(cookie, true), 'If-Match': '"1"' },
        body: JSON.stringify({ name: 'Stale Write' }),
      },
    );
    assert.equal(staleUpdate.status, 409);
    assert.equal(((await staleUpdate.json()) as { code: string }).code, 'VERSION_CONFLICT');

    const currentUpdate = await fetch(
      `${harness.baseUrl}/api/projects/${encodeURIComponent(projectId)}`,
      {
        method: 'PATCH',
        headers: { ...headers(cookie, true), 'If-Match': '"2"' },
        body: JSON.stringify({ name: 'Current Write' }),
      },
    );
    assert.equal(currentUpdate.status, 200);
    assert.equal(
      ((await currentUpdate.json()) as { project: { version: number } }).project.version,
      3,
    );

    const agentCreate = await fetch(`${harness.baseUrl}/api/agents`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        id: 'agent_version_m1',
        name: 'Versioned Agent',
        department: 'engineering',
        role: 'Version test agent',
        description: 'Exercises optimistic concurrency.',
        permitted_autonomy_level: 'L1',
      }),
    });
    assert.equal(agentCreate.status, 201);
    const agentJson = (await agentCreate.json()) as { agent: { version: number } };
    assert.equal(agentJson.agent.version, 1);

    const agentUpdate = await fetch(
      `${harness.baseUrl}/api/agents/agent_version_m1`,
      {
        method: 'PATCH',
        headers: { ...headers(cookie, true), 'If-Match': '"1"' },
        body: JSON.stringify({ description: 'Updated description.' }),
      },
    );
    assert.equal(agentUpdate.status, 200);
    assert.equal(
      ((await agentUpdate.json()) as { agent: { version: number } }).agent.version,
      2,
    );

    const agentStale = await fetch(
      `${harness.baseUrl}/api/agents/agent_version_m1`,
      {
        method: 'PATCH',
        headers: { ...headers(cookie, true), 'If-Match': '"1"' },
        body: JSON.stringify({ description: 'Stale description.' }),
      },
    );
    assert.equal(agentStale.status, 409);
  });
});
