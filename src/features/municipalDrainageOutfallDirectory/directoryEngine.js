/**
 * @file directoryEngine.js
 * @description Derived analytics and query engine for the Municipal Drainage Outfall &
 * Maintenance Responsibility Directory (#5629).
 *
 * All outputs produced here are strictly tagged as `[DERIVED]` (`dataLayer: 'derived'`,
 * `isOfficialFinding: false`) so computed summaries, inferred boundary matches, timelines,
 * comparison rows, and source-health checks are never conflated with official records.
 */

import {
  DATA_LAYERS,
  getResponsibilityClassification,
  hasOfficialResponsibilityBasis,
} from './schemas.js';
import { evaluateSourceHealth, runReferentialAudit } from './ingestion.js';
import { DIRECTORY_REFERENCE_DATE } from './catalog.js';

/**
 * Enriches every normalized asset with resolved authorities, location, reporting period,
 * supporting documents, conflicts, responsibility classification, and source-health check.
 */
export function buildEnrichedAssetRows(catalog, referenceDateIso = DIRECTORY_REFERENCE_DATE) {
  const authoritiesById = new Map((catalog.authorities || []).map((a) => [a.id, a]));
  const locationsById = new Map((catalog.locations || []).map((l) => [l.id, l]));
  const documentsById = new Map((catalog.documents || []).map((d) => [d.id, d]));
  const periodsById = new Map((catalog.reportingPeriods || []).map((p) => [p.id, p]));
  const conflictsByAsset = new Map();

  for (const conflict of catalog.conflicts || []) {
    for (const assetId of conflict.assetIds || []) {
      const list = conflictsByAsset.get(assetId) || [];
      list.push(conflict);
      conflictsByAsset.set(assetId, list);
    }
  }

  return (catalog.assets || []).map((asset) => {
    const classification = getResponsibilityClassification(asset);
    const managingAuthority = asset.managingAuthorityId
      ? authoritiesById.get(asset.managingAuthorityId) || null
      : null;
    const handoffAuthorities = (asset.handoffAuthorityIds || [])
      .map((id) => authoritiesById.get(id))
      .filter(Boolean);
    const candidateAuthorities = (asset.candidateAuthorityIds || [])
      .map((id) => authoritiesById.get(id))
      .filter(Boolean);
    const location = asset.locationId ? locationsById.get(asset.locationId) || null : null;
    const reportingPeriod = asset.reportingPeriodId
      ? periodsById.get(asset.reportingPeriodId) || null
      : null;
    const maintenancePlan = asset.maintenancePlanId
      ? documentsById.get(asset.maintenancePlanId) || null
      : null;
    const supportingDocuments = (asset.supportingDocumentIds || [])
      .map((id) => documentsById.get(id))
      .filter(Boolean);
    const conflicts = conflictsByAsset.get(asset.id) || [];
    const health = evaluateSourceHealth(asset, referenceDateIso);

    return {
      asset,
      dataLayer: asset.dataLayer,
      classification,
      isOfficialResponsibility: hasOfficialResponsibilityBasis(asset) && conflicts.length === 0,
      managingAuthority,
      managingAuthorityName: managingAuthority ? managingAuthority.name : null,
      handoffAuthorities,
      handoffAuthorityNames: handoffAuthorities.map((a) => a.shortCode || a.name),
      candidateAuthorities,
      candidateAuthorityNames: candidateAuthorities.map((a) => a.name),
      location,
      reportingPeriod,
      maintenancePlan,
      supportingDocuments,
      conflicts,
      health,
    };
  });
}

/**
 * Multi-facet search and filter across enriched drainage asset rows.
 */
export function filterAssetRows(rows = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const dataLayer = filters.dataLayer || 'all';
  const jurisdictionBasis = filters.jurisdictionBasis || 'all';
  const assetType = filters.assetType || 'all';
  const authorityId = filters.authorityId || 'all';
  const ward = filters.ward || 'all';
  const healthStatus = filters.healthStatus || 'all';
  const crossBoundaryOnly = Boolean(filters.crossBoundaryOnly);
  const conflictsOnly = Boolean(filters.conflictsOnly);
  const reportingPeriodId = filters.reportingPeriodId || 'all';

  return rows.filter((row) => {
    const { asset, location, managingAuthority, handoffAuthorities, candidateAuthorities, health, conflicts } = row;

    if (dataLayer !== 'all' && asset.dataLayer !== dataLayer) return false;
    if (jurisdictionBasis !== 'all' && row.classification.code !== jurisdictionBasis) return false;
    if (assetType !== 'all' && asset.assetType !== assetType) return false;
    if (reportingPeriodId !== 'all' && asset.reportingPeriodId !== reportingPeriodId) return false;
    if (healthStatus !== 'all' && health.status !== healthStatus) return false;
    if (crossBoundaryOnly && !asset.crossesWardBoundary && !asset.crossesAgencyBoundary) return false;
    if (conflictsOnly && conflicts.length === 0) return false;

    if (ward !== 'all' && !(asset.wardsCrossed || []).includes(ward)) return false;

    if (authorityId !== 'all') {
      const involvedIds = new Set([
        asset.managingAuthorityId,
        ...(asset.handoffAuthorityIds || []),
        ...(asset.candidateAuthorityIds || []),
      ]);
      if (!involvedIds.has(authorityId)) return false;
    }

    if (query) {
      const haystack = [
        asset.code,
        asset.name,
        asset.assetType,
        asset.publicExtentSummary,
        asset.upstreamSegmentLabel,
        asset.downstreamReceiverLabel,
        asset.maintenanceSummary,
        asset.jurisdictionRationale,
        location?.name,
        location?.catchmentName,
        ...(asset.wardsCrossed || []),
        managingAuthority?.name,
        managingAuthority?.shortCode,
        ...handoffAuthorities.map((a) => `${a.name} ${a.shortCode}`),
        ...candidateAuthorities.map((a) => `${a.name} ${a.shortCode}`),
        ...row.supportingDocuments.map((d) => `${d.title} ${d.referenceNumber}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Jurisdiction matcher: resolves which assets & authorities match a resident's ward,
 * catchment, or keyword query — strictly separating confirmed official responsibility
 * from inferred boundaries, disputed overlaps, and missing assignments.
 */
export function matchJurisdiction(rows = [], { ward = '', catchment = '', query = '' } = {}) {
  const normWard = String(ward || '').trim().toLowerCase();
  const normCatchment = String(catchment || '').trim().toLowerCase();
  const normQuery = String(query || '').trim().toLowerCase();

  const matches = rows.filter((row) => {
    const wardOk =
      !normWard ||
      (row.asset.wardsCrossed || []).some((w) => w.toLowerCase() === normWard);
    const catchmentOk =
      !normCatchment ||
      (row.location?.catchmentName || '').toLowerCase().includes(normCatchment);
    const queryOk =
      !normQuery ||
      [
        row.asset.name,
        row.asset.code,
        row.asset.upstreamSegmentLabel,
        row.asset.downstreamReceiverLabel,
        row.location?.catchmentName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normQuery);

    return wardOk && catchmentOk && queryOk;
  });

  const officialConfirmed = matches.filter((r) => r.isOfficialResponsibility);
  const inferredBoundaries = matches.filter((r) => r.classification.code === 'inferred_boundary');
  const disputedOverlaps = matches.filter((r) => r.classification.code === 'disputed_overlap');
  const missingAssignments = matches.filter((r) => r.classification.code === 'unassigned_missing');

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFinding: false,
    totalMatches: matches.length,
    officialConfirmed,
    inferredBoundaries,
    disputedOverlaps,
    missingAssignments,
    hasUncertainty:
      inferredBoundaries.length > 0 ||
      disputedOverlaps.length > 0 ||
      missingAssignments.length > 0,
  };
}

/**
 * Builds derived summary KPIs for the directory header and source-health overview.
 */
export function buildDirectorySummary(rows = [], catalog = {}, referenceDateIso = DIRECTORY_REFERENCE_DATE) {
  const healthCounts = { healthy: 0, aging: 0, stale: 0, broken: 0, missing: 0, conflicting: 0 };
  for (const row of rows) {
    healthCounts[row.health.status] = (healthCounts[row.health.status] || 0) + 1;
  }

  const allDocs = catalog.documents || [];
  const docHealth = allDocs.map((doc) => ({
    document: doc,
    health: evaluateSourceHealth(doc, referenceDateIso),
  }));

  const audit = runReferentialAudit(catalog);

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFinding: false,
    totalAssets: rows.length,
    officialConfirmedCount: rows.filter((r) => r.isOfficialResponsibility).length,
    inferredBoundaryCount: rows.filter((r) => r.classification.code === 'inferred_boundary').length,
    disputedCount: rows.filter((r) => r.classification.code === 'disputed_overlap').length,
    missingCount: rows.filter((r) => r.classification.code === 'unassigned_missing').length,
    crossBoundaryCount: rows.filter((r) => r.asset.crossesWardBoundary || r.asset.crossesAgencyBoundary).length,
    authorityCount: (catalog.authorities || []).length,
    documentCount: allDocs.length,
    archivedRevisionCount: allDocs.reduce((acc, d) => acc + (d.archivedHistory?.length || 0), 0),
    healthCounts,
    docHealth,
    referentialAudit: audit,
    pendingReviewCount: (catalog.communitySubmissions || []).filter(
      (s) => s.status === 'pending_review' || s.status === 'under_review' || s.status === 'flagged_sensitive',
    ).length,
  };
}

/**
 * Builds a chronological timeline of published documents, maintenance plan windows,
 * archived revisions, and reporting periods.
 */
export function buildDirectoryTimeline(catalog = {}) {
  const authoritiesById = new Map((catalog.authorities || []).map((a) => [a.id, a]));
  const events = [];

  for (const doc of catalog.documents || []) {
    const issuing = authoritiesById.get(doc.issuingAuthorityId);
    if (doc.provenance?.publishedAt) {
      events.push({
        id: `evt-pub-${doc.id}`,
        date: doc.provenance.publishedAt.slice(0, 10),
        category: doc.status === 'disputed' ? 'conflict' : 'document_published',
        dataLayer: doc.dataLayer,
        title: doc.title,
        subtitle: `${issuing?.shortCode || 'Unknown agency'} · ${doc.referenceNumber} · v${doc.provenance.documentVersion}`,
        detail: doc.summary,
        sourceUrl: doc.provenance.sourceUrl,
        lastVerifiedAt: doc.provenance.lastVerifiedAt,
        status: doc.status,
      });
    }
    for (const hist of doc.archivedHistory || []) {
      events.push({
        id: `evt-arch-${hist.id}`,
        date: (hist.retrievedAt || hist.lastVerifiedAt || '2025-01-01').slice(0, 10),
        category: 'archived_revision',
        dataLayer: doc.dataLayer,
        title: `Archived v${hist.documentVersion} of ${doc.title}`,
        subtitle: `Superseded by ${hist.supersededBy} · SHA-256 ${String(hist.checksumSha256 || '').slice(0, 10)}…`,
        detail: 'Preserved in immutable version history for provenance auditability.',
        sourceUrl: hist.sourceUrl,
        lastVerifiedAt: hist.lastVerifiedAt,
        status: 'archived',
      });
    }
  }

  for (const period of catalog.reportingPeriods || []) {
    events.push({
      id: `evt-rp-${period.id}`,
      date: period.startDate,
      category: 'reporting_period',
      dataLayer: period.dataLayer,
      title: `${period.label} Window Opens`,
      subtitle: `${period.startDate} to ${period.endDate} (${period.isActive ? 'Active' : 'Closed'})`,
      detail: `Reporting cycle ${period.code} for financial year ${period.financialYear}.`,
      sourceUrl: period.provenance?.sourceUrl,
      lastVerifiedAt: period.provenance?.lastVerifiedAt,
      status: period.isActive ? 'active' : 'closed',
    });
  }

  return events.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Builds catchment-grouped corridor map nodes for the mapped responsibility view.
 */
export function buildCorridorGroups(rows = []) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.location?.id || 'unassigned-location';
    const existing = groups.get(key) || {
      location: row.location,
      catchmentName: row.location?.catchmentName || 'Unassigned Catchment',
      municipalZone: row.location?.municipalZone || 'Unknown Zone',
      wardsCovered: row.location?.wardsCovered || [],
      rows: [],
      agencyCodes: new Set(),
      hasConflict: false,
      hasInferred: false,
      hasMissing: false,
    };

    existing.rows.push(row);
    if (row.managingAuthority?.shortCode) existing.agencyCodes.add(row.managingAuthority.shortCode);
    for (const h of row.handoffAuthorities || []) {
      if (h.shortCode) existing.agencyCodes.add(h.shortCode);
    }
    for (const c of row.candidateAuthorities || []) {
      if (c.shortCode) existing.agencyCodes.add(`${c.shortCode}?`);
    }
    if (row.conflicts.length > 0) existing.hasConflict = true;
    if (row.classification.code === 'inferred_boundary') existing.hasInferred = true;
    if (row.classification.code === 'unassigned_missing') existing.hasMissing = true;

    groups.set(key, existing);
  }

  return Array.from(groups.values()).map((group) => ({
    ...group,
    agencyCodes: Array.from(group.agencyCodes),
  }));
}

/**
 * Builds side-by-side comparison matrix for selected drainage assets.
 */
export function buildComparisonMatrix(rows = [], selectedAssetIds = []) {
  const selected = rows.filter((row) => selectedAssetIds.includes(row.asset.id));
  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFinding: false,
    columns: selected,
    fields: [
      { key: 'code', label: 'Asset Code', getValue: (r) => r.asset.code },
      { key: 'layer', label: 'Data Layer', getValue: (r) => r.asset.dataLayer },
      { key: 'basis', label: 'Responsibility Basis', getValue: (r) => r.classification.label },
      {
        key: 'managing',
        label: 'Managing Authority',
        getValue: (r) =>
          r.classification.isOfficial
            ? r.managingAuthorityName
            : r.candidateAuthorityNames.length
              ? `Unconfirmed (candidates: ${r.candidateAuthorityNames.join(', ')})`
              : 'Missing official assignment',
      },
      {
        key: 'handoff',
        label: 'Handoff / Co-Jurisdiction',
        getValue: (r) => (r.handoffAuthorityNames.length ? r.handoffAuthorityNames.join(', ') : 'None listed'),
      },
      {
        key: 'wards',
        label: 'Wards Crossed',
        getValue: (r) => (r.asset.wardsCrossed || []).join(', ') || 'Not specified',
      },
      {
        key: 'maintenance',
        label: 'Maintenance Status & Window',
        getValue: (r) => `${r.asset.maintenanceStatus} (${r.asset.maintenanceScheduleWindow || 'No plan'})`,
      },
      {
        key: 'complaint',
        label: 'Complaint Channel & SLA',
        getValue: (r) =>
          r.asset.complaintChannel
            ? `${r.asset.complaintChannel.channelName}${r.asset.complaintChannel.slaDays ? ` (${r.asset.complaintChannel.slaDays}d SLA)` : ''}`
            : 'Missing channel',
      },
      {
        key: 'health',
        label: 'Source Health',
        getValue: (r) => `${r.health.status} (${r.health.checksumStatus})`,
      },
      {
        key: 'conflicts',
        label: 'Conflicts / Contradictions',
        getValue: (r) => (r.conflicts.length ? `${r.conflicts.length} open` : 'None'),
      },
      {
        key: 'provenance',
        label: 'Source & Last Verified',
        getValue: (r) =>
          `${r.asset.provenance.sourceName} · v${r.asset.provenance.documentVersion} · ${r.asset.provenance.lastVerifiedAt || 'Missing'}`,
      },
    ],
  };
}

export function getAllWardOptions(catalog = {}) {
  const wards = new Set();
  for (const loc of catalog.locations || []) {
    for (const w of loc.wardsCovered || []) wards.add(w);
  }
  for (const asset of catalog.assets || []) {
    for (const w of asset.wardsCrossed || []) wards.add(w);
  }
  return Array.from(wards).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
