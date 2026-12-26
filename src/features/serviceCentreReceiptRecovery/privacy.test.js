import { describe, expect, it } from 'vitest';
import {
  inspectSourceUrl,
  maskTransactionRef,
  redactForLog,
  redactSensitiveText,
  scanSensitiveInput,
} from './privacy.js';

describe('serviceCentreReceiptRecovery/privacy', () => {
  it('blocks passwords, OTPs, bank accounts, cards, UPI, IFSC, IDs, emails, and phones', () => {
    const samples = [
      ['password=secretValue1', 'credential'],
      ['OTP is 482913', 'otp_value'],
      ['4111 1111 1111 1111', 'bank_card'],
      ['account no: 123456789012', 'bank_account'],
      ['SBIN0001234', 'ifsc'],
      ['citizen@okaxis', 'upi'],
      ['1234 5678 9012', 'aadhaar'],
      ['ABCDE1234F', 'pan'],
      ['resident@example.org', 'email'],
      ['+91 98765 43210', 'phone'],
    ];

    for (const [sample, expectedCategory] of samples) {
      const scan = scanSensitiveInput(sample);
      expect(scan.blocked).toBe(true);
      expect(scan.categories).toContain(expectedCategory);
    }
  });

  it('allows clean opaque receipt notes without false positives', () => {
    const scan = scanSensitiveInput('Payment gateway timed out at ward kiosk on Tuesday');
    expect(scan.blocked).toBe(false);
    expect(scan.categories).toEqual([]);
  });

  it('redacts sensitive data deterministically from free text and logs', () => {
    const raw =
      'password=topsecret otp is 123456 citizen@okaxis resident@example.org 1234 5678 9012 ABCDE1234F 9876543210';
    const result = redactSensitiveText(raw);
    expect(result.redactionCount).toBeGreaterThanOrEqual(6);
    expect(result.text).not.toContain('topsecret');
    expect(result.text).not.toContain('123456');
    expect(result.text).not.toContain('citizen@okaxis');
    expect(result.text).not.toContain('resident@example.org');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('9876543210');

    const logText = redactForLog('Bearer eyJhbGciOiJIUzI1NiJ9.abcdef.ghijkl SRV-98765432');
    expect(logText).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(logText).not.toContain('SRV-98765432');
  });

  it('masks transaction references while preserving tail digits', () => {
    expect(maskTransactionRef('ACK-2026-4418')).toBe('ACK***4418');
    expect(maskTransactionRef('TX99881')).toBe('***9881');
    expect(maskTransactionRef('12')).toBe('****');
    expect(maskTransactionRef('')).toBe('REF-UNSPECIFIED');
  });

  it('validates official source URLs and rejects unsafe schemes or embedded credentials', () => {
    expect(inspectSourceUrl('https://pgportal.gov.in/')).toEqual({
      safeUrl: 'https://pgportal.gov.in/',
      isOfficialDomain: true,
      host: 'pgportal.gov.in',
    });
    expect(inspectSourceUrl('https://mcdonline.nic.in').isOfficialDomain).toBe(true);
    expect(inspectSourceUrl('https://example.org/info')).toEqual({
      safeUrl: 'https://example.org/info',
      isOfficialDomain: false,
      host: 'example.org',
    });
    expect(inspectSourceUrl('javascript:alert(1)').safeUrl).toBe('');
    expect(inspectSourceUrl('https://user:pass@pgportal.gov.in/').safeUrl).toBe('');
  });
});
