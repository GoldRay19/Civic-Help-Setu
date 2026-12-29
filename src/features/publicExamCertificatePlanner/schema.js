/**
 * Schema, state machine, RBAC, uncertainty, and validation definitions
 * for the Public Examination Certificate Correction & Duplicate Issuance Planner (#7498).
 *
 * Invariant: Informational guidance only. Every case and community report enforces
 * `officiallyConfirmed === false`, and no role may issue an official board decision.
 */

export const SCHEMA_VERSION = 1;
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const WORKFLOW_STAGES = Object.freeze([
  'intake_draft',
  'source_verification',
  'authority_mapping',
  'document_gap_check',
  'ambiguity_hold',
  'packet_ready',
  'awaiting_board_portal',
  'archived_local',
]);

export const WORKFLOW_STAGE_LABELS = Object.freeze({
  intake_draft: 'Intake Draft',
  source_verification: 'Source Verification',
  authority_mapping: 'Authority & Jurisdiction',
  document_gap_check: 'Document Gap Check',
  ambiguity_hold: 'Ambiguity Hold',
  packet_ready: 'Checklist Ready (Not Submitted)',
  awaiting_board_portal: 'Awaiting Official Board Portal',
  archived_local: 'Archived Locally',
});

export const WORKFLOW_TRANSITIONS = Object.freeze({
  intake_draft: ['source_verification', 'ambiguity_hold', 'archived_local'],
  source_verification: [
    'intake_draft',
    'authority_mapping',
    'ambiguity_hold',
    'archived_local',
  ],
  authority_mapping: [
    'source_verification',
    'document_gap_check',
    'ambiguity_hold',
    'archived_local',
  ],
  document_gap_check: [
    'authority_mapping',
    'ambiguity_hold',
    'packet_ready',
    'archived_local',
  ],
  ambiguity_hold: [
    'source_verification',
    'authority_mapping',
    'document_gap_check',
    'archived_local',
  ],
  packet_ready: [
    'document_gap_check',
    'awaiting_board_portal',
    'ambiguity_hold',
    'archived_local',
  ],
  awaiting_board_portal: ['packet_ready', 'ambiguity_hold', 'archived_local'],
  archived_local: ['intake_draft'],
});

export const SERVICE_REQUEST_TYPES = Object.freeze([
  'name_spelling_correction',
  'parent_guardian_correction',
  'dob_correction',
  'photo_gender_category_correction',
  'duplicate_marksheet_certificate',
  'damaged_certificate_replacement',
  'provisional_to_original_migration',
  'cross_record_mismatch_reconciliation',
]);

export const SERVICE_REQUEST_TYPE_LABELS = Object.freeze({
  name_spelling_correction: 'Candidate Name / Spelling Correction',
  parent_guardian_correction: 'Parent / Guardian Name Correction',
  dob_correction: 'Date of Birth (DOB) Correction',
  photo_gender_category_correction: 'Photograph / Gender / Category Update',
  duplicate_marksheet_certificate: 'Duplicate Marksheet / Passing Certificate (Lost)',
  damaged_certificate_replacement: 'Replacement of Damaged / Mutilated Certificate',
  provisional_to_original_migration: 'Provisional-to-Original / Migration Certificate',
  cross_record_mismatch_reconciliation: 'Cross-Record Mismatch (Board vs DigiLocker/ID)',
});

export const DOCUMENT_TYPES = Object.freeze([
  'secondary_class_10_marksheet',
  'secondary_class_10_passing_cert',
  'senior_secondary_class_12_marksheet',
  'senior_secondary_class_12_passing_cert',
  'migration_certificate',
  'provisional_certificate',
]);

export const DOCUMENT_TYPE_LABELS = Object.freeze({
  secondary_class_10_marksheet: 'Class 10 / Secondary Marksheet',
  secondary_class_10_passing_cert: 'Class 10 / Secondary Passing Certificate',
  senior_secondary_class_12_marksheet: 'Class 12 / Senior Secondary Marksheet',
  senior_secondary_class_12_passing_cert: 'Class 12 / Senior Secondary Passing Certificate',
  migration_certificate: 'Migration Certificate',
  provisional_certificate: 'Provisional Certificate',
});

export const FRESHNESS_STATUSES = Object.freeze([
  'current',
  'aging',
  'stale',
  'conflicting_guidance',
  'superseded_circular',
  'missing_source',
]);

export const FRESHNESS_STATUS_LABELS = Object.freeze({
  current: 'Current',
  aging: 'Aging (Review Soon)',
  stale: 'Stale (Re-verify)',
  conflicting_guidance: 'Conflicting Guidance',
  superseded_circular: 'Superseded Circular',
  missing_source: 'Missing Official Source',
});

export const UNCERTAINTY_STATES = Object.freeze([
  'verified_guidance_available',
  'partially_verified',
  'conflicting_or_superseded',
  'missing_or_incomplete_rules',
  'record_unavailable_needs_board',
]);

export const UNCERTAINTY_STATE_LABELS = Object.freeze({
  verified_guidance_available: 'Guidance Verified (Informational)',
  partially_verified: 'Partially Verified — Check Board Notice',
  conflicting_or_superseded: 'Conflicting / Superseded Circulars',
  missing_or_incomplete_rules: 'Missing or Incomplete Board Rules',
  record_unavailable_needs_board: 'Record Unavailable — Verify with Board',
});

export const AMBIGUITY_TYPES = Object.freeze([
  'conflicting_circular',
  'missing_time_window_rule',
  'school_closure_or_unresponsive',
  'gazette_or_court_order_unclear',
  'digilocker_sync_mismatch',
  'legacy_pre_digitisation_record',
  'fee_schedule_unverified',
  'inter_board_jurisdiction_gap',
]);

export const AMBIGUITY_TYPE_LABELS = Object.freeze({
  conflicting_circular: 'Conflicting Official Circulars',
  missing_time_window_rule: 'Unclear Time-Limit / Condonation Rule',
  school_closure_or_unresponsive: 'Closed or Unresponsive School / Forwarding Unit',
  gazette_or_court_order_unclear: 'Unclear Affidavit / Gazette / Court Order Need',
  digilocker_sync_mismatch: 'DigiLocker / NAD Digital Sync Mismatch',
  legacy_pre_digitisation_record: 'Pre-Digitisation / Archive Record Unavailable',
  fee_schedule_unverified: 'Fee Schedule Unverified / Dated',
  inter_board_jurisdiction_gap: 'Cross-State / Inter-Board Authority Gap',
});

export const AMBIGUITY_SEVERITIES = Object.freeze(['low', 'medium', 'high']);

export const AMBIGUITY_STATUSES = Object.freeze([
  'open',
  'resolved',
  'escalated_external',
]);

export const ROLES = Object.freeze([
  'citizen_applicant',
  'intake_coordinator',
  'source_verifier',
  'compliance_reviewer',
  'community_moderator',
  'public_viewer',
]);

export const ROLE_LABELS = Object.freeze({
  citizen_applicant: 'Citizen / Student (Draft Owner)',
  intake_coordinator: 'Intake Coordinator (Simulated)',
  source_verifier: 'Policy & Source Verifier (Simulated)',
  compliance_reviewer: 'Records & Compliance Reviewer (Simulated)',
  community_moderator: 'Community Report Moderator (Simulated)',
  public_viewer: 'Read-Only Viewer',
});

export const ROLE_PERMISSIONS = Object.freeze({
  citizen_applicant: Object.freeze({
    canCreateDraft: true,
    canAdvanceStage: true,
    canFlagAmbiguity: true,
    canResolveAmbiguity: false,
    canEditConfig: false,
    canSubmitCommunityReport: true,
    canModerateCommunityReport: false,
    canRestoreVersion: true,
    canExportSafe: true,
    canIssueOfficialDecision: false,
  }),
  intake_coordinator: Object.freeze({
    canCreateDraft: true,
    canAdvanceStage: true,
    canFlagAmbiguity: true,
    canResolveAmbiguity: false,
    canEditConfig: false,
    canSubmitCommunityReport: true,
    canModerateCommunityReport: false,
    canRestoreVersion: true,
    canExportSafe: true,
    canIssueOfficialDecision: false,
  }),
  source_verifier: Object.freeze({
    canCreateDraft: false,
    canAdvanceStage: true,
    canFlagAmbiguity: true,
    canResolveAmbiguity: true,
    canEditConfig: true,
    canSubmitCommunityReport: false,
    canModerateCommunityReport: true,
    canRestoreVersion: true,
    canExportSafe: true,
    canIssueOfficialDecision: false,
  }),
  compliance_reviewer: Object.freeze({
    canCreateDraft: false,
    canAdvanceStage: true,
    canFlagAmbiguity: true,
    canResolveAmbiguity: true,
    canEditConfig: false,
    canSubmitCommunityReport: false,
    canModerateCommunityReport: true,
    canRestoreVersion: true,
    canExportSafe: true,
    canIssueOfficialDecision: false,
  }),
  community_moderator: Object.freeze({
    canCreateDraft: false,
    canAdvanceStage: false,
    canFlagAmbiguity: true,
    canResolveAmbiguity: false,
    canEditConfig: false,
    canSubmitCommunityReport: false,
    canModerateCommunityReport: true,
    canRestoreVersion: false,
    canExportSafe: true,
    canIssueOfficialDecision: false,
  }),
  public_viewer: Object.freeze({
    canCreateDraft: false,
    canAdvanceStage: false,
    canFlagAmbiguity: false,
    canResolveAmbiguity: false,
    canEditConfig: false,
    canSubmitCommunityReport: false,
    canModerateCommunityReport: false,
    canRestoreVersion: false,
    canExportSafe: true,
    canIssueOfficialDecision: false,
  }),
});

export const AUTHORITY_TIERS = Object.freeze([
  'school_or_institution',
  'regional_office',
  'board_controller',
  'digital_repository',
  'appellate_grievance',
]);

export const AUTHORITY_TIER_LABELS = Object.freeze({
  school_or_institution: 'School / Forwarding Institution',
  regional_office: 'Regional Office / Deputy Director',
  board_controller: 'Board Controller of Examinations',
  digital_repository: 'DigiLocker / NAD Repository',
  appellate_grievance: 'Appellate / Grievance Authority',
});

export const COMMUNITY_REPORT_CATEGORIES = Object.freeze([
  'portal_downtime',
  'processing_delay_experience',
  'counter_requirement_note',
  'school_forwarding_tip',
  'broken_official_link',
  'fee_change_sighting',
]);

export const COMMUNITY_REPORT_CATEGORY_LABELS = Object.freeze({
  portal_downtime: 'Portal Downtime Observation',
  processing_delay_experience: 'Processing Delay Experience',
  counter_requirement_note: 'Counter Requirement Anecdote',
  school_forwarding_tip: 'School Forwarding Process Note',
  broken_official_link: 'Broken / Changed Official Link',
  fee_change_sighting: 'Unverified Fee Change Sighting',
});

export const COMMUNITY_MODERATION_STATUSES = Object.freeze([
  'unverified_community_report',
  'flagged_needs_source_check',
  'corroborated_link_submitted',
  'archived_outdated',
]);

export const COMMUNITY_MODERATION_STATUS_LABELS = Object.freeze({
  unverified_community_report: 'Unverified Community Report',
  flagged_needs_source_check: 'Flagged — Needs Official Source Check',
  corroborated_link_submitted: 'Official Link Submitted (Pending Review)',
  archived_outdated: 'Archived / Outdated Anecdote',
});

export const RECORD_AVAILABILITY_STATES = Object.freeze([
  'available_digital_and_physical',
  'physical_only_school_copy',
  'lost_no_copy_available',
  'pre_digitisation_archive',
  'unknown_not_checked',
]);

export const RECORD_AVAILABILITY_LABELS = Object.freeze({
  available_digital_and_physical: 'Both physical & DigiLocker copies available',
  physical_only_school_copy: 'Physical / school copy only (not on DigiLocker)',
  lost_no_copy_available: 'Original lost; photocopy or roll record unverified',
  pre_digitisation_archive: 'Legacy / pre-digitisation exam year',
  unknown_not_checked: 'Not yet checked with school or board',
});

export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function validateAmbiguityRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Ambiguity record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Ambiguity id is required.');
  }
  if (!AMBIGUITY_TYPES.includes(record.type)) {
    errors.push(`Invalid ambiguity type: ${String(record.type)}`);
  }
  if (!AMBIGUITY_SEVERITIES.includes(record.severity)) {
    errors.push(`Invalid ambiguity severity: ${String(record.severity)}`);
  }
  if (!AMBIGUITY_STATUSES.includes(record.status)) {
    errors.push(`Invalid ambiguity status: ${String(record.status)}`);
  }
  if (!ROLES.includes(record.raisedByRole)) {
    errors.push(`Invalid raisedByRole: ${String(record.raisedByRole)}`);
  }
  if (typeof record.summary !== 'string' || record.summary.trim().length < 8) {
    errors.push('Ambiguity summary must be at least 8 characters.');
  }
  if (record.raisedAt && !isIsoDate(record.raisedAt)) {
    errors.push('raisedAt must be an ISO YYYY-MM-DD date.');
  }
  if (record.resolvedAt && !isIsoDate(record.resolvedAt)) {
    errors.push('resolvedAt must be an ISO YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCaseRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Case record must be an object.'] };
  }
  if (record.officiallyConfirmed !== false) {
    errors.push('Governance invariant violation: officiallyConfirmed must be false.');
  }
  if (typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Case id is required.');
  }
  if (typeof record.maskedRef !== 'string' || record.maskedRef.trim().length < 4) {
    errors.push('Masked reference is required.');
  }
  if (!WORKFLOW_STAGES.includes(record.stage)) {
    errors.push(`Invalid workflow stage: ${String(record.stage)}`);
  }
  if (!SERVICE_REQUEST_TYPES.includes(record.requestType)) {
    errors.push(`Invalid service request type: ${String(record.requestType)}`);
  }
  if (!DOCUMENT_TYPES.includes(record.documentType)) {
    errors.push(`Invalid document type: ${String(record.documentType)}`);
  }
  if (typeof record.jurisdictionId !== 'string' || !record.jurisdictionId.trim()) {
    errors.push('jurisdictionId is required.');
  }
  if (!RECORD_AVAILABILITY_STATES.includes(record.recordAvailability)) {
    errors.push(`Invalid recordAvailability: ${String(record.recordAvailability)}`);
  }
  if (!Number.isInteger(record.examDecade) || record.examDecade < 1950 || record.examDecade > 2030) {
    errors.push('examDecade must be an integer between 1950 and 2030.');
  }
  if (!Array.isArray(record.sourceIds)) {
    errors.push('sourceIds must be an array.');
  }
  if (!Array.isArray(record.ambiguities)) {
    errors.push('ambiguities must be an array.');
  } else {
    record.ambiguities.forEach((amb, idx) => {
      const check = validateAmbiguityRecord(amb);
      if (!check.valid) {
        errors.push(`ambiguities[${idx}]: ${check.errors.join('; ')}`);
      }
    });
  }
  if (!Array.isArray(record.versionHistory)) {
    errors.push('versionHistory must be an array.');
  }
  if (record.updatedAt && !isIsoDate(record.updatedAt)) {
    errors.push('updatedAt must be an ISO YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCommunityReport(report) {
  const errors = [];
  if (!report || typeof report !== 'object') {
    return { valid: false, errors: ['Community report must be an object.'] };
  }
  if (report.isOfficial !== false) {
    errors.push('Separation invariant violation: community report isOfficial must be false.');
  }
  if (report.officiallyConfirmed !== false) {
    errors.push(
      'Separation invariant violation: community report officiallyConfirmed must be false.',
    );
  }
  if (!COMMUNITY_REPORT_CATEGORIES.includes(report.category)) {
    errors.push(`Invalid community report category: ${String(report.category)}`);
  }
  if (!COMMUNITY_MODERATION_STATUSES.includes(report.moderationStatus)) {
    errors.push(`Invalid moderationStatus: ${String(report.moderationStatus)}`);
  }
  if (typeof report.jurisdictionId !== 'string' || !report.jurisdictionId.trim()) {
    errors.push('jurisdictionId is required for community report.');
  }
  if (typeof report.summary !== 'string' || report.summary.trim().length < 12) {
    errors.push('Community report summary must be at least 12 characters.');
  }
  if (!isIsoDate(report.reportedDate)) {
    errors.push('reportedDate must be an ISO YYYY-MM-DD date.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionConfigOverride(override) {
  const errors = [];
  if (!override || typeof override !== 'object') {
    return { valid: false, errors: ['Override must be an object.'] };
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
    override.expectedProcessingMinDays !== undefined &&
    (!Number.isInteger(override.expectedProcessingMinDays) ||
      override.expectedProcessingMinDays < 1 ||
      override.expectedProcessingMinDays > 180)
  ) {
    errors.push('expectedProcessingMinDays must be an integer between 1 and 180.');
  }
  if (
    override.expectedProcessingMaxDays !== undefined &&
    (!Number.isInteger(override.expectedProcessingMaxDays) ||
      override.expectedProcessingMaxDays < 1 ||
      override.expectedProcessingMaxDays > 365)
  ) {
    errors.push('expectedProcessingMaxDays must be an integer between 1 and 365.');
  }
  if (
    Number.isInteger(override.expectedProcessingMinDays) &&
    Number.isInteger(override.expectedProcessingMaxDays) &&
    override.expectedProcessingMinDays > override.expectedProcessingMaxDays
  ) {
    errors.push('Minimum processing days cannot exceed maximum processing days.');
  }
  if (override.customVerifiedDate && !isIsoDate(override.customVerifiedDate)) {
    errors.push('customVerifiedDate must be an ISO YYYY-MM-DD date.');
  }
  if (
    override.localNote !== undefined &&
    (typeof override.localNote !== 'string' || override.localNote.length > 280)
  ) {
    errors.push('localNote must be a string up to 280 characters.');
  }
  return { valid: errors.length === 0, errors };
}
