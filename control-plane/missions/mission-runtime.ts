import crypto from 'node:crypto';

import type { AuditLogger } from '../../core/audit/index.ts';
import type { DelegationEngine } from '../../agents/index.ts';
import type { CeoOrchestrator } from './ceo-orchestrator.ts';

export interface MissionRuntimeOptions {
  delegationEngine: DelegationEngine;
  ceoOrchestrator: CeoOrchestrator;
  ownerId: () => string;
  auditLogger: AuditLogger;
  clock?: () => Date;
  intervalMs?: number;
  maxTasksPerTick?: number;
  pauseTaskWorker?: () => void;
  resumeTaskWorker?: () => void;
}

export interface MissionRuntimeTickReport {
  paused: boolean;
  processed_tasks: number;
  completed_tasks: number;
  failed_tasks: number;
  waiting_for_approval: number;
  reconciled_missions: number;
  triggered_schedules: number;
  duration_ms: number;
  errors: string[];
}

export class MissionRuntime {
  private readonly delegationEngine: DelegationEngine;
  private readonly ceoOrchestrator: CeoOrchestrator;
  private readonly ownerId: () => string;
  private readonly auditLogger: AuditLogger;
  private readonly clock: () => Date;
  private readonly intervalMs: number;
  private readonly maxTasksPerTick: number;
  private readonly pauseTaskWorker: (() => void) | null;
  private readonly resumeTaskWorker: (() => void) | null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  private paused = false;
  private pauseReason: string | null = null;
  private lastTickAt: string | null = null;
  private lastTick: MissionRuntimeTickReport | null = null;
  private tickCount = 0;

  constructor(options: MissionRuntimeOptions) {
    this.delegationEngine = options.delegationEngine;
    this.ceoOrchestrator = options.ceoOrchestrator;
    this.ownerId = options.ownerId;
    this.auditLogger = options.auditLogger;
    this.clock = options.clock ?? (() => new Date());
    this.intervalMs = Math.max(250, options.intervalMs ?? 2_000);
    this.maxTasksPerTick = Math.max(1, Math.min(20, options.maxTasksPerTick ?? 6));
    this.pauseTaskWorker = options.pauseTaskWorker ?? null;
    this.resumeTaskWorker = options.resumeTaskWorker ?? null;
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.busy) return;
      this.busy = true;
      void this.tick().finally(() => {
        this.busy = false;
      });
    }, this.intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  pause(reason: string, actorId = 'owner'): void {
    this.paused = true;
    this.pauseReason = reason;
    this.pauseTaskWorker?.();
    this.auditLogger.logEvent({
      actor_type: 'owner',
      actor_id: actorId,
      event_type: 'runtime.paused',
      resource_type: 'system',
      resource_id: 'mission_runtime',
      action: 'runtime:pause',
      outcome: 'cancelled',
      correlation_id: `corr_runtime_pause_${crypto.randomUUID().slice(0, 8)}`,
      metadata: { reason },
    });
  }

  resume(actorId = 'owner'): void {
    this.paused = false;
    this.pauseReason = null;
    this.resumeTaskWorker?.();
    this.auditLogger.logEvent({
      actor_type: 'owner',
      actor_id: actorId,
      event_type: 'runtime.resumed',
      resource_type: 'system',
      resource_id: 'mission_runtime',
      action: 'runtime:resume',
      outcome: 'success',
      correlation_id: `corr_runtime_resume_${crypto.randomUUID().slice(0, 8)}`,
      metadata: {},
    });
  }

  getStatus(): {
    running: boolean;
    paused: boolean;
    pause_reason: string | null;
    interval_ms: number;
    last_tick_at: string | null;
    tick_count: number;
    last_tick: MissionRuntimeTickReport | null;
  } {
    return {
      running: this.timer !== null,
      paused: this.paused,
      pause_reason: this.pauseReason,
      interval_ms: this.intervalMs,
      last_tick_at: this.lastTickAt,
      tick_count: this.tickCount,
      last_tick: this.lastTick,
    };
  }

  async tick(): Promise<MissionRuntimeTickReport> {
    const start = Date.now();
    const errors: string[] = [];
    const report: MissionRuntimeTickReport = {
      paused: this.paused,
      processed_tasks: 0,
      completed_tasks: 0,
      failed_tasks: 0,
      waiting_for_approval: 0,
      reconciled_missions: 0,
      triggered_schedules: 0,
      duration_ms: 0,
      errors,
    };
    this.lastTickAt = this.clock().toISOString();
    this.tickCount += 1;

    if (this.paused) {
      report.duration_ms = Date.now() - start;
      this.lastTick = report;
      return report;
    }

    const correlationId = `corr_runtime_tick_${crypto.randomUUID().slice(0, 8)}`;
    try {
      if (this.tickCount % 5 === 0) {
        await this.delegationEngine.refreshWorkerHealth();
      }
      this.delegationEngine.watchdogScan();
      const summary = await this.delegationEngine.processQueue(this.maxTasksPerTick);
      report.processed_tasks = summary.processed;
      report.completed_tasks = summary.completed;
      report.failed_tasks = summary.failed;
      report.waiting_for_approval = summary.waiting_for_approval;
    } catch (err) {
      errors.push(
        err instanceof Error ? `queue: ${err.message}` : 'queue: unknown error',
      );
    }

    try {
      const ownerId = this.ownerId();
      if (ownerId) {
        const missions = this.ceoOrchestrator.reconcileActiveMissions(
          ownerId,
          correlationId,
        );
        report.reconciled_missions = missions.length;
        const schedules = this.ceoOrchestrator.tickMissionSchedules(
          ownerId,
          correlationId,
        );
        report.triggered_schedules = schedules.filter(
          (item) => item.mission_id !== null,
        ).length;
        for (const item of schedules) {
          if (item.error) {
            errors.push(`schedule ${item.schedule.schedule_id}: ${item.error}`);
          }
        }
      }
    } catch (err) {
      errors.push(
        err instanceof Error
          ? `orchestrator: ${err.message}`
          : 'orchestrator: unknown error',
      );
    }

    report.duration_ms = Date.now() - start;
    this.lastTick = report;
    return report;
  }
}
