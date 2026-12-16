import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, describe, it } from 'node:test';

import { SqliteOrchestrationStore } from '../db/index.ts';
import type { ManagedProjectRecord } from '../db/store-types.ts';

const dirs: string[] = [];

function tempDbPath(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m1-migrations-'));
  dirs.push(dir);
  return path.join(dir, 'tejaura.db');
}

after(() => {
  for (const dir of dirs) fs.rmSync(dir, { recursive: true, force: true });
});

describe('M1 — persistence migrations and record versioning', () => {
  it('applies migrations 1 through 9 and creates conversation and M2 tables', () => {
    const dbPath = tempDbPath();
    const store = new SqliteOrchestrationStore({ dbPath });
    try {
      const applied = store.getAppliedMigrations();
      const versions = applied.map((entry) => entry.version);
      assert.deepEqual(versions, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
      assert.ok(applied.some((entry) => entry.name.includes('conversations_and_messages')));
      assert.ok(applied.some((entry) => entry.name.includes('approval_subjects_and_versions')));
      assert.ok(applied.some((entry) => entry.name.includes('idempotency_and_artifacts')));
      assert.ok(applied.some((entry) => entry.name.includes('intelligence_and_execution')));

      const db = new DatabaseSync(dbPath);
      try {
        const tables = db
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
          .all()
          .map((row) => String((row as { name: string }).name));
        assert.ok(tables.includes('conversations'));
        assert.ok(tables.includes('messages'));
        assert.ok(tables.includes('conversation_generation_jobs'));
        assert.ok(tables.includes('message_stream_events'));
        assert.ok(tables.includes('api_idempotency_keys'));
        for (const table of [
          'missions',
          'mission_steps',
          'mission_events',
          'mission_checkpoints',
          'context_entries',
          'model_providers',
          'model_provider_usage',
          'mission_schedules',
        ]) {
          assert.ok(tables.includes(table), `M2 migration must create ${table}`);
        }

        for (const table of [
          'managed_agents',
          'managed_models',
          'managed_projects',
          'managed_workers',
        ]) {
          const columns = db
            .prepare(`PRAGMA table_info(${table})`)
            .all()
            .map((row) => String((row as { name: string }).name));
          assert.ok(columns.includes('version'), `${table} must expose a version column`);
        }

        const approvalColumns = db
          .prepare('PRAGMA table_info(approvals)')
          .all()
          .map((row) => String((row as { name: string }).name));
        for (const column of ['subject_type', 'subject_id', 'decision_reason', 'version']) {
          assert.ok(approvalColumns.includes(column), `approvals must expose ${column}`);
        }
      } finally {
        db.close();
      }
    } finally {
      store.close();
    }
  });

  it('bumps managed record versions on every persisted update', () => {
    const store = new SqliteOrchestrationStore({ dbPath: tempDbPath() });
    const base: ManagedProjectRecord = {
      project_id: 'proj_version_test',
      name: 'Versioned project',
      slug: 'versioned-project',
      project_type: 'web_app',
      description: 'Versioning test project.',
      domain_url: null,
      workspace_path: '/tmp/tejaura-version-test',
      environment: 'sandbox',
      deployment_status: 'draft',
      health_status: 'unknown',
      assigned_agent_ids: [],
      recent_changes: [],
      recent_errors: [],
      pending_approval_id: null,
      last_deployed_at: null,
      created_by: 'owner_primary',
      created_at: '2026-11-22T08:00:00.000Z',
      updated_at: '2026-11-22T08:00:00.000Z',
      version: 1,
    };
    try {
      const created = store.saveManagedProject(base);
      assert.equal(created.version, 1);
      const updated = store.saveManagedProject({
        ...created,
        name: 'Versioned project updated',
        updated_at: '2026-11-22T08:01:00.000Z',
      });
      assert.equal(updated.version, 2);
      assert.equal(updated.name, 'Versioned project updated');
    } finally {
      store.close();
    }
  });

  it('reopens an existing database without reapplying migrations', () => {
    const dbPath = tempDbPath();
    const first = new SqliteOrchestrationStore({ dbPath });
    const firstCount = first.getAppliedMigrations().length;
    first.close();

    const second = new SqliteOrchestrationStore({ dbPath });
    try {
      assert.equal(second.getAppliedMigrations().length, firstCount);
    } finally {
      second.close();
    }
  });
});
