/**
 * @file schema.js
 * @description Canonical workflow stages, data model, RBAC roles, authority relationships,
 * ambiguity enums, source freshness & uncertainty states, and structural validators
 * for Government Recruitment Exam Accessibility Accommodation Workflow (Issue #7499).
 *
 * Governance invariant: Every record in this workspace represents informational
 * preparation/review guidance only (`officiallyConfirmed === false`). Official
 * approvals, scribe permissions, and exam-day decisions rest solely with the
 * recruiting commission / exam authority / centre superintendent.
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const WORKFLOW_STAGES = Object.freeze([
  Object.freeze({
    id: 'intake_draft',
    order: 1,
    label: 'Intake Draft',
    shortLabel: 'Draft',
    description:
      'Candidate or coordinator records non-medical functional accommodation needs using a masked reference.',
    isTerminal: false,
    ownerRole: 'candidate_preparer',
  }),
  Object.freeze({
    id: 'source_verification',
    order: 2,
    label: 'Official Source Verification',
    shortLabel: 'Source Check',
    description:
      'Policy verifier confirms applicable exam notification, DEPwD/DoPT circular, amendment version, and check dates.',
    isTerminal: false,
    ownerRole: 'policy_source_verifier',
  }),
  Object.freeze({
    id: 'authority_mapping',
    order: 3,
    label: 'Authority & Jurisdiction Mapping',
    shortLabel: 'Jurisdiction',
    description:
      'Maps the request to Central/UPSC/SSC, State PSC, Autonomous/PSU, or District Exam Centre execution responsibility.',
    isTerminal: false,
    ownerRole: 'support_coordinator',
  }),
  Object.freeze({
    id: 'accessibility_review',
    order: 4,
    label: 'Accessibility & Compliance Review',
    shortLabel: 'Compliance',
    description:
      'Reviews readiness against functional requirements, RPwD/guideline provisions, and centre-level feasibility notes.',
    isTerminal: false,
    ownerRole: 'accessibility_reviewer',
  }),
  Object.freeze({
    id: 'ambiguity_hold',
    order: 5,
    label: 'Ambiguity Hold',
    shortLabel: 'Hold',
    description:
      'Paused pending reviewer resolution of conflicting circulars, stale notices, or unconfirmed centre provisions.',
    isTerminal: false,
    ownerRole: 'accessibility_reviewer',
  }),
  Object.freeze({
    id: 'readiness_compiled',
    order: 6,
    label: 'Checklist Ready (Not Submitted)',
    shortLabel: 'Ready',
    description:
      'Informational preparation pack is complete for the candidate to submit through the official exam portal.',
    isTerminal: false,
    ownerRole: 'support_coordinator',
  }),
  Object.freeze({
    id: 'awaiting_official_portal',
    order: 7,
    label: 'Awaiting Official Portal Action',
    shortLabel: 'External Wait',
    description:
      'Candidate indicated intent to submit externally. This workspace never submits or verifies portal receipts.',
    isTerminal: false,
    ownerRole: 'authority_observer',
  }),
  Object.freeze({
    id: 'grievance_prepared',
    order: 8,
    label: 'Grievance / Escalation Prepared',
    shortLabel: 'Escalation',
    description:
      'Draft escalation pathway prepared (GRO, CPGRAMS, CCPD/State Commissioner) without lodging any formal filing.',
    isTerminal: false,
    ownerRole: 'grievance_reviewer',
  }),
  Object.freeze({
    id: 'closed_informational',
    order: 9,
    label: 'Closed (Informational Record)',
    shortLabel: 'Closed',
    description:
      'Preparation journey archived locally. Does not constitute an official grant, rejection, or legal disposition.',
    isTerminal: true,
    ownerRole: 'candidate_preparer',
  }),
]);

export const WORKFLOW_STAGE_IDS = Object.freeze(WORKFLOW_STAGES.map((s) => s.id));
export const WORKFLOW_STAGE_MAP = Object.freeze(
  Object.fromEntries(WORKFLOW_STAGES.map((s) => [s.id, s])),
);

export const STAGE_TRANSITIONS = Object.freeze({
  intake_draft: Object.freeze(['source_verification', 'ambiguity_hold']),
  source_verification: Object.freeze([
    'authority_mapping',
    'ambiguity_hold',
    'intake_draft',
  ]),
  authority_mapping: Object.freeze([
    'accessibility_review',
    'ambiguity_hold',
    'source_verification',
  ]),
  accessibility_review: Object.freeze([
    'readiness_compiled',
    'ambiguity_hold',
    'authority_mapping',
    'grievance_prepared',
  ]),
  ambiguity_hold: Object.freeze([
    'source_verification',
    'authority_mapping',
    'accessibility_review',
    'grievance_prepared',
    'closed_informational',
  ]),
  readiness_compiled: Object.freeze([
    'awaiting_official_portal',
    'grievance_prepared',
    'ambiguity_hold',
    'accessibility_review',
    'closed_informational',
  ]),
  awaiting_official_portal: Object.freeze([
    'grievance_prepared',
    'ambiguity_hold',
    'closed_informational',
  ]),
  grievance_prepared: Object.freeze([
    'readiness_compiled',
    'awaiting_official_portal',
    'closed_informational',
  ]),
  closed_informational: Object.freeze(['intake_draft']),
});

export const USER_ROLES = Object.freeze([
  Object.freeze({
    id: 'candidate_preparer',
    label: 'Candidate / Applicant',
    badge: 'Self-Prep',
    authorityLevel: 'non_official_user',
    canCreateDraft: true,
    canEditDraft: true,
    canVerifySources: false,
    canMapJurisdiction: false,
    canReviewAccessibility: false,
    canFlagAmbiguity: true,
    canResolveAmbiguity: false,
    canPrepareEscalation: true,
    canEditConfig: false,
    canIssueOfficialDecision: false,
    description:
      'Prepares non-medical functional requests, tracks checklist items, and submits externally on official portals.',
  }),
  Object.freeze({
    id: 'support_coordinator',
    label: 'Support Coordinator / Facilitator',
    badge: 'Civic Guide',
    authorityLevel: 'non_official_helper',
    canCreateDraft: true,
    canEditDraft: true,
    canVerifySources: false,
    canMapJurisdiction: true,
    canReviewAccessibility: false,
    canFlagAmbiguity: true,
    canResolveAmbiguity: false,
    canPrepareEscalation: true,
    canEditConfig: false,
    canIssueOfficialDecision: false,
    description:
      'Helps organize jurisdiction steps and readiness packs without collecting medical files or credentials.',
  }),
  Object.freeze({
    id: 'policy_source_verifier',
    label: 'Policy & Source Verifier',
    badge: 'Source Steward',
    authorityLevel: 'governance_reviewer',
    canCreateDraft: false,
    canEditDraft: false,
    canVerifySources: true,
    canMapJurisdiction: true,
    canReviewAccessibility: false,
    canFlagAmbiguity: true,
    canResolveAmbiguity: true,
    canPrepareEscalation: false,
    canEditConfig: true,
    canIssueOfficialDecision: false,
    description:
      'Checks official exam notices, amendment versions, and freshness dates; enforces separation of duties.',
  }),
  Object.freeze({
    id: 'accessibility_reviewer',
    label: 'Accessibility & Compliance Reviewer',
    badge: 'A11y Reviewer',
    authorityLevel: 'governance_reviewer',
    canCreateDraft: false,
    canEditDraft: false,
    canVerifySources: false,
    canMapJurisdiction: false,
    canReviewAccessibility: true,
    canFlagAmbiguity: true,
    canResolveAmbiguity: true,
    canPrepareEscalation: true,
    canEditConfig: false,
    canIssueOfficialDecision: false,
    description:
      'Validates functional accommodation coverage, resolves ambiguity holds, and reviews feasibility disclosures.',
  }),
  Object.freeze({
    id: 'authority_observer',
    label: 'Recruiting Authority Liaison (Observer)',
    badge: 'Reference Only',
    authorityLevel: 'external_authority_reference',
    canCreateDraft: false,
    canEditDraft: false,
    canVerifySources: false,
    canMapJurisdiction: false,
    canReviewAccessibility: false,
    canFlagAmbiguity: true,
    canResolveAmbiguity: false,
    canPrepareEscalation: false,
    canEditConfig: false,
    canIssueOfficialDecision: false,
    description:
      'Represents the external exam body role inside this guide. Actual decisions occur strictly outside this tool.',
  }),
  Object.freeze({
    id: 'grievance_reviewer',
    label: 'Grievance & Escalation Reviewer',
    badge: 'Redressal Guide',
    authorityLevel: 'governance_reviewer',
    canCreateDraft: false,
    canEditDraft: false,
    canVerifySources: false,
    canMapJurisdiction: false,
    canReviewAccessibility: false,
    canFlagAmbiguity: true,
    canResolveAmbiguity: true,
    canPrepareEscalation: true,
    canEditConfig: false,
    canIssueOfficialDecision: false,
    description:
      'Guides escalation pathways to GRO, CPGRAMS, CCPD, or State Commissioner when official rules are unclear or disputed.',
  }),
]);

export const USER_ROLE_IDS = Object.freeze(USER_ROLES.map((r) => r.id));
export const USER_ROLE_MAP = Object.freeze(
  Object.fromEntries(USER_ROLES.map((r) => [r.id, r])),
);

export const AUTHORITY_TIERS = Object.freeze([
  'central_commission',
  'state_psc',
  'autonomous_psu',
  'district_exam_centre',
]);

export const FRESHNESS_STATES = Object.freeze([
  'current',
  'aging',
  'stale',
  'unverified',
  'superseded',
  'conflicting',
]);

export const UNCERTAINTY_STATES = Object.freeze([
  'verified_aligned',
  'partial_local_gap',
  'needs_source_recheck',
  'conflicting_circulars',
  'manual_verification_required',
]);

export const AMBIGUITY_TYPES = Object.freeze([
  Object.freeze({
    id: 'circular_conflict',
    label: 'Circular / Notification Conflict',
    description: 'Exam notice wording differs from central DEPwD/DoPT accommodation guidelines.',
  }),
  Object.freeze({
    id: 'stale_rule_reference',
    label: 'Stale or Superseded Reference',
    description: 'Cited rule or FAQ is past its review window or replaced by a newer amendment.',
  }),
  Object.freeze({
    id: 'scribe_qualification_gap',
    label: 'Scribe Criteria Ambiguity',
    description: 'Notice does not clarify own-scribe vs panel-scribe qualification or advance notice deadline.',
  }),
  Object.freeze({
    id: 'centre_feasibility_unknown',
    label: 'Centre Infrastructure Unknown',
    description: 'Ground-floor, ramp, accessible washroom, or assistive software availability is unconfirmed.',
  }),
  Object.freeze({
    id: 'jurisdiction_overlap',
    label: 'Jurisdiction / Authority Overlap',
    description: 'Unclear whether central body, state PSC, or delegated testing agency handles the request.',
  }),
  Object.freeze({
    id: 'compensatory_time_rule',
    label: 'Compensatory Time Clarification',
    description: 'Pro-rata compensatory minutes for multi-paper or computer-based tests require official check.',
  }),
]);

export const AMBIGUITY_TYPE_IDS = Object.freeze(AMBIGUITY_TYPES.map((a) => a.id));

export const AMBIGUITY_STATUSES = Object.freeze(['open', 'resolved', 'escalated']);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  ILLUSTRATIVE_SAMPLE: 'illustrative_sample',
  USER_ENTERED: 'user_entered',
});

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MASKED_CASE_REF_PATTERN = /^[A-Z0-9][A-Z0-9/_-]{2,31}$/;

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function diffDaysBetweenIso(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = toDate.split('-').map(Number);
  const ms = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  return Math.round(ms / 86400000);
}

export function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

export function validateAmbiguityItem(item) {
  const errors = [];
  if (!item || typeof item !== 'object') {
    return { valid: false, errors: ['Ambiguity record must be an object.'] };
  }
  if (!item.id || typeof item.id !== 'string') {
    errors.push('Ambiguity id is required.');
  }
  if (!AMBIGUITY_TYPE_IDS.includes(item.type)) {
    errors.push(`Unsupported ambiguity type: ${String(item.type)}.`);
  }
  if (!AMBIGUITY_STATUSES.includes(item.status)) {
    errors.push(`Unsupported ambiguity status: ${String(item.status)}.`);
  }
  if (!item.summary || typeof item.summary !== 'string' || item.summary.trim().length < 8) {
    errors.push('Ambiguity summary must be at least 8 characters.');
  }
  if (!USER_ROLE_IDS.includes(item.raisedByRole)) {
    errors.push(`Invalid raisedByRole: ${String(item.raisedByRole)}.`);
  }
  if (item.raisedAt && !isValidIsoDate(item.raisedAt)) {
    errors.push('raisedAt must be a valid YYYY-MM-DD date.');
  }
  if (item.status === 'resolved' && (!item.resolutionNote || item.resolutionNote.trim().length < 8)) {
    errors.push('Resolved ambiguity items require a resolution note (8+ chars).');
  }
  return { valid: errors.length === 0, errors };
}

export function validateVersionEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { valid: false, errors: ['Version entry must be an object.'] };
  }
  if (typeof entry.version !== 'number' || !Number.isInteger(entry.version) || entry.version < 1) {
    errors.push('Version number must be a positive integer.');
  }
  if (!entry.timestamp || typeof entry.timestamp !== 'string') {
    errors.push('Version timestamp is required.');
  }
  if (!USER_ROLE_IDS.includes(entry.actorRole)) {
    errors.push(`Invalid actorRole: ${String(entry.actorRole)}.`);
  }
  if (!entry.summary || typeof entry.summary !== 'string') {
    errors.push('Version summary is required.');
  }
  if (!entry.snapshot || typeof entry.snapshot !== 'object') {
    errors.push('Version snapshot is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAccommodationCaseSchema(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Case record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Case id is required.');
  }
  if (!record.maskedCaseRef || !MASKED_CASE_REF_PATTERN.test(record.maskedCaseRef)) {
    errors.push('maskedCaseRef must be 3–32 safe alphanumeric/separator characters.');
  }
  if (!record.examTitle || typeof record.examTitle !== 'string' || record.examTitle.trim().length < 4) {
    errors.push('examTitle must be at least 4 characters.');
  }
  if (!record.jurisdictionId || typeof record.jurisdictionId !== 'string') {
    errors.push('jurisdictionId is required.');
  }
  if (!AUTHORITY_TIERS.includes(record.authorityTier)) {
    errors.push(`Invalid authorityTier: ${String(record.authorityTier)}.`);
  }
  if (!WORKFLOW_STAGE_IDS.includes(record.stageId)) {
    errors.push(`Invalid workflow stageId: ${String(record.stageId)}.`);
  }
  if (!Array.isArray(record.accommodationCategoryIds) || record.accommodationCategoryIds.length === 0) {
    errors.push('Select at least one non-medical functional accommodation category.');
  }
  if (!USER_ROLE_IDS.includes(record.createdByRole)) {
    errors.push(`Invalid createdByRole: ${String(record.createdByRole)}.`);
  }
  if (!isValidIsoDate(record.createdAt)) {
    errors.push('createdAt must be a valid YYYY-MM-DD date.');
  }
  if (record.examDate && !isValidIsoDate(record.examDate)) {
    errors.push('examDate must be a valid YYYY-MM-DD date when provided.');
  }
  if (record.officiallyConfirmed !== false) {
    errors.push('officiallyConfirmed must remain false in this informational tool.');
  }
  if (record.provenance !== RECORD_PROVENANCE_TYPES.ILLUSTRATIVE_SAMPLE && record.provenance !== RECORD_PROVENANCE_TYPES.USER_ENTERED) {
    errors.push('Invalid record provenance type.');
  }
  if (!Array.isArray(record.sourceIds)) {
    errors.push('sourceIds must be an array.');
  }
  if (!Array.isArray(record.ambiguities)) {
    errors.push('ambiguities must be an array.');
  } else {
    record.ambiguities.forEach((item, index) => {
      const check = validateAmbiguityItem(item);
      if (!check.valid) {
        errors.push(`ambiguities[${index}]: ${check.errors.join(' ')}`);
      }
    });
  }
  if (!Array.isArray(record.history) || record.history.length === 0) {
    errors.push('history must contain at least the initial version snapshot.');
  } else {
    record.history.forEach((entry, index) => {
      const check = validateVersionEntry(entry);
      if (!check.valid) {
        errors.push(`history[${index}]: ${check.errors.join(' ')}`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionConfigOverride(override) {
  const errors = [];
  if (!override || typeof override !== 'object') {
    return { valid: false, errors: ['Override must be an object.'] };
  }
  if (!override.jurisdictionId || typeof override.jurisdictionId !== 'string') {
    errors.push('jurisdictionId is required.');
  }
  if (
    override.freshnessWindowDays !== undefined &&
    (!Number.isInteger(override.freshnessWindowDays) ||
      override.freshnessWindowDays < 15 ||
      override.freshnessWindowDays > 365)
  ) {
    errors.push('freshnessWindowDays must be an integer between 15 and 365.');
  }
  if (
    override.advanceNoticeDays !== undefined &&
    (!Number.isInteger(override.advanceNoticeDays) ||
      override.advanceNoticeDays < 1 ||
      override.advanceNoticeDays > 90)
  ) {
    errors.push('advanceNoticeDays must be an integer between 1 and 90.');
  }
  if (override.customVerifiedDate && !isValidIsoDate(override.customVerifiedDate)) {
    errors.push('customVerifiedDate must be a valid YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}
