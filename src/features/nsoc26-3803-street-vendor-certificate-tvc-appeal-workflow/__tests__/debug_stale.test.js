// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { detectCaseReviewFlags, createEmptyRecord } from '../caseEngine.js';

describe('Debug stale source', () => {
  it('test stale source verification', () => {
    const record = {
      ...createEmptyRecord(),
      lastSourceVerification: '2025-12-25',
    };
    const flags = detectCaseReviewFlags(record);
    console.log('Flags length:', flags.length);
    flags.forEach((f, i) => {
      console.log('Flag', i, ':', { code: f.code, severity: f.severity, detail: f.detail });
    });
    expect(flags.some((f) => f.code === 'source_verification_stale')).toBe(true);
  });
});
