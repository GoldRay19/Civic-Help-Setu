import { describe, expect, it } from 'vitest';
import {
  maskNoticeReference,
  maskUnitReference,
  redactSensitiveText,
  sanitizeForLog,
  sanitizeSafeLabel,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';

describe('slumRehabTransitRent privacy & redaction (#6132)', () => {
  it('detects and redacts Aadhaar, PAN, Voter ID, passport, bank account, IFSC, UPI, email, phone, and credentials', () => {
    const raw =
      'email resident@example.com phone +91 9876543210 aadhaar 1234 5678 9012 pan ABCDE1234F voter ABC1234567 passport A1234567 a/c 123456789012 ifsc SBIN0001234 upi demo@okaxis otp=987654 password=secret!';
    const scan = scanSensitiveInput(raw);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining([
        'email',
        'phone',
        'aadhaar',
        'pan',
        'voter_id',
        'passport',
        'bank_account',
        'ifsc',
        'upi',
        'credential',
      ]),
    );

    const redacted = redactSensitiveText(raw);
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(10);
    expect(redacted.text).not.toContain('resident@example.com');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('123456789012');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('demo@okaxis');
    expect(redacted.text).not.toContain('987654');
    expect(redacted.text).not.toContain('secret!');
  });

  it('masks unit and notice references while keeping safe context', () => {
    const unit = maskUnitReference('TENEMENT-B12-04');
    expect(unit).toContain('***12');
    expect(unit).not.toContain('B12');
    expect(maskUnitReference('')).toBe('UNIT-UNSPECIFIED');

    const notice = maskNoticeReference('DEMO-SRA/PROJ-EAST/TR/2026/104');
    expect(notice).toBe('DEMO-SRA/…/***04');
    expect(notice).not.toContain('104');
    expect(maskNoticeReference('')).toBe('NOTICE-UNSPECIFIED');
  });

  it('enforces strict HTTPS .gov.in and .nic.in official URL validation', () => {
    expect(validateOfficialUrl('https://sra.gov.in/')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
      status: 'verified_official_domain',
    });
    expect(validateOfficialUrl('https://bhunaksha.nic.in/')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
      status: 'verified_official_domain',
    });
    expect(validateOfficialUrl('http://sra.gov.in/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(validateOfficialUrl('https://unofficial.example.com/')).toMatchObject({
      valid: false,
      isOfficialDomain: false,
      status: 'non_official_domain',
    });
    expect(validateOfficialUrl('https://user:pass@sra.gov.in/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(validateOfficialUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(validateOfficialUrl('')).toMatchObject({
      valid: false,
      status: 'missing',
    });
  });

  it('sanitizes nested objects for safe logging and masks unsafe labels', () => {
    const sanitized = sanitizeForLog({
      note: 'Call +91 9123456789',
      otp: '123456',
      nested: [{ email: 'test@example.com' }],
    });
    expect(sanitized.otp).toBe('[REDACTED-FIELD]');
    expect(sanitized.note).not.toContain('9123456789');
    expect(sanitized.nested[0].email).toBe('[REDACTED-FIELD]');

    const labelCheck = sanitizeSafeLabel('Resident 9876543210', 'Protected Resident');
    expect(labelCheck.piiDetected).toBe(true);
    expect(labelCheck.label).not.toContain('9876543210');
  });
});
