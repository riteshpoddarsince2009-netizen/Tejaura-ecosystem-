import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { AUDIT_FINDINGS } from '../../src/forge/construction.ts';

const FORGE_SRC = join(import.meta.dirname, '../../src/forge');

function forgeFiles(): string[] {
  return readdirSync(FORGE_SRC, { recursive: true, encoding: 'utf8' })
    .filter((entry) => /\.(ts|tsx)$/.test(entry))
    .map((entry) => join(FORGE_SRC, entry));
}

describe('Phase 2.5A visual prototype boundary', () => {
  it('has no network or backend integration in the visual prototype', () => {
    const forbidden = [
      /\bfetch\s*\(/,
      /\bEventSource\b/,
      /\bWebSocket\b/,
      /\bXMLHttpRequest\b/,
      /\/api\//,
    ];
    const violations: string[] = [];

    for (const file of forgeFiles()) {
      const source = readFileSync(file, 'utf8');
      for (const pattern of forbidden) {
        if (pattern.test(source)) {
          violations.push(`${file}: ${pattern}`);
        }
      }
    }

    assert.deepEqual(violations, [], 'visual prototype must not call a backend');
  });

  it('records all six HIGH audit findings as open', () => {
    assert.equal(AUDIT_FINDINGS.length, 6);
    assert.deepEqual(
      AUDIT_FINDINGS.map((finding) => finding.id),
      ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'],
    );
    assert.ok(
      AUDIT_FINDINGS.every((finding) => finding.status === 'open'),
      'H1–H6 must remain open until code and tests prove the fix',
    );
  });
});
