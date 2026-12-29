/**
 * Pure, deterministic rules engine for the Integrated State Scholarship Lifecycle
 * and Disbursement Reconciliation Navigator (#7270).
 *
 * Zero network calls, zero side effects, zero invented fees/caps/deadlines.
 */

import {
  DOCUMENT_CATALOG,
  ESCALATION_LADDER,
  GUIDE_META,
  OFFICIAL_SOURCES,
  SCHEMES_CATALOG,
  STATES_AND_JURISDICTIONS,
} from './catalog.js';
import { escapeCsvCell, redactScholarshipText, safeOfficialHttpsUrl } from './privacy.js';
import {
  isValidIsoDate,
  validateEligibilityInput,
  validateGapReport,
  validateReconciliationInput,
} from './schema.js';

function parseUtcDay(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetweenIso(earlierIso, laterIso = GUIDE_META.referenceDate) {
  const start = parseUtcDay(earlierIso);
  const end = parseUtcDay(laterIso);
  if (start === null || end === null) return null;
  return Math.floor((end - start) / (1000 * 60 * 60 * 24));
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getJurisdictionProfile(stateCode) {
  return (
    STATES_AND_JURISDICTIONS.find((state) => state.code === stateCode) ||
    STATES_AND_JURISDICTIONS.find((state) => state.code === 'OTHER')
  );
}

/**
 * Evaluates source freshness relative to `referenceDate` (defaults to GUIDE_META.referenceDate).
 * Transparently marks unavailable, conflicting, expired, stale (>180d), missing-date, and verified states.
 */
export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source || typeof source !== 'object') {
    return { status: 'unavailable', ageDays: null, label: 'Missing source metadata', isActionable: false };
  }
  if (source.dataStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: null,
      label: 'Unavailable (no live API / link)',
      isActionable: false,
    };
  }
  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      label: 'Conflicting guidance — confirm on official portal',
      isActionable: false,
    };
  }
  if (source.dataStatus === 'expired') {
    return {
      status: 'expired',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      label: source.expiresOn ? `Expired on ${source.expiresOn}` : 'Expired academic-cycle notice',
      isActionable: false,
    };
  }
  if (source.expiresOn && isValidIsoDate(source.expiresOn)) {
    const pastExpiry = daysBetweenIso(source.expiresOn, referenceDate);
    if (pastExpiry !== null && pastExpiry > 0) {
      return {
        status: 'expired',
        ageDays: pastExpiry,
        label: `Expired on ${source.expiresOn}`,
        isActionable: false,
      };
    }
  }
  if (!source.url || !safeOfficialHttpsUrl(source.url)) {
    return {
      status: 'unavailable',
      ageDays: null,
      label: 'Invalid or missing official HTTPS URL',
      isActionable: false,
    };
  }
  if (!isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'unverified',
      ageDays: null,
      label: 'Last-verified date missing',
      isActionable: false,
    };
  }
  const ageDays = daysBetweenIso(source.lastVerifiedDate, referenceDate);
  if (ageDays !== null && ageDays > GUIDE_META.staleThresholdDays) {
    return {
      status: 'stale',
      ageDays,
      label: `Stale (${ageDays} days since last check)`,
      isActionable: false,
    };
  }
  if (source.dataStatus === 'stale') {
    return {
      status: 'stale',
      ageDays,
      label: `Marked stale (${ageDays ?? '?'} days old)`,
      isActionable: false,
    };
  }
  if (source.dataStatus === 'unverified') {
    return {
      status: 'unverified',
      ageDays,
      label: 'Unverified — confirm with state portal',
      isActionable: false,
    };
  }
  return {
    status: 'verified',
    ageDays,
    label: ageDays !== null ? `Verified ${ageDays}d ago (${source.lastVerifiedDate})` : `Verified (${source.lastVerifiedDate})`,
    isActionable: true,
  };
}

/**
 * Filters scholarship schemes by jurisdiction, education level, application type, and keyword.
 */
export function filterSchemes({
  stateCode = 'ALL',
  educationLevel = 'ALL',
  applicationType = 'ALL',
  query = '',
} = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return SCHEMES_CATALOG.filter((scheme) => {
    const matchesState =
      stateCode === 'ALL' ||
      scheme.jurisdictionCodes.includes('ALL') ||
      scheme.jurisdictionCodes.includes(stateCode);
    const matchesLevel =
      educationLevel === 'ALL' || scheme.educationLevels.includes(educationLevel);
    const matchesType =
      applicationType === 'ALL' || scheme.applicationTypes.includes(applicationType);
    const matchesQuery =
      !normalizedQuery ||
      scheme.name.toLowerCase().includes(normalizedQuery) ||
      scheme.portal.toLowerCase().includes(normalizedQuery) ||
      scheme.summary.toLowerCase().includes(normalizedQuery);
    return matchesState && matchesLevel && matchesType && matchesQuery;
  });
}

/**
 * Evaluates eligibility branching without inventing income caps, guaranteeing approval,
 * or hiding stale/missing jurisdiction rules.
 */
export function evaluateEligibility(input, referenceDate = GUIDE_META.referenceDate) {
  const validation = validateEligibilityInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      outcome: 'invalid_input',
    };
  }

  const state = getJurisdictionProfile(input.stateCode);
  const stateSource = getSourceById(state.sourceId);
  const freshness = evaluateSourceFreshness(stateSource, referenceDate);

  const checks = [];
  const nextSteps = [];
  let hasDisqualifier = false;
  let hasNeedsCheck = false;
  let hasMissingOrUnverified = false;

  // 1. Jurisdiction & freshness
  if (freshness.status === 'stale' || freshness.status === 'unverified') {
    hasMissingOrUnverified = true;
    checks.push({
      rule: 'Jurisdiction Rule Freshness',
      status: 'warning',
      detail: `${state.name} source is marked "${freshness.status}" (${freshness.label}). Verify current academic-year rules directly on ${state.portalName}.`,
      sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
      sourceTitle: state.portalName,
    });
  } else {
    checks.push({
      rule: 'Jurisdiction Portal Match',
      status: 'pass',
      detail: `Primary portal identified: ${state.portalName} (${state.name}). Last checked ${state.lastVerifiedDate}.`,
      sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
      sourceTitle: state.portalName,
    });
  }

  // 2. Domicile vs study state branching
  if (input.studyingOutsideDomicile) {
    hasNeedsCheck = true;
    checks.push({
      rule: 'Domicile vs Study State',
      status: 'check',
      detail: 'Studying outside your domicile state usually requires applying on your domicile state portal or NSP (not the host state’s domicile-only portal). Confirm institute AISHE/UDISE registration across states.',
      sourceUrl: safeOfficialHttpsUrl('https://scholarships.gov.in/'),
      sourceTitle: 'National Scholarship Portal (NSP)',
    });
    nextSteps.push('Confirm with your college INO that the institute is registered for inter-state verification on your domicile portal or NSP.');
  }

  // 3. Duplicate scholarship safeguard
  if (input.receivingOtherGovtScholarship) {
    hasDisqualifier = true;
    checks.push({
      rule: 'Single Scholarship Rule',
      status: 'fail',
      detail: 'Most central and state scholarships prohibit holding two concurrent government scholarships for the same academic year (some fee-reimbursement pairings have narrow exceptions — confirm exact GR/guideline).',
      sourceUrl: safeOfficialHttpsUrl('https://scholarships.gov.in/'),
      sourceTitle: 'National Scholarship Portal (NSP)',
    });
    nextSteps.push('Do not submit a duplicate claim without written confirmation from both scheme nodal officers that concurrent awards are permitted.');
  } else {
    checks.push({
      rule: 'Single Scholarship Rule',
      status: 'pass',
      detail: 'No duplicate government scholarship declared for this cycle.',
      sourceUrl: safeOfficialHttpsUrl('https://scholarships.gov.in/'),
      sourceTitle: 'National Scholarship Portal (NSP)',
    });
  }

  // 4. Study mode branching
  if (input.studyMode === 'distance' || input.studyMode === 'online') {
    hasDisqualifier = true;
    checks.push({
      rule: 'Study Mode (Regular vs Distance/Online)',
      status: 'fail',
      detail: 'Most NSP and state post-matric scholarships restrict eligibility to regular, full-time recognised courses. Distance/online programmes generally require checking specific university or UGC/state exceptions.',
      sourceUrl: safeOfficialHttpsUrl('https://www.ugc.gov.in/'),
      sourceTitle: 'UGC Scholarships Reference',
    });
    nextSteps.push('Verify in the specific scheme guideline PDF whether distance/ODL/online mode is explicitly permitted.');
  } else if (input.studyMode === 'unknown') {
    hasMissingOrUnverified = true;
    checks.push({
      rule: 'Study Mode Confirmation',
      status: 'check',
      detail: 'Confirm whether your enrolment is classified as Regular full-time on your bonafide certificate.',
      sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
      sourceTitle: state.portalName,
    });
  } else {
    checks.push({
      rule: 'Study Mode',
      status: 'pass',
      detail: 'Regular full-time mode aligns with standard scholarship tracks (still verify course recognition/AISHE code).',
      sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
      sourceTitle: state.portalName,
    });
  }

  // 5. Recognised institute check
  if (input.instituteRecognised === 'no') {
    hasDisqualifier = true;
    checks.push({
      rule: 'Institution Recognition (AISHE / UDISE)',
      status: 'fail',
      detail: 'Unrecognised institutions or those missing active AISHE/UDISE codes cannot complete online INO verification.',
      sourceUrl: safeOfficialHttpsUrl('https://scholarships.gov.in/'),
      sourceTitle: 'National Scholarship Portal (NSP)',
    });
    nextSteps.push('Ask the institution administration to confirm active AISHE/UDISE code and portal onboarding before applying.');
  } else if (input.instituteRecognised === 'unsure') {
    hasMissingOrUnverified = true;
    checks.push({
      rule: 'Institution Recognition (AISHE / UDISE)',
      status: 'check',
      detail: 'Verify your school/college appears in the official portal institution directory before filling the form.',
      sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
      sourceTitle: state.portalName,
    });
  }

  // 6. Income ceiling — NEVER invent unverified thresholds
  if (input.annualIncomeInr === '' || input.annualIncomeInr === null || input.annualIncomeInr === undefined) {
    hasMissingOrUnverified = true;
    checks.push({
      rule: 'Family Income Ceiling',
      status: 'check',
      detail: 'Income amount not provided. Exact INR income ceilings vary by scheme, category, and academic-year notification — Civic Help Setu does not guess thresholds.',
      sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
      sourceTitle: state.portalName,
    });
  } else {
    hasNeedsCheck = true;
    checks.push({
      rule: 'Family Income Ceiling (Verify Official Cap)',
      status: 'check',
      detail: `Declared family income recorded locally for your planning only. Confirm whether it falls under the current-year income cap published on ${state.portalName} or NSP.`,
      sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
      sourceTitle: state.portalName,
    });
  }

  // 7. Renewal vs Fresh branching
  if (input.applicationType === 'renewal') {
    if (input.prevYearPercent !== '' && input.prevYearPercent !== null && input.prevYearPercent !== undefined) {
      const pct = Number(input.prevYearPercent);
      if (pct < 35) {
        hasNeedsCheck = true;
        checks.push({
          rule: 'Renewal Academic Progression',
          status: 'warning',
          detail: 'Low reported previous-year percentage may trigger renewal ineligibility or ATKT/promotion restrictions depending on scheme rules.',
          sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
          sourceTitle: state.portalName,
        });
      } else {
        checks.push({
          rule: 'Renewal Academic Progression',
          status: 'check',
          detail: 'Verify scheme-specific minimum renewal percentage, attendance requirement, and promotion rules in the current official circular.',
          sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
          sourceTitle: state.portalName,
        });
      }
    } else {
      hasMissingOrUnverified = true;
      checks.push({
        rule: 'Renewal Academic Progression',
        status: 'check',
        detail: 'Keep your latest marksheet/promotion proof ready; check minimum renewal marks and attendance rules for your scheme.',
        sourceUrl: safeOfficialHttpsUrl(state.portalUrl),
        sourceTitle: state.portalName,
      });
    }
    nextSteps.push('Renew using your existing OTR / portal ID rather than creating a fresh duplicate registration.');
  }

  // 8. Aadhaar-NPCI bank seeding readiness
  if (!input.hasAadhaarSeededBank) {
    hasNeedsCheck = true;
    checks.push({
      rule: 'Aadhaar-NPCI Bank Seeding (DBT)',
      status: 'warning',
      detail: 'DBT payments route through the Aadhaar Payment Bridge (NPCI mapper). Even eligible applications fail at payment if the bank account is not DBT-seeded.',
      sourceUrl: safeOfficialHttpsUrl('https://www.npci.org.in/'),
      sourceTitle: 'NPCI Aadhaar Seeding Reference',
    });
    nextSteps.push('Visit your bank branch to confirm active Aadhaar seeding for DBT (distinct from basic KYC linking).');
  } else {
    checks.push({
      rule: 'Aadhaar-NPCI Bank Seeding (DBT)',
      status: 'pass',
      detail: 'User marked bank account as Aadhaar-seeded. Still confirm it is active, non-frozen, and not a minor-restricted account before sanction.',
      sourceUrl: safeOfficialHttpsUrl('https://dbtbharat.gov.in/'),
      sourceTitle: 'DBT Bharat Guidance',
    });
  }

  // Jurisdiction-specific reminders
  if (state.hasRedeemStep) {
    nextSteps.push('Maharashtra MahaDBT reminder: watch your dashboard after sanction for any required installment "Redeem" step.');
  }
  nextSteps.push(`Check live deadlines and fees directly on ${state.portalName} (${state.currentCycleDeadline}).`);

  let outcome = 'eligible_to_verify';
  let summary =
    'No hard blocker detected from the inputs provided. Verify exact academic-year income ceilings, cutoff dates, and category rules directly on the official portal — this is NOT an approval guarantee.';

  if (hasDisqualifier) {
    outcome = 'likely_ineligible_under_rule';
    summary =
      'One or more declared conditions commonly disqualify applications under general scholarship rules. Confirm official scheme exceptions before applying.';
  } else if (hasMissingOrUnverified) {
    outcome = 'missing_info_or_unverified';
    summary =
      'Some key rules or jurisdiction records are missing, stale, or need direct portal confirmation. Review the highlighted checks before filing.';
  } else if (hasNeedsCheck) {
    outcome = 'conditional_check_needed';
    summary =
      'Proceed only after verifying the conditional checks below (domicile, bank seeding, income cap, or renewal rules) on the official portal.';
  }

  const matchedSchemes = filterSchemes({
    stateCode: input.stateCode,
    educationLevel: input.educationLevel,
    applicationType: input.applicationType,
  });

  return {
    ok: true,
    errors: [],
    outcome,
    summary,
    jurisdiction: state,
    freshness,
    checks,
    nextSteps,
    matchedSchemes,
    disclaimer: GUIDE_META.disclaimerShort,
  };
}

/**
 * Builds a reusable, jurisdiction- and scheme-aware document checklist.
 */
export function buildDocumentChecklist({
  stateCode = 'OTHER',
  applicationType = 'fresh',
  schemeId = '',
  checkedMap = {},
} = {}) {
  const selectedScheme = SCHEMES_CATALOG.find((s) => s.id === schemeId) || null;
  const items = DOCUMENT_CATALOG.filter((doc) => {
    if (selectedScheme && selectedScheme.keyDocuments.includes(doc.id)) {
      return true;
    }
    const jurisdictionMatch =
      doc.jurisdictions.includes('ALL') || doc.jurisdictions.includes(stateCode);
    if (!jurisdictionMatch) return false;
    if (selectedScheme && !selectedScheme.keyDocuments.includes(doc.id)) {
      return false;
    }
    return true;
  }).map((doc) => {
    const source = getSourceById(doc.sourceId);
    const isChecked = Boolean(checkedMap[doc.id]);
    const renewalNote =
      applicationType === 'renewal'
        ? doc.renewalRequired
          ? 'Re-upload fresh current-year copy for renewal'
          : 'Usually retained from fresh filing — confirm if update required'
        : 'Required / check applicability for fresh filing';
    return {
      ...doc,
      checked: isChecked,
      renewalNote,
      sourceTitle: source ? source.title : 'Official portal reference',
      sourceUrl: source ? safeOfficialHttpsUrl(source.url) : '',
      lastVerifiedDate: source ? source.lastVerifiedDate : '',
    };
  });

  const completedCount = items.filter((item) => item.checked).length;
  return {
    items,
    totalCount: items.length,
    completedCount,
    completionPercent: items.length === 0 ? 0 : Math.round((completedCount / items.length) * 100),
  };
}

/**
 * Provides stage-specific guidance for institution verification and correction windows.
 */
export function evaluateCorrectionGuidance(stage, stateCode = 'OTHER') {
  const state = getJurisdictionProfile(stateCode);
  const map = {
    not_submitted: {
      heading: 'Before Final Submission',
      severity: 'neutral',
      canEditSelf: true,
      explanation: 'Verify every field (name, DOB, institute code, category, course, fee heads) against official certificates before locking the form.',
      actions: [
        'Use the Document Preparation checklist before final lock.',
        'Save a local acknowledgement reference (never passwords or OTPs).',
      ],
    },
    institute_pending: {
      heading: 'Pending at Institute Nodal Officer (INO)',
      severity: 'warning',
      canEditSelf: false,
      explanation: 'Your application is awaiting school/college verification. You cannot edit locked fields unless the INO returns it as Defected.',
      actions: [
        'Ask the college scholarship cell whether physical documents or attendance confirmation are pending.',
        'Check your portal’s published INO verification closing date — do not miss it.',
      ],
    },
    institute_defected: {
      heading: 'Defected / Sent Back by Institute',
      severity: 'warning',
      canEditSelf: true,
      explanation: 'Good news: a "Defected" status is normally fixable inside the official correction window. Read the exact remark before resubmitting.',
      actions: [
        'Replace only the flagged certificate or incorrect field.',
        'Re-submit and immediately confirm status returns to "Pending at Institute".',
        state.correctionWindowPolicy,
      ],
    },
    institute_rejected: {
      heading: 'Rejected at Institute Level',
      severity: 'error',
      canEditSelf: false,
      explanation: 'A "Rejected" status generally closes the application for the current cycle. Confirm the exact written rejection reason before assuming it can be reopened.',
      actions: [
        'Request the written rejection remark from the INO.',
        'Ask the District/State Nodal Officer whether an appeal/unlock circular exists — Civic Help Setu cannot guarantee reopening.',
      ],
    },
    district_state_pending: {
      heading: 'Pending at District / State Nodal Officer',
      severity: 'neutral',
      canEditSelf: false,
      explanation: 'Institute verification is complete. Scrutiny, deduplication, and merit/budget checks happen at this layer.',
      actions: [
        'Do not submit a second application while waiting.',
        'Watch SMS/dashboard weekly for "Suspect Data" or "Sent Back" notices.',
      ],
    },
    district_state_defected: {
      heading: 'Defected / Suspect Data Flag at District or State Level',
      severity: 'warning',
      canEditSelf: true,
      explanation: 'A mismatch (income/caste validity, attendance, course code, or bank mapping) requires correction within the official window.',
      actions: [
        state.correctionWindowPolicy,
        'Re-verify corrected documents with your INO if re-forwarding is required.',
      ],
    },
    merit_or_sanction_pending: {
      heading: 'Approved / Pending Merit or Sanction Order',
      severity: 'neutral',
      canEditSelf: false,
      explanation: 'Verification passed, but disbursement waits on merit list cutoffs, budget allocation, and treasury/sanction generation.',
      actions: state.hasRedeemStep
        ? [
            'Maharashtra MahaDBT: check your dashboard for an active "Redeem" button once installments appear.',
            'Keep your bank account active and Aadhaar-seeded for DBT.',
          ]
        : ['Keep your bank account active and Aadhaar-seeded for DBT.'],
    },
    pfms_sent: {
      heading: 'Sent to PFMS / Treasury for Payment',
      severity: 'neutral',
      canEditSelf: false,
      explanation: 'Use the Disbursement Reconciliation tab to compare PFMS/treasury status with your bank statement.',
      actions: [
        'Check official PFMS or state treasury portal directly (no live API here).',
        'Check both tuition-fee-to-institute and maintenance-to-student components if split.',
      ],
    },
    credited: {
      heading: 'Marked Credited — Reconcile Final Amount',
      severity: 'success',
      canEditSelf: false,
      explanation: 'Verify the actual bank credit matches the sanctioned component(s) and save your own private record for renewal/audit.',
      actions: [
        'Compare expected vs received amount for partial-installment gaps.',
        'Check renewal schedule for the next academic year.',
      ],
    },
    unknown: {
      heading: 'Status Unclear or Portal Unavailable',
      severity: 'warning',
      canEditSelf: false,
      explanation: 'Do not guess your stage. Verify directly on the official portal when it is back online, or obtain status from your INO.',
      actions: [
        `Open official portal: ${state.portalName}.`,
        'If the portal has an extended outage, record screenshots with timestamps and check official helpdesk notices.',
      ],
    },
  };
  return map[stage] || map.unknown;
}

/**
 * Core disbursement reconciliation engine.
 * Compares portal status, PFMS/treasury status, bank status, and expected vs received amounts.
 * Never fabricates live API results.
 */
export function reconcileDisbursement(input, referenceDate = GUIDE_META.referenceDate) {
  const validation = validateReconciliationInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      classification: 'invalid_input',
    };
  }

  const state = getJurisdictionProfile(input.stateCode);
  const stateSource = getSourceById(state.sourceId);
  const freshness = evaluateSourceFreshness(stateSource, referenceDate);

  const expected =
    input.expectedAmountInr === '' || input.expectedAmountInr === null || input.expectedAmountInr === undefined
      ? null
      : Number(input.expectedAmountInr);
  const received =
    input.receivedAmountInr === '' || input.receivedAmountInr === null || input.receivedAmountInr === undefined
      ? null
      : Number(input.receivedAmountInr);
  const daysStuck =
    input.daysSinceLastUpdate === '' || input.daysSinceLastUpdate === null || input.daysSinceLastUpdate === undefined
      ? null
      : Number(input.daysSinceLastUpdate);

  const discrepancyAmount =
    expected !== null && received !== null ? Math.round((expected - received) * 100) / 100 : null;

  let classification = 'in_progress_normal';
  let severity = 'neutral';
  let title = 'Application / Payment Appears In Progress';
  let explanation =
    'Based on the statuses you entered, no confirmed rejection or mismatch is flagged yet. Continue checking official portals periodically.';
  let primaryAuthority = state.escalationAuthority;
  let recommendedEscalationStep = 1;
  const actions = [];
  const sourceIds = [state.sourceId, 'src-pfms'];

  // Highest-priority safety & integrity edge cases first
  if (input.pfmsStatus === 'api_unavailable') {
    classification = 'status_api_unavailable';
    severity = 'warning';
    title = 'Official Status API Unavailable — Manual Verification Needed';
    explanation =
      'Civic Help Setu has no live connection to PFMS or state treasury APIs. Do not treat an unavailable status check as a rejection or approval.';
    primaryAuthority = 'Official PFMS / State Scholarship Portal Helpdesk';
    recommendedEscalationStep = 1;
    sourceIds.push('src-legacy-api');
    actions.push(
      'Wait and retry directly on pfms.nic.in or your official state portal during off-peak hours.',
      'Ask your INO or DNO for current batch status only if the outage persists across multiple days.',
      'Keep a timestamped note (without storing passwords, OTPs, or full bank numbers).',
    );
  } else if (input.pfmsStatus === 'duplicate_notice' || (discrepancyAmount !== null && discrepancyAmount < 0)) {
    classification = 'duplicate_or_overpayment_risk';
    severity = 'error';
    title = 'Possible Duplicate or Overpayment Notice — Do Not Spend Excess Amount';
    explanation =
      'A duplicate-payment flag or received amount exceeding expected sanction requires prompt written reconciliation with the Nodal Officer / bank to avoid future recovery holds.';
    primaryAuthority = state.escalationAuthority;
    recommendedEscalationStep = 3;
    actions.push(
      'Verify your bank statement entry count against sanction orders (check for separate tuition vs maintenance installments first).',
      'Notify your INO and District/State Welfare Officer in writing so duplicate entries are officially reconciled.',
    );
  } else if (
    input.bankStatus === 'aadhaar_unseeded' ||
    input.bankStatus === 'account_frozen_or_closed' ||
    input.bankStatus === 'name_mismatch'
  ) {
    classification = 'bank_dbt_blocker';
    severity = 'error';
    title = 'Bank-Side DBT Blocker Detected';
    explanation =
      input.bankStatus === 'aadhaar_unseeded'
        ? 'Your account is marked not Aadhaar-seeded on the NPCI mapper. DBT scholarship transfers fail until seeding is active.'
        : input.bankStatus === 'account_frozen_or_closed'
          ? 'A frozen, dormant, or closed account blocks incoming DBT credits even when the scholarship is sanctioned.'
          : 'A name mismatch between bank/Aadhaar/portal records commonly triggers PFMS rejection.';
    primaryAuthority = 'Bank Branch Nodal Officer (escalate to RBI CMS only if written bank grievance fails)';
    recommendedEscalationStep = 2;
    sourceIds.push('src-npci', 'src-rbi-cms');
    actions.push(
      'Submit a written request at your bank branch to confirm active NPCI Aadhaar-seeding, KYC status, and exact name alignment.',
      'Keep the stamped branch acknowledgement. If unresolved, escalate through the bank’s Principal Nodal Officer and then RBI CMS.',
      'Do NOT paste Aadhaar, account numbers, IFSC, or OTPs into public forms or this tool.',
    );
  } else if (input.pfmsStatus === 'payment_rejected') {
    classification = 'pfms_rejected';
    severity = 'error';
    title = 'PFMS / Treasury Payment Rejected';
    explanation =
      'Sanction was attempted but failed during bank validation or treasury processing. Common reasons include unseeded Aadhaar, inactive account, invalid IFSC merger, or name mismatch.';
    primaryAuthority = 'Bank Branch Nodal Officer + State/District Welfare Officer (for re-push after fix)';
    recommendedEscalationStep = 2;
    sourceIds.push('src-npci', 'src-dbt');
    actions.push(
      'Read the exact rejection reason shown on PFMS / state portal.',
      'Fix the bank-side blocker first, then ask your DNO/SNO whether an automatic re-push or manual re-initiation is required.',
      'For Central/NSP schemes unresolved after Nodal Officer contact, file on CPGRAMS (pgportal.gov.in).',
    );
  } else if (
    input.pfmsStatus === 'payment_success' &&
    input.bankStatus === 'no_credit'
  ) {
    classification = 'pfms_success_bank_missing';
    severity = 'error';
    title = 'Reconciliation Mismatch: PFMS Shows Success, Bank Shows No Credit';
    explanation =
      'This happens when funds went to a different Aadhaar-seeded bank account, the credit is delayed in settlement, or the bank posted it under a different description.';
    primaryAuthority = 'Bank Branch Nodal Officer (check alternate Aadhaar-seeded accounts too)';
    recommendedEscalationStep = 2;
    sourceIds.push('src-npci', 'src-rbi-cms');
    actions.push(
      'Check ALL bank accounts linked to your Aadhaar — DBT goes to the most recently NPCI-seeded account, not necessarily the one typed in the form.',
      'Ask your bank branch to trace the credit using the transaction date/sanction reference directly in person (do not enter it here).',
      'If the bank cannot trace a confirmed settlement, file a written bank grievance and escalate to RBI CMS if unanswered.',
    );
  } else if (
    input.pfmsStatus === 'partial_credit' ||
    input.bankStatus === 'partial_credit' ||
    (discrepancyAmount !== null && discrepancyAmount > 0 && received !== null && received > 0)
  ) {
    classification = 'partial_installment';
    severity = 'warning';
    title = 'Partial Installment Received — Check Split Components';
    explanation =
      discrepancyAmount !== null && discrepancyAmount > 0
        ? `Difference between entered expected and received amounts: ₹${discrepancyAmount.toLocaleString('en-IN')}. Many schemes split disbursement into Installment 1/2, or pay tuition directly to the college.`
        : 'Partial credit may reflect a first installment, tuition-to-institute split, or revised sanction head.';
    primaryAuthority = state.escalationAuthority;
    recommendedEscalationStep = state.hasRedeemStep ? 1 : 3;
    actions.push(
      'Check whether tuition fee was credited directly to the college while only maintenance allowance arrived in your account.',
      'Compare official sanction order break-up against actual installments.',
      ...(state.hasRedeemStep
        ? ['Maharashtra MahaDBT: verify whether a second installment requires an active "Redeem" click on your dashboard.']
        : []),
    );
  } else if (input.pfmsStatus === 'record_not_found' && input.portalStage === 'pfms_sent') {
    classification = 'portal_pfms_sync_gap';
    severity = 'warning';
    title = 'Sync Gap: Portal Says Sent, PFMS Shows Record Not Found';
    explanation =
      'Newly pushed bills can take time to appear on PFMS/treasury trackers, or state-funded schemes may use a state treasury portal instead of PFMS.';
    primaryAuthority = 'District / State Welfare Nodal Officer';
    recommendedEscalationStep = 3;
    actions.push(
      `Confirm whether ${state.portalName} uses a separate state treasury tracker instead of central PFMS.`,
      'If still missing after an extended delay, request batch/bill push confirmation from your DNO/SNO.',
    );
  } else if (input.portalStage === 'institute_defected' || input.portalStage === 'district_state_defected') {
    classification = 'correction_action_required';
    severity = 'warning';
    title = 'Action Required: Fix Defected Application First';
    explanation = 'Disbursement cannot proceed until the defect remark is resolved inside the official correction window.';
    primaryAuthority = 'Institute Nodal Officer (INO) / Portal Correction Window';
    recommendedEscalationStep = 1;
    actions.push(state.correctionWindowPolicy);
  } else if (input.portalStage === 'institute_rejected') {
    classification = 'application_rejected';
    severity = 'error';
    title = 'Application Rejected — Escalation Only After Checking Written Reason';
    explanation = 'No payment is generated for rejected applications. Confirm the exact written basis before planning next steps.';
    primaryAuthority = 'Institute Nodal Officer → District/State Welfare Officer';
    recommendedEscalationStep = 3;
    actions.push(
      'Obtain the written rejection reason from your INO/portal dashboard.',
      'Verify whether any official appeal/grievance window applies in your state.',
    );
  } else if (
    (input.pfmsStatus === 'payment_success' && input.bankStatus === 'full_credit') ||
    (input.portalStage === 'credited' && input.bankStatus === 'full_credit')
  ) {
    classification = 'reconciled_credited';
    severity = 'success';
    title = 'Reconciled: Full Credit Confirmed by User Input';
    explanation =
      'Your entered portal, PFMS, and bank credit statuses align. Keep your private acknowledgement offline for future renewals or audits.';
    primaryAuthority = 'None required';
    recommendedEscalationStep = 0;
    actions.push('Track next academic-year renewal window and confirm income/bonafide certificate validity.');
  } else if (daysStuck !== null && daysStuck >= 60) {
    classification = 'prolonged_delay_escalate';
    severity = 'warning';
    title = `Extended Delay Flag (${daysStuck} days without update)`;
    explanation =
      'Long pauses are common around batch sanction cycles, but 60+ days without status movement warrants a polite written inquiry with the responsible Nodal Officer.';
    primaryAuthority =
      input.portalStage === 'institute_pending'
        ? 'Institute Nodal Officer (INO)'
        : state.escalationAuthority;
    recommendedEscalationStep = input.portalStage === 'institute_pending' ? 1 : 3;
    sourceIds.push('src-cpgrams');
    actions.push(
      'Prepare a privacy-safe written inquiry referencing only your stage, date last updated, and jurisdiction.',
      'Escalate sequentially: INO → District/State Welfare Officer → CPGRAMS (Central schemes only).',
    );
  } else {
    actions.push(
      'Recheck official portal and PFMS directly once per week around sanction cycles.',
      'Do not submit duplicate applications while verification or processing is active.',
    );
  }

  if (state.hasRedeemStep && classification !== 'reconciled_credited') {
    actions.push('MahaDBT check: confirm no unredeemed installment is waiting for student acceptance on your dashboard.');
  }
  if (freshness.status === 'stale' || freshness.status === 'unverified') {
    actions.push(`Freshness caveat: ${state.name} rule metadata is "${freshness.status}" — confirm exact escalation office on ${state.portalName}.`);
  }

  const uniqueSources = [...new Set(sourceIds)]
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((src) => ({
      id: src.id,
      title: src.title,
      authority: src.authority,
      jurisdiction: src.jurisdiction,
      url: safeOfficialHttpsUrl(src.url),
      lastVerifiedDate: src.lastVerifiedDate,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const escalationSteps = ESCALATION_LADDER.map((step) => ({
    ...step,
    recommended: step.step === recommendedEscalationStep,
    sourceUrl: safeOfficialHttpsUrl(getSourceById(step.sourceId)?.url || ''),
  }));

  return {
    ok: true,
    errors: [],
    classification,
    severity,
    title,
    explanation,
    discrepancyAmount,
    primaryAuthority,
    recommendedEscalationStep,
    actions,
    jurisdiction: state,
    freshness,
    sources: uniqueSources,
    escalationSteps,
    disclaimer: GUIDE_META.disclaimerShort,
  };
}

/**
 * Generates a privacy-safe plain-text escalation inquiry draft.
 */
export function buildEscalationDraft({
  stateCode = 'OTHER',
  portalStage = 'unknown',
  pfmsStatus = 'not_checked',
  bankStatus = 'not_checked',
  summaryNote = '',
} = {}) {
  const state = getJurisdictionProfile(stateCode);
  const safeNote = redactScholarshipText(summaryNote, { max: 400 });
  return [
    'Subject: Request for Scholarship Lifecycle / Disbursement Status Update',
    '',
    'To: [Institute Nodal Officer / District Welfare Officer / Bank Branch Manager]',
    `Jurisdiction: ${state.name} (${state.portalName})`,
    `Observed Portal Stage: ${portalStage}`,
    `Observed PFMS / Treasury Status: ${pfmsStatus}`,
    `Observed Bank Status: ${bankStatus}`,
    safeNote ? `Context: ${safeNote}` : 'Context: [Add concise, non-sensitive issue summary here]',
    '',
    'Kindly confirm the current status, any pending document/correction requirement, and the next official step.',
    'Note: I have intentionally omitted sensitive credentials/OTPs/full bank numbers from this draft.',
    'Private reference (attach only on the official portal / in person): [Insert privately]',
  ].join('\n');
}

/**
 * Formats a sanitized source-gap / correction issue description for contributors.
 */
export function buildGapReportDraft(report) {
  const validation = validateGapReport(report);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, markdown: '' };
  }
  const safeDesc = redactScholarshipText(report.description, { max: 800 });
  const safeState = redactScholarshipText(report.stateCode || 'ALL', { max: 40, multiline: false });
  const safeCategory = redactScholarshipText(report.category, { max: 80, multiline: false });
  const safeUrl = report.officialUrl ? safeOfficialHttpsUrl(report.officialUrl) : 'Not provided';
  const markdown = [
    `### Scholarship Catalog Update / Gap Report (#7270)`,
    `- **Category:** ${safeCategory}`,
    `- **Jurisdiction:** ${safeState}`,
    `- **Suggested official source:** ${safeUrl}`,
    `- **Rule version:** ${GUIDE_META.ruleVersion}`,
    '',
    '**Details (auto-redacted for privacy):**',
    safeDesc,
    '',
    '_Submitted manually — this workspace never sends data automatically._',
  ].join('\n');
  return { ok: true, errors: [], markdown };
}

/**
 * Exports sanitized milestone log entries as CSV with formula-injection protection.
 */
export function exportMilestonesAsCsv(entries = []) {
  const header = ['Date', 'Stage', 'Jurisdiction', 'Note (Redacted)'].map(escapeCsvCell).join(',');
  const rows = entries.map((entry) =>
    [
      entry.date || '',
      entry.stage || '',
      entry.stateCode || '',
      redactScholarshipText(entry.note || '', { max: 500, multiline: false }),
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [header, ...rows].join('\n');
}

/**
 * Exports full local workspace snapshot as sanitized JSON.
 */
export function exportWorkspaceAsJson({ stateCode, checkedDocs, milestones } = {}) {
  const safeMilestones = (Array.isArray(milestones) ? milestones : []).map((entry) => ({
    id: String(entry.id || ''),
    date: isValidIsoDate(entry.date) ? entry.date : '',
    stage: String(entry.stage || 'unknown'),
    stateCode: String(entry.stateCode || stateCode || 'OTHER'),
    note: redactScholarshipText(entry.note || '', { max: 500 }),
  }));
  return JSON.stringify(
    {
      schema: 'civic-help-setu.scholarship-lifecycle.v1',
      ruleVersion: GUIDE_META.ruleVersion,
      exportedAt: new Date().toISOString().slice(0, 10),
      disclaimer: GUIDE_META.disclaimerShort,
      stateCode: stateCode || 'OTHER',
      checkedDocumentIds: Object.keys(checkedDocs || {}).filter((key) => Boolean(checkedDocs[key])),
      milestones: safeMilestones,
    },
    null,
    2,
  );
}
