/**
 * @file engine.js
 * @description Pure, deterministic workflow engine for Issue #7495:
 * Panchayat Resolution and Local Development Work Transparency Portal Guide.
 *
 * Key guarantees:
 * - Source freshness & review state never hide stale, missing, conflicting, or
 *   unavailable records.
 * - Unverified community reports remain strictly separate from official reference
 *   logs and never alter `officiallyConfirmed` (always `false` client-side).
 * - Uncertain jurisdiction rules (e.g., PESA / Sixth Schedule / stale circulars)
 *   emit explicit caution banners instead of presenting assumptions as facts.
 */

import {
  DOCUMENT_CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
  RESOLUTION_WORKFLOW_STAGES,
  STATE_PROFILES,
  WORK_CATEGORIES,
} from './catalog.js';
import {
  AGING_AFTER_DAYS,
  CATALOG_RULE_VERSION,
  COMMUNITY_OBSERVATION_TYPES,
  CORRECTION_ISSUE_TYPES,
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIER_LABELS,
  LOCAL_JURISDICTION_TIERS,
  RECORD_PROVENANCE_TYPES,
  RESOLUTION_TYPES,
  REVIEW_STATE_LABELS,
  SCHEDULE_AREA_MODES,
  STALE_AFTER_DAYS,
  WORK_RECORD_STATUSES,
  WORK_STAGE_IDS,
  isIsoDate,
  validateCommunityReportSchema,
  validateOfficialWorkEntrySchema,
} from './schema.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  safeHttpsUrl,
  sanitizePlainLine,
  validateMaskedRef,
  validateMinimalReporterTag,
} from './privacy.js';

function diffDaysUtc(olderIso, newerIso) {
  const older = new Date(`${olderIso}T00:00:00Z`).getTime();
  const newer = new Date(`${newerIso}T00:00:00Z`).getTime();
  if (Number.isNaN(older) || Number.isNaN(newer)) return null;
  return Math.floor((newer - older) / (1000 * 60 * 60 * 24));
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeRefDate = isIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const declared = source?.declaredStatus || 'verified';

  if (declared === 'unavailable') {
    return {
      status: 'unavailable',
      reviewState: 'source_unreachable',
      reviewLabel: REVIEW_STATE_LABELS.source_unreachable,
      label: 'Unavailable',
      daysOld: null,
      needsCaution: true,
      summary: 'Portal feed intermittently unreachable; rely on offline office inspection or central cross-check.',
    };
  }
  if (declared === 'conflicting') {
    return {
      status: 'conflicting',
      reviewState: 'flagged_conflict',
      reviewLabel: REVIEW_STATE_LABELS.flagged_conflict,
      label: 'Conflicting',
      daysOld: source?.lastVerifiedDate ? diffDaysUtc(source.lastVerifiedDate, safeRefDate) : null,
      needsCaution: true,
      summary: 'Diverging records observed across portals; verify signed Panchayat register / MB extract.',
    };
  }
  if (declared === 'incomplete' || !source?.lastVerifiedDate || !isIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'incomplete',
      reviewState: 'pending_verification',
      reviewLabel: REVIEW_STATE_LABELS.pending_verification,
      label: 'Incomplete',
      daysOld: null,
      needsCaution: true,
      summary: 'Verification metadata is missing or pending review; do not treat as confirmed current guidance.',
    };
  }

  const daysOld = diffDaysUtc(source.lastVerifiedDate, safeRefDate);
  if (daysOld === null) {
    return {
      status: 'incomplete',
      reviewState: 'pending_verification',
      reviewLabel: REVIEW_STATE_LABELS.pending_verification,
      label: 'Incomplete',
      daysOld: null,
      needsCaution: true,
      summary: 'Verification date could not be evaluated; confirm directly with the authority.',
    };
  }

  if (declared === 'stale' || daysOld > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      reviewState: 'review_overdue',
      reviewLabel: REVIEW_STATE_LABELS.review_overdue,
      label: 'Stale (>180 days)',
      daysOld,
      needsCaution: true,
      summary: `Last verified ${daysOld} days ago — re-check directly on the official portal or at the office.`,
    };
  }

  if (daysOld > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      reviewState: 'recheck_recommended',
      reviewLabel: REVIEW_STATE_LABELS.recheck_recommended,
      label: 'Aging (91–180 days)',
      daysOld,
      needsCaution: true,
      summary: `Last verified ${daysOld} days ago — confirm active circulars and meeting dates before relying on it.`,
    };
  }

  return {
    status: 'verified',
    reviewState: 'approved_current',
    reviewLabel: REVIEW_STATE_LABELS.approved_current,
    label: 'Verified',
    daysOld: Math.max(0, daysOld),
    needsCaution: false,
    summary: `Verified within ${AGING_AFTER_DAYS} days (${Math.max(0, daysOld)} days ago). Landing page only; check local notices.`,
  };
}

export function resolveAuthorityAndWorkflow({
  stateCode = 'MH',
  localTier = 'gram_panchayat',
  workCategoryId = 'roads_drainage',
  scheduleArea = 'general_part_ix',
  resolutionType = 'general_gram_sabha',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = STATE_PROFILES.find((item) => item.code === stateCode) || STATE_PROFILES[0];
  const category = WORK_CATEGORIES.find((item) => item.id === workCategoryId) || WORK_CATEGORIES[0];
  const tierMeta =
    LOCAL_JURISDICTION_TIERS.find((item) => item.id === localTier) || LOCAL_JURISDICTION_TIERS[0];
  const resType =
    RESOLUTION_TYPES.find((item) => item.id === resolutionType) || RESOLUTION_TYPES[0];
  const areaMode =
    SCHEDULE_AREA_MODES.find((item) => item.id === scheduleArea) || SCHEDULE_AREA_MODES[0];

  const sourceMap = new Map(OFFICIAL_SOURCES.map((src) => [src.id, src]));
  const baseIds = new Set([
    ...(state.primarySourceIds || []),
    'src-gpdp',
    'src-lgd',
    'src-rti-online',
  ]);
  if (workCategoryId === 'mgnrega_gpdp' || workCategoryId === 'irrigation_ponds') {
    baseIds.add('src-nrega-works');
    baseIds.add('src-mission-antyodaya');
  }
  if (scheduleArea === 'fifth_schedule_pesa') {
    baseIds.add('src-pesa-tribal');
  }

  const applicableSources = Array.from(baseIds)
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    }));

  const uncertaintyNotices = [];
  if (state.ruleConfidence === 'uncertain') {
    uncertaintyNotices.push(
      `Rule uncertainty notice for ${state.name}: state-level portal metadata or circular verification is incomplete/overdue. Confirm notice window, quorum, and digital archive coverage at your ${state.tierNames.block_samiti} or ${state.tierNames.district} office.`,
    );
  }
  if (scheduleArea === 'fifth_schedule_pesa') {
    if (state.pesaApplicable) {
      uncertaintyNotices.push(
        `Fifth Schedule / PESA selected (${state.name}): ${state.pesaNote}`,
      );
    } else {
      uncertaintyNotices.push(
        `PESA selection uncertainty: ${state.name} is not flagged as a Fifth Schedule state in this catalog. Verify Gazette scheduling status with the District Collectorate / Tribal Welfare office before assuming PESA rules apply.`,
      );
    }
  } else if (scheduleArea === 'sixth_schedule_or_uncertain') {
    uncertaintyNotices.push(
      'Special / Sixth Schedule / Uncertain jurisdiction selected: standard Part IX 73rd Amendment procedures may NOT apply. Verify the applicable Autonomous District Council / state notification before relying on the stages below.',
    );
  } else if (state.pesaApplicable) {
    uncertaintyNotices.push(
      `${state.name} contains notified Fifth Schedule / PESA pockets in some districts. If your village lies in a Scheduled Area, switch the Schedule Area selector above to view additional Gram Sabha consent checks.`,
    );
  }

  const cautionSources = applicableSources.filter((s) => s.freshness.needsCaution);
  if (cautionSources.length > 0) {
    uncertaintyNotices.push(
      `${cautionSources.length} applicable official source(s) require caution (${cautionSources
        .map((s) => `${s.id}: ${s.freshness.label}`)
        .join(', ')}). Use offline fallback inspection channels alongside portal lookups.`,
    );
  }

  if (resolutionType === 'revised_estimate') {
    uncertaintyNotices.push(
      'Revised Estimate selected: verify whether state financial rules require fresh Gram Sabha ratification and fresh Technical/Administrative Sanction before payment.',
    );
  } else if (resolutionType === 'emergency_or_special') {
    uncertaintyNotices.push(
      'Special/Emergency Meeting selected: confirm whether shorter notice periods and post-facto ratification rules under your State Act were actually met.',
    );
  }

  const checklist = DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    if (item.requiredFor === 'pesa') return scheduleArea === 'fifth_schedule_pesa';
    if (item.requiredFor === 'physical_work') return workCategoryId !== 'mgnrega_gpdp';
    return true;
  });

  const configuredStages = RESOLUTION_WORKFLOW_STAGES.map((stage) => {
    let tierLabel = GOVERNANCE_TIER_LABELS[stage.defaultTier] || stage.defaultTier;
    if (stage.defaultTier === 'gram_panchayat') {
      tierLabel = state.tierNames.gram_panchayat;
    } else if (stage.defaultTier === 'block_samiti') {
      tierLabel = state.tierNames.block_samiti;
    } else if (stage.defaultTier === 'district') {
      tierLabel = state.tierNames.district;
    }
    const isHighlighted =
      (resolutionType === 'gpdp_priority' && stage.id === 'gpdp_action_plan_upload') ||
      (resolutionType === 'revised_estimate' && stage.id === 'technical_admin_sanction') ||
      (resolutionType === 'social_audit_action' && stage.id === 'social_audit_completion') ||
      (resolutionType === 'general_gram_sabha' && stage.id === 'resolution_minuted') ||
      (resolutionType === 'emergency_or_special' && stage.id === 'gram_sabha_proposal');

    return {
      ...stage,
      resolvedAuthorityLabel: tierLabel,
      isHighlighted,
    };
  });

  const authorityChain = [
    { tier: 'gram_panchayat', label: state.tierNames.gram_panchayat },
    { tier: 'block_samiti', label: state.tierNames.block_samiti },
    { tier: 'district', label: state.tierNames.district },
  ];

  const selectedTierLabel =
    localTier === 'gram_panchayat'
      ? state.tierNames.gram_panchayat
      : localTier === 'block_samiti'
        ? state.tierNames.block_samiti
        : state.tierNames.district;

  return {
    state,
    category,
    tierMeta,
    selectedTierLabel,
    resolutionType: resType,
    scheduleArea: areaMode,
    authorityChain,
    configuredStages,
    checklist,
    applicableSources,
    uncertaintyNotices,
    hasUncertainRules: uncertaintyNotices.length > 0,
    ruleVersion: CATALOG_RULE_VERSION,
    referenceDate: isIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
  };
}

export function filterOfficialSources({
  search = '',
  tier = 'all',
  stateCode = 'all',
  freshnessFilter = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const query = sanitizePlainLine(search, 100).toLowerCase();
  const stateObj = stateCode !== 'all' ? STATE_PROFILES.find((s) => s.code === stateCode) : null;

  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  })).filter((item) => {
    if (tier !== 'all' && item.tier !== tier) return false;
    if (stateObj) {
      const geo = item.geography.toLowerCase();
      const matchesState =
        geo.includes(stateObj.name.toLowerCase()) ||
        geo.includes('all states') ||
        geo.includes('all rural') ||
        geo.includes('all districts') ||
        geo.includes('union ministries') ||
        (stateObj.pesaApplicable && geo.includes('fifth schedule'));
      if (!matchesState) return false;
    }
    if (freshnessFilter === 'needs_attention' && !item.freshness.needsCaution) return false;
    if (freshnessFilter === 'verified_only' && item.freshness.status !== 'verified') return false;
    if (
      freshnessFilter !== 'all' &&
      freshnessFilter !== 'needs_attention' &&
      freshnessFilter !== 'verified_only' &&
      item.freshness.status !== freshnessFilter
    ) {
      return false;
    }
    if (query) {
      const haystack = [
        item.id,
        item.title,
        item.authority,
        item.geography,
        item.recordTypes,
        item.notes,
        item.fallbackChannel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function validateOfficialWorkEntryInput(input = {}) {
  const errors = {};
  const refCheck = validateMaskedRef(input.maskedWorkRef, 'masked resolution or work reference');
  if (!refCheck.valid) errors.maskedWorkRef = refCheck.error;

  const stateCode = sanitizePlainLine(input.stateCode || '', 8).toUpperCase();
  if (!STATE_PROFILES.some((s) => s.code === stateCode)) {
    errors.stateCode = 'Select a valid State or Union Territory.';
  }

  const workCategoryId = sanitizePlainLine(input.workCategoryId || '', 48);
  if (!WORK_CATEGORIES.some((c) => c.id === workCategoryId)) {
    errors.workCategoryId = 'Select a valid development work category.';
  }

  const stageId = sanitizePlainLine(input.stageId || '', 48);
  if (!WORK_STAGE_IDS.includes(stageId)) {
    errors.stageId = 'Select a valid lifecycle stage.';
  }

  const statusId = sanitizePlainLine(input.statusId || '', 48);
  if (!WORK_RECORD_STATUSES.includes(statusId)) {
    errors.statusId = 'Select a valid record status.';
  }

  const resolutionDate = sanitizePlainLine(input.resolutionDate || '', 12);
  if (resolutionDate && !isIsoDate(resolutionDate)) {
    errors.resolutionDate = 'Enter resolution date as YYYY-MM-DD or leave blank.';
  }

  const portalUpdatedDate = sanitizePlainLine(input.portalUpdatedDate || '', 12);
  if (portalUpdatedDate && !isIsoDate(portalUpdatedDate)) {
    errors.portalUpdatedDate = 'Enter portal update date as YYYY-MM-DD or leave blank.';
  }
  if (
    resolutionDate &&
    portalUpdatedDate &&
    isIsoDate(resolutionDate) &&
    isIsoDate(portalUpdatedDate) &&
    portalUpdatedDate < resolutionDate
  ) {
    errors.portalUpdatedDate = 'Portal update date cannot be earlier than the resolution date.';
  }

  const rawAmount =
    input.sanctionedAmountInr === '' ||
    input.sanctionedAmountInr === null ||
    input.sanctionedAmountInr === undefined
      ? ''
      : String(input.sanctionedAmountInr).replace(/,/g, '').trim();
  let parsedAmount = null;
  if (rawAmount !== '') {
    if (!/^\d+(?:\.\d{1,2})?$/.test(rawAmount)) {
      errors.sanctionedAmountInr = 'Enter a non-negative INR amount (digits only, e.g. 480000).';
    } else {
      parsedAmount = Number(rawAmount);
      if (!Number.isFinite(parsedAmount) || parsedAmount > 1000000000) {
        errors.sanctionedAmountInr = 'Amount exceeds reasonable local Panchayat work ceiling; verify figure.';
      }
    }
  }

  const shortTitle = sanitizePlainLine(input.shortTitle || '', 140);
  if (shortTitle.length < 5) {
    errors.shortTitle = 'Provide a brief factual work title (at least 5 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      maskedWorkRef: refCheck.value,
      stateCode,
      workCategoryId,
      stageId,
      statusId,
      resolutionDate,
      portalUpdatedDate,
      sanctionedAmountInr: parsedAmount,
      shortTitle,
    },
  };
}

export function createOfficialWorkEntry(input = {}) {
  const check = validateOfficialWorkEntryInput(input);
  if (!check.valid) {
    return { ok: false, errors: check.errors, entry: null, redactions: [] };
  }

  const titleClean = redactSensitiveText(check.normalized.shortTitle);
  const noteClean = redactSensitiveText(sanitizePlainLine(input.officialSummaryNote || '', 600));
  const sourceClean = redactSensitiveText(
    sanitizePlainLine(input.reportedSourceLabel || 'Resident-logged official portal reference', 120),
  );

  const stageObj = RESOLUTION_WORKFLOW_STAGES.find((s) => s.id === check.normalized.stageId);
  const entry = {
    id: `off-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    maskedWorkRef: check.normalized.maskedWorkRef,
    stateCode: check.normalized.stateCode,
    localTier: sanitizePlainLine(input.localTier || 'gram_panchayat', 32) || 'gram_panchayat',
    workCategoryId: check.normalized.workCategoryId,
    resolutionType: sanitizePlainLine(input.resolutionType || 'general_gram_sabha', 40) || 'general_gram_sabha',
    stageId: check.normalized.stageId,
    statusId: check.normalized.statusId,
    responsibleTier: stageObj?.defaultTier || 'gram_panchayat',
    resolutionDate: check.normalized.resolutionDate,
    portalUpdatedDate: check.normalized.portalUpdatedDate,
    sanctionedAmountInr: check.normalized.sanctionedAmountInr,
    reportedSourceLabel: sourceClean.sanitized,
    shortTitle: titleClean.sanitized,
    officialSummaryNote: noteClean.sanitized,
    provenance: RECORD_PROVENANCE_TYPES.USER_LOGGED_REFERENCE,
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  const schemaCheck = validateOfficialWorkEntrySchema(entry);
  if (!schemaCheck.valid) {
    return {
      ok: false,
      errors: { form: schemaCheck.errors.join(' ') },
      entry: null,
      redactions: [],
    };
  }

  const redactions = [
    ...titleClean.findings,
    ...noteClean.findings,
    ...sourceClean.findings,
  ].filter((item, index, arr) => arr.findIndex((x) => x.key === item.key) === index);

  return { ok: true, errors: {}, entry, redactions };
}

export function validateCommunityReportInput(input = {}) {
  const errors = {};
  const stateCode = sanitizePlainLine(input.stateCode || '', 8).toUpperCase();
  if (!STATE_PROFILES.some((s) => s.code === stateCode)) {
    errors.stateCode = 'Select a valid State or Union Territory.';
  }

  const allowedObs = COMMUNITY_OBSERVATION_TYPES.map((t) => t.id);
  const observationType = sanitizePlainLine(input.observationType || '', 48);
  if (!allowedObs.includes(observationType)) {
    errors.observationType = 'Select an observation category.';
  }

  const observedDate = sanitizePlainLine(input.observedDate || '', 12);
  if (!isIsoDate(observedDate)) {
    errors.observedDate = 'Enter observation date as YYYY-MM-DD.';
  }

  const linkedWorkRefRaw = sanitizePlainLine(input.linkedWorkRef || '', 48);
  let linkedWorkRef = '';
  if (linkedWorkRefRaw) {
    const refCheck = validateMaskedRef(linkedWorkRefRaw, 'linked masked work reference');
    if (!refCheck.valid) {
      errors.linkedWorkRef = refCheck.error;
    } else {
      linkedWorkRef = refCheck.value;
    }
  }

  const tagCheck = validateMinimalReporterTag(input.reporterTag || '');
  if (!tagCheck.valid) {
    errors.reporterTag = tagCheck.error;
  }

  const rawReportedAmt =
    input.reportedAmountInr === '' ||
    input.reportedAmountInr === null ||
    input.reportedAmountInr === undefined
      ? ''
      : String(input.reportedAmountInr).replace(/,/g, '').trim();
  let reportedAmountInr = null;
  if (rawReportedAmt !== '') {
    if (!/^\d+(?:\.\d{1,2})?$/.test(rawReportedAmt)) {
      errors.reportedAmountInr = 'Enter a non-negative INR figure or leave blank.';
    } else {
      reportedAmountInr = Number(rawReportedAmt);
    }
  }

  const summary = sanitizePlainLine(input.observationSummary || '', 500);
  if (summary.length < 10) {
    errors.observationSummary = 'Write at least 10 characters describing what was observed factually.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      stateCode,
      observationType,
      observedDate,
      linkedWorkRef,
      reporterTag: tagCheck.value,
      reportedAmountInr,
      observationSummary: summary,
    },
  };
}

export function createCommunityReport(input = {}) {
  const check = validateCommunityReportInput(input);
  if (!check.valid) {
    return { ok: false, errors: check.errors, report: null, redactions: [] };
  }

  const summaryClean = redactSensitiveText(check.normalized.observationSummary);
  const reportRef = `OBS-${check.normalized.stateCode}-${String(Date.now()).slice(-4)}`;

  const report = {
    id: `com-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    reportRef,
    linkedWorkRef: check.normalized.linkedWorkRef,
    stateCode: check.normalized.stateCode,
    observationType: check.normalized.observationType,
    observedDate: check.normalized.observedDate,
    reporterTag: check.normalized.reporterTag,
    reportedAmountInr: check.normalized.reportedAmountInr,
    observationSummary: summaryClean.sanitized,
    provenance: RECORD_PROVENANCE_TYPES.UNVERIFIED_COMMUNITY_REPORT,
    reviewState: 'unverified_pending_official_check',
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  const schemaCheck = validateCommunityReportSchema(report);
  if (!schemaCheck.valid) {
    return {
      ok: false,
      errors: { form: schemaCheck.errors.join(' ') },
      report: null,
      redactions: [],
    };
  }

  return {
    ok: true,
    errors: {},
    report,
    redactions: summaryClean.findings,
  };
}

export function detectRecordConflicts(officialEntry, communityReports = []) {
  if (!officialEntry || typeof officialEntry !== 'object') {
    return {
      conflictSeverity: 'insufficient_data',
      flags: ['No official work reference selected.'],
      linkedUnverifiedCount: 0,
      recommendedAction: 'Log or select an official reference first before comparing observations.',
    };
  }

  const flags = [];
  let severityRank = 0; // 0 none, 1 needs_review, 2 material_mismatch

  if (officialEntry.statusId === 'record_unavailable') {
    flags.push('Official record is marked unavailable online — do not assume the work is cancelled or completed.');
    severityRank = Math.max(severityRank, 1);
  }
  if (officialEntry.statusId === 'disputed_or_mismatched') {
    flags.push('Status explicitly flagged as disputed or mismatched across official documents.');
    severityRank = Math.max(severityRank, 2);
  }
  if (!officialEntry.resolutionDate) {
    flags.push('Missing Gram Sabha / GP resolution date — provenance incomplete.');
    severityRank = Math.max(severityRank, 1);
  }
  if (!officialEntry.portalUpdatedDate) {
    flags.push('Missing portal upload/update date — freshness cannot be confirmed.');
    severityRank = Math.max(severityRank, 1);
  }

  const linkedReports = (Array.isArray(communityReports) ? communityReports : []).filter(
    (r) => r && r.linkedWorkRef && r.linkedWorkRef === officialEntry.maskedWorkRef,
  );

  for (const report of linkedReports) {
    if (
      officialEntry.statusId === 'reported_complete' &&
      ['work_not_started', 'partial_or_poor_quality', 'unexplained_delay'].includes(
        report.observationType,
      )
    ) {
      flags.push(
        `Unverified community report (${report.reportRef}) diverges from "Reported Complete" status — requires official Measurement Book & site inspection (report is NOT treated as confirmed fact).`,
      );
      severityRank = Math.max(severityRank, 2);
    } else if (report.observationType === 'resolution_not_displayed') {
      flags.push(
        `Unverified community report (${report.reportRef}) notes missing displayed resolution copy — request inspection of signed Proceedings Register.`,
      );
      severityRank = Math.max(severityRank, 1);
    } else {
      flags.push(
        `Unverified community observation (${report.reportRef}) is linked for follow-up review only — kept separate from official record status.`,
      );
      severityRank = Math.max(severityRank, 1);
    }

    if (
      typeof officialEntry.sanctionedAmountInr === 'number' &&
      officialEntry.sanctionedAmountInr > 0 &&
      typeof report.reportedAmountInr === 'number' &&
      Math.abs(officialEntry.sanctionedAmountInr - report.reportedAmountInr) /
        officialEntry.sanctionedAmountInr >
        0.1
    ) {
      flags.push(
        `Amount variance >10% between logged official sanction (INR ${officialEntry.sanctionedAmountInr}) and unverified report (${report.reportRef}: INR ${report.reportedAmountInr}). Verify revised estimate / AS order.`,
      );
      severityRank = Math.max(severityRank, 2);
    }
  }

  const conflictSeverity =
    severityRank === 2
      ? 'material_mismatch'
      : severityRank === 1
        ? 'needs_review'
        : 'none';

  const recommendedAction =
    conflictSeverity === 'material_mismatch'
      ? 'Request certified copies of the Gram Sabha resolution, revised AS/TS, and Measurement Book from the GP Secretary or Block office (BDO/EO).'
      : conflictSeverity === 'needs_review'
        ? 'Cross-check missing metadata or linked unverified observations against physical notice boards and eGramSwaraj.'
        : 'No conflicts logged in your local tracker; continue confirming current status directly on official portals.';

  return {
    conflictSeverity,
    flags,
    linkedUnverifiedCount: linkedReports.length,
    recommendedAction,
  };
}

export function evaluateReviewQueue(
  officialEntries = [],
  communityReports = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const sourceStats = {
    total: sources.length,
    verified: 0,
    aging: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
  };

  for (const src of sources) {
    const f = evaluateSourceFreshness(src, referenceDate);
    sourceStats[f.status] = (sourceStats[f.status] || 0) + 1;
  }

  const officialUserCount = officialEntries.filter((e) => !e.isIllustrativeSample).length;
  const officialSampleCount = officialEntries.filter((e) => e.isIllustrativeSample).length;
  const flaggedOfficialCount = officialEntries.filter(
    (e) => detectRecordConflicts(e, communityReports).conflictSeverity !== 'none',
  ).length;
  const communityUnverifiedCount = communityReports.length;

  return {
    sourceStats,
    officialUserCount,
    officialSampleCount,
    flaggedOfficialCount,
    communityUnverifiedCount,
    sourcesNeedingAttention:
      sourceStats.aging +
      sourceStats.stale +
      sourceStats.incomplete +
      sourceStats.conflicting +
      sourceStats.unavailable,
  };
}

export function buildSourceCorrectionDraft(input = {}) {
  const sourceId = sanitizePlainLine(input.sourceId || '', 64);
  const source = OFFICIAL_SOURCES.find((s) => s.id === sourceId);
  const issueType = sanitizePlainLine(input.issueType || '', 40);
  const allowedIssues = CORRECTION_ISSUE_TYPES.map((i) => i.id);
  const errors = {};

  if (!source) {
    errors.sourceId = 'Choose an official source from the directory.';
  }
  if (!allowedIssues.includes(issueType)) {
    errors.issueType = 'Select a correction issue type.';
  }

  const rawUrl = sanitizePlainLine(input.replacementUrl || '', 300);
  let safeReplacementUrl = null;
  if (rawUrl) {
    safeReplacementUrl = safeHttpsUrl(rawUrl, { allowAnyOfficialGov: true });
    if (!safeReplacementUrl) {
      errors.replacementUrl =
        'Replacement URL must be https:// on an official .gov.in or .nic.in domain (no credentials, IP literals, or shorteners).';
    }
  }

  const rawSummary = sanitizePlainLine(input.description || '', 600);
  if (rawSummary.length < 12) {
    errors.description = 'Describe what changed or conflicts (at least 12 characters).';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, draft: null };
  }

  const cleaned = redactSensitiveText(rawSummary);
  return {
    ok: true,
    errors: {},
    draft: {
      issueReference: '#7495',
      ruleVersion: CATALOG_RULE_VERSION,
      sourceId: source.id,
      sourceTitle: source.title,
      issueType,
      replacementUrl: safeReplacementUrl,
      redactedDescription: cleaned.sanitized,
      redactedPatternsCount: cleaned.redactedCount,
      redactedCategories: cleaned.findings.map((f) => f.label),
      transmitted: false,
      instructions:
        'Review this redacted JSON and submit it manually via a GitHub issue referencing #7495. Nothing was sent from your browser.',
    },
  };
}

export function buildJsonExport({
  officialEntries = [],
  communityReports = [],
  checkedDocs = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  return JSON.stringify(
    {
      schema: 'civic-help-setu.panchayat-resolution-transparency-guide.v1',
      issueNumber: 7495,
      ruleVersion: CATALOG_RULE_VERSION,
      exportedForDate: referenceDate,
      separationNotice:
        'officialReferenceLogs and unverifiedCommunityReports are intentionally separated. Client-entered items have officiallyConfirmed: false.',
      checkedDocumentIds: checkedDocs,
      officialReferenceLogs: officialEntries.map((entry) => ({
        ...entry,
        officiallyConfirmed: false,
        conflictCheck: detectRecordConflicts(entry, communityReports),
      })),
      unverifiedCommunityReports: communityReports.map((report) => ({
        ...report,
        provenance: RECORD_PROVENANCE_TYPES.UNVERIFIED_COMMUNITY_REPORT,
        reviewState: 'unverified_pending_official_check',
        officiallyConfirmed: false,
      })),
    },
    null,
    2,
  );
}

export function buildCsvExport(officialEntries = [], communityReports = []) {
  const headers = [
    'STREAM',
    'REFERENCE',
    'LINKED_WORK_REF',
    'STATE',
    'CATEGORY_OR_OBS_TYPE',
    'STATUS_OR_REVIEW_STATE',
    'DATE',
    'AMOUNT_INR',
    'PROVENANCE',
    'OFFICIALLY_CONFIRMED',
    'NOTES',
  ];

  const rows = [headers.map(neutralizeCsvCell).join(',')];

  for (const entry of officialEntries) {
    rows.push(
      [
        'OFFICIAL_REFERENCE_LOG',
        entry.maskedWorkRef,
        '',
        entry.stateCode,
        entry.workCategoryId,
        entry.statusId,
        entry.resolutionDate || entry.portalUpdatedDate || '',
        entry.sanctionedAmountInr ?? '',
        entry.isIllustrativeSample ? 'illustrative_sample' : 'user_logged_reference',
        'false',
        entry.officialSummaryNote || entry.shortTitle,
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }

  for (const report of communityReports) {
    rows.push(
      [
        'UNVERIFIED_COMMUNITY_REPORT',
        report.reportRef,
        report.linkedWorkRef || '',
        report.stateCode,
        report.observationType,
        report.reviewState,
        report.observedDate,
        report.reportedAmountInr ?? '',
        'unverified_community_report',
        'false',
        report.observationSummary,
      ]
        .map(neutralizeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

export function buildPlainTextSummary(workflowPlan, officialEntries = [], communityReports = []) {
  const lines = [
    'Civic Help Setu — Panchayat Resolution & Local Development Work Transparency Guide (#7495)',
    `Rule Version: ${workflowPlan.ruleVersion} | Reference Date: ${workflowPlan.referenceDate}`,
    `Jurisdiction: ${workflowPlan.state.name} | ${workflowPlan.selectedTierLabel} | ${workflowPlan.scheduleArea.label}`,
    `Category: ${workflowPlan.category.label} | Resolution Type: ${workflowPlan.resolutionType.label}`,
    '',
    'Disclaimer: Informational guide only. User-logged references and community reports are NOT officially confirmed.',
    '',
    `Official Reference Logs (Local): ${officialEntries.length}`,
    `Unverified Community Reports (Separate Lane): ${communityReports.length}`,
  ];

  if (workflowPlan.uncertaintyNotices.length > 0) {
    lines.push('', 'Uncertainty & Freshness Notices:');
    for (const notice of workflowPlan.uncertaintyNotices) {
      lines.push(`- ${notice}`);
    }
  }

  return lines.join('\n');
}
