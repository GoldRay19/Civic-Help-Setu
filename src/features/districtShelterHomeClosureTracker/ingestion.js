/**
 * @file ingestion.js
 * @description Feed & extract adapters, schema/date/linkage validation, SHA-256
 * deduplication, immutable versioned update history, conflict & source-health checks,
 * resident-identity-redacted public submission intake, and RBAC moderation (#5614).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  FINDING_CATEGORIES,
  FOLLOW_UP_CLOSURE_DOCUMENT_TYPES,
  HEALTH_STATES,
  REVIEW_DUE_SOON_DAYS,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  SEVERITY_BANDS,
  STALE_AFTER_DAYS,
  TRACKING_STATES,
  assertNoForbiddenOutOfScopeClaims,
  checkDistrictJurisdictionBoundary,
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
  isOfficialGovernmentUrl,
  redactResidentAndSensitiveText,
  scanObjectForSensitiveText,
  validatePublicEnquiryDesk,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

const COLLECTION_BY_ENTITY = Object.freeze({
  [ENTITY_TYPES.AUTHORITY]: 'authorities',
  [ENTITY_TYPES.LOCATION]: 'locations',
  [ENTITY_TYPES.EFFECTIVE_PERIOD]: 'effectivePeriods',
  [ENTITY_TYPES.DOCUMENT]: 'documents',
  [ENTITY_TYPES.RECOMMENDATION]: 'recommendations',
  [ENTITY_TYPES.STATUS]: 'statuses',
});

/**
 * Normalizes DD/MM/YYYY or ISO YYYY-MM-DD strings without fabricating invalid calendar dates.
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

function isoDayBefore(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const ms = Date.parse(`${isoDate}T00:00:00.000Z`) - MS_PER_DAY;
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Adapter 1: Normalizes v0.9.0 / v1.0.0 JSON feed records and seals SHA-256 checksums.
 */
export function adaptNormalizedClosureRecord(rawRecord) {
  const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(rawRecord);
  return {
    adapter: 'normalized_shelter_closure_feed',
    migrated,
    fromVersion,
    toVersion,
    record: sealRecord(record),
  };
}

/**
 * Adapter 2: Maps flat district shelter inspection or ATR portal extracts into
 * normalized v1.0.0 entities without inventing missing URLs, dates, or closures.
 */
export function adaptInspectionPortalExtract(rawRow = {}) {
  if (!rawRow || typeof rawRow !== 'object' || Array.isArray(rawRow)) {
    throw new Error('Inspection portal extract row must be an object.');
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
      rawRow.ref_no || rawRow.referenceNumber || rawRow.inspection_ref || rawRow.order_no || '',
    publishedAt,
    retrievedAt,
    lastVerifiedDate,
    documentVersion: rawRow.doc_version || rawRow.documentVersion || '1.0.0',
    retrievalStatus: rawRow.retrieval_status || rawRow.retrievalStatus || 'verified',
    availabilityNote: rawRow.availability_note || rawRow.availabilityNote || '',
    checksum: rawRow.checksum || '',
    checksumUnavailableReason:
      rawRow.checksum_unavailable_reason || rawRow.checksumUnavailableReason || '',
  });

  if (kind === ENTITY_TYPES.DOCUMENT) {
    const docRecord = {
      id: rawRow.id || `doc-${rawRow.ref_no || 'unknown'}`.toLowerCase(),
      logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `series-doc-${rawRow.ref_no}`,
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType:
        rawRow.document_type || rawRow.documentType || DOCUMENT_TYPES.FOLLOW_UP_INSPECTION_REPORT,
      title: rawRow.title || '',
      referenceNumber: provenance.referenceNumber,
      authorityId: rawRow.authority_id || rawRow.authorityId || '',
      locationId: rawRow.location_id || rawRow.locationId || '',
      recommendationId: rawRow.recommendation_id || rawRow.recommendationId || '',
      effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
      inspectionDate: normalizePortalDate(rawRow.inspection_date || rawRow.inspectionDate) || null,
      actionRecordedDate:
        normalizePortalDate(rawRow.action_recorded_date || rawRow.actionRecordedDate) || null,
      followUpInspectionDate:
        normalizePortalDate(rawRow.follow_up_inspection_date || rawRow.followUpInspectionDate) ||
        null,
      summary: rawRow.summary || '',
      archivedHistory: [],
      provenance,
    };
    return {
      adapter: 'inspection_portal_extract',
      migrated: false,
      record: sealRecord(docRecord),
    };
  }

  if (kind === ENTITY_TYPES.RECOMMENDATION) {
    const recRecord = {
      id: rawRow.id || `rec-${rawRow.recommendation_code || 'unknown'}`.toLowerCase(),
      logicalSeriesId:
        rawRow.logicalSeriesId || rawRow.id || `series-rec-${rawRow.recommendation_code}`,
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.RECOMMENDATION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      recommendationCode: rawRow.recommendation_code || rawRow.recommendationCode || '',
      title: rawRow.title || '',
      findingCategory:
        rawRow.finding_category ||
        rawRow.findingCategory ||
        FINDING_CATEGORIES.SANITATION_WATER_HYGIENE,
      severityBand: rawRow.severity_band || rawRow.severityBand || SEVERITY_BANDS.MODERATE_PRIORITY,
      recommendationSummary: rawRow.recommendation_summary || rawRow.recommendationSummary || '',
      inspectionReferenceNumber:
        rawRow.inspection_ref || rawRow.inspectionReferenceNumber || provenance.referenceNumber,
      issuedDate: normalizePortalDate(rawRow.issued_date || rawRow.issuedDate) || publishedAt,
      targetActionDate:
        normalizePortalDate(rawRow.target_action_date || rawRow.targetActionDate) || null,
      sourceInspectionDocumentId:
        rawRow.source_inspection_doc_id || rawRow.sourceInspectionDocumentId || '',
      responsibleAuthorityId:
        rawRow.responsible_authority_id || rawRow.responsibleAuthorityId || '',
      oversightAuthorityId:
        rawRow.oversight_authority_id || rawRow.oversightAuthorityId || '',
      locationId: rawRow.location_id || rawRow.locationId || '',
      effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
      archivedHistory: [],
      provenance,
    };
    return {
      adapter: 'inspection_portal_extract',
      migrated: false,
      record: sealRecord(recRecord),
    };
  }

  const supportingDocs = Array.isArray(rawRow.supporting_document_ids)
    ? rawRow.supporting_document_ids
    : Array.isArray(rawRow.supportingDocumentIds)
      ? rawRow.supportingDocumentIds
      : [];
  const effectiveFrom = normalizePortalDate(rawRow.effective_from || rawRow.effectiveFrom);
  const hasEffectiveTo =
    rawRow.effective_to !== undefined || rawRow.effectiveTo !== undefined;
  const effectiveTo = normalizePortalDate(rawRow.effective_to || rawRow.effectiveTo);
  const trackingState =
    rawRow.tracking_state || rawRow.trackingState || TRACKING_STATES.UNVERIFIED;

  const statusRecord = {
    id: rawRow.id || `status-${rawRow.recommendation_id || 'unknown'}`.toLowerCase(),
    logicalSeriesId:
      rawRow.logicalSeriesId || rawRow.id || `series-status-${rawRow.recommendation_id}`,
    schemaVersion: SCHEMA_VERSION,
    entityType: ENTITY_TYPES.STATUS,
    dataLayer: DATA_LAYERS.OFFICIAL,
    recommendationId: rawRow.recommendation_id || rawRow.recommendationId || '',
    authorityId: rawRow.authority_id || rawRow.authorityId || '',
    locationId: rawRow.location_id || rawRow.locationId || '',
    effectivePeriodId: rawRow.effective_period_id || rawRow.effectivePeriodId || '',
    trackingState,
    verifiedClosureRecorded:
      rawRow.verified_closure_recorded !== undefined
        ? Boolean(rawRow.verified_closure_recorded)
        : rawRow.verifiedClosureRecorded !== undefined
          ? Boolean(rawRow.verifiedClosureRecorded)
          : trackingState === TRACKING_STATES.VERIFIED_CLOSURE,
    recommendationDocumentId:
      rawRow.recommendation_document_id || rawRow.recommendationDocumentId || '',
    authorityResponseDocumentId:
      rawRow.authority_response_document_id || rawRow.authorityResponseDocumentId || null,
    authorityActionDate:
      normalizePortalDate(rawRow.authority_action_date || rawRow.authorityActionDate) || null,
    followUpInspectionDocumentId:
      rawRow.follow_up_inspection_document_id || rawRow.followUpInspectionDocumentId || null,
    followUpInspectionDate:
      normalizePortalDate(rawRow.follow_up_inspection_date || rawRow.followUpInspectionDate) ||
      null,
    statusSummary: rawRow.status_summary || rawRow.statusSummary || '',
    supportingDocumentIds: supportingDocs,
    ...(effectiveFrom ? { effectiveFrom } : {}),
    ...(hasEffectiveTo ? { effectiveTo: effectiveTo || null } : {}),
    archivedHistory: [],
    provenance,
  };

  return {
    adapter: 'inspection_portal_extract',
    migrated: false,
    record: sealRecord(statusRecord),
  };
}

/**
 * Validates foreign-key linkage, document-type separation (recommendation vs response vs
 * follow-up closure document), action/follow-up chronological dates, and district boundaries.
 */
export function validateRecordLinkage(record, dataset) {
  const errors = [];
  const authMap = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const locMap = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const epMap = new Map((dataset.effectivePeriods || []).map((p) => [p.id, p]));
  const docMap = new Map((dataset.documents || []).map((d) => [d.id, d]));
  const recMap = new Map((dataset.recommendations || []).map((r) => [r.id, r]));

  if (record.entityType === ENTITY_TYPES.LOCATION) {
    const auth = authMap.get(record.authorityId);
    if (!auth) {
      errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    } else {
      const boundary = checkDistrictJurisdictionBoundary({ location: record, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.DOCUMENT) {
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    const ep = epMap.get(record.effectivePeriodId);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (!ep) {
      errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    }
    if (record.recommendationId && !recMap.has(record.recommendationId)) {
      errors.push(`Broken linkage: recommendationId "${record.recommendationId}" does not exist.`);
    }
    if (loc && auth) {
      const boundary = checkDistrictJurisdictionBoundary({ location: loc, authority: auth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.RECOMMENDATION) {
    const loc = locMap.get(record.locationId);
    const respAuth = authMap.get(record.responsibleAuthorityId);
    const overAuth = authMap.get(record.oversightAuthorityId);
    const ep = epMap.get(record.effectivePeriodId);
    const srcDoc = docMap.get(record.sourceInspectionDocumentId);

    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!respAuth) {
      errors.push(
        `Broken linkage: responsibleAuthorityId "${record.responsibleAuthorityId}" does not exist.`,
      );
    }
    if (!overAuth) {
      errors.push(
        `Broken linkage: oversightAuthorityId "${record.oversightAuthorityId}" does not exist.`,
      );
    }
    if (!ep) {
      errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    }
    if (!srcDoc) {
      errors.push(
        `Broken linkage: sourceInspectionDocumentId "${record.sourceInspectionDocumentId}" does not exist.`,
      );
    } else if (loc && srcDoc.locationId !== loc.id) {
      errors.push(
        `Linkage mismatch: sourceInspectionDocument (${srcDoc.id}) is for location "${srcDoc.locationId}", not "${loc.id}".`,
      );
    }

    if (loc && respAuth) {
      const boundary = checkDistrictJurisdictionBoundary({ location: loc, authority: respAuth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
    if (loc && overAuth) {
      const boundary = checkDistrictJurisdictionBoundary({ location: loc, authority: overAuth });
      if (!boundary.withinBoundary) errors.push(...boundary.reasons);
    }
  }

  if (record.entityType === ENTITY_TYPES.STATUS) {
    const rec = recMap.get(record.recommendationId);
    const loc = locMap.get(record.locationId);
    const auth = authMap.get(record.authorityId);
    const ep = epMap.get(record.effectivePeriodId);
    const recDoc = docMap.get(record.recommendationDocumentId);
    const respDoc = record.authorityResponseDocumentId
      ? docMap.get(record.authorityResponseDocumentId)
      : null;
    const followDoc = record.followUpInspectionDocumentId
      ? docMap.get(record.followUpInspectionDocumentId)
      : null;

    if (!rec) errors.push(`Broken linkage: recommendationId "${record.recommendationId}" does not exist.`);
    if (!loc) errors.push(`Broken linkage: locationId "${record.locationId}" does not exist.`);
    if (!auth) errors.push(`Broken linkage: authorityId "${record.authorityId}" does not exist.`);
    if (!ep) {
      errors.push(`Broken linkage: effectivePeriodId "${record.effectivePeriodId}" does not exist.`);
    }
    if (!recDoc) {
      errors.push(
        `Broken linkage: recommendationDocumentId "${record.recommendationDocumentId}" does not exist.`,
      );
    }

    if (rec && loc && rec.locationId !== loc.id) {
      errors.push(
        `Linkage mismatch: status locationId (${loc.id}) differs from recommendation locationId (${rec.locationId}).`,
      );
    }
    if (recDoc && loc && recDoc.locationId !== loc.id) {
      errors.push(
        `Linkage mismatch: recommendationDocumentId (${recDoc.id}) location (${recDoc.locationId}) differs from status location (${loc.id}).`,
      );
    }

    if (record.authorityResponseDocumentId && !respDoc) {
      errors.push(
        `Broken linkage: authorityResponseDocumentId "${record.authorityResponseDocumentId}" does not exist.`,
      );
    } else if (respDoc && respDoc.documentType !== DOCUMENT_TYPES.AUTHORITY_ACTION_RESPONSE) {
      errors.push(
        `Linkage type error: authorityResponseDocumentId "${respDoc.id}" has documentType "${respDoc.documentType}", expected "${DOCUMENT_TYPES.AUTHORITY_ACTION_RESPONSE}".`,
      );
    }

    if (record.followUpInspectionDocumentId && !followDoc) {
      errors.push(
        `Broken linkage: followUpInspectionDocumentId "${record.followUpInspectionDocumentId}" does not exist.`,
      );
    } else if (
      followDoc &&
      !FOLLOW_UP_CLOSURE_DOCUMENT_TYPES.includes(followDoc.documentType)
    ) {
      errors.push(
        `Closure separation error: followUpInspectionDocumentId "${followDoc.id}" must be a subsequent follow_up_inspection_report or closure_verification_memo (found "${followDoc.documentType}").`,
      );
    }

    if (rec && rec.issuedDate && isValidIsoDateTime(rec.issuedDate)) {
      const issuedDay = rec.issuedDate.slice(0, 10);
      if (record.authorityActionDate && isValidIsoDateTime(record.authorityActionDate)) {
        if (record.authorityActionDate.slice(0, 10) < issuedDay) {
          errors.push(
            `Chronology error: authorityActionDate (${record.authorityActionDate}) cannot precede recommendation.issuedDate (${issuedDay}).`,
          );
        }
      }
      if (record.followUpInspectionDate && isValidIsoDateTime(record.followUpInspectionDate)) {
        if (record.followUpInspectionDate.slice(0, 10) < issuedDay) {
          errors.push(
            `Chronology error: followUpInspectionDate (${record.followUpInspectionDate}) cannot precede recommendation.issuedDate (${issuedDay}).`,
          );
        }
      }
    }

    if (loc && auth) {
      const boundary = checkDistrictJurisdictionBoundary({ location: loc, authority: auth });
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
 * Computes deterministic field-level and provenance diffs between two snapshots in a series.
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
  for (const pk of [
    'sourceUrl',
    'referenceNumber',
    'publishedAt',
    'lastVerifiedDate',
    'documentVersion',
    'checksum',
  ]) {
    if (JSON.stringify(prevProv[pk]) !== JSON.stringify(nextProv[pk])) {
      diffs.push({
        field: `provenance.${pk}`,
        previousValue: prevProv[pk] ?? null,
        currentValue: nextProv[pk] ?? null,
      });
    }
  }

  return diffs;
}

/**
 * Evaluates source-health state for a single record against a reference date.
 */
export function assessRecordHealth(
  record,
  { referenceDate = CATALOG_REFERENCE_DATE, hasConflict = false, linkageValid = true } = {},
) {
  const prov = record?.provenance;
  if (!prov || typeof prov !== 'object') {
    return {
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reason: 'Missing provenance metadata.',
    };
  }

  if (hasConflict) {
    return {
      healthState: HEALTH_STATES.CONFLICTING,
      ageDays: null,
      reason:
        'Active official disclosures disagree on recommendation response or closure verification state.',
    };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn') {
    return {
      healthState: HEALTH_STATES.UNAVAILABLE,
      ageDays: null,
      reason:
        prov.availabilityNote ||
        `Upstream document marked "${prov.retrievalStatus}" (closure state not inferred).`,
    };
  }

  if (
    prov.retrievalStatus === 'missing_provenance' ||
    !isOfficialGovernmentUrl(prov.sourceUrl) ||
    !isValidIsoDateTime(prov.lastVerifiedDate) ||
    !isValidSemver(prov.documentVersion) ||
    !linkageValid
  ) {
    return {
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reason: !linkageValid
        ? 'Broken recommendation, authority, or follow-up document linkage.'
        : 'Missing valid official .gov.in/.nic.in URL, last-verified date, or document semver.',
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const verMs = parseTimestampMs(prov.lastVerifiedDate.slice(0, 10));
  if (Number.isNaN(refMs) || Number.isNaN(verMs)) {
    return {
      healthState: HEALTH_STATES.MISSING_PROVENANCE,
      ageDays: null,
      reason: 'Unparseable verification or reference date.',
    };
  }

  const ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      healthState: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      reason: `Verification date (${prov.lastVerifiedDate}) is ahead of reference date (${referenceDate}).`,
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      healthState: HEALTH_STATES.STALE,
      ageDays,
      reason: `Last verified ${ageDays} days ago (> ${STALE_AFTER_DAYS} days threshold).`,
    };
  }
  if (ageDays > REVIEW_DUE_SOON_DAYS) {
    return {
      healthState: HEALTH_STATES.REVIEW_DUE_SOON,
      ageDays,
      reason: `Last verified ${ageDays} days ago (due for periodic re-verification).`,
    };
  }

  return {
    healthState: HEALTH_STATES.HEALTHY,
    ageDays,
    reason: `Verified ${ageDays} days ago against ${prov.sourceName}.`,
  };
}

/**
 * Runs source-health checks, linkage checks, and side-by-side conflict detection across the dataset.
 */
export function runSourceHealthChecks(dataset, { referenceDate = CATALOG_REFERENCE_DATE } = {}) {
  const activeStatusesByRec = new Map();
  for (const status of dataset.statuses || []) {
    if (status.provenance?.supersededBy) continue;
    if (status.provenance?.retrievalStatus !== 'verified') continue;
    const list = activeStatusesByRec.get(status.recommendationId) || [];
    list.push(status);
    activeStatusesByRec.set(status.recommendationId, list);
  }

  const conflicts = [];
  const conflictingRecommendationIds = new Set();

  for (const [recommendationId, activeList] of activeStatusesByRec.entries()) {
    if (activeList.length < 2) continue;
    const trackingSet = new Set(activeList.map((s) => s.trackingState));
    const closureSet = new Set(activeList.map((s) => Boolean(s.verifiedClosureRecorded)));
    const actionDateSet = new Set(activeList.map((s) => s.authorityActionDate || ''));
    if (trackingSet.size > 1 || closureSet.size > 1 || actionDateSet.size > 1) {
      conflictingRecommendationIds.add(recommendationId);
      conflicts.push({
        conflictId: `conflict-status-${recommendationId}`,
        recommendationId,
        field: trackingSet.size > 1 ? 'trackingState' : 'authorityActionDate',
        reason:
          'Multiple active official records disagree on corrective action or closure status; preserved side-by-side without choosing a winner.',
        claims: activeList.map((s) => ({
          recordId: s.id,
          trackingState: s.trackingState,
          verifiedClosureRecorded: Boolean(s.verifiedClosureRecorded),
          authorityActionDate: s.authorityActionDate || null,
          followUpInspectionDate: s.followUpInspectionDate || null,
          statusSummary: s.statusSummary,
          sourceName: s.provenance?.sourceName || '',
          sourceUrl: s.provenance?.sourceUrl || '',
          referenceNumber: s.provenance?.referenceNumber || '',
          lastVerifiedDate: s.provenance?.lastVerifiedDate || '',
          documentVersion: s.provenance?.documentVersion || '',
          checksum: s.provenance?.checksum || '',
        })),
      });
    }
  }

  const healthByRecordId = {};
  const counts = {
    [HEALTH_STATES.HEALTHY]: 0,
    [HEALTH_STATES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATES.STALE]: 0,
    [HEALTH_STATES.CONFLICTING]: 0,
    [HEALTH_STATES.UNAVAILABLE]: 0,
    [HEALTH_STATES.MISSING_PROVENANCE]: 0,
  };
  const linkageFailures = [];

  const inspectedRecords = [
    ...(dataset.locations || []),
    ...(dataset.documents || []),
    ...(dataset.recommendations || []),
    ...(dataset.statuses || []),
  ];

  for (const rec of inspectedRecords) {
    if (rec.provenance?.supersededBy) continue;
    const linkage = validateRecordLinkage(rec, dataset);
    if (!linkage.valid) {
      linkageFailures.push({ recordId: rec.id, entityType: rec.entityType, errors: linkage.errors });
    }
    const isConflicting =
      rec.entityType === ENTITY_TYPES.STATUS &&
      conflictingRecommendationIds.has(rec.recommendationId);
    const assessment = assessRecordHealth(rec, {
      referenceDate,
      hasConflict: isConflicting,
      linkageValid: linkage.valid,
    });
    healthByRecordId[rec.id] = assessment;
    counts[assessment.healthState] += 1;
  }

  return {
    referenceDate,
    counts,
    healthByRecordId,
    conflicts,
    conflictingRecommendationIds: Array.from(conflictingRecommendationIds),
    linkageFailures,
  };
}

function getNaturalSeriesKey(record) {
  if (
    record.entityType === ENTITY_TYPES.RECOMMENDATION &&
    record.recommendationCode &&
    record.locationId
  ) {
    return `recommendation::${record.locationId.toLowerCase()}::${record.recommendationCode.trim().toLowerCase()}`;
  }
  if (record.entityType === ENTITY_TYPES.DOCUMENT && record.referenceNumber && record.authorityId) {
    return `document::${record.authorityId.toLowerCase()}::${record.referenceNumber.trim().toLowerCase()}`;
  }
  return '';
}

/**
 * Validates, deduplicates, checks linkage/permissions, and ingests a batch with
 * immutable version archival (`archivedHistory[]`) and collision/regression protection.
 */
export function ingestShelterClosureBatch(
  dataset,
  incomingRecords = [],
  { role = ROLES.PUBLIC_VIEWER, referenceDate = CATALOG_REFERENCE_DATE } = {},
) {
  assertPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);

  const nextDataset = structuredClone(dataset);
  const accepted = [];
  const superseded = [];
  const duplicatesSkipped = [];
  const rejected = [];

  for (const rawInput of incomingRecords) {
    let adapted;
    try {
      adapted = adaptNormalizedClosureRecord(rawInput);
    } catch (err) {
      rejected.push({ id: rawInput?.id || 'unknown', reason: err.message });
      continue;
    }

    const record = adapted.record;

    try {
      assertNoForbiddenOutOfScopeClaims(record, `Ingest(${record.id || 'unknown'})`);
    } catch (err) {
      rejected.push({ id: record.id || 'unknown', reason: err.message });
      continue;
    }

    const forbiddenKeys = findForbiddenSensitiveKeys(record);
    if (forbiddenKeys.length > 0) {
      rejected.push({
        id: record.id || 'unknown',
        reason: `Forbidden resident identity or sensitive key(s) detected: ${forbiddenKeys.join(', ')}.`,
      });
      continue;
    }

    const sensitiveTextHits = scanObjectForSensitiveText(record);
    if (sensitiveTextHits.length > 0) {
      rejected.push({
        id: record.id || 'unknown',
        reason: `Resident identity or personal PII content detected at ${sensitiveTextHits.map((h) => h.path).join(', ')}.`,
      });
      continue;
    }

    const entityValidation = validateNormalizedEntity(record);
    if (!entityValidation.valid) {
      rejected.push({ id: record.id || 'unknown', reason: entityValidation.errors.join(' ') });
      continue;
    }

    if (record.entityType === ENTITY_TYPES.LOCATION && record.publicEnquiryDesk) {
      const deskCheck = validatePublicEnquiryDesk(record.publicEnquiryDesk);
      if (!deskCheck.valid) {
        rejected.push({ id: record.id, reason: deskCheck.errors.join(' ') });
        continue;
      }
    }

    if (
      record.provenance?.retrievalStatus === 'verified' &&
      !isOfficialGovernmentUrl(record.provenance?.sourceUrl)
    ) {
      rejected.push({
        id: record.id,
        reason:
          'Verified official records require an HTTPS government portal URL (.gov.in or .nic.in).',
      });
      continue;
    }

    const linkage = validateRecordLinkage(record, nextDataset);
    if (!linkage.valid) {
      rejected.push({ id: record.id, reason: linkage.errors.join(' ') });
      continue;
    }

    const collectionName = COLLECTION_BY_ENTITY[record.entityType];
    const collection = nextDataset[collectionName];
    if (!Array.isArray(collection)) {
      rejected.push({ id: record.id, reason: `Unsupported collection for ${record.entityType}.` });
      continue;
    }

    const naturalKey = getNaturalSeriesKey(record);
    const naturalCollision = naturalKey
      ? collection.find(
          (item) =>
            getNaturalSeriesKey(item) === naturalKey &&
            item.logicalSeriesId !== record.logicalSeriesId,
        )
      : null;

    if (naturalCollision) {
      rejected.push({
        id: record.id,
        reason: `Natural-key collision with existing record "${naturalCollision.id}" (${naturalKey}).`,
      });
      continue;
    }

    const existingIdx = collection.findIndex(
      (item) => item.logicalSeriesId === record.logicalSeriesId && !item.provenance?.supersededBy,
    );

    if (existingIdx === -1) {
      collection.push(record);
      accepted.push({
        id: record.id,
        entityType: record.entityType,
        logicalSeriesId: record.logicalSeriesId,
      });
      continue;
    }

    const existing = collection[existingIdx];
    const existingVer = existing.provenance?.documentVersion || '1.0.0';
    const incomingVer = record.provenance?.documentVersion || '1.0.0';
    const cmp = compareSemver(incomingVer, existingVer);

    if (cmp === 0) {
      if (record.provenance?.contentHash === existing.provenance?.contentHash) {
        duplicatesSkipped.push({
          id: record.id,
          logicalSeriesId: record.logicalSeriesId,
          version: incomingVer,
          reason: 'duplicate_identical_hash',
        });
      } else {
        rejected.push({
          id: record.id,
          reason: `immutable_version_collision: logicalSeriesId "${record.logicalSeriesId}" already exists at v${existingVer} with different SHA-256 hash.`,
        });
      }
      continue;
    }

    if (cmp < 0) {
      rejected.push({
        id: record.id,
        reason: `version_regression: incoming v${incomingVer} is older than active v${existingVer}.`,
      });
      continue;
    }

    const archivedSnapshot = structuredClone(existing);
    archivedSnapshot.archivedHistory = [];
    archivedSnapshot.provenance = {
      ...archivedSnapshot.provenance,
      retrievalStatus: 'archived',
      supersededBy: record.id,
    };
    const newStart = record.effectiveFrom || referenceDate;
    if (
      newStart &&
      (!archivedSnapshot.effectiveTo ||
        (isValidIsoDate(archivedSnapshot.effectiveTo) &&
          isValidIsoDate(newStart) &&
          archivedSnapshot.effectiveTo >= newStart))
    ) {
      archivedSnapshot.effectiveTo = isoDayBefore(newStart) || referenceDate;
    }

    const upgraded = structuredClone(record);
    upgraded.archivedHistory = [...(existing.archivedHistory || []), archivedSnapshot];
    upgraded.provenance = {
      ...upgraded.provenance,
      supersedesRecordId: existing.id,
      previousContentHash: existing.provenance?.contentHash || '',
    };

    collection[existingIdx] = upgraded;
    superseded.push({
      previousId: existing.id,
      nextId: upgraded.id,
      logicalSeriesId: upgraded.logicalSeriesId,
      previousVersion: existingVer,
      nextVersion: incomingVer,
      diffs: diffRecordVersions(archivedSnapshot, upgraded),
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

const OUT_OF_SCOPE_SUBMISSION_PATTERNS = [
  /certify\s+(?:shelter|facility)\s+safety/i,
  /issue\s+safety\s+certificate/i,
  /auto[-\s]?approve/i,
  /process\s+(?:fine|payment)/i,
  /legal\s+determination/i,
];

/**
 * Validates and redacts public broken-link or inspection-followup observations.
 * Stored strictly in `dataLayer: 'public_submission'` with `verifiedOfficial: false`.
 */
export function createPublicSubmission({
  recommendationId,
  locationId = '',
  category = 'public_submission',
  summary = '',
  details = '',
  referenceUrl = '',
  submittedAt = new Date().toISOString().slice(0, 10),
}) {
  const cleanRecommendationId = String(recommendationId || '').trim();
  const rawSummary = String(summary || '').trim();
  const rawDetails = String(details || '').trim();
  const rawUrl = String(referenceUrl || '').trim();

  if (!cleanRecommendationId) {
    throw new Error('Select a target inspection recommendation before submitting an observation.');
  }
  if (rawSummary.length < 10) {
    throw new Error('Summary must be at least 10 characters.');
  }
  if (rawUrl && !safeHttpUrl(rawUrl)) {
    throw new Error('Reference URL must start with https:// or http://.');
  }
  const combined = `${rawSummary} ${rawDetails}`;
  if (OUT_OF_SCOPE_SUBMISSION_PATTERNS.some((pat) => pat.test(combined))) {
    throw new Error(
      'Civic Help Setu cannot certify shelter facility safety, grant automatic approvals, process payments, or make legal determinations.',
    );
  }

  const summaryRedacted = redactResidentAndSensitiveText(rawSummary);
  const detailsRedacted = redactResidentAndSensitiveText(rawDetails);
  const hadSensitiveContent =
    summaryRedacted.hadSensitiveContent || detailsRedacted.hadSensitiveContent;
  const redactions = [...summaryRedacted.redactions, ...detailsRedacted.redactions];

  const safeTimestamp = isValidIsoDateTime(submittedAt)
    ? submittedAt
    : new Date().toISOString().slice(0, 10);

  return {
    id: `sub-${cleanRecommendationId}-${safeTimestamp.replace(/[^0-9]/g, '').slice(0, 8)}-${summaryRedacted.sanitizedText.slice(0, 8).replace(/[^a-z0-9]/gi, '').toLowerCase() || 'note'}`,
    dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
    verifiedOfficial: false,
    isOfficialFact: false,
    recommendationId: cleanRecommendationId,
    locationId,
    category: hadSensitiveContent ? 'sensitive_redaction_hold' : category,
    status: hadSensitiveContent ? 'held_sensitive' : 'queued',
    summary: summaryRedacted.sanitizedText,
    details: detailsRedacted.sanitizedText,
    referenceUrl: safeHttpUrl(rawUrl),
    submittedAt: safeTimestamp,
    hadSensitiveContent,
    redactions,
  };
}

/**
 * Builds the editorial review queue combining source-health findings, conflicts,
 * linkage failures, and de-identified public submissions.
 */
export function buildEditorialReviewQueue(
  dataset,
  {
    referenceDate = CATALOG_REFERENCE_DATE,
    publicSubmissions = [],
    existingOverrides = [],
    healthReport = null,
  } = {},
) {
  const health = healthReport || runSourceHealthChecks(dataset, { referenceDate });
  const overrideMap = new Map(existingOverrides.map((item) => [item.id, item]));
  const items = [];

  for (const conflict of health.conflicts) {
    const id = `rev-${conflict.conflictId}`;
    const existing = overrideMap.get(id);
    items.push(
      existing || {
        id,
        category: 'conflict',
        recommendationId: conflict.recommendationId,
        targetRecordId: conflict.claims.map((c) => c.recordId).join(', '),
        summary: `Conflicting official claims on ${conflict.field} (${conflict.claims.length} active records).`,
        status: 'conflict_unresolved',
        sourceDataLayer: DATA_LAYERS.OFFICIAL,
        updatedAt: referenceDate,
      },
    );
  }

  for (const [recordId, info] of Object.entries(health.healthByRecordId)) {
    const recId =
      dataset.statuses?.find((s) => s.id === recordId)?.recommendationId ||
      dataset.documents?.find((d) => d.id === recordId)?.recommendationId ||
      recordId;
    if (info.healthState === HEALTH_STATES.STALE) {
      const id = `rev-stale-${recordId}`;
      items.push(
        overrideMap.get(id) || {
          id,
          category: 'stale_record',
          recommendationId: recId,
          targetRecordId: recordId,
          summary: `Stale official record (${info.ageDays} days old): ${info.reason}`,
          status: 'queued',
          sourceDataLayer: DATA_LAYERS.OFFICIAL,
          updatedAt: referenceDate,
        },
      );
    } else if (info.healthState === HEALTH_STATES.UNAVAILABLE) {
      const id = `rev-unavail-${recordId}`;
      items.push(
        overrideMap.get(id) || {
          id,
          category: 'unavailable_source',
          recommendationId: recId,
          targetRecordId: recordId,
          summary: `Upstream document unavailable/withdrawn: ${info.reason}`,
          status: 'needs_official_source',
          sourceDataLayer: DATA_LAYERS.OFFICIAL,
          updatedAt: referenceDate,
        },
      );
    } else if (info.healthState === HEALTH_STATES.MISSING_PROVENANCE) {
      const id = `rev-missing-${recordId}`;
      items.push(
        overrideMap.get(id) || {
          id,
          category: 'missing_provenance',
          recommendationId: recId,
          targetRecordId: recordId,
          summary: `Missing provenance or verification date: ${info.reason}`,
          status: 'needs_official_source',
          sourceDataLayer: DATA_LAYERS.OFFICIAL,
          updatedAt: referenceDate,
        },
      );
    }
  }

  for (const sub of publicSubmissions) {
    const id = `rev-${sub.id}`;
    items.push(
      overrideMap.get(id) || {
        id,
        category: sub.category || 'public_submission',
        recommendationId: sub.recommendationId,
        targetRecordId: sub.id,
        summary: sub.summary,
        status: sub.status || 'queued',
        sourceDataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
        updatedAt: sub.submittedAt || referenceDate,
      },
    );
  }

  return items;
}

/**
 * Transitions a moderation item under RBAC and state-machine enforcement,
 * appending an immutable, resident-scrubbed audit trail entry.
 */
export function transitionEditorialReviewItem({
  reviewItems = [],
  auditTrail = [],
  itemId,
  nextStatus,
  role,
  reviewerNote = '',
  timestamp = new Date().toISOString(),
}) {
  if (!REVIEW_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid review status "${nextStatus}".`);
  }
  const idx = reviewItems.findIndex((item) => item.id === itemId);
  if (idx === -1) {
    throw new Error(`Review item "${itemId}" not found.`);
  }
  const current = reviewItems[idx];
  if (!canTransitionReview(role, current.status, nextStatus)) {
    throw new Error(
      `Permission denied or invalid transition: role "${role}" cannot move "${current.status}" -> "${nextStatus}".`,
    );
  }

  const scrubbed = redactResidentAndSensitiveText(
    reviewerNote || `Status updated from ${current.status} to ${nextStatus}.`,
  );

  const updatedItem = {
    ...current,
    status: nextStatus,
    updatedAt: timestamp,
    lastNote: scrubbed.sanitizedText,
  };

  const nextItems = [...reviewItems];
  nextItems[idx] = updatedItem;

  const entry = {
    id: `aud-${itemId}-${String(auditTrail.length + 1)}`,
    itemId,
    actorRole: role,
    previousStatus: current.status,
    nextStatus,
    note: scrubbed.sanitizedText,
    timestamp,
  };

  return {
    reviewItems: nextItems,
    auditTrail: [entry, ...auditTrail],
  };
}
