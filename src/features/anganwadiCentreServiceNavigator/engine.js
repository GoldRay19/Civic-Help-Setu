/**
 * @file engine.js
 * @description Pure deterministic logic for source freshness evaluation,
 * jurisdiction guidance, service category filtering, facility-level grievance
 * routing, and low-bandwidth redacted text export (#7865).
 */

import {
  ESCALATION_LADDER,
  GRIEVANCE_ISSUES,
  GUIDE_META,
  JURISDICTION_PROFILES,
  LOCATE_STEPS,
  OFFICIAL_SOURCES,
  SERVICE_CATEGORIES,
  STATUS_META,
} from './catalog.js';
import { redactNavigatorText, sanitizePlainText } from './privacy.js';
import { isOfficialHttpsUrl, isValidIsoDate, validateGrievancePrepInput } from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseUtcMidnight(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates a source record's effective freshness and trust state relative to
 * `referenceDate`, promoting stale (>180d) entries to `outdated`, future-dated
 * entries to `conflicting`, invalid dates to `incomplete`, and non-official
 * URLs to `unavailable`.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = GUIDE_META.referenceDate,
  maxAgeDays = GUIDE_META.freshnessWindowDays
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      meta: STATUS_META.unavailable,
      ageDays: null,
      reason: 'Source metadata is missing.',
    };
  }

  if (!isOfficialHttpsUrl(source.sourceUrl)) {
    return {
      status: 'unavailable',
      meta: STATUS_META.unavailable,
      ageDays: null,
      reason: 'Source URL is not a verified HTTPS official government domain.',
    };
  }

  if (source.freshnessState === 'unavailable' || source.dataKind === 'illustrative_demo') {
    return {
      status: 'unavailable',
      meta: STATUS_META.unavailable,
      ageDays: isValidIsoDate(source.lastVerifiedAt) && isValidIsoDate(referenceDate)
        ? Math.floor((parseUtcMidnight(referenceDate) - parseUtcMidnight(source.lastVerifiedAt)) / MS_PER_DAY)
        : null,
      reason: 'Not connected to a live government centre feed.',
    };
  }

  if (!isValidIsoDate(source.lastVerifiedAt) || !isValidIsoDate(referenceDate)) {
    return {
      status: 'incomplete',
      meta: STATUS_META.incomplete,
      ageDays: null,
      reason: 'Last-verified date is missing or invalid.',
    };
  }

  const ageDays = Math.floor(
    (parseUtcMidnight(referenceDate) - parseUtcMidnight(source.lastVerifiedAt)) / MS_PER_DAY
  );

  if (ageDays < 0) {
    return {
      status: 'conflicting',
      meta: STATUS_META.conflicting,
      ageDays,
      reason: 'Verification date is in the future relative to the review date.',
    };
  }

  if (source.freshnessState === 'conflicting') {
    return {
      status: 'conflicting',
      meta: STATUS_META.conflicting,
      ageDays,
      reason: 'State and district notices may differ; confirm locally.',
    };
  }

  if (source.freshnessState === 'incomplete') {
    return {
      status: 'incomplete',
      meta: STATUS_META.incomplete,
      ageDays,
      reason: 'State/UT-specific portal details are not yet profiled.',
    };
  }

  if (source.freshnessState === 'outdated' || ageDays > maxAgeDays) {
    return {
      status: 'outdated',
      meta: STATUS_META.outdated,
      ageDays,
      reason: `Last checked ${ageDays} days ago (exceeds ${maxAgeDays}-day review window).`,
    };
  }

  return {
    status: 'verified',
    meta: STATUS_META.verified,
    ageDays,
    reason: `Last checked ${ageDays} days ago.`,
  };
}

export function getEnrichedSources(referenceDate = GUIDE_META.referenceDate) {
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    evaluation: evaluateSourceFreshness(source, referenceDate),
  }));
}

export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.referenceDate
) {
  const counts = {
    total: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
  };
  for (const source of sources) {
    const { status } = evaluateSourceFreshness(source, referenceDate);
    counts.total += 1;
    counts[status] = (counts[status] || 0) + 1;
  }
  return counts;
}

export function filterSources(
  {
    jurisdictionId = 'all',
    category = 'all',
    status = 'all',
    query = '',
  } = {},
  referenceDate = GUIDE_META.referenceDate
) {
  const needle = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();
  return getEnrichedSources(referenceDate).filter((source) => {
    if (jurisdictionId !== 'all' && source.jurisdictionId !== jurisdictionId && source.jurisdictionId !== 'national') {
      return false;
    }
    if (category !== 'all' && source.category !== category) {
      return false;
    }
    if (status !== 'all' && source.evaluation.status !== status) {
      return false;
    }
    if (needle) {
      const haystack = `${source.title} ${source.authority} ${source.geography} ${source.summary} ${source.sourceUrl}`.toLowerCase();
      return haystack.includes(needle);
    }
    return true;
  });
}

export function filterServiceCategories({
  deliveryMode = 'all',
  beneficiaryGroup = 'all',
  query = '',
} = {}) {
  const needle = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();
  return SERVICE_CATEGORIES.filter((service) => {
    if (deliveryMode !== 'all' && service.deliveryMode !== deliveryMode) {
      return false;
    }
    if (beneficiaryGroup !== 'all' && !service.beneficiaries.includes(beneficiaryGroup)) {
      return false;
    }
    if (needle) {
      const haystack = `${service.title} ${service.plainSummary} ${service.deliveryLabel} ${service.scopeNote}`.toLowerCase();
      return haystack.includes(needle);
    }
    return true;
  });
}

export function getJurisdictionGuidance(
  jurisdictionId = 'national',
  referenceDate = GUIDE_META.referenceDate
) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other');

  const sourceMap = new Map(
    getEnrichedSources(referenceDate).map((source) => [source.id, source])
  );

  const sources = profile.sourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  const liveUnavailable = sourceMap.get('src_live_centre_status_unavailable');
  if (liveUnavailable && !sources.some((s) => s.id === liveUnavailable.id)) {
    sources.push(liveUnavailable);
  }

  return {
    profile,
    statusMeta: STATUS_META[profile.localStatus] || STATUS_META.incomplete,
    sources,
    locateSteps: LOCATE_STEPS,
    isFallback: profile.id === 'other' && jurisdictionId !== 'other',
  };
}

export function resolveGrievanceRoute({
  jurisdictionId = 'national',
  issueId = 'centre_closed_timings',
  priorContacted = 'none',
} = {}, referenceDate = GUIDE_META.referenceDate) {
  const jurisdiction = getJurisdictionGuidance(jurisdictionId, referenceDate);
  const issue =
    GRIEVANCE_ISSUES.find((item) => item.id === issueId) || GRIEVANCE_ISSUES[0];

  const sourceMap = new Map(
    getEnrichedSources(referenceDate).map((source) => [source.id, source])
  );

  if (issue.channelType === 'she_box') {
    return {
      issue,
      jurisdiction,
      specialRoute: 'she_box',
      recommendedStep: null,
      ladder: [],
      primarySources: [sourceMap.get('src_she_box')].filter(Boolean),
      guidanceNote:
        'Do not enter incident details in Civic Help Setu. Open the official SHe-Box portal directly for workplace sexual harassment complaints.',
    };
  }

  const startStep =
    priorContacted === 'dpo_state'
      ? 4
      : priorContacted === 'cdpo'
        ? 3
        : priorContacted === 'centre'
          ? 2
          : 1;

  const recommendedStep =
    ESCALATION_LADDER.find((entry) => entry.step === startStep) || ESCALATION_LADDER[0];

  const primaryIds = new Set();
  if (issue.channelType === 'technical') {
    primaryIds.add('src_poshan_tracker_support');
    primaryIds.add('src_poshan_tracker');
  } else {
    primaryIds.add('src_pib_helpline_1515');
    primaryIds.add('src_cpgrams');
    primaryIds.add('src_mission_shakti');
  }
  jurisdiction.profile.sourceIds.forEach((id) => primaryIds.add(id));

  const primarySources = Array.from(primaryIds)
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  let guidanceNote =
    'Start at the lowest level that has not yet reviewed the concern, keep your own non-sensitive date log, and escalate only via official government portals or offices.';
  if (issue.channelType === 'health_convergence') {
    guidanceNote =
      'Immunization, health check-ups, and referral services run in convergence with NHM / Public Health Infrastructure. Coordinate with both the AWC/CDPO and the nearest PHC/ANM.';
  } else if (issue.channelType === 'technical') {
    guidanceNote =
      'For app login, OTP, or Aadhaar verification errors, use the official Poshan Tracker Helpdesk (support.poshantracker.in). Never share OTPs or passwords with anyone.';
  }

  return {
    issue,
    jurisdiction,
    specialRoute: null,
    recommendedStep,
    ladder: ESCALATION_LADDER,
    primarySources,
    guidanceNote,
  };
}

/**
 * Validates and builds a redacted, unsent local grievance preparation summary
 * plus plain-text low-bandwidth export.
 */
export function buildGrievancePrepDraft(input = {}, referenceDate = GUIDE_META.referenceDate) {
  const validation = validateGrievancePrepInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      blockedSpecialRoute: validation.blockedSpecialRoute,
      errors: validation.errors,
      draft: null,
      exportText: '',
    };
  }

  const { cleaned } = validation;
  const route = resolveGrievanceRoute(
    {
      jurisdictionId: cleaned.jurisdictionId,
      issueId: cleaned.issueId,
      priorContacted: input.priorContacted || 'none',
    },
    referenceDate
  );

  const safeLocality = redactNavigatorText(cleaned.locality);
  const safeSummary = redactNavigatorText(cleaned.summary);
  const dateLine = cleaned.observedDate || 'Not specified';

  const draft = {
    jurisdictionId: route.jurisdiction.profile.id,
    jurisdictionLabel: route.jurisdiction.profile.label,
    issueId: route.issue.id,
    issueLabel: route.issue.label,
    locality: safeLocality,
    observedDate: cleaned.observedDate,
    summary: safeSummary,
    priorContacted: input.priorContacted || 'none',
    recommendedChannel: route.recommendedStep ? route.recommendedStep.authority : '',
    unsentNotice:
      'UNSENT LOCAL PREPARATION NOTE — NOT FILED WITH ANY GOVERNMENT AUTHORITY.',
  };

  const sourceLines = route.primarySources.slice(0, 4).map(
    (s) => `- ${s.title} (${s.evaluation.meta.tag}) | ${s.sourceUrl} | Verified: ${s.lastVerifiedAt}`
  );

  const exportText = [
    'ANGANWADI FACILITY-LEVEL GRIEVANCE PREPARATION NOTE',
    'Status: UNSENT DRAFT (Prepared locally in Civic Help Setu; NOT submitted)',
    `Prepared against reference date: ${referenceDate}`,
    '',
    `Jurisdiction: ${draft.jurisdictionLabel} ${route.jurisdiction.statusMeta.tag}`,
    `Issue Category: ${draft.issueLabel}`,
    `General Area (Block/Ward/District): ${draft.locality}`,
    `Date Observed: ${dateLine}`,
    `Suggested Next Channel: ${draft.recommendedChannel}`,
    '',
    'Factual Summary (no personal/child IDs):',
    draft.summary,
    '',
    'Verified Official Links:',
    ...sourceLines,
    '',
    `Helpline note: ${GUIDE_META.helplineNote}`,
    'Disclaimer: Independent guide only. No response time or outcome is guaranteed.',
  ].join('\n');

  return {
    ok: true,
    blockedSpecialRoute: null,
    errors: [],
    draft,
    exportText,
  };
}

export function buildLowBandwidthSummary(
  jurisdictionId = 'national',
  referenceDate = GUIDE_META.referenceDate
) {
  const guidance = getJurisdictionGuidance(jurisdictionId, referenceDate);
  const lines = [
    `${GUIDE_META.title} (Low-Bandwidth Summary)`,
    `Reference Date: ${referenceDate}`,
    `Jurisdiction: ${guidance.profile.label} ${guidance.statusMeta.tag}`,
    `Scope: ${guidance.profile.scopeNote}`,
    `Gap Notice: ${guidance.profile.localGapNote}`,
    '',
    'SIX CORE PUBLICLY DOCUMENTED SERVICES:',
    ...SERVICE_CATEGORIES.map((s, idx) => `${idx + 1}. ${s.title} — ${s.deliveryLabel}`),
    '',
    'LOCATE A CENTRE:',
    ...LOCATE_STEPS.map((s, idx) => `${idx + 1}. ${s.title}: ${s.plainText}`),
    '',
    'OFFICIAL LINKS & VERIFICATION DATES:',
    ...guidance.sources.map(
      (s) => `- ${s.title} ${s.evaluation.meta.tag} | ${s.sourceUrl} | Last verified: ${s.lastVerifiedAt}`
    ),
    '',
    `HELPLINE: ${GUIDE_META.helplineNote}`,
    `DISCLAIMER: ${GUIDE_META.disclaimer}`,
  ];
  return lines.join('\n');
}
