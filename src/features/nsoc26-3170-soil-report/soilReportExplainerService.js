export const SOIL_REPORT_STORAGE_KEY = 'civic-help-setu.soil-report-workspace.v1';

export const SOIL_REPORT_FIELDS = Object.freeze([
  { id: 'ph', label: 'Soil pH', unitHints: ['pH'], explanation: 'A measure of soil acidity or alkalinity. It is reported as a number and normally has no physical unit.' },
  { id: 'ec', label: 'Electrical conductivity (EC)', unitHints: ['dS/m', 'mS/cm', 'µS/cm'], explanation: 'An indicator of soluble salts in the tested sample. Preserve the laboratory unit and method.' },
  { id: 'organic-carbon', label: 'Organic carbon', unitHints: ['%', 'g/kg'], explanation: 'The laboratory’s reported organic-carbon measure. Methods and reporting units should remain visible.' },
  { id: 'nitrogen', label: 'Available nitrogen', unitHints: ['kg/ha', 'mg/kg'], explanation: 'A laboratory estimate using its stated method; it is not a complete measure of all nitrogen in the soil.' },
  { id: 'phosphorus', label: 'Available phosphorus', unitHints: ['kg/ha', 'mg/kg'], explanation: 'An extractable phosphorus result using the laboratory’s stated method.' },
  { id: 'potassium', label: 'Available potassium', unitHints: ['kg/ha', 'mg/kg'], explanation: 'An extractable potassium result using the laboratory’s stated method.' },
  { id: 'sulphur', label: 'Sulphur', unitHints: ['mg/kg', 'kg/ha'], explanation: 'A reported sulphur result; confirm the extraction method and unit.' },
  { id: 'zinc', label: 'Zinc', unitHints: ['mg/kg'], explanation: 'A micronutrient concentration as reported by the laboratory.' },
  { id: 'iron', label: 'Iron', unitHints: ['mg/kg'], explanation: 'A micronutrient concentration as reported by the laboratory.' },
  { id: 'copper', label: 'Copper', unitHints: ['mg/kg'], explanation: 'A micronutrient concentration as reported by the laboratory.' },
  { id: 'manganese', label: 'Manganese', unitHints: ['mg/kg'], explanation: 'A micronutrient concentration as reported by the laboratory.' },
  { id: 'boron', label: 'Boron', unitHints: ['mg/kg'], explanation: 'A micronutrient concentration as reported by the laboratory.' },
]);

export const RETEST_STEPS = Object.freeze([
  'Keep the original report and note the report number and sample date.',
  'Contact the issuing soil-testing laboratory or the agriculture department named on the report.',
  'Ask for the official retest / sample collection procedure, applicable fee and expected turnaround.',
  'If a value or unit appears incorrect, request a written correction and retain the acknowledgement.',
  'Do not alter the original report; keep corrected versions and their dates separately.',
]);

export function normalizeUnit(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function getFieldDefinition(fieldId) {
  return SOIL_REPORT_FIELDS.find((field) => field.id === fieldId) || null;
}

export function inspectReportValue(input) {
  const definition = getFieldDefinition(input?.fieldId);
  if (!definition) return { status: 'unknown-field', label: 'Unknown field', detail: 'This field is not part of the explainer catalogue.' };
  if (input.value === '' || input.value === null || input.value === undefined) {
    return { status: 'missing-value', label: 'Value missing', detail: 'The report does not provide a value for this field.' };
  }
  const value = Number(input.value);
  if (!Number.isFinite(value)) return { status: 'invalid-value', label: 'Value needs correction', detail: 'The value is not a readable number. Compare it with the original laboratory report.' };
  if (!input.unit?.trim()) return { status: 'missing-unit', label: 'Unit missing', detail: 'Do not infer a unit. Ask the laboratory to confirm the unit and method.' };
  const unitKnown = definition.unitHints.some((unit) => normalizeUnit(unit) === normalizeUnit(input.unit));
  return {
    status: unitKnown ? 'recorded' : 'unit-not-listed',
    label: unitKnown ? 'Value and unit recorded' : 'Unit not in common hints',
    detail: unitKnown ? definition.explanation : 'Preserve the printed unit exactly and ask the laboratory to confirm it. No conversion is applied.',
    field: definition,
  };
}

export function concentrationEquivalent(value, fromUnit, toUnit) {
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  if (!Number.isFinite(Number(value))) return { ok: false, error: 'Enter a numeric concentration value.' };
  const equivalent = new Set(['mg/kg', 'ppm']);
  if (!equivalent.has(from) || !equivalent.has(to)) return { ok: false, error: 'Only mg/kg and ppm mass-concentration labels are supported by this simple equivalence helper.' };
  return { ok: true, value: Number(value), unit: to, note: 'Numerically equivalent for mass fraction notation; keep the laboratory’s original unit and method in the official record.' };
}

export function validateLabSource(source) {
  const errors = [];
  if (!source?.laboratory?.trim()) errors.push('Laboratory name is required.');
  if (!source?.reportDate || !Number.isFinite(Date.parse(source.reportDate))) errors.push('Report date is required.');
  if (source?.accreditationUrl && !/^https:\/\//i.test(source.accreditationUrl)) errors.push('Accreditation / authorization URL must use HTTPS.');
  if (source?.checkedAt && !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source checked date is invalid.');
  return errors;
}

export function getLabEvidenceState(source, now = Date.now()) {
  if (!source?.laboratory || !source?.reportDate) return { status: 'incomplete', label: 'Laboratory details incomplete', detail: 'Enter the laboratory name and report date.' };
  if (!source.accreditationUrl) return { status: 'not-linked', label: 'Accreditation / authorization source not linked', detail: 'No public accreditation or authorization source is attached.' };
  const checked = Date.parse(source.checkedAt || '');
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'unknown', label: 'Source verification date unavailable', detail: 'Check the accreditation / authorization source and record its last-checked date.' };
  if (now - checked > 180 * 86400000) return { status: 'stale', label: 'Lab source needs rechecking', detail: 'The source was last checked more than 180 days ago.' };
  return { status: 'source-entered', label: 'Source details entered', detail: 'This application does not independently certify laboratory accreditation.' };
}

export function validateSoilReport(input) {
  const errors = validateLabSource(input?.source);
  if (!input?.reportReference?.trim() || input.reportReference.length > 100) errors.push('Report reference is required and must be 100 characters or fewer.');
  if (!Array.isArray(input?.values)) errors.push('Report values must be a list.');
  for (const item of input.values || []) {
    if (!getFieldDefinition(item.fieldId)) errors.push('Report contains an unsupported field.');
    if (item.value !== '' && item.value !== null && item.value !== undefined && !Number.isFinite(Number(item.value))) errors.push('A report value is not numeric.');
    if (String(item.unit || '').length > 24) errors.push('A unit label is too long.');
  }
  return [...new Set(errors)];
}

export function createSoilReport(input, id = 'soil-report-' + Date.now()) {
  const errors = validateSoilReport(input);
  if (errors.length) return { ok: false, errors };
  const values = input.values.map((item) => ({
    fieldId: item.fieldId,
    value: item.value === '' || item.value === null ? null : Number(item.value),
    unit: String(item.unit || '').trim(),
    interpretation: inspectReportValue(item),
  }));
  return {
    ok: true,
    report: {
      id,
      reportReference: input.reportReference.trim(),
      source: { ...input.source },
      values,
      version: 1,
      createdAt: new Date().toISOString(),
      correctionHistory: [],
      adviceBoundary: 'No crop-specific fertilizer dosage is generated.',
    },
  };
}

export function correctReportValue(report, fieldId, nextValue, nextUnit, reason) {
  const current = report.values.find((item) => item.fieldId === fieldId);
  if (!current) return { ok: false, error: 'The selected report field was not found.' };
  if (nextValue !== '' && nextValue !== null && !Number.isFinite(Number(nextValue))) return { ok: false, error: 'Corrected value must be numeric or blank.' };
  if (!String(reason || '').trim()) return { ok: false, error: 'Enter why this manual correction is being recorded.' };
  const correction = {
    fieldId,
    previousValue: current.value,
    previousUnit: current.unit,
    nextValue: nextValue === '' || nextValue === null ? null : Number(nextValue),
    nextUnit: String(nextUnit || '').trim(),
    reason: String(reason).trim().slice(0, 240),
    recordedAt: new Date().toISOString(),
    kind: 'user-transcription-correction',
  };
  return {
    ok: true,
    report: {
      ...report,
      version: report.version + 1,
      values: report.values.map((item) => item.fieldId === fieldId ? {
        ...item,
        value: correction.nextValue,
        unit: correction.nextUnit,
        interpretation: inspectReportValue({ fieldId, value: correction.nextValue, unit: correction.nextUnit }),
      } : item),
      correctionHistory: [...report.correctionHistory, correction],
    },
  };
}

export function getSafeReportDisclaimer() {
  return 'This tool explains labels and preserves laboratory values. It does not diagnose soil conditions, generate crop-specific fertilizer dosages or replace advice from the issuing soil-testing laboratory or qualified agriculture officer.';
}

export function readSoilWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(SOIL_REPORT_STORAGE_KEY) || '{}');
    return { reports: Array.isArray(value.reports) ? value.reports : [] };
  } catch {
    return { reports: [], error: 'Saved soil report workspace could not be read.' };
  }
}

export function writeSoilWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SOIL_REPORT_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Export or copy report references before leaving.' };
  }
}
