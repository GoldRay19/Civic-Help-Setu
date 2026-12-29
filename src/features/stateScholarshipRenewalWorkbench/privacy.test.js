import { describe, expect, it } from 'vitest';
import {
  checkSafeHttpsUrl,
  csvCell,
  redactForLog,
  sanitizeUserNote,
  scanAndRedactSensitiveText,
  validateMaskedReference,
} from './privacy.js';

describe('privacy (#6440)', () => {
  it('redacts Aadhaar, 14-digit OTR, PAN, bank account, card, phone, email, UPI, OTP, and password', () => {
    const sample = [
      'Aadhaar 1234 5678 9012',
      'OTR 12345678901234',
      'PAN ABCDE1234F',
      'Account No: 987654321012',
      'Phone 9876543210',
      'Email student@example.com',
      'UPI ravi@oksbi',
      'OTP: 482910',
      'password=supersecret',
      'Passport Z1234567',
    ].join(' | ');

    const res = scanAndRedactSensitiveText(sample);
    expect(res.hadSensitiveData).toBe(true);
    expect(res.redactedText).not.toContain('1234 5678 9012');
    expect(res.redactedText).not.toContain('12345678901234');
    expect(res.redactedText).not.toContain('ABCDE1234F');
    expect(res.redactedText).not.toContain('987654321012');
    expect(res.redactedText).not.toContain('9876543210');
    expect(res.redactedText).not.toContain('student@example.com');
    expect(res.redactedText).not.toContain('ravi@oksbi');
    expect(res.redactedText).not.toContain('482910');
    expect(res.redactedText).not.toContain('supersecret');
    expect(res.redactedText).not.toContain('Z1234567');
  });

  it('allows harmless masked aliases and rejects sensitive or overly long references', () => {
    expect(validateMaskedReference('SAMPLE-NSP-ATT-104').valid).toBe(true);
    expect(validateMaskedReference('REF-MASK-2026-XX4').valid).toBe(true);
    expect(validateMaskedReference('').valid).toBe(true);
    expect(validateMaskedReference('123456789012').valid).toBe(false);
    expect(validateMaskedReference('A'.repeat(60)).valid).toBe(false);
  });

  it('validates HTTPS URLs and official Indian public-sector domain suffixes', () => {
    expect(checkSafeHttpsUrl('https://scholarships.gov.in/', { requireOfficialDomain: true }).valid).toBe(true);
    expect(checkSafeHttpsUrl('https://pfms.nic.in/', { requireOfficialDomain: true }).valid).toBe(true);
    expect(checkSafeHttpsUrl('https://www.npci.org.in/', { requireOfficialDomain: true }).valid).toBe(true);
    expect(checkSafeHttpsUrl('http://scholarships.gov.in/', { requireOfficialDomain: true }).valid).toBe(false);
    expect(checkSafeHttpsUrl('https://user:pass@scholarships.gov.in/').valid).toBe(false);
    expect(checkSafeHttpsUrl('javascript:alert(1)').valid).toBe(false);
    expect(checkSafeHttpsUrl('https://fake-portal.com/', { requireOfficialDomain: true }).valid).toBe(false);
  });

  it('neutralizes CSV formula injection characters and quotes safely', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvCell('+cmd|calc')).toBe('"\'+cmd|calc"');
    expect(csvCell('@IMPORT')).toBe('"\'@IMPORT"');
    expect(csvCell('Hello "World"')).toBe('"Hello ""World"""');
  });

  it('scrubs sensitive keys and values for logging and note sanitization', () => {
    const logged = redactForLog({
      scheme: 'NSP-CENTRAL',
      aadhaarNumber: '123456789012',
      note: 'Call 9876543210 asap',
    });
    expect(logged.scheme).toBe('NSP-CENTRAL');
    expect(logged.aadhaarNumber).toBe('[REDACTED-FIELD]');
    expect(logged.note).toContain('[REDACTED-PHONE]');

    const sanitized = sanitizeUserNote('email test@domain.in ' + 'a'.repeat(600), 100);
    expect(sanitized.redactedText.length).toBeLessThanOrEqual(115);
    expect(sanitized.hadSensitiveData).toBe(true);
  });
});
