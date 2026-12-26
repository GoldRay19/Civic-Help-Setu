import { describe, it, expect } from 'vitest';
import {
  records,
  RAW_RECORDS,
  RECORD_TIERS,
  JURISDICTIONS,
  validDate,
  isStaleSource,
  getFreshnessStatus,
  isValidOfficialUrl,
  validateRecord,
  indexRecords,
  getFilterOptions,
  filterAndSortRecords,
} from './catalog.js';

describe('foodInspectionTracker catalog validation', () => {
  it('validates and deterministically indexes all official catalog records', () => {
    expect(records.length).toBe(RAW_RECORDS.length);
    for (const rec of records) {
      expect(rec.recordTier).toBe(RECORD_TIERS.OFFICIAL_PUBLIC);
      expect(Object.hasOwn(JURISDICTIONS, rec.jurisdiction)).toBe(true);
      expect(isValidOfficialUrl(rec.officialUrl, rec.id)).toBe(true);
      expect(rec.publishedDate).toBeNull();
      expect(rec.effectiveDate).toBeNull();
      expect(rec.documentDependencies.length).toBeGreaterThan(0);
      expect(rec.milestones.length).toBeGreaterThan(0);
      expect(rec.statusHistory.length).toBeGreaterThan(0);
    }
    const ids = records.map((r) => r.id);
    expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b, 'en')));
  });

  it('collapses identical duplicate records and rejects conflicting duplicates', () => {
    const sample = RAW_RECORDS[0];
    const collapsed = indexRecords([sample, { ...sample }]);
    expect(collapsed).toHaveLength(1);

    expect(() =>
      indexRecords([sample, { ...sample, title: 'Conflicting Title' }]),
    ).toThrow(/Conflicting duplicate/);
  });

  it('rejects non-HTTPS, credentialed, or non-allowlisted URLs', () => {
    expect(isValidOfficialUrl('http://foscos.fssai.gov.in/')).toBe(false);
    expect(isValidOfficialUrl('https://user:pass@foscos.fssai.gov.in/')).toBe(false);
    expect(isValidOfficialUrl('https://example.com/fake-fssai')).toBe(false);
    expect(isValidOfficialUrl('https://www.fssai.gov.in/', 'in-foscos-compliance')).toBe(false);
    expect(() =>
      validateRecord({ ...RAW_RECORDS[0], officialUrl: 'https://example.com/phishing' }),
    ).toThrow(/Disallowed or invalid official URL/);
  });

  it('validates dates strictly and detects publication after verification', () => {
    expect(validDate('2026-12-25')).toBe(true);
    expect(validDate('2026-02-30')).toBe(false);
    expect(validDate('not-a-date')).toBe(false);
    expect(() =>
      validateRecord({
        ...RAW_RECORDS[0],
        publishedDate: '2026-12-30',
        lastVerifiedDate: '2026-12-25',
      }),
    ).toThrow(/Publication date cannot be after verification date/);
  });

  it('flags stale sources accurately when age exceeds maxAgeDays or date is missing', () => {
    const rec = { ...RAW_RECORDS[0], lastVerifiedDate: '2026-12-25', maxAgeDays: 30 };
    expect(isStaleSource(rec, '2027-01-10')).toBe(false);
    expect(getFreshnessStatus(rec, '2027-01-10').level).toBe('fresh');

    expect(isStaleSource(rec, '2027-02-01')).toBe(true);
    expect(getFreshnessStatus(rec, '2027-02-01').level).toBe('stale');

    expect(getFreshnessStatus({ ...rec, lastVerifiedDate: null }, '2026-12-25')).toMatchObject({
      isStale: true,
      level: 'missing',
    });
  });

  it('filters and sorts by jurisdiction, authority, category, status, staleness, and query', () => {
    const opts = getFilterOptions(records);
    expect(opts.jurisdictions).toEqual(['DL', 'IN', 'MH', 'TN']);

    const mhOnly = filterAndSortRecords(records, { jurisdiction: 'MH' });
    expect(mhOnly.length).toBe(2);
    expect(mhOnly.every((r) => r.jurisdiction === 'MH')).toBe(true);

    const hygiene = filterAndSortRecords(records, { query: 'hygiene rating' });
    expect(hygiene.map((r) => r.id)).toContain('in-hygiene-rating');

    const staleAtFuture = filterAndSortRecords(records, { onlyStale: true, asOfDate: '2027-02-05' });
    // Records with maxAgeDays 30 are stale at +42 days; maxAgeDays 45/60 are still fresh
    expect(staleAtFuture.length).toBeGreaterThan(0);
    expect(staleAtFuture.every((r) => r.maxAgeDays < 42)).toBe(true);

    const byTitle = filterAndSortRecords(records, { sortBy: 'title' });
    expect(byTitle[0].title.localeCompare(byTitle[1].title, 'en')).toBeLessThanOrEqual(0);
  });
});
