import { describe, expect, it } from 'vitest';
import {
  buildSafePrintableSummary,
  redactObjectStrings,
  sanitizeExternalUrl,
  sanitizeUserInput,
  scanObjectForSensitiveData,
} from './privacy.js';
import { SOURCE_RECORDS } from './catalog.js';

describe('lpgDeliverySubsidyGuide privacy & redaction', () => {
  it('redacts synthetic Aadhaar, PAN, IFSC, UPI, OTP, password, LPG ID, bank account, mobile, and email', () => {
    const sample =
      'OTP 482910 password mysecretpass Aadhaar 2345 6789 0123 PAN ABCDE1234F IFSC SBIN0000001 ' +
      'UPI testuser@upi LPG 12345678901234567 Acc 12345678901234 Mobile 9876543210 Email demo@example.com';
    const result = sanitizeUserInput(sample);

    expect(result.redactedCount).toBeGreaterThanOrEqual(8);
    expect(result.sanitized).not.toContain('482910');
    expect(result.sanitized).not.toContain('mysecretpass');
    expect(result.sanitized).not.toContain('2345 6789 0123');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('SBIN0000001');
    expect(result.sanitized).not.toContain('testuser@upi');
    expect(result.sanitized).not.toContain('12345678901234567');
    expect(result.sanitized).not.toContain('12345678901234');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('demo@example.com');
  });

  it('preserves published official helplines while still redacting personal numbers', () => {
    const text = 'Call 1906 or 112 or 1800 233 3555 or 1800 266 6696 or 14428 or 14438, not 9876543210.';
    const result = sanitizeUserInput(text);

    expect(result.sanitized).toContain('1906');
    expect(result.sanitized).toContain('112');
    expect(result.sanitized).toContain('1800 233 3555');
    expect(result.sanitized).toContain('1800 266 6696');
    expect(result.sanitized).toContain('14428');
    expect(result.sanitized).toContain('14438');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).toContain('[REDACTED-PHONE]');
  });

  it('validates only https:// external URLs and rejects unsafe protocols', () => {
    expect(sanitizeExternalUrl('https://www.pmuy.gov.in/faq.html')).toBe('https://www.pmuy.gov.in/faq.html');
    expect(sanitizeExternalUrl('http://insecure.example.com')).toBe('');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeExternalUrl('')).toBe('');
  });

  it('confirms bundled SOURCE_RECORDS contain no sensitive personal data', () => {
    const findings = scanObjectForSensitiveData(SOURCE_RECORDS);
    expect(findings).toEqual([]);
  });

  it('deeply redacts draft objects', () => {
    const redacted = redactObjectStrings({
      notes: ['Check status; OTP is 123456'],
      meta: { contact: 'demo@example.com' },
    });
    expect(redacted.notes[0]).not.toContain('123456');
    expect(redacted.meta.contact).toBe('[REDACTED-EMAIL]');
  });

  it('builds a printable summary that separates user-entered notes from published source records', () => {
    const summary = buildSafePrintableSummary({
      categoryLabel: 'Subsidy status',
      agencyLabel: 'IOCL (Indane)',
      jurisdictionLabel: 'National (India)',
      completedSteps: ['Check Aadhaar seeding at your bank'],
      totalSteps: 5,
      evidenceItems: [{ label: 'Refill delivery date', required: true, checked: true }],
      chronology: [{ date: '2026-12-20', note: 'Bank said pending; OTP 654321' }],
      officialSources: [SOURCE_RECORDS[0]],
      generatedAt: '2026-12-26',
    });

    expect(summary).toContain('NOT an official government record');
    expect(summary).toContain('User-entered note — NOT official status');
    expect(summary).not.toContain('654321');
    expect(summary).toContain('https://www.pmuy.gov.in/faq.html');
    expect(summary).toContain('1906');
  });
});
