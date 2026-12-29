import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SAMPLE_SCENARIOS } from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactRegistrationNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizePrepEntryForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateEstimateInput,
  validateOfficialSource,
  validatePrepEntry,
} from './schema.js';

describe('schema validation (#6454)', () => {
  it('validates ISO calendar dates strictly including leap years', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('validates every catalog official source record', () => {
    for (const source of OFFICIAL_SOURCES) {
      const res = validateOfficialSource(source);
      expect(res.valid, `${source.id}: ${res.errors.join('; ')}`).toBe(true);
    }
  });

  it('rejects insecure URLs, invalid calculator values, and incomplete prep entries', () => {
    expect(
      validateOfficialSource({
        id: 'bad',
        title: 'Bad',
        authority: 'Test',
        tier: 'state_igr',
        sourceUrl: 'http://insecure.gov.in',
      }).valid
    ).toBe(false);

    expect(
      validateEstimateInput({
        stateId: 'maharashtra',
        localityTier: 'municipal_corporation',
        deedType: 'sale_deed',
        buyerProfile: 'standard_individual',
        declaredConsideration: 0,
        guidelineValue: -100,
      }).valid
    ).toBe(false);

    expect(
      validatePrepEntry({
        shortLabel: 'ab',
        sroJurisdictionHint: 'x',
        stateId: '',
        deedType: 'unknown',
        stage: 'invalid',
        executionDate: '2026-02-30',
        noPersonalDataConfirmed: false,
      }).valid
    ).toBe(false);

    expect(
      validateCorrectionDraft({
        issueType: 'broken_official_link',
        note: 'short',
        officialUrl: 'javascript:alert(1)',
      }).valid
    ).toBe(false);
  });
});

describe('privacy, redaction, and sample-data safety (#6454)', () => {
  it('redacts personal identifiers, e-Stamp IDs, SRO/challan refs, parcel numbers, and HTML', () => {
    const raw =
      'Call 9876543210 email buyer@example.org Aadhaar 1234 5678 9012 PAN ABCDE1234F e-Stamp IN-DL12345678901234U Ref GRN-MH-99887766 Flat 402 Survey No 118/2 IFSC SBIN0001234 UPI pay@oksbi OTP: 554433 GPS 19.0760, 72.8777 <script>alert(1)</script>';
    const cleaned = redactRegistrationNote(raw, { max: 1200 });

    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('buyer@example.org');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('IN-DL12345678901234U');
    expect(cleaned).not.toContain('GRN-MH-99887766');
    expect(cleaned).not.toContain('Flat 402');
    expect(cleaned).not.toContain('Survey No 118/2');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('pay@oksbi');
    expect(cleaned).not.toContain('554433');
    expect(cleaned).not.toContain('19.0760, 72.8777');
    expect(cleaned).not.toContain('<script>');
    expect(detectSensitivePatterns(raw).length).toBeGreaterThanOrEqual(5);
  });

  it('contains zero personal identifiers in synthetic SAMPLE_SCENARIOS', () => {
    for (const sc of SAMPLE_SCENARIOS) {
      const combined = `${sc.label} ${sc.description} ${sc.shortLabel} ${sc.sroJurisdictionHint}`;
      expect(detectSensitivePatterns(combined), `${sc.id} triggered PII detector`).toEqual([]);
    }
  });

  it('enforces HTTPS-only URLs and strips query strings for sharing', () => {
    expect(safeHttpsUrl('https://igrmaharashtra.gov.in/')).toBe('https://igrmaharashtra.gov.in/');
    expect(safeHttpsUrl('http://igrmaharashtra.gov.in/')).toBe('');
    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeShareableHttpsUrl('https://ngdrs.gov.in/home?token=abc#sec')).toBe(
      'https://ngdrs.gov.in/home'
    );
  });

  it('neutralizes CSV formula injection payloads and enforces local draft dataKind', () => {
    expect(escapeCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
    expect(escapeCsvCell('+SUM(A1)')).toBe('"\'+SUM(A1)"');
    expect(escapeCsvCell('@CMD')).toBe('"\'@CMD"');
    expect(escapeCsvCell('Clean SRO Label')).toBe('"Clean SRO Label"');

    const stored = sanitizePrepEntryForStorage({
      id: 'id-1',
      shortLabel: 'Slot Check',
      sroJurisdictionHint: 'Sample SRO',
      notes: 'PAN ABCDE1234F',
      dataKind: 'official_sro_booking',
    });
    expect(stored.dataKind).toBe('local_prep_draft_unverified');
    expect(stored.notes).not.toContain('ABCDE1234F');
  });
});
