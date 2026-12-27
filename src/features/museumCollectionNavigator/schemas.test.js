import { describe, expect, it } from 'vitest';
import {
  CONTACT_STATUSES,
  JURISDICTION_LEVELS,
  LINK_STATUSES,
  RECORD_TYPES,
  VERIFICATION_STATUSES,
  assertNoRestrictedLocationDisclosure,
  evaluateDateFreshness,
  flagContactAndLinkIssues,
  isValidAcknowledgementRef,
  neutralizeCsvCell,
  parseIsoDate,
  redactSensitiveText,
  validateSourceRecord,
} from './schemas.js';
import { SOURCE_RECORDS } from './sourceRecords.js';

describe('schemas — parsing & UTC date boundaries (#6213)', () => {
  it('parses valid ISO dates and rejects invalid calendar dates', () => {
    const valid = parseIsoDate('2026-02-28');
    expect(valid).toBeInstanceOf(Date);
    expect(valid.toISOString()).toBe('2026-02-28T00:00:00.000Z');

    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('27/12/2026')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
    expect(parseIsoDate(null)).toBeNull();
  });

  it('classifies exact 90, 180, and 365 day verification boundaries', () => {
    const asOf = '2026-12-27';

    // 90 days ago -> fresh
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2026-09-28' }, asOf)
    ).toMatchObject({ status: 'fresh', daysSinceVerified: 90, isStale: false });

    // 91 days ago -> aging
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2026-09-27' }, asOf)
    ).toMatchObject({ status: 'aging', daysSinceVerified: 91, isStale: false });

    // 180 days ago -> aging
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2026-06-30' }, asOf)
    ).toMatchObject({ status: 'aging', daysSinceVerified: 180, isStale: false });

    // 181 days ago -> stale
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2026-06-29' }, asOf)
    ).toMatchObject({ status: 'stale', daysSinceVerified: 181, isStale: true });

    // 366 days ago -> critical_stale
    expect(
      evaluateDateFreshness({ lastVerifiedDate: '2025-12-26' }, asOf)
    ).toMatchObject({ status: 'critical_stale', daysSinceVerified: 366, isStale: true });
  });

  it('flags missing, future verification, upcoming effective date, and chronology warnings', () => {
    expect(evaluateDateFreshness({ lastVerifiedDate: null }, '2026-12-27')).toMatchObject({
      status: 'unverified',
      isStale: true,
    });

    const futureVer = evaluateDateFreshness({ lastVerifiedDate: '2027-01-05' }, '2026-12-27');
    expect(futureVer.status).toBe('invalid_future_verification');
    expect(futureVer.isStale).toBe(true);

    const upcoming = evaluateDateFreshness(
      { effectiveDate: '2027-02-01', publicationDate: '2026-12-20', lastVerifiedDate: '2026-12-27' },
      '2026-12-27'
    );
    expect(upcoming.status).toBe('upcoming');

    const retro = evaluateDateFreshness(
      { effectiveDate: '2026-01-01', publicationDate: '2026-03-01', lastVerifiedDate: '2026-12-27' },
      '2026-12-27'
    );
    expect(retro.chronologyWarnings.some((w) => w.includes('precedes publication date'))).toBe(true);
  });
});

describe('schemas — source record validation & privacy guards (#6213)', () => {
  it('validates every bundled authoritative source record without errors or restricted disclosures', () => {
    for (const record of SOURCE_RECORDS) {
      const result = validateSourceRecord(record, '2026-12-27');
      expect(result.errors, `Record ${record.id} errors: ${result.errors.join('; ')}`).toEqual([]);
      expect(result.valid).toBe(true);
      expect(assertNoRestrictedLocationDisclosure(record).safe).toBe(true);
    }
  });

  it('rejects records missing explicit date fields or using unsafe URLs', () => {
    const result = validateSourceRecord({
      id: 'bad-1',
      institutionId: 'test',
      recordType: RECORD_TYPES.ACCESS_POLICY,
      jurisdiction: {
        level: JURISDICTION_LEVELS.STATE,
        region: 'Kerala',
        governingAuthority: 'State Dept',
      },
      documentTitle: 'Bad record',
      issuingAuthority: 'Test Dept',
      sourceUrl: 'javascript:alert(1)',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      linkStatus: LINK_STATUSES.REACHABLE,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('sourceUrl'))).toBe(true);
    expect(result.errors.some((e) => e.includes('effectiveDate'))).toBe(true);
  });

  it('flags restricted vault/storage fields and text patterns', () => {
    const badObj = {
      title: 'Object note',
      vaultLocation: 'Basement B2',
      note: 'Stored in reserve bay R-14 near alarm zone Z-2',
    };
    const check = assertNoRestrictedLocationDisclosure(badObj);
    expect(check.safe).toBe(false);
    expect(check.violations.length).toBeGreaterThanOrEqual(2);
  });

  it('redacts emails, phones, Aadhaar/PAN IDs, and restricted location tags', () => {
    const raw =
      'Email curator@example.org or call +91 9876543210; ID 1234 5678 9012 PAN ABCDE1234F at vault no: B-4';
    const clean = redactSensitiveText(raw);
    expect(clean).not.toContain('curator@example.org');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('ABCDE1234F');
    expect(clean).not.toContain('B-4');
    expect(clean).toContain('[redacted-email]');
    expect(clean).toContain('[redacted-phone]');
    expect(clean).toContain('[redacted-id]');
    expect(clean).toContain('[redacted-location]');
  });

  it('neutralizes CSV formula prefixes and validates acknowledgement references', () => {
    expect(neutralizeCsvCell('=CMD|calc')).toBe('"\'=CMD|calc"');
    expect(neutralizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(neutralizeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');

    expect(isValidAcknowledgementRef('NM-2026/REQ_01')).toEqual({
      valid: true,
      value: 'NM-2026/REQ_01',
    });
    expect(isValidAcknowledgementRef('9876543210').valid).toBe(false);
    expect(isValidAcknowledgementRef('ab').valid).toBe(false);
  });

  it('flags broken application links, outdated contacts, and superseded status', () => {
    const flags = flagContactAndLinkIssues({
      sourceUrl: 'https://victoriamemorial-cal.org',
      linkStatus: LINK_STATUSES.BROKEN,
      contactVerification: { status: CONTACT_STATUSES.OUTDATED, note: 'Old email' },
      verificationStatus: VERIFICATION_STATUSES.SUPERSEDED,
      supersededBy: { recordId: 'new-1', label: '2026 Notice', effectiveDate: '2026-01-01' },
    });
    const codes = flags.map((f) => f.code);
    expect(codes).toContain('broken_application_link');
    expect(codes).toContain('outdated_contact_details');
    expect(codes).toContain('superseded_record');
  });
});
