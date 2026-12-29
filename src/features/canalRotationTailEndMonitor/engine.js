/**
 * @file engine.js
 * @description Pure domain logic for source health checks, seasonal/command-area
 * filtering, notice supersession history, maintenance closure views, derived
 * summary indicators (non-official), multi-state authority escalation routing,
 * privacy-safe complaint preparation, and safe exports (#6447).
 */

import {
  COMMAND_AREAS,
  OFFICIAL_SOURCES,
  REQUIRED_STEPS_CHECKLIST,
  STATE_AUTHORITY_PROFILES,
  STATE_OPTIONS,
} from './catalog.js';
import {
  assertNoForbiddenClaims,
  escapeCsvCell,
  getSafeHref,
  sanitizeComplaintForStorage,
} from './privacy.js';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STAGES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  MAX_LOCAL_COMPLAINTS,
  NON_SUBMISSION_NOTICE,
  SCHEMA_VERSION,
  SOURCE_DATA_STATUSES,
  SOURCE_HEALTH_CODES,
  diffDaysBetweenIso,
  isValidIsoDate,
  validateComplaintInput,
} from './schema.js';

export function buildSourceMap(sources = OFFICIAL_SOURCES) {
  return new Map(sources.map((source) => [source.id, source]));
}

export function buildCommandAreaMap(commandAreas = COMMAND_AREAS) {
  return new Map(commandAreas.map((area) => [area.id, area]));
}

export function getStateName(stateCode) {
  const found = STATE_OPTIONS.find((s) => s.code === stateCode);
  return found ? found.name : 'Unlisted State / UT';
}

export function evaluateSourceHealth(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object' || !source.id || !source.authority || !source.jurisdiction) {
    return {
      code: SOURCE_HEALTH_CODES.MISSING_PROVENANCE,
      label: 'Missing Provenance',
      severity: 'critical',
      daysSinceVerified: null,
      safeHref: '',
      isReliable: false,
      note: 'Source metadata is incomplete. Verify details directly with the local irrigation office.',
    };
  }

  const safeHref = getSafeHref(source);
  const cadence =
    typeof source.reviewCadenceDays === 'number' && source.reviewCadenceDays > 0
      ? source.reviewCadenceDays
      : FRESHNESS_THRESHOLDS.STALE_DAYS;
  const dueSoonThreshold = Math.max(1, Math.min(FRESHNESS_THRESHOLDS.REVIEW_DUE_DAYS, Math.floor((cadence * 2) / 3)));

  if (source.dataStatus === SOURCE_DATA_STATUSES.CONFLICTING) {
    return {
      code: SOURCE_HEALTH_CODES.CONFLICTING,
      label: 'Conflicting Notices',
      severity: 'critical',
      daysSinceVerified: isValidIsoDate(source.lastVerifiedDate)
        ? diffDaysBetweenIso(source.lastVerifiedDate, referenceDate)
        : null,
      safeHref,
      isReliable: false,
      note: source.conflictNote || 'Official notices disagree. Do not rely on one figure without written office clarification.',
    };
  }

  if (source.dataStatus === SOURCE_DATA_STATUSES.UNAVAILABLE) {
    return {
      code: SOURCE_HEALTH_CODES.UNAVAILABLE,
      label: 'Source Unavailable',
      severity: 'critical',
      daysSinceVerified: isValidIsoDate(source.lastVerifiedDate)
        ? diffDaysBetweenIso(source.lastVerifiedDate, referenceDate)
        : null,
      safeHref: '',
      isReliable: false,
      note:
        source.notes ||
        'Direct official portal link is unavailable or HTTPS verification is pending. Use fallback portals or local notice boards.',
    };
  }

  if (!isValidIsoDate(source.lastVerifiedDate)) {
    return {
      code: SOURCE_HEALTH_CODES.MISSING_DATE,
      label: 'Missing Verification Date',
      severity: 'warning',
      daysSinceVerified: null,
      safeHref,
      isReliable: false,
      note: 'Last-verified date is absent. Treat time-sensitive timings as unconfirmed until checked with the department.',
    };
  }

  const daysAgo = diffDaysBetweenIso(source.lastVerifiedDate, referenceDate);
  if (daysAgo === null || daysAgo < 0) {
    return {
      code: SOURCE_HEALTH_CODES.REVIEW_DUE_SOON,
      label: 'Verification Date Ahead of Check',
      severity: 'warning',
      daysSinceVerified: daysAgo,
      safeHref,
      isReliable: false,
      note: 'Source date is later than the reference check date. Re-check publication timestamp.',
    };
  }

  if (daysAgo > cadence) {
    return {
      code: SOURCE_HEALTH_CODES.STALE,
      label: `Stale (${daysAgo}d old)`,
      severity: 'warning',
      daysSinceVerified: daysAgo,
      safeHref,
      isReliable: false,
      note: `Last verified ${daysAgo} days ago (exceeds ${cadence}-day review cadence). Confirm current schedule locally.`,
    };
  }

  if (daysAgo > dueSoonThreshold) {
    return {
      code: SOURCE_HEALTH_CODES.REVIEW_DUE_SOON,
      label: `Review Due Soon (${daysAgo}d old)`,
      severity: 'caution',
      daysSinceVerified: daysAgo,
      safeHref,
      isReliable: true,
      note: `Verified ${daysAgo} days ago; scheduled for refresh within ${cadence - daysAgo} days.`,
    };
  }

  return {
    code: SOURCE_HEALTH_CODES.FRESH,
    label: `Recently Verified (${daysAgo}d ago)`,
    severity: 'ok',
    daysSinceVerified: daysAgo,
    safeHref,
    isReliable: true,
    note: `Verified against official domain on ${source.lastVerifiedDate}.`,
  };
}

function matchesCommonFilters(item, filters = {}, commandAreaMap = new Map()) {
  const stateCode = filters.stateCode || 'ALL';
  const district = filters.district || 'ALL';
  const department = filters.department || 'all';
  const season = filters.season || 'all';
  const commandAreaId = filters.commandAreaId || 'ALL';
  const query = typeof filters.query === 'string' ? filters.query.trim().toLowerCase() : '';

  if (stateCode !== 'ALL' && item.stateCode !== stateCode) return false;
  if (district !== 'ALL' && (item.district || '').toLowerCase() !== district.toLowerCase()) return false;
  if (department !== 'all' && item.department !== department) return false;
  if (season !== 'all' && item.season !== season) return false;
  if (commandAreaId !== 'ALL' && item.commandAreaId !== commandAreaId) return false;

  if (query) {
    const area = commandAreaMap.get(item.commandAreaId);
    const haystack = [
      item.title,
      item.district,
      item.summary,
      item.notes,
      item.outletCode,
      item.affectedReach,
      item.contingencyNote,
      area?.name,
      area?.authorityLabel,
      getStateName(item.stateCode),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(query)) return false;
  }

  return true;
}

export function filterRotationSchedules(
  schedules,
  filters = {},
  { sources = OFFICIAL_SOURCES, commandAreas = COMMAND_AREAS, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const sourceMap = buildSourceMap(sources);
  const commandAreaMap = buildCommandAreaMap(commandAreas);
  const reach = filters.reach || 'all';
  const hideUnverified = Boolean(filters.hideUnverified);
  const sortBy = filters.sortBy || 'verified_desc';

  const filtered = schedules
    .filter((item) => matchesCommonFilters(item, filters, commandAreaMap))
    .filter((item) => {
      if (reach === 'all') return true;
      return Array.isArray(item.reachWindows) && item.reachWindows.some((rw) => rw.reach === reach);
    })
    .map((item) => {
      const source = sourceMap.get(item.sourceId) || null;
      const health = evaluateSourceHealth(source, referenceDate);
      const commandArea = commandAreaMap.get(item.commandAreaId) || null;
      const timingsWithheld =
        health.code === SOURCE_HEALTH_CODES.UNAVAILABLE ||
        health.code === SOURCE_HEALTH_CODES.CONFLICTING;
      return {
        ...item,
        source,
        sourceHealth: health,
        commandArea,
        timingsWithheld,
      };
    })
    .filter((item) => {
      if (!hideUnverified) return true;
      return item.sourceHealth.isReliable;
    });

  return filtered.sort((a, b) => {
    if (sortBy === 'state_asc') {
      return getStateName(a.stateCode).localeCompare(getStateName(b.stateCode));
    }
    if (sortBy === 'cycle_asc') {
      return (a.cycleDays || 999) - (b.cycleDays || 999);
    }
    const dateA = isValidIsoDate(a.lastVerifiedDate) ? a.lastVerifiedDate : '0000-00-00';
    const dateB = isValidIsoDate(b.lastVerifiedDate) ? b.lastVerifiedDate : '0000-00-00';
    return dateB.localeCompare(dateA);
  });
}

export function filterOutletNotices(
  notices,
  filters = {},
  { sources = OFFICIAL_SOURCES, commandAreas = COMMAND_AREAS, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const sourceMap = buildSourceMap(sources);
  const commandAreaMap = buildCommandAreaMap(commandAreas);
  const reach = filters.reach || 'all';
  const includeHistory = filters.includeHistory !== false;

  return notices
    .filter((item) => matchesCommonFilters(item, filters, commandAreaMap))
    .filter((item) => (reach === 'all' ? true : item.reach === reach))
    .filter((item) => (includeHistory ? true : item.lifecycleState === 'active'))
    .map((item) => {
      const source = sourceMap.get(item.sourceId) || null;
      return {
        ...item,
        source,
        sourceHealth: evaluateSourceHealth(source, referenceDate),
        commandArea: commandAreaMap.get(item.commandAreaId) || null,
      };
    })
    .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
}

export function buildNoticeHistoryChains(notices) {
  const byId = new Map(notices.map((n) => [n.id, n]));
  const heads = notices.filter((n) => !n.supersededById);

  return heads.map((head) => {
    const chain = [];
    const visited = new Set();
    let current = head;
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      chain.push(current);
      current = current.supersedesId ? byId.get(current.supersedesId) : null;
    }
    return {
      latestNoticeId: head.id,
      commandAreaId: head.commandAreaId,
      outletCode: head.outletCode,
      revisionCount: chain.length,
      entries: chain,
    };
  });
}

export function filterMaintenanceClosures(
  closures,
  filters = {},
  { sources = OFFICIAL_SOURCES, commandAreas = COMMAND_AREAS, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const sourceMap = buildSourceMap(sources);
  const commandAreaMap = buildCommandAreaMap(commandAreas);
  const status = filters.closureStatus || 'all';

  return closures
    .filter((item) => matchesCommonFilters(item, filters, commandAreaMap))
    .filter((item) => (status === 'all' ? true : item.status === status))
    .map((item) => {
      const source = sourceMap.get(item.sourceId) || null;
      return {
        ...item,
        source,
        sourceHealth: evaluateSourceHealth(source, referenceDate),
        commandArea: commandAreaMap.get(item.commandAreaId) || null,
      };
    })
    .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''));
}

export function computeMonitorSummary({
  schedules = [],
  notices = [],
  closures = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const sourceMap = buildSourceMap(sources);
  const healthCounts = {
    fresh: 0,
    review_due_soon: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    missing_date: 0,
    missing_provenance: 0,
  };

  for (const source of sources) {
    const h = evaluateSourceHealth(source, referenceDate);
    if (healthCounts[h.code] !== undefined) healthCounts[h.code] += 1;
  }

  let withheldSchedulesCount = 0;
  for (const sch of schedules) {
    const h = evaluateSourceHealth(sourceMap.get(sch.sourceId) || null, referenceDate);
    if (
      h.code === SOURCE_HEALTH_CODES.UNAVAILABLE ||
      h.code === SOURCE_HEALTH_CODES.CONFLICTING ||
      h.code === SOURCE_HEALTH_CODES.MISSING_PROVENANCE
    ) {
      withheldSchedulesCount += 1;
    }
  }

  const activeNoticesCount = notices.filter((n) => n.lifecycleState === 'active').length;
  const historicalNoticesCount = notices.filter((n) => n.lifecycleState !== 'active').length;
  const activeOrScheduledClosuresCount = closures.filter(
    (c) => c.status === 'ongoing' || c.status === 'scheduled'
  ).length;

  return {
    isOfficialFact: false,
    referenceDate,
    totalSources: sources.length,
    totalSchedules: schedules.length,
    withheldSchedulesCount,
    activeNoticesCount,
    historicalNoticesCount,
    activeOrScheduledClosuresCount,
    healthCounts,
    disclaimer:
      'Summary counts are derived indicators only (not official delivery metrics). Schedules linked to conflicting or unavailable sources are withheld rather than guessed.',
  };
}

export function resolveAuthorityAndEscalation(
  {
    stateCode = 'MH',
    district = '',
    department = 'wrd_irrigation',
    serviceVariation = 'tail_end_complaint',
    categoryId = 'tail_end_no_water',
  } = {},
  { sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const sourceMap = buildSourceMap(sources);
  const resolvedStateKey =
    stateCode && stateCode !== 'ALL' && STATE_AUTHORITY_PROFILES[stateCode]
      ? stateCode
      : 'other_state_ut';
  const isFallbackState = resolvedStateKey === 'other_state_ut';
  const profile = STATE_AUTHORITY_PROFILES[resolvedStateKey];

  const primarySource = sourceMap.get(profile.primarySourceId) || null;
  const primaryHealth = evaluateSourceHealth(primarySource, referenceDate);
  const grievanceSource = sourceMap.get(profile.grievanceSourceId) || null;
  const grievanceHealth = evaluateSourceHealth(grievanceSource, referenceDate);
  const fallbackSource = sourceMap.get('src-central-nwdp') || null;
  const fallbackHealth = evaluateSourceHealth(fallbackSource, referenceDate);
  const cpgramsSource = sourceMap.get('src-central-cpgrams') || null;
  const cpgramsHealth = evaluateSourceHealth(cpgramsSource, referenceDate);

  const category =
    COMPLAINT_CATEGORIES.find((c) => c.id === categoryId) || COMPLAINT_CATEGORIES[0];

  const districtNote =
    district && district !== 'ALL'
      ? `District / Zone selected: ${district}`
      : 'District not narrowed — confirm your exact sub-division or irrigation circle on the official portal.';

  const escalationLadder = [
    {
      tier: 1,
      title: 'Village / Outlet Level',
      authorityRole: profile.localOfficeRole,
      action: 'Verify the posted seasonal turn sheet and submit a dated written note citing the outlet code and missed/short turn window.',
      documents: ['Outlet code / reach landmark', 'Date & time observation note', 'Copy of posted turn roster'],
      source: primarySource,
      sourceHealth: primaryHealth,
    },
    {
      tier: 2,
      title: 'Section / Sub-Divisional Irrigation Office',
      authorityRole:
        department === 'cada'
          ? 'Sub-Divisional Officer (CADA / Canal Operations)'
          : 'Sub-Divisional Officer (AE / SDO Irrigation)',
      action: 'Request a written diary receipt / acknowledgement for field gauge verification or maintenance overrun check.',
      documents: [...category.recommendedDocs, 'Stamped copy of Tier 1 note (if given)'],
      source: primarySource,
      sourceHealth: primaryHealth,
    },
    {
      tier: 3,
      title: 'Divisional Irrigation Office',
      authorityRole: profile.divisionRole,
      action: 'Escalate unresolved tail-end deprivation, conflicting warabandi notices, or unscheduled closures with prior receipt numbers.',
      documents: ['Tier 2 acknowledgement reference', 'Chronology of missed turns', 'Masked gauge/outlet notes'],
      source: primarySource?.dataStatus === SOURCE_DATA_STATUSES.UNAVAILABLE ? fallbackSource : primarySource,
      sourceHealth:
        primarySource?.dataStatus === SOURCE_DATA_STATUSES.UNAVAILABLE ? fallbackHealth : primaryHealth,
    },
    {
      tier: 4,
      title: 'Circle / Command Area Authority',
      authorityRole: profile.circleRole,
      action: 'File representation for systemic tail-end shortage, cross-distributary imbalance, or repeated roster non-publication.',
      documents: ['Copies of Tier 2–3 representations', 'Season & command area summary', 'WUA resolution copy (if available)'],
      source: grievanceSource,
      sourceHealth: grievanceHealth,
    },
    {
      tier: 5,
      title: 'State Grievance Portal / CPGRAMS',
      authorityRole: profile.grievancePortalLabel,
      action:
        'Lodge unresolved grievances directly on the official government portal below (Civic Help Setu does not submit on your behalf).',
      documents: ['All masked receipt references', 'State/district/canal hierarchy', 'Plain factual summary (no Aadhaar/bank info)'],
      source: cpgramsSource,
      sourceHealth: cpgramsHealth,
    },
  ];

  const serviceGuidanceMap = {
    schedule_lookup:
      'Cross-check seasonal rotation rosters and revision dates. If a schedule shows STALE, CONFLICTING, or UNAVAILABLE, confirm directly at Tier 1 or Tier 2.',
    outlet_notice_gauge:
      'Review active and superseded outlet notices before reporting a shortfall so you reference the latest published turn version.',
    maintenance_closure:
      'Check published reopening dates and drinking-water contingencies before escalating a maintenance-closure overrun.',
    tail_end_complaint:
      'Prepare a masked, factual observation log locally, verify required documents, and submit directly through Tier 1–5 official channels.',
  };

  return {
    stateCode: resolvedStateKey,
    stateName: getStateName(resolvedStateKey),
    isFallbackState,
    department,
    departmentName: profile.departmentName,
    districtNote,
    statutoryContext: profile.statutoryContext,
    serviceVariation,
    serviceGuidance: serviceGuidanceMap[serviceVariation] || serviceGuidanceMap.tail_end_complaint,
    primarySource,
    primaryHealth,
    grievanceSource,
    grievanceHealth,
    fallbackSource,
    fallbackHealth,
    category,
    escalationLadder,
    nonSubmissionNotice: NON_SUBMISSION_NOTICE,
  };
}

export function createComplaintDraft(
  rawInput,
  existingComplaints = [],
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  if (existingComplaints.length >= MAX_LOCAL_COMPLAINTS) {
    return {
      ok: false,
      errors: {
        form: `Local tracker limit reached (${MAX_LOCAL_COMPLAINTS} entries). Export or delete old entries before adding more.`,
      },
      redactedCount: 0,
      redactedKinds: [],
    };
  }

  const validation = validateComplaintInput(rawInput);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      redactedCount: 0,
      redactedKinds: [],
    };
  }

  const candidate = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isSyntheticSample: false,
    stateCode: rawInput.stateCode.trim(),
    district: (rawInput.district || '').trim(),
    department: (rawInput.department || 'wrd_irrigation').trim(),
    categoryId: rawInput.categoryId.trim(),
    commandAreaLabel: rawInput.commandAreaLabel.trim(),
    outletRef: rawInput.outletRef.trim(),
    observationDate: rawInput.observationDate.trim(),
    summary: rawInput.summary.trim(),
    receiptRef: (rawInput.receiptRef || '').trim(),
    stageId: 'draft_prepared',
    completedStepIds: Array.isArray(rawInput.completedStepIds) ? rawInput.completedStepIds : [],
    updatedAt: referenceDate,
  };

  const { sanitizedEntry, redactedCount, redactedKinds } = sanitizeComplaintForStorage(candidate);

  const duplicate = existingComplaints.find(
    (c) =>
      c.stateCode === sanitizedEntry.stateCode &&
      c.outletRef.toLowerCase() === sanitizedEntry.outletRef.toLowerCase() &&
      c.observationDate === sanitizedEntry.observationDate &&
      c.categoryId === sanitizedEntry.categoryId
  );
  if (duplicate) {
    return {
      ok: false,
      errors: {
        form: 'A local draft with the same state, outlet reference, observation date, and issue category already exists.',
      },
      redactedCount,
      redactedKinds,
    };
  }

  return {
    ok: true,
    entry: sanitizedEntry,
    errors: {},
    redactedCount,
    redactedKinds,
  };
}

export function advanceComplaintStage(complaint, nextStageId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validStage = COMPLAINT_STAGES.find((s) => s.id === nextStageId);
  if (!validStage) return complaint;
  return {
    ...complaint,
    stageId: validStage.id,
    updatedAt: referenceDate,
  };
}

export function exportComplaintsAsJson(
  complaints,
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    exportedAtReferenceDate: referenceDate,
    nonSubmissionNotice: NON_SUBMISSION_NOTICE,
    privacyNotice:
      'All entries are browser-local records scrubbed for Aadhaar, PAN, phone, email, IFSC, GPS, and labeled account/plot IDs.',
    officialSourcesSummary: sources.map((s) => ({
      id: s.id,
      name: s.name,
      jurisdiction: s.jurisdiction,
      url: getSafeHref(s) || null,
      dataStatus: s.dataStatus,
      lastVerifiedDate: s.lastVerifiedDate || null,
    })),
    complaints: complaints.map((c) => sanitizeComplaintForStorage(c).sanitizedEntry),
  };
  const serialized = JSON.stringify(payload, null, 2);
  assertNoForbiddenClaims(serialized);
  return serialized;
}

export function exportComplaintsAsCsv(complaints, referenceDate = DEFAULT_REFERENCE_DATE) {
  const headers = [
    'record_id',
    'sample_or_local',
    'state',
    'district',
    'department',
    'command_area',
    'outlet_ref',
    'category',
    'observation_date',
    'stage',
    'masked_receipt_ref',
    'factual_summary',
    'reference_date',
    'non_submission_disclaimer',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const item of complaints) {
    const safe = sanitizeComplaintForStorage(item).sanitizedEntry;
    const categoryLabel =
      COMPLAINT_CATEGORIES.find((c) => c.id === safe.categoryId)?.label || safe.categoryId;
    const stageLabel =
      COMPLAINT_STAGES.find((s) => s.id === safe.stageId)?.label || safe.stageId;
    rows.push(
      [
        safe.id,
        safe.isSyntheticSample ? 'synthetic_sample' : 'local_draft',
        getStateName(safe.stateCode),
        safe.district || '',
        safe.department || '',
        safe.commandAreaLabel,
        safe.outletRef,
        categoryLabel,
        safe.observationDate,
        stageLabel,
        safe.receiptRef || '',
        safe.summary,
        referenceDate,
        NON_SUBMISSION_NOTICE,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

export function exportComplaintChecklistMarkdown(
  complaint,
  resolvedAuthority,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const safe = sanitizeComplaintForStorage(complaint).sanitizedEntry;
  const category =
    COMPLAINT_CATEGORIES.find((c) => c.id === safe.categoryId)?.label || safe.categoryId;
  const stage =
    COMPLAINT_STAGES.find((s) => s.id === safe.stageId)?.label || safe.stageId;
  const primaryHref = resolvedAuthority?.primaryHealth?.safeHref || 'Unavailable — confirm locally';
  const cpgramsHref = 'https://pgportal.gov.in/';

  const checklistLines = REQUIRED_STEPS_CHECKLIST.map((step) => {
    const done = (safe.completedStepIds || []).includes(step.id);
    return `- [${done ? 'x' : ' '}] Step ${step.step} (${step.requirementType}): ${step.label}`;
  });

  return [
    `# Tail-End Water Access Preparation Sheet`,
    ``,
    `> **Notice:** ${NON_SUBMISSION_NOTICE}`,
    ``,
    `- **Reference Check Date:** ${referenceDate}`,
    `- **Record Type:** ${safe.isSyntheticSample ? 'Synthetic non-PII sample' : 'Local browser draft (not submitted)'}`,
    `- **State / UT:** ${getStateName(safe.stateCode)}`,
    `- **District / Zone:** ${safe.district || 'Not specified'}`,
    `- **Command Area / Canal:** ${safe.commandAreaLabel}`,
    `- **Outlet / Reach Landmark:** ${safe.outletRef}`,
    `- **Issue Category:** ${category}`,
    `- **Observation Date:** ${safe.observationDate}`,
    `- **Masked Receipt Reference:** ${safe.receiptRef || 'None logged yet'}`,
    `- **Local Stage:** ${stage}`,
    ``,
    `## Factual Summary (PII-Scrubbed)`,
    safe.summary,
    ``,
    `## Required Steps Checklist`,
    ...checklistLines,
    ``,
    `## Resolved Official Authority & Sources`,
    `- **Department:** ${resolvedAuthority?.departmentName || 'Verify local irrigation division'}`,
    `- **Primary Portal:** ${primaryHref}`,
    `- **Primary Source Last Verified:** ${resolvedAuthority?.primarySource?.lastVerifiedDate || 'Missing / verify locally'}`,
    `- **Last-Tier Escalation (CPGRAMS):** ${cpgramsHref}`,
    ``,
    `Remember to submit complaints directly through the official authority office or verified portal and retain a stamped/online acknowledgement receipt.`,
  ].join('\n');
}
