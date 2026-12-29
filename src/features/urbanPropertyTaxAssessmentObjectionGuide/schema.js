export const VALID_APPLICANT_ROLES = Object.freeze([
  'owner',
  'authorised_representative',
]);

export const VALID_WORKFLOW_MODES = Object.freeze([
  'assessment_review',
  'category_correction',
  'rebate_discovery',
  'payment_reconciliation',
  'formal_objection',
]);

export const VALID_DATA_STATUSES = Object.freeze([
  'verified',
  'stale',
  'expired',
  'conflicting',
  'unavailable',
  'unverified',
]);

export const VALID_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_edge_case',
]);

export const VALID_ASSESSMENT_SYSTEMS = Object.freeze([
  'uam',
  'uav_sas',
  'cvs',
  'arv',
  'rlv',
  'carpet_formula',
  'unverified',
]);

export const VALID_PROPERTY_USES = Object.freeze([
  'residential',
  'commercial',
  'mixed',
  'industrial',
  'vacant_land',
  'institutional',
]);

export const VALID_OCCUPANCY_TYPES = Object.freeze([
  'self_occupied',
  'rented',
  'vacant',
  'under_construction',
]);

export const VALID_PAYMENT_STATUSES = Object.freeze([
  'settled',
  'pending',
  'failed',
  'reversed',
  'unconfirmed',
]);

export const VALID_RECONCILIATION_STAGES = Object.freeze([
  'draft_prepared',
  'evidence_gathered',
  'submitted_externally',
  'hearing_pending',
  'order_received',
  'resolved',
]);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function parseFiniteNumber(value) {
  if (value === '' || value === null || value === undefined) return null;
  if (typeof value === 'boolean') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
}

export function validateSourceEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!entry.id || typeof entry.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!entry.title || typeof entry.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (!entry.authority || typeof entry.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!entry.jurisdiction || typeof entry.jurisdiction !== 'string') {
    errors.push('Missing jurisdiction.');
  }
  if (!VALID_DATA_STATUSES.includes(entry.dataStatus)) {
    errors.push(`Invalid dataStatus: ${String(entry.dataStatus)}.`);
  }
  if (!VALID_DATA_KINDS.includes(entry.dataKind)) {
    errors.push(`Invalid dataKind: ${String(entry.dataKind)}.`);
  }
  if (entry.url && !isHttpsUrl(entry.url)) {
    errors.push('Source URL must be a valid HTTPS URL without credentials.');
  }
  if (entry.lastVerifiedDate && !isValidIsoDate(entry.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  if (entry.expiresOn && !isValidIsoDate(entry.expiresOn)) {
    errors.push('expiresOn must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAssessmentInput(input = {}) {
  const errors = {};
  const warnings = [];

  const area = parseFiniteNumber(input.areaSqFt);
  if (area === null) {
    errors.areaSqFt = 'Enter the built-up or carpet area shown on your official assessment notice.';
  } else if (Number.isNaN(area) || area <= 0 || area > 500000) {
    errors.areaSqFt = 'Area must be a number greater than 0 and up to 500,000 sq ft.';
  }

  const billedAmount = parseFiniteNumber(input.billedAnnualTax);
  if (billedAmount !== null && (Number.isNaN(billedAmount) || billedAmount < 0 || billedAmount > 100000000)) {
    errors.billedAnnualTax = 'Billed tax amount must be between ₹0 and ₹10,00,00,000.';
  }

  const baseRate = parseFiniteNumber(input.baseRateOrValue);
  if (baseRate !== null && (Number.isNaN(baseRate) || baseRate <= 0 || baseRate > 10000000)) {
    errors.baseRateOrValue = 'Base unit rate / monthly rent / capital value per sq ft must be positive.';
  }

  const taxRatePercent = parseFiniteNumber(input.taxRatePercent);
  if (taxRatePercent !== null && (Number.isNaN(taxRatePercent) || taxRatePercent <= 0 || taxRatePercent > 100)) {
    errors.taxRatePercent = 'Tax rate percentage must be greater than 0 and at most 100%.';
  }

  const usageFactor = parseFiniteNumber(input.usageFactor);
  if (usageFactor !== null && (Number.isNaN(usageFactor) || usageFactor <= 0 || usageFactor > 20)) {
    errors.usageFactor = 'Usage factor must be between 0.01 and 20.';
  }

  const ageFactor = parseFiniteNumber(input.ageFactor);
  if (ageFactor !== null && (Number.isNaN(ageFactor) || ageFactor <= 0 || ageFactor > 5)) {
    errors.ageFactor = 'Age / depreciation factor must be between 0.01 and 5.';
  }

  const occupancyFactor = parseFiniteNumber(input.occupancyFactor);
  if (occupancyFactor !== null && (Number.isNaN(occupancyFactor) || occupancyFactor <= 0 || occupancyFactor > 10)) {
    errors.occupancyFactor = 'Occupancy factor must be between 0.01 and 10.';
  }

  const rebatePercent = parseFiniteNumber(input.claimedRebatePercent);
  if (rebatePercent !== null && (Number.isNaN(rebatePercent) || rebatePercent < 0 || rebatePercent > 100)) {
    errors.claimedRebatePercent = 'Rebate percentage must be between 0% and 100%.';
  } else if (rebatePercent !== null && rebatePercent > 50) {
    warnings.push('Claimed rebate exceeds 50%. Double-check municipal rebate caps and stacking rules before relying on this figure.');
  }

  if (input.propertyUse && !VALID_PROPERTY_USES.includes(input.propertyUse)) {
    errors.propertyUse = 'Select a valid property usage category.';
  }
  if (input.occupancyType && !VALID_OCCUPANCY_TYPES.includes(input.occupancyType)) {
    errors.occupancyType = 'Select a valid occupancy status.';
  }
  if (input.rebateStackingConfirmed === false && rebatePercent && rebatePercent > 0) {
    warnings.push('Municipalities often prohibit stacking multiple percentage rebates unless explicitly allowed in the current circular.');
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

export function validateCategoryCorrectionInput(input = {}) {
  const errors = {};
  if (!input.currentCategory) {
    errors.currentCategory = 'Select the category currently printed on the municipal bill.';
  }
  if (!input.claimedCategory) {
    errors.claimedCategory = 'Select the category you believe is correct.';
  }
  if (input.noticeDate && !isValidIsoDate(input.noticeDate)) {
    errors.noticeDate = 'Enter a valid special notice / bill date (YYYY-MM-DD).';
  }
  if (input.financialYear && !/^\d{4}-\d{2}$/.test(String(input.financialYear).trim())) {
    errors.financialYear = 'Use YYYY-YY format (for example, 2026-27).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validatePaymentEntry(entry = {}) {
  const errors = {};
  const amount = parseFiniteNumber(entry.amount);
  if (amount === null || Number.isNaN(amount) || amount <= 0 || amount > 100000000) {
    errors.amount = 'Payment amount must be a positive number.';
  }
  if (entry.date && !isValidIsoDate(entry.date)) {
    errors.date = 'Enter a valid payment date (YYYY-MM-DD).';
  }
  if (entry.status && !VALID_PAYMENT_STATUSES.includes(entry.status)) {
    errors.status = 'Select a valid payment status.';
  }
  if (entry.financialYear && !/^\d{4}-\d{2}$/.test(String(entry.financialYear).trim())) {
    errors.financialYear = 'Financial year must use YYYY-YY format.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateReconciliationInput(input = {}) {
  const errors = {};
  const demandAmount = parseFiniteNumber(input.demandAmount);
  if (demandAmount === null) {
    errors.demandAmount = 'Enter the total demand amount printed on the bill.';
  } else if (Number.isNaN(demandAmount) || demandAmount < 0 || demandAmount > 100000000) {
    errors.demandAmount = 'Demand amount must be between ₹0 and ₹10,00,00,000.';
  }

  const arrearsAmount = parseFiniteNumber(input.arrearsAmount);
  if (arrearsAmount !== null && (Number.isNaN(arrearsAmount) || arrearsAmount < 0 || arrearsAmount > 100000000)) {
    errors.arrearsAmount = 'Arrears amount cannot be negative.';
  }

  const penaltyAmount = parseFiniteNumber(input.penaltyAmount);
  if (penaltyAmount !== null && (Number.isNaN(penaltyAmount) || penaltyAmount < 0 || penaltyAmount > 100000000)) {
    errors.penaltyAmount = 'Penalty / interest amount cannot be negative.';
  }

  if (input.targetFinancialYear && !/^\d{4}-\d{2}$/.test(String(input.targetFinancialYear).trim())) {
    errors.targetFinancialYear = 'Use YYYY-YY format (for example, 2026-27).';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateSourceCorrectionDraft(input = {}) {
  const errors = {};
  if (!input.jurisdiction || !String(input.jurisdiction).trim()) {
    errors.jurisdiction = 'Specify the state and municipality.';
  }
  if (!input.issueType || !String(input.issueType).trim()) {
    errors.issueType = 'Select what is wrong with the current information.';
  }
  if (!input.summary || String(input.summary).trim().length < 15) {
    errors.summary = 'Provide at least 15 characters describing the outdated, missing, or conflicting rule.';
  }
  if (input.officialUrl && !isHttpsUrl(input.officialUrl)) {
    errors.officialUrl = 'Provide an HTTPS official government link (no http:// or credentials).';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
