import { describe, expect, it } from 'vitest';
import {
  EMERGENCY_CHANNELS,
  FACILITY_RECORDS,
  VACCINATION_CALENDAR_RECORDS,
} from './catalog.js';
import {
  maskReferenceCode,
  redactSensitiveText,
  safeExternalUrl,
  sanitizeCsvCell,
  scanSensitiveInput,
  validateOfficialSourceUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  validateEmergencyChannel,
  validateFacilityRecord,
  validateIssueReportInput,
  validateReferenceTrackerInput,
  validateVaccinationRecord,
} from './schema.js';

describe('schema validation for seeded catalog (#6450)', () => {
  it('accepts every seeded facility record with valid official .gov.in/.nic.in URLs and dates', () => {
    expect(FACILITY_RECORDS.length).toBeGreaterThanOrEqual(8);
    for (const record of FACILITY_RECORDS) {
      const result = validateFacilityRecord(record);
      expect(result.errors, `facility ${record.id}`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('accepts every seeded vaccination calendar record', () => {
    expect(VACCINATION_CALENDAR_RECORDS.length).toBeGreaterThanOrEqual(6);
    for (const record of VACCINATION_CALENDAR_RECORDS) {
      const result = validateVaccinationRecord(record);
      expect(result.errors, `vaccination ${record.id}`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('accepts every seeded emergency channel and notice record', () => {
    expect(EMERGENCY_CHANNELS.length).toBeGreaterThanOrEqual(4);
    for (const record of EMERGENCY_CHANNELS) {
      const result = validateEmergencyChannel(record);
      expect(result.errors, `emergency ${record.id}`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('rejects calendar rollover dates and invalid formats', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects facility records with non-official URLs, reversed dates, or bad cadence', () => {
    const result = validateFacilityRecord({
      ...FACILITY_RECORDS[0],
      sourceUrl: 'https://dahd.gov.in.evil.example/fake',
      publishedDate: '2026-12-29',
      lastVerifiedDate: '2026-12-01',
      reviewCadenceDays: 0,
      speciesSupported: ['dragon'],
      services: ['unknown_service'],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('sourceUrl'))).toBe(true);
    expect(result.errors.some((e) => e.includes('precede'))).toBe(true);
    expect(result.errors.some((e) => e.includes('reviewCadenceDays'))).toBe(true);
    expect(result.errors.some((e) => e.includes('species'))).toBe(true);
    expect(result.errors.some((e) => e.includes('service'))).toBe(true);
  });

  it('validates issue report and masked reference tracker form inputs', () => {
    const badReport = validateIssueReportInput({
      targetId: '',
      issueCategory: 'wrong_hours',
      accessibilityBarrier: 'none',
      observedDate: '2026-02-30',
      summary: 'too short',
    });
    expect(badReport.valid).toBe(false);
    expect(badReport.fieldErrors.targetId).toBeTruthy();
    expect(badReport.fieldErrors.observedDate).toBeTruthy();
    expect(badReport.fieldErrors.summary).toBeTruthy();

    const goodReport = validateIssueReportInput({
      targetId: 'fac-delhi-tis-hazari-hospital',
      issueCategory: 'digital_accessibility',
      accessibilityBarrier: 'scanned_pdf_untagged',
      observedDate: '2026-12-29',
      summary: 'Schedule PDF is an untagged scan and cannot be read by a screen reader.',
    });
    expect(goodReport.valid).toBe(true);

    const badRef = validateReferenceTrackerInput({
      referenceCode: '1',
      officeName: 'x',
      recordedDate: 'invalid',
    });
    expect(badRef.valid).toBe(false);
    expect(Object.keys(badRef.fieldErrors)).toHaveLength(3);
  });
});

describe('privacy, URL security, and CSV formula guards (#6450)', () => {
  it('enforces HTTPS official .gov.in and .nic.in domains and blocks unsafe schemes', () => {
    expect(validateOfficialSourceUrl('https://dahd.gov.in/').isOfficialDomain).toBe(true);
    expect(validateOfficialSourceUrl('https://mysore.nic.in/page').isOfficialDomain).toBe(true);
    expect(validateOfficialSourceUrl('http://dahd.gov.in/').valid).toBe(false);
    expect(validateOfficialSourceUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialSourceUrl('https://dahd.gov.in.evil.example/').isOfficialDomain).toBe(
      false,
    );
    expect(safeExternalUrl('javascript:alert(1)')).toBe('');
    expect(safeExternalUrl('https://dahd.gov.in/')).toBe('https://dahd.gov.in/');
  });

  it('detects and deterministically redacts synthetic PII, IDs, financial data, and credentials', () => {
    const syntheticInput =
      'Call 9876543210 or mail user@example.test, Aadhaar 1234 5678 9012, PAN ABCDE1234F, otp: 999999, UPI testuser@okaxis';
    const scan = scanSensitiveInput(syntheticInput);
    expect(scan.detected).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['phone', 'email', 'aadhaar', 'pan', 'credential', 'upi']),
    );

    const redacted = redactSensitiveText(syntheticInput);
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(6);
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('user@example.test');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('999999');
    expect(redacted.text).not.toContain('testuser@okaxis');
    expect(redacted.text).toContain('[REDACTED-PAN]');
    expect(redacted.text).toContain('[REDACTED-CREDENTIAL]');
    expect(redacted.text).toContain('[REDACTED-UPI]');
  });

  it('masks reference codes without keeping full middle values', () => {
    expect(maskReferenceCode('').masked).toBe('REF-UNSPECIFIED');
    expect(maskReferenceCode('AHD/CAMP/2026-4821').masked).toBe('AHD/***/***821');
    expect(maskReferenceCode('REF20264821').masked).toBe('***4821');
    expect(maskReferenceCode('AB').masked).toBe('A***');
    expect(maskReferenceCode('9876543210').masked).toBe('XXXXXX3210');
  });

  it('neutralizes spreadsheet formula prefixes in CSV cells', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('  +SUM(A1:A2)')).toBe('"\'  +SUM(A1:A2)"');
    expect(sanitizeCsvCell('-100')).toBe('"\'-100"');
    expect(sanitizeCsvCell('@HYPERLINK("x")')).toBe('"\'@HYPERLINK(""x"")"');
    expect(sanitizeCsvCell('Normal text')).toBe('"Normal text"');
  });
});
