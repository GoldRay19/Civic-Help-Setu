import { describe, expect, it } from 'vitest';
import {
  convertSoilUnit,
  getAgronomicSafetyNotice,
  getLabVerificationStatus,
  getMissingUnitWarning,
  getSoilParameter,
  getSoilPrivacyNotice,
  parseOcrSoilRows,
  REPORT_QUALITY_CHECKLIST,
  SOIL_OFFICIAL_SOURCES,
  SOIL_PARAMETERS,
  validateReportVersion,
  validateSoilReport,
  validateSoilValue,
} from './soilReportExplainerService';

const validReport = (overrides = {}) => ({
  labName: 'District Soil Testing Laboratory',
  reportDate: '2026-12-20',
  reportVersion: 'Original',
  labSourceUrl: 'https://soilhealth.dac.gov.in/labs',
  labAuthorizationRef: 'PUBLIC-LAB-REF-001',
  ...overrides,
});

const validValue = (overrides = {}) => ({
  parameterId: 'N',
  value: '180',
  unit: 'kg/ha',
  method: 'As printed by laboratory',
  recommendation: 'Verbatim laboratory recommendation',
  ...overrides,
});

describe('official Soil Health Card sources and parameter coverage', () => {
  it('links the Soil Health Card portal, official FAQ and Ministry sources', () => {
    const urls = SOIL_OFFICIAL_SOURCES.map((source) => source.url);
    expect(urls).toContain('https://soilhealth.dac.gov.in/');
    expect(urls.some((url) => url.includes('FAQ_Final_English.pdf'))).toBe(true);
    expect(urls.some((url) => url.includes('pib.gov.in'))).toBe(true);
    expect(SOIL_OFFICIAL_SOURCES.every((source) => source.checkedAt === '2026-12-28')).toBe(true);
  });

  it('covers all 12 Soil Health Card parameters', () => {
    expect(SOIL_PARAMETERS.map((item) => item.id)).toEqual([
      'N', 'P', 'K', 'S', 'Zn', 'Fe', 'Cu', 'Mn', 'B', 'pH', 'EC', 'OC',
    ]);
    expect(getSoilParameter('pH').group).toBe('soil-property');
    expect(getSoilParameter('N').group).toBe('macronutrient');
    expect(getSoilParameter('Zn').group).toBe('micronutrient');
    expect(getSoilParameter('unknown')).toBeNull();
  });

  it('includes a laboratory quality and completeness checklist', () => {
    expect(REPORT_QUALITY_CHECKLIST.join(' ')).toContain('missing unit');
    expect(REPORT_QUALITY_CHECKLIST.join(' ')).toContain('report version');
    expect(REPORT_QUALITY_CHECKLIST.join(' ')).toContain('laboratory');
  });
});

describe('laboratory report metadata and provenance', () => {
  it('accepts report metadata and marks lab authorization as source-linked, not certified', () => {
    const result = validateSoilReport(validReport());
    expect(result.ok).toBe(true);
    expect(result.report.provenance).toContain('not independently certified');
    expect(getLabVerificationStatus(result.report).status).toBe('source-linked');
    expect(getLabVerificationStatus(result.report).label).toContain('independently confirm');
  });

  it('flags missing public lab source or authorization reference', () => {
    const result = validateSoilReport(validReport({ labSourceUrl: '', labAuthorizationRef: '' }));
    expect(result.ok).toBe(true);
    expect(getLabVerificationStatus(result.report).status).toBe('unknown');
  });

  it('rejects invalid report dates and insecure lab source URLs', () => {
    const result = validateSoilReport(validReport({
      reportDate: '2026-02-31',
      labSourceUrl: 'http://example.com',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('valid report date');
    expect(result.errors.join(' ')).toContain('HTTPS');
  });
});

describe('soil value preservation and missing units', () => {
  it('preserves the exact numeric value, unit, method and recommendation', () => {
    const result = validateSoilValue(validValue());
    expect(result.ok).toBe(true);
    expect(result.value.value).toBe(180);
    expect(result.value.unit).toBe('kg/ha');
    expect(result.value.method).toContain('laboratory');
    expect(result.value.recommendation).toBe('Verbatim laboratory recommendation');
  });

  it('highlights missing values and missing units instead of guessing', () => {
    expect(getMissingUnitWarning('', '').status).toBe('missing-value');
    expect(getMissingUnitWarning('120', '').status).toBe('missing-unit');
    expect(validateSoilValue(validValue({ unit: '' })).ok).toBe(false);
  });

  it('allows a missing report value to remain explicitly missing', () => {
    const result = validateSoilValue(validValue({ value: '', unit: '' }));
    expect(result.ok).toBe(true);
    expect(result.value.value).toBeNull();
    expect(result.value.quality.status).toBe('missing-value');
  });

  it('treats pH as unitless and rejects pH as a unit for nutrients', () => {
    const ph = validateSoilValue(validValue({ parameterId: 'pH', value: '6.8', unit: 'pH' }));
    expect(ph.ok).toBe(true);
    expect(ph.value.quality.label).toContain('unitless');
    expect(validateSoilValue(validValue({ parameterId: 'N', value: '180', unit: 'pH' })).ok).toBe(false);
  });

  it('rejects non-numeric values and invalid parameter codes', () => {
    expect(validateSoilValue(validValue({ value: 'high' })).ok).toBe(false);
    expect(validateSoilValue(validValue({ parameterId: 'XYZ' })).ok).toBe(false);
  });
});

describe('unit conversion safety', () => {
  it('converts concentration units without changing the report record', () => {
    expect(convertSoilUnit(125, 'mg/kg', 'ppm').value).toBe(125);
    expect(convertSoilUnit(2, 'g/kg', 'mg/kg').value).toBe(2000);
    expect(convertSoilUnit(2500, 'mg/kg', 'g/kg').value).toBe(2.5);
  });

  it('converts mass-per-area, conductivity and percentage units', () => {
    expect(convertSoilUnit(2500, 'kg/ha', 't/ha').value).toBe(2.5);
    expect(convertSoilUnit(2, 't/ha', 'kg/ha').value).toBe(2000);
    expect(convertSoilUnit(1.2, 'dS/m', 'mS/cm').value).toBe(1.2);
    expect(convertSoilUnit(2.5, '%', 'g/kg').value).toBe(25);
  });

  it('rejects incompatible dimensions, unsupported pH conversion and invalid values', () => {
    expect(convertSoilUnit(5, 'kg/ha', 'mg/kg').ok).toBe(false);
    expect(convertSoilUnit(7, 'pH', 'ppm').ok).toBe(false);
    expect(convertSoilUnit('abc', 'mg/kg', 'ppm').ok).toBe(false);
  });
});

describe('report versions and OCR correction', () => {
  it('tracks report versions without overwriting the original report', () => {
    const result = validateReportVersion({ version: 'Corrected v2', date: '2026-12-25', reason: 'Lab corrected the EC value after rechecking the worksheet.' });
    expect(result.ok).toBe(true);
    expect(result.versionRecord.status).toBe('user-entered-version-history');
    expect(validateReportVersion({ version: '', date: '2026-02-31', reason: 'Short' }).ok).toBe(false);
  });

  it('parses simple OCR table rows but flags every row for manual review', () => {
    const result = parseOcrSoilRows('N,180,kg/ha,Use laboratory recommendation\npH,6.8,pH,');
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].needsReview).toBe(true);
    expect(result.rows[0].reviewNote).toContain('original report');
  });

  it('warns on incomplete OCR rows and unknown parameter labels', () => {
    const result = parseOcrSoilRows('N,180\nXYZ,10,ppm\nK,250,kg/ha');
    expect(result.rows).toHaveLength(1);
    expect(result.warnings).toHaveLength(2);
  });

  it('states that the tool does not prescribe fertilizer dosage or expose farm identity', () => {
    expect(getAgronomicSafetyNotice()).toContain('does not calculate fertilizer doses');
    expect(getSoilPrivacyNotice()).toContain('farmer names');
  });
});
