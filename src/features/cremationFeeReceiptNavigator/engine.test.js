import { describe, expect, it } from 'vitest';
import {
  GUIDE_METADATA,
  JURISDICTION_ENTRIES,
  NATIONAL_FALLBACK_SOURCES,
} from './catalog.js';
import {
  buildGrievanceDraftText,
  daysBetweenIso,
  evaluateFeeDisplayGuardrail,
  evaluateFreshness,
  filterJurisdictions,
  isOfficialGovUrl,
  parseIsoDate,
  redactSensitiveData,
  sanitizeOfficialUrl,
  scanSensitiveData,
  validateGrievanceDraft,
} from './engine.js';

describe('cremationFeeReceiptNavigator catalog integrity (#7896)', () => {
  it('contains only HTTPS .gov.in/.nic.in URLs across all jurisdictions and fallbacks', () => {
    for (const entry of JURISDICTION_ENTRIES) {
      expect(isOfficialGovUrl(entry.primarySource.url)).toBe(true);
      expect(isOfficialGovUrl(entry.grievanceSource.url)).toBe(true);
      for (const extra of entry.additionalSources || []) {
        expect(isOfficialGovUrl(extra.url)).toBe(true);
      }
      expect(entry.publishedFeeAmount).toBeNull();
      expect(entry.feeVerified).toBe(false);
    }
    for (const src of NATIONAL_FALLBACK_SOURCES) {
      expect(isOfficialGovUrl(src.url)).toBe(true);
    }
  });
});

describe('date, URL, freshness, and unverified-rate guardrails', () => {
  it('parses valid calendar dates and rejects impossible or malformed dates', () => {
    expect(parseIsoDate('2026-11-22')).not.toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('22-11-2026')).toBeNull();
    expect(daysBetweenIso('2026-11-01', '2026-11-11')).toBe(10);
    expect(daysBetweenIso('bad', '2026-11-11')).toBeNull();
  });

  it('accepts only HTTPS .gov.in/.nic.in URLs without credentials and strips query/hash', () => {
    expect(isOfficialGovUrl('https://mcdonline.nic.in/portal/cremationDetails')).toBe(true);
    expect(isOfficialGovUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isOfficialGovUrl('http://mcdonline.nic.in/portal')).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@pgportal.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://fake-gov-site.example.com/rates')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(
      sanitizeOfficialUrl('https://pgportal.gov.in/Home?token=secret#frag'),
    ).toBe('https://pgportal.gov.in/Home');
    expect(sanitizeOfficialUrl('https://example.org/fake')).toBe('');
  });

  it('automatically promotes stale verified sources to outdated and flags future/missing dates', () => {
    const stale = evaluateFreshness(
      { sourceStatus: 'verified', lastVerifiedAt: '2026-01-01' },
      { referenceDate: '2026-12-30', staleAfterDays: 180 },
    );
    expect(stale.status).toBe('outdated');
    expect(stale.isStale).toBe(true);

    const future = evaluateFreshness(
      { sourceStatus: 'verified', lastVerifiedAt: '2027-01-15' },
      { referenceDate: '2026-12-30' },
    );
    expect(future.status).toBe('unverified');

    const conflict = evaluateFreshness(
      { sourceStatus: 'conflict', lastVerifiedAt: '2026-08-14' },
      { referenceDate: '2026-12-30' },
    );
    expect(conflict.status).toBe('conflict');

    const unavailable = evaluateFreshness(
      { sourceStatus: 'unavailable', lastVerifiedAt: '2026-10-19' },
      { referenceDate: '2026-12-30' },
    );
    expect(unavailable.status).toBe('unavailable');
  });

  it('withholds rates whenever source is non-gov, stale, conflicting, or unverified', () => {
    const nonGov = evaluateFeeDisplayGuardrail({
      sourceStatus: 'verified',
      feeVerified: true,
      publishedFeeAmount: 500,
      effectiveDate: '2026-10-01',
      lastVerifiedAt: '2026-12-01',
      primarySource: { url: 'https://unofficial.example.com/rates' },
    });
    expect(nonGov.canDisplayRate).toBe(false);
    expect(nonGov.amountLabel).toContain('withheld');

    const staleRate = evaluateFeeDisplayGuardrail({
      sourceStatus: 'verified',
      feeVerified: true,
      publishedFeeAmount: 500,
      effectiveDate: '2025-01-01',
      lastVerifiedAt: '2025-02-01',
      primarySource: { url: 'https://mcdonline.nic.in/' },
    });
    expect(staleRate.canDisplayRate).toBe(false);

    const unverifiedAmount = evaluateFeeDisplayGuardrail(JURISDICTION_ENTRIES[0]);
    expect(unverifiedAmount.canDisplayRate).toBe(false);
    expect(unverifiedAmount.displayMode).toBe('suppressed');

    const fullyVerified = evaluateFeeDisplayGuardrail(
      {
        sourceStatus: 'verified',
        feeVerified: true,
        publishedFeeAmount: 500,
        effectiveDate: '2026-10-01',
        lastVerifiedAt: '2026-12-10',
        primarySource: { url: 'https://mcdonline.nic.in/portal/cremationDetails' },
      },
      { referenceDate: GUIDE_METADATA.referenceDate },
    );
    expect(fullyVerified.canDisplayRate).toBe(true);
    expect(fullyVerified.amountLabel).toBe('₹500');
  });
});

describe('privacy scanning, redaction, filtering, and draft builder', () => {
  it('detects and redacts sensitive identifiers and labeled family details', () => {
    const raw =
      'Deceased name: Ravi Kumar. Call 9876543210 or mail test@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, UPI name@okicici, OTP=4455.';
    const scan = scanSensitiveData(raw);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar', 'pan', 'upi', 'secret', 'family_name']),
    );

    const redacted = redactSensitiveData(raw);
    expect(redacted).not.toContain('Ravi Kumar');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('name@okicici');
    expect(redacted).not.toContain('4455');
  });

  it('filters jurisdictions by query, freshness status, and tier', () => {
    expect(filterJurisdictions(JURISDICTION_ENTRIES, { query: 'mumbai' })).toHaveLength(1);
    expect(filterJurisdictions(JURISDICTION_ENTRIES, { statusFilter: 'conflict' })).toHaveLength(1);
    expect(filterJurisdictions(JURISDICTION_ENTRIES, { tierFilter: 'cantonment' })).toHaveLength(1);
    expect(filterJurisdictions(JURISDICTION_ENTRIES, { query: 'zzzz-none' })).toHaveLength(0);
  });

  it('validates draft fields, rejects future dates / non-gov URLs / short notes, and warns on stale sources', () => {
    const outdatedJurisdiction = JURISDICTION_ENTRIES.find((item) => item.id === 'up_lmc');
    const invalidResult = validateGrievanceDraft(
      {
        jurisdictionId: 'up_lmc',
        facilityType: 'electric',
        serviceDate: '2027-01-05',
        issueType: 'missing_receipt',
        receiptStatus: 'none',
        amountCharged: '-10',
        officialNoticeUrl: 'https://random-blog.example.com/rates',
        description: 'Too short',
      },
      { jurisdiction: outdatedJurisdiction, referenceDate: '2026-12-30' },
    );
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.errors.serviceDate).toBeDefined();
    expect(invalidResult.errors.amountCharged).toBeDefined();
    expect(invalidResult.errors.officialNoticeUrl).toBeDefined();
    expect(invalidResult.errors.description).toBeDefined();
    expect(invalidResult.warnings.some((w) => w.includes('Source freshness warning'))).toBe(true);

    const unlisted = JURISDICTION_ENTRIES.find((item) => item.id === 'other_unlisted');
    const missingAuthority = validateGrievanceDraft(
      {
        jurisdictionId: 'other_unlisted',
        customAuthority: '',
        facilityType: 'wood_pyre',
        serviceDate: '2026-12-20',
        issueType: 'unexplained_extra',
        receiptStatus: 'informal_slip',
        description: 'Informal handwritten slip given with no schedule reference.',
      },
      { jurisdiction: unlisted, referenceDate: '2026-12-30' },
    );
    expect(missingAuthority.valid).toBe(false);
    expect(missingAuthority.errors.customAuthority).toBeDefined();
  });

  it('builds a redacted complaint note with official URL, dates, and no guarantee disclaimer', () => {
    const mcd = JURISDICTION_ENTRIES.find((item) => item.id === 'dl_mcd');
    const text = buildGrievanceDraftText(
      {
        jurisdictionId: 'dl_mcd',
        facilityLabel: 'Municipal crematorium ward 4',
        facilityType: 'electric',
        serviceDate: '2026-12-18',
        issueType: 'missing_receipt',
        receiptStatus: 'none',
        amountCharged: '1200',
        officialNoticeUrl: 'https://mcdonline.nic.in/portal/cremationDetails?ref=abc',
        description: 'No official receipt given. Contact 9876543210 for follow-up.',
      },
      { jurisdiction: mcd, referenceDate: '2026-12-30', redactPii: true },
    );

    expect(text).toContain('NCT of Delhi');
    expect(text).toContain('https://mcdonline.nic.in/portal/cremationDetails');
    expect(text).not.toContain('ref=abc');
    expect(text).toContain('2026-11-22');
    expect(text).toContain('2026-12-18');
    expect(text).toContain('[REDACTED-PHONE]');
    expect(text).toContain('not a submitted government complaint');
    expect(text).toContain('Not published here');
  });
});
