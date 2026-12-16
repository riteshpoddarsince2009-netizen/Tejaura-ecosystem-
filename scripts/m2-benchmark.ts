import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import systemConfig from '../core/configuration/system.json' with { type: 'json' };
import { ApprovalService } from '../core/approvals/index.ts';
import { AuditLogger, InMemoryAuditStorage } from '../core/audit/index.ts';
import { DelegationEngine, SqliteDelegationStore } from '../agents/index.ts';
import {
  CeoOrchestrator,
  MissionCompiler,
  MissionRuntime,
  SqliteMissionStore,
} from '../control-plane/missions/index.ts';
import { ContextService } from '../control-plane/context/index.ts';
import { ToolSelector } from '../agents/index.ts';

const OWNER_ID = 'owner_benchmark';
const MISSION_COUNT = Number(process.env.M2_BENCH_MISSIONS ?? 30);

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

async function main(): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m2-bench-'));
  const missionStore = new SqliteMissionStore({ dbPath: path.join(dir, 'mission.db') });
  const delegationStore = new SqliteDelegationStore({ dbPath: path.join(dir, 'delegation.db') });
  const auditLogger = new AuditLogger({ storage: new InMemoryAuditStorage() });
  const approvals = new ApprovalService({ designatedOwnerId: OWNER_ID, auditLogger });
  const delegationEngine = new DelegationEngine({
    store: delegationStore,
    approvals,
    auditLogger,
    systemConfig,
    maxConcurrentTasks: 4,
  });
  const contextService = new ContextService({ store: missionStore, auditLogger });
  const compiler = new MissionCompiler({
    store: missionStore,
    contextService,
    toolSelector: new ToolSelector(),
    auditLogger,
  });
  const ceo = new CeoOrchestrator({
    store: missionStore,
    delegationEngine,
    compiler,
    auditLogger,
  });
  const runtime = new MissionRuntime({
    delegationEngine,
    ceoOrchestrator: ceo,
    ownerId: () => OWNER_ID,
    auditLogger,
    maxTasksPerTick: 20,
  });
  const actor = {
    id: OWNER_ID,
    type: 'owner' as const,
    trusted_autonomy_level: 'L4' as const,
    trusted_authenticated: true,
  };

  try {
    const compileDurations: number[] = [];
    const missionIds: string[] = [];
    const startedAt = performance.now();
    for (let index = 0; index < MISSION_COUNT; index += 1) {
      const before = performance.now();
      const compiled = compiler.compile(
        {
          instruction: `Research the local AI market and produce an evidence brief with market metrics for batch ${index + 1}`,
          idempotency_key: `bench-mission-${index + 1}`,
        },
        { actor, correlation_id: `corr_bench_compile_${index + 1}` },
      );
      compileDurations.push(performance.now() - before);
      if (!compiled.ok) throw new Error(`Compile failed: ${compiled.code} ${compiled.error}`);
      missionIds.push(compiled.mission.mission_id);
    }
    const compileElapsed = performance.now() - startedAt;

    const executionStart = performance.now();
    for (const missionId of missionIds) {
      const started = ceo.startMission(missionId, {
        actor,
        correlation_id: `corr_bench_start_${missionId}`,
      });
      if (!started.ok) throw new Error(`Start failed: ${started.code} ${started.error}`);
    }
    let ticks = 0;
    for (; ticks < 40; ticks += 1) {
      await runtime.tick();
      const active = ceo.listMissions(OWNER_ID).filter((mission) =>
        ['compiled', 'running', 'waiting_for_approval', 'paused'].includes(mission.status),
      );
      if (active.length === 0) break;
    }
    const executionElapsed = performance.now() - executionStart;
    const missions = ceo.listMissions(OWNER_ID);
    const completed = missions.filter((mission) => mission.status === 'completed').length;
    const failed = missions.filter((mission) => mission.status === 'failed').length;
    const steps = missions.reduce(
      (total, mission) => total + missionStore.getMissionSteps(mission.mission_id).length,
      0,
    );

    process.stdout.write(
      `${JSON.stringify(
        {
          missions: MISSION_COUNT,
          compile: {
            total_ms: Math.round(compileElapsed),
            average_ms: Math.round((compileElapsed / MISSION_COUNT) * 100) / 100,
            p50_ms: Math.round(percentile(compileDurations, 50) * 100) / 100,
            p95_ms: Math.round(percentile(compileDurations, 95) * 100) / 100,
          },
          execution: {
            total_ms: Math.round(executionElapsed),
            ticks,
            missions_per_second:
              Math.round((completed / (executionElapsed / 1000)) * 100) / 100,
            average_mission_ms:
              completed > 0 ? Math.round(executionElapsed / completed) : null,
            completed,
            failed,
            steps,
          },
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    missionStore.close();
    delegationStore.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

await main();
