import crypto from 'node:crypto';

import type { AuditLogger } from '../../core/audit/index.ts';
import type { MissionStore } from '../missions/mission-store.ts';
import type {
  ContextEntryRecord,
  ContextRetrievalOptions,
  ContextScope,
  ContextSelection,
  ContextServiceContext,
  ContextUpdateInput,
  ContextWriteInput,
} from './context-types.ts';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our',
  'their', 'about', 'after', 'before', 'should', 'would', 'could', 'must',
  'will', 'have', 'has', 'are', 'was', 'were', 'not', 'but', 'all', 'any',
  'can', 'may', 'use', 'using', 'make', 'made', 'need', 'needs', 'owner',
]);

const SECRET_LIKE_PATTERNS = [
  /^Bearer\s+\S+/i,
  /sk-[A-Za-z0-9_-]{16,}/,
  /AIza[0-9A-Za-z_-]{20,}/,
  /gh[pousr]_[A-Za-z0-9]{20,}/,
  /-----BEGIN\s+[A-Z ]*PRIVATE KEY-----/,
  /(password|passphrase|api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret)\s*[:=]\s*\S+/i,
];

const SCOPE_WEIGHT: Record<ContextScope, number> = {
  owner: 1.2,
  company: 1.15,
  business: 1.1,
  project: 1.0,
  conversation: 0.9,
  mission: 1.0,
  task: 0.95,
  research: 1.05,
  agent: 0.9,
  decision: 1.15,
  lesson: 1.1,
};

const AGENT_WRITABLE_SCOPES = new Set<ContextScope>([
  'project',
  'mission',
  'task',
  'research',
  'agent',
  'lesson',
]);

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function containsSecretLikeContent(value: string): boolean {
  return SECRET_LIKE_PATTERNS.some((pattern) => pattern.test(value));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export class ContextService {
  private readonly store: MissionStore;
  private readonly clock: () => Date;
  private readonly auditLogger: AuditLogger | null;

  constructor(options: {
    store: MissionStore;
    clock?: () => Date;
    auditLogger?: AuditLogger | null;
  }) {
    this.store = options.store;
    this.clock = options.clock ?? (() => new Date());
    this.auditLogger = options.auditLogger ?? null;
  }

  remember(
    input: ContextWriteInput,
    ctx: ContextServiceContext,
  ):
    | { ok: true; entry: ContextEntryRecord }
    | { ok: false; code: string; error: string } {
    const title = input.title?.trim();
    const content = input.content?.trim();
    if (!title || title.length < 2 || title.length > 200) {
      return {
        ok: false,
        code: 'INVALID_CONTEXT_TITLE',
        error: 'Context title must be 2-200 characters.',
      };
    }
    if (!content || content.length < 1 || content.length > 20_000) {
      return {
        ok: false,
        code: 'INVALID_CONTEXT_CONTENT',
        error: 'Context content must be 1-20,000 characters.',
      };
    }
    if (containsSecretLikeContent(content) || containsSecretLikeContent(title)) {
      return {
        ok: false,
        code: 'CONTEXT_SECRET_FORBIDDEN',
        error: 'Context entries may not contain credentials, API keys, or secret values.',
      };
    }

    const actorType = ctx.actor.type;
    if (actorType !== 'owner') {
      if (!AGENT_WRITABLE_SCOPES.has(input.scope)) {
        return {
          ok: false,
          code: 'CONTEXT_SCOPE_FORBIDDEN',
          error: `Actor "${ctx.actor.id}" may not write ${input.scope} context.`,
        };
      }
      if (!input.project_id) {
        return {
          ok: false,
          code: 'PROJECT_ISOLATION_REQUIRED',
          error: 'Non-owner context writes require an explicit project_id.',
        };
      }
      if (input.sensitivity === 'restricted') {
        return {
          ok: false,
          code: 'CONTEXT_SENSITIVITY_FORBIDDEN',
          error: 'Only the authenticated owner may write restricted context.',
        };
      }
    }

    const nowIso = this.clock().toISOString();
    const entry: ContextEntryRecord = {
      entry_id: `ctx_${crypto.randomUUID()}`,
      owner_id: ctx.owner_id,
      scope: input.scope,
      project_id: input.project_id ?? null,
      mission_id: input.mission_id ?? null,
      conversation_id: input.conversation_id ?? null,
      agent_id: input.agent_id ?? null,
      title,
      content,
      tags: Array.from(
        new Set((input.tags ?? []).map((tag) => tag.trim().toLowerCase()).filter(Boolean)),
      ).slice(0, 20),
      sensitivity: input.sensitivity ?? 'internal',
      source: (input.source ?? `actor:${ctx.actor.id}`).slice(0, 200),
      confidence: clamp(input.confidence ?? 0.5, 0, 1),
      expires_at: input.expires_at ?? null,
      version: 1,
      created_at: nowIso,
      updated_at: nowIso,
    };
    const created = this.store.createContextEntry(entry);
    this.auditLogger?.logEvent({
      actor_type: actorType,
      actor_id: ctx.actor.id,
      event_type: 'context.remembered',
      resource_type: 'context',
      resource_id: created.entry_id,
      action: 'context:write',
      outcome: 'success',
      correlation_id: ctx.correlation_id,
      metadata: {
        scope: created.scope,
        project_id: created.project_id,
        sensitivity: created.sensitivity,
      },
    });
    return { ok: true, entry: created };
  }

  update(
    input: ContextUpdateInput,
    ctx: ContextServiceContext,
  ):
    | { ok: true; entry: ContextEntryRecord }
    | { ok: false; code: string; error: string } {
    const existing = this.store.getContextEntry(input.entry_id, ctx.owner_id);
    if (!existing) {
      return {
        ok: false,
        code: 'CONTEXT_NOT_FOUND',
        error: 'Context entry was not found.',
      };
    }
    const title = input.title?.trim();
    const content = input.content?.trim();
    if (title !== undefined && (title.length < 2 || title.length > 200)) {
      return {
        ok: false,
        code: 'INVALID_CONTEXT_TITLE',
        error: 'Context title must be 2-200 characters.',
      };
    }
    if (content !== undefined && (content.length < 1 || content.length > 20_000)) {
      return {
        ok: false,
        code: 'INVALID_CONTEXT_CONTENT',
        error: 'Context content must be 1-20,000 characters.',
      };
    }
    if (
      (title !== undefined && containsSecretLikeContent(title)) ||
      (content !== undefined && containsSecretLikeContent(content))
    ) {
      return {
        ok: false,
        code: 'CONTEXT_SECRET_FORBIDDEN',
        error: 'Context entries may not contain credentials, API keys, or secret values.',
      };
    }
    if (ctx.actor.type !== 'owner') {
      if (!AGENT_WRITABLE_SCOPES.has(existing.scope)) {
        return {
          ok: false,
          code: 'CONTEXT_SCOPE_FORBIDDEN',
          error: `Actor "${ctx.actor.id}" may not update ${existing.scope} context.`,
        };
      }
      if (!existing.project_id) {
        return {
          ok: false,
          code: 'PROJECT_ISOLATION_REQUIRED',
          error: 'Non-owner context updates require project-scoped context.',
        };
      }
      if (input.sensitivity === 'restricted' || existing.sensitivity === 'restricted') {
        return {
          ok: false,
          code: 'CONTEXT_SENSITIVITY_FORBIDDEN',
          error: 'Only the authenticated owner may write restricted context.',
        };
      }
    }
    const updated = this.store.updateContextEntry({
      entryId: input.entry_id,
      ownerId: ctx.owner_id,
      expectedVersion: input.expected_version,
      title,
      content,
      tags: input.tags,
      sensitivity: input.sensitivity,
      confidence: input.confidence,
      expiresAt: input.expires_at,
      updatedAt: this.clock().toISOString(),
    });
    if (!updated) {
      return {
        ok: false,
        code: 'VERSION_CONFLICT',
        error: 'Context entry not found or version changed.',
      };
    }
    this.auditLogger?.logEvent({
      actor_type: ctx.actor.type,
      actor_id: ctx.actor.id,
      event_type: 'context.updated',
      resource_type: 'context',
      resource_id: updated.entry_id,
      action: 'context:update',
      outcome: 'success',
      correlation_id: ctx.correlation_id,
      metadata: {
        scope: updated.scope,
        project_id: updated.project_id,
        sensitivity: updated.sensitivity,
      },
    });
    return { ok: true, entry: updated };
  }

  retrieve(
    ctx: ContextServiceContext,
    options: ContextRetrievalOptions,
  ): ContextSelection {
    const nowIso = this.clock().toISOString();
    const includeRestricted =
      options.include_restricted === true && ctx.actor.type === 'owner';
    const candidates = this.store.listContextEntries({
      ownerId: ctx.owner_id,
      scopes: options.scopes,
      projectId: options.project_id,
      missionId: options.mission_id,
      conversationId: options.conversation_id,
      agentId: options.agent_id,
      includeRestricted,
      limit: 300,
    });

    const queryTokens = tokens(options.query);
    const queryTokenSet = new Set(queryTokens);
    const excluded: Array<{ entry_id: string; reason: string }> = [];
    const scored: Array<{ entry: ContextEntryRecord; score: number }> = [];

    for (const entry of candidates) {
      if (entry.expires_at && entry.expires_at <= nowIso) {
        excluded.push({ entry_id: entry.entry_id, reason: 'expired' });
        continue;
      }
      if (
        ctx.actor.type !== 'owner' &&
        entry.sensitivity === 'restricted'
      ) {
        excluded.push({ entry_id: entry.entry_id, reason: 'restricted' });
        continue;
      }
      if (
        options.project_id &&
        entry.project_id &&
        entry.project_id !== options.project_id
      ) {
        excluded.push({ entry_id: entry.entry_id, reason: 'project_isolation' });
        continue;
      }
      if (
        ctx.actor.type !== 'owner' &&
        entry.sensitivity === 'confidential' &&
        entry.project_id !== options.project_id
      ) {
        excluded.push({ entry_id: entry.entry_id, reason: 'confidential_scope' });
        continue;
      }

      const titleTokens = new Set(tokens(entry.title));
      const tagTokens = new Set(entry.tags.flatMap(tokens));
      const contentTokens = new Set(tokens(entry.content));
      let overlap = 0;
      for (const token of queryTokenSet) {
        if (titleTokens.has(token)) overlap += 3;
        if (tagTokens.has(token)) overlap += 4;
        if (contentTokens.has(token)) overlap += 1;
      }
      const recencyMs = Date.parse(entry.updated_at);
      const recentBonus =
        Number.isFinite(recencyMs) &&
        this.clock().getTime() - recencyMs <= 7 * 24 * 60 * 60 * 1000
          ? 0.75
          : 0;
      const score =
        overlap * 2 +
        (SCOPE_WEIGHT[entry.scope] ?? 1) +
        entry.confidence +
        recentBonus +
        (queryTokens.length === 0 ? 0.5 : 0);
      if (overlap === 0 && queryTokens.length > 0 && entry.scope !== 'owner') {
        continue;
      }
      scored.push({ entry, score });
    }

    scored.sort((a, b) => b.score - a.score);
    const limit = Math.min(Math.max(options.limit ?? 8, 1), 30);
    const maxChars = Math.min(Math.max(options.max_chars ?? 8_000, 200), 40_000);
    const selected: ContextEntryRecord[] = [];
    let totalChars = 0;
    let truncated = false;

    for (const item of scored) {
      if (selected.length >= limit) {
        excluded.push({ entry_id: item.entry.entry_id, reason: 'limit' });
        truncated = true;
        continue;
      }
      if (totalChars + item.entry.content.length > maxChars) {
        excluded.push({ entry_id: item.entry.entry_id, reason: 'char_budget' });
        truncated = true;
        continue;
      }
      selected.push(item.entry);
      totalChars += item.entry.content.length;
    }

    return { entries: selected, total_chars: totalChars, truncated, excluded };
  }

  getEntry(entryId: string, ownerId: string): ContextEntryRecord | null {
    return this.store.getContextEntry(entryId, ownerId);
  }

  list(
    ownerId: string,
    options?: {
      scopes?: ContextScope[];
      projectId?: string | null;
      limit?: number;
    },
  ): ContextEntryRecord[] {
    return this.store.listContextEntries({
      ownerId,
      scopes: options?.scopes,
      projectId: options?.projectId,
      includeRestricted: true,
      limit: options?.limit ?? 100,
    });
  }
}
