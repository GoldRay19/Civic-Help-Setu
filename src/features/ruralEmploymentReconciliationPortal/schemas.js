/**
 * @file schemas.js
 * @description Structured data models, role definitions, enums, and validators
 * for the State Rural Employment Work Demand, Muster Roll and Wage Delay
 * Reconciliation Portal (#5796).
 *
 * Reuses strict official-URL allowlist and ISO date validation from
 * `src/features/publicEmploymentGuaranteeGuide/schema.js` and plain-text
 * sanitization from `src/utils/safeContent.js`.
 */

import {
  DEFAULT_REFERENCE_DATE,
  parseIsoDate,
  validateOfficialUrl,
} from '../publicEmploymentGuaranteeGuide/schema.js';
import { detectSensitiveData } from '../publicEmploymentGuaranteeGuide/privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export { DEFAULT_REFERENCE_DATE, parseIsoDate, validateOfficialUrl };

export const PORTAL_ISSUE_NUMBER = 5796;

export const RECORD_TYPES = Object.freeze([
  { id: 'work_demand', label: 'Work Demand Receipt' },
  { id: 'muster_roll', label: 'Muster Roll (e-MR)' },
  { id: 'wage_delay', label: 'Wage Delay & FTO Cycle' },
  { id: 'social_audit', label: 'Social Audit & Grievance' },
]);

export const LIFECYCLE_STATES = Object.freeze([
  'active',
  'superseded',
  'withdrawn',
]);

export const VERIFICATION_STATES = Object.freeze([
  'verified',
  'stale',
  'unverified',
  'incomplete',
  'conflicting',
  'unavailable',
  'superseded',
  'withdrawn',
]);

export const RECORD_DATA_KINDS = Object.freeze({
  OFFICIAL_DISCLOSURE: 'official_disclosure',
  GUIDANCE_AWAITING_VERIFICATION: 'guidance_awaiting_verification',
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
});

export const EVENT_SOURCE_TYPES = Object.freeze([
  'official_notice',
  'citizen_entered_draft',
  'reviewer_action',
  'editorial_correction',
]);

export const USER_ROLES = Object.freeze([
  {
    id: 'citizen',
    label: 'Citizen Contributor',
    description: 'Browse disclosures, prepare local-only drafts, and suggest notice updates for review.',
  },
  {
    id: 'reviewer',
    label: 'District Reviewer',
    description: 'Check citations, flag conflicts or duplicates, and move items to review-pending status.',
  },
  {
    id: 'admin',
    label: 'State Portal Admin',
    description: 'Stage approval, rejection, superseded, or withdrawn transitions locally (no live backend write).',
  },
]);

export const SUBMISSION_STATUSES = Object.freeze([
  'submitted',
  'needs_verification',
  'flagged_conflict',
  'duplicate_suspected',
  'approved_local_preview',
  'rejected',
  'superseded',
  'withdrawn',
]);

export const WORKFLOW_STEPS = Object.freeze([
  { id: 1, key: 'jurisdiction', label: 'Jurisdiction & Type' },
  { id: 2, key: 'demand', label: 'Work Demand Facts' },
  { id: 3, key: 'muster_wage', label: 'Muster Roll & Wage' },
  { id: 4, key: 'review', label: 'Review & Export' },
]);

export const SORT_OPTIONS = Object.freeze([
  { id: 'freshness_priority', label: 'Needs attention first' },
  { id: 'last_verified_desc', label: 'Recently verified' },
  { id: 'publication_desc', label: 'Newest notice date' },
  { id: 'title_asc', label: 'Title (A–Z)' },
]);

const RECORD_TYPE_SET = new Set(RECORD_TYPES.map((t) => t.id));
const LIFECYCLE_SET = new Set(LIFECYCLE_STATES);
const DATA_KIND_SET = new Set(Object.values(RECORD_DATA_KINDS));
const EVENT_SOURCE_SET = new Set(EVENT_SOURCE_TYPES);
const ROLE_SET = new Set(USER_ROLES.map((r) => r.id));
const SUBMISSION_STATUS_SET = new Set(SUBMISSION_STATUSES);

const ROLE_ALLOWED_TRANSITIONS = Object.freeze({
  citizen: Object.freeze({
    submitted: ['withdrawn'],
  }),
  reviewer: Object.freeze({
    submitted: ['needs_verification', 'flagged_conflict', 'duplicate_suspected'],
    needs_verification: ['flagged_conflict', 'duplicate_suspected'],
    duplicate_suspected: ['needs_verification', 'flagged_conflict'],
    flagged_conflict: ['needs_verification'],
  }),
  admin: Object.freeze({
    submitted: ['needs_verification', 'flagged_conflict', 'duplicate_suspected', 'approved_local_preview', 'rejected'],
    needs_verification: ['approved_local_preview', 'flagged_conflict', 'duplicate_suspected', 'rejected'],
    flagged_conflict: ['needs_verification', 'approved_local_preview', 'rejected', 'withdrawn'],
    duplicate_suspected: ['needs_verification', 'rejected', 'superseded'],
    approved_local_preview: ['superseded', 'withdrawn', 'flagged_conflict'],
    rejected: ['needs_verification'],
    superseded: [],
    withdrawn: [],
  }),
});

/**
 * Checks whether a role is permitted to transition a staged submission between statuses.
 */
export function isRoleTransitionAllowed(roleId, fromStatus, toStatus) {
  if (!ROLE_SET.has(roleId)) return false;
  if (!SUBMISSION_STATUS_SET.has(fromStatus) || !SUBMISSION_STATUS_SET.has(toStatus)) return false;
  const roleTable = new Map(Object.entries(ROLE_ALLOWED_TRANSITIONS));
  const allowedByStatus = roleTable.get(roleId);
  if (!allowedByStatus) return false;
  const allowedTargets = new Map(Object.entries(allowedByStatus)).get(fromStatus) || [];
  return allowedTargets.includes(toStatus);
}

/**
 * Returns permitted next submission statuses for the current role and status.
 */
export function getAllowedNextStatuses(roleId, fromStatus) {
  if (!ROLE_SET.has(roleId) || !SUBMISSION_STATUS_SET.has(fromStatus)) return [];
  const roleTable = new Map(Object.entries(ROLE_ALLOWED_TRANSITIONS));
  const allowedByStatus = roleTable.get(roleId);
  if (!allowedByStatus) return [];
  return [...(new Map(Object.entries(allowedByStatus)).get(fromStatus) || [])];
}

/**
 * Validates an auditable status event record. Enforces no fabricated live govt status.
 */
export function validateAuditEvent(event) {
  const errors = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Event must be an object.'] };
  }
  if (!event.eventId || typeof event.eventId !== 'string') errors.push('Missing eventId.');
  if (!event.timestamp || !parseIsoDate(String(event.timestamp).slice(0, 10))) {
    errors.push(`Invalid event timestamp: ${event.timestamp}`);
  }
  if (!EVENT_SOURCE_SET.has(event.sourceType)) {
    errors.push(`Invalid event sourceType: ${event.sourceType}`);
  }
  if (!event.sourceRef || typeof event.sourceRef !== 'string') {
    errors.push('Event must include sourceRef attribution.');
  }
  if (!event.statusLabel || typeof event.statusLabel !== 'string') {
    errors.push('Event must include statusLabel.');
  }
  if (event.isLiveGovStatus === true) {
    errors.push('Events must never claim live government API status (isLiveGovStatus must be false).');
  }
  if (event.summary && detectSensitiveData(event.summary).length > 0) {
    errors.push('Event summary must not contain sensitive personal identifiers.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a reconciliation transparency record.
 */
export function validateReconciliationRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') errors.push('Missing record id.');
  if (!record.title || typeof record.title !== 'string') errors.push('Missing record title.');
  if (!RECORD_TYPE_SET.has(record.recordType)) {
    errors.push(`Invalid recordType: ${record.recordType}`);
  }
  if (!LIFECYCLE_SET.has(record.lifecycleState)) {
    errors.push(`Invalid lifecycleState: ${record.lifecycleState}`);
  }
  if (!DATA_KIND_SET.has(record.dataKind)) {
    errors.push(`Invalid dataKind: ${record.dataKind}`);
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'object') {
    errors.push('Missing jurisdiction object.');
  } else {
    for (const key of ['stateId', 'district', 'block', 'authorityId']) {
      const val = new Map(Object.entries(record.jurisdiction)).get(key);
      if (!val || typeof val !== 'string' || !val.trim()) {
        errors.push(`Missing jurisdiction.${key}.`);
      }
    }
  }
  if (!record.responsibleOffice || typeof record.responsibleOffice.name !== 'string') {
    errors.push('Missing responsibleOffice.name.');
  }
  if (record.sourceUrl !== null && !validateOfficialUrl(record.sourceUrl)) {
    errors.push(`Invalid or non-official sourceUrl: ${record.sourceUrl}`);
  }
  for (const field of ['publicationDate', 'effectiveDate', 'lastVerifiedDate']) {
    const val = new Map(Object.entries(record)).get(field);
    if (val !== null && val !== undefined && !parseIsoDate(val)) {
      errors.push(`Invalid ${field}: ${val}`);
    }
  }
  if (
    record.reviewCycleDays !== null &&
    (typeof record.reviewCycleDays !== 'number' ||
      !Number.isFinite(record.reviewCycleDays) ||
      record.reviewCycleDays <= 0)
  ) {
    errors.push(`Invalid reviewCycleDays: ${record.reviewCycleDays}`);
  }
  if (!Array.isArray(record.events) || record.events.length === 0) {
    errors.push('Record must include at least one auditable event.');
  } else {
    for (const ev of record.events) {
      const evResult = validateAuditEvent(ev);
      if (!evResult.valid) {
        errors.push(...evResult.errors.map((err) => `Event ${ev?.eventId || '?'}: ${err}`));
      }
    }
  }
  if (detectSensitiveData(record.summary || '').length > 0) {
    errors.push('Record summary contains sensitive personal data.');
  }
  if (detectSensitiveData(record.title || '').length > 0) {
    errors.push('Record title contains sensitive personal data.');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a versioned source document or notice entry.
 */
export function validateNoticeDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Document must be an object.'] };
  }
  if (!doc.id || typeof doc.id !== 'string') errors.push('Missing document id.');
  if (!doc.title || typeof doc.title !== 'string') errors.push('Missing document title.');
  if (!doc.authorityId || typeof doc.authorityId !== 'string') {
    errors.push('Missing document authorityId.');
  }
  if (!LIFECYCLE_SET.has(doc.lifecycleState)) {
    errors.push(`Invalid document lifecycleState: ${doc.lifecycleState}`);
  }
  if (doc.sourceUrl !== null && !validateOfficialUrl(doc.sourceUrl)) {
    errors.push(`Invalid document sourceUrl: ${doc.sourceUrl}`);
  }
  if (!Array.isArray(doc.versions) || doc.versions.length === 0) {
    errors.push('Document must include at least one version.');
  } else {
    for (const ver of doc.versions) {
      if (!ver.version || typeof ver.version !== 'string') {
        errors.push('Document version missing version label.');
      }
      if (ver.publicationDate !== null && !parseIsoDate(ver.publicationDate)) {
        errors.push(`Invalid version publicationDate: ${ver.publicationDate}`);
      }
      if (ver.effectiveDate !== null && !parseIsoDate(ver.effectiveDate)) {
        errors.push(`Invalid version effectiveDate: ${ver.effectiveDate}`);
      }
      if (ver.lastVerifiedDate !== null && !parseIsoDate(ver.lastVerifiedDate)) {
        errors.push(`Invalid version lastVerifiedDate: ${ver.lastVerifiedDate}`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates each step (or all steps) of the citizen reconciliation workflow draft.
 */
export function validateWorkflowStep(stepNumber, values = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  const today = parseIsoDate(referenceDate);
  const v = values && typeof values === 'object' ? values : {};

  const checkText = (raw, label) => {
    const clean = sanitizePlainText(String(raw || ''), { max: 300, multiline: false });
    if (clean && detectSensitiveData(clean).length > 0) {
      return `${label} appears to contain personal/sensitive data. Use a non-sensitive masked label only.`;
    }
    return null;
  };

  if (stepNumber === 1 || stepNumber === 'all') {
    if (!String(v.stateId || '').trim()) {
      errors.stateId = 'Select a State / UT jurisdiction.';
    }
    if (!String(v.district || '').trim()) {
      errors.district = 'Enter or select your District (general jurisdiction name only).';
    } else {
      const piiErr = checkText(v.district, 'District');
      if (piiErr) errors.district = piiErr;
    }
    if (!RECORD_TYPE_SET.has(v.recordType)) {
      errors.recordType = 'Choose the reconciliation track that matches your issue.';
    }
    const blockErr = checkText(v.block, 'Block / Local Body');
    if (blockErr) errors.block = blockErr;
    const gpErr = checkText(v.gramPanchayat, 'Gram Panchayat');
    if (gpErr) errors.gramPanchayat = gpErr;
  }

  if (stepNumber === 2 || stepNumber === 'all') {
    const demandDateRaw = String(v.demandDate || '').trim();
    const allocDateRaw = String(v.allocationDate || '').trim();
    const parsedDemand = demandDateRaw ? parseIsoDate(demandDateRaw) : null;
    const parsedAlloc = allocDateRaw ? parseIsoDate(allocDateRaw) : null;

    if (!demandDateRaw) {
      errors.demandDate = 'Enter the date work demand was submitted (YYYY-MM-DD).';
    } else if (!parsedDemand) {
      errors.demandDate = 'Use a valid calendar date in YYYY-MM-DD format.';
    } else if (today && parsedDemand.getTime() > today.getTime()) {
      errors.demandDate = 'Demand date cannot be in the future.';
    }

    if (allocDateRaw) {
      if (!parsedAlloc) {
        errors.allocationDate = 'Use a valid allocation date in YYYY-MM-DD format or leave blank.';
      } else if (today && parsedAlloc.getTime() > today.getTime()) {
        errors.allocationDate = 'Allocation date cannot be in the future.';
      } else if (parsedDemand && parsedAlloc.getTime() < parsedDemand.getTime()) {
        errors.allocationDate = 'Allocation date cannot be earlier than the demand date.';
      }
    }

    const daysDemandedRaw = String(v.daysDemanded || '').trim();
    if (daysDemandedRaw) {
      const num = Number(daysDemandedRaw);
      if (!Number.isInteger(num) || num < 1 || num > 125) {
        errors.daysDemanded = 'Enter a whole number of days between 1 and 125.';
      }
    }

    const demandRefErr = checkText(v.demandRefLabel, 'Demand receipt reference');
    if (demandRefErr) errors.demandRefLabel = demandRefErr;
  }

  if (stepNumber === 3 || stepNumber === 'all') {
    const mrClosureRaw = String(v.musterClosureDate || '').trim();
    const wageCheckRaw = String(v.wageCheckDate || '').trim();
    const parsedClosure = mrClosureRaw ? parseIsoDate(mrClosureRaw) : null;
    const parsedWageCheck = wageCheckRaw ? parseIsoDate(wageCheckRaw) : null;

    if (v.recordType === 'muster_roll' || v.recordType === 'wage_delay') {
      if (!mrClosureRaw) {
        errors.musterClosureDate = 'Enter the muster-roll closure date (YYYY-MM-DD) for muster/wage checks.';
      }
    }
    if (mrClosureRaw) {
      if (!parsedClosure) {
        errors.musterClosureDate = 'Use a valid muster-roll closure date (YYYY-MM-DD).';
      } else if (today && parsedClosure.getTime() > today.getTime()) {
        errors.musterClosureDate = 'Muster-roll closure date cannot be in the future.';
      }
    }

    if (wageCheckRaw) {
      if (!parsedWageCheck) {
        errors.wageCheckDate = 'Use a valid date (YYYY-MM-DD) or leave blank.';
      } else if (today && parsedWageCheck.getTime() > today.getTime()) {
        errors.wageCheckDate = 'Date cannot be in the future.';
      } else if (parsedClosure && parsedWageCheck.getTime() < parsedClosure.getTime()) {
        errors.wageCheckDate = 'Wage check/credit date cannot be earlier than muster-roll closure.';
      }
    }

    const workedRaw = String(v.daysWorkedRecorded || '').trim();
    const claimedRaw = String(v.daysWorkedClaimed || '').trim();
    if (workedRaw) {
      const n = Number(workedRaw);
      if (!Number.isFinite(n) || n < 0 || n > 60) {
        errors.daysWorkedRecorded = 'Recorded days must be between 0 and 60 for a single muster cycle.';
      }
    }
    if (claimedRaw) {
      const n = Number(claimedRaw);
      if (!Number.isFinite(n) || n < 0 || n > 60) {
        errors.daysWorkedClaimed = 'Observed/claimed days must be between 0 and 60 for a single muster cycle.';
      }
    }

    const mrRefErr = checkText(v.musterRefLabel, 'Muster-roll reference');
    if (mrRefErr) errors.musterRefLabel = mrRefErr;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
