/**
 * @file schema.js
 * @description Validation schemas, enum guards, and safe normalization for the
 * Construction Worker Welfare Board Benefit Application Tracker (#7273).
 */

export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_SOURCE_DAYS = 180;

export const BENEFIT_TYPE_IDS = [
  'registration',
  'renewal',
  'education',
  'maternity',
  'pension',
  'accident',
];

export const REGISTRATION_STATUS_IDS = [
  'unregistered',
  'active',
  'lapsed_under_1yr',
  'ceased_over_1yr',
  'unknown',
];

export const APPLICATION_STAGE_IDS = [
  'draft_prep',
  'submitted',
  'verification_pending',
  'query_raised',
  'approved_disbursal',
  'rejected_or_stalled',
];

export const DATA_STATUS_IDS = [
  'verified',
  'stale',
  'unverified',
  'conflicting',
  'expired',
  'unavailable',
];

export const SOURCE_DATA_KINDS = [
  'official_reference',
  'illustrative_edge_case',
];

export const CORRECTION_ISSUE_TYPES = [
  'outdated_link',
  'rule_or_fee_changed',
  'conflicting_circular',
  'missing_state_board',
  'translation_clarity',
];

/**
 * Checks whether a value is a real calendar ISO date (`YYYY-MM-DD`).
 * Rejects impossible dates like `2026-02-30` or `2026-13-01`.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/**
 * Returns whole days from `fromDate` to `toDate` (`toDate - fromDate`).
 * Returns `null` if either date is invalid.
 */
export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) {
    return null;
  }
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const startMs = Date.UTC(fy, fm - 1, fd);
  const endMs = Date.UTC(ty, tm - 1, td);
  return Math.round((endMs - startMs) / 86400000);
}

/**
 * Validates an official source entry for transparency and provenance checks.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (typeof source.id !== 'string' || !source.id.trim()) {
    errors.push('Missing source id.');
  }
  if (typeof source.title !== 'string' || !source.title.trim()) {
    errors.push('Missing source title.');
  }
  if (typeof source.authority !== 'string' || !source.authority.trim()) {
    errors.push('Missing issuing authority.');
  }
  if (typeof source.jurisdiction !== 'string' || !source.jurisdiction.trim()) {
    errors.push('Missing jurisdiction.');
  }
  if (!DATA_STATUS_IDS.includes(source.dataStatus)) {
    errors.push('Invalid dataStatus.');
  }
  if (!SOURCE_DATA_KINDS.includes(source.dataKind)) {
    errors.push('Invalid dataKind.');
  }
  if (source.lastVerifiedDate !== null && source.lastVerifiedDate !== undefined && source.lastVerifiedDate !== '' && !isValidIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be a valid YYYY-MM-DD date or null.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates citizen inputs for eligibility & contribution checks.
 * Never accepts or stores identity numbers, phone numbers, or bank details.
 */
export function validateEligibilityInput(input = {}) {
  const errors = {};
  if (!input.boardId || typeof input.boardId !== 'string') {
    errors.boardId = 'Select a state or UT Welfare Board.';
  }
  if (!BENEFIT_TYPE_IDS.includes(input.benefitType)) {
    errors.benefitType = 'Select a valid benefit or workflow type.';
  }
  if (!REGISTRATION_STATUS_IDS.includes(input.registrationStatus)) {
    errors.registrationStatus = 'Select your current registration status.';
  }

  if (input.age !== '' && input.age !== null && input.age !== undefined) {
    const ageNum = Number(input.age);
    if (!Number.isFinite(ageNum) || !Number.isInteger(ageNum) || ageNum < 14 || ageNum > 100) {
      errors.age = 'Enter a whole-number age between 14 and 100, or leave blank if unsure.';
    }
  }

  if (input.workDaysLast12Months !== '' && input.workDaysLast12Months !== null && input.workDaysLast12Months !== undefined) {
    const daysNum = Number(input.workDaysLast12Months);
    if (!Number.isFinite(daysNum) || !Number.isInteger(daysNum) || daysNum < 0 || daysNum > 366) {
      errors.workDaysLast12Months = 'Enter construction work days between 0 and 366, or leave blank if unsure.';
    }
  }

  if (input.unpaidContributionMonths !== '' && input.unpaidContributionMonths !== null && input.unpaidContributionMonths !== undefined) {
    const gapNum = Number(input.unpaidContributionMonths);
    if (!Number.isFinite(gapNum) || !Number.isInteger(gapNum) || gapNum < 0 || gapNum > 240) {
      errors.unpaidContributionMonths = 'Enter unpaid contribution months between 0 and 240, or leave blank if unsure.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a local (device-only) application tracker entry.
 */
export function validateApplicationEntry(entry = {}, validBoardIds = []) {
  const errors = {};
  const label = typeof entry.label === 'string' ? entry.label.trim() : '';
  if (!label || label.length < 3) {
    errors.label = 'Provide a short non-personal label (at least 3 characters), e.g., "Renewal 2026".';
  } else if (label.length > 80) {
    errors.label = 'Label must be 80 characters or fewer.';
  }

  if (!entry.boardId || (validBoardIds.length > 0 && !validBoardIds.includes(entry.boardId))) {
    errors.boardId = 'Choose a valid Welfare Board.';
  }
  if (!BENEFIT_TYPE_IDS.includes(entry.benefitType)) {
    errors.benefitType = 'Choose a valid benefit type.';
  }
  if (!APPLICATION_STAGE_IDS.includes(entry.stage)) {
    errors.stage = 'Choose a valid application stage.';
  }
  if (entry.submittedDate && !isValidIsoDate(entry.submittedDate)) {
    errors.submittedDate = 'Use YYYY-MM-DD format for the submission date, or leave blank.';
  }
  if (entry.lastCheckedDate && !isValidIsoDate(entry.lastCheckedDate)) {
    errors.lastCheckedDate = 'Use YYYY-MM-DD format for the last-checked date, or leave blank.';
  }
  if (entry.submittedDate && entry.lastCheckedDate && isValidIsoDate(entry.submittedDate) && isValidIsoDate(entry.lastCheckedDate) && entry.lastCheckedDate < entry.submittedDate) {
    errors.lastCheckedDate = 'Last-checked date cannot be earlier than the submission date.';
  }
  if (entry.notes && typeof entry.notes === 'string' && entry.notes.length > 400) {
    errors.notes = 'Keep personal-free notes to 400 characters or fewer.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates a data-gap or source-correction report draft.
 */
export function validateCorrectionDraft(draft = {}) {
  const errors = {};
  if (!CORRECTION_ISSUE_TYPES.includes(draft.issueType)) {
    errors.issueType = 'Select an issue category.';
  }
  const summary = typeof draft.summary === 'string' ? draft.summary.trim() : '';
  if (summary.length < 10) {
    errors.summary = 'Describe the gap or discrepancy in at least 10 characters.';
  } else if (summary.length > 500) {
    errors.summary = 'Keep the description to 500 characters or fewer.';
  }
  if (draft.officialUrl && typeof draft.officialUrl === 'string' && draft.officialUrl.trim()) {
    const raw = draft.officialUrl.trim();
    if (!raw.startsWith('https://')) {
      errors.officialUrl = 'Only official https:// URLs are allowed.';
    }
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function createDefaultState() {
  return {
    version: 1,
    boardId: 'maharashtra',
    benefitType: 'registration',
    registrationStatus: 'unregistered',
    age: '',
    workDaysLast12Months: '',
    unpaidContributionMonths: '',
    isStudentDependentEnrolled: false,
    isMaternityClaimWithinLimit: true,
    hasMedicalOrIncidentRecord: false,
    hasRejectionOrder: false,
    checkedDocIds: [],
    applications: [],
  };
}
