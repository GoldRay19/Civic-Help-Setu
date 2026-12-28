import {
  AUTHORITY_TIERS,
  CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  GUIDE_META,
  JURISDICTION_PROFILES,
  NOISE_PATHWAYS,
  NOISE_ZONES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  RULE_BOUNDARIES,
} from './catalog.js';
import {
  hasSensitiveContent,
  redactDraftObject,
  redactGuideText,
  safeOfficialLink,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_MAX_AGE_DAYS,
  isValidIsoDate,
  parseClockMinutes,
  validateCorrectionReport,
  validateSourceRecord,
  validateWindowInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

const BADGE_LABELS = Object.freeze({
  verified: 'VERIFIED',
  outdated: 'OUTDATED',
  incomplete: 'INCOMPLETE',
  conflicting: 'CONFLICT',
  unavailable: 'UNAVAILABLE',
  unverified: 'UNVERIFIED',
});

function daysBetweenIso(olderIso, newerIso) {
  if (!isValidIsoDate(olderIso) || !isValidIsoDate(newerIso)) return null;
  const start = Date.parse(`${olderIso}T00:00:00Z`);
  const end = Date.parse(`${newerIso}T00:00:00Z`);
  return Math.floor((end - start) / MS_PER_DAY);
}

export function evaluateSourceStatus(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const schemaCheck = validateSourceRecord(source);
  const safeUrl = safeOfficialLink(source?.sourceUrl || '');
  const ageDays = daysBetweenIso(source?.lastVerifiedAt, referenceDate);

  let effectiveState = source?.freshnessState || 'unverified';
  if (!schemaCheck.valid || !safeUrl) {
    effectiveState = 'unavailable';
  } else if (ageDays !== null && ageDays < 0) {
    effectiveState = 'conflicting';
  } else if (
    effectiveState === 'verified' &&
    ageDays !== null &&
    ageDays > FRESHNESS_MAX_AGE_DAYS
  ) {
    effectiveState = 'outdated';
  }

  return {
    ...source,
    safeUrl,
    ageDays,
    schemaValid: schemaCheck.valid,
    schemaErrors: schemaCheck.errors,
    effectiveState,
    badgeLabel: BADGE_LABELS[effectiveState] || 'UNVERIFIED',
    isFresh: effectiveState === 'verified',
    isDemo: source?.dataKind === 'illustrative_demo',
  };
}

export function getEvaluatedSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  return OFFICIAL_SOURCES.map((source) => evaluateSourceStatus(source, referenceDate));
}

export function summarizeSourceHealth(referenceDate = DEFAULT_REFERENCE_DATE) {
  const evaluated = getEvaluatedSources(referenceDate);
  const counts = {
    total: evaluated.length,
    official: 0,
    illustrative: 0,
    verified: 0,
    outdated: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    unverified: 0,
  };
  for (const item of evaluated) {
    if (item.isDemo) counts.illustrative += 1;
    else counts.official += 1;
    if (Object.hasOwn(counts, item.effectiveState)) {
      counts[item.effectiveState] += 1;
    }
  }
  return counts;
}

export function filterSources({
  query = '',
  statusFilter = 'all',
  tierFilter = 'all',
  includeDemo = true,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return getEvaluatedSources(referenceDate).filter((item) => {
    if (!includeDemo && item.isDemo) return false;
    if (statusFilter !== 'all' && item.effectiveState !== statusFilter) return false;
    if (tierFilter !== 'all' && item.tier !== tierFilter) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      item.title,
      item.authority,
      item.geography,
      item.ruleVersion,
      item.coverageNote,
      item.badgeLabel,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

function isMinuteNight(minuteOfDay) {
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  return m < 360 || m >= 1320;
}

function rangeTouchesNight(startMin, endMin) {
  if (endMin === null) return isMinuteNight(startMin);
  // Normalize overnight end times past midnight
  const effectiveEnd = endMin < startMin ? endMin + 1440 : endMin;
  // Walk at 1-minute resolution for exact boundary correctness
  for (let m = startMin; m < effectiveEnd; m += 1) {
    if (isMinuteNight(m)) return true;
  }
  return false;
}

function rangeTouchesDay(startMin, endMin) {
  if (endMin === null) return !isMinuteNight(startMin);
  const effectiveEnd = endMin < startMin ? endMin + 1440 : endMin;
  for (let m = startMin; m < effectiveEnd; m += 1) {
    if (!isMinuteNight(m)) return true;
  }
  return false;
}

function rangeTouchesFestivalBand(startMin, endMin) {
  // 22:00 (1320) to 24:00 (1440)
  if (endMin === null) return startMin >= 1320 && startMin < 1440;
  const effectiveEnd = endMin < startMin ? endMin + 1440 : endMin;
  for (let m = startMin; m < effectiveEnd; m += 1) {
    const mod = m % 1440;
    if (mod >= 1320 && mod < 1440) return true;
  }
  return false;
}

export function classifyTimeWindow(input = {}) {
  const validation = validateWindowInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      fieldErrors: validation.fieldErrors,
      classification: 'invalid',
      summary: validation.errors[0] || 'Enter a valid local time.',
      touchesNight: false,
      touchesDay: false,
      touchesFestivalBand: false,
      spansMidnight: false,
      notes: [],
    };
  }

  const startTime = input.startTime.trim();
  const endTime = typeof input.endTime === 'string' ? input.endTime.trim() : '';
  const startMin = parseClockMinutes(startTime, false);
  const endMin = endTime ? parseClockMinutes(endTime, true) : null;
  const spansMidnight = endMin !== null && endMin < startMin;
  const touchesNight = rangeTouchesNight(startMin, endMin);
  const touchesDay = rangeTouchesDay(startMin, endMin);
  const touchesFestivalBand = rangeTouchesFestivalBand(startMin, endMin);

  let classification = 'day';
  if (touchesNight && touchesDay) classification = 'mixed_day_night';
  else if (touchesNight) classification = 'night';

  const notes = [];
  if (spansMidnight) {
    notes.push('Window crosses midnight. Split checks at 24:00 and re-verify rules for the next calendar date.');
  }
  if (classification === 'day') {
    notes.push('Daytime period (06:00–22:00) applies under central Rules. Loudspeakers/PA systems STILL require prior written permission.');
  } else if (classification === 'night') {
    notes.push('Night-time period (22:00–06:00) applies. Loudspeakers, PA systems, and sound-producing instruments are restricted except in closed premises or public emergencies.');
  } else {
    notes.push('Window spans both daytime (06:00–22:00) and night-time (22:00–06:00). Night-time restrictions apply once the clock reaches 22:00.');
  }

  if (touchesFestivalBand) {
    notes.push('Falls partly or wholly inside 22:00–24:00. Under Rule 5(3), a State Government may notify up to 15 festive/cultural days per calendar year — verify your State’s current order; never assume a date is exempt.');
  }

  if (input.pathwayId === 'construction_work' && touchesNight) {
    if (input.zoneId === 'residential') {
      notes.push('Central Rules restrict sound-emitting construction equipment at night in residential areas.');
    } else if (input.zoneId === 'silence_zone') {
      notes.push(
        input.silenceNotified === 'yes'
          ? 'Central Rules restrict sound-emitting construction equipment at night in State-notified silence zones.'
          : 'Silence-zone status is unconfirmed. Under the 2017 Amendment (Rule 3(5) proviso), verify whether the State formally notified this area.',
      );
    } else {
      notes.push('Verify local municipal construction-hour orders and consent conditions for this zone.');
    }
  }

  const labelMap = {
    day: 'Daytime window (06:00–22:00)',
    night: 'Night-time window (22:00–06:00)',
    mixed_day_night: 'Mixed day & night window (crosses 22:00 or 06:00)',
  };

  return {
    ok: true,
    errors: [],
    fieldErrors: {},
    classification,
    label: labelMap[classification],
    eventDate: typeof input.eventDate === 'string' ? input.eventDate.trim() : '',
    startTime,
    endTime,
    touchesNight,
    touchesDay,
    touchesFestivalBand,
    spansMidnight,
    summary: notes[0],
    notes,
  };
}

export function getAdaptiveChecklist({ pathwayId = 'loudspeaker_pa', zoneId = 'residential', isNight = false } = {}) {
  return CHECKLIST_ITEMS.filter((item) => item.pathways.includes(pathwayId)).map((item) => ({
    ...item,
    priority:
      (item.id === 'chk-state-order' && isNight) ||
      (item.id === 'chk-construction-consent' && isNight && (zoneId === 'residential' || zoneId === 'silence_zone')) ||
      item.id === 'chk-date-time' ||
      item.id === 'chk-zone-verify'
        ? 'high'
        : 'standard',
  }));
}

export function resolveNoisePathway({
  stateId = 'IN',
  tierId = 'local_body',
  pathwayId = 'loudspeaker_pa',
  zoneId = 'residential',
  silenceNotified = 'unknown',
  startTime = '',
  endTime = '',
  eventDate = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((item) => item.id === stateId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'OTHER');
  const tier =
    AUTHORITY_TIERS.find((item) => item.id === tierId) || AUTHORITY_TIERS[3];
  const pathway =
    NOISE_PATHWAYS.find((item) => item.id === pathwayId) || NOISE_PATHWAYS[0];
  const zone = NOISE_ZONES.find((item) => item.id === zoneId) || NOISE_ZONES[0];

  const evaluatedMap = new Map(
    getEvaluatedSources(referenceDate).map((item) => [item.id, item]),
  );

  const primarySources = jurisdiction.primarySourceIds
    .map((id) => evaluatedMap.get(id))
    .filter(Boolean);
  const escalationSources = jurisdiction.escalationSourceIds
    .map((id) => evaluatedMap.get(id))
    .filter(Boolean);

  const primaryStates = new Set(primarySources.map((s) => s.effectiveState));
  let jurisdictionHealth = jurisdiction.baselineHealth || 'verified';
  if (primaryStates.has('conflicting')) jurisdictionHealth = 'conflicting';
  else if (primaryStates.has('unavailable')) jurisdictionHealth = 'unavailable';
  else if (primaryStates.has('outdated')) jurisdictionHealth = 'outdated';
  else if (primaryStates.has('incomplete')) jurisdictionHealth = 'incomplete';

  const windowCheck =
    startTime && startTime.trim()
      ? classifyTimeWindow({
          eventDate,
          startTime,
          endTime,
          pathwayId: pathway.id,
          zoneId: zone.id,
          silenceNotified,
        })
      : null;

  const isNight = windowCheck?.ok ? windowCheck.touchesNight : false;
  const ambientLimitDbA = isNight ? zone.nightDbA : zone.dayDbA;
  const publicPlaceLimitDbA = Math.min(
    ambientLimitDbA + RULE_BOUNDARIES.publicPlaceMarginDbA,
    RULE_BOUNDARIES.publicPlaceCapDbA,
  );
  const privatePlaceLimitDbA = ambientLimitDbA + RULE_BOUNDARIES.privatePlaceMarginDbA;

  const cautions = [];
  if (zone.id === 'silence_zone' && silenceNotified !== 'yes') {
    cautions.push(
      silenceNotified === 'no'
        ? 'You marked that this area is NOT formally State-notified. Under the 2017 Amendment Rules (Rule 3(5) proviso), silence-zone limits do not apply automatically — verify the applicable land-use zone (residential/commercial/industrial).'
        : 'Silence-zone notification status is unverified. Per S.O. 2555(E) (2017), proximity to a hospital, school, or court alone does not legally make it a silence zone without formal State Government notification.',
    );
  }
  if (jurisdictionHealth === 'outdated') {
    cautions.push('One or more primary sources for this jurisdiction were last verified over 180 days ago ([OUTDATED]). Re-verify directly on the official portal.');
  } else if (jurisdictionHealth === 'conflicting') {
    cautions.push('Conflicting circulars or local summaries are flagged ([CONFLICT]) for this jurisdiction. Verify the latest signed order before citing a cutoff.');
  } else if (jurisdictionHealth === 'incomplete') {
    cautions.push('State- or district-specific fees, deadlines, or schedules are incomplete ([INCOMPLETE]). Central baseline rules apply; verify local orders directly.');
  }

  let recommendedChannel = jurisdiction.immediateChannel;
  if (pathway.id === 'permission_check') {
    recommendedChannel = `Apply for prior written permission via: ${jurisdiction.designatedAuthority}`;
  } else if (pathway.id === 'recurring_commercial_industrial') {
    recommendedChannel = jurisdiction.recurringChannel;
  }

  return {
    meta: GUIDE_META,
    referenceDate,
    jurisdiction,
    tier,
    pathway,
    zone,
    silenceNotified,
    jurisdictionHealth,
    jurisdictionHealthBadge: BADGE_LABELS[jurisdictionHealth] || 'UNVERIFIED',
    recommendedChannel,
    windowCheck,
    limits: {
      unit: RULE_BOUNDARIES.unit,
      dayDbA: zone.dayDbA,
      nightDbA: zone.nightDbA,
      activePeriod: windowCheck?.ok ? (isNight ? 'night' : 'day') : 'reference_both',
      publicPlaceLimitDbA,
      privatePlaceLimitDbA,
      complaintThresholdDbA: ambientLimitDbA + RULE_BOUNDARIES.complaintExcessDbA,
      note: 'Reference central Schedule limits only. Official enforcement relies on calibrated readings by authorised officers, and stricter State/local orders may apply.',
    },
    feeNote: jurisdiction.permissionFeeNote,
    deadlineNote: jurisdiction.permissionDeadlineNote,
    cautions,
    primarySources,
    escalationSources,
    escalationSteps: ESCALATION_LADDER.map((step) => ({
      ...step,
      source: evaluatedMap.get(step.sourceId) || null,
    })),
    processStages: PROCESS_STAGES,
    checklist: getAdaptiveChecklist({
      pathwayId: pathway.id,
      zoneId: zone.id,
      isNight,
    }),
  };
}

function addDaysIso(isoDate, days) {
  const ts = Date.parse(`${isoDate}T00:00:00Z`) + days * MS_PER_DAY;
  return new Date(ts).toISOString().slice(0, 10);
}

export function getFollowUpMilestones(observationDate) {
  if (!isValidIsoDate(observationDate)) {
    return {
      ok: false,
      error: 'Enter a valid observation or complaint date (YYYY-MM-DD).',
      milestones: [],
      binding: false,
    };
  }
  return {
    ok: true,
    error: '',
    binding: false,
    note: 'Non-binding personal follow-up prompts only — NOT official statutory deadlines and NOT connected to any live complaint tracker.',
    milestones: [
      {
        id: 'm-1',
        dayOffset: 0,
        targetDate: observationDate,
        label: 'Observation / initial report date',
        action: 'Store neutral time-window notes and any official acknowledgement reference privately.',
      },
      {
        id: 'm-2',
        dayOffset: 3,
        targetDate: addDaysIso(observationDate, 3),
        label: 'Prompt: verify receipt / local action',
        action: 'Check the official channel where you submitted (e.g., police station, SPCB/PCC, or helpline).',
      },
      {
        id: 'm-3',
        dayOffset: 10,
        targetDate: addDaysIso(observationDate, 10),
        label: 'Prompt: escalate if recurring or unresolved',
        action: 'Consider writing to the District Magistrate / SDM or SPCB/PCC with factual dates and prior reference.',
      },
      {
        id: 'm-4',
        dayOffset: 30,
        targetDate: addDaysIso(observationDate, 30),
        label: 'Prompt: administrative grievance review',
        action: 'If unresolved, review State CM Helpline / CPGRAMS escalation options or consult legal aid.',
      },
    ],
  };
}

export function buildRedactedSummaryText(plan, checkedDocIds = [], personalNote = '') {
  const safeNote = redactGuideText(personalNote, { max: 500 });
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const lines = [
    GUIDE_META.title,
    '----------------------------------------------------------------',
    `Jurisdiction: ${plan.jurisdiction.label} [${plan.jurisdictionHealthBadge}]`,
    `Authority tier: ${plan.tier.label}`,
    `Pathway: ${plan.pathway.label}`,
    `Zone: ${plan.zone.label} (Day ${plan.limits.dayDbA} / Night ${plan.limits.nightDbA} ${plan.limits.unit})`,
    `Silence zone notified: ${plan.silenceNotified}`,
    `Recommended channel: ${plan.recommendedChannel}`,
    `Fees: ${plan.feeNote}`,
    `Deadlines: ${plan.deadlineNote}`,
    `Reference check date: ${plan.referenceDate}`,
    '',
    'Checklist:',
    ...plan.checklist.map(
      (item) => `[${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}`,
    ),
    '',
    'Official sources:',
    ...plan.primarySources.map(
      (s) => `- ${s.title} [${s.badgeLabel}] (${s.lastVerifiedAt}): ${s.safeUrl}`,
    ),
  ];
  if (safeNote) {
    lines.push('', 'Personal redacted note:', safeNote);
  }
  lines.push('', GUIDE_META.disclaimer);
  return redactGuideText(lines.join('\n'), { max: 6000 });
}

export function buildRedactedExportJson(state, plan) {
  const payload = redactDraftObject({
    guideId: GUIDE_META.id,
    exportedAtDate: plan.referenceDate,
    liveStatusIntegrated: false,
    disclaimer: GUIDE_META.disclaimer,
    selection: {
      stateId: state.stateId,
      tierId: state.tierId,
      pathwayId: state.pathwayId,
      zoneId: state.zoneId,
      silenceNotified: state.silenceNotified,
      eventDate: state.eventDate || '',
      startTime: state.startTime || '',
      endTime: state.endTime || '',
      observationDate: state.observationDate || '',
    },
    checkedChecklistIds: Array.isArray(state.checkedIds) ? state.checkedIds : [],
    personalNote: state.personalNote || '',
    jurisdictionHealth: plan.jurisdictionHealthBadge,
    primarySources: plan.primarySources.map((s) => ({
      id: s.id,
      title: s.title,
      url: s.safeUrl,
      status: s.badgeLabel,
      lastVerifiedAt: s.lastVerifiedAt,
      dataKind: s.dataKind,
    })),
  });
  return JSON.stringify(payload, null, 2);
}

export function buildCorrectionReportDraft(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      fieldErrors: validation.fieldErrors,
      draft: null,
    };
  }

  const combinedText = `${input.geography} ${input.summary}`;
  if (hasSensitiveContent(combinedText)) {
    const message =
      'Potential personal data, credentials, or live complaint references were detected and blocked. Remove names, phone numbers, emails, IDs, coordinates, or case numbers and try again.';
    return {
      ok: false,
      errors: [message],
      fieldErrors: { summary: message },
      blockedSensitive: true,
      draft: null,
    };
  }

  const draft = {
    guideId: GUIDE_META.id,
    createdOn: referenceDate,
    submitted: false,
    deliveryNote:
      'Local unsent draft only. Submit verified updates via a GitHub issue or pull request to src/features/noisePollutionComplaintNavigator/catalog.js.',
    issueType: input.issueType,
    geography: redactGuideText(input.geography, { max: 120, multiline: false }),
    officialUrl: input.officialUrl ? safeOfficialLink(input.officialUrl) : '',
    summary: redactGuideText(input.summary, { max: 1000 }),
  };

  return { ok: true, errors: [], fieldErrors: {}, draft };
}
