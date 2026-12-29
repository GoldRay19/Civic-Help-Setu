import { describe, expect, it } from 'vitest';
import { GUIDANCE, compareClaim, dateValid, freshness, officialUrl, safeText, searchRecords, validateDraft, validateRecord } from './model.js';

describe('skill outcome evidence model', () => {
  it('validates curated records and official source boundaries', () => {
    for (const record of GUIDANCE) expect(validateRecord(record)).toEqual([]);
    expect(officialUrl('https://www.pib.gov.in.evil.example/PressReleasePage.aspx?PRID=2238230', 'national')).toBe(false);
    expect(officialUrl('https://www.pib.gov.in/PressReleasePage.aspx?PRID=2238230', 'national')).toBe(true);
    expect(officialUrl('https://www.pib.gov.in/PressReleasePage.aspx?redirect=evil', 'national')).toBe(false);
    expect(officialUrl(GUIDANCE[0].url, 'delhi')).toBe(false);
    expect(dateValid('2026-02-30')).toBe(false);
    expect(validateRecord({ ...GUIDANCE[0], verifiedOn: 'bad' })).toContain('Invalid dates');
  });
  it('combines filters, sorts deterministically and flags stale or conflicting data', () => {
    const results = searchRecords(GUIDANCE, { query: 'PMKVY placement', jurisdiction: 'national', type: 'placement' }, '2026-12-29');
    expect(results.map((r) => r.id)).toEqual(['pmkvy-stt-placement']);
    expect(freshness(GUIDANCE[0], '2028-01-01')).toBe('stale');
    expect(freshness({ ...GUIDANCE[0], status: 'conflicting' }, '2026-12-29')).toBe('conflicting');
    expect(searchRecords(GUIDANCE, { query: 'unmatched' })).toEqual([]);
  });
  it('compares only the same stated scope and never decides eligibility', () => {
    const record = GUIDANCE.find((r) => r.id === 'pmkvy-stt-placement');
    const draft = { period: record.period, cohort: record.cohort, denominator: record.denominator, value: 45 };
    expect(compareClaim(record, draft, '2026-12-29')).toContain('2.2 percentage points');
    expect(compareClaim(record, { ...draft, denominator: 'trained' }, '2026-12-29')).toContain('uncertain');
    expect(compareClaim(record, draft, '2028-01-01')).toContain('No current');
    const delhi = GUIDANCE.find((r) => r.jurisdiction === 'delhi');
    expect(compareClaim(delhi, draft, '2026-12-29')).toContain('uncertain');
  });
  it('rejects sensitive and malformed drafts', () => {
    for (const value of ['OTP 123456', 'password: secret', '1234 5678 9012', 'a@example.com', '<script>']) expect(safeText(value)).toBe(false);
    expect(validateDraft({ recordId: 'x', value: 101 })).toBe(false);
    expect(validateDraft({ recordId: 'x', bankAccount: 'private' })).toBe(false);
    expect(validateDraft({ recordId: 'x', actionDate: '2026-02-30' })).toBe(false);
  });
});
