import { describe, expect, it } from 'vitest';
import {
  canPerform,
  detectSensitiveData,
  normalizeRole,
  redactSensitiveText,
  ROLES,
  sanitizeForExportOrLog,
} from './privacy.js';
import { INITIAL_NOTICE_RECORDS, INITIAL_REVIEWER_NOTES, INITIAL_AUDIT_LOG } from './catalog.js';

describe('privacy — PII detection and redaction', () => {
  it('detects and redacts Aadhaar-like IDs, PAN, email, phone, IFSC, UPI, OTP/password, and bank accounts', () => {
    const sample =
      'Call +91 98765 43210 or email commuter@example.org. ID 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI testuser@oksbi, otp=482910, account no: 123456789012.';
    const detected = detectSensitiveData(sample);
    expect(detected).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'email', 'phone', 'ifsc', 'upi', 'credential', 'bank_account']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted.wasRedacted).toBe(true);
    expect(redacted.text).not.toContain('98765 43210');
    expect(redacted.text).not.toContain('commuter@example.org');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('testuser@oksbi');
    expect(redacted.text).not.toContain('482910');
    expect(redacted.text).not.toContain('123456789012');
  });

  it('strips HTML tags while preserving plain civic text', () => {
    const out = redactSensitiveText('<script>alert(1)</script>Route 42E extends 4.2 km.');
    expect(out.text).toBe('Route 42E extends 4.2 km.');
  });

  it('omits forbidden PII keys recursively during export sanitization', () => {
    const sanitized = sanitizeForExportOrLog({
      id: 'R1',
      aadhaar: '1234 5678 9012',
      nested: {
        mobile: '9876543210',
        note: 'Reach me at person@example.org',
      },
    });
    expect(sanitized.aadhaar).toBe('[OMITTED-PII]');
    expect(sanitized.nested.mobile).toBe('[OMITTED-PII]');
    expect(sanitized.nested.note).toContain('[REDACTED-EMAIL]');
  });

  it('confirms committed fixtures contain zero sensitive PII or credentials', () => {
    const blob = JSON.stringify({
      INITIAL_NOTICE_RECORDS,
      INITIAL_REVIEWER_NOTES,
      INITIAL_AUDIT_LOG,
    });
    expect(detectSensitiveData(blob)).toEqual([]);
  });
});

describe('privacy — role permissions', () => {
  it('enforces strict role boundaries across resident, reviewer, and editor', () => {
    expect(normalizeRole('unknown')).toBe(ROLES.RESIDENT);

    expect(canPerform(ROLES.RESIDENT, 'submit_draft_notice')).toBe(true);
    expect(canPerform(ROLES.RESIDENT, 'add_reviewer_note')).toBe(false);
    expect(canPerform(ROLES.RESIDENT, 'update_verification_status')).toBe(false);

    expect(canPerform(ROLES.REVIEWER, 'add_reviewer_note')).toBe(true);
    expect(canPerform(ROLES.REVIEWER, 'update_verification_status')).toBe(false);

    expect(canPerform(ROLES.EDITOR, 'add_reviewer_note')).toBe(true);
    expect(canPerform(ROLES.EDITOR, 'update_verification_status')).toBe(true);
  });
});
