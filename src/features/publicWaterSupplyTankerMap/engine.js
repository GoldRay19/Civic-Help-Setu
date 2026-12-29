/**
 * @file engine.js
 * @description Pure deterministic domain engine for source freshness evaluation,
 * multi-state jurisdiction resolution, official vs citizen layer separation,
 * schematic ward accountability map aggregation, PII-safe draft creation,
 * duplicate detection, and formula-safe exports (#6444).
 */

import {
  DEPARTMENT_TRACKS_META,
  GUIDE_META,
  OFFICIAL_SOURCES,
  SERVICE_VARIATIONS_META,
  STATE_PROFILES,
} from './catalog.js';
import {
  computeReferenceFingerprint,
  maskComplaintReference,
  sanitizeCsvCell,
  scrubPersonalInfo,
  stripPrivateAndTelemetryFields,
  suppressSmallCount,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  NOTICE_CATEGORY_LABELS,
  REVIEW_DUE_DAYS,
  SCHEMA_VERSION,
  STALE_AFTER_DAYS,
  daysBetweenDates,
  extractDateOnly,
  isRealCalendarDate,
  isSafeOfficialGovUrl,
  validateCitizenDraft,
} from './schema.js';

/**
 * Evaluates source freshness and reliability with strict fail-safe priority:
 * missing_date -> unavailable -> conflicting -> unsafe URL -> stale ->
 * incomplete -> review_due_soon -> verified.
 */
export function evaluateSourceHealth(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      clickableUrl: null,
      alertRequired: true,
      reason: 'No backing official source record was found.',
    };
  }

  const safeUrl = isSafeOfficialGovUrl(source.sourceUrl) ? source.sourceUrl : null;
  const ageDays = isRealCalendarDate(source.lastVerifiedDate)
    ? daysBetweenDates(source.lastVerifiedDate, referenceDate)
    : null;

  if (!isRealCalendarDate(source.lastVerifiedDate)) {
    return {
      status: 'missing_date',
      label: 'Missing Date',
      ageDays: null,
      clickableUrl: safeUrl,
      alertRequired: true,
      reason: 'Last-verified date is absent or invalid; record cannot be treated as fresh.',
    };
  }

  if (source.dataStatus === 'unavailable' || source.sourceUrl === null) {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays,
      clickableUrl: null,
      alertRequired: true,
      reason: 'Upstream source endpoint is unavailable; clickable link is suppressed.',
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting',
      ageDays,
      clickableUrl: safeUrl,
      alertRequired: true,
      reason: 'Active official notices disagree on timing or status; displayed side-by-side pending corrigendum.',
    };
  }

  if (!safeUrl) {
    return {
      status: 'unavailable',
      label: 'Link Withheld',
      ageDays,
      clickableUrl: null,
      alertRequired: true,
      reason: 'Source URL failed strict HTTPS .gov.in / .nic.in validation and is not clickable.',
    };
  }

  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'review_due_soon',
      label: 'Future Date Check',
      ageDays,
      clickableUrl: safeUrl,
      alertRequired: true,
      reason: `Verification date (${source.lastVerifiedDate}) is ahead of reference date (${referenceDate}).`,
    };
  }

  if (source.dataStatus === 'stale' || (ageDays !== null && ageDays > STALE_AFTER_DAYS)) {
    return {
      status: 'stale',
      label: 'Stale (>90d)',
      ageDays,
      clickableUrl: safeUrl,
      alertRequired: true,
      reason: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold). Re-check the live authority portal.`,
    };
  }

  if (source.dataStatus === 'incomplete') {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays,
      clickableUrl: safeUrl,
      alertRequired: true,
      reason: 'Static ward-level circular or timetable is not attached; confirm live schedule via official helpline.',
    };
  }

  if (ageDays !== null && ageDays > REVIEW_DUE_DAYS) {
    return {
      status: 'review_due_soon',
      label: 'Review Due Soon',
      ageDays,
      clickableUrl: safeUrl,
      alertRequired: false,
      reason: `Last verified ${ageDays} days ago; re-verification due before ${STALE_AFTER_DAYS} days.`,
    };
  }

  return {
    status: 'verified',
    label: 'Verified',
    ageDays,
    clickableUrl: safeUrl,
    alertRequired: false,
    reason: `Verified within ${REVIEW_DUE_DAYS} days against official HTTPS government domain.`,
  };
}

/**
 * Enriches official source records with evaluated health status.
 */
export function enrichSources(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  return sources.map((source) => ({
    ...source,
    health: evaluateSourceHealth(source, referenceDate),
  }));
}

/**
 * Enriches official ward notices with provenance links, health alerts,
 * read-time expiry detection, conflict grouping, and revision links.
 */
export function enrichNotices(
  notices = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const sourceMap = new Map(enrichSources(sources, referenceDate).map((s) => [s.id, s]));
  const conflictCounts = new Map();

  const lifecycleById = new Map();
  for (const notice of notices) {
    const effectiveToDate = extractDateOnly(notice.effectiveTo);
    let effectiveLifecycle = notice.lifecycleStatus;
    if (
      effectiveLifecycle === 'active' &&
      effectiveToDate &&
      daysBetweenDates(effectiveToDate, referenceDate) > 0
    ) {
      effectiveLifecycle = 'expired';
    }
    lifecycleById.set(notice.id, effectiveLifecycle);
    if (notice.conflictGroupId && effectiveLifecycle === 'active') {
      conflictCounts.set(
        notice.conflictGroupId,
        (conflictCounts.get(notice.conflictGroupId) || 0) + 1
      );
    }
  }

  const noticeById = new Map(notices.map((n) => [n.id, n]));

  return notices.map((notice) => {
    const source = sourceMap.get(notice.sourceId) || null;
    const baseHealth = evaluateSourceHealth(source, referenceDate);
    const noticeAgeDays = isRealCalendarDate(notice.lastVerifiedDate)
      ? daysBetweenDates(notice.lastVerifiedDate, referenceDate)
      : null;

    const effectiveLifecycle = lifecycleById.get(notice.id) || notice.lifecycleStatus;

    const isConflict =
      effectiveLifecycle === 'active' &&
      Boolean(notice.conflictGroupId) &&
      (conflictCounts.get(notice.conflictGroupId) || 0) > 1;

    const isNoticeStale = noticeAgeDays !== null && noticeAgeDays > STALE_AFTER_DAYS;
    const derivedHealthStatus = isConflict
      ? 'conflicting'
      : baseHealth.status === 'unavailable' || baseHealth.status === 'missing_date'
        ? baseHealth.status
        : isNoticeStale
          ? 'stale'
          : baseHealth.status;

    const effectiveHealth = {
      ...baseHealth,
      status: derivedHealthStatus,
      label:
        derivedHealthStatus === 'conflicting'
          ? 'Conflicting'
          : derivedHealthStatus === 'stale'
            ? 'Stale (>90d)'
            : baseHealth.label,
      alertRequired:
        baseHealth.alertRequired || isConflict || isNoticeStale || !isRealCalendarDate(notice.lastVerifiedDate),
    };

    const supersedesNotice = notice.supersedesId ? noticeById.get(notice.supersedesId) || null : null;
    const supersededByNotice = notice.supersededBy ? noticeById.get(notice.supersededBy) || null : null;

    return {
      ...notice,
      layer: 'official',
      verifiedOfficial: true,
      categoryLabel: NOTICE_CATEGORY_LABELS[notice.category] || notice.category,
      source,
      sourceHealth: effectiveHealth,
      effectiveLifecycle,
      isConflict,
      supersedesNoticeTitle: supersedesNotice ? supersedesNotice.title : null,
      supersededByNoticeTitle: supersededByNotice ? supersededByNotice.title : null,
      hasRevisionLink: Boolean(notice.supersedesId || notice.supersededBy),
    };
  });
}

/**
 * Resolves state/UT, district, wards, department track, service variation,
 * and applicable dated official sources (falling back cleanly to
 * other_state_ut when an unlisted state code is passed).
 */
export function resolveJurisdictionContext({
  stateCode = 'DL',
  district = '',
  customDistrict = '',
  customWard = '',
  departmentTrack = '',
  serviceVariation = 'scheduled_cut',
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const fallbackProfile =
    STATE_PROFILES.find((p) => p.code === 'other_state_ut') || STATE_PROFILES[0];
  const stateProfile = STATE_PROFILES.find((p) => p.code === stateCode) || fallbackProfile;
  const isFallback = stateProfile.code === 'other_state_ut';

  const districtObj =
    stateProfile.districts.find((d) => d.name === district) || stateProfile.districts[0];

  const resolvedDistrictName =
    isFallback && customDistrict.trim() ? customDistrict.trim() : districtObj.name;

  const resolvedWards =
    isFallback && customWard.trim()
      ? [
          {
            id: 'OTHER-W1',
            label: customWard.trim(),
            zone: 'Custom Locality',
            row: 0,
            col: 0,
          },
        ]
      : districtObj.wards;

  const resolvedDepartment =
    DEPARTMENT_TRACKS_META.find((d) => d.id === departmentTrack) ||
    DEPARTMENT_TRACKS_META.find((d) => d.id === stateProfile.defaultDepartmentTrack) ||
    DEPARTMENT_TRACKS_META[0];

  const resolvedService =
    SERVICE_VARIATIONS_META.find((s) => s.id === serviceVariation) ||
    SERVICE_VARIATIONS_META[0];

  const enriched = enrichSources(sources, referenceDate);
  const stateSources = enriched.filter((s) => stateProfile.sourceIds.includes(s.id));
  const nationalFallbackIds = new Set([
    'src-national-jalshakti',
    'src-national-igod',
    'src-national-cpgrams',
    'src-national-rti',
  ]);
  const fallbackSources = enriched.filter(
    (s) => nationalFallbackIds.has(s.id) && !stateProfile.sourceIds.includes(s.id)
  );

  return {
    stateProfile,
    isFallback,
    districtObj,
    resolvedDistrictName,
    resolvedWards,
    resolvedDepartment,
    resolvedService,
    stateSources,
    fallbackSources,
  };
}

/**
 * Filters enriched official notices by jurisdiction, category, lifecycle, and query.
 */
export function filterNotices(
  enrichedNotices = [],
  {
    stateCode = 'ALL',
    district = 'ALL',
    wardId = 'ALL',
    category = 'ALL',
    lifecycleFilter = 'active_only',
    searchText = '',
  } = {}
) {
  const query = searchText.trim().toLowerCase();
  return enrichedNotices.filter((notice) => {
    if (stateCode !== 'ALL' && notice.stateCode !== stateCode) return false;
    if (district !== 'ALL' && notice.district !== district) return false;
    if (wardId !== 'ALL' && notice.wardId !== wardId) return false;
    if (category !== 'ALL' && notice.category !== category) return false;
    if (lifecycleFilter === 'active_only' && notice.effectiveLifecycle !== 'active') {
      return false;
    }
    if (lifecycleFilter === 'conflicts_only' && !notice.isConflict) {
      return false;
    }
    if (query) {
      const haystack = [
        notice.title,
        notice.summary,
        notice.wardLabel,
        notice.district,
        notice.officialNoticeRef,
        notice.categoryLabel,
        notice.source?.authority,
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
 * Builds the schematic ward-level accountability map cells (NO live GPS,
 * NO speculative ETA) with strict separation between official notices,
 * unverified citizen observations (with <5 privacy suppression), and derived
 * read-time status notes.
 */
export function buildWardAccountabilityMap({
  wards = [],
  stateCode = 'DL',
  districtName = '',
  enrichedNotices = [],
  citizenReports = [],
}) {
  return wards.map((ward) => {
    const wardNotices = enrichedNotices.filter(
      (n) =>
        n.wardId === ward.id ||
        (stateCode === 'other_state_ut' &&
          districtName &&
          n.district.toLowerCase() === districtName.toLowerCase())
    );
    const activeNotices = wardNotices.filter((n) => n.effectiveLifecycle === 'active');
    const historyNotices = wardNotices.filter((n) => n.effectiveLifecycle !== 'active');

    const wardReports = citizenReports.filter(
      (r) =>
        r.wardId === ward.id ||
        (ward.id === 'OTHER-W1' &&
          r.stateCode === 'other_state_ut' &&
          r.wardLabel.toLowerCase() === ward.label.toLowerCase())
    );

    const scheduledCount = activeNotices.filter(
      (n) => n.category === 'scheduled_interruption'
    ).length;
    const emergencyCount = activeNotices.filter(
      (n) => n.category === 'emergency_notice'
    ).length;
    const tankerCount = activeNotices.filter(
      (n) => n.category === 'tanker_deployment'
    ).length;
    const restorationCount = activeNotices.filter(
      (n) => n.category === 'restoration_advisory'
    ).length;
    const qualityAlertCount = activeNotices.filter(
      (n) => n.category === 'low_pressure_quality'
    ).length;

    const hasConflict = activeNotices.some((n) => n.isConflict);
    const hasStaleOrUnavailable = activeNotices.some((n) =>
      ['stale', 'unavailable', 'missing_date'].includes(n.sourceHealth?.status)
    );

    let dominantCategory = 'none';
    let dominantStatusLabel = 'No active official notice';
    if (hasConflict) {
      dominantCategory = 'conflicting';
      dominantStatusLabel = 'Conflicting Official Notices';
    } else if (emergencyCount > 0) {
      dominantCategory = 'emergency_notice';
      dominantStatusLabel = 'Emergency Supply Notice';
    } else if (qualityAlertCount > 0) {
      dominantCategory = 'low_pressure_quality';
      dominantStatusLabel = 'Low Pressure / Quality Alert';
    } else if (scheduledCount > 0) {
      dominantCategory = 'scheduled_interruption';
      dominantStatusLabel = 'Scheduled Interruption';
    } else if (tankerCount > 0) {
      dominantCategory = 'tanker_deployment';
      dominantStatusLabel = 'Tanker Window Posted';
    } else if (restorationCount > 0) {
      dominantCategory = 'restoration_advisory';
      dominantStatusLabel = 'Restoration Advisory';
    }

    const reportTypes = wardReports.reduce((acc, report) => {
      acc[report.reportType] = (acc[report.reportType] || 0) + 1;
      return acc;
    }, {});

    const latestNotice = [...activeNotices].sort((a, b) =>
      String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''))
    )[0];

    const derivedNote =
      activeNotices.length === 0
        ? 'No active official notice recorded here — missing notice does NOT confirm normal piped supply or water safety.'
        : hasConflict
          ? 'Multiple active official notices disagree. Verify directly with the water authority helpline before acting.'
          : hasStaleOrUnavailable
            ? 'Backing official source is stale, unavailable, or undated. Confirm current timings on the authority portal.'
            : `${activeNotices.length} active illustrative official notice(s) linked to dated .gov.in/.nic.in sources.`;

    return {
      wardId: ward.id,
      wardLabel: ward.label,
      zone: ward.zone,
      row: ward.row,
      col: ward.col,
      officialLayer: {
        layer: 'official',
        activeCount: activeNotices.length,
        scheduledCount,
        emergencyCount,
        tankerCount,
        restorationCount,
        qualityAlertCount,
        expiredOrSupersededCount: historyNotices.length,
        hasConflict,
        hasStaleOrUnavailable,
        dominantCategory,
        dominantStatusLabel,
        latestNoticeRef: latestNotice?.officialNoticeRef || null,
        latestPublishedAt: latestNotice?.publishedAt || null,
        latestEffectiveTo: latestNotice?.effectiveTo || null,
        latestSourceDate: latestNotice?.lastVerifiedDate || null,
      },
      citizenLayer: {
        layer: 'citizen_report',
        verifiedOfficial: false,
        rawCount: wardReports.length,
        suppressedSummary: suppressSmallCount(wardReports.length),
        reportTypes,
      },
      derivedLayer: {
        layer: 'derived',
        isOfficialFact: false,
        statusNote: derivedNote,
      },
    };
  });
}

/**
 * Computes top-level KPI metrics keeping official notices, source health
 * alerts, and citizen reports explicitly separated.
 */
export function buildDashboardSummary({
  enrichedNotices = [],
  citizenReports = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const activeNotices = enrichedNotices.filter((n) => n.effectiveLifecycle === 'active');
  const historyNotices = enrichedNotices.filter((n) => n.effectiveLifecycle !== 'active');
  const conflictNotices = activeNotices.filter((n) => n.isConflict);
  const tankerNotices = activeNotices.filter((n) => n.category === 'tanker_deployment');

  const sourceHealthList = enrichSources(sources, referenceDate);
  const staleSources = sourceHealthList.filter((s) => s.health.status === 'stale').length;
  const unavailableSources = sourceHealthList.filter((s) => s.health.status === 'unavailable').length;
  const missingDateSources = sourceHealthList.filter((s) => s.health.status === 'missing_date').length;
  const conflictingSources = sourceHealthList.filter((s) => s.health.status === 'conflicting').length;

  return {
    officialActiveCount: activeNotices.length,
    officialTankerWindowCount: tankerNotices.length,
    officialHistoryCount: historyNotices.length,
    officialConflictCount: conflictNotices.length,
    citizenReportTotal: citizenReports.length,
    citizenReportSummary: suppressSmallCount(citizenReports.length),
    staleSources,
    unavailableSources,
    missingDateSources,
    conflictingSources,
    totalSources: sourceHealthList.length,
    sourceAlertsTotal:
      staleSources + unavailableSources + missingDateSources + conflictingSources,
  };
}

/**
 * Validates, scrubs PII, masks complaint reference, checks duplicates, and
 * creates a strictly unverified citizen_report record.
 */
export function buildCitizenReportFromDraft(
  draft,
  existingReports = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const validation = validateCitizenDraft(draft, referenceDate);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, duplicateOf: null, report: null };
  }

  const scrubbedSummary = scrubPersonalInfo(draft.summary);
  const scrubbedWard = scrubPersonalInfo(draft.wardLabel);
  const scrubbedDistrict = scrubPersonalInfo(draft.district);
  const maskedReference = maskComplaintReference(draft.complaintRef || '');
  const referenceFingerprint = computeReferenceFingerprint(draft.complaintRef || '');

  const normalizedSummaryKey = scrubbedSummary.text.toLowerCase().slice(0, 48);
  const duplicate = existingReports.find((existing) => {
    if (
      referenceFingerprint &&
      existing.referenceFingerprint &&
      existing.referenceFingerprint === referenceFingerprint
    ) {
      return true;
    }
    return (
      existing.wardLabel.toLowerCase() === scrubbedWard.text.toLowerCase() &&
      existing.reportType === draft.reportType &&
      existing.observedDate === draft.observedDate &&
      String(existing.summary || '').toLowerCase().slice(0, 48) === normalizedSummaryKey
    );
  });

  if (duplicate) {
    return {
      ok: false,
      errors: {
        form: `Possible duplicate observation detected (matches ${duplicate.id}${duplicate.maskedReference ? ` / ${duplicate.maskedReference}` : ''}).`,
      },
      duplicateOf: duplicate.id,
      report: null,
    };
  }

  const allRedactions = Array.from(
    new Set([
      ...scrubbedSummary.redactions,
      ...scrubbedWard.redactions,
      ...scrubbedDistrict.redactions,
    ])
  );

  const report = stripPrivateAndTelemetryFields({
    id: `CIT-LOCAL-${String(existingReports.length + 1).padStart(3, '0')}-${draft.observedDate.replace(/-/g, '')}`,
    layer: 'citizen_report',
    verifiedOfficial: false,
    isIllustrativeSample: false,
    stateCode: draft.stateCode,
    district: scrubbedDistrict.text,
    wardId: draft.wardId || 'CUSTOM-WARD',
    wardLabel: scrubbedWard.text,
    reportType: draft.reportType,
    observedDate: draft.observedDate,
    submittedAt: `${referenceDate}T12:00:00+05:30`,
    maskedReference,
    referenceFingerprint,
    summary: scrubbedSummary.text,
    redactionsApplied: allRedactions,
  });

  return { ok: true, errors: {}, duplicateOf: null, report };
}

/**
 * Generates a privacy-safe, provenance-complete JSON export string.
 */
export function buildJsonExport({
  context,
  enrichedNotices = [],
  citizenReports = [],
  mapCells = [],
  includeCitizenReports = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const payload = stripPrivateAndTelemetryFields({
    schemaVersion: SCHEMA_VERSION,
    exportedForReferenceDate: referenceDate,
    disclaimer: GUIDE_META.disclaimerHeadline,
    nonClaims: GUIDE_META.disclaimerPoints,
    jurisdiction: {
      stateCode: context?.stateProfile?.code || 'other_state_ut',
      stateName: context?.stateProfile?.name || 'Other State / Union Territory',
      district: context?.resolvedDistrictName || '',
      departmentTrack: context?.resolvedDepartment?.label || '',
      serviceVariation: context?.resolvedService?.label || '',
    },
    officialNotices: enrichedNotices.map((n) => ({
      id: n.id,
      layer: 'official',
      isIllustrativeSample: Boolean(n.isIllustrativeSample),
      category: n.category,
      lifecycleStatus: n.effectiveLifecycle,
      stateCode: n.stateCode,
      district: n.district,
      wardId: n.wardId,
      wardLabel: n.wardLabel,
      title: n.title,
      officialNoticeRef: n.officialNoticeRef,
      publishedAt: n.publishedAt,
      effectiveFrom: n.effectiveFrom,
      effectiveTo: n.effectiveTo || null,
      lastVerifiedDate: n.lastVerifiedDate,
      sourceAuthority: n.source?.authority || null,
      sourceUrl: n.sourceHealth?.clickableUrl || null,
      sourceHealthStatus: n.sourceHealth?.status || 'unavailable',
      isConflict: Boolean(n.isConflict),
    })),
    wardMapSummary: mapCells.map((cell) => ({
      wardId: cell.wardId,
      wardLabel: cell.wardLabel,
      officialActiveCount: cell.officialLayer.activeCount,
      officialDominantStatus: cell.officialLayer.dominantStatusLabel,
      citizenReportDisplay: cell.citizenLayer.suppressedSummary.display,
      citizenVerifiedOfficial: false,
      derivedNote: cell.derivedLayer.statusNote,
    })),
    citizenReports: includeCitizenReports
      ? citizenReports.map((r) => ({
          id: r.id,
          layer: 'citizen_report',
          verifiedOfficial: false,
          stateCode: r.stateCode,
          district: r.district,
          wardLabel: r.wardLabel,
          reportType: r.reportType,
          observedDate: r.observedDate,
          maskedReference: r.maskedReference,
          summary: r.summary,
        }))
      : [],
  });
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a formula-injection-safe CSV export preserving layer separation,
 * masked complaint references, and official source provenance.
 */
export function buildCsvExport({
  enrichedNotices = [],
  citizenReports = [],
  includeCitizenReports = false,
}) {
  const headers = [
    'layer',
    'verified_official',
    'id',
    'state_code',
    'district',
    'ward_label',
    'category_or_type',
    'status',
    'title_or_summary',
    'masked_or_official_ref',
    'published_or_observed_date',
    'effective_to',
    'last_verified_date',
    'source_url',
    'source_health',
  ];
  const rows = [headers.map(sanitizeCsvCell).join(',')];

  for (const notice of enrichedNotices) {
    rows.push(
      [
        'official',
        'true_illustrative_if_sample',
        notice.id,
        notice.stateCode,
        notice.district,
        notice.wardLabel,
        notice.category,
        notice.effectiveLifecycle,
        notice.title,
        notice.officialNoticeRef,
        notice.publishedAt,
        notice.effectiveTo || '',
        notice.lastVerifiedDate || '',
        notice.sourceHealth?.clickableUrl || '',
        notice.sourceHealth?.status || 'unavailable',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  if (includeCitizenReports) {
    for (const report of citizenReports) {
      rows.push(
        [
          'citizen_report',
          'false',
          report.id,
          report.stateCode,
          report.district,
          report.wardLabel,
          report.reportType,
          'unverified_citizen_observation',
          report.summary,
          report.maskedReference || '',
          report.observedDate,
          '',
          '',
          '',
          'unverified',
        ]
          .map(sanitizeCsvCell)
          .join(',')
      );
    }
  }

  return rows.join('\n');
}

/**
 * Builds a plain-language printable accountability sheet with zero PII.
 */
export function buildPrintableSummary({
  context,
  summary,
  enrichedNotices = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const lines = [
    GUIDE_META.title,
    `Reference Date: ${referenceDate} | Schema v${SCHEMA_VERSION}`,
    `DISCLAIMER: ${GUIDE_META.disclaimerHeadline}`,
    '',
    `Jurisdiction: ${context?.stateProfile?.name || ''} / ${context?.resolvedDistrictName || ''}`,
    `Authority: ${context?.stateProfile?.primaryAuthority || ''}`,
    `Department Track: ${context?.resolvedDepartment?.label || ''}`,
    `Service Variation: ${context?.resolvedService?.label || ''}`,
    `Official Helpline: ${context?.stateProfile?.helpline || ''}`,
    '',
    `Summary (Layers Separated):`,
    `- Active Official Notices (Illustrative): ${summary?.officialActiveCount ?? 0}`,
    `- Official Conflicts Flagged: ${summary?.officialConflictCount ?? 0}`,
    `- Source Alerts (Stale/Unavailable/Missing Date/Conflict): ${summary?.sourceAlertsTotal ?? 0}`,
    `- Citizen Observations (Unverified, Privacy-Suppressed if <5): ${summary?.citizenReportSummary?.display ?? '0'}`,
    '',
    'Official Notices:',
  ];

  if (enrichedNotices.length === 0) {
    lines.push('- No official notices matched the selected filters. Missing notice does NOT confirm normal supply or water safety.');
  } else {
    for (const notice of enrichedNotices) {
      lines.push(
        `- [${notice.effectiveLifecycle.toUpperCase()}] ${notice.wardLabel}: ${notice.title} (Ref: ${notice.officialNoticeRef}; Last Verified: ${notice.lastVerifiedDate || 'MISSING'}; Source: ${notice.sourceHealth?.clickableUrl || 'UNAVAILABLE'})`
      );
    }
  }

  return lines.join('\n');
}
