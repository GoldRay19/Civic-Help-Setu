/**
 * @file engine.js
 * @description Pure deterministic routing, source-freshness validation, input
 * validation, preparation packet generation, and privacy-safe correction draft
 * builders for the Air Pollution Grievance Evidence and Multi-Authority Routing
 * System (#6883 / #6863 / #6923).
 */

import {
  CATEGORY_OPTIONS,
  CHECKLIST_GROUPS,
  CORRECTION_ISSUE_TYPES,
  FRESHNESS_META,
  LOCAL_BODY_OPTIONS,
  MODULE_META,
  OFFICIAL_SOURCES,
  STAGE_OPTIONS,
  STATE_OPTIONS,
  TIER_LABELS,
  URGENCY_OPTIONS,
} from './catalog.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
  sanitizePublicSummaryRecord,
} from './privacy.js';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const KNOWN_SOURCE_STATUSES = new Set([
  'active',
  'stale',
  'conflicting',
  'expired',
  'unverified',
  'unavailable',
]);

function hasNonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function normalizeMaxAgeDays(value) {
  return Number.isFinite(value) && value >= 0
    ? value
    : MODULE_META.maxFreshnessAgeDays;
}

/**
 * Parses a strict YYYY-MM-DD calendar date to UTC day index.
 * Rejects impossible calendar dates such as 2026-02-30.
 */
export function parseIsoDay(value) {
  if (typeof value !== 'string') return NaN;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return NaN;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));

  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return NaN;
  }

  return Math.floor(utc.getTime() / MS_PER_DAY);
}

/**
 * Returns a safe current ISO date string when running in a browser or server,
 * falling back to the module default reference date if unavailable.
 */
export function getEffectiveReferenceDate(overrideDate) {
  if (Number.isFinite(parseIsoDay(overrideDate))) {
    return overrideDate.trim();
  }
  const nowIso = new Date().toISOString().slice(0, 10);
  if (Number.isFinite(parseIsoDay(nowIso))) {
    return nowIso;
  }
  return MODULE_META.defaultReferenceDate;
}

/**
 * Evaluates source integrity and freshness.
 * Withholds clickable links whenever status is conflicting, expired, unverified,
 * or unavailable. Stale sources stay visible with an explicit re-verification warning.
 */
export function evaluateSourceFreshness(
  source,
  referenceDate = MODULE_META.defaultReferenceDate,
  { maxAgeDays = MODULE_META.maxFreshnessAgeDays, conflictingIds = [] } = {}
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: FRESHNESS_META.unavailable.label,
      shortLabel: FRESHNESS_META.unavailable.shortLabel,
      reason: 'No official source record is available for this jurisdiction.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }

  const refDay = parseIsoDay(referenceDate);
  const safeUrl = safeOfficialHttpsUrl(source.url);
  const isConflict =
    source.status === 'conflicting' ||
    source.conflicting === true ||
    conflictingIds.includes(source.id);

  if (isConflict) {
    return {
      status: 'conflicting',
      label: FRESHNESS_META.conflicting.label,
      shortLabel: FRESHNESS_META.conflicting.shortLabel,
      reason:
        source.conflictNote ||
        'Conflicting official notices or portal instructions detected; link withheld pending review.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }

  if (source.status === 'unavailable') {
    return {
      status: 'unavailable',
      label: FRESHNESS_META.unavailable.label,
      shortLabel: FRESHNESS_META.unavailable.shortLabel,
      reason: source.notes || FRESHNESS_META.unavailable.description,
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }

  const effectiveMaxAgeDays = normalizeMaxAgeDays(maxAgeDays);
  const verifiedDay = parseIsoDay(source.lastVerifiedDate);
  const hasKnownStatus =
    source.status == null || KNOWN_SOURCE_STATUSES.has(source.status);
  const hasRequiredMeta = Boolean(
    hasNonEmptyText(source.title) &&
      hasNonEmptyText(source.authority) &&
      hasNonEmptyText(source.geography) &&
      hasNonEmptyText(source.ruleVersion) &&
      safeUrl &&
      hasKnownStatus &&
      Number.isFinite(verifiedDay) &&
      Number.isFinite(refDay)
  );

  if (!hasRequiredMeta) {
    return {
      status: 'unverified',
      label: FRESHNESS_META.unverified.label,
      shortLabel: FRESHNESS_META.unverified.shortLabel,
      reason: !safeUrl
        ? 'Source URL failed official HTTPS domain validation; link withheld.'
        : !hasKnownStatus
          ? 'Source status value is unrecognized; link withheld pending maintainer review.'
          : 'Source is missing required metadata (authority, geography, version, or valid verification date).',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }

  if (verifiedDay > refDay) {
    return {
      status: 'unverified',
      label: FRESHNESS_META.unverified.label,
      shortLabel: FRESHNESS_META.unverified.shortLabel,
      reason: 'Last-verified date is in the future relative to the reference date; link withheld pending review.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }

  const pubDay = source.publishedDate != null ? parseIsoDay(source.publishedDate) : NaN;
  if (source.publishedDate != null && (!Number.isFinite(pubDay) || pubDay > verifiedDay)) {
    return {
      status: 'unverified',
      label: FRESHNESS_META.unverified.label,
      shortLabel: FRESHNESS_META.unverified.shortLabel,
      reason: 'Publication date is invalid or later than the last-verified date; link withheld.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }

  const expiresDay = source.expiresOn != null ? parseIsoDay(source.expiresOn) : NaN;
  if (source.expiresOn != null && !Number.isFinite(expiresDay)) {
    return {
      status: 'unverified',
      label: FRESHNESS_META.unverified.label,
      shortLabel: FRESHNESS_META.unverified.shortLabel,
      reason: 'Expiry date is invalid; link withheld pending review.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }
  if (Number.isFinite(pubDay) && Number.isFinite(expiresDay) && expiresDay < pubDay) {
    return {
      status: 'unverified',
      label: FRESHNESS_META.unverified.label,
      shortLabel: FRESHNESS_META.unverified.shortLabel,
      reason: 'Expiry date is earlier than the publication date; link withheld pending review.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: null,
      safeUrl: null,
    };
  }
  if (source.status === 'expired' || (Number.isFinite(expiresDay) && expiresDay < refDay)) {
    return {
      status: 'expired',
      label: FRESHNESS_META.expired.label,
      shortLabel: FRESHNESS_META.expired.shortLabel,
      reason:
        source.expiredNote ||
        'This notice or rule reference has expired; verify the replacement notification directly on the official portal.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: refDay - verifiedDay,
      safeUrl: null,
    };
  }

  if (source.status === 'unverified') {
    return {
      status: 'unverified',
      label: FRESHNESS_META.unverified.label,
      shortLabel: FRESHNESS_META.unverified.shortLabel,
      reason: 'Source has not yet completed maintainer verification; link withheld.',
      linkAllowed: false,
      requiresReverification: true,
      ageDays: refDay - verifiedDay,
      safeUrl: null,
    };
  }

  const ageDays = refDay - verifiedDay;
  if (source.status === 'stale' || ageDays > effectiveMaxAgeDays) {
    return {
      status: 'stale',
      label: FRESHNESS_META.stale.label,
      shortLabel: FRESHNESS_META.stale.shortLabel,
      reason: `Last verified ${ageDays} days ago (threshold: ${effectiveMaxAgeDays} days). Re-verify directly on the official portal.`,
      linkAllowed: true,
      requiresReverification: true,
      ageDays,
      safeUrl,
    };
  }

  return {
    status: 'active',
    label: FRESHNESS_META.active.label,
    shortLabel: FRESHNESS_META.active.shortLabel,
    reason: `Last verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
    linkAllowed: true,
    requiresReverification: false,
    ageDays,
    safeUrl,
  };
}

function hydrateSource(source, referenceDate, options) {
  const freshness = evaluateSourceFreshness(source, referenceDate, options);
  const shareableUrl = freshness.linkAllowed ? safeShareableOfficialUrl(source.url) : null;
  return {
    ...source,
    freshness,
    tierLabel: TIER_LABELS[source.tier] || source.tier,
    displayUrl: shareableUrl,
    shareableUrl,
  };
}

export function getAllowedLocalBodies(stateId) {
  return LOCAL_BODY_OPTIONS.filter(
    (item) => item.appliesTo.includes('all') || item.appliesTo.includes(stateId)
  );
}

/**
 * Validates guided workflow inputs and scans optional text fields for sensitive data.
 */
export function validateGrievanceInputs(values = {}) {
  const errors = {};
  const urgencyIds = new Set(URGENCY_OPTIONS.map((o) => o.id));
  const stateIds = new Set(STATE_OPTIONS.map((o) => o.id));
  const categoryIds = new Set(CATEGORY_OPTIONS.map((o) => o.id));
  const stageIds = new Set(STAGE_OPTIONS.map((o) => o.id));

  if (!urgencyIds.has(values.urgency)) {
    errors.urgency = 'Select whether anyone is in immediate danger.';
  }

  if (values.urgency === 'no_immediate_danger') {
    if (!stateIds.has(values.stateId)) {
      errors.stateId = 'Select your state, union territory, or "Other / Unsure".';
    }
    if (!categoryIds.has(values.categoryId)) {
      errors.categoryId = 'Select the air pollution issue category.';
    }
    if (!stageIds.has(values.stageId)) {
      errors.stageId = 'Select your current grievance stage.';
    }
    if (values.localBodyId) {
      const allowed = new Set(getAllowedLocalBodies(values.stateId).map((o) => o.id));
      if (!allowed.has(values.localBodyId)) {
        errors.localBodyId = 'Select a local body option valid for the chosen state.';
      }
    }
  }

  const combinedText = [values.generalArea, values.referenceId, values.factualSummary]
    .filter((v) => typeof v === 'string' && v.trim())
    .join('\n');
  const sensitiveFindings = detectSensitiveData(combinedText);

  return {
    errors,
    sensitiveFindings,
    isValid: Object.keys(errors).length === 0,
  };
}

/**
 * Resolves a jurisdiction-aware multi-authority routing plan with inline
 * official-source metadata, freshness states, caveats, and public-view preview.
 */
export function resolveRoutingPlan(
  values = {},
  {
    referenceDate = MODULE_META.defaultReferenceDate,
    sources = OFFICIAL_SOURCES,
    conflictingIds = [],
    maxAgeDays = MODULE_META.maxFreshnessAgeDays,
  } = {}
) {
  const effectiveRefDate = getEffectiveReferenceDate(referenceDate);
  const evalOptions = { maxAgeDays, conflictingIds };
  const byId = new Map(sources.map((src) => [src.id, src]));
  const hydrate = (id) => {
    const raw = byId.get(id);
    if (!raw) return null;
    return hydrateSource(raw, effectiveRefDate, evalOptions);
  };

  const validation = validateGrievanceInputs(values);

  if (values.urgency === 'immediate_danger' || values.urgency === 'unsure') {
    const emergencySource = hydrate('mha-112');
    return {
      routeState: 'urgent',
      referenceDate: effectiveRefDate,
      validation,
      headline: 'Immediate Safety First — Do Not Pause to File Online',
      summary:
        'If there is an active gas leak, spreading fire, toxic smoke, or acute breathing difficulty, move to fresh air safely and contact emergency services immediately.',
      emergencyNumber: MODULE_META.emergencyPhoneIndia,
      steps: emergencySource ? [emergencySource] : [],
      caveats: [
        'Civic Help Setu is not an emergency dispatch service.',
        'Outside India, contact your local emergency response number immediately.',
        'Return to grievance documentation only after the area is safe and emergency responders have cleared the hazard.',
      ],
      stageGuidance: null,
      publicViewPreview: sanitizePublicSummaryRecord({
        routeState: 'urgent',
        referenceDate: effectiveRefDate,
      }),
    };
  }

  if (!validation.isValid) {
    return {
      routeState: 'incomplete',
      referenceDate: effectiveRefDate,
      validation,
      headline: 'Complete Required Decision Points',
      summary: 'Select safety status, state/UT, issue category, and current stage to build your routing plan.',
      steps: [],
      caveats: [],
      stageGuidance: null,
      publicViewPreview: null,
    };
  }

  const stateMeta = STATE_OPTIONS.find((s) => s.id === values.stateId);
  const categoryMeta = CATEGORY_OPTIONS.find((c) => c.id === values.categoryId);
  const stageMeta = STAGE_OPTIONS.find((s) => s.id === values.stageId);
  const localBodyMeta =
    getAllowedLocalBodies(stateMeta.id).find((l) => l.id === values.localBodyId) ||
    LOCAL_BODY_OPTIONS.find((l) => l.id === 'unknown_local');

  const ncrApplied = Boolean(
    stateMeta.ncrDefault || (stateMeta.ncrEligible && values.ncrZone === true)
  );

  const orderedIds = [];
  const pushUnique = (id) => {
    if (id && !orderedIds.includes(id)) orderedIds.push(id);
  };

  // Local / municipal tier (only attach city-specific portal when explicitly matched)
  (localBodyMeta.localSourceIds || []).forEach(pushUnique);

  // District tier (directory lookup without fabricating a district-specific portal URL)
  if (
    categoryMeta.primaryTier === 'district' ||
    localBodyMeta.id === 'rural_panchayat' ||
    (categoryMeta.localRelevant && localBodyMeta.localSourceIds.length === 0) ||
    values.stageId === 'delayed_no_action' ||
    values.stageId === 'appeal_escalation'
  ) {
    pushUnique('district-directory-fallback');
  }

  // Regional CAQM overlay ONLY for notified NCR geography
  if (ncrApplied) {
    pushUnique('caqm-ncr');
  }

  // State SPCB / PCC tier
  if (stateMeta.spcbSourceId) {
    pushUnique(stateMeta.spcbSourceId);
    if (stateMeta.id === 'tamil_nadu') {
      pushUnique('tnpcb-helpdesk');
    }
  }

  // Central / statutory / fallback tier
  pushUnique(categoryMeta.centralHighlight);
  pushUnique('cpcb-main');
  if (categoryMeta.id === 'mixed_unclear' || categoryMeta.id === 'vehicular_smoke') {
    pushUnique('cpcb-airquality');
  }
  if (values.stageId === 'delayed_no_action' || values.stageId === 'appeal_escalation') {
    pushUnique('cpgrams-portal');
  }
  if (values.stageId === 'appeal_escalation') {
    pushUnique('air-act-1981');
  }
  pushUnique('moef-main');
  pushUnique('india-gov-directory');

  const steps = orderedIds.map(hydrate).filter(Boolean);

  const caveats = [
    stateMeta.note,
    localBodyMeta.roleNote,
    categoryMeta.guidance,
    MODULE_META.scopeDisclaimer,
  ];

  if (ncrApplied) {
    caveats.push(
      'NCR overlay active: verify current CAQM statutory directions directly on caqm.nic.in before acting; GRAP stages change dynamically.'
    );
  } else if (stateMeta.ncrEligible) {
    caveats.push(
      'Non-NCR selection: CAQM/GRAP orders are NOT applied here because they cover notified NCR and adjoining districts only.'
    );
  }

  if (localBodyMeta.localSourceIds.length === 0 && categoryMeta.localRelevant) {
    caveats.push(
      'No verified local-body portal is catalogued for this municipal/rural selection; confirm your exact local office through the National Government Directory.'
    );
  }

  const statuses = steps.map((s) => s.freshness.status);
  const hasConflict = statuses.includes('conflicting');
  const hasExpiredOrUnverified = statuses.includes('expired') || statuses.includes('unverified');
  const hasStale = statuses.includes('stale');
  const stateStep = stateMeta.spcbSourceId
    ? steps.find((s) => s.id === stateMeta.spcbSourceId)
    : null;
  const missingStateSource =
    !stateMeta.spcbSourceId || !stateStep || stateStep.freshness.status === 'unavailable';
  const missingLocalSource =
    categoryMeta.localRelevant && localBodyMeta.localSourceIds.length === 0;

  let routeState = 'active';
  if (missingStateSource) {
    routeState = 'unavailable';
  } else if (hasConflict) {
    routeState = 'conflicting';
  } else if (hasExpiredOrUnverified || missingLocalSource) {
    routeState = 'partial';
  } else if (hasStale) {
    routeState = 'stale';
  }

  const routeHeadlineMap = {
    active: `Verified Routing Pathway — ${stateMeta.label}`,
    stale: `Routing Pathway Available (Re-verify Outdated Sources) — ${stateMeta.label}`,
    conflicting: `Review Required — Conflicting Official Sources Flagged (${stateMeta.label})`,
    partial: `Partial Coverage — Confirm Local or Unverified Sources (${stateMeta.label})`,
    unavailable: `State-Specific Portal Unavailable — National Fallback Provided`,
  };

  return {
    routeState,
    referenceDate: effectiveRefDate,
    validation,
    stateMeta,
    localBodyMeta,
    categoryMeta,
    stageMeta,
    ncrApplied,
    headline: routeHeadlineMap[routeState],
    summary: missingStateSource
      ? 'We do not have a verified SPCB/PCC portal mapped for this selection yet. Rather than guessing another state’s rules, use CPCB and the National Government Directory below.'
      : `Ordered authority pathway tailored to ${stateMeta.label}${ncrApplied ? ' (NCR overlay)' : ''} for ${categoryMeta.label.toLowerCase()}.`,
    steps,
    caveats,
    stageGuidance: {
      stageLabel: stageMeta.label,
      whatHappensNow: stageMeta.whatHappensNow,
      nextActions: stageMeta.nextActions,
      escalationNote: stageMeta.escalationNote,
    },
    counts: {
      total: steps.length,
      active: statuses.filter((st) => st === 'active').length,
      stale: statuses.filter((st) => st === 'stale').length,
      withheld: statuses.filter((st) =>
        ['conflicting', 'expired', 'unverified', 'unavailable'].includes(st)
      ).length,
    },
    publicViewPreview: sanitizePublicSummaryRecord({
      stateId: stateMeta.id,
      stateLabel: stateMeta.label,
      localBodyId: localBodyMeta.id,
      categoryId: categoryMeta.id,
      categoryLabel: categoryMeta.label,
      stageId: stageMeta.id,
      routeState,
      ncrApplied,
      hasSensitiveInputDetected: validation.sensitiveFindings.length > 0,
      sourceCount: steps.filter((s) => s.freshness.linkAllowed).length,
      referenceDate: effectiveRefDate,
    }),
  };
}

/**
 * Generates a privacy-safe, plain-text preparation packet for personal reference.
 * Redacts any detected sensitive personal identifiers before formatting.
 */
export function buildPreparationPacket(values = {}, checkedItems = {}, plan = null) {
  const activePlan = plan || resolveRoutingPlan(values);
  const redactOrFallback = (val, fallback) => {
    const trimmed = String(val || '').trim();
    return trimmed ? redactSensitiveText(trimmed) : fallback;
  };

  const lines = [
    'AIR POLLUTION GRIEVANCE EVIDENCE & MULTI-AUTHORITY ROUTING PACKET',
    `Issue: #${MODULE_META.issueNumber} (baseline #${MODULE_META.linkedBaselineIssue}) | Related: #${MODULE_META.relatedIssues.join(', #')} | Reference Date: ${activePlan.referenceDate}`,
    'Personal preparation copy ONLY — NO complaint has been submitted to any authority.',
    '',
    'DISCLAIMER',
    MODULE_META.scopeDisclaimer,
    MODULE_META.storagePolicy,
    '',
    'SELECTED JURISDICTION & STAGE',
    `- State / UT: ${activePlan.stateMeta?.label || redactOrFallback(values.stateId, 'Not selected')}`,
    `- Local Body: ${activePlan.localBodyMeta?.label || 'Not selected'}`,
    `- NCR / CAQM Overlay: ${activePlan.ncrApplied ? 'Yes (verify active CAQM directions)' : 'No'}`,
    `- Issue Category: ${activePlan.categoryMeta?.label || redactOrFallback(values.categoryId, 'Not selected')}`,
    `- Current Stage: ${activePlan.stageMeta?.label || redactOrFallback(values.stageId, 'Not selected')}`,
    `- General Area / Ward (redacted if needed): ${redactOrFallback(values.generalArea, 'Not provided')}`,
    `- Official Reference ID (keep private): ${redactOrFallback(values.referenceId, 'Not provided')}`,
    `- Factual Summary (redacted if needed): ${redactOrFallback(values.factualSummary, 'Not provided')}`,
    `- Routing Coverage State: ${activePlan.routeState}`,
    '',
    'ORDERED AUTHORITY & OFFICIAL SOURCE PATHWAY',
  ];

  if (activePlan.routeState === 'urgent') {
    lines.push(
      `- EMERGENCY: Move to fresh air safely and dial ${MODULE_META.emergencyPhoneIndia} (India) or local emergency services.`
    );
  } else {
    activePlan.steps.forEach((step, idx) => {
      const citationUrl = step.shareableUrl || 'Link withheld pending source review';
      lines.push(
        `${idx + 1}. [${step.tierLabel}] ${step.title} — ${step.authority}`,
        `   Geography: ${step.geography} | Version: ${step.ruleVersion} | Verified: ${step.lastVerifiedDate || 'Unknown'} | Status: ${step.freshness.status}`,
        `   URL: ${citationUrl}`
      );
    });
  }

  lines.push('', 'PREPARATION CHECKLIST');
  CHECKLIST_GROUPS.forEach((group) => {
    lines.push(`[${group.heading}]`);
    group.items.forEach((item, index) => {
      const key = `${group.heading}:${index}`;
      lines.push(`${checkedItems[key] ? '[x]' : '[ ]'} ${item}`);
    });
  });

  if (activePlan.validation?.sensitiveFindings?.length > 0) {
    lines.push(
      '',
      'PRIVACY NOTICE',
      `Detected and redacted ${activePlan.validation.sensitiveFindings
        .map((f) => f.label)
        .join(', ')} before generating this packet.`
    );
  }

  lines.push(
    '',
    'Verify all rules, deadlines, and portal instructions directly on the official authority portals.',
    'Do not share Aadhaar, PAN, passport numbers, OTPs, passwords, phone numbers, emails, or bank details publicly.'
  );

  return lines.join('\n');
}

/**
 * Validates source-correction report inputs so empty reports are blocked
 * before generating a draft.
 */
export function validateCorrectionInputs({ sourceId = '', notes = '' } = {}) {
  const hasSource = Boolean(String(sourceId || '').trim());
  const hasNotes = Boolean(String(notes || '').trim());
  if (!hasSource && !hasNotes) {
    return {
      isValid: false,
      error: 'Select an official source entry or describe the discrepancy before building a draft.',
    };
  }
  return { isValid: true, error: '' };
}

/**
 * Generates a privacy-safe source-correction draft for reporting broken links,
 * outdated notices, or jurisdiction mismatches without attaching personal data.
 */
export function buildCorrectionReportDraft({
  sourceId = '',
  stateId = '',
  issueType = 'outdated_notice',
  notes = '',
  referenceDate = MODULE_META.defaultReferenceDate,
  sources = OFFICIAL_SOURCES,
} = {}) {
  const source = sources.find((s) => s.id === sourceId);
  const state = STATE_OPTIONS.find((s) => s.id === stateId);
  const issue =
    CORRECTION_ISSUE_TYPES.find((t) => t.id === issueType) || CORRECTION_ISSUE_TYPES[0];
  const redactedNotes = redactSensitiveText(String(notes || '').trim());
  const findings = detectSensitiveData(String(notes || ''));

  const lines = [
    'SOURCE CORRECTION REPORT — CIVIC HELP SETU',
    `Module: Air Pollution Grievance Routing (#${MODULE_META.issueNumber} / #${MODULE_META.linkedBaselineIssue})`,
    `Report Date: ${getEffectiveReferenceDate(referenceDate)}`,
    `Issue Type: ${issue.label}`,
    `Geography: ${source ? source.geography : state?.label || 'General / Unspecified'}`,
    `Source Entry: ${source ? source.title : 'Not specified'}`,
    `Public Source URL: ${source ? safeShareableOfficialUrl(source.url) || 'Withheld / Invalid' : 'Not provided'}`,
    `Recorded Rule Version: ${source?.ruleVersion || 'Unknown'}`,
    `Recorded Last-Verified Date: ${source?.lastVerifiedDate || 'Unknown'}`,
    '',
    'Observed Discrepancy (no personal data):',
    redactedNotes || 'Describe which public portal notice, authority, or link needs review.',
    '',
    'Privacy Check: Do NOT attach personal IDs, complaint receipts, addresses, phone numbers, or case evidence.',
  ];

  return {
    text: lines.join('\n'),
    redactedFindings: findings,
  };
}

/**
 * Filters and hydrates the official source catalog for the Sources & Maintenance tab.
 */
export function filterSourcesCatalog(
  sources = OFFICIAL_SOURCES,
  {
    tier = 'all',
    status = 'all',
    query = '',
    referenceDate = MODULE_META.defaultReferenceDate,
    conflictingIds = [],
    maxAgeDays = MODULE_META.maxFreshnessAgeDays,
  } = {}
) {
  const effectiveRefDate = getEffectiveReferenceDate(referenceDate);
  const term = String(query || '').trim().toLowerCase();

  return sources
    .map((src) => hydrateSource(src, effectiveRefDate, { maxAgeDays, conflictingIds }))
    .filter((src) => (tier === 'all' ? true : src.tier === tier))
    .filter((src) => (status === 'all' ? true : src.freshness.status === status))
    .filter((src) => {
      if (!term) return true;
      const haystack = [
        src.title,
        src.authority,
        src.geography,
        src.ruleVersion,
        src.notes,
        src.tierLabel,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(term);
    });
}