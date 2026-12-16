import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import systemConfig from '../../core/configuration/system.json' with { type: 'json' };
import { ApprovalService } from '../../core/approvals/index.ts';
import { AuditLogger, InMemoryAuditStorage } from '../../core/audit/index.ts';
import {
  AgentSandboxExecutor,
  DelegationEngine,
  SqliteDelegationStore,
  ToolSelector,
  type DelegationSandboxExecutor,
} from '../../agents/index.ts';
import { AgentExecutionEngine, ContainerSandboxAdapter } from '../../execution/index.ts';
import { SqliteOrchestrationStore } from '../db/index.ts';
import { ContextService } from '../context/index.ts';
import {
  CeoOrchestrator,
  MissionCompiler,
  MissionRuntime,
  SqliteMissionStore,
} from '../missions/index.ts';

const OWNER_ID = 'owner_m2';
const cleanups: Array<() => void> = [];

function makeHarness(
  options: {
    startAt?: string;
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m2-'));
  cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
  let now = new Date(options.startAt ?? '2026-11-22T08:00:00.000Z');
  const clock = () => now;
  let seq = 0;
  const auditStorage = new InMemoryAuditStorage();
  const auditLogger = new AuditLogger({
    storage: auditStorage,
    clock,
    idGenerator: () => `evt_m2_${++seq}`,
  });
  const approvals = new ApprovalService({
    designatedOwnerId: OWNER_ID,
    auditLogger,
    clock,
    idGenerator: () => `apr_m2_${++seq}`,
  });
  const delegationStore = new SqliteDelegationStore({
    dbPath: path.join(dir, 'delegation.db'),
  });
  const delegationEngine = new DelegationEngine({
    store: delegationStore,
    approvals,
    auditLogger,
    systemConfig,
    clock,
    maxConcurrentTasks: 4,
    sandboxExecutor: options.sandboxExecutor,
  });
  const missionStore = new SqliteMissionStore({
    dbPath: path.join(dir, 'mission.db'),
  });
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
    missionStore.close();
    delegationStore.close();
  });
  return {
    dir,
    clock,
    approvals,
    auditStorage,
    delegationStore,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
    auditLogger,
    delegationEngine,
    missionStore,
    contextService,
    toolSelector,
    compiler,
    ceo,
    runtime,
    actor,
    compileCtx: { actor, correlation_id: 'corr_m2_compile' },
  };
}

after(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

async function findDockerCommand(): Promise<string[] | null> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m2-docker-'));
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

const dockerCommand = await findDockerCommand();

function makeWebsiteSandbox(dir: string): AgentSandboxExecutor {
  const execStore = new SqliteOrchestrationStore({
    dbPath: path.join(dir, 'exec.db'),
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
  return new AgentSandboxExecutor({
    executionEngine,
    providerId: 'isolated_container_v1',
    allowSimulatedProvider: false,
  });
}

describe('M2 — mission compiler, context, orchestration and autonomous runtime', () => {
  it('compiles a research mission with tools, dependencies, permissions, QA and idempotency', () => {
    const h = makeHarness();
    const instruction =
      'Research the local AI market and produce an evidence brief with market metrics';
    const outcome = h.compiler.compile(
      { instruction, idempotency_key: 'mission-key-1' },
      h.compileCtx,
    );
    assert.equal(outcome.ok, true);
    if (!outcome.ok) return;
    assert.equal(outcome.mission.status, 'compiled');
    assert.equal(outcome.mission.mission_type, 'research');
    assert.deepEqual(
      outcome.steps.map((step) => step.key),
      ['research', 'analytics', 'qa'],
    );
    const qa = outcome.steps.find((step) => step.key === 'qa');
    assert.deepEqual(qa?.depends_on, ['research', 'analytics']);
    assert.equal(outcome.mission.plan.parallel_groups[0].includes('research'), true);
    assert.equal(outcome.mission.plan.parallel_groups[0].includes('analytics'), true);
    assert.ok(outcome.mission.plan.selected_tools.includes('research_source_reader'));
    assert.ok(outcome.mission.plan.required_permissions.includes('research:read'));
    assert.ok(
      outcome.mission.plan.approval_checkpoints.some((item) =>
        item.includes('QA must independently verify'),
      ),
    );
    assert.ok(outcome.mission.plan.constraints.some((item) => item.includes('owner approval')));

    const missingProject = h.compiler.compile(
      {
        instruction,
        project_id: 'proj_does_not_exist',
        idempotency_key: 'mission-key-missing-project',
      },
      h.compileCtx,
    );
    assert.equal(missingProject.ok, false);
    if (!missingProject.ok) assert.equal(missingProject.code, 'PROJECT_NOT_FOUND');

    const duplicate = h.compiler.compile(
      { instruction, idempotency_key: 'mission-key-1' },
      h.compileCtx,
    );
    assert.equal(duplicate.ok, true);
    if (duplicate.ok) {
      assert.equal(duplicate.duplicate, true);
      assert.equal(duplicate.mission.mission_id, outcome.mission.mission_id);
    }
  });

  it('asks for clarification when the instruction is ambiguous, then supports a linked correction', () => {
    const h = makeHarness();
    const ambiguous = h.compiler.compile({ instruction: 'Improve it' }, h.compileCtx);
    assert.equal(ambiguous.ok, true);
    if (!ambiguous.ok) return;
    assert.equal(ambiguous.mission.status, 'needs_clarification');
    assert.ok(ambiguous.mission.clarification_questions.length >= 2);

    const corrected = h.compiler.compile(
      {
        instruction:
          'Improve the landing page copy, accessibility, and responsive layout for the website',
        parent_mission_id: ambiguous.mission.mission_id,
      },
      h.compileCtx,
    );
    assert.equal(corrected.ok, true);
    if (!corrected.ok) return;
    assert.notEqual(corrected.mission.mission_id, ambiguous.mission.mission_id);
    assert.equal(corrected.mission.parent_mission_id, ambiguous.mission.mission_id);
    assert.equal(corrected.mission.status, 'compiled');
    assert.ok(corrected.steps.some((step) => step.key === 'design'));
    assert.ok(corrected.steps.some((step) => step.key === 'qa'));
    const blockedStart = h.ceo.startMission(corrected.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_m2_start_without_project',
    });
    assert.equal(blockedStart.ok, false);
    if (!blockedStart.ok) assert.equal(blockedStart.code, 'MISSION_PROJECT_REQUIRED');
    const parentEvents = h.missionStore.listMissionEvents(ambiguous.mission.mission_id);
    assert.ok(parentEvents.some((event) => event.event_type === 'mission.corrected_to'));
  });

  it('isolates context by project and sensitivity, and rejects secret-like content', () => {
    const h = makeHarness();
    const ownerCtx = {
      actor: h.actor,
      owner_id: OWNER_ID,
      correlation_id: 'corr_context',
    };
    const a = h.contextService.remember(
      {
        scope: 'project',
        project_id: 'proj_a',
        title: 'Project A launch positioning',
        content: 'Project A targets local-first small businesses with governed automation.',
        tags: ['launch', 'positioning'],
      },
      ownerCtx,
    );
    const b = h.contextService.remember(
      {
        scope: 'project',
        project_id: 'proj_b',
        title: 'Project B launch positioning',
        content: 'Project B targets enterprise buyers with a completely different plan.',
        tags: ['launch', 'positioning'],
      },
      ownerCtx,
    );
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);

    const selected = h.contextService.retrieve(ownerCtx, {
      query: 'launch positioning plan',
      project_id: 'proj_a',
      limit: 10,
      max_chars: 10_000,
    });
    assert.ok(selected.entries.some((entry) => entry.project_id === 'proj_a'));
    assert.equal(selected.entries.some((entry) => entry.project_id === 'proj_b'), false);

    const agentCtx = {
      actor: {
        id: 'research',
        type: 'agent' as const,
        trusted_autonomy_level: 'L2' as const,
        trusted_authenticated: true,
      },
      owner_id: OWNER_ID,
      correlation_id: 'corr_agent_context',
    };
    const restricted = h.contextService.remember(
      {
        scope: 'project',
        project_id: 'proj_a',
        title: 'Restricted note',
        content: 'Restricted owner note.',
        sensitivity: 'restricted',
      },
      agentCtx,
    );
    assert.equal(restricted.ok, false);
    if (!restricted.ok) assert.equal(restricted.code, 'CONTEXT_SENSITIVITY_FORBIDDEN');
    const ownerRestricted = h.contextService.remember(
      {
        scope: 'project',
        project_id: 'proj_a',
        title: 'Owner restricted note',
        content: 'Owner-only restricted note.',
        sensitivity: 'restricted',
      },
      ownerCtx,
    );
    assert.equal(ownerRestricted.ok, true);
    if (!ownerRestricted.ok) return;
    const agentRestrictedUpdate = h.contextService.update(
      {
        entry_id: ownerRestricted.entry.entry_id,
        content: 'Agent attempted to rewrite owner-only context.',
      },
      agentCtx,
    );
    assert.equal(agentRestrictedUpdate.ok, false);
    if (!agentRestrictedUpdate.ok) {
      assert.equal(agentRestrictedUpdate.code, 'CONTEXT_SENSITIVITY_FORBIDDEN');
    }

    const missingProject = h.contextService.remember(
      {
        scope: 'project',
        title: 'Unscoped note',
        content: 'This should not be writable without project isolation.',
      },
      agentCtx,
    );
    assert.equal(missingProject.ok, false);
    if (!missingProject.ok) assert.equal(missingProject.code, 'PROJECT_ISOLATION_REQUIRED');

    const secret = h.contextService.remember(
      {
        scope: 'project',
        project_id: 'proj_a',
        title: 'Credential note',
        content: 'api_key = sk-live-1234567890abcdef',
      },
      ownerCtx,
    );
    assert.equal(secret.ok, false);
    if (!secret.ok) assert.equal(secret.code, 'CONTEXT_SECRET_FORBIDDEN');

    assert.equal(a.ok, true);
    if (!a.ok) return;
    const secretUpdate = h.contextService.update(
      {
        entry_id: a.entry.entry_id,
        content: 'password: super-secret-value',
        expected_version: a.entry.version,
      },
      ownerCtx,
    );
    assert.equal(secretUpdate.ok, false);
    if (!secretUpdate.ok) assert.equal(secretUpdate.code, 'CONTEXT_SECRET_FORBIDDEN');
    const validUpdate = h.contextService.update(
      {
        entry_id: a.entry.entry_id,
        content: 'Project A targets local-first small businesses with governed automation and clear pricing.',
        expected_version: a.entry.version,
      },
      ownerCtx,
    );
    assert.equal(validUpdate.ok, true);
    if (validUpdate.ok) assert.equal(validUpdate.entry.version, a.entry.version + 1);
  });

  it('refuses tool selections that the agent is not authorized to use', () => {
    const h = makeHarness();
    const wrongAction = h.toolSelector.selectForStep({
      agentId: 'research',
      action: 'agent:write_code',
    });
    assert.equal(wrongAction.ok, false);
    if (!wrongAction.ok) assert.equal(wrongAction.code, 'ACTION_NOT_ALLOWED');

    const wrongTool = h.toolSelector.selectForStep({
      agentId: 'research',
      action: 'agent:research',
      requestedToolIds: ['sandbox_file_writer'],
    });
    assert.equal(wrongTool.ok, false);
    if (!wrongTool.ok) assert.equal(wrongTool.code, 'NO_PERMITTED_TOOLS');
    assert.equal(h.toolSelector.verifyAll().every((item) => item.available), true);
  });

  it('executes a compiled mission autonomously through delegation, QA and consolidation', async () => {
    const h = makeHarness();
    const compiled = h.compiler.compile(
      {
        instruction:
          'Research the local AI market and produce an evidence brief with market metrics',
        idempotency_key: 'mission-exec-1',
      },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;

    const started = h.ceo.startMission(compiled.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_start',
    });
    assert.equal(started.ok, true);
    if (!started.ok) return;
    assert.ok(started.data.root_task_id.startsWith('dtask_'));

    let detail = h.ceo.getMissionDetail(compiled.mission.mission_id, OWNER_ID);
    assert.equal(detail.ok, true);
    for (let tick = 0; tick < 8; tick += 1) {
      await h.runtime.tick();
      detail = h.ceo.getMissionDetail(compiled.mission.mission_id, OWNER_ID);
      if (detail.ok && ['completed', 'failed'].includes(detail.data.mission.status)) break;
    }
    assert.equal(detail.ok, true);
    if (!detail.ok) return;
    assert.equal(detail.data.mission.status, 'completed');
    assert.equal(
      detail.data.steps.every((step) => step.status === 'succeeded'),
      true,
    );
    assert.ok(detail.data.final_report);
    assert.ok(detail.data.checkpoints.length > 0);
    assert.ok(detail.data.events.some((event) => event.event_type === 'mission.started'));
    assert.ok(detail.data.events.some((event) => event.event_type === 'mission.completed'));
    const qaStep = detail.data.steps.find((step) => step.key === 'qa');
    assert.ok(qaStep?.result);
    const qaFindings = Array.isArray(qaStep.result.findings)
      ? (qaStep.result.findings as Array<{ code: string }>)
      : [];
    assert.ok(qaFindings.some((finding) => finding.code === 'RESEARCH_EVIDENCE_GAP'));
    const auditEvents = h.auditStorage.getEvents();
    assert.ok(
      auditEvents.some(
        (event) =>
          event.event_type === 'mission.started' &&
          event.resource_id === compiled.mission.mission_id,
      ),
    );
    assert.ok(
      auditEvents.some(
        (event) =>
          event.event_type === 'mission.completed' &&
          event.resource_id === compiled.mission.mission_id,
      ),
    );

    const metrics = h.ceo.getMetrics(OWNER_ID);
    assert.equal(metrics.completed_missions, 1);
    assert.ok(metrics.average_execution_ms !== null);
  });

  it('persists recurring schedules and triggers a new mission when due', async () => {
    const h = makeHarness();
    const compiled = h.compiler.compile(
      {
        instruction:
          'Every day monitor the website uptime and produce an operations report',
        idempotency_key: 'mission-recurring-1',
      },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;
    assert.equal(compiled.mission.mission_type, 'operations');
    assert.deepEqual(
      compiled.steps.map((step) => step.key),
      ['analytics', 'monitor', 'qa'],
    );
    assert.ok(compiled.schedule);
    assert.equal(compiled.schedule?.interval_seconds, 86400);
    assert.ok(compiled.schedule?.next_run_at);

    const scheduleId = compiled.schedule!.schedule_id;
    h.missionStore.updateMissionSchedule({
      scheduleId,
      nextRunAt: '2026-11-22T07:00:00.000Z',
      updatedAt: h.clock().toISOString(),
    });
    h.advance(24 * 60 * 60 * 1000);
    const triggered = h.ceo.tickMissionSchedules(OWNER_ID, 'corr_schedule_tick');
    assert.equal(triggered.length, 1);
    assert.ok(triggered[0].mission_id);
    const mission = h.missionStore.getMission(triggered[0].mission_id!, OWNER_ID);
    assert.ok(mission);
    assert.equal(mission?.status, 'running');
    const updatedSchedule = h.missionStore.getMissionSchedule(scheduleId);
    assert.equal(updatedSchedule?.last_mission_id, triggered[0].mission_id);
    assert.ok(updatedSchedule!.next_run_at > h.clock().toISOString());

    let detail = h.ceo.getMissionDetail(triggered[0].mission_id!, OWNER_ID);
    for (let tick = 0; tick < 8; tick += 1) {
      await h.runtime.tick();
      detail = h.ceo.getMissionDetail(triggered[0].mission_id!, OWNER_ID);
      if (detail.ok && ['completed', 'failed'].includes(detail.data.mission.status)) break;
    }
    assert.equal(detail.ok, true);
    if (detail.ok) {
      assert.equal(detail.data.mission.status, 'completed');
      assert.equal(
        detail.data.steps.every((step) => step.status === 'succeeded'),
        true,
      );
    }
  });

  it('carries priority, deadline, budget and owner workspace inputs into delegation envelopes', () => {
    const h = makeHarness({
      projects: [
        {
          project_id: 'proj_website',
          name: 'Owner Website',
          description: 'A managed marketing website with a landing page.',
          workspace_path: '/tmp/owner-website',
          project_type: 'web_app',
          environment: 'sandbox',
        },
      ],
    });
    const compiled = h.compiler.compile(
      {
        instruction:
          'Improve the website landing page accessibility and run the existing tests',
        project_id: 'proj_website',
        priority: 7,
        deadline_at: '2026-11-23T08:00:00.000Z',
        test_command: 'node --test',
        workspace_files: [
          {
            path: 'test/landing.test.js',
            content:
              "import test from 'node:test'; import assert from 'node:assert/strict'; test('landing', () => assert.equal(1, 1));",
          },
        ],
      },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;
    assert.equal(compiled.mission.plan.priority, 7);
    assert.equal(compiled.mission.plan.deadline_at, '2026-11-23T08:00:00.000Z');
    assert.equal(compiled.mission.plan.budget.max_cost_usd, 0);
    assert.equal(compiled.mission.plan.budget.paid_api_allowed, false);
    assert.equal(compiled.mission.plan.workspace_file_count, 1);
    assert.equal(compiled.mission.plan.test_command, 'node --test');
    const engineering = compiled.mission.plan.delegation_requests.find(
      (request) => request.key === 'engineering',
    );
    assert.ok(engineering);
    assert.equal(engineering!.input.priority, 7);
    assert.equal(engineering!.input.deadline_at, '2026-11-23T08:00:00.000Z');
    assert.equal(engineering!.input.test_command, 'node --test');
    assert.equal(typeof engineering!.input.expected_output, 'string');
    assert.deepEqual(engineering!.input.required_permissions, [
      'fs:write:sandbox',
      'fs:read:workspace',
      'exec:run:sandbox',
    ]);
    assert.ok(Array.isArray(engineering!.input.selected_tools));
    assert.equal(typeof engineering!.input.approval_checkpoint, 'boolean');
    assert.equal(
      (engineering!.input.files as Array<{ path: string }>)[0]?.path,
      'test/landing.test.js',
    );
    assert.equal(
      (engineering!.input.budget as { paid_api_allowed: boolean }).paid_api_allowed,
      false,
    );

    const unsafePath = h.compiler.compile(
      {
        instruction:
          'Improve the website landing page accessibility and run the existing tests',
        project_id: 'proj_website',
        workspace_files: [{ path: '../secret.env', content: 'not allowed' }],
      },
      h.compileCtx,
    );
    assert.equal(unsafePath.ok, false);
    if (!unsafePath.ok) assert.equal(unsafePath.code, 'INVALID_WORKSPACE_INPUT');
  });

  it(
    'executes a website improvement mission through design, real sandbox engineering and QA',
    { skip: dockerCommand ? false : 'Docker with node:22-alpine is unavailable.' },
    async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m2-website-'));
      cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
      const sandboxExecutor = makeWebsiteSandbox(dir);
      const h = makeHarness({
        projects: [
          {
            project_id: 'proj_website',
            name: 'Owner Website',
            description: 'A managed marketing website with a landing page.',
            workspace_path: dir,
            project_type: 'web_app',
            environment: 'sandbox',
          },
        ],
        sandboxExecutor,
      });
      const compiled = h.compiler.compile(
        {
          instruction:
            'Improve the website landing page accessibility and run the existing tests',
          project_id: 'proj_website',
          workspace_files: [
            {
              path: 'test/landing.test.js',
              content:
                "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('landing', () => { assert.equal(6 * 7, 42); });\n",
            },
          ],
          test_command: 'node --test',
        },
        h.compileCtx,
      );
      assert.equal(compiled.ok, true);
      if (!compiled.ok) return;
      assert.deepEqual(
        compiled.steps.map((step) => step.key),
        ['design', 'engineering', 'qa'],
      );
      const started = h.ceo.startMission(compiled.mission.mission_id, {
        actor: h.actor,
        correlation_id: 'corr_website_start',
      });
      assert.equal(started.ok, true);
      let detail = h.ceo.getMissionDetail(compiled.mission.mission_id, OWNER_ID);
      for (let tick = 0; tick < 12; tick += 1) {
        await h.runtime.tick();
        detail = h.ceo.getMissionDetail(compiled.mission.mission_id, OWNER_ID);
        if (detail.ok && ['completed', 'failed'].includes(detail.data.mission.status)) break;
      }
      assert.equal(detail.ok, true);
      if (!detail.ok) return;
      assert.equal(detail.data.mission.status, 'completed');
      assert.deepEqual(
        detail.data.steps.map((step) => [step.key, step.status]),
        [
          ['design', 'succeeded'],
          ['engineering', 'succeeded'],
          ['qa', 'succeeded'],
        ],
      );
      const engineering = detail.data.steps.find((step) => step.key === 'engineering');
      const evidence = engineering?.result?.test_evidence as
        | Record<string, unknown>
        | undefined;
      assert.equal(evidence?.executed, true);
      assert.equal(evidence?.simulated, false);
      assert.equal(evidence?.exit_code, 0);
      assert.ok(detail.data.final_report);
    },
  );

  it(
    'reports a failed engineering retry and completes a corrected recovery mission',
    { skip: dockerCommand ? false : 'Docker with node:22-alpine is unavailable.' },
    async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m2-recovery-'));
      cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
      const sandboxExecutor = makeWebsiteSandbox(dir);
      const h = makeHarness({
        projects: [
          {
            project_id: 'proj_website',
            name: 'Owner Website',
            description: 'A managed marketing website with a landing page.',
            workspace_path: dir,
            project_type: 'web_app',
            environment: 'sandbox',
          },
        ],
        sandboxExecutor,
      });
      const failedCompile = h.compiler.compile(
        {
          instruction:
            'Improve the website landing page accessibility and run the existing tests',
          project_id: 'proj_website',
          workspace_files: [
            {
              path: 'test/landing.test.js',
              content:
                "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('landing', () => { assert.equal(1, 2); });\n",
            },
          ],
          test_command: 'node --test',
        },
        h.compileCtx,
      );
      assert.equal(failedCompile.ok, true);
      if (!failedCompile.ok) return;
      const started = h.ceo.startMission(failedCompile.mission.mission_id, {
        actor: h.actor,
        correlation_id: 'corr_failure_start',
      });
      assert.equal(started.ok, true);
      let detail = h.ceo.getMissionDetail(failedCompile.mission.mission_id, OWNER_ID);
      for (let tick = 0; tick < 12; tick += 1) {
        await h.runtime.tick();
        detail = h.ceo.getMissionDetail(failedCompile.mission.mission_id, OWNER_ID);
        if (detail.ok && ['completed', 'failed'].includes(detail.data.mission.status)) break;
      }
      assert.equal(detail.ok, true);
      if (!detail.ok) return;
      assert.equal(detail.data.mission.status, 'failed');
      const engineering = detail.data.steps.find((step) => step.key === 'engineering');
      assert.equal(engineering?.status, 'failed');
      assert.ok(detail.data.mission.error?.code);
      const tasks = h.delegationEngine.listTasks({
        projectId: detail.data.mission.delegation_project_id!,
        limit: 100,
      });
      const engineeringTask = tasks.find((task) => task.agent_id === 'engineering');
      assert.ok((engineeringTask?.retry_count ?? 0) >= 1);
      const report = detail.data.final_report as Record<string, unknown> | null;
      assert.equal(typeof report?.owner_action_required, 'string');

      const recovered = h.compiler.compile(
        {
          instruction:
            'Improve the website landing page accessibility and run the existing tests with a valid assertion',
          project_id: 'proj_website',
          workspace_files: [
            {
              path: 'test/landing.test.js',
              content:
                "import test from 'node:test';\nimport assert from 'node:assert/strict';\ntest('landing', () => { assert.equal(2, 2); });\n",
            },
          ],
          test_command: 'node --test',
        },
        { ...h.compileCtx, correlation_id: 'corr_recovery_compile' },
      );
      assert.equal(recovered.ok, true);
      if (!recovered.ok) return;
      const restarted = h.ceo.startMission(recovered.mission.mission_id, {
        actor: h.actor,
        correlation_id: 'corr_recovery_start',
      });
      assert.equal(restarted.ok, true);
      let recoveredDetail = h.ceo.getMissionDetail(recovered.mission.mission_id, OWNER_ID);
      for (let tick = 0; tick < 12; tick += 1) {
        await h.runtime.tick();
        recoveredDetail = h.ceo.getMissionDetail(recovered.mission.mission_id, OWNER_ID);
        if (
          recoveredDetail.ok &&
          ['completed', 'failed'].includes(recoveredDetail.data.mission.status)
        ) {
          break;
        }
      }
      assert.equal(recoveredDetail.ok, true);
      if (recoveredDetail.ok) {
        assert.equal(recoveredDetail.data.mission.status, 'completed');
      }
    },
  );

  it('supports emergency pause, resume, cancellation and checkpoint recovery', async () => {
    const h = makeHarness();
    const compiled = h.compiler.compile(
      { instruction: 'Research the local AI market and produce an evidence brief' },
      h.compileCtx,
    );
    assert.equal(compiled.ok, true);
    if (!compiled.ok) return;

    h.runtime.pause('Emergency pause test');
    const paused = await h.runtime.tick();
    assert.equal(paused.paused, true);
    assert.equal(paused.processed_tasks, 0);
    h.runtime.resume();

    const started = h.ceo.startMission(compiled.mission.mission_id, {
      actor: h.actor,
      correlation_id: 'corr_cancel_start',
    });
    assert.equal(started.ok, true);
    const cancelled = h.ceo.cancelMission(
      compiled.mission.mission_id,
      h.actor,
      'corr_cancel',
      'Owner cancelled the test mission.',
    );
    assert.equal(cancelled.ok, true);
    if (cancelled.ok) {
      assert.equal(cancelled.data.mission.status, 'cancelled');
      assert.equal(cancelled.data.mission.error?.code, 'CANCELLED_BY_OWNER');
    }
    const detail = h.ceo.getMissionDetail(compiled.mission.mission_id, OWNER_ID);
    assert.equal(detail.ok, true);
    if (detail.ok) {
      assert.equal(detail.data.steps.every((step) => step.status === 'cancelled'), true);
      assert.ok(detail.data.checkpoints.some((checkpoint) => checkpoint.state.phase === 'cancelled'));
    }
  });

  it('orders the delegation queue by mission priority', async () => {
    const h = makeHarness();
    const high = h.delegationEngine.createObjective(
      {
        name: 'High priority',
        objective: 'Research the urgent local AI market brief',
        priority: 90,
        idempotency_key: 'priority-high',
      },
      { actor: h.actor, correlation_id: 'corr_priority_high' },
    );
    const low = h.delegationEngine.createObjective(
      {
        name: 'Low priority',
        objective: 'Research the routine local AI market brief',
        priority: -80,
        idempotency_key: 'priority-low',
      },
      { actor: h.actor, correlation_id: 'corr_priority_low' },
    );
    assert.equal(high.ok, true);
    assert.equal(low.ok, true);
    if (!high.ok || !low.ok) return;

    const processed = await h.delegationEngine.processQueue(1);
    assert.equal(processed.processed, 1);

    const highTask = h.delegationEngine.listTasks({
      projectId: high.data.project.project_id,
      limit: 10,
    })[0];
    const lowTask = h.delegationEngine.listTasks({
      projectId: low.data.project.project_id,
      limit: 10,
    })[0];
    assert.equal(highTask.priority, 95);
    assert.equal(lowTask.priority, 10);
    assert.equal(highTask.status, 'COMPLETED');
    assert.notEqual(lowTask.status, 'COMPLETED');
  });
});
