import { describe, it, expect } from 'vitest';
import {
  CATALOG_LAST_REVIEWED,
  CATALOG_RECORDS,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  buildPrintableSummary,
  daysBetween,
  detectActiveSuspensions,
  detectConflicts,
  evaluateFreshness,
  evaluateNoticeStatus,
  filterRecords,
  isValidHttpsUrl,
  normalizeCatalogPayload,
  parseIsoDate,
  resolveFacilityJurisdiction,
  sanitizePublicRecord,
  scanNotesForSensitiveData,
  validateRecord,
} from './engine.js';

describe('prisonLegalAid engine — date parsing & freshness boundaries', () => {
  it('parses valid ISO dates and rejects invalid/overflow calendar dates', () => {
    expect(parseIsoDate('2026-12-26')).not.toBeNull();
    expect(parseIsoDate('2024-02-29')).not.toBeNull(); // leap year
    expect(parseIsoDate('2026-02-29')).toBeNull(); // non-leap year
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });

  it('computes day boundaries accurately', () => {
    expect(daysBetween('2026-09-27', '2026-12-26')).toBe(90);
    expect(daysBetween('2026-09-26', '2026-12-26')).toBe(91);
    expect(daysBetween('2026-12-26', '2026-12-26')).toBe(0);
    expect(daysBetween('bad', '2026-12-26')).toBeNull();
  });

  it('enforces the exact 90-day freshness boundary', () => {
    expect(evaluateFreshness({ lastVerifiedDate: '2026-09-27' }, '2026-12-26', STALE_AFTER_DAYS)).toEqual({
      status: 'current',
      ageDays: 90,
    });
    expect(evaluateFreshness({ lastVerifiedDate: '2026-09-26' }, '2026-12-26', STALE_AFTER_DAYS)).toEqual({
      status: 'stale',
      ageDays: 91,
    });
    expect(evaluateFreshness({ lastVerifiedDate: '2026-12-30' }, '2026-12-26', STALE_AFTER_DAYS)).toEqual({
      status: 'unknown',
      ageDays: -4,
    });
    expect(evaluateFreshness({ lastVerifiedDate: '' }, '2026-12-26')).toEqual({
      status: 'unknown',
      ageDays: null,
    });
  });

  it('evaluates notice amendment statuses across upcoming, active, expired, and superseded dates', () => {
    const base = { effectiveDate: '2026-12-20', expiresOn: '2026-12-28' };
    expect(evaluateNoticeStatus(base, '2026-12-19')).toBe('upcoming');
    expect(evaluateNoticeStatus(base, '2026-12-20')).toBe('active');
    expect(evaluateNoticeStatus(base, '2026-12-28')).toBe('active');
    expect(evaluateNoticeStatus(base, '2026-12-29')).toBe('expired');
    expect(evaluateNoticeStatus({ ...base, supersededBy: 'notice-2' }, '2026-12-22')).toBe('superseded');
    expect(evaluateNoticeStatus({ effectiveDate: 'bad' }, '2026-12-22')).toBe('unknown');
  });
});

describe('prisonLegalAid engine — validation, URL checks & privacy guards', () => {
  it('validates HTTPS URLs strictly', () => {
    expect(isValidHttpsUrl('https://nalsa.gov.in/')).toBe(true);
    expect(isValidHttpsUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isValidHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpsUrl('')).toBe(false);
  });

  it('validates every bundled record in CATALOG_RECORDS with zero errors', () => {
    expect(CATALOG_RECORDS.length).toBeGreaterThan(10);
    for (const record of CATALOG_RECORDS) {
      const result = validateRecord(record);
      expect(result.valid, `Record ${record.id} failed: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects missing provenance, bad date ordering, and disallowed prisoner fields', () => {
    const invalid = validateRecord({
      id: 'bad-1',
      title: 'Test',
      jurisdiction: 'IN-DL',
      category: 'authority',
      sourceUrl: 'http://insecure.example.com',
      publicationDate: '2026-12-10',
      effectiveDate: '2026-12-01',
      lastVerifiedDate: '2026-12-10',
      prisonerName: 'Do Not Publish',
      cellNumber: 'B-12',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.join(' ')).toMatch(/prisonerName/);
    expect(invalid.errors.join(' ')).toMatch(/cellNumber/);
    expect(invalid.errors.join(' ')).toMatch(/https:\/\//);
    expect(invalid.errors.join(' ')).toMatch(/earlier than publicationDate/);
  });

  it('strips sensitive fields via sanitizePublicRecord', () => {
    const cleaned = sanitizePublicRecord({
      id: 'rec-1',
      title: 'Public Guide',
      prisonerName: 'Hidden',
      barrackLocation: 'Ward 4',
      caseNumber: 'CR-101',
      aadhaar: '1234 5678 9012',
    });
    expect(cleaned).toEqual({ id: 'rec-1', title: 'Public Guide' });
  });

  it('detects sensitive identifiers in optional local notes', () => {
    expect(scanNotesForSensitiveData('Confirm holiday notice next Tuesday')).toEqual([]);
    const findings = scanNotesForSensitiveData(
      'Call 9876543210 or mail test@example.com about FIR 44/2026, Aadhaar 1234 5678 9012, barrack 3'
    );
    expect(findings.length).toBeGreaterThanOrEqual(4);
  });
});

describe('prisonLegalAid engine — filtering, jurisdiction changes & suspensions', () => {
  it('filters by jurisdiction while retaining national (IN-UNION) channels', () => {
    const delhi = filterRecords(CATALOG_RECORDS, { jurisdiction: 'IN-DL' }, CATALOG_LAST_REVIEWED);
    expect(delhi.some((r) => r.jurisdiction === 'IN-DL')).toBe(true);
    expect(delhi.some((r) => r.jurisdiction === 'IN-UNION')).toBe(true);
    expect(delhi.some((r) => r.jurisdiction === 'IN-MH')).toBe(false);
  });

  it('filters by conflict flags, stale status, unavailable status, enquiry scope, and search query', () => {
    const conflicts = filterRecords(CATALOG_RECORDS, { onlyConflicts: true }, CATALOG_LAST_REVIEWED);
    expect(conflicts.length).toBeGreaterThan(0);
    expect(conflicts.every((r) => r.conflictFlag?.status === 'needs-human-review')).toBe(true);

    const stale = filterRecords(CATALOG_RECORDS, { onlyStale: true }, CATALOG_LAST_REVIEWED);
    expect(stale.length).toBeGreaterThan(0);
    expect(stale.every((r) => evaluateFreshness(r, CATALOG_LAST_REVIEWED).status === 'stale')).toBe(true);

    const unavailable = filterRecords(CATALOG_RECORDS, { onlyUnavailable: true }, CATALOG_LAST_REVIEWED);
    expect(unavailable.length).toBeGreaterThan(0);

    const emergency = filterRecords(CATALOG_RECORDS, { enquiryScope: 'emergency-or-case' }, CATALOG_LAST_REVIEWED);
    expect(emergency.length).toBeGreaterThan(0);
    expect(emergency.every((r) => r.enquiryScope === 'emergency-or-case')).toBe(true);

    const nalsaSearch = filterRecords(CATALOG_RECORDS, { query: '15100' }, CATALOG_LAST_REVIEWED);
    expect(nalsaSearch.some((r) => r.id === 'legalaid-nalsa-plac-utrc')).toBe(true);
  });

  it('resolves facility jurisdiction changes before and on/after effectiveDate', () => {
    const facility = {
      id: 'fac-test-1',
      name: 'Illustrative Regional Correctional Home',
      jurisdiction: 'IN-DL',
      authority: 'Prior Authority',
      sourceUrl: 'https://eprisons.nic.in',
      jurisdictionHistory: [
        {
          effectiveDate: '2026-12-20',
          toJurisdiction: 'IN-MH',
          toAuthority: 'Updated State Authority',
          reason: 'Administrative boundary reorganisation.',
        },
      ],
    };

    const before = resolveFacilityJurisdiction(facility, '2026-12-19');
    expect(before.changed).toBe(false);
    expect(before.jurisdiction).toBe('IN-DL');

    const after = resolveFacilityJurisdiction(facility, '2026-12-20');
    expect(after.changed).toBe(true);
    expect(after.jurisdiction).toBe('IN-MH');
    expect(after.authority).toBe('Updated State Authority');
  });

  it('detects only active temporary visitor suspensions matching jurisdiction and date', () => {
    const amendments = [
      {
        id: 'susp-active-dl',
        amendmentType: 'temporary-suspension',
        jurisdiction: 'IN-DL',
        title: 'Active Maintenance Suspension',
        effectiveDate: '2026-12-24',
        expiresOn: '2026-12-28',
      },
      {
        id: 'susp-expired-dl',
        amendmentType: 'temporary-suspension',
        jurisdiction: 'IN-DL',
        title: 'Expired Holiday Closure',
        effectiveDate: '2026-12-01',
        expiresOn: '2026-12-05',
      },
      {
        id: 'susp-upcoming-mh',
        amendmentType: 'temporary-suspension',
        jurisdiction: 'IN-MH',
        title: 'Upcoming Notice',
        effectiveDate: '2027-01-01',
        expiresOn: '2027-01-02',
      },
      {
        id: 'susp-union',
        amendmentType: 'temporary-suspension',
        jurisdiction: 'IN-UNION',
        title: 'Portal Maintenance Notice',
        effectiveDate: '2026-12-25',
        expiresOn: '2026-12-27',
      },
    ];

    const dlActive = detectActiveSuspensions(amendments, { jurisdiction: 'IN-DL' }, '2026-12-26');
    expect(dlActive.map((a) => a.id)).toEqual(['susp-active-dl', 'susp-union']);

    const mhActive = detectActiveSuspensions(amendments, { jurisdiction: 'IN-MH' }, '2026-12-26');
    expect(mhActive.map((a) => a.id)).toEqual(['susp-union']);
  });

  it('normalizes payloads, counts stale/conflicts, and rejects malformed or sensitive records', () => {
    expect(normalizeCatalogPayload(null).error).toMatch(/Invalid source payload/);

    const result = normalizeCatalogPayload(
      {
        records: [
          CATALOG_RECORDS[0],
          {
            id: 'unsafe-record',
            title: 'Leaked record',
            jurisdiction: 'IN-DL',
            category: 'authority',
            sourceUrl: 'https://eprisons.nic.in',
            publicationDate: '2026-01-01',
            effectiveDate: '2026-01-01',
            lastVerifiedDate: '2026-12-26',
            prisonerName: 'Must Be Rejected',
          },
        ],
        amendments: [],
        facilities: [],
      },
      '2026-12-26'
    );

    expect(result.error).toBeNull();
    expect(result.records).toHaveLength(1);
    expect(result.rejectedCount).toBe(1);
    expect(detectConflicts(CATALOG_RECORDS).length).toBeGreaterThan(0);
  });

  it('builds a printable summary with provenance dates and zero personal notes', () => {
    const summary = buildPrintableSummary({
      title: 'Test Summary',
      asOfDate: '2026-12-26',
      jurisdictionLabel: 'NCT of Delhi',
      records: [CATALOG_RECORDS[0]],
      activeSuspensions: [
        {
          jurisdiction: 'IN-DL',
          title: 'Temporary Closure',
          effectiveDate: '2026-12-25',
          expiresOn: '2026-12-27',
          sourceUrl: 'https://tiharprisons.delhi.gov.in/',
        },
      ],
      completedChecklistTitles: ['Identify the responsible State/UT prison administration or DLSA'],
    });
    expect(summary).toContain('Test Summary');
    expect(summary).toContain('ACTIVE TEMPORARY VISITOR SUSPENSIONS');
    expect(summary).toContain('https://eprisons.nic.in');
    expect(summary).toContain('Last verified: 2026-12-26');
    expect(summary).toContain('Contains NO prisoner names');
  });
});
