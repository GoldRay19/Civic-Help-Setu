/**
 * @file engine.js
 * @description Pure business logic for Issue #7276:
 * Rural Land Boundary Demarcation and Survey Objection Navigator.
 *
 * Handles:
 * - Source freshness & data-quality evaluation (verified/aging/stale/expired/conflicting/missing/unavailable)
 * - State/UT jurisdiction & scenario routing with explicit uncertainty flags
 * - Non-invented deadline estimator (only computes estimated date when statute timeline is verified)
 * - Tailored evidence checklist prioritization
 * - Sanitized case-note creation with automatic PII redaction
 * - Redacted draft objection/request summary & safe JSON/CSV/TXT exports
 */

import {
  CATALOG_METADATA,
  EVIDENCE_CHECKLIST_ITEMS,
  HEARING_PREP_QUESTIONS,
  OFFICIAL_SOURCES,
  RECORD_CONDITION_META,
  SCENARIO_OPTIONS,
  STATE_PROFILES,
} from './catalog.js';
import {
  escapeCsvCell,
  maskReference,
  redactSensitiveText,
  sanitizePlainLine,
  validateMaskedReference,
  validateOfficialUrl,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  CASE_STAGE_LABELS,
  DEFAULT_REFERENCE_DATE,
  EXPIRED_AFTER_DAYS,
  RECORD_PROVENANCE_TYPES,
  STALE_AFTER_DAYS,
  addDaysToIsoDate,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateApproximateCoordinates,
  validateCaseEntry,
} from './schema.js';

export function getStateProfile(stateCode) {
  return STATE_PROFILES[stateCode] || STATE_PROFILES.OTHER;
}

export function getAllStateCodes() {
  return Object.keys(STATE_PROFILES);
}

/**
 * Evaluates a single source record's verification freshness and URL validity.
 */
export function evaluateSourceQuality(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return { status: 'missing', ageDays: null, reasons: ['Source record is absent.'], urlValid: false };
  }
  if (source.catalogStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: null,
      reasons: ['Official source is currently marked unavailable or not live-integrated.'],
      urlValid: false,
    };
  }
  if (source.catalogStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: null,
      reasons: ['Official disclosures conflict; confirm directly with the issuing revenue office.'],
      urlValid: validateOfficialUrl(source.url).valid,
    };
  }
  const urlCheck = validateOfficialUrl(source.url);
  if (!urlCheck.valid) {
    return {
      status: 'missing',
      ageDays: null,
      reasons: [`Source URL rejected (${urlCheck.reason}).`],
      urlValid: false,
    };
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'missing',
      ageDays: null,
      reasons: ['Last-verified date is missing or invalid.'],
      urlValid: true,
    };
  }
  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'conflicting',
      ageDays,
      reasons: ['Verification date is in the future relative to the reference date.'],
      urlValid: true,
    };
  }
  if (ageDays > EXPIRED_AFTER_DAYS) {
    return {
      status: 'expired',
      ageDays,
      reasons: [`Last verified ${ageDays} days ago (> ${EXPIRED_AFTER_DAYS} days). Re-verify before relying.`],
      urlValid: true,
    };
  }
  if (ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      ageDays,
      reasons: [`Last verified ${ageDays} days ago (${STALE_AFTER_DAYS + 1}–${EXPIRED_AFTER_DAYS} days).`],
      urlValid: true,
    };
  }
  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      ageDays,
      reasons: [`Last verified ${ageDays} days ago (${AGING_AFTER_DAYS + 1}–${STALE_AFTER_DAYS} days).`],
      urlValid: true,
    };
  }
  return {
    status: 'verified',
    ageDays,
    reasons: [`Verified ${ageDays} day(s) ago against official HTTPS host.`],
    urlValid: true,
  };
}

export function getEvaluatedSources(sourceIds = null, referenceDate = DEFAULT_REFERENCE_DATE) {
  const list = Array.isArray(sourceIds)
    ? OFFICIAL_SOURCES.filter((s) => sourceIds.includes(s.id))
    : OFFICIAL_SOURCES;
  return list.map((source) => ({
    ...source,
    quality: evaluateSourceQuality(source, referenceDate),
  }));
}

/**
 * Estimates a reference calendar deadline ONLY when the timeline is verified and
 * has a numeric statutory day count. Never invents dates for missing/unavailable rules.
 */
export function calculateVerifiedTimelineDate(timeline, triggerDate) {
  if (!timeline || timeline.status !== 'verified' || !Number.isFinite(timeline.days)) {
    return {
      computable: false,
      reason:
        timeline?.status === 'unavailable'
          ? 'Timeline is unavailable for this jurisdiction.'
          : 'No verified fixed day count is available; confirm deadline directly on the notice or order.',
      estimatedDate: null,
    };
  }
  if (!isValidIsoDate(triggerDate)) {
    return {
      computable: false,
      reason: 'Enter a valid notice/order date (YYYY-MM-DD) to view an illustrative statutory date.',
      estimatedDate: null,
    };
  }
  const estimatedDate = addDaysToIsoDate(triggerDate, timeline.days);
  return {
    computable: Boolean(estimatedDate),
    estimatedDate,
    caveat:
      'Illustrative calendar estimate only. Certified-copy exclusions, holidays, service dates, or state amendments may shift the legal deadline. Confirm with the revenue court or a lawyer.',
  };
}

/**
 * Builds the tailored routing plan, uncertainty flags, verified timelines,
 * checklist, and hearing questions for the selected jurisdiction and context.
 */
export function resolveDemarcationWorkflow({
  stateCode = 'UP',
  scenarioId = 'request_demarcation',
  recordCondition = 'complete_and_consistent',
  noticeStatus = 'no_notice_yet',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const profile = getStateProfile(stateCode);
  const scenario = SCENARIO_OPTIONS.find((s) => s.id === scenarioId) || SCENARIO_OPTIONS[0];
  const conditionMeta =
    RECORD_CONDITION_META.find((c) => c.id === recordCondition) || RECORD_CONDITION_META[0];
  const sources = getEvaluatedSources(profile.sourceIds, referenceDate);

  const uncertaintyFlags = [];
  if (profile.code === 'OTHER') {
    uncertaintyFlags.push({
      severity: 'warning',
      code: 'jurisdiction_unlisted',
      message:
        'Detailed state rules are not catalogued for this State/UT. Confirm your competent revenue office, fees, and appeal deadlines locally.',
    });
  }
  if (profile.fees.status !== 'verified') {
    uncertaintyFlags.push({
      severity: 'info',
      code: 'fee_not_verified',
      message: profile.fees.summary,
    });
  }
  if (recordCondition === 'conflicting_map_versions') {
    uncertaintyFlags.push({
      severity: 'warning',
      code: 'conflicting_records',
      message:
        'Online and certified map versions appear to conflict. Ask the revenue office in writing which dated sheet controls before acting.',
    });
  }
  if (recordCondition === 'missing_pages_or_sketch') {
    uncertaintyFlags.push({
      severity: 'warning',
      code: 'missing_annexure',
      message:
        'A notice or report without its parcel sketch, seal, or signature page is incomplete. Request a certified copy immediately.',
    });
  }
  if (recordCondition === 'no_public_record_found') {
    uncertaintyFlags.push({
      severity: 'info',
      code: 'record_unavailable',
      message:
        'Lack of an online record does not mean no record exists. Check with the Tehsil/Taluka/Patwari record room or file a copy request.',
    });
  }
  if (noticeStatus === 'notice_rescheduled_or_missing_date') {
    uncertaintyFlags.push({
      severity: 'warning',
      code: 'hearing_date_unconfirmed',
      message:
        'Confirm the current hearing/measurement date and venue directly with the issuing office before travelling.',
    });
  }
  if (noticeStatus === 'ex_parte_or_no_notice_alleged') {
    uncertaintyFlags.push({
      severity: 'warning',
      code: 'possible_notice_defect',
      message:
        'Where affected parties were not served notice, record the exact facts and request the service-proof sheet from the case file. Consult DLSA or an advocate promptly.',
    });
  }
  if (scenario.id === 'abadi_svamitva_discrepancy') {
    uncertaintyFlags.push({
      severity: 'info',
      code: 'svamitva_scope',
      message:
        'SVAMITVA applies only to notified rural inhabited (abadi) areas, not agricultural survey plots.',
    });
  }

  const prioritizedChecklist = EVIDENCE_CHECKLIST_ITEMS.map((item) => {
    const matchesScenario = item.scenarios.includes(scenario.id);
    return {
      ...item,
      recommended: matchesScenario || item.priority === 'essential',
      rank: matchesScenario ? (item.priority === 'essential' ? 1 : 2) : 3,
    };
  }).sort((a, b) => a.rank - b.rank);

  const hasExpiredSource = sources.some(
    (s) => s.quality.status === 'expired' || s.quality.status === 'conflicting',
  );

  return {
    profile,
    scenario,
    recordCondition: conditionMeta,
    noticeStatus,
    sources,
    hasExpiredSource,
    uncertaintyFlags,
    prioritizedChecklist,
    hearingQuestions: HEARING_PREP_QUESTIONS,
    timelines: profile.timelines,
    verifiedTimelineCount: profile.timelines.filter((t) => t.status === 'verified').length,
    unverifiedTimelineCount: profile.timelines.filter((t) => t.status !== 'verified').length,
    titleDisclaimer:
      'Not a title determination: Revenue demarcation establishes or reviews physical boundary marks under state law. Contested ownership/title requires a competent Civil Court.',
    referenceDate,
  };
}

/**
 * Filters evaluated sources by query text and data-quality status.
 */
export function filterSources(sources, { query = '', statusFilter = 'all' } = {}) {
  const q = sanitizePlainLine(query, 80).toLowerCase();
  return (sources || []).filter((src) => {
    if (statusFilter !== 'all' && src.quality?.status !== statusFilter) return false;
    if (!q) return true;
    const haystack = [src.title, src.authority, src.jurisdiction, src.coverage, src.kind]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Validates, redacts, and builds a sanitized local case-note entry.
 */
export function createSanitizedCaseEntry(rawInput, { existingCount = 0 } = {}) {
  const validStateCodes = getAllStateCodes();
  const safeAlias = redactSensitiveText(sanitizePlainLine(rawInput?.parcelAlias, 80));
  const safeNotes = redactSensitiveText(sanitizePlainLine(rawInput?.notes, 1200));
  const refCheck = validateMaskedReference(rawInput?.maskedRef);

  const entryCandidate = {
    parcelAlias: safeAlias.sanitized,
    stateCode: rawInput?.stateCode || 'UP',
    scenarioId: rawInput?.scenarioId || 'request_demarcation',
    stage: rawInput?.stage || 'records_check',
    eventDate: String(rawInput?.eventDate || '').trim(),
    orderOrNoticeDate: String(rawInput?.orderOrNoticeDate || '').trim(),
    hearingDate: String(rawInput?.hearingDate || '').trim(),
    maskedRef: refCheck.valid ? maskReference(refCheck.value) : '',
    recordCondition: rawInput?.recordCondition || 'complete_and_consistent',
    noticeStatus: rawInput?.noticeStatus || 'no_notice_yet',
    approxLat: rawInput?.approxLat ?? '',
    approxLng: rawInput?.approxLng ?? '',
    notes: safeNotes.sanitized,
    titleDetermined: rawInput?.titleDetermined === true,
    officiallyConfirmed: rawInput?.officiallyConfirmed === true,
  };

  const validation = validateCaseEntry(entryCandidate, { validStateCodes });
  const errors = { ...validation.errors };
  if (!refCheck.valid) {
    errors.maskedRef = refCheck.error;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, entry: null, redactions: [] };
  }

  const coords = validateApproximateCoordinates(
    entryCandidate.approxLat,
    entryCandidate.approxLng,
  );
  const redactions = Array.from(new Set([...safeAlias.detected, ...safeNotes.detected]));

  const entry = {
    id: `local-${Date.now()}-${existingCount + 1}`,
    provenance: RECORD_PROVENANCE_TYPES.USER_ENTERED,
    isIllustrativeSample: false,
    ...entryCandidate,
    approxLat: coords.provided ? String(coords.lat) : '',
    approxLng: coords.provided ? String(coords.lng) : '',
    redactionApplied: redactions.length > 0,
    redactedTypes: redactions,
    createdAt: new Date().toISOString(),
  };

  return { ok: true, errors: {}, entry, redactions };
}

/**
 * Generates a neutral, redacted plain-text preparation draft (NOT a legal filing).
 */
export function buildDraftSummaryText(routingPlan, entries = [], checkedIds = []) {
  const profile = routingPlan?.profile || STATE_PROFILES.OTHER;
  const scenario = routingPlan?.scenario || SCENARIO_OPTIONS[0];
  const lines = [
    'RURAL LAND BOUNDARY DEMARCATION & OBJECTION PREPARATION SUMMARY',
    'NOTICE: Informational preparation note only. NOT a government submission, legal advice, or title determination.',
    `Jurisdiction: ${profile.name} (${profile.code})`,
    `Local Process Term: ${profile.localTerm}`,
    `Primary Statute: ${profile.primaryStatute}`,
    `Receiving Office (confirm locally): ${profile.receivingOffice}`,
    `Selected Scenario: ${scenario.label}`,
    `Reference Verification Date: ${routingPlan?.referenceDate || CATALOG_METADATA.lastVerifiedDate}`,
    '',
    'RECORDED TIMELINES (ONLY WHERE VERIFIED):',
    ...(routingPlan?.timelines || []).map(
      (t) => `- ${t.label}: ${t.value} [${t.status.toUpperCase()}] (${t.trigger})`,
    ),
    '',
    `FEE STATUS [${(profile.fees?.status || 'missing').toUpperCase()}]: ${profile.fees?.summary || 'Confirm locally.'}`,
    '',
    `EVIDENCE CHECKLIST MARKED READY: ${checkedIds.length} item(s)`,
    '',
    'LOCAL LOGGED ENTRIES (REDACTED & MASKED):',
  ];

  if (!entries.length) {
    lines.push('- No local entries recorded.');
  } else {
    entries.forEach((e, idx) => {
      const stageLabel = CASE_STAGE_LABELS[e.stage] || e.stage;
      const origin = e.isIllustrativeSample ? 'ILLUSTRATIVE SAMPLE' : 'USER-ENTERED (UNVERIFIED)';
      lines.push(
        `${idx + 1}. [${origin}] ${e.parcelAlias} | ${e.stateCode} | ${stageLabel} | Event: ${e.eventDate}${e.maskedRef ? ` | Ref: ${e.maskedRef}` : ''}`,
      );
      if (e.notes) lines.push(`   Note: ${e.notes}`);
    });
  }

  lines.push('');
  lines.push('OFFICIAL SOURCES:');
  (routingPlan?.sources || []).forEach((s) => {
    lines.push(`- ${s.title} (${s.authority}) — ${s.url} [Status: ${s.quality?.status}, Last verified: ${s.lastVerifiedDate}]`);
  });

  return lines.join('\n');
}

/**
 * Safe JSON export excluding raw PII and marking provenance clearly.
 */
export function buildSafeJsonExport(routingPlan, entries = [], checkedIds = []) {
  return JSON.stringify(
    {
      schemaVersion: CATALOG_METADATA.schemaVersion,
      moduleId: CATALOG_METADATA.moduleId,
      disclaimer: CATALOG_METADATA.scopeNotice,
      exportedAt: new Date().toISOString(),
      jurisdiction: {
        code: routingPlan?.profile?.code,
        name: routingPlan?.profile?.name,
        primaryStatute: routingPlan?.profile?.primaryStatute,
      },
      checkedEvidenceIds: checkedIds,
      entries: (entries || []).map((e) => ({
        id: e.id,
        provenance: e.provenance,
        isIllustrativeSample: Boolean(e.isIllustrativeSample),
        parcelAlias: e.parcelAlias,
        stateCode: e.stateCode,
        scenarioId: e.scenarioId,
        stage: e.stage,
        eventDate: e.eventDate,
        orderOrNoticeDate: e.orderOrNoticeDate || null,
        hearingDate: e.hearingDate || null,
        maskedRef: e.maskedRef || '',
        approxLat: e.approxLat || null,
        approxLng: e.approxLng || null,
        notes: e.notes || '',
      })),
      sources: (routingPlan?.sources || []).map((s) => ({
        id: s.id,
        title: s.title,
        url: s.url,
        jurisdiction: s.jurisdiction,
        lastVerifiedDate: s.lastVerifiedDate,
        qualityStatus: s.quality?.status,
      })),
    },
    null,
    2,
  );
}

/**
 * CWE-1236 safe CSV export of local case entries.
 */
export function buildSafeCsvExport(entries = []) {
  const headers = [
    'ID',
    'Provenance',
    'Parcel Alias',
    'State',
    'Scenario',
    'Stage',
    'Event Date',
    'Notice/Order Date',
    'Hearing Date',
    'Masked Ref',
    'Notes (Redacted)',
  ];
  const rows = (entries || []).map((e) => [
    e.id,
    e.isIllustrativeSample ? 'illustrative_sample' : 'user_entered',
    e.parcelAlias,
    e.stateCode,
    e.scenarioId,
    CASE_STAGE_LABELS[e.stage] || e.stage,
    e.eventDate,
    e.orderOrNoticeDate || '',
    e.hearingDate || '',
    e.maskedRef || '',
    e.notes || '',
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
