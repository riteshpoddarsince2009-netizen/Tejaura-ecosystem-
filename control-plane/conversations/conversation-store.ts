import type {
  ApiIdempotencyRecord,
  ConversationGenerationJobRecord,
  ConversationMessageRecord,
  ConversationMessageStatus,
  ConversationRecord,
  ConversationStatus,
  CreateMessageExchangeInput,
  MessageActionRefRecord,
  MessageCitationRecord,
  MessageStreamEventRecord,
} from '../db/store-types.ts';

export interface ConversationStore {
  close(): void;
  createConversation(record: ConversationRecord): ConversationRecord;
  getConversation(conversationId: string, ownerId: string): ConversationRecord | null;
  listConversations(params: {
    ownerId: string;
    query?: string;
    archived?: boolean;
    projectId?: string;
    limit?: number;
    cursor?: string;
  }): { items: ConversationRecord[]; nextCursor: string | null; hasMore: boolean };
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
    | { ok: false; code: 'NOT_FOUND' | 'VERSION_CONFLICT'; currentVersion?: number };
  softDeleteConversation(params: {
    conversationId: string;
    ownerId: string;
    expectedVersion: number;
    deletedAt: string;
  }):
    | { ok: true; conversation: ConversationRecord }
    | { ok: false; code: 'NOT_FOUND' | 'VERSION_CONFLICT'; currentVersion?: number };
  createMessageExchange(input: CreateMessageExchangeInput): {
    userMessage: ConversationMessageRecord;
    assistantMessage: ConversationMessageRecord;
    job: ConversationGenerationJobRecord;
    duplicate: boolean;
  };
  getConversationMessage(messageId: string, ownerId: string): ConversationMessageRecord | null;
  listConversationMessages(params: {
    conversationId: string;
    ownerId: string;
    limit?: number;
    afterMessageId?: string;
  }): ConversationMessageRecord[];
  appendMessageCitation(record: MessageCitationRecord): MessageCitationRecord;
  listMessageCitations(messageId: string): MessageCitationRecord[];
  appendMessageActionRef(record: MessageActionRefRecord): MessageActionRefRecord;
  listMessageActionRefs(messageId: string): MessageActionRefRecord[];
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
  }): ConversationMessageRecord | null;
  getGenerationJobByMessageId(
    messageId: string,
    ownerId: string,
  ): ConversationGenerationJobRecord | null;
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
  }): ConversationGenerationJobRecord | null;
  appendMessageStreamEvent(event: {
    message_id: string;
    event_type: string;
    data: Record<string, unknown>;
    created_at: string;
  }): MessageStreamEventRecord;
  listMessageStreamEvents(
    messageId: string,
    afterEventId?: number,
  ): MessageStreamEventRecord[];
  recoverInterruptedConversationJobs(nowIso: string): number;
  getApiIdempotencyRecord(
    keyHash: string,
    nowIso?: string,
  ): ApiIdempotencyRecord | null;
  saveApiIdempotencyRecord(record: ApiIdempotencyRecord): void;
  reserveApiIdempotencyRecord(
    record: Omit<ApiIdempotencyRecord, 'response_status' | 'response_json'>,
    nowIso: string,
  ): boolean;
  completeApiIdempotencyRecord(
    keyHash: string,
    responseStatus: number,
    responseJson: string,
  ): boolean;
  deleteApiIdempotencyRecord(keyHash: string): boolean;
  deleteExpiredApiIdempotencyRecords(nowIso: string): number;
}
