/**
 * @file schema.js
 * @description Data model, workflow stage definitions, RBAC roles, authority
 * transition matrix, review gates, jurisdiction bounds, uncertainty states,
 * and structural validators for the Senior Citizen Service Access Coordination
 * and Escalation Planner (#7502).
 */

export const PLANNER_RULE_VERSION = '1.0.0';
export const STORAGE_SCHEMA_VERSION = 1;

export const WORKFLOW_STAGES = Object.freeze({
  DRAFT: 'draft',
  IN_SOURCE_REVIEW: 'in_source_review',
  IN_ESCALATION_REVIEW: 'in_escalation_review',
  IN_ACCESSIBILITY_LEGAL_REVIEW: 'in_accessibility_legal_review',
  READY_FOR_PUBLISH: 'ready_for_publish',
  PUBLISHED: 'published',
  AMBIGUITY_HOLD: 'ambiguity_hold',
  SUSPENDED_STALE: 'suspended_stale',
  ARCHIVED: 'archived',
});

export const WORKFLOW_STAGE_ORDER = Object.freeze([
  WORKFLOW_STAGES.DRAFT,
  WORKFLOW_STAGES.IN_SOURCE_REVIEW,
  WORKFLOW_STAGES.IN_ESCALATION_REVIEW,
  WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
  WORKFLOW_STAGES.READY_FOR_PUBLISH,
  WORKFLOW_STAGES.PUBLISHED,
  WORKFLOW_STAGES.AMBIGUITY_HOLD,
  WORKFLOW_STAGES.SUSPENDED_STALE,
  WORKFLOW_STAGES.ARCHIVED,
]);

export const WORKFLOW_STAGE_LABELS = Object.freeze({
  [WORKFLOW_STAGES.DRAFT]: 'Draft Coordination Plan',
  [WORKFLOW_STAGES.IN_SOURCE_REVIEW]: 'Official Source Verification',
  [WORKFLOW_STAGES.IN_ESCALATION_REVIEW]: 'Jurisdiction & Escalation Review',
  [WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW]: 'Accessibility & Disclaimer Review',
  [WORKFLOW_STAGES.READY_FOR_PUBLISH]: 'Ready for Publish',
  [WORKFLOW_STAGES.PUBLISHED]: 'Published (Informational)',
  [WORKFLOW_STAGES.AMBIGUITY_HOLD]: 'Ambiguity Hold',
  [WORKFLOW_STAGES.SUSPENDED_STALE]: 'Suspended (Stale Source)',
  [WORKFLOW_STAGES.ARCHIVED]: 'Archived (Superseded)',
});

export const GOVERNANCE_ROLES = Object.freeze({
  CITIZEN_COORDINATOR: 'citizen_coordinator',
  CASE_DRAFTER: 'case_drafter',
  SOURCE_VERIFIER: 'source_verifier',
  ESCALATION_REVIEWER: 'escalation_reviewer',
  ACCESSIBILITY_LEGAL_REVIEWER: 'accessibility_legal_reviewer',
  PUBLISHING_APPROVER: 'publishing_approver',
});

export const ROLE_DEFINITIONS = Object.freeze({
  [GOVERNANCE_ROLES.CITIZEN_COORDINATOR]: {
    id: GOVERNANCE_ROLES.CITIZEN_COORDINATOR,
    label: 'Citizen / Caregiver (Read-Only)',
    shortLabel: 'Citizen',
    defaultHandle: 'SC-CIT-01',
    canEditDrafts: false,
    canRaiseAmbiguity: false,
    canApproveGates: [],
    canPublish: false,
    canConfigurePolicy: false,
    authoritySummary:
      'Views published informational pathways, official links, source dates, and uncertainty states; can prepare local-only correction drafts without transmitting data.',
  },
  [GOVERNANCE_ROLES.CASE_DRAFTER]: {
    id: GOVERNANCE_ROLES.CASE_DRAFTER,
    label: 'Service Coordination Drafter',
    shortLabel: 'Drafter',
    defaultHandle: 'SC-DFT-01',
    canEditDrafts: true,
    canRaiseAmbiguity: true,
    canApproveGates: [],
    canPublish: false,
    canConfigurePolicy: false,
    authoritySummary:
      'Creates and revises non-sensitive service-access coordination drafts, proposes escalation ladders, and submits drafts for source verification. Cannot approve own records.',
  },
  [GOVERNANCE_ROLES.SOURCE_VERIFIER]: {
    id: GOVERNANCE_ROLES.SOURCE_VERIFIER,
    label: 'Official Source Verifier',
    shortLabel: 'Source Verifier',
    defaultHandle: 'SC-SRC-01',
    canEditDrafts: false,
    canRaiseAmbiguity: true,
    canApproveGates: ['source_verification'],
    canPublish: false,
    canConfigurePolicy: false,
    authoritySummary:
      'Verifies HTTPS .gov.in / .nic.in provenance, published/effective/verified dates, and helpline/tribunal contact consistency. Places ambiguity holds on broken or conflicting links.',
  },
  [GOVERNANCE_ROLES.ESCALATION_REVIEWER]: {
    id: GOVERNANCE_ROLES.ESCALATION_REVIEWER,
    label: 'Jurisdiction & Escalation Reviewer',
    shortLabel: 'Escalation Reviewer',
    defaultHandle: 'SC-ESC-01',
    canEditDrafts: false,
    canRaiseAmbiguity: true,
    canApproveGates: ['escalation_authority'],
    canPublish: false,
    canConfigurePolicy: false,
    authoritySummary:
      'Checks statutory authority order (e.g., DSWO -> SDO Maintenance Tribunal -> DM Appellate Tribunal) and ensures jurisdiction-specific timelines are marked informational only.',
  },
  [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER]: {
    id: GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER,
    label: 'Accessibility & Legal Disclaimer Reviewer',
    shortLabel: 'A11y & Legal',
    defaultHandle: 'SC-A11-01',
    canEditDrafts: false,
    canRaiseAmbiguity: true,
    canApproveGates: ['accessibility_disclaimer'],
    canPublish: false,
    canConfigurePolicy: false,
    authoritySummary:
      'Audits plain-language clarity, senior-friendly offline/phone fallback instructions, privacy-by-design compliance, and clear separation between guidance and official decisions.',
  },
  [GOVERNANCE_ROLES.PUBLISHING_APPROVER]: {
    id: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
    label: 'Publishing & Governance Approver',
    shortLabel: 'Approver',
    defaultHandle: 'SC-APP-01',
    canEditDrafts: false,
    canRaiseAmbiguity: true,
    canApproveGates: [],
    canPublish: true,
    canConfigurePolicy: true,
    authoritySummary:
      'Publishes ready records after distinct-reviewer quorum is met, accepts non-blocking ambiguities with explicit public disclaimers, suspends stale records, archives superseded entries, and updates jurisdiction policies.',
  },
});

export const REVIEW_GATES = Object.freeze([
  {
    id: 'source_verification',
    label: 'Official Source Verification',
    requiredRole: GOVERNANCE_ROLES.SOURCE_VERIFIER,
    stage: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
  },
  {
    id: 'escalation_authority',
    label: 'Jurisdiction & Escalation Authority',
    requiredRole: GOVERNANCE_ROLES.ESCALATION_REVIEWER,
    stage: WORKFLOW_STAGES.IN_ESCALATION_REVIEW,
  },
  {
    id: 'accessibility_disclaimer',
    label: 'Accessibility & Legal Disclaimer',
    requiredRole: GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER,
    stage: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
  },
]);

export const GATE_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

export const JURISDICTION_TIERS = Object.freeze({
  EMERGENCY_HELPLINE: 'emergency_helpline',
  NATIONAL: 'national',
  STATE: 'state',
  DISTRICT_TRIBUNAL: 'district_tribunal',
});

export const JURISDICTION_TIER_LABELS = Object.freeze({
  [JURISDICTION_TIERS.EMERGENCY_HELPLINE]: 'Emergency & Helpline (14567 / 112)',
  [JURISDICTION_TIERS.NATIONAL]: 'National / Central Ministry',
  [JURISDICTION_TIERS.STATE]: 'State / UT Department',
  [JURISDICTION_TIERS.DISTRICT_TRIBUNAL]: 'District / Maintenance Tribunal',
});

export const SERVICE_DOMAINS = Object.freeze({
  EMERGENCY_SAFETY: 'emergency_safety',
  PENSION_SUBSISTENCE: 'pension_subsistence',
  LIFE_CERTIFICATE: 'life_certificate',
  MAINTENANCE_TRIBUNAL: 'maintenance_tribunal',
  HEALTH_HOSPITAL: 'health_hospital',
  LEGAL_AID: 'legal_aid',
  PUBLIC_GRIEVANCE: 'public_grievance',
});

export const SERVICE_DOMAIN_LABELS = Object.freeze({
  [SERVICE_DOMAINS.EMERGENCY_SAFETY]: 'Elder Safety & Emergency Response',
  [SERVICE_DOMAINS.PENSION_SUBSISTENCE]: 'Social Security Pension (NSAP/IGNOAPS)',
  [SERVICE_DOMAINS.LIFE_CERTIFICATE]: 'Life Certificate (Jeevan Pramaan / DLC)',
  [SERVICE_DOMAINS.MAINTENANCE_TRIBUNAL]: 'Maintenance & Welfare Tribunal (2007 Act)',
  [SERVICE_DOMAINS.HEALTH_HOSPITAL]: 'Geriatric Health & Hospital Access',
  [SERVICE_DOMAINS.LEGAL_AID]: 'Senior Citizen Legal Aid (DLSA/NALSA)',
  [SERVICE_DOMAINS.PUBLIC_GRIEVANCE]: 'Grievance Redressal (CPGRAMS / State)',
});

export const UNCERTAINTY_STATES = Object.freeze({
  VERIFIED_FRESH: 'verified_fresh',
  AGING: 'aging',
  STALE: 'stale',
  DATES_INCOMPLETE: 'dates_incomplete',
  CONFLICTING_SOURCES: 'conflicting_sources',
  SOURCE_UNAVAILABLE: 'source_unavailable',
});

export const UNCERTAINTY_LABELS = Object.freeze({
  [UNCERTAINTY_STATES.VERIFIED_FRESH]: 'Verified Fresh',
  [UNCERTAINTY_STATES.AGING]: 'Aging Source',
  [UNCERTAINTY_STATES.STALE]: 'Stale — Re-verify',
  [UNCERTAINTY_STATES.DATES_INCOMPLETE]: 'Dates Incomplete',
  [UNCERTAINTY_STATES.CONFLICTING_SOURCES]: 'Conflicting Sources',
  [UNCERTAINTY_STATES.SOURCE_UNAVAILABLE]: 'Source Unavailable',
});

export const AMBIGUITY_SEVERITIES = Object.freeze({
  BLOCKING: 'blocking',
  ADVISORY: 'advisory',
});

export const AMBIGUITY_STATUSES = Object.freeze({
  OPEN: 'open',
  RESOLVED: 'resolved',
  ACCEPTED_WITH_DISCLAIMER: 'accepted_with_disclaimer',
});

export const POLICY_BOUNDS = Object.freeze({
  MIN_CADENCE_DAYS: 14,
  MAX_CADENCE_DAYS: 365,
  MIN_QUORUM_REVIEWERS: 2,
  MAX_QUORUM_REVIEWERS: 4,
  MIN_ESCALATION_DAYS: 1,
  MAX_ESCALATION_DAYS: 180,
  FRESH_MAX_DAYS: 90,
  AGING_MAX_DAYS: 180,
});

export const ALLOWED_TRANSITIONS = Object.freeze([
  {
    from: WORKFLOW_STAGES.DRAFT,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    label: 'Submit for Source Verification',
    allowedRoles: [GOVERNANCE_ROLES.CASE_DRAFTER],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    to: WORKFLOW_STAGES.IN_ESCALATION_REVIEW,
    label: 'Approve Source & Route to Escalation Review',
    allowedRoles: [GOVERNANCE_ROLES.SOURCE_VERIFIER],
    requiredGate: 'source_verification',
  },
  {
    from: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    to: WORKFLOW_STAGES.DRAFT,
    label: 'Return to Draft (Source Issues)',
    allowedRoles: [GOVERNANCE_ROLES.SOURCE_VERIFIER],
    requiredGate: null,
    rejectGate: 'source_verification',
  },
  {
    from: WORKFLOW_STAGES.IN_ESCALATION_REVIEW,
    to: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    label: 'Approve Authority Ladder & Route to A11y Review',
    allowedRoles: [GOVERNANCE_ROLES.ESCALATION_REVIEWER],
    requiredGate: 'escalation_authority',
  },
  {
    from: WORKFLOW_STAGES.IN_ESCALATION_REVIEW,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    label: 'Send Back to Source Verification',
    allowedRoles: [GOVERNANCE_ROLES.ESCALATION_REVIEWER],
    requiredGate: null,
    rejectGate: 'escalation_authority',
  },
  {
    from: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    to: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    label: 'Approve Accessibility & Mark Ready',
    allowedRoles: [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER],
    requiredGate: 'accessibility_disclaimer',
  },
  {
    from: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    to: WORKFLOW_STAGES.DRAFT,
    label: 'Return to Draft (Disclaimer / A11y Gap)',
    allowedRoles: [GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER],
    requiredGate: null,
    rejectGate: 'accessibility_disclaimer',
  },
  {
    from: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    to: WORKFLOW_STAGES.PUBLISHED,
    label: 'Publish Informational Pathway',
    allowedRoles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    requiredGate: null,
    requiresPublishReadiness: true,
  },
  {
    from: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    to: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    label: 'Hold for Ambiguity Review',
    allowedRoles: [
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
      GOVERNANCE_ROLES.ESCALATION_REVIEWER,
      GOVERNANCE_ROLES.ACCESSIBILITY_LEGAL_REVIEWER,
    ],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.PUBLISHED,
    to: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    label: 'Place Ambiguity Hold',
    allowedRoles: [
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
      GOVERNANCE_ROLES.ESCALATION_REVIEWER,
    ],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.PUBLISHED,
    to: WORKFLOW_STAGES.SUSPENDED_STALE,
    label: 'Suspend (Stale Source)',
    allowedRoles: [
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
    ],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.PUBLISHED,
    to: WORKFLOW_STAGES.ARCHIVED,
    label: 'Archive (Superseded)',
    allowedRoles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    label: 'Re-open Source Verification',
    allowedRoles: [
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
    ],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    to: WORKFLOW_STAGES.ARCHIVED,
    label: 'Archive Unresolvable Pathway',
    allowedRoles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.SUSPENDED_STALE,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    label: 'Re-verify & Restore to Review',
    allowedRoles: [
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
    ],
    requiredGate: null,
  },
  {
    from: WORKFLOW_STAGES.SUSPENDED_STALE,
    to: WORKFLOW_STAGES.ARCHIVED,
    label: 'Archive Stale Pathway',
    allowedRoles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    requiredGate: null,
  },
]);

export function getAllowedTransitionsForStage(stage) {
  return ALLOWED_TRANSITIONS.filter((item) => item.from === stage);
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return false;
  }
  const date = new Date(`${value.trim()}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return false;
  return date.toISOString().slice(0, 10) === value.trim();
}

export function validatePolicyConfig(policy) {
  const errors = [];
  if (!policy || typeof policy !== 'object') {
    return { valid: false, errors: ['Policy configuration must be an object.'] };
  }
  const {
    tier,
    reviewCadenceDays,
    minDistinctReviewers,
    defaultEscalationWindowDays,
    requireEmergencyCheck,
    requireOfflineFallback,
    disclaimerText,
  } = policy;

  if (!Object.values(JURISDICTION_TIERS).includes(tier)) {
    errors.push(`Unknown jurisdiction tier: ${String(tier || '')}`);
  }
  if (
    typeof reviewCadenceDays !== 'number' ||
    !Number.isInteger(reviewCadenceDays) ||
    reviewCadenceDays < POLICY_BOUNDS.MIN_CADENCE_DAYS ||
    reviewCadenceDays > POLICY_BOUNDS.MAX_CADENCE_DAYS
  ) {
    errors.push(
      `Review cadence must be an integer between ${POLICY_BOUNDS.MIN_CADENCE_DAYS} and ${POLICY_BOUNDS.MAX_CADENCE_DAYS} days.`,
    );
  }
  if (
    typeof minDistinctReviewers !== 'number' ||
    !Number.isInteger(minDistinctReviewers) ||
    minDistinctReviewers < POLICY_BOUNDS.MIN_QUORUM_REVIEWERS ||
    minDistinctReviewers > POLICY_BOUNDS.MAX_QUORUM_REVIEWERS
  ) {
    errors.push(
      `Minimum distinct reviewers must be an integer between ${POLICY_BOUNDS.MIN_QUORUM_REVIEWERS} and ${POLICY_BOUNDS.MAX_QUORUM_REVIEWERS}.`,
    );
  }
  if (
    typeof defaultEscalationWindowDays !== 'number' ||
    !Number.isInteger(defaultEscalationWindowDays) ||
    defaultEscalationWindowDays < POLICY_BOUNDS.MIN_ESCALATION_DAYS ||
    defaultEscalationWindowDays > POLICY_BOUNDS.MAX_ESCALATION_DAYS
  ) {
    errors.push(
      `Default escalation window must be an integer between ${POLICY_BOUNDS.MIN_ESCALATION_DAYS} and ${POLICY_BOUNDS.MAX_ESCALATION_DAYS} days.`,
    );
  }
  if (typeof requireEmergencyCheck !== 'boolean') {
    errors.push('requireEmergencyCheck must be a boolean.');
  }
  if (typeof requireOfflineFallback !== 'boolean') {
    errors.push('requireOfflineFallback must be a boolean.');
  }
  if (typeof disclaimerText !== 'string' || disclaimerText.trim().length < 20) {
    errors.push('Jurisdiction disclaimer text must be at least 20 characters.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateEscalationStep(step, index = 0) {
  const errors = [];
  if (!step || typeof step !== 'object') {
    return [`Escalation step ${index + 1} must be an object.`];
  }
  if (typeof step.level !== 'number' || !Number.isInteger(step.level) || step.level < 1) {
    errors.push(`Escalation step ${index + 1} level must be a positive integer.`);
  }
  if (typeof step.authority !== 'string' || step.authority.trim().length < 3) {
    errors.push(`Escalation step ${index + 1} requires an official authority title.`);
  }
  if (typeof step.channel !== 'string' || step.channel.trim().length < 3) {
    errors.push(`Escalation step ${index + 1} requires an access channel.`);
  }
  if (
    step.targetWindowDays !== null &&
    step.targetWindowDays !== undefined &&
    (typeof step.targetWindowDays !== 'number' ||
      !Number.isInteger(step.targetWindowDays) ||
      step.targetWindowDays < 0 ||
      step.targetWindowDays > POLICY_BOUNDS.MAX_ESCALATION_DAYS)
  ) {
    errors.push(
      `Escalation step ${index + 1} window must be 0-${POLICY_BOUNDS.MAX_ESCALATION_DAYS} days or null.`,
    );
  }
  return errors;
}

export function validateCoordinationRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  if (typeof record.id !== 'string' || !/^SC-[A-Z0-9-]{3,28}$/.test(record.id)) {
    errors.push('Record ID must match format SC-XXX.');
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 6) {
    errors.push('Title must be at least 6 characters.');
  }
  if (!Object.values(JURISDICTION_TIERS).includes(record.jurisdictionTier)) {
    errors.push('Invalid jurisdiction tier.');
  }
  if (!Object.values(SERVICE_DOMAINS).includes(record.serviceDomain)) {
    errors.push('Invalid service domain.');
  }
  if (!Object.values(WORKFLOW_STAGES).includes(record.stage)) {
    errors.push('Invalid workflow stage.');
  }
  if (typeof record.jurisdictionLabel !== 'string' || record.jurisdictionLabel.trim().length < 3) {
    errors.push('Jurisdiction label is required.');
  }
  if (typeof record.officialAuthority !== 'string' || record.officialAuthority.trim().length < 4) {
    errors.push('Official authority name is required.');
  }
  if (!Array.isArray(record.sources) || record.sources.length === 0) {
    errors.push('At least one official source record is required.');
  }
  if (!Array.isArray(record.escalationSteps) || record.escalationSteps.length === 0) {
    errors.push('At least one escalation step is required.');
  } else {
    record.escalationSteps.forEach((step, idx) => {
      errors.push(...validateEscalationStep(step, idx));
    });
  }
  if (!record.gates || typeof record.gates !== 'object') {
    errors.push('Review gates object is required.');
  }
  if (!Array.isArray(record.versions) || record.versions.length === 0) {
    errors.push('At least one immutable version snapshot is required.');
  }
  if (typeof record.informationalDisclaimer !== 'string' || record.informationalDisclaimer.trim().length < 15) {
    errors.push('Informational-only disclaimer is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateStoreState(state) {
  const errors = [];
  if (!state || typeof state !== 'object') {
    return { valid: false, errors: ['Store state must be an object.'] };
  }
  if (state.schemaVersion !== STORAGE_SCHEMA_VERSION) {
    errors.push(`Expected schemaVersion ${STORAGE_SCHEMA_VERSION}.`);
  }
  if (!Array.isArray(state.records)) {
    errors.push('records must be an array.');
  } else {
    state.records.forEach((record, idx) => {
      const check = validateCoordinationRecord(record);
      if (!check.valid) {
        errors.push(`Record[${idx}]: ${check.errors.join(' ')}`);
      }
    });
  }
  if (!state.policies || typeof state.policies !== 'object') {
    errors.push('policies map is required.');
  } else {
    Object.values(JURISDICTION_TIERS).forEach((tier) => {
      const check = validatePolicyConfig(state.policies[tier]);
      if (!check.valid) {
        errors.push(`Policy[${tier}]: ${check.errors.join(' ')}`);
      }
    });
  }
  if (!Array.isArray(state.auditLog)) {
    errors.push('auditLog must be an array.');
  }
  if (!Array.isArray(state.correctionDrafts)) {
    errors.push('correctionDrafts must be an array.');
  }
  return { valid: errors.length === 0, errors };
}
