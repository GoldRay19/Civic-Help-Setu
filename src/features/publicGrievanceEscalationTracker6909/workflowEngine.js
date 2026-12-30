/**
 * @file workflowEngine.js
 * @description Pure, deterministic routing, decision-point engine, freshness checks,
 * calendar vs working-day SLA/appeal window calculator, checklist builder, status decoder,
 * and redacted packet/correction-draft builders for Issue #6909.
 */

import {
  DAY_COUNT_BASIS,
  DEADLINE_TIERS,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  STATE_OPTIONS,
  formatIsoDate,
  parseIsoDate,
  validateCorrectionDraft,
  validateGuideInput,
  validateTimelineInput,
} from './schema.js';
import {
  buildPrivatePacket,
  inspectAndRedactText,
  validateOfficialUrl,
} from './privacy.js';
import {
  OFFICIAL_SOURCES,
  getLocalSource,
  getSourceById,
  getStateSource,
} from './sources.js';

const MS_PER_DAY = 86_400_000;

const THRESHOLDS_MAP = new Map([
  ['district_notice', FRESHNESS_THRESHOLDS_DAYS.district_notice],
  ['local_body_desk', FRESHNESS_THRESHOLDS_DAYS.local_body_desk],
  ['state_portal', FRESHNESS_THRESHOLDS_DAYS.state_portal],
  ['grievance_portal', FRESHNESS_THRESHOLDS_DAYS.grievance_portal],
  ['sector_ombudsman', FRESHNESS_THRESHOLDS_DAYS.sector_ombudsman],
  ['statutory_framework', FRESHNESS_THRESHOLDS_DAYS.statutory_framework],
]);

function diffDaysUtc(laterDate, earlierDate) {
  return Math.round((laterDate.getTime() - earlierDate.getTime()) / MS_PER_DAY);
}

function addDaysUtc(baseDate, days) {
  return new Date(baseDate.getTime() + days * MS_PER_DAY);
}

function getStateName(stateCode) {
  return STATE_OPTIONS.find((s) => s.code === stateCode)?.name || 'Selected State / UT';
}

/**
 * Evaluates source freshness deterministically relative to `referenceDate`.
 * Never silently treats missing, invalid, or future dates as fresh.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const ref = parseIsoDate(referenceDate) || parseIsoDate(DEFAULT_REFERENCE_DATE);
  const verified = source?.lastVerifiedDate ? parseIsoDate(source.lastVerifiedDate) : null;
  const thresholds =
    THRESHOLDS_MAP.get(source?.category) || FRESHNESS_THRESHOLDS_DAYS.grievance_portal;

  if (!verified || !ref) {
    return {
      level: 'unknown',
      ageDays: null,
      thresholds,
      label: 'Verification date unconfirmed',
      detail: 'No valid last-verified date is pinned for this entry.',
    };
  }

  const ageDays = diffDaysUtc(ref, verified);
  if (ageDays < 0) {
    return {
      level: 'unknown',
      ageDays,
      thresholds,
      label: 'Check date precedes verification',
      detail: `Last-verified date (${source.lastVerifiedDate}) is after check date (${formatIsoDate(ref)}).`,
    };
  }

  if (source?.verificationStatus === 'outdated') {
    return {
      level: 'outdated',
      ageDays,
      thresholds,
      label: 'Superseded / outdated notice',
      detail: `Explicitly superseded (${ageDays}d since review). Refer to the current active rule instead.`,
    };
  }

  if (ageDays > thresholds.outdatedDays) {
    return {
      level: 'outdated',
      ageDays,
      thresholds,
      label: `Outdated (${ageDays}d old)`,
      detail: `Exceeds the ${thresholds.outdatedDays}-day freshness limit for ${source.category}. Re-verify on the official portal.`,
    };
  }

  if (ageDays > thresholds.agingDays) {
    return {
      level: 'aging',
      ageDays,
      thresholds,
      label: `Aging (${ageDays}d old)`,
      detail: `Older than ${thresholds.agingDays} days (limit ${thresholds.outdatedDays}d). Confirm latest updates before acting.`,
    };
  }

  return {
    level: 'fresh',
    ageDays,
    thresholds,
    label: ageDays === 0 ? 'Verified today' : `Fresh (${ageDays}d old)`,
    detail: `Within ${thresholds.agingDays}-day freshness target (limit ${thresholds.outdatedDays}d).`,
  };
}

export function attachFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) return null;
  const freshness = evaluateSourceFreshness(source, referenceDate);
  const urlCheck = source.sourceUrl
    ? validateOfficialUrl(source.sourceUrl, { allowEmpty: false })
    : { valid: false, url: '', reason: 'No verified HTTPS URL is available in this catalog.' };

  return {
    ...source,
    freshness,
    safeSourceUrl: urlCheck.valid ? urlCheck.url : null,
    urlWarning: urlCheck.valid ? '' : urlCheck.reason,
  };
}

/**
 * Rule-based escalation decision checkpoint tailored to the user's current stage,
 * safety status, and statutory track. Informational aid only.
 */
export function getEscalationDecision(input, primarySource) {
  if (input.isUrgentOrSafetyRisk) {
    return {
      actionCode: 'emergency_help',
      severity: 'critical',
      headline: 'Immediate safety risk: contact emergency services (112) first',
      rationale:
        'Grievance portals operate on multi-day or multi-week clocks and are not designed for active danger, medical emergencies, fire, or crime.',
      nextStepLabel: 'Call 112 or reach local police, hospital, or fire services directly before filing administrative complaints.',
    };
  }

  if (input.grievanceCategory === 'banking_financial' && !input.priorEntityComplaintDone) {
    return {
      actionCode: 'bank_prerequisite',
      severity: 'warning',
      headline: 'Decision: Complete the bank / NBFC complaint prerequisite first',
      rationale:
        'Under RB-IOS, complaints generally go to the regulated entity first with a 30-day wait (or earlier written rejection) before RBI CMS escalation.',
      nextStepLabel: 'Keep a redacted dated copy of the bank/NBFC complaint before escalating to RBI CMS.',
    };
  }

  switch (input.currentStage) {
    case 'not_filed':
      return {
        actionCode: 'prepare_and_file',
        severity: 'info',
        headline: 'Decision: Verify jurisdiction and file on the official channel',
        rationale:
          'No statutory or administrative clock starts until a complaint is received and acknowledged by the competent office.',
        nextStepLabel: 'Prepare your redacted chronology and submit via the verified HTTPS portal or stamped inward counter.',
      };
    case 'filed_waiting':
      return {
        actionCode: 'monitor_sla',
        severity: 'info',
        headline: 'Decision: Monitor the active SLA window and keep proof',
        rationale:
          primarySource?.dayCountBasis === DAY_COUNT_BASIS.WORKING_DAYS
            ? 'This framework counts working days (excluding public holidays). Confirm the due date shown on your receipt.'
            : 'Escalating prematurely before the SLA expires often results in the ticket being returned as under process.',
        nextStepLabel: 'Track your filing date in Step 3 and watch for any transfer notice or interim ATR.',
      };
    case 'interim_received':
      return {
        actionCode: 'verify_interim',
        severity: 'warning',
        headline: 'Decision: Review interim ATR reasons and calendar the next date',
        rationale:
          'An interim reply or transfer memo is valid only if it gives a concrete reason, receiving office, or revised expected date.',
        nextStepLabel: 'If no target date is stated or transfers loop endlessly, escalate to the nodal/appellate desk.',
      };
    case 'overdue_no_reply':
      return {
        actionCode: 'file_first_appeal',
        severity: 'warning',
        headline: 'Decision: Prepare a reminder or First Appeal',
        rationale:
          'The applicable target window has elapsed without a final reply or reasoned interim order.',
        nextStepLabel: 'Account for public holidays first, then submit a concise First Appeal referencing your acknowledgement date.',
      };
    case 'closed_disputed':
      return {
        actionCode: 'appeal_closure',
        severity: 'warning',
        headline: 'Decision: Contest closure before the appeal deadline expires',
        rationale:
          'A "Closed" or "Disposed" status does not prove resolution. Missing the appeal window (commonly 30 days) can forfeit online escalation.',
        nextStepLabel: 'Save the full ATR, rate closure "Poor" if supported (e.g. CPGRAMS), and file a point-wise appeal with proof.',
      };
    case 'appeal_pending':
      return {
        actionCode: 'track_second_appeal',
        severity: 'info',
        headline: 'Decision: Track appeal disposal and prepare oversight options',
        rationale:
          'While an appeal is pending, keep written records of all hearing notices and disposal deadlines.',
        nextStepLabel: 'If the appellate order misses its window or stays unresolved, review Second Appeal, Commission, Ombudsman, or NALSA (15100) options.',
      };
    default:
      return {
        actionCode: 'verify_status',
        severity: 'info',
        headline: 'Decision: Confirm current official stage and rule version',
        rationale: 'Status could not be mapped cleanly to a single escalation stage.',
        nextStepLabel: 'Use the Status Decoder in Step 5 and confirm directly on the official portal.',
      };
  }
}

export const PROCESS_STAGES = Object.freeze([
  {
    number: 1,
    id: 'triage',
    title: 'Confirm correct authority & legal track',
    residentAction:
      'Separate routine service grievances from statutory RTI requests, consumer claims, banking ombudsman complaints, corruption reports, or emergencies.',
    officerAction: 'Not applicable (pre-filing verification).',
    keepRecord: 'Note which authority tier, Act/OM, and official `.gov.in` / `.nic.in` portal govern the issue.',
    escalationRule: 'Filing in the wrong track wastes statutory limitation periods — verify jurisdiction before submitting.',
  },
  {
    number: 2,
    id: 'prepare',
    title: 'Assemble redacted factual dossier',
    residentAction:
      'Write a short chronological summary (dates, office, prior application ID, factual harm) and attach only necessary supporting records.',
    officerAction: 'Not applicable (pre-filing).',
    keepRecord: 'Keep an offline copy of what you submit and redact unnecessary Aadhaar, OTP, bank, or third-party data.',
    escalationRule: 'Do not attach passwords, OTP screenshots, full bank statements, or minors’ private records unnecessarily.',
  },
  {
    number: 3,
    id: 'submit',
    title: 'File on official portal or inward counter',
    residentAction:
      'Submit through the verified official HTTPS portal, helpline, or physical inward counter and save the dated acknowledgement.',
    officerAction: 'System generates a unique registration ID or physical inward stamp.',
    keepRecord: 'Registration/ticket number, submission date, portal screenshot, and selected department.',
    escalationRule: 'If submitting offline, always collect a stamped receiving copy showing date and desk name.',
  },
  {
    number: 4,
    id: 'routing',
    title: 'Screening & cross-department transfer',
    residentAction:
      'Check whether the ticket is routed to the correct nodal office. Watch for improper "does not pertain" closures.',
    officerAction:
      'Transfer online to the competent office (DARPG OM bars bare "does not pertain" closure without routing on CPGRAMS).',
    keepRecord: 'Date of transfer, receiving office name, and any updated docket number.',
    escalationRule: 'If closed simply as "does not pertain" without redirection, prepare an appeal citing the routing error.',
  },
  {
    number: 5,
    id: 'sla_monitoring',
    title: 'Active examination & SLA monitoring',
    residentAction:
      'Track elapsed days against the applicable administrative OM (e.g., 21d CPGRAMS) or statutory RTPS timeline. Distinguish calendar vs working days.',
    officerAction:
      'Examine facts, conduct field verification if needed, or issue a reasoned interim Action Taken Report (ATR) explaining delay.',
    keepRecord: 'Interim replies, inspection notices, hearing dates, and missed target date.',
    escalationRule:
      'Once the applicable window passes with no final or reasoned interim reply, escalate to the First Appellate / next-tier authority.',
  },
  {
    number: 6,
    id: 'disposal_feedback',
    title: 'Closure / ATR review & feedback trigger',
    residentAction:
      'Read the final Action Taken Report (ATR) carefully. Check whether it actually resolves the grievance or merely gives generic text.',
    officerAction: 'Issues reasoned final disposal order / ATR and enables citizen feedback or appeal rights.',
    keepRecord: 'Exact closure date, full ATR text, attached orders, and feedback screenshot.',
    escalationRule: 'On CPGRAMS, rating a closure "Poor" enables the online appeal within 30 days of disposal.',
  },
  {
    number: 7,
    id: 'appeal_oversight',
    title: 'Formal appeal, commission, or legal aid review',
    residentAction:
      'File a concise point-wise appeal before the designated Appellate Authority / State RTS Commission / statutory ombudsman within the window.',
    officerAction:
      'Senior officer or commission reviews original record, hears parties if notified, and passes a reasoned order.',
    keepRecord: 'Appeal acknowledgement ID, hearing summary, final order, and compliance date.',
    escalationRule:
      'For complex statutory rights or missed deadlines, consult free legal aid (NALSA 15100) or a qualified lawyer — Civic Help Setu cannot determine legal rights.',
  },
]);

export const STATUS_EXPLANATIONS = Object.freeze([
  {
    id: 'not_submitted',
    label: 'Draft / Not yet submitted',
    category: 'pre_filing',
    meaning: 'You are preparing notes locally. No government office has received the grievance or started an SLA clock.',
    nextStep: 'Confirm jurisdiction, remove unneeded personal data, and file through the linked official HTTPS portal or counter.',
    escalateNow: false,
  },
  {
    id: 'received_acknowledged',
    label: 'Registered / Acknowledged',
    category: 'active',
    meaning: 'The portal or inward counter logged the complaint and generated a reference ID. The clock generally starts from this date.',
    nextStep: 'Save the acknowledgement slip and check whether the assigned department matches your issue.',
    escalateNow: false,
  },
  {
    id: 'forwarded_transferred',
    label: 'Forwarded / Transferred to another office',
    category: 'active',
    meaning: 'The initial desk redirected the ticket to another ministry, state, district, or field unit.',
    nextStep: 'Record the receiving office name and transfer date. Confirm the ticket did not reset endlessly between two offices.',
    escalateNow: false,
  },
  {
    id: 'under_examination',
    label: 'Under examination / In progress',
    category: 'active',
    meaning: 'The case is assigned to an officer or field unit for verification or processing.',
    nextStep: 'Wait until the applicable SLA window approaches. Prepare follow-up questions citing the registration ID.',
    escalateNow: false,
  },
  {
    id: 'interim_atr',
    label: 'Interim ATR / Extended timeline notice',
    category: 'active',
    meaning: 'The office stated that resolution needs extra time (inspection, policy approval, or inter-agency coordination).',
    nextStep: 'Verify whether a specific reason and next expected date were given. Calendar a check-in for that date.',
    escalateNow: false,
  },
  {
    id: 'overdue_no_reply',
    label: 'Overdue — SLA window crossed with no reply',
    category: 'escalation',
    meaning: 'Elapsed time passed the published administrative norm or statutory RTPS timeline without final disposal.',
    nextStep: 'Cross-check public holidays first, then submit a reminder or file a First Appeal with the nodal/appellate authority.',
    escalateNow: true,
  },
  {
    id: 'closed_disposed',
    label: 'Closed / Disposed (Action Taken Report issued)',
    category: 'closure',
    meaning: 'The department marked the grievance finished. This does not automatically mean the underlying problem is actually solved.',
    nextStep: 'Read the ATR line by line. If unresolved or inaccurate, submit Poor feedback / file an appeal before the appeal deadline expires.',
    escalateNow: true,
  },
  {
    id: 'closed_does_not_pertain',
    label: 'Closed — "Does not pertain" / Wrong office',
    category: 'escalation',
    meaning: 'The office rejected the grievance as outside its mandate without transferring it.',
    nextStep: 'On CPGRAMS (per 23 Aug 2024 OM), bare closure without routing is discouraged. Save the screenshot and file an appeal citing the proper office.',
    escalateNow: true,
  },
  {
    id: 'feedback_poor_appeal_eligible',
    label: 'Rated "Poor" / Appeal option unlocked',
    category: 'appeal',
    meaning: 'Your dissatisfaction opened the online appeal button (such as on CPGRAMS, within 30 days of closure).',
    nextStep: 'File a concise point-wise appeal explaining what remained unresolved and attach proof. Do not miss the 30-day filing window.',
    escalateNow: true,
  },
  {
    id: 'appeal_pending',
    label: 'Appeal pending before Appellate Authority',
    category: 'appeal',
    meaning: 'A senior officer or statutory commission is reviewing the original file and ATR.',
    nextStep: 'Keep all notices and hearing slips. Track the appeal disposal window (e.g., 30 days on CPGRAMS; state rules vary).',
    escalateNow: false,
  },
  {
    id: 'conflicting_portal_status',
    label: 'Conflicting portal / SMS / officer status',
    category: 'risk',
    meaning: 'For example, SMS says "Closed" while the portal shows "Pending", or two linked portals display different dates.',
    nextStep: 'Capture dated screenshots (redacting unneeded personal data) and rely on the written official ATR / inward order when verifying deadlines.',
    escalateNow: true,
  },
]);

export function filterStatusExplanations(query = '') {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return STATUS_EXPLANATIONS;
  return STATUS_EXPLANATIONS.filter((item) =>
    `${item.label} ${item.category} ${item.meaning} ${item.nextStep}`.toLowerCase().includes(needle)
  );
}

/**
 * Generates an honest, tailored document preparation checklist based on
 * jurisdiction, category, stage, and whether an acknowledgement slip is available.
 */
export function buildDocumentChecklist(input) {
  const items = [
    {
      id: 'doc-authority-notice',
      group: 'Jurisdiction & Rule Check',
      label: 'Official portal URL, issuing authority name, and rule/OM version saved',
      detail: 'Confirm the active `.gov.in` / `.nic.in` page and verify you are using the right tier (central, state, district, or local body).',
      required: true,
    },
    {
      id: 'doc-factual-chronology',
      group: 'Jurisdiction & Rule Check',
      label: 'One-page factual chronology (dates, office visited, plain facts)',
      detail: 'Avoid emotional language or speculation. Focus on verifiable dates, actions, and what remedy is requested.',
      required: true,
    },
    {
      id: 'doc-privacy-review',
      group: 'Privacy & Safety Review',
      label: 'Sensitive personal data minimized / redacted before sharing',
      detail: 'Never share passwords, OTPs, CVVs, or full bank credentials. Mask Aadhaar/third-party details unless specifically mandated by the official form.',
      required: true,
    },
  ];

  if (input.currentStage !== 'not_filed') {
    items.push(
      input.hasAcknowledgement
        ? {
            id: 'doc-acknowledgement',
            group: 'Proof of Filing & Timeline',
            label: 'Dated filing acknowledgement / registration ID / inward stamp',
            detail: 'Essential to show when the SLA clock began on an appeal or reminder.',
            required: true,
          }
        : {
            id: 'doc-lost-ack-fallback',
            group: 'Proof of Filing & Timeline',
            label: 'Lost acknowledgement fallback record (date, channel, SMS/email log)',
            detail: 'If no slip is available, note the approximate filing date, portal/counter name, and SMS header; request a duplicate copy from the inward desk.',
            required: true,
          }
    );
  }

  if (
    input.currentStage === 'interim_received' ||
    input.currentStage === 'closed_disputed' ||
    input.currentStage === 'appeal_pending'
  ) {
    items.push({
      id: 'doc-atr-closure',
      group: 'Disposal & Appeal Record',
      label: 'Copy of interim reply, transfer memo, or final ATR / rejection order',
      detail: 'Quote the exact paragraph that failed to address your issue when filing an appeal.',
      required: true,
    });
  }

  if (
    input.currentStage === 'closed_disputed' ||
    input.currentStage === 'appeal_pending' ||
    input.currentStage === 'overdue_no_reply'
  ) {
    items.push({
      id: 'doc-appeal-rebuttal',
      group: 'Disposal & Appeal Record',
      label: 'Point-wise appeal note explaining unresolved facts or missed SLA',
      detail: 'Tie each point to a dated document and note the appeal deadline date from the closure notice.',
      required: true,
    });
  }

  if (input.grievanceCategory === 'rtps_notified_service') {
    items.push({
      id: 'doc-rtps-notification',
      group: 'Category-Specific Records',
      label: 'Notified RTPS/RTS service deadline from receipt or citizen charter',
      detail: 'Separate legally notified statutory days from informal portal targets.',
      required: true,
    });
  }

  if (input.grievanceCategory === 'rti_information') {
    items.push({
      id: 'doc-rti-fee-proof',
      group: 'Category-Specific Records',
      label: 'RTI application copy, fee receipt (or BPL exemption proof), and postal/online timestamp',
      detail: 'Needed for First Appeal (30 days) or Second Appeal (90 days to CIC/SIC).',
      required: true,
    });
  }

  if (input.grievanceCategory === 'banking_financial') {
    items.push({
      id: 'doc-bank-prior-complaint',
      group: 'Category-Specific Records',
      label: 'Written complaint to bank/NBFC/PSP plus 30-day wait or rejection reply (redacted)',
      detail: 'Mask full account numbers, card digits, and UPI PINs when keeping notes outside the bank/RBI CMS portal.',
      required: true,
    });
  }

  if (input.grievanceCategory === 'consumer_deficiency') {
    items.push({
      id: 'doc-consumer-invoice',
      group: 'Category-Specific Records',
      label: 'Redacted invoice, order/warranty proof, and prior vendor correspondence',
      detail: 'Keep limitation dates in mind; NCH facilitation does not replace formal Consumer Commission filings.',
      required: true,
    });
  }

  if (input.grievanceCategory === 'vigilance_corruption') {
    items.push({
      id: 'doc-vigilance-evidence',
      group: 'Category-Specific Records',
      label: 'Specific, verifiable factual incident note (no rumors or hearsay)',
      detail: 'Include dates, office/designation, and objective evidence. Keep personal safety in mind before posting anything publicly.',
      required: true,
    });
  }

  if (input.portalShowsConflictingInfo) {
    items.push({
      id: 'doc-conflict-screenshots',
      group: 'Transparency & Conflict Log',
      label: 'Dated screenshots of conflicting status or SLA text across pages/SMS',
      detail: 'Helps appellate officers verify misleading closures or outdated portal deadlines.',
      required: false,
    });
  }

  return items;
}

/**
 * Calculates illustrative SLA and appeal windows based on calendar days + optional holiday buffer.
 * Transparently flags working-day clocks, invalid dates, missing rules, and non-binding disclaimers.
 */
export function calculateTimelineWindows(rawInput = {}, source = null) {
  const validation = validateTimelineInput(rawInput);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      summary: 'Fix the highlighted date or holiday fields to calculate illustrative windows.',
      isBindingLegalDate: false,
    };
  }

  const { filingDate, closureDate, referenceDate, holidayBufferDays } = validation.input;
  const refDate = parseIsoDate(referenceDate);
  const filed = filingDate ? parseIsoDate(filingDate) : null;
  const closed = closureDate ? parseIsoDate(closureDate) : null;

  const dayCountBasis = source?.dayCountBasis || DAY_COUNT_BASIS.UNSPECIFIED;
  const baseSlaDays = typeof source?.slaDays === 'number' && source.slaDays > 0 ? source.slaDays : null;
  const baseAppealDays =
    typeof source?.appealFilingDays === 'number' && source.appealFilingDays > 0
      ? source.appealFilingDays
      : null;

  const warnings = [];
  if (dayCountBasis === DAY_COUNT_BASIS.WORKING_DAYS && baseSlaDays) {
    warnings.push(
      'Working-day rule notice: this framework counts working days (excluding weekends/notified public holidays). The calendar-day estimate below can be earlier than the official due date — verify the exact date on your receipt or add a holiday buffer.'
    );
  }
  if (!baseSlaDays) {
    warnings.push(
      'No uniform statutory SLA day count is pinned for this jurisdiction/source. Confirm the exact deadline on your receipt or official portal.'
    );
  }
  if (!baseAppealDays) {
    warnings.push(
      'No uniform appeal-filing window is pinned for this source. Verify the exact deadline on the rejection/closure notice.'
    );
  }
  if (source?.verificationStatus === 'conflicting') {
    warnings.push(
      `Conflicting rule notice: ${source.conflictOrGapNote || 'Verify active rule version before relying on this window.'}`
    );
  }
  if (holidayBufferDays > 0) {
    warnings.push(
      `Added ${holidayBufferDays} calendar day(s) as a user-entered public holiday buffer. Official working-day rules vary by state.`
    );
  }

  let slaWindow = null;
  if (filed && baseSlaDays) {
    const adjustedDays = baseSlaDays + holidayBufferDays;
    const dueDate = addDaysUtc(filed, adjustedDays);
    const elapsedDays = diffDaysUtc(refDate, filed);
    const remainingDays = diffDaysUtc(dueDate, refDate);
    let status = 'within_window';
    if (elapsedDays < 0) {
      status = 'future_filing_date';
      warnings.push('Filing date is after the check date — confirm the date entered.');
    } else if (closed) {
      status = 'closed_before_check';
    } else if (remainingDays < 0) {
      status = 'overdue';
    } else if (remainingDays <= 5) {
      status = 'approaching';
    }

    slaWindow = {
      baseDays: baseSlaDays,
      adjustedDays,
      dueDate: formatIsoDate(dueDate),
      elapsedDays,
      remainingDays,
      status,
      dayCountBasis,
      deadlineTier: source?.deadlineTier || DEADLINE_TIERS.DEPARTMENT_TARGET,
    };
  } else if (filed) {
    const elapsedDays = diffDaysUtc(refDate, filed);
    slaWindow = {
      baseDays: null,
      adjustedDays: null,
      dueDate: null,
      elapsedDays,
      remainingDays: null,
      status: elapsedDays < 0 ? 'future_filing_date' : 'rule_unavailable',
      dayCountBasis,
      deadlineTier: source?.deadlineTier || DEADLINE_TIERS.DEPARTMENT_TARGET,
    };
  }

  let appealWindow = null;
  if (closed && baseAppealDays) {
    const adjustedAppealDays = baseAppealDays + holidayBufferDays;
    const deadlineDate = addDaysUtc(closed, adjustedAppealDays);
    const elapsedSinceClosure = diffDaysUtc(refDate, closed);
    const remainingDays = diffDaysUtc(deadlineDate, refDate);
    let status = 'open';
    if (elapsedSinceClosure < 0) {
      status = 'future_closure_date';
      warnings.push('Closure/rejection date is after the check date — confirm the date entered.');
    } else if (remainingDays < 0) {
      status = 'expired';
    } else if (remainingDays <= 5) {
      status = 'approaching';
    }

    appealWindow = {
      baseDays: baseAppealDays,
      adjustedDays: adjustedAppealDays,
      deadlineDate: formatIsoDate(deadlineDate),
      elapsedSinceClosure,
      remainingDays,
      status,
    };
  } else if (closed) {
    const elapsedSinceClosure = diffDaysUtc(refDate, closed);
    appealWindow = {
      baseDays: null,
      adjustedDays: null,
      deadlineDate: null,
      elapsedSinceClosure,
      remainingDays: null,
      status: elapsedSinceClosure < 0 ? 'future_closure_date' : 'rule_unavailable',
    };
  }

  return {
    ok: true,
    errors: {},
    isBindingLegalDate: false,
    dayCountBasis,
    sourceId: source?.id || null,
    referenceDate,
    slaWindow,
    appealWindow,
    warnings,
    disclaimer:
      'Illustrative estimate only (calendar days + optional user holiday buffer). Always verify exact limitation or statutory dates on the official order and portal.',
  };
}

/**
 * Resolves the full jurisdiction-aware workflow state from validated user input.
 */
export function resolveGrievanceWorkflow(rawInput = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateGuideInput(rawInput);
  const input = validation.input;
  const stateName = getStateName(input.stateCode);

  const centralCpgrams = attachFreshness(getSourceById('central-cpgrams-2024'), referenceDate);
  const centralLegacy = attachFreshness(getSourceById('central-cpgrams-legacy-30d'), referenceDate);
  const centralDarpg = attachFreshness(getSourceById('central-darpg-policy'), referenceDate);
  const stateSource = attachFreshness(getStateSource(input.stateCode), referenceDate);
  const districtSource = attachFreshness(getSourceById('district-live-notice-gap'), referenceDate);
  const localSource = attachFreshness(getLocalSource(input.areaType), referenceDate);
  const indiaGov = attachFreshness(getSourceById('central-india-gov'), referenceDate);
  const nalsa = attachFreshness(getSourceById('central-nalsa'), referenceDate);

  let specializedSource = null;
  if (input.grievanceCategory === 'rti_information') {
    specializedSource = attachFreshness(getSourceById('central-rti-online'), referenceDate);
  } else if (input.grievanceCategory === 'banking_financial') {
    specializedSource = attachFreshness(getSourceById('central-rbi-cms'), referenceDate);
  } else if (input.grievanceCategory === 'consumer_deficiency') {
    specializedSource = attachFreshness(getSourceById('central-consumer-nch'), referenceDate);
  } else if (input.grievanceCategory === 'vigilance_corruption') {
    specializedSource = attachFreshness(getSourceById('central-cvc'), referenceDate);
  }

  let primarySource = centralCpgrams;
  if (specializedSource) {
    primarySource = specializedSource;
  } else if (input.authorityTier === 'state') {
    primarySource = stateSource;
  } else if (input.authorityTier === 'district') {
    primarySource = districtSource;
  } else if (input.authorityTier === 'local') {
    primarySource = localSource;
  }

  const authorityMatrix = [
    {
      tier: 'central',
      levelLabel: 'Central / Union Tier',
      isSelected: input.authorityTier === 'central',
      source: specializedSource || centralCpgrams,
      escalationNote: specializedSource
        ? `Specialized statutory/sector channel recommended for "${input.grievanceCategory.replaceAll('_', ' ')}". Do not substitute generic CPGRAMS for mandatory sector routes.`
        : 'DARPG CPGRAMS handles Union Ministries/Departments (21-day norm per 23 Aug 2024 OM; 30d appeal window after rating closure "Poor").',
    },
    {
      tier: 'state',
      levelLabel: `State / UT Tier (${stateName})`,
      isSelected: input.authorityTier === 'state',
      source: stateSource,
      escalationNote:
        input.stateCode === 'OTHER'
          ? 'This state/UT is not individually mapped yet. Confirm the official `.gov.in` grievance and RTPS portal via india.gov.in.'
          : 'Verify whether your grievance is a notified statutory RTPS/RTS service or a general administrative portal ticket.',
    },
    {
      tier: 'district',
      levelLabel: 'District Tier (Collectorate / Appellate Authority)',
      isSelected: input.authorityTier === 'district',
      source: districtSource,
      escalationNote:
        'First/Second Appellate officers, weekly Jan Sunwai / Grievance Day schedules, and nodal contacts are published at district `.nic.in` sites and are not centrally indexed here.',
    },
    {
      tier: 'local',
      levelLabel: 'Local-Body / Field Tier',
      isSelected: input.authorityTier === 'local',
      source: localSource,
      escalationNote:
        input.areaType === 'cantonment_ut'
          ? 'Cantonment Boards and UT areas may fall under Ministry of Defence or MHA rather than regular state municipal portals.'
          : 'Local desks verify facts and handle frontline execution, not statutory appeals against their own orders.',
    },
  ];

  const alerts = [];

  if (input.isUrgentOrSafetyRisk) {
    alerts.push({
      id: 'alert-emergency',
      severity: 'critical',
      title: 'Immediate safety or emergency risk detected',
      body: 'Do not wait on administrative grievance timelines (days or weeks). For immediate danger to life, safety, medical crisis, fire, or crime in India, contact official emergency services (112) or local police/hospital directly. Civic Help Setu is not an emergency dispatch system.',
    });
  }

  if (input.grievanceCategory === 'banking_financial' && !input.priorEntityComplaintDone) {
    alerts.push({
      id: 'alert-rbi-prerequisite',
      severity: 'warning',
      title: 'Bank / NBFC prerequisite before RBI Ombudsman',
      body: 'Under RB-IOS, generally lodge a written complaint with the regulated bank, NBFC, or payment operator first and wait 30 days (or until an earlier rejection/unsatisfactory reply) before escalating to RBI CMS.',
    });
  }

  if (input.grievanceCategory === 'rti_information') {
    alerts.push({
      id: 'alert-rti-separation',
      severity: 'info',
      title: 'Separate statutory track: RTI Act, 2005',
      body: 'RTI requests seek existing public records and carry statutory First (30d) and Second (90d) Appeal timelines. Use the state RTI channel if the office belongs to a state government.',
    });
  }

  if (input.grievanceCategory === 'consumer_deficiency') {
    alerts.push({
      id: 'alert-consumer-limitation',
      severity: 'warning',
      title: 'NCH facilitation does not pause court limitation',
      body: 'Registering on National Consumer Helpline (1915) facilitates pre-litigation resolution; formal adjudication requires the competent Consumer Commission within statutory limitation.',
    });
  }

  if (input.grievanceCategory === 'vigilance_corruption') {
    alerts.push({
      id: 'alert-vigilance-safety',
      severity: 'warning',
      title: 'Corruption / vigilance complaints require separate channel',
      body: 'CVC covers central organizations; state officials typically fall under the State Lokayukta or Vigilance Bureau. Never post identifying allegation details publicly.',
    });
  }

  if (input.stateCode === 'DL') {
    alerts.push({
      id: 'alert-delhi-split',
      severity: 'warning',
      title: 'Delhi NCT multi-agency jurisdiction split',
      body: 'Check which agency owns the issue: GNCTD departments use PGMS, while DDA and Delhi Police generally fall under Central ministries (MoHUA / MHA / CPGRAMS).',
    });
  }

  if (input.areaType === 'cantonment_ut') {
    alerts.push({
      id: 'alert-cantonment-split',
      severity: 'warning',
      title: 'Cantonment / UT jurisdiction boundary',
      body: 'State RTPS/municipal portals frequently exclude Cantonment Boards and certain UT offices. Confirm whether MoD/MHA or a UT-specific portal applies.',
    });
  }

  if (input.portalShowsConflictingInfo || primarySource?.verificationStatus === 'conflicting') {
    alerts.push({
      id: 'alert-conflicting-info',
      severity: 'warning',
      title: 'Conflicting or transitioning official guidance',
      body:
        primarySource?.conflictOrGapNote ||
        'You indicated conflicting portal or notice information. Capture dated redacted screenshots and verify directly against the latest signed official order or OM.',
    });
  }

  if (primarySource?.verificationStatus === 'unavailable' || primarySource?.freshness?.level === 'outdated') {
    alerts.push({
      id: 'alert-unavailable-or-outdated',
      severity: 'warning',
      title: 'Gap or outdated information warning',
      body: primarySource.conflictOrGapNote || primarySource.freshness.detail,
    });
  }

  if (!input.hasAcknowledgement && input.currentStage !== 'not_filed') {
    alerts.push({
      id: 'alert-missing-ack',
      severity: 'info',
      title: 'Missing acknowledgement slip',
      body: 'Without a dated registration ID or inward stamp, proving when an SLA clock started is harder. Follow the lost-acknowledgement fallback steps in the checklist.',
    });
  }

  const checklist = buildDocumentChecklist(input);
  const decision = getEscalationDecision(input, primarySource);
  const referenceSources = [
    primarySource,
    ...(primarySource?.id !== centralCpgrams?.id ? [centralCpgrams] : []),
    ...(primarySource?.id !== stateSource?.id ? [stateSource] : []),
    centralDarpg,
    centralLegacy,
    nalsa,
    indiaGov,
  ].filter(Boolean);

  return {
    valid: validation.valid,
    errors: validation.errors,
    input,
    referenceDate,
    primarySource,
    decision,
    authorityMatrix,
    alerts,
    stages: PROCESS_STAGES,
    checklist,
    referenceSources,
    safeEscalationLadder: [
      '1. Ward / Block / Frontline Nodal Desk (obtain dated acknowledgement or inward stamp).',
      '2. Designated Grievance Officer / Department Portal (track against administrative OM or notified RTPS SLA).',
      '3. First Appellate Authority / District Collectorate (file concise rebuttal within the notice appeal window).',
      '4. Second Appellate Authority / State RTS Commission / Statutory Ombudsman (RBI CMS, CIC/SIC, Consumer Commission, CVC/Lokayukta as applicable).',
      '5. Free Legal Aid (NALSA 15100) or independent qualified legal counsel before judicial remedies.',
    ],
    scopeNotice:
      'Information and navigation aid only. Civic Help Setu does not file complaints, approve services, access government databases, or guarantee outcomes.',
  };
}

/**
 * Filters the official source catalog with attached freshness indicators.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  { query = '', tier = 'all', status = 'all', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const needle = String(query || '').trim().toLowerCase();
  return sources
    .map((s) => attachFreshness(s, referenceDate))
    .filter((source) => {
      if (tier !== 'all' && source.tier !== tier) return false;
      if (status !== 'all') {
        const matchesVerification = source.verificationStatus === status;
        const matchesFreshness = source.freshness.level === status;
        if (!matchesVerification && !matchesFreshness) return false;
      }
      if (!needle) return true;
      const haystack = [
        source.id,
        source.authorityName,
        source.issuingAuthority,
        source.geography,
        source.title,
        source.ruleOrNoticeVersion,
        source.conflictOrGapNote || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
}

/**
 * Generates a private, redacted plain-text preparation packet.
 * Marked `isPublicView: false` and `officialSubmission: false`.
 */
export function buildPrivatePreparationPacket({
  workflow,
  checkedDocIds = [],
  timelineResult = null,
  referenceHint = '',
  caseNote = '',
}) {
  const checkedSet = new Set(checkedDocIds);
  const redactedRef = inspectAndRedactText(referenceHint, { max: 120, multiline: false });
  const redactedNote = inspectAndRedactText(caseNote, { max: 1200, multiline: true });
  const combinedWarnings = [...new Set([...redactedRef.warnings, ...redactedNote.warnings])];
  const primary = workflow?.primarySource;

  const lines = [
    'TIME-BOUND PUBLIC GRIEVANCE ESCALATION & APPEAL PREPARATION PACKET',
    'Civic Help Setu — Issue #6909 | LOCAL PREPARATION NOTE ONLY (NOT AN OFFICIAL SUBMISSION)',
    '',
    'SCOPE NOTICE',
    workflow?.scopeNotice || 'Information and navigation aid only; not a government service or legal determination.',
    '',
    'SELECTED ROUTING',
    `- Authority tier: ${workflow?.input?.authorityTier || 'Unknown'}`,
    `- State / UT code: ${workflow?.input?.stateCode || 'OTHER'}`,
    `- Area type: ${workflow?.input?.areaType || 'Unknown'}`,
    `- Issue category: ${workflow?.input?.grievanceCategory || 'Unknown'}`,
    `- Current stage: ${workflow?.input?.currentStage || 'Unknown'}`,
    `- Decision checkpoint: ${workflow?.decision?.headline || 'Review official portal'}`,
    `- Reference hint (redacted): ${redactedRef.text || 'Not provided'}`,
    `- Non-sensitive note (redacted): ${redactedNote.text || 'Not provided'}`,
    '',
    'PRIMARY OFFICIAL REFERENCE',
    `- Authority: ${primary?.authorityName || 'Unmapped'}`,
    `- Issuing body: ${primary?.issuingAuthority || 'Verify locally'}`,
    `- Official URL: ${primary?.safeSourceUrl || 'Unavailable in catalog — verify via https://www.india.gov.in/'}`,
    `- Rule / notice version: ${primary?.ruleOrNoticeVersion || 'Verify locally'}`,
    `- Day count basis: ${primary?.dayCountBasis || 'unspecified'}`,
    `- Last verified: ${primary?.lastVerifiedDate || 'Unconfirmed'}`,
    `- Verification status: ${primary?.verificationStatus || 'unavailable'}`,
    '',
  ];

  if (timelineResult?.ok) {
    lines.push('ILLUSTRATIVE TIMELINE ESTIMATE (NOT A BINDING LEGAL DATE)');
    if (timelineResult.slaWindow) {
      lines.push(
        `- SLA status: ${timelineResult.slaWindow.status} | Elapsed: ${timelineResult.slaWindow.elapsedDays}d | Target due date: ${timelineResult.slaWindow.dueDate || 'Unavailable'}`
      );
    }
    if (timelineResult.appealWindow) {
      lines.push(
        `- Appeal window status: ${timelineResult.appealWindow.status} | Deadline estimate: ${timelineResult.appealWindow.deadlineDate || 'Unavailable'}`
      );
    }
    lines.push('');
  }

  lines.push('DOCUMENT CHECKLIST');
  for (const item of workflow?.checklist || []) {
    lines.push(`${checkedSet.has(item.id) ? '[x]' : '[ ]'} ${item.label}`);
  }

  lines.push(
    '',
    'SAFE ESCALATION LADDER',
    ...(workflow?.safeEscalationLadder || []).map((step) => `- ${step}`),
    '',
    'PRIVACY SAFEGUARD',
    'This packet is private (`isPublicView: false`), generated strictly inside your browser, and never transmitted to Civic Help Setu servers.'
  );

  return buildPrivatePacket('preparation_packet', {
    text: lines.join('\n'),
    hadRedactions: redactedRef.hadRedactions || redactedNote.hadRedactions,
    warnings: combinedWarnings,
  });
}

/**
 * Generates a redacted local issue draft aligned with `.github/ISSUE_TEMPLATE/incorrect_information.md`.
 * Rejects non-HTTPS or non-allowlisted official URLs.
 */
export function buildCorrectionReportDraft(rawDraft = {}) {
  const validation = validateCorrectionDraft(rawDraft);
  const errors = { ...validation.errors };

  let safeProposedUrl = '';
  if (validation.input.proposedUrl) {
    const urlCheck = validateOfficialUrl(validation.input.proposedUrl, { allowEmpty: false });
    if (!urlCheck.valid) {
      errors.proposedUrl = urlCheck.reason;
    } else {
      safeProposedUrl = urlCheck.url;
    }
  }

  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      errors,
      draft: null,
    };
  }

  const redactedDesc = inspectAndRedactText(validation.input.description, { max: 1200, multiline: true });
  const source = getSourceById(validation.input.sourceId);

  const markdown = [
    '**Service Name**',
    `Time-Bound Public Grievance Escalation & Appeal Tracker (#6909) — Source ID: \`${validation.input.sourceId}\``,
    source ? `(${source.authorityName} — ${source.geography})` : '',
    '',
    '**What is wrong?**',
    `- Category: \`${validation.input.category}\``,
    `- Observed date: ${validation.input.observedDate || 'Not provided'}`,
    '',
    '**Describe the incorrect information**',
    redactedDesc.text || 'Not provided',
    '',
    '**Official Source**',
    safeProposedUrl || 'Not provided (please verify on an official `.gov.in` / `.nic.in` portal)',
    '',
    '> Prepared locally with automatic redaction (`isPublicView: false`). Review before submitting publicly — remove any remaining identifying facts.',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  return {
    ok: true,
    errors: {},
    draft: buildPrivatePacket('correction_report_draft', {
      sourceId: validation.input.sourceId,
      category: validation.input.category,
      observedDate: validation.input.observedDate,
      proposedUrl: safeProposedUrl,
      markdown,
      hadRedactions: redactedDesc.hadRedactions,
      warnings: redactedDesc.warnings,
    }),
  };
}
