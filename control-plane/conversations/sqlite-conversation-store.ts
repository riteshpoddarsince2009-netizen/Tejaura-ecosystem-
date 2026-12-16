import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { applyStage3Migrations } from '../db/migrations.ts';
import type {
  ApiIdempotencyRecord,
  ConversationGenerationJobRecord,
  ConversationMessageRecord,
  ConversationMessageStatus,
  ConversationRecord,
  ConversationStatus,
  CreateMessageExchangeInput,
  MessageActionRefKind,
  MessageActionRefRecord,
  MessageCitationRecord,
  MessageStreamEventRecord,
} from '../db/store-types.ts';
import type { ConversationStore } from './conversation-store.ts';

interface RawConversationRow {
  conversation_id: string;
  owner_id: string;
  title: string;
  project_id: string | null;
  agent_id: string | null;
  status: ConversationStatus;
  deleted_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  last_message_at: string | null;
  message_count?: number;
}

interface RawMessageRow {
  message_id: string;
  conversation_id: string;
  owner_id: string;
  role: ConversationMessageRecord['role'];
  content: string;
  status: ConversationMessageStatus;
  model_id: string | null;
  runtime_type: string | null;
  fallback_used: number;
  error_code: string | null;
  error_message: string | null;
  error_retryable: number | null;
  client_message_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

interface RawJobRow {
  job_id: string;
  message_id: string;
  conversation_id: string;
  owner_id: string;
  status: ConversationGenerationJobRecord['status'];
  model_id: string | null;
  runtime_type: string | null;
  error_code: string | null;
  error_message: string | null;
  error_retryable: number | null;
  cancel_requested: number;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

interface RawStreamEventRow {
  event_id: number;
  message_id: string;
  event_type: string;
  data_json: string;
  created_at: string;
}

interface RawIdempotencyRow {
  key_hash: string;
  owner_id: string;
  route: string;
  request_hash: string;
  response_status: number;
  response_json: string;
  created_at: string;
  expires_at: string;
}

function hydrateConversation(row: RawConversationRow): ConversationRecord {
  return {
    conversation_id: row.conversation_id,
    owner_id: row.owner_id,
    title: row.title,
    project_id: row.project_id,
    agent_id: row.agent_id,
    status: row.status,
    deleted_at: row.deleted_at,
    version: row.version,
    created_at: row.created_at,
    updated_at: row.updated_at,
    last_message_at: row.last_message_at,
    message_count: row.message_count ?? 0,
  };
}

function hydrateMessage(row: RawMessageRow): ConversationMessageRecord {
  return {
    message_id: row.message_id,
    conversation_id: row.conversation_id,
    owner_id: row.owner_id,
    role: row.role,
    content: row.content,
    status: row.status,
    model_id: row.model_id,
    runtime_type: row.runtime_type,
    fallback_used: row.fallback_used === 1,
    error_code: row.error_code,
    error_message: row.error_message,
    error_retryable:
      row.error_retryable === null ? null : row.error_retryable === 1,
    client_message_id: row.client_message_id,
    version: row.version,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function hydrateJob(row: RawJobRow): ConversationGenerationJobRecord {
  return {
    job_id: row.job_id,
    message_id: row.message_id,
    conversation_id: row.conversation_id,
    owner_id: row.owner_id,
    status: row.status,
    model_id: row.model_id,
    runtime_type: row.runtime_type,
    error_code: row.error_code,
    error_message: row.error_message,
    error_retryable:
      row.error_retryable === null ? null : row.error_retryable === 1,
    cancel_requested: row.cancel_requested === 1,
    started_at: row.started_at,
    finished_at: row.finished_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function hydrateStreamEvent(row: RawStreamEventRow): MessageStreamEventRecord {
  return {
    event_id: row.event_id,
    message_id: row.message_id,
    event_type: row.event_type,
    data: JSON.parse(row.data_json) as Record<string, unknown>,
    created_at: row.created_at,
  };
}

function encodeCursor(updatedAt: string, conversationId: string): string {
  return Buffer.from(
    JSON.stringify({ u: updatedAt, id: conversationId }),
    'utf8',
  ).toString('base64url');
}

function decodeCursor(
  cursor: string,
): { updatedAt: string; conversationId: string } | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    ) as { u?: unknown; id?: unknown };
    if (typeof parsed.u !== 'string' || typeof parsed.id !== 'string') {
      return null;
    }
    return { updatedAt: parsed.u, conversationId: parsed.id };
  } catch {
    return null;
  }
}

function assertSafeDbPath(dbPath: string): string {
  if (dbPath === ':memory:') return dbPath;
  if (typeof dbPath !== 'string' || dbPath.trim().length === 0) {
    throw new Error('Conversation database path must be a non-empty path.');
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
    throw new Error('Refusing to place the conversation database in a web-served directory.');
  }
  return resolved;
}

export class SqliteConversationStore implements ConversationStore {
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

  createConversation(record: ConversationRecord): ConversationRecord {
    this.db
      .prepare(
        `INSERT INTO conversations (
          conversation_id, owner_id, title, project_id, agent_id, status,
          deleted_at, version, created_at, updated_at, last_message_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.conversation_id,
        record.owner_id,
        record.title,
        record.project_id,
        record.agent_id,
        record.status,
        record.deleted_at,
        record.version,
        record.created_at,
        record.updated_at,
        record.last_message_at,
      );
    return this.getConversation(record.conversation_id, record.owner_id)!;
  }

  getConversation(
    conversationId: string,
    ownerId: string,
  ): ConversationRecord | null {
    const row = this.db
      .prepare(
        `SELECT c.*,
          (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.conversation_id) AS message_count
         FROM conversations c
         WHERE c.conversation_id = ? AND c.owner_id = ? AND c.deleted_at IS NULL`,
      )
      .get(conversationId, ownerId) as unknown as RawConversationRow | undefined;
    return row ? hydrateConversation(row) : null;
  }

  listConversations(params: {
    ownerId: string;
    query?: string;
    archived?: boolean;
    projectId?: string;
    limit?: number;
    cursor?: string;
  }): { items: ConversationRecord[]; nextCursor: string | null; hasMore: boolean } {
    const limit = Math.min(Math.max(params.limit ?? 30, 1), 100);
    const clauses = ['c.owner_id = ?', 'c.deleted_at IS NULL'];
    const values: (string | number)[] = [params.ownerId];

    clauses.push(params.archived === true ? "c.status = 'archived'" : "c.status = 'active'");
    if (params.projectId) {
      clauses.push('c.project_id = ?');
      values.push(params.projectId);
    }
    if (params.query && params.query.trim().length >= 2) {
      const like = `%${params.query.trim()}%`;
      clauses.push(
        `(c.title LIKE ? OR EXISTS (
          SELECT 1 FROM messages qm
          WHERE qm.conversation_id = c.conversation_id AND qm.content LIKE ?
        ))`,
      );
      values.push(like, like);
    }
    if (params.cursor) {
      const cursor = decodeCursor(params.cursor);
      if (!cursor) return { items: [], nextCursor: null, hasMore: false };
      clauses.push(
        '(c.updated_at < ? OR (c.updated_at = ? AND c.conversation_id < ?))',
      );
      values.push(cursor.updatedAt, cursor.updatedAt, cursor.conversationId);
    }

    const rows = this.db
      .prepare(
        `SELECT c.*,
          (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.conversation_id) AS message_count
         FROM conversations c
         WHERE ${clauses.join(' AND ')}
         ORDER BY c.updated_at DESC, c.conversation_id DESC
         LIMIT ?`,
      )
      .all(...values, limit + 1) as unknown as RawConversationRow[];

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    return {
      items: page.map(hydrateConversation),
      nextCursor:
        hasMore && last
          ? encodeCursor(last.updated_at, last.conversation_id)
          : null,
      hasMore,
    };
  }

  updateConversation(params: {
    conversationId: string;
    ownerId: string;
    expectedVersion: number;
    updates: {
      title?: string;
      status?: ConversationStatus;
      project_id?: string | null;
      agent_id?: string | null;
    };
    updatedAt: string;
  }):
    | { ok: true; conversation: ConversationRecord }
    | { ok: false; code: 'NOT_FOUND' | 'VERSION_CONFLICT'; currentVersion?: number } {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.getConversation(
        params.conversationId,
        params.ownerId,
      );
      if (!existing) {
        this.db.exec('ROLLBACK');
        return { ok: false, code: 'NOT_FOUND' };
      }
      if (existing.version !== params.expectedVersion) {
        this.db.exec('ROLLBACK');
        return {
          ok: false,
          code: 'VERSION_CONFLICT',
          currentVersion: existing.version,
        };
      }
      this.db
        .prepare(
          `UPDATE conversations
           SET title = ?, status = ?, project_id = ?, agent_id = ?,
               version = version + 1, updated_at = ?
           WHERE conversation_id = ? AND owner_id = ?`,
        )
        .run(
          params.updates.title ?? existing.title,
          params.updates.status ?? existing.status,
          params.updates.project_id !== undefined
            ? params.updates.project_id
            : existing.project_id,
          params.updates.agent_id !== undefined
            ? params.updates.agent_id
            : existing.agent_id,
          params.updatedAt,
          params.conversationId,
          params.ownerId,
        );
      this.db.exec('COMMIT');
      return {
        ok: true,
        conversation: this.getConversation(
          params.conversationId,
          params.ownerId,
        )!,
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  softDeleteConversation(params: {
    conversationId: string;
    ownerId: string;
    expectedVersion: number;
    deletedAt: string;
  }):
    | { ok: true; conversation: ConversationRecord }
    | { ok: false; code: 'NOT_FOUND' | 'VERSION_CONFLICT'; currentVersion?: number } {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existing = this.getConversation(
        params.conversationId,
        params.ownerId,
      );
      if (!existing) {
        this.db.exec('ROLLBACK');
        return { ok: false, code: 'NOT_FOUND' };
      }
      if (existing.version !== params.expectedVersion) {
        this.db.exec('ROLLBACK');
        return {
          ok: false,
          code: 'VERSION_CONFLICT',
          currentVersion: existing.version,
        };
      }
      this.db
        .prepare(
          `UPDATE conversations
           SET deleted_at = ?, status = 'archived', version = version + 1, updated_at = ?
           WHERE conversation_id = ? AND owner_id = ?`,
        )
        .run(
          params.deletedAt,
          params.deletedAt,
          params.conversationId,
          params.ownerId,
        );
      this.db.exec('COMMIT');
      return {
        ok: true,
        conversation: {
          ...existing,
          deleted_at: params.deletedAt,
          status: 'archived',
          version: existing.version + 1,
          updated_at: params.deletedAt,
        },
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  createMessageExchange(input: CreateMessageExchangeInput): {
    userMessage: ConversationMessageRecord;
    assistantMessage: ConversationMessageRecord;
    job: ConversationGenerationJobRecord;
    duplicate: boolean;
  } {
    const duplicate = (): {
      userMessage: ConversationMessageRecord;
      assistantMessage: ConversationMessageRecord;
      job: ConversationGenerationJobRecord;
      duplicate: boolean;
    } | null => {
      if (!input.userMessage.client_message_id) return null;
      const userRow = this.db
        .prepare(
          `SELECT * FROM messages
           WHERE conversation_id = ? AND client_message_id = ? AND role = 'user'`,
        )
        .get(
          input.userMessage.conversation_id,
          input.userMessage.client_message_id,
        ) as unknown as RawMessageRow | undefined;
      if (!userRow) return null;
      const assistantRow = this.db
        .prepare(
          `SELECT * FROM messages
           WHERE conversation_id = ? AND role = 'assistant' AND created_at >= ?
           ORDER BY created_at ASC, message_id ASC LIMIT 1`,
        )
        .get(
          input.userMessage.conversation_id,
          userRow.created_at,
        ) as unknown as RawMessageRow | undefined;
      const jobRow = assistantRow
        ? (this.db
            .prepare(
              'SELECT * FROM conversation_generation_jobs WHERE message_id = ?',
            )
            .get(assistantRow.message_id) as unknown as RawJobRow | undefined)
        : undefined;
      return {
        userMessage: hydrateMessage(userRow),
        assistantMessage: assistantRow
          ? hydrateMessage(assistantRow)
          : input.assistantMessage,
        job: jobRow ? hydrateJob(jobRow) : input.job,
        duplicate: true,
      };
    };

    const existing = duplicate();
    if (existing) return existing;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const conversation = this.getConversation(
        input.userMessage.conversation_id,
        input.userMessage.owner_id,
      );
      if (!conversation) {
        throw new Error('Conversation not found or not owned by this owner.');
      }

      const insertMessage = this.db.prepare(
        `INSERT INTO messages (
          message_id, conversation_id, owner_id, role, content, status,
          model_id, runtime_type, fallback_used, error_code, error_message,
          error_retryable, client_message_id, version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const message of [input.userMessage, input.assistantMessage]) {
        insertMessage.run(
          message.message_id,
          message.conversation_id,
          message.owner_id,
          message.role,
          message.content,
          message.status,
          message.model_id,
          message.runtime_type,
          message.fallback_used ? 1 : 0,
          message.error_code,
          message.error_message,
          message.error_retryable === null
            ? null
            : message.error_retryable
              ? 1
              : 0,
          message.client_message_id,
          message.version,
          message.created_at,
          message.updated_at,
        );
      }

      this.db
        .prepare(
          `INSERT INTO conversation_generation_jobs (
            job_id, message_id, conversation_id, owner_id, status, model_id,
            runtime_type, error_code, error_message, error_retryable,
            cancel_requested, started_at, finished_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.job.job_id,
          input.job.message_id,
          input.job.conversation_id,
          input.job.owner_id,
          input.job.status,
          input.job.model_id,
          input.job.runtime_type,
          input.job.error_code,
          input.job.error_message,
          input.job.error_retryable === null
            ? null
            : input.job.error_retryable
              ? 1
              : 0,
          input.job.cancel_requested ? 1 : 0,
          input.job.started_at,
          input.job.finished_at,
          input.job.created_at,
          input.job.updated_at,
        );

      if (input.streamEvent) {
        this.db
          .prepare(
            `INSERT INTO message_stream_events (message_id, event_type, data_json, created_at)
             VALUES (?, ?, ?, ?)`,
          )
          .run(
            input.streamEvent.message_id,
            input.streamEvent.event_type,
            JSON.stringify(input.streamEvent.data),
            input.streamEvent.created_at,
          );
      }

      this.db
        .prepare(
          `UPDATE conversations
           SET last_message_at = ?, updated_at = ?, version = version + 1
           WHERE conversation_id = ? AND owner_id = ?`,
        )
        .run(
          input.assistantMessage.created_at,
          input.assistantMessage.created_at,
          input.userMessage.conversation_id,
          input.userMessage.owner_id,
        );

      this.db.exec('COMMIT');
      return {
        userMessage: input.userMessage,
        assistantMessage: input.assistantMessage,
        job: input.job,
        duplicate: false,
      };
    } catch (err) {
      this.db.exec('ROLLBACK');
      const raced = duplicate();
      if (raced) return raced;
      throw err;
    }
  }

  getConversationMessage(
    messageId: string,
    ownerId: string,
  ): ConversationMessageRecord | null {
    const row = this.db
      .prepare('SELECT * FROM messages WHERE message_id = ? AND owner_id = ?')
      .get(messageId, ownerId) as unknown as RawMessageRow | undefined;
    return row ? hydrateMessage(row) : null;
  }

  listConversationMessages(params: {
    conversationId: string;
    ownerId: string;
    limit?: number;
    afterMessageId?: string;
  }): ConversationMessageRecord[] {
    const limit = Math.min(Math.max(params.limit ?? 50, 1), 100);
    const values: (string | number)[] = [
      params.conversationId,
      params.ownerId,
    ];
    let cursorClause = '';
    if (params.afterMessageId) {
      const cursorRow = this.db
        .prepare(
          'SELECT created_at, message_id FROM messages WHERE message_id = ? AND owner_id = ?',
        )
        .get(params.afterMessageId, params.ownerId) as
        | { created_at: string; message_id: string }
        | undefined;
      if (cursorRow) {
        cursorClause =
          'AND (created_at > ? OR (created_at = ? AND message_id > ?))';
        values.push(
          cursorRow.created_at,
          cursorRow.created_at,
          cursorRow.message_id,
        );
      }
    }
    const rows = this.db
      .prepare(
        `SELECT * FROM messages
         WHERE conversation_id = ? AND owner_id = ? ${cursorClause}
         ORDER BY created_at ASC, message_id ASC LIMIT ?`,
      )
      .all(...values, limit) as unknown as RawMessageRow[];
    return rows.map(hydrateMessage);
  }

  appendMessageCitation(record: MessageCitationRecord): MessageCitationRecord {
    this.db
      .prepare(
        `INSERT INTO message_citations (
          citation_id, message_id, source_id, title, url, retrieved_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        record.citation_id,
        record.message_id,
        record.source_id,
        record.title,
        record.url,
        record.retrieved_at,
        record.created_at,
      );
    return this.listMessageCitations(record.message_id).find(
      (citation) => citation.citation_id === record.citation_id,
    )!;
  }

  listMessageCitations(messageId: string): MessageCitationRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM message_citations
         WHERE message_id = ?
         ORDER BY created_at ASC, citation_id ASC`,
      )
      .all(messageId) as unknown as Array<{
      citation_id: string;
      message_id: string;
      source_id: string;
      title: string;
      url: string | null;
      retrieved_at: string | null;
      created_at: string;
    }>;
    return rows.map((row) => ({ ...row }));
  }

  appendMessageActionRef(record: MessageActionRefRecord): MessageActionRefRecord {
    this.db
      .prepare(
        `INSERT INTO message_action_refs (
          action_ref_id, message_id, kind, ref_id, created_at
        ) VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        record.action_ref_id,
        record.message_id,
        record.kind,
        record.ref_id,
        record.created_at,
      );
    return this.listMessageActionRefs(record.message_id).find(
      (action) => action.action_ref_id === record.action_ref_id,
    )!;
  }

  listMessageActionRefs(messageId: string): MessageActionRefRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM message_action_refs
         WHERE message_id = ?
         ORDER BY created_at ASC, action_ref_id ASC`,
      )
      .all(messageId) as unknown as Array<{
      action_ref_id: string;
      message_id: string;
      kind: MessageActionRefKind;
      ref_id: string;
      created_at: string;
    }>;
    return rows.map((row) => ({ ...row }));
  }

  updateConversationMessage(params: {
    messageId: string;
    ownerId: string;
    status?: ConversationMessageStatus;
    content?: string;
    modelId?: string | null;
    runtimeType?: string | null;
    errorCode?: string | null;
    errorMessage?: string | null;
    errorRetryable?: boolean | null;
    expectedStatuses?: ConversationMessageStatus[];
    updatedAt: string;
  }): ConversationMessageRecord | null {
    const existing = this.getConversationMessage(
      params.messageId,
      params.ownerId,
    );
    if (!existing) return null;
    if (
      params.expectedStatuses &&
      !params.expectedStatuses.includes(existing.status)
    ) {
      return null;
    }
    const expectedClause = params.expectedStatuses?.length
      ? ` AND status IN (${params.expectedStatuses.map(() => '?').join(', ')})`
      : '';
    const result = this.db
      .prepare(
        `UPDATE messages
         SET status = ?, content = ?, model_id = ?, runtime_type = ?,
             error_code = ?, error_message = ?, error_retryable = ?,
             version = version + 1, updated_at = ?
         WHERE message_id = ? AND owner_id = ?${expectedClause}`,
      )
      .run(
        params.status ?? existing.status,
        params.content ?? existing.content,
        params.modelId !== undefined ? params.modelId : existing.model_id,
        params.runtimeType !== undefined
          ? params.runtimeType
          : existing.runtime_type,
        params.errorCode !== undefined ? params.errorCode : existing.error_code,
        params.errorMessage !== undefined
          ? params.errorMessage
          : existing.error_message,
        params.errorRetryable !== undefined
          ? params.errorRetryable === null
            ? null
            : params.errorRetryable
              ? 1
              : 0
          : existing.error_retryable === null
            ? null
            : existing.error_retryable
              ? 1
              : 0,
        params.updatedAt,
        params.messageId,
        params.ownerId,
        ...(params.expectedStatuses ?? []),
      );
    if (Number(result.changes) !== 1) return null;
    return this.getConversationMessage(params.messageId, params.ownerId);
  }

  getGenerationJobByMessageId(
    messageId: string,
    ownerId: string,
  ): ConversationGenerationJobRecord | null {
    const row = this.db
      .prepare(
        'SELECT * FROM conversation_generation_jobs WHERE message_id = ? AND owner_id = ?',
      )
      .get(messageId, ownerId) as unknown as RawJobRow | undefined;
    return row ? hydrateJob(row) : null;
  }

  updateGenerationJob(params: {
    messageId: string;
    ownerId: string;
    status?: ConversationGenerationJobRecord['status'];
    modelId?: string | null;
    runtimeType?: string | null;
    errorCode?: string | null;
    errorMessage?: string | null;
    errorRetryable?: boolean | null;
    cancelRequested?: boolean;
    startedAt?: string | null;
    finishedAt?: string | null;
    expectedStatuses?: ConversationGenerationJobRecord['status'][];
    updatedAt: string;
  }): ConversationGenerationJobRecord | null {
    const existing = this.getGenerationJobByMessageId(
      params.messageId,
      params.ownerId,
    );
    if (!existing) return null;
    if (
      params.expectedStatuses &&
      !params.expectedStatuses.includes(existing.status)
    ) {
      return null;
    }
    const expectedClause = params.expectedStatuses?.length
      ? ` AND status IN (${params.expectedStatuses.map(() => '?').join(', ')})`
      : '';
    const result = this.db
      .prepare(
        `UPDATE conversation_generation_jobs
         SET status = ?, model_id = ?, runtime_type = ?, error_code = ?,
             error_message = ?, error_retryable = ?, cancel_requested = ?,
             started_at = ?, finished_at = ?, updated_at = ?
         WHERE message_id = ? AND owner_id = ?${expectedClause}`,
      )
      .run(
        params.status ?? existing.status,
        params.modelId !== undefined ? params.modelId : existing.model_id,
        params.runtimeType !== undefined
          ? params.runtimeType
          : existing.runtime_type,
        params.errorCode !== undefined ? params.errorCode : existing.error_code,
        params.errorMessage !== undefined
          ? params.errorMessage
          : existing.error_message,
        params.errorRetryable !== undefined
          ? params.errorRetryable === null
            ? null
            : params.errorRetryable
              ? 1
              : 0
          : existing.error_retryable === null
            ? null
            : existing.error_retryable
              ? 1
              : 0,
        params.cancelRequested !== undefined
          ? params.cancelRequested
            ? 1
            : 0
          : existing.cancel_requested
            ? 1
            : 0,
        params.startedAt !== undefined ? params.startedAt : existing.started_at,
        params.finishedAt !== undefined
          ? params.finishedAt
          : existing.finished_at,
        params.updatedAt,
        params.messageId,
        params.ownerId,
        ...(params.expectedStatuses ?? []),
      );
    if (Number(result.changes) !== 1) return null;
    return this.getGenerationJobByMessageId(params.messageId, params.ownerId);
  }

  appendMessageStreamEvent(event: {
    message_id: string;
    event_type: string;
    data: Record<string, unknown>;
    created_at: string;
  }): MessageStreamEventRecord {
    const info = this.db
      .prepare(
        `INSERT INTO message_stream_events (message_id, event_type, data_json, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(
        event.message_id,
        event.event_type,
        JSON.stringify(event.data),
        event.created_at,
      );
    const row = this.db
      .prepare('SELECT * FROM message_stream_events WHERE event_id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as RawStreamEventRow;
    return hydrateStreamEvent(row);
  }

  listMessageStreamEvents(
    messageId: string,
    afterEventId?: number,
  ): MessageStreamEventRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM message_stream_events
         WHERE message_id = ? AND event_id > ?
         ORDER BY event_id ASC`,
      )
      .all(messageId, afterEventId ?? 0) as unknown as RawStreamEventRow[];
    return rows.map(hydrateStreamEvent);
  }

  recoverInterruptedConversationJobs(nowIso: string): number {
    const rows = this.db
      .prepare(
        `SELECT * FROM conversation_generation_jobs
         WHERE status IN ('queued', 'running')`,
      )
      .all() as unknown as RawJobRow[];
    if (rows.length === 0) return 0;

    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const row of rows) {
        const jobUpdate = this.db
          .prepare(
            `UPDATE conversation_generation_jobs
             SET status = 'failed', error_code = 'GENERATION_INTERRUPTED',
                 error_message = 'Generation was interrupted by a process restart.',
                 error_retryable = 1, finished_at = ?, updated_at = ?
             WHERE job_id = ? AND status IN ('queued', 'running')`,
          )
          .run(nowIso, nowIso, row.job_id);
        if (Number(jobUpdate.changes) !== 1) continue;
        this.db
          .prepare(
            `UPDATE messages
             SET status = 'failed', error_code = 'GENERATION_INTERRUPTED',
                 error_message = 'Generation was interrupted by a process restart.',
                 error_retryable = 1, version = version + 1, updated_at = ?
             WHERE message_id = ? AND status IN ('pending', 'streaming')`,
          )
          .run(nowIso, row.message_id);
        this.db
          .prepare(
            `INSERT INTO message_stream_events (message_id, event_type, data_json, created_at)
             VALUES (?, 'message.error', ?, ?)`,
          )
          .run(
            row.message_id,
            JSON.stringify({
              message_id: row.message_id,
              code: 'GENERATION_INTERRUPTED',
              message: 'Generation was interrupted by a process restart.',
              retryable: true,
            }),
            nowIso,
          );
      }
      this.db.exec('COMMIT');
      return rows.length;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  getApiIdempotencyRecord(
    keyHash: string,
    nowIso?: string,
  ): ApiIdempotencyRecord | null {
    const row = this.db
      .prepare('SELECT * FROM api_idempotency_keys WHERE key_hash = ?')
      .get(keyHash) as unknown as RawIdempotencyRow | undefined;
    if (!row) return null;
    if (nowIso && row.expires_at <= nowIso) return null;
    return { ...row };
  }

  saveApiIdempotencyRecord(record: ApiIdempotencyRecord): void {
    this.db
      .prepare(
        `INSERT INTO api_idempotency_keys (
          key_hash, owner_id, route, request_hash, response_status,
          response_json, created_at, expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(key_hash) DO UPDATE SET
          owner_id = excluded.owner_id,
          route = excluded.route,
          request_hash = excluded.request_hash,
          response_status = excluded.response_status,
          response_json = excluded.response_json,
          created_at = excluded.created_at,
          expires_at = excluded.expires_at`,
      )
      .run(
        record.key_hash,
        record.owner_id,
        record.route,
        record.request_hash,
        record.response_status,
        record.response_json,
        record.created_at,
        record.expires_at,
      );
  }

  reserveApiIdempotencyRecord(
    record: Omit<ApiIdempotencyRecord, 'response_status' | 'response_json'>,
    nowIso: string,
  ): boolean {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('DELETE FROM api_idempotency_keys WHERE key_hash = ? AND expires_at <= ?')
        .run(record.key_hash, nowIso);
      const result = this.db
        .prepare(
          `INSERT INTO api_idempotency_keys (
            key_hash, owner_id, route, request_hash, response_status,
            response_json, created_at, expires_at
          ) VALUES (?, ?, ?, ?, 0, '', ?, ?)
          ON CONFLICT(key_hash) DO NOTHING`,
        )
        .run(
          record.key_hash,
          record.owner_id,
          record.route,
          record.request_hash,
          record.created_at,
          record.expires_at,
        );
      this.db.exec('COMMIT');
      return Number(result.changes) === 1;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  completeApiIdempotencyRecord(
    keyHash: string,
    responseStatus: number,
    responseJson: string,
  ): boolean {
    const result = this.db
      .prepare(
        `UPDATE api_idempotency_keys
         SET response_status = ?, response_json = ?
         WHERE key_hash = ? AND response_status = 0`,
      )
      .run(responseStatus, responseJson, keyHash);
    return Number(result.changes) === 1;
  }

  deleteApiIdempotencyRecord(keyHash: string): boolean {
    const result = this.db
      .prepare('DELETE FROM api_idempotency_keys WHERE key_hash = ?')
      .run(keyHash);
    return Number(result.changes) === 1;
  }

  deleteExpiredApiIdempotencyRecords(nowIso: string): number {
    const info = this.db
      .prepare('DELETE FROM api_idempotency_keys WHERE expires_at <= ?')
      .run(nowIso);
    return Number(info.changes);
  }
}
