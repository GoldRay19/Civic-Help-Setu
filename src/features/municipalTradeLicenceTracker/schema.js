export const SCHEMA_VERSION = 1;
export const RULE_VERSION = '2026.12.1';
export const STALE_AFTER_DAYS = 180;
export const LIVE_INTEGRATION = false;
export const STORAGE_KEY = 'chs_municipal_trade_licence_tracker_v1';

export const ALLOWED_OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
]);

export const SOURCE_STATUSES = Object.freeze([
  'verified',
  'outdated',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const RESPONSIBILITY_ROLES = Object.freeze({
  applicant_preparation: {
    id: 'applicant_preparation',
    label: 'Applicant / Business Preparation',
    shortLabel: 'Applicant',
    description:
      'Documents, site readiness checks, and local tracking notes that the business owner or authorized representative can prepare independently.',
  },
  professional_certification: {
    id: 'professional_certification',
    label: 'Licensed Professional Certification',
    shortLabel: 'Professional',
    description:
      'Dimensioned layouts, structural stability certificates, electrical load logs, or fire/safety declarations requiring a registered architect, engineer, or licensed agency.',
  },
  municipal_authority: {
    id: 'municipal_authority',
    label: 'Competent Municipal Authority',
    shortLabel: 'Authority',
    description:
      'Statutory scrutiny, field inspection by Sanitary Inspector / Junior Engineer, deficiency memos, conditional approvals, and official licence grant or renewal.',
  },
});

export const WORKFLOW_GOALS = Object.freeze([
  'new_application',
  'annual_renewal',
  'conditional_approval',
  'deficiency_notice',
  'amendment_relocation',
]);

export const DEPARTMENT_SCOPES = Object.freeze([
  'zone_health',
  'zone_revenue',
  'ward_cfc',
  'unsure_scope',
]);

export const BUSINESS_CATEGORIES = Object.freeze([
  'general_retail',
  'food_hospitality',
  'light_manufacturing',
  'hazardous_chemical',
  'health_personal_care',
  'warehousing_logistics',
  'unsure_category',
]);

export const AREA_BANDS = Object.freeze([
  'under_500_sqft',
  '500_to_2500_sqft',
  'over_2500_sqft',
  'unsure',
]);

export const OCCUPANCY_TYPES = Object.freeze([
  'owned',
  'rented',
  'unsure',
]);

export const DEFICIENCY_STATUSES = Object.freeze([
  'open',
  'preparing',
  'ready_for_portal',
  'resolved_on_portal',
]);

export const CONDITION_STATUSES = Object.freeze([
  'pending',
  'in_progress',
  'evidence_ready',
  'authority_cleared',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real Gregorian calendar ISO date (YYYY-MM-DD).
 * Rejects impossible dates like 2026-02-30 or 2025-02-29 while accepting leap days like 2028-02-29.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [year, month, day] = trimmed.split('-').map(Number);
  if (year < 1950 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Parses a valid ISO date string (YYYY-MM-DD) into a UTC midnight Date, or null if invalid.
 */
export function parseIsoDateUtc(value) {
  if (!isValidIsoDate(value)) return null;
  const [year, month, day] = value.trim().split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Returns today's ISO date string (YYYY-MM-DD) in UTC.
 */
export function todayIsoUtc() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Computes signed whole days from `startIso` to `endIso` (end - start).
 * Returns null if either date is invalid.
 */
export function diffDaysIso(startIso, endIso) {
  const start = parseIsoDateUtc(startIso);
  const end = parseIsoDateUtc(endIso);
  if (!start || !end) return null;
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

/**
 * Adds a signed integer number of calendar days to an ISO date string.
 */
export function addDaysIso(isoDate, days) {
  const base = parseIsoDateUtc(isoDate);
  if (!base || !Number.isFinite(days)) return '';
  const shifted = new Date(base.getTime() + Math.trunc(days) * 86400000);
  return shifted.toISOString().slice(0, 10);
}

/**
 * Strictly validates official Indian government HTTPS URLs (.gov.in or .nic.in).
 * Rejects plain HTTP, embedded credentials, javascript:/data:/file: schemes, and non-gov lookalike hosts.
 */
export function isOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix) && host.length > suffix.length);
  } catch {
    return false;
  }
}

export function createDefaultProfile() {
  return {
    stateId: 'delhi_nct',
    districtLabel: '',
    departmentScope: 'zone_health',
    workflowGoal: 'annual_renewal',
    businessCategory: 'general_retail',
    areaBand: 'under_500_sqft',
    occupancyType: 'rented',
    usesInstalledPower: false,
    handlesHazardousOrFlammable: false,
    servesPreparedFood: false,
    expiryDate: '2027-03-31',
    inspectionDate: '',
    noticeIssuedDate: '',
    noticeDueDate: '',
    maskedReferenceHint: '',
    simulateOutdatedSources: false,
    simulateUnavailableSources: false,
    sessionOnlyMode: false,
    localNote: '',
  };
}

/**
 * Normalizes and validates user-selected tracker profile fields against schema allow-lists.
 */
export function validateProfile(raw = {}, validStateIds = []) {
  const defaults = createDefaultProfile();
  const errors = [];
  const stateSet = new Set(validStateIds);
  const input = raw && typeof raw === 'object' ? raw : {};

  const stateId =
    stateSet.size > 0
      ? stateSet.has(input.stateId)
        ? input.stateId
        : 'other_unlisted'
      : typeof input.stateId === 'string' && input.stateId.trim()
        ? input.stateId.trim()
        : defaults.stateId;

  const departmentScope = DEPARTMENT_SCOPES.includes(input.departmentScope)
    ? input.departmentScope
    : defaults.departmentScope;
  const workflowGoal = WORKFLOW_GOALS.includes(input.workflowGoal)
    ? input.workflowGoal
    : defaults.workflowGoal;
  const businessCategory = BUSINESS_CATEGORIES.includes(input.businessCategory)
    ? input.businessCategory
    : defaults.businessCategory;
  const areaBand = AREA_BANDS.includes(input.areaBand)
    ? input.areaBand
    : defaults.areaBand;
  const occupancyType = OCCUPANCY_TYPES.includes(input.occupancyType)
    ? input.occupancyType
    : defaults.occupancyType;

  const expiryDate = typeof input.expiryDate === 'string' ? input.expiryDate.trim() : defaults.expiryDate;
  if (expiryDate && !isValidIsoDate(expiryDate)) {
    errors.push('Licence expiry date must be a real calendar date in YYYY-MM-DD format.');
  }

  const inspectionDate = typeof input.inspectionDate === 'string' ? input.inspectionDate.trim() : '';
  if (inspectionDate && !isValidIsoDate(inspectionDate)) {
    errors.push('Scheduled inspection date must be a real calendar date in YYYY-MM-DD format.');
  }

  const noticeIssuedDate = typeof input.noticeIssuedDate === 'string' ? input.noticeIssuedDate.trim() : '';
  if (noticeIssuedDate && !isValidIsoDate(noticeIssuedDate)) {
    errors.push('Deficiency notice issue date must be a real calendar date in YYYY-MM-DD format.');
  }

  const noticeDueDate = typeof input.noticeDueDate === 'string' ? input.noticeDueDate.trim() : '';
  if (noticeDueDate && !isValidIsoDate(noticeDueDate)) {
    errors.push('Deficiency response due date must be a real calendar date in YYYY-MM-DD format.');
  }
  if (
    noticeIssuedDate &&
    noticeDueDate &&
    isValidIsoDate(noticeIssuedDate) &&
    isValidIsoDate(noticeDueDate) &&
    diffDaysIso(noticeIssuedDate, noticeDueDate) < 0
  ) {
    errors.push('Deficiency response due date cannot be earlier than the notice issue date.');
  }

  return {
    valid: errors.length === 0,
    errors,
    profile: {
      stateId,
      districtLabel: typeof input.districtLabel === 'string' ? input.districtLabel.slice(0, 80) : '',
      departmentScope,
      workflowGoal,
      businessCategory,
      areaBand,
      occupancyType,
      usesInstalledPower: Boolean(input.usesInstalledPower),
      handlesHazardousOrFlammable: Boolean(input.handlesHazardousOrFlammable),
      servesPreparedFood: Boolean(input.servesPreparedFood),
      expiryDate: expiryDate && isValidIsoDate(expiryDate) ? expiryDate : '',
      inspectionDate: inspectionDate && isValidIsoDate(inspectionDate) ? inspectionDate : '',
      noticeIssuedDate: noticeIssuedDate && isValidIsoDate(noticeIssuedDate) ? noticeIssuedDate : '',
      noticeDueDate: noticeDueDate && isValidIsoDate(noticeDueDate) ? noticeDueDate : '',
      maskedReferenceHint:
        typeof input.maskedReferenceHint === 'string' ? input.maskedReferenceHint.slice(0, 40) : '',
      simulateOutdatedSources: Boolean(input.simulateOutdatedSources),
      simulateUnavailableSources: Boolean(input.simulateUnavailableSources),
      sessionOnlyMode: Boolean(input.sessionOnlyMode),
      localNote: typeof input.localNote === 'string' ? input.localNote.slice(0, 1200) : '',
    },
  };
}

/**
 * Validates a deficiency notice item entered by the user.
 */
export function validateDeficiencyItem(item = {}) {
  const errors = [];
  const rawCode = typeof item.code === 'string' ? item.code.trim() : '';
  const rawSummary = typeof item.summary === 'string' ? item.summary.trim() : '';
  const rawDueDate = typeof item.dueDate === 'string' ? item.dueDate.trim() : '';
  const status = DEFICIENCY_STATUSES.includes(item.status) ? item.status : 'open';

  if (!rawSummary || rawSummary.length < 5) {
    errors.push('Describe the deficiency requirement in at least 5 characters.');
  }
  if (rawDueDate && !isValidIsoDate(rawDueDate)) {
    errors.push('Deficiency due date must be a valid YYYY-MM-DD date.');
  }
  if (rawCode.length > 40) {
    errors.push('Notice item code must be 40 characters or fewer.');
  }

  return {
    valid: errors.length === 0,
    errors,
    item: {
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 48) : '',
      code: rawCode.slice(0, 40),
      summary: rawSummary.slice(0, 300),
      dueDate: rawDueDate && isValidIsoDate(rawDueDate) ? rawDueDate : '',
      status,
      note: typeof item.note === 'string' ? item.note.slice(0, 400) : '',
    },
  };
}
