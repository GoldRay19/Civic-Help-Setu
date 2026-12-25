/**
 * @file portalEngine.js
 * @description Pure query, filtering, timeline assembly, citation formatting, and derived
 * metrics engine for the District Agricultural Market Infrastructure Portal (#5641).
 */

import {
  COMPLETION_STAGE_LABELS,
  FUNDING_STAGE_LABELS,
  LIFECYCLE_DOCUMENT_TYPE_LABELS,
  assessFundingCompletionGap,
  createDerivedRecord,
} from './schemas.js';
import {
  checkMissingLifecycleDocuments,
  detectCrossSourceConflicts,
  evaluateSourceHealth,
} from './ingestion.js';

const LIFECYCLE_STAGE_ORDER = Object.freeze({
  grant_order: 1,
  fund_release_order: 2,
  tender_document: 3,
  work_milestone: 4,
  completion_record: 5,
  opening_notice: 6,
  corrigendum: 7,
  suspension_notice: 8,
});

/**
 * Formats an INR amount concisely for readable public tables.
 * @param {number|null|undefined} amount
 * @returns {string}
 */
export function formatInrCurrency(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return 'Not disclosed';
  }
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

/**
 * Enriches every project with derived health, conflict flags, gap checks, and missing slots.
 * Keeps derived metadata strictly under `derived` / separate keys without mutating official records.
 *
 * @param {Record<string, any[]>} catalog
 * @param {string} referenceDate
 */
export function enrichProjects(catalog, referenceDate) {
  const projects = catalog?.projects || [];
  const documents = catalog?.documents || [];
  const authorities = catalog?.authorities || [];
  const locations = catalog?.locations || [];
  const services = catalog?.services || [];

  const authById = new Map(authorities.map((a) => [a.id, a]));
  const locById = new Map(locations.map((l) => [l.id, l]));
  const srvById = new Map(services.map((s) => [s.id, s]));

  const conflicts = detectCrossSourceConflicts(documents, projects);
  const conflictsByProject = new Map();
  conflicts.forEach((c) => {
    const list = conflictsByProject.get(c.projectId) || [];
    list.push(c);
    conflictsByProject.set(c.projectId, list);
  });
  const conflictingProjectIds = new Set(conflictsByProject.keys());

  return projects.map((project) => {
    const projectDocs = documents.filter((d) => d.projectId === project.id);
    const lifecycleSlots = checkMissingLifecycleDocuments(project, documents);
    const missingSlots = lifecycleSlots.filter((s) => s.availability !== 'available');
    const hasUnavailableDoc = projectDocs.some(
      (d) => d.provenance?.retrievalStatus === 'unavailable' || d.provenance?.retrievalStatus === 'withdrawn'
    );
    const health = evaluateSourceHealth(project, {
      referenceDate,
      conflictingProjectIds,
      hasUnavailableDoc,
    });
    const gap = assessFundingCompletionGap(project);

    return {
      project,
      authorities: (project.authorityIds || []).map((id) => authById.get(id)).filter(Boolean),
      location: locById.get(project.locationId) || null,
      service: srvById.get(project.serviceId) || null,
      documents: projectDocs,
      lifecycleSlots,
      missingDocs: missingSlots.map((s) => s.label),
      conflicts: conflictsByProject.get(project.id) || [],
      health,
      gap: createDerivedRecord(gap),
    };
  });
}

/**
 * Performs cross-source search and multi-facet filtering over enriched projects.
 * Ordering is deterministic (sorted by project ID).
 *
 * @param {Array<Record<string, any>>} enriched
 * @param {string} query
 * @param {Record<string, any>} filters
 */
export function filterAndSearchProjects(enriched = [], query = '', filters = {}) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return enriched
    .filter((row) => {
      const p = row.project;
      if (filters.state && filters.state !== 'all' && p.state !== filters.state) return false;
      if (filters.district && filters.district !== 'all' && p.district !== filters.district) return false;
      if (filters.authorityId && filters.authorityId !== 'all' && !(p.authorityIds || []).includes(filters.authorityId)) {
        return false;
      }
      if (filters.fundingStage && filters.fundingStage !== 'all' && p.fundingStage !== filters.fundingStage) {
        return false;
      }
      if (filters.completionStage && filters.completionStage !== 'all' && p.completionStage !== filters.completionStage) {
        return false;
      }
      if (filters.sourceHealth && filters.sourceHealth !== 'all' && row.health.state !== filters.sourceHealth) {
        return false;
      }
      if (filters.gapOnly && !row.gap.hasGap) return false;
      if (filters.missingDocsOnly && row.missingDocs.length === 0) return false;

      if (!q) return true;
      const haystack = [
        p.id,
        p.title,
        p.district,
        p.state,
        p.grantReferenceCode,
        p.summary,
        FUNDING_STAGE_LABELS[p.fundingStage],
        COMPLETION_STAGE_LABELS[p.completionStage],
        row.location?.marketName,
        row.service?.name,
        ...row.authorities.map((a) => `${a.name} ${a.shortName}`),
        ...row.documents.map((d) => `${d.title} ${d.referenceNumber} ${d.summary}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => a.project.id.localeCompare(b.project.id));
}

/**
 * Builds the chronological lifecycle timeline for a single project, strictly connecting
 * grant order, tender, work milestones, completion record, and public opening notice,
 * while retaining explicit `unavailable` slots for missing records.
 *
 * @param {Record<string, any>} project
 * @param {Array<Record<string, any>>} documents
 * @param {Map<string, Record<string, any>>} authoritiesById
 */
export function buildProjectLifecycleTimeline(project, documents = [], authoritiesById = new Map()) {
  const projectDocs = documents
    .filter((d) => d && d.projectId === project?.id && d.dataLayer === 'official')
    .sort((a, b) => {
      const dateDiff = Date.parse(a.provenance?.publishedAt || 0) - Date.parse(b.provenance?.publishedAt || 0);
      if (dateDiff !== 0) return dateDiff;
      return (LIFECYCLE_STAGE_ORDER[a.documentType] || 99) - (LIFECYCLE_STAGE_ORDER[b.documentType] || 99);
    });

  const events = projectDocs.map((doc) => ({
    id: doc.id,
    documentType: doc.documentType,
    typeLabel: LIFECYCLE_DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType,
    referenceNumber: doc.referenceNumber,
    title: doc.title,
    summary: doc.summary,
    publishedAt: doc.provenance?.publishedAt || null,
    retrievedAt: doc.provenance?.retrievedAt || null,
    reviewedAt: doc.provenance?.reviewedAt || null,
    documentVersion: doc.provenance?.documentVersion || '1.0.0',
    retrievalStatus: doc.provenance?.retrievalStatus || 'available',
    sourceUrl: doc.provenance?.sourceUrl || '',
    sourceName: doc.provenance?.sourceName || '',
    authorityName: authoritiesById.get(doc.authorityId)?.shortName || doc.authorityId,
    reportedFundingStage: doc.reportedFundingStage || null,
    reportedCompletionStage: doc.reportedCompletionStage || null,
    reportedAmountInr: doc.reportedAmountInr ?? null,
    hasHistory: Array.isArray(doc.archivedHistory) && doc.archivedHistory.length > 0,
  }));

  const slots = checkMissingLifecycleDocuments(project, documents);

  return {
    projectId: project?.id || null,
    slots,
    events,
  };
}

/**
 * Computes summary KPI metrics across the portal. Returned under `dataLayer: 'derived'`.
 *
 * @param {Array<Record<string, any>>} enriched
 * @param {Record<string, any[]>} catalog
 */
export function computePortalMetrics(enriched = [], catalog = {}) {
  const healthCounts = {
    healthy: 0,
    review_warning: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    missing_provenance: 0,
  };

  let fundingCompletionGaps = 0;
  let projectsWithMissingDocs = 0;
  let archivedRevisionCount = 0;

  enriched.forEach((row) => {
    const state = row.health?.state || 'missing_provenance';
    healthCounts[state] = (healthCounts[state] || 0) + 1;
    if (row.gap?.hasGap) fundingCompletionGaps += 1;
    if (row.missingDocs.length > 0) projectsWithMissingDocs += 1;
    archivedRevisionCount += (row.project.archivedHistory || []).length;
    row.documents.forEach((d) => {
      archivedRevisionCount += (d.archivedHistory || []).length;
    });
  });

  const queue = catalog?.correctionQueue || [];
  const openCorrections = queue.filter((c) => ['open', 'under_review', 'needs_evidence'].includes(c.status)).length;

  return createDerivedRecord({
    totalProjects: enriched.length,
    totalDocuments: (catalog?.documents || []).length,
    totalAuthorities: (catalog?.authorities || []).length,
    fundingCompletionGaps,
    projectsWithMissingDocs,
    archivedRevisionCount,
    openCorrections,
    healthCounts,
  });
}

/**
 * Formats a standardized exportable reference citation for any official record.
 * @param {Record<string, any>} record
 * @returns {string}
 */
export function formatCitation(record) {
  if (!record) return '';
  const title = record.title || record.name || record.marketName || record.id;
  const prov = record.provenance || {};
  return `${title} [${record.id}${record.referenceNumber ? ` / ${record.referenceNumber}` : ''}] — ${prov.sourceName || 'Unknown source'} (v${prov.documentVersion || '1.0.0'}), published ${prov.publishedAt || 'unknown'}, retrieved ${prov.retrievedAt || 'unknown'}, reviewed ${prov.reviewedAt || 'unknown'}. URL: ${prov.sourceUrl || 'unavailable'}`;
}
