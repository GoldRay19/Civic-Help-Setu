import { describe, expect, it } from 'vitest';
import {
  buildDuplicateSignature,
  compareSemver,
  diffNoticeVersions,
  evaluateRecordHealth,
  isValidIsoDate,
  isValidSemver,
  JURISDICTION_LEVELS,
  validateNoticeRecord,
  validateOfficialSourceUrl,
} from './schemas.js';
import { INITIAL_NOTICE_RECORDS, REFERENCE_CLOCK_MS } from './catalog.js';

const VALID_BASE = {
  id: 'TEST-REC-01',
  seriesId: 'series-test-01',
  referenceCode: 'RTA/TEST/2026-01',
  version: '1.0.0',
  title: 'Test Route Extension Notice',
  routeCorridor: 'Route 12 (East Gate — Station)',
  jurisdictionLevel: 'district',
  jurisdictionLabel: 'Sample District',
  districtOrCity: 'Sample District',
  issuingAuthority: 'Regional Transport Authority (Test)',
  changeType: 'route_extension',
  recordOrigin: 'illustrative_sample',
  verificationStatus: 'verified',
  consultationStatus: 'open_window',
  publishedDate: '2026-12-10',
  effectiveDate: '2027-01-20',
  consultationOpenDate: '2026-12-11',
  consultationCloseDate: '2027-01-10',
  lastVerifiedAt: '2026-12-20T10:00:00Z',
  sourceUrl: 'https://parivahan.gov.in/',
  sourceUnavailable: false,
  hasConflict: false,
  conflictSummary: '',
  supersededById: null,
};

describe('schemas — official URL validation', () => {
  it('accepts HTTPS .gov.in and .nic.in domains', () => {
    expect(validateOfficialSourceUrl('https://morth.nic.in/').valid).toBe(true);
    expect(validateOfficialSourceUrl('https://vahan.parivahan.gov.in/').valid).toBe(true);
  });

  it('rejects HTTP, non-government domains, IP URLs, javascript:, and embedded credentials', () => {
    expect(validateOfficialSourceUrl('http://morth.nic.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://example.com/notice').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://127.0.0.1/notice').valid).toBe(false);
    expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://user:pass@morth.nic.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('').valid).toBe(false);
  });
});

describe('schemas — date, semver, and record validation', () => {
  it('validates ISO dates and semver strings strictly', () => {
    expect(isValidIsoDate('2026-12-27')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('27-12-2026')).toBe(false);
    expect(isValidSemver('1.2.3')).toBe(true);
    expect(isValidSemver('1.2')).toBe(false);
    expect(compareSemver('1.0.0', '1.1.0')).toBeLessThan(0);
    expect(compareSemver('2.0.0', '1.9.9')).toBeGreaterThan(0);
  });

  it('accepts a valid record and every curated baseline record without hard errors', () => {
    expect(validateNoticeRecord(VALID_BASE, { now: REFERENCE_CLOCK_MS }).valid).toBe(true);
    for (const record of INITIAL_NOTICE_RECORDS) {
      const res = validateNoticeRecord(record, { now: REFERENCE_CLOCK_MS });
      expect(res.valid, `Record ${record.id} failed: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects out-of-scope fields, user_entered origin, inverted consultation windows, and future dates', () => {
    const bad = {
      ...VALID_BASE,
      recordOrigin: 'user_entered',
      guaranteedApproval: true,
      publishedDate: '2027-06-01',
      consultationOpenDate: '2027-01-10',
      consultationCloseDate: '2027-01-01',
      sourceUrl: 'https://unofficial.example.org/bus',
    };
    const res = validateNoticeRecord(bad, { now: REFERENCE_CLOCK_MS });
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toMatch(/Out-of-scope/);
    expect(res.errors.join(' ')).toMatch(/User-entered/);
    expect(res.errors.join(' ')).toMatch(/future/);
    expect(res.errors.join(' ')).toMatch(/earlier than the open date/);
    expect(res.errors.join(' ')).toMatch(/\.gov\.in or \.nic\.in/);
  });

  it('keeps jurisdiction boundaries strict and warns if national record targets one city', () => {
    expect(JURISDICTION_LEVELS).toEqual([
      'national',
      'state',
      'district',
      'municipal',
      'agency',
    ]);
    const res = validateNoticeRecord(
      { ...VALID_BASE, jurisdictionLevel: 'national', districtOrCity: 'Pune' },
      { now: REFERENCE_CLOCK_MS },
    );
    expect(res.warnings.join(' ')).toMatch(/National-level rule specifies a single city\/district/);
  });

  it('flags incomplete record missing dates and URL via warnings & missingFields', () => {
    const incomplete = {
      ...VALID_BASE,
      verificationStatus: 'incomplete',
      sourceUrl: '',
      publishedDate: '',
      effectiveDate: '',
      lastVerifiedAt: '',
    };
    const res = validateNoticeRecord(incomplete, { now: REFERENCE_CLOCK_MS });
    expect(res.valid).toBe(true);
    expect(res.missingFields).toEqual(
      expect.arrayContaining(['sourceUrl', 'publishedDate', 'lastVerifiedAt']),
    );
  });
});

describe('schemas — health evaluation, version diffing, and duplicate signatures', () => {
  it('flags fresh, stale (>90d), expired, superseded, conflicting, unavailable, and incomplete records', () => {
    expect(evaluateRecordHealth(VALID_BASE, REFERENCE_CLOCK_MS).primaryFlag).toBe('fresh');

    const stale = { ...VALID_BASE, lastVerifiedAt: '2026-08-01T00:00:00Z' };
    expect(evaluateRecordHealth(stale, REFERENCE_CLOCK_MS).flags).toContain('stale');

    const expired = { ...VALID_BASE, consultationCloseDate: '2026-10-01' };
    expect(evaluateRecordHealth(expired, REFERENCE_CLOCK_MS).flags).toContain('expired_window');

    const superseded = { ...VALID_BASE, verificationStatus: 'superseded', supersededById: 'X' };
    expect(evaluateRecordHealth(superseded, REFERENCE_CLOCK_MS).primaryFlag).toBe('superseded');

    const conflicting = {
      ...VALID_BASE,
      hasConflict: true,
      conflictSummary: 'Date mismatch',
    };
    expect(evaluateRecordHealth(conflicting, REFERENCE_CLOCK_MS).primaryFlag).toBe('conflicting');

    const unavailable = { ...VALID_BASE, sourceUnavailable: true, sourceUrl: '' };
    expect(evaluateRecordHealth(unavailable, REFERENCE_CLOCK_MS).primaryFlag).toBe('unavailable');

    const incomplete = { ...VALID_BASE, publishedDate: '', lastVerifiedAt: '' };
    expect(evaluateRecordHealth(incomplete, REFERENCE_CLOCK_MS).flags).toContain('incomplete');
  });

  it('produces readable field diffs and normalized duplicate signatures', () => {
    const v2 = { ...VALID_BASE, version: '1.1.0', effectiveDate: '2027-02-01' };
    const diffs = diffNoticeVersions(VALID_BASE, v2);
    expect(diffs.map((d) => d.field)).toEqual(['version', 'effectiveDate']);
    expect(buildDuplicateSignature(VALID_BASE)).toBe(
      buildDuplicateSignature({
        ...VALID_BASE,
        routeCorridor: 'route 12 (east gate - station)',
      }),
    );
  });
});
