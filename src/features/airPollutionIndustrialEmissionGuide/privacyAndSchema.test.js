import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactCivicNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeFollowUpForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateFollowUpEntry,
  validateMonitoringCheckInput,
  validateOfficialSource,
} from './schema.js';

describe('schema validation', () => {
  it('validates ISO calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('validates every catalog official source entry', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateOfficialSource(source);
      expect(result.valid, `${source.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects non-HTTPS URLs and invalid monitoring inputs', () => {
    expect(
      validateOfficialSource({
        id: 'bad',
        title: 'Bad Source',
        authority: 'Test',
        tier: 'national',
        sourceUrl: 'http://insecure.example.com',
      }).valid
    ).toBe(false);

    expect(
      validateMonitoringCheckInput({
        sourceType: 'invalid_source',
        qualityState: 'bad_state',
        readingValue: -5,
        sampleDate: '2026-99-99',
      }).valid
    ).toBe(false);

    expect(
      validateMonitoringCheckInput({
        sourceType: 'caaqms',
        qualityState: 'valid_calibrated',
        readingValue: 999999,
      }).valid
    ).toBe(false);
  });

  it('rejects incomplete follow-up entries and missing safety confirmation', () => {
    const res = validateFollowUpEntry({
      shortLabel: 'ab',
      areaHint: 'x',
      emissionCategory: 'unknown',
      stateId: '',
      stage: 'bad_stage',
      safePublicVantage: false,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('rejects invalid correction drafts and non-HTTPS URLs', () => {
    const res = validateCorrectionDraft({
      issueType: 'broken_official_link',
      note: 'short',
      officialUrl: 'javascript:alert(1)',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBe(2);
  });
});

describe('privacy & sanitization helpers', () => {
  it('redacts sensitive personal data, references, HTML, and credentials', () => {
    const raw =
      'Email test@example.org phone 9876543210 Aadhaar 1234 5678 9012 PAN ABCDE1234F OTP: 482910 Plate MH 12 AB 1234 Flat 402 IFSC SBIN0001234 UPI user@oksbi Ref MPCB-2026-9911 GPS 18.5204, 73.8567 <script>alert(1)</script>';
    const cleaned = redactCivicNote(raw, { max: 1000 });
    expect(cleaned).not.toContain('test@example.org');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('482910');
    expect(cleaned).not.toContain('MH 12 AB 1234');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('user@oksbi');
    expect(cleaned).not.toContain('MPCB-2026-9911');
    expect(cleaned).not.toContain('18.5204, 73.8567');
    expect(cleaned).not.toContain('<script>');
    expect(detectSensitivePatterns(raw).length).toBeGreaterThan(3);
  });

  it('allows only HTTPS URLs and strips query strings for sharing', () => {
    expect(safeHttpsUrl('https://cpcb.gov.in/air-quality-standard/')).toBe(
      'https://cpcb.gov.in/air-quality-standard/'
    );
    expect(safeHttpsUrl('http://cpcb.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('data:text/html,hi')).toBe('');
    expect(safeShareableHttpsUrl('https://cpcb.gov.in/page?token=secret#frag')).toBe(
      'https://cpcb.gov.in/page'
    );
  });

  it('prevents CSV formula injection', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell('Normal text')).toBe('"Normal text"');
  });

  it('marks stored follow-up entries as local_draft_unverified', () => {
    const clean = sanitizeFollowUpForStorage({
      id: 'x1',
      shortLabel: 'Smoke near gate',
      areaHint: 'Plot 12B zone',
      publicObservationNotes: 'Call 9876543210',
      dataKind: 'verified_government',
    });
    expect(clean.dataKind).toBe('local_draft_unverified');
    expect(clean.publicObservationNotes).not.toContain('9876543210');
  });
});
