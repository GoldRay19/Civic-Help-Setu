/**
 * @file quarryEngine.js
 * @description Pure domain logic for parsing, indexing, filtering, validating,
 * detecting missing monitoring periods, evaluating staleness/amendments, applying
 * jurisdiction profiles, and formatting printable summaries & citations (#6224).
 */

import {
  JURISDICTION_PROFILES,
  REHABILITATION_GLOSSARY,
  SNAPSHOT_METADATA,
} from './catalog.js';
import {
  sanitizeExportCell,
  stripOperationalAndPersonalFields,
  validateOfficialUrl,
} from './privacy.js';
import {
  DEFAULT_STALE_THRESHOLD_DAYS,
  MILESTONE_CATEGORIES,
  MONITORING_DOMAINS,
  PLAN_STATUSES,
  diffCalendarDays,
  parseIsoDate,
  validateQuarryRecord,
} from './schemas.js';

export const MISSING_PERIOD_NOTICE =
  'No published monitoring report found for this period. Missing publication indicates an information gap only — do NOT conclude non-compliance or assume an inspection did not occur.';

export const PASSED_DATE_NOTICE =
  'Planned completion date has passed without a linked verified completion report. Extensions, pending uploads, or review lags may apply — do NOT infer non-compliance.';

/**
 * Resolve jurisdiction-specific configuration with safe defaults.
 */
export function getJurisdictionProfile(jurisdictionId) {
  if (jurisdictionId && JURISDICTION_PROFILES[jurisdictionId]) {
    return JURISDICTION_PROFILES[jurisdictionId];
  }
  return {
    id: jurisdictionId || 'unspecified',
    label: 'Unspecified Jurisdiction (Verify Official Source)',
    leadAuthorityRole: 'Issuing Mining / Environment Authority',
    defaultMonitoringCadence: 'quarterly',
    staleThresholdDays: DEFAULT_STALE_THRESHOLD_DAYS,
    closureFrameworkNote:
      'No jurisdiction-specific rule template is configured for this record. Verify statutory requirements directly with the issuing authority.',
    officialDirectoryUrl: null,
  };
}

/**
 * Parse a structured reporting period token into a sortable numeric index.
 * Supports:
 * - Quarterly: YYYY-Q1 .. YYYY-Q4
 * - Half-yearly: YYYY-H1 .. YYYY-H2
 * - Annual: YYYY
 */
export function parseReportingPeriod(token, cadence = 'quarterly') {
  if (typeof token !== 'string') return null;
  const trimmed = token.trim().toUpperCase();

  if (cadence === 'quarterly') {
    const match = /^(\d{4})-Q([1-4])$/.exec(trimmed);
    if (!match) return null;
    const year = Number(match[1]);
    const quarter = Number(match[2]);
    return { year, sub: quarter, cadence, index: year * 4 + (quarter - 1), label: `${year}-Q${quarter}` };
  }

  if (cadence === 'half-yearly') {
    const match = /^(\d{4})-H([1-2])$/.exec(trimmed);
    if (!match) return null;
    const year = Number(match[1]);
    const half = Number(match[2]);
    return { year, sub: half, cadence, index: year * 2 + (half - 1), label: `${year}-H${half}` };
  }

  if (cadence === 'annual') {
    const match = /^(\d{4})$/.exec(trimmed);
    if (!match) return null;
    const year = Number(match[1]);
    return { year, sub: 1, cadence, index: year, label: String(year) };
  }

  return null;
}

/**
 * Format a numeric period index back into its canonical token.
 */
function formatPeriodIndex(index, cadence) {
  if (cadence === 'quarterly') {
    const year = Math.floor(index / 4);
    const quarter = (index % 4) + 1;
    return `${year}-Q${quarter}`;
  }
  if (cadence === 'half-yearly') {
    const year = Math.floor(index / 2);
    const half = (index % 2) + 1;
    return `${year}-H${half}`;
  }
  return String(index);
}

/**
 * Expand an inclusive reporting period window into ordered period tokens.
 * Guards against inverted windows and excessive spans.
 */
export function enumerateReportingPeriods(windowStart, windowEnd, cadence = 'quarterly') {
  const start = parseReportingPeriod(windowStart, cadence);
  const end = parseReportingPeriod(windowEnd, cadence);
  if (!start || !end || end.index < start.index) {
    return [];
  }
  const span = end.index - start.index + 1;
  if (span > 120) {
    return [];
  }
  const periods = [];
  for (let i = start.index; i <= end.index; i += 1) {
    periods.push(formatPeriodIndex(i, cadence));
  }
  return periods;
}

/**
 * Evaluate monitoring report coverage across drainage, slope stability, and revegetation.
 * Flags missing periods neutrally without inferring non-compliance.
 */
export function analyzeMonitoringCoverage(monitoring, fallbackCadence = 'quarterly') {
  const cadence = monitoring?.cadence || fallbackCadence;
  const expectedPeriods = enumerateReportingPeriods(
    monitoring?.windowStart,
    monitoring?.windowEnd,
    cadence
  );
  const reports = Array.isArray(monitoring?.reports) ? monitoring.reports : [];
  const domains = Object.keys(MONITORING_DOMAINS);

  const byDomain = {};
  const missingEntries = [];

  for (const domain of domains) {
    const domainReports = reports
      .filter((r) => r.domain === domain)
      .slice()
      .sort((a, b) => String(b.reportingPeriod || '').localeCompare(String(a.reportingPeriod || '')));

    const publishedPeriodSet = new Set(
      domainReports
        .filter((r) => r.status === 'published')
        .map((r) => String(r.reportingPeriod || '').trim().toUpperCase())
    );

    const missingPeriods = expectedPeriods.filter(
      (period) => !publishedPeriodSet.has(period.toUpperCase())
    );

    for (const period of missingPeriods) {
      missingEntries.push({
        domain,
        domainLabel: MONITORING_DOMAINS[domain],
        reportingPeriod: period,
        status: 'missing_publication',
        neutralNotice: MISSING_PERIOD_NOTICE,
      });
    }

    byDomain[domain] = {
      domain,
      label: MONITORING_DOMAINS[domain],
      reports: domainReports,
      expectedCount: expectedPeriods.length,
      publishedCount: expectedPeriods.filter((p) => publishedPeriodSet.has(p.toUpperCase())).length,
      missingPeriods,
    };
  }

  return {
    cadence,
    expectedPeriods,
    byDomain,
    missingEntries,
    totalMissingCount: missingEntries.length,
    totalExpectedSlots: expectedPeriods.length * domains.length,
    totalPublishedSlots: Math.max(0, expectedPeriods.length * domains.length - missingEntries.length),
    neutralDisclaimer: missingEntries.length > 0 ? MISSING_PERIOD_NOTICE : null,
  };
}

/**
 * Evaluate freshness (stale-data status) relative to an explicit reference ISO date.
 */
export function evaluateRecordFreshness(record, referenceDateIso = '2026-12-26') {
  const profile = getJurisdictionProfile(record?.jurisdictionId);
  const thresholdDays =
    Number.isFinite(profile.staleThresholdDays) && profile.staleThresholdDays > 0
      ? profile.staleThresholdDays
      : DEFAULT_STALE_THRESHOLD_DAYS;

  const daysSinceVerified = diffCalendarDays(record?.lastVerifiedDate, referenceDateIso);
  if (daysSinceVerified === null) {
    return {
      isStale: true,
      daysSinceVerified: null,
      thresholdDays,
      status: 'unverified_date',
      reason: 'Missing or invalid last-verified date.',
    };
  }

  if (daysSinceVerified < 0) {
    return {
      isStale: false,
      daysSinceVerified,
      thresholdDays,
      status: 'future_dated_review',
      reason: 'Last-verified date is ahead of the evaluation reference date — confirm clock/source date.',
    };
  }

  const isStale = daysSinceVerified > thresholdDays;
  return {
    isStale,
    daysSinceVerified,
    thresholdDays,
    status: isStale ? 'stale' : 'current',
    reason: isStale
      ? `Last verified ${daysSinceVerified} days ago (exceeds ${thresholdDays}-day ${profile.label} threshold).`
      : `Verified ${daysSinceVerified} days ago (within ${thresholdDays}-day review threshold).`,
  };
}

/**
 * Categorize milestones while strictly separating planned completion dates from
 * verified completion reports. Flags passed planned dates neutrally.
 */
export function categorizeMilestones(milestones, referenceDateIso = '2026-12-26') {
  const list = Array.isArray(milestones) ? milestones : [];
  const refDate = parseIsoDate(referenceDateIso);

  let verifiedCount = 0;
  let plannedOnlyCount = 0;
  let passedWithoutReportCount = 0;

  const normalized = list.map((ms) => {
    const hasVerifiedReport = Boolean(
      ms.verifiedCompletionReport && ms.verifiedCompletionReport.reportDate
    );
    const plannedDate = parseIsoDate(ms.plannedCompletionDate);
    const plannedDatePassed =
      !hasVerifiedReport &&
      plannedDate !== null &&
      refDate !== null &&
      plannedDate.getTime() < refDate.getTime();

    if (hasVerifiedReport) {
      verifiedCount += 1;
    } else {
      plannedOnlyCount += 1;
      if (plannedDatePassed) passedWithoutReportCount += 1;
    }

    return {
      ...ms,
      categoryLabel: MILESTONE_CATEGORIES[ms.category] || ms.category,
      hasVerifiedReport,
      plannedDatePassed,
      neutralStatusLabel: hasVerifiedReport
        ? 'Verified completion report published'
        : plannedDatePassed
          ? 'Planned date passed — no verified report linked yet'
          : 'Planned — awaiting verified completion report',
      neutralStatusNote: plannedDatePassed ? PASSED_DATE_NOTICE : null,
    };
  });

  const grouped = Object.entries(MILESTONE_CATEGORIES)
    .map(([category, label]) => ({
      category,
      label,
      items: normalized.filter((item) => item.category === category),
    }))
    .filter((group) => group.items.length > 0);

  return {
    items: normalized,
    grouped,
    counts: {
      total: normalized.length,
      verifiedCount,
      plannedOnlyCount,
      passedWithoutReportCount,
    },
  };
}

/**
 * Summarize closure plan documents, active vs superseded versions, and revision history.
 */
export function summarizePlanVersions(record) {
  const docs = Array.isArray(record?.documents) ? record.documents : [];
  const currentDocs = docs.filter(
    (d) =>
      d.status === 'approved_current' ||
      d.status === 'amended_current' ||
      d.status === 'extended_current'
  );
  const supersededDocs = docs.filter((d) => d.status === 'superseded');
  const unavailableDocs = docs.filter((d) => d.status === 'unavailable');
  const history = Array.isArray(record?.revisionHistory)
    ? record.revisionHistory
        .slice()
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
    : [];

  return {
    allDocuments: docs.map((d) => ({
      ...d,
      statusLabel: PLAN_STATUSES[d.status] || d.status || 'Unknown',
      safeUrl: validateOfficialUrl(d.url),
    })),
    currentDocs,
    supersededDocs,
    unavailableDocs,
    hasAmendments:
      history.length > 0 ||
      supersededDocs.length > 0 ||
      docs.some((d) => d.status === 'amended_current' || d.status === 'extended_current'),
    hasExtensions: history.some((h) => h.changeType === 'extension') || docs.some((d) => d.status === 'extended_current'),
    revisionHistory: history,
  };
}

/**
 * Validate, sanitize (strip sensitive operational/PII fields), and enrich raw quarry records.
 */
export function preparePublicRecords(rawRecords, options = {}) {
  const referenceDateIso = options.referenceDateIso || '2026-12-26';
  const records = Array.isArray(rawRecords) ? rawRecords : [];

  return records.map((raw) => {
    const validation = validateQuarryRecord(raw);
    const sanitized = stripOperationalAndPersonalFields(raw);
    const jurisdiction = getJurisdictionProfile(sanitized.jurisdictionId);
    const freshness = evaluateRecordFreshness(sanitized, referenceDateIso);
    const monitoringCoverage = analyzeMonitoringCoverage(
      sanitized.monitoring,
      jurisdiction.defaultMonitoringCadence
    );
    const milestoneSummary = categorizeMilestones(sanitized.milestones, referenceDateIso);
    const planSummary = summarizePlanVersions(sanitized);

    const statusFlags = [];
    if (sanitized.sourceStatus === 'unavailable') statusFlags.push('unavailable_source');
    if (freshness.isStale) statusFlags.push('stale_data');
    if (sanitized.hasConflictingDates) statusFlags.push('conflicting_dates');
    if (planSummary.hasAmendments) statusFlags.push('amended_or_superseded');
    if (monitoringCoverage.totalMissingCount > 0) statusFlags.push('missing_monitoring_period');

    return {
      ...sanitized,
      officialSourceUrl: validateOfficialUrl(sanitized.officialSourceUrl),
      jurisdictionProfile: jurisdiction,
      validation,
      freshness,
      monitoringCoverage,
      milestoneSummary,
      planSummary,
      statusFlags,
      agencyCount: Array.isArray(sanitized.responsibleAgencies)
        ? sanitized.responsibleAgencies.length
        : 0,
      isPhasedClosure:
        sanitized.closurePhase === 'phased_closure' ||
        (Array.isArray(sanitized.phases) && sanitized.phases.length > 1),
    };
  });
}

/**
 * Build lookup indexes by authority, district, permit reference, and mineral category.
 */
export function buildQuarryIndex(records) {
  const byAuthority = new Map();
  const byDistrict = new Map();
  const byPermitRef = new Map();
  const byMineral = new Map();

  for (const record of records) {
    if (record.permitRef) {
      byPermitRef.set(record.permitRef.toUpperCase(), record);
    }

    if (!byAuthority.has(record.authority)) byAuthority.set(record.authority, []);
    byAuthority.get(record.authority).push(record);

    if (!byDistrict.has(record.district)) byDistrict.set(record.district, []);
    byDistrict.get(record.district).push(record);

    if (!byMineral.has(record.mineralCategory)) byMineral.set(record.mineralCategory, []);
    byMineral.get(record.mineralCategory).push(record);
  }

  return {
    byAuthority,
    byDistrict,
    byPermitRef,
    byMineral,
    authorities: Array.from(byAuthority.keys()).sort((a, b) => a.localeCompare(b)),
    districts: Array.from(byDistrict.keys()).sort((a, b) => a.localeCompare(b)),
    minerals: Array.from(byMineral.keys()).sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Filter and sort prepared quarry records according to user controls.
 */
export function filterQuarryRecords(records, filters = {}) {
  const {
    query = '',
    district = 'all',
    mineralCategory = 'all',
    authority = 'all',
    closurePhase = 'all',
    attentionFilter = 'all',
    sortBy = 'lastVerifiedDesc',
  } = filters;

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = records.filter((record) => {
    if (district !== 'all' && record.district !== district) return false;
    if (mineralCategory !== 'all' && record.mineralCategory !== mineralCategory) return false;
    if (authority !== 'all' && record.authority !== authority) return false;
    if (closurePhase !== 'all' && record.closurePhase !== closurePhase) return false;

    if (attentionFilter === 'missing_monitoring' && record.monitoringCoverage.totalMissingCount === 0) {
      return false;
    }
    if (attentionFilter === 'amended' && !record.planSummary.hasAmendments) {
      return false;
    }
    if (attentionFilter === 'stale_or_conflict' && !record.freshness.isStale && !record.hasConflictingDates) {
      return false;
    }
    if (attentionFilter === 'unavailable' && record.sourceStatus !== 'unavailable') {
      return false;
    }

    if (normalizedQuery) {
      const agencyText = (record.responsibleAgencies || []).map((a) => a.agency).join(' ');
      const haystack = [
        record.siteName,
        record.permitRef,
        record.authority,
        record.district,
        record.mineralCategory,
        record.jurisdictionLabel,
        agencyText,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });

  return filtered.slice().sort((a, b) => {
    if (sortBy === 'siteNameAsc') return a.siteName.localeCompare(b.siteName);
    if (sortBy === 'permitRefAsc') return a.permitRef.localeCompare(b.permitRef);
    if (sortBy === 'missingPeriodsDesc') {
      return b.monitoringCoverage.totalMissingCount - a.monitoringCoverage.totalMissingCount;
    }
    return String(b.lastVerifiedDate || '').localeCompare(String(a.lastVerifiedDate || ''));
  });
}

/**
 * Filter glossary terms in plain language.
 */
export function filterGlossary(query = '') {
  const q = query.trim().toLowerCase();
  if (!q) return REHABILITATION_GLOSSARY;
  return REHABILITATION_GLOSSARY.filter(
    (entry) =>
      entry.term.toLowerCase().includes(q) ||
      entry.plainDefinition.toLowerCase().includes(q) ||
      entry.whyItMatters.toLowerCase().includes(q)
  );
}

/**
 * Generate a plain-text source citation for a quarry record.
 */
export function formatSourceCitation(record) {
  if (!record) return '';
  const url = record.officialSourceUrl || 'Official source URL unavailable — verify with issuing authority.';
  const lines = [
    `${record.siteName} — Permit Ref: ${record.permitRef}`,
    `Authority: ${record.authority} | District: ${record.district} | Mineral: ${record.mineralCategory}`,
    `Jurisdiction: ${record.jurisdictionLabel}`,
    `Reporting Period: ${record.reportingPeriod} | Publication Date: ${record.publicationDate} | Effective Date: ${record.effectiveDate} | Last Verified: ${record.lastVerifiedDate}`,
    `Source URL: ${url}`,
    `Data Mode: ${SNAPSHOT_METADATA.snapshotLabel}`,
    `Note: ${SNAPSHOT_METADATA.disclaimer}`,
  ];
  return lines.join('\n');
}

/**
 * Generate a privacy-safe, printable project summary text block.
 */
export function formatPrintableSummary(record) {
  if (!record) return '';
  const mCounts = record.milestoneSummary.counts;
  const mon = record.monitoringCoverage;

  const lines = [
    `=== QUARRY REHABILITATION PROJECT SUMMARY ===`,
    `Site: ${record.siteName}`,
    `Permit Reference: ${record.permitRef}`,
    `Authority: ${record.authority}`,
    `Jurisdiction: ${record.jurisdictionLabel}`,
    `District: ${record.district} | Mineral Category: ${record.mineralCategory}`,
    `Reporting Period: ${record.reportingPeriod}`,
    `Publication Date: ${record.publicationDate} | Effective Date: ${record.effectiveDate} | Last Verified: ${record.lastVerifiedDate}`,
    `Data Freshness: ${record.freshness.reason}`,
    record.hasConflictingDates ? `CONFLICT FLAG: ${record.conflictSummary}` : null,
    record.sourceStatus === 'unavailable' ? `SOURCE UNAVAILABLE: ${record.sourceUnavailableReason}` : null,
    '',
    `--- Milestones (Planned vs Verified Completion Reports) ---`,
    `Total: ${mCounts.total} | Verified Report Published: ${mCounts.verifiedCount} | Awaiting Report: ${mCounts.plannedOnlyCount}`,
    ...record.milestoneSummary.items.map(
      (ms) =>
        `• [${ms.categoryLabel}] ${ms.title} | Planned: ${ms.plannedCompletionDate || 'Not listed'} | Verified Report: ${
          ms.hasVerifiedReport
            ? `${ms.verifiedCompletionReport.reportRef} (${ms.verifiedCompletionReport.reportDate})`
            : 'None published'
        }`
    ),
    '',
    `--- Post-Closure Monitoring (${mon.cadence}) ---`,
    `Published Slots: ${mon.totalPublishedSlots}/${mon.totalExpectedSlots} | Missing Periods: ${mon.totalMissingCount}`,
    mon.totalMissingCount > 0 ? `Notice: ${MISSING_PERIOD_NOTICE}` : null,
    '',
    `--- Responsible Agencies ---`,
    ...(record.responsibleAgencies || []).map((a) => `• ${a.agency}: ${a.role}`),
    '',
    `--- Operational Safety Note ---`,
    `Operationally sensitive site access details and personal contact identifiers are intentionally excluded from this summary.`,
    '',
    `--- Source Citation ---`,
    formatSourceCitation(record),
  ];

  return lines.filter((line) => line !== null).join('\n');
}

/**
 * Format safe CSV row string for records with formula neutralization and PII redaction.
 */
export function exportRecordsToCsv(records) {
  const headers = [
    'Permit Reference',
    'Site Name',
    'Authority',
    'District',
    'Mineral Category',
    'Jurisdiction',
    'Closure Phase',
    'Reporting Period',
    'Publication Date',
    'Effective Date',
    'Last Verified Date',
    'Verified Milestones',
    'Planned Milestones',
    'Missing Monitoring Periods',
    'Official Source URL',
  ];

  const rows = records.map((r) =>
    [
      r.permitRef,
      r.siteName,
      r.authority,
      r.district,
      r.mineralCategory,
      r.jurisdictionLabel,
      r.closurePhase,
      r.reportingPeriod,
      r.publicationDate,
      r.effectiveDate,
      r.lastVerifiedDate,
      r.milestoneSummary.counts.verifiedCount,
      r.milestoneSummary.counts.total,
      r.monitoringCoverage.totalMissingCount,
      r.officialSourceUrl || '',
    ]
      .map((cell) => `"${sanitizeExportCell(cell).replace(/"/g, '""')}"`)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
