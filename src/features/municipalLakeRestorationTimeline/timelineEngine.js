/**
 * @file timelineEngine.js
 * @description Joins normalized authority, jurisdiction, programme, document, and
 * status entities into a searchable municipal lake restoration timeline with
 * comparison views, version diffs, explicit conflict/stale/unavailable/missing
 * states, low-bandwidth digest, and safe exportable evidence bundles (#5626).
 */

import {
  ACCESS_STATE_META,
  ACCESS_STATES,
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  HEALTH_STATES,
  MILESTONE_STATE_LABELS,
  OUT_OF_SCOPE_NOTICE,
  STATUS_DOMAINS,
  assertNoForbiddenOutOfScopeClaims,
  diffRecordVersions,
} from './schemas.js';
import {
  assessRecordHealth,
  buildEditorialReviewQueue,
  buildEntityIndex,
  runSourceHealthChecks,
} from './ingestion.js';
import { ROLES, buildSafeEvidenceBundle, csvSafeCell } from './privacy.js';

function formatCitation(record, authorityName = '') {
  const prov = record?.provenance || {};
  return {
    recordId: record?.id || '',
    logicalSeriesId: record?.logicalSeriesId || record?.id || '',
    referenceNumber: prov.referenceNumber || 'UNLINKED',
    sourceName: prov.sourceName || authorityName || 'Source not provided',
    sourceUrl: prov.sourceUrl || '',
    publishedAt: prov.publishedAt || '',
    retrievedAt: prov.retrievedAt || '',
    reviewDate: prov.reviewDate || '',
    documentVersion: prov.documentVersion || '',
    retrievalStatus: prov.retrievalStatus || 'verified',
    availabilityNote: prov.availabilityNote || '',
    checksum: prov.checksum || '',
    checksumUnavailableReason: prov.checksumUnavailableReason || '',
    contentHash: prov.contentHash || '',
    previousContentHash: prov.previousContentHash || '',
    supersedesRecordId: prov.supersedesRecordId || '',
  };
}

function selectWorstHealth(states) {
  const priority = [
    HEALTH_STATES.MISSING_PROVENANCE,
    HEALTH_STATES.CONFLICTING,
    HEALTH_STATES.UNAVAILABLE,
    HEALTH_STATES.STALE,
    HEALTH_STATES.REVIEW_DUE_SOON,
    HEALTH_STATES.HEALTHY,
  ];
  for (const state of priority) {
    if (states.includes(state)) return state;
  }
  return HEALTH_STATES.MISSING_PROVENANCE;
}

function getEventSortDate(doc) {
  if (doc.documentType === DOCUMENT_TYPES.WATER_QUALITY_REPORT && doc.waterQuality?.sampleDate) {
    return doc.waterQuality.sampleDate;
  }
  return (
    doc.effectivePeriod?.startDate ||
    doc.provenance?.publishedAt ||
    doc.provenance?.reviewDate ||
    '0000-00-00'
  );
}

function buildDerivedProgrammeSummary(programme, docs, statuses, overallHealth, referenceDate) {
  const isWithheld =
    overallHealth === HEALTH_STATES.CONFLICTING ||
    overallHealth === HEALTH_STATES.UNAVAILABLE ||
    overallHealth === HEALTH_STATES.MISSING_PROVENANCE;

  let indicatorState = 'computed';
  let withheldReason = '';
  if (overallHealth === HEALTH_STATES.CONFLICTING) {
    indicatorState = 'withheld_conflict';
    withheldReason =
      'Derived summary withheld because active official notices disagree. Review conflicting records side-by-side.';
  } else if (overallHealth === HEALTH_STATES.UNAVAILABLE) {
    indicatorState = 'withheld_unavailable';
    withheldReason =
      'Derived summary withheld because at least one upstream official document endpoint is unavailable.';
  } else if (overallHealth === HEALTH_STATES.MISSING_PROVENANCE) {
    indicatorState = 'withheld_missing_provenance';
    withheldReason =
      'Derived summary withheld because official source URL, sample date, or review date is missing.';
  }

  const waterQualityReports = docs.filter(
    (d) => d.documentType === DOCUMENT_TYPES.WATER_QUALITY_REPORT,
  );
  const accessNotices = docs.filter(
    (d) =>
      d.documentType === DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE ||
      d.documentType === DOCUMENT_TYPES.RESTORATION_NOTICE,
  );

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFact: false,
    doesNotCertifyEcologicalRecovery: true,
    indicatorState,
    withheldReason,
    referenceDate,
    linkedDocumentCount: docs.length,
    waterQualityReportCount: waterQualityReports.length,
    accessNoticeCount: accessNotices.length,
    activeStatusCount: statuses.filter((s) => s.provenance?.retrievalStatus !== 'archived').length,
    summaryNote: isWithheld
      ? withheldReason
      : `Tracks ${docs.length} linked authority document(s) for ${programme.name}. No ecological recovery certification is made.`,
  };
}

/**
 * Builds the complete read-model snapshot for the Municipal Lake Restoration Timeline.
 */
export function buildLakeTimelineSnapshot(
  dataset,
  {
    referenceDate = CATALOG_REFERENCE_DATE,
    userObservations = [],
    reviewOverrides = [],
  } = {},
) {
  const byId = buildEntityIndex(dataset);
  const jurisdictions = dataset?.jurisdictions || [];
  const authorities = dataset?.authorities || [];
  const programmes = dataset?.programmes || [];
  const documents = dataset?.documents || [];
  const statuses = dataset?.statuses || [];

  const healthReport = runSourceHealthChecks(dataset, referenceDate);
  const healthByRecordId = new Map(healthReport.results.map((r) => [r.recordId, r]));

  const timelineEvents = documents
    .map((doc) => {
      const programme = byId.get(doc.programmeId);
      const authority = byId.get(doc.authorityId);
      const jurisdiction = byId.get(doc.jurisdictionId);
      const health = healthByRecordId.get(doc.id) ||
        assessRecordHealth(doc, { referenceDate, allStatuses: statuses, byId });

      return {
        recordId: doc.id,
        logicalSeriesId: doc.logicalSeriesId || doc.id,
        dataLayer: doc.dataLayer || DATA_LAYERS.OFFICIAL,
        documentType: doc.documentType,
        documentTypeLabel: DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
        title: doc.title,
        summary: doc.summary || '',
        legalAmbiguityNote: doc.legalAmbiguityNote || '',
        eventDate: getEventSortDate(doc),
        programmeId: doc.programmeId,
        lakeName: programme?.name || doc.programmeId,
        facilityCode: programme?.facilityCode || '',
        authorityId: doc.authorityId,
        authorityName: authority?.name || doc.authorityId,
        authorityShortName: authority?.shortName || authority?.name || doc.authorityId,
        jurisdictionId: doc.jurisdictionId,
        stateCode: jurisdiction?.stateCode || '',
        stateName: jurisdiction?.stateName || '',
        municipality: jurisdiction?.municipality || '',
        wardOrZone: jurisdiction?.wardOrZone || '',
        basinName: jurisdiction?.basinName || programme?.watershedOrBasin || '',
        effectivePeriod: doc.effectivePeriod || null,
        waterQuality: doc.waterQuality || null,
        accessDetails: doc.accessDetails || null,
        contractDetails: doc.contractDetails || null,
        versionCount: 1 + (Array.isArray(doc.archivedHistory) ? doc.archivedHistory.length : 0),
        archivedHistory: doc.archivedHistory || [],
        healthState: health.state,
        healthReasons: health.reasons || [],
        daysSinceReview: health.daysSinceReview,
        citation: formatCitation(doc, authority?.name),
      };
    })
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate) || a.title.localeCompare(b.title));

  const enrichedProgrammes = programmes.map((prog) => {
    const authority = byId.get(prog.authorityId);
    const jurisdiction = byId.get(prog.jurisdictionId);
    const progDocs = documents.filter((d) => d.programmeId === prog.id);
    const progStatuses = statuses.filter((s) => s.programmeId === prog.id);
    const progEvents = timelineEvents.filter((e) => e.programmeId === prog.id);

    const recordHealths = [
      healthByRecordId.get(prog.id)?.state || HEALTH_STATES.HEALTHY,
      ...progDocs.map((d) => healthByRecordId.get(d.id)?.state || HEALTH_STATES.HEALTHY),
      ...progStatuses.map((s) => healthByRecordId.get(s.id)?.state || HEALTH_STATES.HEALTHY),
    ];
    const overallHealth = selectWorstHealth(recordHealths);

    const accessStatuses = progStatuses
      .filter((s) => s.statusDomain === STATUS_DOMAINS.PUBLIC_ACCESS)
      .map((s) => {
        const sAuth = byId.get(s.authorityId);
        const sHealth = healthByRecordId.get(s.id);
        return {
          ...s,
          authorityName: sAuth?.shortName || sAuth?.name || s.authorityId,
          healthState: sHealth?.state || HEALTH_STATES.HEALTHY,
          citation: formatCitation(s, sAuth?.name),
        };
      });

    const hasAccessConflict =
      new Set(accessStatuses.map((s) => s.statusCode)).size > 1 && accessStatuses.length > 1;

    const latestWaterQuality = progEvents.find(
      (ev) => ev.documentType === DOCUMENT_TYPES.WATER_QUALITY_REPORT,
    ) || null;

    const primaryAccessState = hasAccessConflict
      ? ACCESS_STATES.UNVERIFIED
      : accessStatuses[0]?.statusCode || ACCESS_STATES.UNVERIFIED;

    const derived = buildDerivedProgrammeSummary(
      prog,
      progDocs,
      progStatuses,
      overallHealth,
      referenceDate,
    );

    return {
      ...prog,
      authorityName: authority?.name || prog.authorityId,
      authorityShortName: authority?.shortName || authority?.name || prog.authorityId,
      stateCode: jurisdiction?.stateCode || '',
      stateName: jurisdiction?.stateName || '',
      municipality: jurisdiction?.municipality || '',
      wardOrZone: jurisdiction?.wardOrZone || '',
      jurisdictionLabel: [jurisdiction?.municipality, jurisdiction?.wardOrZone, jurisdiction?.stateName]
        .filter(Boolean)
        .join(', '),
      overallHealth,
      hasAccessConflict,
      primaryAccessState,
      primaryAccessLabel: hasAccessConflict
        ? 'Conflicting Official Access Notices'
        : ACCESS_STATE_META[primaryAccessState]?.shortLabel || 'Unverified',
      accessStatuses,
      statuses: progStatuses.map((s) => {
        const sAuth = byId.get(s.authorityId);
        return {
          ...s,
          authorityName: sAuth?.shortName || sAuth?.name || s.authorityId,
          healthState: healthByRecordId.get(s.id)?.state || HEALTH_STATES.HEALTHY,
          citation: formatCitation(s, sAuth?.name),
        };
      }),
      documents: progEvents,
      latestWaterQuality,
      derived,
      citation: formatCitation(prog, authority?.name),
    };
  });

  // Versioned series with deterministic diffs
  const versionedSeries = [...documents, ...statuses]
    .filter((rec) => Array.isArray(rec.archivedHistory) && rec.archivedHistory.length > 0)
    .map((rec) => {
      const programme = byId.get(rec.programmeId);
      const authority = byId.get(rec.authorityId);
      const sortedChain = [...rec.archivedHistory, rec];
      const diffs = [];
      for (let i = 1; i < sortedChain.length; i += 1) {
        diffs.push(diffRecordVersions(sortedChain[i - 1], sortedChain[i]));
      }
      return {
        logicalSeriesId: rec.logicalSeriesId || rec.id,
        recordId: rec.id,
        entityType: rec.entityType,
        documentType: rec.documentType || rec.statusDomain || '',
        title: rec.title || rec.label || rec.id,
        lakeName: programme?.name || rec.programmeId,
        authorityName: authority?.shortName || authority?.name || rec.authorityId,
        activeVersion: rec.provenance?.documentVersion || '1.0.0',
        versions: sortedChain.map((item) => ({
          id: item.id,
          version: item.provenance?.documentVersion || 'unknown',
          retrievalStatus: item.provenance?.retrievalStatus || 'verified',
          publishedAt: item.provenance?.publishedAt || '',
          reviewDate: item.provenance?.reviewDate || '',
          effectivePeriod: item.effectivePeriod || null,
          sourceUrl: item.provenance?.sourceUrl || '',
          checksum: item.provenance?.checksum || '',
        })),
        diffs,
      };
    });

  const reviewQueue = buildEditorialReviewQueue(
    dataset,
    userObservations,
    referenceDate,
    reviewOverrides,
  );

  const conflictProgrammes = enrichedProgrammes.filter((p) => p.hasAccessConflict);
  const staleEvents = timelineEvents.filter((e) => e.healthState === HEALTH_STATES.STALE);
  const unavailableEvents = timelineEvents.filter((e) => e.healthState === HEALTH_STATES.UNAVAILABLE);
  const missingProvenanceEvents = timelineEvents.filter(
    (e) => e.healthState === HEALTH_STATES.MISSING_PROVENANCE,
  );

  const provenanceIndex = [
    ...enrichedProgrammes.map((p) => p.citation),
    ...timelineEvents.map((e) => e.citation),
  ];

  const kpiSummary = {
    programmeCount: enrichedProgrammes.length,
    documentCount: timelineEvents.length,
    authorityCount: authorities.length,
    jurisdictionCount: jurisdictions.length,
    conflictLakeCount: conflictProgrammes.length,
    staleRecordCount: staleEvents.length,
    unavailableOrMissingCount: unavailableEvents.length + missingProvenanceEvents.length,
    versionedSeriesCount: versionedSeries.length,
    openReviewItemCount: reviewQueue.length,
    userObservationCount: userObservations.length,
    doesNotCertifyEcologicalRecovery: true,
  };

  return {
    referenceDate,
    disclaimer: OUT_OF_SCOPE_NOTICE,
    jurisdictions,
    authorities,
    programmes: enrichedProgrammes,
    timelineEvents,
    versionedSeries,
    healthReport,
    reviewQueue,
    userObservations,
    alerts: {
      conflictProgrammes,
      staleEvents,
      unavailableEvents,
      missingProvenanceEvents,
    },
    kpiSummary,
    provenanceIndex,
  };
}

/**
 * Multi-criteria search & filter over timeline events.
 */
export function filterTimelineEvents(
  timelineEvents = [],
  {
    query = '',
    stateCode = 'all',
    authorityId = 'all',
    documentType = 'all',
    healthState = 'all',
    accessState = 'all',
    programmeId = 'all',
  } = {},
) {
  const terms = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return timelineEvents.filter((ev) => {
    if (stateCode !== 'all' && ev.stateCode !== stateCode) return false;
    if (authorityId !== 'all' && ev.authorityId !== authorityId) return false;
    if (documentType !== 'all' && ev.documentType !== documentType) return false;
    if (healthState !== 'all' && ev.healthState !== healthState) return false;
    if (programmeId !== 'all' && ev.programmeId !== programmeId) return false;
    if (accessState !== 'all') {
      const evAccess = ev.accessDetails?.accessState || '';
      if (evAccess !== accessState) return false;
    }

    if (terms.length === 0) return true;
    const paramText = (ev.waterQuality?.parameters || [])
      .map((p) => `${p.code} ${p.name} ${p.unit}`)
      .join(' ');
    const zoneText = [
      ...(ev.accessDetails?.restrictedZones || []),
      ...(ev.accessDetails?.permittedActivities || []),
    ].join(' ');
    const haystack = [
      ev.title,
      ev.summary,
      ev.lakeName,
      ev.facilityCode,
      ev.authorityName,
      ev.stateName,
      ev.municipality,
      ev.wardOrZone,
      ev.basinName,
      ev.documentTypeLabel,
      ev.citation?.referenceNumber,
      ev.citation?.sourceName,
      ev.contractDetails?.workScope,
      ev.contractDetails?.milestoneName,
      ev.waterQuality?.samplingPointLabel,
      ev.waterQuality?.labAttribution,
      paramText,
      zoneText,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });
}

/**
 * Builds a neutral side-by-side comparison of two municipal lakes without
 * certifying ecological recovery or declaring legal winners.
 */
export function compareLakes(snapshot, programmeIdA, programmeIdB) {
  const progA = snapshot.programmes.find((p) => p.id === programmeIdA) || snapshot.programmes[0] || null;
  const progB =
    snapshot.programmes.find((p) => p.id === programmeIdB) ||
    snapshot.programmes.find((p) => p.id !== progA?.id) ||
    progA;

  const projectLakeColumn = (prog) => {
    if (!prog) return null;
    const wq = prog.latestWaterQuality;
    const accessDoc = prog.documents.find(
      (d) =>
        d.documentType === DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE ||
        d.documentType === DOCUMENT_TYPES.RESTORATION_NOTICE,
    );
    const contractDoc = prog.documents.find(
      (d) =>
        d.documentType === DOCUMENT_TYPES.MAINTENANCE_HANDOVER ||
        d.documentType === DOCUMENT_TYPES.MILESTONE_CERTIFICATE ||
        d.documentType === DOCUMENT_TYPES.WORKS_CONTRACT,
    );
    return {
      programmeId: prog.id,
      name: prog.name,
      facilityCode: prog.facilityCode,
      jurisdictionLabel: prog.jurisdictionLabel,
      authorityName: prog.authorityName,
      overallHealth: prog.overallHealth,
      hasAccessConflict: prog.hasAccessConflict,
      accessSummary: prog.hasAccessConflict
        ? `CONFLICT (${prog.accessStatuses.length} disagreeing notices)`
        : prog.primaryAccessLabel,
      accessEffectivePeriod: accessDoc?.effectivePeriod?.label || 'Not published',
      latestSampleDate: wq?.waterQuality?.sampleDate || 'Missing / not published',
      latestSampleSource: wq?.citation?.sourceUrl || '',
      latestSampleLab: wq?.waterQuality?.labAttribution || 'Not published',
      latestParameters: wq?.waterQuality?.parameters || [],
      latestMilestone: contractDoc?.contractDetails?.milestoneStatus
        ? MILESTONE_STATE_LABELS[contractDoc.contractDetails.milestoneStatus] ||
          contractDoc.contractDetails.milestoneStatus
        : 'Not published',
      lastReviewDate: prog.citation?.reviewDate || 'Missing',
      derivedNote: prog.derived.summaryNote,
      sourceUrl: prog.citation?.sourceUrl || '',
    };
  };

  return {
    comparisonMode: 'neutral_side_by_side',
    doesNotCertifyEcologicalRecovery: true,
    disclaimer: OUT_OF_SCOPE_NOTICE,
    left: projectLakeColumn(progA),
    right: projectLakeColumn(progB),
  };
}

export function buildLowBandwidthDigest(snapshot) {
  return snapshot.programmes.map((prog) => ({
    id: prog.id,
    name: prog.name,
    jurisdiction: prog.jurisdictionLabel,
    health: prog.overallHealth,
    access: prog.primaryAccessLabel,
    documents: prog.documents.length,
    latestSampleDate: prog.latestWaterQuality?.waterQuality?.sampleDate || 'N/A',
    reviewDate: prog.citation?.reviewDate || 'MISSING',
    sourceUrl: prog.citation?.sourceUrl || '',
  }));
}

/**
 * Exports a privacy-safe JSON evidence bundle. User observations are excluded by default
 * and strictly segregated when explicitly opted in by an authorized editor/maintainer role.
 */
export function exportEvidenceBundleJson(
  snapshot,
  {
    filteredEvents = null,
    role = ROLES.PUBLIC_VIEWER,
    includeObservations = false,
    filtersApplied = {},
  } = {},
) {
  const eventsToExport = Array.isArray(filteredEvents) ? filteredEvents : snapshot.timelineEvents;
  const violations = assertNoForbiddenOutOfScopeClaims(eventsToExport);
  if (violations.length > 0) {
    throw new Error(`Evidence bundle blocked: ${violations.join(', ')}.`);
  }

  const bundle = buildSafeEvidenceBundle({
    officialRecords: eventsToExport.map((ev) => ({
      recordId: ev.recordId,
      logicalSeriesId: ev.logicalSeriesId,
      dataLayer: ev.dataLayer,
      lakeName: ev.lakeName,
      facilityCode: ev.facilityCode,
      jurisdiction: [ev.municipality, ev.wardOrZone, ev.stateName].filter(Boolean).join(', '),
      authority: ev.authorityName,
      documentType: ev.documentType,
      title: ev.title,
      summary: ev.summary,
      effectivePeriod: ev.effectivePeriod,
      waterQuality: ev.waterQuality,
      accessDetails: ev.accessDetails,
      contractDetails: ev.contractDetails,
      healthState: ev.healthState,
      healthReasons: ev.healthReasons,
      versionCount: ev.versionCount,
      provenance: ev.citation,
    })),
    derivedSummary: {
      kpiSummary: snapshot.kpiSummary,
      doesNotCertifyEcologicalRecovery: true,
    },
    provenanceIndex: eventsToExport.map((ev) => ev.citation),
    healthSummary: snapshot.healthReport.counts,
    userObservations: snapshot.userObservations || [],
    role,
    includeObservations,
    filtersApplied,
    referenceDate: snapshot.referenceDate,
  });

  return JSON.stringify(bundle, null, 2);
}

/**
 * Exports timeline events as formula-injection-safe CSV with full provenance columns.
 */
export function exportEvidenceBundleCsv(events = []) {
  const headers = [
    'recordId',
    'dataLayer',
    'lakeName',
    'facilityCode',
    'jurisdiction',
    'authority',
    'documentType',
    'referenceNumber',
    'version',
    'sampleDate',
    'effectiveFrom',
    'effectiveTo',
    'accessOrMilestoneState',
    'healthState',
    'sourceUrl',
    'retrievedAt',
    'reviewDate',
    'checksum',
    'checksumUnavailableReason',
    'disclaimer',
  ];

  const rows = [headers.map(csvSafeCell).join(',')];
  for (const ev of events) {
    const row = [
      ev.recordId,
      ev.dataLayer,
      ev.lakeName,
      ev.facilityCode,
      [ev.municipality, ev.wardOrZone, ev.stateName].filter(Boolean).join(', '),
      ev.authorityName,
      ev.documentType,
      ev.citation?.referenceNumber || '',
      ev.citation?.documentVersion || '',
      ev.waterQuality?.sampleDate || '',
      ev.effectivePeriod?.startDate || '',
      ev.effectivePeriod?.endDate || '',
      ev.accessDetails?.accessState || ev.contractDetails?.milestoneStatus || '',
      ev.healthState,
      ev.citation?.sourceUrl || '',
      ev.citation?.retrievedAt || '',
      ev.citation?.reviewDate || '',
      ev.citation?.checksum || '',
      ev.citation?.checksumUnavailableReason || '',
      OUT_OF_SCOPE_NOTICE,
    ];
    rows.push(row.map(csvSafeCell).join(','));
  }
  return rows.join('\n');
}
