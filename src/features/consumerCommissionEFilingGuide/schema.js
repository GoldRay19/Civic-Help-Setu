export const DEFAULT_REFERENCE_DATE = '2026-12-29';
export const FRESHNESS_MAX_AGE_DAYS = 180;

export const ALLOWED_OFFICIAL_SUFFIXES = Object.freeze(['.gov.in', '.nic.in']);

export const ALLOWED_FRESHNESS_STATES = Object.freeze([
  'verified',
  'incomplete',
  'conflicting',
  'unavailable',
  'outdated',
  'unverified',
]);

export const ALLOWED_DATA_KINDS = Object.freeze([
  'official_reference',
  'illustrative_demo',
]);

export const ALLOWED_COMMISSION_TIERS = Object.freeze([
  'district',
  'state',
  'national',
]);

export const ALLOWED_DISPUTE_TYPES = Object.freeze([
  'defective_goods',
  'deficient_service',
  'ecommerce_unfair_trade',
  'unfair_contract',
]);

export const ALLOWED_CORRECTION_TYPES = Object.freeze([
  'outdated_url',
  'fee_schedule_change',
  'jurisdiction_rule_update',
  'conflicting_guidance',
  'accessibility_issue',
  'privacy_concern',
]);

export const MAX_MONETARY_INPUT_INR = 1_000_000_000_000; // ₹1 lakh crore safety ceiling

export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  if (!Number.isFinite(timestamp)) {
    return false;
  }
  return new Date(timestamp).toISOString().startsWith(value);
}

export function parsePositiveAmount(raw) {
  if (raw === '' || raw === null || raw === undefined) return { ok: true, empty: true, value: null };
  const cleaned = String(raw).replaceAll(',', '').trim();
  if (!cleaned) return { ok: true, empty: true, value: null };
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
    return { ok: false, empty: false, value: null, error: 'Enter a valid non-negative rupee amount (up to 2 decimal places).' };
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return { ok: false, empty: false, value: null, error: 'Amount must be a finite non-negative number.' };
  }
  if (parsed > MAX_MONETARY_INPUT_INR) {
    return { ok: false, empty: false, value: null, error: 'Amount exceeds the supported numeric limit for this calculator.' };
  }
  return { ok: true, empty: false, value: parsed };
}

export function isOfficialHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_OFFICIAL_SUFFIXES.some(
      (suffix) => hostname === suffix.slice(1) || hostname.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

export function validateSourceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!isNonEmptyString(record.id)) errors.push('Missing source id.');
  if (!isNonEmptyString(record.title)) errors.push('Missing source title.');
  if (!isNonEmptyString(record.authority)) errors.push('Missing authority name.');
  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    errors.push('sourceUrl must be an HTTPS .gov.in or .nic.in URL without credentials.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (!isNonEmptyString(record.geography)) errors.push('Missing geography.');
  if (!isNonEmptyString(record.ruleVersion)) errors.push('Missing ruleVersion.');
  if (!ALLOWED_COMMISSION_TIERS.includes(record.tier) && record.tier !== 'central') {
    errors.push(`tier must be one of: central, ${ALLOWED_COMMISSION_TIERS.join(', ')}.`);
  }
  if (!ALLOWED_FRESHNESS_STATES.includes(record.freshnessState)) {
    errors.push(`freshnessState must be one of: ${ALLOWED_FRESHNESS_STATES.join(', ')}.`);
  }
  if (!ALLOWED_DATA_KINDS.includes(record.dataKind)) {
    errors.push(`dataKind must be one of: ${ALLOWED_DATA_KINDS.join(', ')}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionFeeInput(input = {}) {
  const fieldErrors = {};
  const errors = [];

  const paid = parsePositiveAmount(input.considerationPaid);
  if (paid.empty) {
    fieldErrors.considerationPaid = 'Enter the actual amount paid for the goods or services (in INR).';
    errors.push(fieldErrors.considerationPaid);
  } else if (!paid.ok) {
    fieldErrors.considerationPaid = paid.error;
    errors.push(fieldErrors.considerationPaid);
  }

  const claimed = parsePositiveAmount(input.compensationClaimed);
  if (!claimed.ok) {
    fieldErrors.compensationClaimed = claimed.error;
    errors.push(fieldErrors.compensationClaimed);
  }

  if (input.disputeType && !ALLOWED_DISPUTE_TYPES.includes(input.disputeType)) {
    fieldErrors.disputeType = 'Select a valid dispute category.';
    errors.push(fieldErrors.disputeType);
  }

  return {
    valid: errors.length === 0,
    errors,
    fieldErrors,
    parsed: {
      considerationPaid: paid.ok && !paid.empty ? paid.value : null,
      compensationClaimed: claimed.ok && !claimed.empty ? claimed.value : 0,
    },
  };
}

export function validateTimelineInput(input = {}) {
  const fieldErrors = {};
  const errors = [];

  const causeDate = typeof input.causeOfActionDate === 'string' ? input.causeOfActionDate.trim() : '';
  const admissionDate = typeof input.admissionDate === 'string' ? input.admissionDate.trim() : '';
  const noticeReceivedDate = typeof input.noticeReceivedDate === 'string' ? input.noticeReceivedDate.trim() : '';
  const orderDate = typeof input.orderDate === 'string' ? input.orderDate.trim() : '';

  const hasAny = Boolean(causeDate || admissionDate || noticeReceivedDate || orderDate);
  if (!hasAny) {
    fieldErrors.causeOfActionDate = 'Enter at least one date (YYYY-MM-DD) to estimate statutory timelines.';
    errors.push(fieldErrors.causeOfActionDate);
  }

  const entries = [
    ['causeOfActionDate', causeDate, 'Cause-of-action date'],
    ['admissionDate', admissionDate, 'Admission date'],
    ['noticeReceivedDate', noticeReceivedDate, 'Notice receipt date'],
    ['orderDate', orderDate, 'Commission order date'],
  ];

  for (const [key, value, label] of entries) {
    if (value && !isValidIsoDate(value)) {
      fieldErrors[key] = `${label} must be a valid YYYY-MM-DD date.`;
      errors.push(fieldErrors[key]);
    }
  }

  if (admissionDate && noticeReceivedDate && isValidIsoDate(admissionDate) && isValidIsoDate(noticeReceivedDate)) {
    if (noticeReceivedDate < admissionDate) {
      fieldErrors.noticeReceivedDate = 'Notice receipt date cannot be earlier than the admission date.';
      errors.push(fieldErrors.noticeReceivedDate);
    }
  }

  return { valid: errors.length === 0, errors, fieldErrors };
}

export function validateCorrectionReport(input = {}) {
  const fieldErrors = {};
  const errors = [];

  if (!ALLOWED_CORRECTION_TYPES.includes(input.issueType)) {
    fieldErrors.issueType = 'Select a valid correction issue type.';
    errors.push(fieldErrors.issueType);
  }

  const geography = typeof input.geography === 'string' ? input.geography.trim() : '';
  if (geography.length < 2 || geography.length > 120) {
    fieldErrors.geography = 'Enter the affected State, UT, or Commission (2–120 characters).';
    errors.push(fieldErrors.geography);
  }

  const officialUrl = typeof input.officialUrl === 'string' ? input.officialUrl.trim() : '';
  if (officialUrl && !isOfficialHttpsUrl(officialUrl)) {
    fieldErrors.officialUrl = 'Optional URL must be an HTTPS .gov.in or .nic.in link without credentials.';
    errors.push(fieldErrors.officialUrl);
  }

  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  if (summary.length < 15 || summary.length > 1000) {
    fieldErrors.summary = 'Describe the correction clearly in 15–1000 characters without personal data.';
    errors.push(fieldErrors.summary);
  }

  return { valid: errors.length === 0, errors, fieldErrors };
}
