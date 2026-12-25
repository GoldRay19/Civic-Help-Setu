/**
 * @file mapEngine.js
 * @description Derived analytics, filtering, search, chronological timelines, estate/utility
 * comparison tables, conflict summaries, and accessible exports for the Industrial Estate
 * Common Utility Accountability Map (#5632).
 *
 * Every output produced here belongs to the `derived` data layer (`isOfficialFinding: false`).
 */

import {
  DOCUMENT_TYPE_LABELS,
  SERVICE_STATUS_LABELS,
  UTILITY_CATEGORY_LABELS,
  parseComparableTime,
} from './schemas.js';
import {
  detectConflicts,
  evaluateServiceInterruptionStatus,
  evaluateSourceHealth,
  validateCrossEntityReferences,
} from './ingestion.js';
import { buildSafeCsvExport } from './privacy.js';

export const DEFAULT_FILTERS = Object.freeze({
  query: '',
  state: 'all',
  locationId: 'all',
  category: 'all',
  serviceStatus: 'all',
  authorityId: 'all',
  healthStatus: 'all',
  periodId: 'all',
  dataLayer: 'all',
});

export function enrichCatalog(catalog, asOfDate = catalog?.asOfDate || '2026-12-25') {
  const authorities = catalog?.authorities || [];
  const locations = catalog?.locations || [];
  const reportingPeriods = catalog?.reportingPeriods || [];
  const documents = catalog?.documents || [];
  const assets = catalog?.assets || [];

  const authMap = new Map(authorities.map((a) => [a.id, a]));
  const locMap = new Map(locations.map((l) => [l.id, l]));
  const periodMap = new Map(reportingPeriods.map((p) => [p.id, p]));
  const docMap = new Map(documents.map((d) => [d.id, d]));

  const conflicts = detectConflicts(documents);
  const conflictingDocIds = new Set(conflicts.flatMap((c) => c.documentIds));
  const conflictingAssetIds = new Set(conflicts.flatMap((c) => c.assetIds));

  const docHealthMap = new Map();
  for (const doc of documents) {
    docHealthMap.set(
      doc.id,
      evaluateSourceHealth(doc, { asOfDate, conflictingIds: conflictingDocIds }),
    );
  }

  const enrichedAssets = assets.map((asset) => {
    const authority = authMap.get(asset.authorityId) || null;
    const secondaryAuthority = asset.secondaryAuthorityId ? authMap.get(asset.secondaryAuthorityId) || null : null;
    const location = locMap.get(asset.locationId) || null;
    const contractDoc = asset.maintenanceContractId ? docMap.get(asset.maintenanceContractId) || null : null;
    const outageDocs = (asset.outageNoticeIds || []).map((id) => docMap.get(id)).filter(Boolean);
    const linkedDocs = documents.filter((d) => (d.assetIds || []).includes(asset.id));
    const periods = (asset.reportingPeriodIds || []).map((id) => periodMap.get(id)).filter(Boolean);

    const health = evaluateSourceHealth(asset, {
      asOfDate,
      conflictingIds: conflictingAssetIds,
    });

    const interruption = evaluateServiceInterruptionStatus(asset, outageDocs, asOfDate);
    const assetConflicts = conflicts.filter((c) => c.assetIds.includes(asset.id));

    return {
      ...asset,
      derived: {
        dataLayer: 'derived',
        isOfficialFinding: false,
        categoryLabel: UTILITY_CATEGORY_LABELS[asset.assetCategory] || asset.assetCategory,
        statusLabel: SERVICE_STATUS_LABELS[asset.serviceStatus] || asset.serviceStatus,
        authority,
        secondaryAuthority,
        location,
        contractDoc,
        outageDocs,
        linkedDocs,
        periods,
        health,
        interruption,
        conflicts: assetConflicts,
        hasMissingContract: !contractDoc && asset.assetCategory !== 'power_distribution',
      },
    };
  });

  const enrichedDocs = documents.map((doc) => ({
    ...doc,
    derived: {
      dataLayer: 'derived',
      isOfficialFinding: false,
      typeLabel: DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
      authority: authMap.get(doc.authorityId) || null,
      location: locMap.get(doc.locationId) || null,
      health: docHealthMap.get(doc.id),
      isConflicting: conflictingDocIds.has(doc.id),
    },
  }));

  const referentialAudit = validateCrossEntityReferences(catalog);

  return {
    asOfDate,
    authMap,
    locMap,
    periodMap,
    docMap,
    enrichedAssets,
    enrichedDocs,
    conflicts,
    referentialAudit,
    healthSummary: computeHealthSummary(enrichedAssets, enrichedDocs, conflicts),
  };
}

export function computeHealthSummary(enrichedAssets = [], enrichedDocs = [], conflicts = []) {
  const countByHealth = (items) => {
    const out = {
      healthy: 0,
      review_due_soon: 0,
      stale: 0,
      unavailable: 0,
      conflicting: 0,
      missing_provenance: 0,
      checksum_mismatch: 0,
    };
    for (const item of items) {
      const s = item?.derived?.health?.status || 'missing_provenance';
      if (Object.prototype.hasOwnProperty.call(out, s)) out[s] += 1;
    }
    return out;
  };

  return {
    dataLayer: 'derived',
    isOfficialFinding: false,
    assetsTotal: enrichedAssets.length,
    documentsTotal: enrichedDocs.length,
    activeInterruptions: enrichedAssets.filter((a) => a.serviceStatus === 'active_interruption').length,
    plannedOutages: enrichedAssets.filter((a) => a.serviceStatus === 'planned_outage').length,
    degradedAssets: enrichedAssets.filter((a) => a.serviceStatus === 'degraded').length,
    staleOrUnknownAssets: enrichedAssets.filter((a) => a.serviceStatus === 'unknown_stale' || a.derived.interruption.isStale).length,
    conflictGroups: conflicts.length,
    assetHealth: countByHealth(enrichedAssets),
    documentHealth: countByHealth(enrichedDocs),
  };
}

export function filterAssets(enrichedAssets = [], filters = DEFAULT_FILTERS) {
  const q = String(filters.query || '').trim().toLowerCase();

  return enrichedAssets.filter((asset) => {
    const d = asset.derived || {};
    if (filters.state && filters.state !== 'all' && d.location?.state !== filters.state) return false;
    if (filters.locationId && filters.locationId !== 'all' && asset.locationId !== filters.locationId) return false;
    if (filters.category && filters.category !== 'all' && asset.assetCategory !== filters.category) return false;
    if (filters.serviceStatus && filters.serviceStatus !== 'all' && asset.serviceStatus !== filters.serviceStatus) return false;
    if (
      filters.authorityId &&
      filters.authorityId !== 'all' &&
      asset.authorityId !== filters.authorityId &&
      asset.secondaryAuthorityId !== filters.authorityId
    ) {
      return false;
    }
    if (filters.healthStatus && filters.healthStatus !== 'all' && d.health?.status !== filters.healthStatus) return false;
    if (filters.periodId && filters.periodId !== 'all' && !(asset.reportingPeriodIds || []).includes(filters.periodId)) {
      return false;
    }
    if (filters.dataLayer && filters.dataLayer !== 'all' && asset.dataLayer !== filters.dataLayer) return false;

    if (q) {
      const haystack = [
        asset.id,
        asset.name,
        asset.coverageNote,
        d.categoryLabel,
        d.statusLabel,
        d.authority?.name,
        d.authority?.shortCode,
        d.secondaryAuthority?.name,
        d.secondaryAuthority?.shortCode,
        d.location?.name,
        d.location?.estateCode,
        d.location?.state,
        d.location?.district,
        d.contractDoc?.contractSummary?.contractCode,
        asset.complaintRoute?.channelName,
        ...(d.outageDocs || []).map((o) => o.title),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function buildTimelineEvents(enrichedDocs = [], enrichedAssets = []) {
  const events = [];

  for (const doc of enrichedDocs) {
    const d = doc.derived || {};
    const eventDate =
      doc.outageSummary?.reportedAt ||
      doc.effectiveFrom ||
      doc.provenance?.publishedAt ||
      doc.provenance?.retrievedAt;
    events.push({
      id: `tl-doc-${doc.id}`,
      sortKey: parseComparableTime(eventDate) || 0,
      date: eventDate,
      kind: doc.documentType,
      kindLabel: d.typeLabel,
      title: doc.title,
      authorityName: d.authority?.shortCode || doc.authorityId,
      estateName: d.location?.name || doc.locationId,
      estateCode: d.location?.estateCode || '',
      version: doc.provenance?.documentVersion || '1.0.0',
      retrievalStatus: doc.provenance?.retrievalStatus || 'pending',
      healthStatus: d.health?.status || 'healthy',
      sourceUrl: doc.provenance?.sourceUrl || '',
      lastVerifiedAt: doc.provenance?.lastVerifiedAt || '',
      checksumSha256: doc.provenance?.checksumSha256 || '',
      dataLayer: 'official',
      detail:
        doc.outageSummary?.reasonSummary ||
        doc.contractSummary?.maintenanceScope ||
        `Document effective ${doc.effectiveFrom || 'N/A'} to ${doc.effectiveTo || 'ongoing'}.`,
      archivedCount: (doc.archivedHistory || []).length,
    });

    for (const arch of doc.archivedHistory || []) {
      const archDate = arch.publishedAt || arch.retrievedAt;
      events.push({
        id: `tl-arch-${arch.id}`,
        sortKey: parseComparableTime(archDate) || 0,
        date: archDate,
        kind: 'archived_version',
        kindLabel: 'Archived Prior Version',
        title: `${doc.title} (v${arch.documentVersion} superseded)`,
        authorityName: d.authority?.shortCode || doc.authorityId,
        estateName: d.location?.name || doc.locationId,
        estateCode: d.location?.estateCode || '',
        version: arch.documentVersion,
        retrievalStatus: 'archived',
        healthStatus: 'healthy',
        sourceUrl: doc.provenance?.sourceUrl || '',
        lastVerifiedAt: arch.lastVerifiedAt || '',
        checksumSha256: arch.checksumSha256 || '',
        dataLayer: 'official',
        detail: `${arch.summary || 'Previous version'} (superseded by ${arch.supersededBy || doc.id}).`,
        archivedCount: 0,
      });
    }
  }

  for (const asset of enrichedAssets) {
    if (asset.serviceStatus === 'active_interruption' || asset.serviceStatus === 'planned_outage' || asset.serviceStatus === 'degraded') {
      const d = asset.derived || {};
      events.push({
        id: `tl-asset-${asset.id}`,
        sortKey: parseComparableTime(asset.statusUpdatedAt) || 0,
        date: asset.statusUpdatedAt,
        kind: 'service_status',
        kindLabel: `Status: ${d.statusLabel}`,
        title: `${asset.name} — ${d.statusLabel}`,
        authorityName: d.authority?.shortCode || asset.authorityId,
        estateName: d.location?.name || asset.locationId,
        estateCode: d.location?.estateCode || '',
        version: asset.provenance?.documentVersion || '1.0.0',
        retrievalStatus: asset.provenance?.retrievalStatus || 'verified',
        healthStatus: d.health?.status || 'healthy',
        sourceUrl: asset.provenance?.sourceUrl || '',
        lastVerifiedAt: asset.provenance?.lastVerifiedAt || '',
        checksumSha256: asset.provenance?.checksumSha256 || '',
        dataLayer: 'derived',
        detail: asset.coverageNote || '',
        archivedCount: 0,
      });
    }
  }

  return events.sort((a, b) => b.sortKey - a.sortKey);
}

export function buildComparisonRows(filteredAssets = []) {
  return filteredAssets.map((asset) => {
    const d = asset.derived || {};
    return {
      id: asset.id,
      assetName: asset.name,
      estateName: d.location?.name || asset.locationId,
      estateCode: d.location?.estateCode || '',
      state: d.location?.state || '',
      category: d.categoryLabel,
      primaryAuthority: d.authority?.shortCode || asset.authorityId,
      secondaryAuthority: d.secondaryAuthority?.shortCode || '—',
      serviceStatus: d.statusLabel,
      statusUpdatedAt: asset.statusUpdatedAt || 'Missing',
      slaTargetHours: asset.slaTargetHours ?? 'N/A',
      contractCode: d.contractDoc?.contractSummary?.contractCode || 'Not linked',
      contractValueInr: d.contractDoc?.contractSummary?.contractValueInr ?? null,
      outageNoticeCount: (d.outageDocs || []).length,
      complaintChannel: asset.complaintRoute?.channelName || 'Missing',
      complaintPortal: asset.complaintRoute?.portalUrl || '',
      healthStatus: d.health?.status || 'missing_provenance',
      lastVerifiedAt: asset.provenance?.lastVerifiedAt || 'Missing',
      sourceUrl: asset.provenance?.sourceUrl || '',
      dataLayer: asset.dataLayer,
    };
  });
}

export function sortComparisonRows(rows, sortKey = 'estateName', sortDir = 'asc') {
  const dir = sortDir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
    if (av === null || av === undefined) return 1 * dir;
    if (bv === null || bv === undefined) return -1 * dir;
    return String(av).localeCompare(String(bv)) * dir;
  });
}

export function exportAssetsToCsv(filteredAssets = []) {
  const rows = buildComparisonRows(filteredAssets);
  const columns = [
    { key: 'id', label: 'Asset ID' },
    { key: 'estateName', label: 'Industrial Estate' },
    { key: 'estateCode', label: 'Estate Code' },
    { key: 'state', label: 'State' },
    { key: 'category', label: 'Utility Category' },
    { key: 'assetName', label: 'Common Asset' },
    { key: 'primaryAuthority', label: 'Primary Authority' },
    { key: 'secondaryAuthority', label: 'Secondary / Handoff Authority' },
    { key: 'serviceStatus', label: 'Service Status' },
    { key: 'statusUpdatedAt', label: 'Status Timestamp' },
    { key: 'slaTargetHours', label: 'SLA Target (Hours)' },
    { key: 'contractCode', label: 'Maintenance Contract Code' },
    { key: 'outageNoticeCount', label: 'Linked Outage Notices' },
    { key: 'complaintChannel', label: 'Complaint Route' },
    { key: 'complaintPortal', label: 'Complaint Portal URL' },
    { key: 'healthStatus', label: 'Source Health' },
    { key: 'lastVerifiedAt', label: 'Last Verified Date' },
    { key: 'sourceUrl', label: 'Official Source URL' },
    { key: 'dataLayer', label: 'Data Layer' },
  ];
  return buildSafeCsvExport(columns, rows);
}

export function exportAccessibleTextReport(filteredAssets = [], asOfDate = '2026-12-25') {
  const lines = [
    'PUBLIC GOVERNMENT INDUSTRIAL ESTATE COMMON UTILITY ACCOUNTABILITY MAP (ISSUE #5632)',
    `Reference Date: ${asOfDate}`,
    `Total Matching Common Assets: ${filteredAssets.length}`,
    'Disclaimer: Public civic reference only. No official certification, legal entitlement decision, or automatic government transaction. Zero private business data collected.',
    '',
  ];
  for (const asset of filteredAssets) {
    const d = asset.derived || {};
    lines.push(`- ${asset.name} [${asset.dataLayer.toUpperCase()}]`);
    lines.push(`  Estate: ${d.location?.name || asset.locationId} (${d.location?.estateCode || 'N/A'}) — ${d.location?.state || ''}`);
    lines.push(`  Category: ${d.categoryLabel}`);
    lines.push(`  Managing Authority: ${d.authority?.name || asset.authorityId}${d.secondaryAuthority ? ` | Secondary: ${d.secondaryAuthority.shortCode}` : ''}`);
    lines.push(`  Service Status: ${d.statusLabel} (Timestamp: ${asset.statusUpdatedAt || 'Missing'})`);
    lines.push(`  SLA Target: ${asset.slaTargetHours ?? 'N/A'} hours | Contract: ${d.contractDoc?.contractSummary?.contractCode || 'Not linked'}`);
    lines.push(`  Complaint Route: ${asset.complaintRoute?.channelName || 'Missing'} | Helpline: ${asset.complaintRoute?.helpline || 'N/A'} | Portal: ${asset.complaintRoute?.portalUrl || 'N/A'}`);
    lines.push(`  Source Health: ${d.health?.status} | Last Verified: ${asset.provenance?.lastVerifiedAt || 'Missing'} | Source: ${asset.provenance?.sourceUrl || 'Missing'}`);
    lines.push(`  SHA-256: ${asset.provenance?.checksumSha256 || 'Missing'}`);
    lines.push('');
  }
  return lines.join('\n');
}

export function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Not disclosed';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
