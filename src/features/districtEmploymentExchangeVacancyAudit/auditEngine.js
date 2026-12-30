/**
 * @file auditEngine.js
 * @description Timeline assembly, multi-facet search/filtering, version and
 * programme comparison, conflict rollups, and CSV/JSON evidence-bundle helpers
 * for the Public District Employment Exchange Vacancy Notice & Employer Response
 * Audit Trail (#5617).
 */

import { DATA_LAYERS, STAGE_LABELS, STATUS_LABELS, diffRecordVersions, toUtcMs } from './schemas.js';
import { detectConflicts, evaluateSourceHealth } from './ingestion.js';
import { buildSafeCsvExport } from './privacy.js';
import { REFERENCE_DATE } from './catalog.js';

export const STAGE_ORDER = Object.freeze({
  vacancy_publication: 1,
  eligibility_amendment: 2,
  corrigendum: 3,
  deadline_change: 4,
  employer_response: 5,
  selection_notice: 6,
  official_response_channel: 7,
  cancellation_withdrawal: 8,
  archived_notice: 9,
});

export function buildEntityMaps(dataset = {}) {
  return {
    authoritiesById: new Map((dataset.authorities || []).map((a) => [a.id, a])),
    jurisdictionsById: new Map((dataset.jurisdictions || []).map((j) => [j.id, j])),
    statusesById: new Map((dataset.statuses || []).map((s) => [s.id, s])),
    programmesById: new Map((dataset.programmes || []).map((p) => [p.id, p])),
    documentsById: new Map((dataset.documents || []).map((d) => [d.id, d])),
  };
}

/**
 * Builds enriched, traceable programme timelines linking every notice event
 * (including superseded/archived versions) to its issuer, jurisdiction, status,
 * effective period, source URL, review date, and computed health state.
 */
export function buildAuditTimelines(
  dataset = {},
  { referenceDate = REFERENCE_DATE } = {},
) {
  const { authoritiesById, jurisdictionsById, statusesById } = buildEntityMaps(dataset);
  const documents = dataset.documents || [];
  const programmes = dataset.programmes || [];
  const communityObservations = dataset.communityObservations || [];

  const conflicts = detectConflicts(documents, statusesById);
  const conflictedDocIds = new Set(conflicts.flatMap((c) => c.documentIds));
  const conflictedProgrammeIds = new Set(conflicts.map((c) => c.programmeId));

  const docsByProgramme = new Map();
  for (const doc of documents) {
    const list = docsByProgramme.get(doc.programmeId) || [];
    list.push(doc);
    docsByProgramme.set(doc.programmeId, list);
  }

  const timelines = programmes.map((programme) => {
    const authority = authoritiesById.get(programme.authorityId) || null;
    const employerAuthority = programme.employerAuthorityId
      ? authoritiesById.get(programme.employerAuthorityId) || null
      : null;
    const jurisdiction = jurisdictionsById.get(programme.jurisdictionId) || null;
    const status = statusesById.get(programme.statusId) || null;

    const rawDocs = docsByProgramme.get(programme.id) || [];
    const events = [];

    for (const doc of rawDocs) {
      const pushEvent = (record, isArchivedSnapshot = false) => {
        const issuer = authoritiesById.get(record.authorityId) || null;
        const eventJurisdiction = jurisdictionsById.get(record.jurisdictionId) || jurisdiction;
        const eventStatus = statusesById.get(record.statusId) || null;
        const health = evaluateSourceHealth(record, {
          referenceDate,
          hasConflict: conflictedDocIds.has(record.id),
          activeDeadline: record.effectivePeriod?.endAt || programme.effectivePeriod?.endAt,
          statusCode: eventStatus?.statusCode || null,
        });

        events.push({
          ...record,
          isArchivedSnapshot,
          isSuperseded: Boolean(
            isArchivedSnapshot ||
              record.provenance?.retrievalStatus === 'archived' ||
              record.provenance?.supersededBy,
          ),
          issuerName: issuer?.name || record.authorityId,
          issuerType: issuer?.authorityType || 'unknown',
          jurisdictionName: eventJurisdiction?.name || record.jurisdictionId,
          statusCode: eventStatus?.statusCode || 'unavailable',
          statusLabel:
            eventStatus?.label || STATUS_LABELS[eventStatus?.statusCode] || 'Status Unavailable',
          stageLabel: STAGE_LABELS[record.stageType] || record.stageType,
          health,
        });
      };

      pushEvent(doc, false);
      if (Array.isArray(doc.archivedHistory)) {
        for (const historical of doc.archivedHistory) {
          pushEvent(historical, true);
        }
      }
    }

    events.sort((a, b) => {
      const timeA = toUtcMs(a.provenance?.publishedAt || a.effectivePeriod?.startAt || '');
      const timeB = toUtcMs(b.provenance?.publishedAt || b.effectivePeriod?.startAt || '');
      if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
        return timeA - timeB;
      }
      return (STAGE_ORDER[a.stageType] || 99) - (STAGE_ORDER[b.stageType] || 99);
    });

    const programmeHealth = evaluateSourceHealth(programme, {
      referenceDate,
      hasConflict: conflictedProgrammeIds.has(programme.id),
      activeDeadline: programme.effectivePeriod?.endAt || null,
      statusCode: status?.statusCode || null,
    });

    const eventDocIds = new Set(events.map((e) => e.id));
    const relatedObservationCount = communityObservations.filter(
      (obs) => obs.targetRecordId === programme.id || eventDocIds.has(obs.targetRecordId),
    ).length;

    const latestReviewedAt = events
      .map((e) => e.provenance?.reviewedAt)
      .filter(Boolean)
      .sort()
      .at(-1) || programme.provenance?.reviewedAt || '';

    const supersededCount = events.filter((e) => e.isSuperseded).length;
    const programmeConflicts = conflicts.filter((c) => c.programmeId === programme.id);

    return {
      ...programme,
      dataLayer: DATA_LAYERS.OFFICIAL,
      derivedLayer: DATA_LAYERS.DERIVED,
      authorityName: authority?.name || programme.authorityId,
      employerAuthorityName: employerAuthority?.name || null,
      jurisdictionName: jurisdiction?.name || programme.jurisdictionId,
      jurisdictionLevel: jurisdiction?.level || 'unknown',
      stateCode: jurisdiction?.stateCode || '',
      districtCode: jurisdiction?.districtCode || '',
      statusCode: status?.statusCode || 'unavailable',
      statusLabel: status?.label || STATUS_LABELS[status?.statusCode] || 'Status Unavailable',
      health: programmeHealth,
      events,
      eventCount: events.length,
      supersededCount,
      conflictCount: programmeConflicts.length,
      conflicts: programmeConflicts,
      relatedObservationCount,
      latestReviewedAt,
      searchText: [
        programme.title,
        programme.summary,
        programme.id,
        authority?.name,
        employerAuthority?.name,
        jurisdiction?.name,
        status?.label,
        programmeHealth.status,
        ...events.flatMap((e) => [
          e.title,
          e.summary,
          e.noticeNumber,
          e.issuerName,
          e.stageLabel,
          e.provenance?.documentVersion,
        ]),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    };
  });

  return { timelines, conflicts };
}

export function getFilterFacets(timelines = []) {
  const jurisdictions = new Map();
  const authorities = new Map();
  const statuses = new Set();
  const healthStatuses = new Set();
  const stages = new Set();

  for (const tl of timelines) {
    if (tl.jurisdictionId) jurisdictions.set(tl.jurisdictionId, tl.jurisdictionName);
    if (tl.authorityId) authorities.set(tl.authorityId, tl.authorityName);
    if (tl.statusCode) statuses.add(tl.statusCode);
    if (tl.health?.status) healthStatuses.add(tl.health.status);
    for (const ev of tl.events || []) {
      if (ev.authorityId) authorities.set(ev.authorityId, ev.issuerName);
      if (ev.stageType) stages.add(ev.stageType);
    }
  }

  return {
    jurisdictions: Array.from(jurisdictions.entries()).map(([id, name]) => ({ id, name })),
    authorities: Array.from(authorities.entries()).map(([id, name]) => ({ id, name })),
    statuses: Array.from(statuses).sort(),
    healthStatuses: Array.from(healthStatuses).sort(),
    stages: Array.from(stages).sort(),
  };
}

export function filterTimelines(
  timelines = [],
  {
    query = '',
    jurisdictionId = 'all',
    authorityId = 'all',
    statusCode = 'all',
    healthStatus = 'all',
    stageType = 'all',
    includeSuperseded = true,
  } = {},
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();

  return timelines
    .filter((tl) => {
      if (jurisdictionId !== 'all' && tl.jurisdictionId !== jurisdictionId) return false;
      if (
        authorityId !== 'all' &&
        tl.authorityId !== authorityId &&
        !(tl.events || []).some((e) => e.authorityId === authorityId)
      ) {
        return false;
      }
      if (statusCode !== 'all' && tl.statusCode !== statusCode) return false;
      if (healthStatus !== 'all' && tl.health?.status !== healthStatus) return false;
      if (
        stageType !== 'all' &&
        !(tl.events || []).some((e) => e.stageType === stageType)
      ) {
        return false;
      }
      if (normalizedQuery && !tl.searchText.includes(normalizedQuery)) return false;
      return true;
    })
    .map((tl) => ({
      ...tl,
      visibleEvents: includeSuperseded
        ? tl.events
        : tl.events.filter((e) => !e.isSuperseded),
    }));
}

export function computeSummaryMetrics(timelines = [], conflicts = [], observations = []) {
  const healthCounts = {
    healthy: 0,
    review_due_soon: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    missing_provenance: 0,
  };

  let totalEvents = 0;
  let supersededEvents = 0;

  for (const tl of timelines) {
    const hs = tl.health?.status;
    if (hs && hs in healthCounts) healthCounts[hs] += 1;
    totalEvents += tl.eventCount || 0;
    supersededEvents += tl.supersededCount || 0;
  }

  const pendingEditorialCount = observations.filter((obs) =>
    ['pending_review', 'under_review', 'conflict_escalated', 'legal_ambiguity_hold'].includes(
      obs.editorialStatus,
    ),
  ).length;

  return {
    programmeCount: timelines.length,
    totalEvents,
    supersededEvents,
    activeConflictCount: conflicts.length,
    pendingEditorialCount,
    healthCounts,
  };
}

/**
 * Flattens all timeline events for accessible tabular display and CSV export.
 */
export function flattenTimelineEvents(timelines = []) {
  const rows = [];
  for (const tl of timelines) {
    const sourceEvents = tl.visibleEvents || tl.events || [];
    for (const ev of sourceEvents) {
      rows.push({
        programmeId: tl.id,
        programmeTitle: tl.title,
        documentId: ev.id,
        noticeNumber: ev.noticeNumber || 'Not issued',
        title: ev.title,
        stageLabel: ev.stageLabel,
        version: ev.provenance?.documentVersion || '1.0.0',
        issuerName: ev.issuerName,
        jurisdictionName: ev.jurisdictionName,
        publishedAt: ev.provenance?.publishedAt || '',
        retrievedAt: ev.provenance?.retrievedAt || '',
        reviewedAt: ev.provenance?.reviewedAt || '',
        effectiveStart: ev.effectivePeriod?.startAt || '',
        effectiveEnd: ev.effectivePeriod?.endAt || 'Unavailable',
        vacancies:
          typeof ev.aggregateCounts?.vacancies === 'number'
            ? ev.aggregateCounts.vacancies
            : 'Unavailable',
        statusLabel: ev.statusLabel,
        healthStatus: ev.health?.status || 'missing_provenance',
        superseded: ev.isSuperseded ? 'Yes (Archived)' : 'Active',
        supersededBy: ev.provenance?.supersededBy || '',
        sourceUrl: ev.provenance?.sourceUrl || '',
        checksumStatus: ev.provenance?.checksumStatus || 'unavailable',
      });
    }
  }
  return rows;
}

export const CSV_COLUMNS = Object.freeze([
  { key: 'programmeId', label: 'Programme ID' },
  { key: 'documentId', label: 'Document ID' },
  { key: 'noticeNumber', label: 'Notice Number' },
  { key: 'title', label: 'Notice Title' },
  { key: 'stageLabel', label: 'Lifecycle Stage' },
  { key: 'version', label: 'Document Version' },
  { key: 'issuerName', label: 'Issuing Authority' },
  { key: 'jurisdictionName', label: 'Jurisdiction' },
  { key: 'publishedAt', label: 'Published Date' },
  { key: 'retrievedAt', label: 'Retrieved Timestamp' },
  { key: 'reviewedAt', label: 'Last Reviewed Date' },
  { key: 'effectiveStart', label: 'Effective Start' },
  { key: 'effectiveEnd', label: 'Effective End' },
  { key: 'vacancies', label: 'Vacancies (Aggregate)' },
  { key: 'statusLabel', label: 'Official Status' },
  { key: 'healthStatus', label: 'Source Health' },
  { key: 'superseded', label: 'Superseded State' },
  { key: 'supersededBy', label: 'Superseded By' },
  { key: 'sourceUrl', label: 'Official Source URL' },
  { key: 'checksumStatus', label: 'Checksum Status' },
]);

export function buildTimelineCsv(timelines = []) {
  return buildSafeCsvExport(flattenTimelineEvents(timelines), CSV_COLUMNS);
}

/**
 * Compares any two document records (including archived versions) and returns
 * a deterministic side-by-side field diff.
 */
export function compareDocuments(docA, docB) {
  if (!docA || !docB) {
    return {
      ready: false,
      diff: null,
      error: 'Select two notices or versions to compare.',
    };
  }
  return {
    ready: true,
    diff: diffRecordVersions(docA, docB),
    error: null,
  };
}
