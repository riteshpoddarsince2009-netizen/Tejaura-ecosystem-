import crypto from 'node:crypto';

import type { Express, Request, RequestHandler, Response } from 'express';

import type {
  AutonomyLevel,
  ExecutionEnvironment,
} from '../../contracts/types/index.ts';
import type { AuditLogger } from '../../core/audit/index.ts';
import type { authorizeRbac } from '../../core/rbac/index.ts';
import type { AuthenticatedSessionContext } from '../../core/auth/index.ts';
import type { ToolSelector } from '../../agents/index.ts';
import type { ContextService, ContextScope } from '../context/index.ts';
import {
  MISSION_STATUSES,
  type CeoOrchestrator,
  type MissionCompiler,
  type MissionRuntime,
  type MissionStatus,
  type SqliteMissionStore,
} from '../missions/index.ts';
import { CONTEXT_SCOPES } from '../context/index.ts';
import type { ProviderIntelligence } from '../../intelligence/providers/index.ts';

type Permission = Parameters<typeof authorizeRbac>[0]['permission'];

interface AuthedRequest extends Request {
  tejauraSession?: AuthenticatedSessionContext;
  tejauraCorrelationId?: string;
}

export interface M2RouteDependencies {
  app: Express;
  requireOwnerAuth: (permission: Permission) => RequestHandler;
  missionCompiler: MissionCompiler;
  ceoOrchestrator: CeoOrchestrator;
  missionRuntime: MissionRuntime;
  missionStore: SqliteMissionStore;
  contextService: ContextService;
  toolSelector: ToolSelector;
  providerIntelligence: ProviderIntelligence;
  getApproval: (approvalId: string) => unknown;
  auditLogger: AuditLogger;
  systemConfig: unknown;
  clock: () => Date;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeString(value: unknown, minLen: number, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length < minLen || trimmed.length > maxLen) return null;
  return trimmed;
}

function sendMissionOperation<T>(
  res: Response,
  outcome: {
    ok: boolean;
    data?: T;
    code?: string;
    error?: string;
    http_status?: number;
  },
  successStatus = 200,
): void {
  if (!outcome.ok) {
    res.status(outcome.http_status ?? 400).json({
      ok: false,
      code: outcome.code ?? 'MISSION_OPERATION_FAILED',
      error: outcome.error ?? 'Mission operation failed.',
    });
    return;
  }
  res.status(successStatus).json({ ok: true, ...(outcome.data as object) });
}

export function registerM2Routes(deps: M2RouteDependencies): void {
  const {
    app,
    requireOwnerAuth,
    missionCompiler,
    ceoOrchestrator,
    missionRuntime,
    missionStore,
    contextService,
    toolSelector,
    providerIntelligence,
    getApproval,
    auditLogger,
    systemConfig,
    clock,
  } = deps;

  app.post(
    '/api/missions/compile',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Mission payload must be a JSON object.' });
        return;
      }
      const instruction = sanitizeString(req.body.instruction, 8, 8_000);
      if (!instruction) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_INSTRUCTION', error: 'instruction must be 8-8,000 characters.' });
        return;
      }
      const environment = ['sandbox', 'local', 'staging', 'production'].includes(String(req.body.environment))
        ? (req.body.environment as ExecutionEnvironment)
        : undefined;
      const autonomyLevel = ['L0', 'L1', 'L2', 'L3', 'L4'].includes(String(req.body.autonomy_level))
        ? (req.body.autonomy_level as AutonomyLevel)
        : undefined;
      const outcome = missionCompiler.compile(
        {
          instruction,
          project_id: sanitizeString(req.body.project_id, 2, 128) ?? null,
          conversation_id: sanitizeString(req.body.conversation_id, 2, 128) ?? null,
          environment,
          autonomy_level: autonomyLevel,
          idempotency_key: sanitizeString(req.body.idempotency_key, 2, 200) ?? null,
          parent_mission_id: sanitizeString(req.body.parent_mission_id, 2, 128) ?? null,
          priority:
            typeof req.body.priority === 'number' ? req.body.priority : undefined,
          deadline_at:
            sanitizeString(req.body.deadline_at, 10, 40) ?? undefined,
          workspace_files: Array.isArray(req.body.workspace_files)
            ? req.body.workspace_files
                .filter(
                  (file: unknown): file is { path: string; content: string } =>
                    isPlainObject(file) &&
                    typeof file.path === 'string' &&
                    typeof file.content === 'string',
                )
                .slice(0, 20)
            : undefined,
          test_command:
            sanitizeString(req.body.test_command, 1, 200) ?? undefined,
        },
        {
          actor: req.tejauraSession!.toPolicyActor(),
          correlation_id: req.tejauraCorrelationId ?? 'corr_mission_compile',
        },
      );
      if (!outcome.ok) {
        res.status(outcome.code === 'MISSION_PLAN_FAILED' ? 422 : 400).json({
          ok: false,
          code: outcome.code,
          error: outcome.error,
          clarification_questions: outcome.clarification_questions ?? [],
        });
        return;
      }
      res.status(outcome.duplicate ? 200 : 201).json({
        ok: true,
        duplicate: outcome.duplicate,
        mission: outcome.mission,
        steps: outcome.steps,
        plan: outcome.mission.plan,
        clarification_questions: outcome.clarification_questions,
        schedule: outcome.schedule,
      });
    },
  );

  app.post(
    '/api/missions/trigger',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Event payload must be a JSON object.' });
        return;
      }
      const instruction = sanitizeString(req.body.instruction, 8, 8_000);
      const eventId = sanitizeString(req.body.event_id, 2, 200);
      if (!instruction) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_INSTRUCTION', error: 'instruction must be 8-8,000 characters.' });
        return;
      }
      const compiled = missionCompiler.compile(
        {
          instruction,
          project_id: sanitizeString(req.body.project_id, 2, 128) ?? null,
          idempotency_key: eventId ? `event:${eventId}` : null,
          create_schedule: false,
        },
        {
          actor: req.tejauraSession!.toPolicyActor(),
          correlation_id: req.tejauraCorrelationId ?? 'corr_mission_event',
        },
      );
      if (!compiled.ok) {
        res.status(400).json({ ok: false, code: compiled.code, error: compiled.error });
        return;
      }
      let started: unknown = null;
      if (req.body.auto_start === true && compiled.mission.status === 'compiled') {
        const startOutcome = ceoOrchestrator.startMission(compiled.mission.mission_id, {
          expected_version: compiled.mission.version,
          actor: req.tejauraSession!.toPolicyActor(),
          correlation_id: req.tejauraCorrelationId ?? 'corr_mission_event_start',
        });
        if (!startOutcome.ok) {
          res.status(startOutcome.http_status ?? 400).json({
            ok: false,
            code: startOutcome.code,
            error: startOutcome.error,
            mission: compiled.mission,
          });
          return;
        }
        started = startOutcome.data;
      }
      res.status(compiled.duplicate ? 200 : 201).json({
        ok: true,
        duplicate: compiled.duplicate,
        event_id: eventId ?? null,
        mission: compiled.mission,
        started,
      });
    },
  );

  app.get(
    '/api/missions/metrics',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      res.json({
        ok: true,
        metrics: ceoOrchestrator.getMetrics(req.tejauraSession!.owner_id),
        runtime: missionRuntime.getStatus(),
      });
    },
  );

  app.get(
    '/api/missions/schedules',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      res.json({
        ok: true,
        schedules: ceoOrchestrator.listMissionSchedules(req.tejauraSession!.owner_id),
      });
    },
  );

  app.post(
    '/api/missions/schedules/:id/toggle',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      const scheduleId = sanitizeString(req.params.id, 2, 128);
      if (!scheduleId || !isPlainObject(req.body) || typeof req.body.enabled !== 'boolean') {
        res.status(400).json({ ok: false, code: 'INVALID_SCHEDULE_UPDATE', error: 'Schedule ID and boolean enabled are required.' });
        return;
      }
      const outcome = ceoOrchestrator.toggleMissionSchedule(
        scheduleId,
        req.body.enabled,
        req.tejauraSession!.owner_id,
      );
      sendMissionOperation(res, outcome);
    },
  );

  app.get(
    '/api/missions',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      const status =
        typeof req.query.status === 'string' &&
        (MISSION_STATUSES as readonly string[]).includes(req.query.status)
          ? (req.query.status as MissionStatus)
          : undefined;
      res.json({
        ok: true,
        missions: ceoOrchestrator.listMissions(req.tejauraSession!.owner_id, status),
      });
    },
  );

  app.get(
    '/api/missions/:id',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      const missionId = sanitizeString(req.params.id, 2, 128);
      if (!missionId) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_ID', error: 'Valid mission ID required.' });
        return;
      }
      const outcome = ceoOrchestrator.getMissionDetail(
        missionId,
        req.tejauraSession!.owner_id,
      );
      sendMissionOperation(res, outcome);
    },
  );

  app.get(
    '/api/missions/:id/events',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      const missionId = sanitizeString(req.params.id, 2, 128);
      const after = typeof req.query.after_event_id === 'string'
        ? Number(req.query.after_event_id)
        : 0;
      if (!missionId) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_ID', error: 'Valid mission ID required.' });
        return;
      }
      const outcome = ceoOrchestrator.listMissionEvents(
        missionId,
        req.tejauraSession!.owner_id,
        Number.isFinite(after) ? Math.max(0, Math.round(after)) : 0,
      );
      if (!outcome.ok) {
        res.status(outcome.http_status ?? 400).json({
          ok: false,
          code: outcome.code,
          error: outcome.error,
        });
        return;
      }
      res.json({ ok: true, events: outcome.data });
    },
  );

  app.get(
    '/api/missions/:id/events/stream',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      const missionId = sanitizeString(req.params.id, 2, 128);
      if (!missionId) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_ID', error: 'Valid mission ID required.' });
        return;
      }
      const ownerId = req.tejauraSession!.owner_id;
      const initial = ceoOrchestrator.getMissionDetail(missionId, ownerId);
      if (!initial.ok) {
        res.status(initial.http_status ?? 404).json({
          ok: false,
          code: initial.code,
          error: initial.error,
        });
        return;
      }
      const rawAfter = Number(req.query.after_event_id ?? req.headers['last-event-id'] ?? 0);
      let afterEventId = Number.isFinite(rawAfter) ? Math.max(0, Math.round(rawAfter)) : 0;
      res.status(200).set({
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders?.();
      res.write(
        `event: mission.snapshot\ndata: ${JSON.stringify({
          mission: initial.data.mission,
          steps: initial.data.steps,
          progress: initial.data.progress,
          checkpoints: initial.data.checkpoints,
        })}\n\n`,
      );

      let closed = false;
      let lastWriteAt = Date.now();
      const writeEvents = (): void => {
        if (closed) return;
        const events = missionStore.listMissionEvents(missionId, afterEventId, 500);
        for (const event of events) {
          res.write(`id: ${event.event_id}\nevent: mission_event\ndata: ${JSON.stringify(event)}\n\n`);
          afterEventId = event.event_id;
          lastWriteAt = Date.now();
        }
        const mission = missionStore.getMission(missionId, ownerId);
        if (!mission) {
          res.write('event: mission.error\ndata: {"code":"MISSION_NOT_FOUND"}\n\n');
          cleanup();
          res.end();
          return;
        }
        if (['completed', 'failed', 'cancelled'].includes(mission.status)) {
          res.write(
            `event: mission.terminal\ndata: ${JSON.stringify({
              mission_id: mission.mission_id,
              status: mission.status,
              result: mission.result,
              error: mission.error,
              finished_at: mission.finished_at,
            })}\n\n`,
          );
          cleanup();
          res.end();
          return;
        }
        if (Date.now() - lastWriteAt >= 15_000) {
          res.write(': heartbeat\n\n');
          lastWriteAt = Date.now();
        }
      };
      const timer = setInterval(writeEvents, 1_000);
      const cleanup = (): void => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
      };
      req.on('close', cleanup);
      writeEvents();
    },
  );

  app.post(
    '/api/missions/:id/start',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      const missionId = sanitizeString(req.params.id, 2, 128);
      if (!missionId) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_ID', error: 'Valid mission ID required.' });
        return;
      }
      const expectedVersion =
        isPlainObject(req.body) && typeof req.body.expected_version === 'number'
          ? Math.round(req.body.expected_version)
          : undefined;
      const outcome = ceoOrchestrator.startMission(missionId, {
        expected_version: expectedVersion,
        actor: req.tejauraSession!.toPolicyActor(),
        correlation_id: req.tejauraCorrelationId ?? 'corr_mission_start',
      });
      sendMissionOperation(res, outcome, 202);
    },
  );

  app.post(
    '/api/missions/:id/correct',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      const missionId = sanitizeString(req.params.id, 2, 128);
      const instruction = isPlainObject(req.body)
        ? sanitizeString(req.body.instruction, 8, 8_000)
        : null;
      if (!missionId || !instruction) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_CORRECTION', error: 'Mission ID and 8-8,000 character correction are required.' });
        return;
      }
      const outcome = missionCompiler.compile(
        {
          instruction,
          parent_mission_id: missionId,
          idempotency_key: null,
        },
        {
          actor: req.tejauraSession!.toPolicyActor(),
          correlation_id: req.tejauraCorrelationId ?? 'corr_mission_correct',
        },
      );
      if (!outcome.ok) {
        res.status(outcome.code === 'MISSION_CORRECTION_NOT_ALLOWED' ? 409 : 400).json({
          ok: false,
          code: outcome.code,
          error: outcome.error,
        });
        return;
      }
      res.status(201).json({
        ok: true,
        mission: outcome.mission,
        steps: outcome.steps,
        plan: outcome.mission.plan,
        clarification_questions: outcome.clarification_questions,
      });
    },
  );

  app.post(
    '/api/missions/:id/cancel',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      const missionId = sanitizeString(req.params.id, 2, 128);
      if (!missionId) {
        res.status(400).json({ ok: false, code: 'INVALID_MISSION_ID', error: 'Valid mission ID required.' });
        return;
      }
      const reason = isPlainObject(req.body)
        ? sanitizeString(req.body.reason, 2, 500) ?? 'Mission cancelled by owner.'
        : 'Mission cancelled by owner.';
      const outcome = ceoOrchestrator.cancelMission(
        missionId,
        req.tejauraSession!.toPolicyActor(),
        req.tejauraCorrelationId ?? 'corr_mission_cancel',
        reason,
      );
      sendMissionOperation(res, outcome);
    },
  );

  app.get(
    '/api/context',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      const scope =
        typeof req.query.scope === 'string' &&
        (CONTEXT_SCOPES as readonly string[]).includes(req.query.scope)
          ? (req.query.scope as ContextScope)
          : undefined;
      res.json({
        ok: true,
        entries: contextService.list(req.tejauraSession!.owner_id, {
          scopes: scope ? [scope] : undefined,
          projectId:
            typeof req.query.project_id === 'string'
              ? req.query.project_id.trim()
              : undefined,
          limit: 100,
        }),
      });
    },
  );

  app.post(
    '/api/context',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Context payload must be a JSON object.' });
        return;
      }
      const scope =
        typeof req.body.scope === 'string' &&
        (CONTEXT_SCOPES as readonly string[]).includes(req.body.scope)
          ? (req.body.scope as ContextScope)
          : null;
      if (!scope) {
        res.status(400).json({ ok: false, code: 'INVALID_CONTEXT_SCOPE', error: 'Valid context scope required.' });
        return;
      }
      const outcome = contextService.remember(
        {
          scope,
          title: sanitizeString(req.body.title, 2, 200) ?? '',
          content: sanitizeString(req.body.content, 1, 20_000) ?? '',
          tags: Array.isArray(req.body.tags)
            ? req.body.tags.filter((tag): tag is string => typeof tag === 'string')
            : [],
          project_id: sanitizeString(req.body.project_id, 2, 128) ?? null,
          mission_id: sanitizeString(req.body.mission_id, 2, 128) ?? null,
          conversation_id: sanitizeString(req.body.conversation_id, 2, 128) ?? null,
          sensitivity: ['public', 'internal', 'confidential', 'restricted'].includes(String(req.body.sensitivity))
            ? (req.body.sensitivity as 'public' | 'internal' | 'confidential' | 'restricted')
            : 'internal',
          source: sanitizeString(req.body.source, 2, 200) ?? 'owner',
          confidence:
            typeof req.body.confidence === 'number'
              ? Math.min(1, Math.max(0, req.body.confidence))
              : 0.5,
        },
        {
          actor: req.tejauraSession!.toPolicyActor(),
          owner_id: req.tejauraSession!.owner_id,
          correlation_id: req.tejauraCorrelationId ?? 'corr_context_write',
        },
      );
      if (!outcome.ok) {
        res.status(400).json({ ok: false, code: outcome.code, error: outcome.error });
        return;
      }
      res.status(201).json({ ok: true, entry: outcome.entry });
    },
  );

  app.get(
    '/api/context/retrieve',
    requireOwnerAuth('governance:read'),
    (req: AuthedRequest, res: Response) => {
      const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!query) {
        res.status(400).json({ ok: false, code: 'INVALID_CONTEXT_QUERY', error: 'q query parameter is required.' });
        return;
      }
      const rawLimit = typeof req.query.limit === 'string' ? Number(req.query.limit) : 8;
      const selection = contextService.retrieve(
        {
          actor: req.tejauraSession!.toPolicyActor(),
          owner_id: req.tejauraSession!.owner_id,
          correlation_id: req.tejauraCorrelationId ?? 'corr_context_retrieve',
        },
        {
          query,
          project_id: typeof req.query.project_id === 'string' ? req.query.project_id : null,
          limit: Number.isFinite(rawLimit) ? rawLimit : 8,
          max_chars: 8_000,
          include_restricted: true,
        },
      );
      res.json({ ok: true, selection });
    },
  );

  app.patch(
    '/api/context/:id',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      const entryId = sanitizeString(req.params.id, 2, 128);
      if (!entryId || !isPlainObject(req.body)) {
        res.status(400).json({ ok: false, code: 'INVALID_CONTEXT_UPDATE', error: 'Context ID and JSON body required.' });
        return;
      }
      const outcome = contextService.update(
        {
          entry_id: entryId,
          expected_version:
            typeof req.body.expected_version === 'number'
              ? Math.round(req.body.expected_version)
              : undefined,
          title: sanitizeString(req.body.title, 2, 200) ?? undefined,
          content: sanitizeString(req.body.content, 1, 20_000) ?? undefined,
          tags: Array.isArray(req.body.tags)
            ? req.body.tags.filter((tag): tag is string => typeof tag === 'string')
            : undefined,
          sensitivity: ['public', 'internal', 'confidential', 'restricted'].includes(String(req.body.sensitivity))
            ? (req.body.sensitivity as 'public' | 'internal' | 'confidential' | 'restricted')
            : undefined,
          confidence:
            typeof req.body.confidence === 'number'
              ? Math.min(1, Math.max(0, req.body.confidence))
              : undefined,
        },
        {
          actor: req.tejauraSession!.toPolicyActor(),
          owner_id: req.tejauraSession!.owner_id,
          correlation_id: req.tejauraCorrelationId ?? 'corr_context_update',
        },
      );
      if (!outcome.ok) {
        res
          .status(
            outcome.code === 'VERSION_CONFLICT'
              ? 409
              : outcome.code === 'CONTEXT_NOT_FOUND'
                ? 404
                : 400,
          )
          .json({ ok: false, code: outcome.code, error: outcome.error });
        return;
      }
      res.json({ ok: true, entry: outcome.entry });
    },
  );

  app.get(
    '/api/tools',
    requireOwnerAuth('governance:read'),
    (_req: Request, res: Response) => {
      res.json({
        ok: true,
        tools: toolSelector.listTools(),
        verification: toolSelector.verifyAll(),
      });
    },
  );

  app.get(
    '/api/providers',
    requireOwnerAuth('governance:read'),
    (_req: Request, res: Response) => {
      res.json({
        ok: true,
        providers: providerIntelligence.listProviders(),
        usage: providerIntelligence.getUsage(),
      });
    },
  );

  app.post(
    '/api/providers',
    requireOwnerAuth('model:registry:write'),
    (req: AuthedRequest, res: Response) => {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Provider payload must be a JSON object.' });
        return;
      }
      const providerType = String(req.body.provider_type);
      if (!['openai_compatible', 'gemini', 'groq', 'custom'].includes(providerType)) {
        res.status(400).json({ ok: false, code: 'INVALID_PROVIDER_TYPE', error: 'provider_type must be openai_compatible, gemini, groq, or custom.' });
        return;
      }
      const outcome = providerIntelligence.registerProvider(
        {
          provider_type: providerType as 'openai_compatible' | 'gemini' | 'groq' | 'custom',
          name: sanitizeString(req.body.name, 2, 120) ?? '',
          base_url: sanitizeString(req.body.base_url, 8, 500) ?? '',
          auth_secret_name: sanitizeString(req.body.auth_secret_name, 3, 128) ?? null,
          declared_capabilities: Array.isArray(req.body.declared_capabilities)
            ? req.body.declared_capabilities
            : [],
          model_ids: Array.isArray(req.body.model_ids)
            ? req.body.model_ids.filter((id): id is string => typeof id === 'string')
            : [],
          model_metadata: isPlainObject(req.body.model_metadata)
            ? (req.body.model_metadata as never)
            : ({} as never),
          enabled: req.body.enabled === true,
        },
        {
          actor: req.tejauraSession!.toPolicyActor(),
          correlation_id: req.tejauraCorrelationId ?? 'corr_provider_register',
        },
      );
      if (!outcome.ok) {
        res.status(400).json({ ok: false, code: outcome.code, error: outcome.error });
        return;
      }
      res.status(201).json({ ok: true, provider: outcome.provider });
    },
  );

  app.post(
    '/api/providers/route',
    requireOwnerAuth('governance:read'),
    (req: Request, res: Response) => {
      if (!isPlainObject(req.body)) {
        res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'Routing payload must be a JSON object.' });
        return;
      }
      const decision = providerIntelligence.route({
        task_id: sanitizeString(req.body.task_id, 2, 128) ?? `route_${crypto.randomUUID()}`,
        required_capabilities: Array.isArray(req.body.required_capabilities)
          ? (req.body.required_capabilities as never[])
          : ['chat'],
        min_context_length:
          typeof req.body.min_context_length === 'number'
            ? Math.max(0, Math.round(req.body.min_context_length))
            : 0,
        priority:
          req.body.priority === 'low' || req.body.priority === 'high'
            ? req.body.priority
            : 'normal',
        preferred_model_id: sanitizeString(req.body.preferred_model_id, 2, 200) ?? undefined,
        preferred_provider_id: sanitizeString(req.body.preferred_provider_id, 2, 128) ?? undefined,
        allow_queue: req.body.allow_queue === true,
      });
      res.json({ ok: true, decision });
    },
  );

  app.post(
    '/api/providers/:id/health-check',
    requireOwnerAuth('model:discover:local'),
    async (req: Request, res: Response) => {
      const providerId = sanitizeString(req.params.id, 2, 128);
      if (!providerId) {
        res.status(400).json({ ok: false, code: 'INVALID_PROVIDER_ID', error: 'Valid provider ID required.' });
        return;
      }
      try {
        const report = await providerIntelligence.healthCheck(providerId);
        res.json({ ok: true, report });
      } catch (err) {
        res.status(502).json({
          ok: false,
          code: 'PROVIDER_HEALTH_CHECK_FAILED',
          error: err instanceof Error ? err.message : 'Provider health check failed.',
        });
      }
    },
  );

  app.post(
    '/api/providers/:id/verify',
    requireOwnerAuth('model:registry:write'),
    async (req: Request, res: Response) => {
      const providerId = sanitizeString(req.params.id, 2, 128);
      const modelId = isPlainObject(req.body)
        ? sanitizeString(req.body.model_id, 1, 200)
        : null;
      if (!providerId || !modelId) {
        res.status(400).json({ ok: false, code: 'INVALID_PROVIDER_VERIFICATION', error: 'Provider ID and model_id required.' });
        return;
      }
      try {
        const report = await providerIntelligence.verifyModel(providerId, modelId);
        res.status(report.verified ? 200 : 422).json({ ok: report.verified, report });
      } catch (err) {
        res.status(502).json({
          ok: false,
          code: 'PROVIDER_VERIFICATION_FAILED',
          error: err instanceof Error ? err.message : 'Provider verification failed.',
        });
      }
    },
  );

  app.post(
    '/api/providers/:id/toggle',
    requireOwnerAuth('model:registry:write'),
    (req: Request, res: Response) => {
      const providerId = sanitizeString(req.params.id, 2, 128);
      if (!providerId || !isPlainObject(req.body) || typeof req.body.enabled !== 'boolean') {
        res.status(400).json({ ok: false, code: 'INVALID_PROVIDER_UPDATE', error: 'Provider ID and boolean enabled required.' });
        return;
      }
      const provider = missionStore.updateProvider({
        providerId,
        enabled: req.body.enabled,
        updatedAt: clock().toISOString(),
      });
      if (!provider) {
        res.status(404).json({ ok: false, code: 'PROVIDER_NOT_FOUND', error: 'Provider not found.' });
        return;
      }
      res.json({ ok: true, provider });
    },
  );

  app.post(
    '/api/providers/invoke',
    requireOwnerAuth('governance:write'),
    async (req: AuthedRequest, res: Response) => {
      if (!isPlainObject(req.body) || !isPlainObject(req.body.routing) || !isPlainObject(req.body.inference)) {
        res.status(400).json({ ok: false, code: 'INVALID_BODY', error: 'routing and inference objects are required.' });
        return;
      }
      const approvalId = sanitizeString(req.body.approval_id, 2, 128);
      const approval = approvalId ? getApproval(approvalId) : null;
      try {
        const outcome = await providerIntelligence.invoke(
          {
            task_id:
              sanitizeString(req.body.routing.task_id, 2, 128) ??
              `invoke_${crypto.randomUUID()}`,
            required_capabilities: Array.isArray(req.body.routing.required_capabilities)
              ? (req.body.routing.required_capabilities as never[])
              : ['chat'],
            min_context_length:
              typeof req.body.routing.min_context_length === 'number'
                ? Math.max(0, Math.round(req.body.routing.min_context_length))
                : 0,
            priority:
              req.body.routing.priority === 'low' || req.body.routing.priority === 'high'
                ? req.body.routing.priority
                : 'normal',
            preferred_model_id:
              sanitizeString(req.body.routing.preferred_model_id, 2, 200) ?? undefined,
            preferred_provider_id:
              sanitizeString(req.body.routing.preferred_provider_id, 2, 128) ?? undefined,
            excluded_model_ids: Array.isArray(req.body.routing.excluded_model_ids)
              ? req.body.routing.excluded_model_ids.filter(
                  (id: unknown): id is string => typeof id === 'string',
                )
              : undefined,
          },
          {
            messages: Array.isArray(req.body.inference.messages)
              ? req.body.inference.messages
              : [],
            max_tokens:
              typeof req.body.inference.max_tokens === 'number'
                ? Math.round(req.body.inference.max_tokens)
                : undefined,
            temperature:
              typeof req.body.inference.temperature === 'number'
                ? req.body.inference.temperature
                : undefined,
            timeout_ms:
              typeof req.body.inference.timeout_ms === 'number'
                ? Math.round(req.body.inference.timeout_ms)
                : undefined,
          },
          {
            actor: req.tejauraSession!.toPolicyActor(),
            declared_scopes: [
              'model:invoke:local',
              'model:invoke:remote',
              'net:egress:approved',
            ],
            environment: 'local',
            approval: approval as never,
            system_config: systemConfig,
            audit_logger: auditLogger,
            correlation_id: req.tejauraCorrelationId ?? 'corr_provider_invoke',
            now: clock(),
          },
        );
        res.status(outcome.ok ? 200 : outcome.decision.decision === 'approval_required' ? 409 : 422).json(outcome);
      } catch (err) {
        res.status(502).json({
          ok: false,
          code: 'PROVIDER_INVOKE_FAILED',
          error: err instanceof Error ? err.message : 'Provider invocation failed.',
        });
      }
    },
  );

  app.get(
    '/api/runtime/status',
    requireOwnerAuth('governance:read'),
    (_req: Request, res: Response) => {
      res.json({ ok: true, runtime: missionRuntime.getStatus() });
    },
  );

  app.post(
    '/api/runtime/pause',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      const reason = isPlainObject(req.body)
        ? sanitizeString(req.body.reason, 2, 500) ?? 'Emergency pause requested by owner.'
        : 'Emergency pause requested by owner.';
      missionRuntime.pause(reason, req.tejauraSession!.owner_id);
      res.json({ ok: true, runtime: missionRuntime.getStatus() });
    },
  );

  app.post(
    '/api/runtime/resume',
    requireOwnerAuth('governance:write'),
    (req: AuthedRequest, res: Response) => {
      missionRuntime.resume(req.tejauraSession!.owner_id);
      res.json({ ok: true, runtime: missionRuntime.getStatus() });
    },
  );

  app.post(
    '/api/runtime/tick',
    requireOwnerAuth('governance:write'),
    async (_req: Request, res: Response) => {
      try {
        const report = await missionRuntime.tick();
        res.json({ ok: true, report });
      } catch (err) {
        res.status(500).json({
          ok: false,
          code: 'RUNTIME_TICK_FAILED',
          error: err instanceof Error ? err.message : 'Runtime tick failed.',
        });
      }
    },
  );
}
