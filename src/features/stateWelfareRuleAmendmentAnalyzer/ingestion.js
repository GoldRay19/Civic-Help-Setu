/**
 * @file ingestion.js
 * @description Validated ingestion adapters, deterministic deduplication, immutable rule
 * version updates, source-health monitoring, isolated community intake, and editorial
 * review queue workflows (#5600).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_AVAILABILITY,
  ENTITY_TYPES,
  HEALTH_STATES,
  RECORD_STATUS_CODES,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  STALE_THRESHOLD_DAYS,
  WARNING_STALE_DAYS,
  assertNoForbiddenDecisionClaims,
  isValidIsoDate,
  validateEntityRecord,
} from './schemas.js';
import {
  PERMISSIONS,
  assertPermission,
  findForbiddenSensitiveKeys,
  isOfficialGovUrl,
  redactSensitiveText,
} from './privacy.js';

const ENTITY_COLLECTION_MAP = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.JURISDICTION]: 'jurisdictions',
  [ENTITY_TYPES.SCHEME]: 'schemes',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.RULE_VERSION]: 'ruleVersions',
  [ENTITY_TYPES.AMENDMENT]: 'amendments',
});

export const ALLOWED_REVIEW_TRANSITIONS = Object.freeze({
  [REVIEW_STATUSES.OPEN]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.NEEDS_OFFICIAL_CONFIRMATION,
    REVIEW_STATUSES.DISMISSED,
  ]),
  [REVIEW_STATUSES.UNDER_REVIEW]: Object.freeze([
    REVIEW_STATUSES.NEEDS_OFFICIAL_CONFIRMATION,
    REVIEW_STATUSES.VERIFIED_UPDATE,
    REVIEW_STATUSES.DISMISSED,
  ]),
  [REVIEW_STATUSES.NEEDS_OFFICIAL_CONFIRMATION]: Object.freeze([
    REVIEW_STATUSES.UNDER_REVIEW,
    REVIEW_STATUSES.VERIFIED_UPDATE,
    REVIEW_STATUSES.DISMISSED,
  ]),
  [REVIEW_STATUSES.VERIFIED_UPDATE]: Object.freeze([]),
  [REVIEW_STATUSES.DISMISSED]: Object.freeze([REVIEW_STATUSES.OPEN]),
});

function daysBetweenIso(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return Number.POSITIVE_INFINITY;
  const a = Date.parse(`${earlierIso}T00:00:00Z`);
  const b = Date.parse(`${laterIso}T00:00:00Z`);
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

function stableFnvHex(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Deterministic deduplication key spanning entity type, authority/scheme, document version, and effective date.
 */
export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  if (record.entityType === ENTITY_TYPES.RULE_VERSION) {
    return [
      record.entityType,
      normToken(record.schemeId),
      normToken(record.seriesId),
      normToken(record.versionCode),
      normToken(record.effectiveDate),
      normToken(record.documentId),
    ].join('|');
  }
  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    return [
      record.entityType,
      normToken(record.authorityId),
      normToken(record.referenceNumber),
      normToken(record.documentVersion),
      normToken(record.publishedAt),
    ].join('|');
  }
  if (record.entityType === ENTITY_TYPES.AMENDMENT) {
    return [
      record.entityType,
      normToken(record.schemeId),
      normToken(record.baseRuleVersionId),
      normToken(record.targetRuleVersionId),
      normToken(record.effectiveDate),
    ].join('|');
  }
  return [record.entityType, normToken(record.id), normToken(record.provenance?.documentVersion)].join('|');
}

/**
 * Content fingerprint for detecting semantic duplicates even when incoming record IDs differ.
 */
export function computeContentFingerprint(record) {
  const payload = JSON.stringify({
    entityType: record?.entityType,
    schemeId: record?.schemeId,
    authorityId: record?.authorityId,
    referenceNumber: record?.referenceNumber,
    versionCode: record?.versionCode,
    effectiveDate: record?.effectiveDate,
    eligibilityCriteria: Array.isArray(record?.eligibilityCriteria) ? record.eligibilityCriteria : [],
    requiredDocuments: Array.isArray(record?.requiredDocuments) ? record.requiredDocuments : [],
    sourceUrl: record?.sourceUrl || record?.provenance?.sourceUrl || '',
  });
  return `fp_${stableFnvHex(payload)}`;
}

/**
 * Source Adapter 1: Normalizes a state gazette / GO document feed payload into an official document record.
 */
export function adaptGazetteNoticePayload(raw, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Gazette adapter expects an object payload.');
  }
  const publishedAt = raw.gazetteDate || raw.publishedAt || referenceDate;
  const sourceUrl = String(raw.portalUrl || raw.sourceUrl || '').trim();
  const docVersion = String(raw.version || raw.documentVersion || '1.0.0').trim();
  return {
    id: String(raw.id || `doc-gaz-${normToken(raw.orderNumber || 'entry').replace(/[^a-z0-9]+/g, '-')}`),
    entityType: ENTITY_TYPES.DOCUMENT,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.OFFICIAL,
    referenceNumber: String(raw.orderNumber || raw.referenceNumber || '').trim(),
    title: String(raw.title || '').trim(),
    documentKind: raw.documentKind || 'amendment_order',
    authorityId: String(raw.authorityId || '').trim(),
    jurisdictionId: String(raw.jurisdictionId || '').trim(),
    publishedAt,
    effectiveDate: raw.effectiveDate || publishedAt,
    retrievedAt: raw.retrievedAt || `${referenceDate}T09:00:00Z`,
    lastVerifiedDate: raw.lastVerifiedDate || referenceDate,
    sourceUrl,
    availability: raw.httpStatus === 503 || raw.unavailable ? DOCUMENT_AVAILABILITY.UNAVAILABLE : DOCUMENT_AVAILABILITY.AVAILABLE,
    availabilityNote: raw.availabilityNote || 'Ingested via gazette feed adapter.',
    checksum: raw.checksum || '',
    documentVersion: docVersion,
    provenance: {
      sourceName: String(raw.sourceName || 'State Gazette Adapter').trim(),
      sourceUrl,
      publishedAt,
      retrievedAt: raw.retrievedAt || `${referenceDate}T09:00:00Z`,
      reviewedAt: raw.reviewedAt || referenceDate,
      documentVersion: docVersion,
    },
  };
}

/**
 * Source Adapter 2: Normalizes a state portal rule snapshot payload into an official rule_version record.
 */
export function adaptPortalRulePayload(raw, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Portal rule adapter expects an object payload.');
  }
  const publishedAt = raw.publishedAt || raw.effectiveDate || referenceDate;
  const sourceUrl = String(raw.sourceUrl || '').trim();
  const versionCode = String(raw.versionCode || `v${raw.versionNumber || 1}.0.0`).trim();
  return {
    id: String(raw.id || `rv-${normToken(raw.schemeId)}-${normToken(versionCode).replace(/[^a-z0-9]+/g, '-')}`),
    entityType: ENTITY_TYPES.RULE_VERSION,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.OFFICIAL,
    schemeId: String(raw.schemeId || '').trim(),
    seriesId: String(raw.seriesId || `series-${raw.schemeId || 'default'}`).trim(),
    versionNumber: Number(raw.versionNumber || 1),
    versionCode,
    documentId: String(raw.documentId || '').trim(),
    authorityId: String(raw.authorityId || '').trim(),
    jurisdictionId: String(raw.jurisdictionId || '').trim(),
    effectiveDate: raw.effectiveDate || publishedAt,
    publishedAt,
    lastVerifiedDate: raw.lastVerifiedDate || referenceDate,
    supersedesVersionId: raw.supersedesVersionId || null,
    supersededByVersionId: raw.supersededByVersionId || null,
    statusCode: raw.statusCode || RECORD_STATUS_CODES.ACTIVE,
    incomeCeilingInr: raw.incomeCeilingInr ?? null,
    benefitAmountInr: raw.benefitAmountInr ?? null,
    ageBand: raw.ageBand || 'As notified',
    eligibilityCriteria: Array.isArray(raw.eligibilityCriteria) ? raw.eligibilityCriteria : [],
    requiredDocuments: Array.isArray(raw.requiredDocuments) ? raw.requiredDocuments : [],
    submissionChannels: Array.isArray(raw.submissionChannels) ? raw.submissionChannels : ['State Welfare Portal'],
    applicationDeadlineRule: raw.applicationDeadlineRule || 'Refer to linked official order.',
    changeHistory: Array.isArray(raw.changeHistory) && raw.changeHistory.length > 0
      ? raw.changeHistory
      : [
          {
            changeId: `ch-${stableFnvHex(String(raw.id || versionCode))}`,
            at: `${publishedAt}T00:00:00Z`,
            action: 'ingested_via_adapter',
            versionCode,
            documentId: String(raw.documentId || '').trim(),
            summary: raw.changeSummary || `Ingested version ${versionCode} via portal adapter.`,
          },
        ],
    provenance: {
      sourceName: String(raw.sourceName || 'State Welfare Portal Adapter').trim(),
      sourceUrl,
      publishedAt,
      retrievedAt: raw.retrievedAt || `${referenceDate}T09:00:00Z`,
      reviewedAt: raw.reviewedAt || referenceDate,
      documentVersion: versionCode,
    },
  };
}

const ADAPTER_DISPATCH = Object.freeze({
  gazette_notice: adaptGazetteNoticePayload,
  portal_rule: adaptPortalRulePayload,
  normalized: (raw) => raw,
});

/**
 * Runs a named ingestion adapter and validates the batch without mutating inputs.
 */
export function runIngestionAdapter(adapterType, payloads = [], options = {}) {
  const adapterFn = ADAPTER_DISPATCH[adapterType];
  if (!adapterFn) {
    throw new Error(`Unknown ingestion adapter type: ${String(adapterType)}`);
  }
  if (!Array.isArray(payloads)) {
    return { validRecords: [], rejectedRecords: [{ index: -1, errors: ['Adapter input must be an array'] }] };
  }
  const normalized = [];
  const adapterErrors = [];
  payloads.forEach((raw, index) => {
    try {
      const forbiddenKeys = findForbiddenSensitiveKeys(raw);
      if (forbiddenKeys.length > 0) {
        adapterErrors.push({ index, id: raw?.id || null, errors: [`Forbidden sensitive keys: ${forbiddenKeys.join(', ')}`] });
        return;
      }
      normalized.push({ index, record: adapterFn(raw, options) });
    } catch (err) {
      adapterErrors.push({ index, id: raw?.id || null, errors: [err.message] });
    }
  });

  const validated = validateIngestionBatch(
    normalized.map((n) => n.record),
    options,
  );
  return {
    validRecords: validated.validRecords,
    rejectedRecords: [...adapterErrors, ...validated.rejectedRecords],
  };
}

/**
 * Validates normalized records against schema, PII/sensitive keys, official URLs, and out-of-scope guards.
 */
export function validateIngestionBatch(records = [], options = {}) {
  if (!Array.isArray(records)) {
    return { validRecords: [], rejectedRecords: [{ index: -1, errors: ['Batch must be an array'] }] };
  }
  const enforceOfficialUrls = options.enforceOfficialUrls !== false;
  const validRecords = [];
  const rejectedRecords = [];

  records.forEach((record, index) => {
    const errors = [];
    const sensitiveHits = findForbiddenSensitiveKeys(record);
    if (sensitiveHits.length > 0) {
      errors.push(`Forbidden sensitive/PII keys detected: ${sensitiveHits.join(', ')}`);
    }

    const schemaRes = validateEntityRecord(record, {
      isOfficialUrlFn: enforceOfficialUrls ? isOfficialGovUrl : undefined,
    });
    if (!schemaRes.valid) {
      errors.push(...schemaRes.errors);
    }

    if (record?.dataLayer === DATA_LAYERS.COMMUNITY) {
      errors.push('Community records cannot be ingested into official registry collections.');
    }

    if (errors.length > 0) {
      rejectedRecords.push({ index, id: record?.id || null, errors });
    } else {
      validRecords.push({
        record: { ...record },
        dedupeKey: computeRecordDedupeKey(record),
        fingerprint: computeContentFingerprint(record),
      });
    }
  });

  return { validRecords, rejectedRecords };
}

/**
 * Ingests a validated batch into state:
 * - Deduplicates against existing records (and within the batch)
 * - Preserves immutable version history when a new rule_version supersedes an earlier active version
 */
export function ingestRuleRecords(
  dataset,
  incomingRecords = [],
  { actorRole = 'editor', actorLabel = 'Registry Editor', referenceDate = CATALOG_REFERENCE_DATE, adapterType = 'normalized' } = {},
) {
  assertPermission(actorRole, PERMISSIONS.INGEST_RECORDS);
  assertNoForbiddenDecisionClaims(incomingRecords, 'Ingestion batch');

  const { validRecords, rejectedRecords } = runIngestionAdapter(adapterType, incomingRecords, {
    referenceDate,
    enforceOfficialUrls: true,
  });

  const nextState = {
    ...dataset,
    authorities: [...(dataset.authorities || [])],
    jurisdictions: [...(dataset.jurisdictions || [])],
    schemes: [...(dataset.schemes || [])],
    documents: [...(dataset.documents || [])],
    ruleVersions: [...(dataset.ruleVersions || [])],
    amendments: [...(dataset.amendments || [])],
    auditLog: [...(dataset.auditLog || [])],
  };

  const existingIds = new Set();
  const existingDedupeKeys = new Set();
  const existingFingerprints = new Set();
  Object.values(ENTITY_COLLECTION_MAP).forEach((col) => {
    (nextState[col] || []).forEach((item) => {
      existingIds.add(item.id);
      existingDedupeKeys.add(computeRecordDedupeKey(item));
      existingFingerprints.add(computeContentFingerprint(item));
    });
  });

  const accepted = [];
  const duplicates = [];

  validRecords.forEach(({ record, dedupeKey, fingerprint }) => {
    if (existingIds.has(record.id) || existingDedupeKeys.has(dedupeKey) || existingFingerprints.has(fingerprint)) {
      duplicates.push({ id: record.id, dedupeKey, reason: 'Exact ID, dedupeKey, or content fingerprint already exists.' });
      return;
    }

    const col = ENTITY_COLLECTION_MAP[record.entityType];
    if (!col) return;

    // Immutable supersession when a new rule_version supersedes an earlier version
    if (record.entityType === ENTITY_TYPES.RULE_VERSION && record.supersedesVersionId) {
      nextState.ruleVersions = nextState.ruleVersions.map((prev) => {
        if (prev.id !== record.supersedesVersionId) return prev;
        return {
          ...prev,
          statusCode: RECORD_STATUS_CODES.SUPERSEDED,
          supersededByVersionId: record.id,
          changeHistory: [
            ...(prev.changeHistory || []),
            {
              changeId: `ch-sup-${record.id}`,
              at: `${referenceDate}T00:00:00Z`,
              action: 'superseded_by_ingestion',
              versionCode: record.versionCode,
              documentId: record.documentId,
              summary: `Superseded by ${record.versionCode} (${record.id}) effective ${record.effectiveDate}.`,
            },
          ],
        };
      });
    }

    nextState[col].push(record);
    existingIds.add(record.id);
    existingDedupeKeys.add(dedupeKey);
    existingFingerprints.add(fingerprint);
    accepted.push(record.id);
  });

  nextState.auditLog.unshift({
    id: `audit-ingest-${stableFnvHex(`${referenceDate}-${accepted.join(',')}`)}`,
    at: `${referenceDate}T12:00:00Z`,
    actorRole,
    actorLabel,
    action: 'ingestion_batch_processed',
    summary: `Accepted ${accepted.length}, skipped ${duplicates.length} duplicate(s), rejected ${rejectedRecords.length} invalid record(s).`,
  });

  return {
    nextState,
    report: {
      acceptedIds: accepted,
      duplicates,
      rejectedRecords,
      totalReceived: Array.isArray(incomingRecords) ? incomingRecords.length : 0,
    },
  };
}

/**
 * Detects overlapping or conflicting official rule versions / amendment documents in the same scheme & jurisdiction.
 */
export function detectRuleConflicts(dataset) {
  const conflicts = [];
  const docById = new Map((dataset.documents || []).map((d) => [d.id, d]));

  (dataset.amendments || []).forEach((amend) => {
    if (Array.isArray(amend.conflictDocumentIds) && amend.conflictDocumentIds.length > 1) {
      conflicts.push({
        type: 'conflicting_amendment_notices',
        amendmentId: amend.id,
        schemeId: amend.schemeId,
        documentIds: amend.conflictDocumentIds,
        summary: `Amendment ${amend.id} cites conflicting official notices (${amend.conflictDocumentIds
          .map((id) => docById.get(id)?.referenceNumber || id)
          .join(' vs ')}).`,
      });
    }
  });

  const activeBySeries = new Map();
  (dataset.ruleVersions || []).forEach((rv) => {
    if (rv.statusCode === RECORD_STATUS_CODES.SUPERSEDED || rv.statusCode === RECORD_STATUS_CODES.ARCHIVED) return;
    const key = `${rv.schemeId}|${rv.jurisdictionId}|${rv.seriesId}`;
    const list = activeBySeries.get(key) || [];
    list.push(rv);
    activeBySeries.set(key, list);
  });

  for (const [seriesKey, list] of activeBySeries.entries()) {
    if (list.length > 1) {
      conflicts.push({
        type: 'multiple_active_versions',
        seriesKey,
        ruleVersionIds: list.map((r) => r.id),
        summary: `Series ${seriesKey} has ${list.length} non-superseded rule versions active simultaneously.`,
      });
    }
  }

  return conflicts;
}

/**
 * Monitors document and rule-version freshness, availability, provenance completeness, and conflicts.
 */
export function runSourceHealthChecks(dataset, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const documents = dataset.documents || [];
  const conflicts = detectRuleConflicts(dataset);
  const conflictDocIds = new Set(conflicts.flatMap((c) => c.documentIds || []));

  const checks = documents.map((doc) => {
    const reasons = [];
    const ageDays = daysBetweenIso(doc.lastVerifiedDate, referenceDate);
    const hasProvenance =
      Boolean(doc.sourceUrl) &&
      isOfficialGovUrl(doc.sourceUrl) &&
      isValidIsoDate(doc.publishedAt) &&
      isValidIsoDate(doc.lastVerifiedDate);

    let healthState = HEALTH_STATES.HEALTHY;

    if (doc.availability === DOCUMENT_AVAILABILITY.UNAVAILABLE || doc.availability === DOCUMENT_AVAILABILITY.WITHDRAWN) {
      healthState = HEALTH_STATES.UNAVAILABLE;
      reasons.push(doc.availabilityNote || `Document availability is "${doc.availability}".`);
    } else if (conflictDocIds.has(doc.id)) {
      healthState = HEALTH_STATES.CONFLICTING;
      reasons.push('Referenced in conflicting official notices.');
    } else if (!hasProvenance) {
      healthState = HEALTH_STATES.MISSING_PROVENANCE;
      reasons.push('Missing official .gov.in/.nic.in URL or verification date.');
    } else if (ageDays > STALE_THRESHOLD_DAYS) {
      healthState = HEALTH_STATES.STALE;
      reasons.push(`Last verified ${ageDays} days ago (> ${STALE_THRESHOLD_DAYS}-day stale threshold).`);
    } else if (ageDays > WARNING_STALE_DAYS) {
      healthState = HEALTH_STATES.WARNING_AGING;
      reasons.push(`Last verified ${ageDays} days ago (> ${WARNING_STALE_DAYS}-day aging warning).`);
    } else {
      reasons.push(`Verified ${ageDays} days ago against ${doc.sourceUrl}.`);
    }

    return {
      documentId: doc.id,
      referenceNumber: doc.referenceNumber,
      title: doc.title,
      authorityId: doc.authorityId,
      lastVerifiedDate: doc.lastVerifiedDate,
      ageDays,
      availability: doc.availability,
      healthState,
      reasons,
    };
  });

  const summaryCounts = {
    total: checks.length,
    healthy: checks.filter((c) => c.healthState === HEALTH_STATES.HEALTHY).length,
    warningAging: checks.filter((c) => c.healthState === HEALTH_STATES.WARNING_AGING).length,
    stale: checks.filter((c) => c.healthState === HEALTH_STATES.STALE).length,
    conflicting: checks.filter((c) => c.healthState === HEALTH_STATES.CONFLICTING).length,
    unavailable: checks.filter((c) => c.healthState === HEALTH_STATES.UNAVAILABLE).length,
    missingProvenance: checks.filter((c) => c.healthState === HEALTH_STATES.MISSING_PROVENANCE).length,
  };

  return { referenceDate, checks, conflicts, summaryCounts };
}

/**
 * Creates a strictly isolated, PII-sanitized community submission (never mutates official rules).
 */
export function createCommunitySubmission(
  input,
  { referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  const errors = [];
  const rawObjectKeys = findForbiddenSensitiveKeys(input);
  if (rawObjectKeys.length > 0) {
    errors.push(`Personal or sensitive fields are prohibited (${rawObjectKeys.join(', ')}).`);
  }

  const summaryCheck = redactSensitiveText(input?.summary || '', { max: 1200 });
  const labelCheck = redactSensitiveText(input?.submittedByLabel || 'Community Contributor', { max: 120 });

  if (!summaryCheck.sanitizedText || summaryCheck.sanitizedText.length < 12) {
    errors.push('Observation summary must be at least 12 characters after removing unsafe markup.');
  }

  const citedOfficialUrl = String(input?.citedOfficialUrl || '').trim();
  if (citedOfficialUrl && !isOfficialGovUrl(citedOfficialUrl)) {
    errors.push('Optional reference link must be an HTTPS .gov.in or .nic.in portal URL.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, submission: null };
  }

  const submission = {
    id: `comm-${stableFnvHex(`${referenceDate}-${input?.targetAmendmentId}-${summaryCheck.sanitizedText}`)}`,
    entityType: ENTITY_TYPES.COMMUNITY_SUBMISSION,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.COMMUNITY,
    verifiedOfficial: false,
    targetAmendmentId: String(input?.targetAmendmentId || ''),
    stateCode: String(input?.stateCode || '').toUpperCase(),
    category: String(input?.category || 'field_observation'),
    summary: summaryCheck.sanitizedText,
    citedOfficialUrl,
    submittedByLabel: labelCheck.sanitizedText || 'Community Contributor',
    submittedAt: `${referenceDate}T12:00:00Z`,
    redactionFindings: summaryCheck.findings,
    status: summaryCheck.hadSensitiveContent ? REVIEW_STATUSES.UNDER_REVIEW : REVIEW_STATUSES.OPEN,
  };

  return {
    ok: true,
    errors: [],
    findings: summaryCheck.findings,
    submission,
  };
}

/**
 * Transitions an editorial review queue item using an append-only audit trail.
 */
export function transitionEditorialReview(
  reviewItem,
  nextStatus,
  { actorRole = 'reviewer', note = '', referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  assertPermission(actorRole, PERMISSIONS.TRIAGE_REVIEW);
  if (nextStatus === REVIEW_STATUSES.VERIFIED_UPDATE) {
    assertPermission(actorRole, PERMISSIONS.VERIFY_AMENDMENT);
  }

  const allowed = ALLOWED_REVIEW_TRANSITIONS[reviewItem.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Invalid editorial transition from "${reviewItem.status}" to "${nextStatus}".`);
  }

  const cleanNote = redactSensitiveText(note || `Moved to ${nextStatus}`, { max: 400 }).sanitizedText;
  return {
    ...reviewItem,
    status: nextStatus,
    lastReviewedAt: referenceDate,
    auditTrail: [
      ...(reviewItem.auditTrail || []),
      {
        at: `${referenceDate}T12:00:00Z`,
        actorRole,
        action: `transition:${nextStatus}`,
        note: cleanNote,
      },
    ],
  };
}
