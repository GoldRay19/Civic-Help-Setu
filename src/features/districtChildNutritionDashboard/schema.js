/**
 * Structured data schemas, enumerations, freshness evaluators, and validators
 * for the District Child Nutrition Centre Coverage, Growth Monitoring
 * and Referral Follow-Up Dashboard (#5797).
 */

import {
  findForbiddenKeys,
  isOfficialGovHttpsUrl,
  redactSensitiveText,
  scanForSensitiveContent,
} from './privacy.js';

export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_AFTER_DAYS = 180;
export const STORAGE_KEY = 'chs_district_child_nutrition_v1';

export const ALLOWED_TABS = Object.freeze([
  'overview',
  'directory',
  'workflow',
  'provenance',
  'history',
  'review',
]);

export const WORKFLOW_STEPS = Object.freeze([
  { id: 1, key: 'jurisdiction', label: 'Jurisdiction & Purpose' },
  { id: 2, key: 'centre', label: 'Centre & Referral Pathway' },
  { id: 3, key: 'checklist', label: 'Checklist & Safe Notes' },
  { id: 4, key: 'review', label: 'Validate & Review' },
  { id: 5, key: 'summary', label: 'Print & Export Brief' },
]);

export const RECORD_STATUSES = Object.freeze([
  'verified',
  'partial',
  'stale',
  'conflicting',
  'unverified',
  'unavailable',
]);

export const DATA_KINDS = Object.freeze(['official_reference', 'illustrative_demo']);

export const NOTICE_STATUSES = Object.freeze(['active', 'superseded', 'withdrawn']);

export const REVIEW_ROLES = Object.freeze(['citizen', 'contributor', 'reviewer', 'admin']);

export const REVIEW_STATUSES = Object.freeze([
  'pending_review',
  'needs_evidence',
  'duplicate_flagged',
  'approved_local',
  'rejected',
]);

export const ACTOR_TYPES = Object.freeze([
  'official_notice',
  'public_review',
  'system_staleness_check',
  'local_draft',
]);

export const SERVICE_CAPABILITIES = Object.freeze([
  'growth_monitoring',
  'vhsnd_convergence',
  'nrc_referral_link',
  'sam_mam_screening_info',
  'nutrition_counselling',
  'take_home_ration_info',
]);

export const FOLLOW_UP_PURPOSES = Object.freeze([
  'coverage_check',
  'routine_growth_monitoring',
  'missed_session_followup',
  'referral_pathway_followup',
]);

export const SUBMISSION_CATEGORIES = Object.freeze([
  'schedule_update',
  'office_contact_correction',
  'referral_link_update',
  'notice_superseded_or_withdrawn',
  'missing_centre_listing',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUS_SET = new Set(RECORD_STATUSES);
const DATA_KIND_SET = new Set(DATA_KINDS);
const NOTICE_STATUS_SET = new Set(NOTICE_STATUSES);
const ACTOR_SET = new Set(ACTOR_TYPES);
const CAPABILITY_SET = new Set(SERVICE_CAPABILITIES);
const PURPOSE_SET = new Set(FOLLOW_UP_PURPOSES);
const SUBMISSION_CATEGORY_SET = new Set(SUBMISSION_CATEGORIES);

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function daysSinceIsoDate(isoDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(isoDate) || !isValidIsoDate(referenceDate)) return null;
  const [y1, m1, d1] = isoDate.split('-').map(Number);
  const [y2, m2, d2] = referenceDate.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / 86400000);
}

export function evaluateFreshness(
  lastVerifiedAt,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS,
) {
  if (!lastVerifiedAt || !isValidIsoDate(lastVerifiedAt)) {
    return { ageDays: null, isStale: true, label: 'unverified_date' };
  }
  const ageDays = daysSinceIsoDate(lastVerifiedAt, referenceDate);
  if (ageDays === null) {
    return { ageDays: null, isStale: true, label: 'unverified_date' };
  }
  if (ageDays < 0) {
    return { ageDays, isStale: false, label: 'future_dated_check' };
  }
  return {
    ageDays,
    isStale: ageDays > staleAfterDays,
    label: ageDays > staleAfterDays ? 'stale' : 'fresh',
  };
}

export function validateJurisdictionRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Jurisdiction record must be an object.'] };
  }
  const forbidden = findForbiddenKeys(record);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!record.id || typeof record.id !== 'string') errors.push('Jurisdiction id is required.');
  if (!record.stateCode || !record.stateName) errors.push('stateCode and stateName are required.');
  if (!record.districtId || !record.districtName) errors.push('districtId and districtName are required.');
  if (!record.localBodyId || !record.localBodyName) errors.push('localBodyId and localBodyName are required.');
  if (!record.authorityId || !record.authorityName) errors.push('authorityId and authorityName are required.');
  if (!['rural_block', 'urban_municipal', 'tribal_autonomous'].includes(record.bodyType)) {
    errors.push(`Invalid bodyType: ${record.bodyType}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateOfficeRecord(office, jurisdictionIdSet = null, sourceIdSet = null) {
  const errors = [];
  if (!office || typeof office !== 'object') {
    return { valid: false, errors: ['Office record must be an object.'] };
  }
  const forbidden = findForbiddenKeys(office);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!office.id || !office.name || !office.roleTitle) {
    errors.push('Office id, name, and roleTitle are required.');
  }
  if (!office.authorityId) errors.push('Office authorityId is required.');
  if (jurisdictionIdSet && !jurisdictionIdSet.has(office.jurisdictionId)) {
    errors.push(`Unknown jurisdictionId: ${office.jurisdictionId}`);
  }
  if (office.officialPortalUrl !== null && office.officialPortalUrl !== undefined) {
    if (!isOfficialGovHttpsUrl(office.officialPortalUrl)) {
      errors.push('officialPortalUrl must be an HTTPS .gov.in or .nic.in URL or null.');
    }
  }
  if (!isValidIsoDate(office.lastVerifiedAt)) {
    errors.push('Office lastVerifiedAt must be YYYY-MM-DD.');
  }
  if (!Array.isArray(office.sourceIds) || office.sourceIds.length === 0) {
    errors.push('Office requires at least one sourceId.');
  } else if (sourceIdSet) {
    office.sourceIds.forEach((id) => {
      if (!sourceIdSet.has(id)) errors.push(`Unknown sourceId: ${id}`);
    });
  }
  if (!DATA_KIND_SET.has(office.dataKind)) errors.push(`Invalid dataKind: ${office.dataKind}`);
  return { valid: errors.length === 0, errors };
}

export function validateSourceDocument(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') {
    return { valid: false, errors: ['Source document must be an object.'] };
  }
  const forbidden = findForbiddenKeys(doc);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!doc.id || !doc.familyId || !doc.title || !doc.authority) {
    errors.push('Source document id, familyId, title, and authority are required.');
  }
  if (!doc.version || !doc.documentCode) {
    errors.push('Source document version and documentCode are required.');
  }
  if (!isOfficialGovHttpsUrl(doc.sourceUrl)) {
    errors.push('Source URL must be an official HTTPS .gov.in or .nic.in URL.');
  }
  if (!isValidIsoDate(doc.publicationDate)) {
    errors.push('publicationDate must be YYYY-MM-DD.');
  }
  if (!isValidIsoDate(doc.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be YYYY-MM-DD.');
  }
  if (!NOTICE_STATUS_SET.has(doc.status)) {
    errors.push(`Invalid notice status: ${doc.status}`);
  }
  if (doc.status === 'superseded' && !doc.supersededById) {
    errors.push('Superseded notices must specify supersededById.');
  }
  if (doc.status === 'withdrawn' && !doc.withdrawnReason) {
    errors.push('Withdrawn notices must specify withdrawnReason.');
  }
  if (!DATA_KIND_SET.has(doc.dataKind)) errors.push(`Invalid dataKind: ${doc.dataKind}`);
  return { valid: errors.length === 0, errors };
}

export function validateCentreRecord(record, sets = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Centre record must be an object.'] };
  }
  const forbidden = findForbiddenKeys(record);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!record.id || !record.code || !record.name) {
    errors.push('Centre id, code, and name are required.');
  }
  if (!record.stateCode || !record.districtId || !record.localBodyId || !record.authorityId) {
    errors.push('stateCode, districtId, localBodyId, and authorityId are required.');
  }
  if (sets.jurisdictionIds && !sets.jurisdictionIds.has(record.jurisdictionId)) {
    errors.push(`Unknown jurisdictionId: ${record.jurisdictionId}`);
  }
  if (sets.officeIds && !sets.officeIds.has(record.officeId)) {
    errors.push(`Unknown officeId: ${record.officeId}`);
  }
  if (!STATUS_SET.has(record.status)) {
    errors.push(`Invalid status: ${record.status}`);
  }
  if (!DATA_KIND_SET.has(record.dataKind)) {
    errors.push(`Invalid dataKind: ${record.dataKind}`);
  }
  if (!isValidIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be YYYY-MM-DD.');
  }
  if (record.lastVerifiedAt !== null && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be YYYY-MM-DD or null.');
  }
  if (!Array.isArray(record.capabilities) || record.capabilities.length === 0) {
    errors.push('At least one service capability is required.');
  } else {
    record.capabilities.forEach((cap) => {
      if (!CAPABILITY_SET.has(cap)) errors.push(`Invalid capability: ${cap}`);
    });
  }
  if (!Array.isArray(record.sourceIds) || record.sourceIds.length === 0) {
    errors.push('At least one sourceId is required.');
  } else if (sets.sourceIds) {
    record.sourceIds.forEach((id) => {
      if (!sets.sourceIds.has(id)) errors.push(`Unknown sourceId: ${id}`);
    });
  }
  if (record.status === 'conflicting' && (!record.conflictDetails || !record.conflictDetails.summary)) {
    errors.push('Conflicting records must include conflictDetails.');
  }
  if (record.coverageMetrics && typeof record.coverageMetrics === 'object') {
    for (const [k, v] of Object.entries(record.coverageMetrics)) {
      if (v !== null && (typeof v !== 'number' || !Number.isFinite(v) || v < 0)) {
        errors.push(`coverageMetrics.${k} must be a non-negative number or null.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function validateAuditEvent(event, sourceIdSet = null) {
  const errors = [];
  if (!event || typeof event !== 'object') {
    return { valid: false, errors: ['Audit event must be an object.'] };
  }
  const forbidden = findForbiddenKeys(event);
  if (forbidden.length > 0) errors.push(`Forbidden key(s): ${forbidden.join(', ')}`);
  if (!event.id || !event.recordId || !event.timestamp || !event.summary) {
    errors.push('Event id, recordId, timestamp, and summary are required.');
  }
  if (!ACTOR_SET.has(event.actorType)) {
    errors.push(`Invalid actorType: ${event.actorType}`);
  }
  if (!STATUS_SET.has(event.status) && !NOTICE_STATUS_SET.has(event.status) && event.status !== 'draft_prepared' && event.status !== 'approved_local' && event.status !== 'rejected' && event.status !== 'duplicate_flagged' && event.status !== 'needs_evidence') {
    errors.push(`Invalid event status: ${event.status}`);
  }
  if (sourceIdSet && event.sourceId && !sourceIdSet.has(event.sourceId)) {
    errors.push(`Unknown sourceId: ${event.sourceId}`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateWorkflowDraft(draft) {
  const errors = [];
  const warnings = [];
  if (!draft || typeof draft !== 'object') {
    return { valid: false, errors: ['Workflow draft must be an object.'], warnings, sensitiveIssues: [] };
  }
  const forbidden = findForbiddenKeys(draft);
  if (forbidden.length > 0) {
    errors.push(`Disallowed sensitive field(s) blocked: ${forbidden.join(', ')}.`);
  }
  if (!draft.stateCode || !draft.districtId || !draft.localBodyId) {
    errors.push('Select a State, District, and Municipality/Block before finalizing.');
  }
  if (!PURPOSE_SET.has(draft.purpose)) {
    errors.push('Select a valid citizen follow-up purpose.');
  }
  if (!draft.centreId && !draft.centreUnlisted) {
    errors.push('Select a centre in the active jurisdiction or mark "Centre unlisted".');
  }
  const rawNotes = String(draft.notes ?? '');
  const scan = scanForSensitiveContent(rawNotes);
  if (scan.hasSensitiveData) {
    errors.push(
      `Personal, child, or clinical details were detected (${scan.issues.map((i) => i.label).join('; ')}). Remove them before generating the brief.`,
    );
  }
  if (draft.urgentRedFlag) {
    warnings.push(
      'Urgent warning signs noted: contact 108 / 112 or go to the nearest PHC/NRC immediately instead of waiting for a routine session.',
    );
  }
  if (!draft.boundaryAcknowledged) {
    errors.push('Confirm that this brief is a local preparation aid and not an official government submission.');
  }
  const checkedCount = Array.isArray(draft.checkedChecklistIds) ? draft.checkedChecklistIds.length : 0;
  if (checkedCount === 0) {
    warnings.push('No preparation checklist items are ticked yet.');
  }
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sensitiveIssues: scan.issues,
    cleanNotes: redactSensitiveText(rawNotes, { max: 400, multiline: true }).text,
  };
}

export function validatePublicSubmissionInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Submission must be an object.'], sensitiveIssues: [] };
  }
  const forbidden = findForbiddenKeys(input);
  if (forbidden.length > 0) {
    errors.push(`Disallowed field(s) blocked: ${forbidden.join(', ')}.`);
  }
  const combinedText = `${input.title ?? ''}\n${input.summary ?? ''}\n${input.proposedSchedule ?? ''}\n${input.noticeCode ?? ''}`;
  const scan = scanForSensitiveContent(combinedText);
  if (scan.hasSensitiveData) {
    errors.push(
      `Submission blocked for privacy: ${scan.issues.map((i) => i.label).join('; ')}. Only public centre or notice information may be submitted.`,
    );
  }
  const cleanTitle = redactSensitiveText(String(input.title ?? ''), { max: 120, multiline: false }).text;
  const cleanSummary = redactSensitiveText(String(input.summary ?? ''), { max: 400, multiline: true }).text;
  if (cleanTitle.length < 8) {
    errors.push('Provide a clear public update title (at least 8 characters).');
  }
  if (cleanSummary.length < 16) {
    errors.push('Describe the public information update in at least 16 characters.');
  }
  if (!input.jurisdictionId) {
    errors.push('Select the exact district and local-body jurisdiction.');
  }
  if (!SUBMISSION_CATEGORY_SET.has(input.category)) {
    errors.push('Select a valid update category.');
  }
  const url = String(input.sourceUrl ?? '').trim();
  if (url && !isOfficialGovHttpsUrl(url)) {
    errors.push('Supporting URL must be an official HTTPS .gov.in or .nic.in link (or left blank as awaiting verification).');
  }
  return {
    valid: errors.length === 0,
    errors,
    sensitiveIssues: scan.issues,
    cleanTitle,
    cleanSummary,
    cleanUrl: url,
  };
}
