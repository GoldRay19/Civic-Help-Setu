/**
 * Pure domain query, comparison, editorial-queue, and provenance engine
 * for the Religious Endowment Asset Lease Notice & Beneficiary Service Explorer.
 */

import {
  DEFAULT_REFERENCE_DATE,
  DOCUMENTATION_STATUSES,
  evaluateFreshness,
  evaluateTimelineStatus,
  findMissingAttachments,
  parseIsoDateUtc,
} from './schemas.js';

/**
 * Decorate an endowment record with computed freshness, effective tender status,
 * missing attachment flags, and conflict flags for consistent rendering.
 */
export function enrichRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const freshness = evaluateFreshness(record.lastVerifiedDate, referenceDate);
  const timeline = evaluateTimelineStatus({
    tenderStatus: record.tenderStatus,
    bidDeadlineDate: record.assetManagement?.bidDeadlineDate,
    sourceAvailability: record.sourceAvailability,
    hasAmendments: Array.isArray(record.versions) && record.versions.length > 1,
    referenceDate,
  });
  const missingAttachments = findMissingAttachments(record);
  const conflicts = Array.isArray(record.conflicts) ? record.conflicts : [];

  return {
    ...record,
    computed: {
      freshness,
      timeline,
      missingAttachments,
      hasMissingAttachments: missingAttachments.length > 0,
      hasConflicts: conflicts.length > 0,
      conflictCount: conflicts.length,
      versionCount: Array.isArray(record.versions) ? record.versions.length : 0,
    },
  };
}

/**
 * Derive unique sorted filter facets (jurisdictions, authorities, districts)
 * directly from the dataset.
 */
export function deriveFacets(records) {
  const jurisdictions = new Set();
  const authorities = new Map();
  const districts = new Set();

  for (const r of Array.isArray(records) ? records : []) {
    if (r.jurisdiction) jurisdictions.add(r.jurisdiction);
    if (r.authorityCode && r.authorityName) {
      authorities.set(r.authorityCode, r.authorityName);
    }
    if (r.district) districts.add(r.district);
  }

  return {
    jurisdictions: [...jurisdictions].sort((a, b) => a.localeCompare(b)),
    authorities: [...authorities.entries()]
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    districts: [...districts].sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Filter and sort endowment records by search query, authority, district,
 * jurisdiction, effective status, and optional issue flags.
 */
export function filterRecords(records, filters = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const {
    search = '',
    jurisdiction = 'all',
    authorityCode = 'all',
    district = 'all',
    status = 'all',
    flagFilter = 'all',
    sortBy = 'deadline_asc',
  } = filters;

  const q = search.trim().toLowerCase();

  const filtered = (Array.isArray(records) ? records : [])
    .map((r) => (r.computed ? r : enrichRecord(r, referenceDate)))
    .filter((r) => {
      if (jurisdiction !== 'all' && r.jurisdiction !== jurisdiction) return false;
      if (authorityCode !== 'all' && r.authorityCode !== authorityCode) return false;
      if (district !== 'all' && r.district !== district) return false;
      if (status !== 'all' && r.computed.timeline.effectiveStatus !== status) return false;

      if (flagFilter === 'missing_attachments' && !r.computed.hasMissingAttachments) return false;
      if (flagFilter === 'stale' && !r.computed.freshness.isStale) return false;
      if (flagFilter === 'conflicts' && !r.computed.hasConflicts) return false;
      if (flagFilter === 'revised' && r.computed.versionCount < 2) return false;

      if (q) {
        const haystack = [
          r.id,
          r.title,
          r.jurisdiction,
          r.authorityName,
          r.district,
          r.assetReference,
          r.assetCategory,
          r.summaries?.en?.text,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

  return filtered.sort((a, b) => {
    if (sortBy === 'verified_desc') {
      return (parseIsoDateUtc(b.lastVerifiedDate) ?? 0) - (parseIsoDateUtc(a.lastVerifiedDate) ?? 0);
    }
    if (sortBy === 'effective_desc') {
      return (parseIsoDateUtc(b.effectiveDate) ?? 0) - (parseIsoDateUtc(a.effectiveDate) ?? 0);
    }
    if (sortBy === 'title_asc') {
      return a.title.localeCompare(b.title);
    }
    // default: deadline_asc (null deadlines sorted last)
    const da = parseIsoDateUtc(a.assetManagement?.bidDeadlineDate);
    const db = parseIsoDateUtc(b.assetManagement?.bidDeadlineDate);
    if (da === null && db === null) return a.id.localeCompare(b.id);
    if (da === null) return 1;
    if (db === null) return -1;
    return da - db;
  });
}

/**
 * Return beneficiary facilities ONLY when explicitly marked documented.
 * Prevents fabricating or assuming undocumented public amenities.
 */
export function getDocumentedBeneficiaryFacilities(record) {
  const service = record?.beneficiaryService;
  if (!service || service.documentationStatus !== DOCUMENTATION_STATUSES.DOCUMENTED) {
    return {
      documented: false,
      facilities: [],
      message:
        service?.gapNote ||
        'Public beneficiary service facilities are not documented in the disclosed source for this record.',
    };
  }
  return {
    documented: true,
    facilities: Array.isArray(service.facilities) ? service.facilities : [],
    message: service.separationNote || '',
  };
}

const COMPARED_FIELDS = [
  { key: 'status', label: 'Notice Status' },
  { key: 'tenureYears', label: 'Lease Tenure (Years)' },
  { key: 'reserveAnnualRentInr', label: 'Reserve Annual Rent (INR)' },
  { key: 'emdInr', label: 'Earnest Money Deposit (INR)' },
  { key: 'bidDeadlineDate', label: 'Bid Submission Deadline' },
  { key: 'eligibilityRule', label: 'Eligibility Condition' },
  { key: 'escalationClause', label: 'Escalation Clause' },
  { key: 'attachmentCount', label: 'Referenced Attachment Count' },
];

/**
 * Compare two versions of a notice and compute field-level diffs plus
 * effective-date change metadata.
 */
export function compareNoticeVersions(record, fromVersionId, toVersionId) {
  const versions = Array.isArray(record?.versions) ? record.versions : [];
  if (versions.length === 0) {
    return { valid: false, error: 'No version history available for comparison.', diffs: [] };
  }

  const fromVersion =
    versions.find((v) => v.version === fromVersionId) || versions[0];
  const toVersion =
    versions.find((v) => v.version === toVersionId) || versions[versions.length - 1];

  const diffs = COMPARED_FIELDS.map(({ key, label }) => {
    const before = fromVersion.fields?.[key] ?? null;
    const after = toVersion.fields?.[key] ?? null;
    const changed = before !== after;
    return {
      field: key,
      label,
      before,
      after,
      changed,
    };
  });

  const beforeEff = parseIsoDateUtc(fromVersion.effectiveDate);
  const afterEff = parseIsoDateUtc(toVersion.effectiveDate);
  const effectiveDateShiftDays =
    beforeEff !== null && afterEff !== null
      ? Math.round((afterEff - beforeEff) / 86_400_000)
      : null;

  return {
    valid: true,
    sameVersion: fromVersion.version === toVersion.version,
    fromVersion,
    toVersion,
    effectiveDateShiftDays,
    changedCount: diffs.filter((d) => d.changed).length,
    diffs,
  };
}

/**
 * Collect editorial review queue items: missing/broken attachments, stale records,
 * source conflicts, and untranslated/machine-draft summaries.
 */
export function collectEditorialReviewQueue(records, referenceDate = DEFAULT_REFERENCE_DATE) {
  const items = [];

  for (const raw of Array.isArray(records) ? records : []) {
    const record = raw.computed ? raw : enrichRecord(raw, referenceDate);

    for (const att of record.computed.missingAttachments) {
      items.push({
        key: `${record.id}:att:${att.id}`,
        recordId: record.id,
        jurisdiction: record.jurisdiction,
        authorityName: record.authorityName,
        type: 'missing_attachment',
        severity: 'high',
        label: `Attachment ${att.status.replaceAll('_', ' ')}: ${att.title}`,
        detail: att.note || 'Official attachment URL is missing or unverified.',
        lastVerifiedDate: record.lastVerifiedDate,
      });
    }

    for (const conflict of record.conflicts || []) {
      items.push({
        key: `${record.id}:conflict:${conflict.id}`,
        recordId: record.id,
        jurisdiction: record.jurisdiction,
        authorityName: record.authorityName,
        type: 'source_conflict',
        severity: 'high',
        label: `Conflicting field "${conflict.field}"`,
        detail: `${conflict.summary} ${conflict.guidance || ''}`.trim(),
        lastVerifiedDate: record.lastVerifiedDate,
      });
    }

    if (record.computed.freshness.isStale) {
      items.push({
        key: `${record.id}:stale`,
        recordId: record.id,
        jurisdiction: record.jurisdiction,
        authorityName: record.authorityName,
        type: 'stale_record',
        severity: record.computed.freshness.level === 'stale' ? 'high' : 'medium',
        label: record.computed.freshness.label,
        detail: `Last verified ${record.lastVerifiedDate}; re-check ${record.officialSourceUrl}.`,
        lastVerifiedDate: record.lastVerifiedDate,
      });
    }

    for (const [lang, summary] of Object.entries(record.summaries || {})) {
      if (summary.humanReviewStatus !== 'human_reviewed') {
        items.push({
          key: `${record.id}:summary:${lang}`,
          recordId: record.id,
          jurisdiction: record.jurisdiction,
          authorityName: record.authorityName,
          type: 'translation_review',
          severity: 'medium',
          label: `Summary (${lang.toUpperCase()}) — ${summary.humanReviewStatus.replaceAll('_', ' ')}`,
          detail: `Reviewer status: ${summary.reviewerRole || 'Pending assignment'}.`,
          lastVerifiedDate: record.lastVerifiedDate,
        });
      }
    }
  }

  return items;
}

/**
 * Flatten and optionally filter provenance log entries across all records.
 */
export function collectProvenanceLog(records, { recordId = 'all', search = '' } = {}) {
  const q = search.trim().toLowerCase();
  const rows = [];

  for (const record of Array.isArray(records) ? records : []) {
    if (recordId !== 'all' && record.id !== recordId) continue;
    for (const entry of record.provenanceLog || []) {
      rows.push({
        recordId: record.id,
        jurisdiction: record.jurisdiction,
        authorityName: record.authorityName,
        ...entry,
      });
    }
  }

  if (!q) return rows;
  return rows.filter((row) =>
    [row.recordId, row.fieldPath, row.sourceRef, row.extractionMethod, row.confidenceNote, row.jurisdiction]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q)
  );
}

/**
 * Filter glossary terms by keyword across English term, plain meaning,
 * statutory context, and regional translations.
 */
export function filterGlossaryTerms(terms, query = '') {
  const q = query.trim().toLowerCase();
  if (!q) return Array.isArray(terms) ? terms : [];
  return (Array.isArray(terms) ? terms : []).filter((item) => {
    const haystack = [
      item.term,
      item.plainMeaning,
      item.context,
      ...Object.values(item.translations || {}),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Summary KPI counts across enriched records.
 */
export function buildSummaryStats(records, referenceDate = DEFAULT_REFERENCE_DATE) {
  const enriched = (Array.isArray(records) ? records : []).map((r) =>
    r.computed ? r : enrichRecord(r, referenceDate)
  );
  return {
    totalNotices: enriched.length,
    authoritiesCount: new Set(enriched.map((r) => r.authorityCode)).size,
    amendedOrRevisedCount: enriched.filter((r) => r.computed.versionCount > 1).length,
    withdrawnCount: enriched.filter((r) => r.computed.timeline.effectiveStatus === 'withdrawn').length,
    missingAttachmentNotices: enriched.filter((r) => r.computed.hasMissingAttachments).length,
    staleOrAgingCount: enriched.filter((r) => r.computed.freshness.isStale).length,
    conflictCount: enriched.reduce((sum, r) => sum + r.computed.conflictCount, 0),
    documentedFacilitiesCount: enriched.reduce(
      (sum, r) => sum + getDocumentedBeneficiaryFacilities(r).facilities.length,
      0
    ),
  };
}
