/**
 * @file directoryEngine.js
 * @description Cross-source search, filtering, provenance traceability generation,
 * contact change history timelines, archival views, and summary KPIs for the Public
 * State Government Scheme Helpline Quality and Contact Change History Directory (#5642).
 */

import { runSourceHealthChecks } from './ingestion.js';
import { diffRecordVersions, isVerifiedOfficialHelpline } from './schemas.js';

/**
 * Builds ID lookup maps across all entity collections.
 * @param {Record<string, any>} dataset
 */
export function buildLookups(dataset = {}) {
  return {
    authorities: new Map((dataset.authorities || []).map((a) => [a.id, a])),
    locations: new Map((dataset.locations || []).map((l) => [l.id, l])),
    projects: new Map((dataset.projects || []).map((p) => [p.id, p])),
    documents: new Map((dataset.documents || []).map((d) => [d.id, d])),
    services: new Map((dataset.services || []).map((s) => [s.id, s])),
    statuses: new Map((dataset.statuses || []).map((st) => [st.serviceId, st])),
  };
}

/**
 * Generates traceable provenance statements linking every material fact about a
 * helpline listing to its official source URL, document number, version, and review date.
 * @param {Record<string, any>} service
 * @param {Array<Record<string, any>>} supportingDocs
 * @param {Record<string, any>|null} authority
 * @returns {Array<{ statement: string, sourceName: string, sourceUrl: string, documentNumber: string, documentVersion: string, reviewedAt: string }>}
 */
export function buildTraceabilityStatements(service, supportingDocs = [], authority = null) {
  const primaryDoc = supportingDocs[0] || null;
  const prov = service.provenance || {};
  const baseCitation = {
    sourceName: prov.sourceName || primaryDoc?.provenance?.sourceName || 'Unspecified',
    sourceUrl: prov.sourceUrl || primaryDoc?.provenance?.sourceUrl || '',
    documentNumber: primaryDoc?.documentNumber || 'UNREFERENCED',
    documentVersion: prov.documentVersion || primaryDoc?.provenance?.documentVersion || '0.0.0',
    reviewedAt: prov.reviewedAt || primaryDoc?.provenance?.reviewedAt || '',
  };

  const statements = [
    {
      statement: `Helpline number ${service.helplineNumber} (${service.tollFree ? 'Toll-free' : 'Standard'}) is listed under ${authority?.name || service.authorityId}.`,
      ...baseCitation,
    },
    {
      statement: `Lifecycle status is "${service.contactStatus}" effective ${service.effectiveFrom}${service.effectiveTo ? ` until ${service.effectiveTo}` : ' (ongoing)'}.`,
      ...baseCitation,
    },
    {
      statement: `Operating hours published as "${service.operatingHours}" covering languages: ${(service.languages || []).join(', ')}.`,
      ...baseCitation,
    },
  ];

  if (service.replacedByServiceId && supportingDocs.length > 1) {
    const changeDoc = supportingDocs.find((d) => d.id === service.withdrawalCircularId) || supportingDocs[1];
    statements.push({
      statement: `Superseded/withdrawn by circular ${changeDoc.documentNumber}; replaced by ${service.replacedByServiceId}.`,
      sourceName: changeDoc.provenance?.sourceName || baseCitation.sourceName,
      sourceUrl: changeDoc.provenance?.sourceUrl || baseCitation.sourceUrl,
      documentNumber: changeDoc.documentNumber,
      documentVersion: changeDoc.provenance?.documentVersion || baseCitation.documentVersion,
      reviewedAt: changeDoc.provenance?.reviewedAt || baseCitation.reviewedAt,
    });
  }

  return statements;
}

/**
 * Joins raw service records with authority, location, project, documents, status,
 * computed source health, conflict alerts, and traceability statements.
 * @param {Record<string, any>} dataset
 * @param {{ referenceDate?: string }} [options]
 */
export function buildEnrichedDirectory(dataset, options = {}) {
  const referenceDate = options.referenceDate || '2026-12-25';
  const lookups = buildLookups(dataset);
  const healthReport = runSourceHealthChecks(dataset, referenceDate);

  const conflictsByServiceId = new Map();
  healthReport.conflicts.forEach((conflict) => {
    conflict.recordIds.forEach((id) => {
      if (!conflictsByServiceId.has(id)) conflictsByServiceId.set(id, []);
      conflictsByServiceId.get(id).push(conflict);
    });
  });

  const rows = (dataset.services || []).map((svc) => {
    const authority = lookups.authorities.get(svc.authorityId) || null;
    const location = lookups.locations.get(svc.locationId) || null;
    const project = lookups.projects.get(svc.projectId) || null;
    const supportingDocuments = (svc.supportingDocumentIds || [])
      .map((id) => lookups.documents.get(id))
      .filter(Boolean);
    const statusRecord = lookups.statuses.get(svc.id) || null;
    const sourceHealth = healthReport.byServiceId.get(svc.id) || {
      state: 'missing_provenance',
      ageDays: null,
      reasons: ['Health check not executed.'],
    };
    const isVerifiedOfficial = isVerifiedOfficialHelpline(svc);
    const traceabilityStatements = buildTraceabilityStatements(svc, supportingDocuments, authority);
    const conflicts = conflictsByServiceId.get(svc.id) || [];

    return {
      ...svc,
      authority,
      location,
      project,
      supportingDocuments,
      statusRecord,
      sourceHealth,
      conflicts,
      isVerifiedOfficial,
      traceabilityStatements,
    };
  });

  return {
    rows,
    lookups,
    healthReport,
  };
}

/**
 * Filters enriched directory rows across free-text search and structured facets.
 * Official-only enforcement defaults to `true` so unverified numbers are never surfaced.
 * @param {Array<Record<string, any>>} enrichedRows
 * @param {{
 *   query?: string,
 *   stateCode?: string,
 *   category?: string,
 *   authorityId?: string,
 *   contactStatus?: string,
 *   sourceHealth?: string,
 *   officialOnly?: boolean,
 *   includeArchived?: boolean,
 *   effectiveAfter?: string,
 *   effectiveBefore?: string
 * }} [filters]
 */
export function filterDirectoryRows(enrichedRows = [], filters = {}) {
  const query = (filters.query || '').trim().toLowerCase();
  const stateCode = filters.stateCode || 'all';
  const category = filters.category || 'all';
  const authorityId = filters.authorityId || 'all';
  const contactStatus = filters.contactStatus || 'all';
  const sourceHealth = filters.sourceHealth || 'all';
  const officialOnly = filters.officialOnly !== false;
  const includeArchived = filters.includeArchived !== false;
  const effectiveAfter = filters.effectiveAfter || '';
  const effectiveBefore = filters.effectiveBefore || '';

  return enrichedRows.filter((row) => {
    if (officialOnly && (!row.isVerifiedOfficial || row.dataLayer !== 'official')) {
      return false;
    }

    if (!includeArchived && (row.contactStatus === 'changed' || row.contactStatus === 'withdrawn')) {
      return false;
    }

    if (stateCode !== 'all' && row.location?.stateCode !== stateCode) return false;
    if (category !== 'all' && row.category !== category) return false;
    if (authorityId !== 'all' && row.authorityId !== authorityId) return false;
    if (contactStatus !== 'all' && row.contactStatus !== contactStatus) return false;
    if (sourceHealth !== 'all' && row.sourceHealth?.state !== sourceHealth) return false;
    if (effectiveAfter && row.effectiveFrom < effectiveAfter) return false;
    if (effectiveBefore && row.effectiveFrom > effectiveBefore) return false;

    if (query) {
      const haystack = [
        row.schemeName,
        row.serviceCode,
        row.helplineNumber,
        row.category,
        row.changeSummary,
        row.authority?.name,
        row.location?.stateName,
        row.location?.stateCode,
        row.project?.title,
        ...(row.languages || []),
        ...(row.supportingDocuments || []).map((d) => `${d.documentNumber} ${d.title}`),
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
 * Returns all changed, withdrawn, or suspended helpline contacts alongside records
 * carrying prior entries in `archivedHistory`, annotated with do-not-dial warnings.
 * @param {Array<Record<string, any>>} enrichedRows
 */
export function getArchivedAndWithdrawnContacts(enrichedRows = []) {
  return enrichedRows
    .filter(
      (row) =>
        row.contactStatus === 'changed' ||
        row.contactStatus === 'withdrawn' ||
        row.contactStatus === 'suspended' ||
        (Array.isArray(row.archivedHistory) && row.archivedHistory.length > 0),
    )
    .map((row) => ({
      ...row,
      isArchivedRecord: row.contactStatus === 'changed' || row.contactStatus === 'withdrawn',
      doNotDialWarning:
        row.contactStatus === 'withdrawn'
          ? 'Withdrawn — do not dial this legacy number.'
          : row.contactStatus === 'changed'
            ? 'Replaced — dial the linked successor helpline instead.'
            : row.contactStatus === 'suspended'
              ? 'Suspended — verify official portal notice before calling.'
              : 'Active listing with archived prior helpline number(s).',
    }));
}

/**
 * Builds a reverse-chronological contact change timeline combining official circulars,
 * withdrawal notices, directory snapshots, and service version diffs.
 * @param {Record<string, any>} dataset
 */
export function buildContactChangeTimeline(dataset = {}) {
  const lookups = buildLookups(dataset);
  const events = [];

  (dataset.documents || []).forEach((doc) => {
    const authority = lookups.authorities.get(doc.authorityId);
    events.push({
      id: `evt-doc-${doc.id}`,
      date: doc.effectiveDate || doc.provenance?.publishedAt || '',
      eventType: doc.documentType,
      title: doc.title,
      documentNumber: doc.documentNumber,
      authorityName: authority?.name || doc.authorityId,
      stateCode: authority?.stateCode || '',
      announcedHelplineNumber: doc.announcedHelplineNumber || null,
      previousHelplineNumber: doc.previousHelplineNumber || null,
      availabilityState: doc.availabilityState || 'available',
      summary: doc.summary || '',
      sourceUrl: doc.provenance?.sourceUrl || '',
      documentVersion: doc.provenance?.documentVersion || '1.0.0',
      reviewedAt: doc.provenance?.reviewedAt || '',
      diffs: [],
    });
  });

  (dataset.services || []).forEach((svc) => {
    if (!svc.replacesServiceId) return;
    const predecessor = lookups.services.get(svc.replacesServiceId);
    if (!predecessor) return;
    const authority = lookups.authorities.get(svc.authorityId);
    const diffs = diffRecordVersions(predecessor, svc);
    events.push({
      id: `evt-diff-${predecessor.id}-to-${svc.id}`,
      date: svc.effectiveFrom,
      eventType: 'version_transition',
      title: `Transition: ${svc.schemeName} (${predecessor.helplineNumber} → ${svc.helplineNumber})`,
      documentNumber:
        (svc.supportingDocumentIds || [])
          .map((id) => lookups.documents.get(id)?.documentNumber)
          .filter(Boolean)
          .join(', ') || svc.serviceCode,
      authorityName: authority?.name || svc.authorityId,
      stateCode: authority?.stateCode || '',
      announcedHelplineNumber: svc.helplineNumber,
      previousHelplineNumber: predecessor.helplineNumber,
      availabilityState: svc.availabilityState || 'available',
      summary: svc.changeSummary || 'Official helpline number replaced.',
      sourceUrl: svc.provenance?.sourceUrl || '',
      documentVersion: svc.provenance?.documentVersion || '1.0.0',
      reviewedAt: svc.provenance?.reviewedAt || '',
      diffs,
    });
  });

  return events.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

/**
 * Computes dashboard summary KPIs across official, archived, health, and queue layers.
 * @param {Array<Record<string, any>>} enrichedRows
 * @param {Record<string, any>} dataset
 * @param {{ counts: Record<string, number>, conflicts: Array<any> }} healthReport
 */
export function computeDirectoryMetrics(enrichedRows = [], dataset = {}, healthReport = { counts: {}, conflicts: [] }) {
  const verifiedOfficial = enrichedRows.filter((r) => r.isVerifiedOfficial);
  const activeCount = verifiedOfficial.filter((r) => r.contactStatus === 'active').length;
  const archivedCount = verifiedOfficial.filter(
    (r) => r.contactStatus === 'changed' || r.contactStatus === 'withdrawn',
  ).length;
  const pendingQueueCount = (dataset.correctionQueue || []).filter(
    (s) => s.status === 'pending_triage' || s.status === 'under_review' || s.status === 'needs_evidence',
  ).length;

  return {
    totalOfficialRecords: verifiedOfficial.length,
    activeOfficialCount: activeCount,
    archivedOrWithdrawnCount: archivedCount,
    healthyCount: healthReport.counts?.healthy || 0,
    warningCount: healthReport.counts?.warning || 0,
    staleCount: healthReport.counts?.stale || 0,
    conflictingCount: healthReport.counts?.conflicting || 0,
    unavailableCount: healthReport.counts?.unavailable || 0,
    missingProvenanceCount: healthReport.counts?.missing_provenance || 0,
    conflictAlertCount: healthReport.conflicts?.length || 0,
    pendingQueueCount,
    totalDocuments: (dataset.documents || []).length,
    totalStatesCovered: new Set((dataset.locations || []).map((l) => l.stateCode)).size,
  };
}
