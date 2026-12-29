/**
 * @file engine.js
 * @description Pure deterministic logic for source freshness checks, state-aware
 * tenancy routing, deduction ledger math, tenancy term auditing, privacy-safe
 * grievance draft generation, CSV/JSON export, and source-correction drafts
 * (#7312). Zero network calls, zero live-status claims, zero legal guarantees.
 */

import {
  AGREEMENT_STATUS_META,
  DEDUCTION_CATEGORY_META,
  DISPUTE_TYPE_META,
  EVIDENCE_CHECKLIST,
  GUIDE_META,
  OFFICIAL_SOURCES,
  TENANCY_TERM_QUESTIONS,
  getSourceById,
  getStateProfileById,
} from './catalog.js';
import { escapeCsvCell, redactHousingText, safeHttpsUrl } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  daysBetweenIso,
  isValidIsoDate,
  parseCurrencyAmount,
} from './schema.js';

/**
 * Evaluates whether an official source is fresh, stale, missing, conflicting,
 * expired/superseded, or unavailable relative to referenceDate.
 *
 * @param {object|null} source
 * @param {string} [referenceDate]
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (!source || typeof source !== 'object') {
    return {
      status: 'missing',
      badgeLabel: 'Missing source',
      isActionable: false,
      daysSinceVerified: null,
      safeUrl: '',
      warning: 'No source metadata is attached. Do not rely on unverified claims.',
    };
  }

  const safeUrl = safeHttpsUrl(source.url);
  const status = source.dataStatus || 'missing';
  const days =
    source.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)
      ? daysBetweenIso(source.lastVerifiedDate, effectiveRefDate)
      : null;

  if (status === 'unavailable') {
    return {
      status: 'unavailable',
      badgeLabel: 'Unavailable link',
      isActionable: false,
      daysSinceVerified: days,
      safeUrl: '',
      warning: 'Official link is unavailable or removed. Do not guess replacement URLs.',
    };
  }

  if (status === 'conflicting') {
    return {
      status: 'conflicting',
      badgeLabel: 'Conflicting guidance',
      isActionable: false,
      daysSinceVerified: days,
      safeUrl,
      warning: 'Sources disagree. Verify directly against the enacted State Act and Gazette.',
    };
  }

  if (status === 'expired' || status === 'superseded') {
    return {
      status,
      badgeLabel: status === 'expired' ? 'Expired' : 'Superseded',
      isActionable: false,
      daysSinceVerified: days,
      safeUrl,
      warning: 'This circular or reference is no longer current. Do not rely on it for deadlines or caps.',
    };
  }

  if (status === 'missing' || !safeUrl) {
    return {
      status: 'missing',
      badgeLabel: 'Missing URL',
      isActionable: false,
      daysSinceVerified: days,
      safeUrl: '',
      warning: 'No valid HTTPS official source link is recorded.',
    };
  }

  if (days === null) {
    return {
      status: 'stale',
      badgeLabel: 'Date missing',
      isActionable: false,
      daysSinceVerified: null,
      safeUrl,
      warning: 'Verification date is missing or invalid; re-check the official portal.',
    };
  }

  if (days < 0) {
    return {
      status: 'conflicting',
      badgeLabel: 'Future check date',
      isActionable: false,
      daysSinceVerified: days,
      safeUrl,
      warning: 'Verification date is after the selected reference date; confirm dates carefully.',
    };
  }

  if (days > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      badgeLabel: `Stale (${days}d ago)`,
      isActionable: true,
      daysSinceVerified: days,
      safeUrl,
      warning: `Last verified ${days} days ago (threshold ${STALE_AFTER_DAYS} days). Re-verify on the official portal.`,
    };
  }

  return {
    status: 'verified',
    badgeLabel: `Verified (${days}d ago)`,
    isActionable: true,
    daysSinceVerified: days,
    safeUrl,
    warning: '',
  };
}

/**
 * Resolves jurisdiction-aware tenancy routing, caveats, and linked official sources.
 */
export function resolveTenancyRoute({
  stateId = 'other_state_ut',
  premisesType = 'residential',
  agreementStatus = 'registered_written',
  disputeType = 'deposit_withheld',
  isUrgentEssentialCutoff = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const state = getStateProfileById(stateId);
  const safePremises = premisesType === 'commercial' ? 'commercial' : 'residential';
  const safeAgreement = AGREEMENT_STATUS_META[agreementStatus]
    ? agreementStatus
    : 'unregistered_written';
  const safeDispute = DISPUTE_TYPE_META[disputeType] ? disputeType : 'deposit_withheld';
  const disputeMeta = DISPUTE_TYPE_META[safeDispute];
  const agreementMeta = AGREEMENT_STATUS_META[safeAgreement];

  const urgentActive =
    Boolean(isUrgentEssentialCutoff) || safeDispute === 'essential_services_or_lockout';

  const sources = state.sourceIds
    .map((id) => getSourceById(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      freshness: evaluateSourceFreshness(source, effectiveRefDate),
    }));

  const warnings = [];
  if (state.frameworkType === 'unverified_generic') {
    warnings.push(
      'No state-specific tenancy profile is configured here. Verify enacted State/UT law on India Code before relying on any cap or Rent Authority route.'
    );
  }
  if (state.caveat) warnings.push(state.caveat);
  if (agreementMeta.warning) warnings.push(agreementMeta.warning);
  if (safeAgreement === 'leave_and_licence' && state.id !== 'maharashtra') {
    warnings.push(
      'Leave & Licence terminology is most commonly regulated in Maharashtra; confirm how your State classifies licence agreements.'
    );
  }
  if (safePremises === 'commercial') {
    warnings.push(
      'Commercial / non-residential tenancies often carry different statutory caps, exclusions, and court jurisdictions than residential leases.'
    );
  }

  const staleOrFlaggedSources = sources.filter((s) => s.freshness.status !== 'verified');
  if (staleOrFlaggedSources.length > 0) {
    warnings.push(
      `${staleOrFlaggedSources.length} linked source(s) need re-verification (${staleOrFlaggedSources
        .map((s) => `${s.title}: ${s.freshness.badgeLabel}`)
        .join('; ')}).`
    );
  }

  return {
    referenceDate: effectiveRefDate,
    ruleVersion: GUIDE_META.ruleVersion,
    stateId: state.id,
    stateLabel: state.label,
    frameworkType: state.frameworkType,
    statuteName: state.statuteName,
    premisesType: safePremises,
    agreementStatus: safeAgreement,
    agreementLabel: agreementMeta.label,
    disputeType: safeDispute,
    disputeLabel: disputeMeta.label,
    disputeHint: disputeMeta.plainHint,
    urgentEssentialSafeguard: urgentActive,
    primaryForum: urgentActive
      ? `Urgent safeguard check: ${state.authorityRoute} + local police/emergency help if unlawfully locked out or essential supply cut`
      : state.authorityRoute,
    mediationForum: state.mediationRoute,
    depositCapSummary: state.depositCapSummary,
    mtaCapNote: state.mtaCapNote,
    capMonths:
      safePremises === 'commercial' ? state.capMonthsCommercial : state.capMonthsResidential,
    registrationNote: state.registrationNote,
    feeAndTimelineNote: state.feeAndTimelineNote,
    priorityEvidenceIds: disputeMeta.priorityChecks,
    sources,
    warnings,
    hasDataGapOrStale:
      state.frameworkType === 'unverified_generic' || staleOrFlaggedSources.length > 0,
    noLiveIntegrationNotice:
      'Informational routing only — Civic Help Setu has no live connection to any Rent Authority, court, or legal-aid portal.',
  };
}

/**
 * Analyzes deposit deductions transparently without legal guarantees.
 */
export function analyzeDeductions({
  totalDepositInput = '',
  monthlyRentInput = '',
  deductions = [],
  stateId = 'other_state_ut',
  premisesType = 'residential',
} = {}) {
  const state = getStateProfileById(stateId);
  const safePremises = premisesType === 'commercial' ? 'commercial' : 'residential';
  const totalDeposit = parseCurrencyAmount(totalDepositInput, { allowZero: true });
  const monthlyRent = parseCurrencyAmount(monthlyRentInput, { allowZero: false });
  const items = Array.isArray(deductions) ? deductions : [];

  const validationWarnings = [];
  if (totalDepositInput !== '' && totalDeposit === null) {
    validationWarnings.push('Total deposit must be a valid non-negative number up to ₹10,00,00,000.');
  }
  if (monthlyRentInput !== '' && monthlyRent === null) {
    validationWarnings.push('Monthly rent must be a positive number up to ₹10,00,00,000.');
  }

  let totalClaimed = 0;
  let disputedAmount = 0;
  let acceptedAmount = 0;
  let needsProofAmount = 0;
  let flaggedWithoutProofCount = 0;
  let normalWearCount = 0;

  const annotatedItems = items.map((item) => {
    const amount = Number.isFinite(Number(item.amount)) && Number(item.amount) > 0 ? Number(item.amount) : 0;
    const catMeta = DEDUCTION_CATEGORY_META[item.category] || DEDUCTION_CATEGORY_META.other_unexplained;
    totalClaimed += amount;
    if (item.tenantStatus === 'accepted') acceptedAmount += amount;
    else if (item.tenantStatus === 'needs_proof') needsProofAmount += amount;
    else disputedAmount += amount;

    const flags = [];
    if (item.category === 'normal_wear_and_tear') {
      normalWearCount += 1;
      flags.push('Normal wear & tear is commonly contested — review agreement clause.');
    }
    if (!item.hasWrittenInvoice) {
      flaggedWithoutProofCount += 1;
      flags.push('No written invoice/bill logged.');
    }
    if (
      !item.hasBeforeAfterPhoto &&
      (item.category === 'damage_with_proof' ||
        item.category === 'damage_without_proof' ||
        item.category === 'painting_cleaning')
    ) {
      flags.push('No move-in/move-out comparison photo noted.');
    }

    return {
      ...item,
      amount: round2(amount),
      categoryLabel: catMeta.label,
      categoryExplanation: catMeta.explanation,
      flags,
    };
  });

  totalClaimed = round2(totalClaimed);
  disputedAmount = round2(disputedAmount);
  acceptedAmount = round2(acceptedAmount);
  needsProofAmount = round2(needsProofAmount);

  const exceedsDeposit = totalDeposit !== null && totalClaimed > totalDeposit;
  if (exceedsDeposit) {
    validationWarnings.push(
      `Total claimed deductions (₹${totalClaimed}) exceed the entered deposit (₹${totalDeposit}). Confirm whether the landlord is claiming extra dues.`
    );
  }

  const netExpectedAfterAccepted =
    totalDeposit !== null ? round2(totalDeposit - acceptedAmount) : null;
  const landlordProposedBalance =
    totalDeposit !== null ? round2(totalDeposit - totalClaimed) : null;

  const depositMonthsRatio =
    totalDeposit !== null && monthlyRent !== null && monthlyRent > 0
      ? round2(totalDeposit / monthlyRent)
      : null;

  const statutoryCapMonths =
    safePremises === 'commercial' ? state.capMonthsCommercial : state.capMonthsResidential;

  let capComparisonNote =
    'No numeric state deposit cap is verified in this guide for the selected jurisdiction — compare against your written agreement and India Code.';
  if (statutoryCapMonths !== null && depositMonthsRatio !== null) {
    if (depositMonthsRatio > statutoryCapMonths) {
      capComparisonNote = `Entered deposit is ${depositMonthsRatio}× monthly rent, above the ${statutoryCapMonths}-month benchmark commonly noted for ${state.label} (${safePremises}). Verify exact enacted Section exemptions on India Code before relying on a cap.`;
    } else {
      capComparisonNote = `Entered deposit is ${depositMonthsRatio}× monthly rent (within the ${statutoryCapMonths}-month benchmark noted for ${state.label} ${safePremises} tenancies; confirm agreement applicability).`;
    }
  } else if (depositMonthsRatio !== null) {
    capComparisonNote = `Entered deposit equals ${depositMonthsRatio}× monthly rent. ${state.mtaCapNote}`;
  }

  return {
    totalDeposit,
    monthlyRent,
    totalClaimed,
    disputedAmount,
    acceptedAmount,
    needsProofAmount,
    netExpectedAfterAccepted,
    landlordProposedBalance,
    depositMonthsRatio,
    exceedsDeposit,
    flaggedWithoutProofCount,
    normalWearCount,
    capComparisonNote,
    annotatedItems,
    validationWarnings,
  };
}

/**
 * Evaluates tenancy agreement review checklist responses.
 *
 * @param {Record<string, 'yes'|'no'|'unsure'>} answers
 */
export function reviewTenancyTerms(answers = {}) {
  const safeAnswers = answers && typeof answers === 'object' ? answers : {};
  const gaps = [];
  const confirmed = [];
  const unsure = [];

  for (const q of TENANCY_TERM_QUESTIONS) {
    const val = safeAnswers[q.id] || 'unsure';
    if (val === 'yes') confirmed.push(q);
    else if (val === 'no') gaps.push(q);
    else unsure.push(q);
  }

  let readinessLabel = 'Needs document review';
  if (gaps.length === 0 && unsure.length === 0) {
    readinessLabel = 'Key terms checked (still confirm state law)';
  } else if (gaps.length >= 3) {
    readinessLabel = 'Several agreement gaps identified';
  }

  return {
    totalQuestions: TENANCY_TERM_QUESTIONS.length,
    confirmedCount: confirmed.length,
    gapCount: gaps.length,
    unsureCount: unsure.length,
    readinessLabel,
    gaps,
    unsure,
    confirmed,
  };
}

/**
 * Builds a plain-language, privacy-redacted grievance / refund-request draft.
 * Clearly labeled as an offline template — never sent anywhere.
 */
export function buildGrievanceDraft({
  route,
  ledger,
  termReview,
  checkedEvidenceIds = [],
  summaryNote = '',
  noticeDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeDate = isValidIsoDate(noticeDate) ? noticeDate : DEFAULT_REFERENCE_DATE;
  const safeNote = redactHousingText(summaryNote, { max: 600 });
  const checkedSet = new Set(Array.isArray(checkedEvidenceIds) ? checkedEvidenceIds : []);
  const evidenceNames = EVIDENCE_CHECKLIST.filter((e) => checkedSet.has(e.id)).map((e) => e.label);

  const lines = [
    'DRAFT ONLY — NOT SUBMITTED TO ANY AUTHORITY OR LANDLORD',
    `Prepared locally on: ${safeDate} (Civic Help Setu — independent informational tool)`,
    '',
    'Subject: Request for Security Deposit Accounting and Refund Settlement',
    '',
    `Jurisdiction reference: ${route?.stateLabel || 'Verify state/UT'} (${route?.premisesType || 'residential'})`,
    `Dispute focus: ${route?.disputeLabel || 'Security deposit dispute'}`,
    '',
    'Dear [Landlord / Authorised Manager Name],',
    '',
    'I am writing to keep a clear, factual record regarding the security deposit for the rented premises vacated/scheduled for handover on [Insert Handover Date].',
  ];

  if (ledger?.totalDeposit !== null && ledger?.totalDeposit !== undefined) {
    lines.push(
      `Recorded refundable security deposit: ₹${ledger.totalDeposit}.`,
      `Total deductions claimed (per available info): ₹${ledger.totalClaimed}.`,
      `Accepted deductions: ₹${ledger.acceptedAmount} | Disputed: ₹${ledger.disputedAmount} | Awaiting proof: ₹${ledger.needsProofAmount}.`
    );
  }

  if (ledger?.annotatedItems?.length > 0) {
    lines.push('', 'Summary of deduction line items for reconciliation:');
    ledger.annotatedItems.forEach((item, idx) => {
      const safeLabel = redactHousingText(item.label, { max: 140, multiline: false });
      lines.push(
        `${idx + 1}. ${safeLabel} — ₹${item.amount} [${item.categoryLabel} | Status: ${item.tenantStatus}]`
      );
    });
  }

  if (safeNote) {
    lines.push('', 'Additional factual notes (redacted for safety):', safeNote);
  }

  if (evidenceNames.length > 0) {
    lines.push('', 'Supporting records assembled (keep originals private):');
    evidenceNames.forEach((name) => lines.push(`- ${name}`));
  }

  if (termReview?.gapCount > 0) {
    lines.push(
      '',
      `Agreement clauses to clarify: ${termReview.gaps.map((g) => g.clauseHint).join(', ')}.`
    );
  }

  lines.push(
    '',
    'Please share an itemized written breakdown along with supporting invoices/bills and confirm the settlement schedule in writing.',
    '',
    'Next informational route if unresolved:',
    `- Mediation / Legal Aid: ${route?.mediationForum || 'Local DLSA / Lok Adalat'}`,
    `- Statutory / Court check: ${route?.primaryForum || 'Verify on India Code'}`,
    '',
    'Note: This draft provides no legal guarantee and omits personal identifiers (Aadhaar, PAN, phone, bank/UPI details, and flat numbers). Add your own contact details offline before sending via registered post or email.'
  );

  return lines.join('\n');
}

/**
 * Exports ledger data to formula-injection-safe CSV.
 */
export function exportLedgerCsv(annotatedItems = [], stateLabel = '') {
  const header = [
    'Jurisdiction',
    'Description',
    'Category',
    'Amount_INR',
    'Tenant_Status',
    'Has_Invoice',
    'Has_Photos',
    'Claim_Date',
    'Review_Flags',
  ];
  const rows = annotatedItems.map((item) => [
    escapeCsvCell(redactHousingText(stateLabel, { max: 80, multiline: false })),
    escapeCsvCell(redactHousingText(item.label, { max: 140, multiline: false })),
    escapeCsvCell(item.categoryLabel || item.category),
    escapeCsvCell(item.amount),
    escapeCsvCell(item.tenantStatus),
    escapeCsvCell(item.hasWrittenInvoice ? 'yes' : 'no'),
    escapeCsvCell(item.hasBeforeAfterPhoto ? 'yes' : 'no'),
    escapeCsvCell(item.claimDate || ''),
    escapeCsvCell((item.flags || []).join(' | ')),
  ]);
  return [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Exports sanitized workspace summary to JSON.
 */
export function exportLedgerJson({ route, ledger, followUpEntries = [] }) {
  return JSON.stringify(
    {
      schemaVersion: GUIDE_META.ruleVersion,
      exportedBy: 'Civic Help Setu (independent informational platform — not submitted anywhere)',
      referenceDate: route?.referenceDate || DEFAULT_REFERENCE_DATE,
      jurisdiction: route?.stateLabel || '',
      premisesType: route?.premisesType || '',
      totalDeposit: ledger?.totalDeposit ?? null,
      totalClaimed: ledger?.totalClaimed ?? 0,
      disputedAmount: ledger?.disputedAmount ?? 0,
      items: (ledger?.annotatedItems || []).map((item) => ({
        label: redactHousingText(item.label, { max: 140, multiline: false }),
        category: item.category,
        amount: item.amount,
        tenantStatus: item.tenantStatus,
        hasWrittenInvoice: Boolean(item.hasWrittenInvoice),
        hasBeforeAfterPhoto: Boolean(item.hasBeforeAfterPhoto),
        claimDate: item.claimDate || '',
        note: redactHousingText(item.note || '', { max: 300 }),
      })),
      followUpCount: Array.isArray(followUpEntries) ? followUpEntries.length : 0,
    },
    null,
    2
  );
}

/**
 * Builds a sanitized issue description for reporting missing/stale/conflicting rules.
 */
export function buildSourceCorrectionDraft(normalized) {
  const safeSummary = redactHousingText(normalized?.summary || '', { max: 600 });
  const safeUrl = safeHttpsUrl(normalized?.officialUrl || '');
  return [
    '### Source / Rule Gap Report — Rental Housing Deposit Dispute Guide (#7312)',
    `- **Issue type:** ${normalized?.issueType || 'unspecified'}`,
    `- **Source ID:** ${redactHousingText(normalized?.sourceId || 'N/A', { max: 80, multiline: false })}`,
    `- **Jurisdiction:** ${redactHousingText(normalized?.jurisdiction || 'Not specified', { max: 80, multiline: false })}`,
    `- **Suggested official HTTPS link:** ${safeUrl || 'None provided'}`,
    '',
    '#### Summary (redacted for privacy)',
    safeSummary,
    '',
    '_Prepared locally. No personal data attached._',
  ].join('\n');
}

/**
 * Computes source directory freshness summary counts.
 */
export function summarizeOfficialSources(referenceDate = DEFAULT_REFERENCE_DATE) {
  const enriched = OFFICIAL_SOURCES.map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, referenceDate),
  }));
  const counts = {
    total: enriched.length,
    verified: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    expired: 0,
    missing: 0,
    illustrativeCount: 0,
  };
  for (const src of enriched) {
    if (src.dataKind === 'illustrative_edge_case') counts.illustrativeCount += 1;
    const st = src.freshness.status;
    if (st === 'verified') counts.verified += 1;
    else if (st === 'stale') counts.stale += 1;
    else if (st === 'conflicting') counts.conflicting += 1;
    else if (st === 'unavailable') counts.unavailable += 1;
    else if (st === 'expired' || st === 'superseded') counts.expired += 1;
    else counts.missing += 1;
  }
  return { enriched, counts };
}

function round2(num) {
  return Math.round(num * 100) / 100;
}
