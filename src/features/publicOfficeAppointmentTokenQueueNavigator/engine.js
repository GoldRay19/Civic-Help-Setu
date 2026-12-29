/**
 * @file engine.js
 * @description Deterministic, pure routing and live-queue gatekeeper engine for
 * the Public Office Appointment, Token and Queue Accessibility Navigator (#7336).
 */

import {
  ACCESSIBILITY_NEEDS,
  DEFAULT_AS_OF_DATE,
  JURISDICTIONS,
  LIVE_QUEUE_INTEGRATION_STATUS,
  MAX_FRESHNESS_AGE_DAYS,
  MAX_LIVE_FEED_AGE_MINUTES,
  OFFICE_CATEGORIES,
  SOURCE_RECORDS,
} from './catalog.js';
import { redactNavigatorText, safeHttpUrl, sanitizePlainText } from './privacy.js';
import {
  isOfficialHttpsUrl,
  isValidIsoDate,
  validateCorrectionReport,
  validateLiveFeedPayload,
  validateNonNegativeFiniteNumber,
} from './schema.js';

export const FRESHNESS_BADGE_MAP = Object.freeze({
  verified: { code: 'VERIFIED', label: 'Verified official reference' },
  outdated: { code: 'OUTDATED', label: 'Outdated — re-verify on portal' },
  conflicting: { code: 'CONFLICTING', label: 'Conflicting notices — portal prevails' },
  incomplete: { code: 'INCOMPLETE', label: 'Incomplete — office-specific details unconfirmed' },
  unavailable: { code: 'UNAVAILABLE', label: 'Unavailable — no live feed integrated' },
});

export function daysBetweenIsoDates(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / 86400000);
}

export function evaluateFreshness(
  record,
  { asOfDate = DEFAULT_AS_OF_DATE, maxAgeDays = MAX_FRESHNESS_AGE_DAYS } = {}
) {
  if (!record || typeof record !== 'object') {
    return {
      effectiveState: 'unavailable',
      badge: FRESHNESS_BADGE_MAP.unavailable,
      ageDays: null,
      warning: 'Record metadata is missing or invalid.',
    };
  }

  const declared = record.freshnessState;
  const ageDays = daysBetweenIsoDates(record.lastVerifiedAt, asOfDate);

  if (declared === 'unavailable') {
    return {
      effectiveState: 'unavailable',
      badge: FRESHNESS_BADGE_MAP.unavailable,
      ageDays,
      warning: 'Live data or authority integration is currently unavailable.',
    };
  }

  if (declared === 'conflicting') {
    return {
      effectiveState: 'conflicting',
      badge: FRESHNESS_BADGE_MAP.conflicting,
      ageDays,
      warning: 'Conflicting notices exist; verify the latest directive on the official portal.',
    };
  }

  if (declared === 'incomplete') {
    return {
      effectiveState: 'incomplete',
      badge: FRESHNESS_BADGE_MAP.incomplete,
      ageDays,
      warning: 'Local office details are not centrally published. Confirm directly with the office.',
    };
  }

  if (declared === 'outdated') {
    return {
      effectiveState: 'outdated',
      badge: FRESHNESS_BADGE_MAP.outdated,
      ageDays,
      warning: 'Marked outdated and awaiting re-verification against the official portal.',
    };
  }

  if (!isValidIsoDate(record.lastVerifiedAt)) {
    return {
      effectiveState: 'incomplete',
      badge: FRESHNESS_BADGE_MAP.incomplete,
      ageDays: null,
      warning: 'Verification date is missing or invalid.',
    };
  }

  if (ageDays !== null && ageDays < 0) {
    return {
      effectiveState: 'conflicting',
      badge: FRESHNESS_BADGE_MAP.conflicting,
      ageDays,
      warning: 'Verification date is in the future relative to the reference date.',
    };
  }

  if (ageDays !== null && ageDays > maxAgeDays) {
    return {
      effectiveState: 'outdated',
      badge: FRESHNESS_BADGE_MAP.outdated,
      ageDays,
      warning: `Last verified ${ageDays} days ago (exceeds ${maxAgeDays}-day freshness target).`,
    };
  }

  if (!isOfficialHttpsUrl(record.sourceUrl)) {
    return {
      effectiveState: 'incomplete',
      badge: FRESHNESS_BADGE_MAP.incomplete,
      ageDays,
      warning: 'Official HTTPS .gov.in / .nic.in source URL is missing or invalid.',
    };
  }

  return {
    effectiveState: 'verified',
    badge: FRESHNESS_BADGE_MAP.verified,
    ageDays,
    warning: null,
  };
}

export function resolveJurisdiction(jurisdictionId, list = JURISDICTIONS) {
  const safeList = Array.isArray(list) ? list : [];
  const exact = safeList.find((j) => j.id === jurisdictionId);
  if (exact) {
    return {
      jurisdiction: exact,
      isFallback: exact.tier === 'fallback',
    };
  }
  const fallback =
    safeList.find((j) => j.id === 'other_state_ut') ||
    safeList[0] ||
    null;
  return {
    jurisdiction: fallback,
    isFallback: true,
  };
}

export function resolveOfficeCategory(officeCategoryId, list = OFFICE_CATEGORIES) {
  const safeList = Array.isArray(list) ? list : [];
  return safeList.find((c) => c.id === officeCategoryId) || safeList[0] || null;
}

export function resolveAccessibilityNeed(needId, list = ACCESSIBILITY_NEEDS) {
  const safeList = Array.isArray(list) ? list : [];
  return safeList.find((n) => n.id === needId) || safeList[0] || null;
}

export function evaluateLiveQueueStatus(
  feed = null,
  { nowIso = null, maxAgeMinutes = MAX_LIVE_FEED_AGE_MINUTES, isIllustrativeDemo = false } = {}
) {
  if (!feed) {
    return {
      status: LIVE_QUEUE_INTEGRATION_STATUS.status,
      showNumericValues: false,
      isIllustrativeDemo: false,
      estimatedWaitMinutes: null,
      currentTokenNumber: null,
      displayWaitText: 'Unavailable — no live integration (confirm with office)',
      displayTokenText: 'Unavailable — confirm at counter',
      ageMinutes: null,
      sourceUrl: null,
      reasons: [LIVE_QUEUE_INTEGRATION_STATUS.notice],
    };
  }

  const validation = validateLiveFeedPayload(feed, { nowIso, maxAgeMinutes });
  if (!validation.valid) {
    return {
      status: 'suppressed_unverified_or_stale',
      showNumericValues: false,
      isIllustrativeDemo: Boolean(isIllustrativeDemo),
      estimatedWaitMinutes: null,
      currentTokenNumber: null,
      displayWaitText: 'Unavailable — numeric wait suppressed (confirm with office)',
      displayTokenText: 'Unavailable — token number suppressed',
      ageMinutes: validation.ageMinutes,
      sourceUrl: isOfficialHttpsUrl(feed.sourceUrl) ? safeHttpUrl(feed.sourceUrl) : null,
      reasons: validation.reasons,
    };
  }

  const hasValidWait = validateNonNegativeFiniteNumber(feed.estimatedWaitMinutes);
  const hasValidToken =
    validateNonNegativeFiniteNumber(feed.currentTokenNumber) &&
    Number.isInteger(feed.currentTokenNumber);

  if (!hasValidWait && !hasValidToken) {
    return {
      status: 'connected_values_missing',
      showNumericValues: false,
      isIllustrativeDemo: Boolean(isIllustrativeDemo),
      estimatedWaitMinutes: null,
      currentTokenNumber: null,
      displayWaitText: 'Unavailable — feed did not supply wait time (never shown as 0)',
      displayTokenText: 'Unavailable — feed did not supply token position',
      ageMinutes: validation.ageMinutes,
      sourceUrl: safeHttpUrl(feed.sourceUrl),
      reasons: ['Feed is fresh and official, but numeric queue metrics were missing or invalid.'],
    };
  }

  return {
    status: isIllustrativeDemo ? 'illustrative_demo_fresh_feed' : 'verified_authority_live_feed',
    showNumericValues: true,
    isIllustrativeDemo: Boolean(isIllustrativeDemo),
    estimatedWaitMinutes: hasValidWait ? feed.estimatedWaitMinutes : null,
    currentTokenNumber: hasValidToken ? feed.currentTokenNumber : null,
    displayWaitText: hasValidWait
      ? `${feed.estimatedWaitMinutes} min${isIllustrativeDemo ? ' (ILLUSTRATIVE SAMPLE ONLY)' : ' (authority feed — no guarantee)'}`
      : 'Unavailable — feed omitted wait time',
    displayTokenText: hasValidToken
      ? `Token #${feed.currentTokenNumber}${isIllustrativeDemo ? ' (ILLUSTRATIVE SAMPLE ONLY)' : ' (authority feed — does not reserve slot)'}`
      : 'Unavailable — feed omitted token number',
    ageMinutes: validation.ageMinutes,
    sourceUrl: safeHttpUrl(feed.sourceUrl),
    reasons: isIllustrativeDemo
      ? ['Sample payload passed all freshness checks. Not live data for any real office.']
      : ['Verified authority-live HTTPS feed within freshness window. Does not reserve a token.'],
  };
}

export function getApplicableSources({
  jurisdictionId = 'national_central',
  officeCategoryId = 'district_sewa_kendra',
  topicFilter = 'all',
  freshnessFilter = 'all',
  searchQuery = '',
  asOfDate = DEFAULT_AS_OF_DATE,
  records = SOURCE_RECORDS,
} = {}) {
  if (!Array.isArray(records)) return [];
  const normalizedQuery = sanitizePlainText(searchQuery || '', { max: 120, multiline: false }).toLowerCase();

  return records
    .map((record) => ({
      ...record,
      freshness: evaluateFreshness(record, { asOfDate }),
    }))
    .filter((record) => {
      const matchesJurisdiction =
        jurisdictionId === 'all' ||
        record.jurisdictions.includes('national_central') ||
        record.jurisdictions.includes(jurisdictionId);
      const matchesOffice =
        officeCategoryId === 'all' ||
        record.officeCategories.includes('all') ||
        record.officeCategories.includes(officeCategoryId);
      const matchesTopic = topicFilter === 'all' || record.topic === topicFilter;
      const matchesFreshness =
        freshnessFilter === 'all' || record.freshness.effectiveState === freshnessFilter;
      const matchesSearch =
        !normalizedQuery ||
        record.title.toLowerCase().includes(normalizedQuery) ||
        record.authority.toLowerCase().includes(normalizedQuery) ||
        record.summary.toLowerCase().includes(normalizedQuery) ||
        record.geography.toLowerCase().includes(normalizedQuery);
      return matchesJurisdiction && matchesOffice && matchesTopic && matchesFreshness && matchesSearch;
    });
}

export function buildChecklist({
  officeCategory,
  accessibilityNeed,
  hasInternetAccess = true,
  isFallbackJurisdiction = false,
} = {}) {
  const items = [];
  if (officeCategory && Array.isArray(officeCategory.documents)) {
    for (const doc of officeCategory.documents) {
      items.push({
        id: doc.id,
        category: 'document',
        label: doc.label,
        required: Boolean(doc.required),
      });
    }
  }

  items.push(
    {
      id: 'prep_confirm_hours',
      category: 'verification',
      label: 'Confirm current office hours, lunch break, and public-holiday closures directly with the office.',
      required: true,
    },
    {
      id: 'prep_confirm_token_rule',
      category: 'verification',
      label: 'Confirm whether a pre-booked slot or daily paper token is required and what time token issue closes.',
      required: true,
    },
    {
      id: 'prep_confirm_fee',
      category: 'verification',
      label: 'Verify the official fee on the .gov.in / .nic.in portal and insist on an official receipt for any payment.',
      required: true,
    }
  );

  if (isFallbackJurisdiction) {
    items.push({
      id: 'prep_fallback_state_rule',
      category: 'verification',
      label: 'Your State/UT uses fallback guidance here — verify state-specific portal and rules before travelling.',
      required: true,
    });
  }

  if (!hasInternetAccess || accessibilityNeed?.id === 'no_smartphone_offline') {
    items.push({
      id: 'prep_offline_fallback',
      category: 'accessibility',
      label: 'Ask about the in-person help desk, paper token, or authorised Common Service Centre / assisted intake option.',
      required: true,
    });
  }

  if (
    accessibilityNeed &&
    accessibilityNeed.id !== 'none_specified' &&
    accessibilityNeed.id !== 'no_smartphone_offline'
  ) {
    items.push({
      id: 'prep_access_request',
      category: 'accessibility',
      label: `Prepare a short neutral request describing your practical access need (${accessibilityNeed.label}) — no medical diagnosis required.`,
      required: false,
    });
  }

  items.push({
    id: 'prep_keep_grievance_ref',
    category: 'follow_up',
    label: 'Note the date, counter name/number, and official acknowledgement receipt if you need to raise a follow-up.',
    required: false,
  });

  return items;
}

export function buildNavigationPlan({
  jurisdictionId = 'national_central',
  officeCategoryId = 'district_sewa_kendra',
  accessibilityNeedId = 'none_specified',
  hasInternetAccess = true,
  asOfDate = DEFAULT_AS_OF_DATE,
} = {}) {
  const { jurisdiction, isFallback } = resolveJurisdiction(jurisdictionId);
  const office = resolveOfficeCategory(officeCategoryId);
  const need = resolveAccessibilityNeed(accessibilityNeedId);

  if (!jurisdiction || !office || !need) {
    return { valid: false, error: 'Required catalog records are unavailable.' };
  }

  const applicableSources = getApplicableSources({
    jurisdictionId: jurisdiction.id,
    officeCategoryId: office.id,
    asOfDate,
  });

  const dataQualityFlags = {
    outdatedCount: applicableSources.filter((s) => s.freshness.effectiveState === 'outdated').length,
    conflictingCount: applicableSources.filter((s) => s.freshness.effectiveState === 'conflicting').length,
    incompleteCount: applicableSources.filter((s) => s.freshness.effectiveState === 'incomplete').length,
    unavailableCount: applicableSources.filter((s) => s.freshness.effectiveState === 'unavailable').length,
    verifiedCount: applicableSources.filter((s) => s.freshness.effectiveState === 'verified').length,
  };

  const preferOffline = !hasInternetAccess || need.id === 'no_smartphone_offline';

  const appointmentRoute = {
    id: 'appointment_token',
    recommended: !preferOffline && office.bookingModel !== 'walk_in_or_local_token',
    title: 'Official Appointment / Pre-Booked Token Route',
    summary:
      office.bookingModel === 'appointment_mandatory_with_exceptions'
        ? 'Appointments are normally required for general visits. Check official notices for notified exceptions.'
        : 'Check the official portal first to book an appointment or download a pre-scheduled token before travelling.',
    officialUrl: office.officialDefaultUrl,
    feeStatus: office.feeStatus,
    deadlineStatus: office.deadlineStatus,
    steps: [
      'Open only verified HTTPS .gov.in or .nic.in portals — avoid third-party paid slot-booking agents.',
      'Check the current document checklist, fee schedule, and cancellation/reschedule window before confirming.',
      'Keep your appointment/ARN slip private and bring required originals plus photocopies.',
    ],
  };

  const walkInRoute = {
    id: 'walk_in_offline',
    recommended: preferOffline || office.bookingModel === 'walk_in_or_local_token',
    title: 'Walk-In / Offline & Accessible Fallback Route',
    summary: office.walkInAlternative,
    officialUrl: jurisdiction.citizenPortal.url,
    feeStatus: 'Pay only officially notified counter fees and collect a printed/digital receipt.',
    deadlineStatus: 'Walk-in cut-off times and daily token caps vary by office — confirm directly before visiting.',
    steps: [
      'Confirm in-person help-desk hours, lunch break, and holiday schedule before travelling.',
      'Ask specifically for paper-token or assisted intake if you do not have a smartphone or printer.',
      'Ask if an authorised online service alternative (e.g. e-District / UMANG / DigiLocker) can save a trip.',
    ],
  };

  const priorityReferences = [];
  if (
    ['step_free_mobility', 'disability_priority', 'communication_support', 'companion_assisted'].includes(
      need.id
    )
  ) {
    priorityReferences.push({
      label: 'RPwD Act, 2016 (Sections 2(y), 40, 42, 45) — reasonable accommodation & accessibility duties',
      url: 'https://www.indiacode.nic.in/handle/123456789/2155',
    });
    priorityReferences.push({
      label: 'Accessible India Campaign / DEPwD',
      url: 'https://accessibleindia.gov.in/',
    });
  }
  if (need.id === 'senior_citizen_support') {
    priorityReferences.push({
      label: 'Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (statutory framework)',
      url: 'https://www.indiacode.nic.in/handle/123456789/2009',
    });
  }

  const priorityRoute = {
    id: 'priority_accessibility',
    recommended: need.id !== 'none_specified' && need.id !== 'no_smartphone_offline',
    title: 'Priority Assistance & Reasonable Accommodation Route',
    summary:
      'Priority desks and queue accommodations differ by office. Civic Help Setu does NOT guarantee queue bypass or instant service, and never asks for your medical diagnosis.',
    references: priorityReferences,
    steps: [
      'Share only the practical support needed (e.g., seated waiting, step-free counter, large-print instructions, interpreter).',
      'Ask the reception/help desk whether a notified senior-citizen or disability-assistance counter is active today.',
      'If reasonable accommodation is refused, record the date, counter, and office notice (without taking photos of others) to file an official grievance.',
    ],
  };

  const complaintRoutes = [
    {
      label: jurisdiction.grievancePortal.label,
      authority: jurisdiction.grievancePortal.authority,
      url: jurisdiction.grievancePortal.url,
      whenToUse: `Primary official portal for ${jurisdiction.name} service-access or counter issues.`,
      lastVerifiedAt: jurisdiction.grievancePortal.lastVerifiedAt,
    },
  ];

  if (jurisdiction.grievancePortal.url !== 'https://pgportal.gov.in/') {
    complaintRoutes.push({
      label: 'CPGRAMS (Centralized Public Grievance Redress and Monitoring System)',
      authority: 'DARPG, Government of India',
      url: 'https://pgportal.gov.in/',
      whenToUse: 'Use for central government offices (PSK, UIDAI, central hospitals) or if state portal is unavailable.',
      lastVerifiedAt: '2026-12-28',
    });
  }

  if (
    ['step_free_mobility', 'disability_priority', 'communication_support'].includes(need.id)
  ) {
    complaintRoutes.push({
      label: 'Office of the Chief Commissioner for Persons with Disabilities (CCPD)',
      authority: 'DEPwD, Government of India',
      url: 'https://ccpdcourt.gov.in/',
      whenToUse: 'Statutory redress route regarding denial of accessibility or reasonable accommodation under RPwD Act, 2016.',
      lastVerifiedAt: '2026-12-28',
    });
  }

  const checklist = buildChecklist({
    officeCategory: office,
    accessibilityNeed: need,
    hasInternetAccess,
    isFallbackJurisdiction: isFallback,
  });

  const liveQueueStatus = evaluateLiveQueueStatus(null);

  return {
    valid: true,
    asOfDate,
    jurisdiction,
    isFallbackJurisdiction: isFallback,
    office,
    accessibilityNeed: need,
    hasInternetAccess: Boolean(hasInternetAccess),
    preferOffline,
    liveQueueStatus,
    routes: {
      appointmentRoute,
      walkInRoute,
      priorityRoute,
      onlineAlternative: office.onlineAlternative,
    },
    complaintRoutes,
    checklist,
    applicableSources,
    dataQualityFlags,
    assumptions: [
      'Independent informational tool only — no government affiliation or live API integration.',
      'No invented waiting times, daily token caps, office hours, fees, or guaranteed priority slots.',
      'State/local office circulars may override general summaries; always follow the latest official notice.',
    ],
  };
}

export function buildCorrectionDraft(input = {}) {
  const validation = validateCorrectionReport(input);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      draftText: '',
    };
  }

  const { issueType, jurisdiction, officeType, sourceUrl, summary } = validation.sanitized;
  const safeSummary = redactNavigatorText(summary);
  const safeSource = sourceUrl ? safeHttpUrl(sourceUrl) : 'Not provided';

  const draftText = [
    'Civic Help Setu — Source / Accessibility Correction Draft (Local Only — NOT Submitted)',
    `Issue Type: ${issueType}`,
    `Jurisdiction: ${jurisdiction}`,
    `Office / Service Type: ${officeType || 'Not specified'}`,
    `Official Reference URL: ${safeSource || 'Not provided'}`,
    `Summary: ${safeSummary}`,
    'Privacy note: Personal IDs, token/ARN numbers, phone numbers, emails, and diagnoses must NOT be included.',
  ].join('\n');

  return {
    valid: true,
    errors: [],
    draftText,
  };
}

export function buildPlainTextSummary(plan, checkedDocIds = [], visitNotes = '') {
  if (!plan || !plan.valid) return '';
  const checkedSet = new Set(Array.isArray(checkedDocIds) ? checkedDocIds : []);
  const lines = [
    'Public Office Appointment, Token & Queue Accessibility Plan',
    'Independent informational checklist — NOT an appointment reservation or live queue confirmation.',
    `Reference Date: ${plan.asOfDate}`,
    `Jurisdiction: ${plan.jurisdiction.name}${plan.isFallbackJurisdiction ? ' (Fallback guidance)' : ''}`,
    `Office Type: ${plan.office.label}`,
    `Access Need: ${plan.accessibilityNeed.label}`,
    `Live Queue Status: ${plan.liveQueueStatus.displayWaitText}`,
    '',
    'Recommended Path:',
    plan.preferOffline
      ? `- ${plan.routes.walkInRoute.title}`
      : `- ${plan.routes.appointmentRoute.title}`,
    `- Official Portal: ${plan.office.officialDefaultUrl}`,
    '',
    'Checklist:',
    ...plan.checklist.map(
      (item) => `[${checkedSet.has(item.id) ? 'x' : ' '}] ${item.label}${item.required ? ' (Required)' : ' (Optional)'}`
    ),
    '',
    'Escalation / Complaint Routes:',
    ...plan.complaintRoutes.map((route) => `- ${route.label}: ${route.url}`),
  ];

  const cleanNotes = redactNavigatorText(visitNotes || '').trim();
  if (cleanNotes) {
    lines.push('', `Personal Notes (redacted): ${cleanNotes}`);
  }

  return lines.join('\n');
}
