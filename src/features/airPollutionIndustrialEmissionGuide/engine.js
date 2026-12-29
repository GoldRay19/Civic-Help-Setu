/**
 * @file engine.js
 * @description Pure logic for source freshness auditing, state-aware regulator
 * routing, monitoring data interpretation (observation vs verified violation),
 * checklist readiness, privacy-safe draft generation, and exports (#7316).
 */

import {
  EMISSION_CATEGORY_META,
  FACILITY_SCALE_META,
  FOLLOW_UP_STAGE_META,
  GUIDE_META,
  MONITORING_SOURCES_GUIDE,
  NAAQS_2009_STANDARDS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactCivicNote,
  safeHttpsUrl,
  sanitizeFollowUpForStorage,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  STALE_THRESHOLD_DAYS,
  isValidIsoDate,
  validateCorrectionDraft,
  validateFollowUpEntry,
  validateMonitoringCheckInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates source freshness and transparency status relative to `referenceDate`.
 * Never invents missing dates or silently treats conflicting/unavailable sources as verified.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing',
      label: 'Missing Source',
      symbol: '[MISS]',
      ageDays: null,
      needsCaution: true,
      summary: 'Source record is missing or invalid.',
    };
  }

  const safeUrl = safeHttpsUrl(source.sourceUrl);
  const declaredStatus = source.dataStatus || 'verified';

  if (declaredStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Unavailable Link',
      symbol: '[UNAVAIL]',
      ageDays: null,
      needsCaution: true,
      summary: 'No valid official HTTPS link is currently available. Use the office/RTI fallback.',
    };
  }

  if (declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting Records',
      symbol: '[CONFLICT]',
      ageDays: isValidIsoDate(source.lastVerifiedDate) && isValidIsoDate(referenceDate)
        ? Math.floor((toUtcMs(referenceDate) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY)
        : null,
      needsCaution: true,
      summary: 'Official notices or jurisdictions appear to conflict. Verify with the latest dated order.',
    };
  }

  if (declaredStatus === 'expired' || declaredStatus === 'superseded') {
    return {
      status: declaredStatus,
      label: declaredStatus === 'expired' ? 'Expired' : 'Superseded',
      symbol: declaredStatus === 'expired' ? '[EXP]' : '[OLD-VER]',
      ageDays: isValidIsoDate(source.lastVerifiedDate) && isValidIsoDate(referenceDate)
        ? Math.floor((toUtcMs(referenceDate) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY)
        : null,
      needsCaution: true,
      summary: 'This source has been marked expired or replaced. Confirm the active version before relying on it.',
    };
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'incomplete',
      label: 'Missing Verification Date',
      symbol: '[NO-DATE]',
      ageDays: null,
      needsCaution: true,
      summary: 'Verification date is missing or invalid; treat freshness as unconfirmed.',
    };
  }

  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays = Math.floor((toUtcMs(effectiveRef) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY);

  if (ageDays < 0) {
    return {
      status: 'incomplete',
      label: 'Date Ahead of Reference',
      symbol: '[CHECK]',
      ageDays,
      needsCaution: true,
      summary: `Source date (${source.lastVerifiedDate}) is after reference date (${effectiveRef}). Verify reference date.`,
    };
  }

  if (declaredStatus === 'stale' || ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d)`,
      symbol: '[STALE]',
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day review window). Confirm link and rules on the portal.`,
    };
  }

  return {
    status: 'verified',
    label: `Verified (${ageDays}d ago)`,
    symbol: '[OK]',
    ageDays,
    needsCaution: false,
    summary: `Checked within the ${STALE_THRESHOLD_DAYS}-day window (last verified ${source.lastVerifiedDate}).`,
  };
}

export function getSourceById(sourceId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const found = OFFICIAL_SOURCES.find((item) => item.id === sourceId);
  if (!found) return null;
  return {
    ...found,
    safeUrl: safeHttpsUrl(found.sourceUrl),
    freshness: evaluateSourceFreshness(found, referenceDate),
  };
}

export function getEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE, filters = {}) {
  const { tier = 'all', status = 'all', query = '', includeEdgeCases = true } = filters;
  const q = String(query || '').trim().toLowerCase();

  return OFFICIAL_SOURCES.filter((item) => {
    if (!includeEdgeCases && item.dataKind === 'illustrative_edge_case') return false;
    if (tier !== 'all' && item.tier !== tier) return false;
    return true;
  })
    .map((item) => ({
      ...item,
      safeUrl: safeHttpsUrl(item.sourceUrl),
      freshness: evaluateSourceFreshness(item, referenceDate),
    }))
    .filter((item) => {
      if (status === 'caution' && !item.freshness.needsCaution) return false;
      if (status !== 'all' && status !== 'caution' && item.freshness.status !== status) return false;
      if (!q) return true;
      const haystack = `${item.title} ${item.authority} ${item.geography} ${item.caveat}`.toLowerCase();
      return haystack.includes(q);
    });
}

export function summarizeSourcesHealth(sources = []) {
  const summary = {
    total: sources.length,
    verified: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    incomplete: 0,
    expiredOrSuperseded: 0,
    needsCaution: 0,
  };
  for (const src of sources) {
    const status = src.freshness?.status;
    if (status === 'verified') summary.verified += 1;
    else if (status === 'stale') summary.stale += 1;
    else if (status === 'unavailable' || status === 'missing') summary.unavailable += 1;
    else if (status === 'conflicting') summary.conflicting += 1;
    else if (status === 'incomplete') summary.incomplete += 1;
    else if (status === 'expired' || status === 'superseded') summary.expiredOrSuperseded += 1;
    if (src.freshness?.needsCaution) summary.needsCaution += 1;
  }
  return summary;
}

/**
 * State-aware jurisdiction routing for industrial air emission complaints.
 */
export function resolveRegulatorRoute({
  stateId = 'maharashtra',
  emissionCategory = 'stack_plume',
  facilityScale = 'unknown_facility',
  inNcrZone = false,
  hasAcuteSymptoms = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = STATE_PROFILES.find((item) => item.id === stateId) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const category = EMISSION_CATEGORY_META.find((item) => item.id === emissionCategory) || EMISSION_CATEGORY_META[0];
  const scale = FACILITY_SCALE_META.find((item) => item.id === facilityScale) || FACILITY_SCALE_META[3];

  const isNcrActive = Boolean(state.alwaysNcr || (state.ncrEligible && inNcrZone));
  const isEmergency = Boolean(category.emergency || hasAcuteSymptoms);

  const primarySource = getSourceById(state.primarySourceId, referenceDate);
  const cpcbSource = getSourceById('src-cpcb-main', referenceDate);
  const caqmSource = getSourceById('src-caqm', referenceDate);
  const ocemsSource = getSourceById('src-cpcb-ocems', referenceDate);
  const cpgramsSource = getSourceById('src-cpgrams', referenceDate);
  const ngtSource = getSourceById('src-ngt', referenceDate);

  const routingNotes = [];
  const nextSteps = [];
  const linkedSources = [];

  let primaryAuthority = `${state.boardName} (${state.boardCode}) — Regional Office`;
  let secondaryAuthority = `${cpcbSource?.authority || 'CPCB'} / District Collector (DM/SDM)`;

  if (emissionCategory === 'open_industrial_waste') {
    primaryAuthority = 'Urban Local Body / Industrial Estate Authority & SPCB Regional Office';
    secondaryAuthority = `${state.boardName} (${state.boardCode})`;
    routingNotes.push(
      'Open burning inside or adjacent to estates often splits responsibility between the municipal body/estate authority and the SPCB. Report both to avoid bounce-backs.'
    );
  } else if (emissionCategory === 'monitoring_disclosure_gap') {
    primaryAuthority = `${state.boardName} (${state.boardCode}) PIO / Regional Office & CPCB OCEMS Cell`;
    secondaryAuthority = 'DARPG CPGRAMS (for routed grievance) / RTI Act, 2005';
    routingNotes.push(
      'A missing or offline OCEMS/CAAQMS feed is a data gap—not automatic proof of violation. Request uptime logs, calibration status, and latest inspection report.'
    );
    if (ocemsSource) linkedSources.push(ocemsSource);
  } else if (isEmergency) {
    primaryAuthority = 'Emergency Services (Dial 112 / Fire) + District Magistrate (DM/SDM) + SPCB Regional Office';
    secondaryAuthority = 'State Factory Inspectorate / Disaster Management Authority';
    routingNotes.push(
      'Acute chemical odour, gas leak, or breathing/eye symptoms are an immediate safety emergency. Evacuate upwind and call 112 before completing any online form.'
    );
  }

  if (isNcrActive) {
    routingNotes.push(
      'NCR / adjoining-area CAQM override active: Commission for Air Quality Management (CAQM) directions and active GRAP stages apply alongside state board rules.'
    );
    if (caqmSource) linkedSources.unshift(caqmSource);
    if (!isEmergency && emissionCategory !== 'open_industrial_waste') {
      secondaryAuthority = `CAQM (NCR) & CPCB`;
    }
  }

  if (facilityScale === 'red_17_category') {
    routingNotes.push(
      'Large / Red / 17-category industries are typically subject to stricter consent conditions and OCEMS continuous stack monitoring requirements. Check CPCB OCEMS and PARIVESH EC disclosures.'
    );
    if (ocemsSource && !linkedSources.some((s) => s.id === ocemsSource.id)) {
      linkedSources.push(ocemsSource);
    }
  }

  if (state.id === 'other_state_ut') {
    routingNotes.push(
      'State-specific portal verification is missing for this selection. Start from CPCB’s official directory or CPGRAMS rather than relying on third-party websites.'
    );
  }

  if (primarySource?.freshness?.needsCaution) {
    routingNotes.push(
      `Source caution: ${primarySource.title} is marked "${primarySource.freshness.label}". Re-verify the active complaint URL before submitting.`
    );
  }

  if (primarySource) linkedSources.push(primarySource);
  if (cpcbSource && !linkedSources.some((s) => s.id === cpcbSource.id)) linkedSources.push(cpcbSource);
  if (cpgramsSource) linkedSources.push(cpgramsSource);
  if (ngtSource) linkedSources.push(ngtSource);

  if (isEmergency) {
    nextSteps.push('Move upwind to fresh air and dial 112 immediately if anyone experiences irritation, dizziness, or coughing.');
  }
  nextSteps.push(`Check ${state.boardCode} official portal for the Regional Office covering your industrial area.`);
  if (isNcrActive) {
    nextSteps.push('Verify active GRAP restrictions and complaint orders on caqm.nic.in.');
  }
  nextSteps.push('Prepare a privacy-safe observation note (date, time, wind direction, landmark) without trespassing.');
  nextSteps.push('Save any portal acknowledgement number privately for follow-up; do not publish it in public posts.');
  nextSteps.push('If no action-taken report is disclosed after reasonable follow-up, escalate via SPCB HQ, CPGRAMS, or RTI.');

  return {
    state,
    category,
    scale,
    isNcrActive,
    isEmergency,
    primaryAuthority,
    secondaryAuthority,
    estateAuthorityNote: state.estateAuthorityNote,
    feeAndSlaNote: state.feeAndSlaNote,
    portalHint: state.portalHint,
    relevantLaw: category.relevantLaw,
    routingNotes,
    nextSteps,
    linkedSources,
    lastVerifiedDate: primarySource?.lastVerifiedDate || '',
    dataFreshnessStatus: primarySource?.freshness?.status || 'missing',
  };
}

/**
 * Interprets citizen observations vs monitoring data vs formal regulatory orders.
 * Strictly refuses to label observations or unverified sensors as verified violations.
 */
export function classifyMonitoringEvidence(input) {
  const validation = validateMonitoringCheckInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors };
  }

  const {
    sourceType,
    qualityState,
    pollutant = 'PM2.5',
    readingValue = '',
    averagingConfirmed = false,
    meteorologyChecked = false,
    officialOrderConfirmed = false,
    isShowCauseOnly = false,
    repeatedPattern = false,
  } = input;

  const sourceGuide = MONITORING_SOURCES_GUIDE.find((s) => s.id === sourceType) || MONITORING_SOURCES_GUIDE[0];
  const standardRef = NAAQS_2009_STANDARDS.find((s) => s.pollutant === pollutant) || null;

  const numericReading = readingValue === '' || readingValue === null || readingValue === undefined
    ? null
    : Number(readingValue);

  let ambientContextNote = '';
  if (numericReading !== null && standardRef) {
    const thresholds24h = {
      'PM2.5': 60,
      PM10: 100,
      SO2: 80,
      NO2: 80,
      CO: 2, // 8-hr mg/m3
      O3: 100, // 8-hr ug/m3
      NH3: 400,
      Pb: 1.0,
    };
    const limit = thresholds24h[pollutant];
    if (typeof limit === 'number') {
      const unit = pollutant === 'CO' ? 'mg/m³' : 'µg/m³';
      ambientContextNote = numericReading > limit
        ? `Entered value (${numericReading} ${unit}) is numerically above the NAAQS 2009 short-term ambient reference (${limit} ${unit}). Remember: a single instant reading cannot be compared directly to a 24h/8h average, and ambient air does not identify a single factory.`
        : `Entered value (${numericReading} ${unit}) is at or below the NAAQS 2009 short-term ambient reference (${limit} ${unit}). Short-term plumes or odours can still occur between averaging windows.`;
    }
  }

  const limitations = [...sourceGuide.limitations];
  if (!averagingConfirmed && sourceType !== 'visual_plume' && sourceType !== 'official_inspection_report') {
    limitations.push('Averaging window (1h / 8h / 24h) is unconfirmed — comparing raw spikes to NAAQS limits is invalid.');
  }
  if (!meteorologyChecked && sourceType !== 'official_inspection_report') {
    limitations.push('Wind direction, humidity, fog, and background traffic/burning sources are not checked.');
  }

  // Case 1: Missing, offline, stale, conflicting, or unverified metadata
  if (
    qualityState === 'maintenance_or_offline' ||
    qualityState === 'missing_metadata' ||
    qualityState === 'conflicting_readings' ||
    qualityState === 'stale_expired'
  ) {
    return {
      valid: true,
      outcome: 'data_gap_or_conflict',
      label: 'Data Gap / Unverified / Conflicting Record',
      symbol: '[GAP]',
      isVerifiedViolation: false,
      summary:
        'Missing, offline, stale, or conflicting data CANNOT prove either a violation or compliance. Log the gap and request official verification, calibration history, or inspection records.',
      recommendedAction:
        'Screenshot the timestamped gap/conflict and ask the SPCB Regional Office (or RTI PIO) for uptime logs and manual sampling results.',
      limitations,
      ambientContextNote,
      sourceGuide,
      standardRef,
    };
  }

  // Case 2: Only an official inspection/lab report + direction/order confirms a violation
  if (sourceType === 'official_inspection_report' && officialOrderConfirmed && qualityState === 'valid_calibrated') {
    if (isShowCauseOnly) {
      return {
        valid: true,
        outcome: 'indicative_signal',
        label: 'Alleged Non-Compliance (Show-Cause Notice Pending Reply)',
        symbol: '[NOTICE]',
        isVerifiedViolation: false,
        summary:
          'A show-cause notice records alleged non-compliance and seeks the unit’s reply. It is NOT yet a final violation finding or closure order — track the final order and follow-up inspection.',
        recommendedAction:
          'Record the notice date privately and watch for the regulator’s final direction, remediation status, or penalty order.',
        limitations,
        ambientContextNote,
        sourceGuide,
        standardRef,
      };
    }

    return {
      valid: true,
      outcome: 'regulator_verified_violation',
      label: 'Regulator-Documented Finding / Violation (Check Current Status)',
      symbol: '[OFFICIAL]',
      isVerifiedViolation: true,
      summary:
        'Based on your confirmation of an official SPCB/CPCB/CAQM inspection lab report or final statutory direction order, this qualifies as a regulator-documented finding. Always verify the order is current and not stayed/superseded.',
      recommendedAction:
        'Track compliance deadline, official Action-Taken Report (ATR), and any appeals or NGT proceedings on the regulator portal.',
      limitations,
      ambientContextNote,
      sourceGuide,
      standardRef,
    };
  }

  // Case 3: Visual plume or uncalibrated/low-cost sensor — NEVER a verified violation
  if (sourceType === 'visual_plume' || sourceType === 'low_cost_sensor' || qualityState === 'uncalibrated_or_indicative') {
    return {
      valid: true,
      outcome: repeatedPattern ? 'indicative_signal' : 'observation_only',
      label: repeatedPattern
        ? 'Indicative Pattern — Worth Reporting for Inspection (Not a Verified Violation)'
        : 'Citizen Observation Only (Not a Verified Violation)',
      symbol: repeatedPattern ? '[PATTERN]' : '[OBS]',
      isVerifiedViolation: false,
      summary: repeatedPattern
        ? 'Repeated visual plumes or indicative sensor peaks show a pattern worth reporting so authorities can inspect and run certified sampling. Still NOT a legally verified violation.'
        : 'Visual/odour sightings and uncalibrated sensors document when and where you noticed an issue, but cannot measure statutory compliance or prove a legal violation.',
      recommendedAction:
        'Note date, time, wind direction, and landmark safely from public space, then submit a factual inspection request to your SPCB/PCC Regional Office.',
      limitations,
      ambientContextNote,
      sourceGuide,
      standardRef,
    };
  }

  // Case 4: Valid CAAQMS / NAMP / OCEMS data without final official violation order
  return {
    valid: true,
    outcome: 'indicative_signal',
    label: 'Official Monitoring Signal (Needs Attribution & Regulator Review)',
    symbol: '[SIGNAL]',
    isVerifiedViolation: false,
    summary:
      'Calibrated CAAQMS, NAMP, or OCEMS data is stronger than visual observation, but still requires averaging-window verification, meteorology/source attribution, or an official SPCB inspection before constituting a verified legal violation.',
    recommendedAction:
      'Attach the timestamped reading (with unit and station name) and request an official SPCB check of stack conditions and CTO compliance.',
    limitations,
    ambientContextNote,
    sourceGuide,
    standardRef,
  };
}

/**
 * Validates, sanitizes, and creates a local-only follow-up record.
 */
export function createFollowUpEntry(rawInput, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateFollowUpEntry(rawInput);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, entry: null, redactedFields: [] };
  }

  const redactedFields = Array.from(
    new Set([
      ...detectSensitivePatterns(rawInput.shortLabel || ''),
      ...detectSensitivePatterns(rawInput.areaHint || ''),
      ...detectSensitivePatterns(rawInput.publicObservationNotes || ''),
    ])
  );

  const sanitized = sanitizeFollowUpForStorage({
    ...rawInput,
    id: rawInput.id || `air-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    observedDate: rawInput.observedDate || referenceDate,
    updatedAt: referenceDate,
  });

  return { valid: true, errors: [], entry: sanitized, redactedFields };
}

export function buildComplaintDraftText({
  route,
  shortLabel = '',
  areaHint = '',
  observedDate = DEFAULT_REFERENCE_DATE,
  timeWindow = '',
  windDirection = '',
  observationNotes = '',
  checkedChecklistIds = [],
}) {
  const safeLabel = redactCivicNote(shortLabel || 'Industrial emission observation', { max: 100, multiline: false });
  const safeArea = redactCivicNote(areaHint || '[General industrial zone / ward landmark]', { max: 120, multiline: false });
  const safeTime = redactCivicNote(timeWindow || 'Not recorded', { max: 80, multiline: false });
  const safeWind = redactCivicNote(windDirection || 'Not observed', { max: 60, multiline: false });
  const safeNotes = redactCivicNote(observationNotes || 'Observed from safe public road. Please inspect and verify CTO/stack compliance.', { max: 600, multiline: true });

  return [
    'LOCAL-ONLY DRAFT — NOT SUBMITTED TO ANY GOVERNMENT PORTAL',
    'Civic Help Setu (Independent Informational Guide — Not affiliated with any government agency)',
    '----------------------------------------------------------------------',
    `Jurisdiction: ${route?.state?.name || 'Not selected'} (${route?.state?.boardCode || 'SPCB/PCC'})`,
    `NCR / CAQM Scope: ${route?.isNcrActive ? 'Yes (check active GRAP orders)' : 'No / Not indicated'}`,
    `Suggested Primary Authority: ${route?.primaryAuthority || 'SPCB/PCC Regional Office'}`,
    `Emission Category: ${route?.category?.label || 'Not selected'}`,
    `Facility Scale: ${route?.scale?.label || 'Unknown'}`,
    '',
    `Subject: Request for Inspection — ${safeLabel}`,
    `General Area (no house/flat number): ${safeArea}`,
    `Date Observed: ${isValidIsoDate(observedDate) ? observedDate : 'Not recorded'}`,
    `Time / Frequency: ${safeTime}`,
    `Approximate Wind Direction: ${safeWind}`,
    '',
    'Factual Observation (Citizen Observation — Not a Verified Violation):',
    safeNotes,
    '',
    `Checklist items marked ready: ${checkedChecklistIds.length}`,
    '',
    'Privacy note: Personal contact details, Aadhaar/PAN, exact home GPS, and vehicle plates are redacted here. Add contact details ONLY inside the official government portal if required.',
    `Rule version: ${GUIDE_META.ruleVersion} | Last reviewed: ${GUIDE_META.lastReviewedDate}`,
  ].join('\n');
}

export function exportFollowUpAsJson(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      exportedAt: referenceDate,
      guide: 'Air Pollution Industrial Emission Complaint and Monitoring Guide (#7316)',
      ruleVersion: GUIDE_META.ruleVersion,
      notice: 'Local-only privacy-safe records. Not verified government submissions.',
      entries: entries.map(sanitizeFollowUpForStorage),
    },
    null,
    2
  );
}

export function exportFollowUpAsCsv(entries = []) {
  const headers = [
    'ID',
    'Short Label',
    'General Area',
    'State',
    'NCR Zone',
    'Category',
    'Facility Scale',
    'Stage',
    'Observed Date',
    'Next Review Date',
    'Monitoring Evidence',
    'Data Kind',
    'Notes (Redacted)',
  ];

  const rows = entries.map((entry) => {
    const clean = sanitizeFollowUpForStorage(entry);
    const stageLabel = FOLLOW_UP_STAGE_META.find((s) => s.id === clean.stage)?.label || clean.stage;
    return [
      clean.id,
      clean.shortLabel,
      clean.areaHint,
      clean.stateId,
      clean.inNcrZone ? 'Yes' : 'No',
      clean.emissionCategory,
      clean.facilityScale,
      stageLabel,
      clean.observedDate,
      clean.nextReviewDate,
      clean.monitoringEvidenceType,
      clean.dataKind,
      clean.publicObservationNotes,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function buildCorrectionReportDraft(rawDraft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateCorrectionDraft(rawDraft);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draftText: '' };
  }
  const safeUrl = rawDraft.officialUrl ? safeHttpsUrl(rawDraft.officialUrl) : '';
  const safeNote = redactCivicNote(rawDraft.note, { max: 600, multiline: true });

  const draftText = [
    'SOURCE REVIEW / CORRECTION DRAFT (LOCAL ONLY — NOT SENT)',
    `Guide: Air Pollution Industrial Emission Complaint & Monitoring Guide (#7316)`,
    `Rule version: ${GUIDE_META.ruleVersion} | Prepared on: ${referenceDate}`,
    `Issue type: ${rawDraft.issueType}`,
    `Affected source / state: ${redactCivicNote(rawDraft.sourceId || 'General', { max: 80, multiline: false })}`,
    `Official reference URL: ${safeUrl || 'Not provided / unavailable'}`,
    '',
    'Description (redacted):',
    safeNote,
    '',
    'Next step: Share this sanitized note in a GitHub issue on Civic Help Setu (after double-checking no personal info is included).',
  ].join('\n');

  return { valid: true, errors: [], draftText };
}
