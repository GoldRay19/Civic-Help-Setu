/**
 * @file plannerEngine.js
 * @description Pure domain logic for Issue #3307: Gratuity Eligibility, Calculation Inputs
 * and Non-Payment Complaint Planner.
 *
 * Enforces:
 * - Current Indian statutory baseline (Code on Social Security, 2020 effective 21 Nov 2025;
 *   Social Security (Central) Rules, 2026; legacy Payment of Gratuity Act, 1972 cross-references).
 * - Strict support gating: shows an indicative calculation ONLY when all required inputs and
 *   statutory rules are supported.
 * - Explicit non-binding estimate labeling and Competent Authority / NALSA legal-aid routing
 *   for disputed, short-paid, delayed, or unsupported claims.
 */

import {
  AUTHORITY_AND_LAW_RECORDS,
  CATALOG_REFERENCE_DATE,
  DEADLINE_CHECKLIST_ITEMS,
  DISPUTE_GROUNDS,
  ESCALATION_CONTACTS,
  ESTIMATE_AND_DISPUTE_GUARDRAIL,
  FRESHNESS_THRESHOLDS,
  JURISDICTION_PROFILES,
  MISSING_FIELD_LABEL,
  STATUTORY_FORMS,
  STATUTORY_LIMITS,
} from './catalog.js';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (Last verified >180 days ago — re-check official portal)',
  unverified: 'Unverified / Missing verification date',
});

/**
 * Checks whether a value is a strict YYYY-MM-DD calendar date.
 * @param {string | null | undefined} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Adds signed calendar days to a strict YYYY-MM-DD date in UTC.
 * @param {string} isoDate
 * @param {number} days
 * @returns {string | null}
 */
export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate) || !Number.isFinite(days)) return null;
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + Math.trunc(days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes signed day difference (endDate - startDate) for strict ISO dates.
 * @param {string | null | undefined} startDate
 * @param {string | null | undefined} endDate
 * @returns {number | null}
 */
export function diffDays(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null;
  const a = new Date(`${startDate}T00:00:00Z`).getTime();
  const b = new Date(`${endDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates source verification freshness relative to referenceDate.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateSourceFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
  const ageDays = diffDays(lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', label: FRESHNESS_LABELS.unverified, ageDays: null };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingDays) {
    return { status: 'fresh', label: FRESHNESS_LABELS.fresh, ageDays };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.staleDays) {
    return { status: 'aging', label: FRESHNESS_LABELS.aging, ageDays };
  }
  return { status: 'stale', label: FRESHNESS_LABELS.stale, ageDays };
}

function parseNonNegativeNumber(raw, { defaultZero = false } = {}) {
  if (raw === '' || raw === null || raw === undefined) {
    return defaultZero ? 0 : null;
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function parseStrictInt(raw, { min = 0, max = 999, defaultZero = false } = {}) {
  if (raw === '' || raw === null || raw === undefined) {
    return defaultZero ? 0 : null;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

function buildBlockedEstimateResult({
  status,
  headline,
  reasons,
  directToAuthorityAndLegalAid = false,
  authorityGuidance,
  wageBreakdown = null,
}) {
  return {
    status,
    showIndicativeCalculation: false,
    isEstimateOnly: true,
    isBindingCalculation: false,
    canAdjudicateClaim: false,
    estimateLabel:
      'INDICATIVE ESTIMATE WITHHELD — COMPLETE SUPPORTED INPUTS OR AUTHORITY REVIEW REQUIRED',
    headline,
    reasons,
    directToAuthorityAndLegalAid,
    authorityGuidance:
      authorityGuidance ||
      'For disputed, unsupported, or borderline claims, submit an application to the Competent Authority (Form VI / SAMADHAN) or Controlling Authority (Form N) and consult NALSA Free Legal Aid (15100).',
    wageBreakdown,
    serviceBreakdown: null,
    indicativeGratuityInr: null,
    unclampedAmountInr: null,
    cappedAtCeiling: false,
  };
}

function evaluateTenureWithSection54({
  requiredYears,
  years,
  months,
  parsedFinalDays,
  fourthYearMinDays,
  roundsUpOverSixMonths,
  fullEligibleBasis,
  roleLabel,
  shortfallGuidance,
}) {
  if (years >= requiredYears) {
    return {
      ok: true,
      countedYears: years + (roundsUpOverSixMonths ? 1 : 0),
      eligibilityBasis: fullEligibleBasis,
    };
  }
  const borderlineYear = requiredYears - 1;
  if (years === borderlineYear) {
    if (parsedFinalDays === null && months >= 6) {
      return {
        ok: false,
        blocked: buildBlockedEstimateResult({
          status: 'incomplete_or_invalid_inputs',
          headline: `Enter days actually worked in the ${requiredYears}th/final year to check the ${fourthYearMinDays}-day rule (Section 54)`,
          reasons: [
            `At ${borderlineYear} years and ${months} months, ${roleLabel} eligibility depends on whether you worked at least ${fourthYearMinDays} days (including sanctioned leave/lay-off) in the final 12-month period.`,
          ],
          directToAuthorityAndLegalAid: false,
        }),
      };
    }
    if (parsedFinalDays !== null && parsedFinalDays >= fourthYearMinDays) {
      return {
        ok: true,
        countedYears: requiredYears,
        eligibilityBasis: `Eligible via Section 54 deemed continuous service: ${borderlineYear} completed years + ${parsedFinalDays} days worked (>= ${fourthYearMinDays} days) completes year ${requiredYears}.`,
      };
    }
  }
  return {
    ok: false,
    blocked: buildBlockedEstimateResult({
      status: 'not_eligible_tenure',
      headline: `Not statutorily eligible: under ${requiredYears} years continuous service for ${roleLabel}`,
      reasons: [
        `${roleLabel} employees require ${requiredYears} years of continuous service (or ${borderlineYear} years + ${fourthYearMinDays} days actually worked under Section 54), unless death or disablement applies.`,
      ],
      directToAuthorityAndLegalAid: false,
      authorityGuidance: shortfallGuidance,
    }),
  };
}

/**
 * Evaluates gratuity eligibility, checks whether all required inputs and statutory rules
 * are supported, and returns an indicative calculation ONLY when fully supported.
 *
 * @param {object} [params]
 * @returns {object}
 */
export function evaluateGratuityEstimate({
  establishmentCoverage = 'covered_10_plus',
  employmentCategory = 'regular_employee',
  wageStructureType = 'monthly_rated_standard',
  separationReason = 'resignation',
  separationRegime = 'on_or_after_2025_11_21',
  completedYears = '',
  extraMonths = '0',
  extraDays = '0',
  workweekPattern = 'six_day',
  finalYearDaysWorked = '',
  breakInServiceStatus = 'none_or_statutory_leave',
  basicPlusDaInr = '',
  retainingAllowanceInr = '0',
  excludedAllowancesInr = '0',
  wageDisputeStatus = 'clear_payslip',
} = {}) {
  // 1. Validate completeness and numeric sanity of required inputs first
  const years = parseStrictInt(completedYears, { min: 0, max: 70 });
  const months = parseStrictInt(extraMonths, { min: 0, max: 11, defaultZero: true });
  const days = parseStrictInt(extraDays, { min: 0, max: 364, defaultZero: true });
  const basicPlusDa = parseNonNegativeNumber(basicPlusDaInr);
  const retainingAllowance = parseNonNegativeNumber(retainingAllowanceInr, { defaultZero: true });
  const excludedAllowances = parseNonNegativeNumber(excludedAllowancesInr, { defaultZero: true });
  const hasFinalDaysInput =
    finalYearDaysWorked !== '' &&
    finalYearDaysWorked !== null &&
    finalYearDaysWorked !== undefined;
  const parsedFinalDays = hasFinalDaysInput
    ? parseStrictInt(finalYearDaysWorked, { min: 0, max: 366 })
    : null;

  const missingErrors = [];
  if (establishmentCoverage === 'unknown' || !establishmentCoverage) {
    missingErrors.push(
      'Confirm whether the establishment employed 10 or more persons on any day in the preceding 12 months.',
    );
  }
  if (separationRegime === 'unknown' || !separationRegime) {
    missingErrors.push(
      'Select whether the separation occurred on/after 21 Nov 2025 (Code on Social Security) or before 21 Nov 2025 (legacy Payment of Gratuity Act).',
    );
  }
  if (years === null) {
    missingErrors.push('Enter completed years of continuous service as a whole number (0 or more).');
  }
  if (months === null) {
    missingErrors.push('Enter additional completed months between 0 and 11.');
  }
  if (days === null) {
    missingErrors.push('Enter remaining service days between 0 and 364.');
  }
  if (hasFinalDaysInput && parsedFinalDays === null) {
    missingErrors.push('Days actually worked in the final year must be an integer between 0 and 366.');
  }
  if (basicPlusDa === null || basicPlusDa <= 0) {
    missingErrors.push('Enter a positive last-drawn monthly Basic Pay + Dearness Allowance (DA) amount.');
  }
  if (retainingAllowance === null) {
    missingErrors.push('Retaining allowance must be 0 or a valid positive number.');
  }
  if (excludedAllowances === null) {
    missingErrors.push('Excluded allowances must be 0 or a valid positive number.');
  }

  if (missingErrors.length > 0) {
    return buildBlockedEstimateResult({
      status: 'incomplete_or_invalid_inputs',
      headline: 'Indicative calculation hidden: required inputs are incomplete or invalid',
      reasons: missingErrors,
      directToAuthorityAndLegalAid: false,
      authorityGuidance:
        'Fill in establishment coverage, applicable legal period, service duration, and payslip Basic + DA components to see whether an indicative estimate can be computed.',
    });
  }

  // 2. Check statutory coverage & supported-rule boundaries
  const unsupportedReasons = [];

  if (establishmentCoverage === 'under_10') {
    unsupportedReasons.push(
      'Establishments employing fewer than 10 persons throughout the preceding 12 months are generally outside mandatory gratuity coverage under Section 1(3) / First Schedule unless covered earlier or under a voluntary policy.',
    );
  }

  if (employmentCategory === 'govt_ccs_pension') {
    unsupportedReasons.push(
      'Central and State Government civil servants follow CCS (Pension) / State retirement gratuity rules rather than the private/industrial 15/26 formula under Chapter V of the Code on Social Security.',
    );
  } else if (employmentCategory === 'registered_apprentice') {
    unsupportedReasons.push(
      'Registered statutory apprentices (NAPS/NATS) hold trainee status under Section 18 of the Apprentices Act, 1961 and are generally excluded from gratuity unless covered by a subsequent employee contract.',
    );
  } else if (employmentCategory === 'outsourced_contract_uncertain') {
    unsupportedReasons.push(
      'Outsourced contractor staff are governed by contractor establishment coverage (10+ employees) and do NOT qualify under the principal employer 1-year Fixed-Term Employee rule; misclassification disputes require Competent Authority determination.',
    );
  } else if (employmentCategory === 'independent_consultant') {
    unsupportedReasons.push(
      'Consultant or freelancer engagements alleging disguised employment require Competent Authority / Labour Court adjudication on employer-employee relationship before gratuity can be computed.',
    );
  }

  if (wageStructureType === 'piece_rated') {
    unsupportedReasons.push(
      'Piece-rated employees require a 3-month preceding average of total wages excluding overtime (Section 53(2) first proviso) rather than a single monthly Basic + DA input.',
    );
  } else if (wageStructureType === 'seasonal_establishment') {
    unsupportedReasons.push(
      'Seasonal establishments pay 7 days’ wages per season actually worked (Section 53(2) second proviso), which is not represented by the standard 15/26 annual formula.',
    );
  } else if (wageStructureType === 'enhanced_company_scheme') {
    unsupportedReasons.push(
      'Employer better-terms or trust schemes (Section 53(5)) follow specific trust deed / award formulas that may exceed the ₹20,00,000 statutory cap.',
    );
  }

  if (separationReason === 'misconduct_forfeiture_alleged') {
    unsupportedReasons.push(
      'Where the employer alleges forfeiture for wilful damage/loss, riotous conduct, or moral turpitude (Section 53(6)), only the Competent / Controlling Authority can examine forfeiture validity and quantum.',
    );
  }

  if (separationReason === 'fte_contract_expiry' && employmentCategory !== 'fixed_term_employee') {
    unsupportedReasons.push(
      'Fixed-term contract completion was selected as separation reason, but employment category is not set to Direct Fixed-Term Employee (FTE). Align these inputs or verify contract classification.',
    );
  }

  if (
    employmentCategory === 'fixed_term_employee' &&
    separationRegime === 'before_2025_11_21' &&
    years < STATUTORY_LIMITS.standardContinuousYears
  ) {
    unsupportedReasons.push(
      'The statutory 1-year pro-rata gratuity rule for Fixed-Term Employees took effect on 21 November 2025 under the Code on Social Security, 2020. Pre-21 Nov 2025 fixed-term exits under 5 years require review of contract/award terms by the Competent Authority or legal aid.',
    );
  }

  if (breakInServiceStatus === 'unverified_break_in_service') {
    unsupportedReasons.push(
      'Disputed breaks in service, unapproved absences, or contested continuity cannot be resolved automatically; gather attendance logs and EPF records for Competent Authority adjudication.',
    );
  }

  if (wageDisputeStatus === 'disputed_components') {
    unsupportedReasons.push(
      'Disputed salary components (e.g., contested Basic vs Special Allowance split or mixed pre/post-Nov 2025 pay changes) require Competent Authority determination under Section 2(88).',
    );
  }

  const roundsUpOverSixMonths = months > 6 || (months === 6 && days > 0);
  if (
    separationReason === 'death_disablement' &&
    years === 0 &&
    !roundsUpOverSixMonths &&
    unsupportedReasons.length === 0
  ) {
    unsupportedReasons.push(
      'Minimum service tenure is waived for death or disablement, but for total service of 6 months or less, exact pro-rata / statutory payout calculation should be confirmed directly with the employer or Competent Authority.',
    );
  }

  if (unsupportedReasons.length > 0) {
    return buildBlockedEstimateResult({
      status: 'unsupported_or_disputed_rule',
      headline:
        'Indicative calculation withheld: scenario involves unsupported formula rules or disputed facts',
      reasons: unsupportedReasons,
      directToAuthorityAndLegalAid: true,
      authorityGuidance:
        'Because this case involves specialized statutory rules, non-standard wage/tenure structures, or a factual/legal dispute, do not rely on a generic calculator. File Form VI (SAMADHAN) / Form N before the Competent Authority or call NALSA Free Legal Aid at 15100.',
    });
  }

  // 3. Evaluate service-period eligibility & Section 54 240/190-day borderline requirement
  const fourthYearMinDays =
    workweekPattern === 'five_day_or_mine'
      ? STATUTORY_LIMITS.fiveDayOrMineFourthYearMinDays
      : STATUTORY_LIMITS.sixDayFourthYearMinDays;

  let eligibilityBasis;
  let countedYears;

  if (separationReason === 'death_disablement') {
    countedYears = years === 0 ? 1 : years + (roundsUpOverSixMonths ? 1 : 0);
    eligibilityBasis =
      'Eligible under Death / Disablement exception (minimum service requirement waived under Section 53(1) second proviso).';
  } else if (
    employmentCategory === 'fixed_term_employee' &&
    separationRegime === 'on_or_after_2025_11_21'
  ) {
    if (years >= STATUTORY_LIMITS.fteContinuousYears) {
      countedYears = years + (roundsUpOverSixMonths ? 1 : 0);
      eligibilityBasis =
        'Eligible as Direct Fixed-Term Employee completing at least 1 year of continuous service under Section 53(1) & (2).';
    } else if (parsedFinalDays !== null && parsedFinalDays >= fourthYearMinDays) {
      return buildBlockedEstimateResult({
        status: 'unsupported_or_disputed_rule',
        headline:
          'Borderline 1-year FTE deemed continuous service requires Competent Authority confirmation',
        reasons: [
          `You entered 0 completed calendar years with ${parsedFinalDays} days worked (meeting the ${fourthYearMinDays}-day threshold). Because partial-year FTE pro-rata eligibility below 12 calendar months depends on contract dates and Section 54 verification, confirm directly with the Competent Authority.`,
        ],
        directToAuthorityAndLegalAid: true,
      });
    } else {
      return buildBlockedEstimateResult({
        status: 'not_eligible_tenure',
        headline: 'Not statutorily eligible: under 1 year of service on Direct Fixed-Term Contract',
        reasons: [
          'Direct Fixed-Term Employees must complete at least 1 year of continuous service (unless death or disablement occurred) to qualify for pro-rata gratuity.',
        ],
        directToAuthorityAndLegalAid: false,
        authorityGuidance:
          'If your employer renewed sequential short fixed-term contracts or misclassified continuous work, seek legal review via NALSA (15100) or the Labour Authority.',
      });
    }
  } else {
    const isJournalist = employmentCategory === 'working_journalist';
    const tenureCheck = evaluateTenureWithSection54({
      requiredYears: isJournalist
        ? STATUTORY_LIMITS.workingJournalistContinuousYears
        : STATUTORY_LIMITS.standardContinuousYears,
      years,
      months,
      parsedFinalDays,
      fourthYearMinDays,
      roundsUpOverSixMonths,
      fullEligibleBasis: isJournalist
        ? 'Eligible as Working Journalist with at least 3 years of continuous service (Section 53(1) first proviso).'
        : 'Eligible under standard 5-year continuous service rule (Section 53(1) / PGA 1972 Section 4(1)).',
      roleLabel: isJournalist ? 'Working Journalist' : 'Standard',
      shortfallGuidance: isJournalist
        ? undefined
        : 'If your employer terminated employment just short of 5 years in bad faith or miscounted sanctioned leave/lay-off days, consult NALSA Free Legal Aid (15100) or the Labour Authority.',
    });
    if (!tenureCheck.ok) {
      return tenureCheck.blocked;
    }
    countedYears = tenureCheck.countedYears;
    eligibilityBasis = tenureCheck.eligibilityBasis;
  }

  // 4. Compute Wage Base (Section 2(88) 50% Exclusion Cap vs Legacy Section 2(s))
  const coreWagesInr = basicPlusDa + retainingAllowance;
  const totalRemunerationInr = coreWagesInr + excludedAllowances;
  let addBackApplied = false;
  let excessAddedBackInr = 0;
  let effectiveMonthlyWagesInr = coreWagesInr;

  if (separationRegime === 'on_or_after_2025_11_21') {
    const fiftyPercentLimitInr = totalRemunerationInr * STATUTORY_LIMITS.fiftyPercentExclusionCap;
    if (excludedAllowances > fiftyPercentLimitInr) {
      addBackApplied = true;
      excessAddedBackInr = Math.round((excludedAllowances - fiftyPercentLimitInr) * 100) / 100;
      effectiveMonthlyWagesInr = coreWagesInr + excessAddedBackInr;
    }
  }

  // 5. Compute Indicative Estimate with Statutory ₹20,00,000 Ceiling
  const rawExactAmount =
    (effectiveMonthlyWagesInr * STATUTORY_LIMITS.formulaMultiplierDays * countedYears) /
    STATUTORY_LIMITS.monthlyDivisorDays;
  const unclampedAmountInr = Math.round(rawExactAmount);
  const cappedAtCeiling = unclampedAmountInr > STATUTORY_LIMITS.statutoryCeilingInr;
  const indicativeGratuityInr = Math.min(unclampedAmountInr, STATUTORY_LIMITS.statutoryCeilingInr);

  return {
    status: 'supported_indicative_estimate',
    showIndicativeCalculation: true,
    isEstimateOnly: true,
    isBindingCalculation: false,
    canAdjudicateClaim: false,
    estimateLabel:
      'INDICATIVE ESTIMATE ONLY — NON-BINDING (VERIFY AGAINST PAYSLIPS & EMPLOYER / AUTHORITY ORDER)',
    headline: 'Statutorily Eligible Pattern (Indicative Calculation Supported)',
    reasons: [],
    directToAuthorityAndLegalAid: false,
    authorityGuidance:
      'If your employer delays payment past 30 days, disputes this wage base, or offers a lower amount, do not sign coerced waivers — file Form VI (SAMADHAN) / Form N before the Competent Authority or contact NALSA (15100).',
    serviceBreakdown: {
      rawYears: years,
      rawMonths: months,
      rawDays: days,
      finalYearDaysWorked: parsedFinalDays,
      fourthYearMinDays,
      roundsUpOverSixMonths,
      countedYears,
      eligibilityBasis,
    },
    wageBreakdown: {
      separationRegime,
      basicPlusDaInr: basicPlusDa,
      retainingAllowanceInr: retainingAllowance,
      coreWagesInr,
      excludedAllowancesInr: excludedAllowances,
      totalRemunerationInr,
      addBackApplied,
      excessAddedBackInr,
      effectiveMonthlyWagesInr,
    },
    formulaSummary: `(₹${effectiveMonthlyWagesInr.toLocaleString('en-IN')} × 15 × ${countedYears}) ÷ 26`,
    unclampedAmountInr,
    cappedAtCeiling,
    statutoryCeilingInr: STATUTORY_LIMITS.statutoryCeilingInr,
    indicativeGratuityInr,
  };
}

/**
 * Computes non-binding statutory timeline checkpoints from separation date and optional
 * application date for the deadline checklist.
 * @param {object} [params]
 * @returns {object}
 */
export function evaluateClaimTimelines({
  separationDate = '',
  applicationDate = '',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  if (!isValidIsoDate(separationDate)) {
    return {
      hasValidSeparationDate: false,
      message:
        'Enter your separation/superannuation date (YYYY-MM-DD) to view indicative statutory filing and 30-day payout checkpoints.',
      milestones: null,
    };
  }

  const employeeApplicationRecommendedBy = addDaysIso(
    separationDate,
    STATUTORY_LIMITS.employeeApplicationWindowDays,
  );
  const employerPayoutDeadline = addDaysIso(
    separationDate,
    STATUTORY_LIMITS.employerPaymentWindowDays,
  );
  const employerNoticeDeadline = isValidIsoDate(applicationDate)
    ? addDaysIso(applicationDate, STATUTORY_LIMITS.employerNoticeWindowDays)
    : null;
  const legacyFormNFromDay31 = addDaysIso(
    employerPayoutDeadline,
    STATUTORY_LIMITS.legacyFormNWindowDays,
  );
  const centralRulesFormViFromDay31 = addDaysIso(
    employerPayoutDeadline,
    STATUTORY_LIMITS.centralRulesFormViWindowDays,
  );

  const daysSinceSeparation = diffDays(separationDate, referenceDate);
  const daysPast30DayPayoutWindow = diffDays(employerPayoutDeadline, referenceDate);
  const past30DayPayoutWindow =
    daysPast30DayPayoutWindow !== null && daysPast30DayPayoutWindow > 0;
  const past180DaysFromDay31 =
    daysPast30DayPayoutWindow !== null &&
    daysPast30DayPayoutWindow > STATUTORY_LIMITS.centralRulesFormViWindowDays;
  const past90DaysFromDay31 =
    daysPast30DayPayoutWindow !== null &&
    daysPast30DayPayoutWindow > STATUTORY_LIMITS.legacyFormNWindowDays;

  return {
    hasValidSeparationDate: true,
    isEstimateOnly: true,
    daysSinceSeparation,
    daysPast30DayPayoutWindow,
    past30DayPayoutWindow,
    past90DaysFromDay31,
    past180DaysFromDay31,
    milestones: {
      separationDate,
      employeeApplicationRecommendedBy,
      employerNoticeDeadline,
      employerPayoutDeadline,
      legacyFormNFromDay31,
      centralRulesFormViFromDay31,
    },
    guidanceNote: past180DaysFromDay31
      ? 'More than 180 days have elapsed since the 30-day payout deadline. You can still file Form VI / legacy Form N before the Competent / Controlling Authority by attaching a written request for condonation of delay showing sufficient cause (e.g., medical hardship, employer assurances, or correspondence) — consult NALSA (15100) for assistance.'
      : past30DayPayoutWindow
        ? `The mandatory 30-day payout window elapsed on ${employerPayoutDeadline} (${daysPast30DayPayoutWindow} days overdue as of ${referenceDate}). Under Section 56(3), simple interest accrues from the date gratuity became payable unless the delay was employee-caused with prior written Authority permission.`
        : 'Track employer notice (Form V / Form L-M within 15 days of application) and payment within 30 days of becoming payable.',
  };
}

/**
 * Resolves an authority/law/demo catalog record with verified HTTPS URL and freshness metadata.
 * @param {object} record
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveAuthorityRecord(record, referenceDate = CATALOG_REFERENCE_DATE) {
  const urlCheck = isSafeAuthorityUrl(record.officialUrl);
  const freshness = evaluateSourceFreshness(record.lastVerifiedDate, referenceDate);
  return {
    ...record,
    publishedDateDisplay: isValidIsoDate(record.publishedDate)
      ? record.publishedDate
      : MISSING_FIELD_LABEL,
    urlCheck,
    safeOfficialUrl: urlCheck.valid ? urlCheck.normalizedUrl : null,
    freshness,
  };
}

/**
 * Filters authority/law/demo records by category, provenance type, freshness, and text query.
 * @param {object[]} [records]
 * @param {object} [filters]
 * @returns {object[]}
 */
export function filterAuthorityRecords(
  records = AUTHORITY_AND_LAW_RECORDS.map((r) => resolveAuthorityRecord(r)),
  { category = 'all', provenanceType = 'all', freshness = 'all', query = '' } = {},
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return records.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (provenanceType !== 'all' && item.provenanceType !== provenanceType) return false;
    if (freshness !== 'all' && item.freshness?.status !== freshness) return false;
    if (normalizedQuery) {
      const haystack = [
        item.title,
        item.summary,
        item.ruleReference,
        item.portalAuthority,
        item.category,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Resolves statutory forms with verified HTTPS authority links.
 * @returns {object[]}
 */
export function resolveStatutoryForms() {
  return STATUTORY_FORMS.map((form) => {
    const urlCheck = isSafeAuthorityUrl(form.authorityLink);
    return {
      ...form,
      safeAuthorityUrl: urlCheck.valid ? urlCheck.normalizedUrl : null,
    };
  });
}

/**
 * Resolves deadline checklist items with verified HTTPS source links.
 * @returns {object[]}
 */
export function resolveDeadlineChecklist() {
  return DEADLINE_CHECKLIST_ITEMS.map((item) => {
    const urlCheck = isSafeAuthorityUrl(item.sourceUrl);
    return {
      ...item,
      safeSourceUrl: urlCheck.valid ? urlCheck.normalizedUrl : null,
    };
  });
}

/**
 * Resolves a jurisdiction profile with verified HTTPS URLs and explicit fallback flag.
 * @param {string} [jurisdictionId]
 * @returns {object}
 */
export function resolveJurisdictionProfile(jurisdictionId = 'central_sphere') {
  const profile =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) || JURISDICTION_PROFILES[0];
  const primaryCheck = isSafeAuthorityUrl(profile.primaryPortalUrl);
  const secondaryCheck = isSafeAuthorityUrl(profile.secondaryPortalUrl);
  return {
    ...profile,
    safePrimaryPortalUrl: primaryCheck.valid ? primaryCheck.normalizedUrl : null,
    safeSecondaryPortalUrl: secondaryCheck.valid ? secondaryCheck.normalizedUrl : null,
    isFallbackUnavailable: Boolean(profile.isFallback || !primaryCheck.valid),
  };
}

/**
 * Filters authority escalation contacts by jurisdiction, category, and search query.
 * @param {object} [filters]
 * @returns {object[]}
 */
export function filterEscalationContacts({
  jurisdictionId = 'central_sphere',
  category = 'all',
  query = '',
} = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return ESCALATION_CONTACTS.map((contact) => {
    const urlCheck = isSafeAuthorityUrl(contact.officialUrl);
    return {
      ...contact,
      safeOfficialUrl: urlCheck.valid ? urlCheck.normalizedUrl : null,
    };
  }).filter((contact) => {
    if (
      jurisdictionId &&
      Array.isArray(contact.jurisdictionIds) &&
      !contact.jurisdictionIds.includes(jurisdictionId)
    ) {
      return false;
    }
    if (category !== 'all' && contact.category !== category) return false;
    if (normalizedQuery) {
      const haystack = [contact.name, contact.authority, contact.whenToUse, contact.helpline]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Validates the user's non-payment / short-payment complaint preparation draft.
 * @param {object} draft
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateClaimDraft(draft = {}) {
  const errors = [];
  const establishmentContext = String(draft.establishmentContext || '').trim();
  const factualSummary = String(draft.factualSummary || '').trim();
  const requestedRelief = String(draft.requestedRelief || '').trim();

  if (establishmentContext.length < 3) {
    errors.push('Specify your establishment sector/city or role context (at least 3 characters, without personal phone/email/IDs).');
  }
  if (factualSummary.length < 15) {
    errors.push('Provide at least 15 characters summarizing separation dates, application/Form IV status, and unpaid/disputed gratuity facts.');
  }

  const combinedText = [establishmentContext, factualSummary, requestedRelief].join(' ');
  const piiCheck = scanSensitiveInput(combinedText);
  if (piiCheck.hasSensitive) {
    errors.push(
      `Remove sensitive personal or financial identifiers (${piiCheck.categories.join(', ')}) before generating a local brief. Attach bank/UAN/Aadhaar documents only inside official .gov.in portals.`,
    );
  }

  const unsafeCheck = scanUnsafeClaims(combinedText);
  if (unsafeCheck.hasUnsafeClaim) {
    errors.push(...unsafeCheck.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a privacy-scrubbed, source-cited Gratuity Claim & Dispute Preparation Brief.
 * @param {object} draft
 * @param {object} [estimateResult]
 * @param {object} [jurisdictionProfile]
 * @returns {string}
 */
export function buildComplaintBrief(draft = {}, estimateResult = null, jurisdictionProfile = null) {
  const profile = jurisdictionProfile || resolveJurisdictionProfile('central_sphere');
  const resolvedChecklist = resolveDeadlineChecklist();
  const checkedIds = Array.isArray(draft.checkedItemIds) ? draft.checkedItemIds : [];
  const checkedItems = resolvedChecklist.filter((item) => checkedIds.includes(item.id));
  const selectedGroundLabels = DISPUTE_GROUNDS.filter((g) =>
    (draft.selectedGrounds || []).includes(g.id),
  ).map((g) => g.label);

  const estimateSection =
    estimateResult && estimateResult.showIndicativeCalculation
      ? [
          `INDICATIVE ESTIMATE STATUS: ${estimateResult.estimateLabel}`,
          `Formula Applied: ${estimateResult.formulaSummary}`,
          `Indicative Amount (Non-Binding): ₹${estimateResult.indicativeGratuityInr.toLocaleString('en-IN')}${
            estimateResult.cappedAtCeiling ? ' (Capped at ₹20,00,000 statutory ceiling)' : ''
          }`,
          `Service Basis: ${estimateResult.serviceBreakdown.eligibilityBasis}`,
        ]
      : [
          'INDICATIVE ESTIMATE STATUS: WITHHELD / REQUIRES COMPETENT AUTHORITY DETERMINATION',
          `Reason: ${estimateResult?.headline || 'Unsupported rule, incomplete inputs, or disputed claim routed to Competent Authority.'}`,
        ];

  const lines = [
    'GRATUITY CLAIM, DELAY INTEREST & COMPETENT AUTHORITY PREPARATION BRIEF',
    '======================================================================',
    `Jurisdiction Sphere: ${profile.name}`,
    `Competent / Controlling Authority: ${profile.competentAuthorityTitle}`,
    `Role / Establishment Context: ${redactSensitiveText(draft.establishmentContext || '')}`,
    `Separation / Notice Reference Period: ${redactSensitiveText(draft.separationPeriod || 'Not specified')}`,
    '',
    'ESTIMATE & NON-ADJUDICATION NOTICE:',
    ESTIMATE_AND_DISPUTE_GUARDRAIL,
    '',
    ...estimateSection,
    '',
    'CLAIM / DISPUTE GROUNDS SELECTED:',
    ...(selectedGroundLabels.length
      ? selectedGroundLabels.map((label) => `- ${label}`)
      : ['- None selected']),
    '',
    'FACTUAL CHRONOLOGY & DISCREPANCY SUMMARY (PII-SCRUBBED):',
    redactSensitiveText(draft.factualSummary || ''),
    '',
    'RELIEF / DIRECTION REQUESTED:',
    redactSensitiveText(
      draft.requestedRelief ||
        'Request determination and payment of statutory gratuity under Section 53 & 56 of the Code on Social Security, 2020 (or legacy Payment of Gratuity Act, 1972 where applicable), together with simple interest beyond the 30-day statutory window.',
    ),
    '',
    'STATUTORY FORM SEQUENCE:',
    '- Employer Application: Form IV (Social Security Central Rules, 2026) / legacy Form I, J, or K',
    '- Employer Notice: Form V (within 15 days) / legacy Form L or Form M',
    '- Authority Direction: Form VI (within 180 days) / legacy Form N (within 90 days; condonable)',
    '',
    'CHECKED DEADLINE & EVIDENCE ITEMS:',
    ...(checkedItems.length
      ? checkedItems.map(
          (item) =>
            `- [${item.stage}] ${item.label} (${item.deadlineWindow}) | Ref: ${item.documentRef}${item.safeSourceUrl ? ` (${item.safeSourceUrl})` : ''}`,
        )
      : ['- No checklist items checked yet']),
    '',
    'COMPETENT AUTHORITY & LEGAL AID CHANNELS:',
    ...(profile.safePrimaryPortalUrl
      ? [`- Primary Authority Portal: ${profile.safePrimaryPortalUrl}`]
      : ['- Primary State Portal: Verify your State Labour Commissioner office via https://labour.gov.in/']),
    ...(profile.safeSecondaryPortalUrl
      ? [`- Secondary / National Portal: ${profile.safeSecondaryPortalUrl}`]
      : []),
    '- Online Central Gratuity Claims (SAMADHAN): https://samadhan.labour.gov.in/',
    '- Free Legal Aid (NALSA Helpline): 15100 (https://nalsa.gov.in/)',
    '- Central Grievance Follow-Up (CPGRAMS): https://pgportal.gov.in/',
    '',
    'NOTE: Prepared locally in your browser. Attach payslips, appointment/relieving letters, Form IV/I proof, and bank statements only inside official .gov.in portals or before the Competent Authority.',
  ];

  return lines.join('\n');
}

/**
 * Exports official portal/law catalog records as CWE-1236-neutralized CSV.
 * @param {object[]} records
 * @returns {string}
 */
export function exportAuthorityCatalogToCsv(records = []) {
  const headers = [
    'ID',
    'Title',
    'Category',
    'Provenance',
    'Rule Reference',
    'Published Date',
    'Last Verified Date',
    'Freshness',
    'Official URL',
    'Authority',
  ];
  const rows = [headers.map((h) => sanitizeCsvCell(h)).join(',')];
  for (const item of records) {
    const resolved = item.freshness ? item : resolveAuthorityRecord(item);
    rows.push(
      [
        resolved.id,
        resolved.title,
        resolved.category,
        resolved.provenanceType,
        resolved.ruleReference,
        resolved.publishedDateDisplay,
        resolved.lastVerifiedDate,
        resolved.freshness?.status,
        resolved.safeOfficialUrl || 'URL unavailable',
        resolved.portalAuthority,
      ]
        .map((cell) => sanitizeCsvCell(cell))
        .join(','),
    );
  }
  return rows.join('\n');
}
