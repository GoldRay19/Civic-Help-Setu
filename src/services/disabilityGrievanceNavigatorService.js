/**
 * Domain service for the Disability Grievance Redressal Officer & State Commissioner
 * Contact Navigator (#3748).
 *
 * Guarantees:
 * - Pure, deterministic logic with injectable `referenceDate` for reproducible staleness checks.
 * - Strictly informational: never promises legal outcomes, hearing results, or unverified timelines/contacts.
 * - Validates every record and rule carries issuingAuthority, officialSourceUrl, jurisdiction,
 *   publicationDate/effectiveDate (null when unknown), lastVerifiedAt, and lifecycle status.
 * - Enforces PII/credential boundaries across search inputs, shareable URLs, neutral summary drafts,
 *   and private notes.
 */

import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions.js';
import {
  COMPLAINT_DOMAINS,
  DIRECTORY_STATUSES,
  DISABILITY_GRIEVANCE_OFFICES,
  OFFICE_CATEGORIES,
  RESPONDENT_SCOPES,
  STALE_SOURCE_MAX_AGE_DAYS,
} from '../data/disabilityGrievanceNavigatorData.js';
import { getApplicabilityLevel, matchesJurisdiction, validateJurisdiction } from './jurisdictionService.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';
import { isSensitiveShareText, normalizeSearchQuery, pickAllowed } from '../utils/searchParams.js';

export const NON_GUARANTEE_DISCLAIMER =
  'Informational guidance only — not legal advice. Civic Help Setu cannot file complaints on your behalf, guarantee admission or a legal outcome, or confirm unverified timelines or officer contacts; check the official office portal before submitting.';

export const PRIVATE_OMITTED_URL_NOTE =
  'Private follow-up notes, complaint summary builder drafts, and text resembling personal identifiers are never included in shareable URLs or analytics.';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const EXTRA_SENSITIVE_PATTERNS = [
  // UDID-like 18-char state+digits card number (e.g. DL0123456789012345)
  /\b[A-Z]{2}\d{14,18}\b/i,
  // Explicit UDID / Aadhaar / PAN / IFSC / bank / OTP / password labels
  /\b(?:udid|aadhaar|aadhar|ifsc|account|bank|passbook|ration|epic|passport|voter)\s*[:#=-]?\s*[A-Z0-9-]{5,}/i,
];

const CALENDAR_DATE_RE =
  /(?<![\d/-])(?:(?:19|20)\d{2}[-/](?:0?[1-9]|1[0-2])[-/](?:0?[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])[-/](?:0?[1-9]|1[0-2])[-/](?:19|20)\d{2})(?![\d/-])/g;

export function hasSensitivePersonalData(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (EXTRA_SENSITIVE_PATTERNS.some((pattern) => pattern.test(value))) return true;
  const withoutDates = value.replace(CALENDAR_DATE_RE, ' ');
  return isSensitiveShareText(withoutDates);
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

export function getEffectiveOfficeState(
  office,
  referenceDate = new Date(),
  maxAgeDays = STALE_SOURCE_MAX_AGE_DAYS
) {
  const status = DIRECTORY_STATUSES.includes(office?.status) ? office.status : 'unavailable';
  const ageDays = getVerificationAgeDays(office?.lastVerifiedAt, referenceDate);
  const isStale = isSourceStale(office?.lastVerifiedAt, referenceDate, maxAgeDays);
  const isActive = status === 'active';
  const canShowVerifiedDetails = isActive && !isStale;

  let transparencyNotice = '';
  if (status === 'expired') {
    transparencyNotice =
      'Expired / Repealed: This channel or statute is no longer open for new complaints. Use the active RPwD Act, 2016 office channels instead.';
  } else if (status === 'paused') {
    transparencyNotice =
      'Paused: Online intake or current portal procedures are paused or awaiting confirmation. Verify active filing instructions on the official website first.';
  } else if (status === 'unavailable') {
    transparencyNotice =
      'Unavailable: Specific state filing instructions, deadlines, or officer contacts have not been verified here and are never inferred.';
  } else if (status === 'awaiting_verification') {
    transparencyNotice =
      'Awaiting verification: Key contact, portal URL, or procedure details require confirmation against a dated official notice.';
  } else if (isStale) {
    transparencyNotice = `Needs re-verification: Last verified ${ageDays ?? 'unknown'} days ago (over ${maxAgeDays} days). Recheck officer contacts and filing instructions on the official portal before relying on them.`;
  }

  return {
    status,
    isStale,
    ageDays,
    canShowVerifiedDetails,
    transparencyNotice,
  };
}

export function validateOfficeProvenance(office) {
  const errors = [];
  if (!office || typeof office !== 'object') {
    return ['Office record must be an object.'];
  }
  if (!office.id || typeof office.id !== 'string') errors.push('Missing office id.');
  if (!office.title || typeof office.title !== 'string') errors.push('Missing office title.');
  if (!OFFICE_CATEGORIES.includes(office.officeCategory)) errors.push('Invalid officeCategory.');
  if (!DIRECTORY_STATUSES.includes(office.status)) errors.push('Invalid lifecycle status.');
  if (!office.issuingAuthority || typeof office.issuingAuthority !== 'string') {
    errors.push('Missing issuingAuthority.');
  }
  if (!safeHttpUrl(office.officialSourceUrl)) errors.push('Invalid officialSourceUrl.');
  if (office.submissionPortalUrl !== null && !safeHttpUrl(office.submissionPortalUrl)) {
    errors.push('submissionPortalUrl must be a valid http(s) URL or null.');
  }
  if (!isValidIsoDate(office.lastVerifiedAt)) errors.push('Invalid lastVerifiedAt date.');
  if (office.publicationDate !== null && !isValidIsoDate(office.publicationDate)) {
    errors.push('publicationDate must be YYYY-MM-DD or null.');
  }
  if (office.effectiveDate !== null && !isValidIsoDate(office.effectiveDate)) {
    errors.push('effectiveDate must be YYYY-MM-DD or null.');
  }

  const jErrors = validateJurisdiction(office.jurisdiction);
  jErrors.forEach((msg) => errors.push(`Office jurisdiction: ${msg}`));

  const ruleKeys = [
    'receivableComplaints',
    'jurisdictionRule',
    'submissionMethod',
    'requiredMaterial',
    'followUp',
  ];
  for (const key of ruleKeys) {
    const rule = office.rules?.[key];
    if (!rule || typeof rule !== 'object') {
      errors.push(`Missing rule "${key}".`);
      continue;
    }
    if (!rule.issuingAuthority) errors.push(`Rule "${key}" missing issuingAuthority.`);
    if (!safeHttpUrl(rule.officialSourceUrl)) errors.push(`Rule "${key}" invalid officialSourceUrl.`);
    if (!isValidIsoDate(rule.lastVerifiedAt)) errors.push(`Rule "${key}" invalid lastVerifiedAt.`);
    if (!DIRECTORY_STATUSES.includes(rule.status)) errors.push(`Rule "${key}" invalid status.`);
    const ruleJErrors = validateJurisdiction(rule.jurisdiction);
    ruleJErrors.forEach((msg) => errors.push(`Rule "${key}" jurisdiction: ${msg}`));
  }

  return errors;
}

export function matchesJurisdictionFilter(
  office,
  selectedState = 'All',
  { includeNational = true } = {}
) {
  const level = getApplicabilityLevel(office);
  if (level === 'unknown') return false;
  if (!selectedState || selectedState === 'All') return true;
  if (level === 'national') return includeNational;
  return matchesJurisdiction(office, { state: selectedState, district: 'All' });
}

export function getLocalizedField(record, field, language = 'en') {
  const translated =
    language && language !== 'en' ? record?.translations?.[language]?.[field] : undefined;
  if (typeof translated === 'string' && translated.trim()) {
    return { text: translated, isFallback: false };
  }
  const base = record?.[field];
  return {
    text: typeof base === 'string' ? base : '',
    isFallback: Boolean(language && language !== 'en' && typeof base === 'string' && base.length > 0),
  };
}

export function filterGrievanceOffices(
  offices = DISABILITY_GRIEVANCE_OFFICES,
  filters = {},
  referenceDate = new Date()
) {
  const {
    officeCategory = 'all',
    complaintDomain = 'all',
    respondentScope = 'all',
    state = 'All',
    includeNational = true,
    status = 'all',
    hideStale = false,
    query = '',
  } = filters;

  const cleanQuery = hasSensitivePersonalData(query)
    ? ''
    : normalizeSearchQuery(query).trim().toLowerCase();

  return offices.filter((office) => {
    if (officeCategory !== 'all' && office.officeCategory !== officeCategory) return false;
    if (
      complaintDomain !== 'all' &&
      !(Array.isArray(office.complaintDomains) && office.complaintDomains.includes(complaintDomain))
    ) {
      return false;
    }
    if (
      respondentScope !== 'all' &&
      respondentScope !== 'unspecified' &&
      !(Array.isArray(office.respondentScopes) && office.respondentScopes.includes(respondentScope))
    ) {
      return false;
    }

    const effective = getEffectiveOfficeState(office, referenceDate);
    if (status !== 'all' && effective.status !== status) return false;
    if (hideStale && effective.isStale) return false;

    if (!matchesJurisdictionFilter(office, state, { includeNational })) return false;

    if (cleanQuery) {
      const haystack = [
        office.title,
        office.issuingAuthority,
        office.statutoryBasis,
        office.plainLanguageOverview,
        office.rules?.receivableComplaints?.summary,
        office.rules?.jurisdictionRule?.summary,
        office.rules?.submissionMethod?.summary,
        ...(office.jurisdiction?.states || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(cleanQuery)) return false;
    }

    return true;
  });
}

/**
 * Validates channel-finder / eligibility inputs before running guidance.
 */
export function validateChannelFinderInput({
  respondentScope = 'unspecified',
  state = 'All',
  incidentDate = '',
} = {}) {
  const errors = {};
  if (respondentScope === 'state_government' && (!state || state === 'All')) {
    errors.state = 'Select a State or Union Territory to check State Commissioner channels.';
  }
  if (incidentDate && !isValidIsoDate(incidentDate)) {
    errors.incidentDate = 'Enter a valid date in YYYY-MM-DD format or leave blank.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Evaluates whether a specific office channel matches the citizen's selected context,
 * strictly respecting lifecycle status, staleness, and non-guarantee principles.
 */
export function evaluateOfficeChannelEligibility(
  office,
  {
    respondentScope = 'unspecified',
    complaintDomain = 'all',
    state = 'All',
    priorGroFiled = 'unspecified',
  } = {},
  referenceDate = new Date()
) {
  const effective = getEffectiveOfficeState(office, referenceDate);
  const reasons = [];
  const caveats = [];

  if (effective.status === 'expired') {
    return {
      outcome: 'expired_channel',
      label: 'Expired / Repealed — do not file new complaints here',
      reasons: ['Superseded by the RPwD Act, 2016 grievance channels.'],
      caveats: [],
      disclaimer: NON_GUARANTEE_DISCLAIMER,
    };
  }

  if (
    effective.status === 'paused' ||
    effective.status === 'unavailable' ||
    effective.status === 'awaiting_verification' ||
    effective.isStale
  ) {
    return {
      outcome: 'unverified_or_paused',
      label:
        effective.status === 'paused'
          ? 'Paused — verify live intake on official portal'
          : 'Needs verification — check official source before relying',
      reasons: [effective.transparencyNotice],
      caveats: [],
      disclaimer: NON_GUARANTEE_DISCLAIMER,
    };
  }

  if (!matchesJurisdictionFilter(office, state, { includeNational: true })) {
    reasons.push(`Applies to ${office.jurisdiction?.states?.join(', ') || 'another jurisdiction'}, not ${state}.`);
    return {
      outcome: 'outside_jurisdiction',
      label: 'Outside selected State / UT jurisdiction',
      reasons,
      caveats,
      disclaimer: NON_GUARANTEE_DISCLAIMER,
    };
  }

  if (
    respondentScope !== 'unspecified' &&
    !(Array.isArray(office.respondentScopes) && office.respondentScopes.includes(respondentScope))
  ) {
    reasons.push(
      `This office handles ${office.respondentScopes.join(', ').replace(/_/g, ' ')}, whereas you selected ${respondentScope.replace(/_/g, ' ')}.`
    );
    return {
      outcome: 'outside_respondent_scope',
      label: 'Different establishment tier — check matching office',
      reasons,
      caveats,
      disclaimer: NON_GUARANTEE_DISCLAIMER,
    };
  }

  if (
    complaintDomain !== 'all' &&
    !(Array.isArray(office.complaintDomains) && office.complaintDomains.includes(complaintDomain))
  ) {
    caveats.push('Verify on the official portal whether your specific complaint topic is within this channel’s remit.');
  }

  if (office.officeCategory === 'district_committee' && priorGroFiled === 'no') {
    caveats.push(
      'Under Section 23(4), the District-Level Committee typically hears matters after approaching the establishment’s Grievance Redressal Officer first.'
    );
  }

  if (
    (office.officeCategory === 'chief_commissioner' || office.officeCategory === 'state_commissioner') &&
    priorGroFiled === 'no' &&
    complaintDomain === 'employment_discrimination'
  ) {
    caveats.push(
      'For government employment complaints under Section 20, you may also lodge a written complaint with the establishment’s Section 23 Grievance Redressal Officer (2-week inquiry norm).'
    );
  }

  caveats.push('Final admissibility and jurisdiction are decided by the competent statutory office.');

  return {
    outcome: 'potentially_applicable_verify_officially',
    label: 'Potentially applicable — verify details on official portal',
    reasons,
    caveats,
    disclaimer: NON_GUARANTEE_DISCLAIMER,
  };
}

/**
 * Recommends primary and escalation office pathways for a given scenario without promising legal outcomes.
 */
export function recommendGrievancePathway(
  {
    respondentScope = 'unspecified',
    complaintDomain = 'reasonable_accommodation_services',
    state = 'All',
    priorGroFiled = 'unspecified',
  } = {},
  offices = DISABILITY_GRIEVANCE_OFFICES,
  referenceDate = new Date()
) {
  const validation = validateChannelFinderInput({ respondentScope, state });
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      primaryOffices: [],
      escalationOffices: [],
      disclaimer: NON_GUARANTEE_DISCLAIMER,
    };
  }

  const applicable = offices.filter((office) => {
    const res = evaluateOfficeChannelEligibility(
      office,
      { respondentScope, complaintDomain, state, priorGroFiled },
      referenceDate
    );
    return res.outcome === 'potentially_applicable_verify_officially';
  });

  const primaryCategories = new Set(['grievance_redressal_officer', 'central_grievance_portal']);
  const escalationCategories = new Set(['district_committee', 'state_commissioner', 'chief_commissioner']);

  return {
    valid: true,
    errors: {},
    primaryOffices: applicable.filter((o) => primaryCategories.has(o.officeCategory)),
    escalationOffices: applicable.filter((o) => escalationCategories.has(o.officeCategory)),
    disclaimer: NON_GUARANTEE_DISCLAIMER,
  };
}

/**
 * Builds a neutral, privacy-checked, factual complaint summary for the user to review, edit,
 * and adapt before submitting through an official office portal or postal channel.
 * Never claims legal representation, automatic submission, or guaranteed outcomes.
 */
export function buildNeutralComplaintSummary(input = {}) {
  const raw = input && typeof input === 'object' ? input : {};
  const targetOfficeId = typeof raw.targetOfficeId === 'string' ? raw.targetOfficeId : '';
  const office =
    DISABILITY_GRIEVANCE_OFFICES.find((o) => o.id === targetOfficeId) || null;

  const subjectLine = sanitizePlainText(raw.subjectLine || '', { max: 160, multiline: false });
  const respondentOffice = sanitizePlainText(raw.respondentOffice || '', { max: 180, multiline: false });
  const respondentScope = RESPONDENT_SCOPES.includes(raw.respondentScope)
    ? raw.respondentScope
    : 'unspecified';
  const state = INDIAN_STATES_AND_UTS.includes(raw.state) ? raw.state : 'Not specified';
  const complaintDomain = COMPLAINT_DOMAINS.includes(raw.complaintDomain)
    ? raw.complaintDomain
    : 'reasonable_accommodation_services';
  const incidentDate = typeof raw.incidentDate === 'string' ? raw.incidentDate.trim() : '';
  const factsSummary = sanitizePlainText(raw.factsSummary || '', { max: 1200, multiline: true });
  const accommodationRequested = sanitizePlainText(raw.accommodationRequested || '', {
    max: 600,
    multiline: true,
  });
  const priorGroStep = sanitizePlainText(raw.priorGroStep || '', { max: 400, multiline: true });
  const enclosures = Array.isArray(raw.enclosures)
    ? raw.enclosures.map((item) => sanitizePlainText(item, { max: 120, multiline: false })).filter(Boolean)
    : [];

  const combinedText = [
    subjectLine,
    respondentOffice,
    factsSummary,
    accommodationRequested,
    priorGroStep,
  ].join('\n');

  if (hasSensitivePersonalData(combinedText)) {
    return {
      valid: false,
      error:
        'Remove Aadhaar, PAN, UDID numbers, phone numbers, email addresses, bank/IFSC details, OTPs, or case numbers from this builder. Add your contact and certificate copies offline only when filing on the official portal.',
      summaryText: '',
      markdownText: '',
    };
  }

  if (!subjectLine || !factsSummary) {
    return {
      valid: false,
      error: 'Provide both a neutral subject line and a brief factual timeline to generate a summary.',
      summaryText: '',
      markdownText: '',
    };
  }

  if (incidentDate && !isValidIsoDate(incidentDate)) {
    return {
      valid: false,
      error: 'Incident date must be YYYY-MM-DD or left blank.',
      summaryText: '',
      markdownText: '',
    };
  }

  const targetTitle = office
    ? office.title
    : '[Select Appropriate Grievance Redressal Officer / State Commissioner / Chief Commissioner]';
  const officialUrl = office?.submissionPortalUrl || office?.officialSourceUrl || 'Check official portal';
  const domainLabel = complaintDomain.replace(/_/g, ' ');
  const scopeLabel = respondentScope.replace(/_/g, ' ');

  const lines = [
    'NEUTRAL DISABILITY GRIEVANCE SUMMARY DRAFT (CITIZEN-PREPARED)',
    '================================================================',
    `Intended Channel: ${targetTitle}`,
    `Official Reference / Portal: ${officialUrl}`,
    `Jurisdiction / State: ${state}`,
    `Establishment Type: ${scopeLabel}`,
    `Complaint Topic: ${domainLabel}`,
    `Subject: ${subjectLine}`,
    `Respondent Office / Organization: ${respondentOffice || '[Name and address of establishment / department]'}`,
    `Date of Incident / Barrier (optional): ${incidentDate || '[Insert date(s) of incident]'}`,
    '',
    '1. Factual Summary (Chronological, Neutral):',
    factsSummary,
    '',
    '2. Action / Accommodation Requested:',
    accommodationRequested || '[Specify the adjustment, facility rectification, or review requested]',
    '',
    '3. Prior Grievance / Correspondence Status (if any):',
    priorGroStep || '[Note date of any prior written request to the Grievance Redressal Officer / Head of Office, or state if none yet]',
    '',
    '4. Supporting Material Checklist (attach directly on official portal / registered post — do not paste ID numbers here):',
    ...(enclosures.length > 0
      ? enclosures.map((item, idx) => `   ${idx + 1}. ${item}`)
      : ['   1. Supporting documents as required by the competent office (e.g., Disability Certificate copy, prior letters)']),
    '',
    '5. Non-Sub-Judice & Personal Details Reminder (for Rule 38 / Commissioner filings):',
    '   - Add your name, preferred accessible communication format, and contact details offline before filing.',
    '   - Confirm whether the exact matter is pending before any court or tribunal if required by the receiving authority.',
    '',
    '----------------------------------------------------------------',
    `NOTICE: ${NON_GUARANTEE_DISCLAIMER} Civic Help Setu does not submit this draft automatically.`,
  ];

  const summaryText = lines.join('\n');
  const markdownText = lines
    .map((line, i) => (i === 0 ? `# ${line}` : line))
    .join('\n');

  return {
    valid: true,
    error: '',
    summaryText,
    markdownText,
    disclaimer: NON_GUARANTEE_DISCLAIMER,
  };
}

export function parseGrievanceShareParams(searchParams) {
  const params =
    searchParams instanceof URLSearchParams
      ? searchParams
      : new URLSearchParams(String(searchParams || ''));

  const officeCategory = pickAllowed(params.get('office'), ['all', ...OFFICE_CATEGORIES], 'all');
  const complaintDomain = pickAllowed(params.get('domain'), ['all', ...COMPLAINT_DOMAINS], 'all');
  const respondentScope = pickAllowed(params.get('scope'), ['all', ...RESPONDENT_SCOPES], 'all');
  const state = pickAllowed(params.get('state'), ['All', ...INDIAN_STATES_AND_UTS], 'All');
  const status = pickAllowed(params.get('status'), ['all', ...DIRECTORY_STATUSES], 'all');

  const rawQuery = normalizeSearchQuery(params.get('q') || '');
  const queryBlockedForPrivacy = hasSensitivePersonalData(rawQuery);
  const query = queryBlockedForPrivacy ? '' : rawQuery;

  return {
    officeCategory,
    complaintDomain,
    respondentScope,
    state,
    status,
    query,
    queryBlockedForPrivacy,
  };
}

export function buildSafeGrievanceShareUrl(
  basePath = '/disability-grievance-navigator',
  filters = {}
) {
  const params = new URLSearchParams();
  const omitted = [];

  const officeCategory = pickAllowed(filters.officeCategory, ['all', ...OFFICE_CATEGORIES], 'all');
  if (officeCategory !== 'all') params.set('office', officeCategory);

  const complaintDomain = pickAllowed(filters.complaintDomain, ['all', ...COMPLAINT_DOMAINS], 'all');
  if (complaintDomain !== 'all') params.set('domain', complaintDomain);

  const respondentScope = pickAllowed(filters.respondentScope, ['all', ...RESPONDENT_SCOPES], 'all');
  if (respondentScope !== 'all' && respondentScope !== 'unspecified') {
    params.set('scope', respondentScope);
  }

  const state = pickAllowed(filters.state, ['All', ...INDIAN_STATES_AND_UTS], 'All');
  if (state !== 'All') params.set('state', state);

  const status = pickAllowed(filters.status, ['all', ...DIRECTORY_STATUSES], 'all');
  if (status !== 'all') params.set('status', status);

  const rawQuery = normalizeSearchQuery(filters.query || '').trim();
  if (rawQuery) {
    if (hasSensitivePersonalData(rawQuery)) {
      omitted.push('search text (blocked for privacy)');
    } else {
      params.set('q', rawQuery);
    }
  }

  if (filters.hasPrivateNotes) {
    omitted.push('private follow-up notes');
  }
  if (filters.hasSummaryDraft) {
    omitted.push('complaint summary builder draft');
  }

  const qs = params.toString();
  return {
    path: qs ? `${basePath}?${qs}` : basePath,
    omitted,
  };
}
