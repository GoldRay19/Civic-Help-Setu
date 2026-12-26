/**
 * @file schemas.js
 * @description Versioned schemas (v1.0.0) and entity validators for the
 * State Welfare Scheme Rule Amendment Impact and Existing Applicant Transition Analyzer (#5600).
 *
 * Enforces:
 * - Normalized entities, jurisdiction relationships, and explicit source provenance
 * - Versioned rule records, effective dates, and immutable change history
 * - Strict separation between official records, derived values, and community submissions
 * - Out-of-scope guards (no automatic government submissions, legal determinations, or official endorsement claims)
 */

export const SCHEMA_VERSION = '1.0.0';
export const SUPPORTED_SCHEMA_VERSIONS = Object.freeze(['1.0.0']);
export const CATALOG_REFERENCE_DATE = '2026-12-26';
export const WARNING_STALE_DAYS = 120;
export const STALE_THRESHOLD_DAYS = 180;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  JURISDICTION: 'jurisdiction',
  SCHEME: 'scheme',
  DOCUMENT: 'document',
  RULE_VERSION: 'rule_version',
  AMENDMENT: 'amendment',
  EDITORIAL_REVIEW: 'editorial_review',
  COMMUNITY_SUBMISSION: 'community_submission',
});

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official',
  DERIVED: 'derived',
  COMMUNITY: 'community',
});

export const DATA_LAYER_META = Object.freeze({
  [DATA_LAYERS.OFFICIAL]: Object.freeze({
    id: DATA_LAYERS.OFFICIAL,
    label: 'Official Record',
    description: 'Sourced from an HTTPS government welfare portal, gazette, or department order with verification date.',
  }),
  [DATA_LAYERS.DERIVED]: Object.freeze({
    id: DATA_LAYERS.DERIVED,
    label: 'Derived Comparison / Transition Trace',
    description: 'Computed deterministically from official rule versions and effective dates. Never overrides an official notice.',
  }),
  [DATA_LAYERS.COMMUNITY]: Object.freeze({
    id: DATA_LAYERS.COMMUNITY,
    label: 'Community Submission (Unverified)',
    description: 'User-submitted field observation kept strictly separate from official records until verified against a primary notice.',
  }),
});

export const RECORD_STATUS_CODES = Object.freeze({
  ACTIVE: 'active',
  SUPERSEDED: 'superseded',
  DRAFT: 'draft',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  ARCHIVED: 'archived',
});

export const HEALTH_STATES = Object.freeze({
  HEALTHY: 'healthy',
  WARNING_AGING: 'warning_aging',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  MISSING_PROVENANCE: 'missing_provenance',
});

export const HEALTH_STATE_LABELS = Object.freeze({
  [HEALTH_STATES.HEALTHY]: 'Verified & Current',
  [HEALTH_STATES.WARNING_AGING]: 'Aging (>120d — Schedule Re-check)',
  [HEALTH_STATES.STALE]: 'Stale (>180d — Needs Official Re-verification)',
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Official Notices',
  [HEALTH_STATES.UNAVAILABLE]: 'Source Document Unavailable',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Required Provenance',
});

export const DOCUMENT_AVAILABILITY = Object.freeze({
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
  WITHDRAWN: 'withdrawn',
  ARCHIVED: 'archived',
});

export const APPLICANT_COHORTS = Object.freeze({
  PENDING_PRE_CUTOFF: 'pending_pre_cutoff',
  PENDING_IN_REVIEW: 'pending_in_review',
  RENEWAL_EXISTING: 'renewal_existing',
  NEW_POST_CUTOFF: 'new_post_cutoff',
  MIGRANT_CROSS_STATE: 'migrant_cross_state',
});

export const APPLICANT_COHORT_LABELS = Object.freeze({
  [APPLICANT_COHORTS.PENDING_PRE_CUTOFF]: 'Pending Applicant (Applied Before Cutoff)',
  [APPLICANT_COHORTS.PENDING_IN_REVIEW]: 'Pending Applicant (Under Verification / Transition Window)',
  [APPLICANT_COHORTS.RENEWAL_EXISTING]: 'Existing Beneficiary (Renewal / Life Certificate)',
  [APPLICANT_COHORTS.NEW_POST_CUTOFF]: 'Future / New Applicant (On or After Effective Date)',
  [APPLICANT_COHORTS.MIGRANT_CROSS_STATE]: 'Inter-State / Cross-District Migrant Applicant',
});

export const TRANSITION_OUTCOMES = Object.freeze({
  GRANDFATHERED_OLD_RULES: 'grandfathered_old_rules',
  TRANSITIONAL_GRACE_WINDOW: 'transitional_grace_window',
  MIGRATED_TO_NEW_RULES: 'migrated_to_new_rules',
  NEW_APPLICANT_NEW_RULES: 'new_applicant_new_rules',
  OUTSIDE_JURISDICTION: 'outside_jurisdiction',
  UNCERTAIN_OFFICIAL_CONFIRMATION: 'uncertain_requires_official_confirmation',
});

export const TRANSITION_OUTCOME_LABELS = Object.freeze({
  [TRANSITION_OUTCOMES.GRANDFATHERED_OLD_RULES]: 'Processed Under Prior Rules (Pre-Cutoff Grandfathering)',
  [TRANSITION_OUTCOMES.TRANSITIONAL_GRACE_WINDOW]: 'Transitional Grace Window Applies',
  [TRANSITION_OUTCOMES.MIGRATED_TO_NEW_RULES]: 'Subject to Amended Rules on Renewal / Cutover',
  [TRANSITION_OUTCOMES.NEW_APPLICANT_NEW_RULES]: 'Governed by Amended Rules (Post-Effective Date)',
  [TRANSITION_OUTCOMES.OUTSIDE_JURISDICTION]: 'Outside Scheme / Amendment Jurisdiction Boundary',
  [TRANSITION_OUTCOMES.UNCERTAIN_OFFICIAL_CONFIRMATION]: 'Uncertain Transition — Official Confirmation Required',
});

export const REVIEW_STATUSES = Object.freeze({
  OPEN: 'open',
  UNDER_REVIEW: 'under_review',
  NEEDS_OFFICIAL_CONFIRMATION: 'needs_official_confirmation',
  VERIFIED_UPDATE: 'verified_update',
  DISMISSED: 'dismissed',
});

export const OUT_OF_SCOPE_NOTICE =
  'Out-of-Scope & Non-Endorsement Notice: This analyzer compares published rule versions, effective dates, and transitional provisions strictly for civic reference. It performs NO automatic government submissions, issues NO legal determinations, and carries NO claim of official government endorsement.';

export const FORBIDDEN_DECISION_KEYS = Object.freeze([
  'legalDetermination',
  'legal_determination',
  'officialEndorsement',
  'official_endorsement',
  'governmentSubmissionPayload',
  'autoSubmit',
  'auto_submit',
  'bindingEligibilityVerdict',
  'guaranteedApproval',
  'certifiedOutcome',
]);

const FORBIDDEN_TEXT_PATTERNS = Object.freeze([
  /\bofficially\s+endorsed\s+by\b/i,
  /\blegally\s+binding\s+determination\b/i,
  /\bauto[-\s]?submitted\s+to\s+government\b/i,
]);

export const GOVERNANCE_METADATA = Object.freeze({
  issueNumber: 5600,
  schemaVersion: SCHEMA_VERSION,
  featureTitle: 'State Welfare Scheme Rule Amendment Impact & Existing Applicant Transition Analyzer',
  updateCadence: Object.freeze({
    ruleAmendments: 'Event-driven review within 5 working days of state gazette or welfare portal circular publication, plus quarterly state audits.',
    sourceHealthMonitoring: 'Automated freshness, availability, and conflict checks; aging warning after 120 days, stale threshold at 180 days.',
    editorialQueueSla: 'Target 5 working days triage for flagged rule conflicts, unavailable annexes, and community submissions citing official circulars.',
  }),
  sourceLimitations: Object.freeze([
    'State welfare departments frequently publish amendments across separate gazettes, district circulars, and portal FAQs that may temporarily disagree.',
    'Transitional clauses for pending applicants are often omitted from summary FAQs; uncertain or silent transition cases are explicitly flagged for official department confirmation.',
    'Unavailable source annexes remain visibly marked while preserving the last verified rule snapshot for audit traceability.',
    'Client-side workspace changes (review queue transitions, community notes, low-bandwidth mode) persist locally in browser storage only and never transmit data to government portals.',
  ]),
  maintenanceOwnership: Object.freeze({
    primaryTeam: 'Civic-Help-Setu Social Protection & Rule Provenance Maintainers',
    editorialReviewRole: 'State Welfare Rule Reviewer (verifies circulars against .gov.in / .nic.in portals)',
    documentationPath: 'docs/issue-5600-state-welfare-rule-amendment-analyzer.md',
  }),
  performsAutoSubmission: false,
  issuesLegalDetermination: false,
  claimsOfficialEndorsement: false,
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/;

export const ENTITY_SCHEMA_DEFINITIONS = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'name',
      'stateCode',
      'stateName',
      'jurisdictionLevel',
      'officialPortalUrl',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.JURISDICTION]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'jurisdictionKey',
      'stateCode',
      'stateName',
      'urbanRuralScope',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.SCHEME]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'schemeCode',
      'name',
      'category',
      'authorityId',
      'jurisdictionId',
      'statusCode',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.DOCUMENT]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'referenceNumber',
      'title',
      'documentKind',
      'authorityId',
      'jurisdictionId',
      'publishedAt',
      'lastVerifiedDate',
      'sourceUrl',
      'availability',
      'documentVersion',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.RULE_VERSION]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'schemeId',
      'seriesId',
      'versionNumber',
      'versionCode',
      'documentId',
      'authorityId',
      'jurisdictionId',
      'effectiveDate',
      'lastVerifiedDate',
      'statusCode',
      'eligibilityCriteria',
      'requiredDocuments',
      'changeHistory',
      'provenance',
    ]),
  }),
  [ENTITY_TYPES.AMENDMENT]: Object.freeze({
    schemaVersion: SCHEMA_VERSION,
    requiredFields: Object.freeze([
      'id',
      'entityType',
      'schemaVersion',
      'dataLayer',
      'schemeId',
      'authorityId',
      'jurisdictionId',
      'baseRuleVersionId',
      'targetRuleVersionId',
      'amendmentDocumentId',
      'amendmentTitle',
      'publishedAt',
      'effectiveDate',
      'transitionalProvisions',
      'applicantFacingChanges',
      'changeHistory',
      'provenance',
    ]),
  }),
});

export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed);
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !ISO_TIMESTAMP_RE.test(value)) return false;
  const parsed = Date.parse(value.length === 10 ? `${value}T00:00:00Z` : value);
  return !Number.isNaN(parsed);
}

export function buildJurisdictionKey({ stateCode, district = 'statewide', urbanRuralScope = 'all' }) {
  const clean = (v) =>
    String(v || 'all')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  return `${clean(stateCode)}/${clean(district)}/${clean(urbanRuralScope)}`;
}

/**
 * Scans an object graph for forbidden keys or claims of legal determination / official endorsement / auto submission.
 */
export function findForbiddenDecisionClaims(value, path = '', depth = 0, out = []) {
  if (value === null || value === undefined || depth > 8) return out;
  if (typeof value === 'string') {
    for (const pattern of FORBIDDEN_TEXT_PATTERNS) {
      if (pattern.test(value)) {
        out.push(`${path || 'value'} matches forbidden scope wording (${pattern.source})`);
      }
    }
    return out;
  }
  if (typeof value !== 'object') return out;
  if (Array.isArray(value)) {
    value.forEach((item, idx) => findForbiddenDecisionClaims(item, `${path}[${idx}]`, depth + 1, out));
    return out;
  }
  const forbiddenSet = new Set(FORBIDDEN_DECISION_KEYS.map((k) => k.toLowerCase()));
  for (const [key, entry] of Object.entries(value)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (forbiddenSet.has(key.toLowerCase())) {
      out.push(`Forbidden key "${nextPath}"`);
    }
    findForbiddenDecisionClaims(entry, nextPath, depth + 1, out);
  }
  return out;
}

export function assertNoForbiddenDecisionClaims(payload, contextLabel = 'Payload') {
  const hits = findForbiddenDecisionClaims(payload);
  if (hits.length > 0) {
    throw new Error(`${contextLabel} violates out-of-scope boundaries: ${hits.join('; ')}`);
  }
}

export function validateProvenance(provenance, options = {}) {
  const errors = [];
  if (!provenance || typeof provenance !== 'object') {
    return { valid: false, errors: ['provenance object is required'] };
  }
  if (!String(provenance.sourceName || '').trim()) errors.push('provenance.sourceName is required');
  if (!String(provenance.sourceUrl || '').trim()) {
    errors.push('provenance.sourceUrl is required');
  } else if (typeof options.isOfficialUrlFn === 'function' && !options.isOfficialUrlFn(provenance.sourceUrl)) {
    errors.push(`provenance.sourceUrl must be an official HTTPS .gov.in/.nic.in URL: ${provenance.sourceUrl}`);
  }
  if (!isValidIsoDate(provenance.publishedAt)) errors.push('provenance.publishedAt must be YYYY-MM-DD');
  if (!isValidIsoTimestamp(provenance.retrievedAt)) errors.push('provenance.retrievedAt must be valid ISO timestamp');
  if (!isValidIsoDate(provenance.reviewedAt)) errors.push('provenance.reviewedAt must be YYYY-MM-DD');
  if (!String(provenance.documentVersion || '').trim()) errors.push('provenance.documentVersion is required');
  return { valid: errors.length === 0, errors };
}

export function validateEntityRecord(record, options = {}) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a non-null object'] };
  }

  const def = ENTITY_SCHEMA_DEFINITIONS[record.entityType];
  if (!def) {
    return { valid: false, errors: [`Unsupported entityType: ${String(record.entityType || 'missing')}`] };
  }

  if (!SUPPORTED_SCHEMA_VERSIONS.includes(record.schemaVersion)) {
    errors.push(`Unsupported schemaVersion: ${String(record.schemaVersion || 'missing')}`);
  }

  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer: ${String(record.dataLayer || 'missing')}`);
  }

  for (const field of def.requiredFields) {
    const val = record[field];
    if (val === undefined || val === null || val === '') {
      errors.push(`Missing required field: ${field}`);
    }
  }

  if (record.provenance) {
    const provCheck = validateProvenance(record.provenance, {
      isOfficialUrlFn: record.dataLayer === DATA_LAYERS.OFFICIAL ? options.isOfficialUrlFn : undefined,
    });
    errors.push(...provCheck.errors);
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    if (!isValidIsoDate(record.publishedAt)) errors.push('document.publishedAt must be YYYY-MM-DD');
    if (!isValidIsoDate(record.lastVerifiedDate)) errors.push('document.lastVerifiedDate must be YYYY-MM-DD');
    if (!Object.values(DOCUMENT_AVAILABILITY).includes(record.availability)) {
      errors.push(`Invalid document.availability: ${record.availability}`);
    }
    if (
      record.dataLayer === DATA_LAYERS.OFFICIAL &&
      typeof options.isOfficialUrlFn === 'function' &&
      !options.isOfficialUrlFn(record.sourceUrl)
    ) {
      errors.push(`document.sourceUrl must be an official HTTPS .gov.in/.nic.in URL: ${record.sourceUrl}`);
    }
  }

  if (record.entityType === ENTITY_TYPES.RULE_VERSION) {
    if (typeof record.versionNumber !== 'number' || record.versionNumber < 1) {
      errors.push('rule_version.versionNumber must be a positive number');
    }
    if (!isValidIsoDate(record.effectiveDate)) errors.push('rule_version.effectiveDate must be YYYY-MM-DD');
    if (!isValidIsoDate(record.lastVerifiedDate)) errors.push('rule_version.lastVerifiedDate must be YYYY-MM-DD');
    if (!Array.isArray(record.eligibilityCriteria) || record.eligibilityCriteria.length === 0) {
      errors.push('rule_version.eligibilityCriteria must be a non-empty array');
    }
    if (!Array.isArray(record.requiredDocuments) || record.requiredDocuments.length === 0) {
      errors.push('rule_version.requiredDocuments must be a non-empty array');
    }
    if (!Array.isArray(record.changeHistory) || record.changeHistory.length === 0) {
      errors.push('rule_version.changeHistory must contain at least one immutable history entry');
    }
  }

  if (record.entityType === ENTITY_TYPES.AMENDMENT) {
    if (!isValidIsoDate(record.publishedAt)) errors.push('amendment.publishedAt must be YYYY-MM-DD');
    if (!isValidIsoDate(record.effectiveDate)) errors.push('amendment.effectiveDate must be YYYY-MM-DD');
    if (record.pendingCutoffDate && !isValidIsoDate(record.pendingCutoffDate)) {
      errors.push('amendment.pendingCutoffDate must be YYYY-MM-DD');
    }
    if (record.transitionalWindowEndDate && !isValidIsoDate(record.transitionalWindowEndDate)) {
      errors.push('amendment.transitionalWindowEndDate must be YYYY-MM-DD');
    }
    if (!Array.isArray(record.transitionalProvisions) || record.transitionalProvisions.length === 0) {
      errors.push('amendment.transitionalProvisions must be a non-empty array');
    }
    if (!Array.isArray(record.applicantFacingChanges) || record.applicantFacingChanges.length === 0) {
      errors.push('amendment.applicantFacingChanges must be a non-empty array');
    }
    if (!Array.isArray(record.changeHistory) || record.changeHistory.length === 0) {
      errors.push('amendment.changeHistory must be a non-empty array');
    }
  }

  const forbiddenHits = findForbiddenDecisionClaims(record);
  errors.push(...forbiddenHits);

  return { valid: errors.length === 0, errors };
}
