import { describe, it, expect, beforeEach } from 'vitest';
import { clearAuditState, loadAuditState, saveAuditState } from './storage.js';

describe('districtEmploymentExchangeVacancyAudit storage (#5617)', () => {
  beforeEach(() => {
    clearAuditState('unit-test');
  });

  it('saves, loads, strips forbidden keys, and clears state safely without browser storage', () => {
    const res = saveAuditState('unit-test', {
      ok: true,
      applicantName: 'ShouldBeStripped',
      nested: { aadhaar: '123456789012', note: 'public' },
    });
    expect(res.ok).toBe(true);

    const loaded = loadAuditState('unit-test');
    expect(loaded.found).toBe(true);
    expect(loaded.state.ok).toBe(true);
    expect(loaded.state.applicantName).toBeUndefined();
    expect(loaded.state.nested.aadhaar).toBeUndefined();
    expect(loaded.state.nested.note).toBe('public');

    clearAuditState('unit-test');
    expect(loadAuditState('unit-test').found).toBe(false);
  });
});
