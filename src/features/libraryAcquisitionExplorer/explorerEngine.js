/**
 * Query, filter, timeline, reconciliation, citation, and CSV export helpers
 * for the Public District Library Acquisition Disclosure Explorer (#5643).
 */

import { createDerivedNotice } from './schemas.js';
import { sanitizeCsvCell, stripForbiddenKeys } from './privacy.js';
import { ingestRecords, auditTraceability } from './ingestion.js';

export const DEFAULT_FILTERS = Object.freeze({
  query: '',
  locationId: 'all',
  entityType: 'all',
  category: 'all',
  fiscalYear: 'all',
  dataLayer: 'all',
  healthStatus: 'all',
});

/**
 * Runs ingestion, conflict detection, health checks, traceability audit, and
 * derived analytical notices on the raw catalog.
 */
export function buildExplorerState(rawOfficialRecords = [], { referenceDate, submissions = [] } = {}) {
  const ingestion = ingestRecords(rawOfficialRecords, { referenceDate });
  const traceability = auditTraceability(ingestion.records);

  const locations = ingestion.records.filter((r) => r.entityType === 'location');
  const authorities = ingestion.records.filter((r) => r.entityType === 'authority');
  const services = ingestion.records.filter((r) => r.entityType === 'service');
  const projects = ingestion.records.filter((r) => r.entityType === 'project');
  const documents = ingestion.records.filter((r) => r.entityType === 'document');
  const statuses = ingestion.records.filter((r) => r.entityType === 'status');

  const locationMap = new Map(locations.map((l) => [l.id, l]));
  const authorityMap = new Map(authorities.map((a) => [a.id, a]));

  // Derived analytical notices (kept strictly in dataLayer: 'derived')
  const derivedNotices = [];
  ingestion.conflicts.forEach((conflict) => {
    derivedNotices.push(
      createDerivedNotice({
        id: `derived-${conflict.id}`,
        title: `Conflict Detected: ${conflict.conflictType.replace(/_/g, ' ')}`,
        summary: conflict.summary,
        sourceRecordIds: conflict.recordIds,
        severity: 'high',
        computedAt: referenceDate || new Date().toISOString(),
        derivationRule: 'cross_source_budget_or_status_comparison',
      })
    );
  });

  Object.entries(ingestion.healthById).forEach(([recordId, health]) => {
    if (health.status === 'stale' || health.status === 'unavailable') {
      derivedNotices.push(
        createDerivedNotice({
          id: `derived-health-${recordId}`,
          title: `${health.status === 'stale' ? 'Stale Record' : 'Source Unavailable'}: ${recordId}`,
          summary: health.reason,
          sourceRecordIds: [recordId],
          severity: health.status === 'unavailable' ? 'high' : 'warning',
          computedAt: referenceDate || new Date().toISOString(),
          derivationRule: 'source_health_freshness_check',
        })
      );
    }
  });

  // Health breakdown over official documents & projects & statuses
  const trackedHealth = Object.values(ingestion.healthById);
  const healthCounts = {
    healthy: 0,
    review_warning: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    missing_provenance: 0,
  };
  trackedHealth.forEach((h) => {
    if (Object.prototype.hasOwnProperty.call(healthCounts, h.status)) {
      healthCounts[h.status] += 1;
    }
  });

  // Budget summary strictly from official projects + conflict flags
  const totalApprovedBudgetInr = projects.reduce(
    (sum, p) => sum + (Number(p.approvedBudgetInr) || 0),
    0
  );
  const totalCommittedInr = projects.reduce(
    (sum, p) => sum + (Number(p.spentOrCommittedInr) || 0),
    0
  );
  const totalTitlesAdded = projects.reduce(
    (sum, p) => sum + (Number(p.titlesAddedCount) || 0),
    0
  );

  const fiscalYears = [
    ...new Set(
      [...projects, ...documents, ...statuses]
        .map((r) => r.fiscalYear)
        .filter(Boolean)
    ),
  ].sort()
    .reverse();

  return {
    records: ingestion.records,
    locations,
    authorities,
    services,
    projects,
    documents,
    statuses,
    locationMap,
    authorityMap,
    derivedNotices,
    submissions,
    conflicts: ingestion.conflicts,
    healthById: ingestion.healthById,
    healthCounts,
    traceability,
    fiscalYears,
    budgetSummary: {
      totalApprovedBudgetInr,
      totalCommittedInr,
      totalTitlesAdded,
      conflictCount: ingestion.conflicts.length,
    },
    ingestionSummary: ingestion.summary,
  };
}

/**
 * Filters records across official, derived, and (when requested) public submission layers.
 */
export function filterExplorerItems(explorerState, filters = DEFAULT_FILTERS) {
  const f = { ...DEFAULT_FILTERS, ...filters };
  const q = f.query.trim().toLowerCase();

  const pool = [];

  if (f.dataLayer === 'all' || f.dataLayer === 'official') {
    explorerState.records.forEach((rec) => {
      const health = explorerState.healthById[rec.id] || { status: 'missing_provenance', reason: '' };
      const loc = explorerState.locationMap.get(rec.locationId);
      const auth = explorerState.authorityMap.get(rec.authorityId);
      pool.push({
        id: rec.id,
        entityType: rec.entityType,
        dataLayer: rec.dataLayer,
        title: rec.title || rec.name || rec.statementSummary || rec.id,
        summary: rec.summary || rec.statementSummary || rec.slaDescription || rec.jurisdiction || '',
        category: rec.category || rec.disclosureCategory || rec.entityType,
        locationId: rec.locationId || '',
        locationName: loc?.name || rec.district || 'Cross-District',
        authorityName: auth?.name || rec.parentMinistry || '',
        fiscalYear: rec.fiscalYear || '',
        healthStatus: health.status,
        healthReason: health.reason,
        documentVersion: rec.provenance?.documentVersion || rec.schemaVersion || '',
        publishedAt: rec.provenance?.publishedAt || '',
        retrievedAt: rec.provenance?.retrievedAt || '',
        reviewedAt: rec.provenance?.reviewedAt || '',
        sourceUrl: rec.provenance?.sourceUrl || rec.officialPortalUrl || '',
        sourceName: rec.provenance?.sourceName || '',
        record: rec,
      });
    });
  }

  if (f.dataLayer === 'all' || f.dataLayer === 'derived') {
    explorerState.derivedNotices.forEach((notice) => {
      pool.push({
        id: notice.id,
        entityType: 'derived_notice',
        dataLayer: 'derived',
        title: notice.title,
        summary: notice.summary,
        category: notice.derivationRule || 'derived_analysis',
        locationId: '',
        locationName: 'Derived Layer',
        authorityName: 'Automated Verification Rule',
        fiscalYear: '',
        healthStatus: notice.severity === 'high' ? 'conflicting' : 'review_warning',
        healthReason: 'Computed analytical notice; not an official decision.',
        documentVersion: notice.schemaVersion,
        publishedAt: notice.computedAt,
        retrievedAt: notice.computedAt,
        reviewedAt: notice.computedAt,
        sourceUrl: '',
        sourceName: `Sources: ${notice.sourceRecordIds.join(', ')}`,
        record: notice,
      });
    });
  }

  if (f.dataLayer === 'all' || f.dataLayer === 'public_submission') {
    (explorerState.submissions || []).forEach((sub) => {
      pool.push({
        id: sub.id,
        entityType: 'public_submission',
        dataLayer: 'public_submission',
        title: `Submission: ${sub.correctionType.replace(/_/g, ' ')} (${sub.targetRecordId})`,
        summary: sub.description,
        category: sub.correctionType,
        locationId: '',
        locationName: 'Public Queue',
        authorityName: 'Unverified Citizen Input',
        fiscalYear: '',
        healthStatus: sub.verifiedFinding ? 'healthy' : 'review_warning',
        healthReason: sub.verifiedFinding
          ? 'Verified for editorial draft overlay; still not an official government decision.'
          : 'Unverified public submission awaiting editorial review.',
        documentVersion: sub.status,
        publishedAt: sub.submittedAt,
        retrievedAt: sub.updatedAt,
        reviewedAt: sub.updatedAt,
        sourceUrl: sub.referenceUrl || '',
        sourceName: 'Public Correction Queue (Local Preview)',
        record: sub,
      });
    });
  }

  return pool.filter((item) => {
    if (f.entityType !== 'all' && item.entityType !== f.entityType) return false;
    if (f.locationId !== 'all' && item.locationId !== f.locationId) return false;
    if (f.category !== 'all' && item.category !== f.category) return false;
    if (f.fiscalYear !== 'all' && item.fiscalYear !== f.fiscalYear) return false;
    if (f.healthStatus !== 'all' && item.healthStatus !== f.healthStatus) return false;
    if (q) {
      const haystack = [
        item.id,
        item.title,
        item.summary,
        item.locationName,
        item.authorityName,
        item.sourceName,
        item.category,
        item.fiscalYear,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Builds a reverse-chronological timeline linking policies, acquisition notices,
 * budgets, catalogue updates, and (optionally) public submissions.
 */
export function buildTimelineEvents(explorerState, { locationId = 'all', includeSubmissions = true } = {}) {
  const events = [];

  explorerState.documents.forEach((doc) => {
    if (locationId !== 'all' && doc.locationId !== locationId) return;
    const health = explorerState.healthById[doc.id] || { status: 'missing_provenance' };
    const loc = explorerState.locationMap.get(doc.locationId);
    events.push({
      id: `tl-${doc.id}`,
      date: doc.provenance?.publishedAt || '',
      dataLayer: 'official',
      eventType: doc.category,
      title: doc.title,
      locationName: loc?.name || doc.locationId,
      fiscalYear: doc.fiscalYear,
      documentVersion: doc.provenance?.documentVersion || '',
      sourceUrl: doc.provenance?.sourceUrl || '',
      sourceName: doc.provenance?.sourceName || '',
      healthStatus: health.status,
      summary: doc.summary,
    });
  });

  if (includeSubmissions) {
    (explorerState.submissions || []).forEach((sub) => {
      events.push({
        id: `tl-${sub.id}`,
        date: sub.submittedAt || '',
        dataLayer: 'public_submission',
        eventType: 'public_submission',
        title: `Public Submission (${sub.correctionType.replace(/_/g, ' ')})`,
        locationName: `Target: ${sub.targetRecordId}`,
        fiscalYear: '',
        documentVersion: sub.status,
        sourceUrl: sub.referenceUrl || '',
        sourceName: 'Public Correction Queue (Not an official decision)',
        healthStatus: sub.verifiedFinding ? 'healthy' : 'review_warning',
        summary: sub.description,
      });
    });
  }

  return events.sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
}

/**
 * Formats an INR currency value for accessible UI display.
 */
export function formatInr(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 'Unavailable';
  return `₹${num.toLocaleString('en-IN')}`;
}

/**
 * Formats an ISO timestamp to YYYY-MM-DD (or "Unavailable").
 */
export function formatShortDate(iso) {
  if (!iso || typeof iso !== 'string') return 'Unavailable';
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return 'Unavailable';
  return iso.slice(0, 10);
}

/**
 * Builds a formula-injection-safe CSV string of visible official/filtered rows.
 */
export function buildCsvExport(items = []) {
  const headers = [
    'ID',
    'Data Layer',
    'Entity Type',
    'Title',
    'Category',
    'District / Library',
    'Fiscal Year',
    'Version',
    'Health Status',
    'Published Date',
    'Retrieved Date',
    'Reviewed Date',
    'Source Name',
    'Source URL',
  ];
  const rows = items.map((item) =>
    [
      item.id,
      item.dataLayer,
      item.entityType,
      item.title,
      item.category,
      item.locationName,
      item.fiscalYear,
      item.documentVersion,
      item.healthStatus,
      formatShortDate(item.publishedAt),
      formatShortDate(item.retrievedAt),
      formatShortDate(item.reviewedAt),
      item.sourceName,
      item.sourceUrl,
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Generates plain-text Markdown citation references for export.
 * Excludes unverified public submissions and strips any forbidden keys.
 */
export function buildCitationMarkdown(items = []) {
  const officialOnly = items
    .filter((i) => i && i.dataLayer === 'official')
    .map((i) => stripForbiddenKeys(i));

  if (officialOnly.length === 0) {
    return '# Public District Library Disclosure References\n\n_No official records matched the current filter._\n';
  }

  const lines = [
    '# Public District Library Disclosure References',
    '',
    '> Reference export only. Not official accreditation, compliance certification, legal advice, or a government transaction. Zero personal reading history collected.',
    '',
  ];

  officialOnly.forEach((item, idx) => {
    lines.push(
      `${idx + 1}. **${item.title}** (\`${item.id}\`, v${item.documentVersion || '1.0.0'}) — ${item.sourceName || 'Official Source'}. Published: ${formatShortDate(item.publishedAt)}; Retrieved: ${formatShortDate(item.retrievedAt)}; Reviewed: ${formatShortDate(item.reviewedAt)}; Health: \`${item.healthStatus}\`. ${item.sourceUrl ? `URL: ${item.sourceUrl}` : ''}`.trim()
    );
  });

  return `${lines.join('\n')}\n`;
}
