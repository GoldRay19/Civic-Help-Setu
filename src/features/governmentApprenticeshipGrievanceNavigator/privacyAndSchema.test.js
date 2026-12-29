import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveInput,
  escapeCsvCell,
  redactFreeText,
  sanitizeExportUrl,
  sanitizePayload,
} from './privacy.js';
import {
  daysBetweenIsoDates,
  isValidIsoDate,
  validateAdminOverrideInput,
  validateFollowUpEntry,
  validateGapReportInput,
  validateOfficialHttpsUrl,
  validateSourceRecord,
  validateStipendCheckInput,
} from './schema.js';

describe('schema validation', () => {
  it('validates all catalog OFFICIAL_SOURCES strictly', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.valid, `${source.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects impossible calendar dates and accepts real leap dates', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(daysBetweenIsoDates('2026-04-10', '2026-12-29')).toBeGreaterThan(180);
  });

  it('enforces HTTPS allowlisted official hosts and rejects unsafe schemes/hosts', () => {
    expect(validateOfficialHttpsUrl('https://www.apprenticeshipindia.gov.in/').valid).toBe(true);
    expect(validateOfficialHttpsUrl('https://nats.education.gov.in/').valid).toBe(true);
    expect(validateOfficialHttpsUrl('http://dgt.gov.in/').valid).toBe(false);
    expect(validateOfficialHttpsUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialHttpsUrl('https://example.com/fake').valid).toBe(false);
    expect(validateOfficialHttpsUrl('https://user:pass@dgt.gov.in/').valid).toBe(false);
    expect(validateOfficialHttpsUrl(null, { allowNull: true }).valid).toBe(true);
    expect(validateOfficialHttpsUrl(null, { allowNull: false }).valid).toBe(false);
  });

  it('validates stipend, follow-up, gap report, and admin override edge cases', () => {
    expect(validateStipendCheckInput({ monthlyPaidInr: '' }).valid).toBe(false);
    expect(validateStipendCheckInput({ monthlyPaidInr: -100 }).valid).toBe(false);
    expect(validateStipendCheckInput({ monthlyPaidInr: 999999 }).valid).toBe(false);
    expect(validateStipendCheckInput({ monthlyPaidInr: 7000, sanctionedLeaveDeducted: 40 }).valid).toBe(false);
    expect(validateStipendCheckInput({ monthlyPaidInr: 8200, sanctionedLeaveDeducted: 2 }).valid).toBe(true);

    expect(
      validateGapReportInput({
        reportType: 'broken_or_moved_url',
        scopeLabel: 'MH',
        summary: 'Too short',
      }).valid
    ).toBe(false);

    expect(
      validateFollowUpEntry({
        actionDate: '2026-02-31',
        channel: 'RDSDE',
        status: 'planned',
        note: 'Valid length note',
      }).valid
    ).toBe(false);

    expect(
      validateAdminOverrideInput({
        sourceId: 'src_naps',
        authority: 'DGT',
        jurisdiction: 'India',
        ruleVersion: 'v2',
        freshnessState: 'verified',
        sourceUrl: 'https://evil.example.org/',
        lastVerifiedDate: '2026-12-29',
        notes: 'Bad URL test',
        actorLabel: 'Reviewer',
      }).valid
    ).toBe(false);
  });
});

describe('privacy & sanitization', () => {
  it('detects and redacts Aadhaar, PAN, phone, email, IFSC, UPI, OTP, and portal refs', () => {
    const sample =
      'Call 9876543210 or mail trainee@example.com; Aadhaar 1234 5678 9012; PAN ABCDE1234F; IFSC SBIN0001234; UPI demo@oksbi; OTP: 482910; NAPS-2026-9988';
    const categories = detectSensitiveInput(sample);
    expect(categories.length).toBeGreaterThanOrEqual(6);

    const redacted = redactFreeText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('trainee@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('demo@oksbi');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('NAPS-2026-9988');
  });

  it('strips HTML tags and disallowed credential/upload keys recursively', () => {
    const sanitized = sanitizePayload({
      note: '<script>alert(1)</script>Safe summary',
      aadhaar: '123456789012',
      fileUpload: 'binary-bytes',
      otp: '999999',
      nested: { password: 'secret', ok: 'yes' },
    });
    expect(sanitized.note).toBe('Safe summary');
    expect(sanitized.aadhaar).toBeUndefined();
    expect(sanitized.fileUpload).toBeUndefined();
    expect(sanitized.otp).toBeUndefined();
    expect(sanitized.nested.password).toBeUndefined();
    expect(sanitized.nested.ok).toBe('yes');
  });

  it('strips query strings from exported URLs and neutralizes CSV formulas (CWE-1236)', () => {
    expect(sanitizeExportUrl('https://www.apprenticeshipindia.gov.in/home?token=abc#frag')).toBe(
      'https://www.apprenticeshipindia.gov.in/home'
    );
    expect(sanitizeExportUrl('http://www.apprenticeshipindia.gov.in/')).toBe('');
    expect(escapeCsvCell('=cmd|"/c calc"!A0')).toBe('"\'=cmd|""/c calc""!A0"');
    expect(escapeCsvCell('  +SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('@RISK')).toBe('"\'@RISK"');
  });
});
