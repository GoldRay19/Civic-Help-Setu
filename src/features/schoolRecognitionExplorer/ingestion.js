/**
 * @file ingestion.js
 * @description Source ingestion pipeline with schema validation, official URL
 * enforcement, privacy/PII guards, deduplication, stale-record detection,
 * missing-update flagging, conflict detection, and immutable source updates
 * for Issue #5620.
 */

import {
  AGING_AFTER_DAYS,
  CATALOG_REFERENCE_DATE,
  DATA_ORIGINS,
  DATA_STATES,
  EDITORIAL_STATES,
  EDITORIAL_TRIGGERS,
  SOURCE_LAYERS,
  STALE_AFTER_DAYS,
  compareVersions,
  computeDocumentFingerprint,
  daysBetweenDates,
  isEffectivePeriodLapsed,
  normalizeDateInput,
  periodsOverlap,
  validateDocumentRecord,
} from './schemas.js';
import {
  findForbiddenPersonalKeys,
  inspectLegalAmbiguity,
  inspectSensitiveContent,
  isOfficialSourceUrl,
  redactSensitiveText,
  scanObjectForPii,
} from './privacy.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

/**
 * Classifies freshness/data state conservatively.
 * Explicit states (conflicting, unavailable, withdrawn, incomplete, missing_update,
 * historical_superseded) always override date-age labels.
 */
export function evaluateRecordFreshness(record, {
  referenceDate = CATALOG_REFERENCE_DATE,
  agingAfterDays = AGING_AFTER_DAYS,
  staleAfterDays = STALE_AFTER_DAYS,
  existingDocuments = [],
} = {}) {
  if (!record || typeof record !== 'object') {
    return { state: DATA_STATES.INCOMPLETE, ageDays: null, reasons: ['Missing record payload.'] };
  }

  const reasons = [];

  if (record.explicitState === DATA_STATES.WITHDRAWN || record.retrievalState === 'withdrawn') {
    return {
      state: DATA_STATES.WITHDRAWN,
      ageDays: daysBetweenDates(record.reviewedAt || record.retrievedAt, referenceDate),
      reasons: [record.withdrawnReason || 'Official circular/order marked withdrawn.'],
    };
  }

  if (record.explicitState === DATA_STATES.UNAVAILABLE || record.retrievalState === 'unavailable' || record.retrievalState === 'missing_source') {
    return {
      state: DATA_STATES.UNAVAILABLE,
      ageDays: daysBetweenDates(record.reviewedAt || record.retrievedAt, referenceDate),
      reasons: ['Official source record is unavailable or unpublished. Values are not inferred.'],
    };
  }

  if (record.explicitState === DATA_STATES.CONFLICTING) {
    return {
      state: DATA_STATES.CONFLICTING,
      ageDays: daysBetweenDates(record.reviewedAt || record.retrievedAt, referenceDate),
      reasons: ['Conflicting official claims exist over an overlapping effective period.'],
    };
  }

  if (record.supersededById || record.isCurrent === false || record.explicitState === DATA_STATES.HISTORICAL_SUPERSEDED) {
    return {
      state: DATA_STATES.HISTORICAL_SUPERSEDED,
      ageDays: daysBetweenDates(record.reviewedAt || record.retrievedAt, referenceDate),
      reasons: ['Historical version preserved for lineage; superseded by a newer order.'],
    };
  }

  const hasSupersedingSibling = existingDocuments.some(
    (other) =>
      other.id !== record.id &&
      other.facilityId === record.facilityId &&
      other.lineageId === record.lineageId &&
      compareVersions(other.version, record.version) > 0 &&
      other.explicitState !== DATA_STATES.WITHDRAWN,
  );

  if (record.explicitState === DATA_STATES.MISSING_UPDATE || (isEffectivePeriodLapsed(record, referenceDate) && !hasSupersedingSibling)) {
    return {
      state: DATA_STATES.MISSING_UPDATE,
      ageDays: daysBetweenDates(record.effectiveTo || record.reviewedAt, referenceDate),
      reasons: [
        record.effectiveTo
          ? `Effective period ended on ${record.effectiveTo} with no superseding order linked. Do not infer status.`
          : 'Expected renewal/status update is missing. Do not infer status.',
      ],
    };
  }

  const missingMeta = [];
  if (!record.retrievedAt) missingMeta.push('retrievedAt');
  if (!record.reviewedAt) missingMeta.push('reviewedAt');
  if (!record.sourceUrl) missingMeta.push('sourceUrl');
  if (record.documentType === 'inspection_summary' && record.inspectionSummary) {
    if (!record.inspectionSummary.inspectionDate) missingMeta.push('inspectionDate');
    if (record.inspectionSummary.safetyChecksComplete === null || record.inspectionSummary.safetyChecksComplete === undefined) {
      missingMeta.push('safetyChecksComplete');
    }
  }
  if (record.explicitState === DATA_STATES.INCOMPLETE || missingMeta.length > 0) {
    return {
      state: DATA_STATES.INCOMPLETE,
      ageDays: daysBetweenDates(record.reviewedAt || record.retrievedAt, referenceDate),
      reasons: missingMeta.length > 0
        ? [`Missing required metadata fields: ${missingMeta.join(', ')}.`]
        : ['Source extract is missing key fields; kept null rather than estimated.'],
    };
  }

  const ageAnchor = record.reviewedAt || record.retrievedAt;
  const ageDays = daysBetweenDates(ageAnchor, referenceDate);

  if (ageDays === null || ageDays > staleAfterDays) {
    reasons.push(
      ageDays === null
        ? 'Unable to determine review age.'
        : `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day staleness threshold).`,
    );
    return { state: DATA_STATES.STALE, ageDays, reasons };
  }

  if (ageDays > agingAfterDays) {
    reasons.push(`Last verified ${ageDays} days ago (${agingAfterDays + 1}–${staleAfterDays}d aging window).`);
    return { state: DATA_STATES.AGING, ageDays, reasons };
  }

  reasons.push(`Verified ${Math.max(0, ageDays)} days ago (within ${agingAfterDays}-day current window).`);
  return { state: DATA_STATES.VERIFIED_CURRENT, ageDays: Math.max(0, ageDays), reasons };
}

/**
 * Normalizes dates and sanitizes plain-text fields without guessing missing values.
 */
export function normalizeIngestedDocument(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const normalized = {
    ...raw,
    id: sanitizePlainText(String(raw.id || ''), { max: 120, multiline: false }),
    lineageId: sanitizePlainText(String(raw.lineageId || ''), { max: 120, multiline: false }),
    version: sanitizePlainText(String(raw.version || ''), { max: 32, multiline: false }),
    orderNumber: sanitizePlainText(String(raw.orderNumber || ''), { max: 80, multiline: false }),
    title: redactSensitiveText(raw.title || '', { max: 240 }),
    summary: redactSensitiveText(raw.summary || '', { max: 1000 }),
    withdrawnReason: raw.withdrawnReason ? redactSensitiveText(raw.withdrawnReason, { max: 500 }) : null,
    publishedAt: raw.publishedAt ? normalizeDateInput(String(raw.publishedAt)) : null,
    effectiveFrom: raw.effectiveFrom ? normalizeDateInput(String(raw.effectiveFrom)) : null,
    effectiveTo: raw.effectiveTo ? normalizeDateInput(String(raw.effectiveTo)) : null,
    retrievedAt: raw.retrievedAt ? normalizeDateInput(String(raw.retrievedAt)) : null,
    reviewedAt: raw.reviewedAt ? normalizeDateInput(String(raw.reviewedAt)) : null,
    sourceUrl: sanitizePlainText(String(raw.sourceUrl || ''), { max: 512, multiline: false }),
    retrievalState: raw.retrievalState || (raw.sourceUrl ? 'retrieved' : 'missing_source'),
    sourceLayer: SOURCE_LAYERS.AUTHORITY_OFFICIAL,
    dataOrigin: raw.dataOrigin || DATA_ORIGINS.LOCAL_INGESTED_PREVIEW,
    programmeScope: Array.isArray(raw.programmeScope)
      ? raw.programmeScope.map((item) => redactSensitiveText(item, { max: 120 })).filter(Boolean)
      : [],
    conditions: Array.isArray(raw.conditions)
      ? raw.conditions.map((item) => redactSensitiveText(item, { max: 300 })).filter(Boolean)
      : raw.conditions === null
        ? null
        : [],
    rulesReferenced: Array.isArray(raw.rulesReferenced)
      ? raw.rulesReferenced.map((item) => redactSensitiveText(item, { max: 200 })).filter(Boolean)
      : [],
    inspectionSummary:
      raw.inspectionSummary && typeof raw.inspectionSummary === 'object'
        ? {
            inspectionDate: raw.inspectionSummary.inspectionDate
              ? normalizeDateInput(String(raw.inspectionSummary.inspectionDate)) || null
              : null,
            safetyChecksComplete:
              typeof raw.inspectionSummary.safetyChecksComplete === 'boolean'
                ? raw.inspectionSummary.safetyChecksComplete
                : null,
            buildingCertificateStatus: raw.inspectionSummary.buildingCertificateStatus
              ? redactSensitiveText(raw.inspectionSummary.buildingCertificateStatus, { max: 200 })
              : null,
            openActionItemsCount:
              typeof raw.inspectionSummary.openActionItemsCount === 'number' &&
              Number.isFinite(raw.inspectionSummary.openActionItemsCount) &&
              raw.inspectionSummary.openActionItemsCount >= 0
                ? Math.floor(raw.inspectionSummary.openActionItemsCount)
                : null,
            summary: raw.inspectionSummary.summary
              ? redactSensitiveText(raw.inspectionSummary.summary, { max: 600 })
              : '',
          }
        : null,
  };

  normalized.contentHash = computeDocumentFingerprint(normalized);
  return normalized;
}

/**
 * Finds exact duplicate or version lineage conflict against existing documents.
 */
export function detectDuplicateDocument(candidate, existingDocuments = []) {
  const exactHashMatch = existingDocuments.find(
    (doc) => doc.contentHash === candidate.contentHash,
  );
  if (exactHashMatch) {
    return {
      isDuplicate: true,
      matchType: 'content_hash',
      matchedId: exactHashMatch.id,
      matchedVersion: exactHashMatch.version,
    };
  }

  const sameIdMatch = existingDocuments.find((doc) => doc.id === candidate.id);
  if (sameIdMatch) {
    return {
      isDuplicate: true,
      matchType: 'document_id',
      matchedId: sameIdMatch.id,
      matchedVersion: sameIdMatch.version,
    };
  }

  const sameLineageVersion = existingDocuments.find(
    (doc) =>
      doc.lineageId === candidate.lineageId &&
      compareVersions(doc.version, candidate.version) === 0,
  );
  if (sameLineageVersion) {
    return {
      isDuplicate: true,
      matchType: 'lineage_version',
      matchedId: sameLineageVersion.id,
      matchedVersion: sameLineageVersion.version,
    };
  }

  return {
    isDuplicate: false,
    matchType: null,
    matchedId: null,
    matchedVersion: null,
  };
}

/**
 * Detects overlapping effective periods for the same facility and document class
 * where official status codes disagree (ignoring withdrawn or superseded versions
 * replaced explicitly by the candidate).
 */
export function detectDocumentConflicts(candidate, existingDocuments = []) {
  const conflicts = [];
  for (const doc of existingDocuments) {
    if (doc.id === candidate.id) continue;
    if (doc.facilityId !== candidate.facilityId) continue;
    if (doc.documentType !== candidate.documentType) continue;
    if (doc.explicitState === DATA_STATES.WITHDRAWN || doc.retrievalState === 'withdrawn') continue;
    if (doc.explicitState === DATA_STATES.HISTORICAL_SUPERSEDED || doc.isCurrent === false) continue;
    // Direct supersession within the same lineage is a version progression, not a conflict.
    if (
      candidate.supersedesId === doc.id ||
      candidate.previousVersionId === doc.id ||
      (candidate.lineageId === doc.lineageId && compareVersions(candidate.version, doc.version) > 0)
    ) {
      continue;
    }
    if (periodsOverlap(candidate, doc) && candidate.statusCode !== doc.statusCode) {
      conflicts.push({
        conflictingDocumentId: doc.id,
        conflictingAuthorityId: doc.authorityId,
        conflictingStatusCode: doc.statusCode,
        candidateStatusCode: candidate.statusCode,
        overlapFrom: candidate.effectiveFrom > doc.effectiveFrom ? candidate.effectiveFrom : doc.effectiveFrom,
        overlapTo:
          candidate.effectiveTo && doc.effectiveTo
            ? candidate.effectiveTo < doc.effectiveTo
              ? candidate.effectiveTo
              : doc.effectiveTo
            : candidate.effectiveTo || doc.effectiveTo || null,
      });
    }
  }
  return conflicts;
}

/**
 * Dry-run ingestion evaluation for a single raw source document payload.
 */
export function evaluateDocumentIngestion(rawRecord, context = {}) {
  const {
    existingDocuments = [],
    facilities = [],
    authorities = [],
    jurisdictions = [],
    referenceDate = CATALOG_REFERENCE_DATE,
    requireOfficialDomain = true,
  } = context;

  const errors = [];
  const warnings = [];
  const editorialTriggers = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return {
      accepted: false,
      action: 'reject',
      errors: ['Payload must be a JSON object.'],
      warnings: [],
      duplicate: { isDuplicate: false },
      conflicts: [],
      freshness: null,
      editorialTriggers: [],
      normalizedRecord: null,
    };
  }

  // 1. Privacy gate: block forbidden personal keys immediately.
  const forbiddenKeys = findForbiddenPersonalKeys(rawRecord);
  if (forbiddenKeys.length > 0) {
    errors.push(`Blocked forbidden personal-data keys: ${forbiddenKeys.join(', ')}.`);
    editorialTriggers.push({
      trigger: EDITORIAL_TRIGGERS.SENSITIVE_CONTENT,
      reason: `Payload included forbidden personal-data keys: ${forbiddenKeys.join(', ')}.`,
    });
  }

  const piiPaths = scanObjectForPii(rawRecord);
  if (piiPaths.length > 0) {
    warnings.push(`Sensitive patterns detected and redacted in fields: ${piiPaths.join(', ')}.`);
    editorialTriggers.push({
      trigger: EDITORIAL_TRIGGERS.SENSITIVE_CONTENT,
      reason: `Potential personal identifiers redacted in: ${piiPaths.join(', ')}.`,
    });
  }

  // 2. Reject invalid date syntax before normalization discards it.
  for (const field of ['publishedAt', 'effectiveFrom', 'effectiveTo', 'retrievedAt', 'reviewedAt']) {
    if (rawRecord[field] !== undefined && rawRecord[field] !== null && rawRecord[field] !== '') {
      if (!normalizeDateInput(String(rawRecord[field]))) {
        errors.push(`Invalid date format for ${field}: "${rawRecord[field]}".`);
      }
    }
  }

  const normalized = normalizeIngestedDocument(rawRecord);
  const schemaCheck = validateDocumentRecord(normalized);
  errors.push(...schemaCheck.errors);
  warnings.push(...schemaCheck.warnings);

  // 3. Official domain enforcement.
  if (
    requireOfficialDomain &&
    normalized.retrievalState !== 'unavailable' &&
    normalized.retrievalState !== 'missing_source' &&
    normalized.sourceUrl &&
    !isOfficialSourceUrl(normalized.sourceUrl)
  ) {
    errors.push('sourceUrl must use https:// on an official domain (.gov.in, .nic.in, .ac.in, .edu.in).');
  }

  // 4. Referential integrity checks (when reference arrays supplied).
  if (facilities.length > 0 && !facilities.some((f) => f.id === normalized.facilityId)) {
    errors.push(`Unknown facilityId "${normalized.facilityId}".`);
  }
  if (authorities.length > 0 && !authorities.some((a) => a.id === normalized.authorityId)) {
    errors.push(`Unknown authorityId "${normalized.authorityId}".`);
  }
  if (jurisdictions.length > 0 && !jurisdictions.some((j) => j.id === normalized.jurisdictionId)) {
    errors.push(`Unknown jurisdictionId "${normalized.jurisdictionId}".`);
  }

  // 5. Legal ambiguity scan.
  const combinedText = `${rawRecord.title || ''} ${rawRecord.summary || ''} ${(rawRecord.conditions || []).join(' ')}`;
  const legalScan = inspectLegalAmbiguity(combinedText);
  if (legalScan.hasLegalAmbiguity) {
    warnings.push(`Legal ambiguity flagged for human editorial review: ${legalScan.reasons.join('; ')}.`);
    editorialTriggers.push({
      trigger: EDITORIAL_TRIGGERS.LEGAL_AMBIGUITY,
      reason: legalScan.reasons.join('; '),
    });
  }

  const sensitiveScan = inspectSensitiveContent(combinedText);
  if (sensitiveScan.hasSensitiveContent && !editorialTriggers.some((t) => t.trigger === EDITORIAL_TRIGGERS.SENSITIVE_CONTENT)) {
    editorialTriggers.push({
      trigger: EDITORIAL_TRIGGERS.SENSITIVE_CONTENT,
      reason: sensitiveScan.reasons.join('; ') || 'Sensitive tokens were redacted.',
    });
  }

  // 6. Deduplication.
  const duplicate = detectDuplicateDocument(normalized, existingDocuments);
  if (duplicate.isDuplicate) {
    warnings.push(
      `Duplicate detected via ${duplicate.matchType} matching existing record "${duplicate.matchedId}" (v${duplicate.matchedVersion}).`,
    );
  }

  // 7. Conflicts, staleness & missing updates.
  const conflicts = detectDocumentConflicts(normalized, existingDocuments);
  if (conflicts.length > 0) {
    normalized.explicitState = DATA_STATES.CONFLICTING;
    warnings.push(
      `Conflict detected with ${conflicts.map((c) => c.conflictingDocumentId).join(', ')}. Both claims will remain visible pending human review.`,
    );
    editorialTriggers.push({
      trigger: EDITORIAL_TRIGGERS.CONFLICT,
      reason: `Overlapping effective period disagrees with ${conflicts.map((c) => `${c.conflictingDocumentId} (${c.conflictingStatusCode})`).join(', ')}.`,
    });
  }

  const freshness = evaluateRecordFreshness(normalized, {
    referenceDate,
    existingDocuments,
  });

  if (freshness.state === DATA_STATES.STALE) {
    warnings.push(...freshness.reasons);
    editorialTriggers.push({
      trigger: EDITORIAL_TRIGGERS.STALE_RECORD,
      reason: freshness.reasons.join(' '),
    });
  } else if (freshness.state === DATA_STATES.MISSING_UPDATE) {
    warnings.push(...freshness.reasons);
    editorialTriggers.push({
      trigger: EDITORIAL_TRIGGERS.MISSING_UPDATE,
      reason: freshness.reasons.join(' '),
    });
  }

  if (!normalized.explicitState || normalized.explicitState === DATA_STATES.VERIFIED_CURRENT) {
    normalized.explicitState = freshness.state;
  }

  let action = 'insert';
  if (errors.length > 0) {
    action = 'reject';
  } else if (duplicate.isDuplicate) {
    action = 'skip_duplicate';
  } else if (conflicts.length > 0) {
    action = 'insert_flagged_conflict';
  } else if (
    normalized.supersedesId ||
    existingDocuments.some((d) => d.lineageId === normalized.lineageId && compareVersions(normalized.version, d.version) > 0)
  ) {
    action = 'insert_new_version';
  }

  return {
    accepted: errors.length === 0 && !duplicate.isDuplicate,
    action,
    errors,
    warnings,
    duplicate,
    conflicts,
    freshness,
    editorialTriggers,
    normalizedRecord: errors.length === 0 ? normalized : null,
  };
}

/**
 * Applies an evaluated ingestion result immutably to existing documents, statuses,
 * editorial queue additions, and append-only ingestion log.
 * Never mutates input arrays or deletes prior versions.
 */
export function applyDocumentIngestion(state, rawRecord, context = {}) {
  const evaluation = evaluateDocumentIngestion(rawRecord, {
    ...context,
    existingDocuments: state.documents,
  });

  const timestamp = context.appliedAt || new Date().toISOString();

  if (!evaluation.accepted || !evaluation.normalizedRecord) {
    const rejectedLog = {
      id: `ing-${Date.now()}-${state.ingestionLog.length + 1}`,
      timestamp,
      action: evaluation.action,
      documentId: rawRecord?.id || null,
      summary:
        evaluation.action === 'skip_duplicate'
          ? `Skipped duplicate (${evaluation.duplicate.matchType}): ${evaluation.duplicate.matchedId}`
          : `Rejected: ${evaluation.errors[0] || 'Validation failed'}`,
    };
    return {
      evaluation,
      nextState: {
        ...state,
        ingestionLog: [rejectedLog, ...state.ingestionLog],
      },
    };
  }

  const incoming = {
    ...evaluation.normalizedRecord,
    isCurrent: true,
    supersededById: null,
  };

  // Mark explicitly superseded lineage orders as historical (preserve them immutably).
  const updatedDocuments = state.documents.map((doc) => {
    const explicitlySuperseded =
      incoming.supersedesId === doc.id || incoming.previousVersionId === doc.id;
    const sameLineageOlder =
      evaluation.conflicts.length === 0 &&
      doc.lineageId === incoming.lineageId &&
      compareVersions(incoming.version, doc.version) > 0 &&
      doc.explicitState !== DATA_STATES.WITHDRAWN;

    if (explicitlySuperseded || sameLineageOlder) {
      return {
        ...doc,
        isCurrent: false,
        supersededById: incoming.id,
        explicitState: DATA_STATES.HISTORICAL_SUPERSEDED,
      };
    }

    if (evaluation.conflicts.some((c) => c.conflictingDocumentId === doc.id)) {
      return {
        ...doc,
        explicitState: DATA_STATES.CONFLICTING,
      };
    }

    return doc;
  });

  const nextDocuments = [...updatedDocuments, incoming];

  const newStatus = {
    id: `st-${incoming.id}`,
    facilityId: incoming.facilityId,
    authorityId: incoming.authorityId,
    jurisdictionId: incoming.jurisdictionId,
    documentId: incoming.id,
    statusCode: incoming.statusCode,
    explicitState: incoming.explicitState,
    isCurrent: true,
    effectiveFrom: incoming.effectiveFrom,
    effectiveTo: incoming.effectiveTo,
    sourceUrl: incoming.sourceUrl,
    retrievedAt: incoming.retrievedAt,
    reviewedAt: incoming.reviewedAt,
    explanation:
      evaluation.conflicts.length > 0
        ? 'Locally ingested preview record conflicts with an existing official order; human editorial review required.'
        : `Locally ingested preview update (v${incoming.version}) linked to ${incoming.orderNumber || incoming.id}.`,
  };

  const nextStatuses = [
    ...state.statuses.map((st) =>
      updatedDocuments.some((d) => d.id === st.documentId && d.supersededById === incoming.id)
        ? { ...st, isCurrent: false, explicitState: DATA_STATES.HISTORICAL_SUPERSEDED }
        : evaluation.conflicts.some((c) => c.conflictingDocumentId === st.documentId)
          ? { ...st, explicitState: DATA_STATES.CONFLICTING }
          : st,
    ),
    newStatus,
  ];

  const newQueueItems = evaluation.editorialTriggers.map((trig, index) => ({
    id: `edr-ing-${incoming.id}-${index + 1}`,
    trigger: trig.trigger,
    targetEntityType: 'document',
    targetId: incoming.id,
    facilityId: incoming.facilityId,
    jurisdictionId: incoming.jurisdictionId,
    authorityId: incoming.authorityId,
    title: `${incoming.title} (${trig.trigger})`,
    reason: trig.reason,
    status: EDITORIAL_STATES.PENDING_REVIEW,
    createdAt: timestamp,
    reviewedBy: null,
    reviewedAt: null,
    rationale: '',
  }));

  const logEntry = {
    id: `ing-${Date.now()}-${state.ingestionLog.length + 1}`,
    timestamp,
    action: evaluation.action,
    documentId: incoming.id,
    summary: `Applied ${evaluation.action} for ${incoming.id} (v${incoming.version}, state: ${incoming.explicitState}).`,
  };

  return {
    evaluation,
    nextState: {
      ...state,
      documents: nextDocuments,
      statuses: nextStatuses,
      editorialQueue: [...newQueueItems, ...state.editorialQueue],
      ingestionLog: [logEntry, ...state.ingestionLog],
    },
  };
}
