/**
 * @file ingestion.js
 * @description Feed & extract adapters, schema/date/linkage validation, SHA-256
 * deduplication, immutable versioned update history, conflict & source-health checks,
 * PII-redacted public submission intake, and RBAC-enforced moderation workflow (#5609).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATES,
  HEALTH_STATES,
  REVIEW_DUE_SOON_DAYS,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  STALE_AFTER_DAYS,
  assertNoForbiddenOutOfScopeClaims,
  checkJurisdictionBoundary,
  compareSemver,
  createProvenance,
  isValidIsoDate,
  isValidIsoDateTime,
  isValidSemver,
  migrateRecordToCurrentVersion,
  parseTimestampMs,
  sealRecord,
  validateNormalizedEntity,
} from './schemas.js';
import {
  PERMISSIONS,
  ROLES,
  assertPermission,
  canTransitionReview,
  findForbiddenSensitiveKeys,
  isOfficialHealthPortalUrl,
  redactPatientAndPiiText,
  scanObjectForSensitiveText,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

const COLLECTION_BY_ENTITY = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.LOCATION]: 'locations',
  [ENTITY_TYPES.EQUIPMENT]: 'equipmentItems',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.STATUS]: 'statuses',
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: 'effectivePeriods',
});

/**
 * Normalizes DD/MM/YYYY or ISO YYYY-MM-DD strings without inventing invalid dates.
 */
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

/**
 * Adapter 1: Normalizes v0.9.0 / v1.0.0 JSON records and seals deterministic SHA-256 digests.
 */
export function adaptNormalizedEquipmentRecord(rawRecord) {
  const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(rawRecord);
  return {
    adapter: 'normalized_equipment_feed',
    migrated,
    fromVersion,
    toVersion,
    record: sealRecord(record),
  };
}

/**
 * Adapter 2: Adapts flat official facility disclosure, maintenance notice, or procurement rows
 * into normalized v1.0.0 entities without fabricating missing dates or links.
 */
export function adaptFacilityDisclosureExtract(rawRow = {}) {
  if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
    throw new Error('Facility extract row must be an object.');
  }
  const kind = rawRow.recordKind || rawRow.entityType || ENTITY_TYPES.STATUS;
  const publishedAt = normalizePortalDate(rawRow.published_date || rawRow.publishedAt);
  const retrievedAt = normalizePortalDate(rawRow.retrieved_at || rawRow.retrievedAt);
  const lastVerifiedDate =
    normalizePortalDate(rawRow.last_verified_date || rawRow.lastVerifiedDate) ||
    (retrievedAt ? retrievedAt.slice(0, 10) : '');

  const provenance = createProvenance({
    sourceName: rawRow.source_name || rawRow.sourceName || '',
    sourceUrl: rawRow.portal_url || rawRow.sourceUrl || '',
    referenceNumber:
      rawRow.ref_no || rawRow.referenceNumber || rawRow.notice_no || rawRow.order_no || '',
    publishedAt,
    retrievedAt,
    lastVerifiedDate,
    documentVersion: rawRow.doc_version || rawRow.documentVersion || '1.0.0',
    retrievalStatus: rawRow.retrieval_status || rawRow.retrievalStatus || 'verified',
    availabilityNote: rawRow.availability_note || rawRow.availabilityNote || '',
    checksum: rawRow.checksum || '',
  });

  if (kind === ENTITY_TYPES.DOCUMENT) {
    const effectiveFrom = normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom);
    const hasEffectiveTo =
      rawRow.effective_to !== undefined || rawRow.effectiveTo !== undefined;
    const effectiveTo = normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo);
    const docRecord = {
      id: rawRow.id || `doc-${rawRow.ref_no || 'unknown'}`.toLowerCase(),
      logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `series-doc-${rawRow.ref_no}`,
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType: rawRow.document_type || rawRow.documentType || DOCUMENT_TYPES.UPDATE_NOTICE,
      title: rawRow.title || '',
      referenceNumber: provenance.referenceNumber,
      authorityId: rawRow.authority_id || rawRow.authorityId || '',
      locationId: rawRow.location_id || rawRow.locationId || '',
      equipmentId: rawRow.equipment_id || rawRow.equipmentId || '',
      effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
      summary: rawRow.summary || '',
      provenance,
      archivedHistory: [],
    };
    if (effectiveFrom || publishedAt) {
      docRecord.effectiveFrom = effectiveFrom || publishedAt.slice(0, 10);
    }
    if (hasEffectiveTo) {
      docRecord.effectiveTo = effectiveTo || null;
    }
    return {
      adapter: 'facility_disclosure_extract',
      migrated: false,
      record: sealRecord(docRecord),
    };
  }

  if (kind === ENTITY_TYPES.EQUIPMENT) {
    return {
      adapter: 'facility_disclosure_extract',
      migrated: false,
      record: sealRecord({
        id: rawRow.id || `eq-${rawRow.equipment_code || 'unknown'}`.toLowerCase(),
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `series-eq-${rawRow.equipment_code}`,
        schemaVersion: SCHEMA_VERSION,
        entityType: ENTITY_TYPES.EQUIPMENT,
        dataLayer: DATA_LAYERS.OFFICIAL,
        locationId: rawRow.location_id || rawRow.locationId || '',
        authorityId: rawRow.authority_id || rawRow.authorityId || '',
        equipmentCode: rawRow.equipment_code || rawRow.equipmentCode || '',
        equipmentName: rawRow.equipment_name || rawRow.equipmentName || '',
        equipmentCategory:
          rawRow.equipment_category ||
          rawRow.equipmentCategory ||
          EQUIPMENT_CATEGORIES.DIAGNOSTIC_LAB,
        departmentUnit: rawRow.department_unit || rawRow.departmentUnit || '',
        manufacturerOrModelSpec: rawRow.model_spec || rawRow.manufacturerOrModelSpec || '',
        quantitySanctioned: Number(rawRow.quantity_sanctioned ?? rawRow.quantitySanctioned ?? 1),
        effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
        provenance,
        archivedHistory: [],
      }),
    };
  }

  const effectiveFrom = normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom);
  const hasEffectiveTo = rawRow.effective_to !== undefined || rawRow.effectiveTo !== undefined;
  const effectiveTo = normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo);
  const statusRecord = {
    id: rawRow.id || `status-${rawRow.equipment_id || 'unknown'}`.toLowerCase(),
    logicalSeriesId:
      rawRow.logicalSeriesId || rawRow.id || `series-status-${rawRow.equipment_id}`,
    schemaVersion: SCHEMA_VERSION,
    entityType: ENTITY_TYPES.STATUS,
    dataLayer: DATA_LAYERS.OFFICIAL,
    equipmentId: rawRow.equipment_id || rawRow.equipmentId || '',
    locationId: rawRow.location_id || rawRow.locationId || '',
    authorityId: rawRow.authority_id || rawRow.authorityId || '',
    effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
    operationalState:
      rawRow.operational_state || rawRow.operationalState || EQUIPMENT_STATES.UNVERIFIED,
    stateSummary: rawRow.state_summary || rawRow.stateSummary || '',
    maintenanceReason: rawRow.maintenance_reason || rawRow.maintenanceReason || '',
    expectedResumeDate:
      normalizePortalDate(rawRow.expected_resume_date || rawRow.expectedResumeDate) || null,
    reportedIssueNote: rawRow.reported_issue_note || rawRow.reportedIssueNote || '',
    supportingDocumentIds: Array.isArray(rawRow.supportingDocumentIds)
      ? rawRow.supportingDocumentIds
      : rawRow.supporting_document_id
        ? [rawRow.supporting_document_id]
        : [],
    verifiedOfficial: Boolean(rawRow.verified_official ?? rawRow.verifiedOfficial ?? true),
    provenance,
    archivedHistory: [],
  };
  if (effectiveFrom) statusRecord.effectiveFrom = effectiveFrom;
  if (hasEffectiveTo) statusRecord.effectiveTo = effectiveTo || null;

  return {
    adapter: 'facility_disclosure_extract',
    migrated: false,
    record: sealRecord(statusRecord),
  };
}

/**
 * Validates cross-entity foreign-key linkage and jurisdiction boundaries against dataset.
 */
export function validateRecordLinkage(record, dataset) {
  const errors = [];
  const authMap = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const locMap = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const eqMap = new Map((dataset.equipmentItems || []).map((e) => [e.id, e]));
  const docMap = new Map((dataset.documents || []).map((d) => [d.id, d]));
  const epMap = new Map((dataset.effectivePeriods || []).map((p) => [p.id, p]));

  if (record.entityType === ENTITY_TYPES.LOCATION) {
    const auth = authMap.get(record.authorityId);
    if (!auth) {
      errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    } else {
      const boundary = checkJurisdictionBoundary({ location: record, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.EQUIPMENT) {
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (loc && auth) {
      const boundary = checkJurisdictionBoundary({ location: loc, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
    if (record.effectivePeriodId && !epMap.has(record.effectivePeriodId)) {
      errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (record.equipmentId && !eqMap.has(record.equipmentId)) {
      errors.push(`Broken linkage: equipmentId "${record.equipmentId}" does not exist.`);
    }
    if (record.effectivePeriodId && !epMap.has(record.effectivePeriodId)) {
      errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    }
    if (loc && auth) {
      const boundary = checkJurisdictionBoundary({ location: loc, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    const eq = eqMap.get(record.equipmentId);
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    const ep = epMap.get(record.effectivePeriodId);
    if (!eq) errors.push(`Broken linkage: equipmentId "${record.equipmentId}" does not exist.`);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (!ep) errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    if (eq && loc && eq.locationId !== loc.id) {
      errors.push(
        `Linkage mismatch: status locationId (${loc.id}) differs from equipment locationId (${eq.locationId}).`,
      );
    }
    if (loc && auth) {
      const boundary = checkJurisdictionBoundary({ location: loc, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
    for (const docId of record.supportingDocumentIds || []) {
      if (!docMap.has(docId)) {
        errors.push(`Broken linkage: supportingDocumentId "${docId}" does not exist.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes field-level diffs between two versions of the same logical record series.
 */
export function diffRecordVersions(previousRecord, nextRecord) {
  if (!previousRecord || !nextRecord) return [];
  const ignored = new Set(['archivedHistory', 'provenance', 'migratedFromVersion']);
  const keys = new Set([...Object.keys(previousRecord), ...Object.keys(nextRecord)]);
  const diffs = [];

  for (const key of keys) {
    if (ignored.has(key)) continue;
    const prevVal = previousRecord[key];
    const nextVal = nextRecord[key];
    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      diffs.push({
        field: key,
        previousValue: prevVal ?? null,
        currentValue: nextVal ?? null,
      });
    }
  }

  const prevProv = previousRecord.provenance || {};
  const nextProv = nextRecord.provenance || {};
  for (const pk of ['sourceUrl', 'referenceNumber', 'publishedAt', 'lastVerifiedDate', 'documentVersion', 'checksum']) {
    if (JSON.stringify(prevProv[pk]) !== JSON.stringify(nextProv[pk])) {
      diffs.push({
        field: `provenance.${pk}`,
        previousValue: prevProv[pk] ?? null,
        currentValue: nextProv[pk] ?? null,
      });
    }
  }

  return diffs.sort((a, b) => a.field.localeCompare(b.field));
}

export function validateIncomingRecord(rawRecord, dataset) {
  const errors = [];
  if (!rawRecord || typeof rawRecord !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], sealedRecord: null };
  }

  const forbiddenKeys = findForbiddenSensitiveKeys(rawRecord);
  if (forbiddenKeys.length > 0) {
    errors.push(`Blocked sensitive/patient/out-of-scope key(s): ${forbiddenKeys.join(', ')}.`);
  }

  const piiScan = scanObjectForSensitiveText(rawRecord);
  if (piiScan.length > 0) {
    errors.push(
      `Sensitive or patient text detected in ${piiScan.map((s) => `${s.path} (${s.findings.join('/')})`).join('; ')}.`,
    );
  }

  try {
    assertNoForbiddenOutOfScopeClaims(rawRecord, 'IncomingRecord');
  } catch (err) {
    errors.push(err.message);
  }

  let adapted = rawRecord;
  if (!rawRecord.schemaVersion || rawRecord.schemaVersion !== SCHEMA_VERSION || !rawRecord.provenance) {
    try {
      adapted = adaptNormalizedEquipmentRecord(rawRecord).record;
    } catch (err) {
      errors.push(err.message);
    }
  }

  const schemaCheck = validateNormalizedEntity(adapted);
  if (!schemaCheck.valid) {
    errors.push(...schemaCheck.errors);
  }

  const prov = adapted.provenance || {};
  if (!prov.sourceName || !String(prov.sourceName).trim()) {
    errors.push('Missing provenance.sourceName.');
  }
  if (!isOfficialHealthPortalUrl(prov.sourceUrl)) {
    errors.push(
      'provenance.sourceUrl must be a valid HTTPS .gov.in/.nic.in/.nhm.gov.in/.mohfw.gov.in/.edu.in/.ac.in URL.',
    );
  }
  if (!isValidIsoDate(prov.lastVerifiedDate)) {
    errors.push('provenance.lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (prov.retrievedAt && !isValidIsoDateTime(prov.retrievedAt)) {
    errors.push('provenance.retrievedAt must be a valid ISO timestamp.');
  }
  if (!isValidSemver(prov.documentVersion)) {
    errors.push('provenance.documentVersion must be valid semver (e.g. 1.0.0).');
  }

  if (dataset && COLLECTION_BY_ENTITY[adapted.entityType]) {
    const linkage = validateRecordLinkage(adapted, dataset);
    if (!linkage.valid) {
      errors.push(...linkage.errors);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, sealedRecord: null };
  }

  return { valid: true, errors: [], sealedRecord: sealRecord(adapted) };
}

/**
 * Ingests a batch of normalized official records with RBAC enforcement, validation,
 * linkage verification, SHA-256 deduplication, and immutable archival on version bumps.
 */
export function ingestEquipmentBatch(
  dataset,
  incomingRecords = [],
  { role = ROLES.PUBLIC_VIEWER } = {},
) {
  assertPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);

  const nextDataset = {
    ...dataset,
    authorities: [...(dataset.authorities || [])],
    locations: [...(dataset.locations || [])],
    effectivePeriods: [...(dataset.effectivePeriods || [])],
    equipmentItems: [...(dataset.equipmentItems || [])],
    documents: [...(dataset.documents || [])],
    statuses: [...(dataset.statuses || [])],
    publicSubmissions: [...(dataset.publicSubmissions || [])],
  };

  const accepted = [];
  const superseded = [];
  const duplicatesSkipped = [];
  const rejected = [];

  for (const raw of incomingRecords) {
    const validation = validateIncomingRecord(raw, nextDataset);
    if (!validation.valid) {
      rejected.push({
        id: raw?.id || 'unknown',
        errors: validation.errors,
      });
      continue;
    }

    const sealed = validation.sealedRecord;
    const colKey = COLLECTION_BY_ENTITY[sealed.entityType];
    const collection = nextDataset[colKey];
    const seriesId = sealed.logicalSeriesId || sealed.id;
    const existingIdx = collection.findIndex(
      (item) => (item.logicalSeriesId || item.id) === seriesId,
    );

    if (existingIdx === -1) {
      collection.push(sealed);
      accepted.push({
        id: sealed.id,
        entityType: sealed.entityType,
        logicalSeriesId: seriesId,
        action: 'inserted',
      });
      continue;
    }

    const current = collection[existingIdx];
    const cmp = compareSemver(
      sealed.provenance.documentVersion,
      current.provenance?.documentVersion || '1.0.0',
    );

    if (cmp === 0) {
      if (sealed.provenance.contentHash === current.provenance?.contentHash) {
        duplicatesSkipped.push({
          id: sealed.id,
          logicalSeriesId: seriesId,
          reason: 'duplicate_identical_hash',
        });
      } else {
        rejected.push({
          id: sealed.id,
          errors: [
            `immutable_version_collision: version ${sealed.provenance.documentVersion} already exists with a different SHA-256 content hash.`,
          ],
        });
      }
      continue;
    }

    if (cmp < 0) {
      rejected.push({
        id: sealed.id,
        errors: [
          `version_regression: incoming ${sealed.provenance.documentVersion} precedes active ${current.provenance?.documentVersion}.`,
        ],
      });
      continue;
    }

    const archivedSnapshot = {
      ...current,
      effectiveTo:
        current.effectiveTo || sealed.effectiveFrom || sealed.provenance.publishedAt?.slice(0, 10) || null,
      provenance: {
        ...current.provenance,
        retrievalStatus: 'archived',
        supersededBy: sealed.id,
      },
    };
    const nextHistory = [...(current.archivedHistory || []), archivedSnapshot];
    const activated = sealRecord({
      ...sealed,
      archivedHistory: nextHistory,
      provenance: {
        ...sealed.provenance,
        supersedesRecordId: current.id,
        previousContentHash: current.provenance?.contentHash || null,
      },
    });

    collection[existingIdx] = activated;
    superseded.push({
      previousId: current.id,
      newId: activated.id,
      logicalSeriesId: seriesId,
      diffs: diffRecordVersions(current, activated),
    });
    accepted.push({
      id: activated.id,
      entityType: activated.entityType,
      logicalSeriesId: seriesId,
      action: 'superseded_previous',
    });
  }

  return {
    dataset: nextDataset,
    accepted,
    superseded,
    duplicatesSkipped,
    rejected,
  };
}

/**
 * Evaluates source health for any normalized official record against referenceDate.
 */
export function assessRecordHealth(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, isConflicting = false, linkageErrors = [] } = {},
) {
  const prov = record?.provenance;
  const hasUrl = Boolean(prov?.sourceUrl && isOfficialHealthPortalUrl(prov.sourceUrl));
  const hasVerified = Boolean(prov?.lastVerifiedDate && isValidIsoDate(prov.lastVerifiedDate));
  const hasSemver = Boolean(prov?.documentVersion && isValidSemver(prov.documentVersion));
  const hasSupportingDocs =
    record?.entityType !== ENTITY_TYPES.STATUS ||
    (Array.isArray(record.supportingDocumentIds) && record.supportingDocumentIds.length > 0);

  if (
    !prov ||
    !hasUrl ||
    !hasVerified ||
    !hasSemver ||
    !hasSupportingDocs ||
    prov.retrievalStatus === 'missing_provenance'
  ) {
    return {
      recordId: record?.id || 'unknown',
      entityType: record?.entityType || 'unknown',
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      lastVerifiedDate: prov?.lastVerifiedDate || '',
      reason:
        prov?.availabilityNote ||
        'Missing verified HTTPS official portal URL, lastVerifiedDate, semver, or supporting document linkage.',
    };
  }

  if (linkageErrors.length > 0) {
    return {
      recordId: record.id,
      entityType: record.entityType,
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      lastVerifiedDate: prov.lastVerifiedDate,
      reason: linkageErrors.join(' '),
    };
  }

  if (isConflicting) {
    return {
      recordId: record.id,
      entityType: record.entityType,
      healthState: HEALTH_STATES.CONFLICTING,
      ageDays: null,
      lastVerifiedDate: prov.lastVerifiedDate,
      reason: 'Multiple active official records report conflicting availability states.',
    };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn') {
    return {
      recordId: record.id,
      entityType: record.entityType,
      healthState: HEALTH_STATES.UNAVAILABLE,
      ageDays: null,
      lastVerifiedDate: prov.lastVerifiedDate,
      reason: prov.availabilityNote || `Official source status is ${prov.retrievalStatus}.`,
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const verMs = parseTimestampMs(prov.lastVerifiedDate);
  const ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);

  if (ageDays < 0) {
    return {
      recordId: record.id,
      entityType: record.entityType,
      healthState: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      lastVerifiedDate: prov.lastVerifiedDate,
      reason: 'Verification date is ahead of reference date (clock skew review needed).',
    };
  }

  if (ageDays > STALE_AFTER_DAYS) {
    return {
      recordId: record.id,
      entityType: record.entityType,
      healthState: HEALTH_STATES.STALE,
      ageDays,
      lastVerifiedDate: prov.lastVerifiedDate,
      reason: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`,
    };
  }

  if (ageDays > REVIEW_DUE_SOON_DAYS) {
    return {
      recordId: record.id,
      entityType: record.entityType,
      healthState: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      lastVerifiedDate: prov.lastVerifiedDate,
      reason: `Last verified ${ageDays} days ago (review due before 90-day cutoff).`,
    };
  }

  return {
    recordId: record.id,
    entityType: record.entityType,
    healthState: HEALTH_STATES.HEALTHY,
    ageDays,
    lastVerifiedDate: prov.lastVerifiedDate,
    reason: `Verified ${ageDays} days ago against official health portal.`,
  };
}

/**
 * Detects equipment status conflicts across official records without auto-picking a winner.
 */
export function detectEquipmentConflicts(dataset) {
  const conflicts = [];
  const statusesByEquipment = new Map();

  for (const status of dataset.statuses || []) {
    if (!statusesByEquipment.has(status.equipmentId)) {
      statusesByEquipment.set(status.equipmentId, []);
    }
    statusesByEquipment.get(status.equipmentId).push(status);
  }

  for (const [equipmentId, statusList] of statusesByEquipment.entries()) {
    if (statusList.length > 1) {
      const states = new Set(statusList.map((s) => s.operationalState));
      if (states.size > 1) {
        conflicts.push({
          conflictId: `conflict-eq-${equipmentId}`,
          equipmentId,
          locationId: statusList[0].locationId,
          conflictType: 'official_state_mismatch',
          recordIds: statusList.map((s) => s.id),
          summary: `Active official disclosures for ${equipmentId} report conflicting states: ${statusList.map((s) => `${s.provenance?.sourceName || s.id} => ${s.operationalState}`).join(' vs ')}.`,
          citations: statusList.map((s) => ({
            recordId: s.id,
            sourceName: s.provenance?.sourceName || '',
            referenceNumber: s.provenance?.referenceNumber || s.id,
            sourceUrl: s.provenance?.sourceUrl || '',
            lastVerifiedDate: s.provenance?.lastVerifiedDate || '',
          })),
        });
      }
    }
  }

  return conflicts;
}

export function runSourceHealthChecks(dataset, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const conflicts = detectEquipmentConflicts(dataset);
  const conflictingIds = new Set(conflicts.flatMap((c) => c.recordIds));

  const allRecords = [
    ...(dataset.authorities || []),
    ...(dataset.locations || []),
    ...(dataset.effectivePeriods || []),
    ...(dataset.equipmentItems || []),
    ...(dataset.documents || []),
    ...(dataset.statuses || []),
  ];

  const checks = allRecords.map((rec) => {
    const linkage = validateRecordLinkage(rec, dataset);
    return assessRecordHealth(rec, {
      referenceDate,
      isConflicting: conflictingIds.has(rec.id),
      linkageErrors: linkage.errors,
    });
  });

  const counts = {
    total: checks.length,
    healthy: checks.filter((c) => c.healthState === HEALTH_STATES.HEALTHY).length,
    review_due_soon: checks.filter((c) => c.healthState === HEALTH_STATES.REVIEW_DUE_SOON).length,
    stale: checks.filter((c) => c.healthState === HEALTH_STATES.STALE).length,
    conflicting: checks.filter((c) => c.healthState === HEALTH_STATES.CONFLICTING).length,
    unavailable: checks.filter((c) => c.healthState === HEALTH_STATES.UNAVAILABLE).length,
    missing_provenance: checks.filter((c) => c.healthState === HEALTH_STATES.MISSING_PROVENANCE).length,
  };

  return { referenceDate, checks, counts, conflicts };
}

export function buildEditorialReviewQueue(
  dataset,
  { referenceDate = CATALOG_REFERENCE_DATE, existingOverrides = [] } = {},
) {
  const overrideById = new Map(existingOverrides.map((item) => [item.id, item]));
  const healthReport = runSourceHealthChecks(dataset, { referenceDate });
  const items = [];

  for (const conflict of healthReport.conflicts) {
    const id = `rev-${conflict.conflictId}`;
    items.push(
      overrideById.get(id) || {
        id,
        category: 'conflict',
        equipmentId: conflict.equipmentId,
        locationId: conflict.locationId,
        targetRecordIds: conflict.recordIds,
        status: 'conflict_unresolved',
        summary: conflict.summary,
        citations: conflict.citations,
        createdAt: referenceDate,
        lastReviewedAt: referenceDate,
      },
    );
  }

  for (const check of healthReport.checks) {
    if (check.healthState === HEALTH_STATES.STALE) {
      const id = `rev-stale-${check.recordId}`;
      items.push(
        overrideById.get(id) || {
          id,
          category: 'stale_record',
          equipmentId: '',
          locationId: '',
          targetRecordIds: [check.recordId],
          status: 'queued',
          summary: `${check.entityType} (${check.recordId}): ${check.reason}`,
          citations: [],
          createdAt: referenceDate,
          lastReviewedAt: check.lastVerifiedDate || referenceDate,
        },
      );
    } else if (check.healthState === HEALTH_STATES.UNAVAILABLE) {
      const id = `rev-unavail-${check.recordId}`;
      items.push(
        overrideById.get(id) || {
          id,
          category: 'unavailable_source',
          equipmentId: '',
          locationId: '',
          targetRecordIds: [check.recordId],
          status: 'needs_official_source',
          summary: `${check.entityType} (${check.recordId}): ${check.reason}`,
          citations: [],
          createdAt: referenceDate,
          lastReviewedAt: check.lastVerifiedDate || referenceDate,
        },
      );
    } else if (check.healthState === HEALTH_STATES.MISSING_PROVENANCE) {
      const id = `rev-missing-${check.recordId}`;
      items.push(
        overrideById.get(id) || {
          id,
          category: 'missing_provenance',
          equipmentId: '',
          locationId: '',
          targetRecordIds: [check.recordId],
          status: 'needs_official_source',
          summary: `${check.entityType} (${check.recordId}): ${check.reason}`,
          citations: [],
          createdAt: referenceDate,
          lastReviewedAt: referenceDate,
        },
      );
    }
  }

  for (const sub of dataset.publicSubmissions || []) {
    const id = `rev-pub-${sub.id}`;
    const held = Array.isArray(sub.redactionFindings) && sub.redactionFindings.length > 0;
    items.push(
      overrideById.get(id) || {
        id,
        category: held ? 'sensitive_redaction_hold' : 'public_submission',
        equipmentId: sub.equipmentId || '',
        locationId: sub.locationId || '',
        targetRecordIds: [sub.id],
        status: held ? 'held_sensitive' : 'queued',
        summary: sub.summary,
        citations: sub.citedOfficialUrl
          ? [{ sourceUrl: sub.citedOfficialUrl, referenceNumber: 'Public Cited Link' }]
          : [],
        createdAt: sub.submittedAt || referenceDate,
        lastReviewedAt: sub.submittedAt || referenceDate,
      },
    );
  }

  return items;
}

export function createPublicSubmission({
  equipmentId = '',
  locationId = '',
  reportKind = 'reported_unavailable',
  summary = '',
  citedOfficialUrl = '',
  submittedAt = CATALOG_REFERENCE_DATE,
} = {}) {
  if (!equipmentId && !locationId) {
    throw new Error('Select a facility or equipment item before submitting a public report.');
  }
  const redaction = redactPatientAndPiiText(summary, { max: 1000, multiline: true });
  if (!redaction.sanitizedText.trim()) {
    throw new Error('Report summary cannot be empty.');
  }
  if (citedOfficialUrl && !isOfficialHealthPortalUrl(citedOfficialUrl)) {
    throw new Error(
      'Optional cited URL must be a valid HTTPS .gov.in/.nic.in/.nhm.gov.in/.mohfw.gov.in link.',
    );
  }

  return {
    id: `pub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
    verifiedOfficial: false,
    equipmentId,
    locationId,
    reportKind,
    submittedAt: isValidIsoDate(submittedAt) ? submittedAt : CATALOG_REFERENCE_DATE,
    summary: redaction.sanitizedText,
    citedOfficialUrl: citedOfficialUrl || '',
    redactionFindings: redaction.findings,
    status: redaction.hadSensitiveContent ? 'held_sensitive' : 'queued',
  };
}

export function transitionEditorialReviewItem({
  reviewItems = [],
  auditTrail = [],
  itemId,
  nextStatus,
  role = ROLES.PUBLIC_VIEWER,
  reviewerNote = '',
  timestamp = new Date().toISOString(),
} = {}) {
  if (!REVIEW_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid moderation status "${nextStatus}".`);
  }
  const target = reviewItems.find((r) => r.id === itemId);
  if (!target) {
    throw new Error(`Editorial moderation item "${itemId}" not found.`);
  }
  if (!canTransitionReview(role, target.status, nextStatus)) {
    throw new Error(
      `Permission denied: role "${role}" cannot transition item from "${target.status}" to "${nextStatus}".`,
    );
  }
  const cleanNote = redactPatientAndPiiText(reviewerNote, { max: 400, multiline: false });
  const updatedItems = reviewItems.map((item) =>
    item.id === itemId
      ? {
          ...item,
          status: nextStatus,
          lastReviewedAt: timestamp.slice(0, 10),
          lastReviewerNote: cleanNote.sanitizedText || item.lastReviewerNote || '',
        }
      : item,
  );

  const auditEntry = {
    auditId: `aud-${Date.now().toString(36)}-${auditTrail.length + 1}`,
    itemId,
    fromStatus: target.status,
    toStatus: nextStatus,
    actorRole: role,
    note: cleanNote.sanitizedText,
    timestamp,
  };

  return {
    reviewItems: updatedItems,
    auditTrail: [...auditTrail, auditEntry],
    auditEntry,
  };
}
