/**
 * Ingestion adapters, schema & boundary validation, deduplication,
 * immutable versioned change history, conflict detection, and source-health
 * monitoring for Issue #5599.
 */

import {
  CERTIFICATE_TYPES,
  COMPLETION_CERTIFICATE_STATUSES,
  DATA_LAYERS,
  DLP_CONTRACT_STATUSES,
  DLP_START_BASES,
  ENTITY_TYPES,
  HANDOVER_PHASES,
  HANDOVER_STATUSES,
  HEALTH_STATUSES,
  INSPECTION_OUTCOMES,
  INSPECTION_STAGES,
  RETRIEVAL_STATUSES,
  SCHEMA_VERSION,
  SUPPORTED_LEGACY_VERSIONS,
  WORK_CATEGORIES,
  WORK_ORDER_STATUSES,
  buildJurisdictionKey,
  checkJurisdictionBoundary,
  compareSemver,
  computeRecordHash,
  createProvenance,
  findForbiddenKeys,
  isOfficialGovernmentUrl,
  isSafeHttpUrl,
  isValidIsoDateTime,
  isValidSemver,
  migrateRecordToCurrentVersion,
  parseTimestampMs,
  sealRecord,
} from './schemas.js';

export const STALE_AFTER_DAYS = 90;
export const REVIEW_DUE_SOON_DAYS = 60;
const MS_PER_DAY = 86_400_000;

/**
 * Normalizes DD/MM/YYYY or YYYY-MM-DD strings from portal extracts into ISO dates.
 * Returns empty string if input cannot be parsed cleanly (never guesses dates).
 */
function normalizePortalDate(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (isValidIsoDateTime(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) {
    const candidate = `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
    return isValidIsoDateTime(candidate) ? candidate : '';
  }
  return '';
}

/**
 * Ingestion adapter 1: Normalizes standard v0.9.0 / v1.0.0 feed entries.
 */
export function adaptNormalizedFeedRecord(rawRecord) {
  const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(rawRecord);
  const sealed = sealRecord(record);
  return { record: sealed, migrated, fromVersion, toVersion, adapter: 'normalized_feed' };
}

/**
 * Ingestion adapter 2: Maps flat e-procurement / municipal works portal extracts
 * into normalized v1.0.0 entities without inferring missing certificates or DLP end dates.
 */
export function adaptPortalExtractRecord(rawRow = {}) {
  if (!rawRow || typeof rawRow !== 'object') {
    throw new Error('Portal extract row must be an object.');
  }
  const kind = rawRow.recordKind || 'work_order';
  const publishedAt = normalizePortalDate(rawRow.published_date || rawRow.publishedAt);
  const retrievedAt = normalizePortalDate(rawRow.retrieved_at || rawRow.retrievedAt);
  const lastVerifiedDate =
    normalizePortalDate(rawRow.last_verified_date || rawRow.lastVerifiedDate) ||
    (retrievedAt ? retrievedAt.slice(0, 10) : '');

  const provenance = createProvenance({
    sourceName: rawRow.source_name || rawRow.sourceName || '',
    sourceUrl: rawRow.portal_url || rawRow.sourceUrl || '',
    publishedAt,
    retrievedAt,
    lastVerifiedDate,
    documentVersion: rawRow.doc_version || rawRow.documentVersion || '1.0.0',
    retrievalStatus: rawRow.retrieval_status || rawRow.retrievalStatus || 'verified',
    checksumUnavailableReason: rawRow.checksum_unavailable_reason || '',
  });

  if (kind === 'completion_certificate') {
    return {
      adapter: 'e_procurement_portal_extract',
      migrated: false,
      record: sealRecord({
        id: rawRow.id || `cc-${rawRow.cert_no || 'unknown'}`.toLowerCase(),
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `cc-${rawRow.cert_no}`,
        schemaVersion: SCHEMA_VERSION,
        entityType: 'completion_certificate',
        dataLayer: DATA_LAYERS.OFFICIAL,
        isOfficialFact: true,
        workOrderId: rawRow.work_order_id || rawRow.workOrderId || '',
        certificateNumber: rawRow.cert_no || rawRow.certificateNumber || '',
        certificateType: CERTIFICATE_TYPES.includes(rawRow.cert_type)
          ? rawRow.cert_type
          : 'final',
        issuedDate: normalizePortalDate(rawRow.issued_date || rawRow.issuedDate) || null,
        effectiveCompletionDate:
          normalizePortalDate(rawRow.effective_completion_date || rawRow.effectiveCompletionDate) ||
          null,
        certifiedScopeNote: rawRow.scope_note || rawRow.certifiedScopeNote || '',
        punchListPending: Boolean(rawRow.punch_list_pending),
        certifyingOfficeTitle: rawRow.certifying_office || rawRow.certifyingOfficeTitle || '',
        linkedInspectionIds: Array.isArray(rawRow.linked_inspection_ids)
          ? rawRow.linked_inspection_ids
          : [],
        effectiveFrom:
          normalizePortalDate(rawRow.effective_from || rawRow.issued_date) || publishedAt || null,
        effectiveTo: normalizePortalDate(rawRow.effective_to) || null,
        provenance,
        archivedHistory: [],
      }),
    };
  }

  const parsedDlpMonths =
    rawRow.dlp_months !== undefined && rawRow.dlp_months !== null && rawRow.dlp_months !== ''
      ? Number(rawRow.dlp_months)
      : null;

  if (kind === 'defect_liability_clause') {
    return {
      adapter: 'e_procurement_portal_extract',
      migrated: false,
      record: sealRecord({
        id: rawRow.id || `dlp-${rawRow.work_order_id || 'unknown'}`,
        logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `dlp-${rawRow.work_order_id}`,
        schemaVersion: SCHEMA_VERSION,
        entityType: 'defect_liability_clause',
        dataLayer: DATA_LAYERS.OFFICIAL,
        isOfficialFact: true,
        workOrderId: rawRow.work_order_id || rawRow.workOrderId || '',
        clauseReference: rawRow.clause_ref || rawRow.clauseReference || '',
        dlpDurationMonths: Number.isFinite(parsedDlpMonths) ? parsedDlpMonths : null,
        dlpStartBasis: DLP_START_BASES.includes(rawRow.dlp_start_basis)
          ? rawRow.dlp_start_basis
          : 'unspecified',
        contractualDlpStartDate: normalizePortalDate(rawRow.dlp_start_date) || null,
        contractualDlpEndDate: normalizePortalDate(rawRow.dlp_end_date) || null,
        securityDepositRetentionRule:
          rawRow.retention_rule || 'Retention terms per linked contract document.',
        maintenanceObligationSummary: rawRow.maintenance_obligation || '',
        responsiblePartyDuringDlp:
          rawRow.responsible_party || 'contractor_under_authority_supervision',
        effectiveFrom: normalizePortalDate(rawRow.effective_from) || publishedAt || null,
        effectiveTo: normalizePortalDate(rawRow.effective_to) || null,
        provenance,
        archivedHistory: [],
      }),
    };
  }

  return {
    adapter: 'e_procurement_portal_extract',
    migrated: false,
    record: sealRecord({
      id: rawRow.id || `wo-${rawRow.work_order_no || 'unknown'}`.toLowerCase(),
      logicalSeriesId: rawRow.logicalSeriesId || rawRow.id || `wo-${rawRow.work_order_no}`,
      schemaVersion: SCHEMA_VERSION,
      entityType: 'work_order',
      dataLayer: DATA_LAYERS.OFFICIAL,
      isOfficialFact: true,
      workOrderNumber: rawRow.work_order_no || rawRow.workOrderNumber || '',
      tenderReferenceId: rawRow.tender_ref || rawRow.tenderReferenceId || '',
      title: rawRow.title || '',
      workCategory: WORK_CATEGORIES.includes(rawRow.work_category)
        ? rawRow.work_category
        : 'road_resurfacing',
      authorityId: rawRow.authority_id || rawRow.authorityId || '',
      supervisingAuthorityId: rawRow.supervising_authority_id || rawRow.authority_id || '',
      jurisdictionId: rawRow.jurisdiction_id || rawRow.jurisdictionId || '',
      contractorDisplayName: rawRow.contractor_entity || rawRow.contractorDisplayName || '',
      awardEffectiveDate: normalizePortalDate(rawRow.award_date) || null,
      stipulatedCompletionDate: normalizePortalDate(rawRow.stipulated_completion_date) || null,
      actualCompletionDate: normalizePortalDate(rawRow.actual_completion_date) || null,
      workOrderStatus: WORK_ORDER_STATUSES.includes(rawRow.work_order_status)
        ? rawRow.work_order_status
        : 'in_progress',
      completionCertificateStatus: COMPLETION_CERTIFICATE_STATUSES.includes(rawRow.cc_status)
        ? rawRow.cc_status
        : 'not_issued',
      dlpStatusContractFact: DLP_CONTRACT_STATUSES.includes(rawRow.dlp_status)
        ? rawRow.dlp_status
        : 'unavailable',
      handoverStatus: HANDOVER_STATUSES.includes(rawRow.handover_status)
        ? rawRow.handover_status
        : 'not_handed_over',
      effectiveFrom: normalizePortalDate(rawRow.effective_from) || publishedAt || null,
      effectiveTo: normalizePortalDate(rawRow.effective_to) || null,
      provenance,
      archivedHistory: [],
    }),
  };
}

export function computeRecordDedupeKey(record) {
  const series = record?.logicalSeriesId || record?.id || '';
  const version = record?.provenance?.documentVersion || '0.0.0';
  return `${record?.entityType || 'unknown'}::${series}::${version}`;
}

export function computeNaturalDedupeKey(record) {
  if (!record || typeof record !== 'object') return '';
  if (record.entityType === 'work_order' && record.workOrderNumber && record.jurisdictionId) {
    return `work_order_nat::${String(record.jurisdictionId).toLowerCase()}::${String(record.workOrderNumber).trim().toLowerCase()}`;
  }
  if (
    record.entityType === 'completion_certificate' &&
    record.certificateNumber &&
    record.workOrderId
  ) {
    return `cc_nat::${String(record.workOrderId).toLowerCase()}::${String(record.certificateNumber).trim().toLowerCase()}`;
  }
  return '';
}

function validateProvenance(record, errors) {
  const prov = record.provenance;
  if (!prov || typeof prov !== 'object') {
    errors.push('Missing provenance object.');
    return;
  }
  if (!prov.sourceName || typeof prov.sourceName !== 'string' || !prov.sourceName.trim()) {
    errors.push('provenance.sourceName is required.');
  }
  if (record.dataLayer === DATA_LAYERS.OFFICIAL) {
    if (!isOfficialGovernmentUrl(prov.sourceUrl)) {
      errors.push(
        'Official records require an HTTPS government portal URL (.gov.in, .nic.in, .gov, or .nic).'
      );
    }
  } else if (prov.sourceUrl && !isSafeHttpUrl(prov.sourceUrl)) {
    errors.push('provenance.sourceUrl must use https:// or http://.');
  }

  if (!isValidIsoDateTime(prov.publishedAt)) {
    errors.push('provenance.publishedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidIsoDateTime(prov.retrievedAt)) {
    errors.push('provenance.retrievedAt must be a valid ISO-8601 date or timestamp.');
  }
  if (!isValidIsoDateTime(prov.lastVerifiedDate)) {
    errors.push('provenance.lastVerifiedDate must be a valid ISO-8601 date or timestamp.');
  }
  if (isValidIsoDateTime(prov.publishedAt) && isValidIsoDateTime(prov.retrievedAt)) {
    if (parseTimestampMs(prov.retrievedAt) < parseTimestampMs(prov.publishedAt)) {
      errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
    }
  }
  if (!isValidSemver(prov.documentVersion)) {
    errors.push('provenance.documentVersion must be semantic version (e.g. 1.0.0).');
  }
  if (!RETRIEVAL_STATUSES.includes(prov.retrievalStatus)) {
    errors.push(`provenance.retrievalStatus must be one of: ${RETRIEVAL_STATUSES.join(', ')}.`);
  }
}

export function validateRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { ok: false, errors: ['Record must be an object.'], warnings };
  }

  if (
    record.schemaVersion !== SCHEMA_VERSION &&
    !SUPPORTED_LEGACY_VERSIONS.includes(record.schemaVersion)
  ) {
    errors.push(`Unsupported schemaVersion: ${String(record.schemaVersion)}.`);
  }
  if (!record.id || typeof record.id !== 'string' || !record.id.trim()) {
    errors.push('Record id is required.');
  }
  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`entityType must be one of: ${ENTITY_TYPES.join(', ')}.`);
  }
  if (!Object.values(DATA_LAYERS).includes(record.dataLayer)) {
    errors.push(`dataLayer must be one of: ${Object.values(DATA_LAYERS).join(', ')}.`);
  }

  const forbidden = findForbiddenKeys(record);
  if (forbidden.length > 0) {
    errors.push(`Forbidden PII or out-of-scope keys detected: ${forbidden.join(', ')}.`);
  }

  // Prevent data-layer spoofing
  if (record.dataLayer === DATA_LAYERS.OFFICIAL && record.isOfficialFact === false) {
    errors.push('Official records cannot set isOfficialFact: false.');
  }
  if (record.dataLayer !== DATA_LAYERS.OFFICIAL && record.isOfficialFact === true) {
    errors.push('Derived or community records cannot claim isOfficialFact: true.');
  }

  // Effective date range invariant
  if (record.effectiveFrom && !isValidIsoDateTime(record.effectiveFrom)) {
    errors.push('effectiveFrom must be a valid ISO-8601 date.');
  }
  if (record.effectiveTo && !isValidIsoDateTime(record.effectiveTo)) {
    errors.push('effectiveTo must be a valid ISO-8601 date.');
  }
  if (
    record.effectiveFrom &&
    record.effectiveTo &&
    isValidIsoDateTime(record.effectiveFrom) &&
    isValidIsoDateTime(record.effectiveTo) &&
    parseTimestampMs(record.effectiveTo) < parseTimestampMs(record.effectiveFrom)
  ) {
    errors.push('effectiveTo cannot be earlier than effectiveFrom.');
  }

  validateProvenance(record, errors);

  switch (record.entityType) {
    case 'authority':
      if (!record.name || !String(record.name).trim()) errors.push('authority.name is required.');
      if (!record.stateCode && !record.state) errors.push('authority.state is required.');
      if (!record.district) errors.push('authority.district is required.');
      if (record.portalUrl && !isOfficialGovernmentUrl(record.portalUrl)) {
        errors.push('authority.portalUrl must be an HTTPS government portal URL.');
      }
      break;
    case 'jurisdiction':
      if (!record.stateCode && !record.state) errors.push('jurisdiction.state is required.');
      if (!record.district) errors.push('jurisdiction.district is required.');
      if (!record.ulbOrBlock) errors.push('jurisdiction.ulbOrBlock is required.');
      if (
        record.dataLayer === DATA_LAYERS.OFFICIAL &&
        !record.geographicBasisDocumentId &&
        !isOfficialGovernmentUrl(record.provenance?.sourceUrl)
      ) {
        errors.push('jurisdiction requires geographicBasisDocumentId or HTTPS government URL.');
      }
      if (!record.jurisdictionKey) {
        warnings.push('jurisdictionKey should be populated via buildJurisdictionKey().');
      }
      break;
    case 'work_order':
      if (!record.workOrderNumber) errors.push('work_order.workOrderNumber is required.');
      if (!record.title) errors.push('work_order.title is required.');
      if (!record.authorityId) errors.push('work_order.authorityId is required.');
      if (!record.jurisdictionId) errors.push('work_order.jurisdictionId is required.');
      if (!WORK_CATEGORIES.includes(record.workCategory)) {
        errors.push(`work_order.workCategory invalid: ${String(record.workCategory)}.`);
      }
      if (!WORK_ORDER_STATUSES.includes(record.workOrderStatus)) {
        errors.push(`work_order.workOrderStatus invalid: ${String(record.workOrderStatus)}.`);
      }
      if (!COMPLETION_CERTIFICATE_STATUSES.includes(record.completionCertificateStatus)) {
        errors.push(
          `work_order.completionCertificateStatus invalid: ${String(record.completionCertificateStatus)}.`
        );
      }
      if (!DLP_CONTRACT_STATUSES.includes(record.dlpStatusContractFact)) {
        errors.push(
          `work_order.dlpStatusContractFact invalid: ${String(record.dlpStatusContractFact)}.`
        );
      }
      if (!HANDOVER_STATUSES.includes(record.handoverStatus)) {
        errors.push(`work_order.handoverStatus invalid: ${String(record.handoverStatus)}.`);
      }
      break;
    case 'completion_certificate':
      if (!record.workOrderId) errors.push('completion_certificate.workOrderId is required.');
      if (!record.certificateNumber) {
        errors.push('completion_certificate.certificateNumber is required.');
      }
      if (!CERTIFICATE_TYPES.includes(record.certificateType)) {
        errors.push(
          `completion_certificate.certificateType invalid: ${String(record.certificateType)}.`
        );
      }
      if (record.issuedDate && !isValidIsoDateTime(record.issuedDate)) {
        errors.push('completion_certificate.issuedDate must be valid ISO date or null.');
      }
      if (record.effectiveCompletionDate && !isValidIsoDateTime(record.effectiveCompletionDate)) {
        errors.push(
          'completion_certificate.effectiveCompletionDate must be valid ISO date or null.'
        );
      }
      break;
    case 'inspection_record':
      if (!record.workOrderId) errors.push('inspection_record.workOrderId is required.');
      if (!record.inspectionNumber) {
        errors.push('inspection_record.inspectionNumber is required.');
      }
      if (!INSPECTION_STAGES.includes(record.inspectionStage)) {
        errors.push(`inspection_record.inspectionStage invalid: ${String(record.inspectionStage)}.`);
      }
      if (!INSPECTION_OUTCOMES.includes(record.outcome)) {
        errors.push(`inspection_record.outcome invalid: ${String(record.outcome)}.`);
      }
      if (record.inspectionDate && !isValidIsoDateTime(record.inspectionDate)) {
        errors.push('inspection_record.inspectionDate must be valid ISO date or null.');
      }
      break;
    case 'defect_liability_clause':
      if (!record.workOrderId) errors.push('defect_liability_clause.workOrderId is required.');
      if (!record.clauseReference) {
        errors.push('defect_liability_clause.clauseReference is required.');
      }
      if (!DLP_START_BASES.includes(record.dlpStartBasis)) {
        errors.push(
          `defect_liability_clause.dlpStartBasis invalid: ${String(record.dlpStartBasis)}.`
        );
      }
      if (
        record.dlpDurationMonths !== null &&
        record.dlpDurationMonths !== undefined &&
        (typeof record.dlpDurationMonths !== 'number' ||
          Number.isNaN(record.dlpDurationMonths) ||
          record.dlpDurationMonths < 0 ||
          record.dlpDurationMonths > 240)
      ) {
        errors.push('defect_liability_clause.dlpDurationMonths must be 0..240 or null.');
      }
      break;
    case 'maintenance_handover':
      if (!record.workOrderId) errors.push('maintenance_handover.workOrderId is required.');
      if (!record.handoverOrderNumber) {
        errors.push('maintenance_handover.handoverOrderNumber is required.');
      }
      if (!HANDOVER_PHASES.includes(record.handoverPhase)) {
        errors.push(`maintenance_handover.handoverPhase invalid: ${String(record.handoverPhase)}.`);
      }
      if (!record.fromAuthorityId || !record.toAuthorityId) {
        errors.push('maintenance_handover requires fromAuthorityId and toAuthorityId.');
      }
      break;
    case 'derived_assessment':
      if (!record.workOrderId) errors.push('derived_assessment.workOrderId is required.');
      if (record.dataLayer !== DATA_LAYERS.DERIVED) {
        errors.push('derived_assessment must use dataLayer: "derived".');
      }
      if (record.isOfficialFact !== false) {
        errors.push('derived_assessment must set isOfficialFact: false.');
      }
      break;
    default:
      break;
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Validates referential integrity and jurisdiction boundary constraints across a dataset.
 */
export function validateDatasetIntegrity(records = []) {
  const errors = [];
  const boundaryIssues = [];
  const byId = new Map();
  const authorities = new Map();
  const jurisdictions = new Map();
  const workOrders = new Map();

  records.forEach((rec) => {
    if (rec?.id) byId.set(rec.id, rec);
    if (rec?.entityType === 'authority') authorities.set(rec.id, rec);
    if (rec?.entityType === 'jurisdiction') jurisdictions.set(rec.id, rec);
    if (rec?.entityType === 'work_order') workOrders.set(rec.id, rec);
  });

  records.forEach((rec) => {
    const check = validateRecord(rec);
    if (!check.ok) {
      errors.push(`${rec?.id || 'unknown'}: ${check.errors.join(' ')}`);
    }
    if (rec?.entityType === 'work_order') {
      const auth = authorities.get(rec.authorityId);
      const jur = jurisdictions.get(rec.jurisdictionId);
      if (!auth) errors.push(`${rec.id}: Missing authority "${rec.authorityId}".`);
      if (!jur) errors.push(`${rec.id}: Missing jurisdiction "${rec.jurisdictionId}".`);
      if (auth && jur) {
        const boundary = checkJurisdictionBoundary(auth, jur);
        if (!boundary.withinBoundary) {
          boundaryIssues.push({
            workOrderId: rec.id,
            boundaryStatus: boundary.boundaryStatus,
            reason: boundary.reason,
          });
        }
      }
    }
    if (rec?.entityType === 'maintenance_handover') {
      const wo = workOrders.get(rec.workOrderId);
      const toAuth = authorities.get(rec.toAuthorityId);
      const fromAuth = authorities.get(rec.fromAuthorityId);
      if (!wo) errors.push(`${rec.id}: Missing workOrder "${rec.workOrderId}".`);
      if (!toAuth) errors.push(`${rec.id}: Missing receiving authority "${rec.toAuthorityId}".`);
      if (wo && fromAuth && toAuth) {
        const jur = jurisdictions.get(rec.toJurisdictionId || wo.jurisdictionId);
        const boundary = checkJurisdictionBoundary(fromAuth, jur, {
          allowCrossJurisdictionHandover: Boolean(rec.interAgencyTransferAuthorized),
          handoverToAuthority: toAuth,
        });
        if (!boundary.withinBoundary) {
          boundaryIssues.push({
            workOrderId: wo.id,
            handoverId: rec.id,
            boundaryStatus: boundary.boundaryStatus,
            reason: boundary.reason,
          });
        }
      }
    }
  });

  return {
    ok: errors.length === 0 && boundaryIssues.length === 0,
    errors,
    boundaryIssues,
  };
}

/**
 * Detects duplicate records across exact dedupe keys, SHA-256 hashes, and natural keys.
 */
export function detectDuplicates(records = []) {
  const seenSeriesVersion = new Map();
  const seenNatural = new Map();
  const duplicates = [];

  records.forEach((rec) => {
    const dvKey = computeRecordDedupeKey(rec);
    if (seenSeriesVersion.has(dvKey)) {
      duplicates.push({
        type: 'series_version_duplicate',
        key: dvKey,
        existingId: seenSeriesVersion.get(dvKey),
        duplicateId: rec.id,
      });
    } else {
      seenSeriesVersion.set(dvKey, rec.id);
    }

    const natKey = computeNaturalDedupeKey(rec);
    if (natKey) {
      if (seenNatural.has(natKey) && seenNatural.get(natKey).logicalSeriesId !== rec.logicalSeriesId) {
        duplicates.push({
          type: 'natural_key_collision',
          key: natKey,
          existingId: seenNatural.get(natKey).id,
          duplicateId: rec.id,
        });
      } else {
        seenNatural.set(natKey, rec);
      }
    }
  });

  return duplicates;
}

/**
 * Detects conflicting claims among active verified official disclosures for the
 * same public work order (e.g., differing DLP duration, completion date, or handover agency).
 * Conflicts are always preserved side-by-side and never auto-resolved.
 */
export function detectConflicts(records = []) {
  const byWorkOrder = new Map();
  records.forEach((rec) => {
    if (
      rec.dataLayer === DATA_LAYERS.OFFICIAL &&
      rec.provenance?.retrievalStatus === 'verified' &&
      !rec.provenance?.supersededBy &&
      rec.workOrderId
    ) {
      const list = byWorkOrder.get(rec.workOrderId) || [];
      list.push(rec);
      byWorkOrder.set(rec.workOrderId, list);
    }
  });

  const conflicts = [];

  byWorkOrder.forEach((linked, workOrderId) => {
    const activeCcs = linked.filter((r) => r.entityType === 'completion_certificate');
    if (activeCcs.length >= 2) {
      const dates = new Set(activeCcs.map((c) => c.effectiveCompletionDate || 'null'));
      const types = new Set(activeCcs.map((c) => c.certificateType));
      if (dates.size > 1 || types.size > 1) {
        conflicts.push({
          id: `conflict-${workOrderId}-completion_certificate`,
          workOrderId,
          field: dates.size > 1 ? 'effectiveCompletionDate' : 'certificateType',
          label: 'Completion Certificate Date / Type Discrepancy',
          dataLayer: DATA_LAYERS.DERIVED,
          isOfficialFact: false,
          claims: activeCcs.map((c) => ({
            recordId: c.id,
            title: `${c.certificateNumber} (${c.certificateType})`,
            value: `${c.certificateType} · completion: ${c.effectiveCompletionDate || 'not specified'}`,
            publishedAt: c.provenance?.publishedAt || '',
            lastVerifiedDate: c.provenance?.lastVerifiedDate || '',
            documentVersion: c.provenance?.documentVersion || '',
            sourceName: c.provenance?.sourceName || '',
            sourceUrl: c.provenance?.sourceUrl || '',
          })),
        });
      }
    }

    const activeDlps = linked.filter((r) => r.entityType === 'defect_liability_clause');
    if (activeDlps.length >= 2) {
      const durations = new Set(activeDlps.map((d) => String(d.dlpDurationMonths ?? 'null')));
      const parties = new Set(activeDlps.map((d) => d.responsiblePartyDuringDlp));
      if (durations.size > 1 || parties.size > 1) {
        conflicts.push({
          id: `conflict-${workOrderId}-defect_liability_clause`,
          workOrderId,
          field: durations.size > 1 ? 'dlpDurationMonths' : 'responsiblePartyDuringDlp',
          label: 'Defect Liability Period Duration / Responsibility Discrepancy',
          dataLayer: DATA_LAYERS.DERIVED,
          isOfficialFact: false,
          claims: activeDlps.map((d) => ({
            recordId: d.id,
            title: d.clauseReference,
            value: `${d.dlpDurationMonths ?? 'unspecified'} months · ${d.responsiblePartyDuringDlp}`,
            publishedAt: d.provenance?.publishedAt || '',
            lastVerifiedDate: d.provenance?.lastVerifiedDate || '',
            documentVersion: d.provenance?.documentVersion || '',
            sourceName: d.provenance?.sourceName || '',
            sourceUrl: d.provenance?.sourceUrl || '',
          })),
        });
      }
    }

    const activeHandovers = linked.filter((r) => r.entityType === 'maintenance_handover');
    if (activeHandovers.length >= 2) {
      const recipients = new Set(activeHandovers.map((h) => h.toAuthorityId));
      if (recipients.size > 1) {
        conflicts.push({
          id: `conflict-${workOrderId}-maintenance_handover`,
          workOrderId,
          field: 'toAuthorityId',
          label: 'Receiving Maintenance Authority Discrepancy',
          dataLayer: DATA_LAYERS.DERIVED,
          isOfficialFact: false,
          claims: activeHandovers.map((h) => ({
            recordId: h.id,
            title: h.handoverOrderNumber,
            value: `Receiving authority: ${h.toAuthorityId} (${h.handoverPhase})`,
            publishedAt: h.provenance?.publishedAt || '',
            lastVerifiedDate: h.provenance?.lastVerifiedDate || '',
            documentVersion: h.provenance?.documentVersion || '',
            sourceName: h.provenance?.sourceName || '',
            sourceUrl: h.provenance?.sourceUrl || '',
          })),
        });
      }
    }
  });

  return conflicts;
}

/**
 * Priority-ordered source-health classification for any record.
 */
export function evaluateSourceHealth(record, options = {}) {
  const {
    asOf = new Date().toISOString(),
    staleAfterDays = STALE_AFTER_DAYS,
    reviewDueSoonDays = REVIEW_DUE_SOON_DAYS,
    conflictWorkOrderIds = new Set(),
    conflictRecordIds = new Set(),
  } = options;

  const prov = record?.provenance || {};
  const hasRequiredProvenance =
    Boolean(prov.sourceName && String(prov.sourceName).trim()) &&
    isValidIsoDateTime(prov.publishedAt) &&
    isValidIsoDateTime(prov.retrievedAt) &&
    isValidIsoDateTime(prov.lastVerifiedDate) &&
    isValidSemver(prov.documentVersion) &&
    (record?.dataLayer !== DATA_LAYERS.OFFICIAL || isOfficialGovernmentUrl(prov.sourceUrl));

  if (!hasRequiredProvenance || prov.retrievalStatus === 'missing_provenance') {
    return {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      reason: 'Missing or invalid HTTPS official URL, verification date, or semantic version.',
      ageDays: null,
    };
  }

  const isConflicting =
    conflictRecordIds.has(record.id) ||
    (record.entityType === 'work_order' && conflictWorkOrderIds.has(record.id)) ||
    (record.workOrderId && conflictWorkOrderIds.has(record.workOrderId) &&
      (record.entityType === 'completion_certificate' ||
        record.entityType === 'defect_liability_clause' ||
        record.entityType === 'maintenance_handover'));

  if (isConflicting) {
    return {
      status: HEALTH_STATUSES.CONFLICTING,
      reason: 'Active official records report conflicting terms; displayed side-by-side.',
      ageDays: null,
    };
  }

  if (prov.retrievalStatus === 'unavailable' || prov.retrievalStatus === 'withdrawn') {
    return {
      status: HEALTH_STATUSES.UNAVAILABLE,
      reason:
        prov.retrievalStatus === 'withdrawn'
          ? 'Official certificate or notice was withdrawn; prior metadata preserved without inference.'
          : 'Official source document unavailable or unreachable; missing facts are not inferred.',
      ageDays: null,
    };
  }

  const asOfMs = parseTimestampMs(asOf);
  const verifiedMs = parseTimestampMs(prov.lastVerifiedDate);
  if (Number.isNaN(asOfMs) || Number.isNaN(verifiedMs)) {
    return {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      reason: 'Unable to parse last-verified date.',
      ageDays: null,
    };
  }

  const ageDays = Math.floor((asOfMs - verifiedMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return {
      status: HEALTH_STATUSES.REVIEW_DUE_SOON,
      reason: `Last-verified date (${prov.lastVerifiedDate}) is ahead of reference date; check timestamp.`,
      ageDays,
    };
  }
  if (ageDays > staleAfterDays) {
    return {
      status: HEALTH_STATUSES.STALE,
      reason: `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day staleness window).`,
      ageDays,
    };
  }
  if (ageDays > reviewDueSoonDays) {
    return {
      status: HEALTH_STATUSES.REVIEW_DUE_SOON,
      reason: `Last verified ${ageDays} days ago; scheduled re-verification due soon.`,
      ageDays,
    };
  }

  return {
    status: HEALTH_STATUSES.CURRENT,
    reason: `Verified ${ageDays} days ago (within ${staleAfterDays}-day freshness window).`,
    ageDays,
  };
}

export function buildHealthSummary(records = [], asOf = new Date().toISOString(), options = {}) {
  const conflicts = detectConflicts(records);
  const conflictWorkOrderIds = new Set(conflicts.map((c) => c.workOrderId));
  const conflictRecordIds = new Set(
    conflicts.flatMap((c) => c.claims.map((claim) => claim.recordId))
  );

  const healthById = {};
  const counts = {
    [HEALTH_STATUSES.CURRENT]: 0,
    [HEALTH_STATUSES.REVIEW_DUE_SOON]: 0,
    [HEALTH_STATUSES.STALE]: 0,
    [HEALTH_STATUSES.CONFLICTING]: 0,
    [HEALTH_STATUSES.UNAVAILABLE]: 0,
    [HEALTH_STATUSES.MISSING_PROVENANCE]: 0,
  };

  records.forEach((rec) => {
    const h = evaluateSourceHealth(rec, {
      asOf,
      staleAfterDays: options.staleAfterDays,
      reviewDueSoonDays: options.reviewDueSoonDays,
      conflictWorkOrderIds,
      conflictRecordIds,
    });
    healthById[rec.id] = h;
    counts[h.status] = (counts[h.status] || 0) + 1;
  });

  return {
    asOf,
    counts,
    conflicts,
    conflictWorkOrderIds: Array.from(conflictWorkOrderIds),
    healthById,
  };
}

export function buildTraceabilityReport(records = []) {
  const items = records
    .filter((rec) => rec.dataLayer === DATA_LAYERS.OFFICIAL)
    .map((rec) => {
      const hasUrl = isOfficialGovernmentUrl(rec.provenance?.sourceUrl);
      const hasDates =
        isValidIsoDateTime(rec.provenance?.publishedAt) &&
        isValidIsoDateTime(rec.provenance?.lastVerifiedDate);
      const hasJurisdictionBasis =
        rec.entityType !== 'jurisdiction' || Boolean(rec.geographicBasisDocumentId || hasUrl);
      return {
        id: rec.id,
        entityType: rec.entityType,
        title:
          rec.title ||
          rec.name ||
          rec.certificateNumber ||
          rec.clauseReference ||
          rec.handoverOrderNumber ||
          rec.wardOrZone ||
          rec.id,
        sourceUrl: rec.provenance?.sourceUrl || '',
        documentVersion: rec.provenance?.documentVersion || '0.0.0',
        lastVerifiedDate: rec.provenance?.lastVerifiedDate || '',
        retrievalStatus: rec.provenance?.retrievalStatus || 'missing_provenance',
        traceable: hasUrl && hasDates && hasJurisdictionBasis,
      };
    });

  return {
    totalOfficialRecords: items.length,
    traceableCount: items.filter((i) => i.traceable).length,
    items,
  };
}

/**
 * Ingests a batch of raw records (normalized or portal extracts) with:
 * - Adapter normalization & v0.9.0 -> v1.0.0 migration
 * - Validation & PII/out-of-scope rejection
 * - Deduplication (exact series+version & natural-key checks)
 * - Immutable version collision protection & archival into archivedHistory
 */
export function ingestBatch(existingRecords = [], incomingRawRecords = [], options = {}) {
  const { adapterMode = 'auto' } = options;
  const nextRecords = existingRecords.map((r) => structuredClone(r));
  const bySeries = new Map();
  const byDedupeKey = new Map();
  const byNaturalKey = new Map();

  nextRecords.forEach((rec, index) => {
    const series = `${rec.entityType}::${rec.logicalSeriesId || rec.id}`;
    bySeries.set(series, index);
    byDedupeKey.set(computeRecordDedupeKey(rec), {
      index,
      hash: rec.contentHash || computeRecordHash(rec),
    });
    const nat = computeNaturalDedupeKey(rec);
    if (nat) byNaturalKey.set(nat, rec.logicalSeriesId || rec.id);
  });

  const report = {
    accepted: [],
    migrated: [],
    superseded: [],
    duplicatesSkipped: [],
    rejected: [],
  };

  incomingRawRecords.forEach((rawCandidate, idx) => {
    let adapted;
    try {
      const isPortalExtract =
        adapterMode === 'portal_extract' ||
        (adapterMode === 'auto' &&
          rawCandidate &&
          typeof rawCandidate === 'object' &&
          !rawCandidate.schemaVersion &&
          (rawCandidate.work_order_no || rawCandidate.cert_no || rawCandidate.recordKind));
      adapted = isPortalExtract
        ? adaptPortalExtractRecord(rawCandidate)
        : adaptNormalizedFeedRecord(rawCandidate);
    } catch (err) {
      report.rejected.push({
        id: rawCandidate?.id || `row-${idx}`,
        errors: [err.message || 'Adapter error.'],
      });
      return;
    }

    const candidate = adapted.record;
    if (adapted.migrated) {
      report.migrated.push({
        id: candidate.id,
        fromVersion: adapted.fromVersion,
        toVersion: adapted.toVersion,
      });
    }

    const validation = validateRecord(candidate);
    if (!validation.ok) {
      report.rejected.push({ id: candidate.id || `row-${idx}`, errors: validation.errors });
      return;
    }

    const dedupeKey = computeRecordDedupeKey(candidate);
    const hash = candidate.contentHash || computeRecordHash(candidate);
    const existingSameVersion = byDedupeKey.get(dedupeKey);

    if (existingSameVersion) {
      if (existingSameVersion.hash === hash) {
        report.duplicatesSkipped.push({ id: candidate.id, reason: 'exact_duplicate' });
      } else {
        report.rejected.push({
          id: candidate.id,
          errors: [
            `Immutable version collision: version ${candidate.provenance.documentVersion} already exists with different content.`,
          ],
        });
      }
      return;
    }

    const natKey = computeNaturalDedupeKey(candidate);
    const series = `${candidate.entityType}::${candidate.logicalSeriesId || candidate.id}`;
    if (natKey && byNaturalKey.has(natKey) && !bySeries.has(series)) {
      report.rejected.push({
        id: candidate.id,
        errors: [`Natural key collision on ${natKey} with series ${byNaturalKey.get(natKey)}.`],
      });
      return;
    }

    if (bySeries.has(series)) {
      const idxExisting = bySeries.get(series);
      const active = nextRecords[idxExisting];
      const cmp = compareSemver(
        candidate.provenance.documentVersion,
        active.provenance.documentVersion
      );
      if (cmp <= 0) {
        report.rejected.push({
          id: candidate.id,
          errors: [
            `Version regression rejected: incoming ${candidate.provenance.documentVersion} <= active ${active.provenance.documentVersion}.`,
          ],
        });
        return;
      }

      const archivedSnapshot = structuredClone(active);
      const existingHistory = Array.isArray(archivedSnapshot.archivedHistory)
        ? archivedSnapshot.archivedHistory
        : [];
      delete archivedSnapshot.archivedHistory;
      archivedSnapshot.provenance = {
        ...archivedSnapshot.provenance,
        retrievalStatus: 'archived',
        supersededBy: candidate.id,
      };
      if (!archivedSnapshot.effectiveTo && candidate.effectiveFrom) {
        archivedSnapshot.effectiveTo = candidate.effectiveFrom;
      }

      const updated = sealRecord({
        ...candidate,
        provenance: {
          ...candidate.provenance,
          supersedesRecordId: active.id,
          previousChecksum: active.provenance?.checksum || active.contentHash || '',
        },
        archivedHistory: [...existingHistory, archivedSnapshot],
      });
      nextRecords[idxExisting] = updated;
      byDedupeKey.set(dedupeKey, { index: idxExisting, hash });
      report.superseded.push({
        previousId: active.id,
        previousVersion: active.provenance.documentVersion,
        newId: updated.id,
        newVersion: updated.provenance.documentVersion,
      });
      report.accepted.push({ id: updated.id, adapter: adapted.adapter });
      return;
    }

    const sealed = sealRecord(candidate);
    if (sealed.entityType === 'jurisdiction' && !sealed.jurisdictionKey) {
      sealed.jurisdictionKey = buildJurisdictionKey(sealed);
    }
    const newIndex = nextRecords.push(sealed) - 1;
    bySeries.set(series, newIndex);
    byDedupeKey.set(dedupeKey, { index: newIndex, hash });
    if (natKey) byNaturalKey.set(natKey, sealed.logicalSeriesId || sealed.id);
    report.accepted.push({ id: sealed.id, adapter: adapted.adapter });
  });

  return { records: nextRecords, report };
}
