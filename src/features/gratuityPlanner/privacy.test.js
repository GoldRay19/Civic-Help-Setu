import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('gratuityPlanner privacy & guardrails', () => {
  it('validates allowlisted HTTPS official portals and blocks insecure or unlisted URLs', () => {
    expect(isSafeAuthorityUrl('https://samadhan.labour.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://labour.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://clc.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://nalsa.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://labour.maharashtra.gov.in/').valid).toBe(true);

    expect(isSafeAuthorityUrl('http://samadhan.labour.gov.in/').status).toBe('insecure_http');
    expect(isSafeAuthorityUrl('https://user:pass@labour.gov.in/').status).toBe('invalid_url');
    expect(isSafeAuthorityUrl('https://gratuity-claim-agent.example.com/').status).toBe(
      'unlisted_host',
    );
    expect(isSafeAuthorityUrl('javascript:alert(1)').status).toBe('invalid_url');
    expect(isSafeAuthorityUrl('').status).toBe('unavailable');
  });

  it('detects and redacts PII, bank accounts, IFSC, Aadhaar, PAN, UPI, and credentials', () => {
    const sample =
      'Call 9876543210 or mail emp@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, Acct No: 123456789012, UPI user@oksbi, otp=654321';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining([
        'email',
        'phone',
        'aadhaar',
        'pan',
        'ifsc',
        'bank_account',
        'upi',
        'credential',
      ]),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('emp@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('user@oksbi');
    expect(redacted).not.toContain('654321');
  });

  it('rejects unsupported binding-adjudication and blanket claims while permitting factual claims', () => {
    const bindingClaim = scanUnsafeClaims(
      'Civic Help Setu legally awards gratuity and proves criminal fraud by the company.',
    );
    expect(bindingClaim.hasUnsafeClaim).toBe(true);

    const blanketClaim = scanUnsafeClaims(
      'Every employee automatically gets gratuity regardless of tenure or 10 employees coverage.',
    );
    expect(blanketClaim.hasUnsafeClaim).toBe(true);

    const factualClaim = scanUnsafeClaims(
      'Relieved on 31 Oct 2026 after 6 years; submitted Form IV on 04 Nov 2026, unpaid past 30 days.',
    );
    expect(factualClaim.hasUnsafeClaim).toBe(false);
  });

  it('neutralizes CSV cells against CWE-1236 formula injection while redacting PII', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell('@HYPERLINK("http://x")')).toBe('"\'@HYPERLINK(""http://x"")"');
    expect(sanitizeCsvCell('Call 9876543210')).toBe('"Call [REDACTED-PHONE]"');
  });
});
