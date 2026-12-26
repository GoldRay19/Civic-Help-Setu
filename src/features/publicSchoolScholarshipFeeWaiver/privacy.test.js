import { describe, expect, it } from 'vitest';
import {
  containsCredentialOrIdentityNumber,
  maskReference,
  scanAndRedactSensitiveText,
  validateSafeHttpsUrl,
} from './privacy.js';

describe('publicSchoolScholarshipFeeWaiver privacy helpers (#5456)', () => {
  it('redacts Aadhaar, PAN, IFSC, bank accounts, OTP/password, phone, email, and roll numbers', () => {
    const raw = [
      'Aadhaar 1234 5678 9012',
      'PAN ABCDE1234F',
      'IFSC SBIN0001234',
      'Acct 12345678901234',
      'OTP: 847291',
      'password=mySecretValue',
      'Phone +91 9876543210',
      'Mail parent@example.org',
      'Roll No: 2026AB123',
    ].join(' | ');

    const result = scanAndRedactSensitiveText(raw);
    expect(result.hasSensitive).toBe(true);
    expect(result.redacted).not.toContain('1234 5678 9012');
    expect(result.redacted).not.toContain('ABCDE1234F');
    expect(result.redacted).not.toContain('SBIN0001234');
    expect(result.redacted).not.toContain('12345678901234');
    expect(result.redacted).not.toContain('847291');
    expect(result.redacted).not.toContain('mySecretValue');
    expect(result.redacted).not.toContain('9876543210');
    expect(result.redacted).not.toContain('parent@example.org');
    expect(result.redacted).not.toContain('2026AB123');
  });

  it('leaves ordinary non-sensitive civic text untouched', () => {
    const text = 'CBSE circular for academic year 2026-27 mentions Classes IX-XII exam fee dates.';
    const result = scanAndRedactSensitiveText(text);
    expect(result.hasSensitive).toBe(false);
    expect(result.findings).toHaveLength(0);
    expect(result.redacted).toBe(text);
  });

  it('masks acknowledgement references keeping only a short tail', () => {
    expect(maskReference('')).toBe('Not recorded');
    expect(maskReference('123')).toBe('****');
    expect(maskReference('ENQ-2026-4418')).toBe('***418');
  });

  it('validates HTTPS URLs strictly and rejects javascript:, http:, and malformed URLs', () => {
    expect(validateSafeHttpsUrl('').valid).toBe(true);
    expect(validateSafeHttpsUrl('https://www.cbse.gov.in').valid).toBe(true);
    expect(validateSafeHttpsUrl('http://www.cbse.gov.in').valid).toBe(false);
    expect(validateSafeHttpsUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateSafeHttpsUrl('data:text/html,hi').valid).toBe(false);
    expect(validateSafeHttpsUrl('not a url').valid).toBe(false);
    expect(validateSafeHttpsUrl('https://localhost').valid).toBe(false);
  });

  it('detects credential or identity number presence accurately', () => {
    expect(containsCredentialOrIdentityNumber('PIN: 4321')).toBe(true);
    expect(containsCredentialOrIdentityNumber('Please verify circular date')).toBe(false);
  });
});
