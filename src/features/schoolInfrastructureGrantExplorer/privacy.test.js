import { describe, expect, it } from 'vitest';
import { INITIAL_GRANT_WORKS } from './dataset.js';
import {
  auditRecordForPrivacy,
  escapeCsvCell,
  hasSensitiveContent,
  isSafeHttpsUrl,
  redactSensitiveText,
  sanitizeOfficialUrl,
} from './privacy.js';

describe('privacy and safety helpers', () => {
  it('redacts personal identifiers from free-text query notes', () => {
    const raw =
      'Call 9876543210 or email parent.test@example.org, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI user@okicici, PEN-987654, A/C No 123456789012';
    const result = redactSensitiveText(raw);

    expect(result.wasRedacted).toBe(true);
    expect(result.sanitizedText).not.toContain('9876543210');
    expect(result.sanitizedText).not.toContain('parent.test@example.org');
    expect(result.sanitizedText).not.toContain('1234 5678 9012');
    expect(result.sanitizedText).not.toContain('ABCDE1234F');
    expect(result.sanitizedText).not.toContain('SBIN0001234');
    expect(result.sanitizedText).not.toContain('user@okicici');
    expect(result.sanitizedText).not.toContain('PEN-987654');
    expect(result.sanitizedText).not.toContain('123456789012');
    expect(result.sanitizedText).toContain('[REDACTED_PHONE]');
    expect(result.sanitizedText).toContain('[REDACTED_EMAIL]');
    expect(result.sanitizedText).toContain('[REDACTED_AADHAAR]');
    expect(result.sanitizedText).toContain('[REDACTED_PAN]');
    expect(hasSensitiveContent('Plain factual request about FY 2025-26 sanction order')).toBe(false);
    expect(hasSensitiveContent('Samagra Shiksha grant pending final completion certificate')).toBe(false);
  });

  it('allows only valid HTTPS official URLs', () => {
    expect(isSafeHttpsUrl('https://samagra.education.gov.in/')).toBe(true);
    expect(sanitizeOfficialUrl('http://example.com')).toBeNull();
    expect(sanitizeOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeOfficialUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeOfficialUrl('not-a-url')).toBeNull();
  });

  it('prevents spreadsheet formula injection in CSV cells', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
    expect(escapeCsvCell('-SUM(A1:A2)')).toBe('"\'-SUM(A1:A2)"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('Normal school name')).toBe('"Normal school name"');
  });

  it('keeps the entire public grant dataset free of student or staff personal data', () => {
    for (const record of INITIAL_GRANT_WORKS) {
      const violations = auditRecordForPrivacy(record, record.id);
      expect(violations, JSON.stringify(violations)).toEqual([]);
    }
  });

  it('flags forbidden personal-data keys during privacy audits', () => {
    const bad = {
      id: 'TEST-1',
      schoolCode: '27250401902',
      studentName: 'Example Student',
      phone: '9876543210',
    };
    const violations = auditRecordForPrivacy(bad);
    expect(violations.length).toBeGreaterThanOrEqual(2);
  });
});
