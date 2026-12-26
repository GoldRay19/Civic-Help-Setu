/**
 * Query, filtering, comparison table, timeline, KPI, and provenance-traceability
 * engine for the Hostel Mess Contract & Food Service Inspection Explorer (#5631).
 */

import {
  GRIEVANCE_STATUS,
  GRIEVANCE_STATUS_LABELS,
  HEALTH_LABELS,
  HEALTH_STATUS,
  HOSTEL_PROGRAMME_LABELS,
  PROVENANCE,
  RETRIEVAL_STATUS,
  indexById,
} from './models.js';
import { buildSourceHealthSummary } from './ingestion.js';

export function buildEnrichedContractRows(dataset, asOfDate = '2026-12-25') {
  const authorities = indexById(dataset.authorities);
  const locations = indexById(dataset.locations);
  const assets = indexById(dataset.assets);
  const documents = indexById(dataset.documents);
  const healthSummary = buildSourceHealthSummary(dataset.documents, asOfDate);
  const healthByDocId = new Map(healthSummary.perDocument.map((entry) => [entry.id, entry]));

  const menusByContract = new Map();
  (dataset.menuObligations || []).forEach((m) => menusByContract.set(m.contractId, m));

  const inspectionsByAsset = new Map();
  (dataset.inspectionSummaries || []).forEach((insp) => {
    if (!inspectionsByAsset.has(insp.assetId)) inspectionsByAsset.set(insp.assetId, []);
    inspectionsByAsset.get(insp.assetId).push(insp);
  });

  const grievancesByAsset = new Map();
  (dataset.grievanceResponses || []).forEach((g) => {
    if (!grievancesByAsset.has(g.assetId)) grievancesByAsset.set(g.assetId, []);
    grievancesByAsset.get(g.assetId).push(g);
  });

  const noticesByContract = new Map();
  (dataset.actionNotices || []).forEach((n) => {
    const key = n.contractId || n.assetId;
    if (!noticesByContract.has(key)) noticesByContract.set(key, []);
    noticesByContract.get(key).push(n);
  });

  const communityByAsset = new Map();
  (dataset.communityReports || []).forEach((r) => {
    if (!communityByAsset.has(r.assetId)) communityByAsset.set(r.assetId, []);
    communityByAsset.get(r.assetId).push(r);
  });

  return (dataset.contracts || []).map((contract) => {
    const asset = assets.get(contract.assetId) || {};
    const location = locations.get(asset.locationId) || {};
    const authority = authorities.get(contract.authorityId) || {};
    const menu = menusByContract.get(contract.id) || null;
    const docs = (contract.documentIds || []).map((id) => documents.get(id)).filter(Boolean);
    const activeDocs = docs.filter((d) => d.retrievalStatus !== RETRIEVAL_STATUS.ARCHIVED);

    const inspections = (inspectionsByAsset.get(contract.assetId) || [])
      .slice()
      .sort((a, b) => String(b.inspectionDate).localeCompare(String(a.inspectionDate)));
    const latestInspection = inspections[0] || null;

    const grievances = grievancesByAsset.get(contract.assetId) || [];
    const primaryGrievance = grievances[0] || null;

    const actionNotices = noticesByContract.get(contract.id) || noticesByContract.get(contract.assetId) || [];
    const communityReports = communityByAsset.get(contract.assetId) || [];

    const docHealthStatuses = activeDocs.map(
      (d) => healthByDocId.get(d.id)?.status || HEALTH_STATUS.HEALTHY,
    );
    const overallHealth = pickWorstHealthStatus(docHealthStatuses);
    const conflictsForContract = healthSummary.conflicts.filter((c) => c.assetId === contract.assetId);

    const searchBlob = [
      contract.contractNumber,
      asset.name,
      location.facilityCode,
      location.state,
      location.district,
      location.block,
      authority.name,
      authority.shortName,
      HOSTEL_PROGRAMME_LABELS[asset.programmeType] || '',
      contract.vendorCategory,
      ...docs.map((d) => `${d.title} ${d.summary}`),
    ]
      .join(' ')
      .toLowerCase();

    return {
      contractId: contract.id,
      contractNumber: contract.contractNumber,
      assetId: contract.assetId,
      hostelName: asset.name || 'Unnamed Hostel',
      facilityCode: location.facilityCode || 'N/A',
      state: location.state || 'Unknown',
      district: location.district || 'Unknown',
      block: location.block || '',
      publicAddress: location.publicAddress || '',
      programmeType: asset.programmeType || '',
      programmeLabel: HOSTEL_PROGRAMME_LABELS[asset.programmeType] || asset.programmeType || 'Unknown',
      sanctionedCapacity: asset.sanctionedCapacity ?? null,
      serviceModel: asset.serviceModel || '',
      authorityId: contract.authorityId,
      authorityName: authority.name || 'Unknown Authority',
      authorityShortName: authority.shortName || '',
      grievanceUrl: authority.grievanceUrl || '',
      reportingPeriodId: contract.reportingPeriodId,
      termStart: contract.termStart,
      termEnd: contract.termEnd,
      mealRateInr: contract.dailyMealRateInr,
      mealsPerDay: menu?.mealsPerDay ?? contract.mealsPerDay ?? null,
      hasAddendum: Boolean(contract.hasPublishedAddendum),
      menuObligation: menu,
      documents: docs,
      activeDocuments: activeDocs,
      inspections,
      latestInspection,
      latestInspectionDate: latestInspection?.inspectionDate || null,
      deficienciesCount: latestInspection?.deficienciesCount ?? null,
      grievanceResponse: primaryGrievance,
      grievanceStatus: primaryGrievance?.status || GRIEVANCE_STATUS.NO_PUBLIC_RECORD,
      grievanceStatusLabel:
        GRIEVANCE_STATUS_LABELS[primaryGrievance?.status] || GRIEVANCE_STATUS_LABELS.no_public_record,
      actionNotices,
      actionNoticeSummary:
        actionNotices.length > 0
          ? `${actionNotices.length} notice (${actionNotices[0].statusLabel})`
          : 'No notice linked',
      communityReports,
      provenance: contract.provenance || PROVENANCE.OFFICIAL,
      sourceUrl: contract.sourceUrl || '',
      lastVerifiedDate: contract.lastVerifiedDate || null,
      healthStatus: overallHealth,
      healthLabel: HEALTH_LABELS[overallHealth] || overallHealth,
      conflicts: conflictsForContract,
      healthByDocId,
      searchBlob,
    };
  });
}

function pickWorstHealthStatus(statuses) {
  const priority = [
    HEALTH_STATUS.MISSING_PROVENANCE,
    HEALTH_STATUS.CONFLICTING,
    HEALTH_STATUS.UNAVAILABLE,
    HEALTH_STATUS.STALE,
    HEALTH_STATUS.REVIEW_DUE_SOON,
    HEALTH_STATUS.HEALTHY,
  ];
  for (const status of priority) {
    if (statuses.includes(status)) return status;
  }
  return HEALTH_STATUS.HEALTHY;
}

export function filterContractRows(rows, filters = {}) {
  const q = String(filters.search || '').trim().toLowerCase();
  return (Array.isArray(rows) ? rows : []).filter((row) => {
    if (q && !row.searchBlob.includes(q)) return false;
    if (filters.state && filters.state !== 'all' && row.state !== filters.state) return false;
    if (filters.district && filters.district !== 'all' && row.district !== filters.district) return false;
    if (filters.authorityId && filters.authorityId !== 'all' && row.authorityId !== filters.authorityId) return false;
    if (filters.programmeType && filters.programmeType !== 'all' && row.programmeType !== filters.programmeType) return false;
    if (filters.reportingPeriodId && filters.reportingPeriodId !== 'all' && row.reportingPeriodId !== filters.reportingPeriodId) return false;
    if (filters.healthStatus && filters.healthStatus !== 'all' && row.healthStatus !== filters.healthStatus) return false;
    if (filters.grievanceStatus && filters.grievanceStatus !== 'all' && row.grievanceStatus !== filters.grievanceStatus) return false;
    if (filters.provenance && filters.provenance !== 'all') {
      if (filters.provenance === PROVENANCE.COMMUNITY && row.communityReports.length === 0) {
        return false;
      }
      if (filters.provenance === PROVENANCE.OFFICIAL && row.provenance !== PROVENANCE.OFFICIAL) {
        return false;
      }
      if (filters.provenance === PROVENANCE.DERIVED && row.conflicts.length === 0) {
        return false;
      }
    }
    return true;
  });
}

export function buildDisclosureTimeline(dataset, options = {}) {
  const assets = indexById(dataset.assets);
  const filterAssetId = options.assetId && options.assetId !== 'all' ? options.assetId : null;
  const includeCommunity = options.includeCommunity !== false;
  const events = [];

  (dataset.documents || []).forEach((doc) => {
    if (filterAssetId && doc.assetId !== filterAssetId) return;
    if (!doc.publishedAt) return;
    events.push({
      id: `tl-doc-${doc.id}`,
      date: doc.publishedAt,
      eventType: doc.documentType,
      title: doc.title,
      hostelName: assets.get(doc.assetId)?.name || doc.assetId,
      assetId: doc.assetId,
      provenance: doc.provenance,
      version: doc.documentVersion,
      retrievalStatus: doc.retrievalStatus,
      checksum: doc.checksum,
      sourceUrl: doc.sourceUrl,
      lastVerifiedDate: doc.lastVerifiedDate,
      summary: doc.summary,
    });
  });

  (dataset.actionNotices || []).forEach((notice) => {
    if (filterAssetId && notice.assetId !== filterAssetId) return;
    events.push({
      id: `tl-act-${notice.id}`,
      date: notice.issuedDate,
      eventType: 'action_notice',
      title: `${notice.noticeType} (${notice.noticeNumber})`,
      hostelName: assets.get(notice.assetId)?.name || notice.assetId,
      assetId: notice.assetId,
      provenance: notice.provenance,
      version: null,
      retrievalStatus: 'verified',
      checksum: null,
      sourceUrl: notice.sourceUrl,
      lastVerifiedDate: notice.lastVerifiedDate,
      summary: notice.summary,
    });
  });

  if (includeCommunity) {
    (dataset.communityReports || []).forEach((report) => {
      if (filterAssetId && report.assetId !== filterAssetId) return;
      events.push({
        id: `tl-comm-${report.id}`,
        date: report.observedDate,
        eventType: 'community_report',
        title: `Community Observation (${report.category.replace(/_/g, ' ')})`,
        hostelName: assets.get(report.assetId)?.name || report.assetId,
        assetId: report.assetId,
        provenance: PROVENANCE.COMMUNITY,
        version: null,
        retrievalStatus: report.editorialStatus,
        checksum: null,
        sourceUrl: '',
        lastVerifiedDate: null,
        summary: report.summary,
      });
    });
  }

  return events.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export function buildSummaryKpis(dataset, healthSummary) {
  const activeContracts = (dataset.contracts || []).length;
  const officialDocs = (dataset.documents || []).filter((d) => d.provenance === PROVENANCE.OFFICIAL).length;
  const communityCount = (dataset.communityReports || []).length;
  const flaggedCount =
    (healthSummary?.counts?.conflicting || 0) +
    (healthSummary?.counts?.stale || 0) +
    (healthSummary?.counts?.unavailable || 0) +
    (healthSummary?.counts?.missing_provenance || 0);

  return {
    totalHostels: (dataset.assets || []).length,
    activeContracts,
    officialDocuments: officialDocs,
    actionNotices: (dataset.actionNotices || []).length,
    communityReports: communityCount,
    flaggedHealthRecords: flaggedCount,
    openConflicts: (healthSummary?.conflicts || []).length,
  };
}

export function buildProvenanceAudit(dataset) {
  const officialDocs = (dataset.documents || []).filter((d) => d.provenance === PROVENANCE.OFFICIAL);
  const withUrl = officialDocs.filter((d) => Boolean(d.sourceUrl)).length;
  const withTimestamp = officialDocs.filter((d) => Boolean(d.retrievedAt)).length;
  const withVerifiedDate = officialDocs.filter((d) => Boolean(d.lastVerifiedDate)).length;
  const withChecksum = officialDocs.filter((d) => Boolean(d.checksum)).length;
  const archivedVersions = officialDocs.filter((d) => d.retrievalStatus === RETRIEVAL_STATUS.ARCHIVED).length;

  return {
    totalOfficialDocs: officialDocs.length,
    withUrl,
    withTimestamp,
    withVerifiedDate,
    withChecksum,
    archivedVersions,
  };
}
