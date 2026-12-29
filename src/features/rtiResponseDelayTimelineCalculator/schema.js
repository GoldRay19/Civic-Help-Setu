/**
 * @file schema.js
 * @description Domain schema, workflow state machine, RBAC roles, authority
 * hierarchy constants, timeline clock types, uncertainty states, ambiguity
 * categories, and strict validators for the RTI Response Delay and First-Appeal
 * Timeline Calculator (#7507).
 */

export const FEATURE_SLUG = 'rti-response-delay-first-appeal-timeline-calculator';
export const SCHEMA_VERSION = '1.0.0';
export const REFERENCE_DATE = '2026-12-29';

/**
 * Governance workflow stages for reviewing RTI timeline calculation rules
 * and jurisdiction guidance records (informational only).
 */
export const WORKFLOW_STAGES = Object.freeze([
  'draft_rule',
  'statutory_verification',
  'provenance_review',
  'ambiguity_review',
  'ready_to_publish',
  'published_informational',
  'changes_requested',
  'superseded',
]);

export const WORKFLOW_STAGE_LABELS = Object.freeze({
  draft_rule: 'Draft Rule Entry',
  statutory_verification: 'Statutory Verification',
  provenance_review: 'Official Provenance Review',
  ambiguity_review: 'Ambiguity Review Hold',
  ready_to_publish: 'Ready to Publish',
  published_informational: 'Published (Informational)',
  changes_requested: 'Changes Requested',
  superseded: 'Superseded Version',
});

/**
 * Allowed state-machine transitions for governance records.
 */
export const WORKFLOW_TRANSITIONS = Object.freeze({
  draft_rule: Object.freeze(['statutory_verification']),
  statutory_verification: Object.freeze([
    'provenance_review',
    'ambiguity_review',
    'changes_requested',
  ]),
  provenance_review: Object.freeze([
    'ready_to_publish',
    'ambiguity_review',
    'changes_requested',
  ]),
  ambiguity_review: Object.freeze([
    'statutory_verification',
    'provenance_review',
    'ready_to_publish',
    'changes_requested',
  ]),
  ready_to_publish: Object.freeze([
    'published_informational',
    'ambiguity_review',
    'changes_requested',
  ]),
  published_informational: Object.freeze(['ambiguity_review', 'superseded']),
  changes_requested: Object.freeze(['draft_rule', 'statutory_verification']),
  superseded: Object.freeze([]),
});

/**
 * Separation-of-duties review roles. Handles are masked (no real names/PII).
 */
export const ROLES = Object.freeze([
  Object.freeze({
    id: 'rule_author',
    handle: 'AUT-01',
    level: 'L1',
    title: 'Rule & Timeline Author',
    shortLabel: 'Author (AUT-01)',
    permissions: Object.freeze(['create_draft', 'submit_for_review', 'revise_draft']),
    description:
      'Drafts timeline calculation rules and jurisdiction summaries with cited statutory sections. Cannot self-approve own gates.',
  }),
  Object.freeze({
    id: 'statutory_reviewer',
    handle: 'REV-STAT-02',
    level: 'L2',
    title: 'Statutory Provision Reviewer',
    shortLabel: 'Statutory Rev (REV-STAT-02)',
    permissions: Object.freeze(['approve_statutory_gate', 'request_changes', 'flag_ambiguity']),
    description:
      'Verifies RTI Act, 2005 sections (5(2), 6(3), 7(1), 7(3), 11, 19(1), 19(3), 19(6)) and state rule applicability.',
  }),
  Object.freeze({
    id: 'provenance_reviewer',
    handle: 'REV-PROV-03',
    level: 'L2',
    title: 'Official Source Provenance Reviewer',
    shortLabel: 'Provenance Rev (REV-PROV-03)',
    permissions: Object.freeze(['approve_provenance_gate', 'request_changes', 'flag_ambiguity']),
    description:
      'Checks HTTPS .gov.in / .nic.in links, source dates, verification freshness, and version identifiers.',
  }),
  Object.freeze({
    id: 'ambiguity_reviewer',
    handle: 'REV-AMB-04',
    level: 'L3',
    title: 'Ambiguity & Edge-Case Reviewer',
    shortLabel: 'Ambiguity Rev (REV-AMB-04)',
    permissions: Object.freeze(['flag_ambiguity', 'resolve_ambiguity', 'request_changes']),
    description:
      'Triages conflicting state rules, transfer clock gaps, holiday caveats, and third-party timeline ambiguities.',
  }),
  Object.freeze({
    id: 'a11y_privacy_reviewer',
    handle: 'REV-A11Y-05',
    level: 'L4',
    title: 'Accessibility & Privacy Reviewer',
    shortLabel: 'Privacy/A11y Rev (REV-A11Y-05)',
    permissions: Object.freeze(['approve_privacy_gate', 'request_changes', 'flag_ambiguity']),
    description:
      'Audits plain language, non-color-only badges, zero credential requests, and informational-vs-official disclaimers.',
  }),
  Object.freeze({
    id: 'publishing_steward',
    handle: 'PUB-06',
    level: 'L5',
    title: 'Publishing Steward',
    shortLabel: 'Publisher (PUB-06)',
    permissions: Object.freeze([
      'publish_record',
      'supersede_record',
      'rollback_draft',
      'edit_jurisdiction_config',
      'flag_ambiguity',
    ]),
    description:
      'Publishes reviewed informational rules, edits bounded jurisdiction config, and opens non-destructive rollback drafts.',
  }),
]);

export const ROLE_BY_ID = Object.freeze(
  Object.fromEntries(ROLES.map((role) => [role.id, role])),
);

export const REVIEW_GATES = Object.freeze([
  'statutory_gate',
  'provenance_gate',
  'privacy_a11y_gate',
]);

export const GATE_REQUIRED_PERMISSION = Object.freeze({
  statutory_gate: 'approve_statutory_gate',
  provenance_gate: 'approve_provenance_gate',
  privacy_a11y_gate: 'approve_privacy_gate',
});

export const JURISDICTION_TIERS = Object.freeze([
  'central',
  'state',
  'ut',
  'district',
  'local_body',
]);

export const UNCERTAINTY_STATES = Object.freeze([
  'verified',
  'outdated',
  'conflicting',
  'incomplete',
  'unavailable',
  'ambiguous',
  'illustrative_demo',
]);

export const UNCERTAINTY_LABELS = Object.freeze({
  verified: '[VERIFIED]',
  outdated: '[OUTDATED]',
  conflicting: '[CONFLICT]',
  incomplete: '[INCOMPLETE]',
  unavailable: '[UNAVAILABLE]',
  ambiguous: '[AMBIGUOUS]',
  illustrative_demo: '[DEMO]',
});

export const AMBIGUITY_TYPES = Object.freeze([
  'transfer_receipt_unknown',
  'holiday_calendar_variance',
  'state_rule_conflict',
  'fee_pause_unclosed',
  'third_party_window_dispute',
  'life_liberty_substantiation',
  'apio_forwarding_date_gap',
]);

export const AMBIGUITY_LABELS = Object.freeze({
  transfer_receipt_unknown: 'Transfer receipt date unknown (Section 6(3))',
  holiday_calendar_variance: 'Public holiday / weekend reckoning variance',
  state_rule_conflict: 'Conflicting state RTI rule or FAQ',
  fee_pause_unclosed: 'Additional fee payment date pending (Section 7(3)(a))',
  third_party_window_dispute: 'Third-party consultation window dispute (Section 11)',
  life_liberty_substantiation: 'Life or liberty urgency threshold contested (Section 7(1))',
  apio_forwarding_date_gap: 'APIO receipt vs CPIO receipt date uncertain (Section 5(2))',
});

/**
 * Supported RTI statutory clock types (informational reference models).
 */
export const CLOCK_TYPES = Object.freeze([
  Object.freeze({
    id: 'standard_30',
    label: 'Standard RTI request (30 calendar days)',
    section: 'Section 7(1), RTI Act, 2005',
    baseDays: 30,
    unit: 'days',
    extraDays: 0,
    caveat: 'Calculated from receipt by the CPIO/SPIO, not merely dispatch date.',
  }),
  Object.freeze({
    id: 'life_liberty_48h',
    label: 'Life or liberty request (48 hours)',
    section: 'Section 7(1) Proviso, RTI Act, 2005',
    baseDays: 2,
    baseHours: 48,
    unit: 'hours',
    extraDays: 0,
    caveat:
      '48-hour clock applies strictly to information concerning life or liberty. If the PIO disputes urgency, a formal decision governs — this tool cannot certify eligibility.',
  }),
  Object.freeze({
    id: 'apio_plus_5',
    label: 'Submitted through APIO (+5 calendar days)',
    section: 'Section 5(2) read with Section 7(1), RTI Act, 2005',
    baseDays: 30,
    unit: 'days',
    extraDays: 5,
    caveat:
      'Adds up to 5 days to compute the maximum reference window when filed through an Assistant Public Information Officer (APIO).',
  }),
  Object.freeze({
    id: 'transfer_6_3',
    label: 'Transferred under Section 6(3) (5-day transfer + 30 days)',
    section: 'Section 6(3) read with Section 7(1), RTI Act, 2005',
    baseDays: 30,
    unit: 'days',
    extraDays: 5,
    caveat:
      'Transfer should be made within 5 days of receipt. Enter the receiving authority receipt date if known; otherwise the estimate carries an ambiguity flag.',
  }),
  Object.freeze({
    id: 'third_party_40',
    label: 'Third-party information notice (up to 40 calendar days)',
    section: 'Section 11 read with Section 7(1), RTI Act, 2005',
    baseDays: 40,
    unit: 'days',
    extraDays: 0,
    caveat:
      'Up to 40 days from receipt of request where Section 11 notice is issued to a third party. Exact sequence of notice and objection dates should be verified against the written notice.',
  }),
]);

export const CLOCK_TYPE_BY_ID = Object.freeze(
  Object.fromEntries(CLOCK_TYPES.map((ct) => [ct.id, ct])),
);

export const DATA_KINDS = Object.freeze(['official_reference', 'illustrative_demo']);

export const CORRECTION_TYPES = Object.freeze([
  'outdated_url',
  'rule_version_change',
  'holiday_or_day_count_error',
  'conflicting_guidance',
  'authority_relationship_update',
  'accessibility_issue',
  'privacy_concern',
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Strictly validates a calendar date string in YYYY-MM-DD format without
 * timezone drift (uses UTC calendar check).
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return false;
  const trimmed = value.trim();
  const [yearStr, monthStr, dayStr] = trimmed.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (year < 2005 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Strict validation for official Indian government HTTPS source URLs.
 */
export function isOfficialGovHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  const text = rawUrl.trim();
  // eslint-disable-next-line no-control-regex -- rejecting control characters is intentional
  if (/[\u0000-\u001f\u007f-\u009f]/.test(text)) return false;
  try {
    const parsed = new URL(text);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  for (const field of ['id', 'title', 'authority', 'geography', 'ruleVersion']) {
    if (!String(source[field] || '').trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }
  if (!isOfficialGovHttpsUrl(source.sourceUrl)) {
    errors.push('sourceUrl must be a valid HTTPS .gov.in or .nic.in URL without credentials.');
  }
  if (!isValidIsoDate(source.sourceDate)) {
    errors.push('sourceDate must be a valid ISO date (YYYY-MM-DD, year >= 2005).');
  }
  if (!isValidIsoDate(source.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid ISO date (YYYY-MM-DD, year >= 2005).');
  }
  if (!UNCERTAINTY_STATES.includes(source.freshnessState)) {
    errors.push(`Invalid freshnessState: ${String(source.freshnessState)}.`);
  }
  if (!JURISDICTION_TIERS.includes(source.tier)) {
    errors.push(`Invalid tier: ${String(source.tier)}.`);
  }
  if (!DATA_KINDS.includes(source.dataKind)) {
    errors.push(`Invalid dataKind: ${String(source.dataKind)}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Configuration must be an object.'] };
  }
  const freshness = Number(config.maxFreshnessDays);
  if (!Number.isInteger(freshness) || freshness < 30 || freshness > 365) {
    errors.push('maxFreshnessDays must be an integer between 30 and 365.');
  }
  const standardDays = Number(config.standardResponseDays);
  if (!Number.isInteger(standardDays) || standardDays < 1 || standardDays > 60) {
    errors.push('standardResponseDays must be an integer between 1 and 60.');
  }
  const appealWindowDays = Number(config.firstAppealWindowDays);
  if (!Number.isInteger(appealWindowDays) || appealWindowDays < 15 || appealWindowDays > 90) {
    errors.push('firstAppealWindowDays must be an integer between 15 and 90.');
  }
  const appealDisposalDays = Number(config.firstAppealDisposalMaxDays);
  if (
    !Number.isInteger(appealDisposalDays) ||
    appealDisposalDays < 30 ||
    appealDisposalDays > 90
  ) {
    errors.push('firstAppealDisposalMaxDays must be an integer between 30 and 90.');
  }
  if (!String(config.oversightCommission || '').trim()) {
    errors.push('oversightCommission is required.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateGovernanceRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }
  for (const field of ['id', 'title', 'jurisdictionId', 'ruleVersion', 'authorHandle']) {
    if (!String(record[field] || '').trim()) {
      errors.push(`Missing required field: ${field}.`);
    }
  }
  if (!WORKFLOW_STAGES.includes(record.stage)) {
    errors.push(`Invalid stage: ${String(record.stage)}.`);
  }
  if (!JURISDICTION_TIERS.includes(record.tier)) {
    errors.push(`Invalid tier: ${String(record.tier)}.`);
  }
  if (!DATA_KINDS.includes(record.dataKind)) {
    errors.push(`Invalid dataKind: ${String(record.dataKind)}.`);
  }
  if (!isOfficialGovHttpsUrl(record.sourceUrl)) {
    errors.push('Record sourceUrl must be HTTPS .gov.in or .nic.in.');
  }
  if (!isValidIsoDate(record.sourceDate) || !isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('Record sourceDate and lastVerifiedAt must be valid ISO dates.');
  }
  if (!Array.isArray(record.versionHistory) || record.versionHistory.length === 0) {
    errors.push('Record must contain at least one versionHistory entry.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateCorrectionReportInput(input) {
  const errors = [];
  if (!CORRECTION_TYPES.includes(input?.issueType)) {
    errors.push('Choose a valid correction issue type.');
  }
  const geography = String(input?.geography || '').trim();
  if (geography.length < 2 || geography.length > 80) {
    errors.push('Geography must be between 2 and 80 characters.');
  }
  const summary = String(input?.summary || '').trim();
  if (summary.length < 15 || summary.length > 600) {
    errors.push('Summary must be between 15 and 600 characters.');
  }
  const optionalUrl = String(input?.sourceUrl || '').trim();
  if (optionalUrl && !isOfficialGovHttpsUrl(optionalUrl)) {
    errors.push('Official link must use HTTPS on a .gov.in or .nic.in domain.');
  }
  return { valid: errors.length === 0, errors };
}
