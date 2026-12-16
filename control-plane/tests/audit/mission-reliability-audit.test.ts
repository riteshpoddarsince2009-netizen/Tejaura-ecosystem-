import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import systemConfig from '../../../core/configuration/system.json' with { type: 'json' };
import securityConfigDefault from '../../../core/security/security-config.example.json' with { type: 'json' };
import type { SecurityConfig } from '../../../core/security/index.ts';
import { ApprovalService } from '../../../core/approvals/index.ts';
import { AuditLogger, InMemoryAuditStorage } from '../../../core/audit/index.ts';
import {
  AgentSandboxExecutor,
  DelegationEngine,
  SqliteDelegationStore,
  ToolSelector,
  type DelegationSandboxExecutor,
  type DelegationTaskRecord,
} from '../../../agents/index.ts';
import {
  AgentExecutionEngine,
  ContainerSandboxAdapter,
} from '../../../execution/index.ts';
import { SqliteOrchestrationStore } from '../../db/index.ts';
import { ContextService } from '../../context/index.ts';
import {
  CeoOrchestrator,
  MissionCompiler,
  MissionRuntime,
  SqliteMissionStore,
} from '../../missions/index.ts';
import { createControlPlaneApp } from '../../server/create-control-plane-app.ts';

const OWNER_ID = 'owner_audit';
const OWNER_PASS = 'TejauraAuditPass!987654';
const cleanups: Array<() => void> = [];

function makeHarness(
  options: {
    projects?: Array<{
      project_id: string;
      name: string;
      description: string;
      workspace_path?: string;
      project_type?: string;
      environment?: string;
    }>;
    sandboxExecutor?: DelegationSandboxExecutor;
  } = {},
) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-audit-'));
  const now = new Date('2026-11-22T08:00:00.000Z');
  const clock = () => now;
  let seq = 0;
  const auditStorage = new InMemoryAuditStorage();
  const auditLogger = new AuditLogger({
    storage: auditStorage,
    clock,
    idGenerator: () => `evt_audit_${++seq}`,
  });
  const approvals = new ApprovalService({
    designatedOwnerId: OWNER_ID,
    auditLogger,
    clock,
    idGenerator: () => `apr_audit_${++seq}`,
  });
  const delegationDbPath = path.join(dir, 'delegation.db');
  const delegationStore = new SqliteDelegationStore({ dbPath: delegationDbPath });
  const delegationEngine = new DelegationEngine({
    store: delegationStore,
    approvals,
    auditLogger,
    systemConfig,
    clock,
    maxConcurrentTasks: 4,
    sandboxExecutor: options.sandboxExecutor,
  });
  const missionStore = new SqliteMissionStore({ dbPath: path.join(dir, 'mission.db') });
  const contextService = new ContextService({ store: missionStore, clock, auditLogger });
  const toolSelector = new ToolSelector();
  const compiler = new MissionCompiler({
    store: missionStore,
    contextService,
    toolSelector,
    clock,
    auditLogger,
    listProjects: () => options.projects ?? [],
  });
  const ceo = new CeoOrchestrator({
    store: missionStore,
    delegationEngine,
    compiler,
    auditLogger,
    clock,
  });
  const runtime = new MissionRuntime({
    delegationEngine,
    ceoOrchestrator: ceo,
    ownerId: () => OWNER_ID,
    auditLogger,
    clock,
    maxTasksPerTick: 20,
  });
  const actor = {
    id: OWNER_ID,
    type: 'owner' as const,
    trusted_autonomy_level: 'L4' as const,
    trusted_authenticated: true,
  };
  cleanups.push(() => {
    try {
      missionStore.close();
    } catch {
      // Already closed by a crash simulation.
    }
    try {
      delegationStore.close();
    } catch {
      // Already closed by a crash simulation.
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return {
    dir,
    delegationDbPath,
    clock,
    approvals,
    auditStorage,
    auditLogger,
    delegationStore,
    delegationEngine,
    missionStore,
    contextService,
    toolSelector,
    compiler,
    ceo,
    runtime,
    actor,
    compileCtx: { actor, correlation_id: 'corr_audit_compile' },
  };
}

async function waitFor<T>(
  probe: () => T | null | undefined | false,
  timeoutMs = 5_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = probe();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error('Timed out waiting for condition.');
}

function websiteProject(workspacePath: string) {
  return {
    project_id: 'proj_audit_website',
    name: 'Audit Website',
    description: 'A managed marketing website with a landing page.',
    workspace_path: workspacePath,
    project_type: 'web_app',
    environment: 'sandbox',
  };
}

async function findDockerCommand(): Promise<string[] | null> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-audit-docker-'));
  try {
    for (const command of [['docker'], ['sudo', '-n', 'docker']]) {
      const adapter = new ContainerSandboxAdapter({
        dockerCommand: command,
        sandboxRoot: root,
      });
      const capabilities = await adapter.getCapabilities();
      if (capabilities.available) return command;
    }
    return null;
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function docker(args: string[], dockerCommand: string[]): string {
  if (dockerCommand[0] === 'sudo') {
    return execFileSync('sudo', ['-n', 'docker', ...args], { encoding: 'utf8' });
  }
  return execFileSync('docker', args, { encoding: 'utf8' });
}

const dockerCommand = await findDockerCommand();

function makeWebsiteSandbox(dir: string): {
  executor: AgentSandboxExecutor;
  execStore: SqliteOrchestrationStore;
} {
  const execStore = new SqliteOrchestrationStore({
    dbPath: path.join(dir, 'execution.db'),
  });
  const auditLogger = new AuditLogger({
    storage: new InMemoryAuditStorage(),
    clock: () => new Date('2026-11-22T08:00:00.000Z'),
  });
  const approvals = new ApprovalService({
    designatedOwnerId: OWNER_ID,
    auditLogger,
    clock: () => new Date('2026-11-22T08:00:00.000Z'),
  });
  const container = new ContainerSandboxAdapter({
    dockerCommand: dockerCommand!,
    sandboxRoot: path.join(dir, 'sandbox'),
    image: 'node:22-alpine',
  });
  const executionEngine = new AgentExecutionEngine({
    store: execStore,
    approvals,
    auditLogger,
    systemConfig,
    policyConfig: {
      workspaceRoot: process.cwd(),
      allowedRelativePaths: ['sandbox'],
      defaultNetworkMode: 'none',
      defaultBrowserMode: 'disabled',
    },
    adapters: [container],
    defaultSandboxProvider: 'isolated_container_v1',
  });
  cleanups.push(() => execStore.close());
  return {
    executor: new AgentSandboxExecutor({
      executionEngine,
      providerId: 'isolated_container_v1',
      allowSimulatedProvider: false,
    }),
    execStore,
  };
}

async function startApiHarness() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-audit-api-'));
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
    masterKeyMaterial: 'synthetic-audit-control-plane-master-key-32',
    securityConfig,
    environment: 'development',
    clock: () => new Date('2026-11-22T08:00:00.000Z'),
    missionRuntimeIntervalMs: 60_000,
  });
  const server = http.createServer(bundle.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to bind audit server');
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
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
      owner_id: 'owner_audit_api',
      username: 'owner_audit_api',
      email: 'owner_audit_api@example.com',
      password: OWNER_PASS,
    }),
  });
  assert.equal(setup.status, 201);
  const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: headers(undefined, true),
    body: JSON.stringify({ identifier: 'owner_audit_api', password: OWNER_PASS }),
  });
  assert.equal(loginResponse.status, 200);
  return (loginResponse.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
}

after(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

describe('TEJAURA mission engine reliability audit', () => {
  it('deduplicates missions only when an idempotency key is supplied', () => {
    const h = makeHarness();
    const instruction =
      'Research the local AI market and produce an evidence brief with market metrics';
    const first = h.compiler.compile(
      { instruction, idempotency_key: 'audit-idem-1' },
      h.compileCtx,
    );
    const replay = h.compiler.compile(
      { instruction, idempotency_key: 'audit-idem-1' },
      h.compileCtx,
    );
    assert.equal(first.ok, true);
    assert.equal(replay.ok, true);
    if (!first.ok || !replay.ok) return;
    assert.equal(replay.duplicate, true);
    assert.equal(replay.mission.mission_id, first.mission.mission_id);

    const noKeyA = h.compiler.compile({ instruction }, h.compileCtx);
    const noKeyB = h.compiler.compile({ instruction }, h.compileCtx);
    assert.equal(noKeyA.ok, true);
    assert.equal(noKeyB.ok, true);
    if (!noKeyA.ok || !noKeyB.ok) return;
    assert.notEqual(noKeyA.mission.mission_id, noKeyB.mission.mission_id);
    assert.equal(
      h.missionStore.listMissions({ ownerId: OWNER_ID, limit: 20 }).length,
      3,
    );
  });

  it('returns the same root task when start is replayed for a running mission', () => {
    const h = makeHarness();
    const compiled = h.compiler.compile(
      {
        instruction:
          'Research the local AI market and produce an evidence brief with market metrics',
        idempotency_key: 'audit-start-1',
      },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;
    const first = h.ceo.startMission(compiled.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_audit_start_1',
    });
    const replay = h.ceo.startMission(compiled.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_audit_start_2',
    });
    assert.equal(first.ok, true);
    assert.equal(replay.ok, true);
    if (!first.ok || !replay.ok) return;
    assert.equal(replay.data.root_task_id, first.data.root_task_id);
    assert.equal(replay.data.delegation_project_id, first.data.delegation_project_id);
  });

  it('requeues an interrupted task on restart and executes it a second time', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-audit-restart-'));
    cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
    let calls = 0;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const executor: DelegationSandboxExecutor = {
      async runEngineeringTask() {
        calls += 1;
        if (calls === 1) await gate;
        return {
          ok: true,
          result: {
            simulated: false,
            test_evidence: {
              executed: true,
              exit_code: 0,
              output: '# tests 1\n# pass 1\n# fail 0\n',
            },
            changed_files: [],
          },
        };
      },
    };
    const h = makeHarness({
      projects: [websiteProject(dir)],
      sandboxExecutor: executor,
    });
    const compiled = h.compiler.compile(
      {
        instruction:
          'Improve the website landing page accessibility and run the existing tests',
        project_id: 'proj_audit_website',
        workspace_files: [
          {
            path: 'test/audit.test.js',
            content:
              "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('audit', () => assert.equal(2 + 2, 4));\n",
          },
        ],
        test_command: 'node --test',
      },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;
    const started = h.ceo.startMission(compiled.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_audit_restart_start',
    });
    assert.equal(started.ok, true);
    if (!started.ok) return;

    const running = h.delegationEngine.processQueue(10).catch(() => undefined);
    const engineering = await waitFor(() => {
      const tasks = h.delegationEngine.listTasks({
        projectId: started.data.delegation_project_id,
        limit: 50,
      });
      return tasks.find((task) => task.agent_id === 'engineering' && task.status === 'RUNNING');
    });
    assert.equal(calls, 1);

    h.delegationStore.close();

    const store2 = new SqliteDelegationStore({ dbPath: h.delegationDbPath });
    const engine2 = new DelegationEngine({
      store: store2,
      approvals: h.approvals,
      auditLogger: h.auditLogger,
      systemConfig,
      clock: h.clock,
      maxConcurrentTasks: 4,
      sandboxExecutor: executor,
    });
    const recovery = engine2.recoverOnStartup();
    assert.equal(recovery.requeued.includes(engineering.task_id), true);
    assert.equal(store2.getTask(engineering.task_id)?.status, 'QUEUED');
    assert.equal(store2.getTask(engineering.task_id)?.retry_count, 1);

    release();
    await running;

    await engine2.processQueue(10);
    assert.equal(calls, 2);
    assert.equal(store2.getTask(engineering.task_id)?.status, 'COMPLETED');
    store2.close();
  });

  it('retries a failing task immediately without backoff', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-audit-retry-'));
    cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
    let calls = 0;
    const executor: DelegationSandboxExecutor = {
      async runEngineeringTask() {
        calls += 1;
        return {
          ok: false,
          error: {
            code: 'SANDBOX_TEST_FAILED',
            message: 'forced audit failure',
            retryable: true,
          },
        };
      },
    };
    const h = makeHarness({
      projects: [websiteProject(dir)],
      sandboxExecutor: executor,
    });
    const compiled = h.compiler.compile(
      {
        instruction:
          'Improve the website landing page accessibility and run the existing tests',
        project_id: 'proj_audit_website',
        workspace_files: [
          {
            path: 'test/audit.test.js',
            content:
              "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('audit', () => assert.equal(2 + 2, 4));\n",
          },
        ],
        test_command: 'node --test',
      },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;
    const started = h.ceo.startMission(compiled.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_audit_retry_start',
    });
    assert.equal(started.ok, true);
    if (!started.ok) return;
    const before = Date.now();
    await h.delegationEngine.processQueue(10);
    const elapsed = Date.now() - before;
    const engineering = h.delegationEngine
      .listTasks({ projectId: started.data.delegation_project_id, limit: 50 })
      .find((task) => task.agent_id === 'engineering');
    assert.ok(engineering);
    assert.equal(calls, 2);
    assert.equal(engineering.retry_count, 1);
    assert.equal(engineering.status, 'FAILED');
    assert.ok(elapsed < 2_000);
  });

  it('runs two missions concurrently without crossing project tasks', async () => {
    const h = makeHarness();
    const first = h.compiler.compile(
      {
        instruction:
          'Research the local AI market and produce an evidence brief with market metrics',
        idempotency_key: 'audit-concurrent-1',
      },
      h.compileCtx,
    );
    const second = h.compiler.compile(
      {
        instruction:
          'Research the local renewable energy market and produce an evidence brief with market metrics',
        idempotency_key: 'audit-concurrent-2',
      },
      h.compileCtx,
    );
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    if (!first.ok || !second.ok) return;
    const firstStart = h.ceo.startMission(first.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_audit_concurrent_1',
    });
    const secondStart = h.ceo.startMission(second.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_audit_concurrent_2',
    });
    assert.equal(firstStart.ok, true);
    assert.equal(secondStart.ok, true);
    if (!firstStart.ok || !secondStart.ok) return;
    await h.delegationEngine.processQueue(20);
    await h.runtime.tick();

    const firstTasks = h.delegationEngine.listTasks({
      projectId: firstStart.data.delegation_project_id,
      limit: 50,
    });
    const secondTasks = h.delegationEngine.listTasks({
      projectId: secondStart.data.delegation_project_id,
      limit: 50,
    });
    assert.ok(firstTasks.length > 0);
    assert.ok(secondTasks.length > 0);
    assert.equal(firstTasks.every((task) => task.project_id === firstStart.data.delegation_project_id), true);
    assert.equal(secondTasks.every((task) => task.project_id === secondStart.data.delegation_project_id), true);
    assert.equal(
      firstTasks.some((task) => secondTasks.some((other) => other.task_id === task.task_id)),
      false,
    );
    const firstDetail = h.ceo.getMissionDetail(first.mission.mission_id, OWNER_ID);
    const secondDetail = h.ceo.getMissionDetail(second.mission.mission_id, OWNER_ID);
    assert.equal(firstDetail.ok, true);
    assert.equal(secondDetail.ok, true);
    if (firstDetail.ok && secondDetail.ok) {
      assert.equal(firstDetail.data.mission.status, 'completed');
      assert.equal(secondDetail.data.mission.status, 'completed');
    }
  });

  it('keeps the configured concurrency limit for concurrent in-process queue workers', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const executor: DelegationSandboxExecutor = {
      async runEngineeringTask() {
        calls += 1;
        await gate;
        return {
          ok: true,
          result: {
            simulated: false,
            test_evidence: { executed: true, exit_code: 0, output: '# tests 1\n# pass 1\n' },
            changed_files: [],
          },
        };
      },
    };
    const h = makeHarness({ sandboxExecutor: executor });
    const nowIso = h.clock().toISOString();
    const project = h.delegationStore.createProject({
      project_id: 'dproj_audit_limit',
      name: 'Concurrency limit probe',
      objective: 'Probe queue concurrency limits with blocked engineering tasks.',
      context: {},
      allowed_agent_ids: ['engineering'],
      owner_id: OWNER_ID,
      created_at: nowIso,
      updated_at: nowIso,
    });
    for (let index = 0; index < 8; index += 1) {
      const taskId = `dtask_audit_limit_${index}`;
      const task: DelegationTaskRecord = {
        task_id: taskId,
        project_id: project.project_id,
        parent_task_id: null,
        root_task_id: taskId,
        agent_id: 'engineering',
        department: 'engineering',
        status: 'QUEUED',
        action: 'agent:write_code',
        resource_id: `project:${project.project_id}`,
        environment: 'sandbox',
        title: `Concurrency probe ${index}`,
        description: 'Probe the queue concurrency limit.',
        input: { files: [], test_command: 'node --test' },
        output: null,
        error: null,
        risk_level: 'medium',
        approval_id: null,
        approval_required: false,
        depth: 0,
        max_depth: 2,
        retry_count: 0,
        max_retries: 0,
        timeout_ms: 10_000,
        priority: 50,
        deadline_at: null,
        idempotency_key: null,
        dependencies: [],
        child_task_ids: [],
        correlation_id: 'corr_audit_limit',
        cancellation_requested: false,
        started_at: null,
        finished_at: null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      h.delegationStore.createTask({
        task,
        event: {
          event_id: `evt_${taskId}_created`,
          task_id: taskId,
          event_type: 'task.created',
          from_status: null,
          to_status: 'QUEUED',
          actor_id: 'system:audit',
          message: 'Queued for concurrency probe.',
          metadata: {},
          created_at: nowIso,
        },
      });
    }

    const first = h.delegationEngine.processQueue(10);
    const second = h.delegationEngine.processQueue(10);
    const active = await waitFor(() => {
      const count = h.delegationStore.countActiveTasks();
      return count >= 4 ? count : null;
    });
    assert.equal(active, 4);
    assert.equal(calls, 4);
    release();
    await Promise.all([first, second]);
    assert.equal(calls, 8);
    assert.equal(
      h.delegationEngine
        .listTasks({ projectId: project.project_id, limit: 20 })
        .every((task) => task.status === 'COMPLETED'),
      true,
    );
  });

  it('cancels a mission while the planning task is still queued', () => {
    const h = makeHarness();
    const compiled = h.compiler.compile(
      {
        instruction:
          'Research the local AI market and produce an evidence brief with market metrics',
        idempotency_key: 'audit-cancel-queued-1',
      },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;
    const started = h.ceo.startMission(compiled.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_audit_cancel_queued_start',
    });
    assert.equal(started.ok, true);
    if (!started.ok) return;
    const cancelled = h.ceo.cancelMission(
      compiled.mission.mission_id,
      h.actor,
      'corr_audit_cancel_queued',
      'Audit queued cancellation.',
    );
    assert.equal(cancelled.ok, true);
    if (cancelled.ok) {
      assert.equal(cancelled.data.mission.status, 'cancelled');
      assert.equal(cancelled.data.steps.every((step) => step.status === 'cancelled'), true);
    }
    const tasks = h.delegationEngine.listTasks({
      projectId: started.data.delegation_project_id,
      limit: 50,
    });
    assert.equal(tasks.every((task) => task.status === 'CANCELLED'), true);
  });

  it(
    'mission cancellation does not stop the underlying sandbox job',
    { skip: dockerCommand ? false : 'Docker with node:22-alpine is unavailable.' },
    async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-audit-cancel-'));
      cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
      const sandbox = makeWebsiteSandbox(dir);
      const h = makeHarness({
        projects: [websiteProject(dir)],
        sandboxExecutor: sandbox.executor,
      });
      const compiled = h.compiler.compile(
        {
          instruction:
            'Improve the website landing page accessibility and run the existing tests',
          project_id: 'proj_audit_website',
          workspace_files: [
            {
              path: 'test/slow.test.js',
              content:
                "import test from 'node:test';\ntest('slow audit', async () => { await new Promise((resolve) => setTimeout(resolve, 6000)); });\n",
            },
          ],
          test_command: 'node --test',
        },
        h.compileCtx,
      );
      assert.equal(compiled.ok, true);
      if (!compiled.ok) return;
      const started = h.ceo.startMission(compiled.mission.mission_id, {
        actor: h.actor,
        correlation_id: 'corr_audit_cancel_start',
      });
      assert.equal(started.ok, true);
      if (!started.ok) return;

      const running = h.delegationEngine.processQueue(10).catch(() => undefined);
      const engineering = await waitFor(() => {
        const tasks = h.delegationEngine.listTasks({
          projectId: started.data.delegation_project_id,
          limit: 50,
        });
        return tasks.find((task) => task.agent_id === 'engineering' && task.status === 'RUNNING');
      }, 10_000);
      await waitFor(
        () => docker(['ps', '--filter', 'name=tejaura-sbx-', '--format', '{{.Names}}'], dockerCommand!).trim(),
        10_000,
      );

      const cancelled = h.ceo.cancelMission(
        compiled.mission.mission_id,
        h.actor,
        'corr_audit_cancel',
        'Audit cancellation test.',
      );
      assert.equal(cancelled.ok, true);
      if (cancelled.ok) assert.equal(cancelled.data.mission.status, 'cancelled');

      const tasksAtCancel = h.delegationEngine.listTasks({
        projectId: started.data.delegation_project_id,
        limit: 50,
      });
      const rootAtCancel = tasksAtCancel.find((task) => task.parent_task_id === null);
      assert.ok(rootAtCancel);
      assert.equal(rootAtCancel.status, 'COMPLETED');
      const directCancel = h.delegationEngine.cancelTask(
        rootAtCancel.task_id,
        { actor: h.actor, correlation_id: 'corr_audit_direct_cancel' },
        'Audit direct cancel probe.',
      );
      assert.equal(directCancel.ok, false);
      if (!directCancel.ok) assert.equal(directCancel.code, 'TASK_ALREADY_TERMINAL');
      const engineeringAtCancel = tasksAtCancel.find(
        (task) => task.task_id === engineering.task_id,
      );
      assert.ok(engineeringAtCancel);
      assert.notEqual(engineeringAtCancel.status, 'CANCELLED');

      const containersAfterCancel = docker(
        ['ps', '--filter', 'name=tejaura-sbx-', '--format', '{{.Names}}'],
        dockerCommand!,
      ).trim();
      assert.notEqual(containersAfterCancel, '');

      await running;
      const jobs = sandbox.execStore.listAgentExecutionJobs({ limit: 20 });
      assert.ok(jobs.length > 0);
      assert.ok(jobs.some((job) => job.status === 'completed'));
      const after = h.delegationEngine.listTasks({
        projectId: started.data.delegation_project_id,
        limit: 50,
      });
      assert.equal(after.find((task) => task.task_id === engineering.task_id)?.status, 'CANCELLED');
    },
  );

  it(
    'direct task cancellation does not stop the underlying sandbox job',
    { skip: dockerCommand ? false : 'Docker with node:22-alpine is unavailable.' },
    async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-audit-direct-cancel-'));
      cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
      const sandbox = makeWebsiteSandbox(dir);
      const h = makeHarness({
        projects: [websiteProject(dir)],
        sandboxExecutor: sandbox.executor,
      });
      const compiled = h.compiler.compile(
        {
          instruction:
            'Improve the website landing page accessibility and run the existing tests',
          project_id: 'proj_audit_website',
          workspace_files: [
            {
              path: 'test/slow.test.js',
              content:
                "import test from 'node:test';\ntest('slow audit', async () => { await new Promise((resolve) => setTimeout(resolve, 5000)); });\n",
            },
          ],
          test_command: 'node --test',
        },
        h.compileCtx,
      );
      assert.equal(compiled.ok, true);
      if (!compiled.ok) return;
      const started = h.ceo.startMission(compiled.mission.mission_id, {
        actor: h.actor,
        correlation_id: 'corr_audit_direct_cancel_start',
      });
      assert.equal(started.ok, true);
      if (!started.ok) return;
      const running = h.delegationEngine.processQueue(10).catch(() => undefined);
      const engineering = await waitFor(() => {
        const tasks = h.delegationEngine.listTasks({
          projectId: started.data.delegation_project_id,
          limit: 50,
        });
        return tasks.find((task) => task.agent_id === 'engineering' && task.status === 'RUNNING');
      }, 10_000);
      await waitFor(
        () => docker(['ps', '--filter', 'name=tejaura-sbx-', '--format', '{{.Names}}'], dockerCommand!).trim(),
        10_000,
      );

      const cancelled = h.delegationEngine.cancelTask(
        engineering.task_id,
        { actor: h.actor, correlation_id: 'corr_audit_direct_cancel' },
        'Audit direct cancellation test.',
      );
      assert.equal(cancelled.ok, true);
      assert.equal(h.delegationStore.getTask(engineering.task_id)?.status, 'CANCELLED');
      const containersAfterCancel = docker(
        ['ps', '--filter', 'name=tejaura-sbx-', '--format', '{{.Names}}'],
        dockerCommand!,
      ).trim();
      assert.notEqual(containersAfterCancel, '');

      await running;
      const jobs = sandbox.execStore.listAgentExecutionJobs({ limit: 20 });
      assert.ok(jobs.length > 0);
      assert.equal(jobs.some((job) => job.status === 'completed'), false);
    },
  );

  it('replays persisted SSE events after Last-Event-ID without losing ordering', async () => {
    const harness = await startApiHarness();
    cleanups.push(() => {
      void harness.close();
    });
    const cookie = await login(harness.baseUrl);
    const compiled = await fetch(`${harness.baseUrl}/api/missions/compile`, {
      method: 'POST',
      headers: headers(cookie, true),
      body: JSON.stringify({
        instruction:
          'Research the local AI market and produce an evidence brief with market metrics',
        idempotency_key: 'audit-sse-1',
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
    for (let tick = 0; tick < 8; tick += 1) {
      await fetch(`${harness.baseUrl}/api/runtime/tick`, {
        method: 'POST',
        headers: headers(cookie, true),
        body: '{}',
      });
      const detail = await fetch(
        `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}`,
        { headers: headers(cookie) },
      );
      const detailJson = (await detail.json()) as { mission: { status: string } };
      if (['completed', 'failed'].includes(detailJson.mission.status)) break;
    }
    const eventsResponse = await fetch(
      `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}/events`,
      { headers: headers(cookie) },
    );
    const eventsJson = (await eventsResponse.json()) as {
      events: Array<{ event_id: number }>;
    };
    assert.ok(eventsJson.events.length >= 3);
    const afterEventId = eventsJson.events[Math.floor(eventsJson.events.length / 2)].event_id;

    const controller = new AbortController();
    const stream = await fetch(
      `${harness.baseUrl}/api/missions/${compiledJson.mission.mission_id}/events/stream?after_event_id=${afterEventId}`,
      { headers: headers(cookie), signal: controller.signal },
    );
    assert.equal(stream.status, 200);
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    let text = '';
    const deadline = Date.now() + 5_000;
    while (Date.now() < deadline && !text.includes('event: mission.terminal')) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
    controller.abort();
    try {
      await reader.cancel();
    } catch {
      // Abort intentionally closes the stream.
    }
    assert.match(text, /event: mission.snapshot/);
    assert.match(text, /event: mission.terminal/);
    const ids = [...text.matchAll(/^id: (\d+)$/gm)].map((match) => Number(match[1]));
    assert.ok(ids.length > 0);
    assert.equal(ids.every((id) => id > afterEventId), true);
    assert.deepEqual(ids, [...ids].sort((a, b) => a - b));
  });
});
