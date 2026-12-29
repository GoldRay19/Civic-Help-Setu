/**
 * @file ingestion.js
 * @description Source adapters, schema/date/jurisdiction validation, SHA-256
 * deduplication, immutable version superseding with archivedHistory[], explicit
 * stale/unavailable/conflicting/missing-provenance detection, privacy-safe user
 * observation intake (segregated from official records), and human editorial
 * review queue with guarded status transitions (#5626).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  HEALTH_STATES,
  REVIEW_CATEGORIES,
  REVIEW_DUE_SOON_DAYS,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  STALE_AFTER_DAYS,
  assertNoForbiddenOutOfScopeClaims,
  compareSemver,
  createProvenance,
  diffRecordVersions,
  isNonEmptyString,
  isValidIsoDate,
  isValidIsoDateTime,
  isValidSemver,
  matchJurisdictionScope,
  migrateRecordToCurrentVersion,
  normalizeEffectivePeriod,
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
  isOfficialPortalUrl,
  normalizeRole,
  redactSensitiveText,
  scanObjectForSensitiveText,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

const COLLECTION_BY_ENTITY = Object.freeze({
  [ENTITY_TYPES.JURISDICTION]: 'jurisdictions',
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.PROGRAMME]: 'programmes',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.STATUS]: 'statuses',
});

const LEGAL_AMBIGUITY_REGEX =
  /\b(?:court|stay order|writ|injunction|encroachment title|ownership dispute|litigation|buffer boundary dispute|tribunal|ngt)\b/i;

/**
 * Normalizes DD/MM/YYYY or ISO YYYY-MM-DD/ISO-8601 strings without inventing invalid dates.
 */
export function normalizePortalDate(raw) {
  if (!isNonEmptyString(raw)) return '';
  const trimmed = raw.trim();
  if (isValidIsoDateTime(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) {
    const candidate = `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    return isValidIsoDate(candidate) ? candidate : '';
  }
  return '';
}

function isoDayBefore(isoDate) {
  if (!isValidIsoDate(isoDate)) return '';
  const ms = Date.parse(`${isoDate}T00:00:00.000Z`) - MS_PER_DAY;
  return new Date(ms).toISOString().slice(0, 10);
}

export function buildEntityIndex(dataset) {
  const byId = new Map();
  for (const collection of Object.values(COLLECTION_BY_ENTITY)) {
    const items = Array.isArray(dataset?.[collection]) ? dataset[collection] : [];
    for (const item of items) {
      if (item && item.id) byId.set(item.id, item);
    }
  }
  return byId;
}

/**
 * Adapter 1: Normalizes v0.9.0 / v1.0.0 JSON records and seals SHA-256 checksum/contentHash.
 */
export function adaptNormalizedLakeRecord(rawRecord) {
  const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(rawRecord);
  return {
    adapter: 'normalized_lake_feed',
    migrated,
    fromVersion,
    toVersion,
    record: sealRecord(record),
  };
}

/**
 * Adapter 2: Normalizes flat municipal works contract, SPCB water quality, or access notice
 * portal rows into v1.0.0 entities without fabricating missing sample dates, URLs, or periods.
 */
export function adaptPortalExtractRow(rawRow = {}) {
  if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
    throw new Error('Portal extract row must be a plain object.');
  }
  const entityType = rawRow.recordKind || rawRow.entityType || ENTITY_TYPES.DOCUMENT;
  const publishedAt = normalizePortalDate(rawRow.published_date || rawRow.publishedAt);
  const retrievedAt = normalizePortalDate(rawRow.retrieved_at || rawRow.retrievedAt);
  const reviewDate =
    normalizePortalDate(rawRow.review_date || rawRow.reviewDate || rawRow.lastVerifiedDate) ||
    (retrievedAt ? retrievedAt.slice(0, 10) : '');

  const provenance = createProvenance({
    sourceName: rawRow.source_name || rawRow.sourceName || '',
    sourceUrl: rawRow.portal_url || rawRow.sourceUrl || '',
    referenceNumber: rawRow.ref_no || rawRow.referenceNumber || rawRow.contract_no || '',
    publishedAt,
    retrievedAt,
    reviewDate,
    documentVersion: rawRow.doc_version || rawRow.documentVersion || '1.0.0',
    retrievalStatus: rawRow.retrieval_status || rawRow.retrievalStatus || 'verified',
    availabilityNote: rawRow.availability_note || rawRow.availabilityNote || '',
    checksum: rawRow.checksum || '',
    checksumUnavailableReason: rawRow.checksum_unavailable_reason || rawRow.checksumUnavailableReason || '',
  });

  const base = {
    schemaVersion: SCHEMA_VERSION,
    entityType,
    id: rawRow.id || '',
    logicalSeriesId: rawRow.logical_series_id || rawRow.logicalSeriesId || rawRow.id || '',
    dataLayer: DATA_LAYERS.OFFICIAL,
    authorityId: rawRow.authority_id || rawRow.authorityId || '',
    programmeId: rawRow.programme_id || rawRow.programmeId || '',
    jurisdictionId: rawRow.jurisdiction_id || rawRow.jurisdictionId || '',
    archivedHistory: [],
    provenance,
  };

  if (entityType === ENTITY_TYPES.DOCUMENT) {
    const docType = rawRow.document_type || rawRow.documentType || DOCUMENT_TYPES.RESTORATION_NOTICE;
    const effectivePeriod = normalizeEffectivePeriod({
      startDate: normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom || ''),
      endDate: normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo || ''),
      periodKind: rawRow.period_kind || rawRow.periodKind || 'notice_window',
      isOngoing: Boolean(rawRow.is_ongoing || rawRow.isOngoing),
      label: rawRow.effective_label || '',
    });

    const doc = {
      ...base,
      documentType: docType,
      title: rawRow.title || '',
      summary: rawRow.summary || '',
      effectivePeriod,
      legalAmbiguityNote: rawRow.legal_ambiguity_note || rawRow.legalAmbiguityNote || '',
    };

    if (docType === DOCUMENT_TYPES.WATER_QUALITY_REPORT) {
      doc.waterQuality = {
        sampleDate: normalizePortalDate(rawRow.sample_date || rawRow.sampleDate || ''),
        sampleWindowEnd: normalizePortalDate(rawRow.sample_window_end || rawRow.sampleWindowEnd || ''),
        samplingPointLabel: rawRow.sampling_point || rawRow.samplingPointLabel || '',
        labAttribution: rawRow.lab_name || rawRow.labAttribution || '',
        testingAgency: rawRow.testing_agency || rawRow.testingAgency || '',
        parameters: Array.isArray(rawRow.parameters) ? rawRow.parameters : [],
        doesNotCertifyRecovery: true,
      };
    }

    if (
      docType === DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE ||
      docType === DOCUMENT_TYPES.RESTORATION_NOTICE
    ) {
      doc.accessDetails = {
        accessState: rawRow.access_state || rawRow.accessState || 'unverified',
        restrictedZones: Array.isArray(rawRow.restricted_zones || rawRow.restrictedZones)
          ? rawRow.restricted_zones || rawRow.restrictedZones
          : [],
        permittedActivities: Array.isArray(rawRow.permitted_activities || rawRow.permittedActivities)
          ? rawRow.permitted_activities || rawRow.permittedActivities
          : [],
        restrictionReason: rawRow.restriction_reason || rawRow.restrictionReason || '',
      };
    }

    if (
      docType === DOCUMENT_TYPES.WORKS_CONTRACT ||
      docType === DOCUMENT_TYPES.MILESTONE_CERTIFICATE ||
      docType === DOCUMENT_TYPES.MAINTENANCE_HANDOVER
    ) {
      doc.contractDetails = {
        workScope: rawRow.work_scope || rawRow.workScope || '',
        milestoneName: rawRow.milestone_name || rawRow.milestoneName || '',
        milestoneStatus: rawRow.milestone_status || rawRow.milestoneStatus || 'unverified',
        handoverAgency: rawRow.handover_agency || rawRow.handoverAgency || '',
        sanctionedAmountInr:
          typeof rawRow.sanctioned_amount_inr === 'number'
            ? rawRow.sanctioned_amount_inr
            : typeof rawRow.sanctionedAmountInr === 'number'
              ? rawRow.sanctionedAmountInr
              : null,
        reportedCompletionPct:
          typeof rawRow.reported_completion_pct === 'number'
            ? rawRow.reported_completion_pct
            : typeof rawRow.reportedCompletionPct === 'number'
              ? rawRow.reportedCompletionPct
              : null,
      };
    }

    return {
      adapter: 'portal_extract_row',
      migrated: false,
      fromVersion: SCHEMA_VERSION,
      toVersion: SCHEMA_VERSION,
      record: sealRecord(doc),
    };
  }

  return {
    adapter: 'portal_extract_row',
    migrated: false,
    fromVersion: SCHEMA_VERSION,
    toVersion: SCHEMA_VERSION,
    record: sealRecord({
      ...base,
      ...rawRow,
      schemaVersion: SCHEMA_VERSION,
      entityType,
      dataLayer: DATA_LAYERS.OFFICIAL,
      provenance,
    }),
  };
}

function getNaturalKey(record) {
  if (!record || typeof record !== 'object') return '';
  if (record.entityType === ENTITY_TYPES.PROGRAMME && record.authorityId && record.facilityCode) {
    return `programme:${record.authorityId}:${record.facilityCode.trim().toLowerCase()}`;
  }
  if (
    record.entityType === ENTITY_TYPES.DOCUMENT &&
    record.authorityId &&
    record.provenance?.referenceNumber
  ) {
    return `document:${record.authorityId}:${record.provenance.referenceNumber.trim().toLowerCase()}`;
  }
  if (
    record.entityType === ENTITY_TYPES.JURISDICTION &&
    record.jurisdictionKey
  ) {
    return `jurisdiction:${record.jurisdictionKey.trim().toLowerCase()}`;
  }
  return '';
}

function hasConflictingActiveStatus(record, allStatuses) {
  if (!record || !Array.isArray(allStatuses) || allStatuses.length < 2) return false;
  if (record.entityType === ENTITY_TYPES.STATUS) {
    return allStatuses.some(
      (other) =>
        other.id !== record.id &&
        other.programmeId === record.programmeId &&
        other.statusDomain === record.statusDomain &&
        other.provenance?.retrievalStatus !== 'archived' &&
        other.provenance?.retrievalStatus !== 'withdrawn' &&
        other.statusCode !== record.statusCode,
    );
  }
  if (record.entityType === ENTITY_TYPES.PROGRAMME) {
    const progStatuses = allStatuses.filter(
      (st) =>
        st.programmeId === record.id &&
        st.provenance?.retrievalStatus !== 'archived' &&
        st.provenance?.retrievalStatus !== 'withdrawn',
    );
    const domains = new Map();
    for (const st of progStatuses) {
      if (!domains.has(st.statusDomain)) domains.set(st.statusDomain, new Set());
      domains.get(st.statusDomain).add(st.statusCode);
    }
    for (const codes of domains.values()) {
      if (codes.size > 1) return true;
    }
  }
  return false;
}

/**
 * Assesses record health in strict priority order:
 * 1. missing_provenance
 * 2. conflicting
 * 3. unavailable
 * 4. stale
 * 5. review_due_soon
 * 6. healthy
 */
export function assessRecordHealth(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, allStatuses = [], byId = null } = {},
) {
  const reasons = [];
  const prov = record?.provenance || {};
  const reviewDate = prov.reviewDate || '';
  const refMs = parseTimestampMs(`${referenceDate}T00:00:00Z`);
  const revMs = isValidIsoDate(reviewDate) ? parseTimestampMs(`${reviewDate}T00:00:00Z`) : Number.NaN;
  const daysSinceReview =
    Number.isFinite(refMs) && Number.isFinite(revMs)
      ? Math.floor((refMs - revMs) / MS_PER_DAY)
      : null;

  // Priority 1: missing_provenance (unless explicitly unavailable/withdrawn endpoint)
  const isExplicitUnavailable =
    prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn';
  const missingSource = !isNonEmptyString(prov.sourceUrl) || !isOfficialPortalUrl(prov.sourceUrl);
  const missingReview = !isValidIsoDate(reviewDate);
  const missingVersion = !isValidSemver(prov.documentVersion);
  const missingSampleDate =
    record?.entityType === ENTITY_TYPES.DOCUMENT &&
    record?.documentType === DOCUMENT_TYPES.WATER_QUALITY_REPORT &&
    !isValidIsoDate(record?.waterQuality?.sampleDate);
  const missingEffectiveStart =
    record?.entityType === ENTITY_TYPES.DOCUMENT &&
    record?.documentType === DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE &&
    !isValidIsoDate(record?.effectivePeriod?.startDate);
  const brokenLink =
    byId &&
    ((record.authorityId && !byId.has(record.authorityId)) ||
      (record.jurisdictionId && !byId.has(record.jurisdictionId)) ||
      (record.programmeId && !byId.has(record.programmeId)));

  if (!isExplicitUnavailable && (missingSource || missingReview || missingVersion || missingSampleDate || missingEffectiveStart || brokenLink)) {
    if (missingSource) reasons.push('Missing or non-official HTTPS source URL.');
    if (missingReview) reasons.push('Missing human editorial review date.');
    if (missingVersion) reasons.push('Missing or invalid semantic documentVersion.');
    if (missingSampleDate) reasons.push('Water quality report is missing sampleDate.');
    if (missingEffectiveStart) reasons.push('Public access notice is missing effectivePeriod.startDate.');
    if (brokenLink) reasons.push('Foreign-key reference link is broken.');
    return {
      state: HEALTH_STATES.MISSING_PROVENANCE,
      daysSinceReview,
      reasons,
    };
  }

  // Priority 2: conflicting
  if (hasConflictingActiveStatus(record, allStatuses)) {
    reasons.push('Multiple active official statuses disagree for the same lake and domain.');
    return {
      state: HEALTH_STATES.CONFLICTING,
      daysSinceReview,
      reasons,
    };
  }

  // Priority 3: unavailable
  if (isExplicitUnavailable) {
    reasons.push(
      prov.availabilityNote ||
        prov.checksumUnavailableReason ||
        `Source status is "${prov.retrievalStatus}".`,
    );
    return {
      state: HEALTH_STATES.UNAVAILABLE,
      daysSinceReview,
      reasons,
    };
  }

  // Priority 4: stale (review age > STALE_AFTER_DAYS or expired effectivePeriod on active access notice)
  const effectiveEnd = record?.effectivePeriod?.endDate || '';
  const isExpiredActive =
    (record?.entityType === ENTITY_TYPES.STATUS ||
      record?.documentType === DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE) &&
    prov.retrievalStatus !== 'archived' &&
    isValidIsoDate(effectiveEnd) &&
    Number.isFinite(refMs) &&
    parseTimestampMs(`${effectiveEnd}T23:59:59Z`) < refMs;

  if ((daysSinceReview !== null && daysSinceReview > STALE_AFTER_DAYS) || isExpiredActive) {
    if (daysSinceReview !== null && daysSinceReview > STALE_AFTER_DAYS) {
      reasons.push(`Last reviewed ${daysSinceReview} days ago (> ${STALE_AFTER_DAYS}-day threshold).`);
    }
    if (isExpiredActive) {
      reasons.push(`Effective period ended on ${effectiveEnd} while still marked active.`);
    }
    return {
      state: HEALTH_STATES.STALE,
      daysSinceReview,
      reasons,
    };
  }

  // Priority 5: review_due_soon (61-90 days or negative clock skew)
  if (daysSinceReview !== null && daysSinceReview < 0) {
    reasons.push(`Future review date anomaly (${reviewDate} is after reference ${referenceDate}).`);
    return {
      state: HEALTH_STATES.REVIEW_DUE_SOON,
      daysSinceReview,
      reasons,
    };
  }
  if (daysSinceReview !== null && daysSinceReview > REVIEW_DUE_SOON_DAYS) {
    reasons.push(`Last reviewed ${daysSinceReview} days ago (due soon: ${REVIEW_DUE_SOON_DAYS}-${STALE_AFTER_DAYS}d window).`);
    return {
      state: HEALTH_STATES.REVIEW_DUE_SOON,
      daysSinceReview,
      reasons,
    };
  }

  reasons.push('Provenance complete and reviewed within 60 days.');
  return {
    state: HEALTH_STATES.HEALTHY,
    daysSinceReview,
    reasons,
  };
}

/**
 * Runs source-health checks across all authority-published records in the dataset.
 */
export function runSourceHealthChecks(dataset, referenceDate = CATALOG_REFERENCE_DATE) {
  const byId = buildEntityIndex(dataset);
  const allStatuses = Array.isArray(dataset?.statuses) ? dataset.statuses : [];
  const allRecords = [
    ...(dataset?.programmes || []),
    ...(dataset?.documents || []),
    ...(dataset?.statuses || []),
  ];

  const counts = {
    [HEALTH_STATES.HEALTHY]: 0,
    [HEALTH_STATES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATES.STALE]: 0,
    [HEALTH_STATES.UNAVAILABLE]: 0,
    [HEALTH_STATES.CONFLICTING]: 0,
    [HEALTH_STATES.MISSING_PROVENANCE]: 0,
  };

  const results = allRecords.map((record) => {
    const assessment = assessRecordHealth(record, { referenceDate, allStatuses, byId });
    counts[assessment.state] += 1;
    return {
      recordId: record.id,
      entityType: record.entityType,
      documentType: record.documentType || null,
      programmeId: record.programmeId || record.id,
      title: record.title || record.name || record.label || record.id,
      sourceUrl: record.provenance?.sourceUrl || '',
      retrievedAt: record.provenance?.retrievedAt || '',
      reviewDate: record.provenance?.reviewDate || '',
      documentVersion: record.provenance?.documentVersion || '',
      ...assessment,
    };
  });

  return {
    referenceDate,
    totalChecked: results.length,
    counts,
    results,
  };
}

/**
 * Ingests a batch of raw records into the dataset with RBAC enforcement, validation,
 * jurisdiction matching, PII/out-of-scope blocking, SHA-256 deduplication, and
 * immutable version superseding (preserving prior versions in archivedHistory[]).
 */
export function ingestLakeBatch(
  dataset,
  rawBatch = [],
  { role = ROLES.PUBLIC_VIEWER, referenceDate = CATALOG_REFERENCE_DATE, sourceAdapter = 'auto' } = {},
) {
  assertPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);

  const nextDataset = {
    ...dataset,
    jurisdictions: [...(dataset.jurisdictions || [])],
    authorities: [...(dataset.authorities || [])],
    programmes: [...(dataset.programmes || [])],
    documents: [...(dataset.documents || [])],
    statuses: [...(dataset.statuses || [])],
  };

  const report = {
    accepted: 0,
    superseded: 0,
    duplicatesSkipped: 0,
    rejected: 0,
    details: [],
    referenceDate,
    executedByRole: normalizeRole(role),
  };

  const refEndMs = parseTimestampMs(`${referenceDate}T23:59:59Z`);

  for (const raw of rawBatch) {
    const label = raw?.id || raw?.title || raw?.referenceNumber || 'unknown';
    try {
      // Block forbidden PII & out-of-scope keys before adaptation
      const forbiddenKeys = findForbiddenSensitiveKeys(raw);
      if (forbiddenKeys.length > 0) {
        report.rejected += 1;
        report.details.push({
          id: label,
          outcome: 'rejected',
          code: 'forbidden_key',
          reasons: [`Forbidden sensitive or out-of-scope keys: ${forbiddenKeys.join(', ')}.`],
        });
        continue;
      }

      const outOfScope = assertNoForbiddenOutOfScopeClaims(raw);
      if (outOfScope.length > 0) {
        report.rejected += 1;
        report.details.push({
          id: label,
          outcome: 'rejected',
          code: 'out_of_scope_claim',
          reasons: [`Forbidden out-of-scope claim(s): ${outOfScope.join(', ')}.`],
        });
        continue;
      }

      const adapted =
        sourceAdapter === 'portal_extract' ||
        (sourceAdapter === 'auto' && raw?.portal_url !== undefined)
          ? adaptPortalExtractRow(raw)
          : adaptNormalizedLakeRecord(raw);
      const candidate = adapted.record;

      const byId = buildEntityIndex(nextDataset);
      const validation = validateNormalizedEntity(candidate, { byId });
      const reasons = [...validation.errors];

      // Strict ingestion checks: official URL, reviewDate, retrieval clock not in future, no PII text
      if (!isOfficialPortalUrl(candidate.provenance?.sourceUrl)) {
        reasons.push('Ingested official records must cite an HTTPS official domain (.gov.in/.nic.in/.org.in/.ac.in/.edu.in/.res.in).');
      }
      if (!isValidIsoDate(candidate.provenance?.reviewDate)) {
        reasons.push('Ingested records require a valid provenance.reviewDate.');
      }
      if (!isValidSemver(candidate.provenance?.documentVersion)) {
        reasons.push('Ingested records require a valid semantic provenance.documentVersion.');
      }
      if (
        isValidIsoDateTime(candidate.provenance?.retrievedAt) &&
        Number.isFinite(refEndMs) &&
        parseTimestampMs(candidate.provenance.retrievedAt) > refEndMs
      ) {
        reasons.push(`Future retrieval timestamp "${candidate.provenance.retrievedAt}" rejected.`);
      }
      const piiTextHits = scanObjectForSensitiveText(candidate);
      if (piiTextHits.length > 0) {
        reasons.push(
          `Embedded personal identifier detected in: ${piiTextHits.map((h) => `${h.path} (${h.types.join('/')})`).join(', ')}.`,
        );
      }

      // Enforce explicit jurisdiction match for authority + target
      if (candidate.authorityId && candidate.jurisdictionId) {
        const auth = byId.get(candidate.authorityId);
        const targetJur = byId.get(candidate.jurisdictionId);
        const authJur = auth?.jurisdictionId ? byId.get(auth.jurisdictionId) : null;
        if (authJur && targetJur) {
          const jMatch = matchJurisdictionScope(authJur, targetJur);
          if (!jMatch.matches && !reasons.some((r) => r.startsWith('Jurisdiction mismatch'))) {
            reasons.push(`Jurisdiction mismatch: ${jMatch.reason}`);
          }
        }
      }

      if (reasons.length > 0) {
        report.rejected += 1;
        report.details.push({
          id: candidate.id || label,
          outcome: 'rejected',
          code: 'validation_failed',
          reasons,
        });
        continue;
      }

      const collectionName = COLLECTION_BY_ENTITY[candidate.entityType];
      const collection = nextDataset[collectionName];
      const seriesId = candidate.logicalSeriesId || candidate.id;
      const existingIdx = collection.findIndex(
        (item) => (item.logicalSeriesId || item.id) === seriesId,
      );

      // Natural-key collision across distinct logical series
      const naturalKey = getNaturalKey(candidate);
      if (naturalKey) {
        const collider = collection.find(
          (item) =>
            (item.logicalSeriesId || item.id) !== seriesId &&
            getNaturalKey(item) === naturalKey,
        );
        if (collider) {
          report.rejected += 1;
          report.details.push({
            id: candidate.id,
            outcome: 'rejected',
            code: 'natural_key_collision',
            reasons: [`Natural key "${naturalKey}" collides with existing series "${collider.logicalSeriesId || collider.id}".`],
          });
          continue;
        }
      }

      if (existingIdx === -1) {
        collection.push(candidate);
        report.accepted += 1;
        report.details.push({
          id: candidate.id,
          logicalSeriesId: seriesId,
          outcome: 'accepted',
          code: adapted.migrated ? 'migrated_and_accepted' : 'accepted_new',
          version: candidate.provenance.documentVersion,
          reasons: adapted.migrated
            ? [`Migrated from ${adapted.fromVersion} to ${adapted.toVersion} and accepted.`]
            : ['New validated record ingested.'],
        });
        continue;
      }

      const existing = collection[existingIdx];
      const cmp = compareSemver(
        candidate.provenance.documentVersion,
        existing.provenance.documentVersion,
      );

      if (cmp === 0) {
        if (candidate.provenance.contentHash === existing.provenance.contentHash) {
          report.duplicatesSkipped += 1;
          report.details.push({
            id: candidate.id,
            logicalSeriesId: seriesId,
            outcome: 'duplicate_skipped',
            code: 'duplicate_identical_hash',
            version: candidate.provenance.documentVersion,
            reasons: ['Identical semantic version and SHA-256 contentHash; skipped as duplicate.'],
          });
        } else {
          report.rejected += 1;
          report.details.push({
            id: candidate.id,
            logicalSeriesId: seriesId,
            outcome: 'rejected',
            code: 'immutable_version_collision',
            version: candidate.provenance.documentVersion,
            reasons: [
              `Version ${candidate.provenance.documentVersion} already exists with a different contentHash. Bump semver to publish an update.`,
            ],
          });
        }
        continue;
      }

      if (cmp < 0) {
        report.rejected += 1;
        report.details.push({
          id: candidate.id,
          logicalSeriesId: seriesId,
          outcome: 'rejected',
          code: 'version_regression',
          version: candidate.provenance.documentVersion,
          reasons: [
            `Incoming version ${candidate.provenance.documentVersion} is lower than active version ${existing.provenance.documentVersion}.`,
          ],
        });
        continue;
      }

      // Higher semver: archive existing snapshot and link superseding lineage + field diff
      const closedEnd =
        candidate.effectivePeriod?.startDate
          ? isoDayBefore(candidate.effectivePeriod.startDate)
          : existing.effectivePeriod?.endDate || '';
      const archivedSnapshot = {
        ...existing,
        archivedHistory: [],
        effectivePeriod: existing.effectivePeriod
          ? {
              ...existing.effectivePeriod,
              endDate:
                existing.effectivePeriod.endDate &&
                closedEnd &&
                existing.effectivePeriod.endDate <= closedEnd
                  ? existing.effectivePeriod.endDate
                  : closedEnd || existing.effectivePeriod.endDate,
              isOngoing: false,
            }
          : undefined,
        provenance: {
          ...existing.provenance,
          retrievalStatus: 'archived',
          supersededBy: candidate.id,
        },
      };

      const diff = diffRecordVersions(existing, candidate);
      const supersededRecord = {
        ...candidate,
        archivedHistory: [...(existing.archivedHistory || []), archivedSnapshot],
        provenance: {
          ...candidate.provenance,
          previousContentHash: existing.provenance.contentHash,
          supersedesRecordId: existing.id,
        },
      };
      collection[existingIdx] = supersededRecord;
      report.superseded += 1;
      report.details.push({
        id: candidate.id,
        logicalSeriesId: seriesId,
        outcome: 'superseded',
        code: 'superseded_previous_version',
        fromVersion: existing.provenance.documentVersion,
        version: candidate.provenance.documentVersion,
        changeCount: diff.changeCount,
        diff,
        reasons: [
          `Superseded ${existing.provenance.documentVersion} with ${candidate.provenance.documentVersion}; prior snapshot archived (${diff.changeCount} field change(s)).`,
        ],
      });
    } catch (err) {
      report.rejected += 1;
      report.details.push({
        id: label,
        outcome: 'rejected',
        code: 'adapter_error',
        reasons: [err?.message || 'Unexpected ingestion error.'],
      });
    }
  }

  return {
    dataset: nextDataset,
    report,
  };
}

/**
 * Privacy-by-design intake for user-submitted observations.
 * Always remains strictly separated (`dataLayer: 'user_observation'`, `verifiedOfficial: false`).
 * Auto-redacts sensitive patterns (`held_sensitive`) and routes legal-ambiguity text to human review.
 */
export function createUserObservation(input = {}, existingObservations = []) {
  const programmeId = isNonEmptyString(input.programmeId) ? input.programmeId.trim() : '';
  const observationType = isNonEmptyString(input.observationType)
    ? input.observationType.trim()
    : 'access_or_signage_note';
  const observedDate = normalizePortalDate(input.observedDate || '') || '';
  const rawSummary = typeof input.summary === 'string' ? input.summary : '';
  const referenceUrl = typeof input.referenceUrl === 'string' ? input.referenceUrl.trim() : '';

  const redaction = redactSensitiveText(rawSummary, { max: 1000 });
  if (!redaction.text) {
    throw new Error('Observation summary is required.');
  }

  const hasLegalAmbiguity = LEGAL_AMBIGUITY_REGEX.test(redaction.text);
  let reviewCategory = REVIEW_CATEGORIES.USER_OBSERVATION;
  let reviewStatus = REVIEW_STATUSES.QUEUED;
  if (redaction.redacted) {
    reviewCategory = REVIEW_CATEGORIES.SENSITIVE_CONTENT;
    reviewStatus = REVIEW_STATUSES.HELD_SENSITIVE;
  } else if (hasLegalAmbiguity) {
    reviewCategory = REVIEW_CATEGORIES.LEGAL_AMBIGUITY;
    reviewStatus = REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED;
  }

  const seq = existingObservations.length + 1;
  return {
    id: `obs-${Date.now()}-${seq}`,
    dataLayer: DATA_LAYERS.USER_OBSERVATION,
    verifiedOfficial: false,
    programmeId,
    observationType,
    observedDate,
    summary: redaction.text,
    referenceUrl: isOfficialPortalUrl(referenceUrl) ? referenceUrl : '',
    rejectedNonOfficialUrl: Boolean(referenceUrl && !isOfficialPortalUrl(referenceUrl)),
    sensitiveRedacted: redaction.redacted,
    redactionTypes: redaction.redactions,
    flaggedLegalAmbiguity: hasLegalAmbiguity,
    reviewCategory,
    reviewStatus,
    submittedAt: new Date().toISOString(),
  };
}

/**
 * Builds the combined human editorial review queue covering conflicts, legal ambiguity,
 * sensitive content holds, stale/unavailable/missing-provenance records, and user observations.
 */
export function buildEditorialReviewQueue(
  dataset,
  userObservations = [],
  referenceDate = CATALOG_REFERENCE_DATE,
  existingOverrides = [],
) {
  const overrideMap = new Map(existingOverrides.map((item) => [item.id, item]));
  const healthReport = runSourceHealthChecks(dataset, referenceDate);
  const items = [];

  for (const h of healthReport.results) {
    if (
      h.state === HEALTH_STATES.CONFLICTING ||
      h.state === HEALTH_STATES.STALE ||
      h.state === HEALTH_STATES.UNAVAILABLE ||
      h.state === HEALTH_STATES.MISSING_PROVENANCE
    ) {
      const category =
        h.state === HEALTH_STATES.CONFLICTING
          ? REVIEW_CATEGORIES.CONFLICT
          : h.state === HEALTH_STATES.STALE
            ? REVIEW_CATEGORIES.STALE_RECORD
            : REVIEW_CATEGORIES.UNAVAILABLE_SOURCE;
      const defaultStatus =
        h.state === HEALTH_STATES.CONFLICTING
          ? REVIEW_STATUSES.CONFLICT_UNRESOLVED
          : REVIEW_STATUSES.QUEUED;
      const id = `rev-${h.recordId}-${h.state}`;
      const prev = overrideMap.get(id);
      items.push({
        id,
        recordId: h.recordId,
        programmeId: h.programmeId,
        sourceLayer: DATA_LAYERS.OFFICIAL,
        reviewCategory: prev?.reviewCategory || category,
        reviewStatus: prev?.reviewStatus || defaultStatus,
        title: h.title,
        summary: h.reasons.join(' '),
        reviewDate: h.reviewDate || '',
        referenceDate,
        notes: prev?.notes || '',
      });
    }
  }

  for (const doc of dataset?.documents || []) {
    if (isNonEmptyString(doc.legalAmbiguityNote) || LEGAL_AMBIGUITY_REGEX.test(doc.summary || '')) {
      const id = `rev-legal-${doc.id}`;
      const prev = overrideMap.get(id);
      items.push({
        id,
        recordId: doc.id,
        programmeId: doc.programmeId,
        sourceLayer: DATA_LAYERS.OFFICIAL,
        reviewCategory: REVIEW_CATEGORIES.LEGAL_AMBIGUITY,
        reviewStatus: prev?.reviewStatus || REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED,
        title: `Legal Ambiguity Check: ${doc.title}`,
        summary:
          doc.legalAmbiguityNote ||
          'Document references court proceedings, boundary claims, or disputed legal status requiring human editorial framing.',
        reviewDate: doc.provenance?.reviewDate || '',
        referenceDate,
        notes: prev?.notes || '',
      });
    }
  }

  for (const obs of userObservations) {
    const id = `rev-obs-${obs.id}`;
    const prev = overrideMap.get(id);
    items.push({
      id,
      recordId: obs.id,
      programmeId: obs.programmeId,
      sourceLayer: DATA_LAYERS.USER_OBSERVATION,
      reviewCategory: obs.reviewCategory || REVIEW_CATEGORIES.USER_OBSERVATION,
      reviewStatus: prev?.reviewStatus || obs.reviewStatus || REVIEW_STATUSES.QUEUED,
      title: `User Observation (${obs.observationType})`,
      summary: obs.summary,
      sensitiveRedacted: Boolean(obs.sensitiveRedacted),
      reviewDate: obs.observedDate || '',
      referenceDate,
      notes: prev?.notes || '',
    });
  }

  return items;
}

/**
 * Performs a guarded RBAC-checked transition on a human editorial review item
 * and returns the updated item plus a PII-scrubbed audit trail entry.
 */
export function transitionEditorialReviewItem(
  item,
  nextStatus,
  { role = ROLES.PUBLIC_VIEWER, note = '', actorLabel = '', timestamp = '' } = {},
) {
  const normalizedRole = normalizeRole(role);
  if (
    nextStatus === REVIEW_STATUSES.VERIFIED_FOR_UPDATE ||
    nextStatus === REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED
  ) {
    assertPermission(normalizedRole, PERMISSIONS.VERIFY_REVIEW_ITEM);
  } else if (nextStatus === REVIEW_STATUSES.RESOLVED_BY_CORRIGENDUM) {
    assertPermission(normalizedRole, PERMISSIONS.RESOLVE_REVIEW_ITEM);
  } else {
    assertPermission(normalizedRole, PERMISSIONS.TRIAGE_REVIEW_ITEM);
  }

  if (!canTransitionReview(item.reviewStatus, nextStatus)) {
    throw new Error(
      `Invalid review transition from "${item.reviewStatus}" to "${nextStatus}".`,
    );
  }

  const scrubbedNote = redactSensitiveText(note, { max: 400 });
  const ts = timestamp || new Date().toISOString();
  const updatedItem = {
    ...item,
    reviewStatus: nextStatus,
    notes: scrubbedNote.text || item.notes || '',
    lastReviewedAt: ts,
  };

  const auditEntry = {
    auditId: `aud-${Date.now()}-${item.id}`,
    reviewItemId: item.id,
    recordId: item.recordId,
    reviewCategory: item.reviewCategory,
    fromStatus: item.reviewStatus,
    toStatus: nextStatus,
    actorRole: normalizedRole,
    actorLabel: redactSensitiveText(actorLabel || normalizedRole, { max: 60 }).text,
    noteRedacted: scrubbedNote.redacted,
    notePreview: scrubbedNote.text.slice(0, 140),
    timestamp: ts,
  };

  return {
    item: updatedItem,
    auditEntry,
  };
}
