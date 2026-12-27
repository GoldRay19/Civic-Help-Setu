import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  isSafeHttpsUrl,
  redactRecordForLog,
  scanAndRedactSensitiveText,
  validateMaskedReference,
} from './privacy.js';

describe('scholarshipBankRejectionNavigator privacy helpers (#6098)', () => {
  it('redacts synthetic OTPs, passwords, emails, UPI IDs, PAN, Aadhaar-like numbers, bank accounts, and phone numbers', () => {
    const sample = [
      'otp: 000123',
      'password=demo-secret-value',
      'contact learner@example.com',
      'upi synthetic@upi',
      'pan ABCDE1234F',
      'account no 100000000012',
      'id 1111 2222 3333',
      'phone 9000000001',
    ].join(' | ');

    const res = scanAndRedactSensitiveText(sample);
    expect(res.hadSensitiveData).toBe(true);
    expect(res.redactedCount).toBeGreaterThanOrEqual(7);
    expect(res.redactedText).not.toContain('000123');
    expect(res.redactedText).not.toContain('demo-secret-value');
    expect(res.redactedText).not.toContain('learner@example.com');
    expect(res.redactedText).not.toContain('synthetic@upi');
    expect(res.redactedText).not.toContain('ABCDE1234F');
    expect(res.redactedText).not.toContain('100000000012');
    expect(res.redactedText).not.toContain('1111 2222 3333');
    expect(res.redactedText).not.toContain('9000000001');
  });

  it('leaves plain non-sensitive status wording unchanged', () => {
    const text = 'Portal says: Bank validation failed - name mismatch. Checked branch.';
    const res = scanAndRedactSensitiveText(text);
    expect(res.hadSensitiveData).toBe(false);
    expect(res.redactedText).toBe(text);
  });

  it('accepts short masked references and rejects raw PII or overly long labels', () => {
    expect(validateMaskedReference('BANK-TKT-01').valid).toBe(true);
    expect(validateMaskedReference('APP-****42').valid).toBe(true);
    expect(validateMaskedReference('').valid).toBe(true);
    expect(validateMaskedReference('1111 2222 3333').valid).toBe(false);
    expect(validateMaskedReference('A'.repeat(45)).valid).toBe(false);
    expect(validateMaskedReference('<script>alert(1)</script>').valid).toBe(false);
  });

  it('allows only https URLs and blocks javascript/data/http URLs', () => {
    expect(isSafeHttpsUrl('https://scholarships.gov.in/')).toBe(true);
    expect(isSafeHttpsUrl('https://pfms.nic.in/')).toBe(true);
    expect(isSafeHttpsUrl('http://pfms.nic.in/')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('data:text/html,hi')).toBe(false);
    expect(isSafeHttpsUrl('not-a-url')).toBe(false);
  });

  it('neutralizes CSV formula injection characters', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(escapeCsvCell('@cmd')).toBe('"\'@cmd"');
    expect(escapeCsvCell('normal "quoted"')).toBe('"normal ""quoted"""');
  });

  it('strips prohibited keys and redacts nested strings for safe logging', () => {
    const out = redactRecordForLog({
      scheme: 'Demo Scheme',
      password: 'do-not-log',
      bankAccountNumber: '100000000099',
      nested: { note: 'email learner@example.com' },
    });
    expect(out.password).toBe('[REDACTED]');
    expect(out.bankAccountNumber).toBe('[REDACTED]');
    expect(out.nested.note).toContain('[REDACTED-EMAIL]');
    expect(out.scheme).toBe('Demo Scheme');
  });
});
