/**
 * @file engine.js
 * @description Pure routing, freshness evaluation, checklist branching, appeal-window
 * calculation, and safe offline export logic for Issue #7319.
 * Never fabricates missing dates, portal links, fees, or live claim statuses.
 */

import {
  AUTHORITATIVE_SOURCES,
  EDITORIAL_CLAIM_STAGES,
  ESCALATION_CHANNELS,
  EVIDENCE_ITEMS,
  GRAM_SABHA_RECORD_ITEMS,
  REJECTION_REVIEW_GUIDES,
  STATE_PROFILES,
} from './catalog.js';
import { maskReferenceCode, redactSensitiveText, safeCsvCell } from './privacy.js';
import { parseIsoDate, validateAppealInput } from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getTodayIso(referenceDate = new Date()) {
  const y = referenceDate.getUTCFullYear();
  const m = String(referenceDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSourceById(sourceId) {
  return AUTHORITATIVE_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getStateProfile(stateId) {
  return (
    STATE_PROFILES.find((profile) => profile.id === stateId) ||
    STATE_PROFILES.find((profile) => profile.id === 'other_ut') ||
    STATE_PROFILES[0]
  );
}

/**
 * Evaluates a source record's freshness and operational status transparently.
 */
export function evaluateSourceFreshness(source, referenceIso = getTodayIso()) {
  if (!source) {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      daysSinceVerified: null,
      warning: 'No official source record matched this reference.',
    };
  }

  if (source.dataQuality === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded (Historical)',
      daysSinceVerified: null,
      warning: source.supersededBy
        ? `Superseded by ${source.supersededBy}. Read alongside current rules.`
        : 'Superseded by a newer notification.',
    };
  }

  if (source.dataQuality === 'expired') {
    return {
      status: 'expired',
      label: 'Expired / Time-bound Notice',
      daysSinceVerified: null,
      warning: source.statusNote || 'Periodic notification window may have expired; verify locally.',
    };
  }

  if (source.dataQuality === 'unavailable' || !source.sourceUrl) {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      daysSinceVerified: null,
      warning: source.statusNote || 'No verified official portal URL is indexed.',
    };
  }

  if (source.dataQuality === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting Practice Reported',
      daysSinceVerified: null,
      warning: source.statusNote || 'Local practice may conflict with central statutory wording.',
    };
  }

  const verifiedDate = parseIsoDate(source.lastVerifiedDate);
  const refDate = parseIsoDate(referenceIso);
  if (!verifiedDate) {
    return {
      status: source.dataQuality === 'outdated' ? 'outdated' : 'unverified_date',
      label: source.dataQuality === 'outdated' ? 'Outdated / Unverified' : 'Verification Date Pending',
      daysSinceVerified: null,
      warning:
        source.statusNote ||
        'Last verification date is not recorded in this offline catalog; confirm directly on the official portal.',
    };
  }

  const daysSinceVerified = refDate
    ? Math.max(0, Math.round((refDate.getTime() - verifiedDate.getTime()) / MS_PER_DAY))
    : null;
  const cycle = source.reviewCycleDays || 365;

  if (source.dataQuality === 'outdated' || (daysSinceVerified !== null && daysSinceVerified > cycle)) {
    return {
      status: 'outdated',
      label: 'Review Due (Outdated)',
      daysSinceVerified,
      warning: `Last verified ${daysSinceVerified ?? '?'} days ago (review cycle: ${cycle} days). Confirm current wording on the official portal.`,
    };
  }

  if (source.dataQuality === 'incomplete') {
    return {
      status: 'incomplete',
      label: 'Incomplete Metadata',
      daysSinceVerified,
      warning: source.statusNote || 'Some state circular details are missing from this offline record.',
    };
  }

  return {
    status: 'fresh',
    label: 'Verified Within Cycle',
    daysSinceVerified,
    warning: source.statusNote || null,
  };
}

/**
 * Computes jurisdiction-aware claim route, active stage guidance, quality flags, and sources.
 */
export function resolveClaimRoute(selection = {}, referenceIso = getTodayIso()) {
  const stateProfile = getStateProfile(selection.stateId);
  const activeStage =
    EDITORIAL_CLAIM_STAGES.find((stage) => stage.id === selection.stage) ||
    EDITORIAL_CLAIM_STAGES.find((stage) => stage.id === 'unknown');
  const rejectionGuide =
    REJECTION_REVIEW_GUIDES[selection.rejectionReason] || REJECTION_REVIEW_GUIDES.not_stated;

  const sourceIdSet = new Set([
    ...stateProfile.sourceIds,
    ...activeStage.sourceIds,
    ...(selection.stage === 'rejected_sdlc' || selection.stage === 'rejected_dlc' || selection.stage === 'remanded'
      ? rejectionGuide.sourceIds
      : []),
  ]);

  const linkedSources = [...sourceIdSet]
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceIso),
    }));

  const qualityAlerts = linkedSources
    .filter((s) => ['conflicting', 'unavailable', 'expired', 'outdated', 'incomplete', 'superseded', 'unverified_date'].includes(s.freshness.status))
    .map((s) => ({
      sourceId: s.id,
      title: s.title,
      status: s.freshness.status,
      label: s.freshness.label,
      warning: s.freshness.warning,
    }));

  const formMap = {
    ifr: 'Form A (Individual Forest Rights)',
    cfr: 'Form B (Community Forest Rights)',
    cfrr: 'Form C (Community Forest Resource Rights)',
    habitat: 'Rule 12B Habitat Rights Dossier (PVTG)',
  };

  return {
    stateProfile,
    activeStage,
    formLabel: formMap[selection.claimType] || formMap.ifr,
    rejectionGuide,
    linkedSources,
    qualityAlerts,
    hasConflictWarning: Boolean(stateProfile.conflictWarning),
    recommendedEscalations: getRecommendedEscalations(selection.stage),
  };
}

function getRecommendedEscalations(stage) {
  if (stage === 'rejected_sdlc') {
    return ESCALATION_CHANNELS.filter((c) => ['esc-dlc', 'esc-rti', 'esc-dlsa'].includes(c.id));
  }
  if (stage === 'rejected_dlc') {
    return ESCALATION_CHANNELS.filter((c) => ['esc-dlsa', 'esc-rti', 'esc-cpgrams'].includes(c.id));
  }
  if (stage === 'gs_resolution_passed') {
    return ESCALATION_CHANNELS.filter((c) => ['esc-sdlc', 'esc-rti'].includes(c.id));
  }
  if (stage === 'unknown' || stage === 'remanded') {
    return ESCALATION_CHANNELS.filter((c) => ['esc-rti', 'esc-dlsa', 'esc-cpgrams'].includes(c.id));
  }
  return ESCALATION_CHANNELS.filter((c) => ['esc-rti', 'esc-dlsa'].includes(c.id));
}

/**
 * Returns Gram Sabha documentation items relevant to the selected claim type.
 */
export function buildRecordChecklist(claimType = 'ifr', checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = GRAM_SABHA_RECORD_ITEMS.filter((item) => item.appliesTo.includes(claimType)).map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));
  const completedCount = items.filter((item) => item.checked).length;
  const requiredTotal = items.filter((item) => item.required).length;
  const requiredDone = items.filter((item) => item.required && item.checked).length;

  return {
    items,
    totalCount: items.length,
    completedCount,
    requiredTotal,
    requiredDone,
    percent: items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0,
  };
}

/**
 * Returns Rule 13 evidence items relevant to the selected claim type and claimant category.
 */
export function buildEvidenceChecklist(claimType = 'ifr', claimantCategory = 'fdst', checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = EVIDENCE_ITEMS.filter(
    (item) => item.appliesTo.includes(claimType) && item.claimants.includes(claimantCategory)
  ).map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));
  const completedCount = items.filter((item) => item.checked).length;
  const rule13MinMet = completedCount >= 2;

  return {
    items,
    totalCount: items.length,
    completedCount,
    rule13MinMet,
    percent: items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0,
  };
}

/**
 * Calculates the 60-day statutory petition window (Sec 6(2) / 6(4)) with explicit caveats.
 * Never guarantees acceptance or predicts condonation outcomes.
 */
export function calculateAppealWindow({ stage, receiptDate }, todayIso = getTodayIso()) {
  const check = validateAppealInput({ stage, receiptDate }, todayIso);
  if (!check.valid) {
    return {
      ok: false,
      errors: check.errors,
      deadlineIso: null,
      daysRemaining: null,
      status: 'invalid',
      caveat: null,
    };
  }

  const deadlineDate = new Date(check.parsedReceipt.getTime() + 60 * MS_PER_DAY);
  const deadlineIso = getTodayIso(deadlineDate);
  const todayDate = parseIsoDate(todayIso);
  const daysRemaining = todayDate
    ? Math.round((deadlineDate.getTime() - todayDate.getTime()) / MS_PER_DAY)
    : null;

  let status = 'open';
  if (daysRemaining !== null && daysRemaining < 0) status = 'elapsed';
  else if (daysRemaining !== null && daysRemaining <= 10) status = 'urgent';

  return {
    ok: true,
    errors: {},
    targetAuthority:
      stage === 'rejected_sdlc'
        ? 'District Level Committee (DLC) — Section 6(4) petition'
        : 'No further statutory FRA committee — check DLC review for Rule 12A defect, SLMC oversight, DLSA free legal aid, or writ remedy',
    receiptDateIso: receiptDate,
    deadlineIso,
    daysRemaining,
    status,
    statutoryBasis:
      stage === 'rejected_sdlc'
        ? '60 days from communication of SDLC decision (FRA 2006, Sec 6(2) & 6(4))'
        : 'Reference 60-day milestone only — FRA 2006 does not create an appellate tribunal above DLC; confirm legal remedy timelines with DLSA / counsel',
    caveat:
      'Estimate only: exact date of written communication, public holidays, and any delay condonation acceptance must be confirmed directly with the receiving authority. Civic Help Setu cannot guarantee outcome.',
    sourceIds: ['src-central-fra-act-2006', 'src-central-fra-rules-2012', 'src-central-nalsa'],
  };
}

/**
 * Generates a privacy-redacted plain-text preparation summary for offline saving or printing.
 */
export function buildPlainTextSummary({
  selection,
  route,
  recordChecklist,
  evidenceChecklist,
  appealWindow,
  maskedRefInput,
  personalNotes,
  referenceIso = getTodayIso(),
}) {
  const safeNotes = redactSensitiveText(personalNotes || '', { max: 1500, multiline: true });
  const maskedRef = maskReferenceCode(maskedRefInput || '');

  const lines = [
    'FOREST RIGHTS CLAIM STATUS & GRAM SABHA DOCUMENTATION GUIDE (#7319)',
    '=================================================================',
    `Prepared locally (offline): ${referenceIso}`,
    'Disclaimer: Independent civic guide — NOT a government application or live claim status.',
    '',
    `State / Jurisdiction: ${route.stateProfile.name}`,
    `Claim Type / Form: ${route.formLabel}`,
    `Claimant Category: ${String(selection.claimantCategory || '').toUpperCase()}`,
    `Current Stage: ${route.activeStage.title}`,
    maskedRef ? `Local Reminder Code (masked): ${maskedRef}` : 'Local Reminder Code: (not provided)',
    '',
    `Statutory Filing Fee: ₹0 (verify separate local certified-copy / RTI fees if applicable)`,
    `Gram Sabha Records Checked: ${recordChecklist.completedCount}/${recordChecklist.totalCount}`,
    `Rule 13 Evidence Items Checked: ${evidenceChecklist.completedCount}/${evidenceChecklist.totalCount} (${evidenceChecklist.rule13MinMet ? 'Minimum 2-type guideline met' : 'Select at least 2 types'})`,
    '',
    'NEXT SUGGESTED STEP',
    '-------------------',
    route.activeStage.nextStep,
    '',
  ];

  if (appealWindow && appealWindow.ok) {
    lines.push(
      '60-DAY PETITION WINDOW ESTIMATE',
      '-------------------------------',
      `Target Authority: ${appealWindow.targetAuthority}`,
      `Order Receipt Date: ${appealWindow.receiptDateIso}`,
      `Estimated 60-Day Date: ${appealWindow.deadlineIso}`,
      `Note: ${appealWindow.caveat}`,
      ''
    );
  }

  if (route.qualityAlerts.length > 0) {
    lines.push('SOURCE FRESHNESS & DATA-QUALITY FLAGS', '-------------------------------------');
    for (const alert of route.qualityAlerts) {
      lines.push(`- [${alert.label}] ${alert.title}: ${alert.warning}`);
    }
    lines.push('');
  }

  lines.push('OFFICIAL SOURCES LINKED', '-----------------------');
  for (const src of route.linkedSources) {
    lines.push(
      `- ${src.title} | ${src.authority} | Last verified: ${src.lastVerifiedDate || 'Not verified'} | URL: ${src.sourceUrl || 'Unavailable'}`
    );
  }

  if (safeNotes) {
    lines.push('', 'PRIVATE NOTES (REDACTED)', '------------------------', safeNotes);
  }

  return lines.join('\n');
}

/**
 * Generates a formula-safe CSV checklist export for offline spreadsheets.
 */
export function buildChecklistCsv(recordChecklist, evidenceChecklist, route) {
  const header = ['Category', 'Item', 'Required', 'Checked', 'Jurisdiction', 'Guidance Note'];
  const rows = [header.map(safeCsvCell).join(',')];

  for (const item of recordChecklist.items) {
    rows.push(
      [
        'Gram Sabha Record',
        item.title,
        item.required ? 'Yes' : 'Recommended',
        item.checked ? 'Yes' : 'No',
        route.stateProfile.name,
        item.note,
      ]
        .map(safeCsvCell)
        .join(',')
    );
  }

  for (const item of evidenceChecklist.items) {
    rows.push(
      [
        'Rule 13 Evidence',
        item.title,
        item.required ? 'Recommended Core' : 'Optional Type',
        item.checked ? 'Yes' : 'No',
        route.stateProfile.name,
        item.note,
      ]
        .map(safeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

/**
 * Builds a plain-text source-correction draft for manual submission to repository maintainers.
 */
export function buildCorrectionReportText(cleanedDraft, referenceIso = getTodayIso()) {
  const safeDesc = redactSensitiveText(cleanedDraft.description || '', { max: 1500, multiline: true });
  return [
    'Civic Help Setu — FRA Guide (#7319) Source Correction Draft',
    '-----------------------------------------------------------',
    `Date prepared: ${referenceIso}`,
    `Source ID: ${cleanedDraft.sourceId}`,
    `Category: ${cleanedDraft.category}`,
    `Suggested official URL: ${cleanedDraft.suggestedUrl || '(none supplied)'}`,
    '',
    'Description (redacted):',
    safeDesc,
    '',
    'Submission note: This draft was NOT uploaded automatically. Review it to remove any personal data before submitting manually.',
  ].join('\n');
}

/**
 * Returns user-friendly status copy for explicit empty/error UI states.
 */
export function getUiStateDescriptor(uiState = 'ready') {
  if (uiState === 'loading') {
    return {
      title: 'Loading offline Forest Rights guide…',
      body: 'Preparing local jurisdiction profiles, Gram Sabha checklists, and source freshness indicators. No network request is made.',
    };
  }
  if (uiState === 'empty') {
    return {
      title: 'No matching source or checklist items',
      body: 'Your current filter returned zero entries. Reset the state filter or search text to view the full statutory baseline.',
    };
  }
  if (uiState === 'error') {
    return {
      title: 'Could not display this view right now',
      body: 'A temporary local rendering or storage issue interrupted this section. Retry below, or clear local notes if saved data looks corrupted.',
    };
  }
  return null;
}
