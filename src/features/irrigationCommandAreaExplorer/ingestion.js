/**
 * @file ingestion.js
 * @description Portal extract adapters, validation (date validity, URL, checksums,
 * jurisdiction boundaries, layer separation), SHA-256 deduplication, immutable archival
 * on version bump, conflict detection, source-health checks, and editorial review transitions (#5610).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_CATEGORIES,
  ENTITY_TYPES,
  HEALTH_STATES,
  RECONCILIATION_STATES,
  RETRIEVAL_STATUSES,
  REVIEW_DUE_SOON_DAYS,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  SEASONS,
  SHA256_HEX_RE,
  STALE_AFTER_DAYS,
  assertNoForbiddenOutOfScopeClaims,
  checkJurisdictionBoundary,
  compareSemver,
  createProvenance,
  diffRecordVersions,
  evaluateEffectivePeriod,
  isDateOrderValid,
  isValidIsoDate,
  isValidIsoDateTime,
  isValidSemver,
  migrateRecordToCurrentVersion,
  normalizeMapLayer,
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
  [ENTITY_TYPES.PROJECT]: 'projects',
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

function parseOptionalNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : Number.NaN;
}

export function computeRecordDedupeKey(record) {
  const series = record?.logicalSeriesId || record?.id || 'unknown';
  const ver = record?.provenance?.documentVersion || '0.0.0';
  return `${record?.entityType || 'unknown'}::${series}::${ver}`;
}

/**
 * Adapter 1: Normalizes v0.9.0 / v1.0.0 structured feeds and seals deterministic SHA-256 checksums.
 */
export function adaptNormalizedIrrigationRecord(rawRecord) {
  const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(rawRecord);
  return {
    adapter: 'normalized_irrigation_feed',
    migrated,
    fromVersion,
    toVersion,
    record: sealRecord(record),
  };
}

/**
 * Adapter 2: Converts flat department portal extract rows (supporting DD/MM/YYYY dates)
 * into normalized v1.0.0 records without fabricating missing dates or unavailable checksums.
 */
export function adaptDepartmentPortalExtract(rawRow = {}) {
  if (!rawRow || typeof rawRow !== 'object') {
    throw new Error('Portal extract row must be an object.');
  }

  const kind = rawRow.recordKind || rawRow.entityType || ENTITY_TYPES.DOCUMENT;
  const publishedAt = normalizePortalDate(rawRow.published_date || rawRow.publishedAt);
  const retrievedAt = normalizePortalDate(rawRow.retrieved_at || rawRow.retrievedAt);
  const lastVerifiedDate =
    normalizePortalDate(rawRow.last_verified_date || rawRow.lastVerifiedDate) ||
    (retrievedAt ? retrievedAt.slice(0, 10) : '');

  const retrievalStatus = rawRow.retrieval_status || rawRow.retrievalStatus || 'verified';
  const provenance = createProvenance({
    sourceName: rawRow.source_name || rawRow.sourceName || '',
    sourceUrl: rawRow.portal_url || rawRow.sourceUrl || '',
    referenceNumber: rawRow.ref_no || rawRow.referenceNumber || '',
    publishedAt,
    retrievedAt,
    lastVerifiedDate,
    documentVersion: rawRow.doc_version || rawRow.documentVersion || '1.0.0',
    retrievalStatus,
    availabilityNote: rawRow.availability_note || rawRow.availabilityNote || '',
    checksum: rawRow.checksum ?? null,
  });

  if (kind === ENTITY_TYPES.EFFECTIVE_PERIOD) {
    return {
      adapter: 'department_portal_extract',
      record: sealRecord({
        id: rawRow.id || `per-${rawRow.ref_no || 'unknown'}`.toLowerCase(),
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id,
        schemaVersion: SCHEMA_VERSION,
        entityType: ENTITY_TYPES.EFFECTIVE_PERIOD,
        dataLayer: DATA_LAYERS.OFFICIAL,
        isOfficialFact: true,
        projectId: rawRow.project_id || rawRow.projectId || '',
        authorityId: rawRow.authority_id || rawRow.authorityId || '',
        periodType: rawRow.period_type || rawRow.periodType || 'rabi_rotation',
        season: rawRow.season || SEASONS.RABI,
        irrigationYear: rawRow.irrigation_year || rawRow.irrigationYear || '',
        effectiveFrom: normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom),
        effectiveTo: rawRow.effective_to || rawRow.effectiveTo
          ? normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo)
          : null,
        timezone: 'Asia/Kolkata',
        label: rawRow.label || rawRow.title || '',
        provenance,
        archivedHistory: [],
      }),
    };
  }

  if (kind === ENTITY_TYPES.LOCATION) {
    return {
      adapter: 'department_portal_extract',
      record: sealRecord({
        id: rawRow.id || `loc-${rawRow.ref_no || 'unknown'}`.toLowerCase(),
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id,
        schemaVersion: SCHEMA_VERSION,
        entityType: ENTITY_TYPES.LOCATION,
        dataLayer: DATA_LAYERS.OFFICIAL,
        isOfficialFact: true,
        projectId: rawRow.project_id || rawRow.projectId || '',
        stateCode: rawRow.state_code || rawRow.stateCode || '',
        stateName: rawRow.state_name || rawRow.stateName || '',
        district: rawRow.district || '',
        blockOrTaluka: rawRow.block_or_taluka || rawRow.blockOrTaluka || '',
        commandReachLabel: rawRow.command_reach_label || rawRow.commandReachLabel || '',
        notifiedVillagesCount: parseOptionalNumber(
          rawRow.notified_villages_count ?? rawRow.notifiedVillagesCount,
        ),
        notifiedCcaHectares: parseOptionalNumber(
          rawRow.notified_cca_hectares ?? rawRow.notifiedCcaHectares,
        ),
        mapLayer: normalizeMapLayer({
          layerId: rawRow.layer_id || rawRow.layerId || `${rawRow.id || 'layer'}-map`,
          layerTitle: rawRow.layer_title || rawRow.layerTitle || rawRow.title || '',
          sourceName: provenance.sourceName,
          sourceUrl: provenance.sourceUrl,
          referenceNumber: provenance.referenceNumber,
          scale: rawRow.map_scale || rawRow.scale || '',
          lastVerifiedDate,
          parcelApplicability: rawRow.parcel_applicability || rawRow.parcelApplicability,
          referralAuthorityId: rawRow.authority_id || rawRow.authorityId || '',
        }),
        provenance,
        archivedHistory: [],
      }),
    };
  }

  return {
    adapter: 'department_portal_extract',
    record: sealRecord({
      id: rawRow.id || `doc-${rawRow.ref_no || 'unknown'}`.toLowerCase(),
      logicalSeriesId: rawRow.logicalSeriesId || rawRow.id,
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isOfficialFact: true,
      projectId: rawRow.project_id || rawRow.projectId || '',
      authorityId: rawRow.authority_id || rawRow.authorityId || '',
      locationId: rawRow.location_id || rawRow.locationId || '',
      effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
      documentCategory:
        rawRow.document_category || rawRow.documentCategory || DOCUMENT_CATEGORIES.ROTATION_NOTICE,
      title: rawRow.title || '',
      summary: rawRow.summary || '',
      notifiedCcaHectares: parseOptionalNumber(
        rawRow.notified_cca_hectares ?? rawRow.notifiedCcaHectares,
      ),
      notifiedVillagesCount: parseOptionalNumber(
        rawRow.notified_villages_count ?? rawRow.notifiedVillagesCount,
      ),
      rotationIntervalDays: parseOptionalNumber(
        rawRow.rotation_interval_days ?? rawRow.rotationIntervalDays,
      ),
      effectiveFrom: normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom),
      effectiveTo:
        rawRow.effective_to || rawRow.effectiveTo
          ? normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo)
          : null,
      season: rawRow.season || SEASONS.RABI,
      ...(rawRow.revision_reason || rawRow.revisionReason
        ? { revisionReason: rawRow.revision_reason || rawRow.revisionReason }
        : {}),
      grievanceChannelRef: rawRow.grievance_channel_ref || rawRow.grievanceChannelRef || '',
      provenance,
      archivedHistory: [],
    }),
  };
}

function validateProvenanceFields(record, errors) {
  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing provenance object.');
    return;
  }
  if (!prov.sourceName || typeof prov.sourceName !== 'string' || !prov.sourceName.trim()) {
    errors.push('provenance.sourceName is required.');
  }
  if (record.dataLayer === DATA_LAYERS.OFFICIAL && !isOfficialGovernmentUrl(prov.sourceUrl)) {
    errors.push('Official records require an HTTPS government domain URL (.gov.in / .nic.in).');
  }
  if (!isValidIsoDateTime(prov.publishedAt)) {
    errors.push('provenance.publishedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidIsoDateTime(prov.retrievedAt)) {
    errors.push('provenance.retrievedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (prov.lastVerifiedDate && !isValidIsoDate(prov.lastVerifiedDate)) {
    errors.push('provenance.lastVerifiedDate must be a valid YYYY-MM-DD calendar date.');
  }
  if (
    isValidIsoDateTime(prov.publishedAt) &&
    isValidIsoDateTime(prov.retrievedAt) &&
    !isDateOrderValid(prov.publishedAt, prov.retrievedAt)
  ) {
    errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
  }
  if (!isValidSemver(prov.documentVersion)) {
    errors.push('provenance.documentVersion must be a semantic version (e.g. 1.0.0).');
  }
  if (!RETRIEVAL_STATUSES.includes(prov.retrievalStatus)) {
    errors.push(`provenance.retrievalStatus must be one of: ${RETRIEVAL_STATUSES.join(', ')}.`);
  }
  if (
    prov.retrievalStatus === 'verified' &&
    (!prov.checksum || !SHA256_HEX_RE.test(String(prov.checksum)))
  ) {
    errors.push('Verified official records must carry a valid 64-character SHA-256 checksum.');
  }
}

export function validateIrrigationRecord(record, dataset = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  if (!Object.values(ENTITY_TYPES).includes(record.entityType)) {
    errors.push(`Unsupported entityType "${record.entityType}".`);
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Record id is required.');
  }
  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push('Invalid dataLayer.');
  }
  if (record.dataLayer === DATA_LAYERS.OFFICIAL && record.isOfficialFact !== true) {
    errors.push('Official layer records must set isOfficialFact=true.');
  }
  if (record.dataLayer !== DATA_LAYERS.OFFICIAL && record.isOfficialFact === true) {
    errors.push('Derived and public submission layers cannot claim isOfficialFact=true.');
  }

  const forbiddenKeys = findForbiddenSensitiveKeys(record);
  if (forbiddenKeys.length > 0) {
    errors.push(`Forbidden PII/out-of-scope keys: ${forbiddenKeys.join(', ')}.`);
  }
  const piiTextHits = scanObjectForPiiText(record);
  if (piiTextHits.length > 0) {
    errors.push(`Personal/sensitive text detected at: ${piiTextHits.join(', ')}.`);
  }
  try {
    assertNoForbiddenOutOfScopeClaims(record);
  } catch (err) {
    errors.push(err.message);
  }

  validateProvenanceFields(record, errors);

  if (record.entityType === ENTITY_TYPES.AUTHORITY) {
    if (!record.name || !record.stateCode) {
      errors.push('Authority requires name and stateCode.');
    }
    if (!isOfficialGovernmentUrl(record.officialPortalUrl)) {
      errors.push('Authority officialPortalUrl must be an HTTPS government URL.');
    }
  }

  if (record.entityType === ENTITY_TYPES.LOCATION) {
    if (!record.stateCode || !record.district) {
      errors.push('Location requires stateCode and district.');
    }
    if (!record.mapLayer?.sourceName || !record.mapLayer?.scale) {
      errors.push('Location mapLayer must explicitly include sourceName and scale.');
    }
  }

  if (record.entityType === ENTITY_TYPES.EFFECTIVE_PERIOD) {
    const evalPeriod = evaluateEffectivePeriod(record);
    if (evalPeriod.status === 'missing_dates' || evalPeriod.status === 'invalid_range') {
      errors.push(`Effective period date error: ${evalPeriod.reason}`);
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    if (
      !record.projectId ||
      !Object.values(RECONCILIATION_STATES).includes(record.reconciliationState)
    ) {
      errors.push('Status record requires projectId and a valid reconciliationState.');
    }
  }

  if (record.entityType === ENTITY_TYPES.PROJECT) {
    if (!record.projectName || !record.authorityId || !record.locationId) {
      errors.push('Project record requires projectName, authorityId, and locationId.');
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    if (!record.title || !Object.values(DOCUMENT_CATEGORIES).includes(record.documentCategory)) {
      errors.push('Document requires title and valid documentCategory.');
    }
    if (record.effectiveFrom && !isValidIsoDateTime(record.effectiveFrom)) {
      errors.push('Document effectiveFrom must be a valid ISO date.');
    }
    if (record.effectiveTo && !isValidIsoDateTime(record.effectiveTo)) {
      errors.push('Document effectiveTo must be a valid ISO date.');
    }
    if (
      record.effectiveFrom &&
      record.effectiveTo &&
      !isDateOrderValid(record.effectiveFrom, record.effectiveTo)
    ) {
      errors.push('Document effectiveTo cannot precede effectiveFrom.');
    }
    if (
      Number.isNaN(record.notifiedCcaHectares) ||
      Number.isNaN(record.notifiedVillagesCount) ||
      Number.isNaN(record.rotationIntervalDays)
    ) {
      errors.push('Document numeric metrics must be non-negative numbers or null.');
    }
  }

  if (record.locationId && record.authorityId) {
    const loc = (dataset.locations || []).find((l) => l.id === record.locationId);
    const auth = (dataset.authorities || []).find((a) => a.id === record.authorityId);
    if (loc && auth) {
      const boundary = checkJurisdictionBoundary({
        location: loc,
        authority: auth,
        authorizedCrossDistrict: Boolean(record.authorizedCrossDistrict),
      });
      if (!boundary.withinBoundary) {
        errors.push(`Jurisdiction boundary mismatch (${boundary.boundaryStatus}): ${boundary.reason}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Ingests a batch of normalized or portal-extract records with validation, deduplication,
 * immutable version-collision protection, and archivedHistory[] preservation.
 */
export function ingestRecordsBatch(
  dataset,
  incomingItems = [],
  { role = ROLES.PUBLIC_VIEWER, referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  assertPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);

  const nextDataset = {
    ...dataset,
    authorities: [...(dataset.authorities || [])],
    locations: [...(dataset.locations || [])],
    effectivePeriods: [...(dataset.effectivePeriods || [])],
    documents: [...(dataset.documents || [])],
    statuses: [...(dataset.statuses || [])],
    projects: [...(dataset.projects || [])],
    auditLog: [...(dataset.auditLog || [])],
  };

  const accepted = [];
  const superseded = [];
  const duplicatesSkipped = [];
  const rejected = [];

  for (const rawItem of incomingItems) {
    let adapted;
    try {
      adapted =
        rawItem && rawItem.recordKind
          ? adaptDepartmentPortalExtract(rawItem).record
          : adaptNormalizedIrrigationRecord(rawItem).record;
    } catch (err) {
      rejected.push({ id: rawItem?.id || 'unknown', reasons: [err.message] });
      continue;
    }

    const validation = validateIrrigationRecord(adapted, nextDataset);
    if (!validation.valid) {
      rejected.push({ id: adapted.id || 'unknown', reasons: validation.errors });
      continue;
    }

    const collectionKey = COLLECTION_BY_ENTITY[adapted.entityType];
    const collection = nextDataset[collectionKey];
    const seriesId = adapted.logicalSeriesId || adapted.id;
    const existingIndex = collection.findIndex(
      (item) => (item.logicalSeriesId || item.id) === seriesId,
    );

    if (existingIndex === -1) {
      collection.push(adapted);
      accepted.push(adapted);
      continue;
    }

    const current = collection[existingIndex];
    const currentVer = current.provenance?.documentVersion || '1.0.0';
    const nextVer = adapted.provenance?.documentVersion || '1.0.0';
    const cmp = compareSemver(nextVer, currentVer);

    if (cmp === 0) {
      if (current.provenance?.checksum && current.provenance.checksum === adapted.provenance?.checksum) {
        duplicatesSkipped.push({
          id: adapted.id,
          dedupeKey: computeRecordDedupeKey(adapted),
          reason: 'duplicate_identical_checksum',
        });
      } else {
        rejected.push({
          id: adapted.id,
          reasons: [
            `immutable_version_collision: version ${nextVer} already exists for series "${seriesId}" with a different SHA-256 checksum.`,
          ],
        });
      }
      continue;
    }

    if (cmp < 0) {
      rejected.push({
        id: adapted.id,
        reasons: [
          `version_regression: incoming version ${nextVer} is older than active version ${currentVer}.`,
        ],
      });
      continue;
    }

    const archivedSnapshot = {
      ...current,
      effectiveTo: current.effectiveTo || adapted.effectiveFrom || referenceDate,
      provenance: {
        ...current.provenance,
        retrievalStatus: 'archived',
        supersededBy: adapted.id,
      },
    };
    delete archivedSnapshot.archivedHistory;

    const updatedRecord = sealRecord({
      ...adapted,
      provenance: {
        ...adapted.provenance,
        supersedesRecordId: current.id,
        previousChecksum: current.provenance?.checksum || null,
      },
      archivedHistory: [...(current.archivedHistory || []), archivedSnapshot],
    });

    collection[existingIndex] = updatedRecord;
    superseded.push({
      previousId: current.id,
      newId: updatedRecord.id,
      diffs: diffRecordVersions(current, updatedRecord),
    });
  }

  nextDataset.auditLog.push({
    id: `aud-ingest-${Date.now()}`,
    timestamp: `${referenceDate}T12:00:00Z`,
    actorRole: role,
    action: 'ingestion_batch_completed',
    targetId: 'batch',
    detail: `Accepted ${accepted.length}, Superseded ${superseded.length}, Duplicates skipped ${duplicatesSkipped.length}, Rejected ${rejected.length}.`,
  });

  return {
    dataset: nextDataset,
    accepted,
    superseded,
    duplicatesSkipped,
    rejected,
  };
}

/**
 * Detects active official disagreements on CCA hectares, notified villages, or rotation cycles
 * within the same irrigation project without auto-resolving either source.
 */
export function detectProjectConflicts(dataset) {
  const docsByProject = new Map();
  for (const doc of dataset.documents || []) {
    if (doc.dataLayer !== DATA_LAYERS.OFFICIAL) continue;
    if (doc.provenance?.retrievalStatus === 'unavailable' || doc.provenance?.retrievalStatus === 'withdrawn') {
      continue;
    }
    const list = docsByProject.get(doc.projectId) || [];
    list.push(doc);
    docsByProject.set(doc.projectId, list);
  }

  const conflicts = [];
  for (const [projectId, docs] of docsByProject.entries()) {
    const ccaValues = new Map();
    const villageCounts = new Map();
    const intervals = new Map();

    docs.forEach((doc) => {
      if (typeof doc.notifiedCcaHectares === 'number') {
        const list = ccaValues.get(doc.notifiedCcaHectares) || [];
        list.push(doc);
        ccaValues.set(doc.notifiedCcaHectares, list);
      }
      if (typeof doc.notifiedVillagesCount === 'number') {
        const list = villageCounts.get(doc.notifiedVillagesCount) || [];
        list.push(doc);
        villageCounts.set(doc.notifiedVillagesCount, list);
      }
      if (typeof doc.rotationIntervalDays === 'number') {
        const list = intervals.get(doc.rotationIntervalDays) || [];
        list.push(doc);
        intervals.set(doc.rotationIntervalDays, list);
      }
    });

    const conflictingAttributes = [];
    if (ccaValues.size > 1) conflictingAttributes.push('notifiedCcaHectares');
    if (villageCounts.size > 1) conflictingAttributes.push('notifiedVillagesCount');
    if (intervals.size > 1) conflictingAttributes.push('rotationIntervalDays');

    if (conflictingAttributes.length > 0) {
      conflicts.push({
        projectId,
        conflictingAttributes,
        documents: docs,
        documentIds: docs.map((d) => d.id),
        summary: `Official notices disagree on ${conflictingAttributes.join(', ')}. Displayed side-by-side without auto-resolution.`,
      });
    }
  }

  return conflicts;
}

export function assessRecordHealth(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, conflictingIds = new Set() } = {},
) {
  const prov = record?.provenance;
  const status = prov?.retrievalStatus;

  if (
    !prov ||
    !prov.sourceName ||
    !prov.sourceUrl ||
    !isValidIsoDateTime(prov.retrievedAt) ||
    !isValidSemver(prov.documentVersion) ||
    !prov.lastVerifiedDate ||
    !isValidIsoDate(prov.lastVerifiedDate)
  ) {
    return {
      status: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reason: 'Missing required source URL, retrieval timestamp, document version, or last-verified date.',
    };
  }

  if (status === 'unavailable' || status === 'withdrawn') {
    return {
      status: HEALTH_STATES.UNAVAILABLE,
      ageDays: null,
      reason: prov.availabilityNote || 'Official source document is unavailable or withdrawn.',
    };
  }

  if (conflictingIds.has(record.id) || conflictingIds.has(record.projectId)) {
    return {
      status: HEALTH_STATES.CONFLICTING,
      ageDays: null,
      reason: 'Active official records report conflicting command-area or rotation values.',
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const verMs = parseTimestampMs(prov.lastVerifiedDate);
  const ageDays = Number.isNaN(refMs) || Number.isNaN(verMs)
    ? null
    : Math.floor((refMs - verMs) / MS_PER_DAY);

  if (ageDays === null || ageDays < 0) {
    return {
      status: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      reason: 'Verification date exceeds reference date (clock skew check).',
    };
  }

  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: HEALTH_STATES.STALE,
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`,
    };
  }

  if (ageDays > REVIEW_DUE_SOON_DAYS) {
    return {
      status: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      reason: `Last verified ${ageDays} days ago (approaching ${STALE_AFTER_DAYS}-day stale threshold).`,
    };
  }

  return {
    status: HEALTH_STATES.HEALTHY,
    ageDays,
    reason: `Verified ${ageDays} days ago with valid SHA-256 checksum.`,
  };
}

export function runSourceHealthChecks(dataset, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const conflicts = detectProjectConflicts(dataset);
  const conflictingIds = new Set();
  conflicts.forEach((c) => {
    conflictingIds.add(c.projectId);
    c.documentIds.forEach((id) => conflictingIds.add(id));
  });

  const allRecords = [
    ...(dataset.authorities || []),
    ...(dataset.locations || []),
    ...(dataset.effectivePeriods || []),
    ...(dataset.documents || []),
    ...(dataset.statuses || []),
    ...(dataset.projects || []),
  ];

  const healthById = {};
  const counts = {
    [HEALTH_STATES.HEALTHY]: 0,
    [HEALTH_STATES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATES.STALE]: 0,
    [HEALTH_STATES.CONFLICTING]: 0,
    [HEALTH_STATES.UNAVAILABLE]: 0,
    [HEALTH_STATES.MISSING_PROVENANCE]: 0,
  };

  allRecords.forEach((rec) => {
    const assessment = assessRecordHealth(rec, { referenceDate, conflictingIds });
    healthById[rec.id] = assessment;
    counts[assessment.status] += 1;
  });

  return {
    referenceDate,
    conflicts,
    conflictingIds,
    healthById,
    counts,
    totalRecords: allRecords.length,
  };
}

export function createPublicSubmission(dataset, rawInput = {}) {
  const { projectId = '', submissionType = 'missing_notice_link', summary = '', referenceUrl = '' } =
    rawInput;

  const redactedSummary = redactSensitiveText(summary);
  if (!redactedSummary.sanitizedText || redactedSummary.sanitizedText.length < 8) {
    throw new Error('Submission summary must be at least 8 characters after sanitization.');
  }

  const normalizedUrl = referenceUrl.trim();
  if (normalizedUrl && !isOfficialGovernmentUrl(normalizedUrl)) {
    throw new Error('Optional reference URL must be an HTTPS official government domain.');
  }

  const duplicate = (dataset.publicSubmissions || []).find(
    (s) =>
      s.projectId === projectId &&
      s.summary.toLowerCase() === redactedSummary.sanitizedText.toLowerCase(),
  );
  if (duplicate) {
    throw new Error('Duplicate public submission already queued for this project.');
  }

  const submissionId = `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const reviewStatus = redactedSummary.hadSensitiveContent ? 'held_sensitive' : 'queued';
  const submission = {
    id: submissionId,
    projectId,
    dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
    verifiedOfficial: false,
    submissionType,
    summary: redactedSummary.sanitizedText,
    referenceUrl: normalizedUrl,
    submittedAt: dataset.referenceDate || CATALOG_REFERENCE_DATE,
    hadSensitiveContent: redactedSummary.hadSensitiveContent,
    status: reviewStatus,
  };

  const reviewItem = {
    id: `rev-${submissionId}`,
    category: redactedSummary.hadSensitiveContent ? 'sensitive_redaction_hold' : 'public_submission',
    projectId,
    targetRecordId: submissionId,
    summary: redactedSummary.sanitizedText,
    status: reviewStatus,
    priority: redactedSummary.hadSensitiveContent ? 'high' : 'medium',
    createdAt: submission.submittedAt,
    updatedAt: submission.submittedAt,
    notes: redactedSummary.hadSensitiveContent
      ? 'Automatically redacted sensitive content; queued under held_sensitive.'
      : 'Unverified public submission awaiting official source check.',
  };

  return {
    dataset: {
      ...dataset,
      publicSubmissions: [...(dataset.publicSubmissions || []), submission],
      reviewQueue: [...(dataset.reviewQueue || []), reviewItem],
      auditLog: [
        ...(dataset.auditLog || []),
        {
          id: `aud-${submissionId}`,
          timestamp: `${submission.submittedAt}T12:00:00Z`,
          actorRole: ROLES.PUBLIC_VIEWER,
          action: redactedSummary.hadSensitiveContent
            ? 'public_submission_redacted_hold'
            : 'public_submission_queued',
          targetId: reviewItem.id,
          detail: 'Queued unverified submission without altering official records.',
        },
      ],
    },
    submission,
    reviewItem,
  };
}

export function transitionEditorialReviewItem(
  dataset,
  { reviewId, nextStatus, actorRole = ROLES.PUBLIC_VIEWER, reviewerNote = '' } = {},
) {
  if (!REVIEW_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid review status "${nextStatus}".`);
  }
  const queue = dataset.reviewQueue || [];
  const index = queue.findIndex((item) => item.id === reviewId);
  if (index === -1) {
    throw new Error(`Review item "${reviewId}" not found.`);
  }

  const current = queue[index];
  if (!canTransitionReview(actorRole, current.status, nextStatus)) {
    throw new Error(
      `Role "${actorRole}" cannot transition review "${reviewId}" from "${current.status}" to "${nextStatus}".`,
    );
  }

  // Unresolved conflicts cannot be resolved until official records are reconciled.
  if (current.category === 'conflict' && nextStatus === 'resolved_applied') {
    const conflicts = detectProjectConflicts(dataset);
    if (conflicts.some((c) => c.projectId === current.projectId)) {
      throw new Error(
        'Cannot mark conflict resolved_applied while active official notices still disagree.',
      );
    }
  }

  const sanitizedNote = redactSensitiveText(reviewerNote).sanitizedText;
  const updated = {
    ...current,
    status: nextStatus,
    updatedAt: dataset.referenceDate || CATALOG_REFERENCE_DATE,
    notes: sanitizedNote || current.notes,
  };

  const nextQueue = [...queue];
  nextQueue[index] = updated;

  return {
    dataset: {
      ...dataset,
      reviewQueue: nextQueue,
      auditLog: [
        ...(dataset.auditLog || []),
        {
          id: `aud-rev-${Date.now()}`,
          timestamp: `${updated.updatedAt}T12:00:00Z`,
          actorRole,
          action: `review_${nextStatus}`,
          targetId: reviewId,
          detail: sanitizedNote || `Transitioned ${current.status} -> ${nextStatus}.`,
        },
      ],
    },
    reviewItem: updated,
  };
}
