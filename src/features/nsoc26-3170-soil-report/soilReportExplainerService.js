export const SOIL_SOURCE_CHECKED_AT = '2026-12-28';

export const SOIL_PARAMETERS = Object.freeze([
  { id: 'N', label: 'Available Nitrogen (N)', group: 'macronutrient', meaning: 'Nitrogen is a primary plant nutrient. Use the laboratory’s own unit and interpretation.' },
  { id: 'P', label: 'Available Phosphorus (P)', group: 'macronutrient', meaning: 'Phosphorus is a primary plant nutrient. Do not compare values from different extraction methods without the lab guidance.' },
  { id: 'K', label: 'Available Potassium (K)', group: 'macronutrient', meaning: 'Potassium is a primary plant nutrient. Preserve the reported unit and chemical basis.' },
  { id: 'S', label: 'Sulphur (S)', group: 'secondary-nutrient', meaning: 'Sulphur is a secondary nutrient. Check the reported test method and unit.' },
  { id: 'Zn', label: 'Zinc (Zn)', group: 'micronutrient', meaning: 'Zinc is a micronutrient. Interpretation depends on the lab method and local reference ranges.' },
  { id: 'Fe', label: 'Iron (Fe)', group: 'micronutrient', meaning: 'Iron is a micronutrient. Preserve the unit and method used by the testing laboratory.' },
  { id: 'Cu', label: 'Copper (Cu)', group: 'micronutrient', meaning: 'Copper is a micronutrient. Do not infer deficiency from a value without the laboratory interpretation.' },
  { id: 'Mn', label: 'Manganese (Mn)', group: 'micronutrient', meaning: 'Manganese is a micronutrient. Confirm the test method and local interpretation.' },
  { id: 'B', label: 'Boron (B)', group: 'micronutrient', meaning: 'Boron is a micronutrient. Small changes in concentration can matter; rely on the lab / agriculture officer.' },
  { id: 'pH', label: 'Soil pH', group: 'soil-property', meaning: 'pH describes acidity / alkalinity on a logarithmic scale; do not convert pH as if it were a concentration.' },
  { id: 'EC', label: 'Electrical Conductivity (EC)', group: 'soil-property', meaning: 'EC is related to soluble salts / salinity. The extraction method and temperature basis matter.' },
  { id: 'OC', label: 'Organic Carbon (OC)', group: 'soil-property', meaning: 'Organic carbon is a soil organic-matter indicator. Keep percent or concentration units exactly as reported.' },
]);

export const SOIL_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'soil-health-portal',
    title: 'Government of India — Soil Health Card Portal',
    url: 'https://soilhealth.dac.gov.in/',
    summary: 'Official Soil Health Card portal for sample registration, lab results, card generation, recommendations and lab registry information.',
    checkedAt: SOIL_SOURCE_CHECKED_AT,
  },
  {
    id: 'soil-health-faq',
    title: 'Soil Health Card Scheme — official FAQ',
    url: 'https://soilhealth.dac.gov.in/files/FAQ_Final_English.pdf',
    summary: 'Explains the 12 Soil Health Card parameters, State implementation, soil-testing laboratories, referral quality checks and sample process.',
    checkedAt: SOIL_SOURCE_CHECKED_AT,
  },
  {
    id: 'soil-health-pib-2025',
    title: 'Ministry of Agriculture — Celebrating a Decade of Soil Health Cards',
    url: 'https://www.pib.gov.in/newsite/erelcontent.aspx?lang=2&reg=48&relid=267668',
    summary: 'Government update describing the 12 parameters and standardized Soil Health Card portal.',
    checkedAt: SOIL_SOURCE_CHECKED_AT,
  },
  {
    id: 'soil-health-pib-labs',
    title: 'Ministry of Agriculture — Soil Testing Laboratories',
    url: 'https://www.pib.gov.in/PressNoteDetails.aspx?ModuleId=3&NoteId=155036&lang=1&reg=3',
    summary: 'Government information on approved soil testing laboratories, lab registry and report upload workflow.',
    checkedAt: SOIL_SOURCE_CHECKED_AT,
  },
  {
    id: 'state-agriculture',
    title: 'State / District Agriculture Department',
    url: 'https://agriwelfare.gov.in/',
    summary: 'Use the State Director of Agriculture, District Agriculture Officer or local agriculture extension office for retest and report-correction escalation.',
    checkedAt: SOIL_SOURCE_CHECKED_AT,
  },
]);

export const PARAMETER_UNITS = Object.freeze({
  concentration: ['mg/kg', 'ppm', 'g/kg'],
  massPerArea: ['kg/ha', 't/ha'],
  conductivity: ['dS/m', 'mS/cm'],
  percentage: ['%', 'g/kg'],
  acidity: ['pH'],
});

export const REPORT_QUALITY_CHECKLIST = Object.freeze([
  'Confirm the laboratory name and whether it appears in the official Soil Health Card portal / State Agriculture Department record.',
  'Check the report date, sample reference and whether this is the latest report version for the same sample.',
  'Check that every nutrient value has a unit and that the unit is legible and consistent with the laboratory report.',
  'Confirm that N, P, K, S, Zn, Fe, Cu, Mn, B, pH, EC and OC fields are present where expected for the selected report type.',
  'Check that the report identifies the test method / extraction method where the laboratory normally reports it.',
  'Read the fertilizer and soil-amendment recommendation exactly as issued; do not substitute a generic online dosage.',
  'If a value, unit, sample date or recommendation is missing or appears inconsistent, ask the issuing laboratory for a corrected report or retest.',
]);

export const RETEST_AND_CORRECTION_STEPS = Object.freeze([
  'Contact the issuing Soil Testing Laboratory using the details published by the State Agriculture Department or Soil Health Card portal.',
  'Provide the sample reference and report version through the official channel; do not publish farm-owner identity, land details or private sample records.',
  'Describe the specific issue: missing value, missing unit, unreadable entry, inconsistent report version, suspected sample mix-up or request for retest.',
  'Ask whether the laboratory can recheck the original worksheet, instrument record and sample custody details.',
  'If the issue is unresolved, contact the District Agriculture Officer / State Director of Agriculture or the official Soil Health Card scheme contact.',
  'Ask whether the State can refer the sample to a referral laboratory; the official FAQ describes a State referral-lab quality check process.',
  'Retain the written acknowledgement and corrected report version in a private record.',
]);

const UNIT_GROUP = Object.freeze({
  'mg/kg': 'concentration',
  ppm: 'concentration',
  'g/kg': 'concentration',
  'kg/ha': 'massPerArea',
  't/ha': 'massPerArea',
  'dS/m': 'conductivity',
  'mS/cm': 'conductivity',
  '%': 'percentage',
  pH: 'acidity',
});

export function getSoilParameter(parameterId) {
  return SOIL_PARAMETERS.find((item) => item.id === parameterId) || null;
}

export function getUnitGroup(unit) {
  return UNIT_GROUP[unit] || null;
}

export function convertSoilUnit(value, fromUnit, toUnit) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return { ok: false, error: 'Enter a valid numeric value.' };
  if (!getUnitGroup(fromUnit) || !getUnitGroup(toUnit)) return { ok: false, error: 'Choose a supported unit.' };
  if (getUnitGroup(fromUnit) !== getUnitGroup(toUnit)) return { ok: false, error: 'Units belong to different dimensions and cannot be converted.' };
  if (fromUnit === toUnit) return { ok: true, value: numeric, unit: toUnit, note: 'No conversion required.' };
  const conversions = {
    'mg/kg|ppm': (v) => v,
    'ppm|mg/kg': (v) => v,
    'mg/kg|g/kg': (v) => v / 1000,
    'g/kg|mg/kg': (v) => v * 1000,
    'kg/ha|t/ha': (v) => v / 1000,
    't/ha|kg/ha': (v) => v * 1000,
    'dS/m|mS/cm': (v) => v,
    'mS/cm|dS/m': (v) => v,
    '%|g/kg': (v) => v * 10,
    'g/kg|%': (v) => v / 10,
  };
  const convert = conversions[fromUnit + '|' + toUnit];
  if (!convert) return { ok: false, error: 'This unit pair is not supported.' };
  return {
    ok: true,
    value: Number(convert(numeric.toPrecision(12)).toPrecision(10)),
    unit: toUnit,
    note: 'Mathematical unit conversion only. This does not change the laboratory method, nutrient basis or agronomic interpretation.',
  };
}

export function getMissingUnitWarning(value, unit) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return { status: 'missing-value', label: 'Value missing — request clarification from the laboratory.' };
  }
  if (!unit || !getUnitGroup(unit)) {
    return { status: 'missing-unit', label: 'Unit missing or unsupported — do not interpret or convert this value.' };
  }
  return { status: 'complete', label: 'Value and unit supplied; confirm against the original report.' };
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateSoilReport(input) {
  const errors = [];
  const labName = String(input?.labName ?? '').trim();
  const reportDate = String(input?.reportDate ?? '').trim();
  const reportVersion = String(input?.reportVersion ?? '').trim();
  const labSourceUrl = String(input?.labSourceUrl ?? '').trim();
  const labAuthorizationRef = String(input?.labAuthorizationRef ?? '').trim();
  if (labName.length < 2 || labName.length > 160) errors.push('Enter the laboratory name as printed on the report.');
  if (!isValidIsoDate(reportDate)) errors.push('Enter a valid report date.');
  if (reportVersion.length < 1 || reportVersion.length > 80) errors.push('Enter the report version or label.');
  if (labSourceUrl && !/^https:\/\//i.test(labSourceUrl)) errors.push('Laboratory source must use HTTPS.');
  if (labAuthorizationRef.length > 100) errors.push('Public authorization reference must be 100 characters or fewer.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    report: {
      id: 'soil-report-' + Date.now(),
      labName,
      reportDate,
      reportVersion,
      labSourceUrl,
      labAuthorizationRef,
      values: [],
      provenance: 'User-entered report metadata; lab status not independently certified',
      createdAt: new Date().toISOString(),
    },
  };
}

export function validateSoilValue(input) {
  const errors = [];
  const parameterId = String(input?.parameterId ?? '').trim();
  const parameter = getSoilParameter(parameterId);
  const rawValue = String(input?.value ?? '').trim();
  const unit = String(input?.unit ?? '').trim();
  const method = String(input?.method ?? '').trim();
  const recommendation = String(input?.recommendation ?? '').trim();
  if (!parameter) errors.push('Choose a supported soil parameter.');
  if (rawValue && !Number.isFinite(Number(rawValue))) errors.push('Value must be numeric or left blank when missing.');
  if (rawValue && (!unit || !getUnitGroup(unit))) errors.push('A value with a missing / unsupported unit must be flagged and not interpreted.');
  if (!rawValue && unit) errors.push('Do not enter a unit when the report value is missing.');
  if (parameterId === 'pH' && unit && unit !== 'pH') errors.push('pH is unitless; use the pH label, not a concentration unit.');
  if (parameterId !== 'pH' && unit === 'pH') errors.push('pH is not a valid unit for this nutrient parameter.');
  if (method.length > 100) errors.push('Test method must be 100 characters or fewer.');
  if (recommendation.length > 300) errors.push('Verbatim recommendation must be 300 characters or fewer.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      id: 'soil-value-' + Date.now(),
      parameterId,
      parameter: parameter.label,
      value: rawValue === '' ? null : Number(rawValue),
      unit: unit || null,
      method,
      recommendation,
      quality: parameterId === 'pH' && rawValue !== '' && (!unit || unit === 'pH')
        ? { status: 'complete', label: 'pH is unitless; confirm the reported value against the original report.' }
        : getMissingUnitWarning(rawValue, unit),
      interpretation: 'No independent agronomic interpretation is generated.',
    },
  };
}

export function validateReportVersion(input) {
  const errors = [];
  const version = String(input?.version ?? '').trim();
  const date = String(input?.date ?? '').trim();
  const reason = String(input?.reason ?? '').trim();
  if (version.length < 1 || version.length > 80) errors.push('Enter a report version label.');
  if (!isValidIsoDate(date)) errors.push('Enter a valid version date.');
  if (reason.length < 5 || reason.length > 240) errors.push('Describe the version change in 5 to 240 characters.');
  return errors.length ? { ok: false, errors } : { ok: true, versionRecord: { version, date, reason, status: 'user-entered-version-history' } };
}

export function parseOcrSoilRows(text) {
  const rows = String(text ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const parsed = [];
  const warnings = [];
  for (const [index, line] of rows.entries()) {
    const columns = line.split(/[\t,|;]/).map((item) => item.trim());
    if (columns.length < 3) {
      warnings.push('Line ' + (index + 1) + ': expected parameter, value and unit columns.');
      continue;
    }
    const parameterId = columns[0];
    if (!getSoilParameter(parameterId)) {
      warnings.push('Line ' + (index + 1) + ': unknown parameter label; correct it manually.');
      continue;
    }
    const value = columns[1];
    const unit = columns[2];
    parsed.push({
      parameterId,
      value,
      unit,
      recommendation: columns[3] || '',
      needsReview: true,
      reviewNote: 'OCR / pasted text must be checked against the original report before saving.',
    });
  }
  return { rows: parsed, warnings };
}

export function getLabVerificationStatus(input) {
  if (!input?.labSourceUrl) return { status: 'unknown', label: 'No public lab authorization source supplied' };
  if (!/^https:\/\//i.test(input.labSourceUrl)) return { status: 'invalid', label: 'Lab source link is not HTTPS' };
  if (!input.labAuthorizationRef) return { status: 'unverified', label: 'Authorization reference not supplied — confirm on official portal' };
  return { status: 'source-linked', label: 'Source linked — independently confirm current lab status and scope' };
}

export function getReportRetestNotice() {
  return 'A retest or corrected report must be requested from the issuing laboratory / State Agriculture Department. This explainer does not certify the sample, laboratory, test result or recommendation.';
}

export function getAgronomicSafetyNotice() {
  return 'This tool explains report fields and preserves laboratory-issued recommendations. It does not calculate fertilizer doses, diagnose nutrient deficiency, recommend a crop or replace advice from the issuing laboratory, State Agriculture Department or qualified agronomist.';
}

export function getSoilPrivacyNotice() {
  return 'Do not enter farmer names, phone numbers, Aadhaar, account numbers, exact land coordinates, private land identifiers or upload a complete certificate. Keep original reports and farm details in your own secure records.';
}

export function getRetestAndCorrectionNotice() {
  return 'Ask the laboratory to recheck the original worksheet, test method, sample reference and report version. If unresolved, escalate to the District Agriculture Officer / State Director of Agriculture and ask about referral-laboratory review.';
}
