import { describe, expect, it } from 'vitest';
import {
  checkObservationCaution,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeUserNote,
  scanSensitiveInput,
  validateOfficialSourceUrl,
} from './privacy.js';

describe('districtVeterinaryCoverageHub privacy helpers (#5457)', () => {
  it('scans and redacts credentials, national IDs, contacts, and financial identifiers', () => {
    const sample =
      'Call +91 98765 43210, email user@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, otp=445566, IFSC SBIN0001234, test@okaxis, account no 123456789012';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining([
        'credential',
        'aadhaar',
        'pan',
        'ifsc',
        'upi',
        'email',
        'phone',
        'bank_account',
      ]),
    );

    const { text, redactionCount } = redactSensitiveText(sample);
    expect(redactionCount).toBeGreaterThanOrEqual(7);
    expect(text).not.toContain('98765 43210');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('445566');
    expect(text).not.toContain('test@okaxis');
    expect(text).toContain('[REDACTED-CREDENTIAL]');
    expect(text).toContain('[REDACTED-PAN]');
    expect(text).toContain('[REDACTED-UPI]');
  });

  it('masks acknowledgement references while keeping minimal structure', () => {
    expect(maskReferenceCode('AHD/CAMP/2026/0142')).toBe('AHD/***/***/***142');
    expect(maskReferenceCode('REF998877')).toBe('***8877');
    expect(maskReferenceCode('')).toBe('REF-UNSPECIFIED');
  });

  it('validates official HTTPS .gov.in and .nic.in URLs strictly', () => {
    expect(validateOfficialSourceUrl('https://dahd.gov.in/')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
    });
    expect(validateOfficialSourceUrl('https://district.nic.in/notice')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
    });
    expect(validateOfficialSourceUrl('http://dahd.gov.in/')).toMatchObject({
      valid: false,
      isOfficialDomain: false,
    });
    expect(validateOfficialSourceUrl('https://example.org/camp')).toMatchObject({
      valid: true,
      isOfficialDomain: false,
    });
    expect(validateOfficialSourceUrl('not-a-url')).toMatchObject({
      valid: false,
    });
  });

  it('flags allegation phrasing and sanitizes user notes', () => {
    expect(checkObservationCaution('Camp notice board showed an old date.').flagged).toBe(false);
    const flagged = sanitizeUserNote('Office was corrupt and otp=1234');
    expect(flagged.caution.flagged).toBe(true);
    expect(flagged.redactionCount).toBe(1);
    expect(flagged.text).not.toContain('1234');
  });
});
