/**
 * @file ingestion.js
 * @description Validated ingestion pipeline with deterministic deduplication, source-health
 * checks, conflict detection, and RBAC-gated correction-queue workflows (#5646).
 */

import {
  CATALOG_REFERENCE_DATE,
  CORRECTION_STATUSES,
  DATA_LAYERS,
  ENTITY_TYPES,
  HEALTH_STATES,
  RECORD_STATUS_CODES,
  STALE_REVIEW_MAX_DAYS,
  WARNING_REVIEW_DAYS,
  validateEntityRecord,
} from './schemas.js';
import {
  PERMISSIONS,
  assertPermission,
  findForbiddenUploadOrSecretKeys,
  isOfficialGovUrl,
  redactSensitiveText,
} from './privacy.js';

const ENTITY_COLLECTION_MAP = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.LOCATION]: 'locations',
  [ENTITY_TYPES.PROJECT]: 'projects',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.SERVICE]: 'services',
  [ENTITY_TYPES.STATUS]: 'statuses',
});

const ALLOWED_CORRECTION_TRANSITIONS = Object.freeze({
  [CORRECTION_STATUSES.PENDING_TRIAGE]: Object.freeze([
    CORRECTION_STATUSES.UNDER_REVIEW,
    CORRECTION_STATUSES.REJECTED,
  ]),
  [CORRECTION_STATUSES.UNDER_REVIEW]: Object.freeze([
    CORRECTION_STATUSES.NEEDS_EVIDENCE,
    CORRECTION_STATUSES.VERIFIED_FOR_DRAFT,
    CORRECTION_STATUSES.REJECTED,
  ]),
  [CORRECTION_STATUSES.NEEDS_EVIDENCE]: Object.freeze([
    CORRECTION_STATUSES.UNDER_REVIEW,
    CORRECTION_STATUSES.REJECTED,
  ]),
  [CORRECTION_STATUSES.VERIFIED_FOR_DRAFT]: Object.freeze([
    CORRECTION_STATUSES.PUBLISHED_TO_OVERLAY,
    CORRECTION_STATUSES.UNDER_REVIEW,
  ]),
  [CORRECTION_STATUSES.REJECTED]: Object.freeze([]),
  [CORRECTION_STATUSES.PUBLISHED_TO_OVERLAY]: Object.freeze([]),
});

function daysBetweenIso(earlierIso, laterIso) {
  if (!earlierIso || !laterIso) return Infinity;
  const a = new Date(earlierIso.length === 10 ? `${earlierIso}T00:00:00Z` : earlierIso).getTime();
  const b = new Date(laterIso.length === 10 ? `${laterIso}T00:00:00Z` : laterIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return Infinity;
  return Math.floor((b - a) / (1000 * 60 * 60 * 24));
}

function stableHash(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Deterministic deduplication key spanning entity type, authority, logical series/reference,
 * document version, and effective date.
 */
export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  if (record.entityType === ENTITY_TYPES.SERVICE) {
    return [
      record.entityType,
      normalizeToken(record.authorityId),
      normalizeToken(record.seriesId),
      normalizeToken(record.documentVersion),
      normalizeToken(record.effectiveDate),
      normalizeToken(record.officialOrderDocumentId),
    ].join('|');
  }
  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    return [
      record.entityType,
      normalizeToken(record.authorityId),
      normalizeToken(record.referenceNumber),
      normalizeToken(record.documentVersion),
      normalizeToken(record.effectiveDate),
    ].join('|');
  }
  return [
    record.entityType,
    normalizeToken(record.id),
    normalizeToken(record.provenance?.documentVersion),
    normalizeToken(record.provenance?.publishedAt),
  ].join('|');
}

/**
 * Returns a stable content fingerprint for spotting duplicate re-imports even with different IDs.
 */
export function computeContentFingerprint(record) {
  const material = JSON.stringify({
    entityType: record?.entityType,
    authorityId: record?.authorityId,
    seriesId: record?.seriesId,
    serviceName: record?.serviceName,
    referenceNumber: record?.referenceNumber,
    documentVersion: record?.documentVersion,
    effectiveDate: record?.effectiveDate,
    timelineDays: record?.timelineDays,
    requiredDocuments: Array.isArray(record?.requiredDocuments) ? record.requiredDocuments : [],
    feeStatement: record?.feeStatement,
    grievanceRoute: record?.grievanceRoute,
    sourceUrl: record?.sourceUrl || record?.provenance?.sourceUrl,
  });
  return `fp_${stableHash(material)}`;
}

/**
 * Validates an ingestion batch without mutating input records.
 */
export function validateIngestionBatch(records = [], options = {}) {
  if (!Array.isArray(records)) {
    return { validRecords: [], rejectedRecords: [{ index: -1, errors: ['Batch payload must be an array'] }] };
  }
  const enforceOfficialUrls = options.enforceOfficialUrls !== false;
  const validRecords = [];
  const rejectedRecords = [];

  records.forEach((record, index) => {
    const errors = [];
    const forbiddenUploadHits = findForbiddenUploadOrSecretKeys(record);
    if (forbiddenUploadHits.length > 0) {
      errors.push(`Forbidden upload/credential fields detected: ${forbiddenUploadHits.join(', ')}`);
    }

    const schemaResult = validateEntityRecord(record, {
      isOfficialUrlFn: enforceOfficialUrls ? isOfficialGovUrl : undefined,
    });
    if (!schemaResult.valid) {
      errors.push(...schemaResult.errors);
    }

    if (record?.dataLayer === DATA_LAYERS.PUBLIC_SUBMISSION) {
      errors.push('Public submissions cannot be ingested directly into official/derived registry tables; use the correction queue.');
    }

    if (errors.length > 0) {
      rejectedRecords.push({ index, id: record?.id || null, errors });
    } else {
      validRecords.push(record);
    }
  });

  return { validRecords, rejectedRecords };
}

/**
 * Deduplicates incoming validated records against existing registry records.
 * Identical records (same dedupe key or identical content fingerprint) are skipped;
 * newer versions sharing a logical seriesId/referenceNumber become revision candidates
 * while preserving the historical record intact.
 */
export function deduplicateRecords(existingRecords = [], incomingRecords = []) {
  const existingById = new Set(existingRecords.map((r) => r.id));
  const existingByDedupe = new Set(existingRecords.map((r) => computeRecordDedupeKey(r)));
  const existingByFingerprint = new Set(existingRecords.map((r) => computeContentFingerprint(r)));
  const existingBySeries = new Map();

  for (const record of existingRecords) {
    if (record.entityType === ENTITY_TYPES.SERVICE && record.seriesId) {
      const list = existingBySeries.get(record.seriesId) || [];
      list.push(record);
      existingBySeries.set(record.seriesId, list);
    }
  }

  const seenBatchDedupe = new Set();
  const accepted = [];
  const duplicates = [];
  const revisionCandidates = [];

  for (const record of incomingRecords) {
    const dedupeKey = computeRecordDedupeKey(record);
    const fingerprint = computeContentFingerprint(record);

    if (
      existingById.has(record.id) ||
      existingByDedupe.has(dedupeKey) ||
      existingByFingerprint.has(fingerprint) ||
      seenBatchDedupe.has(dedupeKey)
    ) {
      duplicates.push({ id: record.id, dedupeKey, reason: 'Exact duplicate of existing or batched record' });
      continue;
    }

    seenBatchDedupe.add(dedupeKey);
    if (record.entityType === ENTITY_TYPES.SERVICE && record.seriesId && existingBySeries.has(record.seriesId)) {
      const priorVersions = existingBySeries.get(record.seriesId);
      revisionCandidates.push({
        record,
        priorVersionIds: priorVersions.map((p) => p.id),
      });
    }
    accepted.push(record);
  }

  return { accepted, duplicates, revisionCandidates };
}

/**
 * Detects conflicting active records within the same logical service series + authority.
 */
export function detectServiceConflicts(services = []) {
  const activeBySeries = new Map();
  for (const svc of services) {
    if (
      svc.statusCode === RECORD_STATUS_CODES.SUPERSEDED ||
      svc.statusCode === RECORD_STATUS_CODES.ARCHIVED ||
      svc.statusCode === RECORD_STATUS_CODES.DRAFT
    ) {
      continue;
    }
    const key = `${svc.authorityId}::${svc.seriesId}`;
    const bucket = activeBySeries.get(key) || [];
    bucket.push(svc);
    activeBySeries.set(key, bucket);
  }

  const conflicts = [];
  for (const [key, versions] of activeBySeries.entries()) {
    if (versions.length < 2) continue;
    const differences = [];
    const timelines = new Set(versions.map((v) => `${v.timelineDays}:${v.timelineUnit}`));
    if (timelines.size > 1) differences.push('timeline');
    const docs = new Set(versions.map((v) => [...v.requiredDocuments].sort().join('||')));
    if (docs.size > 1) differences.push('required_documents');
    const officers = new Set(versions.map((v) => v.grievanceRoute?.designatedOfficer || ''));
    if (officers.size > 1) differences.push('grievance_route');

    if (differences.length > 0) {
      conflicts.push({
        seriesKey: key,
        seriesId: versions[0].seriesId,
        serviceName: versions[0].serviceName,
        authorityId: versions[0].authorityId,
        conflictingRecordIds: versions.map((v) => v.id),
        conflictingFields: differences,
      });
    }
  }

  return conflicts;
}

/**
 * Evaluates source health for every document record WITHOUT creating a compliance score.
 */
export function runSourceHealthChecks(documents = [], options = {}) {
  const referenceDate = options.referenceDate || CATALOG_REFERENCE_DATE;
  const staleAfterDays = options.staleAfterDays ?? STALE_REVIEW_MAX_DAYS;
  const warningAfterDays = options.warningAfterDays ?? WARNING_REVIEW_DAYS;

  const checks = documents.map((doc) => {
    const reasons = [];
    let healthState = HEALTH_STATES.HEALTHY;

    const missingProvenance =
      !doc?.provenance?.sourceUrl ||
      !doc?.provenance?.publishedAt ||
      !doc?.provenance?.retrievedAt ||
      !doc?.provenance?.reviewedAt ||
      !isOfficialGovUrl(doc.sourceUrl || doc.provenance.sourceUrl);

    if (doc.availability === 'unavailable' || doc.statusCode === RECORD_STATUS_CODES.UNAVAILABLE) {
      healthState = HEALTH_STATES.UNAVAILABLE;
      reasons.push('Official source document reported unavailable or unreachable.');
    } else if (doc.statusCode === RECORD_STATUS_CODES.CONFLICTING) {
      healthState = HEALTH_STATES.CONFLICTING;
      reasons.push('Document conflicts with another active official record for the same service.');
    } else if (missingProvenance) {
      healthState = HEALTH_STATES.MISSING_PROVENANCE;
      reasons.push('Missing required official URL or provenance timestamps.');
    } else {
      const reviewAgeDays = daysBetweenIso(doc.reviewedAt || doc.provenance.reviewedAt, referenceDate);
      if (reviewAgeDays > staleAfterDays || doc.statusCode === RECORD_STATUS_CODES.STALE) {
        healthState = HEALTH_STATES.STALE;
        reasons.push(`Last reviewed ${reviewAgeDays} days ago (threshold: ${staleAfterDays} days).`);
      } else if (reviewAgeDays > warningAfterDays) {
        reasons.push(`Approaching review deadline (${reviewAgeDays} days since last review).`);
      }
    }

    return {
      documentId: doc.id,
      title: doc.title,
      referenceNumber: doc.referenceNumber,
      sourceUrl: doc.sourceUrl,
      availability: doc.availability,
      statusCode: doc.statusCode,
      healthState,
      reviewAgeDays: daysBetweenIso(doc.reviewedAt || doc.provenance?.reviewedAt, referenceDate),
      reasons,
    };
  });

  const summaryCounts = {
    total: checks.length,
    healthy: checks.filter((c) => c.healthState === HEALTH_STATES.HEALTHY).length,
    stale: checks.filter((c) => c.healthState === HEALTH_STATES.STALE).length,
    conflicting: checks.filter((c) => c.healthState === HEALTH_STATES.CONFLICTING).length,
    unavailable: checks.filter((c) => c.healthState === HEALTH_STATES.UNAVAILABLE).length,
    missingProvenance: checks.filter((c) => c.healthState === HEALTH_STATES.MISSING_PROVENANCE).length,
  };

  return { referenceDate, checks, summaryCounts };
}

/**
 * Ingests a validated batch into a cloned registry state.
 * Enforces RBAC (INGEST_BATCH), deduplication, and non-destructive revision preservation.
 */
export function ingestValidatedBatch(registryState, incomingRecords, context = {}) {
  const {
    actorRole,
    actorLabel = 'Editorial User',
    referenceDate = CATALOG_REFERENCE_DATE,
    supersedePriorActive = false,
  } = context;

  assertPermission(actorRole, PERMISSIONS.INGEST_BATCH);

  const { validRecords, rejectedRecords } = validateIngestionBatch(incomingRecords);
  const existingAll = [
    ...(registryState.authorities || []),
    ...(registryState.locations || []),
    ...(registryState.projects || []),
    ...(registryState.documents || []),
    ...(registryState.services || []),
    ...(registryState.statuses || []),
  ];

  const { accepted, duplicates, revisionCandidates } = deduplicateRecords(existingAll, validRecords);

  const nextState = {
    ...registryState,
    authorities: [...(registryState.authorities || [])],
    locations: [...(registryState.locations || [])],
    projects: [...(registryState.projects || [])],
    documents: [...(registryState.documents || [])],
    services: [...(registryState.services || [])],
    statuses: [...(registryState.statuses || [])],
    correctionQueue: [...(registryState.correctionQueue || [])],
    auditLog: [...(registryState.auditLog || [])],
  };

  for (const record of accepted) {
    const collectionName = ENTITY_COLLECTION_MAP[record.entityType];
    if (!collectionName) continue;

    if (
      supersedePriorActive &&
      record.entityType === ENTITY_TYPES.SERVICE &&
      record.seriesId &&
      record.statusCode === RECORD_STATUS_CODES.ACTIVE
    ) {
      nextState.services = nextState.services.map((existing) => {
        if (existing.seriesId === record.seriesId && existing.statusCode === RECORD_STATUS_CODES.ACTIVE) {
          return {
            ...existing,
            statusCode: RECORD_STATUS_CODES.SUPERSEDED,
            supersededById: record.id,
          };
        }
        return existing;
      });
    }

    nextState[collectionName].push({ ...record });
  }

  nextState.auditLog.unshift({
    id: `audit-${Date.now()}-${stableHash(String(accepted.length + duplicates.length))}`,
    at: `${referenceDate}T12:00:00Z`,
    actorRole,
    actorLabel,
    action: 'ingestion_batch_processed',
    summary: `Accepted ${accepted.length}, skipped ${duplicates.length} duplicate(s), rejected ${rejectedRecords.length} invalid record(s).`,
  });

  return {
    nextState,
    report: {
      acceptedCount: accepted.length,
      acceptedIds: accepted.map((r) => r.id),
      duplicateCount: duplicates.length,
      duplicates,
      rejectedCount: rejectedRecords.length,
      rejectedRecords,
      revisionCandidateCount: revisionCandidates.length,
    },
  };
}

/**
 * Creates a sanitized public correction submission routed strictly to the correction queue
 * (`public_submission` layer). Never mutates official records.
 */
export function createCorrectionSubmission(input = {}, context = {}) {
  const { actorRole = 'public_viewer', referenceDate = CATALOG_REFERENCE_DATE } = context;
  assertPermission(actorRole, PERMISSIONS.SUBMIT_CORRECTION);

  const errors = [];
  const forbiddenHits = findForbiddenUploadOrSecretKeys(input);
  if (forbiddenHits.length > 0) {
    return {
      ok: false,
      errors: [`File uploads and credentials are forbidden in public submissions: ${forbiddenHits.join(', ')}`],
      submission: null,
      findings: [],
    };
  }

  if (!input.targetId || typeof input.targetId !== 'string') {
    errors.push('Select a target service or document record.');
  }
  if (!input.summary || typeof input.summary !== 'string' || input.summary.trim().length < 10) {
    errors.push('Provide a factual description (at least 10 characters) explaining the correction or conflict.');
  }
  if (input.citedOfficialUrl && !isOfficialGovUrl(input.citedOfficialUrl)) {
    errors.push('Cited official URL must be an HTTPS .gov.in or .nic.in address.');
  }

  if (errors.length > 0) {
    return { ok: false, errors, submission: null, findings: [] };
  }

  const redactedSummary = redactSensitiveText(input.summary, { max: 1200 });
  const redactedRef = redactSensitiveText(input.citedReferenceNumber || '', { max: 120 });
  const redactedSubmitter = redactSensitiveText(input.submittedByLabel || 'Anonymous Citizen Contributor', { max: 80 });
  const combinedFindings = [...redactedSummary.findings, ...redactedRef.findings, ...redactedSubmitter.findings];

  const timestamp = `${referenceDate}T${new Date().toISOString().slice(11, 19)}Z`;
  const submission = {
    id: `corr-${stableHash(`${input.targetId}:${redactedSummary.text}:${Date.now()}`)}`,
    dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
    targetEntityType: input.targetEntityType || ENTITY_TYPES.SERVICE,
    targetId: input.targetId,
    issueType: input.issueType || 'metadata_correction',
    summary: redactedSummary.text,
    citedOfficialUrl: input.citedOfficialUrl ? input.citedOfficialUrl.trim() : '',
    citedReferenceNumber: redactedRef.text,
    submittedByLabel: redactedSubmitter.text || 'Anonymous Citizen Contributor',
    submittedAt: timestamp,
    status: CORRECTION_STATUSES.PENDING_TRIAGE,
    piiRedacted: combinedFindings.length > 0,
    redactionFindings: combinedFindings,
    auditTrail: [
      {
        at: timestamp,
        action: 'submitted',
        actorRole,
        actorLabel: redactedSubmitter.text || 'Anonymous Citizen Contributor',
        note: 'Queued for editorial review. Official registry records are never modified directly by public submissions.',
      },
    ],
  };

  return {
    ok: true,
    errors: [],
    submission,
    findings: combinedFindings,
  };
}

/**
 * Transitions a correction queue item through editorial workflow states with RBAC enforcement.
 */
export function transitionCorrectionStatus(submission, nextStatus, context = {}) {
  const {
    actorRole,
    actorLabel = 'Editorial Reviewer',
    note = '',
    referenceDate = CATALOG_REFERENCE_DATE,
  } = context;

  const requiredPermissionMap = {
    [CORRECTION_STATUSES.UNDER_REVIEW]: PERMISSIONS.TRIAGE_CORRECTION,
    [CORRECTION_STATUSES.NEEDS_EVIDENCE]: PERMISSIONS.TRIAGE_CORRECTION,
    [CORRECTION_STATUSES.REJECTED]: PERMISSIONS.TRIAGE_CORRECTION,
    [CORRECTION_STATUSES.VERIFIED_FOR_DRAFT]: PERMISSIONS.VERIFY_CORRECTION,
    [CORRECTION_STATUSES.PUBLISHED_TO_OVERLAY]: PERMISSIONS.PUBLISH_OVERLAY,
  };

  const requiredPermission = requiredPermissionMap[nextStatus];
  if (!requiredPermission) {
    throw new Error(`Unsupported target correction status: ${String(nextStatus)}`);
  }

  assertPermission(actorRole, requiredPermission);

  const allowedNext = ALLOWED_CORRECTION_TRANSITIONS[submission.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new Error(`Invalid transition from "${submission.status}" to "${nextStatus}"`);
  }

  const redactedNote = redactSensitiveText(note, { max: 500 });
  const timestamp = `${referenceDate}T12:00:00Z`;

  return {
    ...submission,
    status: nextStatus,
    auditTrail: [
      ...(submission.auditTrail || []),
      {
        at: timestamp,
        action: `status_changed:${submission.status}->${nextStatus}`,
        actorRole,
        actorLabel,
        note: redactedNote.text || `Transitioned to ${nextStatus}`,
      },
    ],
  };
}
