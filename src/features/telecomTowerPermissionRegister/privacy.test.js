import { describe, expect, it } from 'vitest';
import {
  maskReference,
  sanitizeForRegisterLog,
  sanitizeSourceUrl,
  scanSensitiveText,
} from './privacy.js';

describe('telecomTowerPermissionRegister/privacy', () => {
  it('flags and redacts OTP, password, Aadhaar, PAN, phone, email, and bank details', () => {
    const sample =
      'Call 9876543210 or mail test@example.com; OTP 482913; password=secret123; Aadhaar 1234 5678 9012; PAN ABCDE1234F; IFSC SBIN0001234; account no 123456789012';
    const scan = scanSensitiveText(sample);
    expect(scan.hasSensitiveData).toBe(true);
    const codes = scan.findings.map((f) => f.code);
    expect(codes).toContain('otp_or_pin');
    expect(codes).toContain('password_or_secret');
    expect(codes).toContain('aadhaar_number');
    expect(codes).toContain('pan_number');
    expect(codes).toContain('phone_number');
    expect(codes).toContain('email_address');
    expect(codes).toContain('ifsc_code');

    const redacted = sanitizeForRegisterLog(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('482913');
    expect(redacted).not.toContain('secret123');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
  });

  it('returns clean result for non-sensitive civic notice text', () => {
    const scan = scanSensitiveText('Published municipal tower notice for Ward 12 on official portal.');
    expect(scan.hasSensitiveData).toBe(false);
    expect(scan.findings).toEqual([]);
  });

  it('accepts only valid HTTPS URLs and strips query/fragment tokens', () => {
    expect(sanitizeSourceUrl('https://dot.gov.in/rules?token=abc#section').url).toBe('https://dot.gov.in/rules');
    expect(sanitizeSourceUrl('http://dot.gov.in').valid).toBe(false);
    expect(sanitizeSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(sanitizeSourceUrl('data:text/html,hi').valid).toBe(false);
    expect(sanitizeSourceUrl('').valid).toBe(false);
  });

  it('masks identifying references', () => {
    expect(maskReference('REF-12345678')).toBe('********5678');
    expect(maskReference('1234')).toBe('****');
    expect(maskReference('')).toBe('');
  });
});
