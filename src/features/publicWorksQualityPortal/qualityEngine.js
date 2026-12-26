/**
 * @file qualityEngine.js
 * @description Deterministic parsing, validation, freshness boundary checking, protected-field
 * stripping, absent-period detection, conflict flagging, supersession/correction log assembly,
 * filtering, accessible chart summary builders, CSV/JSON export, and factual information
 * request drafting for the Public Works Quality Test Report and Defect Rectification
 * Disclosure Portal (#6228).
 */

import {
  AMENDMENT_TYPES,
  ATTACHMENT_STATUSES,
  DEFECT_STATUSES,
  ENGINEERING_DISCLAIMER,
  NEUTRALITY_NOTICE,
  PORTAL_REFERENCE_DATE,
  RECORD_ORIGINS,
  STALE_THRESHOLD_DAYS,
} from './catalog.js';
import {
  buildCsvDocument,
  redactSensitiveText,
  sanitizeExternalUrl,
  stripProtectedFields,
} from './privacy.js';

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Strictly parses YYYY-MM-DD into a UTC Date, rejecting calendar rollovers (e.g. 2026-02-30).
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE_REGEX.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/**
 * Computes exact UTC day difference (toIso - fromIso). Returns null if either date is invalid.
 */
export function daysBetween(fromIso, toIso) {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  if (!from || !to) return null;
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

/**
 * Evaluates verification freshness against referenceDate.
 * Boundary rule: ageDays <= staleThresholdDays is 'current'; ageDays > staleThresholdDays is 'stale'.
 */
export function evaluateRecordFreshness(
  lastVerifiedDate,
  referenceDate = PORTAL_REFERENCE_DATE,
  staleThresholdDays = STALE_THRESHOLD_DAYS
) {
  if (!lastVerifiedDate) {
    return {
      status: 'missing_date',
      isStale: true,
      ageDays: null,
      label: 'Missing verification date',
    };
  }
  if (!parseIsoDate(lastVerifiedDate)) {
    return {
      status: 'invalid_date',
      isStale: true,
      ageDays: null,
      label: 'Invalid verification date',
    };
  }
  const ageDays = daysBetween(lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: 'invalid_date',
      isStale: true,
      ageDays: null,
      label: 'Invalid reference date',
    };
  }
  if (ageDays < 0) {
    return {
      status: 'future_date',
      isStale: false,
      ageDays,
      label: `Future verification date (${Math.abs(ageDays)}d ahead)`,
    };
  }
  if (ageDays > staleThresholdDays) {
    return {
      status: 'stale',
      isStale: true,
      ageDays,
      label: `Stale (${ageDays}d since verification)`,
    };
  }
  return {
    status: 'current',
    isStale: false,
    ageDays,
    label: `Verified ${ageDays}d ago`,
  };
}

/**
 * Validates publicationDate, effectiveDate, sampleDate, and lastVerifiedDate ordering
 * and returns neutral warning strings without drawing legal or safety conclusions.
 */
export function validateRecordDates(record) {
  const warnings = [];
  const sampleDate = parseIsoDate(record?.sampleDate);
  const pubDate = parseIsoDate(record?.publicationDate);
  const effDate = parseIsoDate(record?.effectiveDate);
  const verDate = parseIsoDate(record?.lastVerifiedDate);

  if (record?.sampleDate && !sampleDate) {
    warnings.push('Sample date is not a valid ISO YYYY-MM-DD date.');
  }
  if (!pubDate) {
    warnings.push('Publication date is missing or invalid.');
  }
  if (!effDate) {
    warnings.push('Effective date is missing or invalid.');
  }
  if (!verDate) {
    warnings.push('Last-verified date is missing or invalid.');
  }
  if (sampleDate && pubDate && pubDate.getTime() < sampleDate.getTime()) {
    warnings.push('Publication date precedes recorded sample date — check source metadata.');
  }
  if (pubDate && effDate && effDate.getTime() < pubDate.getTime()) {
    warnings.push('Effective date precedes publication date — verify corrigendum or backdated note.');
  }
  if (pubDate && verDate && verDate.getTime() < pubDate.getTime()) {
    warnings.push(
      'Last-verified date precedes publication date — record may not have been re-verified after amendment.'
    );
  }
  return warnings;
}

/**
 * Detects expected test period windows that have zero active (non-superseded) readable
 * published reports for the matching projectId, milestoneRef, and testType.
 */
export function detectAbsentTestPeriods(expectedPeriods = [], reports = []) {
  const absent = [];
  for (const exp of expectedPeriods) {
    const matching = reports.filter(
      (r) =>
        r.projectId === exp.projectId &&
        r.milestoneRef === exp.milestoneRef &&
        r.testType === exp.testType &&
        r.periodKey === exp.periodKey &&
        !r.isSuperseded
    );

    if (matching.length === 0) {
      absent.push({
        ...exp,
        gapType: 'missing_report',
        reason: 'No published quality report found for this expected testing period.',
        matchingReportIds: [],
      });
      continue;
    }

    const readableCount = matching.filter((r) => {
      const meta = ATTACHMENT_STATUSES[r.attachmentStatus];
      return meta ? !meta.needsReview : false;
    }).length;

    if (readableCount === 0) {
      absent.push({
        ...exp,
        gapType: 'unreadable_only',
        reason:
          'Report entry exists for this period, but all linked attachments are unreadable, missing an annexure, or unopenable.',
        matchingReportIds: matching.map((r) => r.id),
      });
    }
  }
  return absent;
}

/**
 * Flags pairs of active contractor-submitted vs independent inspection reports sharing the same
 * project, milestone, test type, and period when statuses differ or numeric values diverge by >= 10%.
 * Output is strictly neutral and never declares fraud or structural unsafety.
 */
export function detectOriginConflicts(reports = []) {
  const groups = new Map();
  for (const r of reports) {
    if (r.isSuperseded) continue;
    const key = [r.projectId, r.milestoneRef, r.testType, r.periodKey].join('::');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }

  const conflicts = [];
  for (const [key, items] of groups.entries()) {
    const contractorItems = items.filter((r) => r.recordOrigin === 'contractor_submitted');
    const independentItems = items.filter((r) => r.recordOrigin === 'independent_inspection');
    if (contractorItems.length === 0 || independentItems.length === 0) continue;

    for (const c of contractorItems) {
      for (const i of independentItems) {
        const statusDiffers =
          String(c.statusAsPublished || '').toLowerCase() !==
          String(i.statusAsPublished || '').toLowerCase();

        let relativeDiffPct = null;
        if (
          typeof c.resultValue === 'number' &&
          typeof i.resultValue === 'number' &&
          Number.isFinite(c.resultValue) &&
          Number.isFinite(i.resultValue) &&
          Math.max(Math.abs(c.resultValue), Math.abs(i.resultValue)) > 0 &&
          c.resultUnit === i.resultUnit
        ) {
          const baseline = Math.max(Math.abs(c.resultValue), Math.abs(i.resultValue));
          relativeDiffPct = Number(((Math.abs(c.resultValue - i.resultValue) / baseline) * 100).toFixed(1));
        }

        const valueDiverges = relativeDiffPct !== null && relativeDiffPct >= 10;

        if (statusDiffers || valueDiverges) {
          conflicts.push({
            conflictId: `CF-${c.id}-${i.id}`,
            key,
            projectId: c.projectId,
            contractRef: c.contractRef,
            milestoneRef: c.milestoneRef,
            testType: c.testType,
            periodKey: c.periodKey,
            contractorReportId: c.id,
            independentReportId: i.id,
            contractorSummary:
              c.resultValue !== null && c.resultValue !== undefined
                ? `${c.resultValue} ${c.resultUnit}`
                : 'No readable numeric value',
            independentSummary:
              i.resultValue !== null && i.resultValue !== undefined
                ? `${i.resultValue} ${i.resultUnit}`
                : 'No readable numeric value',
            relativeDiffPct,
            statusDiffers,
            note: 'Difference detected between contractor-submitted and independent inspection records. Verify sample locations, dates, and lab methods; this indicator does not allege fraud or determine structural safety.',
          });
        }
      }
    }
  }

  return conflicts;
}

/**
 * Builds the chronological source correction & version revision log across amended/superseded reports.
 */
export function buildCorrectionLog(reports = []) {
  const byId = new Map(reports.map((r) => [r.id, r]));
  const entries = [];

  for (const r of reports) {
    if (!r.supersedesId && r.amendmentType === 'original') continue;
    const previous = r.supersedesId ? byId.get(r.supersedesId) : null;
    entries.push({
      id: `CORR-${r.id}`,
      reportGroupId: r.reportGroupId,
      projectId: r.projectId,
      contractRef: r.contractRef,
      jurisdictionId: r.jurisdictionId,
      departmentId: r.departmentId,
      testType: r.testType,
      recordOrigin: r.recordOrigin,
      amendedDate: r.publicationDate,
      amendmentType: r.amendmentType,
      amendmentLabel: AMENDMENT_TYPES[r.amendmentType]?.label || r.amendmentType,
      previousReportId: previous ? previous.id : r.supersedesId,
      previousVersion: previous ? previous.reportVersion : null,
      revisedReportId: r.id,
      revisedVersion: r.reportVersion,
      previousValueSummary:
        r.previousValueSummary ||
        (previous
          ? `${previous.resultValue ?? 'N/A'} ${previous.resultUnit || ''} (${previous.reportVersion})`
          : 'Not recorded'),
      revisedValueSummary: `${r.resultValue ?? 'N/A'} ${r.resultUnit || ''} (${r.reportVersion})`,
      reason: r.amendmentReason || 'Amendment reason not specified in published summary.',
      officialSourceUrl: r.officialSourceUrl,
      isCurrent: !r.isSuperseded,
    });
  }

  return entries.sort((a, b) => String(b.amendedDate || '').localeCompare(String(a.amendedDate || '')));
}

/**
 * Normalizes, validates, strips protected procurement/personal fields, and derives
 * review flags, conflicts, absent periods, and correction logs from a raw dataset.
 */
export function normalizePortalDataset(rawDataset, options = {}) {
  if (!rawDataset || typeof rawDataset !== 'object') {
    throw new Error('Quality portal dataset is missing or invalid.');
  }

  const referenceDate = options.referenceDate || rawDataset.referenceDate || PORTAL_REFERENCE_DATE;
  const staleThresholdDays =
    typeof options.staleThresholdDays === 'number'
      ? options.staleThresholdDays
      : typeof rawDataset.staleThresholdDays === 'number'
        ? rawDataset.staleThresholdDays
        : STALE_THRESHOLD_DAYS;

  if (!parseIsoDate(referenceDate)) {
    throw new Error(`Invalid referenceDate supplied: ${referenceDate}`);
  }

  const rawReports = Array.isArray(rawDataset.reports) ? rawDataset.reports : [];
  const rawProjects = Array.isArray(rawDataset.projects) ? rawDataset.projects : [];
  const rawDefects = Array.isArray(rawDataset.defectNotices) ? rawDataset.defectNotices : [];
  const rawExpected = Array.isArray(rawDataset.expectedTestPeriods)
    ? rawDataset.expectedTestPeriods
    : [];
  const departments = Array.isArray(rawDataset.departments) ? rawDataset.departments : [];
  const jurisdictions = Array.isArray(rawDataset.jurisdictions) ? rawDataset.jurisdictions : [];
  const glossaryTerms = Array.isArray(rawDataset.glossaryTerms) ? rawDataset.glossaryTerms : [];

  const totalRedactedFields = [];

  const normalizedJurisdictions = jurisdictions.map((jur) => {
    const { record, redactedFields } = stripProtectedFields(jur);
    totalRedactedFields.push(...redactedFields);
    return {
      ...record,
      officialSourceUrl: sanitizeExternalUrl(record.officialSourceUrl),
      freshness: evaluateRecordFreshness(record.lastVerifiedDate, referenceDate, staleThresholdDays),
    };
  });

  const jurisdictionById = new Map(normalizedJurisdictions.map((j) => [j.id, j]));
  const departmentById = new Map(departments.map((d) => [d.id, d]));

  const normalizedProjects = rawProjects.map((proj) => {
    const { record, redactedFields } = stripProtectedFields(proj);
    totalRedactedFields.push(...redactedFields);
    return {
      ...record,
      officialSourceUrl: sanitizeExternalUrl(record.officialSourceUrl),
      departmentName: departmentById.get(record.departmentId)?.name || record.departmentId,
      jurisdictionLabel:
        jurisdictionById.get(record.jurisdictionId)?.jurisdictionLabel || record.jurisdictionId,
      freshness: evaluateRecordFreshness(record.lastVerifiedDate, referenceDate, staleThresholdDays),
      phaseHistory: Array.isArray(record.phaseHistory)
        ? [...record.phaseHistory].sort((a, b) =>
            String(a.changedDate || '').localeCompare(String(b.changedDate || ''))
          )
        : [],
    };
  });

  const projectById = new Map(normalizedProjects.map((p) => [p.id, p]));

  const preliminaryReports = rawReports.map((rep) => {
    const { record, redactedFields } = stripProtectedFields(rep);
    totalRedactedFields.push(...redactedFields);
    const project = projectById.get(record.projectId);
    const attachmentMeta = ATTACHMENT_STATUSES[record.attachmentStatus] || ATTACHMENT_STATUSES.readable;
    const freshness = evaluateRecordFreshness(record.lastVerifiedDate, referenceDate, staleThresholdDays);
    const dateWarnings = validateRecordDates(record);
    const safeUrl = sanitizeExternalUrl(record.officialSourceUrl);
    const originMeta = RECORD_ORIGINS[record.recordOrigin] || {
      id: record.recordOrigin || 'unknown',
      label: 'Unspecified Origin',
      shortLabel: 'Unspecified',
    };

    return {
      ...record,
      recordOrigin: originMeta.id,
      originLabel: originMeta.label,
      originShortLabel: originMeta.shortLabel,
      officialSourceUrl: safeUrl,
      projectTitle: project?.title || record.projectId,
      projectPhase: project?.currentPhase || 'unknown',
      departmentName: departmentById.get(record.departmentId)?.name || record.departmentId,
      jurisdictionLabel:
        jurisdictionById.get(record.jurisdictionId)?.jurisdictionLabel || record.jurisdictionId,
      attachmentNeedsReview: attachmentMeta.needsReview,
      attachmentStatusLabel: attachmentMeta.label,
      freshness,
      dateWarnings,
      sourceUnavailable: record.sourceAvailability === 'unavailable',
      reviewFlags: [],
      redactedFieldCount: redactedFields.length,
    };
  });

  const conflicts = detectOriginConflicts(preliminaryReports);
  const conflictedIds = new Set();
  for (const c of conflicts) {
    conflictedIds.add(c.contractorReportId);
    conflictedIds.add(c.independentReportId);
  }

  const normalizedReports = preliminaryReports.map((r) => {
    const flags = [];
    if (r.isSuperseded) flags.push('superseded');
    else if (r.versionNumber > 1 || r.amendmentType !== 'original') flags.push('amended');
    if (r.attachmentNeedsReview) flags.push('unreadable_attachment');
    if (r.freshness.isStale) flags.push('stale');
    if (conflictedIds.has(r.id)) flags.push('origin_conflict');
    if (r.sourceUnavailable) flags.push('source_unavailable');
    if (r.dateWarnings.length > 0) flags.push('date_warning');
    return {
      ...r,
      reviewFlags: flags,
    };
  });

  const normalizedDefects = rawDefects.map((def) => {
    const { record, redactedFields } = stripProtectedFields(def);
    totalRedactedFields.push(...redactedFields);
    const project = projectById.get(record.projectId);
    return {
      ...record,
      officialSourceUrl: sanitizeExternalUrl(record.officialSourceUrl),
      projectTitle: project?.title || record.projectId,
      departmentName: departmentById.get(record.departmentId)?.name || record.departmentId,
      jurisdictionLabel:
        jurisdictionById.get(record.jurisdictionId)?.jurisdictionLabel || record.jurisdictionId,
      statusLabel: DEFECT_STATUSES[record.status]?.label || record.status,
      freshness: evaluateRecordFreshness(record.lastVerifiedDate, referenceDate, staleThresholdDays),
    };
  });

  const absentPeriods = detectAbsentTestPeriods(rawExpected, normalizedReports).map((gap) => {
    const project = projectById.get(gap.projectId);
    return {
      ...gap,
      projectTitle: project?.title || gap.projectId,
      contractRef: project?.contractRef || gap.projectId,
      departmentId: project?.departmentId || '',
      departmentName: project?.departmentName || '',
      jurisdictionId: project?.jurisdictionId || '',
      jurisdictionLabel: project?.jurisdictionLabel || '',
      officialSourceUrl: project?.officialSourceUrl || null,
    };
  });

  const correctionLog = buildCorrectionLog(normalizedReports);

  const staleCount = normalizedReports.filter((r) => r.freshness.isStale && !r.isSuperseded).length;
  const unavailableSourcesCount = normalizedProjects.filter(
    (p) => p.sourceAvailability === 'unavailable'
  ).length;
  const oldestVerifiedDate = normalizedReports
    .map((r) => r.lastVerifiedDate)
    .filter((d) => Boolean(parseIsoDate(d)))
    .sort()[0] || null;

  return {
    referenceDate,
    staleThresholdDays,
    departments,
    jurisdictions: normalizedJurisdictions,
    projects: normalizedProjects,
    reports: normalizedReports,
    defectNotices: normalizedDefects,
    absentPeriods,
    conflicts,
    correctionLog,
    glossaryTerms,
    meta: {
      totalReports: normalizedReports.length,
      activeReports: normalizedReports.filter((r) => !r.isSuperseded).length,
      supersededReports: normalizedReports.filter((r) => r.isSuperseded).length,
      staleActiveReports: staleCount,
      unavailableSourcesCount,
      absentPeriodCount: absentPeriods.length,
      unreadableAttachmentCount: normalizedReports.filter(
        (r) => !r.isSuperseded && r.attachmentNeedsReview
      ).length,
      conflictCount: conflicts.length,
      oldestVerifiedDate,
      redactedFieldsRemoved: totalRedactedFields.length,
    },
  };
}

/**
 * Filters quality reports using combined user filter criteria.
 */
export function filterReports(reports = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const includeSuperseded = Boolean(filters.includeSuperseded);

  return reports.filter((r) => {
    if (!includeSuperseded && r.isSuperseded && filters.reviewFlag !== 'superseded') {
      return false;
    }
    if (filters.departmentId && filters.departmentId !== 'all' && r.departmentId !== filters.departmentId) {
      return false;
    }
    if (filters.jurisdictionId && filters.jurisdictionId !== 'all' && r.jurisdictionId !== filters.jurisdictionId) {
      return false;
    }
    if (filters.contractRef && filters.contractRef !== 'all' && r.contractRef !== filters.contractRef) {
      return false;
    }
    if (filters.contractorCode && filters.contractorCode !== 'all' && r.contractorCode !== filters.contractorCode) {
      return false;
    }
    if (filters.projectPhase && filters.projectPhase !== 'all' && r.projectPhase !== filters.projectPhase) {
      return false;
    }
    if (filters.recordOrigin && filters.recordOrigin !== 'all' && r.recordOrigin !== filters.recordOrigin) {
      return false;
    }
    if (filters.testType && filters.testType !== 'all' && r.testType !== filters.testType) {
      return false;
    }
    if (filters.reviewFlag && filters.reviewFlag !== 'all') {
      if (!r.reviewFlags.includes(filters.reviewFlag)) {
        return false;
      }
    }
    if (query) {
      const haystack = [
        r.id,
        r.projectTitle,
        r.contractRef,
        r.contractorCode,
        r.departmentName,
        r.jurisdictionLabel,
        r.milestoneRef,
        r.testType,
        r.statusAsPublished,
        r.reportVersion,
        r.notes,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Filters defect notices using department, jurisdiction, contract, contractor, status, and search.
 */
export function filterDefectNotices(notices = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();

  return notices.filter((n) => {
    if (filters.departmentId && filters.departmentId !== 'all' && n.departmentId !== filters.departmentId) {
      return false;
    }
    if (filters.jurisdictionId && filters.jurisdictionId !== 'all' && n.jurisdictionId !== filters.jurisdictionId) {
      return false;
    }
    if (filters.contractRef && filters.contractRef !== 'all' && n.contractRef !== filters.contractRef) {
      return false;
    }
    if (filters.contractorCode && filters.contractorCode !== 'all' && n.contractorCode !== filters.contractorCode) {
      return false;
    }
    if (filters.defectStatus && filters.defectStatus !== 'all' && n.status !== filters.defectStatus) {
      return false;
    }
    if (query) {
      const haystack = [
        n.id,
        n.projectTitle,
        n.contractRef,
        n.contractorCode,
        n.departmentName,
        n.jurisdictionLabel,
        n.defectCategory,
        n.summary,
        n.rectificationResponse || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Filters projects by department, jurisdiction, contractor (current or prior), phase, and query.
 */
export function filterProjects(projects = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();

  return projects.filter((p) => {
    if (filters.departmentId && filters.departmentId !== 'all' && p.departmentId !== filters.departmentId) {
      return false;
    }
    if (filters.jurisdictionId && filters.jurisdictionId !== 'all' && p.jurisdictionId !== filters.jurisdictionId) {
      return false;
    }
    if (filters.contractRef && filters.contractRef !== 'all' && p.contractRef !== filters.contractRef) {
      return false;
    }
    if (filters.contractorCode && filters.contractorCode !== 'all') {
      const matchesCurrent = p.contractorCode === filters.contractorCode;
      const matchesPrior = Array.isArray(p.previousContractors)
        ? p.previousContractors.some((c) => c.contractorCode === filters.contractorCode)
        : false;
      if (!matchesCurrent && !matchesPrior) return false;
    }
    if (filters.projectPhase && filters.projectPhase !== 'all' && p.currentPhase !== filters.projectPhase) {
      return false;
    }
    if (query) {
      const haystack = [
        p.id,
        p.title,
        p.contractRef,
        p.contractorCode,
        p.departmentName,
        p.jurisdictionLabel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Builds jurisdiction-specific metadata and record counts.
 */
export function getJurisdictionSummary(jurisdictionId, dataset) {
  const jur = dataset.jurisdictions.find((j) => j.id === jurisdictionId);
  if (!jur) return null;
  const reports = dataset.reports.filter((r) => r.jurisdictionId === jurisdictionId && !r.isSuperseded);
  const projects = dataset.projects.filter((p) => p.jurisdictionId === jurisdictionId);
  const absent = dataset.absentPeriods.filter((a) => a.jurisdictionId === jurisdictionId);
  const defects = dataset.defectNotices.filter((d) => d.jurisdictionId === jurisdictionId);

  return {
    ...jur,
    projectCount: projects.length,
    activeReportCount: reports.length,
    contractorReportCount: reports.filter((r) => r.recordOrigin === 'contractor_submitted').length,
    independentReportCount: reports.filter((r) => r.recordOrigin === 'independent_inspection').length,
    staleReportCount: reports.filter((r) => r.freshness.isStale).length,
    absentPeriodCount: absent.length,
    defectNoticeCount: defects.length,
  };
}

/**
 * Generates accessible chart datasets and plain-language descriptions with incomplete-data caveats.
 */
export function buildChartSummaries(reports = [], defectNotices = [], absentPeriods = []) {
  const activeReports = reports.filter((r) => !r.isSuperseded);
  const contractorCount = activeReports.filter((r) => r.recordOrigin === 'contractor_submitted').length;
  const independentCount = activeReports.filter((r) => r.recordOrigin === 'independent_inspection').length;
  const unreadableCount = activeReports.filter((r) => r.attachmentNeedsReview).length;
  const staleCount = activeReports.filter((r) => r.freshness.isStale).length;
  const conflictCount = activeReports.filter((r) => r.reviewFlags.includes('origin_conflict')).length;
  const absentCount = absentPeriods.length;

  const disclosureItems = [
    { id: 'contractor', label: 'Contractor-submitted (active)', count: contractorCount, tone: 'accent' },
    { id: 'independent', label: 'Independent inspection (active)', count: independentCount, tone: 'info' },
    { id: 'unreadable', label: 'Unreadable / missing annexures', count: unreadableCount, tone: 'warn' },
    { id: 'stale', label: 'Stale verification (>90 days)', count: staleCount, tone: 'warn' },
    { id: 'conflict', label: 'Origin difference flagged', count: conflictCount, tone: 'review' },
    { id: 'absent', label: 'Absent expected test periods', count: absentCount, tone: 'review' },
  ];
  const disclosureMax = Math.max(1, ...disclosureItems.map((i) => i.count));

  const statusCounts = Object.entries(DEFECT_STATUSES).map(([id, meta]) => ({
    id,
    label: meta.label,
    count: defectNotices.filter((n) => n.status === id).length,
    tone: id === 'rectification_verified_by_authority' ? 'ok' : id === 'open_response_awaited' ? 'warn' : 'info',
  }));
  const defectMax = Math.max(1, ...statusCounts.map((i) => i.count));

  return {
    disclosureOverview: {
      title: 'Quality Disclosure & Review Flag Counts',
      description: `Shows ${contractorCount} active contractor-submitted reports, ${independentCount} active independent inspection reports, ${unreadableCount} unreadable or incomplete attachments, ${staleCount} stale records, ${conflictCount} records with contractor-vs-independent differences, and ${absentCount} absent expected test periods. Incomplete counts reflect disclosure gaps only and do not measure structural safety or allege wrongdoing.`,
      maxCount: disclosureMax,
      items: disclosureItems,
      totalActiveReports: activeReports.length,
    },
    defectOverview: {
      title: 'Published Defect Notice Status Breakdown',
      description: `Summarizes ${defectNotices.length} published defect notices grouped strictly by published authority status. Open or pending statuses mean documentation or re-inspection records are not yet published.`,
      maxCount: defectMax,
      items: statusCounts,
      totalNotices: defectNotices.length,
    },
  };
}

/**
 * Generates a neutral, factual public-information / RTI-style draft letter.
 * Automatically redacts personal/sensitive text from user notes and avoids accusing any party
 * or inventing government contacts, fees, or statutory deadlines.
 */
export function buildInformationRequestDraft({
  jurisdictionLabel = '',
  departmentName = '',
  contractRef = '',
  projectTitle = '',
  milestoneRef = '',
  issueType = 'missing_report',
  periodOrDocumentRef = '',
  additionalNotes = '',
  officialSourceUrl = '',
} = {}) {
  const { redacted: safeNotes, findings } = redactSensitiveText(additionalNotes);
  const { redacted: safePeriod } = redactSensitiveText(periodOrDocumentRef);

  const issuePrompts = {
    missing_report:
      'Copies of the published quality test reports and laboratory sampling logs for the period noted above, or written confirmation if no test was scheduled or conducted for that period.',
    unreadable_attachment:
      'A legible, text-readable copy (including any calibration sheets or annexures) of the referenced report attachment that currently appears unreadable, corrupted, or incomplete.',
    amendment_history:
      'Copies of the original report, any corrigenda or amendment notices, and the official reason recorded for revising the published test entry.',
    defect_rectification:
      'Copies of the published defect notice, contractor rectification response, and any subsequent authority re-inspection verification record linked to the referenced milestone.',
    source_unavailable:
      'Information on the current official location or alternative public disclosure copy of the referenced quality test reports while the linked portal feed is unavailable.',
  };

  const requestedItemText = issuePrompts[issueType] || issuePrompts.missing_report;

  const lines = [
    'DRAFT FACTUAL INFORMATION REQUEST (NOT SUBMITTED AUTOMATICALLY)',
    '----------------------------------------------------------------',
    'Verify the official Public Information Officer (PIO) office, applicable portal, fee rules,',
    'and submission procedure directly with the concerned authority before sending.',
    '',
    `Subject: Request for factual public works quality disclosure records — Contract ${contractRef || '[Specify Contract Ref]'}`,
    '',
    'To,',
    `The Public Information Officer / Records Cell,`,
    `${departmentName || '[Specify Department Name]'},`,
    `${jurisdictionLabel || '[Specify Jurisdiction / Division]'}.`,
    '',
    'Sir / Madam,',
    '',
    'I request certified/readable copies of the following factual public records relating to the public work identified below:',
    '',
    `- Project title: ${projectTitle || '[Specify Project Title]'}`,
    `- Contract reference: ${contractRef || '[Specify Contract Ref]'}`,
    `- Milestone reference: ${milestoneRef || '[Specify Milestone Ref, if applicable]'}`,
    `- Referenced period / document ID: ${safePeriod || '[Specify Month/Year or Report ID]'}`,
    `- Official portal root checked: ${sanitizeExternalUrl(officialSourceUrl) || '[Specify Official Portal URL]'}`,
    '',
    'Information requested:',
    `1. ${requestedItemText}`,
    '2. Publication date, effective date, and version number of each supplied document.',
    '3. Clarification on whether the record is contractor-submitted or from an independent inspection agency.',
    '',
    'Protected procurement exclusion note: This request does not seek personal contact details,',
    'confidential bid pricing breakdowns, or bank guarantee records.',
  ];

  if (safeNotes.trim()) {
    lines.push('', 'Additional factual context (sensitive patterns auto-redacted):', safeNotes.trim());
  }

  lines.push(
    '',
    'Note on neutrality: This draft seeks factual documentary records only and makes no',
    'allegation regarding contract compliance, fraud, or structural safety.',
    '',
    'Applicant details: [Fill in your details ONLY on the official submission channel — do not paste sensitive IDs here.]',
    '',
    `Disclaimer: ${ENGINEERING_DISCLAIMER}`
  );

  return {
    draftText: lines.join('\n'),
    redactionFindings: findings,
    hasRedactions: findings.length > 0,
  };
}

/**
 * Exports filtered quality reports as formula-safe RFC-4180 CSV.
 */
export function exportReportsToCsv(reports = [], metadata = {}) {
  const headers = [
    'Report ID',
    'Report Group ID',
    'Version',
    'Is Superseded',
    'Origin',
    'Jurisdiction',
    'Department',
    'Contract Reference',
    'Contractor Code',
    'Project ID',
    'Milestone Ref',
    'Test Type',
    'Sample Date',
    'Result Value',
    'Result Unit',
    'Published Reference',
    'Status As Published',
    'Attachment Status',
    'Publication Date',
    'Effective Date',
    'Last Verified Date',
    'Freshness Status',
    'Review Flags',
    'Official Source URL',
  ];

  const rows = reports.map((r) => [
    r.id,
    r.reportGroupId,
    r.reportVersion,
    r.isSuperseded ? 'Yes' : 'No',
    r.originLabel,
    r.jurisdictionLabel,
    r.departmentName,
    r.contractRef,
    r.contractorCode,
    r.projectId,
    r.milestoneRef,
    r.testType,
    r.sampleDate,
    r.resultValue ?? 'N/A',
    r.resultUnit,
    r.specifiedReferenceLabel,
    r.statusAsPublished,
    r.attachmentStatusLabel,
    r.publicationDate,
    r.effectiveDate,
    r.lastVerifiedDate,
    r.freshness?.label || '',
    Array.isArray(r.reviewFlags) ? r.reviewFlags.join('; ') : '',
    r.officialSourceUrl || '',
  ]);

  const preamble = [
    `Public Works Quality Test Report Disclosure Export (Reference Date: ${metadata.referenceDate || PORTAL_REFERENCE_DATE})`,
    ENGINEERING_DISCLAIMER,
    NEUTRALITY_NOTICE,
  ];

  return buildCsvDocument(headers, rows, preamble);
}

/**
 * Exports filtered defect notices as formula-safe RFC-4180 CSV.
 */
export function exportDefectsToCsv(notices = [], metadata = {}) {
  const headers = [
    'Notice ID',
    'Jurisdiction',
    'Department',
    'Contract Reference',
    'Contractor Code',
    'Project ID',
    'Milestone Ref',
    'Defect Category (As Published)',
    'Severity (As Published)',
    'Published Notice Date',
    'Status',
    'Response Date',
    'Verification Report Ref',
    'Effective Date',
    'Last Verified Date',
    'Official Source URL',
  ];

  const rows = notices.map((n) => [
    n.id,
    n.jurisdictionLabel,
    n.departmentName,
    n.contractRef,
    n.contractorCode,
    n.projectId,
    n.milestoneRef,
    n.defectCategory,
    n.severityAsPublished,
    n.publishedNoticeDate,
    n.statusLabel,
    n.responseDate || 'Not published',
    n.verificationReportRef || 'Not published',
    n.effectiveDate,
    n.lastVerifiedDate,
    n.officialSourceUrl || '',
  ]);

  const preamble = [
    `Public Works Defect Rectification Notice Export (Reference Date: ${metadata.referenceDate || PORTAL_REFERENCE_DATE})`,
    ENGINEERING_DISCLAIMER,
    NEUTRALITY_NOTICE,
  ];

  return buildCsvDocument(headers, rows, preamble);
}
