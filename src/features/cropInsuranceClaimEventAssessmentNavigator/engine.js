/**
 * @file engine.js
 * @description Pure configurable workflow engine for Issue #7491:
 * Crop insurance claim event and assessment process navigator.
 *
 * Handles:
 * - Source freshness & review-state evaluation (verified, aging, stale, expired,
 *   conflicting, missing, unavailable)
 * - 72-hour individual intimation window & 14-day post-harvest window checks
 * - Jurisdiction-aware workflow resolution with explicit missing/conflicting flags
 * - Strict separation between official source records and unverified community reports
 * - Redacted local timeline & community observation creation
 * - Safe JSON, CSV (CWE-1236 neutralized), and plain-text exports
 */

import {
  ASSESSMENT_TRACK_CATALOG,
  AUTHORITY_LADDER,
  CLAIM_EVENT_CATALOG,
  COMMUNITY_REPORT_SAMPLES,
  EVIDENCE_CHECKLIST_ITEMS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCE_CATALOG,
} from './catalog.js';
import {
  CLAIM_WINDOW_RULES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUSES,
  FRESHNESS_THRESHOLDS_DAYS,
  RECORD_PROVENANCE_TYPES,
  REVIEW_STATES,
  diffDaysBetweenIsoDates,
  isValidIsoDate,
  isValidMaskedRef,
  validateCommunityReportSchema,
  validateTimelineEntrySchema,
} from './schema.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizePlainLine,
  validateOfficialUrl,
} from './privacy.js';

/**
 * Evaluates a source record's freshness and URL safety without ever turning
 * missing, stale, conflicting, or unallowlisted sources into confirmed facts.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: FRESHNESS_STATUSES.MISSING,
      ageDays: null,
      urlCheck: { valid: false, reason: 'missing_source', host: null, url: null },
      isConfirmedFact: false,
      label: 'Missing record',
    };
  }

  if (source.catalogStatus === 'unavailable') {
    return {
      status: FRESHNESS_STATUSES.UNAVAILABLE,
      ageDays: null,
      urlCheck: { valid: false, reason: 'unavailable', host: null, url: null },
      isConfirmedFact: false,
      label: 'Unavailable (not integrated)',
    };
  }

  if (
    source.catalogStatus === 'conflicting' ||
    source.reviewState === REVIEW_STATES.CONFLICTING_DISCLOSURE
  ) {
    const urlCheck = validateOfficialUrl(source.sourceUrl);
    const ageDays = diffDaysBetweenIsoDates(source.lastVerifiedDate, referenceDate);
    return {
      status: FRESHNESS_STATUSES.CONFLICTING,
      ageDays,
      urlCheck,
      isConfirmedFact: false,
      label: 'Conflicting disclosures — verify manually',
    };
  }

  const urlCheck = validateOfficialUrl(source.sourceUrl);
  if (!urlCheck.valid || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: FRESHNESS_STATUSES.MISSING,
      ageDays: null,
      urlCheck,
      isConfirmedFact: false,
      label: !urlCheck.valid
        ? `Missing or unapproved URL (${urlCheck.reason})`
        : 'Missing verification date',
    };
  }

  const ageDays = diffDaysBetweenIsoDates(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: FRESHNESS_STATUSES.CONFLICTING,
      ageDays,
      urlCheck,
      isConfirmedFact: false,
      label: 'Future verification date — needs review',
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS_DAYS.VERIFIED_MAX) {
    return {
      status: FRESHNESS_STATUSES.VERIFIED,
      ageDays,
      urlCheck,
      isConfirmedFact: source.reviewState === REVIEW_STATES.REVIEWED,
      label: `Verified (${ageDays}d ago)`,
    };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS_DAYS.AGING_MAX) {
    return {
      status: FRESHNESS_STATUSES.AGING,
      ageDays,
      urlCheck,
      isConfirmedFact: false,
      label: `Aging (${ageDays}d ago — schedule check)`,
    };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS_DAYS.STALE_MAX) {
    return {
      status: FRESHNESS_STATUSES.STALE,
      ageDays,
      urlCheck,
      isConfirmedFact: false,
      label: `Stale (${ageDays}d ago — re-verify)`,
    };
  }
  return {
    status: FRESHNESS_STATUSES.EXPIRED,
    ageDays,
    urlCheck,
    isConfirmedFact: false,
    label: `Expired (${ageDays}d ago — do not treat as current)`,
  };
}

/**
 * Evaluates whether the citizen's loss event falls within the 72-hour individual
 * intimation window (or does not use individual 72-hour intimation).
 */
export function computeIntimationWindowStatus({
  eventConfig,
  eventDate = '',
  harvestDate = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  if (!eventConfig) {
    return {
      mode: 'unknown',
      status: 'missing',
      headline: 'Event type not selected',
      detail: 'Choose a claim event type to see applicable intimation deadlines.',
      postHarvestWarning: null,
    };
  }

  if (!eventConfig.requiresIndividualIntimation) {
    return {
      mode: 'area_or_index',
      status: 'not_individual_72h',
      headline: 'No individual 72-hour loss intimation required',
      detail:
        'This event is normally assessed at the Insurance Unit / weather-station level after official notification. Keep dated notes to verify whether an official trigger notice is issued.',
      postHarvestWarning: null,
    };
  }

  if (!eventDate) {
    return {
      mode: 'individual',
      status: 'missing_date',
      headline: '72-hour intimation window applies (event date not entered)',
      detail:
        'Enter the loss event date to check urgency. Submit intimation via NCIP App, KRPH 14447, bank, or local agriculture office within 72 hours.',
      postHarvestWarning: null,
    };
  }

  if (!isValidIsoDate(eventDate)) {
    return {
      mode: 'individual',
      status: 'invalid_date',
      headline: 'Invalid event date',
      detail: 'Use a valid YYYY-MM-DD calendar date to evaluate the 72-hour window.',
      postHarvestWarning: null,
    };
  }

  const daysElapsed = diffDaysBetweenIsoDates(eventDate, referenceDate);
  if (daysElapsed === null || daysElapsed < 0) {
    return {
      mode: 'individual',
      status: 'future_or_conflicting',
      headline: 'Event date is in the future relative to reference date',
      detail: 'Verify the loss event date and reference date before relying on deadline guidance.',
      postHarvestWarning: null,
    };
  }

  let postHarvestWarning = null;
  if (eventConfig.maxPostHarvestDays) {
    if (!harvestDate) {
      postHarvestWarning =
        `Post-harvest coverage is generally limited to ${CLAIM_WINDOW_RULES.POST_HARVEST_DRYING_MAX_DAYS} days after harvest while cut-and-spread in the field. Enter harvest date to double-check.`;
    } else if (!isValidIsoDate(harvestDate)) {
      postHarvestWarning = 'Harvest date format is invalid (expected YYYY-MM-DD).';
    } else {
      const gap = diffDaysBetweenIsoDates(harvestDate, eventDate);
      if (gap === null || gap < 0) {
        postHarvestWarning =
          'Harvest date is after the loss event date — check for conflicting dates.';
      } else if (gap > eventConfig.maxPostHarvestDays) {
        postHarvestWarning =
          `Loss occurred ${gap} days after harvest, which exceeds the standard ${eventConfig.maxPostHarvestDays}-day cut-and-spread window. Confirm state notification exceptions before assuming coverage.`;
      } else {
        postHarvestWarning =
          `Loss occurred ${gap} day(s) after harvest (within the standard ${eventConfig.maxPostHarvestDays}-day cut-and-spread window).`;
      }
    }
  }

  if (daysElapsed <= 3) {
    return {
      mode: 'individual',
      status: 'within_window',
      daysElapsed,
      headline: `Within/near 72-hour intimation window (${daysElapsed}d since event date)`,
      detail:
        'Act immediately using NCIP App, KRPH 14447, bank, or Block Agriculture Office and save the docket acknowledgement ID. Offline bank/office intakes must be forwarded within 48 hours under guideline norms.',
      postHarvestWarning,
    };
  }

  return {
    mode: 'individual',
    status: 'past_window',
    daysElapsed,
    headline: `Likely past 72-hour window (${daysElapsed}d since event date)`,
    detail:
      'Individual claim intimation may be rejected or disputed if late. Check whether an area-wide trigger (mid-season adversity or end-of-season yield shortfall) or a state extension circular applies — never assume automatic acceptance.',
    postHarvestWarning,
  };
}

/**
 * Resolves a complete, configurable claim event & assessment plan for the citizen.
 */
export function resolveClaimAssessmentPlan({
  stateCode = 'IN',
  eventTypeId = 'localized_calamity',
  seasonId = 'kharif',
  enrolmentType = 'unsure',
  eventDate = '',
  harvestDate = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.code === stateCode) ||
    JURISDICTION_PROFILES.find((item) => item.code === 'OTHER');

  const eventConfig =
    CLAIM_EVENT_CATALOG.find((item) => item.id === eventTypeId) ||
    CLAIM_EVENT_CATALOG[0];

  const assessmentTrack =
    ASSESSMENT_TRACK_CATALOG.find((item) => item.id === eventConfig.assessmentTrackId) ||
    ASSESSMENT_TRACK_CATALOG[0];

  const evaluatedSources = OFFICIAL_SOURCE_CATALOG.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));

  const relevantSourceIds = new Set([
    ...(jurisdiction.officialSourceIds || []),
    ...(eventConfig.officialSourceIds || []),
  ]);

  const linkedSources = evaluatedSources.filter((src) => relevantSourceIds.has(src.id));

  const uncertaintyAlerts = [];
  if (jurisdiction.coverageStatus === 'missing') {
    uncertaintyAlerts.push({
      severity: 'warning',
      title: 'State-specific rules unavailable',
      detail:
        'This State/UT does not have a verified profile in this catalog. Baseline PMFBY rules shown below are NOT confirmed state law.',
    });
  }
  if (jurisdiction.coverageStatus === 'non_pmfby_variation') {
    uncertaintyAlerts.push({
      severity: 'warning',
      title: `Non-PMFBY state variation: ${jurisdiction.schemeModel}`,
      detail: jurisdiction.stateVariationSummary,
    });
  }
  if (enrolmentType === 'unsure') {
    uncertaintyAlerts.push({
      severity: 'info',
      title: 'Enrolment type unconfirmed',
      detail:
        'Check your bank/KCC debit receipt (loanee) or CSC/NCIP receipt (non-loanee) to verify whether your crop and plot were actually insured for the season.',
    });
  }
  if (seasonId === 'unknown' || seasonId === 'zaid_summer') {
    uncertaintyAlerts.push({
      severity: 'info',
      title: 'Season notification requires confirmation',
      detail:
        'Not all crops or summer/Zaid seasons are notified in every district. Verify the official district season notification before filing.',
    });
  }

  for (const src of linkedSources) {
    if (src.freshness.status === FRESHNESS_STATUSES.CONFLICTING) {
      uncertaintyAlerts.push({
        severity: 'conflict',
        title: `Conflicting disclosure: ${src.title}`,
        detail: src.conflictNote || src.freshness.label,
      });
    } else if (src.freshness.status === FRESHNESS_STATUSES.UNAVAILABLE) {
      uncertaintyAlerts.push({
        severity: 'warning',
        title: `Unavailable record: ${src.title}`,
        detail: src.summary,
      });
    } else if (
      src.freshness.status === FRESHNESS_STATUSES.STALE ||
      src.freshness.status === FRESHNESS_STATUSES.EXPIRED ||
      src.freshness.status === FRESHNESS_STATUSES.MISSING
    ) {
      uncertaintyAlerts.push({
        severity: 'warning',
        title: `Source needs verification (${src.freshness.status}): ${src.title}`,
        detail: `${src.freshness.label}. Do not rely on this entry without checking the official portal or local office.`,
      });
    }
  }

  const deadlineStatus = computeIntimationWindowStatus({
    eventConfig,
    eventDate,
    harvestDate,
    referenceDate,
  });

  const checklist = EVIDENCE_CHECKLIST_ITEMS.filter(
    (item) => item.eventTypes.includes('all') || item.eventTypes.includes(eventConfig.id),
  );

  const workflowSteps = [
    {
      stepNumber: 1,
      id: 'confirm-scheme',
      title: 'Confirm active scheme & notified crop',
      status: jurisdiction.coverageStatus === 'missing' ? 'uncertain' : 'action_required',
      detail: `${jurisdiction.schemeModel}. ${jurisdiction.distinctReliefChannelNote}`,
    },
    {
      stepNumber: 2,
      id: 'check-intimation',
      title: eventConfig.requiresIndividualIntimation
        ? 'Log 72-hour individual loss intimation'
        : 'Track official area / weather trigger notification',
      status:
        deadlineStatus.status === 'past_window'
          ? 'warning'
          : deadlineStatus.status === 'within_window'
            ? 'urgent'
            : 'info',
      detail: deadlineStatus.headline,
    },
    {
      stepNumber: 3,
      id: 'assessment-process',
      title: `Follow assessment track: ${assessmentTrack.title}`,
      status: 'action_required',
      detail: assessmentTrack.whoAssesses,
    },
    {
      stepNumber: 4,
      id: 'collect-metadata-proof',
      title: 'Preserve dated metadata & acknowledgements',
      status: 'action_required',
      detail: assessmentTrack.transparencyNote,
    },
    {
      stepNumber: 5,
      id: 'escalate-if-stalled',
      title: 'Escalate via DGRC → SGRC → External Remedies if stalled',
      status: 'info',
      detail:
        'Use KRPH 14447 first, then District Magistrate-chaired DGRC, State Agriculture Secretary-chaired SGRC, and CPGRAMS/RTI/DLSA as needed.',
    },
  ];

  const mappedAuthorities = AUTHORITY_LADDER.map((tier) => ({
    ...tier,
    applicableNote:
      tier.tier === 1 && !eventConfig.requiresIndividualIntimation
        ? 'Individual 72-hour loss intimation is usually not required for this area/index event, but KRPH 14447 can clarify whether a notification was published.'
        : tier.role,
  }));

  return {
    jurisdiction,
    eventConfig,
    assessmentTrack,
    deadlineStatus,
    workflowSteps,
    mappedAuthorities,
    linkedSources,
    checklist,
    uncertaintyAlerts,
    hasConfirmedStateProfile:
      jurisdiction.coverageStatus === 'baseline' ||
      jurisdiction.coverageStatus === 'state_verified_partial',
    referenceDate,
  };
}

/**
 * Summarizes provenance, freshness, and review states across all official sources.
 */
export function evaluateReviewQueueSummary(referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: OFFICIAL_SOURCE_CATALOG.length,
    verified: 0,
    aging: 0,
    stale: 0,
    expired: 0,
    conflicting: 0,
    missing: 0,
    unavailable: 0,
    needsHumanReview: 0,
  };

  for (const source of OFFICIAL_SOURCE_CATALOG) {
    const f = evaluateSourceFreshness(source, referenceDate);
    if (f.status in counts) counts[f.status] += 1;
    if (
      source.reviewState !== REVIEW_STATES.REVIEWED ||
      f.status !== FRESHNESS_STATUSES.VERIFIED
    ) {
      counts.needsHumanReview += 1;
    }
  }
  return counts;
}

/**
 * Filters ONLY official catalog sources (never includes community reports).
 */
export function filterOfficialSources({
  stateCode = 'ALL',
  freshnessFilter = 'ALL',
  reviewFilter = 'ALL',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedQuery = sanitizePlainLine(query, 80).toLowerCase();
  return OFFICIAL_SOURCE_CATALOG.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
    provenance: RECORD_PROVENANCE_TYPES.OFFICIAL_GUIDELINE,
    isCommunityReport: false,
  })).filter((src) => {
    if (stateCode !== 'ALL' && src.jurisdictionCode !== 'IN' && src.jurisdictionCode !== stateCode) {
      return false;
    }
    if (freshnessFilter !== 'ALL' && src.freshness.status !== freshnessFilter) {
      return false;
    }
    if (reviewFilter !== 'ALL' && src.reviewState !== reviewFilter) {
      return false;
    }
    if (normalizedQuery) {
      const hay = `${src.title} ${src.publisher} ${src.summary} ${src.ruleVersion}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Filters ONLY unverified community reports (strictly separated from official sources).
 */
export function filterCommunityReports({
  localReports = [],
  stateCode = 'ALL',
  eventTypeId = 'ALL',
} = {}) {
  const safeLocal = Array.isArray(localReports)
    ? localReports.filter((r) => validateCommunityReportSchema(r).valid)
    : [];
  const combined = [...safeLocal, ...COMMUNITY_REPORT_SAMPLES];
  return combined.filter((report) => {
    if (stateCode !== 'ALL' && report.stateCode !== stateCode) return false;
    if (eventTypeId !== 'ALL' && report.eventTypeId !== eventTypeId) return false;
    return true;
  });
}

/**
 * Creates a sanitized, redacted local claim timeline entry (`officiallyConfirmed: false`).
 */
export function createLocalTimelineEntry(rawInput) {
  const safeMaskedRef = sanitizePlainLine(rawInput?.maskedRef || '', 32).toUpperCase();
  const safeUnit = redactSensitiveText(
    sanitizePlainLine(rawInput?.insuranceUnitLabel || '', 80),
  );
  const safeNotes = redactSensitiveText(
    sanitizePlainLine(rawInput?.notes || '', 600),
  );
  const safeAck = redactSensitiveText(
    sanitizePlainLine(rawInput?.acknowledgementRef || '', 40),
  );

  const entry = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    maskedRef: safeMaskedRef,
    stateCode: sanitizePlainLine(rawInput?.stateCode || 'IN', 8).toUpperCase(),
    eventTypeId: sanitizePlainLine(rawInput?.eventTypeId || 'localized_calamity', 48),
    stageId: sanitizePlainLine(rawInput?.stageId || 'event_identified', 40),
    eventDate: sanitizePlainLine(rawInput?.eventDate || '', 10),
    intimationDate: sanitizePlainLine(rawInput?.intimationDate || '', 10),
    followUpDueDate: sanitizePlainLine(rawInput?.followUpDueDate || '', 10),
    approxAreaHa:
      rawInput?.approxAreaHa === '' || rawInput?.approxAreaHa === undefined
        ? ''
        : String(rawInput.approxAreaHa).trim(),
    insuranceUnitLabel: safeUnit.sanitized,
    acknowledgementRef: safeAck.sanitized,
    notes: safeNotes.sanitized,
    provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isCommunityReport: false,
    officiallyConfirmed: false,
  };

  if (!isValidMaskedRef(entry.maskedRef)) {
    return {
      ok: false,
      errors: [
        'Masked local reference must be 3-32 chars (A-Z, 0-9, -, _) with fewer than 10 digits.',
      ],
      entry: null,
      redactions: [],
    };
  }

  const validation = validateTimelineEntrySchema(entry);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      entry: null,
      redactions: [],
    };
  }

  return {
    ok: true,
    errors: [],
    entry,
    redactions: [...safeUnit.redactions, ...safeAck.redactions, ...safeNotes.redactions],
  };
}

/**
 * Creates a sanitized, unverified community observation strictly segregated from
 * official records (`isCommunityReport: true`, `officiallyConfirmed: false`).
 */
export function createLocalCommunityReport(rawInput) {
  const safeArea = redactSensitiveText(
    sanitizePlainLine(rawInput?.unitAreaHint || '', 80),
  );
  const safeSummary = redactSensitiveText(
    sanitizePlainLine(rawInput?.summary || '', 500),
  );

  const report = {
    id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    stateCode: sanitizePlainLine(rawInput?.stateCode || 'IN', 8).toUpperCase(),
    eventTypeId: sanitizePlainLine(rawInput?.eventTypeId || 'localized_calamity', 48),
    observedDate: sanitizePlainLine(rawInput?.observedDate || '', 10),
    unitAreaHint: safeArea.sanitized,
    summary: safeSummary.sanitized,
    isCommunityReport: true,
    isIllustrativeSample: false,
    provenance: RECORD_PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
    officiallyConfirmed: false,
  };

  const validation = validateCommunityReportSchema(report);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      report: null,
      redactions: [],
    };
  }

  return {
    ok: true,
    errors: [],
    report,
    redactions: [...safeArea.redactions, ...safeSummary.redactions],
  };
}

/**
 * Generates a plain-text redacted summary separating official guidance vs
 * user-entered entries vs unverified community reports.
 */
export function buildRedactedCaseSummary({ plan, entries = [], communityReports = [] }) {
  const lines = [
    'CROP INSURANCE CLAIM EVENT & ASSESSMENT NAVIGATOR (#7491)',
    'NOTICE: Independent citizen aid — NOT an official government filing, legal advice, or claim confirmation.',
    `Reference Date: ${plan?.referenceDate || DEFAULT_REFERENCE_DATE}`,
    `Jurisdiction: ${plan?.jurisdiction?.name || 'Unknown'} (${plan?.jurisdiction?.code || 'N/A'})`,
    `Scheme Model: ${plan?.jurisdiction?.schemeModel || 'Unknown'}`,
    `Event Type: ${plan?.eventConfig?.label || 'Not selected'}`,
    `Assessment Track: ${plan?.assessmentTrack?.title || 'Not selected'}`,
    `Intimation Check: ${plan?.deadlineStatus?.headline || 'Not evaluated'}`,
    '',
    '--- OFFICIAL SOURCE PROVENANCE (WITH FRESHNESS & REVIEW STATE) ---',
  ];

  for (const src of plan?.linkedSources || []) {
    lines.push(
      `- ${src.title} | freshness=${src.freshness.status} | review=${src.reviewState} | verified=${src.lastVerifiedDate || 'missing'} | url=${src.freshness.urlCheck.valid ? src.sourceUrl : 'UNAVAILABLE/UNVERIFIED'}`,
    );
  }

  lines.push('', '--- USER-ENTERED LOCAL TIMELINE (NOT OFFICIALLY CONFIRMED) ---');
  if (!entries.length) {
    lines.push('- No local timeline entries saved.');
  } else {
    for (const e of entries) {
      lines.push(
        `- [${e.maskedRef}] ${e.eventDate} | ${e.stateCode} | ${e.eventTypeId} | stage=${e.stageId} | provenance=${e.provenance} | note=${e.notes || '(none)'}`,
      );
    }
  }

  lines.push('', '--- UNVERIFIED COMMUNITY REPORTS (SEPARATE FROM OFFICIAL RULES) ---');
  const localOnly = communityReports.filter((r) => !r.isIllustrativeSample);
  if (!localOnly.length) {
    lines.push('- No user-submitted local community notes saved.');
  } else {
    for (const r of localOnly) {
      lines.push(
        `- ${r.observedDate} | ${r.stateCode} | ${r.eventTypeId} | UNVERIFIED | ${r.summary}`,
      );
    }
  }

  return lines.join('\n');
}

export function exportAsJson({ plan, entries = [], communityReports = [] }) {
  return JSON.stringify(
    {
      schemaVersion: 1,
      tool: 'crop-insurance-claim-event-assessment-navigator',
      issueRef: '#7491',
      disclaimer:
        'User-entered notes and unverified community reports are strictly separated from official references and are NOT officially confirmed.',
      generatedAt: new Date().toISOString(),
      selectedJurisdiction: {
        code: plan?.jurisdiction?.code,
        name: plan?.jurisdiction?.name,
        coverageStatus: plan?.jurisdiction?.coverageStatus,
      },
      selectedEvent: plan?.eventConfig?.id,
      deadlineStatus: plan?.deadlineStatus?.status,
      officialSources: (plan?.linkedSources || []).map((s) => ({
        id: s.id,
        title: s.title,
        freshness: s.freshness.status,
        reviewState: s.reviewState,
        lastVerifiedDate: s.lastVerifiedDate || null,
        validOfficialUrl: s.freshness.urlCheck.valid ? s.sourceUrl : null,
      })),
      userEnteredEntries: entries.map((e) => ({
        ...e,
        officiallyConfirmed: false,
      })),
      unverifiedCommunityReports: communityReports
        .filter((r) => !r.isIllustrativeSample)
        .map((r) => ({
          ...r,
          isCommunityReport: true,
          provenance: RECORD_PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
          officiallyConfirmed: false,
        })),
    },
    null,
    2,
  );
}

export function exportAsCsv(entries = []) {
  const headers = [
    'maskedRef',
    'stateCode',
    'eventTypeId',
    'stageId',
    'eventDate',
    'intimationDate',
    'followUpDueDate',
    'approxAreaHa',
    'insuranceUnitLabel',
    'acknowledgementRef',
    'provenance',
    'officiallyConfirmed',
    'notes',
  ];
  const rows = [headers.map(neutralizeCsvCell).join(',')];
  for (const e of entries) {
    rows.push(
      headers
        .map((key) =>
          neutralizeCsvCell(key === 'officiallyConfirmed' ? 'false' : (e[key] ?? '')),
        )
        .join(','),
    );
  }
  return rows.join('\n');
}

export function exportAsText(payload) {
  return buildRedactedCaseSummary(payload);
}
