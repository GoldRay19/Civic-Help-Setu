import { describe, expect, it } from 'vitest';
import {
  concentrationEquivalent,
  correctReportValue,
  createSoilReport,
  getLabEvidenceState,
  inspectReportValue,
  getSafeReportDisclaimer,
  validateSoilReport,
} from './soilReportExplainerService';

const source = {
  laboratory: 'District Soil Testing Laboratory',
  reportDate: '2026-12-01',
  accreditationUrl: 'https://example.gov.in/lab/accreditation',
  checkedAt: '2026-12-20',
};

describe('soil report field explanation', () => {
  it('flags missing values and missing units rather than guessing', () => {
    expect(inspectReportValue({ fieldId: 'nitrogen', value: null, unit: '' }).status).toBe('missing-value');
    expect(inspectReportValue({ fieldId: 'nitrogen', value: 120, unit: '' }).status).toBe('missing-unit');
    expect(inspectReportValue({ fieldId: 'nitrogen', value: 120, unit: 'kg/ha' }).status).toBe('recorded');
  });

  it('preserves unknown units and does not apply an unsupported conversion', () => {
    expect(inspectReportValue({ fieldId: 'ec', value: 1.2, unit: 'custom units' }).status).toBe('unit-not-listed');
    expect(concentrationEquivalent(1, 'kg/ha', 'ppm').ok).toBe(false);
    expect(concentrationEquivalent(10, 'mg/kg', 'ppm')).toMatchObject({ ok: true, value: 10, unit: 'ppm' });
  });

  it('requires laboratory name and report date and treats accreditation as evidence, not certification', () => {
    expect(validateSoilReport({ reportReference: 'R1', source, values: [] })).toEqual([]);
    expect(getLabEvidenceState({ laboratory: 'Lab', reportDate: '2026-12-01' }).status).toBe('not-linked');
    expect(getLabEvidenceState(source).status).toBe('source-entered');
    expect(getLabEvidenceState({ ...source, checkedAt: '2020-01-01' }).status).toBe('stale');
  });

  it('creates a versioned report transcription with preserved original units', () => {
    const result = createSoilReport({
      reportReference: 'SOIL-001',
      source,
      values: [
        { fieldId: 'ph', value: '6.8', unit: '' },
        { fieldId: 'nitrogen', value: '120', unit: 'kg/ha' },
      ],
    }, 'report-1');
    expect(result.ok).toBe(true);
    expect(result.report.version).toBe(1);
    expect(result.report.values[1]).toMatchObject({ value: 120, unit: 'kg/ha' });
    expect(result.report.values[0].interpretation.status).toBe('missing-unit');
  });

  it('keeps manual OCR/transcription corrections as a new version with audit history', () => {
    const report = createSoilReport({
      reportReference: 'SOIL-002',
      source,
      values: [{ fieldId: 'ph', value: '6.5', unit: '' }],
    }, 'report-2').report;
    const corrected = correctReportValue(report, 'ph', '6.8', '', 'Compared with printed original report.');
    expect(corrected.ok).toBe(true);
    expect(corrected.report.version).toBe(2);
    expect(corrected.report.correctionHistory[0]).toMatchObject({ previousValue: 6.5, nextValue: 6.8 });
    expect(correctReportValue(report, 'ph', 'bad', '', 'typo').ok).toBe(false);
  });

  it('does not produce crop-specific fertilizer dosage advice', () => {
    expect(getSafeReportDisclaimer()).toContain('does not diagnose soil');
    expect(getSafeReportDisclaimer()).toContain('does not generate crop-specific fertilizer dosages');
  });
});
