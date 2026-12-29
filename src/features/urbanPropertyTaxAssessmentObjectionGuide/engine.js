import {
  CATEGORY_CORRECTION_REASONS,
  EVIDENCE_CHECKLIST_ITEMS,
  GUIDE_META,
  MUNICIPALITY_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { escapeCsvCell, redactSensitiveText, safeHttpsUrl } from './privacy.js';
import {
  isValidIsoDate,
  parseFiniteNumber,
  validateAssessmentInput,
  validateCategoryCorrectionInput,
  validatePaymentEntry,
  validateReconciliationInput,
  validateSourceCorrectionDraft,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

function parseUtcMidnight(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  return Math.round((parseUtcMidnight(toIso) - parseUtcMidnight(fromIso)) / MS_PER_DAY);
}

export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  return sources.find((s) => s.id === sourceId) || null;
}

export function evaluateSourceFreshness(source, asOfDate = GUIDE_META.asOfDate, staleAfterDays = GUIDE_META.staleAfterDays) {
  if (!source) {
    return {
      status: 'unavailable',
      label: 'Missing source record',
      daysOld: null,
      warning: 'No official source record is linked. Treat this rule as unverified.',
      safeUrl: '',
    };
  }

  const safeUrl = safeHttpsUrl(source.url || '');

  if (source.dataStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Unavailable / link missing',
      daysOld: null,
      warning: source.notes || 'Official link is unavailable or missing. Verify directly with your municipality.',
      safeUrl: '',
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting notices',
      daysOld: source.lastVerifiedDate ? daysBetweenIso(source.lastVerifiedDate, asOfDate) : null,
      warning: source.notes || 'Conflicting official notices exist. Confirm directly with your municipal assessment office.',
      safeUrl,
    };
  }

  if (source.expiresOn && isValidIsoDate(source.expiresOn) && isValidIsoDate(asOfDate)) {
    if (daysBetweenIso(source.expiresOn, asOfDate) > 0) {
      return {
        status: 'expired',
        label: `Expired on ${source.expiresOn}`,
        daysOld: source.lastVerifiedDate ? daysBetweenIso(source.lastVerifiedDate, asOfDate) : null,
        warning: `This circular/window expired on ${source.expiresOn}. Do not rely on it as currently active.`,
        safeUrl,
      };
    }
  }

  if (source.dataStatus === 'expired') {
    return {
      status: 'expired',
      label: 'Expired',
      daysOld: source.lastVerifiedDate ? daysBetweenIso(source.lastVerifiedDate, asOfDate) : null,
      warning: source.notes || 'This rule or circular has expired.',
      safeUrl,
    };
  }

  if (!source.lastVerifiedDate) {
    return {
      status: 'unverified',
      label: 'Last-verified date missing',
      daysOld: null,
      warning: 'Verification date is missing. Confirm details directly on the official portal.',
      safeUrl,
    };
  }

  if (!isValidIsoDate(source.lastVerifiedDate) || !isValidIsoDate(asOfDate)) {
    return {
      status: 'unverified',
      label: 'Invalid verification date',
      daysOld: null,
      warning: 'Verification date could not be parsed cleanly. Verify directly on the official portal.',
      safeUrl,
    };
  }

  const daysOld = daysBetweenIso(source.lastVerifiedDate, asOfDate);

  if (daysOld < 0) {
    return {
      status: 'conflicting',
      label: 'Future verification date',
      daysOld,
      warning: `Source date (${source.lastVerifiedDate}) is after reference date (${asOfDate}). Re-check source metadata.`,
      safeUrl,
    };
  }

  if (daysOld > staleAfterDays || source.dataStatus === 'stale') {
    return {
      status: 'stale',
      label: `Stale (${daysOld} days old)`,
      daysOld,
      warning: `Last verified ${daysOld} days ago (threshold: ${staleAfterDays} days). Re-verify on the official municipal portal.`,
      safeUrl,
    };
  }

  if (source.dataStatus === 'unverified') {
    return {
      status: 'unverified',
      label: 'Verify current circular',
      daysOld,
      warning: source.notes || 'Top-level portal exists, but current FY rates/fees/deadlines must be verified on the active circular.',
      safeUrl,
    };
  }

  return {
    status: 'verified',
    label: `Verified (${daysOld}d ago)`,
    daysOld,
    warning: '',
    safeUrl,
  };
}

export function resolveMunicipalityProfile(municipalityId, profiles = MUNICIPALITY_PROFILES) {
  const match = profiles.find((p) => p.id === municipalityId);
  if (match) {
    return {
      profile: match,
      isFallback: match.assessmentSystem === 'unverified',
    };
  }
  const fallback = profiles.find((p) => p.id === 'other-unverified') || profiles[0];
  return {
    profile: fallback,
    isFallback: true,
  };
}

export function formatInr(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

export function computeAssessmentEstimate(input = {}, profile, sources = OFFICIAL_SOURCES) {
  const validation = validateAssessmentInput(input);
  const rulesSource = profile ? getSourceById(profile.rulesSourceId, sources) : null;
  const portalSource = profile ? getSourceById(profile.portalSourceId, sources) : null;
  const rulesFreshness = evaluateSourceFreshness(rulesSource);
  const portalFreshness = evaluateSourceFreshness(portalSource);

  const missingOrUnverifiedFields = [];
  const warnings = [...validation.warnings];
  const assumptions = [
    'This calculation uses ONLY the numbers you enter from your official demand notice or active municipal schedule — Civic Help Setu does not invent municipal tax rates.',
    'Final liability depends on local municipal cesses (education, library, water, drainage, fire, street lighting), rounding rules, arrears, and notified exemptions.',
    'Illustrative review only — never an official assessment order or legal opinion.',
  ];

  if (profile?.assessmentSystem === 'unverified') {
    warnings.push('Selected municipality is not mapped. Verify the exact formula printed on your local municipal bill before comparing totals.');
  }
  if (rulesFreshness.status !== 'verified') {
    warnings.push(`Rule source status: ${rulesFreshness.label}. ${rulesFreshness.warning}`);
  }
  if (portalFreshness.status === 'stale' || portalFreshness.status === 'unavailable') {
    warnings.push(`Portal source status: ${portalFreshness.label}. ${portalFreshness.warning}`);
  }

  if (!validation.valid) {
    return {
      status: 'invalid_input',
      errors: validation.errors,
      warnings,
      assumptions,
      missingOrUnverifiedFields,
      breakdown: null,
      formulaTrace: '',
      sources: { portalSource, rulesSource, portalFreshness, rulesFreshness },
    };
  }

  const area = parseFiniteNumber(input.areaSqFt);
  const baseRate = parseFiniteNumber(input.baseRateOrValue);
  const usageFactor = parseFiniteNumber(input.usageFactor);
  const ageFactor = parseFiniteNumber(input.ageFactor);
  const occupancyFactor = parseFiniteNumber(input.occupancyFactor);
  const taxRatePercent = parseFiniteNumber(input.taxRatePercent);
  const billedAnnualTax = parseFiniteNumber(input.billedAnnualTax);
  const claimedRebatePercent = parseFiniteNumber(input.claimedRebatePercent) ?? 0;

  if (baseRate === null) missingOrUnverifiedFields.push('Base unit rate / MRV / Ready Reckoner value per sq ft');
  if (taxRatePercent === null) missingOrUnverifiedFields.push('Applicable tax rate (%)');

  if (missingOrUnverifiedFields.length > 0) {
    return {
      status: 'missing_rate_input',
      errors: {},
      warnings: [
        ...warnings,
        'Rate inputs are missing. Civic Help Setu refuses to substitute guessed municipal rates. Enter the published rate from your official bill/circular or load the clearly labelled illustrative example.',
      ],
      assumptions,
      missingOrUnverifiedFields,
      breakdown: null,
      formulaTrace: '',
      sources: { portalSource, rulesSource, portalFreshness, rulesFreshness },
    };
  }

  const effUsage = usageFactor ?? 1;
  const effAge = ageFactor ?? 1;
  const effOccupancy = occupancyFactor ?? 1;

  if (usageFactor === null) {
    assumptions.push('Usage factor left blank — defaulted transparently to 1.0 (override with the factor printed on your bill).');
  }
  if (ageFactor === null) {
    assumptions.push('Age/depreciation factor left blank — defaulted transparently to 1.0 (override with the factor printed on your bill).');
  }
  if (occupancyFactor === null) {
    assumptions.push('Occupancy factor left blank — defaulted transparently to 1.0 (override with the factor printed on your bill).');
  }

  const annualMultiplier = profile?.assessmentSystem === 'arv' && profile?.id === 'tg-ghmc' ? 12 : 1;
  if (annualMultiplier === 12) {
    assumptions.push('GHMC MRV rate is multiplied by 12 months to derive Annual Rental Value (confirm against your PTIN demand notice).');
  }

  const taxableBaseValue = area * baseRate * annualMultiplier * effUsage * effAge * effOccupancy;
  const grossEstimatedTax = taxableBaseValue * (taxRatePercent / 100);
  const cappedRebatePercent = Math.min(Math.max(claimedRebatePercent, 0), 100);
  const estimatedRebateAmount = grossEstimatedTax * (cappedRebatePercent / 100);
  const netEstimatedTax = Math.max(0, grossEstimatedTax - estimatedRebateAmount);

  const formulaTrace =
    annualMultiplier === 12
      ? `${area} sq ft × ₹${baseRate} × 12 mo × ${effUsage} × ${effAge} × ${effOccupancy} = ₹${Math.round(taxableBaseValue)} → × ${taxRatePercent}% = ₹${Math.round(grossEstimatedTax)} − ${cappedRebatePercent}% rebate = ₹${Math.round(netEstimatedTax)}`
      : `${area} sq ft × ₹${baseRate} × ${effUsage} × ${effAge} × ${effOccupancy} = ₹${Math.round(taxableBaseValue)} → × ${taxRatePercent}% = ₹${Math.round(grossEstimatedTax)} − ${cappedRebatePercent}% rebate = ₹${Math.round(netEstimatedTax)}`;

  let difference = null;
  let varianceFlag = 'no_bill_entered';
  if (billedAnnualTax !== null) {
    difference = billedAnnualTax - netEstimatedTax;
    const pctDiff = netEstimatedTax > 0 ? Math.abs(difference) / netEstimatedTax : difference === 0 ? 0 : 1;
    if (Math.abs(difference) <= 100 || pctDiff <= 0.03) {
      varianceFlag = 'closely_aligned';
    } else if (difference > 0) {
      varianceFlag = 'bill_higher_than_estimate';
      warnings.push(
        `Your official bill (${formatInr(billedAnnualTax)}) is ${formatInr(difference)} higher than your user-entered estimate. Check unentered cesses, arrears, usage/area differences, or missed rebates before filing an objection.`,
      );
    } else {
      varianceFlag = 'bill_lower_than_estimate';
      warnings.push(
        `Your official bill (${formatInr(billedAnnualTax)}) is ${formatInr(Math.abs(difference))} lower than your estimate. Confirm whether a concession or older factor is already applied.`,
      );
    }
  }

  return {
    status: 'indicative_estimate',
    errors: {},
    warnings,
    assumptions,
    missingOrUnverifiedFields: [],
    breakdown: {
      areaSqFt: area,
      baseRateOrValue: baseRate,
      annualMultiplier,
      usageFactor: effUsage,
      ageFactor: effAge,
      occupancyFactor: effOccupancy,
      taxRatePercent,
      taxableBaseValue: Math.round(taxableBaseValue * 100) / 100,
      grossEstimatedTax: Math.round(grossEstimatedTax * 100) / 100,
      claimedRebatePercent: cappedRebatePercent,
      estimatedRebateAmount: Math.round(estimatedRebateAmount * 100) / 100,
      netEstimatedTax: Math.round(netEstimatedTax * 100) / 100,
      billedAnnualTax,
      difference: difference === null ? null : Math.round(difference * 100) / 100,
      varianceFlag,
    },
    formulaTrace,
    sources: { portalSource, rulesSource, portalFreshness, rulesFreshness },
  };
}

export function evaluateCategoryCorrection(input = {}, profile, asOfDate = GUIDE_META.asOfDate) {
  const validation = validateCategoryCorrectionInput(input);
  if (!validation.valid) {
    return { status: 'invalid_input', errors: validation.errors, selectedReasons: [], noticeWindow: null };
  }

  const sameCategory =
    input.currentCategory === input.claimedCategory &&
    (!Array.isArray(input.reasonIds) || input.reasonIds.length === 0);

  const selectedReasons = (Array.isArray(input.reasonIds) ? input.reasonIds : [])
    .map((id) => CATEGORY_CORRECTION_REASONS.find((r) => r.id === id))
    .filter(Boolean);

  let noticeWindow = {
    status: 'unknown_deadline',
    label: 'Verify notice deadline locally',
    detail: profile?.objectionWindowNote || 'Confirm the exact objection window printed on your official notice.',
    daysSinceNotice: null,
  };

  if (input.noticeDate && isValidIsoDate(input.noticeDate)) {
    const daysSince = daysBetweenIso(input.noticeDate, asOfDate);
    if (daysSince < 0) {
      noticeWindow = {
        status: 'invalid_date',
        label: 'Notice date is in the future',
        detail: `Entered date (${input.noticeDate}) is later than ${asOfDate}. Double-check the date printed on the notice.`,
        daysSinceNotice: daysSince,
      };
    } else if (profile?.standardObjectionWindowDays) {
      noticeWindow = {
        status: daysSince <= profile.standardObjectionWindowDays ? 'within_window' : 'possibly_late',
        label:
          daysSince <= profile.standardObjectionWindowDays
            ? `Within ${profile.standardObjectionWindowDays}-day indicative window`
            : `Beyond ${profile.standardObjectionWindowDays}-day indicative window`,
        detail: `${daysSince} days elapsed since notice date. Verify any holidays/extensions or condonation options on the official notice.`,
        daysSinceNotice: daysSince,
      };
    } else {
      noticeWindow = {
        status: 'unknown_deadline',
        label: `${daysSince} days since notice (deadline not verified)`,
        detail: profile?.objectionWindowNote || 'Municipal statutory objection window is not verified here — check the deadline printed on your notice immediately.',
        daysSinceNotice: daysSince,
      };
    }
  }

  return {
    status: sameCategory ? 'no_mismatch_selected' : 'correction_candidate',
    errors: {},
    sameCategory,
    selectedReasons,
    noticeWindow,
    summary: sameCategory
      ? 'Current and claimed categories match and no correction reason is selected. Choose at least one discrepancy (area, usage, occupancy, age, duplicate ID, or owner name) to build a correction case.'
      : `Prepared category/record correction guide from "${input.currentCategory}" to "${input.claimedCategory}" for ${profile?.shortName || 'selected municipality'}.`,
  };
}

export function discoverEligibleRebates(input = {}, profile, sources = OFFICIAL_SOURCES, asOfDate = GUIDE_META.asOfDate) {
  const rebates = Array.isArray(profile?.rebates) ? profile.rebates : [];
  const applicantRole = input.applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner';

  const evaluated = rebates.map((rebate) => {
    const source = getSourceById(rebate.sourceId, sources);
    const freshness = evaluateSourceFreshness(source, asOfDate);
    const requiredKeys = Array.isArray(rebate.eligibilityKeys) ? rebate.eligibilityKeys : [];

    if (rebate.dataStatus === 'expired' || freshness.status === 'expired') {
      return {
        ...rebate,
        source,
        freshness,
        eligibilityStatus: 'expired',
        reason: `This scheme is expired or superseded (${rebate.deadlineNote}). Do not plan your payment assuming it applies.`,
        roleNote: rebate.ownerOnly && applicantRole === 'authorised_representative'
          ? 'Even when active, owner-specific concessions typically require the owner’s signed declaration and eligibility proof.'
          : '',
      };
    }

    if (rebate.dataStatus === 'unavailable' || freshness.status === 'unavailable') {
      return {
        ...rebate,
        source,
        freshness,
        eligibilityStatus: 'unavailable',
        reason: 'Rebate rules are unavailable for this municipality. Verify directly on your local ULB portal.',
        roleNote: '',
      };
    }

    if (rebate.dataStatus === 'conflicting' || freshness.status === 'conflicting') {
      return {
        ...rebate,
        source,
        freshness,
        eligibilityStatus: 'verify_locally',
        reason: `Conflicting official notices are flagged (${rebate.deadlineNote}). Confirm directly at the municipal office before claiming.`,
        roleNote: '',
      };
    }

    const unmatched = requiredKeys.filter((key) => !input[key]);
    const isMatch = requiredKeys.length > 0 && unmatched.length === 0;
    const roleNote =
      rebate.ownerOnly && applicantRole === 'authorised_representative'
        ? 'Owner-only concession: an authorised representative can help prepare paperwork, but the owner’s personal eligibility proof and signed declaration are normally required.'
        : '';

    if (isMatch) {
      return {
        ...rebate,
        source,
        freshness,
        eligibilityStatus: freshness.status === 'stale' ? 'verify_locally' : 'potentially_eligible',
        reason:
          freshness.status === 'stale'
            ? 'Your answers match, but the source is stale (>180 days). Re-verify percentage, caps, and cut-off date on the official portal.'
            : 'Your answers match the general criteria. Because exact annual percentages/caps are unverified here, confirm on the active official circular before paying.',
        roleNote,
      };
    }

    return {
      ...rebate,
      source,
      freshness,
      eligibilityStatus: 'not_eligible',
      reason: `Does not match selected criteria: missing ${unmatched.join(', ')}.`,
      roleNote,
    };
  });

  const potentiallyEligibleCount = evaluated.filter((r) => r.eligibilityStatus === 'potentially_eligible').length;
  const verifyLocallyCount = evaluated.filter((r) => r.eligibilityStatus === 'verify_locally').length;

  return {
    items: evaluated,
    potentiallyEligibleCount,
    verifyLocallyCount,
    stackingWarning:
      'Rebate stacking caveat: Most Indian municipalities do NOT automatically stack multiple percentage rebates (for example, early-bird + senior citizen + green rebate). Confirm the stacking rule and maximum cap in the active official circular.',
  };
}

export function reconcilePayments(input = {}) {
  const validation = validateReconciliationInput(input);
  if (!validation.valid) {
    return {
      status: 'invalid_input',
      errors: validation.errors,
      summary: null,
      duplicateGroups: [],
      issues: [],
    };
  }

  const demandAmount = parseFiniteNumber(input.demandAmount) ?? 0;
  const arrearsAmount = parseFiniteNumber(input.arrearsAmount) ?? 0;
  const penaltyAmount = parseFiniteNumber(input.penaltyAmount) ?? 0;
  const totalPayable = demandAmount + arrearsAmount + penaltyAmount;
  const targetFY = String(input.targetFinancialYear || '').trim();
  const payments = Array.isArray(input.payments) ? input.payments : [];

  const issues = [];
  const validPayments = [];
  let invalidCount = 0;

  for (const p of payments) {
    const pv = validatePaymentEntry(p);
    if (!pv.valid) {
      invalidCount += 1;
      issues.push({
        type: 'invalid_receipt',
        severity: 'error',
        message: `Receipt "${redactSensitiveText(p.label || 'unnamed')}" has invalid fields and was excluded from totals.`,
      });
      continue;
    }
    validPayments.push({
      ...p,
      amountNum: parseFiniteNumber(p.amount),
      status: p.status || 'settled',
      financialYear: String(p.financialYear || '').trim(),
    });
  }

  const settledPayments = validPayments.filter((p) => p.status === 'settled');
  const pendingPayments = validPayments.filter((p) => p.status === 'pending' || p.status === 'unconfirmed');
  const failedOrReversed = validPayments.filter((p) => p.status === 'failed' || p.status === 'reversed');

  const settledMatchingFy = targetFY
    ? settledPayments.filter((p) => !p.financialYear || p.financialYear === targetFY)
    : settledPayments;
  const mismatchedFy = targetFY
    ? settledPayments.filter((p) => p.financialYear && p.financialYear !== targetFY)
    : [];

  if (mismatchedFy.length > 0) {
    issues.push({
      type: 'fy_mismatch',
      severity: 'warning',
      message: `${mismatchedFy.length} settled receipt(s) belong to a different financial year than ${targetFY} and were excluded from this year’s balance.`,
    });
  }

  // Detect probable duplicate payments (same amount + same date among settled/pending)
  const seenKeys = new Map();
  const duplicateGroups = [];
  for (const p of [...settledMatchingFy, ...pendingPayments]) {
    if (!p.date) continue;
    const key = `${p.amountNum.toFixed(2)}|${p.date}`;
    const list = seenKeys.get(key) || [];
    list.push(p);
    seenKeys.set(key, list);
  }
  for (const [key, group] of seenKeys.entries()) {
    if (group.length > 1) {
      const [amt, dt] = key.split('|');
      duplicateGroups.push({
        amount: Number(amt),
        date: dt,
        count: group.length,
        labels: group.map((g) => redactSensitiveText(g.label || 'receipt')),
      });
      issues.push({
        type: 'duplicate_suspected',
        severity: 'warning',
        message: `Possible duplicate payment detected: ${group.length} entries of ${formatInr(Number(amt))} on ${dt}. Verify bank debits and request municipal adjustment/refund if double-debited.`,
      });
    }
  }

  if (pendingPayments.length > 0) {
    issues.push({
      type: 'pending_settlement',
      severity: 'warning',
      message: `${pendingPayments.length} payment(s) marked pending/unconfirmed. Wait for bank settlement confirmation or raise a ledger credit ticket before paying again.`,
    });
  }

  if (failedOrReversed.length > 0) {
    issues.push({
      type: 'failed_or_reversed',
      severity: 'info',
      message: `${failedOrReversed.length} failed/reversed attempt(s) excluded from paid totals. Keep debit reversal proofs privately.`,
    });
  }

  const totalSettled = settledMatchingFy.reduce((sum, p) => sum + p.amountNum, 0);
  const totalPending = pendingPayments.reduce((sum, p) => sum + p.amountNum, 0);
  const balanceDue = totalPayable - totalSettled;

  let status;
  if (validPayments.length === 0) {
    status = totalPayable > 0 ? 'missing_receipt_data' : 'reconciled';
  } else if (invalidCount > 0) {
    status = 'conflicting_records';
  } else if (duplicateGroups.length > 0) {
    status = 'duplicate_suspected';
  } else if (pendingPayments.length > 0 && balanceDue > 0) {
    status = 'pending_settlement';
  } else if (Math.abs(balanceDue) < 1) {
    status = 'reconciled';
  } else if (balanceDue > 0) {
    status = 'shortfall';
  } else {
    status = 'overpaid_refund_candidate';
  }

  return {
    status,
    errors: {},
    duplicateGroups,
    issues,
    summary: {
      demandAmount,
      arrearsAmount,
      penaltyAmount,
      totalPayable,
      totalSettled,
      totalPending,
      balanceDue,
      settledCount: settledMatchingFy.length,
      pendingCount: pendingPayments.length,
      excludedCount: mismatchedFy.length + failedOrReversed.length + invalidCount,
    },
  };
}

export function buildEvidenceChecklist({ applicantRole = 'owner', workflow = 'formal_objection', checkedIds = [] } = {}, profile, sources = OFFICIAL_SOURCES) {
  const role = applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner';
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);

  const items = EVIDENCE_CHECKLIST_ITEMS.filter(
    (item) => item.roles.includes(role) && item.workflows.includes(workflow),
  ).map((item) => {
    const source = getSourceById(item.sourceId, sources);
    return {
      ...item,
      checked: checkedSet.has(item.id),
      source,
      freshness: evaluateSourceFreshness(source),
      municipalityNote: profile?.shortName || 'Verify with ULB',
    };
  });

  const requiredItems = items.filter((i) => i.required);
  const completedRequired = requiredItems.filter((i) => i.checked).length;

  return {
    applicantRole: role,
    workflow,
    items,
    totalCount: items.length,
    completedCount: items.filter((i) => i.checked).length,
    requiredCount: requiredItems.length,
    completedRequired,
    readinessPercent: requiredItems.length === 0 ? 100 : Math.round((completedRequired / requiredItems.length) * 100),
  };
}

export function buildObjectionDossierDraft(state = {}, profile, sources = OFFICIAL_SOURCES) {
  const roleLabel =
    state.applicantRole === 'authorised_representative'
      ? 'Authorised Representative (filing on behalf of assessed owner with written authorisation)'
      : 'Property Owner / Assessed Person';

  const portalSource = getSourceById(profile?.portalSourceId, sources);
  const safeNotes = redactSensitiveText(state.freeTextSummary || '', { max: 1200, multiline: true });
  const safeLabel = redactSensitiveText(state.propertyNickname || 'Assessed Urban Property (ID withheld for privacy)', {
    max: 120,
    multiline: false,
  });

  const lines = [
    'DRAFT FOR CITIZEN REVIEW ONLY — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY',
    '========================================================================',
    `Jurisdiction: ${profile?.state || 'Not selected'} — ${profile?.municipality || 'Not selected'}`,
    `Competent Authority: ${profile?.primaryAuthority || 'Verify local municipal assessor'}`,
    `Official Portal: ${safeHttpsUrl(portalSource?.url || '') || 'Unavailable — verify locally'}`,
    `Last Verified: ${portalSource?.lastVerifiedDate || 'Not verified'}`,
    `Applicant Role: ${roleLabel}`,
    `Property Label (Privacy-Safe): ${safeLabel}`,
    `Financial Year: ${state.financialYear || 'Not specified'}`,
    `Primary Workflow: ${state.workflow || 'formal_objection'}`,
    '',
    '1. Summary of Review / Discrepancy',
    safeNotes || '[Add plain-language grounds — omit Aadhaar, PAN, phone, email, bank account, UPI, or full PID/UPIC numbers.]',
  ];

  if (state.estimate?.breakdown) {
    const b = state.estimate.breakdown;
    lines.push(
      '',
      '2. User-Entered Calculation Comparison (Illustrative, Not Official)',
      `- Formula Trace: ${state.estimate.formulaTrace}`,
      `- Gross Estimated Tax: ${formatInr(b.grossEstimatedTax)}`,
      `- Claimed Rebate (${b.claimedRebatePercent}%): ${formatInr(b.estimatedRebateAmount)}`,
      `- Net Estimated Tax: ${formatInr(b.netEstimatedTax)}`,
      `- Billed Amount Entered: ${b.billedAnnualTax === null ? 'Not entered' : formatInr(b.billedAnnualTax)}`,
    );
  }

  if (state.reconciliation?.summary) {
    const s = state.reconciliation.summary;
    lines.push(
      '',
      '3. Payment Reconciliation Snapshot',
      `- Total Payable (Demand + Arrears + Penalty): ${formatInr(s.totalPayable)}`,
      `- Settled Receipts (Matched FY): ${formatInr(s.totalSettled)}`,
      `- Pending / Unconfirmed: ${formatInr(s.totalPending)}`,
      `- Balance Due / (Overpayment): ${formatInr(s.balanceDue)}`,
      `- Status: ${state.reconciliation.status}`,
    );
  }

  if (state.checklist?.items?.length) {
    lines.push('', '4. Evidence Checklist Prepared');
    for (const item of state.checklist.items) {
      lines.push(`- [${item.checked ? 'X' : ' '}] ${item.title}${item.required ? ' (Required)' : ' (Optional)'}`);
    }
  }

  if (state.applicantRole === 'authorised_representative') {
    lines.push(
      '',
      '5. Representative Authorisation Safeguard',
      '- Attach signed Letter of Authorisation / Power of Attorney / Board Resolution at official filing.',
      '- Confirm whether owner’s personal presence or notarisation is required by the municipality.',
      '- Refunds, if any, are normally credited only to the assessed owner/entity.',
    );
  }

  lines.push(
    '',
    'Next Step: Submit directly through the official municipal portal or ward assessment office and retain your dated acknowledgement slip/docket number.',
    'Disclaimer: Civic Help Setu is an independent informational guide and cannot file applications, guarantee outcomes, or provide legal representation.',
  );

  return lines.join('\n');
}

export function buildSourceCorrectionDraft(input = {}) {
  const validation = validateSourceCorrectionDraft(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: '' };
  }

  const safeSummary = redactSensitiveText(input.summary, { max: 1000, multiline: true });
  const safeUrl = input.officialUrl ? safeHttpsUrl(input.officialUrl) : 'Not provided';

  const draft = [
    'Source Data Correction Report (Civic Help Setu #7277)',
    `Jurisdiction: ${redactSensitiveText(input.jurisdiction, { max: 140, multiline: false })}`,
    `Issue Type: ${redactSensitiveText(input.issueType, { max: 80, multiline: false })}`,
    `Suggested Official URL: ${safeUrl}`,
    `Reported Date: ${GUIDE_META.asOfDate}`,
    '',
    'Details (Privacy-Redacted):',
    safeSummary,
    '',
    'Please verify against the active municipal circular before updating src/features/urbanPropertyTaxAssessmentObjectionGuide/catalog.js.',
  ].join('\n');

  return { valid: true, errors: {}, draft };
}

export function filterSourcesByStatus(sources = OFFICIAL_SOURCES, statusFilter = 'all', query = '', asOfDate = GUIDE_META.asOfDate) {
  const q = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => ({ source, freshness: evaluateSourceFreshness(source, asOfDate) }))
    .filter(({ source, freshness }) => {
      if (statusFilter !== 'all' && freshness.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return [source.title, source.authority, source.jurisdiction, source.notes, source.category]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(q));
    });
}

export function exportPaymentsCsv(payments = []) {
  const header = ['Label', 'Financial Year', 'Payment Date', 'Amount (INR)', 'Status', 'Note'];
  const rows = payments.map((p) => [
    escapeCsvCell(p.label || ''),
    escapeCsvCell(p.financialYear || ''),
    escapeCsvCell(p.date || ''),
    escapeCsvCell(p.amount ?? ''),
    escapeCsvCell(p.status || 'settled'),
    escapeCsvCell(p.note || ''),
  ]);
  return [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export function exportDossierJson(payload = {}) {
  const safePayload = {
    guide: GUIDE_META.id,
    ruleVersion: GUIDE_META.ruleVersion,
    exportedAt: GUIDE_META.asOfDate,
    disclaimer: GUIDE_META.disclaimer,
    jurisdiction: payload.municipalityId || '',
    applicantRole: payload.applicantRole || 'owner',
    workflow: payload.workflow || 'formal_objection',
    financialYear: payload.financialYear || '',
    summaryText: redactSensitiveText(payload.freeTextSummary || '', { max: 1200, multiline: true }),
    estimate: payload.estimate?.breakdown || null,
    reconciliation: payload.reconciliation?.summary || null,
    checkedEvidenceIds: Array.isArray(payload.checkedEvidenceIds) ? payload.checkedEvidenceIds : [],
  };
  return JSON.stringify(safePayload, null, 2);
}

export function computeWorkflowProgress({ municipalitySelected, roleSelected, estimateDone, rebatesReviewed, reconciliationDone, checklistReadiness }) {
  const checks = [
    Boolean(municipalitySelected),
    Boolean(roleSelected),
    Boolean(estimateDone),
    Boolean(rebatesReviewed),
    Boolean(reconciliationDone),
    checklistReadiness >= 100,
  ];
  const completed = checks.filter(Boolean).length;
  return {
    completed,
    total: checks.length,
    percent: Math.round((completed / checks.length) * 100),
  };
}
