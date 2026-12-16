import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';

import { AuditLogger, InMemoryAuditStorage } from '../../core/audit/index.ts';
import type { PolicyActor } from '../../core/policy/index.ts';
import systemConfig from '../../core/configuration/system.json' with { type: 'json' };
import type { ModelRouter } from '../../intelligence/router/index.ts';
import { ConversationService } from '../conversations/index.ts';
import { SqliteConversationStore } from '../conversations/index.ts';
import type {
  ConversationGenerationJobRecord,
  ConversationMessageRecord,
  ConversationRecord,
} from '../db/store-types.ts';

const dirs: string[] = [];
const ctx = {
  actor: {
    id: 'owner_primary',
    type: 'owner',
    trusted_autonomy_level: 'L4',
    trusted_authenticated: true,
  } as PolicyActor,
  correlation_id: 'corr_m1_conversation_test',
};

function tempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m1-conversations-'));
  dirs.push(dir);
  return path.join(dir, 'tejaura.db');
}

function auditLogger() {
  return new AuditLogger({ storage: new InMemoryAuditStorage() });
}

function fakeRouter(): { router: ModelRouter; calls: number } {
  const state = { calls: 0 };
  const router = {
    async routeAndInfer() {
      state.calls += 1;
      return {
        ok: true,
        routing: {
          decision: 'selected',
          selected_model: {
            model_id: 'm1-local-model',
            runtime_type: 'airllm',
          },
          selected_node: null,
          rejected_candidates: [],
          paid_api_fallback_used: false,
        },
        response: {
          ok: true,
          output_text: 'Owner-governed local answer.',
          finish_reason: 'stop',
        },
      };
    },
  } as unknown as ModelRouter;
  return {
    router,
    get calls() {
      return state.calls;
    },
  };
}

async function waitFor(
  predicate: () => boolean,
  timeoutMs = 2_000,
): Promise<void> {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) {
      throw new Error('Timed out waiting for conversation state.');
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function pendingExchange(conversation: ConversationRecord, nowIso: string) {
  const userMessage: ConversationMessageRecord = {
    message_id: 'msg_pending_user',
    conversation_id: conversation.conversation_id,
    owner_id: conversation.owner_id,
    role: 'user',
    content: 'Pending question',
    status: 'sent',
    model_id: null,
    runtime_type: null,
    fallback_used: false,
    error_code: null,
    error_message: null,
    error_retryable: null,
    client_message_id: null,
    version: 1,
    created_at: nowIso,
    updated_at: nowIso,
  };
  const assistantMessage: ConversationMessageRecord = {
    ...userMessage,
    message_id: 'msg_pending_assistant',
    role: 'assistant',
    content: '',
    status: 'pending',
  };
  const job: ConversationGenerationJobRecord = {
    job_id: 'job_pending',
    message_id: assistantMessage.message_id,
    conversation_id: conversation.conversation_id,
    owner_id: conversation.owner_id,
    status: 'queued',
    model_id: null,
    runtime_type: null,
    error_code: null,
    error_message: null,
    error_retryable: null,
    cancel_requested: false,
    started_at: null,
    finished_at: null,
    created_at: nowIso,
    updated_at: nowIso,
  };
  return { userMessage, assistantMessage, job };
}

after(() => {
  for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
});

describe('M1 — conversation and message persistence', () => {
  it('creates, lists, updates, deletes, and survives a restart', () => {
    const dbPath = tempDbPath();
    const store = new SqliteConversationStore({ dbPath });
    const service = new ConversationService({
      store,
      router: fakeRouter().router,
      auditLogger: auditLogger(),
      systemConfig,
      clock: () => new Date('2026-11-22T08:00:00.000Z'),
    });

    const created = service.createConversation({ title: 'M1 persistence' }, ctx);
    if (!created.ok) throw new Error(created.error);
    assert.equal(created.data.version, 1);

    const listed = service.listConversations({}, ctx);
    if (!listed.ok) throw new Error(listed.error);
    assert.equal(listed.data.conversations.length, 1);

    const updated = service.updateConversation(
      created.data.conversation_id,
      { title: 'M1 persistence updated' },
      1,
      ctx,
    );
    if (!updated.ok) throw new Error(updated.error);
    assert.equal(updated.data.version, 2);

    const stale = service.updateConversation(
      created.data.conversation_id,
      { title: 'Stale write' },
      1,
      ctx,
    );
    assert.equal(stale.ok, false);
    if (stale.ok) throw new Error('stale update unexpectedly succeeded');
    assert.equal(stale.code, 'VERSION_CONFLICT');

    store.close();
    const reopened = new SqliteConversationStore({ dbPath });
    try {
      const persisted = reopened.getConversation(
        created.data.conversation_id,
        'owner_primary',
      );
      assert.ok(persisted);
      assert.equal(persisted!.title, 'M1 persistence updated');
      assert.equal(persisted!.version, 2);
    } finally {
      reopened.close();
    }
  });

  it('persists a message exchange and completes local generation', async () => {
    const dbPath = tempDbPath();
    const store = new SqliteConversationStore({ dbPath });
    const fake = fakeRouter();
    const service = new ConversationService({
      store,
      router: fake.router,
      auditLogger: auditLogger(),
      systemConfig,
      clock: () => new Date('2026-11-22T08:00:00.000Z'),
    });

    const created = service.createConversation({ title: 'Generation' }, ctx);
    if (!created.ok) throw new Error(created.error);
    const conversationId = created.data.conversation_id;

    const appended = service.appendMessage(
      conversationId,
      { content: 'What is the owner policy?', client_message_id: 'client_m1_1' },
      ctx,
    );
    if (!appended.ok) throw new Error(appended.error);
    const assistantId = appended.data.assistant_message.message_id;

    await waitFor(
      () =>
        store.getConversationMessage(assistantId, 'owner_primary')?.status ===
        'complete',
    );
    const assistant = store.getConversationMessage(assistantId, 'owner_primary');
    assert.equal(assistant?.content, 'Owner-governed local answer.');
    assert.equal(fake.calls, 1);

    const citation = store.appendMessageCitation({
      citation_id: 'cit_m1',
      message_id: assistantId,
      source_id: 'source_m1',
      title: 'Owner policy',
      url: 'https://example.invalid/owner-policy',
      retrieved_at: '2026-11-22T08:00:00.000Z',
      created_at: '2026-11-22T08:00:00.000Z',
    });
    assert.equal(citation.message_id, assistantId);
    assert.equal(store.listMessageCitations(assistantId).length, 1);

    const actionRef = store.appendMessageActionRef({
      action_ref_id: 'actref_m1',
      message_id: assistantId,
      kind: 'approval',
      ref_id: 'apr_m1',
      created_at: '2026-11-22T08:00:00.000Z',
    });
    assert.equal(actionRef.kind, 'approval');
    assert.equal(store.listMessageActionRefs(assistantId).length, 1);

    const messages = service.listMessages(conversationId, {}, ctx);
    if (!messages.ok) throw new Error(messages.error);
    assert.equal(messages.data.messages.length, 2);

    const duplicate = service.appendMessage(
      conversationId,
      { content: 'What is the owner policy?', client_message_id: 'client_m1_1' },
      ctx,
    );
    if (!duplicate.ok) throw new Error(duplicate.error);
    assert.equal(duplicate.data.duplicate, true);
    assert.equal(fake.calls, 1);

    const snapshot = service.getStreamSnapshot(assistantId, 0, ctx);
    if (!snapshot.ok) throw new Error(snapshot.error);
    assert.equal(snapshot.data.terminal, true);
    assert.ok(snapshot.data.events.length >= 2);

    store.close();
  });

  it('attaching to a pending stream never starts generation', () => {
    const dbPath = tempDbPath();
    const store = new SqliteConversationStore({ dbPath });
    const fake = fakeRouter();
    const service = new ConversationService({
      store,
      router: fake.router,
      auditLogger: auditLogger(),
      systemConfig,
      clock: () => new Date('2026-11-22T08:00:00.000Z'),
    });

    const created = service.createConversation({ title: 'Attach only' }, ctx);
    if (!created.ok) throw new Error(created.error);
    const exchange = pendingExchange(created.data, '2026-11-22T08:00:01.000Z');
    store.createMessageExchange({
      ...exchange,
      streamEvent: {
        message_id: exchange.assistantMessage.message_id,
        event_type: 'message.pending',
        data: { message_id: exchange.assistantMessage.message_id },
        created_at: '2026-11-22T08:00:01.000Z',
      },
    });

    const snapshot = service.getStreamSnapshot(
      exchange.assistantMessage.message_id,
      0,
      ctx,
    );
    if (!snapshot.ok) throw new Error(snapshot.error);
    assert.equal(snapshot.data.terminal, false);
    assert.equal(snapshot.data.events.length, 1);

    const secondSnapshot = service.getStreamSnapshot(
      exchange.assistantMessage.message_id,
      0,
      ctx,
    );
    if (!secondSnapshot.ok) throw new Error(secondSnapshot.error);
    assert.equal(secondSnapshot.data.events.length, 1);
    assert.equal(fake.calls, 0);

    store.close();
  });

  it('rejects stream attach when an assistant message has no generation job', () => {
    const dbPath = tempDbPath();
    const store = new SqliteConversationStore({ dbPath });
    const service = new ConversationService({
      store,
      router: fakeRouter().router,
      auditLogger: auditLogger(),
      systemConfig,
      clock: () => new Date('2026-11-22T08:00:00.000Z'),
    });
    const created = service.createConversation({ title: 'No job' }, ctx);
    if (!created.ok) throw new Error(created.error);

    const db = new DatabaseSync(dbPath);
    db.prepare(
      `INSERT INTO messages (
        message_id, conversation_id, owner_id, role, content, status,
        model_id, runtime_type, fallback_used, error_code, error_message,
        error_retryable, client_message_id, version, created_at, updated_at
      ) VALUES (?, ?, ?, 'assistant', '', 'pending', NULL, NULL, 0, NULL, NULL,
        NULL, NULL, 1, ?, ?)`,
    ).run(
      'msg_without_job',
      created.data.conversation_id,
      ctx.actor.id,
      '2026-11-22T08:00:01.000Z',
      '2026-11-22T08:00:01.000Z',
    );
    db.close();

    const snapshot = service.getStreamSnapshot('msg_without_job', 0, ctx);
    assert.equal(snapshot.ok, false);
    if (snapshot.ok) throw new Error('snapshot unexpectedly attached');
    assert.equal(snapshot.code, 'MESSAGE_NOT_STREAMING');
    assert.equal(snapshot.http_status, 409);
    assert.equal(store.getGenerationJobByMessageId('msg_without_job', ctx.actor.id), null);
    store.close();
  });

  it('allows exactly one terminal transition for a message and job', () => {
    const dbPath = tempDbPath();
    const store = new SqliteConversationStore({ dbPath });
    const service = new ConversationService({
      store,
      router: fakeRouter().router,
      auditLogger: auditLogger(),
      systemConfig,
      clock: () => new Date('2026-11-22T08:00:00.000Z'),
    });

    const created = service.createConversation({ title: 'Terminal once' }, ctx);
    if (!created.ok) throw new Error(created.error);
    const exchange = pendingExchange(created.data, '2026-11-22T08:00:01.000Z');
    store.createMessageExchange({
      ...exchange,
      streamEvent: {
        message_id: exchange.assistantMessage.message_id,
        event_type: 'message.pending',
        data: { message_id: exchange.assistantMessage.message_id },
        created_at: '2026-11-22T08:00:01.000Z',
      },
    });

    const first = store.updateConversationMessage({
      messageId: exchange.assistantMessage.message_id,
      ownerId: ctx.actor.id,
      status: 'complete',
      content: 'Only terminal result.',
      expectedStatuses: ['pending', 'streaming'],
      updatedAt: '2026-11-22T08:00:02.000Z',
    });
    assert.ok(first);
    const second = store.updateConversationMessage({
      messageId: exchange.assistantMessage.message_id,
      ownerId: ctx.actor.id,
      status: 'failed',
      content: 'Second terminal result.',
      expectedStatuses: ['pending', 'streaming'],
      updatedAt: '2026-11-22T08:00:03.000Z',
    });
    assert.equal(second, null);

    const firstJob = store.updateGenerationJob({
      messageId: exchange.assistantMessage.message_id,
      ownerId: ctx.actor.id,
      status: 'complete',
      expectedStatuses: ['queued', 'running'],
      updatedAt: '2026-11-22T08:00:02.000Z',
    });
    assert.ok(firstJob);
    const secondJob = store.updateGenerationJob({
      messageId: exchange.assistantMessage.message_id,
      ownerId: ctx.actor.id,
      status: 'failed',
      expectedStatuses: ['queued', 'running'],
      updatedAt: '2026-11-22T08:00:03.000Z',
    });
    assert.equal(secondJob, null);

    store.close();
  });

  it('reserves idempotency keys atomically and replays only completed responses', () => {
    const store = new SqliteConversationStore({ dbPath: tempDbPath() });
    const nowIso = '2026-11-22T08:00:00.000Z';
    const record = {
      key_hash: 'hash_m1',
      owner_id: ctx.actor.id,
      route: 'POST /api/v1/conversations',
      request_hash: 'request_hash_m1',
      created_at: nowIso,
      expires_at: '2026-11-23T08:00:00.000Z',
    };
    assert.equal(store.reserveApiIdempotencyRecord(record, nowIso), true);
    assert.equal(store.reserveApiIdempotencyRecord(record, nowIso), false);
    const reserved = store.getApiIdempotencyRecord('hash_m1', nowIso);
    assert.equal(reserved?.response_status, 0);
    assert.equal(
      store.completeApiIdempotencyRecord(
        'hash_m1',
        201,
        JSON.stringify({ ok: true, conversation: { conversation_id: 'conv_m1' } }),
      ),
      true,
    );
    const completed = store.getApiIdempotencyRecord('hash_m1', nowIso);
    assert.equal(completed?.response_status, 201);
    assert.match(completed?.response_json ?? '', /conv_m1/);
    assert.equal(store.completeApiIdempotencyRecord('hash_m1', 202, '{}'), false);
    assert.equal(store.deleteApiIdempotencyRecord('hash_m1'), true);
    store.close();
  });

  it('recovers interrupted generation as failed and emits one error event', () => {
    const dbPath = tempDbPath();
    const first = new SqliteConversationStore({ dbPath });
    const service = new ConversationService({
      store: first,
      router: fakeRouter().router,
      auditLogger: auditLogger(),
      systemConfig,
      clock: () => new Date('2026-11-22T08:00:00.000Z'),
    });
    const created = service.createConversation({ title: 'Crash recovery' }, ctx);
    if (!created.ok) throw new Error(created.error);
    const exchange = pendingExchange(created.data, '2026-11-22T08:00:01.000Z');
    first.createMessageExchange({
      ...exchange,
      streamEvent: {
        message_id: exchange.assistantMessage.message_id,
        event_type: 'message.pending',
        data: { message_id: exchange.assistantMessage.message_id },
        created_at: '2026-11-22T08:00:01.000Z',
      },
    });
    first.close();

    const reopened = new SqliteConversationStore({ dbPath });
    new ConversationService({
      store: reopened,
      router: fakeRouter().router,
      auditLogger: auditLogger(),
      systemConfig,
      clock: () => new Date('2026-11-22T08:00:02.000Z'),
    });
    const message = reopened.getConversationMessage(
      exchange.assistantMessage.message_id,
      ctx.actor.id,
    );
    const job = reopened.getGenerationJobByMessageId(
      exchange.assistantMessage.message_id,
      ctx.actor.id,
    );
    assert.equal(message?.status, 'failed');
    assert.equal(message?.error_code, 'GENERATION_INTERRUPTED');
    assert.equal(job?.status, 'failed');
    const events = reopened.listMessageStreamEvents(
      exchange.assistantMessage.message_id,
    );
    assert.equal(
      events.filter((event) => event.event_type === 'message.error').length,
      1,
    );
    reopened.close();
  });
});
