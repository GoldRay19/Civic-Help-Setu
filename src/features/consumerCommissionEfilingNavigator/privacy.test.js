import { describe, expect, it } from 'vitest';
import {
  createAuditEntry,
  csvEscape,
  detectSensitiveInput,
  maskReference,
  redactText,
  sanitizeForLog,
  sanitizeUrl,
} from './privacy.js';

describe('privacy utilities', () => {
  it('masks filing references to last 4 alphanumeric characters and hides short values', () => {
    expect(maskReference('DCDRC/2026/004821')).toBe('••••4821');
    expect(maskReference('••••4821')).toBe('••••4821');
    expect(maskReference('ejag-99a7bc')).toBe('••••A7BC');
    expect(maskReference('1234')).toBe('••••');
    expect(maskReference('')).toBe('');
  });

  it('detects sensitive credentials, IDs, financial data, and full case numbers', () => {
    expect(detectSensitiveInput('OTP: 482913').map((h) => h.code)).toContain('password_or_otp');
    expect(detectSensitiveInput('1234 5678 9012').map((h) => h.code)).toContain('aadhaar');
    expect(detectSensitiveInput('ABCDE1234F').map((h) => h.code)).toContain('pan');
    expect(detectSensitiveInput('SBIN0001234').map((h) => h.code)).toContain('ifsc');
    expect(detectSensitiveInput('alice@okaxis').map((h) => h.code)).toContain('upi');
    expect(detectSensitiveInput('CC/1234/2026').map((h) => h.code)).toContain('full_case_number');
    expect(detectSensitiveInput('user@example.com').map((h) => h.code)).toContain('email');
    expect(detectSensitiveInput('+91 9876543210').map((h) => h.code)).toContain('phone');
    expect(detectSensitiveInput('4111 2222 3333 4444').map((h) => h.code)).toContain('card_number');
    expect(detectSensitiveInput('Plain defect note about missing index')).toEqual([]);
  });

  it('redacts sensitive data in free text and audit log objects', () => {
    const raw =
      'Call +91 9876543210 or mail test@example.com, Aadhaar 2345 6789 0123, OTP: 912345, CC/4455/2026, SBIN0009876';
    const clean = redactText(raw);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('test@example.com');
    expect(clean).not.toContain('2345 6789 0123');
    expect(clean).not.toContain('912345');
    expect(clean).not.toContain('CC/4455/2026');
    expect(clean).not.toContain('SBIN0009876');

    const sanitized = sanitizeForLog({
      password: 'secret-value',
      otp: '123456',
      note: 'Reach me at test@example.com',
    });
    expect(sanitized.password).toBe('[REDACTED_FIELD]');
    expect(sanitized.otp).toBe('[REDACTED_FIELD]');
    expect(sanitized.note).toContain('[REDACTED_EMAIL]');
  });

  it('strips query strings and rejects unsafe URL schemes', () => {
    expect(sanitizeUrl('https://e-jagriti.gov.in/filing?token=abc#sec')).toBe(
      'https://e-jagriti.gov.in/filing'
    );
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('data:text/html,<script>x</script>')).toBe('');
  });

  it('neutralizes CSV formula injection and redacts values', () => {
    expect(csvEscape('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(csvEscape('+1+1')).toBe('"\'+1+1"');
    expect(csvEscape('@cmd')).toBe('"\'@cmd"');
    expect(csvEscape('Note with "quote" and test@example.com')).toBe(
      '"Note with ""quote"" and [REDACTED_EMAIL]"'
    );
  });

  it('creates frozen redacted audit entries', () => {
    const entry = createAuditEntry({
      id: 'a1',
      timestamp: '2026-12-29T00:00:00Z',
      actorRole: 'reviewer',
      action: 'review_verify',
      targetType: 'source',
      targetId: 'src-1',
      summary: 'Verified with note test@example.com',
    });
    expect(Object.isFrozen(entry)).toBe(true);
    expect(entry.summary).not.toContain('test@example.com');
  });
});
