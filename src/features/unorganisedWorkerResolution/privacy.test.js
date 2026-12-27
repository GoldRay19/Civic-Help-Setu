import { describe, expect, it } from 'vitest';
import {
  normalizeMaskedLastFour,
  redactForLog,
  redactSensitiveText,
  safeHttpUrl,
  scanSensitiveInput,
} from './privacy.js';

describe('unorganisedWorkerResolution privacy helpers', () => {
  it('blocks passwords, OTPs, full UAN, Aadhaar, PAN, IFSC, UPI, bank account, email, and phone', () => {
    expect(scanSensitiveInput('password=mySecretValue').blocked).toBe(true);
    expect(scanSensitiveInput('otp is 123456').blocked).toBe(true);
    expect(scanSensitiveInput('UAN: 1234 5678 9012').categories).toContain('uan');
    expect(scanSensitiveInput('1234 5678 9012').categories).toContain('aadhaar');
    expect(scanSensitiveInput('ABCDE1234F').categories).toContain('pan');
    expect(scanSensitiveInput('SBIN0001234').categories).toContain('ifsc');
    expect(scanSensitiveInput('worker@okaxis').categories).toContain('upi');
    expect(scanSensitiveInput('account no: 123456789012').categories).toContain('bank_account');
    expect(scanSensitiveInput('person@example.org').categories).toContain('email');
    expect(scanSensitiveInput('9876543210').categories).toContain('phone');
  });

  it('allows non-sensitive civic descriptions', () => {
    const scan = scanSensitiveInput('Two CSC visits in 2025 created confusion about occupation code.');
    expect(scan.blocked).toBe(false);
    expect(scan.categories).toEqual([]);
  });

  it('deterministically redacts sensitive values from text and logs', () => {
    const input = 'UAN: 1234 5678 9012, otp=654321, phone 9876543210, mail a@example.org';
    const result = redactSensitiveText(input);
    expect(result.redactionCount).toBeGreaterThanOrEqual(4);
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('654321');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('a@example.org');
    expect(redactForLog('Bearer secretToken123456 9876543210')).toContain('[REDACTED');
  });

  it('keeps at most the last 4 alphanumeric characters for masked references', () => {
    expect(normalizeMaskedLastFour('1234-5678-90AB')).toBe('90AB');
    expect(normalizeMaskedLastFour('  4821 ')).toBe('4821');
    expect(normalizeMaskedLastFour('')).toBe('');
  });

  it('accepts only safe http/https URLs without credentials', () => {
    expect(safeHttpUrl('https://eshram.gov.in/')).toBe('https://eshram.gov.in/');
    expect(safeHttpUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpUrl('https://user:pass@eshram.gov.in/')).toBe('');
  });
});
