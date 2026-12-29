/**
 * Pure domain logic for the Fisheries Beneficiary Scheme Application and
 * Pond Lease Notice Navigator (#6451).
 *
 * - Source freshness & unavailable/conflicting/missing-date evaluation
 * - Multi-jurisdiction workflow resolution (no hard-coded locality)
 * - Scheme & illustrative notice filtering
 * - Customized district document checklist builder
 * - Notice deadline countdown evaluation
 * - Privacy-safe local draft creation, timeline updates, and masked exports
 */

import {
  APPLICATION_STAGES,
  BENEFICIARY_TYPES,
  CASE_RECORD_STATUSES,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
  DEPARTMENT_TRACK_LABELS,
  DEPARTMENT_TRACKS,
  LEASE_NOTICE_STATUSES,
  LOCALITY_TIER_LABELS,
  LOCALITY_TIERS,
  SCHEME_CATEGORIES,
  SERVICE_VARIATION_LABELS,
  SERVICE_VARIATIONS,
  SOURCE_DATA_STATUSES,
  WATERBODY_TYPES,
  isValidIsoDate,
  parseIsoDateUtc,
} from './schema.js';
import {
  BASE_CHECKLIST_ITEMS,
  FISHERIES_SCHEMES,
  OFFICIAL_SOURCES,
  SAMPLE_LEASE_NOTICES,
  STATE_PROFILES,
} from './catalog.js';
import {
  cleanShareableUrl,
  escapeCsvCell,
  maskReferenceId,
  redactFisheriesText,
  safeHttpsGovUrl,
  sanitizeCaseRecord,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;

/**
 * Evaluates a single official source entry against a reference ISO date.
 * Surfaces stale (> threshold), unavailable, conflicting, or missing-date states explicitly.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
) {
  if (!source || typeof source !== 'object') {
    return {
      id: '',
      badge: '[UNKNOWN]',
      status: SOURCE_DATA_STATUSES.UNAVAILABLE,
      daysSinceVerified: null,
      isStale: true,
      isMissingDate: true,
      isUnavailable: true,
      isConflicting: false,
      safeUrl: '',
      clickable: false,
      warning: 'Source metadata is missing or invalid.',
    };
  }

  const refMs = parseIsoDateUtc(referenceDate) ?? parseIsoDateUtc(DEFAULT_REFERENCE_DATE);
  const verifiedMs = source.lastVerifiedDate ? parseIsoDateUtc(source.lastVerifiedDate) : null;
  const daysSinceVerified = verifiedMs !== null ? Math.floor((refMs - verifiedMs) / MS_PER_DAY) : null;
  const isMissingDate = verifiedMs === null;
  const isUnavailable = source.dataStatus === SOURCE_DATA_STATUSES.UNAVAILABLE || !safeHttpsGovUrl(source.url);
  const isConflicting = source.dataStatus === SOURCE_DATA_STATUSES.CONFLICTING;
  const isStaleByAge = daysSinceVerified !== null && daysSinceVerified > staleThresholdDays;
  const isStale = source.dataStatus === SOURCE_DATA_STATUSES.STALE || isStaleByAge;

  let effectiveStatus = SOURCE_DATA_STATUSES.ACTIVE;
  let badge = '[VERIFIED]';
  let warning = '';

  if (isUnavailable) {
    effectiveStatus = SOURCE_DATA_STATUSES.UNAVAILABLE;
    badge = '[UNAVAILABLE]';
    warning = source.fallbackGuidance || 'Source link is unavailable; use offline district office fallback.';
  } else if (isConflicting) {
    effectiveStatus = SOURCE_DATA_STATUSES.CONFLICTING;
    badge = '[CONFLICTING]';
    warning = source.fallbackGuidance || 'Authority custody notice requires written confirmation.';
  } else if (isMissingDate) {
    effectiveStatus = SOURCE_DATA_STATUSES.INCOMPLETE;
    badge = '[MISSING-DATE]';
    warning = source.fallbackGuidance || 'Verification date is missing; confirm with the issuing office.';
  } else if (isStale) {
    effectiveStatus = SOURCE_DATA_STATUSES.STALE;
    badge = '[STALE]';
    warning =
      source.fallbackGuidance ||
      `Last verified ${daysSinceVerified ?? 'many'} days ago (threshold ${staleThresholdDays} days). Re-verify before acting.`;
  }

  const safeUrl = isUnavailable ? '' : safeHttpsGovUrl(source.url);

  return {
    id: source.id,
    badge,
    status: effectiveStatus,
    daysSinceVerified,
    isStale,
    isMissingDate,
    isUnavailable,
    isConflicting,
    safeUrl,
    shareableUrl: cleanShareableUrl(safeUrl),
    clickable: Boolean(safeUrl) && !isUnavailable,
    warning,
  };
}

/**
 * Summarizes overall source catalog freshness for header/audit counters.
 */
export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleThresholdDays = DEFAULT_STALE_THRESHOLD_DAYS,
) {
  const counts = {
    total: 0,
    active: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    incomplete: 0,
    needsAttention: 0,
  };
  for (const src of sources) {
    counts.total += 1;
    const check = evaluateSourceFreshness(src, referenceDate, staleThresholdDays);
    counts[check.status] = (counts[check.status] || 0) + 1;
    if (check.status !== SOURCE_DATA_STATUSES.ACTIVE) {
      counts.needsAttention += 1;
    }
  }
  return counts;
}

/**
 * Resolves a lookup map of official sources by ID.
 */
export function getSourcesByIds(sourceIds = [], sources = OFFICIAL_SOURCES) {
  if (!Array.isArray(sourceIds) || sourceIds.length === 0) return [];
  const map = new Map(sources.map((s) => [s.id, s]));
  return sourceIds.map((id) => map.get(id)).filter(Boolean);
}

/**
 * Resolves jurisdiction + locality + department + service variation guidance.
 */
export function resolveJurisdictionWorkflow(
  {
    stateId = 'other_state_ut',
    localityTier = LOCALITY_TIERS.GRAM_PANCHAYAT,
    departmentTrack = DEPARTMENT_TRACKS.FISHERIES_DEPT,
    serviceVariation = SERVICE_VARIATIONS.SCHEME_APPLICATION,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {},
  stateProfiles = STATE_PROFILES,
  sources = OFFICIAL_SOURCES,
) {
  const profile = stateProfiles.find((s) => s.id === stateId) || stateProfiles[stateProfiles.length - 1];
  const primarySources = getSourcesByIds(profile.primarySourceIds, sources).map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));

  const cautions = [];
  if (localityTier === LOCALITY_TIERS.SCHEDULED_FIFTH_SIXTH) {
    cautions.push(
      'Scheduled / PESA area selected: verify mandatory Gram Sabha consultation or special cooperative resolution rules before leasing or applying.',
    );
  }
  if (localityTier === LOCALITY_TIERS.MUNICIPAL_URBAN) {
    cautions.push(
      'Municipal / urban waterbody selected: verify Urban Local Body, wetland/drainage restrictions, and public-use norms before commercial stocking.',
    );
  }
  if (departmentTrack === DEPARTMENT_TRACKS.REVENUE_LAND) {
    cautions.push(
      'Revenue / Land department track selected: confirm whether Tehsil/SDM or BL&LRO/DL&LRO holds leasing authority rather than Fisheries alone.',
    );
  }
  if (departmentTrack === DEPARTMENT_TRACKS.JOINT_COMMITTEE) {
    cautions.push(
      'Joint Committee track selected: ask for the signed committee order naming each member department and objection deadline.',
    );
  }
  for (const s of primarySources) {
    if (s.freshness.status !== SOURCE_DATA_STATUSES.ACTIVE) {
      cautions.push(`${s.title} ${s.freshness.badge}: ${s.freshness.warning}`);
    }
  }

  return {
    stateProfile: profile,
    localityLabel: LOCALITY_TIER_LABELS[localityTier] || LOCALITY_TIER_LABELS[LOCALITY_TIERS.GRAM_PANCHAYAT],
    departmentLabel: DEPARTMENT_TRACK_LABELS[departmentTrack] || DEPARTMENT_TRACK_LABELS[DEPARTMENT_TRACKS.FISHERIES_DEPT],
    serviceLabel: SERVICE_VARIATION_LABELS[serviceVariation] || SERVICE_VARIATION_LABELS[SERVICE_VARIATIONS.SCHEME_APPLICATION],
    primarySources,
    cautions,
    disclaimer:
      'Guidance only — Civic Help Setu does not submit applications, collect fees, or determine legal/technical eligibility.',
  };
}

/**
 * Filters schemes by category, beneficiary type, and free-text query.
 */
export function filterSchemes(
  schemes = FISHERIES_SCHEMES,
  { category = SCHEME_CATEGORIES.ALL, beneficiaryType = BENEFICIARY_TYPES.ALL, query = '' } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return schemes.filter((scheme) => {
    if (category !== SCHEME_CATEGORIES.ALL && scheme.category !== category) return false;
    if (
      beneficiaryType !== BENEFICIARY_TYPES.ALL &&
      Array.isArray(scheme.beneficiaryTypes) &&
      !scheme.beneficiaryTypes.includes(beneficiaryType)
    ) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      scheme.code,
      scheme.title,
      scheme.plainSummary,
      scheme.indicativeEligibilityNote,
      scheme.submissionMode,
      ...(scheme.typicalDocuments || []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Filters illustrative pond/waterbody lease notices.
 */
export function filterLeaseNotices(
  notices = SAMPLE_LEASE_NOTICES,
  {
    stateId = 'all',
    waterbodyType = WATERBODY_TYPES.ALL,
    status = LEASE_NOTICE_STATUSES.ALL,
    query = '',
  } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return notices.filter((notice) => {
    if (stateId !== 'all' && notice.stateId !== stateId) return false;
    if (waterbodyType !== WATERBODY_TYPES.ALL && notice.waterbodyType !== waterbodyType) return false;
    if (status !== LEASE_NOTICE_STATUSES.ALL && notice.status !== status) return false;
    if (!q) return true;
    const haystack = [
      notice.noticeRef,
      notice.title,
      notice.districtLabel,
      notice.issuingAuthority,
      notice.priorityNote,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Evaluates notice closing date urgency relative to a reference ISO date.
 */
export function evaluateNoticeTimeline(notice, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refMs = parseIsoDateUtc(referenceDate) ?? parseIsoDateUtc(DEFAULT_REFERENCE_DATE);
  const closeMs = notice?.closingDate ? parseIsoDateUtc(notice.closingDate) : null;
  if (closeMs === null) {
    return { daysRemaining: null, label: 'Closing date unavailable — confirm notice', urgency: 'unknown' };
  }
  const daysRemaining = Math.ceil((closeMs - refMs) / MS_PER_DAY);
  if (daysRemaining < 0) {
    return { daysRemaining, label: `Closed ${Math.abs(daysRemaining)} day(s) ago`, urgency: 'closed' };
  }
  if (daysRemaining === 0) {
    return { daysRemaining: 0, label: 'Closes today (confirm office cutoff time)', urgency: 'urgent' };
  }
  if (daysRemaining <= 7) {
    return { daysRemaining, label: `${daysRemaining} day(s) remaining`, urgency: 'urgent' };
  }
  return { daysRemaining, label: `${daysRemaining} day(s) remaining`, urgency: 'open' };
}

/**
 * Builds a tailored district document checklist for the selected context.
 */
export function buildDistrictChecklist(
  {
    serviceVariation = SERVICE_VARIATIONS.SCHEME_APPLICATION,
    beneficiaryType = BENEFICIARY_TYPES.INDIVIDUAL_FISHER,
    localityTier = LOCALITY_TIERS.GRAM_PANCHAYAT,
    waterbodyType = WATERBODY_TYPES.GRAM_PANCHAYAT_POND,
  } = {},
  items = BASE_CHECKLIST_ITEMS,
) {
  const filtered = items.filter((item) => {
    if (Array.isArray(item.appliesToServices) && !item.appliesToServices.includes(serviceVariation)) {
      return false;
    }
    if (Array.isArray(item.appliesToBeneficiaries) && !item.appliesToBeneficiaries.includes(beneficiaryType)) {
      return false;
    }
    if (Array.isArray(item.appliesToLocalities) && !item.appliesToLocalities.includes(localityTier)) {
      return false;
    }
    return true;
  });

  // Append contextual waterbody note item when applicable.
  if (waterbodyType === WATERBODY_TYPES.BEEL_OXBOW_LAKE || waterbodyType === WATERBODY_TYPES.RESERVOIR_CHECKDAM) {
    return [
      ...filtered,
      {
        id: 'chk-large-waterbody-noc',
        label: 'Confirm multi-department NOC / tender threshold for large beel, oxbow lake, or reservoir waterbody',
        category: 'Waterbody Scale',
        mandatoryHint: 'Verify locally',
      },
    ];
  }
  if (waterbodyType === WATERBODY_TYPES.PRIVATE_LEASED_POND) {
    return [
      ...filtered,
      {
        id: 'chk-private-stamp-lease',
        label: 'Check whether your state requires a stamped & registered private pond lease deed of minimum tenure',
        category: 'Waterbody Scale',
        mandatoryHint: 'Scheme rule',
      },
    ];
  }
  return filtered;
}

/**
 * Computes checklist completion counts and rounded percentage.
 */
export function computeChecklistProgress(checklistItems = [], checklistStatus = {}) {
  const total = checklistItems.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };
  const completed = checklistItems.reduce(
    (sum, item) => sum + (checklistStatus?.[item.id] ? 1 : 0),
    0,
  );
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

/**
 * Returns stage index (0-based) and progress percent for the 6-stage lifecycle.
 */
export function computeCaseStageProgress(currentStage) {
  const idx = APPLICATION_STAGES.indexOf(currentStage);
  const safeIdx = idx >= 0 ? idx : 0;
  return {
    stageIndex: safeIdx,
    stepNumber: safeIdx + 1,
    totalSteps: APPLICATION_STAGES.length,
    percent: Math.round(((safeIdx + 1) / APPLICATION_STAGES.length) * 100),
  };
}

/**
 * Creates a privacy-sanitized local draft case object.
 */
export function createDraftCase(input, nowIsoDate = DEFAULT_REFERENCE_DATE) {
  const safeDate = isValidIsoDate(nowIsoDate) ? nowIsoDate : DEFAULT_REFERENCE_DATE;
  const randomTail = Math.random().toString(36).slice(2, 7);
  const id = `draft-${safeDate.replace(/-/g, '')}-${randomTail}`;
  const stage = APPLICATION_STAGES.includes(input?.currentStage) ? input.currentStage : APPLICATION_STAGES[0];
  return sanitizeCaseRecord({
    id,
    isSyntheticSample: false,
    title: input?.title || 'Untitled Local Practice Draft',
    stateId: input?.stateId || 'other_state_ut',
    districtLabel: input?.districtLabel || '',
    localityTier: input?.localityTier || LOCALITY_TIERS.GRAM_PANCHAYAT,
    departmentTrack: input?.departmentTrack || DEPARTMENT_TRACKS.FISHERIES_DEPT,
    serviceVariation: input?.serviceVariation || SERVICE_VARIATIONS.SCHEME_APPLICATION,
    beneficiaryType: input?.beneficiaryType || BENEFICIARY_TYPES.INDIVIDUAL_FISHER,
    waterbodyType: input?.waterbodyType || WATERBODY_TYPES.GRAM_PANCHAYAT_POND,
    areaHectares: input?.areaHectares ?? null,
    leaseYears: input?.leaseYears ?? null,
    maskedRef: maskReferenceId(input?.maskedRef || ''),
    targetDeadline: isValidIsoDate(input?.targetDeadline) ? input.targetDeadline : '',
    currentStage: stage,
    status: Object.values(CASE_RECORD_STATUSES).includes(input?.status)
      ? input.status
      : CASE_RECORD_STATUSES.PREPARING,
    notes: redactFisheriesText(input?.notes || '', { max: 1000 }),
    checklistStatus: input?.checklistStatus && typeof input.checklistStatus === 'object' ? { ...input.checklistStatus } : {},
    timeline: [
      {
        id: `evt-${Date.now().toString(36)}`,
        date: safeDate,
        stage,
        note: 'Created local practice draft (stays in browser only; not submitted to any government portal).',
      },
    ],
    createdAt: safeDate,
    updatedAt: safeDate,
  });
}

/**
 * Appends a sanitized chronology event to a local case record.
 */
export function appendCaseTimelineEvent(record, { date, stage, note }, nowIsoDate = DEFAULT_REFERENCE_DATE) {
  const safeDate = isValidIsoDate(date) ? date : isValidIsoDate(nowIsoDate) ? nowIsoDate : DEFAULT_REFERENCE_DATE;
  const safeStage = APPLICATION_STAGES.includes(stage) ? stage : record.currentStage;
  const safeNote = redactFisheriesText(note || '', { max: 600 });
  if (!safeNote) return sanitizeCaseRecord(record);

  const next = {
    ...record,
    currentStage: safeStage,
    updatedAt: safeDate,
    timeline: [
      ...(Array.isArray(record.timeline) ? record.timeline : []),
      {
        id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        date: safeDate,
        stage: safeStage,
        note: safeNote,
      },
    ],
  };
  return sanitizeCaseRecord(next);
}

/**
 * Exports a single local draft case as redacted JSON string.
 */
export function exportCaseAsJson(record) {
  const safe = sanitizeCaseRecord(record);
  return JSON.stringify(
    {
      disclaimer:
        'Civic Help Setu local practice record. Not an official government submission or eligibility determination.',
      exportedRecord: safe,
    },
    null,
    2,
  );
}

/**
 * Exports local draft cases as formula-safe, PII-redacted CSV string.
 */
export function exportCasesAsCsv(records = []) {
  const headers = [
    'id',
    'title',
    'stateId',
    'districtLabel',
    'serviceVariation',
    'beneficiaryType',
    'waterbodyType',
    'areaHectares',
    'leaseYears',
    'maskedRef',
    'currentStage',
    'status',
    'targetDeadline',
    'updatedAt',
    'notes',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const raw of records) {
    const rec = sanitizeCaseRecord(raw);
    if (!rec) continue;
    rows.push(headers.map((key) => escapeCsvCell(rec[key] ?? '')).join(','));
  }
  return rows.join('\n');
}

/**
 * Exports a single local draft case as a readable plain-text summary sheet.
 */
export function exportCaseAsText(record, stateProfiles = STATE_PROFILES) {
  const safe = sanitizeCaseRecord(record);
  if (!safe) return '';
  const state = stateProfiles.find((s) => s.id === safe.stateId);
  const lines = [
    'CIVIC HELP SETU — FISHERIES SCHEME & POND LEASE PRACTICE SHEET',
    'Notice: Informational preparation sheet only. NOT submitted to any government portal.',
    '----------------------------------------------------------------',
    `Title: ${safe.title}`,
    `State / UT: ${state ? state.name : safe.stateId}`,
    `District / Block Label: ${safe.districtLabel || 'Not specified'}`,
    `Service Track: ${SERVICE_VARIATION_LABELS[safe.serviceVariation] || safe.serviceVariation}`,
    `Department Track: ${DEPARTMENT_TRACK_LABELS[safe.departmentTrack] || safe.departmentTrack}`,
    `Masked Reference: ${safe.maskedRef || 'None'}`,
    `Waterbody Area (ha): ${safe.areaHectares ?? 'Not specified'}`,
    `Lease Tenure (years): ${safe.leaseYears ?? 'Not specified'}`,
    `Current Stage: ${safe.currentStage}`,
    `Target Deadline: ${safe.targetDeadline || 'Not set'}`,
    `Last Updated: ${safe.updatedAt || 'Unknown'}`,
    '',
    'Notes (privacy-redacted):',
    safe.notes || 'None',
    '',
    'Chronology:',
    ...(safe.timeline.length > 0
      ? safe.timeline.map((evt) => `- [${evt.date}] (${evt.stage}) ${evt.note}`)
      : ['- No chronology events recorded yet.']),
  ];
  return lines.join('\n');
}
