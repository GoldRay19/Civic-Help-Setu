/**
 * @file publicHealthEntitlementService.js
 * @description Domain rules, provenance validation, staleness detection, non-inferring
 * pathway evaluation, jurisdiction filtering, localization fallback, and privacy boundary
 * helpers for the Accessible Public Health Insurance and Government Treatment Entitlement Guide (#3745).
 */

import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions.js';
import {
  DISABILITY_CERTIFICATION_LEVELS,
  DISABILITY_GROUPS,
  ENTITLEMENT_STATUSES,
  HOUSEHOLD_COVERAGE_CONTEXTS,
  NON_AUTOMATIC_ELIGIBILITY_NOTICE,
  NON_GUARANTEE_DISCLAIMER,
  PUBLIC_HEALTH_SCHEME_RULES,
  STALE_SOURCE_MAX_AGE_DAYS,
  STATE_IMPLEMENTATION_RECORDS,
} from '../data/publicHealthEntitlementData.js';
import { matchesJurisdiction, validateJurisdiction } from './jurisdictionService.js';
import { safeHttpUrl } from '../utils/safeContent.js';
import { isSensitiveShareText, normalizeSearchQuery } from '../utils/searchParams.js';

export { NON_AUTOMATIC_ELIGIBILITY_NOTICE, NON_GUARANTEE_DISCLAIMER };

export const PRIVATE_STORAGE_PRIVACY_NOTE =
  'Private preparation notes, checklist progress, certification status, and household selections stay strictly on this device and are never included in shareable links, public maps, or analytics.';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const EXTRA_SENSITIVE_PATTERNS = [
  /\b[A-Z]{2}\d{14,18}\b/i,
  /\b\d{2}-\d{4}-\d{4}-\d{4}\b/,
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/,
  /\b(?:udid|abha|aadhaar|aadhar|pmjay|ayushman|esic|cghs|ifsc|account|bank|ration|uhid|mrn|policy|beneficiary)\s*[:#=-]?\s*(?=[A-Z0-9-]*\d)[A-Z0-9-]{5,}\b/i,
];

/**
 * Checks whether free text resembles personal identifiers, financial numbers, or health IDs.
 * @param {string} value
 * @returns {boolean}
 */
export function hasSensitivePersonalData(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (isSensitiveShareText(value)) return true;
  return EXTRA_SENSITIVE_PATTERNS.some((pattern) => pattern.test(value));
}

/**
 * Validates strict YYYY-MM-DD calendar date strings.
 * @param {unknown} value
 * @returns {boolean}
 */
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

/**
 * Computes age in whole days between `lastVerifiedAt` and `referenceDate`.
 * @param {string} lastVerifiedAt
 * @param {Date|string} [referenceDate]
 * @returns {number|null}
 */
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

/**
 * Returns true when `lastVerifiedAt` is missing, invalid, or older than `maxAgeDays`.
 * @param {string} lastVerifiedAt
 * @param {Date|string} [referenceDate]
 * @param {number} [maxAgeDays]
 * @returns {boolean}
 */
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

/**
 * Derives transparent lifecycle state and staleness warning for any scheme or rule record.
 * @param {object} record
 * @param {Date|string} [referenceDate]
 * @param {number} [maxAgeDays]
 */
export function getEffectiveRuleState(
  record,
  referenceDate = new Date(),
  maxAgeDays = STALE_SOURCE_MAX_AGE_DAYS
) {
  const status = ENTITLEMENT_STATUSES.includes(record?.status) ? record.status : 'unavailable';
  const ageDays = getVerificationAgeDays(record?.lastVerifiedAt, referenceDate);
  const stale = isSourceStale(record?.lastVerifiedAt, referenceDate, maxAgeDays);
  const isActive = status === 'active';
  const canShowVerifiedDetails = isActive && !stale;

  let transparencyNotice = '';
  if (status === 'expired') {
    transparencyNotice =
      'Expired: This historical scheme or rule has ended or been superseded. Confirm current active coverage on the official portal.';
  } else if (status === 'paused') {
    transparencyNotice =
      'Paused: Enrolment or camp scheduling for this item is currently paused between official notices.';
  } else if (status === 'unavailable') {
    transparencyNotice =
      'Unavailable: Live or verified information is not available here. Confirm directly with the official hospital desk or State Health Agency.';
  } else if (status === 'awaiting_verification') {
    transparencyNotice =
      'Unverified / Awaiting verification: State or policy-year rules have not yet been confirmed against a current official circular.';
  } else if (stale) {
    transparencyNotice =
      'Needs re-verification: Source verification is older than 180 days. Confirm current official circulars before acting.';
  }

  return {
    status,
    effectiveLabel: stale && isActive ? 'awaiting_reverification' : status,
    isStale: stale,
    ageDays,
    canShowVerifiedDetails,
    transparencyNotice,
  };
}

/**
 * Validates required provenance and jurisdiction fields on every rule or scheme record.
 * @param {object} record
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateRuleProvenance(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'] };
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
  if (record.grievanceUrl && !safeHttpUrl(record.grievanceUrl)) {
    errors.push('Invalid or non-HTTPS grievanceUrl');
  }
  if (record.secondarySourceUrl && !safeHttpUrl(record.secondarySourceUrl)) {
    errors.push('Invalid or non-HTTPS secondarySourceUrl');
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
  if (!ENTITLEMENT_STATUSES.includes(record.status)) {
    errors.push('Invalid status');
  }
  const jErrors = validateJurisdiction(record.jurisdiction);
  if (jErrors.length > 0) {
    errors.push(`Invalid jurisdiction: ${jErrors.join(', ')}`);
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Returns state implementation guidance or an explicit unverified fallback notice for any State/UT.
 * Never invents state benefits when a State/UT has no verified entry.
 * @param {string} state
 * @param {Array} [records]
 * @param {Date|string} [referenceDate]
 */
export function getStateImplementationGuidance(
  state,
  records = STATE_IMPLEMENTATION_RECORDS,
  referenceDate = new Date()
) {
  if (!state || state === 'all') {
    return {
      hasSpecificRecord: false,
      status: 'all_india',
      stateName: 'All India',
      notice:
        'Select a State or Union Territory to inspect state-specific health assurance integration differences alongside national schemes.',
      records: records.map((rec) => ({
        ...rec,
        effectiveState: getEffectiveRuleState(rec, referenceDate),
      })),
    };
  }

  const matched = records.filter((rec) => matchesJurisdiction(rec, { state }));
  if (matched.length > 0) {
    return {
      hasSpecificRecord: true,
      status: getEffectiveRuleState(matched[0], referenceDate).effectiveLabel,
      stateName: state,
      notice: '',
      records: matched.map((rec) => ({
        ...rec,
        effectiveState: getEffectiveRuleState(rec, referenceDate),
      })),
    };
  }

  return {
    hasSpecificRecord: false,
    status: 'awaiting_verification',
    stateName: state,
    notice: `State-specific health insurance add-ons and local facility rules for ${state} are currently unverified in this guide. Check the official State Health Agency directory at pmjay.gov.in/state-health-agencies before assuming state coverage rules.`,
    officialFallbackUrl: 'https://pmjay.gov.in/state-health-agencies',
    records: [],
  };
}

/**
 * Evaluates potentially relevant public health coverage and treatment entitlement pathways.
 * Strictly separates disability certification from health-insurance eligibility and never
 * implies that disability certification automatically grants insurance coverage.
 */
export function evaluatePublicHealthPathways({
  certificationStatus = 'unknown',
  disabilityGroup = '',
  householdContext = 'unknown',
  state = 'all',
  referenceDate = new Date(),
} = {}) {
  if (!disabilityGroup) {
    return {
      status: 'incomplete',
      validationError:
        'Select a disability category or "Not sure / prefer not to specify" to view applicable scheme pathways.',
      autoQualifiedByDisability: false,
      certificationNotice: NON_AUTOMATIC_ELIGIBILITY_NOTICE,
      disclaimer: NON_GUARANTEE_DISCLAIMER,
      potentiallyApplicable: [],
      excludedOrConditional: [],
      nextSteps: [],
      stateGuidance: getStateImplementationGuidance(state, STATE_IMPLEMENTATION_RECORDS, referenceDate),
    };
  }

  const validCert = DISABILITY_CERTIFICATION_LEVELS.some((item) => item.id === certificationStatus)
    ? certificationStatus
    : 'unknown';
  const validGroup = DISABILITY_GROUPS.find((item) => item.id === disabilityGroup);
  if (!validGroup) {
    return {
      status: 'invalid',
      validationError: 'Selected disability category is not recognized.',
      autoQualifiedByDisability: false,
      certificationNotice: NON_AUTOMATIC_ELIGIBILITY_NOTICE,
      disclaimer: NON_GUARANTEE_DISCLAIMER,
      potentiallyApplicable: [],
      excludedOrConditional: [],
      nextSteps: [],
      stateGuidance: getStateImplementationGuidance(state, STATE_IMPLEMENTATION_RECORDS, referenceDate),
    };
  }
  const validHousehold = HOUSEHOLD_COVERAGE_CONTEXTS.some((item) => item.id === householdContext)
    ? householdContext
    : 'unknown';

  const potentiallyApplicable = [];
  const excludedOrConditional = [];
  const nextSteps = [];

  // 1. Niramaya (National Trust 4-disability boundary)
  if (validGroup.id === 'national_trust_4') {
    if (validCert === 'no_certificate' || validCert === 'udid_under_40') {
      potentiallyApplicable.push({
        schemeId: 'niramaya',
        name: 'Niramaya Health Insurance (The National Trust)',
        statusLabel: 'Prerequisite required (UDID / Disability Certificate)',
        reason:
          'Your selected disability group falls under the National Trust Act, 1999, but valid UDID/Disability Certification is mandatory before enrolling.',
        route: '/niramaya-guide',
        routeLabel: 'Open Niramaya Guide',
      });
      nextSteps.push('Apply for or update your UDID Card via /udid-journey-navigator (swavlambancard.gov.in).');
    } else {
      potentiallyApplicable.push({
        schemeId: 'niramaya',
        name: 'Niramaya Health Insurance (The National Trust)',
        statusLabel: 'Potentially eligible to apply (subject to official verification)',
        reason:
          'Covers Autism, Cerebral Palsy, Intellectual Disability, and Multiple Disabilities with valid UDID/Certificate, annual contribution (₹250 BPL / ₹500 APL), and reimbursement rules up to ₹1,00,000/year.',
        route: '/niramaya-guide',
        routeLabel: 'Open Niramaya Guide & Claim Checklist',
      });
    }
  } else if (validGroup.id === 'other_rpwd_21' || validGroup.id === 'rare_or_blood_disorder') {
    excludedOrConditional.push({
      schemeId: 'niramaya',
      name: 'Niramaya Health Insurance (The National Trust)',
      reason:
        'Excluded by statute: Niramaya covers only Autism, Cerebral Palsy, Intellectual Disability, and Multiple Disabilities under the National Trust Act, 1999. Other RPwD disabilities do not qualify unless certified with a qualifying National Trust multiple-disability classification.',
    });
  } else {
    excludedOrConditional.push({
      schemeId: 'niramaya',
      name: 'Niramaya Health Insurance (The National Trust)',
      reason:
        'Requires medical certification under one of the 4 National Trust Act disabilities (Autism, Cerebral Palsy, Intellectual Disability, or Multiple Disabilities).',
    });
  }

  // 2. AB-PMJAY & State Health Assurance (NEVER auto-qualified by disability!)
  if (validHousehold === 'secc_or_state_ration' || validHousehold === 'senior_70_plus') {
    potentiallyApplicable.push({
      schemeId: 'ab-pmjay',
      name: 'Ayushman Bharat PM-JAY / State Health Assurance Scheme',
      statusLabel: 'Verify household / senior status on official portal',
      reason:
        validHousehold === 'senior_70_plus'
          ? 'Senior citizens aged 70+ may check active AB-PMJAY senior coverage rollout on beneficiary.nha.gov.in and your State Health Agency portal.'
          : 'Potentially eligible based on SECC 2011 / state ration or health-card category (NOT because of disability status alone). Covers inpatient packages, not standalone OPD.',
      route: '/services/ayushman-bharat-card',
      routeLabel: 'Open Ayushman Card Guide',
    });
  } else {
    excludedOrConditional.push({
      schemeId: 'ab-pmjay',
      name: 'Ayushman Bharat PM-JAY / State Health Assurance',
      reason:
        'Disability certification alone does NOT grant AB-PMJAY eligibility. Only pre-identified SECC 2011 households, state-notified categories, or notified 70+ senior citizens qualify—confirm directly on beneficiary.nha.gov.in.',
    });
  }

  // 3. ESIC / CGHS (strictly employment/service-linked)
  if (validHousehold === 'esic_or_cghs') {
    potentiallyApplicable.push({
      schemeId: 'esic-cghs',
      name: 'ESIC / CGHS Contributory & Dependent Coverage',
      statusLabel: 'Verify employment/dependent linkage with ESIC or CGHS',
      reason:
        'Available through Insured Person contributions (ESIC) or Central Government service/pensioner status (CGHS). Confirm dependent disability continuation documentation with your ESIC/CGHS office.',
      route: null,
      routeLabel: null,
    });
  } else {
    excludedOrConditional.push({
      schemeId: 'esic-cghs',
      name: 'ESIC / CGHS',
      reason:
        'Requires ESIC employment contribution or CGHS Central Government service/pensioner linkage; disability status alone does not confer eligibility.',
    });
  }

  // 4. ADIP Assistive Devices (>=40% + income rules)
  if (validCert === 'udid_40_plus' && (validHousehold === 'bpl_low_income' || validHousehold === 'secc_or_state_ration')) {
    potentiallyApplicable.push({
      schemeId: 'adip',
      name: 'ADIP Scheme (Assistive Aids & Appliances)',
      statusLabel: 'Potentially eligible (confirm DEPwD income threshold & assessment)',
      reason:
        'With >=40% certified disability and eligible monthly family income, you may apply for assistive aids via ALIMCO, CRCs, DDRCs, or notified camps.',
      route: '/early-intervention-directory',
      routeLabel: 'Find CRCs & Early Intervention Centres',
    });
  } else {
    excludedOrConditional.push({
      schemeId: 'adip',
      name: 'ADIP Scheme (Assistive Aids & Appliances)',
      reason:
        'Requires BOTH >=40% certified disability AND meeting active DEPwD monthly family income limits (full or 50% subsidy bands).',
    });
  }

  // 5. NPRD / RAN for notified rare or blood disorders
  if (validGroup.id === 'rare_or_blood_disorder') {
    potentiallyApplicable.push({
      schemeId: 'nprd-ran',
      name: 'National Policy for Rare Diseases (NPRD) & Rashtriya Arogya Nidhi (RAN)',
      statusLabel: 'Clinical CoE evaluation required',
      reason:
        'Patients with notified rare disorders or severe tertiary needs may seek evaluation through a designated Centre of Excellence (rarediseases.mohfw.gov.in) or notified government hospital under RAN (income rules apply for RAN).',
      route: null,
      routeLabel: null,
    });
  }

  // 6. Public hospital free medicines, diagnostics & RBSK (open public facility access)
  potentiallyApplicable.push({
    schemeId: 'nhm-free-care',
    name: 'Public Hospital Free Drugs, Diagnostics & RBSK DEIC (NHM / MoHFW)',
    statusLabel: 'Open at public health facilities (subject to State EDL & live stock)',
    reason:
      'Government hospitals provide free essential medicines and diagnostics per facility tier without requiring private or PM-JAY insurance cards. Children aged 0–6 (DEIC) and 0–18 (RBSK) can also access developmental screening and therapy referrals.',
    route: '/early-intervention-directory',
    routeLabel: 'View RBSK / DEIC & Support Directory',
  });

  if (validCert === 'no_certificate' || validCert === 'unknown') {
    nextSteps.push('If you need statutory disability certification first, check /udid-journey-navigator (swavlambancard.gov.in).');
  }
  nextSteps.push('Verify household listing independently on beneficiary.nha.gov.in or your State Health Agency portal.');
  nextSteps.push('Confirm hospital empanelment, OPD vs inpatient exclusions, and state portability before admission.');

  return {
    status: 'evaluated',
    validationError: '',
    autoQualifiedByDisability: false,
    certificationNotice: NON_AUTOMATIC_ELIGIBILITY_NOTICE,
    disclaimer: NON_GUARANTEE_DISCLAIMER,
    potentiallyApplicable,
    excludedOrConditional,
    nextSteps,
    stateGuidance: getStateImplementationGuidance(state, STATE_IMPLEMENTATION_RECORDS, referenceDate),
  };
}

/**
 * Returns localized text fields for a rule or option with explicit English fallback metadata.
 */
export function getLocalizedEntry(entry, locale = 'en', fields = ['title', 'plainLanguage']) {
  const normalizedLocale = typeof locale === 'string' ? locale.toLowerCase().split('-')[0] : 'en';
  const result = {};
  if (normalizedLocale === 'en') {
    for (const field of fields) {
      result[field] = entry?.[field] ?? '';
    }
    return { ...result, isFallback: false, fallbackNotice: '' };
  }

  const translated = entry?.translations?.[normalizedLocale];
  let missingAny = false;
  for (const field of fields) {
    if (translated && typeof translated[field] === 'string' && translated[field].trim()) {
      result[field] = translated[field];
    } else {
      result[field] = entry?.[field] ?? '';
      if (entry?.[field]) missingAny = true;
    }
  }

  return {
    ...result,
    isFallback: missingAny,
    fallbackNotice: missingAny
      ? `Translation unavailable or partial in "${normalizedLocale}"; unreviewed text remains in verified English.`
      : '',
  };
}

/**
 * Filters scheme rules by schemeId, category, lifecycle status, jurisdiction state, and search text.
 */
export function filterSchemeRules({
  rules = PUBLIC_HEALTH_SCHEME_RULES,
  schemeId = 'all',
  category = 'all',
  status = 'all',
  state = 'all',
  query = '',
  referenceDate = new Date(),
} = {}) {
  const q = normalizeSearchQuery(query).toLowerCase();
  return rules.filter((rule) => {
    if (schemeId !== 'all' && rule.schemeId !== schemeId) return false;
    if (category !== 'all' && rule.category !== category) return false;
    const effective = getEffectiveRuleState(rule, referenceDate);
    if (status !== 'all') {
      if (status === 'awaiting_reverification') {
        if (effective.effectiveLabel !== 'awaiting_reverification') return false;
      } else if (effective.status !== status) {
        return false;
      }
    }
    if (state !== 'all' && state) {
      if (!matchesJurisdiction(rule, { state })) return false;
    }
    if (q) {
      const haystack =
        `${rule.title} ${rule.summary} ${rule.plainLanguage} ${rule.issuingAuthority} ${rule.schemeId}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters State/UT implementation records by state, status, and keyword query.
 */
export function filterStateImplementations({
  records = STATE_IMPLEMENTATION_RECORDS,
  state = 'all',
  status = 'all',
  query = '',
  referenceDate = new Date(),
} = {}) {
  const q = normalizeSearchQuery(query).toLowerCase();
  return records.filter((rec) => {
    const effective = getEffectiveRuleState(rec, referenceDate);
    if (status !== 'all') {
      if (status === 'awaiting_reverification') {
        if (effective.effectiveLabel !== 'awaiting_reverification') return false;
      } else if (effective.status !== status) {
        return false;
      }
    }
    if (state !== 'all' && state) {
      if (!matchesJurisdiction(rec, { state })) return false;
    }
    if (q) {
      const haystack =
        `${rec.stateName} ${rec.schemeName} ${rec.implementationModel} ${rec.eligibilityDifference} ${rec.portabilityNote} ${rec.grievanceRoute} ${rec.issuingAuthority}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function getAvailableStatesList() {
  return INDIAN_STATES_AND_UTS;
}

/**
 * Builds a privacy-safe share URL keeping only allowlisted directory filters.
 * Strips PII search strings, private notes, checklist progress, and personal assessment inputs.
 */
export function buildSafeShareUrl(
  basePath = '/public-health-insurance-guide',
  filters = {}
) {
  const omitted = [];
  const allowedKeys = ['scheme', 'category', 'state', 'status', 'q'];
  const params = new URLSearchParams();

  if (filters?.scheme && filters.scheme !== 'all') {
    params.set('scheme', String(filters.scheme));
  }
  if (filters?.category && filters.category !== 'all') {
    params.set('category', String(filters.category));
  }
  if (filters?.state && filters.state !== 'all') {
    params.set('state', String(filters.state));
  }
  if (filters?.status && filters.status !== 'all') {
    params.set('status', String(filters.status));
  }
  if (filters?.q) {
    const qText = normalizeSearchQuery(filters.q);
    if (hasSensitivePersonalData(qText)) {
      omitted.push('q');
    } else if (qText) {
      params.set('q', qText);
    }
  }

  for (const key of Object.keys(filters || {})) {
    if (!allowedKeys.includes(key) && filters[key]) {
      omitted.push(key);
    }
  }

  const qs = params.toString();
  return {
    path: qs ? `${basePath}?${qs}` : basePath,
    omitted,
  };
}

/**
 * Builds a strictly minimized non-PII analytics event object (never includes notes, disability group, or household context).
 */
export function buildSafeAnalyticsEvent(eventName, payload = {}) {
  const allowedKeys = ['scheme', 'category', 'state', 'status', 'locale', 'stepCount'];
  const safePayload = {};
  for (const key of allowedKeys) {
    if (payload && payload[key] !== undefined && payload[key] !== null) {
      safePayload[key] = payload[key];
    }
  }
  return {
    event: String(eventName || 'public_health_entitlement_interaction'),
    ...safePayload,
  };
}
