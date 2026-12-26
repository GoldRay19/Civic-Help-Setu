/**
 * @file networkEngine.js
 * @description Pure query, pathway-joining, timeline, comparison-table, and summary metric
 * helpers for the Public District Government Health Programme Referral and Diagnostic Network
 * Directory (#5630). All outputs generated here carry provenance: 'derived'.
 */

import { HEALTH_STATUSES, PROVENANCE_TYPES } from './models.js';
import {
  buildSourceHealthReport,
  classifySourceHealth,
  detectSeriesConflicts,
} from './ingestion.js';

function indexById(items = []) {
  const map = new Map();
  for (const item of items) {
    if (item?.id) map.set(item.id, item);
  }
  return map;
}

/**
 * Enriches referral routes, diagnostic services, facilities, and grievance channels with
 * linked authority, location, programme, reporting-period, document provenance, and health status.
 */
export function buildEnrichedDirectory(dataset = {}) {
  const referenceDate = dataset.referenceDate || '2026-12-25';
  const authMap = indexById(dataset.authorities);
  const locMap = indexById(dataset.locations);
  const progMap = indexById(dataset.assets);
  const facMap = indexById(dataset.facilities);
  const docMap = indexById(dataset.documents);
  const rpMap = indexById(dataset.reportingPeriods);

  const { conflictingDocIds, conflicts } = detectSeriesConflicts(dataset.documents || []);
  const healthByDocId = new Map();
  for (const doc of dataset.documents || []) {
    healthByDocId.set(
      doc.id,
      classifySourceHealth(doc, { referenceDate, conflictingDocIds }),
    );
  }

  const getHealth = (docId) =>
    healthByDocId.get(docId) || {
      status: HEALTH_STATUSES.MISSING_PROVENANCE,
      ageDays: null,
      reason: 'Referenced source document not found.',
      provenance: PROVENANCE_TYPES.DERIVED,
    };

  const facilities = (dataset.facilities || []).map((fac) => ({
    ...fac,
    authority: authMap.get(fac.authorityId) || null,
    location: locMap.get(fac.locationId) || null,
    programmes: (fac.programmeIds || []).map((pid) => progMap.get(pid)).filter(Boolean),
    sourceDocument: docMap.get(fac.sourceDocumentId) || null,
    health: getHealth(fac.sourceDocumentId),
  }));

  const referralRoutes = (dataset.referralRoutes || []).map((route) => ({
    ...route,
    authority: authMap.get(route.authorityId) || null,
    location: locMap.get(route.locationId) || null,
    programme: progMap.get(route.programmeId) || null,
    fromFacility: facMap.get(route.fromFacilityId) || null,
    toFacility: facMap.get(route.toFacilityId) || null,
    reportingPeriod: rpMap.get(route.reportingPeriodId) || null,
    sourceDocument: docMap.get(route.sourceDocumentId) || null,
    health: getHealth(route.sourceDocumentId),
    resolvedSteps: [...(route.steps || [])]
      .sort((a, b) => a.order - b.order)
      .map((step) => ({
        ...step,
        facility: facMap.get(step.facilityId) || null,
      })),
  }));

  const diagnosticServices = (dataset.diagnosticServices || []).map((diag) => ({
    ...diag,
    facility: facMap.get(diag.facilityId) || null,
    location: locMap.get(diag.locationId) || null,
    programme: progMap.get(diag.programmeId) || null,
    reportingPeriod: rpMap.get(diag.reportingPeriodId) || null,
    sourceDocument: docMap.get(diag.sourceDocumentId) || null,
    health: getHealth(diag.sourceDocumentId),
  }));

  const grievanceChannels = (dataset.grievanceChannels || []).map((ch) => ({
    ...ch,
    authority: authMap.get(ch.authorityId) || null,
    location: locMap.get(ch.locationId) || null,
    sourceDocument: docMap.get(ch.sourceDocumentId) || null,
    health: getHealth(ch.sourceDocumentId),
  }));

  return {
    facilities,
    referralRoutes,
    diagnosticServices,
    grievanceChannels,
    conflicts,
    healthReport: buildSourceHealthReport(dataset.documents || [], referenceDate),
    derivedProvenance: PROVENANCE_TYPES.DERIVED,
  };
}

/**
 * Extracts distinct filter options from the dataset.
 */
export function getFilterOptions(dataset = {}) {
  const unique = (vals) => Array.from(new Set(vals.filter(Boolean))).sort();
  return {
    states: unique((dataset.locations || []).map((l) => l.state)),
    districts: unique((dataset.locations || []).map((l) => l.district)),
    programmes: (dataset.assets || []).map((p) => ({ id: p.id, name: p.name, code: p.code })),
    reportingPeriods: (dataset.reportingPeriods || []).map((rp) => ({ id: rp.id, label: rp.label })),
  };
}

/**
 * Filters enriched directory collections by search query and facets.
 */
export function searchAndFilterDirectory(enriched, filters = {}) {
  const q = String(filters.query || '').trim().toLowerCase();
  const state = filters.state || '';
  const district = filters.district || '';
  const programmeId = filters.programmeId || '';
  const facilityRole = filters.facilityRole || '';
  const healthStatus = filters.healthStatus || '';
  const reportingPeriodId = filters.reportingPeriodId || '';

  const matchesText = (fields) =>
    !q ||
    fields
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);

  const facilities = enriched.facilities.filter((fac) => {
    if (state && fac.location?.state !== state) return false;
    if (district && fac.location?.district !== district) return false;
    if (programmeId && !(fac.programmeIds || []).includes(programmeId)) return false;
    if (facilityRole && fac.role !== facilityRole) return false;
    if (healthStatus && fac.health.status !== healthStatus) return false;
    return matchesText([
      fac.name,
      fac.facilityCode,
      fac.referralDeskNote,
      fac.location?.district,
      fac.location?.block,
      fac.authority?.name,
    ]);
  });

  const referralRoutes = enriched.referralRoutes.filter((route) => {
    if (state && route.location?.state !== state) return false;
    if (district && route.location?.district !== district) return false;
    if (programmeId && route.programmeId !== programmeId) return false;
    if (reportingPeriodId && route.reportingPeriodId !== reportingPeriodId) return false;
    if (healthStatus && route.health.status !== healthStatus) return false;
    return matchesText([
      route.title,
      route.requiredPaperwork,
      route.publishedTurnaround,
      route.transportReference,
      route.programme?.name,
      route.location?.district,
      ...(route.resolvedSteps || []).map((s) => `${s.officialAction} ${s.facility?.name || ''}`),
    ]);
  });

  const diagnosticServices = enriched.diagnosticServices.filter((diag) => {
    if (state && diag.location?.state !== state) return false;
    if (district && diag.location?.district !== district) return false;
    if (programmeId && diag.programmeId !== programmeId) return false;
    if (facilityRole && diag.facility?.role !== facilityRole) return false;
    if (reportingPeriodId && diag.reportingPeriodId !== reportingPeriodId) return false;
    if (healthStatus && diag.health.status !== healthStatus) return false;
    return matchesText([
      diag.serviceName,
      diag.modality,
      diag.scheduleSummary,
      diag.facility?.name,
      diag.programme?.name,
      diag.location?.district,
    ]);
  });

  const grievanceChannels = enriched.grievanceChannels.filter((ch) => {
    if (state && ch.location?.state !== state) return false;
    if (district && ch.location?.district !== district) return false;
    if (healthStatus && ch.health.status !== healthStatus) return false;
    return matchesText([
      ch.title,
      ch.contactReference,
      ch.escalationNote,
      ch.authority?.name,
      ch.location?.district,
    ]);
  });

  return {
    facilities,
    referralRoutes,
    diagnosticServices,
    grievanceChannels,
  };
}

/**
 * Builds a reverse-chronological timeline across official documents, archived revisions,
 * community report submissions, and editorial review actions.
 */
export function buildDirectoryTimeline(dataset = {}) {
  const events = [];

  for (const doc of dataset.documents || []) {
    if (doc.publishedAt) {
      events.push({
        id: `tl-doc-${doc.id}`,
        timestamp: doc.publishedAt,
        eventType: doc.documentType,
        title: `${doc.title} (v${doc.version})`,
        detail: doc.summary,
        provenance: PROVENANCE_TYPES.OFFICIAL,
        sourceUrl: doc.sourceUrl || '',
        checksum: doc.checksum || '',
      });
    }
    for (const arch of doc.archivedHistory || []) {
      events.push({
        id: `tl-arch-${doc.id}-${arch.version}`,
        timestamp: arch.publishedAt || `${arch.lastVerifiedDate}T00:00:00Z`,
        eventType: 'archived_version',
        title: `${doc.title} (Archived v${arch.version})`,
        detail: arch.changeNote || 'Superseded official snapshot preserved for auditability.',
        provenance: PROVENANCE_TYPES.OFFICIAL,
        sourceUrl: arch.sourceUrl || doc.sourceUrl || '',
        checksum: arch.checksum || '',
      });
    }
  }

  for (const report of dataset.communityReports || []) {
    events.push({
      id: `tl-comm-${report.id}`,
      timestamp: report.submittedAt,
      eventType: 'community_submission',
      title: `Community note: ${report.title}`,
      detail: `${report.summary} (Status: ${report.status})`,
      provenance: PROVENANCE_TYPES.COMMUNITY,
      sourceUrl: report.referenceUrl || '',
      checksum: '',
    });
  }

  for (const rev of dataset.editorialReviews || []) {
    for (const entry of rev.auditTrail || []) {
      events.push({
        id: `tl-rev-${rev.id}-${entry.at}-${entry.action}`,
        timestamp: entry.at,
        eventType: 'editorial_review',
        title: `Editorial (${entry.action}): ${rev.targetRecordId}`,
        detail: entry.note,
        provenance: PROVENANCE_TYPES.DERIVED,
        sourceUrl: '',
        checksum: '',
      });
    }
  }

  return events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

/**
 * Builds comparable side-by-side rows for selected diagnostic services.
 */
export function buildDiagnosticComparisonRows(enrichedDiagnostics = [], selectedIds = []) {
  const chosen =
    selectedIds.length > 0
      ? enrichedDiagnostics.filter((d) => selectedIds.includes(d.id))
      : enrichedDiagnostics.slice(0, 4);

  return chosen.map((d) => ({
    id: d.id,
    serviceName: d.serviceName,
    modality: d.modality,
    facilityName: d.facility?.name || 'Unknown facility',
    facilityRole: d.facility?.role || 'unknown',
    district: d.location?.district || 'Unknown',
    availabilityStatus: d.availabilityStatus,
    scheduleSummary: d.scheduleSummary,
    reportingPeriod: d.reportingPeriod?.label || d.reportingPeriodId,
    version: d.version,
    lastVerifiedDate: d.lastVerifiedDate || 'Missing',
    healthStatus: d.health.status,
    sourceUrl: d.sourceDocument?.sourceUrl || 'Missing',
    provenance: d.provenance,
  }));
}

/**
 * Summary counts for header metrics (derived).
 */
export function buildSummaryMetrics(dataset = {}, enriched = null) {
  const resolved = enriched || buildEnrichedDirectory(dataset);
  const report = resolved.healthReport;
  return {
    officialDocuments: (dataset.documents || []).length,
    facilities: (dataset.facilities || []).length,
    referralRoutes: (dataset.referralRoutes || []).length,
    diagnosticServices: (dataset.diagnosticServices || []).length,
    grievanceChannels: (dataset.grievanceChannels || []).length,
    communityReports: (dataset.communityReports || []).length,
    openConflicts: report.conflicts.length,
    staleCount: report.counts[HEALTH_STATUSES.STALE] || 0,
    missingProvenanceCount: report.counts[HEALTH_STATUSES.MISSING_PROVENANCE] || 0,
    unavailableCount: report.counts[HEALTH_STATUSES.UNAVAILABLE] || 0,
    provenance: PROVENANCE_TYPES.DERIVED,
  };
}
