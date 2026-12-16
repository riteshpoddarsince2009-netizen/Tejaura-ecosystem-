import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import systemConfig from '../../core/configuration/system.json' with { type: 'json' };
import { ApprovalService } from '../../core/approvals/index.ts';
import { AuditLogger, InMemoryAuditStorage } from '../../core/audit/index.ts';
import { SqliteOrchestrationStore } from '../../control-plane/db/index.ts';
import {
  AgentExecutionEngine,
  type SandboxAdapter,
  type SandboxAdapterOutcome,
} from '../../execution/index.ts';
import {
  AgentSandboxExecutor,
  DelegationEngine,
  SqliteDelegationStore,
  type DelegationSandboxExecutor,
  type DelegationTaskRecord,
} from '../index.ts';
import { redactSensitiveValue } from '../../execution/secret-redactor.ts';
import type { PolicyActor } from '../../core/policy/index.ts';

class TestAdapter implements SandboxAdapter {
  readonly providerId = 'audit_isolated';
  readonly isolationLevel = 'isolated_container' as const;
  readonly isolationDisclaimer = 'audit test adapter';

  constructor(
    private readonly outcome: SandboxAdapterOutcome,
    readonly supportsOsIsolation = true,
  ) {}

  async execute(): Promise<SandboxAdapterOutcome> {
    return this.outcome;
  }
}

function task(): DelegationTaskRecord {
  return {
    task_id: 'dtask_audit_engineering',
    project_id: 'dproj_audit',
    parent_task_id: null,
    root_task_id: 'dtask_audit_engineering',
    agent_id: 'engineering',
    department: 'engineering',
    status: 'ASSIGNED',
    action: 'agent:test',
    resource_id: 'project:dproj_audit',
    environment: 'sandbox',
    title: 'Audit engineering task',
    description: 'Run bounded tests in an isolated sandbox.',
    input: {},
    output: null,
    error: null,
    risk_level: 'medium',
    approval_id: null,
    approval_required: false,
    depth: 1,
    max_depth: 2,
    retry_count: 0,
    max_retries: 0,
    timeout_ms: 30_000,
    priority: 50,
    deadline_at: null,
    idempotency_key: 'audit-engineering-task',
    dependencies: [],
    child_task_ids: [],
    correlation_id: 'corr_audit_engineering',
    cancellation_requested: false,
    started_at: null,
    finished_at: null,
    created_at: '2026-11-24T09:00:00.000Z',
    updated_at: '2026-11-24T09:00:00.000Z',
  };
}

async function runWith(outcome: SandboxAdapterOutcome, supportsOsIsolation = true) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-stage461-'));
  const store = new SqliteOrchestrationStore({
    dbPath: path.join(stateDir, 'audit.sqlite'),
  });
  const auditLogger = new AuditLogger({ storage: new InMemoryAuditStorage() });
  const approvals = new ApprovalService({
    designatedOwnerId: 'owner_primary',
    auditLogger,
  });
  const executionEngine = new AgentExecutionEngine({
    store,
    approvals,
    auditLogger,
    systemConfig,
    policyConfig: {
      workspaceRoot: process.cwd(),
      allowedRelativePaths: ['sandbox'],
      defaultNetworkMode: 'none',
      defaultBrowserMode: 'disabled',
    },
    adapters: [new TestAdapter(outcome, supportsOsIsolation)],
    defaultSandboxProvider: 'audit_isolated',
  });
  const executor = new AgentSandboxExecutor({
    executionEngine,
    providerId: 'audit_isolated',
    allowSimulatedProvider: false,
  });
  try {
    return await executor.runEngineeringTask({
      task: task(),
      agentId: 'engineering',
      input: { files: [], test_command: 'node --test' },
      signal: new AbortController().signal,
    });
  } finally {
    store.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

class SafeSandboxExecutor implements DelegationSandboxExecutor {
  async runEngineeringTask(): Promise<{
    ok: boolean;
    result?: Record<string, unknown>;
  }> {
    return {
      ok: true,
      result: {
        changed_files: ['test.mjs'],
        test_evidence: {
          executed: true,
          command: 'node --test',
          exit_code: 0,
          test_failed: false,
          output: '# tests 1\n# pass 1',
        },
        notes: 'security_opt no-new-privileges',
      },
    };
  }

  async getCapabilities(): Promise<Record<string, unknown>> {
    return { selected_provider: 'audit_fake', os_isolated: true, simulated: false };
  }
}

class LeakySandboxExecutor implements DelegationSandboxExecutor {
  async runEngineeringTask(): Promise<{
    ok: boolean;
    result?: Record<string, unknown>;
  }> {
    return {
      ok: true,
      result: {
        changed_files: ['test.mjs'],
        test_evidence: {
          executed: true,
          command: 'node --test',
          exit_code: 0,
          test_failed: false,
          output: '# tests 1\n# pass 1',
        },
        notes: 'api_key=sk-audit-leak-should-fail-security-review',
      },
    };
  }

  async getCapabilities(): Promise<Record<string, unknown>> {
    return { selected_provider: 'audit_fake', os_isolated: true, simulated: false };
  }
}

describe('TEJAURA Stage 4.6.1 — Sandbox evidence fail-closed audit', () => {
  it('preserves shared references while still detecting real cycles during redaction', () => {
    const shared = { brand: 'Tejaura' };
    const value = { first: shared, second: shared };
    const redacted = redactSensitiveValue(value).value as Record<string, unknown>;
    assert.deepEqual(redacted, {
      first: { brand: 'Tejaura' },
      second: { brand: 'Tejaura' },
    });

    const cyclic: Record<string, unknown> = { name: 'cycle' };
    cyclic.self = cyclic;
    const cycleRedacted = redactSensitiveValue(cyclic).value as Record<string, unknown>;
    assert.equal(cycleRedacted.self, '[CIRCULAR_REFERENCE]');
  });

  it('rejects isolated execution when test evidence is missing', async () => {
    const result = await runWith({
      ok: true,
      result: { changed_files: ['test.mjs'] },
    });
    assert.equal(result.ok, false);
    assert.equal(result.error?.code, 'SANDBOX_TEST_EVIDENCE_MISSING');
  });

  it('rejects a nonzero test exit even when test_failed is falsely absent', async () => {
    const result = await runWith({
      ok: true,
      result: {
        changed_files: ['test.mjs'],
        test_evidence: {
          executed: true,
          command: 'node --test',
          exit_code: 1,
          output: '# pass 1',
        },
      },
    });
    assert.equal(result.ok, false);
    assert.equal(result.error?.code, 'SANDBOX_TEST_FAILED');
  });

  it('rejects an adapter that claims isolation without OS isolation support', async () => {
    const result = await runWith(
      {
        ok: true,
        result: {
          changed_files: ['test.mjs'],
          test_evidence: {
            executed: true,
            command: 'node --test',
            exit_code: 0,
            test_failed: false,
            output: '# tests 1\n# pass 1',
          },
        },
      },
      false,
    );
    assert.equal(result.ok, false);
    assert.equal(result.error?.code, 'OS_ISOLATION_REQUIRED');
  });

  it('accepts valid real test evidence', async () => {
    const result = await runWith({
      ok: true,
      result: {
        changed_files: ['test.mjs'],
        test_evidence: {
          executed: true,
          command: 'node --test',
          exit_code: 0,
          test_failed: false,
          output: '# tests 1\n# pass 1',
        },
      },
    });
    assert.equal(result.ok, true);
    assert.equal(result.result?.simulated, false);
    assert.equal(
      (result.result?.test_evidence as Record<string, unknown>).executed,
      true,
    );
  });

  it('does not let a completed QA/security fail verdicts roll up as a clean project', async () => {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-stage461-verdict-'));
    const store = new SqliteDelegationStore({ dbPath: path.join(stateDir, 'delegation.sqlite') });
    const auditLogger = new AuditLogger({ storage: new InMemoryAuditStorage() });
    const approvals = new ApprovalService({
      designatedOwnerId: 'owner_primary',
      auditLogger,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
    });
    const engine = new DelegationEngine({
      store,
      approvals,
      auditLogger,
      systemConfig,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
      sandboxExecutor: new LeakySandboxExecutor(),
      maxConcurrentTasks: 2,
      maxTotalTasksPerProject: 40,
    });
    const owner: PolicyActor = {
      id: 'owner_primary',
      type: 'owner',
      trusted_autonomy_level: 'L4',
      trusted_authenticated: true,
    };
    try {
      const created = engine.createObjective(
        {
          name: 'Security rejection audit',
          objective: 'Create an analytics baseline report for the security audit.',
        },
        { actor: owner, correlation_id: 'corr_security_rejection' },
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;
      await engine.processQueue(20);
      const tasks = engine.listTasks({
        projectId: created.data.project.project_id,
        limit: 100,
      });
      const security = tasks.find((item) => item.agent_id === 'security')!;
      const qa = tasks.find((item) => item.agent_id === 'qa_reviewer')!;
      const consolidation = tasks.find((item) => item.input.mode === 'consolidate')!;
      assert.equal(security.status, 'COMPLETED');
      assert.equal(security.output?.verdict, 'fail');
      assert.equal(qa.status, 'COMPLETED');
      assert.equal(qa.output?.verdict, 'fail');
      const qaCriteria = qa.output?.acceptance_criteria as Array<Record<string, unknown>>;
      assert.equal(
        qaCriteria.find((item) => String(item.criterion).toLowerCase().includes('security'))?.met,
        false,
      );
      assert.equal(consolidation.status, 'COMPLETED');
      assert.equal(
        (consolidation.output?.metadata as Record<string, unknown> | undefined)?.verdict,
        'completed_with_failures',
      );
      assert.match(
        String((consolidation.output?.deliverables as Array<Record<string, unknown>>)[0]?.content),
        /"rejected": 2/,
      );
    } finally {
      store.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
    }
  });

  it('does not flag the safe no-new-privileges control as an unsafe container setting', async () => {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-stage461-safe-'));
    const store = new SqliteDelegationStore({ dbPath: path.join(stateDir, 'delegation.sqlite') });
    const auditLogger = new AuditLogger({ storage: new InMemoryAuditStorage() });
    const approvals = new ApprovalService({
      designatedOwnerId: 'owner_primary',
      auditLogger,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
    });
    const engine = new DelegationEngine({
      store,
      approvals,
      auditLogger,
      systemConfig,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
      sandboxExecutor: new SafeSandboxExecutor(),
      maxConcurrentTasks: 2,
      maxTotalTasksPerProject: 40,
    });
    const owner: PolicyActor = {
      id: 'owner_primary',
      type: 'owner',
      trusted_autonomy_level: 'L4',
      trusted_authenticated: true,
    };
    try {
      const created = engine.createObjective(
        {
          name: 'Safe control audit',
          objective: 'Create an analytics baseline report for the security audit.',
        },
        { actor: owner, correlation_id: 'corr_safe_control' },
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;
      await engine.processQueue(20);
      const tasks = engine.listTasks({
        projectId: created.data.project.project_id,
        limit: 100,
      });
      const security = tasks.find((item) => item.agent_id === 'security')!;
      const qa = tasks.find((item) => item.agent_id === 'qa_reviewer')!;
      const consolidation = tasks.find((item) => item.input.mode === 'consolidate')!;
      assert.equal(security.output?.verdict, 'pass');
      assert.equal(qa.output?.verdict, 'pass');
      assert.equal(
        (consolidation.output?.metadata as Record<string, unknown> | undefined)?.verdict,
        'completed',
      );
    } finally {
      store.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
    }
  });

  it('redacts secret-like cancellation reasons from task events and task errors', () => {
    const previous = process.env.TEJAURA_AIRLLM_WORKER_TOKEN;
    const token = 'audit-cancel-secret-token-123';
    process.env.TEJAURA_AIRLLM_WORKER_TOKEN = token;
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-stage461-cancel-'));
    const store = new SqliteDelegationStore({ dbPath: path.join(stateDir, 'delegation.sqlite') });
    const auditLogger = new AuditLogger({ storage: new InMemoryAuditStorage() });
    const approvals = new ApprovalService({
      designatedOwnerId: 'owner_primary',
      auditLogger,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
    });
    const engine = new DelegationEngine({
      store,
      approvals,
      auditLogger,
      systemConfig,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
      maxConcurrentTasks: 2,
      maxTotalTasksPerProject: 40,
    });
    try {
      const created = engine.createObjective(
        {
          name: 'Cancellation redaction audit',
          objective: 'Create an analytics baseline report for cancellation redaction.',
        },
        {
          actor: {
            id: 'owner_primary',
            type: 'owner',
            trusted_autonomy_level: 'L4',
            trusted_authenticated: true,
          },
          correlation_id: 'corr_cancel_redaction',
        },
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;
      const cancelled = engine.cancelTask(
        created.data.task.task_id,
        {
          actor: {
            id: 'owner_primary',
            type: 'owner',
            trusted_autonomy_level: 'L4',
            trusted_authenticated: true,
          },
          correlation_id: 'corr_cancel_redaction_2',
        },
        `Owner cancellation containing ${token}`,
      );
      assert.equal(cancelled.ok, true);
      const detail = engine.getTaskDetail(created.data.task.task_id)!;
      assert.ok(!JSON.stringify(detail).includes(token));
      assert.match(JSON.stringify(detail), /REDACTED_SECRET/);
    } finally {
      store.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
      if (previous === undefined) delete process.env.TEJAURA_AIRLLM_WORKER_TOKEN;
      else process.env.TEJAURA_AIRLLM_WORKER_TOKEN = previous;
    }
  });

  it('cancels dependent siblings and creates a failure-verdict consolidation after owner cancellation', async () => {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-stage461-cancel-tree-'));
    const store = new SqliteDelegationStore({ dbPath: path.join(stateDir, 'delegation.sqlite') });
    const auditLogger = new AuditLogger({ storage: new InMemoryAuditStorage() });
    const approvals = new ApprovalService({
      designatedOwnerId: 'owner_primary',
      auditLogger,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
    });
    const engine = new DelegationEngine({
      store,
      approvals,
      auditLogger,
      systemConfig,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
      sandboxExecutor: new SafeSandboxExecutor(),
      maxConcurrentTasks: 2,
      maxTotalTasksPerProject: 40,
    });
    const owner: PolicyActor = {
      id: 'owner_primary',
      type: 'owner',
      trusted_autonomy_level: 'L4',
      trusted_authenticated: true,
    };
    try {
      const created = engine.createObjective(
        {
          name: 'Dependency cancellation audit',
          objective: 'Build a marketing website landing page, prepare SEO and content, and publish the announcement.',
        },
        { actor: owner, correlation_id: 'corr_cancel_dependents' },
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;
      await engine.processQueue(20);
      const before = engine.listTasks({
        projectId: created.data.project.project_id,
        limit: 100,
      });
      const content = before.find((item) => item.agent_id === 'content_social')!;
      assert.equal(content.status, 'WAITING_FOR_APPROVAL');
      const cancelled = engine.cancelTask(
        content.task_id,
        { actor: owner, correlation_id: 'corr_cancel_dependents_2' },
        'Owner cancelled the content package before approval.',
      );
      assert.equal(cancelled.ok, true);
      await engine.processQueue(20);
      const after = engine.listTasks({
        projectId: created.data.project.project_id,
        limit: 100,
      });
      const qa = after.find((item) => item.agent_id === 'qa_reviewer')!;
      const consolidation = after.find((item) => item.input.mode === 'consolidate')!;
      assert.equal(qa.status, 'CANCELLED');
      assert.equal(consolidation.status, 'COMPLETED');
      assert.equal(
        (consolidation.output?.metadata as Record<string, unknown> | undefined)?.verdict,
        'completed_with_failures',
      );
    } finally {
      store.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
    }
  });

  it('propagates a failed recovered task to dependent agents', async () => {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-stage461-recovery-'));
    const store = new SqliteDelegationStore({ dbPath: path.join(stateDir, 'delegation.sqlite') });
    const auditLogger = new AuditLogger({ storage: new InMemoryAuditStorage() });
    const approvals = new ApprovalService({
      designatedOwnerId: 'owner_primary',
      auditLogger,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
    });
    const engine = new DelegationEngine({
      store,
      approvals,
      auditLogger,
      systemConfig,
      clock: () => new Date('2026-11-24T09:00:00.000Z'),
      sandboxExecutor: new SafeSandboxExecutor(),
      maxConcurrentTasks: 2,
      maxTotalTasksPerProject: 40,
    });
    const owner: PolicyActor = {
      id: 'owner_primary',
      type: 'owner',
      trusted_autonomy_level: 'L4',
      trusted_authenticated: true,
    };
    try {
      const created = engine.createObjective(
        {
          name: 'Recovery propagation audit',
          objective: 'Create an analytics baseline report for recovery propagation.',
        },
        { actor: owner, correlation_id: 'corr_recovery_propagation' },
      );
      assert.equal(created.ok, true);
      if (!created.ok) return;
      await engine.processQueue(2);
      const tasks = engine.listTasks({
        projectId: created.data.project.project_id,
        limit: 100,
      });
      const engineering = tasks.find((item) => item.agent_id === 'engineering')!;
      assert.ok(store.claimTask(engineering.task_id, '2026-11-24T09:01:00.000Z'));
      const firstRecovery = engine.recoverOnStartup();
      assert.ok(firstRecovery.requeued.includes(engineering.task_id));
      assert.ok(store.claimTask(engineering.task_id, '2026-11-24T09:02:00.000Z'));
      const recovered = engine.recoverOnStartup();
      assert.ok(recovered.failed.includes(engineering.task_id));
      await engine.processQueue(20);
      const after = engine.listTasks({
        projectId: created.data.project.project_id,
        limit: 100,
      });
      const security = after.find((item) => item.agent_id === 'security')!;
      const qa = after.find((item) => item.agent_id === 'qa_reviewer')!;
      assert.equal(security.status, 'FAILED');
      assert.equal(qa.status, 'FAILED');
    } finally {
      store.close();
      fs.rmSync(stateDir, { recursive: true, force: true });
    }
  });
});
