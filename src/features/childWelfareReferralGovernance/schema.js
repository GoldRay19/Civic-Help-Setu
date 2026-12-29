/**
 * @file schema.js
 * @description Data model, workflow stages, RBAC role definitions, statutory
 * authority tiers, transition matrix, jurisdiction configuration bounds,
 * uncertainty/ambiguity enums, and structural validators for the Child Welfare
 * Service Referral Directory Governance System (#7503).
 */

export const SCHEMA_VERSION = '1.0.0';
export const GOVERNANCE_RULE_VERSION = 'CW-DIR-GOV-2026.1';

/**
 * 9-state governance lifecycle separating drafting, multi-step statutory review,
 * ambiguity hold, publication of informational guidance, suspension, and supersession.
 */
export const WORKFLOW_STAGES = Object.freeze({
  DRAFT: 'draft',
  IN_SOURCE_REVIEW: 'in_source_review',
  IN_SAFEGUARDING_REVIEW: 'in_safeguarding_review',
  IN_ACCESSIBILITY_LEGAL_REVIEW: 'in_accessibility_legal_review',
  READY_FOR_PUBLISH: 'ready_for_publish',
  PUBLISHED: 'published',
  AMBIGUITY_HOLD: 'ambiguity_hold',
  CHANGES_REQUESTED: 'changes_requested',
  SUSPENDED_STALE: 'suspended_stale',
  SUPERSEDED: 'superseded',
});

export const WORKFLOW_STAGE_ORDER = Object.freeze([
  WORKFLOW_STAGES.DRAFT,
  WORKFLOW_STAGES.IN_SOURCE_REVIEW,
  WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
  WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
  WORKFLOW_STAGES.READY_FOR_PUBLISH,
  WORKFLOW_STAGES.PUBLISHED,
]);

export const WORKFLOW_STAGE_META = Object.freeze({
  [WORKFLOW_STAGES.DRAFT]: {
    id: WORKFLOW_STAGES.DRAFT,
    label: 'Draft',
    labelHi: 'प्रारूप (ड्राफ्ट)',
    shortLabel: 'Draft',
    description: 'Initial directory entry drafted with official referral channel metadata and zero child case details.',
    tone: 'neutral',
  },
  [WORKFLOW_STAGES.IN_SOURCE_REVIEW]: {
    id: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    label: 'Source Verification',
    labelHi: 'स्रोत सत्यापन',
    shortLabel: 'Source Review',
    description: 'Independent check of .gov.in / .nic.in gazette notifications, helplines, effective dates, and jurisdiction scope.',
    tone: 'info',
  },
  [WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW]: {
    id: WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    label: 'Safeguarding & Jurisdiction Review',
    labelHi: 'सुरक्षा एवं अधिकार क्षेत्र समीक्षा',
    shortLabel: 'Safeguarding Review',
    description: 'Checks Section 74 JJ Act privacy compliance, 1098/112 emergency-first routing, and CWC/DCPU/SJPU authority accuracy.',
    tone: 'info',
  },
  [WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW]: {
    id: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    label: 'Accessibility & Legal Disclaimer Review',
    labelHi: 'सुलभता एवं विधिक अस्वीकरण समीक्षा',
    shortLabel: 'A11y & Legal Check',
    description: 'Verifies plain language, bilingual coverage, offline fallback, and clear informational-only disclaimer boundary.',
    tone: 'info',
  },
  [WORKFLOW_STAGES.READY_FOR_PUBLISH]: {
    id: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    label: 'Ready for Publish',
    labelHi: 'प्रकाशन हेतु तैयार',
    shortLabel: 'Ready',
    description: 'All mandatory review gates passed with distinct reviewer handles and no blocking ambiguity flags.',
    tone: 'success',
  },
  [WORKFLOW_STAGES.PUBLISHED]: {
    id: WORKFLOW_STAGES.PUBLISHED,
    label: 'Published (Informational)',
    labelHi: 'प्रकाशित (केवल सूचनात्मक)',
    shortLabel: 'Published',
    description: 'Visible as verified informational referral guidance — never an official decision, order, or submission.',
    tone: 'success',
  },
  [WORKFLOW_STAGES.AMBIGUITY_HOLD]: {
    id: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    label: 'Ambiguity Hold',
    labelHi: 'अस्पष्टता रोक',
    shortLabel: 'Ambiguity Hold',
    description: 'Publication paused pending resolution of conflicting notifications, boundary overlaps, or missing dates.',
    tone: 'warning',
  },
  [WORKFLOW_STAGES.CHANGES_REQUESTED]: {
    id: WORKFLOW_STAGES.CHANGES_REQUESTED,
    label: 'Changes Requested',
    labelHi: 'संशोधन आवश्यक',
    shortLabel: 'Changes Needed',
    description: 'Returned by a reviewer for factual updates, official link replacement, or redaction corrections.',
    tone: 'warning',
  },
  [WORKFLOW_STAGES.SUSPENDED_STALE]: {
    id: WORKFLOW_STAGES.SUSPENDED_STALE,
    label: 'Suspended (Stale / Disputed)',
    labelHi: 'निलंबित (पुराना / विवादित)',
    shortLabel: 'Suspended',
    description: 'Temporarily withheld from active referral guidance because official verification lapsed or a dispute is open.',
    tone: 'danger',
  },
  [WORKFLOW_STAGES.SUPERSEDED]: {
    id: WORKFLOW_STAGES.SUPERSEDED,
    label: 'Superseded (Archived)',
    labelHi: 'प्रतिस्थापित (संग्रहीत)',
    shortLabel: 'Superseded',
    description: 'Retained for audit lineage only after a newer verified official notification replaced this entry.',
    tone: 'neutral',
  },
});

/**
 * Six distinct governance roles enforcing separation of duties (SoD).
 * Handles are always masked (e.g., CW-SRC-03) — never personal names or emails.
 */
export const GOVERNANCE_ROLES = Object.freeze({
  DRAFTER: 'drafter',
  DIRECTORY_CUSTODIAN: 'directory_custodian',
  SOURCE_VERIFIER: 'source_verifier',
  SAFEGUARDING_REVIEWER: 'safeguarding_reviewer',
  A11Y_LEGAL_REVIEWER: 'a11y_legal_reviewer',
  PUBLISHING_APPROVER: 'publishing_approver',
});

export const ROLE_DEFINITIONS = Object.freeze({
  [GOVERNANCE_ROLES.DRAFTER]: {
    id: GOVERNANCE_ROLES.DRAFTER,
    label: 'Directory Drafter',
    labelHi: 'निर्देशिका प्रारूपकार',
    defaultHandle: 'CW-DFT-01',
    authoritySummary: 'Creates draft service referral records, attaches official source links, and submits for source verification.',
    canApproveGate: null,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: false,
    canAcceptWithDisclaimer: false,
    canRollback: false,
    canConfigurePolicy: false,
  },
  [GOVERNANCE_ROLES.DIRECTORY_CUSTODIAN]: {
    id: GOVERNANCE_ROLES.DIRECTORY_CUSTODIAN,
    label: 'Directory Custodian',
    labelHi: 'निर्देशिका संरक्षक',
    defaultHandle: 'CW-CST-02',
    authoritySummary: 'Maintains jurisdiction ownership, responds to change requests, raises ambiguity flags, and initiates non-destructive rollback drafts.',
    canApproveGate: null,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: false,
    canAcceptWithDisclaimer: false,
    canRollback: true,
    canConfigurePolicy: false,
  },
  [GOVERNANCE_ROLES.SOURCE_VERIFIER]: {
    id: GOVERNANCE_ROLES.SOURCE_VERIFIER,
    label: 'Official Source Verifier',
    labelHi: 'आधिकारिक स्रोत सत्यापक',
    defaultHandle: 'CW-SRC-03',
    authoritySummary: 'Independently verifies .gov.in / .nic.in links, gazette/order dates, helpline accuracy, and freshness status.',
    canApproveGate: 'source',
    canRaiseAmbiguity: true,
    canResolveAmbiguity: true,
    canAcceptWithDisclaimer: false,
    canRollback: false,
    canConfigurePolicy: false,
  },
  [GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER]: {
    id: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
    label: 'Child Safeguarding Reviewer',
    labelHi: 'बाल संरक्षण समीक्षक',
    defaultHandle: 'CW-SFG-04',
    authoritySummary: 'Reviews JJ Act Section 74 identity safeguards, 1098/112 emergency escalation, and CWC/DCPU/SJPU jurisdiction boundaries.',
    canApproveGate: 'safeguarding',
    canRaiseAmbiguity: true,
    canResolveAmbiguity: true,
    canAcceptWithDisclaimer: false,
    canRollback: false,
    canConfigurePolicy: false,
  },
  [GOVERNANCE_ROLES.A11Y_LEGAL_REVIEWER]: {
    id: GOVERNANCE_ROLES.A11Y_LEGAL_REVIEWER,
    label: 'A11y & Legal Disclaimer Reviewer',
    labelHi: 'सुलभता एवं विधिक समीक्षक',
    defaultHandle: 'CW-LEG-05',
    authoritySummary: 'Audits plain language, Hindi/English parity, keyboard/screen-reader usability, offline fallback, and informational-only boundaries.',
    canApproveGate: 'accessibilityLegal',
    canRaiseAmbiguity: true,
    canResolveAmbiguity: false,
    canAcceptWithDisclaimer: false,
    canRollback: false,
    canConfigurePolicy: false,
  },
  [GOVERNANCE_ROLES.PUBLISHING_APPROVER]: {
    id: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
    label: 'Publishing Approver',
    labelHi: 'प्रकाशन अनुमोदक',
    defaultHandle: 'CW-PUB-06',
    authoritySummary: 'Releases fully verified records, issues public disclaimers for non-blocking ambiguities, suspends stale entries, or archives superseded records.',
    canApproveGate: null,
    canRaiseAmbiguity: true,
    canResolveAmbiguity: true,
    canAcceptWithDisclaimer: true,
    canRollback: true,
    canConfigurePolicy: true,
  },
});

export const REVIEW_GATE_KEYS = Object.freeze([
  'source',
  'safeguarding',
  'accessibilityLegal',
]);

export const REVIEW_GATE_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  CHANGES_REQUESTED: 'changes_requested',
});

export const REVIEW_GATE_META = Object.freeze({
  source: {
    key: 'source',
    label: 'Official Source Gate',
    labelHi: 'आधिकारिक स्रोत गेट',
    requiredRole: GOVERNANCE_ROLES.SOURCE_VERIFIER,
    stage: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
  },
  safeguarding: {
    key: 'safeguarding',
    label: 'Safeguarding & Jurisdiction Gate',
    labelHi: 'सुरक्षा एवं अधिकार क्षेत्र गेट',
    requiredRole: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
    stage: WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
  },
  accessibilityLegal: {
    key: 'accessibilityLegal',
    label: 'Accessibility & Legal Gate',
    labelHi: 'सुलभता एवं विधिक गेट',
    requiredRole: GOVERNANCE_ROLES.A11Y_LEGAL_REVIEWER,
    stage: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
  },
});

/**
 * Jurisdiction tiers used for differentiated review cadences, quorum rules, and governance authority.
 */
export const JURISDICTION_TIERS = Object.freeze({
  EMERGENCY_ROUTING: 'emergency_routing',
  NATIONAL: 'national',
  STATE: 'state',
  DISTRICT: 'district',
});

export const JURISDICTION_TIER_LABELS = Object.freeze({
  [JURISDICTION_TIERS.EMERGENCY_ROUTING]: 'Emergency Routing (24×7)',
  [JURISDICTION_TIERS.NATIONAL]: 'National / Central',
  [JURISDICTION_TIERS.STATE]: 'State / UT',
  [JURISDICTION_TIERS.DISTRICT]: 'District / Statutory Unit',
});

export const SERVICE_CATEGORIES = Object.freeze([
  'emergency_helpline',
  'statutory_committee',
  'protection_unit',
  'police_special_unit',
  'adoption_guardianship',
  'grievance_redressal',
  'legal_aid',
  'missing_child_portal',
  'school_education_support',
]);

export const SERVICE_CATEGORY_LABELS = Object.freeze({
  emergency_helpline: 'Emergency Helpline (1098 / 112)',
  statutory_committee: 'Child Welfare Committee (CWC)',
  protection_unit: 'District Child Protection Unit (DCPU)',
  police_special_unit: 'Special Juvenile Police Unit (SJPU)',
  adoption_guardianship: 'Adoption & Guardianship (CARA)',
  grievance_redressal: 'Rights Monitoring & Grievance (NCPCR / SCPCR)',
  legal_aid: 'Child Legal Aid (NALSA / SLSA / DLSA)',
  missing_child_portal: 'Missing Child Official Portal',
  school_education_support: 'Education Continuity & RTE Support',
});

export const SOURCE_TYPES = Object.freeze([
  'statute_gazette',
  'ministerial_notification',
  'state_gazette',
  'department_circular',
  'police_notification',
  'statutory_portal',
  'commission_advisory',
]);

export const SOURCE_TYPE_LABELS = Object.freeze({
  statute_gazette: 'Central Statute / Gazette',
  ministerial_notification: 'Ministerial Notification',
  state_gazette: 'State Gazette Order',
  department_circular: 'Department Circular / SOP',
  police_notification: 'Police / Home Dept. Notification',
  statutory_portal: 'Official Statutory Portal',
  commission_advisory: 'Statutory Commission Advisory',
});

export const UNCERTAINTY_STATES = Object.freeze({
  VERIFIED: 'verified',
  AGING: 'aging',
  STALE: 'stale',
  INCOMPLETE: 'incomplete',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
});

export const UNCERTAINTY_META = Object.freeze({
  [UNCERTAINTY_STATES.VERIFIED]: {
    id: UNCERTAINTY_STATES.VERIFIED,
    label: 'Verified Fresh',
    labelHi: 'ताज़ा सत्यापित',
    tone: 'success',
    blocking: false,
  },
  [UNCERTAINTY_STATES.AGING]: {
    id: UNCERTAINTY_STATES.AGING,
    label: 'Aging (91–180 days)',
    labelHi: 'पुराना हो रहा है (91–180 दिन)',
    tone: 'warning',
    blocking: false,
  },
  [UNCERTAINTY_STATES.STALE]: {
    id: UNCERTAINTY_STATES.STALE,
    label: 'Stale (>180 days)',
    labelHi: 'पुराना (>180 दिन)',
    tone: 'danger',
    blocking: true,
  },
  [UNCERTAINTY_STATES.INCOMPLETE]: {
    id: UNCERTAINTY_STATES.INCOMPLETE,
    label: 'Dates Incomplete',
    labelHi: 'तिथियां अपूर्ण',
    tone: 'warning',
    blocking: true,
  },
  [UNCERTAINTY_STATES.CONFLICTING]: {
    id: UNCERTAINTY_STATES.CONFLICTING,
    label: 'Conflicting Sources',
    labelHi: 'परस्पर विरोधी स्रोत',
    tone: 'danger',
    blocking: true,
  },
  [UNCERTAINTY_STATES.UNAVAILABLE]: {
    id: UNCERTAINTY_STATES.UNAVAILABLE,
    label: 'Source Unavailable',
    labelHi: 'स्रोत अनुपलब्ध',
    tone: 'danger',
    blocking: true,
  },
});

export const AMBIGUITY_TYPES = Object.freeze({
  CONFLICTING_NOTIFICATION: 'conflicting_notification',
  BOUNDARY_OVERLAP: 'boundary_overlap',
  SUPERSEDED_CONTACT: 'superseded_contact',
  MISSING_EFFECTIVE_DATE: 'missing_effective_date',
  UNAVAILABLE_PORTAL: 'unavailable_portal',
  STATUTORY_INTERPRETATION: 'statutory_interpretation',
});

export const AMBIGUITY_TYPE_LABELS = Object.freeze({
  [AMBIGUITY_TYPES.CONFLICTING_NOTIFICATION]: 'Conflicting Official Notifications',
  [AMBIGUITY_TYPES.BOUNDARY_OVERLAP]: 'Jurisdiction / District Boundary Overlap',
  [AMBIGUITY_TYPES.SUPERSEDED_CONTACT]: 'Potentially Superseded Contact / Helpline',
  [AMBIGUITY_TYPES.MISSING_EFFECTIVE_DATE]: 'Missing Published or Effective Date',
  [AMBIGUITY_TYPES.UNAVAILABLE_PORTAL]: 'Official Portal Unavailable / Broken',
  [AMBIGUITY_TYPES.STATUTORY_INTERPRETATION]: 'Ambiguous Statutory Referral Scope',
});

export const AMBIGUITY_STATUS = Object.freeze({
  OPEN: 'open',
  RESOLVED: 'resolved',
  ACCEPTED_WITH_DISCLAIMER: 'accepted_with_disclaimer',
});

export const FRESHNESS_THRESHOLDS = Object.freeze({
  FRESH_MAX_DAYS: 90,
  AGING_MAX_DAYS: 180,
});

export const POLICY_BOUNDS = Object.freeze({
  MIN_CADENCE_DAYS: 14,
  MAX_CADENCE_DAYS: 365,
  MIN_DISTINCT_REVIEWERS: 2,
  MAX_DISTINCT_REVIEWERS: 4,
});

/**
 * Allowed stage transitions and permitted roles per transition.
 * Any unlisted transition is rejected by the engine.
 */
export const ALLOWED_TRANSITIONS = Object.freeze([
  {
    from: WORKFLOW_STAGES.DRAFT,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    roles: [GOVERNANCE_ROLES.DRAFTER, GOVERNANCE_ROLES.DIRECTORY_CUSTODIAN],
    label: 'Submit for Source Verification',
  },
  {
    from: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    to: WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    roles: [GOVERNANCE_ROLES.SOURCE_VERIFIER],
    label: 'Approve Source & Forward to Safeguarding',
    gateKey: 'source',
    gateDecision: REVIEW_GATE_STATUS.APPROVED,
  },
  {
    from: WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    to: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    roles: [GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER],
    label: 'Approve Safeguarding & Forward to A11y/Legal',
    gateKey: 'safeguarding',
    gateDecision: REVIEW_GATE_STATUS.APPROVED,
  },
  {
    from: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    to: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    roles: [GOVERNANCE_ROLES.A11Y_LEGAL_REVIEWER],
    label: 'Approve A11y/Legal & Mark Ready',
    gateKey: 'accessibilityLegal',
    gateDecision: REVIEW_GATE_STATUS.APPROVED,
  },
  {
    from: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    to: WORKFLOW_STAGES.PUBLISHED,
    roles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    label: 'Publish Informational Record',
    requiresAllGatesApproved: true,
  },
  {
    from: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    to: WORKFLOW_STAGES.CHANGES_REQUESTED,
    roles: [GOVERNANCE_ROLES.SOURCE_VERIFIER],
    label: 'Request Source Changes',
    gateKey: 'source',
    gateDecision: REVIEW_GATE_STATUS.CHANGES_REQUESTED,
  },
  {
    from: WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    to: WORKFLOW_STAGES.CHANGES_REQUESTED,
    roles: [GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER],
    label: 'Request Safeguarding Changes',
    gateKey: 'safeguarding',
    gateDecision: REVIEW_GATE_STATUS.CHANGES_REQUESTED,
  },
  {
    from: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    to: WORKFLOW_STAGES.CHANGES_REQUESTED,
    roles: [GOVERNANCE_ROLES.A11Y_LEGAL_REVIEWER],
    label: 'Request A11y / Legal Changes',
    gateKey: 'accessibilityLegal',
    gateDecision: REVIEW_GATE_STATUS.CHANGES_REQUESTED,
  },
  {
    from: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    to: WORKFLOW_STAGES.CHANGES_REQUESTED,
    roles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    label: 'Return for Revisions',
  },
  {
    from: WORKFLOW_STAGES.CHANGES_REQUESTED,
    to: WORKFLOW_STAGES.DRAFT,
    roles: [GOVERNANCE_ROLES.DRAFTER, GOVERNANCE_ROLES.DIRECTORY_CUSTODIAN],
    label: 'Reopen as Draft',
  },
  {
    from: WORKFLOW_STAGES.CHANGES_REQUESTED,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    roles: [GOVERNANCE_ROLES.DRAFTER, GOVERNANCE_ROLES.DIRECTORY_CUSTODIAN],
    label: 'Resubmit for Source Verification',
  },
  {
    from: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    to: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    roles: [
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
      GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
    ],
    label: 'Place on Ambiguity Hold',
  },
  {
    from: WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    to: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    roles: [
      GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      GOVERNANCE_ROLES.SOURCE_VERIFIER,
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
    ],
    label: 'Place on Ambiguity Hold',
  },
  {
    from: WORKFLOW_STAGES.IN_ACCESSIBILITY_LEGAL_REVIEW,
    to: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    roles: [
      GOVERNANCE_ROLES.A11Y_LEGAL_REVIEWER,
      GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER,
      GOVERNANCE_ROLES.PUBLISHING_APPROVER,
    ],
    label: 'Place on Ambiguity Hold',
  },
  {
    from: WORKFLOW_STAGES.READY_FOR_PUBLISH,
    to: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    roles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER, GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER],
    label: 'Hold Before Publish (Ambiguity)',
  },
  {
    from: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    roles: [GOVERNANCE_ROLES.SOURCE_VERIFIER, GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    label: 'Resume at Source Verification',
  },
  {
    from: WORKFLOW_STAGES.AMBIGUITY_HOLD,
    to: WORKFLOW_STAGES.IN_SAFEGUARDING_REVIEW,
    roles: [GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER, GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    label: 'Resume at Safeguarding Review',
  },
  {
    from: WORKFLOW_STAGES.PUBLISHED,
    to: WORKFLOW_STAGES.SUSPENDED_STALE,
    roles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER, GOVERNANCE_ROLES.SOURCE_VERIFIER],
    label: 'Suspend (Stale / Disputed)',
  },
  {
    from: WORKFLOW_STAGES.PUBLISHED,
    to: WORKFLOW_STAGES.DRAFT,
    roles: [GOVERNANCE_ROLES.DIRECTORY_CUSTODIAN, GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    label: 'Open Revision Draft',
  },
  {
    from: WORKFLOW_STAGES.PUBLISHED,
    to: WORKFLOW_STAGES.SUPERSEDED,
    roles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    label: 'Archive as Superseded',
  },
  {
    from: WORKFLOW_STAGES.SUSPENDED_STALE,
    to: WORKFLOW_STAGES.IN_SOURCE_REVIEW,
    roles: [GOVERNANCE_ROLES.DIRECTORY_CUSTODIAN, GOVERNANCE_ROLES.SOURCE_VERIFIER],
    label: 'Re-enter Source Verification',
  },
  {
    from: WORKFLOW_STAGES.SUSPENDED_STALE,
    to: WORKFLOW_STAGES.SUPERSEDED,
    roles: [GOVERNANCE_ROLES.PUBLISHING_APPROVER],
    label: 'Archive as Superseded',
  },
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  ILLUSTRATIVE_SEED: 'illustrative_seed',
  USER_ENTERED_LOCAL: 'user_entered_local',
});

export function isIsoDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function validateJurisdictionConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Jurisdiction configuration must be an object.'] };
  }
  if (!Object.values(JURISDICTION_TIERS).includes(config.tier)) {
    errors.push('Unknown jurisdiction tier.');
  }
  const cadence = Number(config.reviewCadenceDays);
  if (
    !Number.isInteger(cadence) ||
    cadence < POLICY_BOUNDS.MIN_CADENCE_DAYS ||
    cadence > POLICY_BOUNDS.MAX_CADENCE_DAYS
  ) {
    errors.push(
      `Review cadence must be a whole number between ${POLICY_BOUNDS.MIN_CADENCE_DAYS} and ${POLICY_BOUNDS.MAX_CADENCE_DAYS} days.`,
    );
  }
  const quorum = Number(config.minDistinctReviewers);
  if (
    !Number.isInteger(quorum) ||
    quorum < POLICY_BOUNDS.MIN_DISTINCT_REVIEWERS ||
    quorum > POLICY_BOUNDS.MAX_DISTINCT_REVIEWERS
  ) {
    errors.push(
      `Minimum distinct reviewers must be between ${POLICY_BOUNDS.MIN_DISTINCT_REVIEWERS} and ${POLICY_BOUNDS.MAX_DISTINCT_REVIEWERS}.`,
    );
  }
  if (typeof config.requireEmergencyCheck !== 'boolean') {
    errors.push('requireEmergencyCheck must be a boolean.');
  }
  if (typeof config.requireOfflineFallback !== 'boolean') {
    errors.push('requireOfflineFallback must be a boolean.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateDirectoryRecordSchema(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be a valid object.'] };
  }
  if (typeof record.id !== 'string' || !/^[A-Z0-9-]{4,32}$/.test(record.id)) {
    errors.push('Record ID must be 4–32 uppercase letters, digits, or hyphens.');
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 8) {
    errors.push('Title must be at least 8 characters long.');
  }
  if (typeof record.summary !== 'string' || record.summary.trim().length < 16) {
    errors.push('Informational summary must be at least 16 characters long.');
  }
  if (!SERVICE_CATEGORIES.includes(record.category)) {
    errors.push('Select a valid child welfare service category.');
  }
  if (!Object.values(JURISDICTION_TIERS).includes(record.jurisdictionTier)) {
    errors.push('Select a valid jurisdiction tier.');
  }
  if (typeof record.stateCode !== 'string' || !/^[A-Z]{2,4}$/.test(record.stateCode)) {
    errors.push('State/UT code must be 2–4 uppercase letters (e.g., IN, KA, DL, MH).');
  }
  if (typeof record.districtLabel !== 'string' || record.districtLabel.trim().length < 2) {
    errors.push('Jurisdiction / district label is required.');
  }
  if (typeof record.governingAuthority !== 'string' || record.governingAuthority.trim().length < 4) {
    errors.push('Governing statutory authority is required.');
  }
  if (!Object.values(WORKFLOW_STAGES).includes(record.stage)) {
    errors.push('Record workflow stage is invalid.');
  }
  if (typeof record.version !== 'number' || !Number.isInteger(record.version) || record.version < 1) {
    errors.push('Record version must be a positive integer.');
  }
  if (typeof record.drafterHandle !== 'string' || record.drafterHandle.trim().length < 4) {
    errors.push('Masked drafter role handle is required.');
  }
  if (typeof record.source !== 'object' || !record.source) {
    errors.push('Official source provenance object is required.');
  } else {
    if (!Object.values(SOURCE_TYPES).includes(record.source.sourceType)) {
      errors.push('Official source type is invalid.');
    }
    if (record.source.publishedDate && !isIsoDateString(record.source.publishedDate)) {
      errors.push('Published date must use YYYY-MM-DD format.');
    }
    if (record.source.effectiveDate && !isIsoDateString(record.source.effectiveDate)) {
      errors.push('Effective date must use YYYY-MM-DD format.');
    }
    if (record.source.lastVerifiedDate && !isIsoDateString(record.source.lastVerifiedDate)) {
      errors.push('Last verified date must use YYYY-MM-DD format.');
    }
  }
  if (!record.gates || typeof record.gates !== 'object') {
    errors.push('Review gates object is required.');
  } else {
    for (const key of REVIEW_GATE_KEYS) {
      const gate = record.gates[key];
      if (!gate || !Object.values(REVIEW_GATE_STATUS).includes(gate.status)) {
        errors.push(`Review gate "${key}" has an invalid status.`);
      }
    }
  }
  if (record.officiallyConfirmed !== false) {
    errors.push('Directory records are informational only and must keep officiallyConfirmed as false.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateTransitionRequest(record, toStage, role, actorHandle) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, transition: null, errors: ['No active record selected.'] };
  }
  if (!Object.values(GOVERNANCE_ROLES).includes(role)) {
    errors.push('Select a valid governance role.');
  }
  if (typeof actorHandle !== 'string' || actorHandle.trim().length < 4) {
    errors.push('A masked actor handle (e.g., CW-SRC-03) is required.');
  }
  const transition = ALLOWED_TRANSITIONS.find(
    (entry) => entry.from === record.stage && entry.to === toStage,
  );
  if (!transition) {
    errors.push(
      `Transition from "${record.stage}" to "${toStage}" is not allowed by the governance state machine.`,
    );
    return { valid: false, transition: null, errors };
  }
  if (!transition.roles.includes(role)) {
    errors.push(
      `Role "${ROLE_DEFINITIONS[role]?.label || role}" is not authorized to perform "${transition.label}".`,
    );
  }
  return { valid: errors.length === 0, transition, errors };
}
