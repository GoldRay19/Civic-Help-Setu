/**
 * @file schema.js
 * @description Data model, workflow stages, user roles, authority relationships,
 * jurisdiction configuration validation, and version-history schema for the
 * Construction Worker Welfare Benefit Portability & Renewal Engine (#7501).
 */

export const FEATURE_ID = 'construction-worker-welfare-benefit-portability-renewal-engine';
export const ISSUE_NUMBER = 7501;
export const SCHEMA_VERSION = '1.0.0';

export const DECISION_BOUNDARIES = Object.freeze({
  INFORMATIONAL_GUIDANCE: 'informational_guidance',
  PREPARATION_CHECKLIST: 'preparation_checklist',
  REVIEWER_TRIAGE_NOTE: 'reviewer_triage_note',
  OFFICIAL_AUTHORITY_DECISION: 'official_authority_decision',
});

export const UNCERTAINTY_LEVELS = Object.freeze({
  CONFIRMED_RULE: 'confirmed_rule',
  PENDING_VERIFICATION: 'pending_verification',
  AMBIGUOUS_SOURCE: 'ambiguous_source',
  CONFLICTING_RULES: 'conflicting_rules',
  STALE_REFERENCE: 'stale_reference',
  OUT_OF_SCOPE: 'out_of_scope',
});

export const RENEWAL_STATUSES = Object.freeze({
  ACTIVE_VALID: 'active_valid',
  RENEWAL_DUE_SOON: 'renewal_due_soon',
  GRACE_PERIOD_ACTIVE: 'grace_period_active',
  LAPSED_CONDONATION_CHECK: 'lapsed_condonation_check',
  RE_REGISTRATION_LIKELY: 're_registration_likely',
  INSUFFICIENT_DATA: 'insufficient_data',
  INELIGIBLE_AGE_WINDOW: 'ineligible_age_window',
});

export const PORTABILITY_STATUSES = Object.freeze({
  PORTABLE_WITH_ACTIVE_CARD: 'portable_with_active_card',
  CONDITIONAL_VERIFICATION: 'conditional_verification',
  RE_REGISTRATION_RECOMMENDED: 're_registration_recommended',
  RENEWAL_REQUIRED_FIRST: 'renewal_required_first',
  DUAL_REGISTRATION_RISK: 'dual_registration_risk',
  SOURCE_CONFLICT: 'source_conflict',
});

export const AMBIGUITY_STATUSES = Object.freeze({
  OPEN: 'open',
  UNDER_REVIEW: 'under_review',
  RESOLVED_GUIDANCE: 'resolved_guidance',
  ESCALATED_OFFICIAL: 'escalated_official',
  DISMISSED_WITH_REASON: 'dismissed_with_reason',
});

export const SEVERITY_LEVELS = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  BLOCKING: 'blocking',
});

export const USER_ROLES = Object.freeze({
  WORKER_APPLICANT: 'worker_applicant',
  FIELD_FACILITATOR: 'field_facilitator',
  CASE_REVIEWER: 'case_reviewer',
  DISTRICT_LABOUR_OFFICER: 'district_labour_officer',
  STATE_BOARD_NODAL_OFFICER: 'state_board_nodal_officer',
  SOURCE_STEWARD: 'source_steward',
});

export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'intake_orientation',
    order: 1,
    label: 'Intake & Orientation',
    description:
      'Capture non-sensitive case facts (state boards, dates, 90-day work count) and confirm informational-only boundary.',
    ownerRole: USER_ROLES.WORKER_APPLICANT,
    decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
  },
  {
    id: 'renewal_check',
    order: 2,
    label: 'Renewal & Lapse Check',
    description:
      'Assess BOCW registration validity, renewal window, grace period, 90-day work requirement, and condonation indicators.',
    ownerRole: USER_ROLES.FIELD_FACILITATOR,
    decisionBoundary: DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
  },
  {
    id: 'portability_check',
    order: 3,
    label: 'Portability Assessment',
    description:
      'Compare origin and destination state board rules, dual-registration risk, and benefit-by-benefit continuity.',
    ownerRole: USER_ROLES.FIELD_FACILITATOR,
    decisionBoundary: DECISION_BOUNDARIES.PREPARATION_CHECKLIST,
  },
  {
    id: 'evidence_readiness',
    order: 4,
    label: 'Evidence Readiness',
    description:
      'Verify document labels and employer/90-day certificate readiness without uploading or storing sensitive scans.',
    ownerRole: USER_ROLES.WORKER_APPLICANT,
    decisionBoundary: DECISION_BOUNDARIES.PREPARATION_CHECKLIST,
  },
  {
    id: 'ambiguity_review',
    order: 5,
    label: 'Ambiguity Review',
    description:
      'Reviewer triages stale sources, rule conflicts, lapse edge cases, or dual-board overlap and documents rationale.',
    ownerRole: USER_ROLES.CASE_REVIEWER,
    decisionBoundary: DECISION_BOUNDARIES.REVIEWER_TRIAGE_NOTE,
  },
  {
    id: 'official_handoff',
    order: 6,
    label: 'Official Portal Handoff',
    description:
      'Applicant submits directly through the official state BOCW board portal, CSC, or District Labour Office.',
    ownerRole: USER_ROLES.DISTRICT_LABOUR_OFFICER,
    decisionBoundary: DECISION_BOUNDARIES.OFFICIAL_AUTHORITY_DECISION,
  },
  {
    id: 'post_submission_followup',
    order: 7,
    label: 'Post-Submission Follow-Up',
    description:
      'Track non-sensitive milestone dates and escalation windows for official verification or grievance redressal.',
    ownerRole: USER_ROLES.STATE_BOARD_NODAL_OFFICER,
    decisionBoundary: DECISION_BOUNDARIES.OFFICIAL_AUTHORITY_DECISION,
  },
  {
    id: 'closed_archived',
    order: 8,
    label: 'Closed / Archived',
    description:
      'Case guidance concluded; retain only minimized non-sensitive version log or clear local browser data.',
    ownerRole: USER_ROLES.CASE_REVIEWER,
    decisionBoundary: DECISION_BOUNDARIES.REVIEWER_TRIAGE_NOTE,
  },
]);

export const WORKFLOW_STAGE_IDS = Object.freeze(WORKFLOW_STAGES.map((s) => s.id));

export const ALLOWED_STAGE_TRANSITIONS = Object.freeze({
  intake_orientation: {
    next: ['renewal_check', 'closed_archived'],
    allowedRoles: [
      USER_ROLES.WORKER_APPLICANT,
      USER_ROLES.FIELD_FACILITATOR,
      USER_ROLES.CASE_REVIEWER,
    ],
    requiresZeroBlockingAmbiguities: false,
  },
  renewal_check: {
    next: ['intake_orientation', 'portability_check', 'ambiguity_review', 'closed_archived'],
    allowedRoles: [
      USER_ROLES.WORKER_APPLICANT,
      USER_ROLES.FIELD_FACILITATOR,
      USER_ROLES.CASE_REVIEWER,
    ],
    requiresZeroBlockingAmbiguities: false,
  },
  portability_check: {
    next: ['renewal_check', 'evidence_readiness', 'ambiguity_review', 'closed_archived'],
    allowedRoles: [
      USER_ROLES.WORKER_APPLICANT,
      USER_ROLES.FIELD_FACILITATOR,
      USER_ROLES.CASE_REVIEWER,
    ],
    requiresZeroBlockingAmbiguities: false,
  },
  evidence_readiness: {
    next: ['portability_check', 'ambiguity_review', 'official_handoff', 'closed_archived'],
    allowedRoles: [
      USER_ROLES.WORKER_APPLICANT,
      USER_ROLES.FIELD_FACILITATOR,
      USER_ROLES.CASE_REVIEWER,
    ],
    requiresZeroBlockingAmbiguities: true,
  },
  ambiguity_review: {
    next: ['evidence_readiness', 'portability_check', 'official_handoff', 'closed_archived'],
    allowedRoles: [
      USER_ROLES.CASE_REVIEWER,
      USER_ROLES.DISTRICT_LABOUR_OFFICER,
      USER_ROLES.STATE_BOARD_NODAL_OFFICER,
      USER_ROLES.SOURCE_STEWARD,
    ],
    requiresZeroBlockingAmbiguities: false,
  },
  official_handoff: {
    next: ['ambiguity_review', 'post_submission_followup', 'closed_archived'],
    allowedRoles: [
      USER_ROLES.FIELD_FACILITATOR,
      USER_ROLES.CASE_REVIEWER,
      USER_ROLES.DISTRICT_LABOUR_OFFICER,
      USER_ROLES.STATE_BOARD_NODAL_OFFICER,
    ],
    requiresZeroBlockingAmbiguities: true,
  },
  post_submission_followup: {
    next: ['ambiguity_review', 'closed_archived'],
    allowedRoles: [
      USER_ROLES.CASE_REVIEWER,
      USER_ROLES.DISTRICT_LABOUR_OFFICER,
      USER_ROLES.STATE_BOARD_NODAL_OFFICER,
    ],
    requiresZeroBlockingAmbiguities: false,
  },
  closed_archived: {
    next: ['intake_orientation', 'ambiguity_review'],
    allowedRoles: [USER_ROLES.CASE_REVIEWER, USER_ROLES.STATE_BOARD_NODAL_OFFICER],
    requiresZeroBlockingAmbiguities: false,
  },
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function validateDateIso(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) {
    return { valid: false, reason: 'Expected date in YYYY-MM-DD format.' };
  }
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return { valid: false, reason: 'Calendar date does not exist.' };
  }
  return { valid: true, value: trimmed };
}

export function createDefaultCaseInput() {
  return {
    caseLabel: 'Practice case — inter-state masonry renewal',
    originJurisdictionId: 'uttar_pradesh',
    destinationJurisdictionId: 'maharashtra',
    isInterStateMove: true,
    workerAge: 34,
    registrationStatus: 'active',
    lastRenewalDate: '2025-11-15',
    expiryDate: '2026-11-15',
    workedDaysLast12Months: 112,
    hasWorkCertificate: true,
    hasActiveDestinationRegistration: false,
    requestedBenefitIds: ['education', 'medical'],
    hasPendingClaimInOrigin: false,
    moneyDemanded: false,
    worksiteEmergency: false,
    currentStage: 'intake_orientation',
    actorRole: USER_ROLES.WORKER_APPLICANT,
    checkedEvidenceLabels: [],
    notes: '',
  };
}

export function validateCaseInput(input = {}) {
  const errors = {};
  const warnings = [];

  if (!input || typeof input !== 'object') {
    return {
      valid: false,
      errors: { _root: 'Case input must be a valid object.' },
      warnings: [],
    };
  }

  if (input.workerAge !== '' && input.workerAge !== null && input.workerAge !== undefined) {
    const age = Number(input.workerAge);
    if (!Number.isInteger(age) || age < 14 || age > 100) {
      errors.workerAge = 'Worker age must be a whole number between 14 and 100.';
    } else if (age < 18 || age > 60) {
      warnings.push(
        'Most state BOCW boards cover active registration/renewal for workers aged 18 to 60; verify state-specific rules or pension transition.',
      );
    }
  } else {
    errors.workerAge = 'Enter worker age (whole number between 14 and 100).';
  }

  if (
    input.workedDaysLast12Months !== '' &&
    input.workedDaysLast12Months !== null &&
    input.workedDaysLast12Months !== undefined
  ) {
    const days = Number(input.workedDaysLast12Months);
    if (!Number.isInteger(days) || days < 0 || days > 366) {
      errors.workedDaysLast12Months = 'Worked days must be a whole number between 0 and 366.';
    }
  } else {
    errors.workedDaysLast12Months = 'Enter estimated construction work days in the last 12 months (0–366).';
  }

  if (!input.originJurisdictionId || typeof input.originJurisdictionId !== 'string') {
    errors.originJurisdictionId = 'Select an origin state/UT board jurisdiction.';
  }

  if (input.isInterStateMove) {
    if (!input.destinationJurisdictionId || typeof input.destinationJurisdictionId !== 'string') {
      errors.destinationJurisdictionId = 'Select a destination state/UT board jurisdiction for portability.';
    }
  }

  if (input.lastRenewalDate) {
    const check = validateDateIso(input.lastRenewalDate);
    if (!check.valid) {
      errors.lastRenewalDate = `Last renewal date: ${check.reason}`;
    }
  }

  if (input.expiryDate) {
    const check = validateDateIso(input.expiryDate);
    if (!check.valid) {
      errors.expiryDate = `Expiry date: ${check.reason}`;
    }
  }

  if (
    input.lastRenewalDate &&
    input.expiryDate &&
    !errors.lastRenewalDate &&
    !errors.expiryDate &&
    input.expiryDate < input.lastRenewalDate
  ) {
    errors.expiryDate = 'Expiry date cannot be earlier than the last renewal date.';
  }

  if (input.currentStage && !WORKFLOW_STAGE_IDS.includes(input.currentStage)) {
    errors.currentStage = 'Unknown workflow stage identifier.';
  }

  const validRoles = Object.values(USER_ROLES);
  if (input.actorRole && !validRoles.includes(input.actorRole)) {
    errors.actorRole = 'Unknown user role identifier.';
  }

  const validRegStatuses = ['active', 'grace', 'lapsed', 'unregistered', 'unknown'];
  if (input.registrationStatus && !validRegStatuses.includes(input.registrationStatus)) {
    errors.registrationStatus = 'Invalid registration status value.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
  };
}

export function validateJurisdictionConfig(config = {}) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Configuration must be an object.'] };
  }
  if (!config.id || typeof config.id !== 'string') {
    errors.push('Jurisdiction id is required.');
  }
  if (!config.boardName || typeof config.boardName !== 'string') {
    errors.push('Board name is required.');
  }
  if (!Number.isInteger(config.ageMin) || config.ageMin < 14 || config.ageMin > 25) {
    errors.push('ageMin must be an integer between 14 and 25.');
  }
  if (!Number.isInteger(config.ageMax) || config.ageMax < 50 || config.ageMax > 75) {
    errors.push('ageMax must be an integer between 50 and 75.');
  }
  if (Number.isInteger(config.ageMin) && Number.isInteger(config.ageMax) && config.ageMin >= config.ageMax) {
    errors.push('ageMin must be lower than ageMax.');
  }
  if (!Number.isInteger(config.workDaysRequired) || config.workDaysRequired < 30 || config.workDaysRequired > 180) {
    errors.push('workDaysRequired must be an integer between 30 and 180.');
  }
  if (!Number.isInteger(config.renewalCycleMonths) || config.renewalCycleMonths < 6 || config.renewalCycleMonths > 60) {
    errors.push('renewalCycleMonths must be an integer between 6 and 60.');
  }
  if (!Number.isInteger(config.gracePeriodDays) || config.gracePeriodDays < 0 || config.gracePeriodDays > 730) {
    errors.push('gracePeriodDays must be an integer between 0 and 730.');
  }
  if (
    !Number.isInteger(config.renewalWindowDaysBeforeExpiry) ||
    config.renewalWindowDaysBeforeExpiry < 0 ||
    config.renewalWindowDaysBeforeExpiry > 180
  ) {
    errors.push('renewalWindowDaysBeforeExpiry must be an integer between 0 and 180.');
  }
  if (config.effectiveFrom && !validateDateIso(config.effectiveFrom).valid) {
    errors.push('effectiveFrom must be a valid YYYY-MM-DD date.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function createVersionEntry({
  entityType = 'case',
  entityId = 'local-case',
  actorRole = USER_ROLES.WORKER_APPLICANT,
  action = 'update',
  summary = '',
  before = null,
  after = null,
  rationale = '',
  boundary = DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE,
  sourceIds = [],
  timestamp = '2026-12-29T00:00:00.000Z',
} = {}) {
  const idPart = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id: `ver-${idPart}`,
    schemaVersion: SCHEMA_VERSION,
    entityType,
    entityId,
    actorRole,
    action,
    summary,
    before,
    after,
    rationale,
    boundary,
    sourceIds: Array.isArray(sourceIds) ? sourceIds.filter((s) => typeof s === 'string') : [],
    timestamp,
  };
}

export function validateVersionEntry(entry) {
  if (!entry || typeof entry !== 'object') return false;
  return Boolean(
    typeof entry.id === 'string' &&
      typeof entry.entityType === 'string' &&
      typeof entry.action === 'string' &&
      typeof entry.actorRole === 'string' &&
      Object.values(DECISION_BOUNDARIES).includes(entry.boundary) &&
      typeof entry.timestamp === 'string',
  );
}

export function validateAmbiguityItem(item) {
  if (!item || typeof item !== 'object') return false;
  return Boolean(
    typeof item.id === 'string' &&
      typeof item.code === 'string' &&
      typeof item.title === 'string' &&
      Object.values(SEVERITY_LEVELS).includes(item.severity) &&
      Object.values(AMBIGUITY_STATUSES).includes(item.status),
  );
}
