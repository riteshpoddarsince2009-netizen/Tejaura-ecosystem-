import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { applyStage3Migrations } from '../db/index.ts';
import type {
  ContextEntryRecord,
  ContextScope,
} from '../context/context-types.ts';
import type {
  ModelProviderRecord,
  ProviderUsageRecord,
} from '../../intelligence/providers/m2/provider-types.ts';
import type { MissionStore } from './mission-store.ts';
import type {
  MissionCheckpointRecord,
  MissionEventRecord,
  MissionRecord,
  MissionScheduleRecord,
  MissionStatus,
  MissionStepRecord,
  MissionStepStatus,
} from './mission-types.ts';

function parseJson<T>(value: string | null, fallback: T): T {
  if (value === null) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function assertSafeDbPath(dbPath: string): string {
  if (dbPath === ':memory:') return dbPath;
  if (typeof dbPath !== 'string' || dbPath.trim().length === 0) {
    throw new Error('Mission database path must be a non-empty path.');
  }
  const resolved = path.resolve(dbPath);
  const segments = path
    .dirname(resolved)
    .split(path.sep)
    .map((segment) => segment.toLowerCase())
    .filter(Boolean);
  if (
    segments.some((segment) =>
      ['public', 'dist', 'build', 'src', 'static', 'www'].includes(segment),
    )
  ) {
    throw new Error('Refusing to place the mission database in a web-served directory.');
  }
  return resolved;
}

function rowToMission(row: Record<string, unknown>): MissionRecord {
  return {
    mission_id: String(row.mission_id),
    owner_id: String(row.owner_id),
    parent_mission_id: (row.parent_mission_id as string | null) ?? null,
    project_id: (row.project_id as string | null) ?? null,
    delegation_project_id: (row.delegation_project_id as string | null) ?? null,
    objective: String(row.objective),
    instruction: String(row.instruction),
    mission_type: row.mission_type as MissionRecord['mission_type'],
    status: row.status as MissionStatus,
    confidence: Number(row.confidence),
    environment: row.environment as MissionRecord['environment'],
    autonomy_level: row.autonomy_level as MissionRecord['autonomy_level'],
    plan: parseJson(String(row.plan_json), {} as MissionRecord['plan']),
    clarification_questions: parseJson(String(row.clarification_questions_json), []),
    assumptions: parseJson(String(row.assumptions_json), []),
    required_capabilities: parseJson(String(row.required_capabilities_json), []),
    required_permissions: parseJson(String(row.required_permissions_json), []),
    approval_checkpoints: parseJson(String(row.approval_checkpoints_json), []),
    acceptance_criteria: parseJson(String(row.acceptance_criteria_json), []),
    expected_outputs: parseJson(String(row.expected_outputs_json), []),
    context_snapshot: parseJson(String(row.context_snapshot_json), {
      entries: [],
      total_chars: 0,
      truncated: false,
    }),
    result: row.result_json ? parseJson(String(row.result_json), {}) : null,
    error: row.error_json ? parseJson(String(row.error_json), null) : null,
    checkpoint: row.checkpoint_json ? parseJson(String(row.checkpoint_json), {}) : null,
    idempotency_key: (row.idempotency_key as string | null) ?? null,
    version: Number(row.version),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    compiled_at: (row.compiled_at as string | null) ?? null,
    started_at: (row.started_at as string | null) ?? null,
    finished_at: (row.finished_at as string | null) ?? null,
  };
}

function rowToStep(row: Record<string, unknown>): MissionStepRecord {
  return {
    step_id: String(row.step_id),
    mission_id: String(row.mission_id),
    key: String(row.step_key),
    sequence: Number(row.sequence),
    title: String(row.title),
    description: String(row.description),
    department: String(row.department),
    agent_id: String(row.agent_id),
    action: String(row.action),
    status: row.status as MissionStepStatus,
    depends_on: parseJson(String(row.depends_on_json), []),
    parallelizable: Number(row.parallelizable) === 1,
    expected_output: String(row.expected_output),
    acceptance_criteria: parseJson(String(row.acceptance_criteria_json), []),
    required_permissions: parseJson(String(row.required_permissions_json), []),
    approval_checkpoint: Number(row.approval_checkpoint) === 1,
    selected_tools: parseJson(String(row.selected_tools_json), []),
    context_entry_ids: parseJson(String(row.context_entry_ids_json), []),
    delegation_task_id: (row.delegation_task_id as string | null) ?? null,
    orchestration_task_id: (row.orchestration_task_id as string | null) ?? null,
    result: row.result_json ? parseJson(String(row.result_json), {}) : null,
    error: row.error_json ? parseJson(String(row.error_json), null) : null,
    started_at: (row.started_at as string | null) ?? null,
    finished_at: (row.finished_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function rowToEvent(row: Record<string, unknown>): MissionEventRecord {
  return {
    event_id: Number(row.event_id),
    mission_id: String(row.mission_id),
    event_type: String(row.event_type),
    actor_id: String(row.actor_id),
    data: parseJson(String(row.data_json), {}),
    created_at: String(row.created_at),
  };
}

function rowToCheckpoint(row: Record<string, unknown>): MissionCheckpointRecord {
  return {
    checkpoint_id: String(row.checkpoint_id),
    mission_id: String(row.mission_id),
    sequence: Number(row.sequence),
    state: parseJson(String(row.state_json), {}),
    created_at: String(row.created_at),
  };
}

function rowToContextEntry(row: Record<string, unknown>): ContextEntryRecord {
  return {
    entry_id: String(row.entry_id),
    owner_id: String(row.owner_id),
    scope: row.scope as ContextScope,
    project_id: (row.project_id as string | null) ?? null,
    mission_id: (row.mission_id as string | null) ?? null,
    conversation_id: (row.conversation_id as string | null) ?? null,
    agent_id: (row.agent_id as string | null) ?? null,
    title: String(row.title),
    content: String(row.content),
    tags: parseJson(String(row.tags_json), []),
    sensitivity: row.sensitivity as ContextEntryRecord['sensitivity'],
    source: String(row.source),
    confidence: Number(row.confidence),
    expires_at: (row.expires_at as string | null) ?? null,
    version: Number(row.version),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function rowToProvider(row: Record<string, unknown>): ModelProviderRecord {
  return {
    provider_id: String(row.provider_id),
    provider_type: row.provider_type as ModelProviderRecord['provider_type'],
    name: String(row.name),
    base_url: (row.base_url as string | null) ?? null,
    auth_secret_name: (row.auth_secret_name as string | null) ?? null,
    enabled: Number(row.enabled) === 1,
    health_status: row.health_status as ModelProviderRecord['health_status'],
    declared_capabilities: parseJson(String(row.declared_capabilities_json), []),
    verified_capabilities: parseJson(String(row.verified_capabilities_json), []),
    model_ids: parseJson(String(row.model_ids_json), []),
    model_metadata: parseJson(String(row.model_metadata_json ?? '{}'), {}),
    latency_ms: row.latency_ms === null ? null : Number(row.latency_ms),
    last_checked_at: (row.last_checked_at as string | null) ?? null,
    last_error: (row.last_error as string | null) ?? null,
    version: Number(row.version),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function rowToUsage(row: Record<string, unknown>): ProviderUsageRecord {
  return {
    usage_id: String(row.usage_id),
    provider_id: String(row.provider_id),
    model_id: String(row.model_id),
    request_count: Number(row.request_count),
    success_count: Number(row.success_count),
    failure_count: Number(row.failure_count),
    prompt_tokens: Number(row.prompt_tokens),
    completion_tokens: Number(row.completion_tokens),
    total_tokens: Number(row.total_tokens),
    latency_ms_total: Number(row.latency_ms_total),
    last_used_at: (row.last_used_at as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function rowToSchedule(row: Record<string, unknown>): MissionScheduleRecord {
  return {
    schedule_id: String(row.schedule_id),
    name: String(row.name),
    instruction: String(row.instruction),
    project_id: (row.project_id as string | null) ?? null,
    interval_seconds: Number(row.interval_seconds),
    next_run_at: String(row.next_run_at),
    enabled: Number(row.enabled) === 1,
    auto_start: Number(row.auto_start) === 1,
    last_mission_id: (row.last_mission_id as string | null) ?? null,
    last_run_at: (row.last_run_at as string | null) ?? null,
    created_by: String(row.created_by),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export class SqliteMissionStore implements MissionStore {
  private readonly db: DatabaseSync;

  constructor(options: { dbPath: string }) {
    const safePath = assertSafeDbPath(options.dbPath);
    this.db = new DatabaseSync(safePath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    applyStage3Migrations(this.db);
  }

  close(): void {
    this.db.close();
  }

  createMission(params: {
    mission: MissionRecord;
    steps: MissionStepRecord[];
    event: Omit<MissionEventRecord, 'event_id'>;
  }): { created: boolean; mission: MissionRecord; steps: MissionStepRecord[] } {
    if (params.mission.idempotency_key) {
      const existing = this.getMissionByIdempotencyKey(
        params.mission.owner_id,
        params.mission.idempotency_key,
      );
      if (existing) {
        return {
          created: false,
          mission: existing,
          steps: this.getMissionSteps(existing.mission_id),
        };
      }
    }

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const m = params.mission;
      this.db
        .prepare(
          `INSERT INTO missions (
            mission_id, owner_id, parent_mission_id, project_id, delegation_project_id,
            objective, instruction, mission_type, status, confidence, environment,
            autonomy_level, plan_json, clarification_questions_json, assumptions_json,
            required_capabilities_json, required_permissions_json, approval_checkpoints_json,
            acceptance_criteria_json, expected_outputs_json, context_snapshot_json,
            result_json, error_json, checkpoint_json, idempotency_key, version,
            created_at, updated_at, compiled_at, started_at, finished_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          m.mission_id,
          m.owner_id,
          m.parent_mission_id,
          m.project_id,
          m.delegation_project_id,
          m.objective,
          m.instruction,
          m.mission_type,
          m.status,
          m.confidence,
          m.environment,
          m.autonomy_level,
          JSON.stringify(m.plan),
          JSON.stringify(m.clarification_questions),
          JSON.stringify(m.assumptions),
          JSON.stringify(m.required_capabilities),
          JSON.stringify(m.required_permissions),
          JSON.stringify(m.approval_checkpoints),
          JSON.stringify(m.acceptance_criteria),
          JSON.stringify(m.expected_outputs),
          JSON.stringify(m.context_snapshot),
          m.result ? JSON.stringify(m.result) : null,
          m.error ? JSON.stringify(m.error) : null,
          m.checkpoint ? JSON.stringify(m.checkpoint) : null,
          m.idempotency_key,
          m.version,
          m.created_at,
          m.updated_at,
          m.compiled_at,
          m.started_at,
          m.finished_at,
        );

      const insertStep = this.db.prepare(
        `INSERT INTO mission_steps (
          step_id, mission_id, step_key, sequence, title, description, department,
          agent_id, action, status, depends_on_json, parallelizable, expected_output,
          acceptance_criteria_json, required_permissions_json, approval_checkpoint,
          selected_tools_json, context_entry_ids_json, delegation_task_id,
          orchestration_task_id, result_json, error_json, started_at, finished_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const step of params.steps) {
        insertStep.run(
          step.step_id,
          step.mission_id,
          step.key,
          step.sequence,
          step.title,
          step.description,
          step.department,
          step.agent_id,
          step.action,
          step.status,
          JSON.stringify(step.depends_on),
          step.parallelizable ? 1 : 0,
          step.expected_output,
          JSON.stringify(step.acceptance_criteria),
          JSON.stringify(step.required_permissions),
          step.approval_checkpoint ? 1 : 0,
          JSON.stringify(step.selected_tools),
          JSON.stringify(step.context_entry_ids),
          step.delegation_task_id,
          step.orchestration_task_id,
          step.result ? JSON.stringify(step.result) : null,
          step.error ? JSON.stringify(step.error) : null,
          step.started_at,
          step.finished_at,
          step.created_at,
          step.updated_at,
        );
      }

      this.appendMissionEvent(params.event);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      if (params.mission.idempotency_key) {
        const existing = this.getMissionByIdempotencyKey(
          params.mission.owner_id,
          params.mission.idempotency_key,
        );
        if (existing) {
          return {
            created: false,
            mission: existing,
            steps: this.getMissionSteps(existing.mission_id),
          };
        }
      }
      throw err;
    }

    return {
      created: true,
      mission: this.getMission(params.mission.mission_id, params.mission.owner_id)!,
      steps: this.getMissionSteps(params.mission.mission_id),
    };
  }

  getMission(missionId: string, ownerId: string): MissionRecord | null {
    const row = this.db
      .prepare('SELECT * FROM missions WHERE mission_id = ? AND owner_id = ?')
      .get(missionId, ownerId) as Record<string, unknown> | undefined;
    return row ? rowToMission(row) : null;
  }

  getMissionByIdempotencyKey(
    ownerId: string,
    idempotencyKey: string,
  ): MissionRecord | null {
    const row = this.db
      .prepare(
        'SELECT * FROM missions WHERE owner_id = ? AND idempotency_key = ?',
      )
      .get(ownerId, idempotencyKey) as Record<string, unknown> | undefined;
    return row ? rowToMission(row) : null;
  }

  listMissions(params: {
    ownerId: string;
    status?: MissionStatus;
    limit?: number;
  }): MissionRecord[] {
    const limit = Math.min(Math.max(params.limit ?? 50, 1), 200);
    const rows = params.status
      ? (this.db
          .prepare(
            'SELECT * FROM missions WHERE owner_id = ? AND status = ? ORDER BY updated_at DESC LIMIT ?',
          )
          .all(params.ownerId, params.status, limit) as Record<string, unknown>[])
      : (this.db
          .prepare(
            'SELECT * FROM missions WHERE owner_id = ? ORDER BY updated_at DESC LIMIT ?',
          )
          .all(params.ownerId, limit) as Record<string, unknown>[]);
    return rows.map(rowToMission);
  }

  listActiveMissions(ownerId: string): MissionRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM missions
         WHERE owner_id = ? AND status IN ('running', 'waiting_for_approval', 'paused')
         ORDER BY updated_at ASC`,
      )
      .all(ownerId) as Record<string, unknown>[];
    return rows.map(rowToMission);
  }

  updateMission(params: {
    missionId: string;
    ownerId: string;
    expectedVersion?: number;
    status?: MissionStatus;
    parentMissionId?: string | null;
    delegationProjectId?: string | null;
    plan?: MissionRecord['plan'];
    clarificationQuestions?: string[];
    assumptions?: string[];
    requiredCapabilities?: string[];
    requiredPermissions?: string[];
    approvalCheckpoints?: string[];
    acceptanceCriteria?: string[];
    expectedOutputs?: string[];
    contextSnapshot?: MissionRecord['context_snapshot'];
    result?: Record<string, unknown> | null;
    error?: MissionRecord['error'];
    checkpoint?: Record<string, unknown> | null;
    compiledAt?: string | null;
    startedAt?: string | null;
    finishedAt?: string | null;
    updatedAt: string;
  }): MissionRecord | null {
    const existing = this.getMission(params.missionId, params.ownerId);
    if (!existing) return null;
    if (
      params.expectedVersion !== undefined &&
      existing.version !== params.expectedVersion
    ) {
      return null;
    }
    this.db
      .prepare(
        `UPDATE missions SET
          status = ?, parent_mission_id = ?, delegation_project_id = ?, plan_json = ?,
          clarification_questions_json = ?, assumptions_json = ?,
          required_capabilities_json = ?, required_permissions_json = ?,
          approval_checkpoints_json = ?, acceptance_criteria_json = ?,
          expected_outputs_json = ?, context_snapshot_json = ?, result_json = ?,
          error_json = ?, checkpoint_json = ?, version = version + 1,
          compiled_at = ?, started_at = ?, finished_at = ?, updated_at = ?
         WHERE mission_id = ? AND owner_id = ?`,
      )
      .run(
        params.status ?? existing.status,
        params.parentMissionId !== undefined
          ? params.parentMissionId
          : existing.parent_mission_id,
        params.delegationProjectId !== undefined
          ? params.delegationProjectId
          : existing.delegation_project_id,
        JSON.stringify(params.plan ?? existing.plan),
        JSON.stringify(
          params.clarificationQuestions ?? existing.clarification_questions,
        ),
        JSON.stringify(params.assumptions ?? existing.assumptions),
        JSON.stringify(
          params.requiredCapabilities ?? existing.required_capabilities,
        ),
        JSON.stringify(params.requiredPermissions ?? existing.required_permissions),
        JSON.stringify(params.approvalCheckpoints ?? existing.approval_checkpoints),
        JSON.stringify(params.acceptanceCriteria ?? existing.acceptance_criteria),
        JSON.stringify(params.expectedOutputs ?? existing.expected_outputs),
        JSON.stringify(params.contextSnapshot ?? existing.context_snapshot),
        params.result !== undefined
          ? params.result === null
            ? null
            : JSON.stringify(params.result)
          : existing.result
            ? JSON.stringify(existing.result)
            : null,
        params.error !== undefined
          ? params.error === null
            ? null
            : JSON.stringify(params.error)
          : existing.error
            ? JSON.stringify(existing.error)
            : null,
        params.checkpoint !== undefined
          ? params.checkpoint === null
            ? null
            : JSON.stringify(params.checkpoint)
          : existing.checkpoint
            ? JSON.stringify(existing.checkpoint)
            : null,
        params.compiledAt !== undefined ? params.compiledAt : existing.compiled_at,
        params.startedAt !== undefined ? params.startedAt : existing.started_at,
        params.finishedAt !== undefined ? params.finishedAt : existing.finished_at,
        params.updatedAt,
        params.missionId,
        params.ownerId,
      );
    return this.getMission(params.missionId, params.ownerId);
  }

  replaceMissionSteps(missionId: string, steps: MissionStepRecord[]): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('DELETE FROM mission_steps WHERE mission_id = ?').run(missionId);
      const insertStep = this.db.prepare(
        `INSERT INTO mission_steps (
          step_id, mission_id, step_key, sequence, title, description, department,
          agent_id, action, status, depends_on_json, parallelizable, expected_output,
          acceptance_criteria_json, required_permissions_json, approval_checkpoint,
          selected_tools_json, context_entry_ids_json, delegation_task_id,
          orchestration_task_id, result_json, error_json, started_at, finished_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const step of steps) {
        insertStep.run(
          step.step_id,
          step.mission_id,
          step.key,
          step.sequence,
          step.title,
          step.description,
          step.department,
          step.agent_id,
          step.action,
          step.status,
          JSON.stringify(step.depends_on),
          step.parallelizable ? 1 : 0,
          step.expected_output,
          JSON.stringify(step.acceptance_criteria),
          JSON.stringify(step.required_permissions),
          step.approval_checkpoint ? 1 : 0,
          JSON.stringify(step.selected_tools),
          JSON.stringify(step.context_entry_ids),
          step.delegation_task_id,
          step.orchestration_task_id,
          step.result ? JSON.stringify(step.result) : null,
          step.error ? JSON.stringify(step.error) : null,
          step.started_at,
          step.finished_at,
          step.created_at,
          step.updated_at,
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  getMissionSteps(missionId: string): MissionStepRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM mission_steps WHERE mission_id = ? ORDER BY sequence ASC')
      .all(missionId) as Record<string, unknown>[];
    return rows.map(rowToStep);
  }

  getMissionStep(missionId: string, stepId: string): MissionStepRecord | null {
    const row = this.db
      .prepare(
        'SELECT * FROM mission_steps WHERE mission_id = ? AND step_id = ?',
      )
      .get(missionId, stepId) as Record<string, unknown> | undefined;
    return row ? rowToStep(row) : null;
  }

  updateMissionStep(params: {
    missionId: string;
    stepId: string;
    status?: MissionStepStatus;
    delegationTaskId?: string | null;
    orchestrationTaskId?: string | null;
    result?: Record<string, unknown> | null;
    error?: MissionStepRecord['error'];
    startedAt?: string | null;
    finishedAt?: string | null;
    updatedAt: string;
  }): MissionStepRecord | null {
    const existing = this.getMissionStep(params.missionId, params.stepId);
    if (!existing) return null;
    this.db
      .prepare(
        `UPDATE mission_steps SET
          status = ?, delegation_task_id = ?, orchestration_task_id = ?,
          result_json = ?, error_json = ?, started_at = ?, finished_at = ?, updated_at = ?
         WHERE mission_id = ? AND step_id = ?`,
      )
      .run(
        params.status ?? existing.status,
        params.delegationTaskId !== undefined
          ? params.delegationTaskId
          : existing.delegation_task_id,
        params.orchestrationTaskId !== undefined
          ? params.orchestrationTaskId
          : existing.orchestration_task_id,
        params.result !== undefined
          ? params.result === null
            ? null
            : JSON.stringify(params.result)
          : existing.result
            ? JSON.stringify(existing.result)
            : null,
        params.error !== undefined
          ? params.error === null
            ? null
            : JSON.stringify(params.error)
          : existing.error
            ? JSON.stringify(existing.error)
            : null,
        params.startedAt !== undefined ? params.startedAt : existing.started_at,
        params.finishedAt !== undefined ? params.finishedAt : existing.finished_at,
        params.updatedAt,
        params.missionId,
        params.stepId,
      );
    return this.getMissionStep(params.missionId, params.stepId);
  }

  appendMissionEvent(event: Omit<MissionEventRecord, 'event_id'>): MissionEventRecord {
    const result = this.db
      .prepare(
        `INSERT INTO mission_events (mission_id, event_type, actor_id, data_json, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        event.mission_id,
        event.event_type,
        event.actor_id,
        JSON.stringify(event.data),
        event.created_at,
      );
    const row = this.db
      .prepare('SELECT * FROM mission_events WHERE event_id = ?')
      .get(Number(result.lastInsertRowid)) as Record<string, unknown>;
    return rowToEvent(row);
  }

  listMissionEvents(
    missionId: string,
    afterEventId = 0,
    limit = 500,
  ): MissionEventRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM mission_events
         WHERE mission_id = ? AND event_id > ?
         ORDER BY event_id ASC LIMIT ?`,
      )
      .all(missionId, afterEventId, Math.min(Math.max(limit, 1), 2000)) as Record<
      string,
      unknown
    >[];
    return rows.map(rowToEvent);
  }

  addMissionCheckpoint(
    checkpoint: MissionCheckpointRecord,
  ): MissionCheckpointRecord {
    this.db
      .prepare(
        `INSERT INTO mission_checkpoints (checkpoint_id, mission_id, sequence, state_json, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        checkpoint.checkpoint_id,
        checkpoint.mission_id,
        checkpoint.sequence,
        JSON.stringify(checkpoint.state),
        checkpoint.created_at,
      );
    return checkpoint;
  }

  listMissionCheckpoints(
    missionId: string,
    limit = 50,
  ): MissionCheckpointRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM mission_checkpoints
         WHERE mission_id = ? ORDER BY sequence DESC LIMIT ?`,
      )
      .all(missionId, Math.min(Math.max(limit, 1), 200)) as Record<string, unknown>[];
    return rows.map(rowToCheckpoint);
  }

  createContextEntry(entry: ContextEntryRecord): ContextEntryRecord {
    this.db
      .prepare(
        `INSERT INTO context_entries (
          entry_id, owner_id, scope, project_id, mission_id, conversation_id,
          agent_id, title, content, tags_json, sensitivity, source, confidence,
          expires_at, version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        entry.entry_id,
        entry.owner_id,
        entry.scope,
        entry.project_id,
        entry.mission_id,
        entry.conversation_id,
        entry.agent_id,
        entry.title,
        entry.content,
        JSON.stringify(entry.tags),
        entry.sensitivity,
        entry.source,
        entry.confidence,
        entry.expires_at,
        entry.version,
        entry.created_at,
        entry.updated_at,
      );
    return this.getContextEntry(entry.entry_id, entry.owner_id)!;
  }

  getContextEntry(entryId: string, ownerId: string): ContextEntryRecord | null {
    const row = this.db
      .prepare('SELECT * FROM context_entries WHERE entry_id = ? AND owner_id = ?')
      .get(entryId, ownerId) as Record<string, unknown> | undefined;
    return row ? rowToContextEntry(row) : null;
  }

  listContextEntries(params: {
    ownerId: string;
    scopes?: ContextScope[];
    projectId?: string | null;
    missionId?: string | null;
    conversationId?: string | null;
    agentId?: string | null;
    includeRestricted?: boolean;
    limit?: number;
  }): ContextEntryRecord[] {
    const clauses = ['owner_id = ?'];
    const values: Array<string | number> = [params.ownerId];
    if (params.scopes && params.scopes.length > 0) {
      clauses.push(`scope IN (${params.scopes.map(() => '?').join(',')})`);
      values.push(...params.scopes);
    }
    if (params.projectId !== undefined) {
      if (params.projectId) {
        clauses.push('(project_id = ? OR project_id IS NULL)');
        values.push(params.projectId);
      } else {
        clauses.push('project_id IS NULL');
      }
    }
    if (params.missionId) {
      clauses.push('(mission_id = ? OR mission_id IS NULL)');
      values.push(params.missionId);
    }
    if (params.conversationId) {
      clauses.push('(conversation_id = ? OR conversation_id IS NULL)');
      values.push(params.conversationId);
    }
    if (params.agentId) {
      clauses.push('(agent_id = ? OR agent_id IS NULL)');
      values.push(params.agentId);
    }
    if (!params.includeRestricted) {
      clauses.push("sensitivity <> 'restricted'");
    }
    const limit = Math.min(Math.max(params.limit ?? 200, 1), 500);
    const rows = this.db
      .prepare(
        `SELECT * FROM context_entries WHERE ${clauses.join(' AND ')}
         ORDER BY updated_at DESC LIMIT ?`,
      )
      .all(...values, limit) as Record<string, unknown>[];
    return rows.map(rowToContextEntry);
  }

  updateContextEntry(params: {
    entryId: string;
    ownerId: string;
    expectedVersion?: number;
    title?: string;
    content?: string;
    tags?: string[];
    sensitivity?: ContextEntryRecord['sensitivity'];
    confidence?: number;
    expiresAt?: string | null;
    updatedAt: string;
  }): ContextEntryRecord | null {
    const existing = this.getContextEntry(params.entryId, params.ownerId);
    if (!existing) return null;
    if (
      params.expectedVersion !== undefined &&
      existing.version !== params.expectedVersion
    ) {
      return null;
    }
    this.db
      .prepare(
        `UPDATE context_entries SET
          title = ?, content = ?, tags_json = ?, sensitivity = ?, confidence = ?,
          expires_at = ?, version = version + 1, updated_at = ?
         WHERE entry_id = ? AND owner_id = ?`,
      )
      .run(
        params.title ?? existing.title,
        params.content ?? existing.content,
        JSON.stringify(params.tags ?? existing.tags),
        params.sensitivity ?? existing.sensitivity,
        params.confidence ?? existing.confidence,
        params.expiresAt !== undefined ? params.expiresAt : existing.expires_at,
        params.updatedAt,
        params.entryId,
        params.ownerId,
      );
    return this.getContextEntry(params.entryId, params.ownerId);
  }

  createProvider(provider: ModelProviderRecord): ModelProviderRecord {
    this.db
      .prepare(
        `INSERT INTO model_providers (
          provider_id, provider_type, name, base_url, auth_secret_name, enabled,
          health_status, declared_capabilities_json, verified_capabilities_json,
          model_ids_json, model_metadata_json, latency_ms, last_checked_at,
          last_error, version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        provider.provider_id,
        provider.provider_type,
        provider.name,
        provider.base_url,
        provider.auth_secret_name,
        provider.enabled ? 1 : 0,
        provider.health_status,
        JSON.stringify(provider.declared_capabilities),
        JSON.stringify(provider.verified_capabilities),
        JSON.stringify(provider.model_ids),
        JSON.stringify(provider.model_metadata),
        provider.latency_ms,
        provider.last_checked_at,
        provider.last_error,
        provider.version,
        provider.created_at,
        provider.updated_at,
      );
    return this.getProvider(provider.provider_id)!;
  }

  getProvider(providerId: string): ModelProviderRecord | null {
    const row = this.db
      .prepare('SELECT * FROM model_providers WHERE provider_id = ?')
      .get(providerId) as Record<string, unknown> | undefined;
    return row ? rowToProvider(row) : null;
  }

  listProviders(): ModelProviderRecord[] {
    const rows = this.db
      .prepare('SELECT * FROM model_providers ORDER BY provider_type ASC, name ASC')
      .all() as Record<string, unknown>[];
    return rows.map(rowToProvider);
  }

  updateProvider(params: {
    providerId: string;
    expectedVersion?: number;
    enabled?: boolean;
    healthStatus?: ModelProviderRecord['health_status'];
    declaredCapabilities?: ModelProviderRecord['declared_capabilities'];
    verifiedCapabilities?: ModelProviderRecord['verified_capabilities'];
    modelIds?: string[];
    modelMetadata?: ModelProviderRecord['model_metadata'];
    latencyMs?: number | null;
    lastCheckedAt?: string | null;
    lastError?: string | null;
    updatedAt: string;
  }): ModelProviderRecord | null {
    const existing = this.getProvider(params.providerId);
    if (!existing) return null;
    if (
      params.expectedVersion !== undefined &&
      existing.version !== params.expectedVersion
    ) {
      return null;
    }
    this.db
      .prepare(
        `UPDATE model_providers SET
          enabled = ?, health_status = ?, declared_capabilities_json = ?,
          verified_capabilities_json = ?, model_ids_json = ?, model_metadata_json = ?,
          latency_ms = ?, last_checked_at = ?, last_error = ?,
          version = version + 1, updated_at = ?
         WHERE provider_id = ?`,
      )
      .run(
        params.enabled === undefined ? (existing.enabled ? 1 : 0) : params.enabled ? 1 : 0,
        params.healthStatus ?? existing.health_status,
        JSON.stringify(params.declaredCapabilities ?? existing.declared_capabilities),
        JSON.stringify(params.verifiedCapabilities ?? existing.verified_capabilities),
        JSON.stringify(params.modelIds ?? existing.model_ids),
        JSON.stringify(params.modelMetadata ?? existing.model_metadata),
        params.latencyMs !== undefined ? params.latencyMs : existing.latency_ms,
        params.lastCheckedAt !== undefined
          ? params.lastCheckedAt
          : existing.last_checked_at,
        params.lastError !== undefined ? params.lastError : existing.last_error,
        params.updatedAt,
        params.providerId,
      );
    return this.getProvider(params.providerId);
  }

  recordProviderUsage(params: {
    providerId: string;
    modelId: string;
    success: boolean;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    latencyMs: number;
    usedAt: string;
  }): ProviderUsageRecord {
    const existing = this.db
      .prepare(
        'SELECT * FROM model_provider_usage WHERE provider_id = ? AND model_id = ?',
      )
      .get(params.providerId, params.modelId) as Record<string, unknown> | undefined;
    if (!existing) {
      const usageId = `usage_${crypto.randomUUID()}`;
      this.db
        .prepare(
          `INSERT INTO model_provider_usage (
            usage_id, provider_id, model_id, request_count, success_count,
            failure_count, prompt_tokens, completion_tokens, total_tokens,
            latency_ms_total, last_used_at, created_at, updated_at
          ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          usageId,
          params.providerId,
          params.modelId,
          params.success ? 1 : 0,
          params.success ? 0 : 1,
          params.promptTokens ?? 0,
          params.completionTokens ?? 0,
          params.totalTokens ?? 0,
          params.latencyMs,
          params.usedAt,
          params.usedAt,
          params.usedAt,
        );
      const row = this.db
        .prepare('SELECT * FROM model_provider_usage WHERE usage_id = ?')
        .get(usageId) as Record<string, unknown>;
      return rowToUsage(row);
    }
    this.db
      .prepare(
        `UPDATE model_provider_usage SET
          request_count = request_count + 1,
          success_count = success_count + ?,
          failure_count = failure_count + ?,
          prompt_tokens = prompt_tokens + ?,
          completion_tokens = completion_tokens + ?,
          total_tokens = total_tokens + ?,
          latency_ms_total = latency_ms_total + ?,
          last_used_at = ?, updated_at = ?
         WHERE provider_id = ? AND model_id = ?`,
      )
      .run(
        params.success ? 1 : 0,
        params.success ? 0 : 1,
        params.promptTokens ?? 0,
        params.completionTokens ?? 0,
        params.totalTokens ?? 0,
        params.latencyMs,
        params.usedAt,
        params.usedAt,
        params.providerId,
        params.modelId,
      );
    const row = this.db
      .prepare(
        'SELECT * FROM model_provider_usage WHERE provider_id = ? AND model_id = ?',
      )
      .get(params.providerId, params.modelId) as Record<string, unknown>;
    return rowToUsage(row);
  }

  listProviderUsage(providerId?: string): ProviderUsageRecord[] {
    const rows = providerId
      ? (this.db
          .prepare(
            'SELECT * FROM model_provider_usage WHERE provider_id = ? ORDER BY last_used_at DESC',
          )
          .all(providerId) as Record<string, unknown>[])
      : (this.db
          .prepare('SELECT * FROM model_provider_usage ORDER BY last_used_at DESC')
          .all() as Record<string, unknown>[]);
    return rows.map(rowToUsage);
  }

  createMissionSchedule(schedule: MissionScheduleRecord): MissionScheduleRecord {
    this.db
      .prepare(
        `INSERT INTO mission_schedules (
          schedule_id, name, instruction, project_id, interval_seconds,
          next_run_at, enabled, auto_start, last_mission_id, last_run_at,
          created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        schedule.schedule_id,
        schedule.name,
        schedule.instruction,
        schedule.project_id,
        schedule.interval_seconds,
        schedule.next_run_at,
        schedule.enabled ? 1 : 0,
        schedule.auto_start ? 1 : 0,
        schedule.last_mission_id,
        schedule.last_run_at,
        schedule.created_by,
        schedule.created_at,
        schedule.updated_at,
      );
    return this.getMissionSchedule(schedule.schedule_id)!;
  }

  getMissionSchedule(scheduleId: string): MissionScheduleRecord | null {
    const row = this.db
      .prepare('SELECT * FROM mission_schedules WHERE schedule_id = ?')
      .get(scheduleId) as Record<string, unknown> | undefined;
    return row ? rowToSchedule(row) : null;
  }

  listMissionSchedules(ownerId: string): MissionScheduleRecord[] {
    const rows = this.db
      .prepare(
        'SELECT * FROM mission_schedules WHERE created_by = ? ORDER BY created_at DESC',
      )
      .all(ownerId) as Record<string, unknown>[];
    return rows.map(rowToSchedule);
  }

  listDueMissionSchedules(nowIso: string): MissionScheduleRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM mission_schedules
         WHERE enabled = 1 AND next_run_at <= ? ORDER BY next_run_at ASC`,
      )
      .all(nowIso) as Record<string, unknown>[];
    return rows.map(rowToSchedule);
  }

  updateMissionSchedule(params: {
    scheduleId: string;
    nextRunAt?: string;
    enabled?: boolean;
    lastMissionId?: string | null;
    lastRunAt?: string | null;
    updatedAt: string;
  }): MissionScheduleRecord | null {
    const existing = this.getMissionSchedule(params.scheduleId);
    if (!existing) return null;
    this.db
      .prepare(
        `UPDATE mission_schedules SET
          next_run_at = ?, enabled = ?, last_mission_id = ?, last_run_at = ?, updated_at = ?
         WHERE schedule_id = ?`,
      )
      .run(
        params.nextRunAt ?? existing.next_run_at,
        params.enabled === undefined ? (existing.enabled ? 1 : 0) : params.enabled ? 1 : 0,
        params.lastMissionId !== undefined
          ? params.lastMissionId
          : existing.last_mission_id,
        params.lastRunAt !== undefined ? params.lastRunAt : existing.last_run_at,
        params.updatedAt,
        params.scheduleId,
      );
    return this.getMissionSchedule(params.scheduleId);
  }
}
