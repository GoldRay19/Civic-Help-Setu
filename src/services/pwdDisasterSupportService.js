/**
 * @file pwdDisasterSupportService.js
 * @description Domain service for Disaster Relief Registration and Assistive-Device
 * Replacement Support for Persons with Disabilities (#3744).
 *
 * Integrates with existing Civic Help Setu services:
 * - jurisdictionService.js (jurisdiction validation & matching)
 * - lostDocumentRecoveryNavigatorService.js (disaster exemptions & document recovery)
 * - issue2486AdipProcessService.js (ADIP scheme period & repair/agency routes)
 * - disasterReliefBoardService.js (offline emergency helplines)
 * - utils/safeContent.js & utils/searchParams.js (URL safety & privacy screening)
 */

import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions.js';
import {
  ACCESSIBLE_ALERT_CHANNELS,
  NON_GUARANTEE_DISCLAIMER,
  PWD_DISASTER_CATEGORIES,
  PWD_DISASTER_RULES,
  PWD_DISASTER_STATUSES,
  PWD_OFFICIAL_CONTACTS,
  PWD_PREPAREDNESS_CHECKLIST_ITEMS,
  PWD_STATE_PROVISIONS,
  PWD_SUPPORT_NEEDS,
  STALE_SOURCE_MAX_AGE_DAYS,
} from '../data/pwdDisasterSupportData.js';
import { getOfflineBoardEssentials } from './disasterReliefBoardService.js';
import {
  ADIP_PROCESS_RECORDS,
  ROUTES as ADIP_ROUTES,
  evaluateSchemePeriod,
} from './issue2486AdipProcessService.js';
import { MOTORISED_RULE } from './issue2555MobilityDevicesService.js';
import { matchesJurisdiction, validateJurisdiction } from './jurisdictionService.js';
import {
  LOSS_REASON,
  SUPPORTED_DOCUMENTS_CATALOG,
  evaluateLostDocumentPrerequisites,
} from './lostDocumentRecoveryNavigatorService.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../utils/safeContent.js';
import { isSensitiveShareText, normalizeSearchQuery, pickAllowed } from '../utils/searchParams.js';

export {
  ACCESSIBLE_ALERT_CHANNELS,
  INDIAN_STATES_AND_UTS,
  NON_GUARANTEE_DISCLAIMER,
  PWD_DISASTER_CATEGORIES,
  PWD_DISASTER_RULES,
  PWD_DISASTER_STATUSES,
  PWD_OFFICIAL_CONTACTS,
  PWD_PREPAREDNESS_CHECKLIST_ITEMS,
  PWD_STATE_PROVISIONS,
  PWD_SUPPORT_NEEDS,
  STALE_SOURCE_MAX_AGE_DAYS,
};

export const PRIVATE_DATA_OMITTED_NOTE =
  'Personal preparedness checklists, alert preferences, private notes, home locations, and medical details are never included in share URLs, public maps, or analytics.';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

// Rejects personal identifiers, home addresses/GPS, and clinical/medical disclosures.
const SENSITIVE_OR_MEDICAL_PATTERNS = [
  /\b[A-Z]{2}\d{14,18}\b/i, // UDID-like number
  /\b(?:udid|aadhaar|aadhar|ifsc|account|bank|passbook|ration|epic)\s*[:#=-]?\s*[A-Z0-9-]{4,}/i,
  /\b\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/, // GPS lat,lng coordinates
  /\b(?:house\s*no\.?|flat\s*no\.?|door\s*no\.?|plot\s*no\.?|sector\s*\d+|pin\s*code|pincode)\b\s*[:#=-]?\s*[A-Za-z0-9-]{1,}/i,
  /\b\d{1,5}(?:st|nd|rd|th)?\s+(?:[A-Za-z]+\s+){0,2}(?:street|lane|cross|road|block)\b/i,
  /\b(?:street|lane|road)\s*(?:no\.?|number|#|:|=)\s*[A-Za-z0-9-]{1,}/i,
  /\b[1-9]\d{5}\b/, // 6-digit Indian PIN code
  /\b(?:diagnosis|diagnosed|prescription|prescribed|medication|dosage|insulin|epilepsy|schizophrenia|hiv|blood\s*group|icd-?\d+)\b/i,
];

export function hasSensitiveOrMedicalData(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (isSensitiveShareText(value)) return true;
  return SENSITIVE_OR_MEDICAL_PATTERNS.some((re) => re.test(value));
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_RE.exec(value.trim());
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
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

export function getEffectiveRuleState(
  record,
  referenceDate = new Date(),
  maxAgeDays = STALE_SOURCE_MAX_AGE_DAYS
) {
  const rawStatus = PWD_DISASTER_STATUSES.includes(record?.status) ? record.status : 'unverified';
  const ageDays = getVerificationAgeDays(record?.lastVerifiedAt, referenceDate);
  const stale = isSourceStale(record?.lastVerifiedAt, referenceDate, maxAgeDays);
  const refIso =
    referenceDate instanceof Date
      ? referenceDate.toISOString().slice(0, 10)
      : isValidIsoDate(referenceDate)
        ? referenceDate
        : new Date(referenceDate).toISOString().slice(0, 10);

  const periodEnded = Boolean(record?.expiresAt && isValidIsoDate(record.expiresAt) && record.expiresAt < refIso);
  const effectiveStatus = periodEnded && rawStatus === 'active' ? 'expired' : rawStatus;

  const isActive = effectiveStatus === 'active';
  const canShowVerifiedDetails = isActive && !stale;
  const effectiveLabel = stale && isActive ? 'needs_reverification' : effectiveStatus;

  let transparencyNotice = '';
  if (effectiveStatus === 'expired') {
    transparencyNotice =
      'Expired: The stated period for this norm or scheme has ended. Confirm whether a newer circular is in force before relying on it.';
  } else if (effectiveStatus === 'paused') {
    transparencyNotice =
      'Paused: This route or intake is currently paused or unconfirmed as live. Use an active official contact or district office instead.';
  } else if (effectiveStatus === 'unavailable') {
    transparencyNotice =
      'Unavailable: Exact deadlines, amounts, or login-walled steps could not be verified on open official portals.';
  } else if (effectiveStatus === 'unverified') {
    transparencyNotice =
      'Unverified: No official state or local provision has been verified here. Do not assume availability, amounts, or turnaround times.';
  } else if (stale) {
    transparencyNotice =
      'Needs re-verification: Last verification is older than 180 days. Confirm current rules with the issuing authority before acting.';
  }

  return {
    status: effectiveStatus,
    effectiveLabel,
    isStale: stale,
    ageDays,
    canShowVerifiedDetails,
    transparencyNotice,
  };
}

export function validateRuleProvenance(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object'] };
  }
  if (!record.id || typeof record.id !== 'string') {
    errors.push('Missing record id');
  }
  if (!record.issuingAuthority || typeof record.issuingAuthority !== 'string' || !record.issuingAuthority.trim()) {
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
  if (!PWD_DISASTER_STATUSES.includes(record.status)) {
    errors.push('Invalid status');
  }
  const jErrors = validateJurisdiction(record.jurisdiction);
  if (jErrors.length > 0) {
    errors.push(`Invalid jurisdiction: ${jErrors.join(', ')}`);
  }
  return { valid: errors.length === 0, errors };
}

export function getLocalizedRuleContent(rule, locale = 'en', plainLanguage = false) {
  const normalized = typeof locale === 'string' ? locale.toLowerCase().split('-')[0] : 'en';
  const defaultTitle = rule?.title || '';
  const defaultBody = plainLanguage
    ? rule?.plainLanguage || rule?.summary || ''
    : rule?.summary || rule?.plainLanguage || '';

  if (normalized === 'en') {
    return {
      title: defaultTitle,
      body: defaultBody,
      isFallback: false,
      fallbackNotice: '',
    };
  }

  const translated = rule?.translations?.[normalized];
  if (translated && (translated.title || translated.plainLanguage)) {
    return {
      title: translated.title || defaultTitle,
      body: translated.plainLanguage || defaultBody,
      isFallback: !translated.title || !translated.plainLanguage,
      fallbackNotice:
        !translated.title || !translated.plainLanguage
          ? 'Partial translation: missing fields stay in English.'
          : '',
    };
  }

  return {
    title: defaultTitle,
    body: defaultBody,
    isFallback: true,
    fallbackNotice: `Translation unavailable in "${normalized}"; showing verified English guidance.`,
  };
}

export function filterPwdDisasterRules({
  rules = PWD_DISASTER_RULES,
  category = 'all',
  status = 'all',
  state = 'all',
  supportNeed = 'all',
  query = '',
  hideStale = false,
  referenceDate = new Date(),
} = {}) {
  const rawQuery = typeof query === 'string' ? query : '';
  if (hasSensitiveOrMedicalData(rawQuery)) {
    return {
      items: [],
      validationError:
        'Search blocked for privacy: remove Aadhaar, phone numbers, emails, home addresses, PIN codes, or medical details.',
    };
  }

  const q = normalizeSearchQuery(rawQuery).trim().toLowerCase();
  const items = (Array.isArray(rules) ? rules : []).filter((rule) => {
    if (category !== 'all' && rule.category !== category) return false;
    const effective = getEffectiveRuleState(rule, referenceDate);
    if (hideStale && effective.isStale) return false;
    if (status !== 'all' && effective.status !== status) return false;
    if (state !== 'all' && state) {
      if (!matchesJurisdiction(rule, { state })) return false;
    }
    if (supportNeed !== 'all' && supportNeed) {
      if (Array.isArray(rule.supportedNeeds) && !rule.supportedNeeds.includes(supportNeed)) {
        return false;
      }
    }
    if (q) {
      const haystack = [
        rule.title,
        rule.summary,
        rule.plainLanguage,
        rule.issuingAuthority,
        rule.category,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return { items, validationError: '' };
}

export function filterStateProvisions({
  provisions = PWD_STATE_PROVISIONS,
  state = 'all',
  status = 'all',
  query = '',
  referenceDate = new Date(),
} = {}) {
  const rawQuery = typeof query === 'string' ? query : '';
  if (hasSensitiveOrMedicalData(rawQuery)) {
    return {
      items: [],
      validationError:
        'Filter blocked for privacy: do not enter personal identifiers, home addresses, or medical details.',
    };
  }

  const q = normalizeSearchQuery(rawQuery).trim().toLowerCase();
  const items = (Array.isArray(provisions) ? provisions : []).filter((item) => {
    if (state !== 'all' && state && item.stateName !== state) return false;
    const effective = getEffectiveRuleState(item, referenceDate);
    if (status !== 'all' && effective.status !== status) return false;
    if (q) {
      const haystack = [
        item.stateName,
        item.issuingAuthority,
        item.evacuationProvision,
        item.reliefAccessProvision,
        item.lostDocumentProvision,
        item.assistiveDeviceProvision,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return { items, validationError: '' };
}

export function filterOfficialContacts({
  contacts = PWD_OFFICIAL_CONTACTS,
  state = 'all',
  query = '',
  referenceDate = new Date(),
} = {}) {
  const boardEssentials = getOfflineBoardEssentials();
  const rawQuery = typeof query === 'string' ? query : '';
  if (hasSensitiveOrMedicalData(rawQuery)) {
    return {
      items: [],
      nationalEmergencyBaseline: boardEssentials.helplines,
      validationError:
        'Search blocked for privacy: remove Aadhaar, phone numbers, emails, home addresses, PIN codes, or medical details.',
    };
  }

  const q = normalizeSearchQuery(rawQuery).trim().toLowerCase();

  const items = (Array.isArray(contacts) ? contacts : [])
    .filter((contact) => {
      if (state !== 'all' && state && !matchesJurisdiction(contact, { state })) return false;
      if (q) {
        const hay = `${contact.label} ${contact.number} ${contact.scope} ${contact.issuingAuthority}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((contact) => ({
      ...contact,
      telHref: safeTelHref(contact.number),
      sourceHref: safeHttpUrl(contact.officialSourceUrl),
      effectiveState: getEffectiveRuleState(contact, referenceDate),
    }));

  return {
    items,
    nationalEmergencyBaseline: boardEssentials.helplines,
    validationError: '',
  };
}

/**
 * Evaluates personalized (non-PII, non-medical) emergency preparedness & post-disaster
 * guidance, integrating lostDocumentRecoveryNavigatorService and issue2486AdipProcessService.
 */
export function evaluatePwdAssistanceGuide({
  state = '',
  supportNeed = '',
  disasterPhase = 'post_disaster',
  lostDocuments = 'no',
  lostDocType = 'DOC_AADHAAR',
  deviceDamaged = 'no',
  referenceDate = new Date(),
} = {}) {
  if (!state) {
    return {
      status: 'incomplete',
      validationError: 'Select a State or Union Territory (or All India) to check verified provisions.',
      headline: 'Select your State / UT above',
      steps: [],
      warnings: [],
      integratedLostDocGuidance: null,
      integratedAdipStatus: null,
      disclaimer: NON_GUARANTEE_DISCLAIMER,
    };
  }

  const stateRecord = PWD_STATE_PROVISIONS.find((p) => p.stateName === state) || null;
  const stateEval = stateRecord ? getEffectiveRuleState(stateRecord, referenceDate) : null;
  const needInfo = PWD_SUPPORT_NEEDS.find((n) => n.id === supportNeed) || null;

  const steps = [];
  const warnings = [];

  if (disasterPhase === 'post_disaster') {
    steps.push({
      pillar: 'evacuation_support',
      title: 'Request accessible evacuation or barrier-free shelter placement',
      detail:
        'Call 112 (emergency rescue) or 1077 (District Emergency Operations Centre) and state your functional access requirement (e.g., wheelchair ramp, ground-floor cot, sign/visual cue) without sharing unnecessary medical records.',
      linkedRoute: '/disaster-relief-board',
      linkedLabel: 'Check Verified Relief Camps',
    });
  } else {
    steps.push({
      pillar: 'evacuation_support',
      title: 'Prepare your personal go-bag and confirm accessible shelter options early',
      detail:
        'Complete the optional offline preparedness checklist below and note your district DEOC number (1077) before severe weather alerts begin.',
      linkedRoute: '/accessible-routes',
      linkedLabel: 'Inspect Accessible Evacuation Routes',
    });
  }

  if (needInfo) {
    steps.push({
      pillar: 'relief_access',
      title: `Functional access accommodation (${needInfo.label})`,
      detail: needInfo.plainHint,
      linkedRoute: '/relief-readiness',
      linkedLabel: 'View Relief Document Check',
    });
  }

  let integratedLostDocGuidance = null;
  if (lostDocuments === 'yes') {
    const validDoc = SUPPORTED_DOCUMENTS_CATALOG.some((d) => d.documentId === lostDocType);
    const evalDoc = validDoc
      ? evaluateLostDocumentPrerequisites(lostDocType, LOSS_REASON.FLOOD_NATURAL_CALAMITY)
      : null;

    integratedLostDocGuidance = {
      udidRecovery:
        'For a lost UDID card or Disability Certificate, download e-UDID via swavlambancard.gov.in or contact your District Social Welfare Office.',
      documentCheck: evalDoc,
    };

    steps.push({
      pillar: 'lost_document_replacement',
      title: 'Recover lost UDID and identity documents with disaster exemptions',
      detail: evalDoc
        ? `${evalDoc.actionGuidance} For UDID / Disability Certificate recovery, log in to swavlambancard.gov.in.`
        : 'Use swavlambancard.gov.in for UDID re-download and official portals (UIDAI/ECI/NFSA) for identity document reprints.',
      linkedRoute: '/udid-journey-navigator',
      linkedLabel: 'Open UDID Journey Navigator',
    });
  }

  let integratedAdipStatus = null;
  if (deviceDamaged === 'yes') {
    const adipRecord = ADIP_PROCESS_RECORDS.find((r) => r.id === 'adip-2024-revised-scheme-process');
    const period = adipRecord ? evaluateSchemePeriod(adipRecord, referenceDate) : null;
    integratedAdipStatus = {
      schemePeriod: period,
      motorisedRule: MOTORISED_RULE,
      routes: ADIP_ROUTES.map((r) => ({
        id: r.id,
        label: r.label,
        note: r.id === 'mobile_app' ? 'Paused / unconfirmed as live; contact agency directly.' : r.note,
      })),
    };

    const motorisedDetail =
      supportNeed === 'mobility_wheelchair'
        ? ` For motorised tricycles/wheelchairs, the 2024 ADIP text lists up to Rs ${MOTORISED_RULE.subsidyRs.toLocaleString('en-IN')} subsidy once in ${MOTORISED_RULE.repeatYears} years (80%+ disability, age ${MOTORISED_RULE.minAgeYears}+, or ${MOTORISED_RULE.studentMinDisabilityPercent}% for Class IX–XII students).`
        : '';

    steps.push({
      pillar: 'assistive_device_replacement',
      title: 'Seek assistive-device repair or replacement via DDRC / CRC / ALIMCO',
      detail: `Call ALIMCO helpline 1800 180 5129 or approach your District Disability Rehabilitation Centre (DDRC). Note: ADIP 2024 scheme text covered the 15th FC cycle ending 31 March 2026; confirm active 2026–27 replacement rules with the agency.${motorisedDetail}`,
      linkedRoute: null,
      linkedLabel: '',
    });

    if (period?.state === 'ended') {
      warnings.push(
        `ADIP scheme period notice: ${period.message}`
      );
    }
  }

  if (stateRecord) {
    if (stateEval?.status === 'unverified') {
      warnings.push(
        `${state} state disaster authority provisions are currently UNVERIFIED. National RPwD Act rights and helplines (112 / 1070 / 1077) still apply, but local transport, camp accessibility, and device replacement grants are not verified here.`
      );
    } else if (stateEval?.status === 'expired') {
      warnings.push(
        `${state} cited relief norms are marked EXPIRED (${stateEval.transparencyNotice}). Confirm current orders with DEOC 1077.`
      );
    } else {
      steps.push({
        pillar: 'relief_access',
        title: `${state} state provision summary`,
        detail: `${stateRecord.evacuationProvision} ${stateRecord.assistiveDeviceProvision}`,
        linkedRoute: null,
        linkedLabel: '',
      });
    }
  } else if (state !== 'All India') {
    warnings.push(
      `No state-level disaster provision record found for "${sanitizePlainText(state, { max: 80, multiline: false })}". Showing national guidance only.`
    );
  }

  return {
    status: 'guidance_ready',
    validationError: '',
    headline: `${disasterPhase === 'post_disaster' ? 'Post-Disaster Assistance' : 'Emergency Preparedness'} Guide — ${state}`,
    stateStatus: stateEval?.status || 'active',
    steps,
    warnings,
    integratedLostDocGuidance,
    integratedAdipStatus,
    disclaimer: NON_GUARANTEE_DISCLAIMER,
  };
}

export function formatAlertSummaryText({
  selectedChannels = [],
  state = 'All India',
  supportNeed = '',
} = {}) {
  const need = PWD_SUPPORT_NEEDS.find((n) => n.id === supportNeed);
  const channelNames = ACCESSIBLE_ALERT_CHANNELS
    .filter((c) => selectedChannels.includes(c.id))
    .map((c) => c.label);

  const lines = [
    `DISASTER ACCESS ALERT SUMMARY (${state || 'All India'})`,
    `Emergency Helplines: 112 (Rescue) | 1077 (District DEOC) | 1070 (State Control) | 1800 180 5129 (ALIMCO ADIP)`,
  ];
  if (need) {
    lines.push(`Requested Support Type: ${need.label}`);
  }
  if (channelNames.length > 0) {
    lines.push(`Preferred Alert Format: ${channelNames.join(', ')}`);
  }
  lines.push('Privacy Note: Keep home address, Aadhaar, UDID number, and medical records out of shared messages.');
  return lines.join('\n');
}

const ALLOWED_CATEGORIES = Object.freeze(PWD_DISASTER_CATEGORIES.map((c) => c.id));
const ALLOWED_NEEDS = Object.freeze(PWD_SUPPORT_NEEDS.map((n) => n.id));

/**
 * Parses and allowlist-validates shareable URL query parameters so unrecognized or
 * sensitive/medical text is never accepted into filter state.
 */
export function parseSafeFilterParams(params) {
  if (!params || typeof params.get !== 'function') {
    return {
      category: 'all',
      state: 'all',
      status: 'all',
      need: 'all',
      q: '',
      queryBlockedForPrivacy: false,
    };
  }
  const rawQ = params.get('q') || '';
  const blocked = hasSensitiveOrMedicalData(rawQ);
  return {
    category: pickAllowed(params.get('category'), ALLOWED_CATEGORIES, 'all'),
    state: pickAllowed(params.get('state'), INDIAN_STATES_AND_UTS, 'all'),
    status: pickAllowed(params.get('status'), PWD_DISASTER_STATUSES, 'all'),
    need: pickAllowed(params.get('need'), ALLOWED_NEEDS, 'all'),
    q: blocked ? '' : normalizeSearchQuery(rawQ).trim(),
    queryBlockedForPrivacy: blocked,
  };
}

export function buildSafeShareUrl(basePath = '/pwd-disaster-support', filters = {}) {
  const allowedKeys = ['category', 'state', 'status', 'need', 'q'];
  const params = new URLSearchParams();
  const omitted = [];

  const allowlistChecks = [
    ['category', ALLOWED_CATEGORIES],
    ['state', INDIAN_STATES_AND_UTS],
    ['status', PWD_DISASTER_STATUSES],
    ['need', ALLOWED_NEEDS],
  ];

  for (const [key, allowedList] of allowlistChecks) {
    const rawVal = filters?.[key];
    if (!rawVal || rawVal === 'all') continue;
    const valid = pickAllowed(String(rawVal), allowedList, null);
    if (valid) {
      params.set(key, valid);
    } else {
      omitted.push(key);
    }
  }

  if (filters?.q) {
    const q = normalizeSearchQuery(filters.q).trim();
    if (hasSensitiveOrMedicalData(q)) {
      omitted.push('q');
    } else if (q) {
      params.set('q', q);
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

export function buildSafeAnalyticsEvent(eventName, payload = {}) {
  const allowedKeys = ['category', 'state', 'status', 'need', 'locale', 'checklistCount'];
  const safePayload = {};
  for (const key of allowedKeys) {
    const val = payload?.[key];
    if (val === undefined || val === null) continue;
    if (typeof val === 'string' && hasSensitiveOrMedicalData(val)) continue;
    safePayload[key] = val;
  }
  return {
    event: String(eventName || 'pwd_disaster_support_interaction'),
    ...safePayload,
  };
}
