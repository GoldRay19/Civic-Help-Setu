/**
 * @file explorerEngine.js
 * @description Reconciles irrigation projects, authorities, command-area map layers,
 * published documents, effective periods, statuses, and grievance channels; enforces strict
 * separation of official / derived / public_submission layers; exposes provenance & last-verified
 * date on every material claim; and builds timelines, low-bandwidth digests, and safe exports (#5610).
 */

import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_CATEGORY_LABELS,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  PARCEL_APPLICABILITY_LABELS,
  PARCEL_REFERRAL_NOTICE,
  RECONCILIATION_STATE_LABELS,
  evaluateEffectivePeriod,
  parseTimestampMs,
} from './schemas.js';
import { runSourceHealthChecks } from './ingestion.js';
import { ROLES, buildSafeExportBundle, csvSafeCell } from './privacy.js';

function buildProvenanceClaim(record, claimText, extra = {}) {
  const prov = record?.provenance || {};
  return {
    recordId: record?.id || 'missing',
    claimText,
    dataLayer: record?.dataLayer || DATA_LAYERS.OFFICIAL,
    sourceName: prov.sourceName || 'Source not listed',
    sourceUrl: prov.sourceUrl || '',
    referenceNumber: prov.referenceNumber || 'UNLINKED',
    publishedAt: prov.publishedAt || '',
    retrievedAt: prov.retrievedAt || '',
    lastVerifiedDate: prov.lastVerifiedDate || '',
    documentVersion: prov.documentVersion || '1.0.0',
    checksum: prov.checksum ?? null,
    retrievalStatus: prov.retrievalStatus || 'missing_provenance',
    availabilityNote: prov.availabilityNote || '',
    ...extra,
  };
}

function computeDerivedProjectIndicators({
  documents,
  periods,
  hasConflict,
  hasUnavailable,
  referenceDate,
}) {
  if (hasConflict) {
    return {
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialFact: false,
      estimateStatus: 'withheld_conflict',
      withheldReason:
        'Derived coverage and CCA summary withheld because active official disclosures report conflicting command-area or rotation terms.',
      linkedDocumentCount: documents.length,
      expiredPeriodCount: periods.filter((p) => p.evaluation.isExpired).length,
      reconciliationCoveragePct: null,
      daysSinceOldestVerification: null,
    };
  }

  if (hasUnavailable) {
    return {
      dataLayer: DATA_LAYERS.DERIVED,
      isOfficialFact: false,
      estimateStatus: 'withheld_unavailable',
      withheldReason:
        'Derived schedule indicators withheld while a linked official notice or PDF is unavailable.',
      linkedDocumentCount: documents.length,
      expiredPeriodCount: periods.filter((p) => p.evaluation.isExpired).length,
      reconciliationCoveragePct: null,
      daysSinceOldestVerification: null,
    };
  }

  const refMs = parseTimestampMs(referenceDate);
  const ages = documents
    .map((d) => parseTimestampMs(d.provenance?.lastVerifiedDate))
    .filter((ms) => !Number.isNaN(ms) && !Number.isNaN(refMs))
    .map((ms) => Math.max(0, Math.floor((refMs - ms) / 86_400_000)));

  const hasBoundary = documents.some(
    (d) =>
      d.documentCategory === 'project_boundary_order' ||
      d.documentCategory === 'command_area_register',
  );
  const hasRotation = documents.some((d) => d.documentCategory === 'rotation_notice');
  const hasBeneficiary = documents.some((d) => d.documentCategory === 'beneficiary_notice');
  const stageScore = [hasBoundary, hasRotation, hasBeneficiary].filter(Boolean).length;

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    estimateStatus: 'computed',
    withheldReason: '',
    linkedDocumentCount: documents.length,
    expiredPeriodCount: periods.filter((p) => p.evaluation.isExpired).length,
    reconciliationCoveragePct: Math.round((stageScore / 3) * 100),
    daysSinceOldestVerification: ages.length > 0 ? Math.max(...ages) : null,
  };
}

export function buildReconciliationSnapshot(
  dataset,
  { referenceDate = dataset?.referenceDate || CATALOG_REFERENCE_DATE } = {},
) {
  const healthSummary = runSourceHealthChecks(dataset, { referenceDate });
  const authoritiesById = new Map((dataset.authorities || []).map((a) => [a.id, a]));
  const locationsById = new Map((dataset.locations || []).map((l) => [l.id, l]));
  const periodsById = new Map((dataset.effectivePeriods || []).map((p) => [p.id, p]));
  const documentsById = new Map((dataset.documents || []).map((d) => [d.id, d]));
  const statusesById = new Map((dataset.statuses || []).map((s) => [s.id, s]));

  const reconciledProjects = (dataset.projects || []).map((project) => {
    const authority = authoritiesById.get(project.authorityId) || null;
    const location = locationsById.get(project.locationId) || null;
    const statusRecord = statusesById.get(project.statusId) || null;
    const periods = (project.effectivePeriodIds || [])
      .map((id) => periodsById.get(id))
      .filter(Boolean)
      .map((period) => ({
        ...period,
        evaluation: evaluateEffectivePeriod(period, referenceDate),
      }));

    const documents = (dataset.documents || [])
      .filter((d) => d.projectId === project.id || (project.documentIds || []).includes(d.id))
      .filter((doc, index, arr) => arr.findIndex((x) => x.id === doc.id) === index)
      .map((doc) => ({
        ...doc,
        health: healthSummary.healthById[doc.id] || { status: HEALTH_STATES.MISSING_PROVENANCE },
      }))
      .sort((a, b) =>
        String(b.provenance?.publishedAt || '').localeCompare(String(a.provenance?.publishedAt || '')),
      );

    // Also include documents referenced via ID even if projectId wasn't duplicated
    (project.documentIds || []).forEach((docId) => {
      if (!documents.some((d) => d.id === docId) && documentsById.has(docId)) {
        const doc = documentsById.get(docId);
        documents.push({
          ...doc,
          health: healthSummary.healthById[doc.id] || { status: HEALTH_STATES.MISSING_PROVENANCE },
        });
      }
    });

    const conflicts = healthSummary.conflicts.filter((c) => c.projectId === project.id);
    const hasConflict = conflicts.length > 0;
    const hasUnavailable = documents.some(
      (d) =>
        d.provenance?.retrievalStatus === 'unavailable' ||
        d.health?.status === HEALTH_STATES.UNAVAILABLE,
    );
    const hasStale =
      documents.some((d) => d.health?.status === HEALTH_STATES.STALE) ||
      healthSummary.healthById[location?.id]?.status === HEALTH_STATES.STALE;
    const hasExpiredPeriod = periods.some((p) => p.evaluation.isExpired);

    let overallHealth = HEALTH_STATES.HEALTHY;
    if (hasConflict) overallHealth = HEALTH_STATES.CONFLICTING;
    else if (hasUnavailable) overallHealth = HEALTH_STATES.UNAVAILABLE;
    else if (hasStale) overallHealth = HEALTH_STATES.STALE;
    else if (
      documents.some((d) => d.health?.status === HEALTH_STATES.REVIEW_DUE_SOON) ||
      healthSummary.healthById[location?.id]?.status === HEALTH_STATES.REVIEW_DUE_SOON
    ) {
      overallHealth = HEALTH_STATES.REVIEW_DUE_SOON;
    }

    const derivedIndicators = computeDerivedProjectIndicators({
      documents,
      periods,
      hasConflict,
      hasUnavailable,
      referenceDate,
    });

    const materialClaims = [];
    if (location?.mapLayer) {
      materialClaims.push(
        buildProvenanceClaim(
          location,
          `Map Layer (${location.mapLayer.scale}): ${location.mapLayer.layerTitle} — ${PARCEL_APPLICABILITY_LABELS[location.mapLayer.parcelApplicability] || 'Refer Parcel Queries to Authority'}`,
          {
            claimKind: 'map_layer',
            scale: location.mapLayer.scale,
            mapSource: location.mapLayer.sourceName,
            referralAuthority: authority?.name || 'Jurisdictional Irrigation Office',
          },
        ),
      );
    }
    documents.forEach((doc) => {
      materialClaims.push(
        buildProvenanceClaim(
          doc,
          `${DOCUMENT_CATEGORY_LABELS[doc.documentCategory] || doc.documentCategory}: ${doc.title} (v${doc.provenance?.documentVersion || '1.0.0'})`,
          { claimKind: 'document', documentCategory: doc.documentCategory },
        ),
      );
    });
    if (statusRecord) {
      materialClaims.push(
        buildProvenanceClaim(statusRecord, statusRecord.statusSummary, {
          claimKind: 'status',
          reconciliationState: statusRecord.reconciliationState,
        }),
      );
    }

    const publicSubmissions = (dataset.publicSubmissions || []).filter(
      (s) => s.projectId === project.id,
    );

    const timelineEvents = [];
    periods.forEach((period) => {
      if (period.effectiveFrom) {
        timelineEvents.push({
          id: `tl-start-${period.id}`,
          date: period.effectiveFrom,
          kind: 'effective_period_start',
          title: `Effective Start: ${period.label}`,
          detail: `${period.season} (${period.irrigationYear}) — ${period.evaluation.reason}`,
          dataLayer: period.dataLayer,
          provenance: period.provenance,
        });
      }
      if (period.effectiveTo) {
        timelineEvents.push({
          id: `tl-end-${period.id}`,
          date: period.effectiveTo,
          kind: period.evaluation.isExpired ? 'effective_period_expired' : 'effective_period_end',
          title: `${period.evaluation.isExpired ? 'Expired Period' : 'Scheduled Period End'}: ${period.label}`,
          detail: period.evaluation.reason,
          dataLayer: period.dataLayer,
          provenance: period.provenance,
        });
      }
    });
    documents.forEach((doc) => {
      (doc.archivedHistory || []).forEach((archived) => {
        timelineEvents.push({
          id: `tl-arch-${archived.id}`,
          date: archived.provenance?.publishedAt || '',
          kind: 'archived_version',
          title: `Archived v${archived.provenance?.documentVersion}: ${archived.title}`,
          detail: `Superseded by ${doc.id} (v${doc.provenance?.documentVersion}).`,
          dataLayer: DATA_LAYERS.OFFICIAL,
          provenance: archived.provenance,
        });
      });
      timelineEvents.push({
        id: `tl-doc-${doc.id}`,
        date: doc.provenance?.publishedAt || '',
        kind: doc.documentCategory,
        title: `${DOCUMENT_CATEGORY_LABELS[doc.documentCategory] || doc.documentCategory}: ${doc.title}`,
        detail: doc.summary,
        dataLayer: doc.dataLayer,
        provenance: doc.provenance,
      });
    });

    timelineEvents.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    return {
      project,
      authority,
      location,
      statusRecord,
      periods,
      documents,
      conflicts,
      hasConflict,
      hasUnavailable,
      hasStale,
      hasExpiredPeriod,
      overallHealth,
      derivedIndicators,
      materialClaims,
      publicSubmissions,
      timelineEvents,
      reconciliationLabel:
        RECONCILIATION_STATE_LABELS[statusRecord?.reconciliationState] ||
        'Reconciled Reference',
    };
  });

  const kpis = {
    totalProjects: reconciledProjects.length,
    reconciledCount: reconciledProjects.filter((p) => !p.hasConflict && !p.hasUnavailable && !p.hasStale)
      .length,
    conflictingCount: reconciledProjects.filter((p) => p.hasConflict).length,
    unavailableCount: reconciledProjects.filter((p) => p.hasUnavailable).length,
    staleOrExpiredCount: reconciledProjects.filter((p) => p.hasStale || p.hasExpiredPeriod).length,
    uncertainParcelReferralCount: reconciledProjects.filter(
      (p) =>
        p.location?.mapLayer?.parcelApplicability === 'uncertain_refer_authority' ||
        p.location?.mapLayer?.parcelApplicability === 'command_boundary_only',
    ).length,
  };

  return {
    referenceDate,
    projects: reconciledProjects,
    healthSummary,
    kpis,
    publicSubmissions: dataset.publicSubmissions || [],
    reviewQueue: dataset.reviewQueue || [],
    auditLog: dataset.auditLog || [],
  };
}

export function filterReconciledProjects(projects = [], filters = {}) {
  const {
    query = '',
    stateCode = 'all',
    authorityId = 'all',
    documentCategory = 'all',
    season = 'all',
    healthState = 'all',
    reconciliationState = 'all',
    dataLayer = 'all',
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return projects.filter((entry) => {
    if (stateCode !== 'all' && entry.location?.stateCode !== stateCode) return false;
    if (authorityId !== 'all' && entry.authority?.id !== authorityId) return false;
    if (healthState !== 'all' && entry.overallHealth !== healthState) return false;
    if (
      reconciliationState !== 'all' &&
      entry.statusRecord?.reconciliationState !== reconciliationState
    ) {
      return false;
    }
    if (
      documentCategory !== 'all' &&
      !entry.documents.some((d) => d.documentCategory === documentCategory)
    ) {
      return false;
    }
    if (
      season !== 'all' &&
      !entry.periods.some((p) => p.season === season) &&
      !entry.documents.some((d) => d.season === season)
    ) {
      return false;
    }
    if (dataLayer === DATA_LAYERS.PUBLIC_SUBMISSION && entry.publicSubmissions.length === 0) {
      return false;
    }
    if (dataLayer === DATA_LAYERS.DERIVED && !entry.derivedIndicators) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      entry.project.projectName,
      entry.project.projectCode,
      entry.location?.district,
      entry.location?.blockOrTaluka,
      entry.location?.stateName,
      entry.location?.mapLayer?.layerTitle,
      entry.location?.mapLayer?.scale,
      entry.authority?.name,
      entry.statusRecord?.statusSummary,
      ...entry.documents.map((d) => `${d.title} ${d.summary} ${d.provenance?.referenceNumber}`),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function buildLowBandwidthDigest(projects = [], referenceDate = CATALOG_REFERENCE_DATE) {
  return {
    generatedAt: referenceDate,
    disclaimer: `${OUT_OF_SCOPE_NOTICE} ${PARCEL_REFERRAL_NOTICE}`,
    rows: projects.map((entry) => ({
      projectId: entry.project.id,
      projectName: entry.project.projectName,
      jurisdiction: `${entry.location?.stateName || ''} / ${entry.location?.district || ''} / ${entry.location?.blockOrTaluka || ''}`,
      authorityName: entry.authority?.name || '',
      grievanceUrl: entry.authority?.grievanceChannel?.channelUrl || '',
      mapLayerSource: entry.location?.mapLayer?.sourceName || '',
      mapLayerScale: entry.location?.mapLayer?.scale || '',
      mapLastVerified: entry.location?.mapLayer?.lastVerifiedDate || '',
      parcelReferral: PARCEL_APPLICABILITY_LABELS[entry.location?.mapLayer?.parcelApplicability] || '',
      overallHealth: entry.overallHealth,
      activeDocuments: entry.documents.map((d) => ({
        id: d.id,
        title: d.title,
        version: d.provenance?.documentVersion || '1.0.0',
        lastVerifiedDate: d.provenance?.lastVerifiedDate || 'Unverified',
        retrievalStatus: d.provenance?.retrievalStatus || 'missing_provenance',
        checksum: d.provenance?.checksum || 'unavailable',
        sourceUrl: d.provenance?.sourceUrl || '',
      })),
    })),
  };
}

export function exportReconciliationJson(
  snapshot,
  { includePublicSubmissions = false, role = ROLES.PUBLIC_VIEWER } = {},
) {
  const officialRecords = [];
  const derivedIndicators = [];
  const sourceReferences = [];

  snapshot.projects.forEach((entry) => {
    officialRecords.push(entry.project);
    if (entry.authority) officialRecords.push(entry.authority);
    if (entry.location) officialRecords.push(entry.location);
    entry.periods.forEach((p) => officialRecords.push(p));
    entry.documents.forEach((d) => {
      officialRecords.push(d);
      sourceReferences.push({
        recordId: d.id,
        projectId: entry.project.id,
        title: d.title,
        sourceName: d.provenance?.sourceName,
        sourceUrl: d.provenance?.sourceUrl,
        referenceNumber: d.provenance?.referenceNumber,
        retrievedAt: d.provenance?.retrievedAt,
        lastVerifiedDate: d.provenance?.lastVerifiedDate,
        documentVersion: d.provenance?.documentVersion,
        checksum: d.provenance?.checksum ?? null,
        retrievalStatus: d.provenance?.retrievalStatus,
      });
    });
    derivedIndicators.push({
      projectId: entry.project.id,
      ...entry.derivedIndicators,
      overallHealth: entry.overallHealth,
    });
  });

  const bundle = buildSafeExportBundle({
    officialRecords,
    derivedIndicators,
    publicSubmissions: snapshot.publicSubmissions,
    sourceReferences,
    includePublicSubmissions,
    role,
    exportedAt: `${snapshot.referenceDate}T12:00:00Z`,
  });

  return JSON.stringify(bundle, null, 2);
}

export function exportReconciliationCsv(snapshot, { role = ROLES.PUBLIC_VIEWER } = {}) {
  buildSafeExportBundle({
    officialRecords: [],
    derivedIndicators: [],
    sourceReferences: [],
    role,
    exportedAt: `${snapshot.referenceDate}T12:00:00Z`,
  });

  const lines = [
    `# Disclaimer: ${OUT_OF_SCOPE_NOTICE}`,
    `# Parcel Referral: ${PARCEL_REFERRAL_NOTICE}`,
    [
      'Project ID',
      'Project Name',
      'State',
      'District',
      'Authority',
      'Map Layer Source',
      'Map Scale',
      'Parcel Applicability',
      'Document ID',
      'Document Category',
      'Document Version',
      'Retrieval Status',
      'Last Verified Date',
      'Retrieved At',
      'SHA-256 Checksum',
      'Source URL',
      'Grievance Channel URL',
    ]
      .map(csvSafeCell)
      .join(','),
  ];

  snapshot.projects.forEach((entry) => {
    entry.documents.forEach((doc) => {
      lines.push(
        [
          entry.project.id,
          entry.project.projectName,
          entry.location?.stateCode || '',
          entry.location?.district || '',
          entry.authority?.name || '',
          entry.location?.mapLayer?.sourceName || '',
          entry.location?.mapLayer?.scale || '',
          PARCEL_APPLICABILITY_LABELS[entry.location?.mapLayer?.parcelApplicability] || '',
          doc.id,
          doc.documentCategory,
          doc.provenance?.documentVersion || '',
          doc.provenance?.retrievalStatus || '',
          doc.provenance?.lastVerifiedDate || '',
          doc.provenance?.retrievedAt || '',
          doc.provenance?.checksum || 'unavailable',
          doc.provenance?.sourceUrl || '',
          entry.authority?.grievanceChannel?.channelUrl || doc.grievanceChannelRef || '',
        ]
          .map(csvSafeCell)
          .join(','),
      );
    });
  });

  return lines.join('\n');
}
