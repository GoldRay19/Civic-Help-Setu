/**
 * Schema definitions, workflow state machine, RBAC matrix, and validators
 * for the Higher Education Fee Refund & Institutional Grievance Pathway (#7497).
 *
 * Governance invariant: Every record in this client-side planning tool is
 * informational only (`officiallyConfirmed === false`). No official refund
 * entitlement or institutional/regulator order is issued here.
 */

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'chs.higher_edu_fee_refund_pathway.v1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const WORKFLOW_STAGES = Object.freeze([
  { id: 'intake_draft', label: 'Intake Draft', order: 1 },
  { id: 'eligibility_review', label: 'Policy & Window Review', order: 2 },
  { id: 'evidence_assembly', label: 'Evidence Assembly', order: 3 },
  { id: 'authority_mapping', label: 'Authority Mapping', order: 4 },
  { id: 'institution_filing_prep', label: 'Institution Filing Prep', order: 5 },
  { id: 'escalation_ready', label: 'Regulator Escalation Ready', order: 6 },
  { id: 'on_hold', label: 'On Hold (Ambiguity / Missing Rule)', order: 7 },
  { id: 'local_closed', label: 'Locally Closed (Reference Only)', order: 8 },
]);

export const WORKFLOW_STAGE_IDS = Object.freeze(WORKFLOW_STAGES.map((s) => s.id));

export const STAGE_TRANSITIONS = Object.freeze({
  intake_draft: ['eligibility_review', 'on_hold', 'local_closed'],
  eligibility_review: ['intake_draft', 'evidence_assembly', 'on_hold', 'local_closed'],
  evidence_assembly: ['eligibility_review', 'authority_mapping', 'on_hold', 'local_closed'],
  authority_mapping: ['evidence_assembly', 'institution_filing_prep', 'on_hold', 'local_closed'],
  institution_filing_prep: ['authority_mapping', 'escalation_ready', 'on_hold', 'local_closed'],
  escalation_ready: ['institution_filing_prep', 'on_hold', 'local_closed'],
  on_hold: ['eligibility_review', 'evidence_assembly', 'authority_mapping', 'local_closed'],
  local_closed: ['intake_draft'],
});

export const ISSUE_TYPES = Object.freeze([
  {
    id: 'admission_withdrawal_refund',
    label: 'Admission Withdrawal Fee Refund',
    description: 'Refund request after cancelling or withdrawing from a seat relative to the notified admission cutoff date.',
  },
  {
    id: 'hostel_caution_deposit_refund',
    label: 'Hostel / Lab / Library Caution Deposit',
    description: 'Return of refundable security or caution deposits after programme exit or seat surrender.',
  },
  {
    id: 'original_certificate_withholding',
    label: 'Original Certificate Withholding',
    description: 'Dispute where an institution retains original marksheets, TC, or migration certificates.',
  },
  {
    id: 'double_or_failed_payment',
    label: 'Duplicate or Failed Online Fee Payment',
    description: 'Fee debited twice or deducted without receipt confirmation on the institution portal.',
  },
  {
    id: 'scholarship_fee_reimbursement_hold',
    label: 'Scholarship Adjustment / Clawback Dispute',
    description: 'Delayed refund of excess fee paid after scholarship sanction, or contested recovery notice.',
  },
  {
    id: 'excess_or_unnotified_fee_charge',
    label: 'Excess or Unnotified Fee Charge',
    description: 'Charges collected above the published prospectus or state fee-regulatory order.',
  },
  {
    id: 'unconstituted_sgrc_ombudsperson',
    label: 'Missing / Unresponsive SGRC or Ombudsperson',
    description: 'Institution lacks a constituted Student Grievance Redressal Committee or accessible Ombudsperson.',
  },
  {
    id: 'affiliated_college_transfer_refund',
    label: 'Affiliated College Transfer / NOC Refund Dispute',
    description: 'Jurisdiction overlap between affiliated college accounts office and parent university during transfer.',
  },
]);

export const ISSUE_TYPE_IDS = Object.freeze(ISSUE_TYPES.map((t) => t.id));

export const FRESHNESS_STATES = Object.freeze({
  CURRENT: 'current',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  SUPERSEDED: 'superseded',
  MISSING_SOURCE: 'missing_source',
});

export const FRESHNESS_LABELS = Object.freeze({
  [FRESHNESS_STATES.CURRENT]: 'Current',
  [FRESHNESS_STATES.STALE]: 'Stale — Needs Re-check',
  [FRESHNESS_STATES.CONFLICTING]: 'Conflicting Guidance',
  [FRESHNESS_STATES.SUPERSEDED]: 'Superseded Circular',
  [FRESHNESS_STATES.MISSING_SOURCE]: 'Missing Official Source',
});

export const CERTAINTY_STATES = Object.freeze({
  INDICATIVE_ONLY: 'indicative_only',
  NEEDS_VERIFICATION: 'needs_verification',
  CONFLICTING_GUIDANCE: 'conflicting_guidance',
  MISSING_OR_INCOMPLETE: 'missing_or_incomplete',
});

export const CERTAINTY_LABELS = Object.freeze({
  [CERTAINTY_STATES.INDICATIVE_ONLY]: 'Indicative Guidance (Not Official Decision)',
  [CERTAINTY_STATES.NEEDS_VERIFICATION]: 'Needs Source Verification',
  [CERTAINTY_STATES.CONFLICTING_GUIDANCE]: 'Conflicting Regulator / Prospectus Rules',
  [CERTAINTY_STATES.MISSING_OR_INCOMPLETE]: 'Missing or Incomplete Official Rules',
});

export const REVIEW_STATES = Object.freeze({
  REVIEWED_REFERENCE: 'reviewed_reference',
  PENDING_RECHECK: 'pending_recheck',
  DISPUTED_CONFLICT: 'disputed_conflict',
  ARCHIVED_SUPERSEDED: 'archived_superseded',
  UNAVAILABLE: 'unavailable',
});

export const REVIEW_STATE_LABELS = Object.freeze({
  [REVIEW_STATES.REVIEWED_REFERENCE]: 'Reviewed Reference',
  [REVIEW_STATES.PENDING_RECHECK]: 'Pending Recheck',
  [REVIEW_STATES.DISPUTED_CONFLICT]: 'Disputed / Conflicting',
  [REVIEW_STATES.ARCHIVED_SUPERSEDED]: 'Archived (Superseded)',
  [REVIEW_STATES.UNAVAILABLE]: 'Unavailable Record',
});

export const AMBIGUITY_STATUSES = Object.freeze({
  OPEN: 'open',
  RESOLVED: 'resolved',
});

export const COMMUNITY_REPORT_CATEGORIES = Object.freeze([
  { id: 'refund_delay', label: 'Reported Refund Delay' },
  { id: 'deduction_variance', label: 'Unexpected Deduction Reported' },
  { id: 'document_hold', label: 'Certificate Return Friction' },
  { id: 'sgrc_gap', label: 'SGRC / Ombudsperson Contact Gap' },
  { id: 'portal_issue', label: 'Portal / Receipt Reconciliation Issue' },
]);

export const COMMUNITY_REPORT_CATEGORY_IDS = Object.freeze(
  COMMUNITY_REPORT_CATEGORIES.map((c) => c.id),
);

export const ROLES = Object.freeze([
  {
    id: 'student_citizen',
    label: 'Student / Citizen Planner',
    summary: 'Creates local drafts, checks documents, logs unverified community observations, and reviews guidance.',
  },
  {
    id: 'intake_facilitator',
    label: 'Campus Helpdesk Facilitator',
    summary: 'Organizes local draft intake, updates checklist progress, and flags ambiguity holds for review.',
  },
  {
    id: 'policy_verifier',
    label: 'Policy & Source Verifier',
    summary: 'Reviews official source freshness, manages local jurisdiction rule overrides, and raises ambiguity holds.',
  },
  {
    id: 'compliance_reviewer',
    label: 'Grievance Compliance Reviewer',
    summary: 'Resolves ambiguity holds raised by another role and audits escalation readiness before local handoff.',
  },
  {
    id: 'legal_aid_observer',
    label: 'Legal Aid / Observer',
    summary: 'Read-only observer who reviews audit trails, authority matrices, and source provenance.',
  },
  {
    id: 'registry_admin',
    label: 'Local Registry Maintainer',
    summary: 'Maintains local config overrides and can raise/resolve holds raised by other roles; never issues official decisions.',
  },
]);

export const ROLE_IDS = Object.freeze(ROLES.map((r) => r.id));

const ROLE_PERMISSIONS = Object.freeze({
  student_citizen: Object.freeze({
    canCreateDraft: true,
    canUpdateChecklist: true,
    canAdvanceStage: true,
    canRaiseHold: true,
    canResolveHold: false,
    canManageOverrides: false,
    canSubmitCommunityReport: true,
    canRestoreVersion: true,
    canIssueOfficialDecision: false,
  }),
  intake_facilitator: Object.freeze({
    canCreateDraft: true,
    canUpdateChecklist: true,
    canAdvanceStage: true,
    canRaiseHold: true,
    canResolveHold: false,
    canManageOverrides: false,
    canSubmitCommunityReport: true,
    canRestoreVersion: true,
    canIssueOfficialDecision: false,
  }),
  policy_verifier: Object.freeze({
    canCreateDraft: true,
    canUpdateChecklist: true,
    canAdvanceStage: true,
    canRaiseHold: true,
    canResolveHold: true,
    canManageOverrides: true,
    canSubmitCommunityReport: true,
    canRestoreVersion: true,
    canIssueOfficialDecision: false,
  }),
  compliance_reviewer: Object.freeze({
    canCreateDraft: false,
    canUpdateChecklist: true,
    canAdvanceStage: true,
    canRaiseHold: true,
    canResolveHold: true,
    canManageOverrides: false,
    canSubmitCommunityReport: false,
    canRestoreVersion: true,
    canIssueOfficialDecision: false,
  }),
  legal_aid_observer: Object.freeze({
    canCreateDraft: false,
    canUpdateChecklist: false,
    canAdvanceStage: false,
    canRaiseHold: false,
    canResolveHold: false,
    canManageOverrides: false,
    canSubmitCommunityReport: false,
    canRestoreVersion: false,
    canIssueOfficialDecision: false,
  }),
  registry_admin: Object.freeze({
    canCreateDraft: true,
    canUpdateChecklist: true,
    canAdvanceStage: true,
    canRaiseHold: true,
    canResolveHold: true,
    canManageOverrides: true,
    canSubmitCommunityReport: true,
    canRestoreVersion: true,
    canIssueOfficialDecision: false,
  }),
});

export function checkRolePermission(roleId, action) {
  if (action === 'canIssueOfficialDecision') {
    return {
      allowed: false,
      reason: 'Civic Help Setu is informational only. Only the competent institution, university Ombudsperson, or statutory regulator can issue an official refund or grievance decision.',
    };
  }
  const perms = ROLE_PERMISSIONS[roleId];
  if (!perms) {
    return {
      allowed: false,
      reason: `Unknown simulated role "${String(roleId)}".`,
    };
  }
  if (!Object.prototype.hasOwnProperty.call(perms, action)) {
    return {
      allowed: false,
      reason: `Unknown permission action "${String(action)}".`,
    };
  }
  const allowed = Boolean(perms[action]);
  return {
    allowed,
    reason: allowed
      ? 'Action permitted for the selected simulated planning role.'
      : `Simulated role "${roleId}" does not have permission for "${action}".`,
  };
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isAllowedStageTransition(fromStage, toStage) {
  const targets = STAGE_TRANSITIONS[fromStage];
  if (!Array.isArray(targets)) return false;
  return targets.includes(toStage);
}

export function validateCaseRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Case record must be a plain object.'] };
  }
  if (typeof record.id !== 'string' || record.id.trim().length < 3) {
    errors.push('Case id is required.');
  }
  if (typeof record.maskedRef !== 'string' || !/^[A-Z]{2,5}-[A-Z0-9]{2,6}-\d{4}-\d{2}$/.test(record.maskedRef)) {
    errors.push('Masked reference must follow PREFIX-CODE-YYYY-NN (e.g., HFR-UGC-2026-01).');
  }
  if (typeof record.title !== 'string' || record.title.trim().length < 6) {
    errors.push('Case title must be at least 6 characters.');
  }
  if (typeof record.jurisdictionId !== 'string' || record.jurisdictionId.trim().length < 2) {
    errors.push('Jurisdiction profile id is required.');
  }
  if (!ISSUE_TYPE_IDS.includes(record.issueType)) {
    errors.push(`Invalid issueType: ${String(record.issueType)}.`);
  }
  if (!WORKFLOW_STAGE_IDS.includes(record.stage)) {
    errors.push(`Invalid workflow stage: ${String(record.stage)}.`);
  }
  if (record.officiallyConfirmed !== false) {
    errors.push('Governance invariant violation: officiallyConfirmed must always be false.');
  }
  if (record.withdrawalDate !== null && record.withdrawalDate !== undefined && record.withdrawalDate !== '') {
    if (!isValidIsoDate(record.withdrawalDate)) {
      errors.push('withdrawalDate must be an ISO date (YYYY-MM-DD) or empty.');
    }
  }
  if (record.lastNotifiedAdmissionDate !== null && record.lastNotifiedAdmissionDate !== undefined && record.lastNotifiedAdmissionDate !== '') {
    if (!isValidIsoDate(record.lastNotifiedAdmissionDate)) {
      errors.push('lastNotifiedAdmissionDate must be an ISO date (YYYY-MM-DD) or empty.');
    }
  }
  if (record.illustrativeFeePaid !== null && record.illustrativeFeePaid !== undefined && record.illustrativeFeePaid !== '') {
    const amount = Number(record.illustrativeFeePaid);
    if (!Number.isFinite(amount) || amount < 0 || amount > 50000000) {
      errors.push('illustrativeFeePaid must be a non-negative number up to 50,000,000.');
    }
  }
  if (record.ambiguityHold && typeof record.ambiguityHold === 'object') {
    if (![AMBIGUITY_STATUSES.OPEN, AMBIGUITY_STATUSES.RESOLVED].includes(record.ambiguityHold.status)) {
      errors.push('Invalid ambiguity hold status.');
    }
    if (record.ambiguityHold.status === AMBIGUITY_STATUSES.OPEN && typeof record.ambiguityHold.raisedByRole !== 'string') {
      errors.push('Open ambiguity hold must include raisedByRole.');
    }
  }
  if (!Array.isArray(record.checkedDocs)) {
    errors.push('checkedDocs must be an array.');
  }
  if (!Array.isArray(record.versionHistory)) {
    errors.push('versionHistory must be an array.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCommunityReport(report) {
  const errors = [];
  if (!report || typeof report !== 'object' || Array.isArray(report)) {
    return { valid: false, errors: ['Community report must be a plain object.'] };
  }
  if (report.isOfficial !== false || report.officiallyConfirmed !== false) {
    errors.push('Community reports must never be marked official or confirmed.');
  }
  if (report.verificationStatus !== 'unverified_community_report') {
    errors.push('Community report verificationStatus must remain "unverified_community_report".');
  }
  if (typeof report.id !== 'string' || report.id.trim().length < 3) {
    errors.push('Community report id is required.');
  }
  if (typeof report.jurisdictionId !== 'string' || report.jurisdictionId.trim().length < 2) {
    errors.push('Community report jurisdictionId is required.');
  }
  if (!COMMUNITY_REPORT_CATEGORY_IDS.includes(report.category)) {
    errors.push(`Invalid community report category: ${String(report.category)}.`);
  }
  if (typeof report.summary !== 'string' || report.summary.trim().length < 10) {
    errors.push('Community report summary must be at least 10 characters.');
  }
  if (typeof report.submittedDate !== 'string' || !isValidIsoDate(report.submittedDate)) {
    errors.push('Community report submittedDate must be a valid ISO date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionOverride(override) {
  const errors = [];
  if (!override || typeof override !== 'object' || Array.isArray(override)) {
    return { valid: false, errors: ['Override must be a plain object.'] };
  }
  if (typeof override.jurisdictionId !== 'string' || override.jurisdictionId.trim().length < 2) {
    errors.push('jurisdictionId is required for override.');
  }
  if (override.customDeadlineNote !== undefined && typeof override.customDeadlineNote !== 'string') {
    errors.push('customDeadlineNote must be a string.');
  }
  if (override.verifiedLastCheckedDate && !isValidIsoDate(override.verifiedLastCheckedDate)) {
    errors.push('verifiedLastCheckedDate must be a valid ISO date (YYYY-MM-DD).');
  }
  if (override.customAuthorityNote !== undefined && typeof override.customAuthorityNote !== 'string') {
    errors.push('customAuthorityNote must be a string.');
  }
  return { valid: errors.length === 0, errors };
}
