/**
 * @file ingestion.js
 * @description Municipal portal extract adapters, date/linkage/publication-permission validation,
 * SHA-256 deduplication, immutable archival on version bump, conflict detection,
 * source-health checks, and editorial review state transitions (#5611).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_CATEGORIES,
  ENTITY_TYPES,
  HEALTH_STATES,
  LIFECYCLE_STATES,
  RETRIEVAL_STATUSES,
  REVIEW_DUE_SOON_DAYS,
  STALE_AFTER_DAYS,
  assertNoForbiddenOutOfScopeClaims,
  buildJurisdictionKey,
  checkJurisdictionBoundary,
  compareSemver,
  createProvenance,
  diffRecordVersions,
  enforcePublicationBoundary,
  evaluateEffectivePeriod,
  findRestrictedContentKeys,
  isDateOrderValid,
  isValidIsoDate,
  isValidIsoDateTime,
  isValidSemver,
  migrateRecordToCurrentVersion,
  parseTimestampMs,
  sealRecord,
} from './schemas.js';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  canTransitionReview,
  findForbiddenSensitiveKeys,
  isOfficialGovernmentUrl,
  redactSensitiveText,
  scanObjectForPiiText,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

const COLLECTION_BY_ENTITY = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.LOCATION]: 'locations',
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: 'effectivePeriods',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.STATUS]: 'statuses',
  [ENTITY_TYPES.PLAN_CASE]: 'planCases',
});

export function normalizePortalDate(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (isValidIsoDateTime(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) {
    const candidate = `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    return isValidIsoDate(candidate) ? candidate : '';
  }
  return '';
}

function parseOptionalCount(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isInteger(num) && num >= 0 ? num : Number.NaN;
}

export function computeRecordDedupeKey(record) {
  const series = record?.logicalSeriesId || record?.id || 'unknown';
  const version = record?.provenance?.documentVersion || '1.0.0';
  return `${record?.entityType || 'unknown'}::${series}::${version}`;
}

export function adaptNormalizedPlanRecord(raw) {
  const migrated = migrateRecordToCurrentVersion(raw);
  return sealRecord(enforcePublicationBoundary(migrated));
}

export function adaptMunicipalPortalExtract(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Municipal portal extract must be a non-null object.');
  }
  const publicationPermitted = raw.publicationPermitted !== false;
  const retrievalStatus = RETRIEVAL_STATUSES.includes(raw.retrievalStatus)
    ? raw.retrievalStatus
    : 'verified';
  const conditionsList = Array.isArray(raw.issuedConditions)
    ? raw.issuedConditions
    : typeof raw.issuedConditionsText === 'string' && raw.issuedConditionsText.trim()
      ? raw.issuedConditionsText
          .split(';')
          .map((item, idx) => ({
            clauseRef: `COND-${idx + 1}`,
            titleOnly: item.trim(),
            detail: publicationPermitted ? item.trim() : 'Restricted detail omitted per authority policy',
          }))
      : [];

  const draft = {
    id: raw.id || `doc-${raw.planCaseId || 'plan'}-${raw.approvalNumber || 'extract'}`,
    entityType: ENTITY_TYPES.DOCUMENT,
    schemaVersion: '1.0.0',
    logicalSeriesId: raw.logicalSeriesId || raw.id || raw.approvalNumber || '',
    dataLayer: DATA_LAYERS.OFFICIAL,
    planCaseId: raw.planCaseId || '',
    authorityId: raw.authorityId || '',
    locationId: raw.locationId || '',
    effectivePeriodId: raw.effectivePeriodId || '',
    documentCategory: Object.values(DOCUMENT_CATEGORIES).includes(raw.documentCategory)
      ? raw.documentCategory
      : DOCUMENT_CATEGORIES.INITIAL_PLAN_APPROVAL,
    title: typeof raw.title === 'string' ? raw.title.trim() : '',
    approvalNumber: typeof raw.approvalNumber === 'string' ? raw.approvalNumber.trim() : '',
    revisionSequence: typeof raw.revisionSequence === 'string' ? raw.revisionSequence.trim() : 'R0',
    publicationPermitted,
    publicationRestrictionNote:
      typeof raw.publicationRestrictionNote === 'string' ? raw.publicationRestrictionNote.trim() : '',
    sanctionedScaleSummary:
      typeof raw.sanctionedScaleSummary === 'string' ? raw.sanctionedScaleSummary.trim() : '',
    reportedFloorsCount: parseOptionalCount(raw.reportedFloorsCount),
    issuedConditions: conditionsList,
    inspectionSummary:
      typeof raw.inspectionSummary === 'string' ? raw.inspectionSummary.trim() : '',
    inspectionOutcome:
      typeof raw.inspectionOutcome === 'string' ? raw.inspectionOutcome.trim() : '',
    supersedesDocumentId: raw.supersedesDocumentId || null,
    supersededByDocumentId: raw.supersededByDocumentId || null,
    archivedHistory: [],
    provenance: createProvenance({
      sourceName: raw.sourceName || raw.authorityName || '',
      sourceUrl: raw.sourceUrl || '',
      referenceNumber: raw.referenceNumber || raw.approvalNumber || '',
      publishedAt: normalizePortalDate(raw.publishedAt),
      retrievedAt: normalizePortalDate(raw.retrievedAt),
      lastVerifiedDate: normalizePortalDate(raw.lastVerifiedDate),
      documentVersion: raw.documentVersion || '1.0.0',
      retrievalStatus,
      checksumUnavailableReason: raw.checksumUnavailableReason || '',
      availabilityNote: raw.availabilityNote || '',
      supersedesRecordId: raw.supersedesDocumentId || null,
      supersededBy: raw.supersededByDocumentId || null,
    }),
  };

  for (const key of Object.keys(raw)) {
    if (findRestrictedContentKeys({ [key]: raw[key] }).length > 0 && !publicationPermitted) {
      draft[key] = raw[key];
    }
  }

  return draft;
}

export function validateRecordLinkage(record, dataset = {}) {
  const errors = [];
  if (!record || !record.entityType) {
    return { valid: false, errors: ['Missing record or entityType.'] };
  }
  if (record.entityType === ENTITY_TYPES.AUTHORITY) {
    return { valid: true, errors };
  }

  const authoritiesById = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const locationsById = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const periodsById = new Map((dataset.effectivePeriods || []).map((p) => [p.id, p]));

  if (!record.authorityId || !authoritiesById.has(record.authorityId)) {
    errors.push(`Unlinked issuing authorityId "${record.authorityId || 'missing'}".`);
  } else {
    const authority = authoritiesById.get(record.authorityId);
    const location = record.locationId ? locationsById.get(record.locationId) : null;
    const targetForBoundary = location || record;
    const boundary = checkJurisdictionBoundary(targetForBoundary, authority);
    if (!boundary.valid) {
      errors.push(boundary.reason);
    }
  }

  if (
    (record.entityType === ENTITY_TYPES.DOCUMENT ||
      record.entityType === ENTITY_TYPES.STATUS ||
      record.entityType === ENTITY_TYPES.PLAN_CASE) &&
    record.locationId &&
    !locationsById.has(record.locationId)
  ) {
    errors.push(`Unknown locationId "${record.locationId}".`);
  }

  if (
    record.entityType === ENTITY_TYPES.DOCUMENT &&
    record.effectivePeriodId &&
    !periodsById.has(record.effectivePeriodId)
  ) {
    errors.push(`Unknown effectivePeriodId "${record.effectivePeriodId}".`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateIngestedRecord(record, dataset = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be a non-object value.'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Missing stable record id.');
  }
  if (!Object.values(ENTITY_TYPES).includes(record.entityType)) {
    errors.push(`Unsupported entityType "${record.entityType}".`);
  }

  const piiKeys = findForbiddenSensitiveKeys(record);
  if (piiKeys.length > 0) {
    errors.push(`Forbidden personal/PII keys detected: ${piiKeys.join(', ')}`);
  }

  const piiTextFindings = scanObjectForPiiText(record);
  if (piiTextFindings.length > 0) {
    errors.push(
      `Personal contact or identity pattern found at: ${piiTextFindings.map((f) => f.path).join(', ')}`,
    );
  }

  try {
    assertNoForbiddenOutOfScopeClaims(record);
  } catch (err) {
    errors.push(err.message);
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT && record.publicationPermitted === false) {
    const restrictedHits = findRestrictedContentKeys(record);
    if (restrictedHits.length > 0) {
      errors.push(
        `Publication-restricted document includes disallowed restricted payloads: ${restrictedHits.join(', ')}`,
      );
    }
  }

  const prov = record.provenance || {};
  if (!prov.sourceName) errors.push('Missing provenance.sourceName.');
  if (!isOfficialGovernmentUrl(prov.sourceUrl)) {
    errors.push(`Official HTTPS .gov.in or .nic.in sourceUrl required (got "${prov.sourceUrl || ''}").`);
  }
  if (!isValidSemver(prov.documentVersion)) {
    errors.push(`Invalid provenance.documentVersion "${prov.documentVersion || ''}".`);
  }
  if (!isValidIsoDate(prov.publishedAt)) {
    errors.push(`Invalid provenance.publishedAt "${prov.publishedAt || ''}".`);
  }
  if (!isValidIsoDateTime(prov.retrievedAt)) {
    errors.push(`Invalid provenance.retrievedAt "${prov.retrievedAt || ''}".`);
  }
  if (!isValidIsoDate(prov.lastVerifiedDate)) {
    errors.push(`Invalid provenance.lastVerifiedDate "${prov.lastVerifiedDate || ''}".`);
  }
  if (
    isValidIsoDate(prov.publishedAt) &&
    isValidIsoDateTime(prov.retrievedAt) &&
    !isDateOrderValid(prov.publishedAt, prov.retrievedAt)
  ) {
    errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
  }
  if (
    isValidIsoDate(prov.publishedAt) &&
    isValidIsoDate(prov.lastVerifiedDate) &&
    !isDateOrderValid(prov.publishedAt, prov.lastVerifiedDate)
  ) {
    errors.push('provenance.lastVerifiedDate cannot precede provenance.publishedAt.');
  }

  if (record.entityType === ENTITY_TYPES.EFFECTIVE_PERIOD) {
    if (!isValidIsoDate(record.effectiveFrom)) {
      errors.push(`Invalid effectiveFrom date "${record.effectiveFrom || ''}".`);
    }
    if (record.effectiveTo !== null && record.effectiveTo !== undefined && record.effectiveTo !== '') {
      if (!isValidIsoDate(record.effectiveTo)) {
        errors.push(`Invalid effectiveTo date "${record.effectiveTo}".`);
      } else if (isValidIsoDate(record.effectiveFrom) && !isDateOrderValid(record.effectiveFrom, record.effectiveTo)) {
        errors.push('effectiveTo cannot precede effectiveFrom.');
      }
    }
  }

  if (record.entityType === ENTITY_TYPES.AUTHORITY && !isOfficialGovernmentUrl(record.portalUrl)) {
    errors.push(`Authority portalUrl must be an official HTTPS .gov.in or .nic.in URL (got "${record.portalUrl || ''}").`);
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT && Number.isNaN(record.reportedFloorsCount)) {
    errors.push('reportedFloorsCount must be a non-negative integer when provided.');
  }

  const linkage = validateRecordLinkage(record, dataset);
  errors.push(...linkage.errors);

  return { valid: errors.length === 0, errors };
}

export function detectPlanDocumentConflicts(documents = []) {
  const activeByCase = new Map();
  const supersededIds = new Set(
    documents
      .map((d) => d.supersedesDocumentId)
      .filter(Boolean)
      .concat(documents.filter((d) => d.supersededByDocumentId).map((d) => d.id)),
  );

  for (const doc of documents) {
    if (doc.dataLayer !== DATA_LAYERS.OFFICIAL) continue;
    if (doc.provenance?.retrievalStatus !== 'verified') continue;
    if (supersededIds.has(doc.id)) continue;
    if (!doc.planCaseId) continue;

    if (!activeByCase.has(doc.planCaseId)) activeByCase.set(doc.planCaseId, []);
    activeByCase.get(doc.planCaseId).push(doc);
  }

  const conflictsByDocId = {};
  const conflictsByCaseId = {};

  for (const [planCaseId, docs] of activeByCase.entries()) {
    const planApprovals = docs.filter(
      (d) =>
        d.documentCategory === DOCUMENT_CATEGORIES.INITIAL_PLAN_APPROVAL ||
        d.documentCategory === DOCUMENT_CATEGORIES.REVISED_PLAN_APPROVAL,
    );
    const hasRevocation = docs.some(
      (d) => d.documentCategory === DOCUMENT_CATEGORIES.SUPERSESSION_OR_REVOCATION_NOTICE,
    );

    const floorSet = new Set(
      planApprovals
        .map((d) => d.reportedFloorsCount)
        .filter((v) => Number.isInteger(v)),
    );
    const summarySet = new Set(
      planApprovals
        .map((d) => String(d.sanctionedScaleSummary || '').trim())
        .filter(Boolean),
    );

    if (floorSet.size > 1 || summarySet.size > 1 || (planApprovals.length > 0 && hasRevocation)) {
      const involved = planApprovals.length > 1 || hasRevocation ? docs : planApprovals;
      const reason =
        planApprovals.length > 0 && hasRevocation
          ? 'Active approval notice coexists with an unlinked stay/revocation notice.'
          : 'Active municipal disclosures report conflicting sanctioned floor counts or scale without supersession linkage.';
      conflictsByCaseId[planCaseId] = {
        reason,
        documents: involved,
      };
      for (const doc of involved) {
        conflictsByDocId[doc.id] = {
          reason,
          peerIds: involved.filter((p) => p.id !== doc.id).map((p) => p.id),
        };
      }
    }
  }

  return { conflictsByDocId, conflictsByCaseId };
}

export function evaluateRecordHealth(
  record,
  {
    referenceDate = CATALOG_REFERENCE_DATE,
    conflictsByDocId = {},
    authoritiesById = new Map(),
  } = {},
) {
  const prov = record?.provenance || {};
  const missingReasons = [];

  if (!prov.sourceName) missingReasons.push('sourceName');
  if (!isOfficialGovernmentUrl(prov.sourceUrl)) missingReasons.push('official HTTPS sourceUrl');
  if (!isValidIsoDate(prov.publishedAt)) missingReasons.push('publishedAt');
  if (!isValidIsoDateTime(prov.retrievedAt)) missingReasons.push('retrievedAt');
  if (!isValidIsoDate(prov.lastVerifiedDate)) missingReasons.push('lastVerifiedDate');
  if (!isValidSemver(prov.documentVersion)) missingReasons.push('documentVersion');
  if (
    record?.entityType !== ENTITY_TYPES.AUTHORITY &&
    (!record?.authorityId || (authoritiesById.size > 0 && !authoritiesById.has(record.authorityId)))
  ) {
    missingReasons.push('linked authorityId');
  }

  if (missingReasons.length > 0 || prov.retrievalStatus === 'missing_provenance') {
    return {
      status: HEALTH_STATES.MISSING_PROVENANCE,
      reasons: missingReasons.map((f) => `Missing or invalid ${f}`),
      daysSinceVerified: null,
    };
  }

  if (conflictsByDocId[record.id]) {
    return {
      status: HEALTH_STATES.CONFLICTING,
      reasons: [conflictsByDocId[record.id].reason],
      daysSinceVerified: null,
    };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn') {
    return {
      status: HEALTH_STATES.UNAVAILABLE,
      reasons: [
        prov.availabilityNote ||
          prov.checksumUnavailableReason ||
          `Retrieval status is "${prov.retrievalStatus}".`,
      ],
      daysSinceVerified: null,
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const verMs = parseTimestampMs(prov.lastVerifiedDate);
  const ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);

  if (ageDays < 0) {
    return {
      status: HEALTH_STATES.REVIEW_DUE_SOON,
      reasons: [`Clock skew detected: lastVerifiedDate (${prov.lastVerifiedDate}) is after reference date.`],
      daysSinceVerified: ageDays,
    };
  }

  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: HEALTH_STATES.STALE,
      reasons: [`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day freshness threshold).`],
      daysSinceVerified: ageDays,
    };
  }

  if (ageDays > REVIEW_DUE_SOON_DAYS) {
    return {
      status: HEALTH_STATES.REVIEW_DUE_SOON,
      reasons: [`Last verified ${ageDays} days ago (within ${REVIEW_DUE_SOON_DAYS + 1}–${STALE_AFTER_DAYS}d review window).`],
      daysSinceVerified: ageDays,
    };
  }

  return {
    status: HEALTH_STATES.HEALTHY,
    reasons: [],
    daysSinceVerified: ageDays,
  };
}

export function runSourceHealthChecks(dataset, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const authoritiesById = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const documents = dataset.documents || [];
  const { conflictsByDocId, conflictsByCaseId } = detectPlanDocumentConflicts(documents);
  const healthById = {};
  const counts = {
    [HEALTH_STATES.HEALTHY]: 0,
    [HEALTH_STATES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATES.STALE]: 0,
    [HEALTH_STATES.CONFLICTING]: 0,
    [HEALTH_STATES.UNAVAILABLE]: 0,
    [HEALTH_STATES.MISSING_PROVENANCE]: 0,
  };

  for (const doc of documents) {
    const res = evaluateRecordHealth(doc, { referenceDate, conflictsByDocId, authoritiesById });
    healthById[doc.id] = res;
    counts[res.status] += 1;
  }

  const expiredPeriods = (dataset.effectivePeriods || [])
    .filter((p) => evaluateEffectivePeriod(p, referenceDate).isExpired)
    .map((p) => p.id);

  return {
    referenceDate,
    counts,
    healthById,
    conflictsByDocId,
    conflictsByCaseId,
    expiredPeriodIds: expiredPeriods,
  };
}

export function ingestPlanBatch(
  dataset,
  incomingRecords = [],
  { actorRole = ROLES.PUBLIC_VIEWER, sourceAdapter = 'normalized' } = {},
) {
  assertPermission(actorRole, PERMISSIONS.RUN_INGESTION_BATCH);

  const nextDataset = {
    ...dataset,
    authorities: [...(dataset.authorities || [])],
    locations: [...(dataset.locations || [])],
    effectivePeriods: [...(dataset.effectivePeriods || [])],
    documents: [...(dataset.documents || [])],
    statuses: [...(dataset.statuses || [])],
    planCases: [...(dataset.planCases || [])],
  };

  const report = {
    accepted: [],
    archivedUpdates: [],
    skippedDuplicates: [],
    quarantinedCollisions: [],
    rejectedRegressions: [],
    rejectedInvalid: [],
    reviewQueueAdditions: [],
  };

  for (const raw of incomingRecords) {
    let adapted;
    try {
      adapted =
        sourceAdapter === 'portal_extract'
          ? adaptMunicipalPortalExtract(raw)
          : adaptNormalizedPlanRecord(raw);
    } catch (err) {
      report.rejectedInvalid.push({ id: raw?.id || 'unknown', errors: [err.message] });
      continue;
    }

    const validation = validateIngestedRecord(adapted, nextDataset);
    if (!validation.valid) {
      report.rejectedInvalid.push({ id: adapted.id, errors: validation.errors });
      continue;
    }

    const sealed = sealRecord(enforcePublicationBoundary(adapted));
    if (sealed.entityType === ENTITY_TYPES.LOCATION && !sealed.jurisdictionKey) {
      sealed.jurisdictionKey = buildJurisdictionKey(sealed);
    }

    const collectionKey = COLLECTION_BY_ENTITY[sealed.entityType];
    const collection = nextDataset[collectionKey];
    const seriesId = sealed.logicalSeriesId || sealed.id;
    const incomingVer = sealed.provenance.documentVersion;
    const existingIndex = collection.findIndex(
      (item) => (item.logicalSeriesId || item.id) === seriesId || item.id === sealed.id,
    );

    if (existingIndex === -1) {
      collection.push(sealed);
      report.accepted.push(sealed);
      continue;
    }

    const existing = collection[existingIndex];
    const cmp = compareSemver(incomingVer, existing.provenance?.documentVersion || '1.0.0');

    if (cmp === 0) {
      if (
        existing.provenance?.checksum &&
        sealed.provenance?.checksum &&
        existing.provenance.checksum === sealed.provenance.checksum
      ) {
        report.skippedDuplicates.push({
          id: sealed.id,
          dedupeKey: computeRecordDedupeKey(sealed),
          reason: 'duplicate_identical_hash',
        });
      } else {
        const collisionItem = {
          id: `rev-collision-${seriesId}-${incomingVer}`,
          category: 'conflict',
          status: 'conflict_unresolved',
          planCaseId: sealed.planCaseId || '',
          authorityId: sealed.authorityId || '',
          summary: `Immutable version collision on "${seriesId}" v${incomingVer}: content digest changed without incrementing documentVersion.`,
          existingChecksum: existing.provenance?.checksum || null,
          incomingChecksum: sealed.provenance?.checksum || null,
          createdAt: new Date().toISOString(),
          auditTrail: [
            {
              timestamp: new Date().toISOString(),
              actorRole,
              fromStatus: null,
              toStatus: 'conflict_unresolved',
              reason: 'Quarantined immutable version collision during batch ingestion.',
            },
          ],
        };
        report.quarantinedCollisions.push({
          id: sealed.id,
          dedupeKey: computeRecordDedupeKey(sealed),
          reason: 'immutable_version_collision',
        });
        report.reviewQueueAdditions.push(collisionItem);
      }
      continue;
    }

    if (cmp === -1) {
      report.rejectedRegressions.push({
        id: sealed.id,
        incomingVersion: incomingVer,
        activeVersion: existing.provenance?.documentVersion,
        reason: 'version_regression',
      });
      continue;
    }

    const archivedSnapshot = {
      ...existing,
      archivedHistory: undefined,
      provenance: {
        ...existing.provenance,
        retrievalStatus: 'archived',
        supersededBy: `${sealed.id}@${incomingVer}`,
      },
    };
    const updatedRecord = {
      ...sealed,
      provenance: {
        ...sealed.provenance,
        previousChecksum: existing.provenance?.checksum || null,
        supersedesRecordId: existing.id,
      },
      archivedHistory: [...(existing.archivedHistory || []), archivedSnapshot],
    };
    collection[existingIndex] = updatedRecord;
    report.archivedUpdates.push({
      id: updatedRecord.id,
      fromVersion: existing.provenance?.documentVersion,
      toVersion: incomingVer,
      changes: diffRecordVersions(existing, updatedRecord),
    });
  }

  return { dataset: nextDataset, report };
}

export function createPublicSubmission(
  {
    planCaseId = '',
    authorityId = '',
    submissionType = 'notice_board_discrepancy',
    summary = '',
    referenceUrl = '',
    actorRole = ROLES.PUBLIC_VIEWER,
  },
  dataset = {},
) {
  assertPermission(actorRole, PERMISSIONS.SUBMIT_PUBLIC_NOTE);

  const rawPayload = { planCaseId, authorityId, submissionType, summary, referenceUrl };
  const forbiddenKeys = findForbiddenSensitiveKeys(rawPayload);
  if (forbiddenKeys.length > 0) {
    throw new Error(`Forbidden personal/PII field(s): ${forbiddenKeys.join(', ')}`);
  }
  assertNoForbiddenOutOfScopeClaims(rawPayload);

  if (!summary || typeof summary !== 'string' || !summary.trim()) {
    throw new Error('Public observation summary is required.');
  }

  if (
    authorityId &&
    Array.isArray(dataset.authorities) &&
    dataset.authorities.length > 0 &&
    !dataset.authorities.some((a) => a.id === authorityId)
  ) {
    throw new Error(`Unknown authorityId "${authorityId}" for public note linkage.`);
  }

  const redaction = redactSensitiveText(summary);
  const nowIso = new Date().toISOString();
  const submissionId = `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const initialStatus = redaction.hadSensitiveContent ? 'held_sensitive' : 'queued';

  const submission = {
    id: submissionId,
    dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
    verifiedOfficial: false,
    planCaseId: planCaseId || '',
    authorityId: authorityId || '',
    submissionType,
    summary: redaction.sanitizedText,
    referenceUrl: isOfficialGovernmentUrl(referenceUrl) ? referenceUrl.trim() : '',
    hadSensitiveContent: redaction.hadSensitiveContent,
    redactedCategories: redaction.matchedCategories,
    submittedAt: nowIso,
    status: initialStatus,
  };

  const reviewItem = {
    id: `rev-${submissionId}`,
    submissionId,
    category: redaction.hadSensitiveContent ? 'sensitive_redaction_hold' : 'public_submission',
    status: initialStatus,
    planCaseId: submission.planCaseId,
    authorityId: submission.authorityId,
    summary: submission.summary,
    redactionConfirmed: false,
    createdAt: nowIso,
    auditTrail: [
      {
        timestamp: nowIso,
        actorRole,
        fromStatus: null,
        toStatus: initialStatus,
        reason: redaction.hadSensitiveContent
          ? `Automatically held for redaction review (${redaction.matchedCategories.join(', ')}).`
          : 'Public submission queued for editorial verification.',
      },
    ],
  };

  return { submission, reviewItem };
}

export function transitionEditorialReviewItem({
  reviewItem,
  toStatus,
  actorRole = ROLES.PUBLIC_VIEWER,
  reason = '',
  redactionConfirmed = false,
  resolvedDocumentId = null,
}) {
  if (!reviewItem) throw new Error('Review item is required.');
  if (!canTransitionReview(actorRole, reviewItem.status, toStatus)) {
    throw new Error(
      `Role "${actorRole}" cannot transition review item from "${reviewItem.status}" to "${toStatus}".`,
    );
  }
  if (reviewItem.status === 'held_sensitive' && toStatus === 'verified_for_update') {
    if (!redactionConfirmed && !reviewItem.redactionConfirmed) {
      throw new Error('Sensitive records require explicit redaction confirmation before verification.');
    }
  }
  const nowIso = new Date().toISOString();
  return {
    ...reviewItem,
    status: toStatus,
    redactionConfirmed: Boolean(redactionConfirmed || reviewItem.redactionConfirmed),
    resolvedDocumentId: resolvedDocumentId || reviewItem.resolvedDocumentId || null,
    updatedAt: nowIso,
    auditTrail: [
      ...(reviewItem.auditTrail || []),
      {
        timestamp: nowIso,
        actorRole,
        fromStatus: reviewItem.status,
        toStatus,
        reason: reason || `Transitioned to ${toStatus}.`,
      },
    ],
  };
}

export function deriveCaseLifecycleState(caseDocuments = [], periods = [], healthSummary = {}) {
  const hasConflict = caseDocuments.some(
    (d) => healthSummary.healthById?.[d.id]?.status === HEALTH_STATES.CONFLICTING,
  );
  if (hasConflict) return LIFECYCLE_STATES.CONFLICTING_DISCLOSURES;

  const hasUnavailable = caseDocuments.some(
    (d) => healthSummary.healthById?.[d.id]?.status === HEALTH_STATES.UNAVAILABLE,
  );
  if (hasUnavailable) return LIFECYCLE_STATES.UNAVAILABLE_SOURCE;

  const hasRevocation = caseDocuments.some(
    (d) => d.documentCategory === DOCUMENT_CATEGORIES.SUPERSESSION_OR_REVOCATION_NOTICE,
  );
  if (hasRevocation) return LIFECYCLE_STATES.REVOKED_OR_STAYED;

  const hasStale = caseDocuments.some(
    (d) => healthSummary.healthById?.[d.id]?.status === HEALTH_STATES.STALE,
  );
  if (hasStale && periods.every((p) => p.evaluation?.isExpired)) {
    return LIFECYCLE_STATES.EXPIRED_UNRENEWED;
  }
  if (hasStale) return LIFECYCLE_STATES.STALE_VERIFICATION;

  if (caseDocuments.some((d) => d.documentCategory === DOCUMENT_CATEGORIES.RENEWAL_EXTENSION)) {
    return LIFECYCLE_STATES.RENEWED;
  }
  if (caseDocuments.some((d) => d.documentCategory === DOCUMENT_CATEGORIES.REVISED_PLAN_APPROVAL)) {
    return LIFECYCLE_STATES.REVISED_ACTIVE;
  }
  return LIFECYCLE_STATES.ACTIVE_SANCTIONED;
}
