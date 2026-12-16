import type { DatabaseSync } from 'node:sqlite';

export interface SchemaMigration {
  version: number;
  name: string;
  sql: string;
}

export const STAGE3_MIGRATIONS: readonly SchemaMigration[] = [
  {
    version: 1,
    name: '001_initial_stage3_orchestration',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL CHECK (
          status IN ('queued', 'running', 'waiting_for_approval', 'succeeded', 'failed', 'cancelled')
        ),
        autonomy_level TEXT NOT NULL CHECK (
          autonomy_level IN ('L0', 'L1', 'L2', 'L3', 'L4')
        ),
        environment TEXT NOT NULL CHECK (
          environment IN ('sandbox', 'local', 'staging', 'production')
        ),
        action TEXT NOT NULL,
        resource_id TEXT NOT NULL,
        declared_scopes_json TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 50 CHECK (priority >= 0 AND priority <= 100),
        idempotency_key TEXT UNIQUE,
        idempotent_action INTEGER NOT NULL DEFAULT 1 CHECK (idempotent_action IN (0, 1)),
        deadline_at TEXT,
        retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
        max_retries INTEGER NOT NULL DEFAULT 0 CHECK (max_retries >= 0),
        timeout_ms INTEGER NOT NULL DEFAULT 30000 CHECK (timeout_ms >= 100),
        next_run_at TEXT NOT NULL,
        schedule_id TEXT,
        requested_by TEXT NOT NULL,
        assigned_agent_id TEXT,
        input_json TEXT NOT NULL,
        result_json TEXT,
        error_json TEXT,
        approval_ids_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        schema_version TEXT NOT NULL DEFAULT '1.0.0'
      );

      CREATE INDEX IF NOT EXISTS idx_tasks_queue
        ON tasks (status, next_run_at, priority DESC, created_at ASC);

      CREATE TABLE IF NOT EXISTS task_events (
        event_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        from_status TEXT,
        to_status TEXT,
        actor_id TEXT NOT NULL,
        message TEXT NOT NULL,
        metadata_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_task_events_task_id
        ON task_events (task_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS schedules (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        interval_seconds INTEGER NOT NULL CHECK (interval_seconds >= 10),
        next_run_at TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        task_template_json TEXT NOT NULL,
        last_task_id TEXT,
        last_run_at TEXT,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_schedules_due
        ON schedules (enabled, next_run_at ASC);

      CREATE TABLE IF NOT EXISTS execution_attempts (
        attempt_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        attempt_number INTEGER NOT NULL CHECK (attempt_number >= 1),
        worker_id TEXT NOT NULL,
        lease_token TEXT NOT NULL,
        lease_expires_at TEXT NOT NULL,
        status TEXT NOT NULL CHECK (
          status IN ('leased', 'running', 'succeeded', 'failed', 'timed_out', 'abandoned', 'cancelled')
        ),
        started_at TEXT NOT NULL,
        heartbeat_at TEXT NOT NULL,
        finished_at TEXT,
        error_code TEXT,
        error_message TEXT,
        runtime_type TEXT,
        model_id TEXT,
        external_effect_dispatched INTEGER NOT NULL DEFAULT 0 CHECK (external_effect_dispatched IN (0, 1)),
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_attempts_task_id
        ON execution_attempts (task_id, attempt_number DESC);

      CREATE INDEX IF NOT EXISTS idx_attempts_active_leases
        ON execution_attempts (status, lease_expires_at ASC);

      CREATE TABLE IF NOT EXISTS approvals (
        id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        action TEXT NOT NULL,
        requested_by TEXT NOT NULL,
        requested_at TEXT NOT NULL,
        status TEXT NOT NULL CHECK (
          status IN ('pending', 'approved', 'rejected', 'expired')
        ),
        reviewed_by TEXT,
        reviewed_at TEXT,
        reason TEXT NOT NULL,
        scope_json TEXT NOT NULL,
        environment TEXT NOT NULL CHECK (
          environment IN ('sandbox', 'local', 'staging', 'production')
        ),
        consumed_at TEXT,
        consumed_for_task_id TEXT,
        schema_version TEXT NOT NULL DEFAULT '1.0.0'
      );

      CREATE INDEX IF NOT EXISTS idx_approvals_task_id
        ON approvals (task_id);

      CREATE TABLE IF NOT EXISTS idempotency_records (
        idempotency_key TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        effect_state TEXT NOT NULL CHECK (
          effect_state IN ('pending', 'dispatched', 'completed', 'cancelled')
        ),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      );
    `,
  },
  {
    version: 2,
    name: '002_stage4_agent_execution',
    sql: `
      CREATE TABLE IF NOT EXISTS agent_execution_jobs (
        job_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        attempt_id TEXT,
        agent_id TEXT NOT NULL,
        agent_department TEXT NOT NULL,
        agent_role TEXT NOT NULL,
        sandbox_provider TEXT NOT NULL,
        isolation_level TEXT NOT NULL CHECK (
          isolation_level IN ('mock_in_process', 'isolated_container')
        ),
        status TEXT NOT NULL CHECK (
          status IN ('queued', 'running', 'completed', 'failed', 'cancelled')
        ),
        requested_action TEXT NOT NULL,
        resource_id TEXT NOT NULL,
        environment TEXT NOT NULL CHECK (
          environment IN ('sandbox', 'local', 'staging', 'production')
        ),
        permission_decision TEXT NOT NULL CHECK (
          permission_decision IN ('allow', 'deny', 'require_approval')
        ),
        policy_reason_code TEXT NOT NULL,
        approval_id TEXT,
        tool_ids_json TEXT NOT NULL,
        declared_scopes_json TEXT NOT NULL,
        allowed_paths_json TEXT NOT NULL,
        network_mode TEXT NOT NULL CHECK (
          network_mode IN ('none', 'allowlisted_endpoints')
        ),
        network_allowlist_json TEXT NOT NULL,
        browser_mode TEXT NOT NULL CHECK (
          browser_mode IN ('disabled', 'read_only_allowlisted')
        ),
        input_json TEXT NOT NULL,
        idempotency_key TEXT UNIQUE,
        idempotent_action INTEGER NOT NULL DEFAULT 1 CHECK (idempotent_action IN (0, 1)),
        retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
        max_retries INTEGER NOT NULL DEFAULT 0 CHECK (max_retries >= 0),
        timeout_ms INTEGER NOT NULL DEFAULT 30000 CHECK (timeout_ms >= 100),
        next_run_at TEXT NOT NULL,
        result_json TEXT,
        error_json TEXT,
        created_at TEXT NOT NULL,
        started_at TEXT,
        finished_at TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_agent_jobs_queue
        ON agent_execution_jobs (status, next_run_at, created_at ASC);

      CREATE INDEX IF NOT EXISTS idx_agent_jobs_task
        ON agent_execution_jobs (task_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS agent_execution_logs (
        log_id TEXT PRIMARY KEY,
        job_id TEXT,
        task_id TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        requested_action TEXT NOT NULL,
        permission_decision TEXT NOT NULL CHECK (
          permission_decision IN ('allow', 'deny', 'require_approval')
        ),
        policy_reason_code TEXT NOT NULL,
        approval_id TEXT,
        outcome TEXT NOT NULL CHECK (
          outcome IN ('queued', 'running', 'completed', 'failed', 'cancelled', 'denied', 'approval_required')
        ),
        summary TEXT NOT NULL,
        details_json TEXT NOT NULL,
        secrets_redacted INTEGER NOT NULL DEFAULT 0 CHECK (secrets_redacted IN (0, 1)),
        created_at TEXT NOT NULL,
        FOREIGN KEY (job_id) REFERENCES agent_execution_jobs(job_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_agent_exec_logs_job
        ON agent_execution_logs (job_id, created_at ASC);

      CREATE INDEX IF NOT EXISTS idx_agent_exec_logs_task
        ON agent_execution_logs (task_id, created_at ASC);
    `,
  },
  {
    version: 3,
    name: '003_stage45_management_center',
    sql: `
      CREATE TABLE IF NOT EXISTS managed_agents (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        department TEXT NOT NULL CHECK (
          department IN ('research', 'engineering', 'seo', 'design', 'content', 'analytics', 'customer_support')
        ),
        role TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL CHECK (
          status IN ('active', 'paused', 'disabled', 'retired')
        ),
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        permitted_autonomy_level TEXT NOT NULL CHECK (
          permitted_autonomy_level IN ('L0', 'L1', 'L2', 'L3')
        ),
        allowed_tool_ids_json TEXT NOT NULL,
        preferred_model_ids_json TEXT NOT NULL,
        backup_model_ids_json TEXT NOT NULL,
        max_concurrent_jobs INTEGER NOT NULL DEFAULT 1 CHECK (max_concurrent_jobs >= 1 AND max_concurrent_jobs <= 10),
        timeout_ms INTEGER NOT NULL DEFAULT 30000 CHECK (timeout_ms >= 500 AND timeout_ms <= 300000),
        allowed_paths_json TEXT NOT NULL,
        network_mode TEXT NOT NULL DEFAULT 'none' CHECK (
          network_mode IN ('none', 'allowlisted_endpoints')
        ),
        last_health_status TEXT NOT NULL DEFAULT 'unknown' CHECK (
          last_health_status IN ('healthy', 'degraded', 'offline', 'unknown')
        ),
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        schema_version TEXT NOT NULL DEFAULT '1.0.0'
      );

      CREATE INDEX IF NOT EXISTS idx_managed_agents_dept
        ON managed_agents (department, status, created_at DESC);

      CREATE TABLE IF NOT EXISTS managed_models (
        model_id TEXT PRIMARY KEY,
        model_name TEXT NOT NULL,
        model_family TEXT NOT NULL,
        model_version TEXT NOT NULL,
        source TEXT NOT NULL CHECK (
          source IN ('modelscope', 'huggingface', 'local_mirror', 'owner_archive')
        ),
        repo_id TEXT NOT NULL,
        revision TEXT NOT NULL,
        local_model_path TEXT,
        controlled_runtime_endpoint TEXT,
        runtime_type TEXT NOT NULL,
        compatibility_status TEXT NOT NULL CHECK (
          compatibility_status IN ('verified', 'untested', 'unsupported')
        ),
        modality TEXT NOT NULL CHECK (
          modality IN ('text', 'code', 'vision', 'audio', 'multimodal')
        ),
        capabilities_json TEXT NOT NULL,
        hardware_requirements_json TEXT NOT NULL,
        quantization TEXT NOT NULL,
        context_length INTEGER NOT NULL,
        size_mb INTEGER NOT NULL DEFAULT 0 CHECK (size_mb >= 0),
        format TEXT NOT NULL DEFAULT 'safetensors',
        install_status TEXT NOT NULL DEFAULT 'not_installed' CHECK (
          install_status IN ('not_installed', 'downloading', 'installed_unverified', 'verified', 'error')
        ),
        verified_on_disk INTEGER NOT NULL DEFAULT 0 CHECK (verified_on_disk IN (0, 1)),
        is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
        is_backup INTEGER NOT NULL DEFAULT 0 CHECK (is_backup IN (0, 1)),
        enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
        availability TEXT NOT NULL DEFAULT 'unknown',
        license_json TEXT NOT NULL,
        node_id TEXT,
        last_verified_at TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_managed_models_runtime
        ON managed_models (runtime_type, enabled, is_default DESC);

      CREATE TABLE IF NOT EXISTS managed_workers (
        worker_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        runtime_type TEXT NOT NULL,
        node_id TEXT NOT NULL,
        base_url TEXT NOT NULL,
        requires_auth INTEGER NOT NULL DEFAULT 1 CHECK (requires_auth IN (0, 1)),
        auth_token_env_var TEXT,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        health_status TEXT NOT NULL DEFAULT 'unknown' CHECK (
          health_status IN ('online', 'offline', 'degraded', 'unknown')
        ),
        current_model_id TEXT,
        active_jobs INTEGER NOT NULL DEFAULT 0 CHECK (active_jobs >= 0),
        queue_length INTEGER NOT NULL DEFAULT 0 CHECK (queue_length >= 0),
        latency_ms INTEGER,
        discovered_models_json TEXT NOT NULL,
        last_checked_at TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_managed_workers_status
        ON managed_workers (enabled, health_status, created_at DESC);

      CREATE TABLE IF NOT EXISTS managed_projects (
        project_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        project_type TEXT NOT NULL CHECK (
          project_type IN ('website', 'web_app', 'api_service', 'automation')
        ),
        description TEXT NOT NULL,
        domain_url TEXT,
        workspace_path TEXT NOT NULL,
        environment TEXT NOT NULL CHECK (
          environment IN ('sandbox', 'local', 'staging', 'production')
        ),
        deployment_status TEXT NOT NULL CHECK (
          deployment_status IN ('draft', 'pending_approval', 'deployed', 'degraded', 'failed', 'paused')
        ),
        health_status TEXT NOT NULL DEFAULT 'unknown' CHECK (
          health_status IN ('healthy', 'degraded', 'offline', 'unknown')
        ),
        assigned_agent_ids_json TEXT NOT NULL,
        recent_changes_json TEXT NOT NULL,
        recent_errors_json TEXT NOT NULL,
        pending_approval_id TEXT,
        last_deployed_at TEXT,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_managed_projects_env
        ON managed_projects (environment, deployment_status, created_at DESC);

      CREATE TABLE IF NOT EXISTS system_config_kv (
        config_key TEXT PRIMARY KEY,
        config_value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        updated_by TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS system_backups (
        backup_id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
        sha256 TEXT NOT NULL,
        summary_json TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        restored_at TEXT
      );
    `,
  },
  {
    version: 4,
    name: '004_stage46_multi_agent_execution',
    sql: `
      CREATE TABLE IF NOT EXISTS department_agent_state (
        agent_id TEXT PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'active' CHECK (
          status IN ('active', 'paused', 'disabled', 'retired')
        ),
        health TEXT NOT NULL DEFAULT 'unknown' CHECK (
          health IN ('healthy', 'degraded', 'offline', 'unknown')
        ),
        current_task_id TEXT,
        tasks_completed INTEGER NOT NULL DEFAULT 0 CHECK (tasks_completed >= 0),
        tasks_failed INTEGER NOT NULL DEFAULT 0 CHECK (tasks_failed >= 0),
        last_heartbeat_at TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS delegation_projects (
        project_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        objective TEXT NOT NULL,
        context_json TEXT NOT NULL,
        allowed_agent_ids_json TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS delegation_tasks (
        task_id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        parent_task_id TEXT,
        root_task_id TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        department TEXT NOT NULL,
        status TEXT NOT NULL CHECK (
          status IN (
            'CREATED', 'VALIDATING', 'QUEUED', 'ASSIGNED', 'RUNNING',
            'WAITING_FOR_APPROVAL', 'RETRYING', 'COMPLETED', 'FAILED', 'CANCELLED'
          )
        ),
        action TEXT NOT NULL,
        resource_id TEXT NOT NULL,
        environment TEXT NOT NULL CHECK (
          environment IN ('sandbox', 'local', 'staging', 'production')
        ),
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        input_json TEXT NOT NULL,
        output_json TEXT,
        error_json TEXT,
        risk_level TEXT NOT NULL DEFAULT 'low' CHECK (
          risk_level IN ('low', 'medium', 'high', 'critical')
        ),
        approval_id TEXT,
        approval_required INTEGER NOT NULL DEFAULT 0 CHECK (approval_required IN (0, 1)),
        depth INTEGER NOT NULL DEFAULT 0 CHECK (depth >= 0),
        max_depth INTEGER NOT NULL DEFAULT 2 CHECK (max_depth >= 0),
        retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
        max_retries INTEGER NOT NULL DEFAULT 0 CHECK (max_retries >= 0),
        timeout_ms INTEGER NOT NULL DEFAULT 30000 CHECK (timeout_ms >= 100),
        idempotency_key TEXT UNIQUE,
        dependencies_json TEXT NOT NULL,
        child_task_ids_json TEXT NOT NULL,
        correlation_id TEXT NOT NULL,
        cancellation_requested INTEGER NOT NULL DEFAULT 0 CHECK (cancellation_requested IN (0, 1)),
        started_at TEXT,
        finished_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES delegation_projects(project_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_delegation_tasks_queue
        ON delegation_tasks (status, created_at ASC);

      CREATE INDEX IF NOT EXISTS idx_delegation_tasks_project
        ON delegation_tasks (project_id, parent_task_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS delegation_task_events (
        event_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        from_status TEXT,
        to_status TEXT,
        actor_id TEXT NOT NULL,
        message TEXT NOT NULL,
        metadata_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (task_id) REFERENCES delegation_tasks(task_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_delegation_events_task
        ON delegation_task_events (task_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS model_worker_heartbeats (
        worker_id TEXT PRIMARY KEY,
        runtime_type TEXT NOT NULL,
        endpoint TEXT NOT NULL,
        health TEXT NOT NULL CHECK (
          health IN ('healthy', 'degraded', 'offline', 'unknown')
        ),
        active_jobs INTEGER NOT NULL DEFAULT 0 CHECK (active_jobs >= 0),
        queue_length INTEGER NOT NULL DEFAULT 0 CHECK (queue_length >= 0),
        latency_ms INTEGER,
        models_json TEXT NOT NULL,
        last_error TEXT,
        last_heartbeat_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS execution_alerts (
        alert_id TEXT PRIMARY KEY,
        severity TEXT NOT NULL CHECK (
          severity IN ('info', 'warning', 'critical')
        ),
        code TEXT NOT NULL,
        message TEXT NOT NULL,
        task_id TEXT,
        agent_id TEXT,
        worker_id TEXT,
        created_at TEXT NOT NULL,
        acknowledged_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_execution_alerts_open
        ON execution_alerts (acknowledged_at, created_at DESC);
    `,
  },
  {
    version: 5,
    name: '005_m1_conversations_and_messages',
    sql: `
      CREATE TABLE IF NOT EXISTS conversations (
        conversation_id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        title TEXT NOT NULL,
        project_id TEXT,
        agent_id TEXT,
        status TEXT NOT NULL DEFAULT 'active'
          CHECK (status IN ('active', 'archived')),
        deleted_at TEXT,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_message_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_owner_updated
        ON conversations (owner_id, deleted_at, updated_at DESC, conversation_id DESC);

      CREATE INDEX IF NOT EXISTS idx_conversations_owner_project
        ON conversations (owner_id, project_id, updated_at DESC);

      CREATE TABLE IF NOT EXISTS messages (
        message_id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        role TEXT NOT NULL
          CHECK (role IN ('user', 'assistant', 'system', 'tool')),
        content TEXT NOT NULL,
        status TEXT NOT NULL
          CHECK (status IN ('pending', 'sent', 'streaming', 'complete', 'failed', 'stopped')),
        model_id TEXT,
        runtime_type TEXT,
        fallback_used INTEGER NOT NULL DEFAULT 0 CHECK (fallback_used IN (0, 1)),
        error_code TEXT,
        error_message TEXT,
        error_retryable INTEGER,
        client_message_id TEXT,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_id
        ON messages (conversation_id, client_message_id)
        WHERE client_message_id IS NOT NULL;

      CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
        ON messages (conversation_id, created_at ASC, message_id ASC);

      CREATE INDEX IF NOT EXISTS idx_messages_owner_created
        ON messages (owner_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS message_citations (
        citation_id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL,
        source_id TEXT NOT NULL,
        title TEXT NOT NULL,
        url TEXT,
        retrieved_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_message_citations_message
        ON message_citations (message_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS message_action_refs (
        action_ref_id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL UNIQUE,
        kind TEXT NOT NULL
          CHECK (kind IN ('approval', 'task', 'project', 'mission_draft', 'delegation_task')),
        ref_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_message_action_refs_target
        ON message_action_refs (kind, ref_id);

      CREATE TABLE IF NOT EXISTS conversation_events (
        event_id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        message_id TEXT,
        metadata_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_conversation_events_conversation
        ON conversation_events (conversation_id, created_at ASC);

      CREATE TABLE IF NOT EXISTS conversation_generation_jobs (
        job_id TEXT PRIMARY KEY,
        message_id TEXT NOT NULL UNIQUE,
        conversation_id TEXT NOT NULL,
        owner_id TEXT NOT NULL,
        status TEXT NOT NULL
          CHECK (status IN ('queued', 'running', 'complete', 'failed', 'stopped')),
        model_id TEXT,
        runtime_type TEXT,
        error_code TEXT,
        error_message TEXT,
        error_retryable INTEGER,
        cancel_requested INTEGER NOT NULL DEFAULT 0 CHECK (cancel_requested IN (0, 1)),
        started_at TEXT,
        finished_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE,
        FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_conversation_jobs_message
        ON conversation_generation_jobs (message_id);

      CREATE INDEX IF NOT EXISTS idx_conversation_jobs_owner_status
        ON conversation_generation_jobs (owner_id, status, created_at ASC);

      CREATE TABLE IF NOT EXISTS message_stream_events (
        event_id INTEGER PRIMARY KEY AUTOINCREMENT,
        message_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_message_stream_events_message
        ON message_stream_events (message_id, event_id ASC);
    `,
  },
  {
    version: 6,
    name: '006_m1_idempotency_and_artifacts',
    sql: `
      CREATE TABLE IF NOT EXISTS api_idempotency_keys (
        key_hash TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        route TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        response_status INTEGER NOT NULL,
        response_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_api_idempotency_expiry
        ON api_idempotency_keys (expires_at);

      CREATE TABLE IF NOT EXISTS artifacts (
        artifact_id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        filename TEXT NOT NULL,
        content_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
        sha256 TEXT NOT NULL,
        storage_path TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'ready'
          CHECK (status IN ('uploading', 'ready', 'quarantined', 'deleted')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_artifacts_owner_created
        ON artifacts (owner_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS message_attachments (
        message_id TEXT NOT NULL,
        artifact_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (message_id, artifact_id),
        FOREIGN KEY (message_id) REFERENCES messages(message_id) ON DELETE CASCADE,
        FOREIGN KEY (artifact_id) REFERENCES artifacts(artifact_id) ON DELETE CASCADE
      );
    `,
  },
  {
    version: 7,
    name: '007_m1_approval_subjects_and_versions',
    sql: `
      ALTER TABLE approvals ADD COLUMN subject_type TEXT
        CHECK (subject_type IN ('task', 'project', 'delegation_task', 'worker', 'conversation'));
      ALTER TABLE approvals ADD COLUMN subject_id TEXT;
      ALTER TABLE approvals ADD COLUMN version INTEGER NOT NULL DEFAULT 1
        CHECK (version >= 1);
      ALTER TABLE approvals ADD COLUMN decision_reason TEXT;

      UPDATE approvals
      SET subject_type = CASE
        WHEN task_id LIKE 'proj_%' THEN 'project'
        WHEN task_id LIKE 'dtask_%' THEN 'delegation_task'
        WHEN task_id LIKE 'system:management_control_plane:runtime:%' THEN 'worker'
        ELSE 'task'
      END,
      subject_id = task_id
      WHERE subject_type IS NULL;

      CREATE INDEX IF NOT EXISTS idx_approvals_subject
        ON approvals (subject_type, subject_id, status);

      CREATE INDEX IF NOT EXISTS idx_approvals_status_requested
        ON approvals (status, requested_at DESC, id DESC);

      ALTER TABLE managed_projects ADD COLUMN version INTEGER NOT NULL DEFAULT 1
        CHECK (version >= 1);
      ALTER TABLE managed_agents ADD COLUMN version INTEGER NOT NULL DEFAULT 1
        CHECK (version >= 1);
      ALTER TABLE managed_models ADD COLUMN version INTEGER NOT NULL DEFAULT 1
        CHECK (version >= 1);
      ALTER TABLE managed_workers ADD COLUMN version INTEGER NOT NULL DEFAULT 1
        CHECK (version >= 1);
    `,
  },
  {
    version: 8,
    name: '008_m2_intelligence_and_execution',
    sql: `
      CREATE TABLE IF NOT EXISTS missions (
        mission_id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        parent_mission_id TEXT,
        project_id TEXT,
        delegation_project_id TEXT,
        objective TEXT NOT NULL,
        instruction TEXT NOT NULL,
        mission_type TEXT NOT NULL CHECK (
          mission_type IN ('research', 'website', 'content', 'analytics', 'support', 'security', 'operations', 'general')
        ),
        status TEXT NOT NULL CHECK (
          status IN ('needs_clarification', 'compiled', 'running', 'paused', 'waiting_for_approval', 'completed', 'failed', 'cancelled')
        ),
        confidence REAL NOT NULL DEFAULT 0 CHECK (confidence >= 0 AND confidence <= 1),
        environment TEXT NOT NULL CHECK (
          environment IN ('sandbox', 'local', 'staging', 'production')
        ),
        autonomy_level TEXT NOT NULL CHECK (
          autonomy_level IN ('L0', 'L1', 'L2', 'L3', 'L4')
        ),
        plan_json TEXT NOT NULL,
        clarification_questions_json TEXT NOT NULL,
        assumptions_json TEXT NOT NULL,
        required_capabilities_json TEXT NOT NULL,
        required_permissions_json TEXT NOT NULL,
        approval_checkpoints_json TEXT NOT NULL,
        acceptance_criteria_json TEXT NOT NULL,
        expected_outputs_json TEXT NOT NULL,
        context_snapshot_json TEXT NOT NULL,
        result_json TEXT,
        error_json TEXT,
        checkpoint_json TEXT,
        idempotency_key TEXT,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        compiled_at TEXT,
        started_at TEXT,
        finished_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_missions_owner_status
        ON missions (owner_id, status, created_at DESC);

      CREATE UNIQUE INDEX IF NOT EXISTS idx_missions_idempotency
        ON missions (owner_id, idempotency_key)
        WHERE idempotency_key IS NOT NULL;

      CREATE TABLE IF NOT EXISTS mission_steps (
        step_id TEXT PRIMARY KEY,
        mission_id TEXT NOT NULL,
        step_key TEXT NOT NULL,
        sequence INTEGER NOT NULL CHECK (sequence >= 1),
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        department TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        action TEXT NOT NULL,
        status TEXT NOT NULL CHECK (
          status IN ('planned', 'queued', 'running', 'waiting_for_approval', 'succeeded', 'failed', 'cancelled', 'blocked')
        ),
        depends_on_json TEXT NOT NULL,
        parallelizable INTEGER NOT NULL DEFAULT 1 CHECK (parallelizable IN (0, 1)),
        expected_output TEXT NOT NULL,
        acceptance_criteria_json TEXT NOT NULL,
        required_permissions_json TEXT NOT NULL,
        approval_checkpoint INTEGER NOT NULL DEFAULT 0 CHECK (approval_checkpoint IN (0, 1)),
        selected_tools_json TEXT NOT NULL,
        context_entry_ids_json TEXT NOT NULL,
        delegation_task_id TEXT,
        orchestration_task_id TEXT,
        result_json TEXT,
        error_json TEXT,
        started_at TEXT,
        finished_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (mission_id, step_key),
        FOREIGN KEY (mission_id) REFERENCES missions(mission_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_mission_steps_mission
        ON mission_steps (mission_id, sequence ASC);

      CREATE INDEX IF NOT EXISTS idx_mission_steps_delegation
        ON mission_steps (delegation_task_id);

      CREATE TABLE IF NOT EXISTS mission_events (
        event_id INTEGER PRIMARY KEY AUTOINCREMENT,
        mission_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        actor_id TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (mission_id) REFERENCES missions(mission_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_mission_events_mission
        ON mission_events (mission_id, event_id ASC);

      CREATE TABLE IF NOT EXISTS mission_checkpoints (
        checkpoint_id TEXT PRIMARY KEY,
        mission_id TEXT NOT NULL,
        sequence INTEGER NOT NULL CHECK (sequence >= 1),
        state_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (mission_id) REFERENCES missions(mission_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_mission_checkpoints_mission
        ON mission_checkpoints (mission_id, sequence DESC);

      CREATE TABLE IF NOT EXISTS context_entries (
        entry_id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        scope TEXT NOT NULL CHECK (
          scope IN ('owner', 'company', 'business', 'project', 'conversation', 'mission', 'task', 'research', 'agent', 'decision', 'lesson')
        ),
        project_id TEXT,
        mission_id TEXT,
        conversation_id TEXT,
        agent_id TEXT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        sensitivity TEXT NOT NULL CHECK (
          sensitivity IN ('public', 'internal', 'confidential', 'restricted')
        ),
        source TEXT NOT NULL,
        confidence REAL NOT NULL DEFAULT 0.5 CHECK (confidence >= 0 AND confidence <= 1),
        expires_at TEXT,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_context_owner_scope
        ON context_entries (owner_id, scope, updated_at DESC);

      CREATE INDEX IF NOT EXISTS idx_context_project
        ON context_entries (project_id, scope, updated_at DESC);

      CREATE TABLE IF NOT EXISTS model_providers (
        provider_id TEXT PRIMARY KEY,
        provider_type TEXT NOT NULL CHECK (
          provider_type IN ('local', 'openai_compatible', 'gemini', 'groq', 'custom')
        ),
        name TEXT NOT NULL,
        base_url TEXT,
        auth_secret_name TEXT,
        enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
        health_status TEXT NOT NULL DEFAULT 'unknown' CHECK (
          health_status IN ('healthy', 'degraded', 'offline', 'unknown')
        ),
        declared_capabilities_json TEXT NOT NULL,
        verified_capabilities_json TEXT NOT NULL,
        model_ids_json TEXT NOT NULL,
        model_metadata_json TEXT NOT NULL DEFAULT '{}',
        latency_ms INTEGER,
        last_checked_at TEXT,
        last_error TEXT,
        version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS model_provider_usage (
        usage_id TEXT PRIMARY KEY,
        provider_id TEXT NOT NULL,
        model_id TEXT NOT NULL,
        request_count INTEGER NOT NULL DEFAULT 0 CHECK (request_count >= 0),
        success_count INTEGER NOT NULL DEFAULT 0 CHECK (success_count >= 0),
        failure_count INTEGER NOT NULL DEFAULT 0 CHECK (failure_count >= 0),
        prompt_tokens INTEGER NOT NULL DEFAULT 0 CHECK (prompt_tokens >= 0),
        completion_tokens INTEGER NOT NULL DEFAULT 0 CHECK (completion_tokens >= 0),
        total_tokens INTEGER NOT NULL DEFAULT 0 CHECK (total_tokens >= 0),
        latency_ms_total INTEGER NOT NULL DEFAULT 0 CHECK (latency_ms_total >= 0),
        last_used_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (provider_id, model_id)
      );

      CREATE INDEX IF NOT EXISTS idx_provider_usage_provider
        ON model_provider_usage (provider_id, last_used_at DESC);

      CREATE TABLE IF NOT EXISTS mission_schedules (
        schedule_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        instruction TEXT NOT NULL,
        project_id TEXT,
        interval_seconds INTEGER NOT NULL CHECK (interval_seconds >= 10),
        next_run_at TEXT NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        auto_start INTEGER NOT NULL DEFAULT 1 CHECK (auto_start IN (0, 1)),
        last_mission_id TEXT,
        last_run_at TEXT,
        created_by TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_mission_schedules_due
        ON mission_schedules (enabled, next_run_at ASC);
    `,
  },
  {
    version: 9,
    name: '009_delegation_queue_priority',
    sql: `
      ALTER TABLE delegation_tasks ADD COLUMN priority INTEGER NOT NULL DEFAULT 50
        CHECK (priority >= 0 AND priority <= 100);
      ALTER TABLE delegation_tasks ADD COLUMN deadline_at TEXT;

      CREATE INDEX IF NOT EXISTS idx_delegation_tasks_priority_queue
        ON delegation_tasks (status, priority DESC, deadline_at ASC, created_at ASC);
    `,
  },

];

export interface AppliedMigrationRecord {
  version: number;
  name: string;
  applied_at: string;
}

export function applyStage3Migrations(
  db: DatabaseSync,
  nowIso: string = new Date().toISOString(),
): AppliedMigrationRecord[] {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC')
    .all() as unknown as AppliedMigrationRecord[];

  const appliedVersions = new Set(appliedRows.map((r) => r.version));

  for (const migration of STAGE3_MIGRATIONS) {
    if (appliedVersions.has(migration.version)) {
      continue;
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migration.sql);
      db.prepare(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
      ).run(migration.version, migration.name, nowIso);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return db
    .prepare('SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC')
    .all() as unknown as AppliedMigrationRecord[];
}
