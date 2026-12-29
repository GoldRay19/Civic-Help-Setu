/**
 * @file schema.js
 * @description Canonical enums, workflow stages, RBAC role definitions,
 * separation-of-duties rules, transition matrix, jurisdiction configuration
 * defaults, and structural validators for Issue #7509:
 * Civic Service Content Ownership and Multi-Review Publishing Workflow.
 */

export const FEATURE_ID = 'civic-service-content-ownership-publishing-workflow';
export const ISSUE_NUMBER = 7509;
export const SCHEMA_VERSION = '1.0.0';
export const CATALOG_RULE_VERSION = '2026.12-r1';
export const DEFAULT_REFERENCE_DATE = '2026-12-29';

export const AGING_AFTER_DAYS = 90;
export const STALE_AFTER_DAYS = 180;
export const MIN_RATIONALE_LENGTH = 12;

export const GOVERNANCE_TIERS = Object.freeze([
  'central',
  'state',
  'district',
  'local_body',
]);

export const GOVERNANCE_TIER_LABELS = Object.freeze({
  central: 'Central / Union Ministry',
  state: 'State / UT Department',
  district: 'District Administration',
  local_body: 'Municipal / Panchayat Local Body',
});

export const WORKFLOW_STAGES = Object.freeze([
  'draft',
  'in_source_review',
  'in_domain_review',
  'in_accessibility_legal_review',
  'ambiguity_hold',
  'changes_requested',
  'ready_for_publish',
  'published',
  'suspended_stale',
  'superseded',
  'archived',
]);

export const WORKFLOW_STAGE_META = Object.freeze({
  draft: Object.freeze({
    id: 'draft',
    label: 'Draft',
    order: 1,
    terminal: false,
    tone: 'neutral',
    description: 'Initial content preparation; not visible as published guidance.',
  }),
  in_source_review: Object.freeze({
    id: 'in_source_review',
    label: 'Source Verification',
    order: 2,
    terminal: false,
    tone: 'info',
    description: 'Independent check of official .gov.in/.nic.in URLs, dates, and circulars.',
  }),
  in_domain_review: Object.freeze({
    id: 'in_domain_review',
    label: 'Domain Review',
    order: 3,
    terminal: false,
    tone: 'info',
    description: 'Jurisdiction, eligibility wording, process accuracy, and ambiguity review.',
  }),
  in_accessibility_legal_review: Object.freeze({
    id: 'in_accessibility_legal_review',
    label: 'Accessibility & Legal Check',
    order: 4,
    terminal: false,
    tone: 'info',
    description: 'Plain-language readability, privacy-by-design, disclaimers, and translation fidelity.',
  }),
  ambiguity_hold: Object.freeze({
    id: 'ambiguity_hold',
    label: 'Ambiguity Hold',
    order: 5,
    terminal: false,
    tone: 'warning',
    description: 'Paused due to conflicting circulars, missing dates, or unclear jurisdiction scope.',
  }),
  changes_requested: Object.freeze({
    id: 'changes_requested',
    label: 'Changes Requested',
    order: 5,
    terminal: false,
    tone: 'warning',
    description: 'Returned to owner/drafter with actionable reviewer feedback before re-review.',
  }),
  ready_for_publish: Object.freeze({
    id: 'ready_for_publish',
    label: 'Ready for Publish',
    order: 6,
    terminal: false,
    tone: 'accent',
    description: 'All mandatory review gates passed; awaiting final publishing approver sign-off.',
  }),
  published: Object.freeze({
    id: 'published',
    label: 'Published (Informational)',
    order: 7,
    terminal: false,
    tone: 'success',
    description: 'Live as informational civic guidance only — never an official decision or submission.',
  }),
  suspended_stale: Object.freeze({
    id: 'suspended_stale',
    label: 'Suspended (Stale / Disputed)',
    order: 8,
    terminal: false,
    tone: 'danger',
    description: 'Temporarily flagged with caution banner and offline fallback pending re-verification.',
  }),
  superseded: Object.freeze({
    id: 'superseded',
    label: 'Superseded',
    order: 9,
    terminal: true,
    tone: 'neutral',
    description: 'Replaced by a newer published version retained in version history.',
  }),
  archived: Object.freeze({
    id: 'archived',
    label: 'Archived',
    order: 10,
    terminal: true,
    tone: 'neutral',
    description: 'Retired from active guidance while preserving provenance and audit trail.',
  }),
});

export const WORKFLOW_ROLES = Object.freeze([
  'contributor_drafter',
  'content_owner',
  'source_verifier',
  'domain_reviewer',
  'accessibility_legal_reviewer',
  'publishing_approver',
]);

export const ROLE_DEFINITIONS = Object.freeze({
  contributor_drafter: Object.freeze({
    id: 'contributor_drafter',
    label: 'Contributor / Drafter',
    shortLabel: 'Drafter',
    authorityLevel: 1,
    scope: 'Prepares plain-language drafts and attaches candidate official HTTPS references.',
    cannotDo: [
      'Cannot self-approve source, domain, legal, or publishing gates.',
      'Cannot publish or suspend live records.',
      'Cannot request or store citizen credentials or sensitive case IDs.',
    ],
    defaultHandle: 'DRAFT-01',
  }),
  content_owner: Object.freeze({
    id: 'content_owner',
    label: 'Content Owner / Steward',
    shortLabel: 'Owner',
    authorityLevel: 2,
    scope: 'Owns record accuracy across its lifecycle, responds to review feedback, submits for verification, and tracks review SLA.',
    cannotDo: [
      'Cannot approve source, domain, or accessibility/legal review on records they own (SoD).',
      'Cannot perform final publication sign-off on their own record.',
    ],
    defaultHandle: 'OWN-02',
  }),
  source_verifier: Object.freeze({
    id: 'source_verifier',
    label: 'Official Source Verifier',
    shortLabel: 'Source Verifier',
    authorityLevel: 3,
    scope: 'Checks allowlisted .gov.in/.nic.in URLs, circular numbers, published/effective dates, freshness, and offline fallbacks.',
    cannotDo: [
      'Cannot verify sources on a record they authored or currently own.',
      'Cannot waive a blocking legal or ambiguity hold.',
    ],
    defaultHandle: 'REV-SRC-03',
  }),
  domain_reviewer: Object.freeze({
    id: 'domain_reviewer',
    label: 'Domain & Jurisdiction Reviewer',
    shortLabel: 'Domain Reviewer',
    authorityLevel: 3,
    scope: 'Verifies tier-specific rules, eligibility phrasing, non-overclaiming language, and flags conflicting circulars.',
    cannotDo: [
      'Cannot approve domain review on a record they authored or own.',
      'Cannot publish directly without final approval gate.',
    ],
    defaultHandle: 'REV-DOM-04',
  }),
  accessibility_legal_reviewer: Object.freeze({
    id: 'accessibility_legal_reviewer',
    label: 'Accessibility & Legal Meaning Reviewer',
    shortLabel: 'A11y / Legal',
    authorityLevel: 4,
    scope: 'Confirms plain language, WCAG readability, privacy-by-design compliance, non-impersonation disclaimers, and bilingual legal fidelity.',
    cannotDo: [
      'Cannot sign off on a record they authored or own.',
      'Cannot bypass allowlisted official source verification.',
    ],
    defaultHandle: 'REV-A11Y-05',
  }),
  publishing_approver: Object.freeze({
    id: 'publishing_approver',
    label: 'Publishing Approver / Steward',
    shortLabel: 'Approver',
    authorityLevel: 5,
    scope: 'Verifies all multi-review gates, executes final publication, accepts documented non-fatal caveats with disclaimer, suspends stale guidance, or triggers rollback/archival.',
    cannotDo: [
      'Cannot self-publish a record where they are the sole drafter/owner.',
      'Cannot publish while unmitigated blocking ambiguities remain.',
    ],
    defaultHandle: 'PUB-06',
  }),
});

export const REVIEW_GATES = Object.freeze([
  Object.freeze({
    id: 'source_review',
    label: 'Official Source Verification',
    requiredRole: 'source_verifier',
    stage: 'in_source_review',
  }),
  Object.freeze({
    id: 'domain_review',
    label: 'Domain & Jurisdiction Review',
    requiredRole: 'domain_reviewer',
    stage: 'in_domain_review',
  }),
  Object.freeze({
    id: 'accessibility_legal_review',
    label: 'Accessibility, Privacy & Legal-Meaning Review',
    requiredRole: 'accessibility_legal_reviewer',
    stage: 'in_accessibility_legal_review',
  }),
  Object.freeze({
    id: 'final_publish_approval',
    label: 'Final Publishing Sign-Off',
    requiredRole: 'publishing_approver',
    stage: 'ready_for_publish',
  }),
]);

export const REVIEW_DECISIONS = Object.freeze([
  'pending',
  'approved',
  'changes_requested',
  'rejected',
]);

export const UNCERTAINTY_STATES = Object.freeze([
  'verified',
  'aging',
  'stale',
  'incomplete',
  'conflicting',
  'unavailable',
]);

export const AMBIGUITY_TYPES = Object.freeze([
  Object.freeze({ id: 'conflicting_circular', label: 'Conflicting circulars across authorities' }),
  Object.freeze({ id: 'missing_effective_date', label: 'Missing effective or verified date' }),
  Object.freeze({ id: 'unclear_jurisdiction', label: 'Unclear jurisdiction or local-body boundary' }),
  Object.freeze({ id: 'translation_drift', label: 'Translation or legal-meaning drift' }),
  Object.freeze({ id: 'stale_portal_link', label: 'Outdated, redirected, or unreachable official link' }),
  Object.freeze({ id: 'scope_overclaim', label: 'Risk of implying official submission or decision' }),
]);

export const AMBIGUITY_SEVERITIES = Object.freeze([
  Object.freeze({ id: 'blocking', label: 'Blocking (halts publication until resolved)' }),
  Object.freeze({ id: 'caution', label: 'Caution (requires visible public disclaimer)' }),
  Object.freeze({ id: 'editorial', label: 'Editorial (non-blocking clarity improvement)' }),
]);

export const AMBIGUITY_STATUSES = Object.freeze([
  'open',
  'resolved',
  'accepted_with_disclaimer',
]);

export const RECORD_PROVENANCE_TYPES = Object.freeze({
  CATALOG_SAMPLE: 'catalog_sample',
  USER_LOCAL_DRAFT: 'user_local_draft',
});

export const CORRECTION_ISSUE_TYPES = Object.freeze([
  Object.freeze({ id: 'outdated_url', label: 'Broken or changed official URL' }),
  Object.freeze({ id: 'wrong_owner_role', label: 'Incorrect owner unit or authority mapping' }),
  Object.freeze({ id: 'rule_update', label: 'New official circular or effective date' }),
  Object.freeze({ id: 'ambiguity_escalation', label: 'Unresolved cross-tier policy ambiguity' }),
  Object.freeze({ id: 'privacy_issue', label: 'Potential sensitive data or credential prompt risk' }),
]);

/**
 * Allowed workflow transitions with role permissions and governance flags.
 */
export const WORKFLOW_TRANSITIONS = Object.freeze({
  draft: Object.freeze([
    Object.freeze({
      to: 'in_source_review',
      allowedRoles: ['contributor_drafter', 'content_owner'],
      label: 'Submit for Source Verification',
      requireSources: true,
    }),
    Object.freeze({
      to: 'archived',
      allowedRoles: ['content_owner', 'publishing_approver'],
      label: 'Archive Draft',
      requireSources: false,
    }),
  ]),
  in_source_review: Object.freeze([
    Object.freeze({
      to: 'in_domain_review',
      allowedRoles: ['source_verifier'],
      label: 'Pass Source Check → Domain Review',
      requiredGate: 'source_review',
      enforceSoD: true,
    }),
    Object.freeze({
      to: 'changes_requested',
      allowedRoles: ['source_verifier'],
      label: 'Request Source Corrections',
      enforceSoD: true,
    }),
    Object.freeze({
      to: 'ambiguity_hold',
      allowedRoles: ['source_verifier', 'domain_reviewer', 'content_owner'],
      label: 'Place on Ambiguity Hold',
    }),
  ]),
  in_domain_review: Object.freeze([
    Object.freeze({
      to: 'in_accessibility_legal_review',
      allowedRoles: ['domain_reviewer'],
      label: 'Pass Domain Check → Accessibility & Legal',
      requiredGate: 'domain_review',
      enforceSoD: true,
    }),
    Object.freeze({
      to: 'changes_requested',
      allowedRoles: ['domain_reviewer'],
      label: 'Request Domain Revisions',
      enforceSoD: true,
    }),
    Object.freeze({
      to: 'ambiguity_hold',
      allowedRoles: ['domain_reviewer', 'accessibility_legal_reviewer', 'content_owner'],
      label: 'Place on Ambiguity Hold',
    }),
  ]),
  in_accessibility_legal_review: Object.freeze([
    Object.freeze({
      to: 'ready_for_publish',
      allowedRoles: ['accessibility_legal_reviewer'],
      label: 'Pass A11y & Legal → Ready for Publish',
      requiredGate: 'accessibility_legal_review',
      enforceSoD: true,
      requireZeroBlockingAmbiguities: true,
    }),
    Object.freeze({
      to: 'changes_requested',
      allowedRoles: ['accessibility_legal_reviewer'],
      label: 'Request Language / Privacy Revisions',
      enforceSoD: true,
    }),
    Object.freeze({
      to: 'ambiguity_hold',
      allowedRoles: ['accessibility_legal_reviewer', 'publishing_approver'],
      label: 'Place on Ambiguity Hold',
    }),
  ]),
  ambiguity_hold: Object.freeze([
    Object.freeze({
      to: 'in_source_review',
      allowedRoles: ['content_owner', 'source_verifier', 'publishing_approver'],
      label: 'Resume Source Verification',
    }),
    Object.freeze({
      to: 'in_domain_review',
      allowedRoles: ['domain_reviewer', 'publishing_approver'],
      label: 'Resume Domain Review',
      requireZeroBlockingAmbiguities: true,
    }),
    Object.freeze({
      to: 'changes_requested',
      allowedRoles: ['source_verifier', 'domain_reviewer', 'accessibility_legal_reviewer', 'publishing_approver'],
      label: 'Return to Owner for Revision',
    }),
    Object.freeze({
      to: 'archived',
      allowedRoles: ['publishing_approver'],
      label: 'Archive Unresolvable Record',
    }),
  ]),
  changes_requested: Object.freeze([
    Object.freeze({
      to: 'draft',
      allowedRoles: ['contributor_drafter', 'content_owner'],
      label: 'Reopen as Draft',
    }),
    Object.freeze({
      to: 'in_source_review',
      allowedRoles: ['contributor_drafter', 'content_owner'],
      label: 'Resubmit for Source Verification',
      requireSources: true,
    }),
    Object.freeze({
      to: 'archived',
      allowedRoles: ['content_owner', 'publishing_approver'],
      label: 'Archive Draft',
    }),
  ]),
  ready_for_publish: Object.freeze([
    Object.freeze({
      to: 'published',
      allowedRoles: ['publishing_approver'],
      label: 'Publish Informational Guidance',
      requiredGate: 'final_publish_approval',
      enforceSoD: true,
      requireAllPriorGates: true,
      requireZeroBlockingAmbiguities: true,
      requireSources: true,
    }),
    Object.freeze({
      to: 'changes_requested',
      allowedRoles: ['publishing_approver'],
      label: 'Return Before Publication',
    }),
    Object.freeze({
      to: 'ambiguity_hold',
      allowedRoles: ['publishing_approver'],
      label: 'Hold Pending Clarification',
    }),
  ]),
  published: Object.freeze([
    Object.freeze({
      to: 'suspended_stale',
      allowedRoles: ['source_verifier', 'publishing_approver'],
      label: 'Suspend (Stale or Disputed Source)',
    }),
    Object.freeze({
      to: 'draft',
      allowedRoles: ['content_owner', 'publishing_approver'],
      label: 'Start Revision Draft (New Version)',
      bumpVersion: 'minor',
    }),
    Object.freeze({
      to: 'superseded',
      allowedRoles: ['publishing_approver'],
      label: 'Mark Superseded',
    }),
    Object.freeze({
      to: 'archived',
      allowedRoles: ['publishing_approver'],
      label: 'Archive Record',
    }),
  ]),
  suspended_stale: Object.freeze([
    Object.freeze({
      to: 'in_source_review',
      allowedRoles: ['content_owner', 'source_verifier', 'publishing_approver'],
      label: 'Re-enter Source Verification',
      requireSources: true,
    }),
    Object.freeze({
      to: 'draft',
      allowedRoles: ['content_owner', 'publishing_approver'],
      label: 'Rework as New Draft Version',
      bumpVersion: 'minor',
    }),
    Object.freeze({
      to: 'archived',
      allowedRoles: ['publishing_approver'],
      label: 'Archive Disputed Record',
    }),
  ]),
  superseded: Object.freeze([]),
  archived: Object.freeze([]),
});

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SERVICE_CODE_PATTERN = /^[A-Z]{2,6}-[A-Z0-9]{2,8}-\d{2,5}$/;
const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;

export function isIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value.trim())) {
    return false;
  }
  const parsed = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value.trim());
}

export function isValidServiceCode(value) {
  return typeof value === 'string' && SERVICE_CODE_PATTERN.test(value.trim().toUpperCase());
}

export function isValidSemver(value) {
  return typeof value === 'string' && SEMVER_PATTERN.test(value.trim());
}

export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source entry must be an object.'] };
  }
  if (!source.id || typeof source.id !== 'string') {
    errors.push('Missing source id.');
  }
  if (!source.title || typeof source.title !== 'string') {
    errors.push('Missing source title.');
  }
  if (!source.authority || typeof source.authority !== 'string') {
    errors.push('Missing issuing authority.');
  }
  if (!source.sourceUrl || typeof source.sourceUrl !== 'string' || !source.sourceUrl.startsWith('https://')) {
    errors.push('Source URL must be an HTTPS URL.');
  }
  if (!GOVERNANCE_TIERS.includes(source.tier)) {
    errors.push(`Invalid source tier: ${source.tier}`);
  }
  if (source.publishedDate !== null && source.publishedDate !== '' && !isIsoDate(source.publishedDate)) {
    errors.push('publishedDate must be YYYY-MM-DD or null.');
  }
  if (source.effectiveDate !== null && source.effectiveDate !== '' && !isIsoDate(source.effectiveDate)) {
    errors.push('effectiveDate must be YYYY-MM-DD or null.');
  }
  if (source.lastVerifiedDate !== null && source.lastVerifiedDate !== '' && !isIsoDate(source.lastVerifiedDate)) {
    errors.push('lastVerifiedDate must be YYYY-MM-DD or null.');
  }
  if (!source.fallbackChannel || typeof source.fallbackChannel !== 'string') {
    errors.push('Missing offline/physical fallback channel.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateContentRecordSchema(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Content record must be an object.'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Missing record id.');
  }
  if (!isValidServiceCode(record.serviceCode)) {
    errors.push('serviceCode must match pattern like CEN-CPG-101 or MUN-BND-005.');
  }
  if (!record.title || typeof record.title !== 'string' || record.title.trim().length < 5) {
    errors.push('Title must be at least 5 characters.');
  }
  if (!record.summary || typeof record.summary !== 'string' || record.summary.trim().length < 15) {
    errors.push('Summary must be at least 15 characters.');
  }
  if (!GOVERNANCE_TIERS.includes(record.jurisdictionTier)) {
    errors.push(`Invalid jurisdictionTier: ${record.jurisdictionTier}`);
  }
  if (!WORKFLOW_STAGES.includes(record.stage)) {
    errors.push(`Invalid workflow stage: ${record.stage}`);
  }
  if (!isValidSemver(record.version)) {
    errors.push('version must follow semver (e.g. 1.0.0).');
  }
  if (!record.ownerUnit || typeof record.ownerUnit !== 'string' || record.ownerUnit.trim().length < 3) {
    errors.push('Missing responsible ownerUnit.');
  }
  if (!record.authorHandle || typeof record.authorHandle !== 'string') {
    errors.push('Missing masked authorHandle.');
  }
  if (record.informationalOnly !== true) {
    errors.push('informationalOnly must be explicitly true.');
  }
  if (record.isOfficialGovernmentRecord !== false) {
    errors.push('isOfficialGovernmentRecord must remain false.');
  }
  if (!Array.isArray(record.sources)) {
    errors.push('sources must be an array.');
  } else {
    record.sources.forEach((src, index) => {
      const check = validateSourceRecord(src);
      if (!check.valid) {
        errors.push(`Source[${index}]: ${check.errors.join(' ')}`);
      }
    });
  }
  if (record.effectiveFrom && !isIsoDate(record.effectiveFrom)) {
    errors.push('effectiveFrom must be YYYY-MM-DD when provided.');
  }
  if (record.nextReviewDue && !isIsoDate(record.nextReviewDue)) {
    errors.push('nextReviewDue must be YYYY-MM-DD when provided.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateJurisdictionConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Config must be an object.'] };
  }
  if (!GOVERNANCE_TIERS.includes(config.tier)) {
    errors.push('Invalid governance tier.');
  }
  const cadence = Number(config.reviewCadenceDays);
  if (!Number.isInteger(cadence) || cadence < 14 || cadence > 365) {
    errors.push('reviewCadenceDays must be an integer between 14 and 365.');
  }
  const minReviewers = Number(config.minIndependentReviewers);
  if (!Number.isInteger(minReviewers) || minReviewers < 2 || minReviewers > 4) {
    errors.push('minIndependentReviewers must be an integer between 2 and 4.');
  }
  if (typeof config.requireBilingualCheck !== 'boolean') {
    errors.push('requireBilingualCheck must be boolean.');
  }
  if (typeof config.requireOfflineFallback !== 'boolean') {
    errors.push('requireOfflineFallback must be boolean.');
  }
  return { valid: errors.length === 0, errors };
}
