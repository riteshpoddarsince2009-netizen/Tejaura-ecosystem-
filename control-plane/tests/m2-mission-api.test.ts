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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m2-api-'));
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
    masterKeyMaterial: 'synthetic-m2-control-plane-master-key-32',
    securityConfig,
    environment: 'development',
    clock: () => new Date('2026-11-22T08:00:00.000Z'),
    missionRuntimeIntervalMs: 60_000,
  });
  const server = http.createServer(bundle.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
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

async function login(baseUrl: string): Promise<string> {
  const setup = await fetch(`${baseUrl}/api/auth/setup`, {
    method: 'POST',
    headers: headers(undefined, true),
    body: JSON.stringify({
      owner_id: 'owner_m2_api',
      username: 'owner_m2_api',
      email: 'owner_m2_api@example.com',
      password: OWNER_PASS,
    }),
  });
  assert.equal(setup.status, 201);
  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: headers(undefined, true),
    body: JSON.stringify({ identifier: 'owner_m2_api', password: OWNER_PASS }),
  });
  assert.equal(loginResponse.status, 200);
  return (loginResponse.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
}

describe('M2 — mission, context, provider and runtime HTTP APIs', () => {
  const cleanups: Array<() => Promise<void>> = [];
  after(async () => {
    while (cleanups.length > 0) await cleanups.pop()!();
  });

  it('compiles, starts and completes a mission through owner APIs, then exposes events and metrics', async () => {
    const harness = await startHarness();
    cleanups.push(harness.close);
    const cookie = await login(harness.baseUrl);

    const unauthorized = await fetch(`${harness.baseUrl}/api/missions/compile`, {
      method: 'POST',
      headers: headers(undefined, true),
      body: JSON.stringify({ instruction: 'Research the local AI market and produce a brief' }),
    });
    assert.equal(unauthorized.status, 401);

    const compileBody = {
      instruction:
        'Research the local AI market and produce an evidence brief with market metrics',
      idempotency_key: 'm2-api-mission-1',
    };
    const compiled = await fetch(`${harness.baseUrl}/api/missions/compile`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify(compileBody),
    });
    assert.equal(compiled.status, 201);
    const compiledJson = (await compiled.json()) as {
      mission: { mission_id: string; version: number; status: string };
      steps: Array<{ key: string; selected_tools: string[] }>;
      plan: { parallel_groups: string[][]; selected_tools: string[] };
    };
    assert.equal(compiledJson.mission.status, 'compiled');
    assert.deepEqual(
      compiledJson.steps.map((step) => step.key),
      ['research', 'analytics', 'qa'],
    );
    assert.ok(compiledJson.plan.selected_tools.includes('research_source_reader'));
    assert.equal(compiledJson.plan.parallel_groups[0].includes('research'), true);

    const replay = await fetch(`${harness.baseUrl}/api/missions/compile`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify(compileBody),
    });
    assert.equal(replay.status, 200);
    const replayJson = (await replay.json()) as { duplicate: boolean };
    assert.equal(replayJson.duplicate, true);

    const started = await fetch(
      `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}/start`,
      {
        method: 'POST',
        headers: headers(cookie, true),
        body: JSON.stringify({ expected_version: compiledJson.mission.version }),
      },
    );
    assert.equal(started.status, 202);

    type MissionDetailResponse = {
      mission: { status: string; result: Record<string, unknown> | null };
      steps: Array<{ key: string; status: string }>;
      events: Array<{ event_type: string }>;
      checkpoints: unknown[];
      progress: { percent_complete: number };
      final_report: Record<string, unknown> | null;
    };
    let detailJson: MissionDetailResponse | null = null;
    for (let tick = 0; tick < 8; tick += 1) {
      const tickResponse = await fetch(`${harness.baseUrl}/api/runtime/tick`, {
        method: 'POST',
        headers: headers(cookie, true),
        body: '{}',
      });
      assert.equal(tickResponse.status, 200);
      const detail = await fetch(
        `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}`,
        { headers: headers(cookie) },
      );
      assert.equal(detail.status, 200);
      detailJson = (await detail.json()) as MissionDetailResponse;
      if (detailJson && ['completed', 'failed'].includes(detailJson.mission.status)) break;
    }
    assert.ok(detailJson);
    assert.equal(detailJson!.mission.status, 'completed');
    assert.equal(detailJson!.progress.percent_complete, 100);
    assert.equal(detailJson!.steps.every((step) => step.status === 'succeeded'), true);
    assert.ok(detailJson!.final_report);
    assert.ok(detailJson!.events.some((event) => event.event_type === 'mission.started'));
    assert.ok(detailJson!.events.some((event) => event.event_type === 'mission.completed'));
    assert.ok(detailJson!.checkpoints.length > 0);

    const events = await fetch(
      `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}/events`,
      { headers: headers(cookie) },
    );
    assert.equal(events.status, 200);
    const eventsJson = (await events.json()) as { events: unknown[] };
    assert.ok(eventsJson.events.length > 0);

    const metrics = await fetch(`${harness.baseUrl}/api/missions/metrics`, {
      headers: headers(cookie),
    });
    assert.equal(metrics.status, 200);
    const metricsJson = (await metrics.json()) as {
      metrics: { completed_missions: number };
    };
    assert.equal(metricsJson.metrics.completed_missions, 1);
  });

  it('streams persisted mission events without fabricating progress', async () => {
    const harness = await startHarness();
    cleanups.push(harness.close);
    const cookie = await login(harness.baseUrl);

    const compiled = await fetch(`${harness.baseUrl}/api/missions/compile`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        instruction:
          'Research the local AI market and produce an evidence brief with market metrics',
        idempotency_key: 'm2-api-stream-1',
      }),
    });
    assert.equal(compiled.status, 201);
    const compiledJson = (await compiled.json()) as {
      mission: { mission_id: string; version: number };
    };
    const started = await fetch(
      `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}/start`,
      {
        method: 'POST',
        headers: headers(cookie, true),
        body: JSON.stringify({ expected_version: compiledJson.mission.version }),
      },
    );
    assert.equal(started.status, 202);

    const tick = await fetch(`${harness.baseUrl}/api/runtime/tick`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: '{}',
    });
    assert.equal(tick.status, 200);

    const controller = new AbortController();
    const streamResponse = await fetch(
      `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}/events/stream`,
      { headers: headers(cookie), signal: controller.signal },
    );
    assert.equal(streamResponse.status, 200);
    assert.match(
      streamResponse.headers.get('content-type') ?? '',
      /text\/event-stream/,
    );
    const reader = streamResponse.body!.getReader();
    const decoder = new TextDecoder();
    let text = '';
    const deadline = Date.now() + 5_000;
    while (
      Date.now() < deadline &&
      (!text.includes('event: mission.snapshot') || !text.includes('event: mission_event'))
    ) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    controller.abort();
    try {
      await reader.cancel();
    } catch {
      // The abort intentionally closes the stream.
    }
    assert.match(text, /event: mission.snapshot/);
    assert.match(text, /event: mission_event/);
    assert.ok(text.includes(compiledJson.mission.mission_id));
    assert.ok(text.includes('"progress"'));
    assert.ok(text.includes('"total_steps"'));
  });

  it('isolates context by project and rejects secret-like context writes', async () => {
    const harness = await startHarness();
    cleanups.push(harness.close);
    const cookie = await login(harness.baseUrl);

    const writeA = await fetch(`${harness.baseUrl}/api/context`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        scope: 'project',
        project_id: 'proj_a',
        title: 'Project A launch positioning',
        content: 'Project A targets local-first small businesses with governed automation.',
        tags: ['launch', 'positioning'],
      }),
    });
    assert.equal(writeA.status, 201);
    const writeB = await fetch(`${harness.baseUrl}/api/context`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        scope: 'project',
        project_id: 'proj_b',
        title: 'Project B launch positioning',
        content: 'Project B targets enterprise buyers with a different plan.',
        tags: ['launch', 'positioning'],
      }),
    });
    assert.equal(writeB.status, 201);

    const retrieved = await fetch(
      `${harness.baseUrl}/api/context/retrieve?q=launch%20positioning&project_id=proj_a`,
      { headers: headers(cookie) },
    );
    assert.equal(retrieved.status, 200);
    const retrievedJson = (await retrieved.json()) as {
      selection: { entries: Array<{ project_id: string | null }> };
    };
    assert.ok(retrievedJson.selection.entries.some((entry) => entry.project_id === 'proj_a'));
    assert.equal(
      retrievedJson.selection.entries.some((entry) => entry.project_id === 'proj_b'),
      false,
    );

    const secret = await fetch(`${harness.baseUrl}/api/context`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        scope: 'project',
        project_id: 'proj_a',
        title: 'Credential note',
        content: 'api_key = sk-live-1234567890abcdef',
      }),
    });
    assert.equal(secret.status, 400);
    const secretJson = (await secret.json()) as { code: string };
    assert.equal(secretJson.code, 'CONTEXT_SECRET_FORBIDDEN');
  });

  it('exposes tools and providers, blocks paid API hosts, and controls the runtime', async () => {
    const harness = await startHarness();
    cleanups.push(harness.close);
    const cookie = await login(harness.baseUrl);

    const tools = await fetch(`${harness.baseUrl}/api/tools`, {
      headers: headers(cookie),
    });
    assert.equal(tools.status, 200);
    const toolsJson = (await tools.json()) as {
      tools: Array<{ id: string }>;
      verification: Array<{ available: boolean }>;
    };
    assert.ok(toolsJson.tools.length > 10);
    assert.equal(toolsJson.verification.every((item) => item.available), true);

    const providers = await fetch(`${harness.baseUrl}/api/providers`, {
      headers: headers(cookie),
    });
    assert.equal(providers.status, 200);
    const providersJson = (await providers.json()) as {
      providers: Array<{ provider_id: string }>;
    };
    assert.ok(providersJson.providers.some((item) => item.provider_id === 'local_registry'));

    const blocked = await fetch(`${harness.baseUrl}/api/providers`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        provider_type: 'openai_compatible',
        name: 'Paid API',
        base_url: 'https://api.openai.com/v1',
        model_ids: ['gpt'],
      }),
    });
    assert.equal(blocked.status, 400);
    const blockedJson = (await blocked.json()) as { code: string };
    assert.equal(blockedJson.code, 'PAID_THIRD_PARTY_API_FORBIDDEN');

    const pause = await fetch(`${harness.baseUrl}/api/runtime/pause`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({ reason: 'API emergency pause test' }),
    });
    assert.equal(pause.status, 200);
    const pausedJson = (await pause.json()) as { runtime: { paused: boolean } };
    assert.equal(pausedJson.runtime.paused, true);

    const tick = await fetch(`${harness.baseUrl}/api/runtime/tick`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: '{}',
    });
    assert.equal(tick.status, 200);
    const tickJson = (await tick.json()) as { report: { paused: boolean; processed_tasks: number } };
    assert.equal(tickJson.report.paused, true);
    assert.equal(tickJson.report.processed_tasks, 0);

    const resume = await fetch(`${harness.baseUrl}/api/runtime/resume`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: '{}',
    });
    assert.equal(resume.status, 200);
    const resumedJson = (await resume.json()) as { runtime: { paused: boolean } };
    assert.equal(resumedJson.runtime.paused, false);
  });

  it('persists and toggles recurring mission schedules through the API', async () => {
    const harness = await startHarness();
    cleanups.push(harness.close);
    const cookie = await login(harness.baseUrl);

    const compiled = await fetch(`${harness.baseUrl}/api/missions/compile`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        instruction:
          'Every day monitor the website uptime and produce an operations report',
        idempotency_key: 'm2-api-recurring-1',
      }),
    });
    assert.equal(compiled.status, 201);
    const compiledJson = (await compiled.json()) as {
      schedule: { schedule_id: string; interval_seconds: number; enabled: boolean } | null;
    };
    assert.ok(compiledJson.schedule);
    assert.equal(compiledJson.schedule?.interval_seconds, 86400);

    const schedules = await fetch(`${harness.baseUrl}/api/missions/schedules`, {
      headers: headers(cookie),
    });
    assert.equal(schedules.status, 200);
    const schedulesJson = (await schedules.json()) as {
      schedules: Array<{ schedule_id: string; enabled: boolean }>;
    };
    assert.ok(
      schedulesJson.schedules.some(
        (schedule) => schedule.schedule_id === compiledJson.schedule!.schedule_id,
      ),
    );

    const toggle = await fetch(
      `${harness.baseUrl}/api/missions/schedules/${compiledJson.schedule!.schedule_id}/toggle`,
      {
        method: 'POST',
        headers: headers(cookie, true),
        body: JSON.stringify({ enabled: false }),
      },
    );
    assert.equal(toggle.status, 200);
    const toggleJson = (await toggle.json()) as { enabled?: boolean };
    assert.equal(toggleJson.enabled, false);
  });
});
