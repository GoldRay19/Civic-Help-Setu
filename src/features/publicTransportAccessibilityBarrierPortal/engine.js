/**
 * @file engine.js
 * @description Pure domain logic for freshness evaluation, jurisdiction routing
 * across Central/State/District/Local-Body levels, conflict detection,
 * document checklists, draft validation, safe exports, and correction reports (#6897, #6917).
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildPublicSafeProjection,
  detectSensitiveData,
  escapeCsvCell,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeAuditDraftForStorage,
  sanitizeCorrectionNote,
} from './privacy.js';
import {
  BARRIER_CATEGORIES,
  CORRECTION_REPORT_URL,
  FRESHNESS_STATUSES,
  REFERENCE_DATE_ISO,
  SCOPE_DISCLAIMER,
  STALE_AFTER_DAYS,
  TRANSPORT_MODES,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Evaluates source freshness transparently. Missing URLs, declared conflicts,
 * incomplete metadata, and stale verification dates (>180 days) are surfaced
 * explicitly rather than hidden behind a "verified" badge.
 */
export function computeFreshnessState(source, referenceDate = REFERENCE_DATE_ISO) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      badge: FRESHNESS_STATUSES.unavailable,
      ageDays: null,
      hasSafeUrl: false,
      reason: 'Source metadata is missing.',
    };
  }

  const safeUrl = safeHttpsUrl(source.sourceUrl);
  const verifiedDt = parseIsoDate(source.lastVerifiedDate);
  const refDt = parseIsoDate(referenceDate) || parseIsoDate(REFERENCE_DATE_ISO);
  const ageDays =
    verifiedDt && refDt ? Math.floor((refDt.getTime() - verifiedDt.getTime()) / MS_PER_DAY) : null;

  if (source.declaredStatus === 'unavailable') {
    return {
      status: 'unavailable',
      badge: FRESHNESS_STATUSES.unavailable,
      ageDays,
      hasSafeUrl: Boolean(safeUrl),
      reason: source.verificationNote || 'No live official URL is currently available.',
    };
  }

  if (source.declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      badge: FRESHNESS_STATUSES.conflicting,
      ageDays,
      hasSafeUrl: Boolean(safeUrl),
      reason: source.verificationNote || 'Conflicting notices or rule versions detected.',
    };
  }

  if (source.declaredStatus === 'incomplete' || !source.issuingAuthority || !source.applicableGeography) {
    return {
      status: 'incomplete',
      badge: FRESHNESS_STATUSES.incomplete,
      ageDays,
      hasSafeUrl: Boolean(safeUrl),
      reason: source.verificationNote || 'Required provenance fields are incomplete.',
    };
  }

  if (!safeUrl) {
    return {
      status: 'unavailable',
      badge: FRESHNESS_STATUSES.unavailable,
      ageDays,
      hasSafeUrl: false,
      reason: 'No valid HTTPS official source URL is recorded.',
    };
  }

  if (source.declaredStatus === 'outdated' || ageDays === null || ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'outdated',
      badge: FRESHNESS_STATUSES.outdated,
      ageDays,
      hasSafeUrl: true,
      reason:
        ageDays !== null && ageDays > STALE_AFTER_DAYS
          ? `Last verified ${ageDays} days ago (threshold: ${STALE_AFTER_DAYS} days).`
          : source.verificationNote || 'Verification date is outdated or missing.',
    };
  }

  if (ageDays < 0) {
    return {
      status: 'incomplete',
      badge: FRESHNESS_STATUSES.incomplete,
      ageDays,
      hasSafeUrl: true,
      reason: 'Recorded verification date is in the future and needs review.',
    };
  }

  return {
    status: 'verified',
    badge: FRESHNESS_STATUSES.verified,
    ageDays,
    hasSafeUrl: true,
    reason: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
  };
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function enrichSource(sourceId, referenceDate = REFERENCE_DATE_ISO) {
  const source = getSourceById(sourceId);
  if (!source) return null;
  const safeUrl = safeHttpsUrl(source.sourceUrl);
  return {
    ...source,
    safeUrl,
    shareableUrl: safeShareableHttpsUrl(source.sourceUrl),
    freshness: computeFreshnessState(source, referenceDate),
  };
}

export function getStateProfile(stateId) {
  return (
    STATE_PROFILES.find((item) => item.id === stateId) ||
    STATE_PROFILES.find((item) => item.id === 'other_incomplete')
  );
}

/**
 * Resolves the 4-tier authority matrix (Local Body, District, State/UT, Central)
 * and point-of-use reliability alerts for the resident's decision-point answers.
 */
export function resolveJurisdictionRoute(rawAnswers = {}, referenceDate = REFERENCE_DATE_ISO) {
  const answers = {
    stateId: rawAnswers.stateId || 'maharashtra',
    areaType: rawAnswers.areaType || 'metro_city',
    transportMode: rawAnswers.transportMode || 'bus_stop_shelter',
    barrierCategory: rawAnswers.barrierCategory || 'step_free_access',
    operatorType: rawAnswers.operatorType || 'public_undertaking',
    urgency: rawAnswers.urgency || 'routine_audit',
    hasPreviousRef: Boolean(rawAnswers.hasPreviousRef),
    disagreementObserved: Boolean(rawAnswers.disagreementObserved),
  };

  const state = getStateProfile(answers.stateId);
  const modeMeta = TRANSPORT_MODES.find((m) => m.id === answers.transportMode) || TRANSPORT_MODES[1];
  const barrierMeta =
    BARRIER_CATEGORIES.find((b) => b.id === answers.barrierCategory) || BARRIER_CATEGORIES[0];

  const isRail = answers.transportMode === 'rail_station_coach';
  const isMetro = answers.transportMode === 'metro_rapid_transit';
  const isFootpathOrStop =
    answers.transportMode === 'bus_stop_shelter' ||
    answers.transportMode === 'pedestrian_last_mile' ||
    answers.transportMode === 'paratransit_interchange';

  const localBodyLabel = isRail
    ? 'Station Master / Divisional Railway Manager (DRM) Helpdesk'
    : isMetro
      ? `Metro Station Controller / Accessibility Desk (${state.metroBodies})`
      : answers.areaType === 'rural_block'
        ? 'Gram Panchayat / Block Office & nearest Bus Depot Manager'
        : answers.operatorType === 'private_contracted'
          ? `Contracted Operator Supervisor + Municipal/STU Contract Officer`
          : isFootpathOrStop
            ? 'Ward Engineering Desk / Urban Local Body (or PWD for highway stops)'
            : `Local Bus Depot Manager (${state.busOperators})`;

  const localSource = isRail
    ? enrichSource('src_central_railmadad', referenceDate)
    : answers.stateId === 'delhi' && answers.transportMode === 'city_bus_fleet'
      ? enrichSource('src_state_dl_dtc', referenceDate)
      : answers.stateId === 'tamil_nadu' && answers.transportMode === 'city_bus_fleet'
        ? enrichSource('src_state_tn_mtc', referenceDate)
        : answers.stateId === 'kerala' && answers.transportMode === 'city_bus_fleet'
          ? enrichSource('src_state_kl_rtc', referenceDate)
          : enrichSource('src_local_ulb_shelter', referenceDate);

  const districtRole = isRail
    ? 'Railways is a central subject — DRM / Divisional Commercial Manager acts as the divisional tier rather than the District RTO.'
    : answers.operatorType === 'private_contracted'
      ? `${state.districtRule} Verify bus-permit accessibility conditions with the Regional Transport Office (RTO).`
      : state.districtRule;

  const districtSource = isRail
    ? enrichSource('src_central_rail_grievance', referenceDate)
    : enrichSource('src_district_template_rto', referenceDate);

  const stateSource = enrichSource(state.statePortalSourceId, referenceDate);
  const stateGrievanceSource = enrichSource(state.grievanceSourceId, referenceDate);

  const centralPrimarySource = isRail
    ? enrichSource('src_central_ccpd', referenceDate)
    : answers.transportMode === 'city_bus_fleet'
      ? enrichSource('src_central_morth', referenceDate)
      : enrichSource('src_central_harmonised_2021', referenceDate);

  const authorities = [
    {
      level: 'local',
      levelLabel: 'Local Body / Operator',
      body: localBodyLabel,
      role: isFootpathOrStop
        ? state.localRule
        : `Frontline intake for ${modeMeta.label.toLowerCase()} (${barrierMeta.label.toLowerCase()}). Ask for a dated intake acknowledgement.`,
      whenToUse: 'First step for maintenance, broken lifts/ramps, blocked bays, or boarding assistance issues.',
      source: localSource,
    },
    {
      level: 'district',
      levelLabel: 'District / Divisional',
      body: isRail
        ? 'Divisional Railway Manager (DRM) / Zonal Railway'
        : 'District Collector / DM, District Disability Nodal Officer & RTO',
      role: districtRole,
      whenToUse: 'Use when local office fails to act, denies jurisdiction, or multiple agencies share the stop/road.',
      source: districtSource,
    },
    {
      level: 'state',
      levelLabel: 'State / UT',
      body: isRail
        ? 'State Commissioner for PwD (for last-mile approach outside railway premises)'
        : state.stateAuthority,
      role: isRail
        ? 'Station platforms fall under Railways, while approach roads and connecting bus stops fall under State/Local bodies.'
        : `Statutory RPwD oversight and state grievance portal. Operators: ${state.busOperators}.`,
      whenToUse: 'Use for recurring denial, systemic fleet/station barriers, or unresolved district escalations.',
      source: stateSource,
      secondarySource:
        stateGrievanceSource && stateGrievanceSource.id !== stateSource?.id
          ? stateGrievanceSource
          : null,
    },
    {
      level: 'central',
      levelLabel: 'Central / National',
      body: isRail
        ? 'Ministry of Railways / Chief Commissioner for PwD (CCPD)'
        : 'DEPwD / MoRTH / MoHUA / CCPD / CPGRAMS',
      role: isRail
        ? 'RailMadad, CCPD (RPwD Act Sections 74–77), CPGRAMS, and Central RTI Online.'
        : 'National accessibility standards (HG-2021, AIS-052/AIS-153), CCPD for central bodies, CPGRAMS, and RTI.',
      whenToUse: 'Use for central entities (Railways/NHAI), policy-standard citations, or formal RTI requests.',
      source: centralPrimarySource,
      secondarySource: enrichSource('src_central_depwd_rpwd', referenceDate),
    },
  ];

  const reliabilityAlerts = [];

  if (answers.urgency === 'active_hazard') {
    reliabilityAlerts.push({
      severity: 'safety',
      title: 'Safety hazard flagged — not an emergency dispatch system',
      detail: SCOPE_DISCLAIMER.emergencyNote,
    });
  }

  if (state.dataStatus === 'incomplete' || answers.stateId === 'other_incomplete') {
    reliabilityAlerts.push({
      severity: 'incomplete',
      title: 'Incomplete State / UT profile',
      detail: state.slaNote,
    });
  }

  if (state.dataStatus === 'outdated') {
    reliabilityAlerts.push({
      severity: 'outdated',
      title: 'Outdated State operator source detected',
      detail: state.slaNote,
    });
  }

  if (state.conflictNote || answers.disagreementObserved) {
    reliabilityAlerts.push({
      severity: 'conflicting',
      title: 'Conflicting notice or split-jurisdiction risk',
      detail:
        state.conflictNote ||
        'You indicated conflicting notices or rule versions. Cross-check against HG-2021 (G.S.R. 413(E), 2023) and request the governing specification in writing.',
    });
  }

  if (localSource && localSource.freshness.status !== 'verified') {
    reliabilityAlerts.push({
      severity: localSource.freshness.status,
      title: `Frontline source status: ${localSource.freshness.badge.label}`,
      detail: localSource.freshness.reason,
    });
  }

  if (answers.operatorType === 'unknown' || answers.areaType === 'unsure') {
    reliabilityAlerts.push({
      severity: 'incomplete',
      title: 'Confirm exact road or asset owner first',
      detail:
        'When operator or municipal boundary is unknown, note the nearest bus stop/station name and ask both the depot desk and Ward Office to confirm ownership in writing.',
    });
  }

  if (answers.areaType === 'rural_block' && answers.transportMode === 'metro_rapid_transit') {
    reliabilityAlerts.push({
      severity: 'incomplete',
      title: 'Check metro corridor vs rural boundary',
      detail:
        'Metro rail networks normally operate inside urban or metropolitan authorities. Confirm whether the barrier lies inside a metro station parcel or on a rural feeder road.',
    });
  }

  const primaryTierOrder =
    answers.hasPreviousRef || answers.urgency === 'recurring_denial'
      ? 'district_or_state'
      : 'local_first';

  const supportingSources = [
    enrichSource('src_central_sugamya', referenceDate),
    enrichSource('src_central_cpgrams', referenceDate),
    enrichSource('src_central_rti', referenceDate),
    enrichSource('src_central_ccpd', referenceDate),
  ].filter(Boolean);

  return {
    answers,
    state,
    modeMeta,
    barrierMeta,
    primaryTierOrder,
    startingTierMessage:
      primaryTierOrder === 'district_or_state'
        ? 'Because this is recurring or has a prior reference, prepare to escalate to District/RTO/DRM or State Commissioner for PwD if the frontline step did not resolve it.'
        : 'Start at the Local Body / Operator desk to establish a dated record, then escalate upward if unresolved or misrouted.',
    authorities,
    reliabilityAlerts,
    supportingSources,
    applicableStandard: isRail
      ? enrichSource('src_central_rail_grievance', referenceDate)
      : answers.transportMode === 'city_bus_fleet'
        ? enrichSource('src_central_morth', referenceDate)
        : enrichSource('src_central_harmonised_2021', referenceDate),
  };
}

export function buildDocumentChecklist(answers = {}) {
  return DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    const modeMatch = item.modes.includes('all') || item.modes.includes(answers.transportMode);
    if (!modeMatch) return false;
    if (item.onlyWhenPreviousRef && !answers.hasPreviousRef) return false;
    if (item.onlyWhenConflictOrEscalation && !answers.disagreementObserved && !answers.hasPreviousRef) {
      return false;
    }
    return true;
  });
}

export function getProcessStageDetails(stageId) {
  return PROCESS_STAGES.find((stage) => stage.id === stageId) || PROCESS_STAGES[0];
}

export function filterOfficialSources(
  filters = {},
  referenceDate = REFERENCE_DATE_ISO,
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const level = filters.level || 'all';
  const status = filters.status || 'all';

  return OFFICIAL_SOURCES.map((src) => enrichSource(src.id, referenceDate)).filter((src) => {
    if (!src) return false;
    if (level !== 'all' && src.level !== level) return false;
    if (status !== 'all' && src.freshness.status !== status) return false;
    if (!query) return true;
    const haystack = [
      src.title,
      src.issuingAuthority,
      src.applicableGeography,
      src.ruleVersion,
      src.verificationNote,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

/**
 * Validates a local barrier audit draft with explicit field-level messages
 * and real-time sensitive-data detection.
 */
export function validateAuditDraft(draft, referenceDate = REFERENCE_DATE_ISO) {
  const errors = {};
  const input = draft && typeof draft === 'object' ? draft : {};

  const title = String(input.shortTitle || '').trim();
  if (title.length < 5) {
    errors.shortTitle = 'Enter a brief barrier title (at least 5 characters, without personal names).';
  } else if (title.length > 120) {
    errors.shortTitle = 'Keep the title within 120 characters.';
  }

  const landmark = String(input.generalLandmark || '').trim();
  if (landmark.length < 4) {
    errors.generalLandmark = 'Enter a general stop, station, or area landmark (no house number or GPS).';
  } else if (landmark.length > 140) {
    errors.generalLandmark = 'Keep the general landmark within 140 characters.';
  }

  const obsDate = String(input.observedDate || '').trim();
  if (!obsDate) {
    errors.observedDate = 'Choose the date you observed the barrier.';
  } else {
    const parsed = parseIsoDate(obsDate);
    const refDt = parseIsoDate(referenceDate) || parseIsoDate(REFERENCE_DATE_ISO);
    if (!parsed) {
      errors.observedDate = 'Enter a valid date in YYYY-MM-DD format.';
    } else if (refDt && parsed.getTime() > refDt.getTime()) {
      errors.observedDate = 'Observation date cannot be in the future.';
    }
  }

  const observation = String(input.factualObservation || '').trim();
  if (observation.length < 15) {
    errors.factualObservation = 'Describe the factual barrier observed (at least 15 characters).';
  } else if (observation.length > 700) {
    errors.factualObservation = 'Keep the observation within 700 characters.';
  }

  if (!input.publicLocationConfirmed) {
    errors.publicLocationConfirmed = 'Confirm that the location is general only (no home address or GPS).';
  }

  if (!input.excludeSensitiveDataConfirmed) {
    errors.excludeSensitiveDataConfirmed =
      'Confirm that Aadhaar, UDID, PAN, OTP, ticket IDs, and phone/email details are excluded.';
  }

  const sensitiveFindings = Array.from(
    new Set([
      ...detectSensitiveData(title),
      ...detectSensitiveData(landmark),
      ...detectSensitiveData(observation),
    ]),
  );

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sensitiveFindings,
  };
}

/**
 * Generates either a personal preparation packet or a strictly minimized
 * public-safe summary. Public mode drops exact dates and redacts PII tokens.
 */
export function buildExportSummary(draft, resolution, checkedDocIds = [], mode = 'private_local') {
  const isPublic = mode === 'public_redacted';
  const sanitizedDraft = sanitizeAuditDraftForStorage(draft);
  const safeProjection = buildPublicSafeProjection(sanitizedDraft);
  const checklist = buildDocumentChecklist(resolution.answers);

  const lines = [
    'PUBLIC TRANSPORT ACCESSIBILITY AUDIT & BARRIER RESOLUTION PACKET',
    isPublic
      ? 'Mode: REDACTED PUBLIC-SAFE PREVIEW (NOT PUBLISHED AUTOMATICALLY)'
      : 'Mode: PRIVATE LOCAL PREPARATION PACKET (DO NOT SHARE UNREDACTED)',
    'Reference: Civic Help Setu (#6897, #6917) — Information & navigation aid only',
    '',
    'SCOPE DISCLAIMER',
    SCOPE_DISCLAIMER.body,
    '',
    'JURISDICTION & BARRIER OVERVIEW',
    `- State / UT: ${resolution.state.name}`,
    `- Transport Mode: ${resolution.modeMeta.label}`,
    `- Barrier Category: ${resolution.barrierMeta.label}`,
    `- Short Title: ${safeProjection.shortTitle}`,
    `- General Area: ${safeProjection.generalAreaOnly}`,
    `- Observation ${isPublic ? 'Month' : 'Date'}: ${
      isPublic ? safeProjection.observationMonth : sanitizedDraft.observedDate || 'Not provided'
    }`,
    `- Summary: ${safeProjection.factualSummary}`,
  ];

  if (safeProjection.containsRedactedPlaceholders) {
    lines.push(
      `- Privacy Shield Applied: ${safeProjection.redactionsApplied.join(', ')} scrubbed.`,
    );
  }

  lines.push('', '4-TIER AUTHORITY & ESCALATION PATH');
  resolution.authorities.forEach((tier) => {
    const src = tier.source;
    const urlText = src?.shareableUrl || 'Unavailable / not indexed';
    const freshnessText = src?.freshness?.badge?.label || 'Unknown';
    lines.push(
      `- [${tier.levelLabel}] ${tier.body}`,
      `  Source: ${src?.issuingAuthority || 'Verify locally'} | Version: ${
        src?.ruleVersion || 'Unlisted'
      } | Last verified: ${src?.lastVerifiedDate || 'Unknown'} (${freshnessText})`,
      `  URL: ${urlText}`,
    );
  });

  if (!isPublic) {
    lines.push('', 'DOCUMENT PREPARATION CHECKLIST');
    checklist.forEach((item) => {
      const done = checkedDocIds.includes(item.id);
      lines.push(`- [${done ? 'x' : ' '}] ${item.label} (${item.privacyTag})`);
    });
  }

  lines.push('', 'IMPORTANT', SCOPE_DISCLAIMER.emergencyNote);
  return lines.join('\n');
}

/**
 * Exports local drafts as CSV with formula-injection neutralization and
 * privacy-redacted fields only (never exports raw IDs or exact house numbers).
 */
export function buildDraftsCsv(drafts = []) {
  const headers = [
    'Draft ID',
    'Title (Redacted)',
    'General Area',
    'State ID',
    'Transport Mode',
    'Barrier Category',
    'Stage',
    'Observation Month',
    'Visibility',
  ];

  const rows = drafts.map((draft) => {
    const p = buildPublicSafeProjection(draft);
    return [
      p.id,
      p.shortTitle,
      p.generalAreaOnly,
      p.stateId,
      p.transportMode,
      p.barrierCategory,
      p.stage,
      p.observationMonth,
      p.visibility,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Formats a privacy-scrubbed correction report for outdated, conflicting,
 * incomplete, or broken official source links.
 */
export function buildCorrectionReportText(source, issueType, note) {
  const cleanNote = sanitizeCorrectionNote(note || '');
  const srcTitle = source?.title || 'Unspecified source';
  const srcId = source?.id || 'unknown';
  const currentUrl = source?.shareableUrl || 'Unavailable / not recorded';
  const currentDate = source?.lastVerifiedDate || 'Unknown';
  const safeReportUrl = safeHttpsUrl(CORRECTION_REPORT_URL);

  return [
    'OFFICIAL SOURCE CORRECTION REPORT (#6897, #6917)',
    `Report URL: ${safeReportUrl}`,
    `Source ID: ${srcId}`,
    `Source Title: ${srcTitle}`,
    `Recorded URL: ${currentUrl}`,
    `Last Verified: ${currentDate}`,
    `Issue Type: ${issueType || 'outdated'}`,
    `Details (privacy-scrubbed): ${cleanNote || 'Please verify this source entry.'}`,
    '',
    'Note: This text is prepared locally. Do not include personal contact info, Aadhaar, UDID, or complaint IDs.',
  ].join('\n');
}
