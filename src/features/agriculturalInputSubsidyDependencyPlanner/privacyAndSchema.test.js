import { describe, expect, it } from 'vitest';
import {
  maskReferenceCode,
  neutralizeCsvCell,
  redactSensitiveText,
  stripControlChars,
  validateOfficialUrl,
} from './privacy.js';
import {
  diffDaysIso,
  isValidIsoDate,
  isValidMaskedReference,
  validateCommunityReport,
  validateLocalLogEntry,
  validateOfficialSource,
  validateScenario,
} from './schema.js';

describe('privacy utilities', () => {
  it('accepts allowlisted HTTPS official domains and subdomains', () => {
    expect(validateOfficialUrl('https://agriwelfare.gov.in/scheme').valid).toBe(true);
    expect(validateOfficialUrl('https://sub.pfms.nic.in/status').valid).toBe(true);
    expect(validateOfficialUrl('https://mahadbt.maharashtra.gov.in/').valid).toBe(true);
  });

  it('rejects non-HTTPS, credentials, malformed, and unallowlisted URLs', () => {
    expect(validateOfficialUrl('http://agriwelfare.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@agriwelfare.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://evil-agriwelfare.gov.in.example.com/').valid).toBe(false);
    expect(validateOfficialUrl('').valid).toBe(false);
  });

  it('redacts Aadhaar, PAN, email, UPI, IFSC, phone, bank account, OTP, GPS, and labeled names', () => {
    const sample = [
      'Aadhaar 1234 5678 9012',
      'PAN ABCDE1234F',
      'email farmer@example.com',
      'upi raju@okaxis',
      'IFSC SBIN0001234',
      'phone +91 9876543210',
      'account 12345678901234',
      'OTP: 445566',
      'GPS 18.520412, 73.856743',
      'Farmer name: Ramesh Kumar',
    ].join(' | ');

    const { text, redactedFlags } = redactSensitiveText(sample);
    expect(text).toContain('[REDACTED-AADHAAR]');
    expect(text).toContain('[REDACTED-PAN]');
    expect(text).toContain('[REDACTED-EMAIL]');
    expect(text).toContain('[REDACTED-UPI]');
    expect(text).toContain('[REDACTED-IFSC]');
    expect(text).toContain('[REDACTED-PHONE]');
    expect(text).toContain('[REDACTED-BANK]');
    expect(text).toContain('[REDACTED-SECRET]');
    expect(text).toContain('[REDACTED-GPS]');
    expect(text).toContain('[REDACTED-NAME]');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('ABCDE1234F');
    expect(redactedFlags.length).toBeGreaterThanOrEqual(8);
  });

  it('strips control characters and neutralizes CSV formula injection (CWE-1236)', () => {
    expect(stripControlChars('abc\u0000def\u0007')).toBe('abcdef');
    expect(neutralizeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(neutralizeCsvCell('  +1+1')).toBe('"\'  +1+1"');
    expect(neutralizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(neutralizeCsvCell('normal text')).toBe('"normal text"');
  });

  it('masks overly long numeric reference codes', () => {
    expect(maskReferenceCode('123456789012')).toBe('****9012');
    expect(maskReferenceCode('app-42')).toBe('APP-42');
    expect(maskReferenceCode('')).toBe('');
  });
});

describe('schema validation', () => {
  it('validates strict calendar ISO dates and date differences', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(diffDaysIso('2026-12-01', '2026-12-29')).toBe(28);
    expect(diffDaysIso('2026-02-30', '2026-12-29')).toBeNull();
  });

  it('rejects unmasked reference codes with 9 or more digits', () => {
    expect(isValidMaskedReference('APP-****42')).toBe(true);
    expect(isValidMaskedReference('1234567890')).toBe(false);
    expect(isValidMaskedReference('1234-5678-9012')).toBe(false);
  });

  it('rejects official promotion on community reports and local logs', () => {
    const comm = validateCommunityReport({
      officiallyConfirmed: true,
      provenance: 'official',
      reviewState: 'reviewed',
      category: 'portal_sync_delay',
      jurisdiction: 'MH',
      trackId: 'certified_seed',
      summary: 'Attempting to spoof official status',
    });
    expect(comm.valid).toBe(false);
    expect(comm.errors.some((e) => e.includes('officiallyConfirmed'))).toBe(true);

    const log = validateLocalLogEntry({
      officiallyConfirmed: true,
      provenance: 'official',
      entryType: 'application_token',
      label: 'Test entry',
      maskedRef: 'APP-12',
    });
    expect(log.valid).toBe(false);
  });

  it('validates official sources and planner scenarios', () => {
    expect(
      validateOfficialSource({
        id: 'src-1',
        title: 'Official Source',
        provenance: 'official',
        reviewState: 'reviewed',
        lastVerifiedDate: '2026-11-01',
        effectiveDate: '2026-04-01',
      }).valid,
    ).toBe(true);

    expect(
      validateScenario({
        jurisdiction: 'INVALID',
        trackId: 'micro_irrigation',
        farmerCategory: 'small_marginal',
        season: 'kharif',
      }).valid,
    ).toBe(false);
  });
});
