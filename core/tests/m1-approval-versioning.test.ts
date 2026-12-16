import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  ApprovalService,
  InMemoryApprovalStore,
  type TrustedReviewerContext,
} from '../approvals/index.ts';
import { SqliteOrchestrationStore } from '../../control-plane/db/index.ts';

const reviewer: TrustedReviewerContext = {
  actor_id: 'owner_primary',
  actor_type: 'owner',
  authenticated: true,
  auth_source: 'owner-session',
};

function makeService() {
  return new ApprovalService({
    designatedOwnerId: 'owner_primary',
    store: new InMemoryApprovalStore(),
    clock: () => new Date('2026-11-22T08:00:00.000Z'),
    idGenerator: () => 'apr_m1_test',
  });
}

function request(service: ApprovalService) {
  const result = service.requestApproval({
    task_id: 'task_m1_approval',
    action: 'project:deploy_production',
    requested_by: 'agent_planner',
    environment: 'production',
    reason: 'Deploy the managed project to production.',
    subject_type: 'project',
    subject_id: 'proj_m1',
    correlation_id: 'corr_m1_request',
    scope: {
      resources: ['project:proj_m1'],
      permissions: ['project:deploy'],
      single_use: true,
      expires_at: '2026-11-23T08:00:00.000Z',
    },
  });
  if (!result.ok) throw new Error(result.error);
  return result.record;
}

describe('M1 — approval subject, reason, and optimistic versioning', () => {
  it('persists subject metadata and decision reason without losing the request reason', () => {
    const service = makeService();
    const created = request(service);
    assert.equal(created.subject_type, 'project');
    assert.equal(created.subject_id, 'proj_m1');
    assert.equal(created.version, 1);
    assert.equal(created.decision_reason, null);

    const decided = service.decideApproval({
      approval_id: created.id,
      decision: 'approved',
      reviewer,
      reason: 'Owner reviewed the production deployment.',
      decision_reason: 'Owner approved the production deployment after review.',
      expected_version: 1,
      correlation_id: 'corr_m1_decide',
    });
    if (!decided.ok) throw new Error(decided.error);
    assert.equal(decided.record.reason, 'Deploy the managed project to production.');
    assert.equal(
      decided.record.decision_reason,
      'Owner approved the production deployment after review.',
    );
    assert.equal(decided.record.version, 2);
  });

  it('rejects a stale approval version with VERSION_CONFLICT', () => {
    const service = makeService();
    const created = request(service);
    const first = service.decideApproval({
      approval_id: created.id,
      decision: 'approved',
      reviewer,
      reason: 'Approved once.',
      expected_version: 1,
      correlation_id: 'corr_m1_decide_first',
    });

    const stale = service.decideApproval({
      approval_id: created.id,
      decision: 'rejected',
      reviewer,
      reason: 'Stale decision attempt.',
      expected_version: 1,
      correlation_id: 'corr_m1_decide_stale',
    });
    assert.equal(stale.ok, false);
    if (stale.ok) throw new Error('stale decision unexpectedly succeeded');
    assert.equal(stale.code, 'VERSION_CONFLICT');
  });

  it('persists subject, request reason, decision reason, and version through SQLite reload', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tejaura-m1-approval-'));
    const dbPath = path.join(dir, 'tejaura.db');
    try {
      const store = new SqliteOrchestrationStore({ dbPath });
      const service = new ApprovalService({
        designatedOwnerId: 'owner_primary',
        store,
        clock: () => new Date('2026-11-22T08:00:00.000Z'),
        idGenerator: () => 'apr_m1_sqlite',
      });
      const created = request(service);
      const decided = service.decideApproval({
        approval_id: created.id,
        decision: 'rejected',
        reviewer,
        reason: 'Decision body reason must not replace the request reason.',
        decision_reason: 'Owner rejected after reviewing the evidence.',
        expected_version: 1,
        correlation_id: 'corr_m1_sqlite_decide',
      });
      if (!decided.ok) throw new Error(decided.error);
      store.close();

      const reopened = new SqliteOrchestrationStore({ dbPath });
      const persisted = reopened.get('apr_m1_sqlite');
      assert.ok(persisted);
      assert.equal(persisted!.subject_type, 'project');
      assert.equal(persisted!.subject_id, 'proj_m1');
      assert.equal(persisted!.reason, 'Deploy the managed project to production.');
      assert.equal(
        persisted!.decision_reason,
        'Owner rejected after reviewing the evidence.',
      );
      assert.equal(persisted!.version, 2);
      reopened.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
