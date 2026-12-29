import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SAMPLE_CITIZEN_REPORTS,
  SAMPLE_OFFICIAL_NOTICES,
} from './catalog.js';
import {
  computeReferenceFingerprint,
  detectSensitiveCategories,
  maskComplaintReference,
  sanitizeCsvCell,
  scrubPersonalInfo,
  stripPrivateAndTelemetryFields,
  suppressSmallCount,
} from './privacy.js';
import {
  daysBetweenDates,
  findForbiddenKeys,
  isRealCalendarDate,
  isSafeOfficialGovUrl,
  isValidIsoTimestamp,
  validateCitizenDraft,
  validateNoticeRecord,
  validateSourceRecord,
} from './schema.js';

describe('schema validation & catalog integrity', () => {
  it('validates real calendar dates and rejects impossible dates', () => {
    expect(isRealCalendarDate('2024-02-29')).toBe(true);
    expect(isRealCalendarDate('2026-12-29')).toBe(true);
    expect(isRealCalendarDate('2025-02-29')).toBe(false);
    expect(isRealCalendarDate('2026-02-30')).toBe(false);
    expect(isRealCalendarDate('2026-13-01')).toBe(false);
    expect(isRealCalendarDate('29-12-2026')).toBe(false);
  });

  it('validates timezone-aware ISO timestamps and date differences', () => {
    expect(isValidIsoTimestamp('2026-12-29T09:30:00+05:30')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-29T04:00:00Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-29T09:30:00')).toBe(false);
    expect(isValidIsoTimestamp('2026-02-30T09:30:00Z')).toBe(false);
    expect(daysBetweenDates('2026-12-01', '2026-12-29')).toBe(28);
    expect(daysBetweenDates('2026-12-29', '2026-12-01')).toBe(-28);
    expect(daysBetweenDates('invalid', '2026-12-29')).toBeNull();
  });

  it('enforces HTTPS official .gov.in/.nic.in URLs without credentials', () => {
    expect(isSafeOfficialGovUrl('https://delhijalboard.delhi.gov.in/')).toBe(true);
    expect(isSafeOfficialGovUrl('https://lmc.up.nic.in/water-tankers')).toBe(true);
    expect(isSafeOfficialGovUrl('http://delhijalboard.delhi.gov.in/')).toBe(false);
    expect(isSafeOfficialGovUrl('https://user:pass@pgportal.gov.in/')).toBe(false);
    expect(isSafeOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeOfficialGovUrl('https://example.com/water.gov.in')).toBe(false);
    expect(isSafeOfficialGovUrl('https://gov.in/')).toBe(false);
  });

  it('validates every catalog source and sample official notice with zero forbidden telemetry keys', () => {
    for (const source of OFFICIAL_SOURCES) {
      expect(validateSourceRecord(source)).toEqual({ valid: true, errors: [] });
    }
    for (const notice of SAMPLE_OFFICIAL_NOTICES) {
      expect(validateNoticeRecord(notice)).toEqual({ valid: true, errors: [] });
    }
    for (const report of SAMPLE_CITIZEN_REPORTS) {
      expect(findForbiddenKeys(report)).toEqual([]);
      expect(report.layer).toBe('citizen_report');
      expect(report.verifiedOfficial).toBe(false);
    }
  });

  it('rejects forbidden live GPS/ETA fields and invalid effective windows', () => {
    const badNotice = {
      ...SAMPLE_OFFICIAL_NOTICES[0],
      effectiveFrom: '2026-12-30T12:00:00+05:30',
      effectiveTo: '2026-12-30T08:00:00+05:30',
      liveGpsTracking: { lat: 28.6, lng: 77.2 },
      liveEtaMinutes: 15,
    };
    const result = validateNoticeRecord(badNotice);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('effectiveTo'))).toBe(true);
    expect(result.errors.some((e) => e.includes('liveGpsTracking'))).toBe(true);
    expect(result.errors.some((e) => e.includes('liveEtaMinutes'))).toBe(true);
  });

  it('validates citizen observation drafts strictly against dates and lengths', () => {
    const future = validateCitizenDraft(
      {
        stateCode: 'DL',
        district: 'Central Delhi',
        wardLabel: 'Ward 78 - Karol Bagh',
        reportType: 'missed_tanker',
        observedDate: '2027-01-05',
        summary: 'Scheduled tanker did not arrive at standpost.',
      },
      '2026-12-29'
    );
    expect(future.valid).toBe(false);
    expect(future.errors.observedDate).toContain('cannot be later');

    const tooShort = validateCitizenDraft(
      {
        stateCode: 'DL',
        district: 'Central Delhi',
        wardLabel: 'Ward 78 - Karol Bagh',
        reportType: 'no_supply',
        observedDate: '2026-12-28',
        complaintRef: '12',
        summary: 'Dry',
      },
      '2026-12-29'
    );
    expect(tooShort.valid).toBe(false);
    expect(tooShort.errors.summary).toBeDefined();
    expect(tooShort.errors.complaintRef).toBeDefined();
  });
});

describe('privacy controls, masking, and CSV safety', () => {
  it('detects and scrubs Aadhaar, PAN, phone, email, OTP, UPI, consumer ID, and house number', () => {
    const raw =
      'Call 9876543210 or mail citizen@example.org. Aadhaar 1234 5678 9012, PAN ABCDE1234F, OTP: 482910, UPI test@okicici, K-No 1234567890, Flat 12B dry.';
    const cats = detectSensitiveCategories(raw);
    expect(cats).toEqual(
      expect.arrayContaining([
        'aadhaar',
        'pan',
        'email',
        'phone',
        'otp_or_secret',
        'bank_or_upi',
        'consumer_id',
        'house_number',
      ])
    );

    const scrubbed = scrubPersonalInfo(raw);
    expect(scrubbed.text).not.toContain('9876543210');
    expect(scrubbed.text).not.toContain('citizen@example.org');
    expect(scrubbed.text).not.toContain('1234 5678 9012');
    expect(scrubbed.text).not.toContain('ABCDE1234F');
    expect(scrubbed.text).not.toContain('482910');
    expect(scrubbed.text).not.toContain('test@okicici');
    expect(scrubbed.text).not.toContain('1234567890');
    expect(scrubbed.text).not.toContain('12B');
    expect(scrubbed.text).toContain('[REDACTED_PHONE]');
    expect(scrubbed.text).toContain('[REDACTED_AADHAAR]');
    expect(scrubbed.text).toContain('[REDACTED_HOUSE_NO]');
  });

  it('does not mangle synthetic demo IDs or dates as phone numbers', () => {
    const safe = 'Demo notice on 2026-12-29 reference DEMO-REF-2026-0042 stayed dry.';
    const scrubbed = scrubPersonalInfo(safe);
    expect(scrubbed.redactions).toEqual([]);
    expect(scrubbed.text).toBe(safe);
  });

  it('masks complaint references and produces deterministic non-reversible fingerprints', () => {
    expect(maskComplaintReference('DEMO-TKR-9042')).toBe('[MASKED_REF:***9042]');
    expect(maskComplaintReference('ab12')).toBe('[MASKED_REF:***]');
    expect(maskComplaintReference('')).toBe('');
    expect(maskComplaintReference('call 9876543210 ref')).toBe('[MASKED_REF:***REDACTED]');

    const fp1 = computeReferenceFingerprint('DEMO-TKR-9042');
    const fp2 = computeReferenceFingerprint('demo tkr 9042');
    expect(fp1).toMatch(/^fp_[0-9a-f]{8}$/);
    expect(fp1).toBe(fp2);
  });

  it('suppresses small non-zero citizen report counts (<5)', () => {
    expect(suppressSmallCount(0)).toEqual({ count: 0, display: '0', suppressed: false });
    expect(suppressSmallCount(2)).toEqual({
      count: 2,
      display: 'Fewer than 5 (suppressed for privacy)',
      suppressed: true,
    });
    expect(suppressSmallCount(5)).toEqual({ count: 5, display: '5', suppressed: false });
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(sanitizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(sanitizeCsvCell('-2+3')).toBe('"\'-2+3"');
    expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(sanitizeCsvCell('Plain text')).toBe('"Plain text"');
  });

  it('recursively strips forbidden telemetry and private keys', () => {
    const dirty = {
      id: 'ok',
      liveEtaMinutes: 10,
      phone: '9876543210',
      nested: { driverPersonalPhone: '999', safe: true },
    };
    expect(stripPrivateAndTelemetryFields(dirty)).toEqual({
      id: 'ok',
      nested: { safe: true },
    });
  });
});
