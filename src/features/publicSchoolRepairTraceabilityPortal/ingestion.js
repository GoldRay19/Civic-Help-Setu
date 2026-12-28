/**
 * @file ingestion.js
 * @description Ingestion adapters, validation, jurisdiction boundary checks,
 * deduplication, immutable versioned change history, conflict detection,
 * source-health monitoring, and editorial review queue for Issue #5601.
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  ENTITY_TYPES,
  HEALTH_STATES,
  RETRIEVAL_STATUSES,
  REVIEW_STATUSES,
  REVIEW_DUE_SOON_DAYS,
  SCHEMA_VERSION,
  STALE_AFTER_DAYS,
  WORK_CATEGORIES,
  assertNoForbiddenDecisionClaims,
  checkJurisdictionBoundary,
  compareSemver,
  createProvenance,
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
  [ENTITY_TYPES.JURISDICTION]: 'jurisdictions',
  [ENTITY_TYPES.SCHOOL]: 'schools',
  [ENTITY_TYPES.SANCTIONED_WORK]: 'sanctionedWorks',
  [ENTITY_TYPES.PROCUREMENT_NOTICE]: 'procurementNotices',
  [ENTITY_TYPES.CONTRACTOR_DISCLOSURE]: 'contractorDisclosures',
  [ENTITY_TYPES.PROGRESS_CERTIFICATE]: 'progressCertificates',
  [ENTITY_TYPES.COMPLETION_RECORD]: 'completionRecords',
});

/**
 * Normalizes DD/MM/YYYY or ISO YYYY-MM-DD strings from portal extracts without guessing invalid dates.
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

function parseOptionalNonNegativeInr(value, { inLakhs = false } = {}) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return Number.NaN;
  return inLakhs ? Math.round(numeric * 100000) : Math.round(numeric);
}

/**
 * Adapter 1: Normalizes v0.9.0 / v1.0.0 feeds and seals canonical SHA-256 content hashes.
 */
export function adaptNormalizedSchoolGraphRecord(rawRecord) {
  const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(rawRecord);
  return {
    adapter: 'normalized_school_graph_feed',
    migrated,
    fromVersion,
    toVersion,
    record: sealRecord(record),
  };
}

/**
 * Adapter 2: Adapts flat state school education / Samagra Shiksha / e-Procurement extracts
 * into normalized v1.0.0 entities without fabricating missing dates or amounts.
 */
export function adaptStatePortalExtract(rawRow = {}) {
  if (!rawRow || typeof rawRow !== 'object') {
    throw new Error('Portal extract row must be an object.');
  }
  const kind = rawRow.recordKind || rawRow.entityType || ENTITY_TYPES.SANCTIONED_WORK;
  const publishedAt = normalizePortalDate(rawRow.published_date || rawRow.publishedAt);
  const retrievedAt = normalizePortalDate(rawRow.retrieved_at || rawRow.retrievedAt);
  const lastVerifiedDate =
    normalizePortalDate(rawRow.last_verified_date || rawRow.lastVerifiedDate) ||
    (retrievedAt ? retrievedAt.slice(0, 10) : '');

  const provenance = createProvenance({
    sourceName: rawRow.source_name || rawRow.sourceName || '',
    sourceUrl: rawRow.portal_url || rawRow.sourceUrl || '',
    referenceNumber:
      rawRow.ref_no ||
      rawRow.referenceNumber ||
      rawRow.sanction_order_no ||
      rawRow.tender_ref ||
      rawRow.work_order_no ||
      rawRow.cert_no ||
      '',
    publishedAt,
    retrievedAt,
    lastVerifiedDate,
    documentVersion: rawRow.doc_version || rawRow.documentVersion || '1.0.0',
    retrievalStatus: rawRow.retrieval_status || rawRow.retrievalStatus || 'verified',
    availabilityNote: rawRow.availability_note || rawRow.availabilityNote || '',
  });

  if (kind === ENTITY_TYPES.PROCUREMENT_NOTICE) {
    return {
      adapter: 'state_education_portal_extract',
      migrated: false,
      record: sealRecord({
        id: rawRow.id || `proc-${rawRow.tender_ref || 'unknown'}`.toLowerCase(),
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `proc-${rawRow.tender_ref}`,
        schemaVersion: SCHEMA_VERSION,
        entityType: ENTITY_TYPES.PROCUREMENT_NOTICE,
        dataLayer: DATA_LAYERS.OFFICIAL,
        isOfficialFact: true,
        sanctionedWorkId: rawRow.sanctioned_work_id || rawRow.sanctionedWorkId || '',
        schoolId: rawRow.school_id || rawRow.schoolId || '',
        authorityId: rawRow.authority_id || rawRow.authorityId || '',
        jurisdictionId: rawRow.jurisdiction_id || rawRow.jurisdictionId || '',
        tenderReferenceNumber: rawRow.tender_ref || rawRow.tenderReferenceNumber || '',
        procurementMethod: rawRow.procurement_method || rawRow.procurementMethod || 'open_e_tender',
        publishedAt,
        bidClosingDate: normalizePortalDate(rawRow.bid_closing_date) || null,
        awardDate: normalizePortalDate(rawRow.award_date) || null,
        effectiveFrom: publishedAt || null,
        effectiveTo: null,
        estimatedTenderValueInr: parseOptionalNonNegativeInr(rawRow.estimated_value_inr),
        awardedContractValueInr: parseOptionalNonNegativeInr(rawRow.awarded_value_inr),
        procurementStatus: rawRow.procurement_status || 'awarded',
        versionCode: rawRow.version_code || `v${provenance.documentVersion}`,
        provenance,
        archivedHistory: [],
      }),
    };
  }

  if (kind === ENTITY_TYPES.PROGRESS_CERTIFICATE) {
    const pct =
      rawRow.physical_progress_pct === null ||
      rawRow.physical_progress_pct === undefined ||
      rawRow.physical_progress_pct === ''
        ? null
        : Number(rawRow.physical_progress_pct);
    return {
      adapter: 'state_education_portal_extract',
      migrated: false,
      record: sealRecord({
        id: rawRow.id || `prog-${rawRow.cert_no || 'unknown'}`.toLowerCase(),
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `prog-${rawRow.cert_no}`,
        schemaVersion: SCHEMA_VERSION,
        entityType: ENTITY_TYPES.PROGRESS_CERTIFICATE,
        dataLayer: DATA_LAYERS.OFFICIAL,
        isOfficialFact: true,
        sanctionedWorkId: rawRow.sanctioned_work_id || rawRow.sanctionedWorkId || '',
        contractorDisclosureId: rawRow.contractor_disclosure_id || rawRow.contractorDisclosureId || '',
        schoolId: rawRow.school_id || rawRow.schoolId || '',
        authorityId: rawRow.authority_id || rawRow.authorityId || '',
        jurisdictionId: rawRow.jurisdiction_id || rawRow.jurisdictionId || '',
        certificateNumber: rawRow.cert_no || rawRow.certificateNumber || '',
        milestoneStage: rawRow.milestone_stage || rawRow.milestoneStage || '',
        inspectionDate: normalizePortalDate(rawRow.inspection_date) || null,
        effectiveDate: normalizePortalDate(rawRow.effective_date || rawRow.inspection_date) || null,
        physicalProgressPct: pct,
        certifiedBillAmountInr: parseOptionalNonNegativeInr(rawRow.certified_bill_inr),
        isEstimatedProgress: Boolean(rawRow.is_estimated_progress),
        qualityCheckOutcome: rawRow.quality_outcome || '',
        remarksSummary: rawRow.remarks || '',
        versionCode: rawRow.version_code || `v${provenance.documentVersion}`,
        provenance,
        archivedHistory: [],
      }),
    };
  }

  if (kind === ENTITY_TYPES.COMPLETION_RECORD) {
    return {
      adapter: 'state_education_portal_extract',
      migrated: false,
      record: sealRecord({
        id: rawRow.id || `comp-${rawRow.cert_no || 'unknown'}`.toLowerCase(),
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `comp-${rawRow.cert_no}`,
        schemaVersion: SCHEMA_VERSION,
        entityType: ENTITY_TYPES.COMPLETION_RECORD,
        dataLayer: DATA_LAYERS.OFFICIAL,
        isOfficialFact: true,
        sanctionedWorkId: rawRow.sanctioned_work_id || rawRow.sanctionedWorkId || '',
        contractorDisclosureId: rawRow.contractor_disclosure_id || rawRow.contractorDisclosureId || '',
        schoolId: rawRow.school_id || rawRow.schoolId || '',
        authorityId: rawRow.authority_id || rawRow.authorityId || '',
        jurisdictionId: rawRow.jurisdiction_id || rawRow.jurisdictionId || '',
        completionCertificateNumber: rawRow.cert_no || rawRow.completionCertificateNumber || '',
        completionType: rawRow.completion_type || 'final',
        completionDate: normalizePortalDate(rawRow.completion_date) || null,
        effectiveDate: normalizePortalDate(rawRow.effective_date || rawRow.completion_date) || null,
        finalCertifiedExpenditureInr: parseOptionalNonNegativeInr(rawRow.final_expenditure_inr),
        handoverToSchoolStatus: rawRow.handover_status || '',
        punchListPending: Boolean(rawRow.punch_list_pending),
        linkedProgressCertificateIds: Array.isArray(rawRow.linked_progress_ids)
          ? rawRow.linked_progress_ids
          : [],
        versionCode: rawRow.version_code || `v${provenance.documentVersion}`,
        provenance,
        archivedHistory: [],
      }),
    };
  }

  const inLakhs = Boolean(rawRow.amounts_in_lakhs);
  return {
    adapter: 'state_education_portal_extract',
    migrated: false,
    record: sealRecord({
      id: rawRow.id || `work-${rawRow.sanction_order_no || 'unknown'}`.toLowerCase(),
      logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `work-${rawRow.sanction_order_no}`,
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.SANCTIONED_WORK,
      dataLayer: DATA_LAYERS.OFFICIAL,
      isOfficialFact: true,
      schoolId: rawRow.school_id || rawRow.schoolId || '',
      authorityId: rawRow.authority_id || rawRow.authorityId || '',
      jurisdictionId: rawRow.jurisdiction_id || rawRow.jurisdictionId || '',
      schemeName: rawRow.scheme_name || rawRow.schemeName || 'Samagra Shiksha Civil Works',
      financialYear: rawRow.financial_year || rawRow.financialYear || '',
      workCategory: Object.values(WORK_CATEGORIES).includes(rawRow.work_category)
        ? rawRow.work_category
        : WORK_CATEGORIES.CLASSROOM_ROOF_REPAIR,
      workTitle: rawRow.work_title || rawRow.workTitle || '',
      sanctionOrderNumber: rawRow.sanction_order_no || rawRow.sanctionOrderNumber || '',
      sanctionDate: normalizePortalDate(rawRow.sanction_date || rawRow.published_date) || null,
      effectiveFrom: normalizePortalDate(rawRow.effective_from || rawRow.effective_date) || publishedAt || null,
      effectiveTo: normalizePortalDate(rawRow.effective_to) || null,
      sanctionedAmountInr: parseOptionalNonNegativeInr(rawRow.sanctioned_amount, { inLakhs }),
      releasedAmountInr: parseOptionalNonNegativeInr(rawRow.released_amount, { inLakhs }),
      utilizedAmountInr: parseOptionalNonNegativeInr(rawRow.utilized_amount, { inLakhs }),
      estimatedUnitRateCostInr: parseOptionalNonNegativeInr(rawRow.estimated_unit_cost, { inLakhs }),
      unitRateBasis: rawRow.unit_rate_basis || '',
      workStatus: rawRow.work_status || 'sanctioned',
      revisionReason: rawRow.revision_reason || '',
      versionCode: rawRow.version_code || `v${provenance.documentVersion}`,
      provenance,
      archivedHistory: [],
    }),
  };
}

export function computeRecordDedupeKey(record) {
  const ref =
    record.sanctionOrderNumber ||
    record.tenderReferenceNumber ||
    record.workOrderNumber ||
    record.certificateNumber ||
    record.completionCertificateNumber ||
    record.udiseCode ||
    record.provenance?.referenceNumber ||
    record.id;
  const ver = record.provenance?.documentVersion || '1.0.0';
  const eff = record.effectiveFrom || record.effectiveDate || '';
  return `${record.entityType}::${record.logicalSeriesId || record.id}::${ref}::${ver}::${eff}`;
}

export function validateRecordForIngestion(record, dataset = {}) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
  }

  // 1. Out-of-scope claims & PII blocking
  try {
    assertNoForbiddenDecisionClaims(record, record.id || 'record');
  } catch (err) {
    errors.push(err.message);
  }
  const forbiddenKeys = findForbiddenSensitiveKeys(record);
  if (forbiddenKeys.length > 0) {
    errors.push(`Forbidden personal/sensitive keys detected: ${forbiddenKeys.join(', ')}`);
  }
  const textPii = scanObjectForPiiText(record);
  if (textPii.length > 0) {
    errors.push(
      `Personal/sensitive text detected at ${textPii.map((t) => `${t.path} (${t.findings.join('/')})`).join('; ')}`,
    );
  }

  // 2. Entity & provenance validation
  if (!COLLECTION_BY_ENTITY[record.entityType]) {
    errors.push(`Unsupported entityType "${record.entityType}".`);
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Missing record id.');
  }
  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing provenance block.');
  } else {
    if (!prov.sourceName) errors.push('Missing provenance.sourceName.');
    if (!isOfficialGovernmentUrl(prov.sourceUrl)) {
      errors.push('provenance.sourceUrl must be a valid HTTPS .gov.in/.nic.in/.edu.in/.ac.in URL.');
    }
    if (!isValidSemver(prov.documentVersion)) {
      errors.push('provenance.documentVersion must be valid semver (e.g. 1.0.0).');
    }
    if (!RETRIEVAL_STATUSES.includes(prov.retrievalStatus)) {
      errors.push(`Invalid provenance.retrievalStatus "${prov.retrievalStatus}".`);
    }
    if (prov.publishedAt && !isValidIsoDateTime(prov.publishedAt)) {
      errors.push('Invalid provenance.publishedAt date.');
    }
    if (prov.retrievedAt && !isValidIsoDateTime(prov.retrievedAt)) {
      errors.push('Invalid provenance.retrievedAt date.');
    }
    if (prov.lastVerifiedDate && !isValidIsoDate(prov.lastVerifiedDate)) {
      errors.push('Invalid provenance.lastVerifiedDate (expected YYYY-MM-DD).');
    }
    if (prov.publishedAt && prov.retrievedAt) {
      const pubMs = parseTimestampMs(prov.publishedAt);
      const retMs = parseTimestampMs(prov.retrievedAt);
      if (!Number.isNaN(pubMs) && !Number.isNaN(retMs) && retMs < pubMs) {
        errors.push('provenance.retrievedAt cannot precede provenance.publishedAt.');
      }
    }
  }

  // 3. Entity-specific checks
  if (record.entityType === ENTITY_TYPES.SANCTIONED_WORK) {
    if (!record.schoolId || !record.workTitle || !record.sanctionOrderNumber) {
      errors.push('Sanctioned work requires schoolId, workTitle, and sanctionOrderNumber.');
    }
    for (const numField of [
      'sanctionedAmountInr',
      'releasedAmountInr',
      'utilizedAmountInr',
      'estimatedUnitRateCostInr',
    ]) {
      const val = record[numField];
      if (val !== null && val !== undefined && (typeof val !== 'number' || Number.isNaN(val) || val < 0)) {
        errors.push(`${numField} must be a non-negative number or null.`);
      }
    }
  }

  if (record.entityType === ENTITY_TYPES.PROGRESS_CERTIFICATE) {
    if (!record.sanctionedWorkId || !record.certificateNumber) {
      errors.push('Progress certificate requires sanctionedWorkId and certificateNumber.');
    }
    if (
      record.physicalProgressPct !== null &&
      record.physicalProgressPct !== undefined &&
      (typeof record.physicalProgressPct !== 'number' ||
        Number.isNaN(record.physicalProgressPct) ||
        record.physicalProgressPct < 0 ||
        record.physicalProgressPct > 100)
    ) {
      errors.push('physicalProgressPct must be between 0 and 100.');
    }
  }

  // 4. Jurisdiction boundary check when school/authority/jurisdiction are present
  if (record.authorityId && record.jurisdictionId && Array.isArray(dataset.authorities)) {
    const auth = dataset.authorities.find((a) => a.id === record.authorityId);
    const jur = (dataset.jurisdictions || []).find((j) => j.id === record.jurisdictionId);
    const school = record.schoolId
      ? (dataset.schools || []).find((s) => s.id === record.schoolId)
      : null;
    const schoolJur = school
      ? (dataset.jurisdictions || []).find((j) => j.id === school.jurisdictionId)
      : jur;
    if (auth && schoolJur) {
      const boundary = checkJurisdictionBoundary({
        schoolJurisdiction: schoolJur,
        authority: auth,
        targetJurisdiction: jur,
        authorizedCrossDistrictTransfer: Boolean(record.authorizedCrossDistrictTransfer),
      });
      if (!boundary.withinBoundary) {
        errors.push(`Jurisdiction boundary violation (${boundary.boundaryStatus}): ${boundary.reasons.join(' ')}`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes field-level diff between an archived version and current active record.
 */
export function diffRecordVersions(priorRecord, currentRecord) {
  if (!priorRecord || !currentRecord) return [];
  const ignored = new Set([
    'id',
    'provenance',
    'archivedHistory',
    'versionCode',
    'effectiveFrom',
    'effectiveTo',
    'migratedFromVersion',
  ]);
  const allKeys = new Set([...Object.keys(priorRecord), ...Object.keys(currentRecord)]);
  const diffs = [];
  for (const key of Array.from(allKeys).sort()) {
    if (ignored.has(key)) continue;
    const prevVal = priorRecord[key];
    const nextVal = currentRecord[key];
    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      diffs.push({
        field: key,
        previousValue: prevVal ?? null,
        currentValue: nextVal ?? null,
      });
    }
  }
  if (priorRecord.provenance?.documentVersion !== currentRecord.provenance?.documentVersion) {
    diffs.push({
      field: 'documentVersion',
      previousValue: priorRecord.provenance?.documentVersion || null,
      currentValue: currentRecord.provenance?.documentVersion || null,
    });
  }
  return diffs;
}

/**
 * Ingests records with validation, deduplication, immutable version collision guards,
 * and automatic archival of superseded versions.
 */
export function ingestRecordsBatch(dataset, incomingRecords = [], { role = ROLES.EDITOR } = {}) {
  assertPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);

  const nextDataset = {
    ...dataset,
    authorities: [...(dataset.authorities || [])],
    jurisdictions: [...(dataset.jurisdictions || [])],
    schools: [...(dataset.schools || [])],
    sanctionedWorks: [...(dataset.sanctionedWorks || [])],
    procurementNotices: [...(dataset.procurementNotices || [])],
    contractorDisclosures: [...(dataset.contractorDisclosures || [])],
    progressCertificates: [...(dataset.progressCertificates || [])],
    completionRecords: [...(dataset.completionRecords || [])],
    communitySubmissions: [...(dataset.communitySubmissions || [])],
  };

  const accepted = [];
  const superseded = [];
  const duplicatesSkipped = [];
  const rejected = [];

  for (const raw of incomingRecords) {
    let sealed;
    try {
      const adapted = adaptNormalizedSchoolGraphRecord(raw);
      sealed = adapted.record;
    } catch (err) {
      rejected.push({ id: raw?.id || 'unknown', reasons: [err.message] });
      continue;
    }

    const validation = validateRecordForIngestion(sealed, nextDataset);
    if (!validation.valid) {
      rejected.push({ id: sealed.id, reasons: validation.errors });
      continue;
    }

    const colName = COLLECTION_BY_ENTITY[sealed.entityType];
    const collection = nextDataset[colName];
    const seriesId = sealed.logicalSeriesId || sealed.id;
    const dedupeKey = computeRecordDedupeKey(sealed);

    const existingIdx = collection.findIndex(
      (item) => (item.logicalSeriesId || item.id) === seriesId,
    );

    if (existingIdx === -1) {
      collection.push(sealed);
      accepted.push({ id: sealed.id, entityType: sealed.entityType, dedupeKey, action: 'inserted' });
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
          reasons: [
            `immutable_version_collision: version ${sealed.provenance.documentVersion} already exists with a different content hash.`,
          ],
        });
      }
      continue;
    }

    if (cmp < 0) {
      rejected.push({
        id: sealed.id,
        reasons: [
          `version_regression: incoming ${sealed.provenance.documentVersion} is older than active ${current.provenance.documentVersion}.`,
        ],
      });
      continue;
    }

    // Higher semver: archive active snapshot into immutable archivedHistory[]
    const archivedSnapshot = {
      ...current,
      effectiveTo: current.effectiveTo || sealed.effectiveFrom || sealed.effectiveDate || null,
      provenance: {
        ...current.provenance,
        retrievalStatus: 'archived',
        supersededBy: sealed.id,
      },
    };
    const nextArchivedHistory = [...(current.archivedHistory || []), archivedSnapshot];
    const activatedRecord = sealRecord({
      ...sealed,
      archivedHistory: nextArchivedHistory,
      provenance: {
        ...sealed.provenance,
        supersedesRecordId: current.id,
        previousContentHash: current.provenance?.contentHash || null,
      },
    });

    collection[existingIdx] = activatedRecord;
    superseded.push({
      previousId: current.id,
      newId: activatedRecord.id,
      logicalSeriesId: seriesId,
      diffs: diffRecordVersions(current, activatedRecord),
    });
    accepted.push({
      id: activatedRecord.id,
      entityType: activatedRecord.entityType,
      dedupeKey,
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
 * Evaluates source health for an individual official record against referenceDate.
 */
export function assessRecordHealth(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, isConflicting = false } = {},
) {
  const prov = record?.provenance;
  const hasUrl = Boolean(prov?.sourceUrl && isOfficialGovernmentUrl(prov.sourceUrl));
  const hasVerified = Boolean(prov?.lastVerifiedDate && isValidIsoDate(prov.lastVerifiedDate));
  const hasSemver = Boolean(prov?.documentVersion && isValidSemver(prov.documentVersion));

  if (!prov || !hasUrl || !hasVerified || !hasSemver || prov.retrievalStatus === 'missing_provenance') {
    return {
      recordId: record?.id || 'unknown',
      entityType: record?.entityType || 'unknown',
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      lastVerifiedDate: prov?.lastVerifiedDate || '',
      reason: 'Missing valid official HTTPS portal URL, lastVerifiedDate, or semver.',
    };
  }

  if (isConflicting) {
    return {
      recordId: record.id,
      entityType: record.entityType,
      healthState: HEALTH_STATES.CONFLICTING,
      ageDays: null,
      lastVerifiedDate: prov.lastVerifiedDate,
      reason: 'Active official disclosures disagree on figures or completion status.',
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
      reason: 'Verification timestamp is ahead of reference date (clock skew check required).',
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
    reason: `Verified ${ageDays} days ago against official portal.`,
  };
}

/**
 * Detects cross-source official conflicts within the dataset without guessing a winner.
 */
export function detectDatasetConflicts(dataset) {
  const conflicts = [];
  const worksByGroup = new Map();

  for (const work of dataset.sanctionedWorks || []) {
    const key = `${work.schoolId}::${work.workCategory}::${work.financialYear}`;
    if (!worksByGroup.has(key)) worksByGroup.set(key, []);
    worksByGroup.get(key).push(work);
  }

  for (const [groupKey, groupWorks] of worksByGroup.entries()) {
    if (groupWorks.length > 1) {
      const amounts = new Set(groupWorks.map((w) => w.sanctionedAmountInr));
      const statuses = new Set(groupWorks.map((w) => w.workStatus));
      if (amounts.size > 1 || statuses.size > 1) {
        conflicts.push({
          conflictId: `conflict-work-${groupKey}`,
          schoolId: groupWorks[0].schoolId,
          conflictType: 'budget_and_status_mismatch',
          recordIds: groupWorks.map((w) => w.id),
          summary: `Multiple active official disclosures for ${groupWorks[0].workCategory} (${groupWorks[0].financialYear}) report differing sanctioned amounts (${groupWorks.map((w) => w.sanctionedAmountInr).join(' vs ')}) or statuses (${groupWorks.map((w) => w.workStatus).join(' vs ')}).`,
          citations: groupWorks.map((w) => ({
            recordId: w.id,
            sourceName: w.provenance?.sourceName || '',
            referenceNumber: w.sanctionOrderNumber,
            sourceUrl: w.provenance?.sourceUrl || '',
            lastVerifiedDate: w.provenance?.lastVerifiedDate || '',
          })),
        });
      }
    }
  }

  // Also detect completion record claiming provisional/final while progress < 100%
  for (const comp of dataset.completionRecords || []) {
    if (['provisional', 'final', 'substantive'].includes(comp.completionType)) {
      const linkedProgress = (dataset.progressCertificates || []).filter((p) =>
        (comp.linkedProgressCertificateIds || []).includes(p.id),
      );
      const maxPct = linkedProgress.reduce(
        (acc, p) => (typeof p.physicalProgressPct === 'number' ? Math.max(acc, p.physicalProgressPct) : acc),
        0,
      );
      if (linkedProgress.length > 0 && maxPct < 100 && comp.punchListPending) {
        conflicts.push({
          conflictId: `conflict-comp-${comp.id}`,
          schoolId: comp.schoolId,
          conflictType: 'completion_vs_progress_discrepancy',
          recordIds: [comp.id, ...linkedProgress.map((p) => p.id)],
          summary: `Completion notice (${comp.completionCertificateNumber}) reports ${comp.completionType} completion while linked measurement certificate reports ${maxPct}% physical progress.`,
          citations: [
            {
              recordId: comp.id,
              sourceName: comp.provenance?.sourceName || '',
              referenceNumber: comp.completionCertificateNumber,
              sourceUrl: comp.provenance?.sourceUrl || '',
              lastVerifiedDate: comp.provenance?.lastVerifiedDate || '',
            },
          ],
        });
      }
    }
  }

  return conflicts;
}

export function runSourceHealthChecks(dataset, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const conflicts = detectDatasetConflicts(dataset);
  const conflictingRecordIds = new Set(conflicts.flatMap((c) => c.recordIds));

  const allOfficialRecords = [
    ...(dataset.authorities || []),
    ...(dataset.jurisdictions || []),
    ...(dataset.schools || []),
    ...(dataset.sanctionedWorks || []),
    ...(dataset.procurementNotices || []),
    ...(dataset.contractorDisclosures || []),
    ...(dataset.progressCertificates || []),
    ...(dataset.completionRecords || []),
  ];

  const checks = allOfficialRecords.map((rec) =>
    assessRecordHealth(rec, {
      referenceDate,
      isConflicting: conflictingRecordIds.has(rec.id),
    }),
  );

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
    const existing = overrideById.get(id);
    items.push(
      existing || {
        id,
        category: 'conflict',
        schoolId: conflict.schoolId,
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
      const existing = overrideById.get(id);
      items.push(
        existing || {
          id,
          category: 'stale_record',
          schoolId: '',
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
      const existing = overrideById.get(id);
      items.push(
        existing || {
          id,
          category: 'unavailable_source',
          schoolId: '',
          targetRecordIds: [check.recordId],
          status: 'needs_official_source',
          summary: `${check.entityType} (${check.recordId}): ${check.reason}`,
          citations: [],
          createdAt: referenceDate,
          lastReviewedAt: check.lastVerifiedDate || referenceDate,
        },
      );
    }
  }

  for (const sub of dataset.communitySubmissions || []) {
    const id = `rev-comm-${sub.id}`;
    const existing = overrideById.get(id);
    const held = Array.isArray(sub.redactionFindings) && sub.redactionFindings.length > 0;
    items.push(
      existing || {
        id,
        category: held ? 'sensitive_redaction_hold' : 'community_observation',
        schoolId: sub.schoolId,
        targetRecordIds: [sub.id],
        status: held ? 'held_sensitive' : 'queued',
        summary: sub.summary,
        citations: sub.citedOfficialUrl
          ? [{ sourceUrl: sub.citedOfficialUrl, referenceNumber: 'Community Cited Link' }]
          : [],
        createdAt: sub.submittedAt || referenceDate,
        lastReviewedAt: sub.submittedAt || referenceDate,
      },
    );
  }

  return items;
}

export function createCommunityObservation({
  schoolId,
  workSeriesId = '',
  category = 'field_observation',
  summary = '',
  citedOfficialUrl = '',
  submittedAt = CATALOG_REFERENCE_DATE,
} = {}) {
  if (!schoolId) throw new Error('Select a school before submitting a community observation.');
  const redaction = redactSensitiveText(summary, { max: 1000, multiline: true });
  if (!redaction.sanitizedText.trim()) {
    throw new Error('Observation summary cannot be empty.');
  }
  if (citedOfficialUrl && !isOfficialGovernmentUrl(citedOfficialUrl)) {
    throw new Error('Optional cited URL must be a valid HTTPS .gov.in/.nic.in/.edu.in/.ac.in link.');
  }

  return {
    id: `comm-${Date.now().toString(36)}`,
    dataLayer: DATA_LAYERS.COMMUNITY,
    verifiedOfficial: false,
    schoolId,
    workSeriesId,
    category,
    submittedAt: isValidIsoDate(submittedAt) ? submittedAt : CATALOG_REFERENCE_DATE,
    summary: redaction.sanitizedText,
    citedOfficialUrl: citedOfficialUrl || '',
    redactionFindings: redaction.findings,
    status: redaction.hadSensitiveContent ? 'held_sensitive' : 'pending_review',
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
    throw new Error(`Invalid review status "${nextStatus}".`);
  }
  const target = reviewItems.find((r) => r.id === itemId);
  if (!target) {
    throw new Error(`Editorial review item "${itemId}" not found.`);
  }
  if (!canTransitionReview(role, target.status, nextStatus)) {
    throw new Error(
      `Role "${role}" cannot transition item from "${target.status}" to "${nextStatus}".`,
    );
  }
  const cleanNote = redactSensitiveText(reviewerNote, { max: 400, multiline: false });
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
