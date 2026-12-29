/**
 * @file engine.js
 * @description Pure deterministic RTI response-delay & first-appeal timeline
 * calculator plus governance workflow engine (RBAC, Separation of Duties,
 * freshness evaluation, ambiguity review, version diffs, non-destructive
 * rollback drafts, config updates, redacted exports, and correction reports)
 * for issue #7507.
 */

import {
  CLOCK_TYPE_BY_ID,
  GATE_REQUIRED_PERMISSION,
  REFERENCE_DATE,
  REVIEW_GATES,
  ROLE_BY_ID,
  UNCERTAINTY_LABELS,
  WORKFLOW_STAGE_LABELS,
  WORKFLOW_TRANSITIONS,
  isValidIsoDate,
  validateCorrectionReportInput,
  validateJurisdictionConfig,
} from './schema.js';
import {
  containsCredentialPrompt,
  detectSensitiveFindings,
  maskRoleHandle,
  neutralizeCsvCell,
  redactTimelineText,
  safeOfficialLink,
  sanitizePlainText,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;
const WEEKDAYS = Object.freeze([
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]);

/* -------------------------------------------------------------------------- */
/*  UTC-safe ISO date helpers (no DST or local timezone drift)                */
/* -------------------------------------------------------------------------- */

export function parseIsoDateUtc(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function formatIsoDateUtc(utcMs) {
  const dt = new Date(utcMs);
  const y = String(dt.getUTCFullYear()).padStart(4, '0');
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addCalendarDays(isoDate, days) {
  const start = parseIsoDateUtc(isoDate);
  if (start === null || !Number.isFinite(days)) return '';
  return formatIsoDateUtc(start + Math.trunc(days) * MS_PER_DAY);
}

export function diffCalendarDays(startIso, endIso) {
  const a = parseIsoDateUtc(startIso);
  const b = parseIsoDateUtc(endIso);
  if (a === null || b === null) return null;
  return Math.round((b - a) / MS_PER_DAY);
}

export function getWeekdayName(isoDate) {
  const ms = parseIsoDateUtc(isoDate);
  if (ms === null) return '';
  return WEEKDAYS[new Date(ms).getUTCDay()];
}

export function isWeekendDate(isoDate) {
  const ms = parseIsoDateUtc(isoDate);
  if (ms === null) return false;
  const day = new Date(ms).getUTCDay();
  return day === 0 || day === 6;
}

/* -------------------------------------------------------------------------- */
/*  Freshness & uncertainty evaluation                                        */
/* -------------------------------------------------------------------------- */

export function evaluateFreshness(record, referenceDate = REFERENCE_DATE, overrideMaxDays = null) {
  const baseState = record?.freshnessState || 'incomplete';
  const maxDays = Number.isInteger(overrideMaxDays)
    ? overrideMaxDays
    : Number.isInteger(record?.maxFreshnessDays)
      ? record.maxFreshnessDays
      : 180;

  if (!record?.lastVerifiedAt || !isValidIsoDate(record.lastVerifiedAt)) {
    return {
      state: 'incomplete',
      badge: UNCERTAINTY_LABELS.incomplete,
      ageDays: null,
      maxFreshnessDays: maxDays,
      isStale: true,
    };
  }

  const ageDays = diffCalendarDays(record.lastVerifiedAt, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      state: 'ambiguous',
      badge: UNCERTAINTY_LABELS.ambiguous,
      ageDays,
      maxFreshnessDays: maxDays,
      isStale: false,
    };
  }

  if (baseState === 'verified' && ageDays > maxDays) {
    return {
      state: 'outdated',
      badge: UNCERTAINTY_LABELS.outdated,
      ageDays,
      maxFreshnessDays: maxDays,
      isStale: true,
    };
  }

  return {
    state: baseState,
    badge: UNCERTAINTY_LABELS[baseState] || UNCERTAINTY_LABELS.incomplete,
    ageDays,
    maxFreshnessDays: maxDays,
    isStale: baseState === 'outdated' || baseState === 'unavailable',
  };
}

/* -------------------------------------------------------------------------- */
/*  Core RTI Response Delay & First-Appeal Timeline Calculator                */
/* -------------------------------------------------------------------------- */

export function validateTimelineInputs(rawInputs = {}) {
  const errors = [];
  const receiptDate = String(rawInputs.receiptDate || '').trim();
  const evaluationDate = String(rawInputs.evaluationDate || REFERENCE_DATE).trim();
  const clockType = String(rawInputs.clockType || 'standard_30').trim();
  const transferNoticeDate = String(rawInputs.transferNoticeDate || '').trim();
  const transferReceiptDate = String(rawInputs.transferReceiptDate || '').trim();
  const feeIntimationDate = String(rawInputs.feeIntimationDate || '').trim();
  const feePaymentDate = String(rawInputs.feePaymentDate || '').trim();
  const pioResponseDate = String(rawInputs.pioResponseDate || '').trim();
  const firstAppealFiledDate = String(rawInputs.firstAppealFiledDate || '').trim();
  const firstAppealReceiptDate = String(rawInputs.firstAppealReceiptDate || '').trim();

  if (!CLOCK_TYPE_BY_ID[clockType]) {
    errors.push('Select a valid RTI statutory clock type.');
  }

  if (!receiptDate || !isValidIsoDate(receiptDate)) {
    errors.push('Enter a valid ISO receipt date (YYYY-MM-DD, year 2005 or later).');
  }
  if (!isValidIsoDate(evaluationDate)) {
    errors.push('Evaluation date must be a valid ISO date (YYYY-MM-DD).');
  }

  const optionalDates = [
    ['Transfer notice date', transferNoticeDate],
    ['Receiving authority receipt date', transferReceiptDate],
    ['Additional fee intimation date', feeIntimationDate],
    ['Additional fee payment date', feePaymentDate],
    ['PIO response date', pioResponseDate],
    ['First appeal filing date', firstAppealFiledDate],
    ['First appeal receipt date', firstAppealReceiptDate],
  ];

  for (const [label, value] of optionalDates) {
    if (value && !isValidIsoDate(value)) {
      errors.push(`${label} must be a valid ISO date (YYYY-MM-DD).`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  if (diffCalendarDays(receiptDate, evaluationDate) < 0) {
    errors.push('Evaluation date cannot be earlier than the RTI receipt date.');
  }
  if (transferNoticeDate && diffCalendarDays(receiptDate, transferNoticeDate) < 0) {
    errors.push('Transfer notice date cannot be earlier than the initial RTI receipt date.');
  }
  if (transferReceiptDate && diffCalendarDays(receiptDate, transferReceiptDate) < 0) {
    errors.push('Receiving authority receipt date cannot be earlier than initial RTI receipt date.');
  }
  if (
    transferNoticeDate &&
    transferReceiptDate &&
    diffCalendarDays(transferNoticeDate, transferReceiptDate) < 0
  ) {
    errors.push('Receiving authority receipt date cannot be earlier than transfer notice date.');
  }
  if (feeIntimationDate && diffCalendarDays(receiptDate, feeIntimationDate) < 0) {
    errors.push('Additional fee intimation date cannot be earlier than the RTI receipt date.');
  }
  if (feePaymentDate && !feeIntimationDate) {
    errors.push('Provide the additional fee intimation date before entering a fee payment date.');
  }
  if (
    feeIntimationDate &&
    feePaymentDate &&
    diffCalendarDays(feeIntimationDate, feePaymentDate) < 0
  ) {
    errors.push('Additional fee payment date cannot be earlier than the fee intimation date.');
  }
  if (pioResponseDate && diffCalendarDays(receiptDate, pioResponseDate) < 0) {
    errors.push('PIO response date cannot be earlier than the RTI receipt date.');
  }
  if (firstAppealFiledDate && diffCalendarDays(receiptDate, firstAppealFiledDate) < 0) {
    errors.push('First appeal filing date cannot be earlier than the RTI receipt date.');
  }
  if (firstAppealReceiptDate && !firstAppealFiledDate) {
    errors.push('Provide the first appeal filing date before entering appeal receipt date.');
  }
  if (
    firstAppealFiledDate &&
    firstAppealReceiptDate &&
    diffCalendarDays(firstAppealFiledDate, firstAppealReceiptDate) < 0
  ) {
    errors.push('First appeal receipt date cannot be earlier than the filing date.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Computes an informational RTI response-delay and first-appeal timeline.
 * Returns structured milestones, ambiguity flags, uncertainty state, and
 * non-binding caveats.
 */
export function calculateRtiTimeline(rawInputs = {}, jurisdictionProfiles = []) {
  const validation = validateTimelineInputs(rawInputs);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      officialStatus: 'informational_only_not_a_legal_determination',
    };
  }

  const clockType = rawInputs.clockType || 'standard_30';
  const clockSpec = CLOCK_TYPE_BY_ID[clockType];
  const jurisdiction =
    jurisdictionProfiles.find((j) => j.id === rawInputs.jurisdictionId) ||
    jurisdictionProfiles[0] || {
      id: 'central_dopt',
      name: 'Central Government / Union Territories (DoPT & CIC)',
      oversightCommission: 'Central Information Commission (CIC)',
      portalUrl: 'https://rtionline.gov.in/',
      rulesSourceUrl: 'https://cic.gov.in/sites/default/files/RTI-Act_English.pdf',
      ruleVersion: 'RTI-Act-2005-Baseline',
      sourceDate: '2005-06-15',
      lastVerifiedAt: REFERENCE_DATE,
      maxFreshnessDays: 180,
      standardResponseDays: 30,
      firstAppealWindowDays: 30,
      firstAppealDisposalMaxDays: 45,
      freshnessState: 'verified',
      holidayAdvisory: 'Verify official public holiday calendars directly.',
      uncertaintyNote: '',
    };

  const receiptDate = rawInputs.receiptDate.trim();
  const evaluationDate = String(rawInputs.evaluationDate || REFERENCE_DATE).trim();
  const transferNoticeDate = String(rawInputs.transferNoticeDate || '').trim();
  const transferReceiptDate = String(rawInputs.transferReceiptDate || '').trim();
  const feeIntimationDate = String(rawInputs.feeIntimationDate || '').trim();
  const feePaymentDate = String(rawInputs.feePaymentDate || '').trim();
  const pioResponseDate = String(rawInputs.pioResponseDate || '').trim();
  const firstAppealFiledDate = String(rawInputs.firstAppealFiledDate || '').trim();
  const firstAppealReceiptDate = String(rawInputs.firstAppealReceiptDate || '').trim();
  const publicHolidayNote = Boolean(rawInputs.publicHolidayNote);
  const urgencySubstantiated = Boolean(rawInputs.urgencySubstantiated);

  const freshness = evaluateFreshness(jurisdiction, evaluationDate);
  const ambiguities = [];
  const caveats = [
    'Informational estimate only — not a binding statutory determination or legal advice.',
  ];

  // Determine statutory base days and clock anchor.
  let baseWindowDays = clockSpec.unit === 'days' ? jurisdiction.standardResponseDays : clockSpec.baseDays;
  let extraDays = 0;
  let clockStartDate = receiptDate;
  let transferDelayDays = null;

  if (clockType === 'third_party_40') {
    baseWindowDays = 40;
    ambiguities.push({
      code: 'third_party_window_dispute',
      message:
        'Section 11 consultation timeline (up to 40 days) depends on when notice was issued and objection received. Confirm against written Section 11 notice.',
    });
  } else if (clockType === 'life_liberty_48h') {
    baseWindowDays = 2; // 48-hour calendar reference
    if (!urgencySubstantiated) {
      ambiguities.push({
        code: 'life_liberty_substantiation',
        message:
          'Life or liberty 48-hour urgency is narrowly construed under Section 7(1) proviso. If contested by the PIO, ordinary 30-day reckoning may apply.',
      });
    }
    caveats.push(
      '48-hour clock is measured in hours from receipt; date-only inputs yield a 2-calendar-day approximation.',
    );
  } else if (clockType === 'apio_plus_5') {
    extraDays = 5;
    ambiguities.push({
      code: 'apio_forwarding_date_gap',
      message:
        'Adds the statutory maximum 5 forwarding days under Section 5(2). If the CPIO received it earlier, the actual window may end sooner.',
    });
  } else if (clockType === 'transfer_6_3') {
    if (transferNoticeDate) {
      transferDelayDays = diffCalendarDays(receiptDate, transferNoticeDate);
      if (transferDelayDays > 5) {
        caveats.push(
          `Transfer notice was sent ${transferDelayDays} days after initial receipt (exceeds the 5-day guidance under Section 6(3)).`,
        );
      }
    }
    if (transferReceiptDate) {
      clockStartDate = transferReceiptDate;
      extraDays = 0;
    } else {
      extraDays = 5;
      ambiguities.push({
        code: 'transfer_receipt_unknown',
        message:
          'Receiving authority receipt date is missing. Showing an informational estimate (initial receipt + 5 transfer days + 30 days).',
      });
    }
  }

  // Fee tolling calculation under Section 7(3)(a).
  let feePauseDays = 0;
  let feePauseOpen = false;
  if (feeIntimationDate && feePaymentDate) {
    feePauseDays = diffCalendarDays(feeIntimationDate, feePaymentDate);
    caveats.push(
      `Excluded ${feePauseDays} intervening day(s) between Section 7(3)(a) fee intimation (${feeIntimationDate}) and payment (${feePaymentDate}).`,
    );
  } else if (feeIntimationDate && !feePaymentDate) {
    feePauseOpen = true;
    feePauseDays = Math.max(0, diffCalendarDays(feeIntimationDate, evaluationDate) || 0);
    ambiguities.push({
      code: 'fee_pause_unclosed',
      message:
        'Section 7(3)(a) additional fee intimation is open with no recorded payment date. Statutory clock is treated as paused until payment is received.',
    });
  }

  const totalAllowedDays = baseWindowDays + extraDays + (feePauseOpen ? 0 : feePauseDays);
  const pioDueDate = feePauseOpen ? '' : addCalendarDays(clockStartDate, totalAllowedDays);
  const elapsedFromReceipt = diffCalendarDays(receiptDate, evaluationDate);

  // Weekend / holiday advisory.
  const dueOnWeekend = pioDueDate ? isWeekendDate(pioDueDate) : false;
  if (dueOnWeekend || publicHolidayNote) {
    ambiguities.push({
      code: 'holiday_calendar_variance',
      message: dueOnWeekend
        ? `Estimated PIO due date (${pioDueDate}) falls on a ${getWeekdayName(pioDueDate)}. Confirm next-working-day reckoning with the public authority.`
        : 'User flagged a potential public holiday overlap. State/central holiday lists are not bundled; confirm exact working-day deadline.',
    });
  }

  if (freshness.state !== 'verified') {
    caveats.push(
      `Selected jurisdiction profile is marked ${freshness.badge}. Verify rules and portal links directly before acting.`,
    );
  }

  // Determine PIO Response Status & Delay Days.
  let responseStatus;
  let responseDelayDays = 0;
  let daysRemainingForPio = null;

  if (feePauseOpen) {
    responseStatus = 'clock_paused_fee_pending';
  } else if (pioResponseDate) {
    const diffAtResponse = diffCalendarDays(pioDueDate, pioResponseDate);
    if (diffAtResponse <= 0) {
      responseStatus = 'response_received_on_time';
      responseDelayDays = 0;
    } else {
      responseStatus = 'response_received_late';
      responseDelayDays = diffAtResponse;
    }
  } else {
    const diffVsDue = diffCalendarDays(pioDueDate, evaluationDate);
    if (diffVsDue < 0) {
      responseStatus = 'within_window';
      daysRemainingForPio = Math.abs(diffVsDue);
    } else if (diffVsDue === 0) {
      responseStatus = 'due_today';
      daysRemainingForPio = 0;
    } else {
      responseStatus = 'overdue_deemed_refusal';
      responseDelayDays = diffVsDue;
    }
  }

  // First Appeal (Section 19(1)) Filing Window.
  const firstAppealWindowDays = jurisdiction.firstAppealWindowDays || 30;
  let appealAnchorDate = '';
  let appealAnchorReason = '';
  if (pioResponseDate) {
    appealAnchorDate = pioResponseDate;
    appealAnchorReason = 'Actual PIO response / decision date (confirm actual receipt date).';
  } else if (pioDueDate) {
    appealAnchorDate = pioDueDate;
    appealAnchorReason = 'Expiry of informational PIO response window (Section 7(2) deemed refusal).';
  }

  const firstAppealDeadlineDate = appealAnchorDate
    ? addCalendarDays(appealAnchorDate, firstAppealWindowDays)
    : '';
  const appealDeadlineOnWeekend = firstAppealDeadlineDate
    ? isWeekendDate(firstAppealDeadlineDate)
    : false;

  let firstAppealStatus = 'clock_paused_or_uncertain';
  let appealDaysRemaining = null;
  let appealDaysPastWindow = 0;

  if (feePauseOpen) {
    firstAppealStatus = 'clock_paused_or_uncertain';
  } else if (firstAppealFiledDate) {
    const filedDiff = diffCalendarDays(firstAppealDeadlineDate, firstAppealFiledDate);
    if (filedDiff <= 0) {
      firstAppealStatus = 'filed_within_window';
    } else {
      firstAppealStatus = 'filed_after_reference_window';
      appealDaysPastWindow = filedDiff;
      caveats.push(
        `First appeal filed ${filedDiff} day(s) after the informational 30-day window. Under Section 19(1) proviso, only the FAA can decide condonation of delay for sufficient cause.`,
      );
    }
  } else if (responseStatus === 'within_window' || responseStatus === 'due_today') {
    firstAppealStatus = 'not_yet_open';
  } else if (firstAppealDeadlineDate) {
    const evalDiff = diffCalendarDays(firstAppealDeadlineDate, evaluationDate);
    if (evalDiff < 0) {
      firstAppealStatus = 'open_within_window';
      appealDaysRemaining = Math.abs(evalDiff);
    } else if (evalDiff === 0) {
      firstAppealStatus = 'due_today';
      appealDaysRemaining = 0;
    } else {
      firstAppealStatus = 'past_reference_window';
      appealDaysPastWindow = evalDiff;
      caveats.push(
        `The informational ${firstAppealWindowDays}-day First Appeal window elapsed ${evalDiff} day(s) ago. The FAA may still admit a late appeal if satisfied sufficient cause prevented timely filing.`,
      );
    }
  }

  // First Appeal Disposal (Section 19(6)) & Second Appeal pointer (Section 19(3)).
  const faaStart = firstAppealReceiptDate || firstAppealFiledDate || '';
  const faaDisposal30Date = faaStart ? addCalendarDays(faaStart, 30) : '';
  const faaDisposalMaxDate = faaStart
    ? addCalendarDays(faaStart, jurisdiction.firstAppealDisposalMaxDays || 45)
    : '';
  const secondAppealReferenceDate = faaDisposalMaxDate
    ? addCalendarDays(faaDisposalMaxDate, 90)
    : '';

  const uncertaintyState =
    ambiguities.length > 0
      ? 'ambiguous'
      : freshness.state !== 'verified'
        ? freshness.state
        : 'verified';

  const milestones = [
    {
      id: 'ms-receipt',
      label: 'RTI application receipt date',
      date: receiptDate,
      weekday: getWeekdayName(receiptDate),
      detail: clockSpec.section,
      status: 'recorded',
    },
  ];

  if (transferNoticeDate) {
    milestones.push({
      id: 'ms-transfer-notice',
      label: 'Section 6(3) transfer notice',
      date: transferNoticeDate,
      weekday: getWeekdayName(transferNoticeDate),
      detail:
        transferDelayDays !== null
          ? `Sent ${transferDelayDays} day(s) after initial receipt (5-day statutory target).`
          : 'Transfer notice recorded.',
      status: transferDelayDays !== null && transferDelayDays > 5 ? 'warning' : 'recorded',
    });
  }

  if (transferReceiptDate) {
    milestones.push({
      id: 'ms-transfer-receipt',
      label: 'Receiving authority receipt date',
      date: transferReceiptDate,
      weekday: getWeekdayName(transferReceiptDate),
      detail: 'Used as clock anchor for the 30-day response calculation.',
      status: 'recorded',
    });
  }

  if (feeIntimationDate) {
    milestones.push({
      id: 'ms-fee-intimation',
      label: 'Additional fee intimation (Section 7(3)(a))',
      date: feeIntimationDate,
      weekday: getWeekdayName(feeIntimationDate),
      detail: feePauseOpen
        ? 'Clock paused — awaiting fee payment date.'
        : `Clock paused for ${feePauseDays} day(s) until payment.`,
      status: feePauseOpen ? 'ambiguous' : 'recorded',
    });
  }

  if (feePaymentDate) {
    milestones.push({
      id: 'ms-fee-payment',
      label: 'Additional fee payment date',
      date: feePaymentDate,
      weekday: getWeekdayName(feePaymentDate),
      detail: 'Clock resumes after intervening period.',
      status: 'recorded',
    });
  }

  milestones.push({
    id: 'ms-pio-due',
    label: feePauseOpen ? 'Estimated PIO due date (paused)' : 'Estimated PIO response due date',
    date: pioDueDate || 'Pending fee payment',
    weekday: pioDueDate ? getWeekdayName(pioDueDate) : '',
    detail: feePauseOpen
      ? 'Cannot finalize due date until Section 7(3)(a) fee payment date is recorded.'
      : `${baseWindowDays} base day(s)${extraDays ? ` + ${extraDays} forwarding/transfer` : ''}${feePauseDays ? ` + ${feePauseDays} paused` : ''} = ${totalAllowedDays} calendar day(s).`,
    status:
      responseStatus === 'overdue_deemed_refusal'
        ? 'overdue'
        : dueOnWeekend
          ? 'ambiguous'
          : 'reference',
  });

  if (pioResponseDate) {
    milestones.push({
      id: 'ms-pio-response',
      label: 'PIO response recorded',
      date: pioResponseDate,
      weekday: getWeekdayName(pioResponseDate),
      detail:
        responseDelayDays > 0
          ? `Received ${responseDelayDays} day(s) after informational due date.`
          : 'Received within informational statutory window.',
      status: responseDelayDays > 0 ? 'overdue' : 'on_time',
    });
  }

  if (firstAppealDeadlineDate) {
    milestones.push({
      id: 'ms-appeal-deadline',
      label: 'First Appeal reference deadline (Section 19(1))',
      date: firstAppealDeadlineDate,
      weekday: getWeekdayName(firstAppealDeadlineDate),
      detail: `${firstAppealWindowDays} days from: ${appealAnchorReason}${appealDeadlineOnWeekend ? ' (Falls on weekend — verify working day.)' : ''}`,
      status:
        firstAppealStatus === 'past_reference_window' ||
        firstAppealStatus === 'filed_after_reference_window'
          ? 'warning'
          : 'reference',
    });
  }

  if (firstAppealFiledDate) {
    milestones.push({
      id: 'ms-appeal-filed',
      label: 'First Appeal filed',
      date: firstAppealFiledDate,
      weekday: getWeekdayName(firstAppealFiledDate),
      detail:
        firstAppealStatus === 'filed_within_window'
          ? 'Filed within informational 30-day window.'
          : `Filed ${appealDaysPastWindow} day(s) past informational window (FAA discretion applies).`,
      status: firstAppealStatus === 'filed_within_window' ? 'on_time' : 'warning',
    });
  }

  if (faaDisposal30Date) {
    milestones.push({
      id: 'ms-faa-disposal',
      label: 'FAA disposal window (Section 19(6))',
      date: `${faaDisposal30Date} to ${faaDisposalMaxDate}`,
      weekday: '',
      detail: '30 days standard; extendable up to 45 days for reasons recorded in writing.',
      status: 'reference',
    });
  }

  if (secondAppealReferenceDate) {
    milestones.push({
      id: 'ms-second-appeal',
      label: 'Indicative Second Appeal horizon (Section 19(3))',
      date: secondAppealReferenceDate,
      weekday: getWeekdayName(secondAppealReferenceDate),
      detail: 'Non-binding 90-day pointer after maximum FAA disposal window.',
      status: 'reference',
    });
  }

  return {
    ok: true,
    officialStatus: 'informational_only_not_a_legal_determination',
    jurisdiction,
    freshness,
    uncertaintyState,
    uncertaintyBadge: UNCERTAINTY_LABELS[uncertaintyState] || UNCERTAINTY_LABELS.ambiguous,
    clockSpec,
    receiptDate,
    evaluationDate,
    clockStartDate,
    baseWindowDays,
    extraDays,
    feePauseDays,
    feePauseOpen,
    totalAllowedDays,
    elapsedFromReceipt,
    transferDelayDays,
    pioDueDate,
    dueOnWeekend,
    responseStatus,
    responseDelayDays,
    daysRemainingForPio,
    appealAnchorDate,
    appealAnchorReason,
    firstAppealDeadlineDate,
    appealDeadlineOnWeekend,
    firstAppealStatus,
    appealDaysRemaining,
    appealDaysPastWindow,
    faaDisposal30Date,
    faaDisposalMaxDate,
    secondAppealReferenceDate,
    ambiguities,
    caveats,
    milestones,
  };
}

/* -------------------------------------------------------------------------- */
/*  Governance RBAC, Separation of Duties, Transitions, Ambiguity & Versions  */
/* -------------------------------------------------------------------------- */

export function canPerformAction(roleId, permission) {
  const role = ROLE_BY_ID[roleId];
  if (!role) return false;
  return role.permissions.includes(permission);
}

export function checkSeparationOfDuties(record, actorRoleId, actionType) {
  const role = ROLE_BY_ID[actorRoleId];
  if (!role) return { allowed: false, reason: 'Unknown reviewer role.' };

  if (
    ['approve_statutory_gate', 'approve_provenance_gate', 'approve_privacy_gate'].includes(
      actionType,
    ) &&
    record.authorHandle === role.handle
  ) {
    return {
      allowed: false,
      reason: `Separation of Duties: author (${role.handle}) cannot self-approve review gates.`,
    };
  }
  return { allowed: true, reason: '' };
}

export function approveReviewGate(record, gateName, actorRoleId, note = '', date = REFERENCE_DATE) {
  if (!REVIEW_GATES.includes(gateName)) {
    return { ok: false, error: `Unknown review gate: ${gateName}.` };
  }
  const requiredPerm = GATE_REQUIRED_PERMISSION[gateName];
  if (!canPerformAction(actorRoleId, requiredPerm)) {
    return {
      ok: false,
      error: `Role ${actorRoleId} does not have permission (${requiredPerm}) to approve ${gateName}.`,
    };
  }
  const sod = checkSeparationOfDuties(record, actorRoleId, requiredPerm);
  if (!sod.allowed) {
    return { ok: false, error: sod.reason };
  }
  const cleanNote = redactTimelineText(note || 'Gate verified.', { max: 300 });
  const role = ROLE_BY_ID[actorRoleId];

  const updated = {
    ...record,
    gateApprovals: {
      ...record.gateApprovals,
      [gateName]: {
        approved: true,
        by: role.handle,
        at: date,
        note: cleanNote,
      },
    },
  };
  return { ok: true, record: updated };
}

export function allGatesApproved(record) {
  return REVIEW_GATES.every((gate) => Boolean(record?.gateApprovals?.[gate]?.approved));
}

export function hasOpenAmbiguity(record) {
  return Array.isArray(record?.ambiguities) && record.ambiguities.some((a) => a.status === 'open');
}

function nextVersionLabel(currentVersion) {
  const match = /^v(\d+)\.(\d+)/.exec(String(currentVersion || 'v1.0'));
  if (!match) return 'v1.1';
  return `v${match[1]}.${Number(match[2]) + 1}`;
}

export function transitionRecordStage(
  record,
  targetStage,
  actorRoleId,
  note = '',
  date = REFERENCE_DATE,
) {
  const allowedTargets = WORKFLOW_TRANSITIONS[record?.stage] || [];
  if (!allowedTargets.includes(targetStage)) {
    return {
      ok: false,
      error: `Transition from ${WORKFLOW_STAGE_LABELS[record?.stage] || record?.stage} to ${WORKFLOW_STAGE_LABELS[targetStage] || targetStage} is not allowed.`,
    };
  }
  const role = ROLE_BY_ID[actorRoleId];
  if (!role) return { ok: false, error: 'Unknown role.' };

  if (targetStage === 'statutory_verification' && !canPerformAction(actorRoleId, 'submit_for_review')) {
    return { ok: false, error: 'Only Rule Author (AUT-01) can submit drafts for statutory review.' };
  }
  if (targetStage === 'provenance_review' && !record.gateApprovals?.statutory_gate?.approved) {
    return { ok: false, error: 'Statutory gate must be approved before provenance review.' };
  }
  if (targetStage === 'ready_to_publish' && !record.gateApprovals?.provenance_gate?.approved) {
    return { ok: false, error: 'Provenance gate must be approved before marking Ready to Publish.' };
  }
  if (targetStage === 'published_informational') {
    if (!canPerformAction(actorRoleId, 'publish_record')) {
      return { ok: false, error: 'Only Publishing Steward (PUB-06) can publish rules.' };
    }
    if (!allGatesApproved(record)) {
      return { ok: false, error: 'All three review gates must be approved before publishing.' };
    }
    if (hasOpenAmbiguity(record)) {
      return { ok: false, error: 'Open ambiguities must be resolved before publishing.' };
    }
  }
  if (targetStage === 'ambiguity_review' && !canPerformAction(actorRoleId, 'flag_ambiguity')) {
    return { ok: false, error: 'Your role cannot move a record to ambiguity review.' };
  }
  if (targetStage === 'changes_requested' && !canPerformAction(actorRoleId, 'request_changes')) {
    return { ok: false, error: 'Your role cannot request changes.' };
  }
  if (targetStage === 'superseded' && !canPerformAction(actorRoleId, 'supersede_record')) {
    return { ok: false, error: 'Only Publishing Steward (PUB-06) can supersede a published version.' };
  }

  const nextVer = nextVersionLabel(record.ruleVersion);
  const cleanNote = redactTimelineText(
    note || `Transitioned to ${WORKFLOW_STAGE_LABELS[targetStage]}.`,
    { max: 300 },
  );

  const updated = {
    ...record,
    stage: targetStage,
    ruleVersion: nextVer,
    lastVerifiedAt: targetStage === 'published_informational' ? date : record.lastVerifiedAt,
    versionHistory: [
      ...record.versionHistory,
      {
        version: nextVer,
        at: date,
        actor: maskRoleHandle(role.handle),
        stage: targetStage,
        summary: cleanNote,
        snapshot: {
          statutorySection: record.statutorySection,
          summary: record.summary,
          stage: targetStage,
        },
      },
    ],
  };

  return { ok: true, record: updated };
}

export function flagAmbiguity(record, type, note, actorRoleId, date = REFERENCE_DATE) {
  if (!canPerformAction(actorRoleId, 'flag_ambiguity')) {
    return { ok: false, error: 'Your role cannot flag ambiguity.' };
  }
  const cleanNote = redactTimelineText(note || '', { max: 300 });
  if (cleanNote.length < 10) {
    return { ok: false, error: 'Ambiguity note must be at least 10 characters.' };
  }
  const role = ROLE_BY_ID[actorRoleId];
  const ambId = `AMB-${record.ambiguities.length + 1}-${date.replace(/-/g, '')}`;
  const updated = {
    ...record,
    stage: WORKFLOW_TRANSITIONS[record.stage]?.includes('ambiguity_review')
      ? 'ambiguity_review'
      : record.stage,
    ambiguities: [
      ...record.ambiguities,
      {
        id: ambId,
        type,
        status: 'open',
        raisedBy: maskRoleHandle(role.handle),
        raisedAt: date,
        note: cleanNote,
        resolutionNote: '',
        resolvedBy: '',
        resolvedAt: '',
      },
    ],
  };
  return { ok: true, record: updated };
}

export function resolveAmbiguity(
  record,
  ambiguityId,
  resolutionNote,
  actorRoleId,
  date = REFERENCE_DATE,
) {
  if (!canPerformAction(actorRoleId, 'resolve_ambiguity')) {
    return {
      ok: false,
      error: 'Only Ambiguity & Edge-Case Reviewer (REV-AMB-04) can resolve ambiguities.',
    };
  }
  const cleanNote = redactTimelineText(resolutionNote || '', { max: 300 });
  if (cleanNote.length < 10) {
    return { ok: false, error: 'Resolution note must be at least 10 characters.' };
  }
  const target = record.ambiguities.find((a) => a.id === ambiguityId);
  if (!target) {
    return { ok: false, error: `Ambiguity ${ambiguityId} not found.` };
  }
  const role = ROLE_BY_ID[actorRoleId];
  if (target.raisedBy === role.handle) {
    return {
      ok: false,
      error: 'Separation of Duties: the same role that flagged an ambiguity cannot unilaterally close it.',
    };
  }

  const updated = {
    ...record,
    ambiguities: record.ambiguities.map((a) =>
      a.id === ambiguityId
        ? {
            ...a,
            status: 'resolved',
            resolutionNote: cleanNote,
            resolvedBy: maskRoleHandle(role.handle),
            resolvedAt: date,
          }
        : a,
    ),
  };
  return { ok: true, record: updated };
}

export function computeVersionDiff(record, fromVersion, toVersion) {
  const fromEntry = record?.versionHistory?.find((v) => v.version === fromVersion);
  const toEntry = record?.versionHistory?.find((v) => v.version === toVersion);
  if (!fromEntry || !toEntry) return [];

  const fields = ['stage', 'statutorySection', 'summary'];
  return fields
    .map((field) => ({
      field,
      before: String(fromEntry.snapshot?.[field] ?? ''),
      after: String(toEntry.snapshot?.[field] ?? ''),
    }))
    .filter((entry) => entry.before !== entry.after);
}

/**
 * Non-destructive rollback: creates a NEW draft_rule version copying the target
 * snapshot without deleting or rewriting prior version history.
 */
export function createRollbackDraft(record, targetVersion, actorRoleId, date = REFERENCE_DATE) {
  if (!canPerformAction(actorRoleId, 'rollback_draft')) {
    return {
      ok: false,
      error: 'Only Publishing Steward (PUB-06) can open a rollback draft.',
    };
  }
  const target = record?.versionHistory?.find((v) => v.version === targetVersion);
  if (!target) {
    return { ok: false, error: `Version ${targetVersion} not found.` };
  }
  const nextVer = `${nextVersionLabel(record.ruleVersion)}-rb`;
  const role = ROLE_BY_ID[actorRoleId];
  const updated = {
    ...record,
    stage: 'draft_rule',
    ruleVersion: nextVer,
    statutorySection: target.snapshot?.statutorySection || record.statutorySection,
    summary: target.snapshot?.summary || record.summary,
    gateApprovals: {
      statutory_gate: { approved: false, by: '', at: '', note: '' },
      provenance_gate: { approved: false, by: '', at: '', note: '' },
      privacy_a11y_gate: { approved: false, by: '', at: '', note: '' },
    },
    versionHistory: [
      ...record.versionHistory,
      {
        version: nextVer,
        at: date,
        actor: maskRoleHandle(role.handle),
        stage: 'draft_rule',
        summary: `Non-destructive rollback draft created from ${targetVersion}. Gates reset for re-review.`,
        snapshot: {
          statutorySection: target.snapshot?.statutorySection || record.statutorySection,
          summary: target.snapshot?.summary || record.summary,
          stage: 'draft_rule',
        },
      },
    ],
  };
  return { ok: true, record: updated };
}

export function updateJurisdictionConfig(profiles, jurisdictionId, updates, actorRoleId) {
  if (!canPerformAction(actorRoleId, 'edit_jurisdiction_config')) {
    return {
      ok: false,
      error: 'Only Publishing Steward (PUB-06) can update jurisdiction configuration.',
    };
  }
  const existing = profiles.find((p) => p.id === jurisdictionId);
  if (!existing) {
    return { ok: false, error: `Jurisdiction ${jurisdictionId} not found.` };
  }
  const candidate = {
    ...existing,
    maxFreshnessDays: Number(updates.maxFreshnessDays ?? existing.maxFreshnessDays),
    standardResponseDays: Number(updates.standardResponseDays ?? existing.standardResponseDays),
    firstAppealWindowDays: Number(
      updates.firstAppealWindowDays ?? existing.firstAppealWindowDays,
    ),
    firstAppealDisposalMaxDays: Number(
      updates.firstAppealDisposalMaxDays ?? existing.firstAppealDisposalMaxDays,
    ),
    oversightCommission: sanitizePlainText(
      updates.oversightCommission ?? existing.oversightCommission,
      { max: 140, multiline: false },
    ),
    offlineChannelNote: sanitizePlainText(
      updates.offlineChannelNote ?? existing.offlineChannelNote,
      { max: 260, multiline: false },
    ),
  };

  const validation = validateJurisdictionConfig(candidate);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  return {
    ok: true,
    profiles: profiles.map((p) => (p.id === jurisdictionId ? candidate : p)),
    updatedProfile: candidate,
  };
}

/* -------------------------------------------------------------------------- */
/*  Sources, Health Summaries, Safe Exports & Correction Report Drafts        */
/* -------------------------------------------------------------------------- */

export function filterSources(sources, { query = '', tier = 'all', state = 'all' } = {}, referenceDate = REFERENCE_DATE) {
  const q = sanitizePlainText(query, { max: 80, multiline: false }).toLowerCase();
  return sources.filter((src) => {
    const evaluated = evaluateFreshness(src, referenceDate);
    if (tier !== 'all' && src.tier !== tier) return false;
    if (state !== 'all' && evaluated.state !== state) return false;
    if (q) {
      const hay = `${src.title} ${src.authority} ${src.geography} ${src.covers || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function summarizeSourceHealth(sources, referenceDate = REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    ambiguous: 0,
    illustrative_demo: 0,
  };
  for (const src of sources) {
    const { state } = evaluateFreshness(src, referenceDate);
    if (counts[state] !== undefined) counts[state] += 1;
    if (src.dataKind === 'illustrative_demo') counts.illustrative_demo += 1;
  }
  return counts;
}

export function buildTimelineExportText(result, notes = '') {
  if (!result?.ok) return 'Timeline calculation unavailable.';
  const lines = [
    'RTI Response Delay and First-Appeal Timeline Summary (Informational Only)',
    '========================================================================',
    `Jurisdiction: ${result.jurisdiction.name}`,
    `Rule Version: ${result.jurisdiction.ruleVersion}`,
    `Source Last Verified: ${result.jurisdiction.lastVerifiedAt} ${result.freshness.badge}`,
    `Uncertainty State: ${result.uncertaintyBadge}`,
    `Clock Type: ${result.clockSpec.label} (${result.clockSpec.section})`,
    `Receipt Date: ${result.receiptDate}`,
    `Evaluation Date: ${result.evaluationDate}`,
    `Estimated PIO Due Date: ${result.pioDueDate || 'Clock paused (pending fee payment)'}`,
    `PIO Response Status: ${result.responseStatus}`,
    `Response Delay Days: ${result.responseDelayDays}`,
    `First Appeal Deadline (Sec 19(1)): ${result.firstAppealDeadlineDate || 'Pending'}`,
    `First Appeal Status: ${result.firstAppealStatus}`,
    '',
    'Notes (redacted):',
    redactTimelineText(notes || 'None recorded.'),
    '',
    'Caveats:',
    ...result.caveats.map((c) => `- ${c}`),
    '',
    'Disclaimer: Informational estimate only — NOT a government service, legal advice, or official decision.',
  ];
  return lines.join('\n');
}

export function buildTimelineExportJson(result, notes = '') {
  if (!result?.ok) return JSON.stringify({ ok: false }, null, 2);
  const payload = {
    officialStatus: 'informational_only_not_submitted',
    generatedOn: result.evaluationDate,
    jurisdictionId: result.jurisdiction.id,
    jurisdictionName: result.jurisdiction.name,
    ruleVersion: result.jurisdiction.ruleVersion,
    sourceUrl: safeOfficialLink(result.jurisdiction.rulesSourceUrl),
    lastVerifiedAt: result.jurisdiction.lastVerifiedAt,
    uncertaintyState: result.uncertaintyState,
    clockType: result.clockSpec.id,
    receiptDate: result.receiptDate,
    pioDueDate: result.pioDueDate || null,
    responseStatus: result.responseStatus,
    responseDelayDays: result.responseDelayDays,
    feePauseDays: result.feePauseDays,
    feePauseOpen: result.feePauseOpen,
    firstAppealDeadlineDate: result.firstAppealDeadlineDate || null,
    firstAppealStatus: result.firstAppealStatus,
    faaDisposalWindow: result.faaDisposal30Date
      ? { start: result.faaDisposal30Date, max: result.faaDisposalMaxDate }
      : null,
    secondAppealReferenceDate: result.secondAppealReferenceDate || null,
    ambiguities: result.ambiguities,
    redactedNotes: redactTimelineText(notes || ''),
  };
  return JSON.stringify(payload, null, 2);
}

export function buildAuditCsv(record) {
  const header = ['record_id', 'version', 'date', 'actor_handle', 'stage', 'summary']
    .map(neutralizeCsvCell)
    .join(',');
  const rows = (record?.versionHistory || []).map((entry) =>
    [
      record.id,
      entry.version,
      entry.at,
      maskRoleHandle(entry.actor),
      entry.stage,
      entry.summary,
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );
  return [header, ...rows].join('\n');
}

export function buildCorrectionReportDraft(input, date = REFERENCE_DATE) {
  const validation = validateCorrectionReportInput(input);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors };
  }

  const combinedText = `${input.geography || ''} ${input.summary || ''}`;
  if (containsCredentialPrompt(combinedText)) {
    return {
      ok: false,
      errors: [
        'Blocked credential/ID request text. Do not include prompts asking for passwords, OTPs, PINs, Aadhaar, or PAN.',
      ],
    };
  }

  const findings = detectSensitiveFindings(combinedText);
  if (findings.length > 0) {
    return {
      ok: false,
      errors: [
        `Sensitive pattern detected (${findings.join(', ')}). Remove personal data, secrets, or live RTI file numbers before creating a draft.`,
      ],
    };
  }

  const draft = {
    draftType: 'local_unsent_correction_report',
    feature: 'rti-response-delay-first-appeal-timeline-calculator',
    createdAt: date,
    issueType: input.issueType,
    geography: sanitizePlainText(input.geography, { max: 80, multiline: false }),
    sourceUrl: input.sourceUrl ? safeOfficialLink(input.sourceUrl) : '',
    summary: sanitizePlainText(input.summary, { max: 600, multiline: true }),
    submissionNote:
      'Local draft only — nothing has been transmitted. Submit verified corrections via a GitHub issue or PR.',
  };

  return { ok: true, draft };
}
