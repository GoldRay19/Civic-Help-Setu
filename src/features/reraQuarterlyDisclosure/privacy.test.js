import { describe, expect, it } from 'vitest';
import {
  maskProjectRef,
  redactSensitiveText,
  sanitizeForLog,
  scanSensitiveInput,
  verifyOfficialSourceUrl,
} from './privacy.js';

describe('reraQuarterlyDisclosure privacy utilities (#6129)', () => {
  it('detects sensitive PII and credentials without mutating input', () => {
    const sample = 'Contact user@example.test or 9876543210 Aadhaar 1234 5678 9012 password=synthetic_pw otp: 123456';
    const result = scanSensitiveInput(sample);
    expect(result.blocked).toBe(true);
    expect(result.categories).toEqual(expect.arrayContaining(['email', 'phone', 'aadhaar', 'credential']));
  });

  it('deterministically redacts emails, phones, national IDs, bank accounts, IFSC, UPI, and credentials', () => {
    const input = [
      'email buyer@example.test',
      'phone +91 98765 43210',
      'aadhaar 1234 5678 9012',
      'compact 123456789012',
      'pan ABCDE1234F',
      'voter XYZ1234567',
      'bank acct no: 123456789012',
      'ifsc SBIN0001234',
      'upi buyer@okaxis',
      'password=supersecret',
    ].join(' | ');

    const { text, redactionCount, categories } = redactSensitiveText(input);
    expect(redactionCount).toBeGreaterThanOrEqual(8);
    expect(categories).toEqual(expect.arrayContaining(['email', 'phone', 'aadhaar', 'pan', 'bank_account', 'ifsc', 'upi', 'credential']));
    expect(text).not.toContain('buyer@example.test');
    expect(text).not.toContain('98765 43210');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('ABCDE1234F');
    expect(text).not.toContain('supersecret');
    expect(text).not.toContain('123456789012');
  });

  it('masks project registration references while keeping prefix and tail', () => {
    expect(maskProjectRef('P51800099901')).toBe('P518****901');
    expect(maskProjectRef('PRM/KA/RERA/0000/000/PR/240101/009999')).toBe('PRM/***/***/***/***/***/***/***999');
    expect(maskProjectRef('')).toBe('REF-UNSPECIFIED');
  });

  it('validates official HTTPS portals and rejects HTTP or unofficial domains', () => {
    expect(verifyOfficialSourceUrl('https://maharera.mahaonline.gov.in/').valid).toBe(true);
    expect(verifyOfficialSourceUrl('https://www.indiacode.nic.in/').valid).toBe(true);
    expect(verifyOfficialSourceUrl('https://www.up-rera.in/').valid).toBe(true);
    expect(verifyOfficialSourceUrl('http://maharera.mahaonline.gov.in/').valid).toBe(false);
    expect(verifyOfficialSourceUrl('https://broker-example.test/rera').valid).toBe(false);
    expect(verifyOfficialSourceUrl('not-a-url').valid).toBe(false);
  });

  it('scrubs sensitive object keys and strings before logging', () => {
    const cleaned = sanitizeForLog({
      action: 'update',
      otp: '999999',
      phone: '9876543210',
      summary: 'Submitted email test@example.test',
    });
    expect(cleaned.otp).toBe('[REDACTED]');
    expect(cleaned.phone).toBe('[REDACTED]');
    expect(cleaned.summary).not.toContain('test@example.test');
  });
});
