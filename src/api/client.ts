import type {
  ActiveSessionInfo,
  AgentDepartment,
  AgentExecutionJobItem,
  AgentExecutionLogItem,
  AgentStatus,
  ApprovalItem,
  AuditLogItem,
  AuthStatusResponse,
  AutonomyLevel,
  ComputeNodeItem,
  ConversationItem,
  ConversationMessageItem,
  ConversationStreamEvent,
  ExecutionAttempt,
  ExecutionEnvironment,
  ManagedAgentItem,
  ManagedProjectItem,
  ManagedProjectType,
  ManagedWorkerItem,
  MfaFactorInfo,
  ModelInventoryItem,
  ModelSource,
  OrchestratedTask,
  OwnerProfileInfo,
  ScheduleItem,
  DelegationMetrics,
  DelegationProjectItem,
  DelegationTaskEventItem,
  DelegationTaskItem,
  DelegationTaskStatus,
  DepartmentAgentItem,
  SandboxCapabilitiesItem,
  Stage46Overview,
  SystemAdminOverview,
  DelegationAlertItem,
  WorkerHeartbeatItem,
  SystemBackupItem,
  SystemConfigSettings,
  SystemOverviewResponse,
  TaskEvent,
  TaskStatus,
  UnifiedLogEntry,
} from '../types/controlPlane.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly mfaRequired?: boolean;
  readonly approvalId?: string;
  readonly requiresApproval?: boolean;
  readonly retryable: boolean;

  constructor(
    status: number,
    code: string,
    message: string,
    mfaRequired?: boolean,
    approvalId?: string,
    requiresApproval?: boolean,
    retryable = false,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.mfaRequired = mfaRequired;
    this.approvalId = approvalId;
    this.requiresApproval = requiresApproval;
    this.retryable = retryable;
  }
}

export interface ApiResponseMeta<T> {
  data: T;
  status: number;
  etag: string | null;
  idempotentReplay: boolean;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  ifMatch?: string | number;
  idempotencyKey?: string;
}

export async function apiRequestWithMeta<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<ApiResponseMeta<T>> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['X-TEJAURA-CSRF'] = '1';
  }
  if (options.ifMatch !== undefined) {
    headers['If-Match'] =
      typeof options.ifMatch === 'number'
        ? `"${options.ifMatch}"`
        : options.ifMatch;
  }
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }

  const res = await fetch(path, {
    method,
    credentials: 'include',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || data.ok === false) {
    const approval = data.approval as { id?: unknown } | undefined;
    const nestedError =
      typeof data.error === 'object' && data.error !== null
        ? (data.error as Record<string, unknown>)
        : null;
    throw new ApiError(
      res.status,
      typeof data.code === 'string' ? data.code : 'REQUEST_FAILED',
      typeof data.error === 'string'
        ? data.error
        : typeof nestedError?.message === 'string'
          ? nestedError.message
          : `Control plane request failed with HTTP ${res.status}.`,
      data.mfa_required === true,
      typeof approval?.id === 'string' ? approval.id : undefined,
      data.requires_approval === true,
      data.retryable === true || nestedError?.retryable === true,
    );
  }

  return {
    data: data as T,
    status: res.status,
    etag: res.headers.get('ETag'),
    idempotentReplay: res.headers.get('Idempotent-Replayed') === 'true',
  };
}

async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const response = await apiRequestWithMeta<T>(path, options);
  return response.data;
}

export function createIdempotencyKey(prefix = 'idem'): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export const controlPlaneApi = {
  getAuthStatus(): Promise<AuthStatusResponse> {
    return apiRequest('/api/auth/status');
  },

  setupOwner(input: {
    owner_id: string;
    username: string;
    email: string;
    password: string;
  }): Promise<{
    ok: true;
    owner_id: string;
    username: string;
    recovery_codes: string[];
  }> {
    return apiRequest('/api/auth/setup', { method: 'POST', body: input });
  },

  login(input: {
    identifier: string;
    password: string;
    mfa_code?: string;
  }): Promise<{ ok: true; owner: SystemOverviewResponse['owner'] }> {
    return apiRequest('/api/auth/login', { method: 'POST', body: input });
  },

  logout(): Promise<{ ok: true }> {
    return apiRequest('/api/auth/logout', { method: 'POST', body: {} });
  },

  recoverAccount(input: {
    identifier: string;
    recovery_code: string;
    new_password: string;
  }): Promise<{
    ok: true;
    owner_id: string;
    revoked_sessions: number;
    remaining_recovery_codes: number;
  }> {
    return apiRequest('/api/auth/recover', { method: 'POST', body: input });
  },

  enrollMfa(label: string): Promise<{
    ok: true;
    factor_id: string;
    type: 'totp';
    otpauth_uri?: string;
    provisioning_secret?: string;
  }> {
    return apiRequest('/api/auth/mfa/enroll', {
      method: 'POST',
      body: { label },
    });
  },

  revokeAllSessions(): Promise<{ ok: true; revoked_count: number }> {
    return apiRequest('/api/auth/sessions/revoke-all', {
      method: 'POST',
      body: {},
    });
  },

  getOverview(): Promise<SystemOverviewResponse> {
    return apiRequest('/api/system/overview');
  },

  listTasks(status?: TaskStatus): Promise<{ ok: true; tasks: OrchestratedTask[] }> {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return apiRequest(`/api/tasks${q}`);
  },

  getTaskDetail(taskId: string): Promise<{
    ok: true;
    task: OrchestratedTask;
    events: TaskEvent[];
    attempts: ExecutionAttempt[];
  }> {
    return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`);
  },

  createTask(input: {
    title: string;
    description: string;
    action: string;
    resource_id: string;
    environment: ExecutionEnvironment;
    autonomy_level: AutonomyLevel;
    declared_scopes: string[];
    priority: number;
    idempotency_key?: string;
    idempotent_action: boolean;
    max_retries: number;
    timeout_ms: number;
    input: Record<string, unknown>;
  }): Promise<{
    ok: true;
    duplicate: boolean;
    task: OrchestratedTask;
    approval_id?: string;
  }> {
    return apiRequest('/api/tasks', { method: 'POST', body: input });
  },

  cancelTask(taskId: string, reason: string): Promise<{ ok: true; task: OrchestratedTask }> {
    return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/cancel`, {
      method: 'POST',
      body: { reason },
    });
  },

  retryTask(
    taskId: string,
    confirmNonIdempotentRetry: boolean,
  ): Promise<{ ok: true; task: OrchestratedTask }> {
    return apiRequest(`/api/tasks/${encodeURIComponent(taskId)}/retry`, {
      method: 'POST',
      body: { confirm_non_idempotent_retry: confirmNonIdempotentRetry },
    });
  },

  listSchedules(): Promise<{ ok: true; schedules: ScheduleItem[] }> {
    return apiRequest('/api/schedules');
  },

  createSchedule(input: {
    name: string;
    description: string;
    interval_seconds: number;
    task_template: ScheduleItem['task_template'];
  }): Promise<{ ok: true; schedule: ScheduleItem }> {
    return apiRequest('/api/schedules', { method: 'POST', body: input });
  },

  toggleSchedule(
    scheduleId: string,
    enabled: boolean,
  ): Promise<{ ok: true; schedule: ScheduleItem }> {
    return apiRequest(`/api/schedules/${encodeURIComponent(scheduleId)}/toggle`, {
      method: 'POST',
      body: { enabled },
    });
  },

  listApprovals(): Promise<{ ok: true; approvals: ApprovalItem[] }> {
    return apiRequest('/api/approvals');
  },

  decideApproval(
    approvalId: string,
    decision: 'approved' | 'rejected',
    reason: string,
    version?: number,
  ): Promise<{
    ok: true;
    approval: ApprovalItem;
    task: OrchestratedTask | null;
  }> {
    return apiRequest(`/api/approvals/${encodeURIComponent(approvalId)}/decide`, {
      method: 'POST',
      ifMatch: version,
      body: { decision, reason, decision_reason: reason },
    });
  },

  listModels(): Promise<{
    ok: true;
    primary_runtime: string;
    models: ModelInventoryItem[];
    compute_nodes: ComputeNodeItem[];
    trusted_endpoints: SystemOverviewResponse['trusted_endpoints'];
  }> {
    return apiRequest('/api/models');
  },

  probeModel(modelId: string): Promise<{
    ok: true;
    probe: {
      available: boolean;
      status: string;
      code: string;
      reason: string;
    };
  }> {
    return apiRequest(`/api/models/${encodeURIComponent(modelId)}/probe`, {
      method: 'POST',
      body: {},
    });
  },

  runWorkerTick(): Promise<{
    ok: true;
    report: {
      recovered_abandoned: number;
      schedules_triggered: number;
      task_executed: boolean;
      executed_task_id?: string;
      executed_status?: string;
    };
  }> {
    return apiRequest('/api/worker/tick', { method: 'POST', body: {} });
  },

  listAuditEvents(): Promise<{ ok: true; events: AuditLogItem[] }> {
    return apiRequest('/api/audit');
  },

  // -------------------- Stage 4.5 Profile, Sessions & MFA --------------------

  getProfile(): Promise<{ ok: true; profile: OwnerProfileInfo }> {
    return apiRequest('/api/auth/profile');
  },

  updateProfile(input: {
    display_name?: string;
    email?: string;
    timezone?: string;
  }): Promise<{ ok: true; profile: OwnerProfileInfo }> {
    return apiRequest('/api/auth/profile', { method: 'PATCH', body: input });
  },

  changePassword(input: {
    current_password: string;
    new_password: string;
  }): Promise<{ ok: true; revoked_other_sessions: number; password_changed_at: string }> {
    return apiRequest('/api/auth/password', { method: 'POST', body: input });
  },

  listSessions(includeRevoked = false): Promise<{
    ok: true;
    sessions: ActiveSessionInfo[];
  }> {
    return apiRequest(`/api/auth/sessions${includeRevoked ? '?include_revoked=true' : ''}`);
  },

  revokeSession(sessionId: string): Promise<{ ok: true; revoked_current: boolean }> {
    return apiRequest(`/api/auth/sessions/${encodeURIComponent(sessionId)}/revoke`, {
      method: 'POST',
      body: {},
    });
  },

  revokeOtherSessions(): Promise<{ ok: true; revoked_count: number }> {
    return apiRequest('/api/auth/sessions/revoke-others', {
      method: 'POST',
      body: {},
    });
  },

  listMfaFactors(): Promise<{
    ok: true;
    factors: MfaFactorInfo[];
    recovery_codes_remaining: number;
  }> {
    return apiRequest('/api/auth/mfa');
  },

  toggleMfaFactor(
    factorId: string,
    enabled: boolean,
    currentPassword: string,
  ): Promise<{ ok: true; factor: MfaFactorInfo }> {
    return apiRequest(`/api/auth/mfa/${encodeURIComponent(factorId)}/toggle`, {
      method: 'POST',
      body: { enabled, current_password: currentPassword },
    });
  },

  removeMfaFactor(
    factorId: string,
    currentPassword: string,
  ): Promise<{ ok: true; factor_id: string }> {
    return apiRequest(`/api/auth/mfa/${encodeURIComponent(factorId)}`, {
      method: 'DELETE',
      body: { current_password: currentPassword },
    });
  },

  regenerateRecoveryCodes(currentPassword: string): Promise<{
    ok: true;
    recovery_codes: string[];
  }> {
    return apiRequest('/api/auth/recovery-codes/regenerate', {
      method: 'POST',
      body: { current_password: currentPassword },
    });
  },

  // -------------------- Stage 4.5 Agent Management --------------------

  listAgents(filter?: {
    department?: AgentDepartment | 'all';
    status?: AgentStatus | 'all';
    limit?: number;
    offset?: number;
  }): Promise<{
    ok: true;
    agents: ManagedAgentItem[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const params = new URLSearchParams();
    if (filter?.department && filter.department !== 'all') {
      params.set('department', filter.department);
    }
    if (filter?.status && filter.status !== 'all') {
      params.set('status', filter.status);
    }
    if (filter?.limit !== undefined) params.set('limit', String(filter.limit));
    if (filter?.offset !== undefined) params.set('offset', String(filter.offset));
    const q = params.toString();
    return apiRequest(`/api/agents${q ? `?${q}` : ''}`);
  },

  createAgent(input: {
    id?: string;
    name: string;
    department: AgentDepartment;
    role: string;
    description: string;
    permitted_autonomy_level: 'L0' | 'L1' | 'L2' | 'L3';
    allowed_tool_ids: string[];
    preferred_model_ids: string[];
    backup_model_ids: string[];
    max_concurrent_jobs: number;
    timeout_ms: number;
    allowed_paths: string[];
    network_mode: 'none' | 'allowlisted_endpoints';
  }): Promise<{ ok: true; agent: ManagedAgentItem }> {
    return apiRequest('/api/agents', { method: 'POST', body: input });
  },

  updateAgent(
    agentId: string,
    input: Partial<Omit<ManagedAgentItem, 'id' | 'created_at' | 'updated_at'>>,
    version?: number,
  ): Promise<{ ok: true; agent: ManagedAgentItem }> {
    return apiRequest(`/api/agents/${encodeURIComponent(agentId)}`, {
      method: 'PATCH',
      ifMatch: version,
      body: input,
    });
  },

  setAgentStatus(
    agentId: string,
    status: AgentStatus,
    enabled: boolean,
    version?: number,
  ): Promise<{ ok: true; agent: ManagedAgentItem }> {
    return apiRequest(`/api/agents/${encodeURIComponent(agentId)}/status`, {
      method: 'POST',
      ifMatch: version,
      body: { status, enabled },
    });
  },

  getAgentHistory(agentId: string): Promise<{
    ok: true;
    agent: ManagedAgentItem;
    jobs: AgentExecutionJobItem[];
    logs: AgentExecutionLogItem[];
  }> {
    return apiRequest(`/api/agents/${encodeURIComponent(agentId)}/history`);
  },

  // -------------------- Stage 4.5 Model Management --------------------

  createModel(input: {
    model_id: string;
    model_name: string;
    model_family: string;
    model_version: string;
    source: ModelSource;
    repo_id: string;
    revision?: string;
    runtime_type: string;
    format?: string;
    size_mb?: number;
    quantization?: string;
    context_length?: number;
    compatibility_status?: 'verified' | 'untested' | 'unsupported';
    local_model_path?: string | null;
    controlled_runtime_endpoint?: string | null;
    enabled?: boolean;
  }): Promise<{ ok: true; model: ModelInventoryItem }> {
    return apiRequest('/api/models', { method: 'POST', body: input });
  },

  toggleModel(
    modelId: string,
    enabled: boolean,
    version?: number,
  ): Promise<{ ok: true; model: ModelInventoryItem }> {
    return apiRequest(`/api/models/${encodeURIComponent(modelId)}/toggle`, {
      method: 'POST',
      ifMatch: version,
      body: { enabled },
    });
  },

  setModelRole(
    modelId: string,
    role: 'default' | 'backup',
    version?: number,
  ): Promise<{ ok: true; model: ModelInventoryItem }> {
    return apiRequest(`/api/models/${encodeURIComponent(modelId)}/role`, {
      method: 'POST',
      ifMatch: version,
      body: { role },
    });
  },

  verifyModelInstall(modelId: string, version?: number): Promise<{
    ok: true;
    model: ModelInventoryItem;
  }> {
    return apiRequest(`/api/models/${encodeURIComponent(modelId)}/verify-install`, {
      method: 'POST',
      ifMatch: version,
      body: {},
    });
  },

  deleteModel(modelId: string, version?: number): Promise<{ ok: true; model_id: string }> {
    return apiRequest(`/api/models/${encodeURIComponent(modelId)}`, {
      method: 'DELETE',
      ifMatch: version,
    });
  },

  // -------------------- Stage 4.5 Worker & Compute Management --------------------

  listWorkers(limit = 50, offset = 0): Promise<{
    ok: true;
    workers: ManagedWorkerItem[];
    total: number;
  }> {
    return apiRequest(`/api/workers?limit=${limit}&offset=${offset}`);
  },

  createWorker(input: {
    worker_id?: string;
    name: string;
    runtime_type: string;
    node_id: string;
    base_url: string;
    requires_auth?: boolean;
    auth_token_env_var?: string | null;
    enabled?: boolean;
    approval_id?: string;
  }): Promise<{ ok: true; worker: ManagedWorkerItem }> {
    return apiRequest('/api/workers', { method: 'POST', body: input });
  },

  toggleWorker(
    workerId: string,
    enabled: boolean,
    approvalId?: string,
  ): Promise<{ ok: true; worker: ManagedWorkerItem }> {
    return apiRequest(`/api/workers/${encodeURIComponent(workerId)}/toggle`, {
      method: 'POST',
      body: { enabled, ...(approvalId ? { approval_id: approvalId } : {}) },
    });
  },

  probeWorker(workerId: string): Promise<{ ok: true; worker: ManagedWorkerItem }> {
    return apiRequest(`/api/workers/${encodeURIComponent(workerId)}/probe`, {
      method: 'POST',
      body: {},
    });
  },

  deleteWorker(
    workerId: string,
    approvalId?: string,
  ): Promise<{ ok: true; worker_id: string }> {
    const query = approvalId
      ? `?approval_id=${encodeURIComponent(approvalId)}`
      : '';
    return apiRequest(
      `/api/workers/${encodeURIComponent(workerId)}${query}`,
      { method: 'DELETE' },
    );
  },

  // -------------------- Stage 4.5 Project & Website Management --------------------

  listProjects(filter?: {
    environment?: ExecutionEnvironment | 'all';
    limit?: number;
    offset?: number;
  }): Promise<{
    ok: true;
    projects: ManagedProjectItem[];
    total: number;
  }> {
    const params = new URLSearchParams();
    if (filter?.environment && filter.environment !== 'all') {
      params.set('environment', filter.environment);
    }
    if (filter?.limit !== undefined) params.set('limit', String(filter.limit));
    if (filter?.offset !== undefined) params.set('offset', String(filter.offset));
    const q = params.toString();
    return apiRequest(`/api/projects${q ? `?${q}` : ''}`);
  },

  createProject(input: {
    name: string;
    slug?: string;
    project_type: ManagedProjectType;
    description?: string;
    domain_url?: string | null;
    workspace_path?: string;
    environment: ExecutionEnvironment;
    assigned_agent_ids: string[];
  }): Promise<{ ok: true; project: ManagedProjectItem }> {
    return apiRequest('/api/projects', { method: 'POST', body: input });
  },

  updateProject(
    projectId: string,
    input: Partial<{
      name: string;
      slug: string;
      project_type: ManagedProjectType;
      description: string;
      domain_url: string | null;
      workspace_path: string;
      environment: ExecutionEnvironment;
      assigned_agent_ids: string[];
    }>,
    version?: number,
  ): Promise<{ ok: true; project: ManagedProjectItem }> {
    return apiRequest(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      ifMatch: version,
      body: input,
    });
  },

  deployProject(
    projectId: string,
    input: {
      target_environment?: ExecutionEnvironment;
      notes?: string;
      approval_id?: string;
    },
    version?: number,
  ): Promise<{
    ok: true;
    project: ManagedProjectItem;
    requires_approval: boolean;
    approval?: ApprovalItem;
  }> {
    return apiRequest(`/api/projects/${encodeURIComponent(projectId)}/deploy`, {
      method: 'POST',
      ifMatch: version,
      body: input,
    });
  },

  deleteProject(
    projectId: string,
    version?: number,
  ): Promise<{ ok: true; project_id: string }> {
    return apiRequest(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
      ifMatch: version,
    });
  },

  // -------------------- M1 Owner Conversations --------------------

  listConversations(params: {
    q?: string;
    archived?: boolean;
    project_id?: string;
    limit?: number;
    cursor?: string;
  } = {}): Promise<{
    ok: true;
    conversations: ConversationItem[];
    next_cursor: string | null;
    has_more: boolean;
  }> {
    const query = new URLSearchParams();
    if (params.q) query.set('q', params.q);
    if (params.archived) query.set('archived', 'true');
    if (params.project_id) query.set('project_id', params.project_id);
    if (params.limit) query.set('limit', String(params.limit));
    if (params.cursor) query.set('cursor', params.cursor);
    const suffix = query.toString();
    return apiRequest(`/api/v1/conversations${suffix ? `?${suffix}` : ''}`);
  },

  createConversation(
    input: { title?: string; project_id?: string | null; agent_id?: string | null },
    idempotencyKey: string,
  ): Promise<{ ok: true; conversation: ConversationItem }> {
    return apiRequest('/api/v1/conversations', {
      method: 'POST',
      idempotencyKey,
      body: input,
    });
  },

  getConversation(
    conversationId: string,
  ): Promise<{ ok: true; conversation: ConversationItem }> {
    return apiRequest(`/api/v1/conversations/${encodeURIComponent(conversationId)}`);
  },

  updateConversation(
    conversationId: string,
    input: Partial<{
      title: string;
      status: 'active' | 'archived';
      project_id: string | null;
      agent_id: string | null;
    }>,
    version: number,
  ): Promise<{ ok: true; conversation: ConversationItem }> {
    return apiRequest(`/api/v1/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'PATCH',
      ifMatch: version,
      body: input,
    });
  },

  deleteConversation(
    conversationId: string,
    version: number,
  ): Promise<{ ok: true; conversation_id: string; deleted: true }> {
    return apiRequest(`/api/v1/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
      ifMatch: version,
    });
  },

  listConversationMessages(
    conversationId: string,
    params: { limit?: number; after_message_id?: string } = {},
  ): Promise<{ ok: true; messages: ConversationMessageItem[]; has_more: boolean }> {
    const query = new URLSearchParams();
    if (params.limit) query.set('limit', String(params.limit));
    if (params.after_message_id) query.set('after_message_id', params.after_message_id);
    const suffix = query.toString();
    return apiRequest(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages${suffix ? `?${suffix}` : ''}`,
    );
  },

  appendConversationMessage(
    conversationId: string,
    input: {
      content: string;
      requested_agent_id?: string | null;
      client_message_id?: string;
    },
    idempotencyKey: string,
  ): Promise<{
    ok: true;
    user_message: ConversationMessageItem;
    assistant_message: ConversationMessageItem;
    stream_url: string;
    duplicate: boolean;
  }> {
    return apiRequest(
      `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
      { method: 'POST', idempotencyKey, body: input },
    );
  },

  stopConversationMessage(
    messageId: string,
  ): Promise<{ ok: true; message: ConversationMessageItem }> {
    return apiRequest(`/api/v1/messages/${encodeURIComponent(messageId)}/stop`, {
      method: 'POST',
      body: {},
    });
  },

  conversationStreamUrl(messageId: string): string {
    return `/api/v1/messages/${encodeURIComponent(messageId)}/stream`;
  },

  openConversationStream(
    messageId: string,
    handlers: {
      onEvent: (event: ConversationStreamEvent) => void;
      onEnd?: (status: string) => void;
      onError?: () => void;
    },
  ): EventSource {
    const source = new EventSource(this.conversationStreamUrl(messageId));
    const eventTypes = [
      'message.pending',
      'message.delta',
      'message.citation',
      'message.action',
      'message.done',
      'message.error',
      'message.stopped',
    ];
    for (const eventType of eventTypes) {
      source.addEventListener(eventType, (event) => {
        const payload = JSON.parse((event as MessageEvent).data) as Record<string, unknown>;
        handlers.onEvent({
          event_id: Number((event as MessageEvent).lastEventId || 0),
          message_id: messageId,
          event_type: eventType,
          data: payload,
          created_at: new Date().toISOString(),
        });
      });
    }
    source.addEventListener('stream.end', (event) => {
      const payload = JSON.parse((event as MessageEvent).data) as { status?: unknown };
      handlers.onEnd?.(typeof payload.status === 'string' ? payload.status : 'complete');
      source.close();
    });
    source.onerror = () => handlers.onError?.();
    return source;
  },

  // -------------------- Stage 4.6 Department Agents & Orchestration --------------------

  getStage46Overview(): Promise<{ ok: true } & Stage46Overview> {
    return apiRequest('/api/stage46/overview');
  },

  listStage46Agents(): Promise<{
    ok: true;
    agents: DepartmentAgentItem[];
    sandbox: SandboxCapabilitiesItem | null;
  }> {
    return apiRequest('/api/stage46/agents');
  },

  getStage46Sandbox(): Promise<{ ok: true; sandbox: SandboxCapabilitiesItem | null }> {
    return apiRequest('/api/stage46/sandbox');
  },

  listStage46Projects(): Promise<{ ok: true; projects: DelegationProjectItem[] }> {
    return apiRequest('/api/stage46/projects');
  },

  createStage46Project(input: {
    name: string;
    objective: string;
    context?: Record<string, unknown>;
    environment?: 'sandbox' | 'local' | 'staging';
    idempotency_key?: string;
  }): Promise<{
    ok: true;
    project: DelegationProjectItem;
    task: DelegationTaskItem;
    duplicate: boolean;
  }> {
    return apiRequest('/api/stage46/projects', { method: 'POST', body: input });
  },

  listStage46Tasks(filter?: {
    project_id?: string;
    agent_id?: string;
    status?: DelegationTaskStatus;
    limit?: number;
  }): Promise<{
    ok: true;
    tasks: DelegationTaskItem[];
    metrics: DelegationMetrics;
  }> {
    const params = new URLSearchParams();
    if (filter?.project_id) params.set('project_id', filter.project_id);
    if (filter?.agent_id) params.set('agent_id', filter.agent_id);
    if (filter?.status) params.set('status', filter.status);
    if (filter?.limit !== undefined) params.set('limit', String(filter.limit));
    const q = params.toString();
    return apiRequest(`/api/stage46/tasks${q ? `?${q}` : ''}`);
  },

  getStage46Task(taskId: string): Promise<{
    ok: true;
    task: DelegationTaskItem;
    project: DelegationProjectItem | null;
    events: DelegationTaskEventItem[];
    children: DelegationTaskItem[];
  }> {
    return apiRequest(`/api/stage46/tasks/${encodeURIComponent(taskId)}`);
  },

  cancelStage46Task(taskId: string, reason: string): Promise<{
    ok: true;
    task: DelegationTaskItem;
    cancelled_count: number;
  }> {
    return apiRequest(`/api/stage46/tasks/${encodeURIComponent(taskId)}/cancel`, {
      method: 'POST',
      body: { reason },
    });
  },

  processStage46Queue(limit = 5): Promise<{
    ok: true;
    summary: {
      processed: number;
      completed: number;
      failed: number;
      waiting_for_approval: number;
    };
    metrics: DelegationMetrics;
  }> {
    return apiRequest('/api/stage46/queue/process', {
      method: 'POST',
      body: { limit },
    });
  },

  getStage46Metrics(): Promise<{
    ok: true;
    metrics: DelegationMetrics;
    alerts: DelegationAlertItem[];
    workers: WorkerHeartbeatItem[];
  }> {
    return apiRequest('/api/stage46/metrics');
  },

  acknowledgeStage46Alert(alertId: string): Promise<{ ok: true; alert_id: string }> {
    return apiRequest(`/api/stage46/alerts/${encodeURIComponent(alertId)}/ack`, {
      method: 'POST',
      body: {},
    });
  },

  // -------------------- Stage 4.5 System Administration --------------------

  getSystemAdmin(): Promise<{ ok: true; admin: SystemAdminOverview }> {
    return apiRequest('/api/system/admin');
  },

  updateSystemConfig(input: Partial<SystemConfigSettings>): Promise<{
    ok: true;
    config: SystemConfigSettings;
  }> {
    return apiRequest('/api/system/config', { method: 'PATCH', body: input });
  },

  listSystemLogs(filter?: {
    source?: 'all' | 'audit' | 'task_event' | 'agent_execution';
    severity?: 'all' | 'info' | 'warn' | 'error';
    limit?: number;
    offset?: number;
  }): Promise<{
    ok: true;
    logs: UnifiedLogEntry[];
    total: number;
    limit: number;
    offset: number;
  }> {
    const params = new URLSearchParams();
    if (filter?.source) params.set('source', filter.source);
    if (filter?.severity) params.set('severity', filter.severity);
    if (filter?.limit !== undefined) params.set('limit', String(filter.limit));
    if (filter?.offset !== undefined) params.set('offset', String(filter.offset));
    const q = params.toString();
    return apiRequest(`/api/system/logs${q ? `?${q}` : ''}`);
  },

  createBackup(): Promise<{ ok: true; backup: SystemBackupItem }> {
    return apiRequest('/api/system/backups', { method: 'POST', body: {} });
  },

  restoreBackup(backupId: string): Promise<{ ok: true; backup: SystemBackupItem }> {
    return apiRequest(`/api/system/backups/${encodeURIComponent(backupId)}/restore`, {
      method: 'POST',
      body: {},
    });
  },
};
