/**
 * @file schemas.js
 * @description Reusable normalized schemas for the Public District Public Works
 * Land Acquisition Compensation Record Navigation Workspace (#5619).
 *
 * Defines canonical entity contracts for:
 *  - authority
 *  - programme
 *  - facility
 *  - document
 *  - jurisdiction
 *  - status
 *
 * Enforces explicit tracking of document versions, effective periods, source URLs,
 * retrieval timestamps, review dates, data-layer separation (authority_published
 * vs user_observation vs editorial_review), and non-calculation boundaries.
 */

export const MODULE_SCHEMA_VERSION = '1.0.0';
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const STALE_THRESHOLD_DAYS = 90;

export const ENTITY_TYPES = Object.freeze({
  AUTHORITY: 'authority',
  PROGRAMME: 'programme',
  FACILITY: 'facility',
  DOCUMENT: 'document',
  JURISDICTION: 'jurisdiction',
  STATUS: 'status',
});

export const DATA_LAYERS = Object.freeze({
  AUTHORITY_PUBLISHED: 'authority_published',
  USER_OBSERVATION: 'user_observation',
  EDITORIAL_REVIEW: 'editorial_review',
});

export const DATA_LAYER_LABELS = Object.freeze({
  authority_published: 'Authority-Published Record',
  user_observation: 'User-Maintained Observation (Unverified)',
  editorial_review: 'Editorial Review Record',
});

export const RECORD_STATUSES = Object.freeze({
  VERIFIED: 'verified',
  STALE: 'stale',
  CONFLICTING: 'conflicting',
  UNAVAILABLE: 'unavailable',
  SUPERSEDED: 'superseded',
  WITHDRAWN: 'withdrawn',
  PENDING_REVIEW: 'pending_review',
  REJECTED: 'rejected',
});

export const STATUS_DEFINITIONS = Object.freeze({
  verified: Object.freeze({
    id: 'verified',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Verified (Within Review Window)',
    tone: 'ok',
    description:
      'Linked to an official HTTPS source checked within the review interval with no unresolved conflict.',
    requiresAction: false,
  }),
  stale: Object.freeze({
    id: 'stale',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Stale — Re-check Official Portal',
    tone: 'warn',
    description:
      'Last retrieval or editorial review is older than 90 days. Verify current notice or amendment on the official source.',
    requiresAction: true,
  }),
  conflicting: Object.freeze({
    id: 'conflicting',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Conflicting Sources',
    tone: 'danger',
    description:
      'Two or more authority records or updates disagree on dates, office routing, or wording. Queued for human editorial review.',
    requiresAction: true,
  }),
  unavailable: Object.freeze({
    id: 'unavailable',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Unavailable',
    tone: 'neutral',
    description:
      'Official record text, annexure, or form is unpublished, removed, or withheld by the issuing office. Never estimated or filled in.',
    requiresAction: true,
  }),
  superseded: Object.freeze({
    id: 'superseded',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Superseded Version',
    tone: 'info',
    description:
      'Replaced by a newer published version. Preserved for version comparison and chronology traceability.',
    requiresAction: false,
  }),
  withdrawn: Object.freeze({
    id: 'withdrawn',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Withdrawn',
    tone: 'danger',
    description:
      'Explicitly withdrawn or rescinded by the issuing authority. Retained for audit visibility only.',
    requiresAction: false,
  }),
  pending_review: Object.freeze({
    id: 'pending_review',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Pending Editorial Review',
    tone: 'warn',
    description:
      'Awaiting human editorial verification for conflict, sensitivity, or legal ambiguity before appearing as verified.',
    requiresAction: true,
  }),
  rejected: Object.freeze({
    id: 'rejected',
    entityType: ENTITY_TYPES.STATUS,
    label: 'Rejected / Invalid',
    tone: 'danger',
    description:
      'Did not pass schema, official-source URL, date-window, or privacy checks and must not be treated as authoritative.',
    requiresAction: false,
  }),
});

export const DOCUMENT_KINDS = Object.freeze([
  'statute',
  'preliminary_notice',
  'sia_hearing_notice',
  'objection_procedure',
  'declaration',
  'award_record',
  'compensation_rule',
  'disbursement_notice',
  'reference_channel',
  'published_form',
  'legal_aid_guidance',
]);

export const DOCUMENT_KIND_LABELS = Object.freeze({
  statute: 'Statute / Act Rule',
  preliminary_notice: 'Preliminary Notification',
  sia_hearing_notice: 'SIA / Public Hearing Notice',
  objection_procedure: 'Objection Procedure',
  declaration: 'Declaration Notice',
  award_record: 'Award Record Index',
  compensation_rule: 'Compensation Rule Reference',
  disbursement_notice: 'Disbursement / Deposit Guidance',
  reference_channel: 'Reference / Appeal Channel',
  published_form: 'Published Form / Template',
  legal_aid_guidance: 'Legal Aid Guidance',
});

export const JURISDICTION_LEVELS = Object.freeze(['national', 'state', 'district', 'project']);

export const EDITORIAL_CATEGORIES = Object.freeze([
  'conflict',
  'sensitive_content',
  'legal_ambiguity',
  'stale_source',
  'broken_link',
  'metadata_correction',
]);

export const EDITORIAL_CATEGORY_LABELS = Object.freeze({
  conflict: 'Source Conflict',
  sensitive_content: 'Sensitive Landholder Content',
  legal_ambiguity: 'Legal Ambiguity',
  stale_source: 'Stale Record',
  broken_link: 'Broken / Moved Official Link',
  metadata_correction: 'Metadata Correction',
});

export const EDITORIAL_DECISIONS = Object.freeze([
  'approve_record',
  'mark_conflicting',
  'mark_unavailable',
  'mark_stale',
  'redact_sensitive_content',
  'request_clarification',
  'reject_flag',
]);

export const EDITORIAL_DECISION_LABELS = Object.freeze({
  approve_record: 'Approve as Reviewed',
  mark_conflicting: 'Keep Flagged as Conflicting',
  mark_unavailable: 'Mark Official Record Unavailable',
  mark_stale: 'Mark Stale for Re-verification',
  redact_sensitive_content: 'Redact Sensitive Content',
  request_clarification: 'Request Legal/Official Clarification',
  reject_flag: 'Dismiss Flag with Reason',
});

export const EDITORIAL_QUEUE_STATUSES = Object.freeze([
  'open',
  'under_review',
  'resolved',
  'dismissed',
]);

export const OBSERVATION_TYPES = Object.freeze([
  'notice_received',
  'hearing_attended',
  'objection_filed_externally',
  'award_copy_requested',
  'award_copy_inspected',
  'reference_enquired',
  'correspondence_logged',
]);

export const OBSERVATION_TYPE_LABELS = Object.freeze({
  notice_received: 'Notice Seen / Received (Personal Note)',
  hearing_attended: 'Public Hearing Attended (Personal Note)',
  objection_filed_externally: 'Objection Filed at Office (Unverified Note)',
  award_copy_requested: 'Award / Record Copy Requested',
  award_copy_inspected: 'Award Entry Inspected Against Source',
  reference_enquired: 'Reference / Legal Aid Channel Enquired',
  correspondence_logged: 'Office Correspondence Logged',
});

export const WORKSPACE_TABS = Object.freeze([
  { id: 'overview', label: 'Stage Navigator & Authorities' },
  { id: 'timeline', label: 'Searchable Timeline & Chronology' },
  { id: 'compare', label: 'Versions, Records & Ingestion' },
  { id: 'bundle', label: 'Export Evidence Bundle' },
  { id: 'editorial', label: 'Editorial Review Queue' },
]);

export const BOUNDARY_NOTICES = Object.freeze({
  nonGovernment:
    'Civic Help Setu is an independent record-navigation aid, NOT a government portal, land acquisition authority, court, or legal adviser.',
  noCalculation:
    'No compensation amount is calculated as legally due. Statutory multipliers, solatium, interest, deductions, and entitlements must be confirmed directly against the signed award, applicable Act/State rules, and qualified legal counsel.',
  outOfScope:
    'Out of scope: deciding legal rights, certifying statutory compliance, adjudicating disputes, or submitting official objections, claims, or reference applications automatically.',
  privacy:
    'Privacy by design: do NOT enter landholder names, Aadhaar/PAN, phone numbers, emails, bank/IFSC/UPI details, exact house/plot addresses, GPS coordinates, or ownership deeds. Use a short neutral alias (for example, P-01).',
  layerSeparation:
    'Authority-published records and user-maintained chronology observations are stored and displayed in separate layers. User entries never alter or override official records.',
});

export function isValidIsoDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) {
    return false;
  }
  const day = value.slice(0, 10);
  return isValidIsoDay(day) && Number.isFinite(Date.parse(value));
}

/**
 * Deterministic lightweight FNV-1a hex digest for browser & Node ESM parity
 * (used for deduplication fingerprints and sealed record integrity tracking).
 */
export function computeDeterministicChecksum(input) {
  const str = typeof input === 'string' ? input : JSON.stringify(input ?? {});
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function buildDocumentContentFingerprint(doc) {
  const canonicalUrl = typeof doc?.sourceUrl === 'string' ? doc.sourceUrl.split('#')[0] : '';
  const payload = {
    id: doc?.id || '',
    documentKey: doc?.documentKey || doc?.id || '',
    version: doc?.version ?? 1,
    kind: doc?.kind || '',
    authorityId: doc?.authorityId || '',
    jurisdictionKey: doc?.jurisdictionKey || '',
    title: doc?.title || '',
    summary: doc?.summary || '',
    sourceUrl: canonicalUrl,
    effectiveStart: doc?.effectivePeriod?.start || null,
    effectiveEnd: doc?.effectivePeriod?.end || null,
    availability: doc?.availability || 'available',
    status: doc?.status || RECORD_STATUSES.PENDING_REVIEW,
    stageIds: Array.isArray(doc?.stageIds) ? [...doc.stageIds].sort() : [],
    forms: Array.isArray(doc?.forms) ? doc.forms.map((f) => f.formCode || f.title) : [],
  };
  return computeDeterministicChecksum(JSON.stringify(payload));
}

export function createEffectivePeriod({ start = null, end = null, ongoing = false, note = '' } = {}) {
  return Object.freeze({
    start: start || null,
    end: end || null,
    ongoing: Boolean(ongoing),
    note: typeof note === 'string' ? note : '',
  });
}

export function createJurisdictionSchema(input) {
  return Object.freeze({
    entityType: ENTITY_TYPES.JURISDICTION,
    key: String(input.key || '').toUpperCase(),
    level: input.level,
    countryCode: 'IN',
    stateCode: input.stateCode || null,
    stateName: input.stateName || null,
    district: input.district || null,
    projectCode: input.projectCode || null,
    parentKey: input.parentKey ? String(input.parentKey).toUpperCase() : null,
    label: input.label,
    officialHostAllowlist: Object.freeze([...(input.officialHostAllowlist || [])]),
  });
}

export function createAuthoritySchema(input) {
  return Object.freeze({
    entityType: ENTITY_TYPES.AUTHORITY,
    id: input.id,
    name: input.name,
    shortName: input.shortName || input.name,
    role: input.role,
    level: input.level,
    jurisdictionKey: input.jurisdictionKey,
    officialPortalUrl: input.officialPortalUrl,
    officeDesk: input.officeDesk || '',
    lastReviewedAt: input.lastReviewedAt || null,
    sourceUrl: input.sourceUrl || input.officialPortalUrl,
  });
}

export function createProgrammeSchema(input) {
  return Object.freeze({
    entityType: ENTITY_TYPES.PROGRAMME,
    id: input.id,
    name: input.name,
    code: input.code || '',
    sector: input.sector || 'public_works',
    authorityId: input.authorityId,
    jurisdictionKey: input.jurisdictionKey,
    facilityIds: Object.freeze([...(input.facilityIds || [])]),
    statutoryBasisId: input.statutoryBasisId || null,
    status: input.status || RECORD_STATUSES.VERIFIED,
    illustrative: Boolean(input.illustrative),
    summary: input.summary || '',
    sourceUrl: input.sourceUrl,
    retrievedAt: input.retrievedAt,
    lastReviewedAt: input.lastReviewedAt,
  });
}

export function createFacilitySchema(input) {
  return Object.freeze({
    entityType: ENTITY_TYPES.FACILITY,
    id: input.id,
    name: input.name,
    facilityType: input.facilityType || 'district_public_works_corridor',
    programmeId: input.programmeId,
    authorityId: input.authorityId,
    jurisdictionKey: input.jurisdictionKey,
    corridorOrZone: input.corridorOrZone || 'District-level reference (non-address)',
    status: input.status || RECORD_STATUSES.VERIFIED,
    illustrative: Boolean(input.illustrative),
    sourceUrl: input.sourceUrl,
    retrievedAt: input.retrievedAt,
    lastReviewedAt: input.lastReviewedAt,
  });
}

export function createDocumentSchema(input) {
  const base = {
    entityType: ENTITY_TYPES.DOCUMENT,
    dataLayer: DATA_LAYERS.AUTHORITY_PUBLISHED,
    schemaVersion: MODULE_SCHEMA_VERSION,
    id: input.id,
    documentKey: input.documentKey || input.id,
    title: input.title,
    kind: input.kind,
    version: Number.isSafeInteger(input.version) && input.version > 0 ? input.version : 1,
    versionLabel: input.versionLabel || `v${input.version || 1}`,
    supersedesId: input.supersedesId || null,
    supersededById: input.supersededById || null,
    authorityId: input.authorityId,
    programmeId: input.programmeId || null,
    facilityId: input.facilityId || null,
    jurisdictionKey: input.jurisdictionKey,
    stageIds: Object.freeze([...(input.stageIds || [])]),
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    referenceCode: input.referenceCode || null,
    publishedDate: input.publishedDate || null,
    effectivePeriod: createEffectivePeriod(input.effectivePeriod || {}),
    retrievedAt: input.retrievedAt,
    lastReviewedAt: input.lastReviewedAt || null,
    availability: input.availability || 'available',
    unavailableReason: input.unavailableReason || null,
    conflictWithId: input.conflictWithId || null,
    conflictNote: input.conflictNote || null,
    withdrawnReason: input.withdrawnReason || null,
    status: input.status || RECORD_STATUSES.VERIFIED,
    summary: input.summary || '',
    officialRuleNote: input.officialRuleNote || '',
    forms: Object.freeze(
      (input.forms || []).map((form) =>
        Object.freeze({
          formCode: form.formCode,
          title: form.title,
          channel: form.channel,
          sourceUrl: form.sourceUrl,
          note: form.note || '',
        }),
      ),
    ),
    illustrative: Boolean(input.illustrative),
    tags: Object.freeze([...(input.tags || [])]),
  };
  return Object.freeze({
    ...base,
    checksum: input.checksum || buildDocumentContentFingerprint(base),
  });
}

/**
 * Validates that a normalized authority, programme, facility, jurisdiction,
 * status, or document record conforms to required structural invariants.
 */
export function validateEntityRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a non-null object.'] };
  }
  const type = record.entityType;
  if (!Object.values(ENTITY_TYPES).includes(type)) {
    errors.push(`Unknown entityType: ${String(type)}`);
    return { valid: false, errors };
  }

  if (type === ENTITY_TYPES.JURISDICTION) {
    if (!record.key || typeof record.key !== 'string') errors.push('jurisdiction.key is required.');
    if (!JURISDICTION_LEVELS.includes(record.level)) {
      errors.push('jurisdiction.level must be national, state, district, or project.');
    }
    if (!record.label || !String(record.label).trim()) errors.push('jurisdiction.label is required.');
  } else if (type === ENTITY_TYPES.AUTHORITY) {
    if (!record.id) errors.push('authority.id is required.');
    if (!record.name) errors.push('authority.name is required.');
    if (!record.jurisdictionKey) errors.push('authority.jurisdictionKey is required.');
    if (!record.officialPortalUrl) errors.push('authority.officialPortalUrl is required.');
  } else if (type === ENTITY_TYPES.PROGRAMME) {
    if (!record.id) errors.push('programme.id is required.');
    if (!record.name) errors.push('programme.name is required.');
    if (!record.authorityId) errors.push('programme.authorityId is required.');
    if (!record.jurisdictionKey) errors.push('programme.jurisdictionKey is required.');
  } else if (type === ENTITY_TYPES.FACILITY) {
    if (!record.id) errors.push('facility.id is required.');
    if (!record.name) errors.push('facility.name is required.');
    if (!record.programmeId) errors.push('facility.programmeId is required.');
    if (!record.authorityId) errors.push('facility.authorityId is required.');
    if (!record.jurisdictionKey) errors.push('facility.jurisdictionKey is required.');
  } else if (type === ENTITY_TYPES.STATUS) {
    if (!record.id || !Object.values(RECORD_STATUSES).includes(record.id)) {
      errors.push('status.id must be a recognized RECORD_STATUSES value.');
    }
    if (!record.label) errors.push('status.label is required.');
  } else if (type === ENTITY_TYPES.DOCUMENT) {
    if (!record.id || !/^[a-z0-9][a-z0-9-]{2,80}$/.test(record.id)) {
      errors.push('document.id must be a lowercase slug (3–81 chars).');
    }
    if (!record.title || !String(record.title).trim()) errors.push('document.title is required.');
    if (!DOCUMENT_KINDS.includes(record.kind)) {
      errors.push(`document.kind must be one of: ${DOCUMENT_KINDS.join(', ')}.`);
    }
    if (!Number.isSafeInteger(record.version) || record.version < 1) {
      errors.push('document.version must be a positive integer.');
    }
    if (!record.authorityId) errors.push('document.authorityId is required.');
    if (!record.jurisdictionKey) errors.push('document.jurisdictionKey is required.');
    if (!record.sourceUrl) errors.push('document.sourceUrl is required.');
    if (!isValidIsoTimestamp(record.retrievedAt)) {
      errors.push('document.retrievedAt must be a valid UTC ISO-8601 timestamp (ending in Z).');
    }
    if (record.publishedDate && !isValidIsoDay(record.publishedDate)) {
      errors.push('document.publishedDate must be YYYY-MM-DD when provided.');
    }
    if (record.lastReviewedAt && !isValidIsoDay(record.lastReviewedAt)) {
      errors.push('document.lastReviewedAt must be YYYY-MM-DD when provided.');
    }
    const start = record.effectivePeriod?.start;
    const end = record.effectivePeriod?.end;
    if (start && !isValidIsoDay(start)) {
      errors.push('document.effectivePeriod.start must be YYYY-MM-DD when provided.');
    }
    if (end && !isValidIsoDay(end)) {
      errors.push('document.effectivePeriod.end must be YYYY-MM-DD when provided.');
    }
    if (start && end && end < start) {
      errors.push('document.effectivePeriod.end cannot precede effectivePeriod.start.');
    }
    if (!['available', 'unavailable', 'partial'].includes(record.availability || 'available')) {
      errors.push('document.availability must be available, partial, or unavailable.');
    }
    if (record.status && !Object.values(RECORD_STATUSES).includes(record.status)) {
      errors.push(`document.status is invalid: ${record.status}`);
    }
  }

  return { valid: errors.length === 0, errors };
}
