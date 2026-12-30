/**
 * @file ingestion.js
 * @description Source ingestion with schema/linkage/PII validation, SHA-256 content
 * deduplication, immutable semver archival, conflict preservation, stale-record
 * detection, and structured document version diffs for Issue #5618.
 */

import { computeContentHash } from './hash.js';
import { scanAuthorityRecordForPii } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  ENTITY_TYPES,
  RECORD_STATES,
  RETRIEVAL_STATUSES,
  REVIEW_DUE_SOON_DAYS,
  STALE_AFTER_DAYS,
  compareSemver,
  daysBetweenIsoDates,
  isOfficialGovUrl,
  isValidSemver,
  validateAuthorityRecord,
  validateDocumentRecord,
  validateFacilityRecord,
  validateJurisdictionRecord,
  validateStatusRecord,
} from './schemas.js';

export function buildEntityIndexes(dataset) {
  return {
    jurisdictions: new Map((dataset.jurisdictions || []).map((r) => [r.id, r])),
    authorities: new Map((dataset.authorities || []).map((r) => [r.id, r])),
    facilities: new Map((dataset.facilities || []).map((r) => [r.id, r])),
    documents: new Map((dataset.documents || []).map((r) => [r.id, r])),
    statuses: new Map((dataset.statuses || []).map((r) => [r.id, r])),
  };
}

export function extractHashablePayload(record) {
  if (!record || typeof record !== 'object') return {};
  const clone = { ...record };
  delete clone.archivedHistory;
  delete clone.supersededBy;
  delete clone.supersedesRecordId;
  if (clone.provenance) {
    clone.provenance = { ...clone.provenance };
    delete clone.provenance.contentHash;
    delete clone.provenance.previousContentHash;
    delete clone.provenance.retrievedAt;
    delete clone.provenance.supersededBy;
  }
  return clone;
}

export function attachContentHash(record) {
  const payload = extractHashablePayload(record);
  const hash = computeContentHash(payload);
  return {
    ...record,
    provenance: {
      ...(record.provenance || {}),
      contentHash: hash,
    },
  };
}

/**
 * Classifies source health with strict precedence:
 * missing_provenance -> conflicting -> unavailable -> stale -> review_due_soon -> published
 */
export function detectRecordHealth(record, options = {}) {
  const {
    referenceDate = DEFAULT_REFERENCE_DATE,
    hasActiveConflict = false,
    indexes = null,
  } = options;

  if (!record || typeof record !== 'object') {
    return {
      state: RECORD_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reasons: ['Record missing'],
    };
  }

  const prov = record.provenance || {};
  const reasons = [];

  if (prov.retrievalStatus === RETRIEVAL_STATUSES.MISSING_PROVENANCE) {
    return {
      state: RECORD_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reasons: ['Provenance explicitly marked missing'],
    };
  }

  const missingChecks = [];
  if (!isOfficialGovUrl(prov.sourceUrl)) missingChecks.push('Invalid or missing official HTTPS .gov.in/.nic.in source URL');
  if (!prov.lastVerifiedDate) missingChecks.push('Missing lastVerifiedDate (review date)');
  if (!isValidSemver(prov.documentVersion)) missingChecks.push('Missing or invalid semver documentVersion');
  if (indexes) {
    if (record.authorityId && !indexes.authorities.has(record.authorityId)) {
      missingChecks.push(`Broken authority linkage: ${record.authorityId}`);
    }
    if (record.jurisdictionId && !indexes.jurisdictions.has(record.jurisdictionId)) {
      missingChecks.push(`Broken jurisdiction linkage: ${record.jurisdictionId}`);
    }
    if (record.facilityId && !indexes.facilities.has(record.facilityId)) {
      missingChecks.push(`Broken facility linkage: ${record.facilityId}`);
    }
  }
  if (missingChecks.length > 0) {
    return {
      state: RECORD_STATES.MISSING_PROVENANCE,
      ageDays: prov.lastVerifiedDate ? daysBetweenIsoDates(prov.lastVerifiedDate, referenceDate) : null,
      reasons: missingChecks,
    };
  }

  const ageDays = daysBetweenIsoDates(prov.lastVerifiedDate, referenceDate);

  if (hasActiveConflict) {
    reasons.push('Active conflicting authority disclosure detected for the same facility/scope.');
    return { state: RECORD_STATES.CONFLICTING, ageDays, reasons };
  }

  if (
    prov.retrievalStatus === RETRIEVAL_STATUSES.UNAVAILABLE ||
    prov.retrievalStatus === RETRIEVAL_STATUSES.WITHDRAWN ||
    prov.retrievalStatus === RETRIEVAL_STATUSES.NOT_PUBLISHED
  ) {
    reasons.push(`Official source status is "${prov.retrievalStatus}".`);
    return { state: RECORD_STATES.UNAVAILABLE, ageDays, reasons };
  }

  const effectiveTo = record.effectivePeriod?.effectiveTo;
  const effectiveExpired =
    effectiveTo && daysBetweenIsoDates(effectiveTo, referenceDate) > 0;

  if (ageDays !== null && ageDays > STALE_AFTER_DAYS) {
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`);
    return { state: RECORD_STATES.STALE, ageDays, reasons };
  }
  if (effectiveExpired) {
    reasons.push(`Effective period ended on ${effectiveTo} without renewal notice.`);
    return { state: RECORD_STATES.STALE, ageDays, reasons };
  }

  if (ageDays !== null && ageDays < 0) {
    reasons.push(`lastVerifiedDate (${prov.lastVerifiedDate}) is in the future relative to ${referenceDate}.`);
    return { state: RECORD_STATES.REVIEW_DUE_SOON, ageDays, reasons };
  }
  if (ageDays !== null && ageDays > REVIEW_DUE_SOON_DAYS) {
    reasons.push(`Last verified ${ageDays} days ago (within ${REVIEW_DUE_SOON_DAYS + 1}–${STALE_AFTER_DAYS} day review window).`);
    return { state: RECORD_STATES.REVIEW_DUE_SOON, ageDays, reasons };
  }

  return {
    state: RECORD_STATES.PUBLISHED,
    ageDays,
    reasons: [`Verified ${ageDays ?? 0} day(s) ago against official source.`],
  };
}

function getCollectionKey(entityType) {
  switch (entityType) {
    case ENTITY_TYPES.JURISDICTION:
      return 'jurisdictions';
    case ENTITY_TYPES.AUTHORITY:
      return 'authorities';
    case ENTITY_TYPES.FACILITY:
      return 'facilities';
    case ENTITY_TYPES.DOCUMENT:
      return 'documents';
    case ENTITY_TYPES.STATUS:
      return 'statuses';
    default:
      return null;
  }
}

export function validateIncomingEnvelope(envelope, indexes) {
  const errors = [];
  if (!envelope || typeof envelope !== 'object') {
    return ['Ingestion item must be an object with entityType and record'];
  }
  const { entityType, record } = envelope;
  const collectionKey = getCollectionKey(entityType);
  if (!collectionKey) {
    return [`Unsupported entityType: ${entityType}`];
  }
  if (!record || typeof record !== 'object') {
    return ['Ingestion item.record must be an object'];
  }

  if (entityType === ENTITY_TYPES.JURISDICTION) {
    errors.push(...validateJurisdictionRecord(record));
  } else if (entityType === ENTITY_TYPES.AUTHORITY) {
    errors.push(...validateAuthorityRecord(record, indexes));
  } else if (entityType === ENTITY_TYPES.FACILITY) {
    errors.push(...validateFacilityRecord(record, indexes));
  } else if (entityType === ENTITY_TYPES.DOCUMENT) {
    errors.push(...validateDocumentRecord(record, indexes));
  } else if (entityType === ENTITY_TYPES.STATUS) {
    errors.push(...validateStatusRecord(record, indexes));
  }

  // Enforce jurisdiction consistency between facility and linked records
  if (
    (entityType === ENTITY_TYPES.DOCUMENT || entityType === ENTITY_TYPES.STATUS) &&
    record.facilityId &&
    indexes.facilities.has(record.facilityId)
  ) {
    const facility = indexes.facilities.get(record.facilityId);
    if (record.jurisdictionId && facility.jurisdictionId !== record.jurisdictionId) {
      errors.push(
        `Jurisdiction mismatch: record has ${record.jurisdictionId} but facility ${record.facilityId} belongs to ${facility.jurisdictionId}`,
      );
    }
  }

  // Block personal identifiers in authority records
  const piiFindings = scanAuthorityRecordForPii(record);
  piiFindings.forEach((hit) => {
    errors.push(`Privacy guard blocked personal/non-institutional data in ${hit.field}: ${hit.label}`);
  });

  return errors;
}

function areStatusesConflicting(existing, incoming) {
  if (!existing || !incoming) return false;
  if (existing.category !== incoming.category) return false;
  if (existing.facilityId !== incoming.facilityId) return false;
  if (existing.serviceKey && incoming.serviceKey && existing.serviceKey !== incoming.serviceKey) {
    return false;
  }
  if (existing.logicalSeriesId === incoming.logicalSeriesId) return false;
  // Different official sources / logical series covering the same slot with overlapping dates
  const exFrom = existing.effectivePeriod?.effectiveFrom || '';
  const exTo = existing.effectivePeriod?.effectiveTo || '9999-12-31';
  const inFrom = incoming.effectivePeriod?.effectiveFrom || '';
  const inTo = incoming.effectivePeriod?.effectiveTo || '9999-12-31';
  const overlaps = exFrom <= inTo && inFrom <= exTo;
  if (!overlaps) return false;

  if (existing.category === 'occupancy') {
    return (
      existing.sanctionedCapacity !== incoming.sanctionedCapacity ||
      existing.publicationMode !== incoming.publicationMode
    );
  }
  return existing.statusValue !== incoming.statusValue;
}

/**
 * Ingests a batch of authority-published records without mutating currentDataset.
 * Handles:
 * - Validation (schema, official URL, dates, linkage, jurisdiction match, PII guard)
 * - Exact duplicate deduplication (same semver + same SHA-256 contentHash)
 * - Immutable version collision rejection (same semver + different contentHash)
 * - Version regression rejection (lower semver than active)
 * - Version advancement with immutable archival snapshot (archivedHistory[])
 * - Cross-source conflict preservation (keeps both notices visible side-by-side)
 * - Stale-record flagging on ingested items
 */
export function ingestAuthorityBatch(currentDataset, incomingBatch, options = {}) {
  const { referenceDate = DEFAULT_REFERENCE_DATE, dryRun = false } = options;

  const nextDataset = {
    ...currentDataset,
    jurisdictions: [...(currentDataset.jurisdictions || [])],
    authorities: [...(currentDataset.authorities || [])],
    facilities: [...(currentDataset.facilities || [])],
    documents: [...(currentDataset.documents || [])],
    statuses: [...(currentDataset.statuses || [])],
  };

  const decisions = [];
  const summary = {
    total: Array.isArray(incomingBatch) ? incomingBatch.length : 0,
    inserted: 0,
    updatedNewVersion: 0,
    skippedDuplicate: 0,
    rejectedValidation: 0,
    rejectedCollision: 0,
    rejectedRegression: 0,
    conflictsDetected: 0,
    staleWarnings: 0,
  };

  if (!Array.isArray(incomingBatch)) {
    return { nextDataset: currentDataset, summary, decisions: [{ outcome: 'validation_failed', errors: ['Batch must be an array'] }] };
  }

  for (const envelope of incomingBatch) {
    const indexes = buildEntityIndexes(nextDataset);
    const errors = validateIncomingEnvelope(envelope, indexes);
    if (errors.length > 0) {
      summary.rejectedValidation += 1;
      decisions.push({
        id: envelope?.record?.id || 'unknown',
        entityType: envelope?.entityType || 'unknown',
        outcome: 'validation_failed',
        errors,
      });
      continue;
    }

    const { entityType } = envelope;
    const collectionKey = getCollectionKey(entityType);
    const hashedRecord =
      entityType === ENTITY_TYPES.JURISDICTION
        ? { ...envelope.record }
        : attachContentHash(envelope.record);

    const collection = nextDataset[collectionKey];
    const matchKey = hashedRecord.logicalSeriesId || hashedRecord.id;
    const existingIdx = collection.findIndex((item) => (item.logicalSeriesId || item.id) === matchKey);

    if (entityType !== ENTITY_TYPES.JURISDICTION) {
      const health = detectRecordHealth(hashedRecord, { referenceDate, indexes });
      if (health.state === RECORD_STATES.STALE) {
        summary.staleWarnings += 1;
      }
    }

    if (existingIdx === -1) {
      // Check if an incoming status conflicts with another active official series for the same facility
      let conflictWith = null;
      if (entityType === ENTITY_TYPES.STATUS) {
        const conflictingPeer = collection.find((item) => areStatusesConflicting(item, hashedRecord));
        if (conflictingPeer) {
          conflictWith = conflictingPeer.id;
          summary.conflictsDetected += 1;
        }
      }
      collection.push({
        ...hashedRecord,
        ...(hashedRecord.archivedHistory ? {} : { archivedHistory: [] }),
        ...(conflictWith ? { conflictWithIds: [conflictWith] } : {}),
      });
      summary.inserted += 1;
      decisions.push({
        id: hashedRecord.id,
        logicalSeriesId: matchKey,
        entityType,
        outcome: conflictWith ? 'conflict_detected' : 'inserted_new',
        version: hashedRecord.provenance?.documentVersion || null,
        contentHash: hashedRecord.provenance?.contentHash || null,
        conflictWithId: conflictWith,
      });
      continue;
    }

    const existing = collection[existingIdx];
    if (entityType === ENTITY_TYPES.JURISDICTION) {
      summary.skippedDuplicate += 1;
      decisions.push({
        id: hashedRecord.id,
        entityType,
        outcome: 'duplicate_identical_hash',
      });
      continue;
    }

    const oldVersion = existing.provenance?.documentVersion;
    const newVersion = hashedRecord.provenance?.documentVersion;
    const oldHash = existing.provenance?.contentHash || attachContentHash(existing).provenance.contentHash;
    const newHash = hashedRecord.provenance?.contentHash;
    const semverCmp = compareSemver(newVersion, oldVersion);

    if (semverCmp === 0 && oldHash === newHash) {
      summary.skippedDuplicate += 1;
      decisions.push({
        id: hashedRecord.id,
        logicalSeriesId: matchKey,
        entityType,
        outcome: 'duplicate_identical_hash',
        version: newVersion,
        contentHash: newHash,
      });
      continue;
    }

    if (semverCmp === 0 && oldHash !== newHash) {
      summary.rejectedCollision += 1;
      decisions.push({
        id: hashedRecord.id,
        logicalSeriesId: matchKey,
        entityType,
        outcome: 'immutable_version_collision',
        version: newVersion,
        errors: [
          `Version ${newVersion} already exists for ${matchKey} with a different contentHash. Bump semver to publish an amendment.`,
        ],
      });
      continue;
    }

    if (semverCmp !== null && semverCmp < 0) {
      summary.rejectedRegression += 1;
      decisions.push({
        id: hashedRecord.id,
        logicalSeriesId: matchKey,
        entityType,
        outcome: 'version_regression',
        version: newVersion,
        errors: [`Incoming version ${newVersion} is lower than active version ${oldVersion}.`],
      });
      continue;
    }

    // Valid higher semver -> archive previous version immutably and activate new version
    const archivedSnapshot = {
      ...existing,
      archivedHistory: undefined,
      effectivePeriod: existing.effectivePeriod
        ? {
            ...existing.effectivePeriod,
            effectiveTo:
              existing.effectivePeriod.effectiveTo ||
              hashedRecord.effectivePeriod?.effectiveFrom ||
              referenceDate,
          }
        : undefined,
      provenance: {
        ...existing.provenance,
        contentHash: oldHash,
        retrievalStatus: RETRIEVAL_STATUSES.ARCHIVED,
        supersededBy: hashedRecord.id,
      },
    };

    const updatedRecord = {
      ...hashedRecord,
      archivedHistory: [...(existing.archivedHistory || []), archivedSnapshot],
      supersedesRecordId: existing.id,
      provenance: {
        ...hashedRecord.provenance,
        previousContentHash: oldHash,
      },
    };

    collection[existingIdx] = updatedRecord;
    summary.updatedNewVersion += 1;
    decisions.push({
      id: hashedRecord.id,
      logicalSeriesId: matchKey,
      entityType,
      outcome: 'updated_new_version',
      previousVersion: oldVersion,
      version: newVersion,
      previousContentHash: oldHash,
      contentHash: newHash,
    });
  }

  return {
    nextDataset: dryRun ? currentDataset : nextDataset,
    dryRun,
    summary,
    decisions,
  };
}

/**
 * Produces a deterministic field-level diff between two document or status versions.
 */
export function diffRecordVersions(olderRecord, newerRecord) {
  if (!olderRecord || !newerRecord) {
    return {
      olderVersion: olderRecord?.provenance?.documentVersion || null,
      newerVersion: newerRecord?.provenance?.documentVersion || null,
      changes: [],
      summary: 'Select two distinct versions to compare.',
    };
  }

  const fields = [
    { key: 'title', label: 'Title', read: (r) => r.title ?? null },
    { key: 'documentVersion', label: 'Document Version', read: (r) => r.provenance?.documentVersion ?? null },
    { key: 'effectiveFrom', label: 'Effective From', read: (r) => r.effectivePeriod?.effectiveFrom ?? null },
    { key: 'effectiveTo', label: 'Effective To', read: (r) => r.effectivePeriod?.effectiveTo ?? 'Open-ended' },
    { key: 'statusValue', label: 'Status Value', read: (r) => r.statusValue ?? null },
    { key: 'sanctionedCapacity', label: 'Sanctioned Capacity', read: (r) => r.sanctionedCapacity ?? null },
    { key: 'publicationMode', label: 'Capacity Publication Mode', read: (r) => r.publicationMode ?? null },
    { key: 'summary', label: 'Summary', read: (r) => r.summary ?? null },
    { key: 'referenceNumber', label: 'Reference Number', read: (r) => r.provenance?.referenceNumber ?? null },
    { key: 'sourceUrl', label: 'Official Source URL', read: (r) => r.provenance?.sourceUrl ?? null },
    { key: 'publishedAt', label: 'Published Date', read: (r) => r.provenance?.publishedAt ?? null },
    { key: 'lastVerifiedDate', label: 'Review / Verified Date', read: (r) => r.provenance?.lastVerifiedDate ?? null },
    { key: 'retrievalStatus', label: 'Retrieval Status', read: (r) => r.provenance?.retrievalStatus ?? null },
    { key: 'contentHash', label: 'Content SHA-256', read: (r) => r.provenance?.contentHash ?? null },
  ];

  const changes = [];
  for (const field of fields) {
    const before = field.read(olderRecord);
    const after = field.read(newerRecord);
    if (before === null && after === null) continue;
    const beforeStr = before === null ? '' : String(before);
    const afterStr = after === null ? '' : String(after);
    if (beforeStr === afterStr) continue;
    let changeType = 'changed';
    if (before === null || before === '') changeType = 'added';
    else if (after === null || after === '') changeType = 'removed';
    changes.push({
      field: field.key,
      label: field.label,
      changeType,
      before: beforeStr || '—',
      after: afterStr || '—',
    });
  }

  return {
    olderId: olderRecord.id,
    newerId: newerRecord.id,
    olderVersion: olderRecord.provenance?.documentVersion || 'unknown',
    newerVersion: newerRecord.provenance?.documentVersion || 'unknown',
    changes,
    summary:
      changes.length === 0
        ? 'No field differences detected between the two versions.'
        : `${changes.length} field(s) changed from v${olderRecord.provenance?.documentVersion || '?'} to v${newerRecord.provenance?.documentVersion || '?'}.`,
  };
}
