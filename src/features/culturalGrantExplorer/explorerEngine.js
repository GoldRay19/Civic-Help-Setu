/**
 * @file explorerEngine.js
 * @description Pure query, filtering, timeline, comparison table, provenance, and
 * accessible export helpers for the Cultural Grant Explorer (#5633).
 *
 * Guarantees:
 * - Zero applicant ranking or predicted outcome computation.
 * - Distinct separation of official, derived, and community_submitted data layers.
 * - Every material data point resolves its provenance and last-verified date.
 */

import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABELS,
  SOURCE_HEALTH_META,
  SOURCE_HEALTH_STATUSES,
} from './schemas.js';
import {
  evaluateSourceHealth,
  matchJurisdiction,
  summarizeSourceHealth,
  verifyDocumentChecksum,
} from './ingestion.js';
import { escapeCsvCell, sanitizeExportRecords } from './privacy.js';

export function buildEntityMaps(dataset = {}) {
  return {
    authorities: new Map((dataset.authorities || []).map((a) => [a.id, a])),
    programmes: new Map((dataset.programmes || []).map((p) => [p.id, p])),
    locations: new Map((dataset.locations || []).map((l) => [l.id, l])),
    reportingPeriods: new Map((dataset.reportingPeriods || []).map((r) => [r.id, r])),
  };
}

/**
 * Resolves full provenance metadata for any normalized record.
 */
export function resolveProvenanceSummary(record, allDocuments = [], referenceDate) {
  const prov = record?.provenance || {};
  const health = evaluateSourceHealth(record, allDocuments, referenceDate);
  const checksumCheck = verifyDocumentChecksum(record);
  return {
    sourceName: prov.sourceName || 'Missing source name',
    sourceUrl: prov.sourceUrl || '',
    publishedAt: prov.publishedAt || 'Not published / missing',
    retrievedAt: prov.retrievedAt || 'Not recorded',
    lastVerifiedAt: prov.lastVerifiedAt || 'Not verified',
    documentVersion: prov.documentVersion || 'Unversioned',
    retrievalStatus: prov.retrievalStatus || 'unknown',
    checksumSha256: prov.checksumSha256 || null,
    checksumStatus: checksumCheck.status,
    supersededBy: prov.supersededBy || null,
    dataLayer: record?.dataLayer || DATA_LAYERS.DERIVED,
    healthStatus: health.status,
    healthLabel: SOURCE_HEALTH_META[health.status]?.label || health.status,
    healthReasons: health.reasons,
    conflicts: health.conflicts || [],
    daysSinceVerified: health.daysSinceVerified,
  };
}

/**
 * Filters programmes & documents across keyword, jurisdiction, reporting period,
 * document type, data layer, source health status, and grant category.
 */
export function filterExplorerData(dataset = {}, filters = {}, referenceDate) {
  const {
    query = '',
    jurisdictionCode = 'ALL',
    reportingPeriodId = 'ALL',
    documentType = 'ALL',
    dataLayer = 'ALL',
    healthStatus = 'ALL',
    category = 'ALL',
    includeNational = true,
  } = filters;

  const maps = buildEntityMaps(dataset);
  const allDocs = dataset.documents || [];
  const normalizedQuery = String(query || '').trim().toLowerCase();

  const matchingProgrammes = (dataset.programmes || []).filter((prog) => {
    if (category !== 'ALL' && prog.category !== category) return false;
    if (reportingPeriodId !== 'ALL' && !(prog.reportingPeriodIds || []).includes(reportingPeriodId)) {
      return false;
    }
    if (jurisdictionCode !== 'ALL') {
      const locs = (prog.locationIds || []).map((id) => maps.locations.get(id)).filter(Boolean);
      const anyMatch = locs.some(
        (loc) => matchJurisdiction(loc, { jurisdictionCode, includeNational }).matched
      );
      if (!anyMatch) return false;
    }
    if (dataLayer !== 'ALL' && prog.dataLayer !== dataLayer) return false;
    if (normalizedQuery) {
      const auth = maps.authorities.get(prog.authorityId);
      const haystack = [
        prog.title,
        prog.shortCode,
        prog.category,
        prog.eligibleApplicantClass,
        prog.disclosureNote,
        auth?.name || '',
      ]
        .join(' ')
        .toLowerCase();
      const hasDocMatch = allDocs.some(
        (d) =>
          d.programmeId === prog.id &&
          `${d.title} ${d.summary || ''}`.toLowerCase().includes(normalizedQuery)
      );
      if (!haystack.includes(normalizedQuery) && !hasDocMatch) return false;
    }
    return true;
  });

  const matchingProgIds = new Set(matchingProgrammes.map((p) => p.id));

  const matchingDocuments = allDocs
    .filter((doc) => {
      if (!matchingProgIds.has(doc.programmeId)) return false;
      if (reportingPeriodId !== 'ALL' && doc.reportingPeriodId !== reportingPeriodId) return false;
      if (documentType !== 'ALL' && doc.documentType !== documentType) return false;
      if (dataLayer !== 'ALL' && doc.dataLayer !== dataLayer) return false;

      const health = evaluateSourceHealth(doc, allDocs, referenceDate);
      if (healthStatus !== 'ALL' && health.status !== healthStatus) return false;

      if (normalizedQuery) {
        const prog = maps.programmes.get(doc.programmeId);
        const auth = maps.authorities.get(doc.authorityId);
        const criteriaText = (doc.criteriaSummary?.criteria || [])
          .map((c) => `${c.label} ${c.notes || ''}`)
          .join(' ');
        const haystack = [
          doc.title,
          doc.summary,
          DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
          prog?.title || '',
          auth?.name || '',
          criteriaText,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .map((doc) => ({
      ...doc,
      _derived: {
        dataLayer: DATA_LAYERS.DERIVED,
        isOfficialFinding: false,
        authorityName: maps.authorities.get(doc.authorityId)?.name || 'Unknown authority',
        programmeTitle: maps.programmes.get(doc.programmeId)?.title || 'Unknown programme',
        reportingPeriodLabel: maps.reportingPeriods.get(doc.reportingPeriodId)?.label || doc.reportingPeriodId,
        provenanceSummary: resolveProvenanceSummary(doc, allDocs, referenceDate),
      },
    }));

  return {
    programmes: matchingProgrammes,
    documents: matchingDocuments,
  };
}

/**
 * Builds a chronological timeline connecting scheme rules, criteria, notices,
 * corrigenda, award disclosures, and clarification channels.
 */
export function buildDisclosureTimeline(documents = [], dataset = {}, referenceDate) {
  const maps = buildEntityMaps(dataset);
  const allDocs = dataset.documents || documents;

  const events = [];
  documents.forEach((doc) => {
    const auth = maps.authorities.get(doc.authorityId);
    const prog = maps.programmes.get(doc.programmeId);
    const period = maps.reportingPeriods.get(doc.reportingPeriodId);
    const prov = resolveProvenanceSummary(doc, allDocs, referenceDate);

    events.push({
      id: `tl-${doc.id}`,
      sortDate: doc.provenance?.publishedAt || '0000-00-00',
      publishedAt: doc.provenance?.publishedAt || 'Missing date',
      lastVerifiedAt: doc.provenance?.lastVerifiedAt || 'Not verified',
      documentId: doc.id,
      documentType: doc.documentType,
      documentTypeLabel: DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
      title: doc.title,
      version: doc.provenance?.documentVersion || '1.0.0',
      authorityName: auth?.name || 'Unknown authority',
      programmeTitle: prog?.title || 'Unknown programme',
      reportingPeriodLabel: period?.label || doc.reportingPeriodId,
      dataLayer: doc.dataLayer,
      healthStatus: prov.healthStatus,
      healthLabel: prov.healthLabel,
      sourceUrl: prov.sourceUrl,
      archivedCount: (doc.archivedHistory || []).length,
    });
  });

  return events.sort((a, b) => {
    if (a.sortDate === b.sortDate) return a.documentId.localeCompare(b.documentId);
    // Undated entries sink to the bottom so gaps stay obvious.
    if (a.sortDate === '0000-00-00') return 1;
    if (b.sortDate === '0000-00-00') return -1;
    return b.sortDate.localeCompare(a.sortDate);
  });
}

/**
 * Builds a side-by-side comparison table joining each programme's published
 * scheme rules, evaluation criteria, application notice, corrigenda, and
 * aggregate award disclosures — strictly WITHOUT applicant rankings or scores.
 */
export function buildComparisonRows(programmes = [], dataset = {}, referenceDate) {
  const maps = buildEntityMaps(dataset);
  const allDocs = dataset.documents || [];

  return programmes.map((prog) => {
    const auth = maps.authorities.get(prog.authorityId);
    const docs = allDocs.filter((d) => d.programmeId === prog.id);
    const locations = (prog.locationIds || [])
      .map((id) => maps.locations.get(id)?.name)
      .filter(Boolean);

    const pickLatest = (type) =>
      docs
        .filter((d) => d.documentType === type)
        .sort((a, b) => (b.provenance?.publishedAt || '').localeCompare(a.provenance?.publishedAt || ''))[0] || null;

    const rulesDoc = pickLatest(DOCUMENT_TYPES.SCHEME_RULES);
    const criteriaDoc = pickLatest(DOCUMENT_TYPES.EVALUATION_CRITERIA);
    const noticeDoc = pickLatest(DOCUMENT_TYPES.APPLICATION_NOTICE);
    const corrigendumDoc = pickLatest(DOCUMENT_TYPES.CORRIGENDUM);
    const awardDoc = pickLatest(DOCUMENT_TYPES.AWARD_DISCLOSURE);

    const criteriaHealth = criteriaDoc ? evaluateSourceHealth(criteriaDoc, allDocs, referenceDate) : null;
    const awardHealth = awardDoc ? evaluateSourceHealth(awardDoc, allDocs, referenceDate) : null;
    const noticeHealth = noticeDoc ? evaluateSourceHealth(noticeDoc, allDocs, referenceDate) : null;
    const hasConflict = docs.some(
      (d) => evaluateSourceHealth(d, allDocs, referenceDate).status === SOURCE_HEALTH_STATUSES.CONFLICTING
    );

    return {
      programmeId: prog.id,
      shortCode: prog.shortCode,
      title: prog.title,
      category: prog.category,
      authorityName: auth?.name || 'Unknown authority',
      jurisdictionCode: auth?.jurisdictionCode || 'Unknown',
      locations,
      rulesPublishedAt: rulesDoc?.provenance?.publishedAt || 'Not linked',
      criteriaVersion: criteriaDoc?.provenance?.documentVersion || 'Missing',
      criteriaPublishedAt: criteriaDoc?.provenance?.publishedAt || 'Missing',
      criteriaLastVerifiedAt: criteriaDoc?.provenance?.lastVerifiedAt || 'Missing',
      criteriaWeightTotal: criteriaDoc?.criteriaSummary?.totalWeightPercent ?? null,
      criteriaCount: criteriaDoc?.criteriaSummary?.criteria?.length ?? 0,
      criteriaHealth: criteriaHealth?.status || SOURCE_HEALTH_STATUSES.MISSING_PROVENANCE,
      applicationDeadline: noticeDoc?.applicationDeadline || 'Not published',
      corrigendumDeadline: corrigendumDoc?.applicationDeadline || null,
      noticeHealth: noticeHealth?.status || SOURCE_HEALTH_STATUSES.MISSING_PROVENANCE,
      awardPublishedAt: awardDoc?.provenance?.publishedAt || 'Not published',
      awardLastVerifiedAt: awardDoc?.provenance?.lastVerifiedAt || 'Missing',
      awardHealth: awardHealth?.status || SOURCE_HEALTH_STATUSES.MISSING_PROVENANCE,
      awardCount: awardDoc?.awardSummary?.awardedCount ?? null,
      awardTotalInr: awardDoc?.awardSummary?.totalAwardAmountInr ?? null,
      awardAvailability: awardDoc?.provenance?.retrievalStatus || 'missing',
      hasConflict,
      sourceUrl: criteriaDoc?.provenance?.sourceUrl || prog.provenance?.sourceUrl || '',
      dataLayer: DATA_LAYERS.DERIVED,
      applicantRankingInferred: false,
    };
  });
}

/**
 * Factual KPI counts (no ratings, grades, rankings, or entitlement predictions).
 */
export function computeFactualSummary(dataset = {}, submissions = [], referenceDate) {
  const healthCounts = summarizeSourceHealth(dataset.documents || [], referenceDate);
  const pendingReviewCount = submissions.filter(
    (s) => s.reviewStatus === 'pending_review' || s.reviewStatus === 'under_review' || s.reviewStatus === 'flagged_sensitive'
  ).length;
  return {
    authorityCount: (dataset.authorities || []).length,
    programmeCount: (dataset.programmes || []).length,
    documentCount: (dataset.documents || []).length,
    locationCount: (dataset.locations || []).length,
    reportingPeriodCount: (dataset.reportingPeriods || []).length,
    healthyCount: healthCounts.healthy,
    reviewDueSoonCount: healthCounts.review_due_soon,
    staleCount: healthCounts.stale,
    conflictingCount: healthCounts.conflicting,
    unavailableCount: healthCounts.unavailable,
    missingProvenanceCount: healthCounts.missing_provenance,
    checksumMismatchCount: healthCounts.checksum_mismatch,
    pendingReviewCount,
    communitySubmissionCount: submissions.length,
    dataLayer: DATA_LAYERS.DERIVED,
  };
}

/**
 * Produces an accessible CSV export string with formula-injection neutralization
 * and full provenance columns.
 */
export function buildDocumentsCsvExport(documents = [], dataset = {}, options = {}) {
  const maps = buildEntityMaps(dataset);
  const allDocs = dataset.documents || documents;
  const safeRecords = sanitizeExportRecords(documents, options);

  const headers = [
    'record_id',
    'data_layer',
    'authority',
    'programme',
    'reporting_period',
    'document_type',
    'title',
    'version',
    'source_url',
    'published_at',
    'retrieved_at',
    'last_verified_at',
    'retrieval_status',
    'health_status',
    'checksum_sha256',
    'criteria_weight_total',
    'awarded_count_aggregate',
    'award_total_inr_aggregate',
    'application_deadline',
    'applicant_ranking_inferred',
  ];

  const rows = safeRecords.map((doc) => {
    const prov = resolveProvenanceSummary(doc, allDocs, options.referenceDate);
    return [
      doc.id,
      doc.dataLayer,
      maps.authorities.get(doc.authorityId)?.name || '',
      maps.programmes.get(doc.programmeId)?.title || '',
      maps.reportingPeriods.get(doc.reportingPeriodId)?.label || '',
      doc.documentType,
      doc.title,
      prov.documentVersion,
      prov.sourceUrl,
      prov.publishedAt,
      prov.retrievedAt,
      prov.lastVerifiedAt,
      prov.retrievalStatus,
      prov.healthStatus,
      prov.checksumSha256 || '',
      doc.criteriaSummary?.totalWeightPercent ?? '',
      doc.awardSummary?.awardedCount ?? '',
      doc.awardSummary?.totalAwardAmountInr ?? '',
      doc.applicationDeadline ?? '',
      'false',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Produces a structured JSON export envelope labeling official/derived/community layers
 * and stripping forbidden personal applicant or out-of-scope ranking keys.
 */
export function buildJsonExportEnvelope(documents = [], submissions = [], options = {}) {
  const safeDocuments = sanitizeExportRecords(documents, options);
  const safeSubmissions = sanitizeExportRecords(submissions, options);

  return {
    exportSchema: 'cultural-grant-explorer-export/1.0.0',
    exportedAt: options.exportedAt || new Date().toISOString(),
    dataLayerNotice:
      'Official records, derived analysis, and community-submitted records are strictly separated. Unverified community submissions are excluded unless explicitly exported by an authorized role.',
    outOfScopeDisclaimer:
      'No official certification, legal entitlement decision, applicant ranking, or automatic government transaction.',
    includesCommunitySubmissions: safeSubmissions.length > 0,
    officialDocuments: safeDocuments.filter((d) => d.dataLayer === DATA_LAYERS.OFFICIAL),
    derivedSummaries: safeDocuments
      .filter((d) => d.dataLayer === DATA_LAYERS.DERIVED)
      .map((d) => ({ ...d, isOfficialFinding: false })),
    communitySubmissions: safeSubmissions,
  };
}

export function formatInrAmount(amount) {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return 'Not disclosed';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount));
}
