/**
 * @file schema.js
 * @description Versioned domain constants, allowlists, freshness thresholds, and
 * strict input validation for Issue #6909 (Time-Bound Public Grievance Escalation and Appeal Tracker).
 */

export const ISSUE_ID = 6909;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_VERSION = '2026.12.30-6909.1';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const ROUTE_PATH = 'time-bound-public-grievance-escalation-appeal-tracker-6909';
export const STORAGE_KEY = 'chs_grievance_escalation_6909_v1';

export const FEATURE_TITLE = 'Time-Bound Public Grievance Escalation and Appeal Tracker';

export const AUTHORITY_TIERS = Object.freeze([
  { id: 'central', label: 'Central Government / Union Ministry' },
  { id: 'state', label: 'State / Union Territory Department' },
  { id: 'district', label: 'District Administration / Appellate Desk' },
  { id: 'local', label: 'Local Body (Municipal / Gram Panchayat / Cantonment)' },
]);

export const AREA_TYPES = Object.freeze([
  { id: 'urban', label: 'Urban Local Body (Municipal Corporation / Municipality)' },
  { id: 'rural', label: 'Rural (Gram Panchayat / Block / Tehsil)' },
  { id: 'cantonment_ut', label: 'Cantonment Board / UT Administration' },
]);

export const GRIEVANCE_CATEGORIES = Object.freeze([
  {
    id: 'administrative_delay',
    label: 'General administrative delay or non-response',
    description: 'Pending application, routine public office grievance, or missing status update.',
  },
  {
    id: 'rtps_notified_service',
    label: 'Notified Right to Public Services (RTPS / RTS) delay or denial',
    description: 'Time-bound certificate, licence, welfare, or statutory service beyond notified SLA.',
  },
  {
    id: 'unsatisfactory_closure',
    label: 'Closed without resolution / unsatisfactory ATR',
    description: 'Marked disposed with a generic reply, bare transfer note, or missing action.',
  },
  {
    id: 'rti_information',
    label: 'Information request / inspection of records (RTI Act)',
    description: 'Seeking official records, reasons, or file status rather than direct service action.',
  },
  {
    id: 'banking_financial',
    label: 'Bank, NBFC, or digital payment grievance',
    description: 'Regulated financial entity complaint eligible for RBI Integrated Ombudsman route.',
  },
  {
    id: 'consumer_deficiency',
    label: 'Consumer product or deficient service dispute',
    description: 'Commercial goods/service dispute suitable for National Consumer Helpline / Commission.',
  },
  {
    id: 'vigilance_corruption',
    label: 'Suspected corruption, bribery, or misconduct',
    description: 'Integrity complaint routed separately to CVC / State Lokayukta / Vigilance.',
  },
]);

export const CURRENT_STAGES = Object.freeze([
  { id: 'not_filed', label: 'Not filed yet (preparing grievance)' },
  { id: 'filed_waiting', label: 'Filed — awaiting acknowledgement or action' },
  { id: 'overdue_no_reply', label: 'SLA window crossed with no final reply' },
  { id: 'interim_received', label: 'Interim ATR / transfer notice received' },
  { id: 'closed_disputed', label: 'Closed / rejected — considering appeal' },
  { id: 'appeal_pending', label: 'First or Second Appeal pending' },
]);

export const STATE_OPTIONS = Object.freeze([
  { code: 'MH', name: 'Maharashtra' },
  { code: 'BR', name: 'Bihar' },
  { code: 'KA', name: 'Karnataka' },
  { code: 'UP', name: 'Uttar Pradesh' },
  { code: 'RJ', name: 'Rajasthan' },
  { code: 'DL', name: 'Delhi (NCT)' },
  { code: 'MP', name: 'Madhya Pradesh' },
  { code: 'TN', name: 'Tamil Nadu' },
  { code: 'WB', name: 'West Bengal' },
  { code: 'PB', name: 'Punjab' },
  { code: 'OD', name: 'Odisha' },
  { code: 'GJ', name: 'Gujarat' },
  { code: 'AP', name: 'Andhra Pradesh' },
  { code: 'TS', name: 'Telangana' },
  { code: 'KL', name: 'Kerala' },
  { code: 'AS', name: 'Assam' },
  { code: 'UK', name: 'Uttarakhand' },
  { code: 'HP', name: 'Himachal Pradesh' },
  { code: 'HR', name: 'Haryana' },
  { code: 'CG', name: 'Chhattisgarh' },
  { code: 'JH', name: 'Jharkhand' },
  { code: 'OTHER', name: 'Other State / Union Territory' },
]);

export const VERIFICATION_STATUSES = Object.freeze([
  'verified',
  'partial',
  'conflicting',
  'outdated',
  'unavailable',
  'out_of_scope',
]);

export const FRESHNESS_LEVELS = Object.freeze([
  'fresh',
  'aging',
  'outdated',
  'unknown',
]);

/**
 * Thresholds in calendar days after `lastVerifiedDate`.
 */
export const FRESHNESS_THRESHOLDS_DAYS = Object.freeze({
  district_notice: Object.freeze({ agingDays: 14, outdatedDays: 30 }),
  local_body_desk: Object.freeze({ agingDays: 30, outdatedDays: 60 }),
  state_portal: Object.freeze({ agingDays: 45, outdatedDays: 90 }),
  grievance_portal: Object.freeze({ agingDays: 60, outdatedDays: 120 }),
  sector_ombudsman: Object.freeze({ agingDays: 90, outdatedDays: 180 }),
  statutory_framework: Object.freeze({ agingDays: 120, outdatedDays: 240 }),
});

export const CORRECTION_CATEGORIES = Object.freeze([
  { id: 'outdated_timeline', label: 'Outdated SLA or appeal timeline' },
  { id: 'broken_or_changed_url', label: 'Broken, redirected, or changed official URL' },
  { id: 'conflicting_circular', label: 'Conflicting rule, OM, or circular version' },
  { id: 'wrong_authority', label: 'Wrong authority or jurisdiction routing' },
  { id: 'missing_state_info', label: 'Missing state, UT, or local-body information' },
  { id: 'accessibility_or_typo', label: 'Clarity, accessibility, or factual error' },
]);

export const DEADLINE_TIERS = Object.freeze({
  STATUTORY_MANDATE: 'statutory_mandate',
  ADMINISTRATIVE_OM: 'administrative_om',
  DEPARTMENT_TARGET: 'department_target',
});

export const DAY_COUNT_BASIS = Object.freeze({
  CALENDAR_DAYS: 'calendar_days',
  WORKING_DAYS: 'working_days',
  UNSPECIFIED: 'unspecified',
});

export const DEFAULT_GUIDE_INPUT = Object.freeze({
  authorityTier: 'central',
  stateCode: 'MH',
  areaType: 'urban',
  grievanceCategory: 'administrative_delay',
  currentStage: 'not_filed',
  isUrgentOrSafetyRisk: false,
  hasAcknowledgement: true,
  portalShowsConflictingInfo: false,
  priorEntityComplaintDone: false,
});

const VALID_TIERS = new Set(AUTHORITY_TIERS.map((t) => t.id));
const VALID_AREAS = new Set(AREA_TYPES.map((a) => a.id));
const VALID_CATEGORIES = new Set(GRIEVANCE_CATEGORIES.map((c) => c.id));
const VALID_STAGES = new Set(CURRENT_STAGES.map((s) => s.id));
const VALID_STATES = new Set(STATE_OPTIONS.map((s) => s.code));
const VALID_CORRECTION_CATEGORIES = new Set(CORRECTION_CATEGORIES.map((c) => c.id));

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates a YYYY-MM-DD calendar date (rejects impossible dates like 2026-02-30).
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatIsoDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(value) {
  return parseIsoDate(value) !== null;
}

/**
 * Validates guided workflow selections and returns normalized input plus field errors.
 */
export function validateGuideInput(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const errors = {};

  const authorityTier = VALID_TIERS.has(input.authorityTier) ? input.authorityTier : '';
  if (!authorityTier) {
    errors.authorityTier = 'Select an authority tier (Central, State/UT, District, or Local Body).';
  }

  const stateCode = VALID_STATES.has(input.stateCode) ? input.stateCode : '';
  if (!stateCode) {
    errors.stateCode = 'Select a State/UT or choose "Other State / Union Territory".';
  }

  const areaType = VALID_AREAS.has(input.areaType) ? input.areaType : '';
  if (!areaType) {
    errors.areaType = 'Select the local area type (Urban, Rural, or Cantonment / UT).';
  }

  const grievanceCategory = VALID_CATEGORIES.has(input.grievanceCategory)
    ? input.grievanceCategory
    : '';
  if (!grievanceCategory) {
    errors.grievanceCategory = 'Select the type of grievance or service issue.';
  }

  const currentStage = VALID_STAGES.has(input.currentStage) ? input.currentStage : '';
  if (!currentStage) {
    errors.currentStage = 'Select your current grievance stage.';
  }

  const normalized = {
    authorityTier: authorityTier || DEFAULT_GUIDE_INPUT.authorityTier,
    stateCode: stateCode || 'OTHER',
    areaType: areaType || DEFAULT_GUIDE_INPUT.areaType,
    grievanceCategory: grievanceCategory || DEFAULT_GUIDE_INPUT.grievanceCategory,
    currentStage: currentStage || DEFAULT_GUIDE_INPUT.currentStage,
    isUrgentOrSafetyRisk: Boolean(input.isUrgentOrSafetyRisk),
    hasAcknowledgement: Boolean(input.hasAcknowledgement),
    portalShowsConflictingInfo: Boolean(input.portalShowsConflictingInfo),
    priorEntityComplaintDone: Boolean(input.priorEntityComplaintDone),
  };

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    input: normalized,
  };
}

/**
 * Validates inputs for the illustrative SLA & appeal window calculator.
 */
export function validateTimelineInput(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const errors = {};

  const filingDate = typeof input.filingDate === 'string' ? input.filingDate.trim() : '';
  const closureDate = typeof input.closureDate === 'string' ? input.closureDate.trim() : '';
  const referenceDate =
    typeof input.referenceDate === 'string' ? input.referenceDate.trim() : DEFAULT_REFERENCE_DATE;
  const holidayBufferRaw = input.holidayBufferDays;
  const holidayBufferDays =
    holidayBufferRaw === '' || holidayBufferRaw === undefined || holidayBufferRaw === null
      ? 0
      : Number(holidayBufferRaw);

  if (filingDate && !isValidIsoDate(filingDate)) {
    errors.filingDate = 'Enter a valid filing date in YYYY-MM-DD format.';
  }
  if (closureDate && !isValidIsoDate(closureDate)) {
    errors.closureDate = 'Enter a valid closure/rejection date in YYYY-MM-DD format.';
  }
  if (!isValidIsoDate(referenceDate)) {
    errors.referenceDate = 'Enter a valid check date in YYYY-MM-DD format.';
  }
  if (!filingDate && !closureDate) {
    errors.filingDate = 'Enter a filing date or a closure/rejection date to calculate windows.';
  }
  if (
    filingDate &&
    closureDate &&
    isValidIsoDate(filingDate) &&
    isValidIsoDate(closureDate) &&
    closureDate < filingDate
  ) {
    errors.closureDate = 'Closure/rejection date cannot be earlier than the filing date.';
  }
  if (
    !Number.isFinite(holidayBufferDays) ||
    !Number.isInteger(holidayBufferDays) ||
    holidayBufferDays < 0 ||
    holidayBufferDays > 60
  ) {
    errors.holidayBufferDays = 'Public holiday buffer must be a whole number between 0 and 60 days.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    input: {
      filingDate,
      closureDate,
      referenceDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      holidayBufferDays:
        Number.isInteger(holidayBufferDays) && holidayBufferDays >= 0 && holidayBufferDays <= 60
          ? holidayBufferDays
          : 0,
    },
  };
}

/**
 * Validates fields for a correction report draft (local only; never transmitted).
 */
export function validateCorrectionDraft(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const errors = {};

  const sourceId = typeof input.sourceId === 'string' ? input.sourceId.trim() : '';
  const category = VALID_CORRECTION_CATEGORIES.has(input.category) ? input.category : '';
  const observedDate = typeof input.observedDate === 'string' ? input.observedDate.trim() : '';
  const proposedUrl = typeof input.proposedUrl === 'string' ? input.proposedUrl.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';

  if (!sourceId) {
    errors.sourceId = 'Choose the source record ID you are reporting.';
  }
  if (!category) {
    errors.category = 'Select what looks outdated, conflicting, or incorrect.';
  }
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Use YYYY-MM-DD format for the observed date.';
  }
  if (!description || description.length < 10) {
    errors.description = 'Add a short non-sensitive description (at least 10 characters).';
  }
  if (description.length > 1200) {
    errors.description = 'Keep the description under 1200 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    input: { sourceId, category, observedDate, proposedUrl, description },
  };
}

/**
 * Allowlisted fields permitted in optional localStorage persistence.
 * Free-text notes, reference numbers, personal event dates, and drafts are excluded.
 */
export function pickPersistableState(state = {}) {
  const safeInput = validateGuideInput(state.guideInput).input;
  const checkedDocIds = Array.isArray(state.checkedDocIds)
    ? [
        ...new Set(
          state.checkedDocIds.filter(
            (id) => typeof id === 'string' && /^[a-z0-9_-]{2,64}$/i.test(id)
          )
        ),
      ]
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    consentToStoreLocally: Boolean(state.consentToStoreLocally),
    guideInput: safeInput,
    checkedDocIds: checkedDocIds.slice(0, 60),
  };
}
