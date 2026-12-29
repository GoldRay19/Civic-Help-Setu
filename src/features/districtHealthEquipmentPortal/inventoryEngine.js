/**
 * @file inventoryEngine.js
 * @description Joins normalized authority, location, equipment, document, status, and
 * effective-period models into the district equipment inventory view; enforces distinct
 * states (installed, operational, under_maintenance, unverified); exposes provenance &
 * last-verified dates on every material claim; isolates derived indicators from official
 * records; and builds timelines, filters, low-bandwidth digests, and public exports (#5609).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_TYPES,
  EQUIPMENT_CATEGORY_LABELS,
  EQUIPMENT_STATE_META,
  EQUIPMENT_STATES,
  FACILITY_TYPE_LABELS,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  assertNoForbiddenOutOfScopeClaims,
  checkJurisdictionBoundary,
} from './schemas.js';
import {
  assessRecordHealth,
  buildEditorialReviewQueue,
  diffRecordVersions,
  runSourceHealthChecks,
} from './ingestion.js';
import { ROLES, buildSafeExportBundle, csvSafeCell } from './privacy.js';

function buildCitation(record, labelFallback = 'Official Disclosure') {
  if (!record || !record.provenance) {
    return {
      recordId: record?.id || 'missing',
      referenceNumber: 'UNLINKED',
      sourceName: labelFallback,
      sourceUrl: '',
      publishedAt: '',
      retrievedAt: '',
      lastVerifiedDate: '',
      documentVersion: '',
      checksum: '',
      contentHash: '',
      retrievalStatus: 'missing_provenance',
      availabilityNote: 'Provenance record missing.',
    };
  }
  return {
    recordId: record.id,
    referenceNumber: record.provenance.referenceNumber || record.referenceNumber || record.id,
    sourceName: record.provenance.sourceName || labelFallback,
    sourceUrl: record.provenance.sourceUrl || '',
    publishedAt: record.provenance.publishedAt || '',
    retrievedAt: record.provenance.retrievedAt || '',
    lastVerifiedDate: record.provenance.lastVerifiedDate || '',
    documentVersion: record.provenance.documentVersion || '1.0.0',
    checksum: record.provenance.checksum || '',
    contentHash: record.provenance.contentHash || '',
    retrievalStatus: record.provenance.retrievalStatus || 'verified',
    availabilityNote: record.provenance.availabilityNote || '',
  };
}

/**
 * Computes strictly separated derived indicators for an equipment item.
 * Derived readiness metrics are withheld when active official disclosures conflict
 * or a linked source is unavailable or missing provenance.
 */
function computeDerivedEquipmentIndicators({
  primaryStatus,
  activeStatuses,
  documents,
  effectivePeriod,
  overallHealth,
  referenceDate,
}) {
  const hasConflict = overallHealth === HEALTH_STATES.CONFLICTING;
  const hasUnavailable = overallHealth === HEALTH_STATES.UNAVAILABLE;
  const hasMissing = overallHealth === HEALTH_STATES.MISSING_PROVENANCE;
  const hasProcurement = documents.some((d) => d.documentType === DOCUMENT_TYPES.PROCUREMENT_RECORD);
  const hasMaintenanceNotice = documents.some(
    (d) => d.documentType === DOCUMENT_TYPES.MAINTENANCE_NOTICE,
  );
  const hasFacilityDisclosure = documents.some(
    (d) => d.documentType === DOCUMENT_TYPES.FACILITY_DISCLOSURE,
  );

  let indicatorStatus = 'computed';
  let withheldReason = '';
  if (hasConflict) {
    indicatorStatus = 'withheld_conflict';
    withheldReason =
      'Derived readiness indicator withheld because official disclosures report conflicting equipment states.';
  } else if (hasUnavailable) {
    indicatorStatus = 'withheld_unavailable';
    withheldReason =
      'Derived readiness indicator withheld because an official disclosure source is unavailable.';
  } else if (hasMissing) {
    indicatorStatus = 'withheld_missing_provenance';
    withheldReason =
      'Derived readiness indicator withheld because source provenance or last-verified date is missing.';
  }

  const lastVerifiedDate = primaryStatus?.provenance?.lastVerifiedDate || '';
  const ageDays =
    lastVerifiedDate && referenceDate
      ? Math.floor(
          (Date.parse(`${referenceDate}T00:00:00Z`) - Date.parse(`${lastVerifiedDate}T00:00:00Z`)) /
            86_400_000,
        )
      : null;

  const isPeriodExpired =
    Boolean(effectivePeriod?.effectiveTo) && effectivePeriod.effectiveTo < referenceDate;

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    isEstimate: true,
    indicatorStatus,
    withheldReason,
    daysSinceLastVerification: indicatorStatus === 'computed' ? ageDays : null,
    isEffectivePeriodExpired: isPeriodExpired,
    activeStatusCount: activeStatuses.length,
    evidenceCompleteness: {
      hasProcurementRecord: hasProcurement,
      hasFacilityDisclosure,
      hasMaintenanceNotice,
    },
    planningAdvisory:
      primaryStatus?.operationalState === EQUIPMENT_STATES.INSTALLED
        ? 'Installed but not yet commissioned: verify operational sign-off before scheduling service.'
        : primaryStatus?.operationalState === EQUIPMENT_STATES.UNDER_MAINTENANCE
          ? 'Under active maintenance: confirm expected resume date or alternate district facility.'
          : primaryStatus?.operationalState === EQUIPMENT_STATES.UNVERIFIED
            ? 'Unverified / missing official verification: confirm equipment availability directly with facility.'
            : hasConflict
              ? 'Official notices disagree: consult both notices before planning patient referral.'
              : 'Listed operational within reported period; confirm urgent clinical availability directly.',
  };
}

/**
 * Builds the complete district equipment inventory snapshot, timelines, source-health checks,
 * editorial moderation queue, and material-claim provenance index.
 */
export function buildEquipmentPortalSnapshot(
  dataset,
  {
    referenceDate = dataset.referenceDate || CATALOG_REFERENCE_DATE,
    publicSubmissions = null,
    reviewOverrides = [],
  } = {},
) {
  assertNoForbiddenOutOfScopeClaims(dataset, 'DistrictHealthEquipmentDataset');

  const mergedDataset = {
    ...dataset,
    publicSubmissions: publicSubmissions || dataset.publicSubmissions || [],
  };

  const authorityById = new Map((mergedDataset.authorities || []).map((a) => [a.id, a]));
  const locationById = new Map((mergedDataset.locations || []).map((l) => [l.id, l]));
  const epById = new Map((mergedDataset.effectivePeriods || []).map((p) => [p.id, p]));
  const healthReport = runSourceHealthChecks(mergedDataset, { referenceDate });
  const healthById = new Map(healthReport.checks.map((c) => [c.recordId, c]));

  const inventoryItems = (mergedDataset.equipmentItems || []).map((equipment) => {
    const location = locationById.get(equipment.locationId) || null;
    const authority = authorityById.get(equipment.authorityId) || null;
    const documents = (mergedDataset.documents || []).filter(
      (d) => d.equipmentId === equipment.id,
    );
    const statuses = (mergedDataset.statuses || []).filter(
      (s) => s.equipmentId === equipment.id,
    );
    const primaryStatus = statuses[0] || null;
    const effectivePeriod =
      epById.get(primaryStatus?.effectivePeriodId || equipment.effectivePeriodId) || null;

    const itemConflicts = healthReport.conflicts.filter((c) => c.equipmentId === equipment.id);
    const hasConflict = itemConflicts.length > 0;

    const allItemRecords = [equipment, ...documents, ...statuses];
    const healthChecks = allItemRecords.map(
      (rec) =>
        healthById.get(rec.id) ||
        assessRecordHealth(rec, { referenceDate, isConflicting: hasConflict }),
    );

    let overallHealth = HEALTH_STATES.HEALTHY;
    if (healthChecks.some((h) => h.healthState === HEALTH_STATES.MISSING_PROVENANCE) || !primaryStatus) {
      overallHealth = HEALTH_STATES.MISSING_PROVENANCE;
    } else if (hasConflict) {
      overallHealth = HEALTH_STATES.CONFLICTING;
    } else if (healthChecks.some((h) => h.healthState === HEALTH_STATES.UNAVAILABLE)) {
      overallHealth = HEALTH_STATES.UNAVAILABLE;
    } else if (healthChecks.some((h) => h.healthState === HEALTH_STATES.STALE)) {
      overallHealth = HEALTH_STATES.STALE;
    } else if (healthChecks.some((h) => h.healthState === HEALTH_STATES.REVIEW_DUE_SOON)) {
      overallHealth = HEALTH_STATES.REVIEW_DUE_SOON;
    }

    // Distinct display state: conflicting/missing/unavailable statuses explicitly surface unverified if unresolved
    const reportedStates = Array.from(new Set(statuses.map((s) => s.operationalState)));
    const effectiveOperationalState = !primaryStatus
      ? EQUIPMENT_STATES.UNVERIFIED
      : hasConflict
        ? EQUIPMENT_STATES.UNVERIFIED
        : primaryStatus.operationalState;

    const jurisdictionBoundary = checkJurisdictionBoundary({ location, authority });

    const derived = computeDerivedEquipmentIndicators({
      primaryStatus,
      activeStatuses: statuses,
      documents,
      effectivePeriod,
      overallHealth,
      referenceDate,
    });

    // Version history diffs across status & documents for this equipment item
    const versionHistory = [];
    for (const rec of [...statuses, ...documents]) {
      for (const prior of rec.archivedHistory || []) {
        versionHistory.push({
          logicalSeriesId: rec.logicalSeriesId || rec.id,
          entityType: rec.entityType,
          priorId: prior.id,
          priorVersion: prior.provenance?.documentVersion || '1.0.0',
          priorEffectiveFrom: prior.effectiveFrom || prior.provenance?.publishedAt?.slice(0, 10) || '',
          priorEffectiveTo: prior.effectiveTo || '',
          currentId: rec.id,
          currentVersion: rec.provenance?.documentVersion || '1.0.0',
          currentEffectiveFrom: rec.effectiveFrom || rec.provenance?.publishedAt?.slice(0, 10) || '',
          diffs: diffRecordVersions(prior, rec),
          priorCitation: buildCitation(prior),
          currentCitation: buildCitation(rec),
        });
      }
    }

    // Material claims registry: every displayed status/procurement/maintenance claim exposes provenance + lastVerifiedDate
    const materialClaims = [];
    for (const st of statuses) {
      materialClaims.push({
        claimId: `claim-status-${st.id}`,
        claimType: 'Equipment Operational Status',
        valueDisplay:
          EQUIPMENT_STATE_META[st.operationalState]?.label || st.operationalState,
        dataLayer: DATA_LAYERS.OFFICIAL,
        isEstimate: false,
        citation: buildCitation(st),
      });
    }
    for (const doc of documents) {
      materialClaims.push({
        claimId: `claim-doc-${doc.id}`,
        claimType: DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
        valueDisplay: doc.title,
        dataLayer: DATA_LAYERS.OFFICIAL,
        isEstimate: false,
        citation: buildCitation(doc),
      });
    }
    materialClaims.push({
      claimId: `claim-derived-${equipment.id}`,
      claimType: 'Derived Freshness & Readiness Indicator',
      valueDisplay:
        derived.indicatorStatus === 'computed'
          ? `Verified ${derived.daysSinceLastVerification ?? 0}d ago`
          : `Withheld (${derived.indicatorStatus})`,
      dataLayer: DATA_LAYERS.DERIVED,
      isEstimate: true,
      citation: buildCitation(primaryStatus || equipment),
    });

    const itemSubmissions = (mergedDataset.publicSubmissions || []).filter(
      (sub) => sub.equipmentId === equipment.id,
    );

    return {
      equipment,
      location,
      authority,
      effectivePeriod,
      documents,
      statuses,
      primaryStatus,
      reportedStates,
      effectiveOperationalState,
      overallHealth,
      healthChecks,
      itemConflicts,
      jurisdictionBoundary,
      derived,
      versionHistory,
      materialClaims,
      publicSubmissions: itemSubmissions,
    };
  });

  const timeline = buildUpdateTimeline(mergedDataset);
  const reviewQueue = buildEditorialReviewQueue(mergedDataset, {
    referenceDate,
    existingOverrides: reviewOverrides,
  });

  const stateCounts = {
    [EQUIPMENT_STATES.OPERATIONAL]: inventoryItems.filter(
      (i) => i.effectiveOperationalState === EQUIPMENT_STATES.OPERATIONAL,
    ).length,
    [EQUIPMENT_STATES.INSTALLED]: inventoryItems.filter(
      (i) => i.effectiveOperationalState === EQUIPMENT_STATES.INSTALLED,
    ).length,
    [EQUIPMENT_STATES.UNDER_MAINTENANCE]: inventoryItems.filter(
      (i) => i.effectiveOperationalState === EQUIPMENT_STATES.UNDER_MAINTENANCE,
    ).length,
    [EQUIPMENT_STATES.UNVERIFIED]: inventoryItems.filter(
      (i) => i.effectiveOperationalState === EQUIPMENT_STATES.UNVERIFIED,
    ).length,
  };

  return {
    schemaVersion: mergedDataset.schemaVersion,
    referenceDate,
    outOfScopeNotice: OUT_OF_SCOPE_NOTICE,
    inventoryItems,
    stateCounts,
    healthReport,
    conflicts: healthReport.conflicts,
    timeline,
    reviewQueue,
    publicSubmissions: mergedDataset.publicSubmissions,
  };
}

/**
 * Reverse-chronological update timeline across official disclosures, archived revisions,
 * maintenance notices, procurement records, and separate public submissions.
 */
export function buildUpdateTimeline(dataset = {}) {
  const eqMap = new Map((dataset.equipmentItems || []).map((e) => [e.id, e]));
  const locMap = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const events = [];

  for (const doc of dataset.documents || []) {
    const eq = eqMap.get(doc.equipmentId);
    const loc = locMap.get(doc.locationId);
    const ts = doc.provenance?.publishedAt || doc.provenance?.retrievedAt || '';
    if (ts) {
      events.push({
        id: `tl-doc-${doc.id}`,
        timestamp: ts,
        eventKind: doc.documentType,
        title: doc.title,
        facilityName: loc?.facilityName || '',
        equipmentName: eq?.equipmentName || '',
        detail: doc.summary,
        dataLayer: DATA_LAYERS.OFFICIAL,
        documentVersion: doc.provenance?.documentVersion || '1.0.0',
        lastVerifiedDate: doc.provenance?.lastVerifiedDate || '',
        sourceUrl: doc.provenance?.sourceUrl || '',
        checksum: doc.provenance?.checksum || '',
      });
    }
    for (const arch of doc.archivedHistory || []) {
      const archTs = arch.provenance?.publishedAt || arch.provenance?.lastVerifiedDate || '';
      if (archTs) {
        events.push({
          id: `tl-arch-${arch.id}`,
          timestamp: archTs,
          eventKind: 'archived_revision',
          title: `${arch.title} (Archived v${arch.provenance?.documentVersion || '1.0.0'})`,
          facilityName: loc?.facilityName || '',
          equipmentName: eq?.equipmentName || '',
          detail: arch.summary,
          dataLayer: DATA_LAYERS.OFFICIAL,
          documentVersion: arch.provenance?.documentVersion || '1.0.0',
          lastVerifiedDate: arch.provenance?.lastVerifiedDate || '',
          sourceUrl: arch.provenance?.sourceUrl || '',
          checksum: arch.provenance?.checksum || '',
        });
      }
    }
  }

  for (const sub of dataset.publicSubmissions || []) {
    const eq = eqMap.get(sub.equipmentId);
    const loc = locMap.get(sub.locationId);
    events.push({
      id: `tl-pub-${sub.id}`,
      timestamp: sub.submittedAt,
      eventKind: 'public_submission',
      title: `Public Submission (${sub.status})`,
      facilityName: loc?.facilityName || '',
      equipmentName: eq?.equipmentName || '',
      detail: sub.summary,
      dataLayer: DATA_LAYERS.PUBLIC_SUBMISSION,
      documentVersion: '',
      lastVerifiedDate: 'Unverified',
      sourceUrl: sub.citedOfficialUrl || '',
      checksum: '',
    });
  }

  return events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

export function filterEquipmentInventory(
  inventoryItems = [],
  {
    query = '',
    stateCode = 'all',
    district = 'all',
    facilityType = 'all',
    equipmentCategory = 'all',
    operationalState = 'all',
    healthState = 'all',
  } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return inventoryItems.filter((item) => {
    if (stateCode !== 'all' && item.location?.stateCode !== stateCode) return false;
    if (district !== 'all' && item.location?.district !== district) return false;
    if (facilityType !== 'all' && item.location?.facilityType !== facilityType) return false;
    if (equipmentCategory !== 'all' && item.equipment.equipmentCategory !== equipmentCategory) {
      return false;
    }
    if (
      operationalState !== 'all' &&
      item.effectiveOperationalState !== operationalState &&
      !item.reportedStates.includes(operationalState)
    ) {
      return false;
    }
    if (healthState !== 'all' && item.overallHealth !== healthState) return false;

    if (q) {
      const searchable = [
        item.equipment.equipmentName,
        item.equipment.equipmentCode,
        item.equipment.departmentUnit,
        item.location?.facilityName,
        item.location?.facilityCode,
        item.location?.district,
        item.location?.stateName,
        item.authority?.name,
        item.primaryStatus?.stateSummary,
        ...item.documents.map((d) => `${d.title} ${d.referenceNumber}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(q)) return false;
    }
    return true;
  });
}

export function buildLowBandwidthEquipmentDigest(item) {
  if (!item) return '';
  const st = item.primaryStatus;
  const prov = st?.provenance || item.equipment.provenance;
  const stateLabel =
    EQUIPMENT_STATE_META[item.effectiveOperationalState]?.shortLabel ||
    item.effectiveOperationalState;
  const lines = [
    `EQUIPMENT: ${item.equipment.equipmentName} (${item.equipment.equipmentCode})`,
    `FACILITY: ${item.location?.facilityName || 'Unknown'} [${FACILITY_TYPE_LABELS[item.location?.facilityType] || item.location?.facilityType || ''}]`,
    `DISTRICT / STATE: ${item.location?.district || ''} / ${item.location?.stateName || ''}`,
    `STATUS [Official]: ${stateLabel} | Health: ${item.overallHealth.toUpperCase()}`,
    `SUMMARY: ${st?.stateSummary || 'No official status notice linked.'}`,
    `EFFECTIVE PERIOD: ${item.effectivePeriod?.effectiveFrom || 'N/A'} to ${item.effectivePeriod?.effectiveTo || 'Open'}`,
    `PROVENANCE: ${prov?.sourceName || 'Missing'} | Ref ${prov?.referenceNumber || 'Missing'} | v${prov?.documentVersion || 'N/A'}`,
    `VERIFIED: ${prov?.lastVerifiedDate || 'Unverified'} | Retrieved: ${prov?.retrievedAt || 'Missing'}`,
    `SOURCE URL: ${prov?.sourceUrl || 'Missing URL'}`,
    `CHECKSUM: ${prov?.checksum || 'Missing checksum'}`,
  ];
  if (item.itemConflicts.length > 0) {
    lines.push(`CONFLICT ALERT: ${item.itemConflicts.map((c) => c.summary).join(' ')}`);
  }
  lines.push(`DISCLAIMER: ${OUT_OF_SCOPE_NOTICE}`);
  return lines.join('\n');
}

export function exportEquipmentCsv(items = []) {
  const headers = [
    'equipment_id',
    'equipment_code',
    'equipment_name',
    'category',
    'facility_name',
    'facility_code',
    'state',
    'district',
    'operational_state',
    'source_health',
    'effective_from',
    'effective_to',
    'data_layer',
    'source_name',
    'source_url',
    'reference_number',
    'document_version',
    'checksum',
    'retrieved_at',
    'last_verified_date',
    'disclaimer',
  ];
  const rows = [headers.map(csvSafeCell).join(',')];

  for (const item of items) {
    const prov = item.primaryStatus?.provenance || item.equipment.provenance;
    const row = [
      item.equipment.id,
      item.equipment.equipmentCode,
      item.equipment.equipmentName,
      EQUIPMENT_CATEGORY_LABELS[item.equipment.equipmentCategory] || item.equipment.equipmentCategory,
      item.location?.facilityName || '',
      item.location?.facilityCode || '',
      item.location?.stateName || '',
      item.location?.district || '',
      EQUIPMENT_STATE_META[item.effectiveOperationalState]?.shortLabel ||
        item.effectiveOperationalState,
      item.overallHealth,
      item.effectivePeriod?.effectiveFrom || '',
      item.effectivePeriod?.effectiveTo || '',
      DATA_LAYERS.OFFICIAL,
      prov?.sourceName || '',
      prov?.sourceUrl || '',
      prov?.referenceNumber || '',
      prov?.documentVersion || '',
      prov?.checksum || '',
      prov?.retrievedAt || '',
      prov?.lastVerifiedDate || '',
      OUT_OF_SCOPE_NOTICE,
    ];
    rows.push(row.map(csvSafeCell).join(','));
  }

  return rows.join('\n');
}

export function exportEquipmentJson(
  snapshot,
  { includePublicSubmissions = false, role = ROLES.PUBLIC_VIEWER } = {},
) {
  const officialRecords = snapshot.inventoryItems.flatMap((item) => [
    item.equipment,
    ...(item.location ? [item.location] : []),
    ...(item.authority ? [item.authority] : []),
    ...(item.effectivePeriod ? [item.effectivePeriod] : []),
    ...item.documents,
    ...item.statuses,
  ]);
  const derivedIndicators = snapshot.inventoryItems.map((item) => ({
    equipmentId: item.equipment.id,
    equipmentCode: item.equipment.equipmentCode,
    effectiveOperationalState: item.effectiveOperationalState,
    overallHealth: item.overallHealth,
    jurisdictionBoundary: item.jurisdictionBoundary,
    derived: item.derived,
    sourceReferences: item.materialClaims.map((c) => ({
      claimId: c.claimId,
      sourceName: c.citation.sourceName,
      sourceUrl: c.citation.sourceUrl,
      lastVerifiedDate: c.citation.lastVerifiedDate,
      documentVersion: c.citation.documentVersion,
      checksum: c.citation.checksum,
    })),
  }));

  const bundle = buildSafeExportBundle({
    officialRecords,
    derivedIndicators,
    publicSubmissions: snapshot.publicSubmissions,
    includePublicSubmissions,
    role,
  });
  return JSON.stringify(bundle, null, 2);
}
