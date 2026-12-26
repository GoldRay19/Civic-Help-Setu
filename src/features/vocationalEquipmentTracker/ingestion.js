/**
 * @file ingestion.js
 * @description Validated ingestion pipeline, deduplication with historical version
 * preservation, source-health classification, and cross-source conflict detection
 * for the Vocational Training Equipment Procurement and Commissioning Tracker (#5644).
 */

import {
  CURRENT_SCHEMA_VERSION,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_REQUIRED_FIELDS,
  ENTITY_TYPES,
  OPERATIONAL_STATUSES,
  PROCUREMENT_STATUSES,
  PROVENANCE_REQUIRED_FIELDS,
  SUPPORTED_LEGACY_VERSIONS,
  findForbiddenLearnerPiiKeys,
  findOutOfScopeKeys,
  isOfficialGovernmentUrl,
  isValidIsoDate,
  isValidSemver,
  migrateRecordToCurrentVersion,
} from './schemas.js';

export const REVIEW_WARNING_DAYS = 120;
export const STALE_DAYS = 180;

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Computes a deterministic deduplication key for a logical record revision.
 */
export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  const series = record.logicalSeriesId || record.id || '';
  const version = record.provenance?.documentVersion || record.recordRevision || record.schemaVersion || '';
  return `${record.entityType || 'unknown'}::${record.id || ''}::${series}::${version}`;
}

/**
 * Computes a deterministic content fingerprint excluding volatile timestamps
 * so exact duplicates are skipped while substantive changes create new revisions.
 */
export function computeContentFingerprint(record) {
  if (!record || typeof record !== 'object') return '';
  const copy = { ...record };
  if (copy.provenance && typeof copy.provenance === 'object') {
    copy.provenance = {
      sourceName: copy.provenance.sourceName || '',
      sourceUrl: copy.provenance.sourceUrl || '',
      publishedAt: copy.provenance.publishedAt || '',
      documentVersion: copy.provenance.documentVersion || '',
    };
  }
  delete copy.migratedFromVersion;
  return stableStringify(copy);
}

/**
 * Validates a single record against the versioned schema, provenance rules,
 * official government URL policy, learner PII boundary, and out-of-scope boundary.
 */
export function validateRecord(rawRecord) {
  const errors = [];
  const warnings = [];

  if (!rawRecord || typeof rawRecord !== 'object' || Array.isArray(rawRecord)) {
    return { valid: false, errors: ['Record must be a plain object.'], warnings, record: null };
  }

  let record = rawRecord;
  if (SUPPORTED_LEGACY_VERSIONS.includes(rawRecord.schemaVersion)) {
    try {
      record = migrateRecordToCurrentVersion(rawRecord);
      warnings.push(`Migrated record from schemaVersion ${rawRecord.schemaVersion} to ${CURRENT_SCHEMA_VERSION}.`);
    } catch (err) {
      return { valid: false, errors: [err.message], warnings, record: null };
    }
  }

  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Invalid entityType "${String(record.entityType)}". Expected one of: ${ENTITY_TYPES.join(', ')}.`);
    return { valid: false, errors, warnings, record };
  }

  if (record.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion "${String(record.schemaVersion)}". Expected "${CURRENT_SCHEMA_VERSION}".`);
  }

  if (!DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer "${String(record.dataLayer)}". Expected one of: ${DATA_LAYERS.join(', ')}.`);
  }

  const outOfScopeKeys = findOutOfScopeKeys(record);
  if (outOfScopeKeys.length > 0) {
    errors.push(`Out-of-scope certification/accreditation/transaction keys rejected: ${outOfScopeKeys.join(', ')}.`);
  }

  const learnerPiiKeys = findForbiddenLearnerPiiKeys(record);
  if (learnerPiiKeys.length > 0) {
    errors.push(`Forbidden learner personal data keys rejected: ${learnerPiiKeys.join(', ')}.`);
  }

  const requiredFields = ENTITY_REQUIRED_FIELDS[record.entityType] || [];
  for (const field of requiredFields) {
    const val = record[field];
    if (val === undefined || val === null || val === '') {
      errors.push(`Missing required field "${field}" for entity "${record.entityType}".`);
    }
  }

  // Provenance validation
  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing provenance object.');
  } else {
    for (const pf of PROVENANCE_REQUIRED_FIELDS) {
      if (!prov[pf] || typeof prov[pf] !== 'string' || !prov[pf].trim()) {
        errors.push(`Missing required provenance field "provenance.${pf}".`);
      }
    }

    if (prov.publishedAt && !isValidIsoDate(prov.publishedAt)) {
      errors.push(`Invalid ISO date in "provenance.publishedAt": "${prov.publishedAt}".`);
    }
    if (prov.retrievedAt && !isValidIsoDate(prov.retrievedAt)) {
      errors.push(`Invalid ISO timestamp in "provenance.retrievedAt": "${prov.retrievedAt}".`);
    }
    if (prov.reviewedAt && !isValidIsoDate(prov.reviewedAt)) {
      errors.push(`Invalid ISO date in "provenance.reviewedAt": "${prov.reviewedAt}".`);
    }
    if (prov.documentVersion && !isValidSemver(prov.documentVersion)) {
      errors.push(`Invalid semantic version in "provenance.documentVersion": "${prov.documentVersion}".`);
    }

    if (
      prov.publishedAt &&
      prov.retrievedAt &&
      isValidIsoDate(prov.publishedAt) &&
      isValidIsoDate(prov.retrievedAt)
    ) {
      const pubTime = new Date(prov.publishedAt).getTime();
      const retTime = new Date(prov.retrievedAt).getTime();
      if (retTime < pubTime) {
        errors.push('Timestamp ordering error: provenance.retrievedAt cannot precede provenance.publishedAt.');
      }
    }

    if (record.dataLayer === 'official' && prov.sourceUrl && !isOfficialGovernmentUrl(prov.sourceUrl)) {
      errors.push(
        `Official record provenance.sourceUrl must use HTTPS on a .gov.in or .nic.in domain (got "${prov.sourceUrl}").`
      );
    }
  }

  // Entity-specific rules
  if (record.entityType === 'authority' && record.dataLayer === 'official') {
    if (record.portalUrl && !isOfficialGovernmentUrl(record.portalUrl)) {
      errors.push(`Authority portalUrl must use HTTPS on a .gov.in or .nic.in domain (got "${record.portalUrl}").`);
    }
  }

  if (record.entityType === 'location') {
    if (record.facilityScope !== 'public_training_lab') {
      errors.push('Location facilityScope must be "public_training_lab". Private/learner records are out of scope.');
    }
    if (typeof record.workstationCapacity !== 'number' || record.workstationCapacity < 0) {
      errors.push('Location workstationCapacity must be a non-negative number.');
    }
  }

  if (record.entityType === 'project') {
    if (!PROCUREMENT_STATUSES.includes(record.procurementStatus)) {
      errors.push(`Invalid procurementStatus "${String(record.procurementStatus)}".`);
    }
    if (!OPERATIONAL_STATUSES.includes(record.operationalStatus)) {
      errors.push(`Invalid operationalStatus "${String(record.operationalStatus)}".`);
    }
    if (typeof record.sanctionedQuantity !== 'number' || record.sanctionedQuantity < 0) {
      errors.push('Project sanctionedQuantity must be a non-negative number.');
    }
    if (typeof record.awardValueInr !== 'number' || record.awardValueInr < 0) {
      errors.push('Project awardValueInr must be a non-negative number.');
    }
  }

  if (record.entityType === 'document') {
    if (!DOCUMENT_TYPES.includes(record.documentType)) {
      errors.push(`Invalid documentType "${String(record.documentType)}".`);
    }
    if (!['available', 'unavailable', 'withdrawn'].includes(record.sourceAvailability)) {
      errors.push(`Invalid sourceAvailability "${String(record.sourceAvailability)}".`);
    }
  }

  if (record.entityType === 'status') {
    if (!PROCUREMENT_STATUSES.includes(record.procurementStatus)) {
      errors.push(`Invalid status.procurementStatus "${String(record.procurementStatus)}".`);
    }
    if (!OPERATIONAL_STATUSES.includes(record.operationalStatus)) {
      errors.push(`Invalid status.operationalStatus "${String(record.operationalStatus)}".`);
    }
    if (record.dataLayer === 'public_submission' && record.isOfficialFinding === true) {
      errors.push('Public submissions cannot be marked as official findings.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    record,
  };
}

/**
 * Days elapsed between two ISO dates (never returns NaN).
 */
export function daysSince(dateStr, referenceDate = new Date().toISOString().slice(0, 10)) {
  if (!isValidIsoDate(dateStr) || !isValidIsoDate(referenceDate)) return null;
  const start = new Date(dateStr).getTime();
  const end = new Date(referenceDate).getTime();
  return Math.floor((end - start) / (1000 * 60 * 60 * 24));
}

/**
 * Detects cross-source conflicts among official documents linked to the same
 * project / logical series. Checks disagreements in:
 *   - claimedOperationalStatus
 *   - claimedCommissionedQuantity
 *   - claimedAwardValueInr
 *   - claimedVendorName
 */
export function detectCrossSourceConflicts(documents = []) {
  const byProject = new Map();
  for (const doc of documents) {
    if (!doc || doc.dataLayer !== 'official') continue;
    const key = doc.projectId || doc.logicalSeriesId;
    if (!key) continue;
    if (!byProject.has(key)) byProject.set(key, []);
    byProject.get(key).push(doc);
  }

  const conflicts = [];
  for (const [projectId, docs] of byProject.entries()) {
    // Only compare documents representing commissioning or current lab-readiness claims
    // (avoid false conflicts between an earlier installation certificate and a later commissioning record).
    const readinessDocs = docs.filter(
      (d) => d.documentType === 'commissioning_record' || d.documentType === 'lab_availability_notice'
    );

    const opStatuses = new Set(
      readinessDocs.map((d) => d.claimedOperationalStatus).filter((v) => v !== null && v !== undefined && v !== '')
    );
    if (opStatuses.size > 1) {
      conflicts.push({
        projectId,
        field: 'operationalStatus',
        severity: 'high',
        values: [...opStatuses],
        documentIds: readinessDocs
          .filter((d) => d.claimedOperationalStatus)
          .map((d) => d.id),
        description: `Commissioning / lab availability documents disagree on operational status: ${[...opStatuses].join(' vs ')}.`,
      });
    }

    const commQuantities = new Set(
      readinessDocs
        .map((d) => d.claimedCommissionedQuantity)
        .filter((v) => typeof v === 'number')
    );
    if (commQuantities.size > 1) {
      conflicts.push({
        projectId,
        field: 'commissionedQuantity',
        severity: 'high',
        values: [...commQuantities],
        documentIds: readinessDocs
          .filter((d) => typeof d.claimedCommissionedQuantity === 'number')
          .map((d) => d.id),
        description: `Active commissioning / lab notices disagree on commissioned equipment count: ${[...commQuantities].join(' vs ')}.`,
      });
    }

    const awardValues = new Set(
      docs
        .map((d) => d.claimedAwardValueInr)
        .filter((v) => typeof v === 'number')
    );
    if (awardValues.size > 1) {
      conflicts.push({
        projectId,
        field: 'awardValueInr',
        severity: 'medium',
        values: [...awardValues],
        documentIds: docs.filter((d) => typeof d.claimedAwardValueInr === 'number').map((d) => d.id),
        description: `Official documents list different award values (INR): ${[...awardValues].join(' vs ')}.`,
      });
    }

    const vendorNames = new Set(
      docs
        .map((d) => d.claimedVendorName)
        .filter((v) => typeof v === 'string' && v.trim())
    );
    if (vendorNames.size > 1) {
      conflicts.push({
        projectId,
        field: 'vendorName',
        severity: 'medium',
        values: [...vendorNames],
        documentIds: docs.filter((d) => typeof d.claimedVendorName === 'string' && d.claimedVendorName.trim()).map((d) => d.id),
        description: `Official documents list different vendor names: ${[...vendorNames].join(' vs ')}.`,
      });
    }
  }

  return conflicts;
}

/**
 * Classifies source health for a record based on provenance completeness,
 * availability flag, conflict presence, and review-age windows.
 */
export function classifySourceHealth(
  record,
  {
    referenceDate = new Date().toISOString().slice(0, 10),
    documents = [],
    conflictProjectIds = new Set(),
  } = {}
) {
  if (!record || typeof record !== 'object') {
    return { state: 'missing_provenance', ageDays: null, reason: 'Record is missing.' };
  }

  const prov = record.provenance;
  const hasCompleteProv =
    prov &&
    PROVENANCE_REQUIRED_FIELDS.every((f) => typeof prov[f] === 'string' && prov[f].trim().length > 0) &&
    isValidIsoDate(prov.publishedAt) &&
    isValidIsoDate(prov.retrievedAt) &&
    isValidIsoDate(prov.reviewedAt) &&
    isValidSemver(prov.documentVersion) &&
    (record.dataLayer !== 'official' || isOfficialGovernmentUrl(prov.sourceUrl));

  if (!hasCompleteProv) {
    return {
      state: 'missing_provenance',
      ageDays: null,
      reason: 'Missing required dates, semantic document version, or HTTPS official government source URL.',
    };
  }

  const linkedDocs = documents.filter((d) => d.projectId === record.id || d.id === record.id);
  const hasUnavailable =
    record.sourceAvailability === 'unavailable' ||
    record.sourceAvailability === 'withdrawn' ||
    linkedDocs.some((d) => d.sourceAvailability === 'unavailable' || d.sourceAvailability === 'withdrawn');

  if (hasUnavailable) {
    return {
      state: 'unavailable',
      ageDays: daysSince(prov.reviewedAt, referenceDate),
      reason: 'Source document was unreachable or withdrawn at last health check; prior verified snapshot preserved.',
    };
  }

  if (conflictProjectIds.has(record.id) || conflictProjectIds.has(record.projectId)) {
    return {
      state: 'conflicting',
      ageDays: daysSince(prov.reviewedAt, referenceDate),
      reason: 'Active official documents disagree on operational status, commissioned count, award value, or vendor.',
    };
  }

  const ageDays = daysSince(prov.reviewedAt, referenceDate);
  if (ageDays !== null && ageDays > STALE_DAYS) {
    return {
      state: 'stale',
      ageDays,
      reason: `Last reviewed ${ageDays} days ago (exceeds ${STALE_DAYS}-day stale threshold).`,
    };
  }

  if (ageDays !== null && ageDays > REVIEW_WARNING_DAYS) {
    return {
      state: 'review_warning',
      ageDays,
      reason: `Last reviewed ${ageDays} days ago (inside ${REVIEW_WARNING_DAYS + 1}-${STALE_DAYS} day review warning window).`,
    };
  }

  return {
    state: 'healthy',
    ageDays,
    reason: `Verified within the ${REVIEW_WARNING_DAYS}-day review window (${ageDays ?? 0} days ago).`,
  };
}

/**
 * Runs validated ingestion with deduplication while preserving historical
 * revisions when substantive content changes for an existing record id.
 */
export function ingestRecordsBatch(
  incomingRecords = [],
  existingRecords = [],
  { referenceDate = new Date().toISOString().slice(0, 10) } = {}
) {
  const existingById = new Map();
  const seenDedupeKeys = new Set();
  const seenFingerprints = new Set();

  for (const item of existingRecords) {
    if (!item || typeof item !== 'object') continue;
    existingById.set(item.id, item);
    seenDedupeKeys.add(computeRecordDedupeKey(item));
    seenFingerprints.add(computeContentFingerprint(item));
  }

  const accepted = [];
  const rejected = [];
  const duplicatesSkipped = [];
  const versionUpdates = [];
  const archivedHistory = {};

  for (let idx = 0; idx < incomingRecords.length; idx += 1) {
    const raw = incomingRecords[idx];
    const validation = validateRecord(raw);
    if (!validation.valid) {
      rejected.push({
        index: idx,
        id: raw?.id || `row-${idx + 1}`,
        errors: validation.errors,
        warnings: validation.warnings,
      });
      continue;
    }

    const record = validation.record;
    const dedupeKey = computeRecordDedupeKey(record);
    const fingerprint = computeContentFingerprint(record);

    if (seenDedupeKeys.has(dedupeKey) || seenFingerprints.has(fingerprint)) {
      duplicatesSkipped.push({
        index: idx,
        id: record.id,
        dedupeKey,
        reason: 'Exact duplicate record revision already exists.',
      });
      continue;
    }

    const previous = existingById.get(record.id);
    if (previous) {
      if (!archivedHistory[record.id]) archivedHistory[record.id] = [];
      archivedHistory[record.id].push(previous);
      versionUpdates.push({
        id: record.id,
        previousVersion: previous.provenance?.documentVersion || previous.recordRevision || 'unknown',
        nextVersion: record.provenance?.documentVersion || record.recordRevision || 'unknown',
      });
    }

    existingById.set(record.id, record);
    seenDedupeKeys.add(dedupeKey);
    seenFingerprints.add(fingerprint);
    accepted.push({ record, warnings: validation.warnings });
  }

  const allMerged = [...existingById.values()];
  const allDocs = allMerged.filter((r) => r.entityType === 'document');
  const conflicts = detectCrossSourceConflicts(allDocs);
  const conflictProjectIds = new Set(conflicts.map((c) => c.projectId));

  const healthSummary = {
    healthy: 0,
    review_warning: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    missing_provenance: 0,
  };

  for (const r of allMerged) {
    if (r.entityType !== 'project') continue;
    const h = classifySourceHealth(r, {
      referenceDate,
      documents: allDocs,
      conflictProjectIds,
    });
    healthSummary[h.state] = (healthSummary[h.state] || 0) + 1;
  }

  return {
    accepted,
    rejected,
    duplicatesSkipped,
    versionUpdates,
    archivedHistory,
    conflicts,
    healthSummary,
  };
}
