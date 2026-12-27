import { describe, expect, it } from 'vitest';
import {
  detectSensitiveData,
  maskReference,
  redactCasebookText,
  redactStructuredData,
  safeCsvCell,
  sanitizePlainText,
  validateSourceUrl,
} from './privacy.js';

describe('employmentExchangeCasebook privacy & data minimization', () => {
  it('detects synthetic Aadhaar, PAN, OTP, password, IFSC, UPI, phone, email, and long numeric IDs', () => {
    const sample =
      'OTP: 482910 password=demoPass! 2345 6789 0123 ABCDE1234F SBIN0001234 user@okhdfcbank 9876543210 test@example.com 123456789012';
    const hits = detectSensitiveData(sample);
    const codes = hits.map((h) => h.code);

    expect(codes).toContain('otp');
    expect(codes).toContain('password');
    expect(codes).toContain('aadhaar_grouped');
    expect(codes).toContain('pan');
    expect(codes).toContain('ifsc');
    expect(codes).toContain('upi');
    expect(codes).toContain('phone');
    expect(codes).toContain('email');
    expect(codes).toContain('bank_account');
  });

  it('redacts sensitive values from text and nested structures', () => {
    const payload = {
      note: 'Caller gave OTP 654321 and email citizen@example.com and phone +91 9876543210',
      nested: ['Aadhaar 2345-6789-0123', 'PAN ABCDE1234F', 'IFSC HDFC0001234'],
    };
    const redacted = redactStructuredData(payload);

    expect(redacted.note).not.toContain('654321');
    expect(redacted.note).not.toContain('citizen@example.com');
    expect(redacted.note).not.toContain('9876543210');
    expect(redacted.nested[0]).not.toContain('2345-6789-0123');
    expect(redacted.nested[1]).not.toContain('ABCDE1234F');
    expect(redacted.nested[2]).not.toContain('HDFC0001234');
    expect(redactCasebookText('password=secretvalue123')).not.toContain('secretvalue123');
  });

  it('masks registration and acknowledgement references safely', () => {
    expect(maskReference('EX-2026-0042')).toBe('XXXX-0042');
    expect(maskReference('123')).toBe('XXXX');
    expect(maskReference('')).toBe('');
  });

  it('sanitizes HTML-like characters and protects CSV exports from formula injection', () => {
    expect(sanitizePlainText('  <script>alert(1)</script> Hello  ')).toBe('scriptalert(1)/script Hello');
    expect(safeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(safeCsvCell('+1+2')).toBe('"\'+1+2"');
  });

  it('validates HTTPS and flags non-government domains', () => {
    const official = validateSourceUrl('https://www.ncs.gov.in/pages/default.aspx?token=secret');
    expect(official.valid).toBe(true);
    expect(official.isOfficialDomain).toBe(true);
    expect(official.normalizedUrl).toBe('https://www.ncs.gov.in/pages/default.aspx');

    const httpUrl = validateSourceUrl('http://www.ncs.gov.in/');
    expect(httpUrl.valid).toBe(false);

    const thirdParty = validateSourceUrl('https://example.org/guide');
    expect(thirdParty.valid).toBe(true);
    expect(thirdParty.isOfficialDomain).toBe(false);
    expect(thirdParty.reason).toMatch(/not on a recognized/i);

    const invalid = validateSourceUrl('not-a-url');
    expect(invalid.valid).toBe(false);
  });
});
