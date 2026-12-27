import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('privacy & non-prediction guards (#3303)', () => {
  it('allows verified HTTPS government/legal-aid URLs and rejects unsafe or unlisted URLs', () => {
    expect(isSafeAuthorityUrl('https://nalsa.gov.in/legal-aid/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'nalsa.gov.in',
    });
    expect(
      isSafeAuthorityUrl('https://www.indiacode.nic.in/handle/123456789/2009').valid,
    ).toBe(true);
    expect(isSafeAuthorityUrl('http://nalsa.gov.in/legal-aid/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(isSafeAuthorityUrl('https://user:pass@nalsa.gov.in/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isSafeAuthorityUrl('javascript:alert(1)').valid).toBe(false);
    expect(isSafeAuthorityUrl('https://random-calculator.example.com/alimony')).toMatchObject({
      valid: false,
      status: 'unlisted_host',
    });
  });

  it('detects and redacts Aadhaar, PAN, IFSC, UPI, bank accounts, phones, emails, and OTPs', () => {
    const sample =
      'Call +91 9876543210 or reach citizen@example.org; Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, Acct No. 123456789012, UPI user@okaxis, OTP: 849201';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining([
        'email',
        'phone',
        'aadhaar',
        'pan',
        'ifsc',
        'upi',
        'bank_account',
        'credential',
      ]),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.org');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('user@okaxis');
    expect(redacted).not.toContain('849201');
  });

  it('blocks predicted maintenance amounts, fixed salary percentages, and guaranteed outcomes', () => {
    expect(scanUnsafeClaims('Guaranteed ₹25,000 per month maintenance').hasUnsafeClaim).toBe(true);
    expect(scanUnsafeClaims('Fixed 30% of salary maintenance order').hasUnsafeClaim).toBe(true);
    expect(scanUnsafeClaims('100% chance of winning interim maintenance').hasUnsafeClaim).toBe(true);
    expect(
      scanUnsafeClaims('Ask DLSA lawyer which Affidavit of Assets & Liabilities format applies.')
        .hasUnsafeClaim,
    ).toBe(false);
  });

  it('sanitizes CSV cells against CWE-1236 formula injection and redacts PII', () => {
    expect(sanitizeCsvCell('=HYPERLINK("http://evil.test","click")')).toBe(
      '"\'=HYPERLINK(""http://evil.test"",""click"")"',
    );
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell(' \uFEFF@cmd')).toBe('"\' \uFEFF@cmd"');
    expect(sanitizeCsvCell('Reach 9876543210')).toBe('"Reach [REDACTED-PHONE]"');
  });
});
