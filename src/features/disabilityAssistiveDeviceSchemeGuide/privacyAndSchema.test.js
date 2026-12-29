import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactCivicText,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  isStrictHttpsUrl,
  isValidIsoDate,
  validateFollowUpEntry,
  validateMaintenanceDraft,
  validateSourceRecord,
} from './schema.js';

describe('schema validation', () => {
  it('validates real ISO dates and rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('enforces credential-free HTTPS URLs only', () => {
    expect(isStrictHttpsUrl('https://depwd.gov.in/en/adip/')).toBe(true);
    expect(isStrictHttpsUrl('http://depwd.gov.in/')).toBe(false);
    expect(isStrictHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isStrictHttpsUrl('https://user:pass@depwd.gov.in/')).toBe(false);
    expect(safeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(safeShareableHttpsUrl('https://depwd.gov.in/en/adip/?token=abc#top')).toBe(
      'https://depwd.gov.in/en/adip/'
    );
  });

  it('validates every catalog record against validateSourceRecord', () => {
    for (const source of OFFICIAL_SOURCES) {
      const check = validateSourceRecord(source);
      expect(check.valid, `${source.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects invalid follow-up entries and future dates', () => {
    const res = validateFollowUpEntry(
      {
        shortLabel: 'ab',
        deviceCategory: 'mobility',
        stage: 'repair_or_warranty_enquiry',
        eventDate: '2027-01-01',
        nextFollowUpDate: '2026-02-30',
      },
      '2026-12-29'
    );
    expect(res.valid).toBe(false);
    expect(res.errors.shortLabel).toBeTruthy();
    expect(res.errors.eventDate).toBeTruthy();
    expect(res.errors.nextFollowUpDate).toBeTruthy();
  });

  it('requires HTTPS URL and date when maintenance draft marks status verified', () => {
    const bad = validateMaintenanceDraft({
      targetSourceId: 'src-depwd-adip',
      issueType: 'expired_period',
      jurisdiction: 'India (Central)',
      authority: 'DEPwD',
      proposedStatus: 'verified',
      proposedUrl: 'http://depwd.gov.in/',
      verifiedDate: '',
      summary: 'Updated continuation status after circular check.',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.proposedUrl).toBeTruthy();
    expect(bad.errors.verifiedDate).toBeTruthy();
  });
});

describe('privacy & redaction', () => {
  it('redacts UDID, Aadhaar, phone, email, OTP, IFSC, UPI, account, and reference IDs', () => {
    const raw =
      '<b>Test</b> UDID MH1234567890123456 Aadhaar 1234 5678 9012 phone 9876543210 email a@b.co OTP: 482193 IFSC SBIN0001234 ref ADIP-2026-0091 UPI test@oksbi Account 123456789012';
    const clean = redactCivicText(raw);
    expect(clean).not.toContain('<b>');
    expect(clean).not.toContain('MH1234567890123456');
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('a@b.co');
    expect(clean).not.toContain('482193');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('ADIP-2026-0091');
    expect(clean).not.toContain('test@oksbi');
    expect(clean).toContain('[REDACTED_UDID]');
    expect(clean).toContain('[REDACTED_PHONE]');
  });

  it('detects sensitive identifiers so the UI can show a Privacy Shield warning', () => {
    const findings = detectSensitivePatterns('UDID: DL1234567890123456 phone 9876543210');
    expect(findings.length).toBeGreaterThanOrEqual(2);
  });

  it('escapes dangerous spreadsheet formula prefixes in CSV cells', () => {
    expect(escapeCsvCell('=1+1')).toBe('"\'=1+1"');
    expect(escapeCsvCell('+SUM(A1)')).toBe('"\'+SUM(A1)"');
    expect(escapeCsvCell('-cmd')).toBe('"\'-cmd"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('Safe "quote"')).toBe('"Safe ""quote"""');
  });
});
