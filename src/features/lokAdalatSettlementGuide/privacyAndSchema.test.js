import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitiveData,
  redactDraftObject,
  redactGuideText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateSourceRecord,
} from './schema.js';

describe('lokAdalatSettlementGuide privacy & schema', () => {
  it('validates every catalog source record strictly against schema', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.errors, `Source ${source.id} failed schema check`).toEqual([]);
      expect(check.valid).toBe(true);
    }
  });

  it('accepts only official HTTPS .gov.in and .nic.in URLs', () => {
    expect(isOfficialHttpsUrl('https://nalsa.gov.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://kslsa.kar.nic.in/')).toBe(true);
    expect(isOfficialHttpsUrl('https://services.ecourts.gov.in/ecourtindia_v6/')).toBe(true);

    expect(isOfficialHttpsUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://nalsa.gov.in.evil.example/')).toBe(false);
    expect(isOfficialHttpsUrl('https://example.com/')).toBe(false);
  });

  it('validates ISO calendar dates accurately', () => {
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('28-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('redacts Aadhaar, PAN, phone, email, OTP, bank account, IFSC, UPI, CNR, cheque/case ref, and names', () => {
    const sample = [
      'Aadhaar 2345 6789 0123',
      'PAN ABCDE1234F',
      'Phone +91 9876543210',
      'Email citizen@example.org',
      'OTP: 482910',
      'Account No: 123456789012',
      'IFSC SBIN0001234',
      'UPI user@okaxis',
      'CNR MHPU010012342026',
      'Cheque No: 554433',
      'Award No: LA/2026/99',
      'Petitioner: Sunita Verma',
    ].join('; ');

    const redacted = redactGuideText(sample);
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.org');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('user@okaxis');
    expect(redacted).not.toContain('MHPU010012342026');
    expect(redacted).not.toContain('554433');
    expect(redacted).not.toContain('LA/2026/99');
    expect(redacted).not.toContain('Sunita Verma');

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitive).toBe(true);
    expect(detected.categories).toContain('aadhaar');
    expect(detected.categories).toContain('pan');
    expect(detected.categories).toContain('phone');
    expect(detected.categories).toContain('email');
    expect(detected.categories).toContain('otp_or_pin');
    expect(detected.categories).toContain('bank_account');
    expect(detected.categories).toContain('ifsc');
    expect(detected.categories).toContain('upi');
    expect(detected.categories).toContain('cnr_number');
    expect(detected.categories).toContain('case_or_award_ref');
    expect(detected.categories).toContain('personal_name');
  });

  it('strips disallowed upload keys and redacts draft objects safely', () => {
    const { cleaned, strippedKeys } = stripDisallowedUploadKeys({
      notes: 'safe note',
      file: 'secret.pdf',
      awardPdf: 'data:application/pdf;base64,AAA',
      chequeScan: 'img',
    });
    expect(cleaned).toEqual({ notes: 'safe note' });
    expect(strippedKeys).toEqual(['file', 'awardPdf', 'chequeScan']);

    const res = redactDraftObject({
      notes: '<b>Check copy</b> phone 9876543210',
      attachments: ['bad'],
    });
    expect(res.draft.attachments).toBeUndefined();
    expect(res.draft.notes).not.toContain('9876543210');
    expect(res.draft.notes).not.toContain('<b>');
    expect(res.redactedFields).toContain('attachments');
    expect(res.redactedFields).toContain('notes');
  });

  it('rejects non-official URLs and short/sensitive summaries in correction reports', () => {
    const badUrl = validateCorrectionReport({
      issueType: 'outdated_url',
      geography: 'Karnataka',
      sourceUrl: 'https://unofficial-blog.example/lok-adalat',
      summary: 'The link on the district page redirects to an old archive notice.',
    });
    expect(badUrl.valid).toBe(false);
    expect(badUrl.errors.some((e) => e.includes('.gov.in'))).toBe(true);

    const shortSummary = validateCorrectionReport({
      issueType: 'rule_version',
      geography: 'Kerala',
      summary: 'Too short',
    });
    expect(shortSummary.valid).toBe(false);
  });
});
