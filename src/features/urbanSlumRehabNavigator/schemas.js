/**
 * @file schemas.js
 * @description Pure schema validators and normalizers for jurisdiction records,
 * ward-wise links, versioned notices, objection-window inputs, user-entered
 * private reference entries, and persisted local drafts (#6439).
 */

import { detectSensitiveInfo, isOfficialGovUrl, redactSensitiveInfo } from './privacy.js';

export const ALLOWED_RULE_TIERS = Object.freeze(['verified_rule', 'local_update']);
export const ALLOWED_FRESHNESS_OVERRIDES = Object.freeze([
  'current',
  'stale',
  'unavailable',
  'conflicting',
  'unverified',
  'superseded',
]);
export const ALLOWED_STAGE_IDS = Object.freeze([
  'survey',
  'eligibility',
  'draft_list',
  'objection',
  'allotment',
]);
export const ALLOWED_USER_RECORD_TYPES = Object.freeze([
  'survey_slip',
  'eligibility_record',
  'draft_list',
  'objection_filing',
  'final_list',
  'allotment_comm',
  'hearing_notice',
]);
export const ALLOWED_VERIFICATION_SCOPES = Object.freeze([
  'ward_specific',
  'zone_office',
  'city_portal',
  'state_portal',
  'national_portal',
]);

export const DRAFT_SCHEMA_VERSION = 1;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate a strict calendar ISO date (YYYY-MM-DD).
 * Rejects impossible dates like 2026-02-30.
 *
 * @param {string} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

/**
 * Return difference in whole calendar days (toIso - fromIso), or null if invalid.
 */
export function diffIsoDays(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [y1, m1, d1] = fromIso.trim().split('-').map(Number);
  const [y2, m2, d2] = toIso.trim().split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86400000);
}

/**
 * Add whole calendar days to an ISO date string.
 */
export function addIsoDays(isoDate, days) {
  if (!isValidIsoDate(isoDate) || !Number.isInteger(days)) return '';
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear()).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function validateOfficialSource(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source must be an object.'] };
  }
  if (!source.label || typeof source.label !== 'string' || !source.label.trim()) {
    errors.push('Source label is required.');
  }
  const urlCheck = isOfficialGovUrl(source.url);
  if (!urlCheck.valid) {
    errors.push(`Source URL invalid (${urlCheck.reason}).`);
  }
  if (!source.jurisdiction || typeof source.jurisdiction !== 'string' || !source.jurisdiction.trim()) {
    errors.push('Source jurisdiction is required.');
  }
  if (source.lastVerifiedAt !== null && source.lastVerifiedAt !== undefined && !isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('Source lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }
  if (source.sourceStatus && !ALLOWED_FRESHNESS_OVERRIDES.includes(source.sourceStatus)) {
    errors.push(`Invalid sourceStatus "${source.sourceStatus}".`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Jurisdiction record must be an object.'] };
  }
  for (const field of ['id', 'state', 'district', 'department', 'authorityName', 'jurisdictionLabel']) {
    if (!record[field] || typeof record[field] !== 'string' || !record[field].trim()) {
      errors.push(`Missing required field "${field}".`);
    }
  }
  if (!Array.isArray(record.serviceTracks) || record.serviceTracks.length === 0) {
    errors.push('At least one serviceTrack is required.');
  }
  if (!Array.isArray(record.sources) || record.sources.length === 0) {
    errors.push('At least one official source is required.');
  } else {
    record.sources.forEach((src, idx) => {
      const check = validateOfficialSource(src);
      if (!check.valid) {
        errors.push(`sources[${idx}]: ${check.errors.join(' ')}`);
      }
    });
  }
  if (record.lastVerifiedAt !== null && record.lastVerifiedAt !== undefined && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }
  if (record.sourceStatus && !ALLOWED_FRESHNESS_OVERRIDES.includes(record.sourceStatus)) {
    errors.push(`Invalid sourceStatus "${record.sourceStatus}".`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateWardLink(ward) {
  const errors = [];
  if (!ward || typeof ward !== 'object') {
    return { valid: false, errors: ['Ward link entry must be an object.'] };
  }
  for (const field of ['id', 'authorityId', 'state', 'district', 'wardLabel', 'officeRole']) {
    if (!ward[field] || typeof ward[field] !== 'string' || !ward[field].trim()) {
      errors.push(`Missing required field "${field}".`);
    }
  }
  const urlCheck = isOfficialGovUrl(ward.portalUrl);
  if (!urlCheck.valid) {
    errors.push(`Ward portalUrl invalid (${urlCheck.reason}).`);
  }
  if (ward.statusUrl) {
    const statusCheck = isOfficialGovUrl(ward.statusUrl);
    if (!statusCheck.valid) {
      errors.push(`Ward statusUrl invalid (${statusCheck.reason}).`);
    }
  }
  if (!ALLOWED_VERIFICATION_SCOPES.includes(ward.verificationScope)) {
    errors.push(`Invalid verificationScope "${ward.verificationScope}".`);
  }
  if (ward.lastVerifiedAt !== null && ward.lastVerifiedAt !== undefined && !isValidIsoDate(ward.lastVerifiedAt)) {
    errors.push('Ward lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateNoticeRecord(notice) {
  const errors = [];
  if (!notice || typeof notice !== 'object') {
    return { valid: false, errors: ['Notice record must be an object.'] };
  }
  for (const field of ['id', 'noticeSeriesId', 'versionLabel', 'title', 'state', 'authorityId', 'jurisdictionLabel', 'summary']) {
    if (!notice[field] || typeof notice[field] !== 'string' || !notice[field].trim()) {
      errors.push(`Missing required field "${field}".`);
    }
  }
  if (!Number.isInteger(notice.versionNumber) || notice.versionNumber < 1) {
    errors.push('versionNumber must be a positive integer.');
  }
  if (!ALLOWED_RULE_TIERS.includes(notice.ruleTier)) {
    errors.push(`ruleTier must be one of ${ALLOWED_RULE_TIERS.join(', ')}.`);
  }
  if (!ALLOWED_STAGE_IDS.includes(notice.stageId)) {
    errors.push(`Invalid stageId "${notice.stageId}".`);
  }
  if (!isValidIsoDate(notice.publishedAt)) {
    errors.push('publishedAt must be a valid YYYY-MM-DD date.');
  }
  if (notice.effectiveAt && !isValidIsoDate(notice.effectiveAt)) {
    errors.push('effectiveAt must be a valid YYYY-MM-DD date.');
  }
  if (isValidIsoDate(notice.publishedAt) && isValidIsoDate(notice.effectiveAt)) {
    if (diffIsoDays(notice.publishedAt, notice.effectiveAt) < 0) {
      errors.push('effectiveAt cannot be earlier than publishedAt.');
    }
  }
  if (notice.objectionDeadline && !isValidIsoDate(notice.objectionDeadline)) {
    errors.push('objectionDeadline must be a valid YYYY-MM-DD date.');
  }
  if (isValidIsoDate(notice.publishedAt) && isValidIsoDate(notice.objectionDeadline)) {
    if (diffIsoDays(notice.publishedAt, notice.objectionDeadline) < 0) {
      errors.push('objectionDeadline cannot be earlier than publishedAt.');
    }
  }
  if (notice.lastVerifiedAt !== null && notice.lastVerifiedAt !== undefined && !isValidIsoDate(notice.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date or null.');
  }
  if (notice.supersededBy && notice.supersededBy === notice.id) {
    errors.push('supersededBy cannot reference the notice itself.');
  }
  if (notice.sourceStatus && !ALLOWED_FRESHNESS_OVERRIDES.includes(notice.sourceStatus)) {
    errors.push(`Invalid sourceStatus "${notice.sourceStatus}".`);
  }
  const urlCheck = isOfficialGovUrl(notice.sourceUrl);
  if (!urlCheck.valid) {
    errors.push(`Notice sourceUrl invalid (${urlCheck.reason}).`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateObjectionWindowInput(input) {
  const fieldErrors = {};
  const noticeDate = typeof input?.noticeDate === 'string' ? input.noticeDate.trim() : '';
  const asOfDate = typeof input?.asOfDate === 'string' ? input.asOfDate.trim() : '';
  const explicitDeadline =
    typeof input?.explicitDeadline === 'string' ? input.explicitDeadline.trim() : '';

  if (!isValidIsoDate(noticeDate)) {
    fieldErrors.noticeDate = 'Enter a valid official notice publication date (YYYY-MM-DD).';
  }
  if (!isValidIsoDate(asOfDate)) {
    fieldErrors.asOfDate = 'Enter a valid reference date to check against (YYYY-MM-DD).';
  }

  const windowDaysNum = Number(input?.windowDays);
  if (!Number.isInteger(windowDaysNum) || windowDaysNum < 1 || windowDaysNum > 365) {
    fieldErrors.windowDays = 'Objection window must be a whole number between 1 and 365 days.';
  }

  const bufferRaw = input?.holidayBufferDays === '' || input?.holidayBufferDays === undefined
    ? 0
    : Number(input.holidayBufferDays);
  if (!Number.isInteger(bufferRaw) || bufferRaw < 0 || bufferRaw > 60) {
    fieldErrors.holidayBufferDays = 'Optional holiday/extension buffer must be a whole number between 0 and 60 days.';
  }

  if (explicitDeadline) {
    if (!isValidIsoDate(explicitDeadline)) {
      fieldErrors.explicitDeadline = 'Explicit deadline must be a valid YYYY-MM-DD date.';
    } else if (isValidIsoDate(noticeDate) && diffIsoDays(noticeDate, explicitDeadline) < 0) {
      fieldErrors.explicitDeadline = 'Explicit deadline cannot be earlier than the notice publication date.';
    }
  }

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    normalized: {
      noticeDate,
      asOfDate,
      windowDays: Number.isInteger(windowDaysNum) ? windowDaysNum : 0,
      holidayBufferDays: Number.isInteger(bufferRaw) ? bufferRaw : 0,
      explicitDeadline,
    },
  };
}

export function validateUserReferenceEntry(input) {
  const fieldErrors = {};
  const label = typeof input?.label === 'string' ? input.label.trim() : '';
  const projectKey = typeof input?.projectKey === 'string' ? input.projectKey.trim() : '';
  const referenceCode = typeof input?.referenceCode === 'string' ? input.referenceCode.trim() : '';
  const recordType = typeof input?.recordType === 'string' ? input.recordType.trim() : '';
  const stageId = typeof input?.stageId === 'string' ? input.stageId.trim() : '';
  const state = typeof input?.state === 'string' ? input.state.trim() : '';
  const wardLabel = typeof input?.wardLabel === 'string' ? input.wardLabel.trim() : '';
  const eventDate = typeof input?.eventDate === 'string' ? input.eventDate.trim() : '';
  const deadlineDate = typeof input?.deadlineDate === 'string' ? input.deadlineDate.trim() : '';
  const eligibilityNote = typeof input?.eligibilityNote === 'string' ? input.eligibilityNote.trim() : '';
  const noticeUrl = typeof input?.noticeUrl === 'string' ? input.noticeUrl.trim() : '';

  if (!label || label.length < 3) {
    fieldErrors.label = 'Enter a short non-personal description (at least 3 characters).';
  } else if (label.length > 140) {
    fieldErrors.label = 'Keep the description under 140 characters.';
  }
  if (!ALLOWED_USER_RECORD_TYPES.includes(recordType)) {
    fieldErrors.recordType = 'Choose a valid record type.';
  }
  if (!ALLOWED_STAGE_IDS.includes(stageId)) {
    fieldErrors.stageId = 'Choose a valid workflow stage.';
  }
  if (eventDate && !isValidIsoDate(eventDate)) {
    fieldErrors.eventDate = 'Use a valid YYYY-MM-DD date or leave blank.';
  }
  if (deadlineDate) {
    if (!isValidIsoDate(deadlineDate)) {
      fieldErrors.deadlineDate = 'Use a valid YYYY-MM-DD date or leave blank.';
    } else if (eventDate && isValidIsoDate(eventDate) && diffIsoDays(eventDate, deadlineDate) < 0) {
      fieldErrors.deadlineDate = 'Deadline date cannot be earlier than the record/notice date.';
    }
  }
  if (eligibilityNote.length > 500) {
    fieldErrors.eligibilityNote = 'Keep private notes under 500 characters.';
  }
  if (referenceCode.length > 80) {
    fieldErrors.referenceCode = 'Reference code must be 80 characters or fewer.';
  }
  if (projectKey.length > 60) {
    fieldErrors.projectKey = 'Project/cluster alias must be 60 characters or fewer.';
  }

  let urlWarning = '';
  if (noticeUrl) {
    const check = isOfficialGovUrl(noticeUrl);
    if (!check.valid) {
      fieldErrors.noticeUrl = `Notice link rejected: ${check.reason}`;
      urlWarning = check.reason;
    }
  }

  const combinedText = [label, projectKey, referenceCode, wardLabel, eligibilityNote].join(' ');
  const piiCategories = detectSensitiveInfo(combinedText);

  return {
    valid: Object.keys(fieldErrors).length === 0,
    fieldErrors,
    piiCategories,
    urlWarning,
    sanitized: {
      label: redactSensitiveInfo(label),
      projectKey: redactSensitiveInfo(projectKey),
      referenceCode: redactSensitiveInfo(referenceCode),
      recordType,
      stageId,
      state: redactSensitiveInfo(state),
      wardLabel: redactSensitiveInfo(wardLabel),
      eventDate,
      deadlineDate,
      eligibilityNote: redactSensitiveInfo(eligibilityNote),
      noticeUrl: noticeUrl && !fieldErrors.noticeUrl ? new URL(noticeUrl).toString() : '',
      entrySource: 'user_entered',
    },
  };
}

export function createEmptyDraft(defaultAsOfDate = '2026-12-29') {
  return {
    schemaVersion: DRAFT_SCHEMA_VERSION,
    activeStageId: 'survey',
    checkedDocIds: [],
    userEntries: [],
    filters: {
      state: 'all',
      district: 'all',
      department: 'all',
      serviceTrack: 'all',
      ward: 'all',
      stageId: 'all',
      ruleTier: 'all',
      freshness: 'all',
      includeSuperseded: false,
      query: '',
    },
    objectionCalc: {
      noticeDate: '',
      windowDays: '30',
      holidayBufferDays: '0',
      explicitDeadline: '',
      asOfDate: defaultAsOfDate,
    },
    preferences: {
      lowBandwidth: false,
      sessionOnly: false,
    },
    sampleLoaded: false,
    updatedAt: null,
  };
}

export function normalizeDraftState(raw, defaultAsOfDate = '2026-12-29') {
  const base = createEmptyDraft(defaultAsOfDate);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { draft: base, recovered: true, reason: 'Saved draft was unreadable and reset safely.' };
  }
  if (raw.schemaVersion !== DRAFT_SCHEMA_VERSION) {
    return {
      draft: base,
      recovered: true,
      reason: `Saved draft schema version (${String(raw.schemaVersion ?? 'missing')}) differed from v${DRAFT_SCHEMA_VERSION} and was reset safely.`,
    };
  }

  const activeStageId = ALLOWED_STAGE_IDS.includes(raw.activeStageId)
    ? raw.activeStageId
    : base.activeStageId;

  const checkedDocIds = Array.isArray(raw.checkedDocIds)
    ? [...new Set(raw.checkedDocIds.filter((id) => typeof id === 'string' && id.trim().length > 0))]
    : [];

  const userEntries = Array.isArray(raw.userEntries)
    ? raw.userEntries
        .filter((entry) => entry && typeof entry === 'object' && typeof entry.id === 'string')
        .map((entry) => {
          const check = validateUserReferenceEntry(entry);
          return {
            id: entry.id,
            createdAt: typeof entry.createdAt === 'string' ? entry.createdAt : defaultAsOfDate,
            isSyntheticSample: Boolean(entry.isSyntheticSample),
            ...check.sanitized,
            recordType: ALLOWED_USER_RECORD_TYPES.includes(entry.recordType)
              ? entry.recordType
              : 'survey_slip',
            stageId: ALLOWED_STAGE_IDS.includes(entry.stageId) ? entry.stageId : 'survey',
          };
        })
    : [];

  const rawFilters = raw.filters && typeof raw.filters === 'object' ? raw.filters : {};
  const filters = {
    state: typeof rawFilters.state === 'string' ? rawFilters.state : 'all',
    district: typeof rawFilters.district === 'string' ? rawFilters.district : 'all',
    department: typeof rawFilters.department === 'string' ? rawFilters.department : 'all',
    serviceTrack: typeof rawFilters.serviceTrack === 'string' ? rawFilters.serviceTrack : 'all',
    ward: typeof rawFilters.ward === 'string' ? rawFilters.ward : 'all',
    stageId: typeof rawFilters.stageId === 'string' ? rawFilters.stageId : 'all',
    ruleTier: typeof rawFilters.ruleTier === 'string' ? rawFilters.ruleTier : 'all',
    freshness: typeof rawFilters.freshness === 'string' ? rawFilters.freshness : 'all',
    includeSuperseded: Boolean(rawFilters.includeSuperseded),
    query: typeof rawFilters.query === 'string' ? redactSensitiveInfo(rawFilters.query).slice(0, 120) : '',
  };

  const rawCalc = raw.objectionCalc && typeof raw.objectionCalc === 'object' ? raw.objectionCalc : {};
  const objectionCalc = {
    noticeDate: typeof rawCalc.noticeDate === 'string' ? rawCalc.noticeDate : '',
    windowDays: typeof rawCalc.windowDays === 'string' || typeof rawCalc.windowDays === 'number'
      ? String(rawCalc.windowDays)
      : '30',
    holidayBufferDays: typeof rawCalc.holidayBufferDays === 'string' || typeof rawCalc.holidayBufferDays === 'number'
      ? String(rawCalc.holidayBufferDays)
      : '0',
    explicitDeadline: typeof rawCalc.explicitDeadline === 'string' ? rawCalc.explicitDeadline : '',
    asOfDate: isValidIsoDate(rawCalc.asOfDate) ? rawCalc.asOfDate : defaultAsOfDate,
  };

  const rawPrefs = raw.preferences && typeof raw.preferences === 'object' ? raw.preferences : {};
  const preferences = {
    lowBandwidth: Boolean(rawPrefs.lowBandwidth),
    sessionOnly: Boolean(rawPrefs.sessionOnly),
  };

  return {
    draft: {
      schemaVersion: DRAFT_SCHEMA_VERSION,
      activeStageId,
      checkedDocIds,
      userEntries,
      filters,
      objectionCalc,
      preferences,
      sampleLoaded: Boolean(raw.sampleLoaded),
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    },
    recovered: false,
    reason: '',
  };
}
