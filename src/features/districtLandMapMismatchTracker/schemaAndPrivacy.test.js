import { describe, expect, it } from 'vitest';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  maskLandReference,
  redactLandTrackerNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeCaseRecordForStorage,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAreaComparisonInput,
  validateChronologyMilestone,
  validateOfficialSource,
  validateSurveyCaseInput,
} from './schema.js';

describe('schema validation (#6453)', () => {
  it('validates strict calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
  });

  it('validates area comparison inputs and rejects empty or non-positive values', () => {
    expect(
      validateAreaComparisonInput({
        unit: 'hectares',
        textualArea: '1.25',
        mapArea: '1.10',
        observedFieldArea: '',
      }).valid
    ).toBe(true);

    expect(
      validateAreaComparisonInput({
        unit: 'hectares',
        textualArea: '1.25',
        mapArea: '',
        observedFieldArea: '',
      }).valid
    ).toBe(false);

    expect(
      validateAreaComparisonInput({
        unit: 'hectares',
        textualArea: '-2',
        mapArea: '1.10',
      }).valid
    ).toBe(false);
  });

  it('validates survey case inputs including date ordering and privacy confirmation', () => {
    const baseValid = {
      shortLabel: 'Sample Village Map Variance',
      stateId: 'maharashtra',
      localityTier: 'rural_revenue_village',
      departmentTrack: 'survey_settlement',
      discrepancyType: 'area_mismatch_ror_vs_map',
      surveyStage: 'intake_certified_copies',
      districtAreaHint: 'Sample Tehsil A',
      appliedDate: '2026-12-01',
      nextActionDate: '2026-12-28',
      noPersonalDataConfirmed: true,
    };
    expect(validateSurveyCaseInput(baseValid).valid).toBe(true);

    expect(
      validateSurveyCaseInput({ ...baseValid, noPersonalDataConfirmed: false }).valid
    ).toBe(false);
    expect(
      validateSurveyCaseInput({ ...baseValid, appliedDate: '2026-02-30' }).valid
    ).toBe(false);
    expect(
      validateSurveyCaseInput({
        ...baseValid,
        appliedDate: '2026-12-20',
        nextActionDate: '2026-12-10',
      }).valid
    ).toBe(false);
  });

  it('validates chronology milestones and official source definitions', () => {
    expect(
      validateChronologyMilestone({
        date: '2026-12-15',
        category: 'survey_filing',
        summary: 'Submitted regular demarcation request at counter.',
      }).valid
    ).toBe(true);

    expect(
      validateChronologyMilestone({
        date: '2026-02-30',
        category: 'survey_filing',
        summary: 'Invalid calendar date.',
      }).valid
    ).toBe(false);

    expect(
      validateOfficialSource({
        id: 'src-test',
        title: 'DoLR',
        authority: 'Ministry of Rural Development',
        jurisdiction: 'India',
        tier: 'national_portal',
        sourceUrl: 'http://insecure.example.gov.in/',
      }).valid
    ).toBe(false);
  });
});

describe('privacy redaction, URL safety & CSV protection (#6453)', () => {
  it('redacts Aadhaar, PAN, phone, GPS, ULPIN, OTP, IFSC, and labeled land refs', () => {
    const raw =
      'Call 9876543210, Aadhaar 1234-5678-9012, ULPIN MH271004567890, Survey No. 142/2A, OTP: 448912, GPS 18.5204, 73.8567, IFSC SBIN0001234';
    const cleaned = redactLandTrackerNote(raw);
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('1234-5678-9012');
    expect(cleaned).not.toContain('MH271004567890');
    expect(cleaned).not.toContain('142/2A');
    expect(cleaned).not.toContain('448912');
    expect(cleaned).not.toContain('18.5204');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).toContain('[REDACTED_PHONE]');
    expect(cleaned).toContain('[REDACTED_AADHAAR]');
    expect(cleaned).toContain('[REDACTED_ULPIN]');
    expect(cleaned).toContain('[REDACTED_LAND_REF]');

    const detected = detectSensitivePatterns(raw);
    expect(detected.length).toBeGreaterThanOrEqual(4);
  });

  it('masks standalone parcel/inward references and enforces HTTPS-only shareable URLs', () => {
    expect(maskLandReference('Survey-142/2A')).toBe('[MASKED_REF:***2A]');
    expect(maskLandReference('[MASKED_REF:***2A]')).toBe('[MASKED_REF:***2A]');
    expect(maskLandReference('')).toBe('Not recorded');

    expect(safeHttpsUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpsUrl('http://bhulekh.gov.in/')).toBe('');
    expect(safeHttpsUrl('https://dolr.gov.in/path?token=secret#frag')).toBe(
      'https://dolr.gov.in/path?token=secret#frag'
    );
    expect(safeShareableHttpsUrl('https://dolr.gov.in/path?token=secret#frag')).toBe(
      'https://dolr.gov.in/path'
    );
  });

  it('neutralizes CSV formula injection and sanitizes stored case drafts', () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(escapeCsvCell('-SUM(A1:A2)')).toBe('"\'-SUM(A1:A2)"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');

    const sanitized = sanitizeCaseRecordForStorage({
      id: 'c1',
      shortLabel: '<b>Map</b> mismatch Survey No. 88/1',
      referenceInput: 'MOJNI-2026-8812',
      notes: 'Contact 9876543210 for <script>alert(1)</script> copy',
      noPersonalDataConfirmed: true,
    });
    expect(sanitized.shortLabel).not.toContain('<b>');
    expect(sanitized.shortLabel).toContain('[REDACTED_LAND_REF]');
    expect(sanitized.maskedReference).toBe('[MASKED_REF:***12]');
    expect(sanitized.notes).not.toContain('9876543210');
    expect(sanitized.notes).not.toContain('<script>');
    expect(sanitized.recordOrigin).toBe('local_unverified_draft');
  });
});
