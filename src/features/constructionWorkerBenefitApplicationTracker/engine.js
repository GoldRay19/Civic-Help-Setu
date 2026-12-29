/**
 * @file engine.js
 * @description Pure, deterministic logic for source freshness, eligibility and
 * contribution checks across 6 benefit workflows, board-specific document
 * matrices, escalation routing, application summaries, and privacy-safe exports
 * (#7273). Never submits applications, guarantees outcomes, or invents fees/SLAs.
 */

import {
  APPLICATION_STAGES,
  BENEFIT_TYPES,
  BOARD_PROFILES,
  DOCUMENT_MATRIX,
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { escapeCsvCell, redactSensitiveText, safeOfficialHttpsUrl } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  daysBetweenIsoDates,
  isValidIsoDate,
  STALE_SOURCE_DAYS,
} from './schema.js';

export function getBoardById(boardId) {
  return BOARD_PROFILES.find((b) => b.id === boardId) || BOARD_PROFILES[BOARD_PROFILES.length - 1];
}

export function getBenefitById(benefitType) {
  return BENEFIT_TYPES.find((b) => b.id === benefitType) || BENEFIT_TYPES[0];
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

/**
 * Evaluates transparency & freshness of an official source record against
 * `referenceDate` without hiding missing, conflicting, expired, or future dates.
 */
export function assessSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      needsReview: true,
      daysSinceVerified: null,
      safeUrl: '',
      warning: 'Source record is missing or unavailable. Do not rely on unverified claims.',
    };
  }

  const safeUrl = safeOfficialHttpsUrl(source.url || '');

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      needsReview: true,
      daysSinceVerified: null,
      safeUrl,
      warning: 'Conflicting guidance flagged. Confirm the latest dated circular with the board office.',
    };
  }
  if (source.dataStatus === 'expired') {
    return {
      status: 'expired',
      needsReview: true,
      daysSinceVerified: null,
      safeUrl,
      warning: 'This circular or waiver has expired or been superseded. Do not assume it still applies.',
    };
  }
  if (source.dataStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      needsReview: true,
      daysSinceVerified: null,
      safeUrl: '',
      warning: 'Official HTTPS link is unavailable or missing. Verify directly with your state Labour Department.',
    };
  }
  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'unverified',
      needsReview: true,
      daysSinceVerified: null,
      safeUrl,
      warning: 'Last-verified date is missing or invalid. Treat details as unverified until checked.',
    };
  }

  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, refDate);

  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'unverified',
      needsReview: true,
      daysSinceVerified: ageDays,
      safeUrl,
      warning: `Source verification date (${source.lastVerifiedDate}) is ahead of the selected review date (${refDate}). Confirm date accuracy.`,
    };
  }

  if (source.dataStatus === 'stale' || (ageDays !== null && ageDays > STALE_SOURCE_DAYS)) {
    return {
      status: 'stale',
      needsReview: true,
      daysSinceVerified: ageDays,
      safeUrl,
      warning: `Last reviewed ${ageDays ?? '>180'} days ago (${source.lastVerifiedDate}). Re-verify current rules, fees, and deadlines on the official portal.`,
    };
  }

  if (source.dataStatus === 'unverified') {
    return {
      status: 'unverified',
      needsReview: true,
      daysSinceVerified: ageDays,
      safeUrl,
      warning: 'State-specific rules are not verified in this build. Confirm directly on the official portal.',
    };
  }

  return {
    status: 'verified',
    needsReview: false,
    daysSinceVerified: ageDays,
    safeUrl,
    warning: '',
  };
}

/**
 * Evaluates board-specific baseline eligibility and contribution continuity.
 * Never guarantees benefit approval or invents unverified state fee amounts.
 */
export function evaluateEligibilityAndContribution(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const board = getBoardById(input.boardId);
  const benefit = getBenefitById(input.benefitType);
  const boardSource = getSourceById(board.sourceId);
  const freshness = assessSourceFreshness(boardSource, referenceDate);
  const actSource = getSourceById('src-bocw-act-1996');

  const age = input.age === '' || input.age === null || input.age === undefined ? null : Number(input.age);
  const workDays =
    input.workDaysLast12Months === '' || input.workDaysLast12Months === null || input.workDaysLast12Months === undefined
      ? null
      : Number(input.workDaysLast12Months);
  const unpaidMonths =
    input.unpaidContributionMonths === '' ||
    input.unpaidContributionMonths === null ||
    input.unpaidContributionMonths === undefined
      ? null
      : Number(input.unpaidContributionMonths);
  const regStatus = input.registrationStatus || 'unknown';

  const findings = [];
  const nextSteps = [];
  const caveats = [
    board.feeStatus,
    'This assessment is informational only and does not guarantee board approval.',
  ];

  if (freshness.needsReview && freshness.warning) {
    caveats.unshift(`Source freshness notice (${board.shortName}): ${freshness.warning}`);
  }

  let outcome;
  let headline;

  // 1. Urgent safety priority for accident claims
  if (benefit.id === 'accident') {
    findings.push({
      code: 'emergency_first',
      label: 'Emergency medical care comes first',
      status: 'urgent',
      detail: 'If this involves an active injury or medical emergency, seek urgent medical care or call emergency services (112) before completing paperwork.',
    });
    if (!input.hasMedicalOrIncidentRecord) {
      findings.push({
        code: 'missing_incident_record',
        label: 'Incident / medical documentation missing',
        status: 'warning',
        detail: 'Preserve hospital admission/discharge papers, disability board certificate (if applicable), and FIR/DD/death certificate (for fatal claims).',
      });
    }
    nextSteps.push('Notify the employer/site and board office once immediate medical care is secured.');
    nextSteps.push(board.accidentRuleNote);
  }

  // 2. Age check (BOCW Act 1996 Sec 12 & Sec 14)
  if (benefit.id === 'registration') {
    if (age === null) {
      findings.push({
        code: 'age_unknown',
        label: 'Age not provided',
        status: 'warning',
        detail: 'Under Section 12(1) of the BOCW Act 1996, applicants must have completed 18 years and not completed 60 years.',
      });
    } else if (age < 18 || age >= 60) {
      findings.push({
        code: 'age_outside_baseline',
        label: `Age ${age} is outside baseline registration range (18–59)`,
        status: 'blocker',
        detail: 'Section 12(1) requires age 18 to 59 for new registration; Section 14(1) sets cessation of membership at age 60. Check with the board for any transition/pension query.',
      });
    } else {
      findings.push({
        code: 'age_ok',
        label: `Age ${age} meets central baseline (18–59)`,
        status: 'ok',
        detail: 'Meets Section 12(1) age criterion of the BOCW Act 1996.',
      });
    }
  } else if (benefit.id === 'pension') {
    if (age === null) {
      findings.push({
        code: 'pension_age_unknown',
        label: 'Age not provided',
        status: 'warning',
        detail: board.pensionRuleNote,
      });
    } else if (age >= 60) {
      findings.push({
        code: 'pension_age_reached',
        label: `Age ${age} meets age-60 milestone`,
        status: 'ok',
        detail: 'Verify minimum continuous active membership years and life-certificate rules in your state board circular.',
      });
    } else {
      findings.push({
        code: 'pension_age_not_reached',
        label: `Age ${age} is below 60`,
        status: 'warning',
        detail: 'Old-age pension generally starts after completing age 60. Keep contributions active to avoid cessation; check state disability-pension rules if applicable.',
      });
    }
  }

  // 3. 90-day construction work check (BOCW Act 1996 Sec 12)
  if (benefit.id === 'registration' || benefit.id === 'renewal') {
    if (workDays === null) {
      findings.push({
        code: 'workdays_unknown',
        label: '90-day work history not entered',
        status: 'warning',
        detail: 'New registration requires at least 90 days of construction work in the preceding 12 months (Sec 12). Confirm whether your state also requires a work certificate for renewal.',
      });
    } else if (workDays < 90) {
      findings.push({
        code: 'workdays_short',
        label: `${workDays} work days is below the 90-day baseline`,
        status: benefit.id === 'registration' ? 'blocker' : 'warning',
        detail: 'Under Section 12(1), fewer than 90 days of building/construction work in the preceding 12 months does not meet the central registration baseline.',
      });
    } else {
      findings.push({
        code: 'workdays_ok',
        label: `${workDays} work days meets the 90-day baseline`,
        status: 'ok',
        detail: 'Ensure your work certificate carries an accepted issuer signature, dates, and seal required by your state board.',
      });
    }
  }

  // 4. Registration & Contribution Check (Sec 16 / Sec 17)
  const needsActiveCard = ['education', 'maternity', 'pension', 'accident'].includes(benefit.id);
  const contributionGapMonths = unpaidMonths !== null ? unpaidMonths : regStatus === 'ceased_over_1yr' ? 12 : null;

  if (contributionGapMonths !== null && contributionGapMonths >= 12) {
    findings.push({
      code: 'sec16_cessation',
      label: `Contribution gap of ${contributionGapMonths} months (Sec 16 cessation risk)`,
      status: 'blocker',
      detail: 'Under Section 16(1), continuous non-payment of contribution for 12 months or more can cause cessation of beneficiary status. Ask about a written condonation request under Section 17 if your state rules allow it.',
    });
    nextSteps.push('File or confirm renewal/condonation with the Registering Officer before assuming a benefit claim will be processed.');
  } else if (regStatus === 'lapsed_under_1yr' || (contributionGapMonths !== null && contributionGapMonths > 0)) {
    findings.push({
      code: 'contribution_lapsed_short',
      label: 'Contribution gap under 12 months',
      status: 'warning',
      detail: 'Membership may be overdue for renewal but below the 12-month Section 16 cessation threshold. Pay pending contribution promptly on the official portal.',
    });
    nextSteps.push(board.renewalWindowNote);
  } else if (regStatus === 'unregistered' && needsActiveCard) {
    findings.push({
      code: 'unregistered_for_benefit',
      label: 'Registration required before claiming this benefit',
      status: 'blocker',
      detail: 'Benefit claims require prior state BOCW registration (holding only an e-Shram card is not sufficient).',
    });
    nextSteps.push('Start with "New Worker Registration" on the official state board portal first.');
  } else if (regStatus === 'active') {
    findings.push({
      code: 'registration_active',
      label: 'Active registration reported',
      status: 'ok',
      detail: 'Keep your latest contribution payment receipt and e-card accessible for verification.',
    });
  } else if (regStatus === 'unknown') {
    findings.push({
      code: 'status_unknown',
      label: 'Registration/contribution status unknown',
      status: 'warning',
      detail: 'Check your live registration and contribution ledger directly on the official state board portal before applying.',
    });
  }

  // 5. Benefit-specific board rule checks
  if (benefit.id === 'education') {
    if (!input.isStudentDependentEnrolled) {
      findings.push({
        code: 'student_enrolment_needed',
        label: 'Student enrolment proof needed',
        status: 'warning',
        detail: 'Education assistance requires a current bonafide enrolment certificate, institution stamp, and academic-year details.',
      });
    }
    nextSteps.push(board.educationRuleNote);
  }
  if (benefit.id === 'maternity') {
    if (input.isMaternityClaimWithinLimit === false) {
      findings.push({
        code: 'maternity_limit_warning',
        label: 'Confirm delivery limit / waiting period',
        status: 'warning',
        detail: 'Many state boards restrict maternity assistance by waiting period or number of deliveries. Verify your exact eligibility on the official circular.',
      });
    }
    nextSteps.push(board.maternityRuleNote);
  }
  if (benefit.id === 'registration') {
    nextSteps.push(board.registrationMode);
  }
  if (benefit.id === 'renewal') {
    nextSteps.push(board.renewalWindowNote);
  }
  if (benefit.id === 'pension') {
    nextSteps.push(board.pensionRuleNote);
  }

  // 6. Determine overall transparent outcome
  const hasUrgent = benefit.id === 'accident';
  const hasBlocker = findings.some((f) => f.status === 'blocker');
  const hasUnknown = findings.some((f) =>
    ['age_unknown', 'pension_age_unknown', 'workdays_unknown', 'status_unknown'].includes(f.code)
  );

  if (hasUrgent && hasBlocker) {
    outcome = 'urgent_action';
    headline = 'Prioritise medical care, then verify lapsed/missing registration with the board.';
  } else if (hasUrgent) {
    outcome = 'urgent_action';
    headline = 'Prioritise emergency care first, then prepare accident-claim documentation.';
  } else if (hasBlocker) {
    outcome = 'action_needed_gap';
    headline = 'Potential eligibility or contribution gap flagged — verify with the board before applying.';
  } else if (hasUnknown) {
    outcome = 'missing_info';
    headline = 'Some inputs are missing — fill them or verify your record directly on the official portal.';
  } else {
    outcome = 'likely_baseline_met';
    headline = 'Baseline checks look aligned — confirm state-specific fees, waiting periods, and deadlines on the official portal.';
  }

  return {
    board,
    benefit,
    boardSource,
    actSource,
    freshness,
    outcome,
    headline,
    findings,
    nextSteps: [...new Set(nextSteps)],
    caveats,
    jurisdictionLabel: board.stateName,
    lastVerifiedDate: board.lastVerifiedDate || 'Not verified',
    reviewReferenceDate: referenceDate,
  };
}

/**
 * Returns document checklist filtered for the selected benefit workflow,
 * enriched with official source provenance and board-specific confirmation hints.
 */
export function getDocumentChecklistForWorkflow({ boardId, benefitType }) {
  const board = getBoardById(boardId);
  const benefit = getBenefitById(benefitType);
  return DOCUMENT_MATRIX.filter((doc) => doc.benefitTypes.includes(benefit.id)).map((doc) => {
    const src = getSourceById(doc.sourceId);
    return {
      ...doc,
      sourceAuthority: src?.authority || 'Check official board portal',
      sourceUrl: safeOfficialHttpsUrl(src?.url || ''),
      sourceLastVerified: src?.lastVerifiedDate || 'Not verified',
      boardConfirmationHint: `Confirm accepted formats for ${board.shortName} on the official portal.`,
    };
  });
}

/**
 * Resolves tailored appeal and escalation guidance without inventing statutory
 * filing fees or limitation periods.
 */
export function resolveEscalationPath({
  boardId,
  hasRejectionOrder = false,
  contributionGapMonths = null,
}) {
  const board = getBoardById(boardId);
  return ESCALATION_LADDER.map((step) => {
    const src = getSourceById(step.sourceId);
    let highlighted = false;
    let priorityNote = '';

    if (hasRejectionOrder && step.id === 'appellate_authority') {
      highlighted = true;
      priorityNote = `Recommended next check: use the written order details to confirm ${board.appealAuthority}`;
    } else if (!hasRejectionOrder && step.id === 'board_office') {
      highlighted = true;
      priorityNote = `Start here first: ${board.localOfficeHint}`;
    } else if (contributionGapMonths !== null && contributionGapMonths >= 12 && step.id === 'appellate_authority') {
      highlighted = true;
      priorityNote = 'If membership was ceased under Section 16, check whether a Section 17 condonation request or statutory appeal applies.';
    }

    return {
      ...step,
      highlighted,
      priorityNote,
      boardSpecificNote: step.id === 'appellate_authority' ? board.appealAuthority : step.id === 'board_office' ? board.localOfficeHint : '',
      sourceTitle: src?.title || 'Official reference',
      sourceUrl: safeOfficialHttpsUrl(src?.url || ''),
      sourceLastVerified: src?.lastVerifiedDate || 'Not verified',
    };
  });
}

/**
 * Summarizes locally tracked applications for dashboard counters.
 */
export function computeApplicationSummary(applications = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const byStage = {};
  for (const st of APPLICATION_STAGES) {
    byStage[st.id] = 0;
  }
  let staleChecks = 0;
  let queriesRaised = 0;
  let rejectedOrStalled = 0;

  for (const app of applications) {
    if (byStage[app.stage] !== undefined) byStage[app.stage] += 1;
    if (app.stage === 'query_raised') queriesRaised += 1;
    if (app.stage === 'rejected_or_stalled') rejectedOrStalled += 1;
    if (app.lastCheckedDate && isValidIsoDate(app.lastCheckedDate)) {
      const days = daysBetweenIsoDates(app.lastCheckedDate, referenceDate);
      if (days !== null && days > 30 && app.stage !== 'approved_disbursal') {
        staleChecks += 1;
      }
    }
  }

  return {
    total: applications.length,
    byStage,
    queriesRaised,
    rejectedOrStalled,
    staleChecks,
  };
}

/**
 * Builds a privacy-safe plain-text summary suitable for copying/printing.
 */
export function buildPrivacySafeSummaryText(evaluation, docs = []) {
  const lines = [
    'Civic Help Setu — BOCW Benefit Application Guide (Informational Only)',
    `Board / Jurisdiction: ${evaluation.board.boardName} (${evaluation.jurisdictionLabel})`,
    `Workflow: ${evaluation.benefit.label}`,
    `Last Verified: ${evaluation.lastVerifiedDate}`,
    `Outcome Guidance: ${evaluation.headline}`,
    '',
    'Key Findings:',
    ...evaluation.findings.map((f) => `- [${f.status.toUpperCase()}] ${f.label}: ${f.detail}`),
    '',
    'Checklist Documents:',
    ...docs.map((d) => `- ${d.name} (${d.requirement})`),
    '',
    'Reminder: Not a government service. Do not share Aadhaar, bank details, OTP, or registration IDs publicly.',
    `Official Portal: ${evaluation.freshness.safeUrl || 'Verify via labour.gov.in'}`,
  ];
  return redactSensitiveText(lines.join('\n'), { maxLength: 4000, multiline: true });
}

export function exportApplicationsAsJson(applications = []) {
  const safeRows = applications.map((app) => ({
    id: app.id,
    label: redactSensitiveText(app.label, { maxLength: 80, multiline: false }),
    boardId: app.boardId,
    benefitType: app.benefitType,
    stage: app.stage,
    submittedDate: app.submittedDate || null,
    lastCheckedDate: app.lastCheckedDate || null,
    notes: redactSensitiveText(app.notes || '', { maxLength: 400, multiline: true }),
  }));
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      disclaimer: 'Device-only informational tracker export. Sensitive identifiers redacted.',
      applications: safeRows,
    },
    null,
    2
  );
}

export function exportApplicationsAsCsv(applications = []) {
  const header = ['Label', 'Board', 'BenefitType', 'Stage', 'SubmittedDate', 'LastCheckedDate', 'Notes'];
  const rows = applications.map((app) => [
    redactSensitiveText(app.label, { maxLength: 80, multiline: false }),
    getBoardById(app.boardId).shortName,
    getBenefitById(app.benefitType).label,
    app.stage,
    app.submittedDate || '',
    app.lastCheckedDate || '',
    redactSensitiveText(app.notes || '', { maxLength: 400, multiline: false }),
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildSourceCorrectionDraft({ boardId, issueType, summary, officialUrl }) {
  const board = getBoardById(boardId);
  const safeSummary = redactSensitiveText(summary, { maxLength: 500, multiline: true });
  const safeLink = safeOfficialHttpsUrl(officialUrl || '') || 'Not provided';
  return [
    '### BOCW Tracker Data Gap / Correction Report (Issue #7273)',
    `- **Board / Jurisdiction:** ${board.boardName} (${board.stateName})`,
    `- **Category:** ${issueType}`,
    `- **Official Reference URL:** ${safeLink}`,
    '- **Details (redacted):**',
    safeSummary,
    '',
    '_No personal identifiers included. Verify against official gazette/circular before updating catalog.js._',
  ].join('\n');
}
