import {
  ACCESSIBILITY_FIELD_LABELS,
  DISRUPTION_TYPES,
  JURISDICTION_LABELS,
  NATIONAL_CHANNELS,
  PASSENGER_GROUPS,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactGuideText,
  sanitizeOfficialUrl,
  sanitizePublicHelplineHref,
} from './privacy.js';
import {
  ALLOWED_ACCESSIBILITY_FIELD_KEYS,
  DEFAULT_REFERENCE_DATE,
  REVIEW_WINDOW_DAYS,
  STALE_THRESHOLD_DAYS,
  isValidIsoDate,
} from './schema.js';

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetweenIsoDates(fromIso, toIso = DEFAULT_REFERENCE_DATE) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  return Math.round((toUtcMs(toIso) - toUtcMs(fromIso)) / 86400000);
}

export function evaluateSourceFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const sourceStatus = record?.sourceStatus || record?.dataStatus || 'incomplete';
  const contactStatus = record?.contactStatus || 'verify_locally';
  const lastVerifiedDate = typeof record?.lastVerifiedDate === 'string' ? record.lastVerifiedDate.trim() : '';
  const url = record?.officialSourceUrl ?? record?.url ?? '';
  const safeUrl = sanitizeOfficialUrl(url);
  const ageDays = lastVerifiedDate ? daysBetweenIsoDates(lastVerifiedDate, referenceDate) : null;

  const isUnavailable = sourceStatus === 'unavailable' || contactStatus === 'unavailable';
  const isOutdatedFlag = sourceStatus === 'outdated' || contactStatus === 'outdated';
  const isMissingDate = !lastVerifiedDate || !isValidIsoDate(lastVerifiedDate);
  const isFutureDate = ageDays !== null && ageDays < 0;
  const isOverdueStale = ageDays !== null && ageDays > STALE_THRESHOLD_DAYS;
  const isReviewDue = ageDays !== null && ageDays > REVIEW_WINDOW_DAYS && ageDays <= STALE_THRESHOLD_DAYS;
  const isMissingUrl = !safeUrl;

  if (isUnavailable) {
    return {
      status: 'unavailable',
      ageDays,
      safeUrl,
      isStale: true,
      isOutdatedContact: contactStatus === 'outdated',
      isUnavailable: true,
      isMissingDate,
      isFutureDate,
      label: 'Source unavailable',
      explanation:
        'This station-specific official source could not be verified or retrieved. Use official national channels (139, RailMadad, NTES, 112) instead of relying on guesses.',
    };
  }

  if (isFutureDate) {
    return {
      status: 'future_date',
      ageDays,
      safeUrl,
      isStale: true,
      isOutdatedContact: isOutdatedFlag,
      isUnavailable: false,
      isMissingDate: false,
      isFutureDate: true,
      label: 'Invalid future verification date',
      explanation: `The verification date (${lastVerifiedDate}) is after reference date ${referenceDate}. Re-verify this record.`,
    };
  }

  if (isOutdatedFlag || sourceStatus === 'stale' || isOverdueStale) {
    const reason = isOverdueStale
      ? `Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day limit).`
      : 'Marked outdated pending official re-verification.';
    return {
      status: isOutdatedFlag ? 'outdated' : 'stale',
      ageDays,
      safeUrl,
      isStale: true,
      isOutdatedContact: isOutdatedFlag || isOverdueStale,
      isUnavailable: false,
      isMissingDate,
      isFutureDate: false,
      label: isOutdatedFlag ? 'Outdated contact — do not rely on' : `Stale (${ageDays ?? 'unknown'}d)`,
      explanation: `${reason} Do not publish or rely on old local phone numbers; check 139 or the official zonal portal.`,
    };
  }

  if (isMissingDate) {
    return {
      status: 'missing_date',
      ageDays: null,
      safeUrl,
      isStale: true,
      isOutdatedContact: false,
      isUnavailable: false,
      isMissingDate: true,
      isFutureDate: false,
      label: 'Missing verification date',
      explanation: 'No valid last-verified date is recorded. Treat this entry as unverified until dated against an official source.',
    };
  }

  if (isMissingUrl) {
    return {
      status: 'incomplete',
      ageDays,
      safeUrl: '',
      isStale: true,
      isOutdatedContact: false,
      isUnavailable: false,
      isMissingDate: false,
      isFutureDate: false,
      label: 'Missing official HTTPS URL',
      explanation: 'A valid public HTTPS official source URL is missing. Verify through indianrailways.gov.in or 139.',
    };
  }

  if (sourceStatus === 'incomplete') {
    return {
      status: 'incomplete',
      ageDays,
      safeUrl,
      isStale: false,
      isOutdatedContact: false,
      isUnavailable: false,
      isMissingDate: false,
      isFutureDate: false,
      label: 'Incomplete details',
      explanation: 'Official portal link is present, but station-level accessibility or welfare details are incomplete.',
    };
  }

  if (isReviewDue) {
    return {
      status: 'review_due',
      ageDays,
      safeUrl,
      isStale: false,
      isOutdatedContact: false,
      isUnavailable: false,
      isMissingDate: false,
      isFutureDate: false,
      label: `Review due (${ageDays}d)`,
      explanation: `Last verified ${ageDays} days ago (within ${STALE_THRESHOLD_DAYS}-day limit, past ${REVIEW_WINDOW_DAYS}-day review target). Confirm before travelling.`,
    };
  }

  return {
    status: 'verified',
    ageDays,
    safeUrl,
    isStale: false,
    isOutdatedContact: false,
    isUnavailable: false,
    isMissingDate: false,
    isFutureDate: false,
    label: `Portal verified (${lastVerifiedDate})`,
    explanation: `Official source URL verified ${ageDays} day(s) ago. Station-level staff availability is still NOT live-verified.`,
  };
}

export function evaluateAccessibilityDetails(station) {
  const details = station?.accessibilityDetails && typeof station.accessibilityDetails === 'object'
    ? station.accessibilityDetails
    : {};

  const verifiedFields = [];
  const unverifiedFields = [];
  const missingFields = [];
  const unavailableFields = [];

  for (const key of ALLOWED_ACCESSIBILITY_FIELD_KEYS) {
    const entry = details[key];
    const label = ACCESSIBILITY_FIELD_LABELS[key]?.en || key;
    if (!entry || entry.status === 'missing') {
      missingFields.push({ key, label, note: entry?.note || 'No verified official detail recorded.' });
    } else if (entry.status === 'unavailable') {
      unavailableFields.push({ key, label, note: entry.note || 'Source currently unavailable.' });
    } else if (entry.status === 'verified' && (entry.sourceId || sanitizeOfficialUrl(entry.sourceUrl))) {
      verifiedFields.push({ key, label, note: entry.note || 'Verified by official source.' });
    } else {
      unverifiedFields.push({
        key,
        label,
        note: entry?.note || 'Station-level status not independently verified here.',
      });
    }
  }

  const hasMissingDetails = missingFields.length > 0 || unavailableFields.length > 0;
  let status = 'unverified';
  let summary = 'Official station-level accessibility locations are not yet verified here. Confirm on arrival or via 139.';

  if (verifiedFields.length === ALLOWED_ACCESSIBILITY_FIELD_KEYS.length) {
    status = 'verified';
    summary = 'All listed accessibility items cite official sources (live operational status still not guaranteed).';
  } else if (verifiedFields.length > 0) {
    status = 'verified_partial';
    summary = `${verifiedFields.length} of ${ALLOWED_ACCESSIBILITY_FIELD_KEYS.length} accessibility items verified; remaining items must be confirmed locally.`;
  } else if (missingFields.length > 0 || unavailableFields.length > 0) {
    status = 'missing';
    summary = `${missingFields.length + unavailableFields.length} of ${ALLOWED_ACCESSIBILITY_FIELD_KEYS.length} accessibility details are missing or unavailable. Do not assume facilities are present or absent without official confirmation.`;
  }

  return {
    status,
    totalCount: ALLOWED_ACCESSIBILITY_FIELD_KEYS.length,
    verifiedCount: verifiedFields.length,
    unverifiedCount: unverifiedFields.length,
    missingCount: missingFields.length,
    unavailableCount: unavailableFields.length,
    verifiedFields,
    unverifiedFields,
    missingFields,
    unavailableFields,
    hasMissingDetails,
    summary,
  };
}

export function evaluateStationRecord(station, referenceDate = DEFAULT_REFERENCE_DATE) {
  const freshness = evaluateSourceFreshness(station, referenceDate);
  const accessibility = evaluateAccessibilityDetails(station);
  const warnings = [];

  if (!station?.covered) {
    warnings.push({
      code: 'OUT_OF_SCOPE',
      severity: 'warning',
      message: 'Outside Indian Railways jurisdiction. Helpline 139 and RailMadad do not govern this operator; check the local operator portal.',
    });
  }
  if (freshness.isUnavailable) {
    warnings.push({
      code: 'SOURCE_UNAVAILABLE',
      severity: 'error',
      message: 'Official station source is unavailable. Use verified national fallback channels only.',
    });
  } else if (freshness.isOutdatedContact) {
    warnings.push({
      code: 'OUTDATED_CONTACT',
      severity: 'warning',
      message: 'Local station contact is outdated and intentionally withheld. Use 139 or the official zonal portal.',
    });
  } else if (freshness.isMissingDate || freshness.isFutureDate) {
    warnings.push({
      code: 'INVALID_SOURCE_DATE',
      severity: 'warning',
      message: freshness.explanation,
    });
  } else if (freshness.isStale) {
    warnings.push({
      code: 'STALE_SOURCE',
      severity: 'warning',
      message: freshness.explanation,
    });
  }

  if (accessibility.hasMissingDetails) {
    warnings.push({
      code: 'MISSING_ACCESSIBILITY_DETAILS',
      severity: 'warning',
      message: accessibility.summary,
    });
  }

  const channels = (station?.channelIds || [])
    .map((id) => NATIONAL_CHANNELS.find((ch) => ch.id === id))
    .filter(Boolean)
    .map((ch) => ({
      ...ch,
      safeUrl: sanitizeOfficialUrl(ch.url),
      safeTelHref: sanitizePublicHelplineHref(ch.telHref),
    }));

  return {
    station,
    jurisdictionLabel: JURISDICTION_LABELS[station?.jurisdiction] || 'Unclassified jurisdiction',
    freshness,
    accessibility,
    channels,
    warnings,
    safeSourceUrl: freshness.safeUrl,
    staffAvailabilityClaim: 'Not live-verified — never assume desk staffing or working lifts/ramps without official confirmation.',
  };
}

export function searchStations(stations = [], filters = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const query = typeof filters.query === 'string' ? filters.query.trim().toLowerCase() : '';
  const zoneCode = typeof filters.zoneCode === 'string' ? filters.zoneCode.trim().toUpperCase() : 'ALL';
  const passengerGroup = typeof filters.passengerGroup === 'string' ? filters.passengerGroup : 'all';
  const statusFilter = typeof filters.statusFilter === 'string' ? filters.statusFilter : 'all';
  const includeExamples = filters.includeExamples !== false;

  const evaluated = stations.map((stn) => evaluateStationRecord(stn, referenceDate));

  return evaluated.filter((item) => {
    const { station, freshness, accessibility } = item;
    if (!includeExamples && station.dataKind === 'illustrative_edge_case') {
      return false;
    }
    if (zoneCode && zoneCode !== 'ALL' && String(station.zoneCode).toUpperCase() !== zoneCode) {
      return false;
    }
    if (passengerGroup && passengerGroup !== 'all' && !(station.supportedGroups || []).includes(passengerGroup)) {
      return false;
    }
    if (statusFilter === 'verified' && !(station.covered && freshness.status === 'verified')) {
      return false;
    }
    if (statusFilter === 'stale_or_outdated' && !(freshness.isOutdatedContact || freshness.status === 'stale' || freshness.status === 'outdated' || freshness.isMissingDate || freshness.isFutureDate)) {
      return false;
    }
    if (statusFilter === 'missing_accessibility' && !accessibility.hasMissingDetails) {
      return false;
    }
    if (statusFilter === 'unavailable' && !freshness.isUnavailable) {
      return false;
    }
    if (statusFilter === 'out_of_scope' && station.covered) {
      return false;
    }
    if (query) {
      const haystack = [
        station.code,
        station.name,
        station.city,
        station.state,
        station.zoneCode,
        station.zoneName,
        station.division,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function getDisruptionActionPlan({
  disruptionType = 'major_delay',
  passengerGroup = 'stranded_passengers',
  stationEvaluation = null,
  language = 'en',
} = {}) {
  const disruption = DISRUPTION_TYPES.find((item) => item.id === disruptionType) || DISRUPTION_TYPES[0];
  const group = PASSENGER_GROUPS.find((item) => item.id === passengerGroup) || PASSENGER_GROUPS[0];
  const isHi = language === 'hi';

  const baseSteps = isHi ? [...group.stepsHi] : [...group.stepsEn];
  const caveats = [
    isHi
      ? 'यह गाइड लाइव ट्रेन स्थिति, स्टाफ उपलब्धता या प्रतीक्षा समय की गारंटी नहीं देती।'
      : 'This guide does not guarantee live train status, staff availability, wheelchair stock, or response timelines.',
  ];

  if (stationEvaluation && !stationEvaluation.station.covered) {
    caveats.unshift(
      isHi
        ? 'यह स्टेशन भारतीय रेल क्षेत्राधिकार से बाहर है; 139 और RailMadad इस पर लागू नहीं होते।'
        : 'This station is outside Indian Railways scope; 139 and RailMadad do not apply here.',
    );
  }
  if (stationEvaluation?.freshness?.isUnavailable) {
    caveats.unshift(
      isHi
        ? 'चयनित स्टेशन का आधिकारिक स्रोत अनुपलब्ध है। राष्ट्रीय हेल्पलाइन (139 / 112) और NTES उपयोग करें।'
        : 'Selected station official source is unavailable. Use verified national fallback channels (139 / 112) and NTES.',
    );
  }
  if (stationEvaluation?.freshness?.isOutdatedContact) {
    caveats.unshift(
      isHi
        ? 'पुराने स्थानीय संपर्क नंबर हटा दिए गए हैं; केवल 139 या आधिकारिक ज़ोनल पोर्टल पर भरोसा करें।'
        : 'Outdated local contact numbers are withheld. Use only 139 or the official zonal portal.',
    );
  }
  if (stationEvaluation?.accessibility?.hasMissingDetails) {
    caveats.unshift(
      isHi
        ? 'सुलभता विवरण अधूरे हैं; लिफ्ट, रैंप या सहायता डेस्क की पुष्टि सीधे स्टेशन पर करें।'
        : 'Accessibility details are missing for this record; confirm lifts, ramps, toilets, and help desks directly at the station.',
    );
  }

  return {
    disruptionLabel: isHi ? disruption.labelHi : disruption.labelEn,
    groupLabel: isHi ? group.labelHi : group.labelEn,
    summary: isHi ? group.summaryHi : group.summaryEn,
    steps: baseSteps,
    caveats,
    recommendedChannels: (stationEvaluation?.channels || NATIONAL_CHANNELS).map((ch) => ({
      id: ch.id,
      name: ch.name,
      number: ch.number,
      safeUrl: sanitizeOfficialUrl(ch.url),
      safeTelHref: sanitizePublicHelplineHref(ch.telHref),
      hoursNote: ch.hoursNote,
    })),
  };
}

export function buildEmergencyCardText({
  stationEvaluation = null,
  passengerGroup = 'stranded_passengers',
  disruptionType = 'major_delay',
  meetingPointNote = '',
  language = 'en',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const plan = getDisruptionActionPlan({ disruptionType, passengerGroup, stationEvaluation, language });
  const safeNote = redactGuideText(meetingPointNote, { max: 240, multiline: true });
  const station = stationEvaluation?.station;

  const lines = [
    language === 'hi'
      ? 'रेलवे स्टेशन आपातकालीन सहायता कार्ड (गैर-सरकारी / निजी)'
      : 'RAILWAY STATION EMERGENCY ASSISTANCE CARD (INDEPENDENT / NON-OFFICIAL)',
    `Date prepared: ${referenceDate}`,
    station
      ? `Station: ${station.name} (${station.code}) — ${station.zoneName} (${station.zoneCode})`
      : 'Station: Not selected (general national Indian Railways guidance)',
    stationEvaluation
      ? `Source status: ${stationEvaluation.freshness.label} | Last verified: ${station.lastVerifiedDate || 'Missing'}`
      : `Reference date: ${referenceDate}`,
    `Disruption: ${plan.disruptionLabel}`,
    `Passenger group: ${plan.groupLabel}`,
    '',
    'OFFICIAL CHANNELS (verify locally; staff availability not guaranteed):',
    '- 139 (RailMadad / Indian Railways — Press 1 medical/security, Press 5 Divyangjan, Press * executive)',
    '- 112 (ERSS — Police / Ambulance / Fire / Disaster)',
    '- 1098 (Child Helpline — 24x7 toll-free)',
    '- 14567 (Elderline — published hours 8 AM–8 PM daily)',
    '- NTES: https://enquiry.indianrail.gov.in/',
    '- RailMadad: https://railmadad.indianrailways.gov.in/',
    stationEvaluation?.safeSourceUrl ? `- Official zonal portal: ${stationEvaluation.safeSourceUrl}` : '- Official zonal portal: Unavailable',
    '',
    'KEY STEPS:',
    ...plan.steps.map((step, idx) => `${idx + 1}. ${step}`),
  ];

  if (safeNote) {
    lines.push('', `PERSONAL NOTE (REDACTED FOR PRIVACY): ${safeNote}`);
  }

  lines.push(
    '',
    'LIMITATION: Do not write PNR, UDID/disability certificate numbers, medical diagnoses, phone numbers, or OTPs on shared copies. Civic Help Setu is not affiliated with Indian Railways.',
  );

  return lines.join('\n');
}

export function exportStationsToCsv(evaluatedStations = []) {
  const headers = [
    'Code',
    'Station Name',
    'Zone',
    'Jurisdiction',
    'Data Kind',
    'Source Status',
    'Last Verified Date',
    'Accessibility Status',
    'Official HTTPS URL',
    'Live Staff Claim',
  ];
  const rows = evaluatedStations.map((item) => [
    item.station.code,
    item.station.name,
    `${item.station.zoneName} (${item.station.zoneCode})`,
    item.jurisdictionLabel,
    item.station.dataKind,
    item.freshness.label,
    item.station.lastVerifiedDate || 'MISSING',
    item.accessibility.status,
    item.safeSourceUrl || 'UNAVAILABLE',
    'No live availability claimed',
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => neutralizeCsvCell(cell)).join(','))
    .join('\n');
}

export function buildGapReportDraft(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeStation = redactGuideText(input.stationCode || '', { max: 80, multiline: false });
  const safeDescription = redactGuideText(input.description || '', { max: 600, multiline: true });
  const safeUrl = sanitizeOfficialUrl(input.officialUrl || '');
  const category = input.issueCategory || 'missing_accessibility_detail';

  return [
    'DATA GAP REPORT — Emergency Railway Station Assistance Guide (#8126)',
    `Prepared on: ${referenceDate}`,
    `Station / code: ${safeStation}`,
    `Category: ${category}`,
    `Official HTTPS reference: ${safeUrl || 'Not provided'}`,
    '',
    'Summary (redacted for privacy):',
    safeDescription,
    '',
    'Note: Review against official Indian Railways / Zonal portals before updating catalog.js. Do not include personal passenger data.',
  ].join('\n');
}
