import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  ApiError,
  apiRequestWithMeta,
} from '../../src/api/client.ts';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('M1 — browser API transport contract', () => {
  it('sends CSRF, idempotency, If-Match, and exposes the response ETag', async () => {
    const captured: { url?: string; init?: RequestInit } = {};
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      captured.url = String(url);
      captured.init = init ?? {};
      return new Response(JSON.stringify({ ok: true, value: 42 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', ETag: '"resource:7"' },
      });
    }) as typeof fetch;

    const result = await apiRequestWithMeta<{ ok: true; value: number }>(
      '/api/v1/conversations/conv_1',
      {
        method: 'PATCH',
        body: { title: 'Updated' },
        ifMatch: 7,
        idempotencyKey: 'idem-key-1',
      },
    );

    assert.equal(captured.url, '/api/v1/conversations/conv_1');
    const headers = new Headers(captured.init?.headers);
    assert.equal(headers.get('Content-Type'), 'application/json');
    assert.equal(headers.get('X-TEJAURA-CSRF'), '1');
    assert.equal(headers.get('Idempotency-Key'), 'idem-key-1');
    assert.equal(headers.get('If-Match'), '"7"');
    assert.equal(captured.init?.body, JSON.stringify({ title: 'Updated' }));
    assert.equal(result.status, 200);
    assert.equal(result.etag, '"resource:7"');
    assert.equal(result.idempotentReplay, false);
    assert.equal(result.data.value, 42);
  });

  it('surfaces version conflicts and replay metadata without hiding the error code', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          ok: false,
          code: 'VERSION_CONFLICT',
          error: 'stale',
          retryable: true,
        }),
        {
          status: 409,
          headers: {
            'Content-Type': 'application/json',
            'Idempotent-Replayed': 'true',
          },
        },
      )) as typeof fetch;

    await assert.rejects(
      () =>
        apiRequestWithMeta('/api/v1/conversations/conv_1', {
          method: 'PATCH',
          ifMatch: 1,
        }),
      (err: unknown) =>
        err instanceof ApiError &&
        err.status === 409 &&
        err.code === 'VERSION_CONFLICT' &&
        err.message === 'stale' &&
        err.retryable === true,
    );
  });
});
