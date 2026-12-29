/**
 * @file engine.js
 * @description Pure routing, freshness evaluation, dynamic checklist branching,
 * 15-day work-demand & wage-delay (0.05%/day) indicative estimators,
 * administrator SLA summary, and redacted plain-text / CSV / JSON builders (#7299).
 */

import {
  AUTHORITATIVE_SOURCES,
  ESCALATION_LADDER,
  EVIDENCE_DOCUMENTS,
  STATE_PROFILES,
  TRACK_DETAILS,
  VERIFICATION_CHECKPOINTS,
} from './catalog.js';
import { maskReferenceCode, redactSensitiveText, safeCsvCell } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  LOCAL_BODY_TYPES,
  parseIsoDate,
  validateWageDelayInput,
  validateWorkDemandInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;
const SOURCE_MAP = new Map(AUTHORITATIVE_SOURCES.map((s) => [s.id, s]));
const STATE_MAP = new Map(STATE_PROFILES.map((s) => [s.id, s]));
const LOCAL_BODY_MAP = new Map(LOCAL_BODY_TYPES.map((l) => [l.id, l]));

function formatUtcIso(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

function addCalendarDays(dateObj, days) {
  return new Date(dateObj.getTime() + days * MS_PER_DAY);
}

function diffCalendarDays(startDate, endDate) {
  return Math.floor((endDate.getTime() - startDate.getTime()) / MS_PER_DAY);
}

/**
 * Evaluates source freshness and transparent verification state relative to referenceDate.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAdminAttention: true,
    };
  }

  if (source.dataQuality === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAdminAttention: false,
    };
  }

  if (source.dataQuality === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAdminAttention: true,
    };
  }

  if (source.dataQuality === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting Practice Reported',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAdminAttention: true,
    };
  }

  if (source.dataQuality === 'incomplete' || !source.lastVerifiedDate) {
    return {
      status: 'incomplete',
      label: 'Not verified / Incomplete',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAdminAttention: true,
    };
  }

  const verified = parseIsoDate(source.lastVerifiedDate);
  const ref = parseIsoDate(referenceDate) || parseIsoDate(DEFAULT_REFERENCE_DATE);
  if (!verified || !ref) {
    return {
      status: 'incomplete',
      label: 'Not verified / Incomplete',
      daysSinceVerified: null,
      reviewDueDate: null,
      needsAdminAttention: true,
    };
  }

  const daysSince = diffCalendarDays(verified, ref);
  const cycle = typeof source.reviewCycleDays === 'number' && source.reviewCycleDays > 0
    ? source.reviewCycleDays
    : 120;
  const reviewDueDate = formatUtcIso(addCalendarDays(verified, cycle));

  if (source.dataQuality === 'expired' || daysSince > cycle * 1.5) {
    return {
      status: 'expired',
      label: 'Expired — Re-verify before relying',
      daysSinceVerified: daysSince,
      reviewDueDate,
      needsAdminAttention: true,
    };
  }

  if (source.dataQuality === 'outdated' || daysSince > cycle) {
    return {
      status: 'outdated',
      label: 'Outdated — Review overdue',
      daysSinceVerified: daysSince,
      reviewDueDate,
      needsAdminAttention: true,
    };
  }

  const dueSoon = cycle - daysSince <= 30;
  return {
    status: dueSoon ? 'due_soon' : 'current',
    label: dueSoon ? 'Current (Review due soon)' : 'Verified current',
    daysSinceVerified: daysSince,
    reviewDueDate,
    needsAdminAttention: dueSoon,
  };
}

/**
 * Resolves full jurisdiction-aware routing plan for a citizen selection.
 */
export function resolveEmploymentRoute(selection = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const state = STATE_MAP.get(selection.stateId) || STATE_MAP.get('central_default');
  const localBody = LOCAL_BODY_MAP.get(selection.localBodyType) || LOCAL_BODY_MAP.get('gram_panchayat');
  const trackId = TRACK_DETAILS[selection.track] ? selection.track : 'wage_delay';
  const trackInfo = TRACK_DETAILS[trackId];

  const sourceIds = new Set(trackInfo.sourceIds || []);
  if (state.statePortalSourceId) sourceIds.add(state.statePortalSourceId);
  if (state.sauSourceId) sourceIds.add(state.sauSourceId);

  const sources = [...sourceIds]
    .map((id) => SOURCE_MAP.get(id))
    .filter(Boolean)
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate) }));

  const alerts = [];
  if (state.id === 'other_ut') {
    alerts.push({
      level: 'info',
      text: 'Using national fallback baseline. State-specific circulars, extra work-day top-ups, and SAU contacts must be confirmed locally.',
    });
  }
  if (state.dataQuality === 'conflicting') {
    alerts.push({
      level: 'warning',
      text: state.transitionNote,
    });
  } else if (state.dataQuality === 'unavailable') {
    alerts.push({
      level: 'warning',
      text: state.transitionNote,
    });
  } else if (state.dataQuality === 'incomplete') {
    alerts.push({
      level: 'info',
      text: state.transitionNote,
    });
  }

  if (localBody.id === 'scheduled_area_pesa') {
    alerts.push({
      level: 'info',
      text: 'Fifth Schedule / PESA area: Verify Gram Sabha resolution rights, local public hearing notices, and state-specific PESA rules alongside the Gram Panchayat office.',
    });
  }

  if (selection.issueReason === 'bank_or_abps_rejection') {
    alerts.push({
      level: 'warning',
      text: 'Bank/APBS rejection notice: Request the exact rejection reason code from the GP/PO before submitting a duplicate wage-delay claim; bank seeding issues must also be corrected at the branch.',
    });
  }

  if (selection.issueReason === 'worksite_beyond_5km') {
    alerts.push({
      level: 'info',
      text: 'Beyond 5 km worksite rule: Baseline Schedule II provisions provide for +10% extra wages for travel/expenses when allotted outside 5 km; confirm current state-notified rules.',
    });
  }

  return {
    state,
    localBody,
    trackId,
    trackInfo,
    sources,
    alerts,
    escalationChain: ESCALATION_LADDER,
    referenceDate,
    isFallbackState: state.id === 'other_ut' || state.id === 'central_default',
  };
}

/**
 * Builds the branched evidence/document checklist for the selected track & household category.
 */
export function buildEvidenceChecklist(track, householdCategory = 'general_rural', checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  return EVIDENCE_DOCUMENTS.filter((doc) => {
    const trackMatch = doc.tracks.includes(track);
    const householdMatch =
      doc.households === 'all' ||
      (Array.isArray(doc.households) && doc.households.includes(householdCategory));
    return trackMatch && householdMatch;
  }).map((doc) => ({ ...doc, checked: checkedSet.has(doc.id) }));
}

/**
 * Builds the verification checkpoint list for the selected workflow track.
 */
export function buildVerificationChecklist(track, checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  return VERIFICATION_CHECKPOINTS.filter((item) => item.tracks.includes(track)).map((item) => ({
    ...item,
    checked: checkedSet.has(item.id),
  }));
}

/**
 * Calculates the indicative 15-day work demand deadline and unemployment allowance trigger.
 */
export function calculateWorkDemandWindow(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateWorkDemandInput(input, referenceDate);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, result: null };
  }

  const ref = parseIsoDate(referenceDate) || parseIsoDate(DEFAULT_REFERENCE_DATE);
  const dueDate = addCalendarDays(validation.parsedApplication, 15);
  const allowanceTriggerDate = addCalendarDays(validation.parsedApplication, 16);
  const daysElapsed = diffCalendarDays(validation.parsedApplication, ref);
  const overdueDays = Math.max(0, daysElapsed - 15);
  const daysRemaining = Math.max(0, 15 - daysElapsed);

  return {
    valid: true,
    errors: {},
    result: {
      applicationDate: formatUtcIso(validation.parsedApplication),
      dueDate: formatUtcIso(dueDate),
      allowanceTriggerDate: formatUtcIso(allowanceTriggerDate),
      daysElapsed,
      overdueDays,
      daysRemaining,
      status: overdueDays > 0 ? 'overdue_eligible_for_claim' : 'within_15_days',
      note:
        'Indicative estimate only. Confirm exact receipt date, public holidays, and state unemployment allowance rules with the Block Programme Officer.',
    },
  };
}

/**
 * Calculates indicative 15-day wage disbursement deadline and 0.05%/day delay compensation
 * starting from day 16 after muster-roll closure.
 */
export function calculateWageDelayEstimate(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateWageDelayInput(input, referenceDate);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, result: null };
  }

  const ref = parseIsoDate(referenceDate) || parseIsoDate(DEFAULT_REFERENCE_DATE);
  const endDate = validation.parsedPayment || ref;
  const dueDate = addCalendarDays(validation.parsedClosure, 15);
  const totalDays = diffCalendarDays(validation.parsedClosure, endDate);
  const delayDays = Math.max(0, totalDays - 15);
  const dailyRate = 0.0005; // 0.05% per day of unpaid wages
  const dailyCompensation = validation.amount * dailyRate;
  const estimatedCompensation = Math.round(dailyCompensation * delayDays * 100) / 100;

  return {
    valid: true,
    errors: {},
    result: {
      mrClosureDate: formatUtcIso(validation.parsedClosure),
      dueDate: formatUtcIso(dueDate),
      asOfDate: formatUtcIso(endDate),
      isPaid: Boolean(validation.parsedPayment),
      unpaidAmount: Math.round(validation.amount * 100) / 100,
      totalDays,
      delayDays,
      dailyRatePercent: 0.05,
      estimatedCompensation,
      status: delayDays > 0 ? 'delayed_compensation_indicated' : 'within_15_day_window',
      note:
        'Indicative estimate only (0.05% per day from day 16). Civic Help Setu does not verify live FTO/PFMS timestamps or Bank/APBS rejections. Confirm final payable compensation on the official MIS portal.',
    },
  };
}

/**
 * Filters authoritative sources by quality status, authority tier, and text query.
 */
export function filterSources(
  sources = AUTHORITATIVE_SOURCES,
  { quality = 'all', tier = 'all', query = '' } = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return sources
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate) }))
    .filter((src) => {
      if (quality !== 'all' && src.dataQuality !== quality && src.freshness.status !== quality) {
        return false;
      }
      if (tier !== 'all' && src.authorityTier !== tier) {
        return false;
      }
      if (q) {
        const hay = `${src.id} ${src.title} ${src.authority} ${src.jurisdiction} ${src.summary} ${src.caveat || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
}

/**
 * Summarizes source catalog health for the Administrator Data Maintenance tab.
 */
export function buildMaintenanceSummary(
  sources = AUTHORITATIVE_SOURCES,
  adminReviewMap = {},
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const rows = sources.map((src) => {
    const freshness = evaluateSourceFreshness(src, referenceDate);
    const staged = adminReviewMap && adminReviewMap[src.id] ? adminReviewMap[src.id] : null;
    return { source: src, freshness, staged };
  });

  const counts = {
    total: rows.length,
    current: 0,
    dueSoon: 0,
    outdatedOrExpired: 0,
    incompleteConflictingUnavailable: 0,
    superseded: 0,
    needsAttention: 0,
    stagedVerified: 0,
  };

  for (const row of rows) {
    const st = row.freshness.status;
    if (st === 'current') counts.current += 1;
    else if (st === 'due_soon') counts.dueSoon += 1;
    else if (st === 'outdated' || st === 'expired') counts.outdatedOrExpired += 1;
    else if (st === 'incomplete' || st === 'conflicting' || st === 'unavailable') {
      counts.incompleteConflictingUnavailable += 1;
    } else if (st === 'superseded') counts.superseded += 1;

    if (row.freshness.needsAdminAttention) counts.needsAttention += 1;
    if (row.staged && row.staged.status === 'verified_pending_publish') {
      counts.stagedVerified += 1;
    }
  }

  return { counts, rows };
}

/**
 * Builds a privacy-redacted plain-text summary for citizen download or printing.
 */
export function buildPlainTextSummary({
  route,
  evidenceChecklist,
  verifyChecklist,
  maskedRefInput,
  personalNotes,
  workDemandResult,
  wageDelayResult,
}) {
  const maskedRef = maskReferenceCode(maskedRefInput || '');
  const lines = [
    'Civic Help Setu — Public Employment Guarantee Summary (#7299)',
    'DISCLAIMER: Independent informational guide. Not a government record or live status.',
    `Reference date: ${route.referenceDate}`,
    `State / UT: ${route.state.name} (${route.state.code})`,
    `Local body: ${route.localBody.label}`,
    `Workflow track: ${route.trackInfo.title}`,
    `Statutory fee: ${route.trackInfo.fee}`,
    `Timeline: ${route.trackInfo.statutoryTimeline}`,
  ];

  if (maskedRef) lines.push(`Masked local reference: ${maskedRef}`);

  if (workDemandResult) {
    lines.push(
      '',
      'Work Demand Estimate (Indicative):',
      `- Application date: ${workDemandResult.applicationDate}`,
      `- 15-day due date: ${workDemandResult.dueDate}`,
      `- Days overdue: ${workDemandResult.overdueDays}`
    );
  }

  if (wageDelayResult) {
    lines.push(
      '',
      'Wage Delay Compensation Estimate (Indicative, 0.05%/day from day 16):',
      `- Muster-roll closure: ${wageDelayResult.mrClosureDate}`,
      `- 15-day due date: ${wageDelayResult.dueDate}`,
      `- Unpaid amount: INR ${wageDelayResult.unpaidAmount}`,
      `- Delay days beyond day 15: ${wageDelayResult.delayDays}`,
      `- Indicative compensation: INR ${wageDelayResult.estimatedCompensation}`
    );
  }

  lines.push('', 'Evidence Documents Checklist:');
  for (const doc of evidenceChecklist) {
    lines.push(`[${doc.checked ? 'x' : ' '}] ${doc.label}`);
  }

  lines.push('', 'Verification Checkpoints:');
  for (const item of verifyChecklist) {
    lines.push(`[${item.checked ? 'x' : ' '}] ${item.label}`);
  }

  if (personalNotes && personalNotes.trim()) {
    lines.push('', 'Personal Notes (Redacted):', redactSensitiveText(personalNotes, { max: 1500, multiline: true }));
  }

  lines.push('', 'Primary Escalation Chain:');
  for (const step of route.escalationChain) {
    lines.push(`${step.step}. ${step.level}`);
  }

  return lines.join('\n');
}

/**
 * Builds a formula-safe CSV export of the evidence checklist.
 */
export function buildChecklistCsv(evidenceChecklist = [], maskedRefInput = '') {
  const maskedRef = maskReferenceCode(maskedRefInput || '');
  const header = ['Document ID', 'Checked', 'Required', 'Document', 'Note', 'Masked Ref'].map(safeCsvCell).join(',');
  const rows = evidenceChecklist.map((doc) =>
    [doc.id, doc.checked ? 'YES' : 'NO', doc.required ? 'YES' : 'OPTIONAL', doc.label, doc.note, maskedRef]
      .map(safeCsvCell)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

/**
 * Builds a formula-safe CSV export of the source catalog and admin review statuses.
 */
export function buildAdminMaintenanceCsv(rows = []) {
  const header = [
    'Source ID',
    'Title',
    'Jurisdiction',
    'Data Quality',
    'Freshness',
    'Last Verified',
    'Review Due',
    'Staged Status',
    'Reviewer Note',
    'URL',
  ]
    .map(safeCsvCell)
    .join(',');

  const dataRows = rows.map(({ source, freshness, staged }) =>
    [
      source.id,
      source.title,
      source.jurisdiction,
      source.dataQuality,
      freshness.label,
      source.lastVerifiedDate || 'NOT VERIFIED',
      freshness.reviewDueDate || 'N/A',
      staged ? staged.status : 'unstaged',
      staged ? staged.note : '',
      source.sourceUrl || 'UNAVAILABLE',
    ]
      .map(safeCsvCell)
      .join(',')
  );
  return [header, ...dataRows].join('\n');
}

/**
 * Returns transparent UI state descriptor for loading / empty / error / ready states.
 */
export function getUiStateDescriptor(uiState = 'ready') {
  switch (uiState) {
    case 'loading':
      return {
        state: 'loading',
        heading: 'Loading rural employment guarantee guide…',
        body: 'Preparing local jurisdiction routing rules, official source metadata, and evidence checklists.',
      };
    case 'empty':
      return {
        state: 'empty',
        heading: 'No matching guide items loaded',
        body: 'Reset filters or choose a state and workflow track to display sourced timelines, checklists, and escalation contacts.',
      };
    case 'error':
      return {
        state: 'error',
        heading: 'Unable to display guide data right now',
        body: 'A local loading error was simulated or encountered. Retry to reload the offline guide catalog; no data was lost or sent externally.',
      };
    default:
      return { state: 'ready', heading: '', body: '' };
  }
}
