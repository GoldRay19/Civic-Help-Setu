import { describe, it, expect } from 'vitest';
import {
  detectSensitiveData,
  redactSensitiveText,
  sanitizeForLog,
} from './privacy.js';

describe('portalOutageDirectory/privacy', () => {
  it('redacts Aadhaar-like, PAN-like, IFSC, phone, email, bank account, and OTP/password strings', () => {
    const sample =
      'Try OTP 482910 or password: MySecret#99. Contact citizen.demo@example.org or 9876543210. ' +
      'Ref 1234 5678 9012, ABCDE1234F, SBIN0001234, account 12345678901234.';
    const res = redactSensitiveText(sample);

    expect(res.redactionCount).toBeGreaterThanOrEqual(7);
    expect(res.text).not.toContain('482910');
    expect(res.text).not.toContain('MySecret#99');
    expect(res.text).not.toContain('citizen.demo@example.org');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('1234 5678 9012');
    expect(res.text).not.toContain('ABCDE1234F');
    expect(res.text).not.toContain('SBIN0001234');
    expect(res.text).not.toContain('12345678901234');
    expect(res.text).toContain('[REDACTED_CREDENTIAL]');
    expect(res.text).toContain('[REDACTED_EMAIL]');
    expect(res.text).toContain('[REDACTED_PHONE]');
    expect(res.text).toContain('[REDACTED_ID_NUMBER]');
    expect(res.text).toContain('[REDACTED_TAX_ID]');
    expect(res.text).toContain('[REDACTED_IFSC]');
  });

  it('keeps ordinary non-sensitive outage notes intact', () => {
    const text = 'Portal displayed maintenance banner from 10:00 IST to 11:30 IST. Checked official site.';
    const res = redactSensitiveText(text);
    expect(res.redactionCount).toBe(0);
    expect(res.text).toBe(text);
  });

  it('detects forbidden sensitive keys in structured payloads', () => {
    const check = detectSensitiveData({
      serviceName: 'Example Portal',
      password: 'not-allowed-value',
      otp: '123456',
    });
    expect(check.hasViolation).toBe(true);
    expect(check.findings.some((f) => f.includes('password'))).toBe(true);
    expect(check.findings.some((f) => f.includes('otp'))).toBe(true);
  });

  it('sanitizes nested audit log payloads without leaking credentials', () => {
    const cleaned = sanitizeForLog({
      actor: 'reviewer@example.org',
      reviewerNote: 'Caller shared PAN ABCDE1234F accidentally',
      bankAccount: '9999888877776666',
    });
    expect(cleaned.actor).toBe('[REDACTED_EMAIL]');
    expect(cleaned.reviewerNote).not.toContain('ABCDE1234F');
    expect(cleaned.bankAccount).toBe('[REDACTED_FIELD]');
  });
});
