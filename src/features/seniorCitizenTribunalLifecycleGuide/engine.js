/**
 * @file engine.js
 * @description Pure, deterministic logic for source freshness auditing,
 * jurisdiction-aware routing, deadline calculations, checklist readiness,
 * privacy-safe exports, and administrator catalog draft validation (#7292).
 */

import {
  DOCUMENT_CHECKLIST,
  GUIDE_META,
  LIFECYCLE_STAGES,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import { redactSensitiveText, sanitizeOfficialUrl } from './privacy.js';
import {
  addDaysToIsoDate,
  daysBetweenIsoDates,
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  STALE_THRESHOLD_DAYS,
  validateRouteInput,
  validateSourceRecord,
} from './schema.js';

/**
 * Evaluates a single source record for freshness, missing metadata, conflicts,
 * or unavailability relative to a reference ISO date.
 * @param {Record<string, any>} source
 * @param {string} referenceDate
 * @returns {Record<string, any>}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'missing_metadata',
      badgeLabel: 'Missing Source',
      ageDays: null,
      safeUrl: '',
      warnings: ['Source record is missing or unreadable.'],
    };
  }

  const warnings = [];
  const safeUrl = sanitizeOfficialUrl(source.url);
  const hasDate = isValidIsoDate(source.lastVerifiedDate);
  const hasJurisdiction = typeof source.jurisdiction === 'string' && source.jurisdiction.trim().length > 0;
  const ageDays = hasDate ? daysBetweenIsoDates(source.lastVerifiedDate, safeRefDate) : null;

  let effectiveStatus = source.dataStatus || 'missing_metadata';

  if (!hasDate || !hasJurisdiction) {
    warnings.push('Missing verification date or jurisdiction metadata.');
    if (effectiveStatus === 'verified') {
      effectiveStatus = 'missing_metadata';
    }
  }

  if (source.dataStatus === 'unavailable') {
    effectiveStatus = 'unavailable';
    warnings.push('Official link is unavailable or could not be verified — check locally.');
  } else if (source.dataStatus === 'conflicting') {
    effectiveStatus = 'conflicting';
    warnings.push('Conflicting statutory/judicial interpretations exist across jurisdictions.');
  } else if (source.dataStatus === 'expired') {
    effectiveStatus = 'expired';
    warnings.push('This source or rule has been marked expired or superseded.');
  } else if (!safeUrl && source.dataStatus === 'verified') {
    effectiveStatus = 'unavailable';
    warnings.push('Official URL is missing or failed safety validation.');
  } else if (ageDays !== null && ageDays > STALE_THRESHOLD_DAYS) {
    effectiveStatus = 'stale';
    warnings.push(`Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day review cycle).`);
  }

  if (ageDays !== null && ageDays < 0) {
    warnings.push('Last verified date is later than the selected reference date.');
  }

  const badgeMap = {
    verified: 'Verified',
    stale: 'Stale (>180d)',
    conflicting: 'Conflicting / Caveat',
    expired: 'Expired / Superseded',
    unavailable: 'Unavailable',
    missing_metadata: 'Missing Metadata',
  };

  return {
    effectiveStatus,
    badgeLabel: badgeMap[effectiveStatus] || 'Unverified',
    ageDays,
    safeUrl,
    warnings,
  };
}

/**
 * Summarizes freshness across a list of sources for the admin audit dashboard.
 * @param {Array<Record<string, any>>} sources
 * @param {string} referenceDate
 */
export function summarizeSourceAudit(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: 0,
    verified: 0,
    stale: 0,
    conflicting: 0,
    expired: 0,
    unavailable: 0,
    missing_metadata: 0,
  };
  const evaluated = sources.map((src) => {
    const status = evaluateSourceFreshness(src, referenceDate);
    counts.total += 1;
    if (Object.prototype.hasOwnProperty.call(counts, status.effectiveStatus)) {
      counts[status.effectiveStatus] += 1;
    } else {
      counts.missing_metadata += 1;
    }
    return { ...src, audit: status };
  });
  return { counts, evaluated, referenceDate: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE };
}

/**
 * Resolves a jurisdiction-aware routing recommendation with explicit caveats,
 * statutory warnings, recommended starting stage, and traceable sources.
 * @param {Record<string, any>} rawInput
 */
export function resolveTribunalRoute(rawInput = {}) {
  const input = {
    stateId: rawInput.stateId || 'maharashtra',
    applicantRole: rawInput.applicantRole || 'senior_citizen',
    claimType: rawInput.claimType || 'monthly_maintenance',
    residenceBasis: rawInput.residenceBasis || 'applicant_current',
    parallelClaim: rawInput.parallelClaim || 'none',
    immediateSafetyRisk: Boolean(rawInput.immediateSafetyRisk),
    referenceDate: rawInput.referenceDate || DEFAULT_REFERENCE_DATE,
  };

  const validation = validateRouteInput(input);
  if (!validation.ok) {
    return { ok: false, errors: validation.errors };
  }

  const profile =
    STATE_PROFILES.find((item) => item.id === input.stateId) ||
    STATE_PROFILES[STATE_PROFILES.length - 1];

  const warnings = [];
  const nextSteps = [];
  let recommendedForum = profile.primaryTribunal;
  let recommendedStageId = 'stage-1-prepare';
  let urgencyLevel = 'standard';

  // Emergency / immediate safety check takes absolute precedence
  if (input.immediateSafetyRisk) {
    urgencyLevel = 'urgent';
    warnings.push(
      'Immediate safety or abandonment risk noted: prioritise calling Emergency 112 or Elderline 14567 (and local police for Section 24 abandonment protection) before tribunal paperwork.'
    );
    nextSteps.push('Call 112 immediately if there is danger, or contact Elderline 14567 for urgent field intervention.');
  }

  // Applicant role & Section 23 / eligibility nuances
  if (input.applicantRole === 'parent_under_60' && input.claimType === 'property_transfer_revocation') {
    warnings.push(
      'Section 23 property-transfer revocation text refers specifically to a "senior citizen" (aged 60+). Parents under 60 may still seek monthly maintenance under Section 4/5 — verify property-revocation eligibility with DLSA (15100) before filing.'
    );
  }
  if (input.applicantRole === 'authorised_rep') {
    nextSteps.push('Prepare a signed authorisation letter from the senior citizen/parent (Section 5(1)(b)).');
  }
  if (input.applicantRole === 'child_or_relative') {
    warnings.push(
      'Conflicting law alert (Section 16(1)): bare Act text names "any senior citizen or a parent" for appeals, and High Courts differ on whether children or relatives can appeal under Section 16. Do not assume an appeal right — confirm applicable High Court precedent via a qualified lawyer.'
    );
  }

  // Claim-type routing
  if (input.claimType === 'appeal_against_order') {
    recommendedForum = profile.appellateTribunal;
    recommendedStageId = 'stage-6-appeal';
    nextSteps.push('Confirm the exact date printed on the Tribunal order — the 60-day appeal window runs from that date (Section 16(1)).');
    nextSteps.push('Collect a copy of the lower Tribunal order, filing receipt, and written grounds explaining why the order is disputed.');
  } else if (input.claimType === 'order_enforcement') {
    recommendedForum = `${profile.primaryTribunal} (or Tribunal where the respondent currently resides, under Section 11(1))`;
    recommendedStageId = 'stage-5-order-enforcement';
    nextSteps.push('Bring the free/certified copy of the maintenance order (Section 11(1)) and bank records showing unpaid arrears.');
  } else if (input.claimType === 'interim_support') {
    recommendedStageId = 'stage-4-hearing-interim';
    if (urgencyLevel === 'standard') urgencyLevel = 'priority';
    nextSteps.push('Request interim monthly maintenance and proceeding expenses explicitly under Section 5(2) in your application.');
    nextSteps.push('Attach a realistic list of essential monthly food, shelter, and medicine costs.');
  } else if (input.claimType === 'property_transfer_revocation') {
    recommendedStageId = 'stage-1-prepare';
    nextSteps.push('Attach a copy of the gift/transfer deed and check whether the transfer occurred after the Act came into force with care obligations.');
  } else {
    recommendedStageId = 'stage-2-jurisdiction';
    nextSteps.push('Prepare a dated factual chronology, proof of residence, and monthly expense summary.');
  }

  // Section 12 election check
  if (input.parallelClaim === 'bnss_144_pending') {
    warnings.push(
      'Section 12 Anti-Duplication Alert: You cannot maintain parallel claims under BOTH the MWPSC Act, 2007 and BNSS Section 144 (formerly CrPC 125). Consult DLSA (15100) before filing or withdrawing either proceeding.'
    );
  } else if (input.parallelClaim === 'unsure') {
    warnings.push(
      'Verify with DLSA (15100) or the Maintenance Officer whether any prior maintenance case exists under BNSS Sec. 144 / CrPC 125 to avoid a Section 12 election bar.'
    );
  }

  // Territorial jurisdiction check
  if (input.residenceBasis === 'uncertain') {
    warnings.push(
      'Territorial jurisdiction unclear: under Section 6(1), file where the senior citizen resides, last resided, or where the child/relative resides. Ask Elderline 14567 or the Maintenance Officer to confirm the right sub-division.'
    );
  }

  // Transparent state portal / data quality warnings
  if (profile.portalStatus === 'stale') {
    warnings.push(`Source freshness warning: ${profile.name} portal entry is stale (>180 days since last verification). Confirm latest rules offline.`);
  } else if (profile.portalStatus === 'unavailable') {
    warnings.push(`Gap notice: ${profile.name} official department URL is not verified/available in this catalog. No substitute URL is guessed.`);
  }

  // Traceable sources for this route
  const sourceIdSet = new Set(profile.sourceIds);
  if (input.claimType === 'appeal_against_order' || input.applicantRole === 'child_or_relative') {
    sourceIdSet.add('src-sec16-appeal-conflict');
  }
  sourceIdSet.add('src-sec17-rep-conflict');

  const traceableSources = OFFICIAL_SOURCES.filter((src) => sourceIdSet.has(src.id)).map((src) => ({
    ...src,
    audit: evaluateSourceFreshness(src, input.referenceDate),
  }));

  const recommendedStage =
    LIFECYCLE_STAGES.find((stage) => stage.id === recommendedStageId) || LIFECYCLE_STAGES[0];

  const relevantChecklist = DOCUMENT_CHECKLIST.filter((item) =>
    item.requiredFor.includes(input.claimType)
  );

  // De-duplicate next steps and keep clear order
  nextSteps.push('Confirm current filing fees, prescribed form number, and office timings directly at the notified Tribunal desk.');

  return {
    ok: true,
    input,
    profile,
    recommendedForum,
    recommendedStage,
    urgencyLevel,
    warnings,
    nextSteps: Array.from(new Set(nextSteps)),
    relevantChecklist,
    traceableSources,
    feeTransparencyNote: profile.filingFee,
    section9CapNote:
      'Central Act Section 9(2) sets a ₹10,000/month cap. Verify in the Official Gazette whether any state rule or amendment changes this limit.',
    liveStatusNotice:
      'No live tribunal status integration exists here. Verify cause lists and order sheets directly at the notified office.',
  };
}

/**
 * Calculates statutory planning dates for either notice-to-disposal (90/+30 days)
 * or order-to-appeal (60 days). Never fabricates certainty — warns clearly that
 * holidays/condonation/state rules must be confirmed at the Tribunal registry.
 * @param {{ eventType: 'notice_served' | 'order_passed', eventDate: string, referenceDate?: string }} params
 */
export function calculateStatutoryWindow({
  eventType = 'notice_served',
  eventDate = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  if (!isValidIsoDate(eventDate)) {
    return {
      ok: false,
      error: 'Enter a valid calendar date in YYYY-MM-DD format.',
    };
  }
  const safeRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (eventType === 'order_passed') {
    const targetDate = addDaysToIsoDate(eventDate, 60);
    const daysRemaining = daysBetweenIsoDates(safeRefDate, targetDate);
    return {
      ok: true,
      eventType,
      eventDate,
      statutoryBasis: 'Section 16(1), MWPSC Act, 2007',
      targetLabel: 'Indicative 60-day appeal deadline',
      targetDate,
      extendedDate: null,
      daysRemaining,
      status: daysRemaining === null ? 'unknown' : daysRemaining < 0 ? 'past_window' : daysRemaining <= 14 ? 'due_soon' : 'within_window',
      caveat:
        'Indicative calculation only. Appellate Tribunals may entertain a late appeal on "sufficient cause" (Section 16(1) proviso). Verify public-holiday extensions and exact order receipt date at the registry.',
    };
  }

  // Default: notice_served -> 90-day target + max 30-day extension
  const targetDate = addDaysToIsoDate(eventDate, 90);
  const extendedDate = addDaysToIsoDate(eventDate, 120);
  const daysRemaining = daysBetweenIsoDates(safeRefDate, targetDate);
  return {
    ok: true,
    eventType: 'notice_served',
    eventDate,
    statutoryBasis: 'Section 5(4), MWPSC Act, 2007',
    targetLabel: 'Indicative 90-day disposal target',
    targetDate,
    extendedDate,
    daysRemaining,
    status: daysRemaining === null ? 'unknown' : daysRemaining < 0 ? 'past_window' : daysRemaining <= 14 ? 'due_soon' : 'within_window',
    caveat:
      'Indicative planning timeline counted from service of notice (not filing date). One extension of up to 30 days is permitted for reasons recorded in writing. Actual hearing dates are set by the Tribunal.',
  };
}

/**
 * Computes readiness percentage for the selected claim type's checklist.
 * @param {Array<Record<string, any>>} checklist
 * @param {string[]} checkedIds
 */
export function computeChecklistProgress(checklist = [], checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const total = checklist.length;
  const completed = checklist.filter((item) => checkedSet.has(item.id)).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, percent };
}

/**
 * Builds a privacy-safe preparation summary JSON export for offline printing/backup.
 * Redacts sensitive patterns from any user notes before serialisation.
 */
export function buildPreparationExport({ route, checkedIds = [], followUpEntries = [] }) {
  const safeNotes = (Array.isArray(followUpEntries) ? followUpEntries : []).map((entry) => ({
    stageId: entry.stageId,
    title: redactSensitiveText(entry.title || '').text,
    date: entry.date || '',
    nextActionDate: entry.nextActionDate || '',
    notes: redactSensitiveText(entry.notes || '').text,
  }));

  const checklistSummary = (route?.relevantChecklist || []).map((item) => ({
    id: item.id,
    label: item.label,
    checked: checkedIds.includes(item.id),
  }));

  return {
    tool: 'Civic Help Setu — Senior Citizen Maintenance Tribunal Case Lifecycle Guide (#7292)',
    disclaimer: GUIDE_META.disclaimer,
    ruleVersion: GUIDE_META.ruleVersion,
    exportedForState: route?.profile?.name || 'Not selected',
    recommendedForum: route?.recommendedForum || 'Not determined',
    recommendedStage: route?.recommendedStage?.title || 'Not determined',
    checklist: checklistSummary,
    localFollowUpNotes: safeNotes,
    warnings: route?.warnings || [],
    officialSources: (route?.traceableSources || []).map((s) => ({
      id: s.id,
      title: s.title,
      jurisdiction: s.jurisdiction,
      lastVerifiedDate: s.lastVerifiedDate,
      status: s.audit?.effectiveStatus || s.dataStatus,
      url: s.audit?.safeUrl || '',
    })),
  };
}

/**
 * Validates and formats an administrator source-update draft as a PR-ready JSON patch.
 * Applies PII redaction to notes and never mutates the live catalog.
 * @param {Record<string, any>} rawDraft
 */
export function buildAdminSourceDraft(rawDraft = {}) {
  const normalized = {
    id: String(rawDraft.id ?? '').trim().toLowerCase(),
    title: String(rawDraft.title ?? '').trim(),
    authority: String(rawDraft.authority ?? '').trim(),
    jurisdiction: String(rawDraft.jurisdiction ?? '').trim(),
    url: String(rawDraft.url ?? '').trim(),
    lastVerifiedDate: String(rawDraft.lastVerifiedDate ?? '').trim(),
    dataStatus: String(rawDraft.dataStatus ?? 'verified').trim(),
    dataKind: String(rawDraft.dataKind ?? 'official_reference').trim(),
    coverage: redactSensitiveText(String(rawDraft.coverage ?? '').trim()),
    notes: redactSensitiveText(String(rawDraft.notes ?? '').trim()),
  };

  const validation = validateSourceRecord({
    ...normalized,
    coverage: normalized.coverage.text,
    notes: normalized.notes.text,
  });

  if (!validation.ok) {
    return { ok: false, errors: validation.errors };
  }

  const redactedFindings = Array.from(
    new Set([...normalized.coverage.redactedKinds, ...normalized.notes.redactedKinds])
  );

  const safeDraft = {
    id: normalized.id,
    title: normalized.title,
    authority: normalized.authority,
    jurisdiction: normalized.jurisdiction,
    url: normalized.url ? sanitizeOfficialUrl(normalized.url) : '',
    lastVerifiedDate: normalized.lastVerifiedDate,
    dataStatus: normalized.dataStatus,
    dataKind: normalized.dataKind,
    coverage: normalized.coverage.text,
    notes: normalized.notes.text,
    createdLocallyAt: GUIDE_META.lastReviewedDate,
  };

  return {
    ok: true,
    draft: safeDraft,
    redactedFindings,
    jsonPatch: JSON.stringify(safeDraft, null, 2),
  };
}
