/**
 * Disability-Related Examination Accommodation Request Builder for Students (#3291).
 *
 * Capture exam authority, examination type and requested accommodation locally.
 * Explain documentation and submission windows only from that authority's rules.
 * Generate an editable request checklist and follow-up tracker.
 * Avoid deciding medical eligibility or storing disability records by default.
 */

import {
  ACCOMMODATION_SERVICE_TYPES,
  EXAM_AUTHORITIES,
  EXAM_ACCOMMODATION_RULES,
  JOURNEY_STAGES,
  NON_GUARANTEE_DISCLAIMER,
  STALE_SOURCE_MAX_AGE_DAYS,
} from '../data/examAccommodationData.js';

export const REQUEST_BUILDER_STAGES = Object.freeze([
  { id: 'select_authority', label: '1. Select Exam Authority', shortLabel: '1. Authority', },
  { id: 'select-exam', label: '2. Select Examination', shortLabel: '2. Exam', },
  { id: 'select-accommodation', label: '3. Select Accommodation', shortLabel: '3. Accommodation', },
  { id: 'check-documents', label: '4. Check Documents', shortLabel: '4. Docs', },
  { id: 'submit-request', label: '5. Submit Request', shortLabel: '5. Submit', },
  { id: 'track-decision', label: '6. Track Decision', shortLabel: '6. Decision', },
]);

export const REQUEST_STAGE_OPTS = Object.freeze([
  { id: 'not_started', label: 'Not started' },
  { id: 'docs_preparing', label: 'Documents being prepared' },
  { id: 'submitted', label: 'Submitted' },
  { id: 'clarification', label: 'Clarification requested' },
  { id: 'approved', label: 'Approved or declined' },
]);

/**
 * Build a record capturing authority, exam, accommodation and checklist state.
 */
export function buildRecord({
  authority = '',
  examYear = '',
  serviceType = '',
  notes = '',
  checklist = [],
  requestStage = 'not_started',
  followUpDate = '',
} = {}) {
  return {
    authority,
    examYear,
    serviceType,
    notes,
    checklist, // array of { id, completed }
    requestStage,
    followUpDate,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Filter rules for the selected authority and exam year, returning
 * provenance + the matching rule(s). Returns null if no match.
 */
export function getRulesForAuthority({ authorityId, examYear } = {}) {
  if (!authorityId) return null;
  const authority = EXAM_AUTHORITIES.find((a) => a.id === authorityId);
  if (!authority) return null;

  const rules = EXAM_ACCOMMODATION_RULES.filter(
    (r) => r.authorityId === authorityId && r.examYear === examYear
  );

  return {
    authority,
    rules: rules.map((rule) => ({
      ...rule,
      provenance: evaluateRuleProvenanceAndStatus(rule),
    })),
  };
}

/**
 * Get the advance request window text for the selected authority+exam.
 */
export function getAdvanceRequestWindow({ authorityId, examYear }) {
  const authority = EXAM_AUTHORITIES.find((a) => a.id === authorityId);
  if (!authority) return 'Select an examination authority first.';

  const rule = EXAM_ACCOMMODATION_RULES.find(
    (r) => r.authorityId === authorityId && r.examYear === examYear
  );
  if (!rule) return 'No rules found for this authority and exam year.';

  return rule.advanceRequestWindow || 'Not specified in rules.';
}

/**
 * Get the document checklist for the selected authority+exam.
 */
export function getDocumentChecklist({ authorityId, examYear }) {
  const authority = EXAM_AUTHORITIES.find((a) => a.id === authorityId);
  if (!authority) return [];

  const rule = EXAM_ACCOMMODATION_RULES.find(
    (r) => r.authorityId === authorityId && r.examYear === examYear
  );
  if (!rule) return [];

  return rule.documentChecklist || [];
}

/**
 * Get the privacy notice for the selected authority.
 */
export function getPrivacyNotice() {
  return NON_GUARANTEE_DISCLAIMER;
}

/**
 * Evaluate rule provenance (reuses service function logic simplified here).
 */
export function evaluateRuleProvenanceAndStatus(rule, nowMs = Date.now()) {
  if (!rule || typeof rule !== 'object') {
    return {
      effectiveStatus: 'unavailable',
      isExpired: false,
      isStaleSource: true,
      isStaleLink: true,
      hasChangedNotice: false,
      hasConflict: false,
      hasMissingData: true,
      missingFields: ['Rule payload is missing'],
      ageDays: null,
      reason: 'missing_rule_object',
    };
  }

  const missingFields = Array.isArray(rule.unavailableFields)
    ? [...rule.unavailableFields]
    : [];
  if (!rule.officialSource?.url) missingFields.push('Official source URL');
  if (!rule.officialSource?.verifiedAt) missingFields.push('Verification timestamp');
  if (!rule.examYear) missingFields.push('Exam year');

  const hasOfficialUrl =
    rule.officialSource?.url &&
    rule.officialSource.url.startsWith('https://');
  const isStaleLink = Boolean(rule.staleLink) || (!hasOfficialUrl && !!rule.officialSource?.url);

  const verifiedAt = rule.officialSource?.verifiedAt;
  let ageDays = null;
  let isStaleSource = true;

  if (verifiedAt) {
    const verifiedMs = new Date(verifiedAt).getTime();
    ageDays = Math.floor((nowMs - verifiedMs) / (1000 * 60 * 60 * 24));
    isStaleSource = ageDays > (STALE_SOURCE_MAX_AGE_DAYS || 180);
  }

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const pastEffectiveTo = isValidIsoDate(rule.effectiveTo) && todayIso > rule.effectiveTo;
  const beforeEffectiveFrom = isValidIsoDate(rule.effectiveFrom) && todayIso < rule.effectiveFrom;
  const isExpired = rule.status === 'expired' || isStaleSource || pastEffectiveTo;
  const hasChangedNotice = Boolean(rule.changedNotice) || rule.status === 'changed_notice';
  const hasConflict =
    Boolean(rule.conflictGroupId && rule.status === 'conflicting') ||
    Boolean(rule.conflictSummary);

  let effectiveStatus;
  if (rule.status === 'unavailable' || (!rule.officialSource?.url && !isValidIsoTimestamp(verifiedAt))) {
    effectiveStatus = 'unavailable';
  } else if (isExpired) {
    effectiveStatus = 'expired';
  } else if (isStaleLink) {
    effectiveStatus = 'stale_link';
  } else if (hasConflict) {
    effectiveStatus = 'conflicting';
  } else if (hasChangedNotice) {
    effectiveStatus = 'changed_notice';
  } else if (beforeEffectiveFrom) {
    effectiveStatus = 'changed_notice';
  } else {
    effectiveStatus = 'verified';
  }

  return {
    effectiveStatus,
    isExpired,
    isStaleSource,
    isStaleLink,
    hasChangedNotice,
    hasConflict,
    hasMissingData: missingFields.length > 0,
    beforeEffectiveFrom,
    missingFields: [...new Set(missingFields)],
    ageDays,
    reason: isExpired
      ? pastEffectiveTo
        ? 'effective_window_closed'
        : 'stale_over_180_days'
      : isStaleLink
        ? 'stale_or_non_official_link'
        : hasConflict
          ? 'conflicting_board_and_baseline_rule'
          : hasChangedNotice
            ? 'changed_official_notice'
            : effectiveStatus === 'unavailable'
              ? 'missing_official_source'
              : 'verified_within_window',
  };
}

/**
 * Simple ISO date validator (mirrors service helper).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Simple ISO timestamp validator.
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (isValidIsoDate(value)) return true;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.valueOf());
}

/**
 * Check for forbidden sensitive data (mirrors service helper).
 */
export function hasForbiddenSensitiveData(input) {
  const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
  const PAN_RE = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
  const PHONE_RE = /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)/;
  const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  const CREDENTIAL_RE = /\b(?:otp|one[\s-]*time[\s-]*password|password|passcode|pin\s*code|secret\s*key|biometric|fingerprint|iris)\b/i;

  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  return (
    AADHAAR_RE.test(text) ||
    PAN_RE.test(text) ||
    PHONE_RE.test(text) ||
    EMAIL_RE.test(text) ||
    CREDENTIAL_RE.test(text)
  );
}