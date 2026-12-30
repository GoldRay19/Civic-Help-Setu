/**
 * Pure domain logic for jurisdiction isolation, freshness promotion,
 * searchable/faceted indexing, pagination, coverage summaries,
 * notice version comparison, citizen brief generation, and safe exports (#5797).
 */

import {
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  evaluateFreshness,
} from './schema.js';
import {
  redactSensitiveText,
  sanitizeCsvCell,
  stripForbiddenKeys,
} from './privacy.js';

const STATUS_PRIORITY = Object.freeze({
  conflicting: 0,
  stale: 1,
  unavailable: 2,
  unverified: 3,
  partial: 4,
  verified: 5,
});

const FIELD_LABELS = Object.freeze({
  growthMonitoringSchedule: 'Growth monitoring schedule',
  referralFacility: 'Designated PHC/NRC referral unit',
  lastVerifiedAt: 'Last-verified date',
  officeHours: 'Responsible office hours',
  contactPhone: 'Responsible office desk phone',
  'coverageMetrics.sanctionedCentresInCluster': 'Sanctioned centres count',
  'coverageMetrics.centresWithPostedSchedule': 'Centres with posted schedule count',
  'coverageMetrics.linkedReferralUnits': 'Linked referral units count',
});

export function getMissingFieldLabel(fieldKey) {
  return FIELD_LABELS[fieldKey] || fieldKey;
}

/**
 * Enriches a centre record with freshness evaluation and effective status.
 * Automatically promotes a `verified` record older than staleAfterDays to `stale`
 * without hiding its original published status.
 */
export function enrichRecordWithFreshness(
  record,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = STALE_AFTER_DAYS,
) {
  const freshness = evaluateFreshness(record.lastVerifiedAt, referenceDate, staleAfterDays);
  let effectiveStatus = record.status;
  if (effectiveStatus === 'verified' && (!record.lastVerifiedAt || freshness.isStale)) {
    effectiveStatus = 'stale';
  }
  const incompleteFields = Array.isArray(record.incompleteFields) ? record.incompleteFields : [];
  const hasNullMetrics =
    record.coverageMetrics &&
    Object.values(record.coverageMetrics).some((value) => value === null || value === undefined);

  return {
    ...record,
    publishedStatus: record.status,
    effectiveStatus,
    freshness,
    isIncomplete: incompleteFields.length > 0 || Boolean(hasNullMetrics) || !record.lastVerifiedAt,
    missingFieldLabels: incompleteFields.map(getMissingFieldLabel),
    // Compatible shape for reusing src/components/common/StaleDataNotice.jsx
    verification: {
      status: effectiveStatus === 'verified' ? 'verified' : 'stale',
      lastVerifiedAt: record.lastVerifiedAt,
    },
  };
}

export function buildJurisdictionHierarchy(jurisdictions) {
  const stateMap = new Map();
  const districtMap = new Map();

  for (const jur of jurisdictions) {
    if (!stateMap.has(jur.stateCode)) {
      stateMap.set(jur.stateCode, { code: jur.stateCode, name: jur.stateName });
    }
    if (!districtMap.has(jur.districtId)) {
      districtMap.set(jur.districtId, {
        id: jur.districtId,
        name: jur.districtName,
        stateCode: jur.stateCode,
      });
    }
  }

  return {
    states: Array.from(stateMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    districts: Array.from(districtMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    localBodies: [...jurisdictions].sort((a, b) => a.localBodyName.localeCompare(b.localBodyName)),
  };
}

/**
 * Strict jurisdiction boundary filtering.
 * Records from different authorities are NEVER silently mixed when a district
 * or local-body authority is selected.
 */
export function filterByJurisdictionBoundary({
  records,
  stateCode = 'all',
  districtId = 'all',
  localBodyId = 'all',
}) {
  const safeRecords = Array.isArray(records) ? records : [];
  const matchedRecords = safeRecords.filter((rec) => {
    if (stateCode !== 'all' && rec.stateCode !== stateCode) return false;
    if (districtId !== 'all' && rec.districtId !== districtId) return false;
    if (localBodyId !== 'all' && rec.localBodyId !== localBodyId) return false;
    return true;
  });

  const authorityIds = Array.from(new Set(matchedRecords.map((r) => r.authorityId)));
  const excludedOtherAuthorityCount = safeRecords.length - matchedRecords.length;

  return {
    matchedRecords,
    authorityIds,
    excludedOtherAuthorityCount,
    isSingleAuthorityBoundary: authorityIds.length <= 1,
    hasMultipleAuthoritiesInView: authorityIds.length > 1,
  };
}

export function searchAndFacetRecords({
  records,
  query = '',
  capability = 'all',
  status = 'all',
  dataKind = 'all',
  completeness = 'all',
  sortBy = 'status_priority',
  page = 1,
  pageSize = 5,
}) {
  const normalizedQuery = redactSensitiveText(String(query || ''), {
    max: 120,
    multiline: false,
  })
    .text.toLowerCase();

  const filtered = (Array.isArray(records) ? records : []).filter((rec) => {
    const recStatus = rec.effectiveStatus || rec.status;
    if (status !== 'all' && recStatus !== status) return false;
    if (dataKind !== 'all' && rec.dataKind !== dataKind) return false;
    if (capability !== 'all' && !(rec.capabilities || []).includes(capability)) return false;
    if (completeness === 'complete' && rec.isIncomplete) return false;
    if (completeness === 'incomplete' && !rec.isIncomplete) return false;

    if (normalizedQuery) {
      const haystack = [
        rec.name,
        rec.code,
        rec.areaLabel,
        rec.growthMonitoringSchedule || '',
        rec.referralFacility || '',
        rec.notes || '',
        rec.authorityId,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const statusA = a.effectiveStatus || a.status;
    const statusB = b.effectiveStatus || b.status;

    switch (sortBy) {
      case 'name_asc':
        return a.name.localeCompare(b.name);
      case 'verified_desc': {
        if (!a.lastVerifiedAt && !b.lastVerifiedAt) return a.name.localeCompare(b.name);
        if (!a.lastVerifiedAt) return 1;
        if (!b.lastVerifiedAt) return -1;
        return b.lastVerifiedAt.localeCompare(a.lastVerifiedAt);
      }
      case 'verified_asc': {
        if (!a.lastVerifiedAt && !b.lastVerifiedAt) return a.name.localeCompare(b.name);
        if (!a.lastVerifiedAt) return 1;
        if (!b.lastVerifiedAt) return -1;
        return a.lastVerifiedAt.localeCompare(b.lastVerifiedAt);
      }
      case 'completeness_desc': {
        const lenA = (a.incompleteFields || []).length;
        const lenB = (b.incompleteFields || []).length;
        if (lenA !== lenB) return lenA - lenB;
        return a.name.localeCompare(b.name);
      }
      case 'status_priority':
      default: {
        const pA = STATUS_PRIORITY[statusA] ?? 99;
        const pB = STATUS_PRIORITY[statusB] ?? 99;
        if (pA !== pB) return pA - pB;
        return a.name.localeCompare(b.name);
      }
    }
  });

  const safePageSize = Math.max(1, Math.min(25, Number(pageSize) || 5));
  const totalItems = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const startIndex = (currentPage - 1) * safePageSize;
  const items = sorted.slice(startIndex, startIndex + safePageSize);

  return {
    items,
    totalItems,
    totalPages,
    currentPage,
    pageSize: safePageSize,
    startIndex,
    endIndex: Math.min(totalItems, startIndex + items.length),
  };
}

/**
 * Computes honest aggregate summary statistics.
 * Never treats `null` (unavailable) metrics as zero.
 */
export function computeCoverageSummary(records) {
  const list = Array.isArray(records) ? records : [];
  const statusCounts = {
    verified: 0,
    partial: 0,
    stale: 0,
    conflicting: 0,
    unverified: 0,
    unavailable: 0,
  };

  let completeCount = 0;
  let incompleteCount = 0;
  let sanctionedTotal = 0;
  let sanctionedReportedCount = 0;
  let postedScheduleTotal = 0;
  let postedScheduleReportedCount = 0;
  let referralLinkedTotal = 0;
  let referralReportedCount = 0;

  for (const rec of list) {
    const st = rec.effectiveStatus || rec.status;
    if (st in statusCounts) statusCounts[st] += 1;

    if (rec.isIncomplete) incompleteCount += 1;
    else completeCount += 1;

    const metrics = rec.coverageMetrics || {};
    if (typeof metrics.sanctionedCentresInCluster === 'number') {
      sanctionedTotal += metrics.sanctionedCentresInCluster;
      sanctionedReportedCount += 1;
    }
    if (typeof metrics.centresWithPostedSchedule === 'number') {
      postedScheduleTotal += metrics.centresWithPostedSchedule;
      postedScheduleReportedCount += 1;
    }
    if (typeof metrics.linkedReferralUnits === 'number') {
      referralLinkedTotal += metrics.linkedReferralUnits;
      referralReportedCount += 1;
    }
  }

  return {
    totalRecords: list.length,
    statusCounts,
    completeCount,
    incompleteCount,
    reportedMetrics: {
      sanctionedTotal: sanctionedReportedCount > 0 ? sanctionedTotal : null,
      sanctionedMissingCount: list.length - sanctionedReportedCount,
      postedScheduleTotal: postedScheduleReportedCount > 0 ? postedScheduleTotal : null,
      postedScheduleMissingCount: list.length - postedScheduleReportedCount,
      referralLinkedTotal: referralReportedCount > 0 ? referralLinkedTotal : null,
      referralMissingCount: list.length - referralReportedCount,
    },
  };
}

/**
 * Field-by-field version comparison between two source documents.
 */
export function compareNoticeVersions(docA, docB) {
  if (!docA || !docB) return [];
  const fields = [
    { key: 'version', label: 'Version', get: (d) => d.version },
    { key: 'documentCode', label: 'Document code', get: (d) => d.documentCode },
    { key: 'publicationDate', label: 'Publication date', get: (d) => d.publicationDate },
    { key: 'lastVerifiedAt', label: 'Last verified', get: (d) => d.lastVerifiedAt },
    { key: 'status', label: 'Notice status', get: (d) => d.status },
    {
      key: 'growthMonitoringCadence',
      label: 'Growth-monitoring cadence',
      get: (d) => d.structuredFields?.growthMonitoringCadence || null,
    },
    {
      key: 'referralThresholdNote',
      label: 'Referral note',
      get: (d) => d.structuredFields?.referralThresholdNote || null,
    },
    {
      key: 'contactChannel',
      label: 'Contact channel',
      get: (d) => d.structuredFields?.contactChannel || null,
    },
    {
      key: 'publicTransparencyRule',
      label: 'Disclosure status',
      get: (d) => d.structuredFields?.publicTransparencyRule || null,
    },
    { key: 'summary', label: 'Change summary', get: (d) => d.changeSummary },
  ];

  return fields.map((field) => {
    const valueA = field.get(docA);
    const valueB = field.get(docB);
    return {
      key: field.key,
      label: field.label,
      valueA: valueA ?? null,
      valueB: valueB ?? null,
      changed: String(valueA ?? '') !== String(valueB ?? ''),
    };
  });
}

export function buildFollowUpBrief({
  draft,
  jurisdiction,
  centre,
  office,
  sources,
  checklistItems,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeNotes = redactSensitiveText(draft?.notes || '', { max: 400, multiline: true }).text;
  const checkedSet = new Set(Array.isArray(draft?.checkedChecklistIds) ? draft.checkedChecklistIds : []);
  const linkedSources = (sources || []).filter((s) =>
    centre ? (centre.sourceIds || []).includes(s.id) : s.dataKind === 'official_reference',
  );

  return stripForbiddenKeys({
    generatedAt: `${referenceDate}T00:00:00Z`,
    notice:
      'Local citizen preparation brief only. Civic Help Setu does not submit this brief to any government authority, verify individual child records, or provide medical diagnosis.',
    jurisdiction: jurisdiction
      ? {
          stateName: jurisdiction.stateName,
          districtName: jurisdiction.districtName,
          localBodyName: jurisdiction.localBodyName,
          authorityName: jurisdiction.authorityName,
        }
      : {
          stateName: draft?.stateCode || 'Unselected',
          districtName: draft?.districtId || 'Unselected',
          localBodyName: draft?.localBodyId || 'Unselected',
          authorityName: 'Confirm authority locally',
        },
    purpose: draft?.purpose || 'coverage_check',
    urgentRedFlagNoted: Boolean(draft?.urgentRedFlag),
    centre: centre
      ? {
          code: centre.code,
          name: centre.name,
          status: centre.effectiveStatus || centre.status,
          dataKind: centre.dataKind,
          growthMonitoringSchedule: centre.growthMonitoringSchedule || 'Unavailable in public source',
          referralFacility: centre.referralFacility || 'Unavailable in public source',
          lastVerifiedAt: centre.lastVerifiedAt || 'Unavailable in public source',
        }
      : {
          code: 'UNLISTED',
          name: 'Centre not listed / awaiting official verification',
          status: 'unverified',
          dataKind: 'illustrative_demo',
          growthMonitoringSchedule: 'Unavailable in public source',
          referralFacility: 'Confirm with assigned CDPO / CMO office',
          lastVerifiedAt: 'Unavailable in public source',
        },
    responsibleOffice: office
      ? {
          roleTitle: office.roleTitle,
          name: office.name,
          officeHours: office.officeHours || 'Unavailable in public source',
          officialPortalUrl: office.officialPortalUrl || 'Unavailable in public source',
        }
      : null,
    checklistCompleted: (checklistItems || [])
      .filter((item) => checkedSet.has(item.id))
      .map((item) => item.label),
    checklistPending: (checklistItems || [])
      .filter((item) => !checkedSet.has(item.id))
      .map((item) => item.label),
    notesRedacted: safeNotes,
    sources: linkedSources.map((src) => ({
      documentCode: src.documentCode,
      title: src.title,
      version: src.version,
      status: src.status,
      lastVerifiedAt: src.lastVerifiedAt,
      sourceUrl: src.sourceUrl,
      dataKind: src.dataKind,
    })),
  });
}

export function buildSanitizedCsvExport(records, officeMap = new Map(), jurisdictionMap = new Map()) {
  const headers = [
    'code',
    'name',
    'state',
    'district',
    'localBody',
    'authorityName',
    'effectiveStatus',
    'dataKind',
    'growthMonitoringSchedule',
    'referralFacility',
    'sanctionedCentresInCluster',
    'centresWithPostedSchedule',
    'linkedReferralUnits',
    'lastVerifiedAt',
    'incompleteFields',
    'responsibleOffice',
  ];
  const rows = [headers.join(',')];

  for (const rec of Array.isArray(records) ? records : []) {
    const jur = jurisdictionMap.get(rec.jurisdictionId);
    const off = officeMap.get(rec.officeId);
    const cells = [
      rec.code,
      rec.name,
      jur?.stateName || rec.stateCode,
      jur?.districtName || rec.districtId,
      jur?.localBodyName || rec.localBodyId,
      jur?.authorityName || rec.authorityId,
      rec.effectiveStatus || rec.status,
      rec.dataKind,
      rec.growthMonitoringSchedule ?? 'Unavailable in public source',
      rec.referralFacility ?? 'Unavailable in public source',
      rec.coverageMetrics?.sanctionedCentresInCluster ?? 'Unavailable',
      rec.coverageMetrics?.centresWithPostedSchedule ?? 'Unavailable',
      rec.coverageMetrics?.linkedReferralUnits ?? 'Unavailable',
      rec.lastVerifiedAt ?? 'Unavailable',
      (rec.incompleteFields || []).join('; '),
      off?.roleTitle ?? 'Unavailable',
    ];
    rows.push(cells.map(sanitizeCsvCell).join(','));
  }
  return rows.join('\n');
}

export function buildSanitizedJsonExport(payload) {
  const clean = stripForbiddenKeys(payload);
  return JSON.stringify(clean, null, 2);
}
