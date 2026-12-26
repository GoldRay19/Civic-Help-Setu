/**
 * @file trackerEngine.js
 * @description Cross-source search, multi-facet filtering, housing-block timeline construction,
 * material-statement traceability verification, version comparison, and safe export reference
 * builders for the Public Municipal Public Housing Common Area Repair Contract and Resident
 * Notice Tracker (#5645).
 */

import { diffRecordVersions, isOfficialGovernmentUrl } from './schemas.js';
import { buildSafeCsv, buildSafeJsonExport } from './privacy.js';
import { buildSourceHealthReport } from './ingestion.js';

export const DOCUMENT_KIND_LABELS = Object.freeze({
  resident_notice: 'Resident Notice',
  repair_contract: 'Repair Contract',
  work_order: 'Work Order',
  contract_amendment: 'Contract Amendment',
  inspection_record: 'Inspection Record',
  completion_record: 'Completion Record',
  service_update: 'Service Update',
  grievance_circular: 'Grievance Circular',
});

export const CATEGORY_LABELS = Object.freeze({
  lift_vertical_transport: 'Lift & Vertical Transport',
  stairwell_lighting: 'Stairwell Lighting & Risers',
  water_supply_overhead_tank: 'Overhead Tank & Water Supply',
  terrace_waterproofing: 'Terrace Waterproofing',
  fire_safety_riser: 'Fire Safety Riser',
  electrical_riser_panel: 'Electrical Riser Panel',
  drainage_stormwater: 'Stormwater Drainage',
  accessibility_ramp: 'Accessibility Ramp',
  courtyard_boundary: 'Courtyard & Boundary',
  structural_facade: 'Structural Facade',
});

export const HEALTH_LABELS = Object.freeze({
  healthy: 'Healthy',
  stale: 'Stale',
  conflicting: 'Conflicting',
  unavailable: 'Unavailable',
  missing_provenance: 'Missing Provenance',
});

const TIMELINE_ORDER = {
  resident_notice: 1,
  repair_contract: 2,
  work_order: 2,
  contract_amendment: 3,
  inspection_record: 4,
  completion_record: 5,
  service_update: 6,
  grievance_circular: 7,
};

/**
 * Formats INR values cleanly in Indian numbering system without external locale issues.
 */
export function formatInr(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return 'Not disclosed';
  return `₹${amount.toLocaleString('en-IN')}`;
}

/**
 * Indexes records by id and entity type for fast cross-source lookup.
 */
export function indexRecords(records = []) {
  const byId = new Map();
  const byType = {
    authority: [],
    service: [],
    location: [],
    project: [],
    document: [],
    status: [],
  };

  for (const record of records) {
    if (!record || !record.id) continue;
    byId.set(record.id, record);
    if (byType[record.entityType]) {
      byType[record.entityType].push(record);
    }
  }

  return { byId, byType };
}

/**
 * Builds housing-block work timelines connecting authority notices, repair contracts,
 * inspection records, completion records, service updates, and grievance routes.
 */
export function buildHousingBlockTimelines(
  records = [],
  { referenceDate = '2026-12-25', publicSubmissions = [] } = {}
) {
  const { byId, byType } = indexRecords(records);
  const healthReport = buildSourceHealthReport(records, { referenceDate });

  const timelines = byType.location.map((location) => {
    const authority = byId.get(location.authorityId) || null;
    const projects = byType.project
      .filter((p) => p.locationId === location.id)
      .sort((a, b) => (a.isCurrent === b.isCurrent ? 0 : a.isCurrent ? -1 : 1));

    const currentProject = projects.find((p) => p.isCurrent !== false) || projects[0] || null;
    const service = currentProject ? byId.get(currentProject.serviceId) || null : null;

    const projectDocs = byType.document
      .filter((d) => d.locationId === location.id)
      .sort((a, b) => {
        const dateCmp = String(a.effectiveDate || '').localeCompare(String(b.effectiveDate || ''));
        if (dateCmp !== 0) return dateCmp;
        return (TIMELINE_ORDER[a.documentKind] || 99) - (TIMELINE_ORDER[b.documentKind] || 99);
      })
      .map((doc) => ({
        ...doc,
        kindLabel: DOCUMENT_KIND_LABELS[doc.documentKind] || doc.documentKind,
        health: healthReport.byRecordId[doc.id] || {
          healthState: 'missing_provenance',
          ageDays: null,
          reviewWarning: false,
          reasons: [],
        },
      }));

    const projectConflicts = healthReport.conflicts.filter((c) =>
      projects.some((p) => p.id === c.projectId)
    );

    const linkedSubmissions = publicSubmissions.filter(
      (s) =>
        s.dataLayer === 'public_submission' &&
        (s.housingBlock === location.housingBlock ||
          projects.some((p) => p.id === s.targetEntityId))
    );

    const latestHealth =
      (currentProject && healthReport.byRecordId[currentProject.id]) || {
        healthState: 'missing_provenance',
        ageDays: null,
        reviewWarning: false,
        reasons: [],
      };

    return {
      dataLayer: 'derived',
      location,
      authority,
      service,
      currentProject,
      projectHistory: projects,
      timelineEvents: projectDocs,
      conflicts: projectConflicts,
      health: latestHealth,
      unverifiedPublicSubmissions: linkedSubmissions,
    };
  });

  return { timelines, healthReport };
}

/**
 * Cross-source search and multi-facet filtering across all 6 entity types (plus optional
 * clearly separated public submissions).
 */
export function filterRecords(records = [], filters = {}, healthByRecordId = {}) {
  const {
    query = '',
    authorityId = 'all',
    locationId = 'all',
    entityType = 'all',
    dataLayer = 'all',
    healthState = 'all',
    category = 'all',
  } = filters;

  const q = query.trim().toLowerCase();

  return records.filter((rec) => {
    if (!rec) return false;
    if (authorityId !== 'all' && rec.authorityId !== authorityId && rec.id !== authorityId) {
      return false;
    }
    if (locationId !== 'all' && rec.locationId !== locationId && rec.id !== locationId) {
      return false;
    }
    if (entityType !== 'all' && rec.entityType !== entityType) {
      return false;
    }
    if (dataLayer !== 'all' && rec.dataLayer !== dataLayer) {
      return false;
    }
    if (category !== 'all' && rec.category !== category) {
      return false;
    }
    if (healthState !== 'all') {
      const recHealth = healthByRecordId[rec.id]?.healthState || rec.healthState || 'unclassified';
      if (recHealth !== healthState) return false;
    }
    if (q) {
      const haystack = [
        rec.id,
        rec.title,
        rec.name,
        rec.serviceName,
        rec.estateName,
        rec.housingBlock,
        rec.contractorName,
        rec.referenceNumber,
        rec.summary,
        rec.scopeSummary,
        rec.statusNote,
        rec.grievanceRoute,
        rec.provenance?.sourceName,
        rec.provenance?.sourceUrl,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Builds version comparison pairs for any logicalSeriesId with multiple versions.
 */
export function getVersionComparisonSeries(records = []) {
  const groups = new Map();
  for (const rec of records) {
    if (!rec.logicalSeriesId) continue;
    if (!groups.has(rec.logicalSeriesId)) groups.set(rec.logicalSeriesId, []);
    groups.get(rec.logicalSeriesId).push(rec);
  }

  const seriesList = [];
  for (const [seriesId, items] of groups.entries()) {
    if (items.length < 2) continue;
    const sorted = [...items].sort((a, b) =>
      String(a.recordVersion || a.documentVersion || '').localeCompare(
        String(b.recordVersion || b.documentVersion || '')
      )
    );
    const previous = sorted[sorted.length - 2];
    const latest = sorted[sorted.length - 1];
    seriesList.push({
      dataLayer: 'derived',
      seriesId,
      entityType: latest.entityType,
      versions: sorted,
      previous,
      latest,
      changes: diffRecordVersions(previous, latest),
    });
  }

  return seriesList;
}

/**
 * Verifies that every material official record/statement is traceable to an official HTTPS
 * .gov.in / .nic.in source URL, publication date, retrieval timestamp, and review date.
 */
export function buildTraceabilityAudit(records = []) {
  const official = records.filter((r) => r && r.dataLayer === 'official');
  const checks = official.map((rec) => {
    const prov = rec.provenance || {};
    const hasOfficialUrl = isOfficialGovernmentUrl(prov.sourceUrl);
    const hasReviewDate = Boolean(prov.reviewedAt);
    const hasPublishedAt = Boolean(prov.publishedAt);
    const hasRetrievedAt = Boolean(prov.retrievedAt);
    const hasVersion = Boolean(prov.documentVersion);
    const traceable = hasOfficialUrl && hasReviewDate && hasPublishedAt && hasRetrievedAt && hasVersion;

    return {
      id: rec.id,
      entityType: rec.entityType,
      label: rec.title || rec.name || rec.serviceName || rec.housingBlock || rec.id,
      sourceName: prov.sourceName || 'Missing source name',
      sourceUrl: prov.sourceUrl || '',
      reviewedAt: prov.reviewedAt || '',
      retrievedAt: prov.retrievedAt || '',
      documentVersion: prov.documentVersion || '',
      hasOfficialUrl,
      hasReviewDate,
      hasPublishedAt,
      hasRetrievedAt,
      hasVersion,
      traceable,
    };
  });

  const traceableCount = checks.filter((c) => c.traceable).length;
  return {
    dataLayer: 'derived',
    totalOfficial: official.length,
    traceableCount,
    untraceableCount: official.length - traceableCount,
    allTraceable: official.length > 0 && traceableCount === official.length,
    checks,
  };
}

/**
 * Generates a formula-safe CSV export of public common-area reference records.
 */
export function exportReferencesCsv(records = [], healthByRecordId = {}) {
  const headers = [
    { key: 'id', label: 'Record ID' },
    { key: 'entityType', label: 'Entity Type' },
    { key: 'dataLayer', label: 'Data Layer' },
    { key: 'title', label: 'Title / Label' },
    { key: 'referenceNumber', label: 'Reference Number' },
    { key: 'version', label: 'Version' },
    { key: 'healthState', label: 'Source Health' },
    { key: 'sourceName', label: 'Source Name' },
    { key: 'sourceUrl', label: 'Official Source URL' },
    { key: 'publishedAt', label: 'Published Date' },
    { key: 'retrievedAt', label: 'Retrieved Timestamp' },
    { key: 'reviewedAt', label: 'Reviewed Date' },
  ];

  const rows = records
    .filter((r) => r && r.dataLayer !== 'public_submission')
    .map((r) => ({
      id: r.id,
      entityType: r.entityType,
      dataLayer: r.dataLayer,
      title: r.title || r.name || r.serviceName || r.housingBlock || r.statusNote || '',
      referenceNumber: r.referenceNumber || r.contractorRegId || '',
      version: r.recordVersion || r.documentVersion || r.provenance?.documentVersion || '1.0.0',
      healthState: healthByRecordId[r.id]?.healthState || r.healthState || 'healthy',
      sourceName: r.provenance?.sourceName || '',
      sourceUrl: r.provenance?.sourceUrl || '',
      publishedAt: r.provenance?.publishedAt || '',
      retrievedAt: r.provenance?.retrievedAt || '',
      reviewedAt: r.provenance?.reviewedAt || '',
    }));

  return buildSafeCsv(headers, rows);
}

export function exportReferencesJson(records = [], options = {}) {
  return JSON.stringify(
    buildSafeJsonExport({
      records,
      includePublicSubmissions: options.includePublicSubmissions || false,
      role: options.role || 'public_viewer',
      metadata: {
        schemaVersion: '1.0.0',
        exportedAt: options.exportedAt || new Date().toISOString(),
      },
    }),
    null,
    2
  );
}

export function buildCitationMarkdown(records = [], healthByRecordId = {}) {
  const official = records.filter((r) => r && r.dataLayer === 'official');
  const lines = [
    '# Public Housing Common Area Repair Reference Citations',
    '',
    '> Reference compilation only — no official accreditation, compliance certification, legal decision, or government transaction.',
    '> Scope: public common-area facilities only (resident identities and private unit details excluded).',
    '',
  ];

  for (const rec of official) {
    const label = rec.title || rec.name || rec.serviceName || rec.housingBlock || rec.id;
    const state = healthByRecordId[rec.id]?.healthState || 'healthy';
    lines.push(
      `- **${label}** (\`${rec.id}\`, v${rec.recordVersion || rec.documentVersion || rec.provenance?.documentVersion || '1.0.0'}, layer: \`official\`, health: \`${state}\`) — ${rec.provenance?.sourceName || 'Unknown Source'} ([source](${rec.provenance?.sourceUrl || ''})), published \`${rec.provenance?.publishedAt || 'n/a'}\`, reviewed \`${rec.provenance?.reviewedAt || 'n/a'}\`, retrieved \`${rec.provenance?.retrievedAt || 'n/a'}\`.`
    );
  }

  return lines.join('\n');
}
