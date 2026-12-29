import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  detectSensitiveData,
  redactPdsNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeFollowUpForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionReport,
  validateEntitlementCheckInput,
  validateFollowUpEntry,
  validateSourceRecord,
} from './schema.js';
import { OFFICIAL_SOURCES } from './catalog.js';

describe('schema validators', () => {
  it('validates strict calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('validates every catalog official source record cleanly', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      const res = validateSourceRecord(src);
      expect(res.valid, `${src.id}: ${res.errors.join(', ')}`).toBe(true);
    });
  });

  it('rejects malformed source records and non-HTTPS URLs', () => {
    const res = validateSourceRecord({
      id: 'bad',
      title: 'Bad',
      issuingAuthority: 'Test',
      jurisdiction: 'Test',
      status: 'verified',
      freshnessTier: 'state_portal',
      url: 'http://insecure.example.com',
      lastVerifiedDate: '2026-02-30',
      publicationDate: null,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('validates entitlement check inputs including bounds', () => {
    expect(validateEntitlementCheckInput({ cardCategory: 'aay', receivedKg: '30' }).valid).toBe(true);
    expect(validateEntitlementCheckInput({ cardCategory: 'phh', memberCount: 0 }).valid).toBe(false);
    expect(validateEntitlementCheckInput({ cardCategory: 'phh', memberCount: 4, receivedKg: -2 }).valid).toBe(false);
    expect(validateEntitlementCheckInput({ cardCategory: 'phh', memberCount: 4, amountChargedInr: 20000 }).valid).toBe(false);
    expect(validateEntitlementCheckInput({ cardCategory: 'bogus' }).valid).toBe(false);
  });

  it('validates follow-up entries and rejects future incident dates', () => {
    expect(
      validateFollowUpEntry(
        {
          shortLabel: 'Dec portability check',
          issueType: 'portability',
          stage: 'draft_prepared',
          incidentDate: '2026-12-20',
          nextActionDate: '2026-12-28',
        },
        '2026-12-30'
      ).valid
    ).toBe(true);

    const invalid = validateFollowUpEntry(
      {
        shortLabel: 'x',
        issueType: 'portability',
        stage: 'draft_prepared',
        incidentDate: '2027-01-05',
        nextActionDate: '2026-12-01',
      },
      '2026-12-30'
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.shortLabel).toBeTruthy();
    expect(invalid.errors.incidentDate).toBeTruthy();
    expect(invalid.errors.nextActionDate).toBeTruthy();
  });

  it('validates zero-PII correction reports', () => {
    expect(
      validateCorrectionReport({
        reason: 'broken_link',
        summary: 'Official link redirected to homepage during verification.',
        officialUrl: 'https://nfsa.gov.in/',
      }).valid
    ).toBe(true);

    const bad = validateCorrectionReport({
      reason: 'unknown_reason',
      summary: 'too short',
      officialUrl: 'javascript:alert(1)',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.reason).toBeTruthy();
    expect(bad.errors.summary).toBeTruthy();
    expect(bad.errors.officialUrl).toBeTruthy();
  });
});

describe('privacy & safe URL utilities', () => {
  it('redacts Aadhaar, phone, email, OTP, ration card, FPS ID, IFSC, UPI, bank acct, and ref IDs', () => {
    const raw =
      'Call 9876543210, mail a@b.com, Aadhaar 1234 5678 9012, OTP: 458912, RC No: MH1234567890, FPS ID: FP998877, SBIN0001234, test@oksbi, a/c no 123456789012, ref DGRO-2026-99123, flat 4B.';
    const clean = redactPdsNote(raw);
    expect(clean).not.toContain('9876543210');
    expect(clean).not.toContain('a@b.com');
    expect(clean).not.toContain('1234 5678 9012');
    expect(clean).not.toContain('458912');
    expect(clean).not.toContain('MH1234567890');
    expect(clean).not.toContain('FP998877');
    expect(clean).not.toContain('SBIN0001234');
    expect(clean).not.toContain('test@oksbi');
    expect(clean).not.toContain('DGRO-2026-99123');
    expect(clean).toContain('[REDACTED_PHONE]');
    expect(clean).toContain('[REDACTED_OTP]');
    expect(clean).toContain('[REDACTED_RATION_CARD]');
    expect(clean).toContain('[REDACTED_FPS_ID]');
    expect(clean).toContain('[REDACTED_IFSC]');
    expect(clean).toContain('[REDACTED_UPI]');
    expect(clean).toContain('[REDACTED_REF]');
  });

  it('detects sensitive patterns so the UI can alert the citizen', () => {
    const findings = detectSensitiveData('OTP 123456 and 1234 5678 9012 and RC No AB12345678');
    expect(findings.length).toBeGreaterThanOrEqual(2);
    expect(detectSensitiveData('Shop board was blank today')).toEqual([]);
  });

  it('strips HTML/scripts and blocks unsafe URL protocols', () => {
    expect(redactPdsNote('<script>alert(1)</script>Safe text')).toBe('Safe text');
    expect(safeHttpsUrl('https://nfsa.gov.in/')).toBe('https://nfsa.gov.in/');
    expect(safeHttpsUrl('http://nfsa.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeShareableHttpsUrl('https://nfsa.gov.in/path?token=secret#frag')).toBe(
      'https://nfsa.gov.in/path'
    );
  });

  it('neutralizes CSV formula injection payloads', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('@cmd')).toBe('"\'@cmd"');
    expect(escapeCsvCell('Normal "text"')).toBe('"Normal ""text"""');
  });

  it('sanitizes follow-up entries before storage', () => {
    const saved = sanitizeFollowUpForStorage({
      id: 'local-1',
      shortLabel: 'Ref DGRO-2026-44556 issue',
      notes: 'Used phone 9876543210 and OTP 112233',
      issueType: 'portability',
      stage: 'draft_prepared',
      incidentDate: '2026-12-20',
      offlineReceiptAvailable: true,
    });
    expect(saved.dataKind).toBe('local_draft_unverified');
    expect(saved.shortLabel).toContain('[REDACTED_REF]');
    expect(saved.notes).toContain('[REDACTED_PHONE]');
    expect(saved.notes).toContain('[REDACTED_OTP]');
  });
});
