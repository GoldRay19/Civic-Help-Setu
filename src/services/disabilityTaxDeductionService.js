/**
 * @file disabilityTaxDeductionService.js
 * @description Tax-year-specific domain logic, provenance checks, staleness detection,
 * jurisdiction filtering, localization fallback, and privacy safeguards for the
 * Disability Tax Deduction and Filing Document Preparation Assistant (#3740).
 */

import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions.js';
import {
  DISABILITY_TAX_RULES,
  NON_FILING_DISCLAIMER,
  STALE_SOURCE_MAX_AGE_DAYS,
  TAX_JURISDICTION_RECORDS,
  TAX_RULE_STATUSES,
  TAX_YEAR_OPTIONS,
} from '../data/disabilityTaxDeductionData.js';
import { matchesJurisdiction, validateJurisdiction } from './jurisdictionService.js';
import { safeHttpUrl } from '../utils/safeContent.js';
import { isSensitiveShareText, normalizeSearchQuery } from '../utils/searchParams.js';

export { NON_FILING_DISCLAIMER };

export const PRIVATE_TAX_DATA_NOTICE =
  'Your checklist ticks, filing stage, private prep notes, and income-band selections stay on this device (only when storage consent is enabled) and are never placed in shareable URLs, public maps, or analytics.';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const EXTRA_SENSITIVE_TAX_PATTERNS = [
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/i, // IFSC code
  /\b[A-Z]{2}\d{14,18}\b/i, // UDID card number format
  /\b(?:udid|aadhaar|aadhar|pan|tan|ifsc|account|acct|bank|passbook|itr|acknowledgement|acknowledgment|ack|arn)\s*[:#=-]?\s*(?=[\w-]*\d)[A-Z0-9-]{4,}/i,
];

export function hasSensitivePersonalData(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (isSensitiveShareText(value)) return true;
  return EXTRA_SENSITIVE_TAX_PATTERNS.some((pattern) => pattern.test(value));
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

export function getVerificationAgeDays(lastVerifiedAt, referenceDate = new Date()) {
  if (!isValidIsoDate(lastVerifiedAt)) return null;
  const verifiedMs = Date.parse(`${lastVerifiedAt}T00:00:00Z`);
  const refDate =
    referenceDate instanceof Date
      ? referenceDate
      : isValidIsoDate(referenceDate)
        ? new Date(`${referenceDate}T00:00:00Z`)
        : new Date(referenceDate);
  if (Number.isNaN(refDate.getTime())) return null;
  const refDayMs = Date.UTC(refDate.getUTCFullYear(), refDate.getUTCMonth(), refDate.getUTCDate());
  return Math.floor((refDayMs - verifiedMs) / 86400000);
}

export function isSourceStale(
  lastVerifiedAt,
  referenceDate = new Date(),
  maxAgeDays = STALE_SOURCE_MAX_AGE_DAYS
) {
  const ageDays = getVerificationAgeDays(lastVerifiedAt, referenceDate);
  if (ageDays === null) return true;
  if (ageDays < 0) return false;
  return ageDays > maxAgeDays;
}

export function getEffectiveTaxRuleState(
  record,
  referenceDate = new Date(),
  maxAgeDays = STALE_SOURCE_MAX_AGE_DAYS
) {
  const status = TAX_RULE_STATUSES.includes(record?.status) ? record.status : 'unavailable';
  const ageDays = getVerificationAgeDays(record?.lastVerifiedAt, referenceDate);
  const stale = isSourceStale(record?.lastVerifiedAt, referenceDate, maxAgeDays);
  const hasSafeSource = Boolean(safeHttpUrl(record?.officialSourceUrl));
  const isActive = status === 'active';
  const canShowVerifiedDetails = isActive && !stale && hasSafeSource;

  let transparencyNotice = '';
  if (!hasSafeSource) {
    transparencyNotice =
      'Unverified source link: Official HTTPS source URL is missing or invalid. Confirm directly on incometax.gov.in.';
  } else if (status === 'expired') {
    transparencyNotice =
      'Expired: This filing window or past-year rule has expired. Verify active Assessment Year / Tax Year provisions on incometax.gov.in.';
  } else if (status === 'paused') {
    transparencyNotice =
      'Paused: This workflow or filing route is paused or subject to automated mismatch holds. Confirm active CPC / ITR requirements on incometax.gov.in.';
  } else if (status === 'unavailable') {
    transparencyNotice =
      'Unavailable: Verified local schedule or portal information is currently unavailable for this item.';
  } else if (status === 'awaiting_verification') {
    transparencyNotice =
      'Unverified / Awaiting verification: Subordinate form codes or local schedules are awaiting confirmation against a published official notice.';
  } else if (stale) {
    transparencyNotice =
      'Needs re-verification: Source verification is older than 180 days. Confirm current limits and ITR rules on incometax.gov.in before filing.';
  }

  const effectiveLabel = !hasSafeSource
    ? 'unavailable'
    : stale && isActive
      ? 'awaiting_reverification'
      : status;

  return {
    status,
    effectiveLabel,
    isStale: stale,
    ageDays,
    hasSafeSource,
    canShowVerifiedDetails,
    transparencyNotice,
  };
}

export function validateTaxRuleProvenance(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Missing record id');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string') {
    errors.push('Missing issuingAuthority');
  }
  if (!safeHttpUrl(record.officialSourceUrl)) {
    errors.push('Invalid or non-HTTPS officialSourceUrl');
  }
  if (record.publicationDate !== null && !isValidIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be YYYY-MM-DD or null');
  }
  if (record.effectiveDate !== null && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be YYYY-MM-DD or null');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be YYYY-MM-DD');
  }
  if (!TAX_RULE_STATUSES.includes(record.status)) {
    errors.push('Invalid status');
  }
  const jErrors = validateJurisdiction(record.jurisdiction);
  if (jErrors.length > 0) {
    errors.push(`Invalid jurisdiction: ${jErrors.join(', ')}`);
  }
  return { valid: errors.length === 0, errors };
}

export function evaluateDisabilityTaxPreparedness({
  taxYearId = 'AY_2026_27',
  claimRole = '',
  disabilitySeverity = '',
  certificateStatus = 'unsure',
  residentialStatus = 'resident',
  taxRegime = 'old_regime',
  salariedCommuteAllowance = 'no',
  incomeLiabilityBand = 'unsure',
} = {}) {
  const selectedYear = TAX_YEAR_OPTIONS.find((y) => y.id === taxYearId);
  if (!selectedYear) {
    return {
      status: 'invalid',
      eligibleForSectionDeduction: false,
      validationError: 'Select a valid Assessment Year or Tax Year.',
      headline: 'Unrecognized tax year',
      explanation: 'Choose a listed Assessment Year or Tax Year.',
      statutoryProvision: '',
      flatDeductionLimit: null,
      transportAllowanceNote: '',
      cashBenefitReminder: '',
      caveats: [],
      nextSteps: [],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  if (!claimRole) {
    return {
      status: 'incomplete',
      eligibleForSectionDeduction: null,
      validationError: 'Select whether the deduction is for yourself (80U/154) or a dependant (80DD/127).',
      headline: 'Select claim role above',
      explanation: 'Specify whether the taxpayer or a dependant has the certified disability.',
      statutoryProvision: '',
      flatDeductionLimit: null,
      transportAllowanceNote: '',
      cashBenefitReminder: '',
      caveats: [],
      nextSteps: [],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  if (!disabilitySeverity) {
    return {
      status: 'incomplete',
      eligibleForSectionDeduction: null,
      validationError: 'Select the certified disability severity tier.',
      headline: 'Select disability severity above',
      explanation: 'Flat statutory limits depend on whether disability is 40%–79% or 80%+ (severe).',
      statutoryProvision: '',
      flatDeductionLimit: null,
      transportAllowanceNote: '',
      cashBenefitReminder: '',
      caveats: [],
      nextSteps: [],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  const is2025Act = taxYearId === 'TAX_YEAR_2026_27';
  const sectionLabel =
    claimRole === 'self_80u'
      ? is2025Act
        ? 'Section 154, Income-tax Act, 2025 (formerly Section 80U)'
        : 'Section 80U, Income-tax Act, 1961'
      : claimRole === 'dependant_80dd'
        ? is2025Act
          ? 'Section 127, Income-tax Act, 2025 (formerly Section 80DD)'
          : 'Section 80DD, Income-tax Act, 1961'
        : is2025Act
          ? 'Section 154 (self) or Section 127 (dependant), Income-tax Act, 2025'
          : 'Section 80U (self) or Section 80DD (dependant), Income-tax Act, 1961';

  const transportAllowanceNote =
    salariedCommuteAllowance === 'yes'
      ? 'Salaried Transport Allowance up to ₹3,200/month (₹38,400/year) u/s 10(14)(ii) read with Rule 2BB applies to blind, deaf & dumb, or lower-extremity orthopaedically disabled employees under BOTH Old and New Tax Regimes (check Form 16 Part B).'
      : '';

  const cashBenefitReminder =
    incomeLiabilityBand === 'below_tax_threshold'
      ? 'Because your taxable income is already below the zero-tax / Section 87A rebate threshold, a tax deduction produces ₹0 cash refund. Check Caregiver Benefits Directory or Niramaya Health Insurance Guide on Civic Help Setu for direct social-protection schemes.'
      : 'Remember: a tax deduction reduces taxable income (saving only your marginal tax slab % + cess), NOT a ₹75,000 or ₹1,25,000 cash grant.';

  if (selectedYear.status === 'expired') {
    return {
      status: 'expired_tax_year',
      eligibleForSectionDeduction: false,
      validationError: '',
      headline: `${selectedYear.label}: Regular filing window has expired`,
      explanation: selectedYear.note,
      statutoryProvision: sectionLabel,
      flatDeductionLimit: null,
      transportAllowanceNote,
      cashBenefitReminder,
      caveats: [
        'Original, belated u/s 139(4), and revised u/s 139(5) filing windows for AY 2023-24 have closed.',
        'Section 139(8A) Updated Return cannot be used to claim a tax refund or increase an existing refund.',
      ],
      nextSteps: [
        'Select AY 2025-26, AY 2026-27, or Tax Year 2026-27 for active filing guidance.',
        'Check official CBDT Section 119(2)(b) condonation or rectification rules on incometax.gov.in if an existing assessment is open.',
      ],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  if (residentialStatus === 'non_resident') {
    return {
      status: 'not_eligible_non_resident',
      eligibleForSectionDeduction: false,
      validationError: '',
      headline: 'Not eligible for 80U / 80DD / 154 / 127 as a Non-Resident',
      explanation:
        'Indian income-tax disability deductions under Sections 80U/80DD (1961 Act) and Sections 154/127 (2025 Act) apply only to Resident individuals (and Resident HUFs for 80DD/127).',
      statutoryProvision: sectionLabel,
      flatDeductionLimit: '₹0 (Non-Resident ineligible)',
      transportAllowanceNote,
      cashBenefitReminder,
      caveats: ['Verify residential status under Section 6 for the relevant financial year before filing.'],
      nextSteps: ['Confirm residential status using the official Income Tax Department residential status rules.'],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  if (disabilitySeverity === 'below_40') {
    return {
      status: 'not_eligible_below_benchmark',
      eligibleForSectionDeduction: false,
      validationError: '',
      headline: 'Disability below 40% is not eligible for Section 80U / 80DD',
      explanation:
        'Statutory disability deductions require at least 40% certified disability under Rule 11A / RPwD framework.',
      statutoryProvision: sectionLabel,
      flatDeductionLimit: '₹0 (Requires ≥40% certified disability)',
      transportAllowanceNote,
      cashBenefitReminder,
      caveats: [
        'If paying actual medical expenses for a listed specified ailment under Rule 11DD, separately verify Section 80DDB rules (Old Regime only).',
      ],
      nextSteps: [
        'Verify medical board assessment percentage on your Disability Certificate / UDID record.',
      ],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  const flatDeductionLimit =
    disabilitySeverity === 'severe_80_plus'
      ? '₹1,25,000 flat deduction (Severe Disability ≥ 80%)'
      : disabilitySeverity === 'benchmark_40_79'
        ? '₹75,000 flat deduction (Disability 40% to < 80%)'
        : '₹75,000 (40%–<80%) or ₹1,25,000 (80%+) depending on certified percentage';

  if (taxRegime === 'new_regime') {
    return {
      status: 'disallowed_in_new_regime',
      eligibleForSectionDeduction: false,
      validationError: '',
      headline: 'Section 80U / 80DD (154 / 127) are NOT allowed in the New Tax Regime',
      explanation:
        'Under the default New Tax Regime (Section 115BAC / default regime), Chapter VI-A disability deductions are disallowed. You must compare total tax under both regimes and opt out into the Old / non-default regime if it lowers your total tax.',
      statutoryProvision: sectionLabel,
      flatDeductionLimit: `₹0 in New Regime (would be ${flatDeductionLimit} in Old Regime)`,
      transportAllowanceNote,
      cashBenefitReminder,
      caveats: [
        'Do not automatically switch to the Old Regime without comparing total tax—lower New Regime slab rates may still result in lower tax.',
        'If you have business/professional income, opting out generally requires Form 10-IEA before the due date.',
      ],
      nextSteps: [
        'Run the official Income Tax Calculator on incometax.gov.in comparing Old vs New Regime.',
        'If salaried and eligible under Rule 2BB, check Form 16 Part B for the ₹3,200/month Transport Allowance exemption.',
      ],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  const caveats = [
    'Deduction applies to taxable income under the Old / non-default regime ONLY; it is not a cash payout.',
    claimRole === 'dependant_80dd'
      ? 'Non-duplication rule: Section 80DD/127 cannot be claimed if the dependant claims Section 80U/154 in their own tax return.'
      : 'Non-duplication rule: If you claim Section 80U/154 for yourself, no family member may claim Section 80DD/127 for you.',
  ];
  if (is2025Act) {
    caveats.push(
      'Income-tax Act, 2025 transition: Subordinate 2026 Rule/Form numbers replacing Form 10-IA are still awaiting live CBDT verification.'
    );
  }

  if (certificateStatus === 'none' || certificateStatus === 'expired_temporary') {
    return {
      status: 'certificate_prerequisite_needed',
      eligibleForSectionDeduction: null,
      validationError: '',
      headline:
        certificateStatus === 'expired_temporary'
          ? 'Renew expired temporary disability certificate / Form 10-IA before claiming'
          : 'Obtain Form 10-IA / Rule 11A Medical Certificate before filing',
      explanation:
        certificateStatus === 'expired_temporary'
          ? 'A temporary certificate past its reassessment date cannot substantiate a deduction for later years until renewed by the notified medical authority.'
          : 'Even though disability percentage may qualify, a valid Form 10-IA / prescribed Rule 11A medical certificate from a Government Civil Surgeon/CMO or notified specialist is mandatory.',
      statutoryProvision: sectionLabel,
      flatDeductionLimit,
      transportAllowanceNote,
      cashBenefitReminder,
      caveats,
      nextSteps: [
        'Use the UDID & Disability Certificate Journey Navigator (/udid-journey-navigator) to prepare your medical board application.',
        'Request Form 10-IA signed by the notified Rule 11A medical authority at a Government hospital.',
      ],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  if (certificateStatus === 'udid_only_no_10ia') {
    return {
      status: 'confirm_form_10ia_details',
      eligibleForSectionDeduction: true,
      validationError: '',
      headline: 'Likely eligible in Old Regime — verify Form 10-IA / ITR particulars',
      explanation:
        'A UDID card confirms RPwD Act benchmark disability, but the Income Tax e-filing utility often requires Form 10-IA medical authority particulars (certificate date, number, issuing authority). Verify whether a fresh Form 10-IA is needed before filing.',
      statutoryProvision: sectionLabel,
      flatDeductionLimit,
      transportAllowanceNote,
      cashBenefitReminder,
      caveats,
      nextSteps: [
        'Confirm Form 10-IA acknowledgment/certificate fields in the active ITR schedule on incometax.gov.in.',
        'Compare total tax in Old Regime vs New Regime before filing.',
      ],
      disclaimer: NON_FILING_DISCLAIMER,
    };
  }

  return {
    status: taxRegime === 'unsure' ? 'conditional_verify_regime' : 'prepared_for_old_regime',
    eligibleForSectionDeduction: true,
    validationError: '',
    headline:
      taxRegime === 'unsure'
        ? 'Eligible under Old Regime — confirm Old vs New Regime comparison first'
        : 'Prepared to document deduction under Old / non-default Regime',
    explanation:
      'Your selected inputs align with statutory flat-rate disability deduction rules, subject to valid certificate verification and Old Regime selection on incometax.gov.in.',
    statutoryProvision: sectionLabel,
    flatDeductionLimit,
    transportAllowanceNote,
    cashBenefitReminder,
    caveats,
    nextSteps: [
      'Cross-check certificate number, issue date, and disability percentage on Form 10-IA against ITR Schedule VI-A.',
      'Compare Old Regime vs New Regime total tax on incometax.gov.in before submission.',
    ],
    disclaimer: NON_FILING_DISCLAIMER,
  };
}

export function getLocalizedTaxContent(rule, locale = 'en') {
  const normalizedLocale = typeof locale === 'string' ? locale.toLowerCase().split('-')[0] : 'en';
  if (normalizedLocale === 'en') {
    return {
      title: rule?.title || '',
      plainLanguage: rule?.plainLanguage || '',
      isFallback: false,
      fallbackNotice: '',
    };
  }
  const translated = rule?.translations?.[normalizedLocale];
  if (translated && (translated.title || translated.plainLanguage)) {
    const partial = !translated.title || !translated.plainLanguage;
    return {
      title: translated.title || rule?.title || '',
      plainLanguage: translated.plainLanguage || rule?.plainLanguage || '',
      isFallback: partial,
      fallbackNotice: partial ? 'Partial translation: missing fields fall back to English.' : '',
    };
  }
  return {
    title: rule?.title || '',
    plainLanguage: rule?.plainLanguage || '',
    isFallback: true,
    fallbackNotice: `Translation unavailable in "${normalizedLocale}"; showing verified English guidance.`,
  };
}

export function filterTaxRules({
  rules = DISABILITY_TAX_RULES,
  taxYearId = 'all',
  category = 'all',
  status = 'all',
  state = 'all',
  query = '',
  referenceDate = new Date(),
} = {}) {
  const q = normalizeSearchQuery(query).toLowerCase();
  return rules.filter((rule) => {
    if (taxYearId !== 'all' && Array.isArray(rule.taxYearIds) && !rule.taxYearIds.includes(taxYearId)) {
      return false;
    }
    if (category !== 'all' && rule.category !== category) return false;
    const effective = getEffectiveTaxRuleState(rule, referenceDate);
    if (status !== 'all' && effective.effectiveLabel !== status && effective.status !== status) {
      return false;
    }
    if (state !== 'all' && state) {
      if (!matchesJurisdiction(rule, { state })) return false;
    }
    if (q) {
      const haystack = `${rule.title} ${rule.summary} ${rule.plainLanguage} ${rule.statutoryProvision} ${rule.issuingAuthority}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function filterTaxSupportCenters({
  records = TAX_JURISDICTION_RECORDS,
  state = 'all',
  status = 'all',
  query = '',
  referenceDate = new Date(),
} = {}) {
  const q = normalizeSearchQuery(query).toLowerCase();
  return records.filter((rec) => {
    const effective = getEffectiveTaxRuleState(rec, referenceDate);
    if (status !== 'all' && effective.effectiveLabel !== status && effective.status !== status) {
      return false;
    }
    if (state !== 'all' && state) {
      if (!matchesJurisdiction(rec, { state })) return false;
    }
    if (q) {
      const haystack = `${rec.title} ${rec.plainLanguage} ${rec.issuingAuthority} ${rec.contactSummary}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function buildSafeTaxShareUrl(basePath = '/disability-tax-deduction', filters = {}) {
  const params = new URLSearchParams();
  const omitted = [];

  if (
    filters.taxYear &&
    filters.taxYear !== 'all' &&
    TAX_YEAR_OPTIONS.some((y) => y.id === filters.taxYear)
  ) {
    params.set('taxYear', filters.taxYear);
  }
  if (filters.category && filters.category !== 'all') {
    params.set('category', String(filters.category));
  }
  if (filters.status && filters.status !== 'all') {
    params.set('status', String(filters.status));
  }
  if (filters.state && filters.state !== 'all' && INDIAN_STATES_AND_UTS.includes(filters.state)) {
    params.set('state', filters.state);
  }
  const cleanedQ = normalizeSearchQuery(filters.q || '');
  if (cleanedQ) {
    if (hasSensitivePersonalData(cleanedQ)) {
      omitted.push('q');
    } else {
      params.set('q', cleanedQ);
    }
  }

  for (const privateField of ['note', 'checklist', 'incomeLiabilityBand', 'claimRole', 'filingStage']) {
    if (filters[privateField]) {
      omitted.push(privateField);
    }
  }

  const qs = params.toString();
  return {
    path: qs ? `${basePath}?${qs}` : basePath,
    omitted,
  };
}

export function buildSafeTaxAnalyticsEvent(eventName, payload = {}) {
  const allowedKeys = ['taxYear', 'category', 'status', 'state', 'locale'];
  const safePayload = { event: String(eventName || 'tax_guide_action') };
  for (const key of allowedKeys) {
    if (payload[key] && typeof payload[key] === 'string' && !hasSensitivePersonalData(payload[key])) {
      safePayload[key] = payload[key];
    }
  }
  return safePayload;
}
