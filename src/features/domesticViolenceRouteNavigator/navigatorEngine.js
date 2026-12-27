/**
 * @file navigatorEngine.js
 * @description Deterministic, SSR-safe routing, relief mapping, district directory
 * filtering, local safety-plan summarization, Quick-Exit cleanup, and CWE-1236-safe
 * CSV export logic for Issue #3302.
 *
 * Strictly non-public and non-transmitting:
 * - Zero network requests, zero shared/public incident creation, zero automatic alerts.
 * - Zero legal outcome or monetary compensation/maintenance predictions.
 */

import {
  CATALOG_REFERENCE_DATE,
  DEVICE_SAFETY_OPTIONS,
  DISTRICT_CONTACT_DIRECTORY,
  EMERGENCY_HELPLINES,
  ENTRY_CHANNEL_OPTIONS,
  FRESHNESS_THRESHOLDS,
  PERSON_ROLE_OPTIONS,
  RELIEF_CATEGORIES,
  SAFE_QUICK_EXIT_URL,
  SAFETY_PLANNING_CHECKLIST,
  SITUATION_OPTIONS,
  SUPPORT_ROLE_CHANNELS,
} from './catalog.js';
import {
  isOfficialDirectoryUrl,
  redactSensitiveText,
  resolveSafeQuickExitUrl,
  safeHelplineHref,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeRouteClaims,
} from './privacy.js';

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (Last verified >180 days ago — re-check official portal)',
  unverified: 'Unverified / Missing verification date',
});

const SITUATION_CHANNEL_MAP = Object.freeze({
  immediate_danger: ['police_emergency', 'one_stop_centre', 'medical_facility', 'shelter_home', 'protection_officer'],
  lockout_or_eviction: ['one_stop_centre', 'protection_officer', 'shelter_home', 'magistrate_legal_aid', 'police_emergency'],
  shelter_or_medical_need: ['one_stop_centre', 'medical_facility', 'shelter_home', 'protection_officer', 'service_provider'],
  protection_and_court_orders: ['protection_officer', 'magistrate_legal_aid', 'service_provider', 'one_stop_centre'],
  economic_abuse_documents: ['protection_officer', 'magistrate_legal_aid', 'one_stop_centre', 'service_provider'],
  child_safety_custody: ['magistrate_legal_aid', 'protection_officer', 'one_stop_centre', 'police_emergency'],
  order_breach: ['police_emergency', 'protection_officer', 'magistrate_legal_aid', 'one_stop_centre'],
});

const SITUATION_RELIEF_MAP = Object.freeze({
  immediate_danger: ['shelter_medical_aid', 'protection_order', 'interim_ex_parte', 'breach_appeal_criminal'],
  lockout_or_eviction: ['residence_order', 'interim_ex_parte', 'shelter_medical_aid', 'protection_order'],
  shelter_or_medical_need: ['shelter_medical_aid', 'interim_ex_parte', 'protection_order', 'monetary_relief'],
  protection_and_court_orders: ['protection_order', 'residence_order', 'monetary_relief', 'interim_ex_parte', 'compensation_order'],
  economic_abuse_documents: ['monetary_relief', 'residence_order', 'protection_order', 'compensation_order'],
  child_safety_custody: ['custody_order', 'protection_order', 'interim_ex_parte', 'monetary_relief'],
  order_breach: ['breach_appeal_criminal', 'protection_order', 'residence_order', 'interim_ex_parte'],
});

const PERSON_ROLE_GUIDANCE = Object.freeze({
  wife_spouse:
    'Under PWDVA Section 2(a) & 2(f), a wife is covered across any religion. Reliefs under PWDVA Sections 18–22 can be sought before a JMFC (Section 12) or inside pending Family/Civil/Matrimonial proceedings (Section 26), alongside free legal aid under Legal Services Authorities Act Section 12(c).',
  live_in_partner:
    'PWDVA Section 2(f) covers a relationship "in the nature of marriage" (live-in relationship meeting statutory cohabitation criteria clarified by Supreme Court decisions). Ask DLSA counsel about facts showing shared household and domestic relationship.',
  mother_daughter_relative:
    'PWDVA Section 2(a) & 2(f) cover any woman (mother, sister, daughter, widowed daughter-in-law) living or having lived in a domestic relationship within a shared household with the respondent.',
  trusted_supporter:
    'Under PWDVA Section 4(1), any person who has reason to believe an act of domestic violence has been, is being, or is likely to be committed may inform a Protection Officer in good faith without civil or criminal liability (Section 4(2)). Always respect the survivor’s consent, timing, and device safety.',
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
 * Evaluates verification freshness relative to referenceDate.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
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

function enrichChannel(channel, referenceDate = CATALOG_REFERENCE_DATE) {
  const urlCheck = isOfficialDirectoryUrl(channel.sourceUrl);
  return {
    ...channel,
    safeSourceUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    sourceStatus: urlCheck.status,
    freshness: evaluateFreshness(channel.lastVerifiedDate, referenceDate),
  };
}

function enrichRelief(relief, referenceDate = CATALOG_REFERENCE_DATE) {
  const urlCheck = isOfficialDirectoryUrl(relief.sourceUrl);
  return {
    ...relief,
    safeSourceUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    sourceStatus: urlCheck.status,
    freshness: evaluateFreshness(relief.lastVerifiedDate, referenceDate),
  };
}

function enrichDirectoryEntry(entry, referenceDate = CATALOG_REFERENCE_DATE) {
  const urlCheck = isOfficialDirectoryUrl(entry.portalUrl);
  const firstNumber = typeof entry.verifiedPhone === 'string'
    ? entry.verifiedPhone.split('/')[0].trim()
    : '';
  return {
    ...entry,
    safePortalUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    portalStatus: urlCheck.status,
    safeTelHref: firstNumber ? safeHelplineHref(firstNumber) : '',
    freshness: evaluateFreshness(entry.lastVerifiedDate, referenceDate),
  };
}

function buildCourtAndSupportSteps(situation, entryChannel) {
  const steps = [];

  if (situation === 'immediate_danger' || situation === 'order_breach') {
    steps.push({
      stepNumber: 1,
      heading:
        situation === 'order_breach'
          ? 'Immediate Breach Action (PWDVA Secs. 31–32 & 112)'
          : 'Immediate Physical Safety & Rescue (112 / 181)',
      detail:
        situation === 'order_breach'
          ? 'If a Protection Order is being violated right now, call 112 with your Protection Order copy/date and alert your Protection Officer and DLSA lawyer. Breach of a Protection Order is a cognizable, non-bailable offence under Sections 31–32.'
          : 'Move to a safer room or exit away from danger if possible, and call 112 (Police/Medical) or 181 (Women Helpline / One Stop Centre) when safe. Do not confront an armed or violent person over belongings.',
    });
  } else {
    steps.push({
      stepNumber: 1,
      heading: 'Confidential Support & Immediate Stabilization (181 / OSC / Medical / Shelter)',
      detail:
        'Connect with 181 / Sakhi One Stop Centre, a District Protection Officer (Secs. 8–9), or a Registered Service Provider (Sec. 10) for confidential counselling, medical care (Sec. 7), or temporary shelter (Sec. 6) without creating any public record.',
    });
  }

  steps.push({
    stepNumber: 2,
    heading: 'Optional Domestic Incident Report (Form I, Rule 5) & Medical Records',
    detail:
      entryChannel === 'magistrate_dlsa'
        ? 'A Protection Officer or Registered Service Provider can record a Domestic Incident Report (DIR) in Form I (Rule 5). Note: under settled law, a Magistrate can also entertain a direct Section 12 application even without a prior DIR—confirm with your DLSA counsel.'
        : 'Ask the Protection Officer, One Stop Centre, or Registered Service Provider to record a confidential Form I Domestic Incident Report (DIR) if you consent, and keep hospital treatment / MLC copies (Sec. 7) in a safe place.',
  });

  steps.push({
    stepNumber: 3,
    heading: 'Magistrate Application (Form II, Sec. 12) & Free DLSA Legal Aid (Sec. 12(c))',
    detail:
      'File Form II before the Judicial Magistrate First Class / Metropolitan Magistrate where you presently reside (even temporarily at a shelter/parental home), where you work, or where abuse occurred (Sec. 27)—or request reliefs inside a pending Family/Civil suit (Sec. 26). Women receive free DLSA panel counsel via 15100 without an income ceiling.',
  });

  steps.push({
    stepNumber: 4,
    heading: 'Urgent Interim / Ex Parte Relief (Sec. 23, Form III Affidavit) & Enforcement',
    detail:
      'Where imminent danger, lockout, or deprivation exists, request interim or ex parte orders under Section 23 (Form III affidavit) at the first hearing (Sec. 12(4) aims for listing within 3 days). Keep certified copies safely for police enforcement (Sec. 19(5) / Sec. 31) and note the 30-day Sessions appeal timeline (Sec. 29).',
  });

  return steps;
}

/**
 * Computes tailored, non-public, non-predictive route guidance under Indian
 * domestic-violence law for the selected scenario.
 * @param {{
 *   situation?: string,
 *   personRole?: string,
 *   entryChannel?: string,
 *   deviceSafety?: string,
 *   referenceDate?: string,
 * }} [input]
 * @returns {object}
 */
export function evaluateDomesticViolenceRoute({
  situation = 'protection_and_court_orders',
  personRole = 'wife_spouse',
  entryChannel = 'unsure_safest',
  deviceSafety = 'private_device',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const validSituation = SITUATION_OPTIONS.some((item) => item.id === situation)
    ? situation
    : 'protection_and_court_orders';
  const validRole = PERSON_ROLE_OPTIONS.some((item) => item.id === personRole)
    ? personRole
    : 'wife_spouse';
  const validChannel = ENTRY_CHANNEL_OPTIONS.some((item) => item.id === entryChannel)
    ? entryChannel
    : 'unsure_safest';
  const validDeviceSafety = DEVICE_SAFETY_OPTIONS.some((item) => item.id === deviceSafety)
    ? deviceSafety
    : 'private_device';

  const isUrgentSituation =
    validSituation === 'immediate_danger' ||
    validSituation === 'lockout_or_eviction' ||
    validSituation === 'shelter_or_medical_need' ||
    validSituation === 'child_safety_custody' ||
    validSituation === 'order_breach';

  const quickExitRecommended = validDeviceSafety === 'shared_or_monitored' || isUrgentSituation;

  const baseChannelOrder = SITUATION_CHANNEL_MAP[validSituation] || [];
  const preferredChannelId =
    validChannel !== 'unsure_safest' && SUPPORT_ROLE_CHANNELS.some((c) => c.id === validChannel)
      ? validChannel
      : null;

  const orderedChannelIds = [
    ...(preferredChannelId ? [preferredChannelId] : []),
    ...baseChannelOrder.filter((id) => id !== preferredChannelId),
  ];

  const primaryChannelIds = orderedChannelIds.slice(0, 3);
  const primaryChannels = primaryChannelIds
    .map((id) => SUPPORT_ROLE_CHANNELS.find((c) => c.id === id))
    .filter(Boolean)
    .map((c) => enrichChannel(c, referenceDate));

  const secondaryChannels = SUPPORT_ROLE_CHANNELS.filter(
    (c) => !primaryChannelIds.includes(c.id),
  ).map((c) => enrichChannel(c, referenceDate));

  const targetReliefIds = SITUATION_RELIEF_MAP[validSituation] || ['protection_order', 'residence_order'];
  const recommendedReliefs = targetReliefIds
    .map((id) => RELIEF_CATEGORIES.find((r) => r.id === id))
    .filter(Boolean)
    .map((r) => enrichRelief(r, referenceDate));

  const otherReliefs = RELIEF_CATEGORIES.filter((r) => !targetReliefIds.includes(r.id)).map(
    (r) => enrichRelief(r, referenceDate),
  );

  let safetyHeadline = 'Confidential Support & Statutory Route Ready';
  if (validSituation === 'immediate_danger') {
    safetyHeadline =
      'URGENT SAFETY PRIORITY: Reach a safer place first and contact 112 (Police/Medical) or 181 (Women Helpline / One Stop Centre) when safe.';
  } else if (validSituation === 'order_breach') {
    safetyHeadline =
      'ORDER BREACH PRIORITY: Violation of a Protection Order is a cognizable, non-bailable offence (PWDVA Secs. 31–32). Call 112 with your order details and alert your Protection Officer.';
  } else if (validSituation === 'lockout_or_eviction' || validSituation === 'shelter_or_medical_need') {
    safetyHeadline =
      'URGENT PROTECTION & CARE: You do not need identity documents or a police FIR to seek emergency shelter (Sec. 6), hospital care (Sec. 7), or 181 / One Stop Centre aid.';
  } else if (validDeviceSafety === 'shared_or_monitored') {
    safetyHeadline =
      'DEVICE PRIVACY ALERT: Keep local browser saving OFF, use Private/Incognito browsing where possible, and use Quick Exit whenever needed.';
  }

  return {
    inputs: {
      situation: validSituation,
      personRole: validRole,
      entryChannel: validChannel,
      deviceSafety: validDeviceSafety,
    },
    safetyPriority: {
      isUrgent: isUrgentSituation,
      quickExitRecommended,
      headline: safetyHeadline,
      devicePrivacyNotice:
        validDeviceSafety === 'shared_or_monitored'
          ? 'Shared/monitored device selected: Quick Exit wipes local notes in this app and redirects away, but cannot clear normal browser history.'
          : 'Trusted device selected: Local saving remains OFF unless you explicitly opt in on Tab 4.',
    },
    roleSpecificNote: PERSON_ROLE_GUIDANCE[validRole],
    primaryChannels,
    secondaryChannels,
    recommendedReliefs,
    otherReliefs,
    courtAndSupportSteps: buildCourtAndSupportSteps(validSituation, validChannel),
    confidentialityNotices: [
      'No shared or public incident record is created when you use this navigator.',
      'No notifications, messages, or calls are sent without your explicit click or personal call.',
      'Under PWDVA Section 16, either party or the Magistrate may direct in-camera (closed-door) court hearings for privacy.',
      'Notified shelter locations are kept confidential and coordinated discreetly via 181, One Stop Centres, or Protection Officers.',
    ],
    guardrails: Object.freeze({
      createsSharedOrPublicRecord: false,
      sendsNotificationsWithoutExplicitAction: false,
      submitsOfficialDirOrApplication: false,
      predictsOutcomeOrAmount: false,
      determinesLegalEligibility: false,
    }),
  };
}

/**
 * Filters verified emergency helplines with tel: validation and freshness status.
 * @param {string} [referenceDate]
 */
export function getVerifiedHelplines(referenceDate = CATALOG_REFERENCE_DATE) {
  return EMERGENCY_HELPLINES.map((entry) => {
    const urlCheck = isOfficialDirectoryUrl(entry.portalUrl);
    return {
      ...entry,
      safeTelHref: safeHelplineHref(entry.number),
      safePortalUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
      freshness: evaluateFreshness(entry.lastVerifiedDate, referenceDate),
    };
  });
}

/**
 * Filters district directory entries by query, state, support channel, and provenance.
 * Keeps official verified directory entries strictly separate from [Illustrative Demo] entries.
 * @param {{
 *   query?: string,
 *   stateFilter?: string,
 *   supportTypeFilter?: string,
 *   provenanceFilter?: string,
 *   referenceDate?: string,
 * }} [filters]
 */
export function filterDistrictContacts({
  query = '',
  stateFilter = 'all',
  supportTypeFilter = 'all',
  provenanceFilter = 'all',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return DISTRICT_CONTACT_DIRECTORY.filter((entry) => {
    if (stateFilter !== 'all' && entry.state !== stateFilter) return false;
    if (supportTypeFilter !== 'all' && entry.supportType !== supportTypeFilter) return false;
    if (provenanceFilter !== 'all' && entry.provenance !== provenanceFilter) return false;
    if (!q) return true;
    return [
      entry.state,
      entry.district,
      entry.officeTitle,
      entry.officeAddressNote,
      entry.verificationNote,
      entry.verifiedPhone || '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  }).map((entry) => enrichDirectoryEntry(entry, referenceDate));
}

/**
 * Filters plain-language statutory relief categories by keyword.
 * @param {string} [query]
 * @param {string} [referenceDate]
 */
export function filterReliefCategories(query = '', referenceDate = CATALOG_REFERENCE_DATE) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return RELIEF_CATEGORIES.filter((item) => {
    if (!q) return true;
    return [
      item.title,
      item.citation,
      item.plainLanguageSummary,
      ...item.examplesCovered,
      item.whoPassesOrProvides,
      item.filingAndProofNote,
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  }).map((item) => enrichRelief(item, referenceDate));
}

/**
 * Summarizes completion state of the local-only safety planning checklist.
 * @param {string[]} [checkedIds]
 */
export function summarizeSafetyChecklist(checkedIds = []) {
  const set = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const items = SAFETY_PLANNING_CHECKLIST.map((item) => ({
    ...item,
    completed: set.has(item.id),
  }));
  const completedCount = items.filter((item) => item.completed).length;
  return {
    totalCount: items.length,
    completedCount,
    completionPercent: items.length ? Math.round((completedCount / items.length) * 100) : 0,
    items,
  };
}

/**
 * Validates private local safety & consultation notes against PII leakage and unsafe claims.
 * @param {{
 *   districtNote?: string,
 *   safeWordHint?: string,
 *   questionsForCounsel?: string,
 *   safetyReminder?: string,
 * }} [draft]
 */
export function validateLocalPlanDraft({
  districtNote = '',
  safeWordHint = '',
  questionsForCounsel = '',
  safetyReminder = '',
} = {}) {
  const errors = [];
  const fields = [
    ['District / Court note', districtNote],
    ['Safe-word / trusted-contact reminder', safeWordHint],
    ['Questions for Protection Officer / DLSA counsel', questionsForCounsel],
    ['Personal safety note', safetyReminder],
  ];

  for (const [label, value] of fields) {
    const pii = scanSensitiveInput(value);
    if (pii.hasSensitive) {
      errors.push(
        `${label}: remove raw ${pii.labels.join(', ')} so private identifiers are not saved or exported.`,
      );
    }
    const unsafe = scanUnsafeRouteClaims(value);
    if (unsafe.hasUnsafeClaim) {
      errors.push(`${label}: ${unsafe.reasons.join(' ')}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitizedFields: {
      districtNote: redactSensitiveText(districtNote),
      safeWordHint: redactSensitiveText(safeWordHint),
      questionsForCounsel: redactSensitiveText(questionsForCounsel),
      safetyReminder: redactSensitiveText(safetyReminder),
    },
  };
}

/**
 * Generates a neutral, redacted, local-only safety plan and consultation brief.
 * @param {object} [params]
 * @returns {string}
 */
export function buildLocalSafetyBrief({
  situation = 'protection_and_court_orders',
  personRole = 'wife_spouse',
  entryChannel = 'unsure_safest',
  deviceSafety = 'private_device',
  districtNote = '',
  safeWordHint = '',
  questionsForCounsel = '',
  safetyReminder = '',
  checkedIds = [],
} = {}) {
  const route = evaluateDomesticViolenceRoute({
    situation,
    personRole,
    entryChannel,
    deviceSafety,
  });
  const checklist = summarizeSafetyChecklist(checkedIds);

  const situationLabel =
    SITUATION_OPTIONS.find((item) => item.id === route.inputs.situation)?.label ||
    route.inputs.situation;
  const roleLabel =
    PERSON_ROLE_OPTIONS.find((item) => item.id === route.inputs.personRole)?.label ||
    route.inputs.personRole;

  const lines = [
    'DOMESTIC-VIOLENCE PROTECTION & SAFETY ROUTE SUMMARY (LOCAL PRIVATE COPY)',
    'RECORD STATUS: NON-PUBLIC LOCAL DRAFT ONLY — NOT TRANSMITTED, NOT AN OFFICIAL DIR OR COURT FILING',
    'NO AUTO-NOTIFICATIONS SENT · NO LEGAL OUTCOME OR MONETARY AMOUNT PREDICTED',
    '',
    `Scenario: ${situationLabel}`,
    `Relationship / Role Context: ${roleLabel}`,
    `District / Court Reference: ${redactSensitiveText(districtNote) || 'Not specified — confirm via State WCD / NALSA / eCourts'}`,
    '',
    'Immediate Verified National Helplines:',
    '- 112 (Emergency Response: Police / Medical / Rescue, 24x7)',
    '- 181 (Women Helpline / One Stop Centre Sakhi Routing, 24x7)',
    '- 14490 / 7827170170 (NCW 24x7 Domestic Violence Helpline)',
    '- 15100 (NALSA Free Legal Aid Helpline — DLSA Duty Counsel)',
    '- 1098 (Childline) · 14567 (Elderline) · 1930 (Cyber Crime Helpline)',
    '',
    'Primary Support Channels for This Route:',
    ...route.primaryChannels.map((c) => `- ${c.title} (${c.citation})`),
    '',
    'Relevant Statutory Relief Categories (Plain-Language Overview):',
    ...route.recommendedReliefs.map((r) => `- ${r.title} [${r.citation}]`),
    '',
    `Local Safety Planning Checklist Progress: ${checklist.completedCount}/${checklist.totalCount} (${checklist.completionPercent}%)`,
    ...checklist.items.map(
      (item) => `- [${item.completed ? 'x' : ' '}] (${item.stage}) ${item.title}`,
    ),
    '',
    `Safe-Word / Trusted Contact Reminder (No Raw Phone/ID): ${redactSensitiveText(safeWordHint) || 'None entered'}`,
    `Questions for Protection Officer / DLSA Counsel: ${redactSensitiveText(questionsForCounsel) || 'None entered'}`,
    `Personal Safety Reminder: ${redactSensitiveText(safetyReminder) || 'None entered'}`,
    '',
    'Shared-Device Warning: Delete downloaded files or move them to a secure location if anyone checks this device.',
  ];

  return lines.join('\n');
}

/**
 * Exports the safety planning checklist and verified route references as CWE-1236-safe CSV.
 * @param {{ checkedIds?: string[], contacts?: object[], reliefs?: object[] }} [params]
 * @returns {string}
 */
export function exportSafetyPlanCsv({
  checkedIds = [],
  contacts = DISTRICT_CONTACT_DIRECTORY,
  reliefs = RELIEF_CATEGORIES,
} = {}) {
  const checklist = summarizeSafetyChecklist(checkedIds);
  const rows = [
    ['Section', 'Category_Or_Stage', 'Title', 'Citation_Or_Number', 'Status_Or_Verification_Note']
      .map(sanitizeCsvCell)
      .join(','),
  ];

  for (const item of checklist.items) {
    rows.push(
      [
        'Safety Checklist',
        item.stage,
        item.title,
        'Local Safety Plan',
        item.completed ? 'Completed' : 'Pending',
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  for (const relief of reliefs) {
    rows.push(
      [
        'Statutory Relief',
        'PWDVA / Allied Law',
        relief.title,
        relief.citation,
        relief.whoPassesOrProvides,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  for (const contact of contacts) {
    rows.push(
      [
        contact.isIllustrativeDemo ? 'Illustrative Demo' : 'Official Directory',
        `${contact.state} · ${contact.district}`,
        contact.officeTitle,
        contact.verifiedPhone || 'Confirm via State WCD portal / 181',
        contact.portalUrl || contact.officeAddressNote,
      ]
        .map(sanitizeCsvCell)
        .join(','),
    );
  }

  return `${rows.join('\n')}\n`;
}

/**
 * Executes optional Quick-Exit cleanup deterministically: clears local storage, resets
 * caller UI state, and redirects to a validated safe HTTPS destination without creating
 * shared records or firing notifications.
 * @param {{
 *   clearStorageFn?: () => void,
 *   onResetState?: () => void,
 *   onNavigate?: (url: string) => void,
 *   targetUrl?: string,
 * }} [options]
 * @returns {{ exited: boolean, cleared: boolean, navigated: boolean, targetUrl: string }}
 */
export function performQuickExitCleanup({
  clearStorageFn,
  onResetState,
  onNavigate,
  targetUrl = SAFE_QUICK_EXIT_URL,
} = {}) {
  const safeTarget = resolveSafeQuickExitUrl(targetUrl);
  if (typeof clearStorageFn === 'function') clearStorageFn();
  if (typeof onResetState === 'function') onResetState();

  let navigated = false;
  if (typeof onNavigate === 'function') {
    onNavigate(safeTarget);
    navigated = true;
  } else if (typeof window !== 'undefined' && window.location && typeof window.location.replace === 'function') {
    try {
      window.location.replace(safeTarget);
      navigated = true;
    } catch {
      navigated = false;
    }
  }

  return {
    exited: true,
    cleared: true,
    navigated,
    targetUrl: safeTarget,
  };
}
