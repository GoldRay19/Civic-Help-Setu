/**
 * @file trackerEngine.js
 * @description Derived analysis layer (dataLayer: 'derived') powering cross-source
 * search, multi-facet filtering, procurement-vs-operational gap detection, linked
 * equipment timelines, version diffs, and source-traceability audits (#5644).
 *
 * Notice: Derived outputs never fabricate accreditation or compliance scores.
 */

import {
  DOCUMENT_TYPE_LABELS,
  diffRecordVersions,
} from './schemas.js';
import {
  classifySourceHealth,
  detectCrossSourceConflicts,
} from './ingestion.js';

const OPERATIONAL_AVAILABLE_STATES = new Set(['commissioned_available', 'partially_available']);

/**
 * Joins official project records with their authority, service, location,
 * documents, status record, cross-source conflicts, and health assessment.
 */
export function buildEnrichedProjects({
  authorities = [],
  services = [],
  locations = [],
  projects = [],
  documents = [],
  statuses = [],
  referenceDate = '2026-12-25',
}) {
  const authorityById = new Map(authorities.map((a) => [a.id, a]));
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const locationById = new Map(locations.map((l) => [l.id, l]));
  const statusByProjectId = new Map(statuses.map((st) => [st.projectId, st]));

  const conflicts = detectCrossSourceConflicts(documents);
  const conflictsByProject = new Map();
  for (const conflict of conflicts) {
    if (!conflictsByProject.has(conflict.projectId)) conflictsByProject.set(conflict.projectId, []);
    conflictsByProject.get(conflict.projectId).push(conflict);
  }
  const conflictProjectIds = new Set(conflictsByProject.keys());

  return projects.map((project) => {
    const authority = authorityById.get(project.authorityId) || null;
    const service = serviceById.get(project.serviceId) || null;
    const location = locationById.get(project.locationId) || null;
    const statusRecord = statusByProjectId.get(project.id) || null;
    const linkedDocs = documents
      .filter((d) => d.projectId === project.id)
      .sort((a, b) => (a.provenance?.publishedAt || '').localeCompare(b.provenance?.publishedAt || ''));

    const projectConflicts = conflictsByProject.get(project.id) || [];
    const health = classifySourceHealth(project, {
      referenceDate,
      documents: linkedDocs,
      conflictProjectIds,
    });

    const isProcuredNotOperational =
      ['awarded', 'delivered', 'amended'].includes(project.procurementStatus) &&
      !OPERATIONAL_AVAILABLE_STATES.has(project.operationalStatus);

    return {
      ...project,
      derivedLayer: 'derived',
      authorityName: authority?.name || 'Unknown Authority',
      authorityPortalUrl: authority?.portalUrl || '',
      grievanceChannel: authority?.grievanceChannel || '',
      serviceTitle: service?.title || 'Unlinked Service Standard',
      tradeCluster: service?.tradeCluster || '',
      centreName: location?.centreName || 'Unknown Centre',
      labName: location?.labName || 'Unknown Lab',
      state: location?.state || 'Unknown',
      district: location?.district || 'Unknown',
      workstationCapacity: location?.workstationCapacity ?? 0,
      documents: linkedDocs,
      statusRecord,
      conflicts: projectConflicts,
      sourceHealth: health.state,
      sourceHealthReason: health.reason,
      reviewAgeDays: health.ageDays,
      isProcuredNotOperational,
      sourceUrl: project.provenance?.sourceUrl || '',
      reviewedAt: project.provenance?.reviewedAt || '',
      documentVersion: project.provenance?.documentVersion || '',
    };
  });
}

/**
 * Multi-facet cross-source search and filtering across enriched projects.
 */
export function filterProjects(enrichedProjects = [], filters = {}) {
  const {
    query = '',
    state = 'all',
    authorityId = 'all',
    procurementStatus = 'all',
    operationalStatus = 'all',
    sourceHealth = 'all',
    onlyGap = false,
  } = filters;

  const q = query.trim().toLowerCase();

  return enrichedProjects.filter((item) => {
    if (state !== 'all' && item.state !== state) return false;
    if (authorityId !== 'all' && item.authorityId !== authorityId) return false;
    if (procurementStatus !== 'all' && item.procurementStatus !== procurementStatus) return false;
    if (operationalStatus !== 'all' && item.operationalStatus !== operationalStatus) return false;
    if (sourceHealth !== 'all' && item.sourceHealth !== sourceHealth) return false;
    if (onlyGap && !item.isProcuredNotOperational) return false;

    if (q) {
      const docText = item.documents
        .map((d) => `${d.title} ${d.referenceNumber} ${d.summary}`)
        .join(' ');
      const haystack = [
        item.id,
        item.title,
        item.trade,
        item.equipmentSummary,
        item.centreName,
        item.labName,
        item.state,
        item.district,
        item.authorityName,
        item.vendorName,
        item.serviceTitle,
        docText,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Builds the chronological linked timeline for a project connecting procurement,
 * delivery, installation, commissioning, maintenance, and course-lab notices.
 */
export function buildProjectTimeline(enrichedProject) {
  if (!enrichedProject) return [];
  const docs = enrichedProject.documents || [];
  return docs
    .map((doc) => ({
      id: doc.id,
      date: doc.provenance?.publishedAt || '',
      retrievedAt: doc.provenance?.retrievedAt || '',
      reviewedAt: doc.provenance?.reviewedAt || '',
      documentType: doc.documentType,
      documentTypeLabel: DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
      title: doc.title,
      referenceNumber: doc.referenceNumber,
      summary: doc.summary,
      sourceName: doc.provenance?.sourceName || '',
      sourceUrl: doc.provenance?.sourceUrl || '',
      documentVersion: doc.provenance?.documentVersion || '',
      sourceAvailability: doc.sourceAvailability,
      dataLayer: doc.dataLayer,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Computes version diffs between archived historical revisions and the current
 * project record.
 */
export function buildVersionHistoryDiffs(currentProject, historyEntries = []) {
  if (!currentProject || !Array.isArray(historyEntries) || historyEntries.length === 0) {
    return [];
  }
  const ordered = [...historyEntries].sort((a, b) =>
    (a.provenance?.publishedAt || '').localeCompare(b.provenance?.publishedAt || '')
  );
  const diffs = [];
  for (let i = 0; i < ordered.length; i += 1) {
    const prev = ordered[i];
    const next = i + 1 < ordered.length ? ordered[i + 1] : currentProject;
    diffs.push({
      fromRevision: prev.recordRevision || prev.provenance?.documentVersion || 'prior',
      toRevision: next.recordRevision || next.provenance?.documentVersion || 'current',
      fromReviewedAt: prev.provenance?.reviewedAt || '',
      toReviewedAt: next.provenance?.reviewedAt || '',
      changes: diffRecordVersions(prev, next),
    });
  }
  return diffs;
}

/**
 * Computes distinct derived summary counts. Deliberately omits any compliance
 * score or accreditation percentage.
 */
export function computeSummaryMetrics(enrichedProjects = [], publicSubmissions = []) {
  return {
    totalPackages: enrichedProjects.length,
    procuredDeliveredCount: enrichedProjects.filter((p) => p.procurementStatus === 'delivered').length,
    procuredAwardedCount: enrichedProjects.filter((p) => p.procurementStatus === 'awarded').length,
    labAvailableCount: enrichedProjects.filter((p) => p.operationalStatus === 'commissioned_available').length,
    partiallyAvailableCount: enrichedProjects.filter((p) => p.operationalStatus === 'partially_available').length,
    procuredNotOperationalCount: enrichedProjects.filter((p) => p.isProcuredNotOperational).length,
    healthyCount: enrichedProjects.filter((p) => p.sourceHealth === 'healthy').length,
    reviewWarningCount: enrichedProjects.filter((p) => p.sourceHealth === 'review_warning').length,
    staleCount: enrichedProjects.filter((p) => p.sourceHealth === 'stale').length,
    conflictingCount: enrichedProjects.filter((p) => p.sourceHealth === 'conflicting').length,
    unavailableCount: enrichedProjects.filter((p) => p.sourceHealth === 'unavailable').length,
    missingProvenanceCount: enrichedProjects.filter((p) => p.sourceHealth === 'missing_provenance').length,
    queuedPublicSubmissionsCount: publicSubmissions.filter((s) => s.status !== 'published_overlay' && s.status !== 'rejected').length,
  };
}

/**
 * Produces a traceability audit report checking that every material project
 * record is linked to at least one official source URL and review date.
 */
export function runTraceabilityAudit(enrichedProjects = []) {
  const gaps = [];
  for (const project of enrichedProjects) {
    const issues = [];
    if (!project.sourceUrl) issues.push('Missing official source URL');
    if (!project.reviewedAt) issues.push('Missing review date');
    if (!project.documentVersion) issues.push('Missing document version');
    if (!project.documents || project.documents.length === 0) {
      issues.push('No linked procurement/commissioning documents');
    }
    if (!project.statusRecord) {
      issues.push('No explicit status record linking procurement vs operational state');
    }
    if (issues.length > 0) {
      gaps.push({ projectId: project.id, title: project.title, issues });
    }
  }
  return {
    dataLayer: 'derived',
    totalChecked: enrichedProjects.length,
    traceableCount: enrichedProjects.length - gaps.length,
    gapCount: gaps.length,
    gaps,
  };
}
