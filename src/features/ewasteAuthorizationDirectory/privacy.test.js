import { describe, it, expect } from 'vitest';
import {
  cleanLine,
  cleanUrl,
  findSensitiveDataIssues,
  hasDisallowedUpload,
  redactForLogs,
  redactRecordForAudit,
} from './privacy.js';

describe('ewasteAuthorizationDirectory privacy utilities (#6112)', () => {
  it('detects passwords, OTPs, bank credentials, UPI, IFSC, Aadhaar, PAN, phones, emails, and IMEIs', () => {
    expect(findSensitiveDataIssues('OTP 482910 shared at pickup').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('password=demoPassword123').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('IFSC SBIN0001234 account 123456789012').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('Pay to demo@okaxis').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('Card 4111 2222 3333 4444').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('PAN ABCDE1234F').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('Phone 9876543210').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('contact@example.com').length).toBeGreaterThan(0);
    expect(findSensitiveDataIssues('IMEI 356938035643809').length).toBeGreaterThan(0);
  });

  it('allows clean, non-sensitive civic handover references', () => {
    expect(findSensitiveDataIssues('Counter stamped slip SLIP-42 for two chargers')).toEqual([]);
    expect(findSensitiveDataIssues('MPCB-2024-03-ENTRY-17')).toEqual([]);
    expect(findSensitiveDataIssues('2026-12-27')).toEqual([]);
  });

  it('redacts sensitive values before logging or audit persistence', () => {
    const raw = 'User test@example.com paid via test@okaxis IFSC SBIN0001234 OTP: 987654 call 9876543210';
    const redacted = redactForLogs(raw);
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('test@okaxis');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('987654');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).toContain('[REDACTED_');
  });

  it('strips upload fields from audit objects', () => {
    const out = redactRecordForAudit({
      name: 'Sample Record',
      note: 'Reach demo@example.com',
      files: ['secret.pdf'],
      deviceContents: 'backup.zip',
    });
    expect(out.name).toBe('Sample Record');
    expect(out.note).not.toContain('demo@example.com');
    expect(out.files).toBeUndefined();
    expect(out.deviceContents).toBeUndefined();
  });

  it('detects disallowed uploads and sanitizes unsafe URLs and HTML', () => {
    expect(hasDisallowedUpload({ attachments: ['a.png'] })).toBe(true);
    expect(hasDisallowedUpload({ idDocument: 'card.jpg' })).toBe(true);
    expect(hasDisallowedUpload({ summary: 'clean' })).toBe(false);
    expect(cleanUrl('javascript:alert(1)')).toBe('');
    expect(cleanUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(cleanUrl('https://cpcb.nic.in/e-waste/')).toBe('https://cpcb.nic.in/e-waste/');
    expect(cleanLine('<script>x</script> MPCB   Pune')).toBe('MPCB Pune');
  });
});
