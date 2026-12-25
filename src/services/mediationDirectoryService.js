/**
 * @file mediationDirectoryService.js
 * @description Isomorphic domain engine for Public Community Mediation Centre Directory
 * and Dispute Suitability Triage Guide (#4905).
 *
 * Works identically in browser (Vite) and Node ESM (api/[...path].js).
 * - Catalogues official mediation centres, legal-services authorities, and court-connected programmes
 * - Strictly separates official verified records from unverified community leads
 * - Enforces safety-first exclusions before any routine mediation guidance
 * - Keeps triage strictly informational: suitability is determined by the competent provider
 * - Tracks source freshness, institution corrections, appeals, and hash-chained audit logs
 */

import {
  ACCESSIBILITY_FEATURES,
  APPOINTMENT_MODES,
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  CONSENT_AND_CONFIDENTIALITY_GUIDE,
  DEFAULT_REFERENCE_DATE,
  GLOSSARY_TERMS,
  INSTITUTION_TYPES,
  JOURNEY_STATES,
  MATTER_CATEGORIES,
  MEDIATION_CENTRES,
  NO_LEGAL_DECISION_DISCLAIMER,
  OFFICIAL_SOURCES,
  PREPARATION_CHECKLIST_ITEMS,
  PROVIDER_DETERMINATION_NOTICE,
  REFERRAL_ROUTES,
  SAFETY_EXCLUSION_TRIGGERS,
  SCHEMA_VERSION,
  SOURCE_RECORD_KIND,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  URGENT_ESCALATION_CHANNELS,
  VOLATILITY_INTERVALS,
} from '../data/mediationDirectoryData.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  ACCESSIBILITY_FEATURES,
  APPOINTMENT_MODES,
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  CONSENT_AND_CONFIDENTIALITY_GUIDE,
  DEFAULT_REFERENCE_DATE,
  GLOSSARY_TERMS,
  INSTITUTION_TYPES,
  JOURNEY_STATES,
  MATTER_CATEGORIES,
  MEDIATION_CENTRES,
  NO_LEGAL_DECISION_DISCLAIMER,
  OFFICIAL_SOURCES,
  PREPARATION_CHECKLIST_ITEMS,
  PROVIDER_DETERMINATION_NOTICE,
  REFERRAL_ROUTES,
  SAFETY_EXCLUSION_TRIGGERS,
  SCHEMA_VERSION,
  SOURCE_RECORD_KIND,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  URGENT_ESCALATION_CHANNELS,
  VOLATILITY_INTERVALS,
};

const ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const SHORTENER_HOST_RE = /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|ow\.ly)$/i;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.org.in',
  '.ac.in',
  '.edu.in',
]);
const EXPLICIT_OFFICIAL_HOSTS = new Set(['dslsa.org']);

const VALID_INSTITUTION_TYPES = new Set(INSTITUTION_TYPES.map((t) => t.id));
const VALID_AUTHORITY_LEVELS = new Set(AUTHORITY_LEVELS.map((l) => l.id));
const VALID_MATTER_CATEGORIES = new Set(MATTER_CATEGORIES.map((m) => m.id));
const VALID_REFERRAL_ROUTES = new Set(REFERRAL_ROUTES.map((r) => r.id));
const VALID_ACCESSIBILITY_IDS = new Set(ACCESSIBILITY_FEATURES.map((a) => a.id));
const VALID_SAFETY_TRIGGER_IDS = new Set(SAFETY_EXCLUSION_TRIGGERS.map((s) => s.id));
const VALID_REVIEW_STATES = new Set(Object.values(SOURCE_REVIEW_STATES));
const VALID_CORRECTION_TYPES = new Set([
  'broken_or_changed_url',
  'stale_hours_or_address',
  'accessibility_update',
  'scope_mismatch',
  'closed_or_suspended',
  'duplicate_listing',
]);
const ALLOWED_MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);

const PII_PATTERNS = [
  /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/, // 12-digit Aadhaar
  /\b[A-Z]{5}\d{4}[A-Z]\b/i, // PAN
  /(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/, // Indian mobile number
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i, // Email
  /\b[A-Z]{4}0[A-Z0-9]{6}\b/i, // IFSC code
  /\b\d{11,18}\b/, // Unmasked 11-18 digit bank/account/phone digits
  /\b(?:otp|password|passcode|mpin|cvv|biometric|aadhaar|pan)\b\s*[:=#-]?\s*\S+/i,
  /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/, // JWT
];

const FORBIDDEN_KEY_RE =
  /^(?:aadhaar\w*|aadhar\w*|pan\w*|phone|mobile|email|e_?mail|ifsc\w*|bank_?account\w*|full_?address|resident_?name|otp|password|passcode|pin|mpin|cvv|biometric\w*)$/i;

const URGENT_SAFETY_TEXT_SIGNALS = Object.freeze([
  { id: 'immediate_physical_danger', re: /\b(?:physical assault|threatening to kill|weapons?|beating me|life threat|immediate danger)\b/i },
  { id: 'domestic_violence_coercive_control', re: /\b(?:domestic violence|dowry harassment|partner abuse|coercive control|spousal abuse)\b/i },
  { id: 'child_safety_risk', re: /\b(?:child abuse|child neglect|child exploitation|abducting child)\b/i },
  { id: 'stalking_severe_harassment', re: /\b(?:stalking|sexual harassment|criminal intimidation|extortion|blackmail)\b/i },
]);

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256SyncHex(inputText) {
  const bytes = new TextEncoder().encode(String(inputText));
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(bytes);
  buf[bytes.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return Array.from(h)
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

export function isValidIsoDate(value) {
  if (typeof value !== 'string') return false;
  const match = ISO_DAY_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  const a = Date.parse(`${fromDate}T00:00:00Z`);
  const b = Date.parse(`${toDate}T00:00:00Z`);
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function computeRecordFingerprint(parts = []) {
  return sha256SyncHex(parts.map((p) => String(p ?? '').trim()).join('|')).slice(0, 24);
}

export function computeStableId(prefix, parts = []) {
  return `${prefix}-${computeRecordFingerprint(parts).slice(0, 12)}`;
}

/**
 * Recursively detects prohibited sensitive identifiers, credentials, or contact PII.
 */
export function hasForbiddenMediationPII(value, depth = 0) {
  if (value === null || value === undefined || depth > 8) return false;
  if (typeof value === 'string') {
    return PII_PATTERNS.some((re) => re.test(value));
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenMediationPII(item, depth + 1));
  }
  if (typeof value === 'object') {
    return Object.entries(value).some(([k, v]) => {
      if (FORBIDDEN_KEY_RE.test(k) && v !== null && v !== undefined && String(v).trim() !== '') {
        return true;
      }
      return hasForbiddenMediationPII(v, depth + 1);
    });
  }
  return false;
}

/**
 * Validates an official source / institution URL. Rejects insecure protocols, shorteners, and raw IPs.
 */
export function validateOfficialMediationUrl(rawUrl) {
  const safe = safeHttpUrl(rawUrl);
  if (!safe) {
    return {
      ok: false,
      isOfficialDomain: false,
      reason: 'URL must be a valid http(s) URL with no embedded credentials.',
      normalizedUrl: '',
    };
  }
  const parsed = new URL(safe);
  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      isOfficialDomain: false,
      reason: 'Official mediation and legal-services URLs must use HTTPS.',
      normalizedUrl: '',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || IPV4_RE.test(host) || SHORTENER_HOST_RE.test(host)) {
    return {
      ok: false,
      isOfficialDomain: false,
      reason: 'Shortened, localhost, or raw IP URLs are not permitted.',
      normalizedUrl: '',
    };
  }
  const isOfficialDomain =
    EXPLICIT_OFFICIAL_HOSTS.has(host) ||
    OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
  if (!isOfficialDomain) {
    return {
      ok: false,
      isOfficialDomain: false,
      reason: 'URL must resolve to an official judicial, government, or statutory domain (.gov.in, .nic.in, .org.in, .ac.in, .edu.in, or dslsa.org).',
      normalizedUrl: '',
    };
  }
  return { ok: true, isOfficialDomain: true, reason: '', normalizedUrl: parsed.href };
}

/**
 * Evaluates freshness, staleness, missing fields, conflict status, and trust warnings.
 */
export function evaluateRecordFreshness(record = {}, asOfDate = DEFAULT_REFERENCE_DATE) {
  const urlField = record.officialSourceUrl || record.url || '';
  const missingFields = Array.isArray(record.missingFields) ? [...record.missingFields] : [];
  if (!record.authority && !missingFields.includes('authority')) missingFields.push('authority');
  if (!record.jurisdiction && !missingFields.includes('jurisdiction')) missingFields.push('jurisdiction');
  if ((!urlField || !validateOfficialMediationUrl(urlField).ok) && !missingFields.includes('officialSourceUrl')) {
    missingFields.push('officialSourceUrl');
  }
  if (!isValidIsoDate(record.issueDate) && !missingFields.includes('issueDate')) missingFields.push('issueDate');
  if (!isValidIsoDate(record.lastCheckedAt) && !missingFields.includes('lastCheckedAt')) missingFields.push('lastCheckedAt');

  const intervalDays = Number(record.reviewIntervalDays) || VOLATILITY_INTERVALS.medium_volatility;
  const daysSinceChecked = isValidIsoDate(record.lastCheckedAt)
    ? daysBetweenIsoDates(record.lastCheckedAt, asOfDate)
    : null;
  const isStale = daysSinceChecked === null || daysSinceChecked > intervalDays;
  const isAwaitingVerification =
    record.reviewStatus === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION ||
    record.reviewStatus === SOURCE_REVIEW_STATES.NEEDS_CORRECTION ||
    record.recordKind === SOURCE_RECORD_KIND.UNVERIFIED_SUBMISSION;
  const hasConflict = Boolean(record.hasConflict);
  const isRetired = record.reviewStatus === SOURCE_REVIEW_STATES.RETIRED;
  const isRejected = record.reviewStatus === SOURCE_REVIEW_STATES.REJECTED;

  const warnings = [];
  if (isStale) {
    warnings.push(
      daysSinceChecked === null
        ? 'Verification timestamp is missing; confirm details directly with the centre.'
        : `Last verified ${daysSinceChecked} days ago (exceeds ${intervalDays}-day review window).`
    );
  }
  if (hasConflict) {
    warnings.push(record.conflictNote || 'Source conflict flagged; confirm schedule or rules directly with the institution.');
  }
  if (missingFields.length > 0) {
    warnings.push(`Incomplete published fields: ${missingFields.join(', ')}.`);
  }
  if (isAwaitingVerification) {
    warnings.push('Unverified or awaiting verification: do not rely on this entry without confirming the official portal.');
  }
  if (isRetired) {
    warnings.push('Retired entry: consult the successor official notice.');
  }

  const isVerifiedOfficial =
    record.recordKind !== SOURCE_RECORD_KIND.UNVERIFIED_SUBMISSION &&
    record.reviewStatus === SOURCE_REVIEW_STATES.APPROVED &&
    !isStale &&
    !hasConflict &&
    missingFields.length === 0;

  return {
    daysSinceChecked,
    reviewIntervalDays: intervalDays,
    isStale,
    hasConflict,
    missingFields,
    isAwaitingVerification,
    isRetired,
    isRejected,
    isVerifiedOfficial,
    requiresCaution: isStale || hasConflict || missingFields.length > 0 || isAwaitingVerification || isRetired,
    warnings,
  };
}

/**
 * Projects official and unverified centre listings cleanly for public display.
 */
export function projectMediationCentres(centres = MEDIATION_CENTRES, asOfDate = DEFAULT_REFERENCE_DATE) {
  return (Array.isArray(centres) ? centres : []).map((centre) => {
    const freshness = evaluateRecordFreshness(centre, asOfDate);
    const officialUrlCheck = centre.officialSourceUrl
      ? validateOfficialMediationUrl(centre.officialSourceUrl)
      : { ok: false, normalizedUrl: '' };

    return {
      id: centre.id,
      name: sanitizePlainText(centre.name || '', { max: 200 }),
      institutionType: VALID_INSTITUTION_TYPES.has(centre.institutionType)
        ? centre.institutionType
        : 'community_mediation',
      authority: sanitizePlainText(centre.authority || '', { max: 180 }),
      authorityLevel: VALID_AUTHORITY_LEVELS.has(centre.authorityLevel)
        ? centre.authorityLevel
        : 'district',
      jurisdiction: sanitizePlainText(centre.jurisdiction || '', { max: 100 }),
      district: sanitizePlainText(centre.district || 'Not specified', { max: 140 }),
      city: sanitizePlainText(centre.city || 'Not specified', { max: 120 }),
      recordKind:
        centre.recordKind === SOURCE_RECORD_KIND.UNVERIFIED_SUBMISSION
          ? SOURCE_RECORD_KIND.UNVERIFIED_SUBMISSION
          : SOURCE_RECORD_KIND.OFFICIAL_RECORD,
      bindingNature: centre.bindingNature || BINDING_NATURE.EXPLANATORY_NOTE,
      reviewStatus: centre.reviewStatus || SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
      publishedScope: sanitizePlainText(centre.publishedScope || '', { max: 600 }),
      acceptedMatters: Array.isArray(centre.acceptedMatters)
        ? centre.acceptedMatters.filter((m) => VALID_MATTER_CATEGORIES.has(m))
        : [],
      exclusionsSummary: sanitizePlainText(centre.exclusionsSummary || '', { max: 400 }),
      referralRoutes: Array.isArray(centre.referralRoutes)
        ? centre.referralRoutes.filter((r) => VALID_REFERRAL_ROUTES.has(r))
        : [],
      accessibilityFeatures: Array.isArray(centre.accessibilityFeatures)
        ? centre.accessibilityFeatures.filter((a) => VALID_ACCESSIBILITY_IDS.has(a))
        : [],
      accessibilityNotes: sanitizePlainText(centre.accessibilityNotes || 'Verify accessibility directly with the centre.', { max: 350 }),
      appointmentMode: centre.appointmentMode || 'appointment_required',
      appointmentRequirements: sanitizePlainText(
        centre.appointmentRequirements || 'Verify appointment requirements directly with the provider.',
        { max: 400 }
      ),
      feeSummary: sanitizePlainText(centre.feeSummary || 'Confirm fee schedule with the provider.', { max: 300 }),
      officialSourceUrl: officialUrlCheck.normalizedUrl,
      sourceName: sanitizePlainText(centre.sourceName || '', { max: 200 }),
      issueDate: centre.issueDate || '',
      lastCheckedAt: centre.lastCheckedAt || '',
      volatilityTier: centre.volatilityTier || 'medium_volatility',
      hasConflict: freshness.hasConflict,
      conflictNote: sanitizePlainText(centre.conflictNote || '', { max: 300 }),
      moderationReason: sanitizePlainText(centre.moderationReason || '', { max: 300 }),
      helpline: sanitizePlainText(centre.helpline || '', { max: 80 }),
      freshness,
    };
  });
}

/**
 * Projects official reference sources with freshness evaluation.
 */
export function projectPublicSources(sources = OFFICIAL_SOURCES, asOfDate = DEFAULT_REFERENCE_DATE) {
  return (Array.isArray(sources) ? sources : []).map((src) => {
    const freshness = evaluateRecordFreshness(src, asOfDate);
    const urlCheck = src.url ? validateOfficialMediationUrl(src.url) : { ok: false, normalizedUrl: '' };
    return {
      id: src.id,
      sourceName: sanitizePlainText(src.sourceName || '', { max: 220 }),
      authority: sanitizePlainText(src.authority || '', { max: 180 }),
      authorityLevel: src.authorityLevel || 'national',
      jurisdiction: sanitizePlainText(src.jurisdiction || '', { max: 100 }),
      url: urlCheck.normalizedUrl,
      issueDate: src.issueDate || '',
      lastCheckedAt: src.lastCheckedAt || '',
      volatilityTier: src.volatilityTier || 'medium_volatility',
      bindingNature: src.bindingNature || BINDING_NATURE.EXPLANATORY_NOTE,
      reviewStatus: src.reviewStatus || SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
      hasConflict: freshness.hasConflict,
      conflictNote: sanitizePlainText(src.conflictNote || '', { max: 300 }),
      moderationReason: sanitizePlainText(src.moderationReason || '', { max: 300 }),
      summary: sanitizePlainText(src.summary || '', { max: 600 }),
      freshness,
    };
  });
}

export function createDefaultDirectoryFilters() {
  return {
    query: '',
    jurisdiction: 'ALL',
    institutionType: 'ALL',
    matterCategory: 'ALL',
    referralRoute: 'ALL',
    accessibilityFeature: 'ALL',
    appointmentMode: 'ALL',
    verificationFilter: 'all_non_rejected',
    sortBy: 'relevance',
  };
}

/**
 * Searches, filters, and explains ordering for public mediation centres.
 * Official records are separated from unverified community submissions.
 */
export function searchAndFilterMediationDirectory(
  filtersInput = {},
  {
    centres = MEDIATION_CENTRES,
    sources = OFFICIAL_SOURCES,
    asOfDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const filters = { ...createDefaultDirectoryFilters(), ...filtersInput };
  const query = sanitizePlainText(String(filters.query || '').trim(), { max: 120 }).toLowerCase();
  const projectedCentres = projectMediationCentres(centres, asOfDate);
  const projectedSources = projectPublicSources(sources, asOfDate);

  const filteredCentres = projectedCentres
    .filter((centre) => {
      if (centre.reviewStatus === SOURCE_REVIEW_STATES.REJECTED || centre.reviewStatus === SOURCE_REVIEW_STATES.RETIRED) {
        return false;
      }
      if (filters.verificationFilter === 'verified_only' && !centre.freshness.isVerifiedOfficial) {
        return false;
      }
      if (filters.verificationFilter === 'official_only' && centre.recordKind !== SOURCE_RECORD_KIND.OFFICIAL_RECORD) {
        return false;
      }
      if (
        filters.jurisdiction &&
        filters.jurisdiction !== 'ALL' &&
        centre.jurisdiction !== filters.jurisdiction &&
        centre.jurisdiction !== 'All India'
      ) {
        return false;
      }
      if (filters.institutionType !== 'ALL' && centre.institutionType !== filters.institutionType) {
        return false;
      }
      if (filters.matterCategory !== 'ALL' && !centre.acceptedMatters.includes(filters.matterCategory)) {
        return false;
      }
      if (filters.referralRoute !== 'ALL' && !centre.referralRoutes.includes(filters.referralRoute)) {
        return false;
      }
      if (
        filters.accessibilityFeature !== 'ALL' &&
        !centre.accessibilityFeatures.includes(filters.accessibilityFeature)
      ) {
        return false;
      }
      if (filters.appointmentMode !== 'ALL' && centre.appointmentMode !== filters.appointmentMode) {
        return false;
      }
      if (query) {
        const haystack = [
          centre.name,
          centre.authority,
          centre.jurisdiction,
          centre.district,
          centre.city,
          centre.publishedScope,
          centre.helpline,
          centre.appointmentRequirements,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .map((centre) => {
      let score = 0;
      const reasons = [];

      if (centre.freshness.isVerifiedOfficial) {
        score += 35;
        reasons.push('Verified official record');
      } else {
        reasons.push(
          centre.recordKind === SOURCE_RECORD_KIND.UNVERIFIED_SUBMISSION
            ? 'Unverified community lead (requires confirmation)'
            : 'Official entry with freshness/verification caution'
        );
      }

      if (filters.jurisdiction !== 'ALL') {
        if (centre.jurisdiction === filters.jurisdiction) {
          score += 25;
          reasons.push(`Direct jurisdiction match (${centre.jurisdiction})`);
        } else if (centre.jurisdiction === 'All India') {
          score += 10;
          reasons.push('National / All-India applicable authority');
        }
      }

      if (filters.matterCategory !== 'ALL' && centre.acceptedMatters.includes(filters.matterCategory)) {
        score += 15;
        reasons.push(`Covers matter: ${filters.matterCategory}`);
      }
      if (filters.referralRoute !== 'ALL' && centre.referralRoutes.includes(filters.referralRoute)) {
        score += 10;
        reasons.push(`Supports route: ${filters.referralRoute}`);
      }
      if (
        filters.accessibilityFeature !== 'ALL' &&
        centre.accessibilityFeatures.includes(filters.accessibilityFeature)
      ) {
        score += 10;
        reasons.push(`Accessibility: ${filters.accessibilityFeature}`);
      }
      if (query) {
        score += 10;
        reasons.push(`Matches "${query}"`);
      }

      return { ...centre, score, reasons };
    });

  filteredCentres.sort((a, b) => {
    if (filters.sortBy === 'freshness_newest') {
      return (b.lastCheckedAt || '').localeCompare(a.lastCheckedAt || '') || a.name.localeCompare(b.name);
    }
    if (filters.sortBy === 'alphabetical') {
      return a.name.localeCompare(b.name);
    }
    return b.score - a.score || (b.lastCheckedAt || '').localeCompare(a.lastCheckedAt || '');
  });

  const officialCount = filteredCentres.filter(
    (c) => c.recordKind === SOURCE_RECORD_KIND.OFFICIAL_RECORD
  ).length;
  const unverifiedCount = filteredCentres.length - officialCount;

  return {
    filters,
    centres: filteredCentres,
    sources: projectedSources.filter((s) => s.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED),
    totalCentres: filteredCentres.length,
    officialCount,
    unverifiedCount,
    rankingNote:
      filters.sortBy === 'freshness_newest'
        ? 'Ordered by most recently verified official check date.'
        : filters.sortBy === 'alphabetical'
          ? 'Ordered alphabetically by centre name.'
          : 'Ordered by verified official status, direct state/district jurisdiction match, accepted matter coverage, and accessibility alignment.',
  };
}

/**
 * Validates triage inputs (strictly non-PII, non-binding).
 */
export function validateTriageInput(input = {}) {
  const errors = [];
  if (hasForbiddenMediationPII(input)) {
    errors.push('Do not enter phone numbers, emails, Aadhaar, PAN, IFSC, or full bank digits in triage inputs.');
  }

  const jurisdiction = sanitizePlainText(String(input.jurisdiction || '').trim(), { max: 80 });
  const district = sanitizePlainText(String(input.district || '').trim(), { max: 80 });
  const matterCategory = String(input.matterCategory || '').trim();
  const preferredRoute = String(input.preferredRoute || 'ALL').trim();

  if (matterCategory && !VALID_MATTER_CATEGORIES.has(matterCategory)) {
    errors.push('Selected dispute category is invalid.');
  }
  if (preferredRoute && preferredRoute !== 'ALL' && !VALID_REFERRAL_ROUTES.has(preferredRoute)) {
    errors.push('Selected referral route is invalid.');
  }

  const needsAccessibility = Array.isArray(input.needsAccessibility)
    ? input.needsAccessibility.filter((a) => VALID_ACCESSIBILITY_IDS.has(a))
    : [];

  const safetyFlags = Array.isArray(input.safetyFlags)
    ? Array.from(new Set(input.safetyFlags.filter((s) => VALID_SAFETY_TRIGGER_IDS.has(s))))
    : [];

  const disputeSummary = sanitizePlainText(String(input.disputeSummary || '').trim(), { max: 500 });

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      jurisdiction: jurisdiction || 'All India',
      district: district || 'Not specified',
      matterCategory: VALID_MATTER_CATEGORIES.has(matterCategory) ? matterCategory : '',
      preferredRoute:
        preferredRoute !== 'ALL' && VALID_REFERRAL_ROUTES.has(preferredRoute) ? preferredRoute : 'ALL',
      needsAccessibility,
      safetyFlags,
      voluntaryConsentUnderstood: Boolean(input.voluntaryConsentUnderstood),
      disputeSummary,
    },
  };
}

/**
 * Evaluates non-binding dispute suitability triage with mandatory safety-first exclusions.
 *
 * CRITICAL INVARIANTS:
 * 1. Urgent safety situations are NEVER routed into routine mediation.
 * 2. The tool NEVER decides legal rights, fault, or binding eligibility;
 *    suitability is determined solely by the competent service provider.
 */
export function evaluateDisputeSuitabilityTriage(
  triageInput = {},
  centres = MEDIATION_CENTRES,
  asOfDate = DEFAULT_REFERENCE_DATE
) {
  const check = validateTriageInput(triageInput);
  const intake = check.normalized;

  // Detect any text-based safety signals alongside explicit safety exclusion checkboxes.
  const detectedTriggerIds = new Set(intake.safetyFlags);
  for (const sig of URGENT_SAFETY_TEXT_SIGNALS) {
    if (sig.re.test(intake.disputeSummary)) {
      detectedTriggerIds.add(sig.id);
    }
  }

  const triggeredExclusions = SAFETY_EXCLUSION_TRIGGERS.filter((t) =>
    detectedTriggerIds.has(t.id)
  );

  // HARD SAFETY-FIRST PRE-SCREEN GATE
  if (triggeredExclusions.length > 0) {
    const prioritizedHelplines = [...URGENT_ESCALATION_CHANNELS].sort((a, b) => {
      const scoreChannel = (ch) => {
        if (detectedTriggerIds.has('child_safety_risk') && ch.id === 'childline-1098') return 10;
        if (detectedTriggerIds.has('domestic_violence_coercive_control') && ch.id === 'women-helpline-181') return 10;
        if (detectedTriggerIds.has('immediate_physical_danger') && ch.id === 'erss-112') return 12;
        if (ch.id === 'nalsa-helpline-15100') return 7;
        return 1;
      };
      return scoreChannel(b) - scoreChannel(a);
    });

    return {
      valid: check.ok,
      errors: check.errors,
      intake,
      triageOutcome: 'URGENT_SAFETY_EXCLUSION',
      routeToRoutineMediation: false,
      routineMediationSuppressed: true,
      decidesLegalRightsOrOutcome: false,
      bindingDecision: false,
      suitabilityDeterminedBy: 'COMPETENT_SERVICE_PROVIDER',
      triggeredExclusions,
      urgentEscalationChannels: prioritizedHelplines,
      matchingCentres: [],
      hasStaleOrConflictingMatch: false,
      guidanceNotes: [
        'Safety-first exclusion triggered: routine mediation is NOT appropriate when physical safety, domestic abuse, child safety, stalking, coercion, or urgent court-protection needs are present.',
        'Do not arrange joint mediation sessions or contact the opposite party directly if doing so creates risk.',
        'Use the urgent protection helplines below (112 Emergency, 181 Women Helpline / Sakhi One Stop Centre, 1098 Childline, or 15100 NALSA Duty Counsel) for immediate safety and court protection orders.',
      ],
      providerDeterminationNotice: PROVIDER_DETERMINATION_NOTICE,
      disclaimer: NO_LEGAL_DECISION_DISCLAIMER,
    };
  }

  const matterInfo = MATTER_CATEGORIES.find((m) => m.id === intake.matterCategory) || null;
  if (!matterInfo) {
    return {
      valid: check.ok,
      errors: check.errors,
      intake,
      triageOutcome: 'INCOMPLETE_INPUT_SEEK_PROVIDER_INTAKE',
      routeToRoutineMediation: true,
      routineMediationSuppressed: false,
      decidesLegalRightsOrOutcome: false,
      bindingDecision: false,
      suitabilityDeterminedBy: 'COMPETENT_SERVICE_PROVIDER',
      triggeredExclusions: [],
      urgentEscalationChannels: URGENT_ESCALATION_CHANNELS,
      matchingCentres: [],
      hasStaleOrConflictingMatch: false,
      guidanceNotes: [
        'Select a dispute category and jurisdiction to explore potentially relevant mediation centres and intake checklists.',
        'Final suitability and case acceptance are determined exclusively by the competent mediation centre or Legal Services Authority.',
      ],
      providerDeterminationNotice: PROVIDER_DETERMINATION_NOTICE,
      disclaimer: NO_LEGAL_DECISION_DISCLAIMER,
    };
  }

  const directoryResult = searchAndFilterMediationDirectory(
    {
      jurisdiction: intake.jurisdiction,
      matterCategory: intake.matterCategory,
      referralRoute: intake.preferredRoute,
      verificationFilter: 'official_only',
      sortBy: 'relevance',
    },
    { centres, asOfDate }
  );

  // Also check accessibility support separately so we do not hide centres solely on an optional request,
  // while clearly surfacing which centres meet requested accommodations.
  const enrichedMatches = directoryResult.centres.map((centre) => {
    const matchedAccessibility = intake.needsAccessibility.filter((need) =>
      centre.accessibilityFeatures.includes(need)
    );
    const missingRequestedAccessibility = intake.needsAccessibility.filter(
      (need) => !centre.accessibilityFeatures.includes(need)
    );
    return {
      ...centre,
      matchedAccessibility,
      missingRequestedAccessibility,
    };
  });

  const hasStaleOrConflictingMatch = enrichedMatches.some((c) => c.freshness.requiresCaution);
  const guidanceNotes = [
    `Informational pathway note: "${matterInfo.label}" (${matterInfo.statutoryContext}) is commonly reviewed for mediation, subject to provider intake screening.`,
    matterInfo.caveat,
    'Exploring or requesting mediation does NOT automatically pause statutory court filing deadlines unless expressly provided by statute (e.g., Commercial Courts Act Sec. 12A). Confirm deadlines with DLSA (15100) or an advocate.',
  ];

  if (!intake.voluntaryConsentUnderstood) {
    guidanceNotes.push(
      'Consent reminder: Mediation is strictly voluntary and non-binding until a written settlement agreement is signed. Review Tab 3 (Consent & Checklist) before attending intake.'
    );
  }
  if (hasStaleOrConflictingMatch) {
    guidanceNotes.push(
      'Verification caution: One or more local directory entries are stale, conflicting, or awaiting verification. Confirm hours and intake eligibility via the official source link or helpline 15100.'
    );
  }

  return {
    valid: check.ok,
    errors: check.errors,
    intake,
    matterInfo,
    triageOutcome: hasStaleOrConflictingMatch
      ? 'STALE_OR_CONFLICTING_SOURCES_CAUTION'
      : 'INFORMATIONAL_PROVIDER_REVIEW',
    routeToRoutineMediation: true,
    routineMediationSuppressed: false,
    decidesLegalRightsOrOutcome: false,
    bindingDecision: false,
    suitabilityDeterminedBy: 'COMPETENT_SERVICE_PROVIDER',
    triggeredExclusions: [],
    urgentEscalationChannels: URGENT_ESCALATION_CHANNELS,
    matchingCentres: enrichedMatches,
    hasStaleOrConflictingMatch,
    guidanceNotes,
    providerDeterminationNotice: PROVIDER_DETERMINATION_NOTICE,
    disclaimer: NO_LEGAL_DECISION_DISCLAIMER,
  };
}

/**
 * Builds a plain-language preparation and informed-consent packet for the user (PII-minimized).
 */
export function buildPreparationAndConsentSummary({
  triageInput = {},
  triageResult = null,
  checkedItemIds = [],
  citedCentres = [],
  citedSources = OFFICIAL_SOURCES,
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const result = triageResult || evaluateDisputeSuitabilityTriage(triageInput, MEDIATION_CENTRES, asOfDate);
  const norm = result.intake;

  const lines = [
    'PUBLIC MEDIATION DIRECTORY & NON-BINDING SUITABILITY TRIAGE PACKET',
    `Prepared Date: ${asOfDate} | Jurisdiction: ${norm.jurisdiction} (${norm.district})`,
    `Triage Status: ${result.triageOutcome}`,
    `Decision Authority: ${result.suitabilityDeterminedBy} (Informational Guide Only — Does Not Decide Legal Rights)`,
    '',
  ];

  if (result.routineMediationSuppressed) {
    lines.push('1. SAFETY-FIRST EXCLUSION & URGENT ESCALATION CHANNELS');
    for (const ex of result.triggeredExclusions) {
      lines.push(`- Triggered Exclusion: ${ex.label} — ${ex.rationale}`);
    }
    lines.push('Routine mediation routing is suppressed. Immediate official escalation options:');
    for (const ch of result.urgentEscalationChannels) {
      lines.push(`- ${ch.name} (${ch.helpline}, ${ch.availability}): ${ch.officialUrl}`);
    }
  } else {
    lines.push(
      '1. INFORMATIONAL DISPUTE SCOPE (SUBJECT TO PROVIDER DETERMINATION)',
      `- Matter Category: ${result.matterInfo ? result.matterInfo.label : 'Not specified'}`,
      `- Preferred Referral Route: ${norm.preferredRoute}`,
      `- Requested Accessibility: ${norm.needsAccessibility.length ? norm.needsAccessibility.join(', ') : 'None specified'}`,
      `- Neutral User Summary: ${norm.disputeSummary || 'No summary recorded.'}`,
      '',
      '2. PREPARATION CHECKLIST',
      ...PREPARATION_CHECKLIST_ITEMS.map((item) => {
        const mark = checkedItemIds.includes(item.id) ? '[READY]' : '[PENDING]';
        return `- ${mark} ${item.label} (${item.stage})`;
      }),
      '',
      '3. VOLUNTARY CONSENT & CONFIDENTIALITY PRINCIPLES',
      ...CONSENT_AND_CONFIDENTIALITY_GUIDE.map(
        (c) => `- ${c.title}: ${c.plainSummary} (${c.legalReference})`
      ),
      '',
      '4. MATCHED PUBLIC MEDIATION CENTRES (VERIFY SCOPE WITH PROVIDER)'
    );
    const list = (citedCentres.length ? citedCentres : result.matchingCentres).slice(0, 6);
    if (list.length === 0) {
      lines.push('- No matched centre in current filter; call NALSA Helpline 15100 or visit your District DLSA Front Office.');
    } else {
      for (const c of list) {
        lines.push(
          `- ${c.name} (${c.authority}) | Source: ${c.officialSourceUrl || 'N/A'} | Checked: ${c.lastCheckedAt || 'Missing'} | Appointment: ${c.appointmentRequirements}`
        );
      }
    }
  }

  lines.push('', '5. OFFICIAL REFERENCE SOURCES');
  for (const src of projectPublicSources(citedSources, asOfDate).slice(0, 6)) {
    lines.push(`- ${src.sourceName} | ${src.url || 'N/A'} | Checked: ${src.lastCheckedAt || 'Missing'} | Status: ${src.reviewStatus}`);
  }

  lines.push('', '6. NON-BINDING & NO-DECISION NOTICE', result.providerDeterminationNotice, result.disclaimer);
  return minimizeForExternal(lines.join('\n'));
}

/**
 * Exports a registration-free Markdown checklist or JSON summary with citations.
 */
export function exportMediationGuideBundle({
  format = 'markdown',
  triageInput = {},
  triageResult = null,
  checkedItemIds = [],
  citedCentres = [],
  citedSources = OFFICIAL_SOURCES,
  asOfDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const result = triageResult || evaluateDisputeSuitabilityTriage(triageInput, MEDIATION_CENTRES, asOfDate);
  const sources = projectPublicSources(citedSources, asOfDate);
  const centres = (citedCentres.length ? citedCentres : result.matchingCentres).map((c) => ({
    id: c.id,
    name: c.name,
    authority: c.authority,
    jurisdiction: c.jurisdiction,
    officialSourceUrl: c.officialSourceUrl,
    lastCheckedAt: c.lastCheckedAt,
    reviewStatus: c.reviewStatus,
    appointmentRequirements: c.appointmentRequirements,
  }));

  if (format === 'json') {
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: asOfDate,
      registrationRequired: false,
      decidesLegalRightsOrOutcome: false,
      bindingDecision: false,
      suitabilityDeterminedBy: 'COMPETENT_SERVICE_PROVIDER',
      providerDeterminationNotice: PROVIDER_DETERMINATION_NOTICE,
      disclaimer: NO_LEGAL_DECISION_DISCLAIMER,
      triageOutcome: result.triageOutcome,
      routineMediationSuppressed: result.routineMediationSuppressed,
      triggeredExclusions: result.triggeredExclusions,
      urgentEscalationChannels: result.routineMediationSuppressed ? result.urgentEscalationChannels : [],
      checklist: PREPARATION_CHECKLIST_ITEMS.map((item) => ({
        id: item.id,
        stage: item.stage,
        label: item.label,
        completed: checkedItemIds.includes(item.id),
      })),
      consentPrinciples: CONSENT_AND_CONFIDENTIALITY_GUIDE,
      centres,
      sources: sources.map((s) => ({
        id: s.id,
        sourceName: s.sourceName,
        authority: s.authority,
        url: s.url,
        issueDate: s.issueDate,
        lastCheckedAt: s.lastCheckedAt,
        reviewStatus: s.reviewStatus,
        isStale: s.freshness.isStale,
        hasConflict: s.hasConflict,
      })),
    };
    return {
      filename: `mediation-directory-guide-${asOfDate}.json`,
      mimeType: 'application/json',
      content: JSON.stringify(payload, null, 2),
    };
  }

  const summaryText = buildPreparationAndConsentSummary({
    triageInput,
    triageResult: result,
    checkedItemIds,
    citedCentres,
    citedSources,
    asOfDate,
  });

  return {
    filename: `mediation-preparation-guide-${asOfDate}.md`,
    mimeType: 'text/markdown',
    content: `# Public Mediation Directory & Preparation Guide\n\n${summaryText}\n`,
  };
}

/**
 * Validates a community-suggested unverified mediation centre lead.
 */
export function validateCentreLead(lead = {}) {
  const errors = [];
  if (hasForbiddenMediationPII(lead)) {
    errors.push('Centre submissions must not contain personal phone numbers, emails, Aadhaar, PAN, or credentials.');
  }

  const name = sanitizePlainText(String(lead.name || '').trim(), { max: 180 });
  if (!name || name.length < 6) errors.push('Institution or centre name must be at least 6 characters.');

  const authority = sanitizePlainText(String(lead.authority || '').trim(), { max: 160 });
  if (!authority || authority.length < 4) errors.push('Controlling authority or legal-services body is required.');

  const jurisdiction = sanitizePlainText(String(lead.jurisdiction || '').trim(), { max: 80 });
  if (!jurisdiction) errors.push('State / UT or All India jurisdiction is required.');

  const district = sanitizePlainText(String(lead.district || '').trim(), { max: 100 });
  const city = sanitizePlainText(String(lead.city || '').trim(), { max: 100 });
  const institutionType = VALID_INSTITUTION_TYPES.has(lead.institutionType)
    ? lead.institutionType
    : 'community_mediation';
  const authorityLevel = VALID_AUTHORITY_LEVELS.has(lead.authorityLevel)
    ? lead.authorityLevel
    : 'district';

  const publishedScope = sanitizePlainText(String(lead.publishedScope || '').trim(), { max: 500 });
  if (!publishedScope || publishedScope.length < 12) {
    errors.push('Published scope summary must be at least 12 characters.');
  }

  let officialSourceUrl = '';
  if (lead.officialSourceUrl) {
    const urlCheck = validateOfficialMediationUrl(lead.officialSourceUrl);
    if (!urlCheck.ok) {
      errors.push(urlCheck.reason);
    } else {
      officialSourceUrl = urlCheck.normalizedUrl;
    }
  } else {
    errors.push('An official judicial, SLSA, or government HTTPS source URL is required.');
  }

  const acceptedMatters = Array.isArray(lead.acceptedMatters)
    ? lead.acceptedMatters.filter((m) => VALID_MATTER_CATEGORIES.has(m))
    : [];
  const referralRoutes = Array.isArray(lead.referralRoutes)
    ? lead.referralRoutes.filter((r) => VALID_REFERRAL_ROUTES.has(r))
    : [];
  const accessibilityFeatures = Array.isArray(lead.accessibilityFeatures)
    ? lead.accessibilityFeatures.filter((a) => VALID_ACCESSIBILITY_IDS.has(a))
    : [];
  const appointmentRequirements = sanitizePlainText(
    String(lead.appointmentRequirements || 'Verify directly with the centre.').trim(),
    { max: 350 }
  );

  const fingerprint = computeRecordFingerprint([name.toLowerCase(), jurisdiction.toLowerCase(), officialSourceUrl]);

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      id: lead.id && typeof lead.id === 'string' ? lead.id : computeStableId('mc-lead', [fingerprint]),
      name,
      institutionType,
      authority,
      authorityLevel,
      jurisdiction,
      district: district || 'Not specified',
      city: city || 'Not specified',
      publishedScope,
      acceptedMatters,
      exclusionsSummary: 'Pending official reviewer verification.',
      referralRoutes,
      accessibilityFeatures,
      accessibilityNotes: 'Accessibility unverified; confirm with centre.',
      appointmentMode: 'appointment_required',
      appointmentRequirements,
      feeSummary: 'Confirm fee/free legal aid eligibility with centre.',
      officialSourceUrl,
      sourceName: `${authority} Public Listing Lead`,
      issueDate: '',
      lastCheckedAt: '',
      volatilityTier: 'high_volatility',
      reviewIntervalDays: 30,
      hasConflict: false,
      conflictNote: '',
      missingFields: ['issueDate', 'lastCheckedAt'],
      fingerprint,
    },
  };
}

/**
 * Governance engine for institution corrections, unverified centre leads,
 * role-gated moderation, appeals, and immutable hash-chained audit logs.
 */
export function createMediationGovernanceEngine({
  initialCentres = MEDIATION_CENTRES,
  initialSources = OFFICIAL_SOURCES,
  initialCorrections = [],
  initialAuditLog = [],
  enforceClientPermission = false,
  now = () => new Date().toISOString(),
} = {}) {
  const centres = new Map((initialCentres || []).map((c) => [c.id, structuredClone(c)]));
  const sources = new Map((initialSources || []).map((s) => [s.id, structuredClone(s)]));
  const corrections = new Map((initialCorrections || []).map((c) => [c.id, structuredClone(c)]));
  const auditLog = Array.isArray(initialAuditLog) ? structuredClone(initialAuditLog) : [];

  const centreFingerprints = new Set(
    Array.from(centres.values()).map((c) =>
      computeRecordFingerprint([(c.name || '').toLowerCase(), (c.jurisdiction || '').toLowerCase(), c.officialSourceUrl || ''])
    )
  );
  const correctionFingerprints = new Set(
    Array.from(corrections.values()).map((c) => c.fingerprint).filter(Boolean)
  );

  function appendAudit(actor, action, targetKind, targetId, prevStatus, nextStatus, reason) {
    const prevHash = auditLog.length > 0 ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
    const createdAt = now();
    const safeReason = minimizeForExternal(sanitizePlainText(String(reason || ''), { max: 300 }));
    const actorRef = sanitizePlainText(String(actor?.id || actor?.username || 'anonymous'), { max: 64 });
    const actorRole = sanitizePlainText(String(actor?.role || 'citizen'), { max: 32 });
    const entryHash = sha256SyncHex(
      `${prevHash}|${createdAt}|${actorRef}|${action}|${targetKind}|${targetId}|${prevStatus || ''}|${nextStatus || ''}|${safeReason}`
    );
    const entry = {
      id: `audit-${auditLog.length + 1}-${entryHash.slice(0, 8)}`,
      createdAt,
      actorRef,
      actorRole,
      action,
      targetKind,
      targetId,
      prevStatus: prevStatus || null,
      nextStatus: nextStatus || null,
      reason: safeReason,
      prevHash,
      entryHash,
    };
    auditLog.push(entry);
    return structuredClone(entry);
  }

  function assertReviewer(actor) {
    if (enforceClientPermission) {
      requirePermission('mediationDirectory.review');
    }
    const role = typeof actor?.role === 'string' ? actor.role.trim().toLowerCase() : '';
    if (!ALLOWED_MODERATION_ROLES.has(role)) {
      const err = new Error('Reviewer or admin permission is required to moderate directory records.');
      err.code = 'FORBIDDEN';
      throw err;
    }
  }

  function assertAuditor(actor) {
    if (enforceClientPermission) {
      requirePermission('mediationDirectory.audit');
    }
    const role = typeof actor?.role === 'string' ? actor.role.trim().toLowerCase() : '';
    if (!ALLOWED_MODERATION_ROLES.has(role)) {
      const err = new Error('Audit log inspection requires reviewer or admin permission.');
      err.code = 'FORBIDDEN';
      throw err;
    }
  }

  return {
    listCentres() {
      return Array.from(centres.values()).map((c) => structuredClone(c));
    },

    listSources() {
      return Array.from(sources.values()).map((s) => structuredClone(s));
    },

    listCorrections() {
      return Array.from(corrections.values()).map((c) => structuredClone(c));
    },

    submitInstitutionCorrection(payload = {}, actor = { id: 'public_visitor', role: 'citizen' }) {
      if (hasForbiddenMediationPII(payload)) {
        const err = new Error('Correction reports must not include personal phone numbers, emails, Aadhaar, PAN, or credentials.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const centreId = sanitizePlainText(String(payload.centreId || '').trim(), { max: 80 });
      const submissionType = VALID_CORRECTION_TYPES.has(payload.submissionType)
        ? payload.submissionType
        : 'stale_hours_or_address';
      const jurisdiction = sanitizePlainText(String(payload.jurisdiction || 'All India').trim(), { max: 80 });
      const reportedIssue = sanitizePlainText(String(payload.reportedIssue || '').trim(), { max: 500 });

      if (!reportedIssue || reportedIssue.length < 10) {
        const err = new Error('Describe the outdated rule, broken URL, scope mismatch, or accessibility correction in at least 10 characters.');
        err.code = 'VALIDATION_ERROR';
        throw err;
      }

      let normalizedUrl = '';
      if (payload.proposedUrl) {
        const urlCheck = validateOfficialMediationUrl(payload.proposedUrl);
        if (!urlCheck.ok) {
          const err = new Error(urlCheck.reason);
          err.code = 'INVALID_URL';
          throw err;
        }
        normalizedUrl = urlCheck.normalizedUrl;
      }

      const fingerprint = computeRecordFingerprint([
        centreId,
        submissionType,
        jurisdiction,
        reportedIssue.toLowerCase(),
        normalizedUrl,
      ]);
      if (correctionFingerprints.has(fingerprint)) {
        const err = new Error('An identical institution correction has already been logged.');
        err.code = 'DUPLICATE_SUBMISSION';
        throw err;
      }
      correctionFingerprints.add(fingerprint);

      const correction = {
        id: computeStableId('corr', [fingerprint]),
        centreId: centreId || 'general-directory',
        submissionType,
        jurisdiction,
        reportedIssue,
        proposedUrl: normalizedUrl,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        submittedByRef: actor?.id || 'public_visitor',
        fingerprint,
        createdAt: now(),
        moderationReason: '',
      };

      corrections.set(correction.id, correction);
      const auditEntry = appendAudit(
        actor,
        'correction_submitted',
        'correction',
        correction.id,
        null,
        SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        `Public correction submitted for ${correction.centreId} (${correction.submissionType})`
      );
      return { correction: structuredClone(correction), auditEntry };
    },

    submitCentreLead(payload = {}, actor = { id: 'public_visitor', role: 'citizen' }) {
      const check = validateCentreLead(payload);
      if (!check.ok) {
        const err = new Error(check.errors[0]);
        err.code = check.errors[0].includes('personal') ? 'PII_REJECTED' : 'VALIDATION_ERROR';
        err.details = check.errors;
        throw err;
      }
      if (centreFingerprints.has(check.normalized.fingerprint)) {
        const err = new Error('An identical mediation centre entry already exists in the directory.');
        err.code = 'DUPLICATE_SUBMISSION';
        throw err;
      }
      centreFingerprints.add(check.normalized.fingerprint);

      const lead = {
        ...check.normalized,
        recordKind: SOURCE_RECORD_KIND.UNVERIFIED_SUBMISSION,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        submittedByRef: actor?.id || 'public_visitor',
        createdAt: now(),
        moderationReason: '',
      };
      centres.set(lead.id, lead);
      const auditEntry = appendAudit(
        actor,
        'centre_lead_submitted',
        'centre',
        lead.id,
        null,
        SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        `Unverified mediation centre lead queued (${lead.name})`
      );
      return { centre: structuredClone(lead), auditEntry };
    },

    moderateItem(
      actor,
      { targetKind = 'correction', targetId, decision, reason = '', correctedFields = {}, asOfDate = DEFAULT_REFERENCE_DATE } = {}
    ) {
      assertReviewer(actor);
      if (!VALID_REVIEW_STATES.has(decision) || decision === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION) {
        const err = new Error('Moderation decision must be approved, needs_correction, rejected, or retired.');
        err.code = 'INVALID_DECISION';
        throw err;
      }
      const cleanReason = sanitizePlainText(String(reason || '').trim(), { max: 300 });
      if (cleanReason.length < 5) {
        const err = new Error('Provide a neutral moderation rationale (at least 5 characters).');
        err.code = 'REASON_REQUIRED';
        throw err;
      }
      if (hasForbiddenMediationPII(cleanReason) || hasForbiddenMediationPII(correctedFields)) {
        const err = new Error('Moderation entries must not contain personal identifiers.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const map =
        targetKind === 'centre' ? centres : targetKind === 'source' ? sources : corrections;
      const item = map.get(targetId);
      if (!item) {
        const err = new Error(`Target ${targetKind} "${targetId}" was not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }

      const updated = { ...item };
      if (correctedFields && typeof correctedFields === 'object') {
        if (typeof correctedFields.officialSourceUrl === 'string' && correctedFields.officialSourceUrl) {
          const urlCheck = validateOfficialMediationUrl(correctedFields.officialSourceUrl);
          if (!urlCheck.ok) {
            const err = new Error(urlCheck.reason);
            err.code = 'INVALID_URL';
            throw err;
          }
          updated.officialSourceUrl = urlCheck.normalizedUrl;
        }
        if (typeof correctedFields.url === 'string' && correctedFields.url) {
          const urlCheck = validateOfficialMediationUrl(correctedFields.url);
          if (!urlCheck.ok) {
            const err = new Error(urlCheck.reason);
            err.code = 'INVALID_URL';
            throw err;
          }
          updated.url = urlCheck.normalizedUrl;
        }
        if (typeof correctedFields.lastCheckedAt === 'string' && isValidIsoDate(correctedFields.lastCheckedAt)) {
          updated.lastCheckedAt = correctedFields.lastCheckedAt;
        }
        if (typeof correctedFields.issueDate === 'string' && isValidIsoDate(correctedFields.issueDate)) {
          updated.issueDate = correctedFields.issueDate;
        }
        if (typeof correctedFields.hasConflict === 'boolean') {
          updated.hasConflict = correctedFields.hasConflict;
          if (!correctedFields.hasConflict) updated.conflictNote = '';
        }
        if (Array.isArray(correctedFields.missingFields)) {
          updated.missingFields = [...correctedFields.missingFields];
        }
      }

      if (decision === SOURCE_REVIEW_STATES.APPROVED) {
        if (updated.hasConflict) {
          const err = new Error('Cannot approve an item with an unresolved conflict flag.');
          err.code = 'CONFLICT_UNRESOLVED';
          throw err;
        }
        if (targetKind === 'centre' || targetKind === 'source') {
          const freshness = evaluateRecordFreshness(
            { ...updated, reviewStatus: SOURCE_REVIEW_STATES.APPROVED, recordKind: SOURCE_RECORD_KIND.OFFICIAL_RECORD },
            asOfDate
          );
          if (freshness.missingFields.length > 0) {
            const err = new Error(`Cannot approve while required fields are missing: ${freshness.missingFields.join(', ')}.`);
            err.code = 'INCOMPLETE_RECORD';
            throw err;
          }
          updated.recordKind = SOURCE_RECORD_KIND.OFFICIAL_RECORD;
          updated.bindingNature = updated.bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION
            ? BINDING_NATURE.EXPLANATORY_NOTE
            : updated.bindingNature;
        }
      }

      const prevStatus = item.reviewStatus;
      updated.reviewStatus = decision;
      updated.moderationReason = cleanReason;
      updated.moderatedAt = now();
      map.set(targetId, updated);

      const auditEntry = appendAudit(
        actor,
        `moderated_${decision}`,
        targetKind,
        targetId,
        prevStatus,
        decision,
        cleanReason
      );

      return { item: structuredClone(updated), auditEntry };
    },

    appealDecision(actor, { targetKind = 'correction', targetId, appealReason = '' } = {}) {
      if (!actor || !actor.id) {
        const err = new Error('Sign in is required to appeal a moderation decision.');
        err.code = 'UNAUTHENTICATED';
        throw err;
      }
      const cleanReason = sanitizePlainText(String(appealReason || '').trim(), { max: 350 });
      if (cleanReason.length < 10) {
        const err = new Error('Provide a factual appeal reason of at least 10 characters.');
        err.code = 'REASON_REQUIRED';
        throw err;
      }
      if (hasForbiddenMediationPII(cleanReason)) {
        const err = new Error('Appeal text must not include personal identifiers.');
        err.code = 'PII_REJECTED';
        throw err;
      }

      const map = targetKind === 'centre' ? centres : corrections;
      const item = map.get(targetId);
      if (!item) {
        const err = new Error(`Item "${targetId}" not found.`);
        err.code = 'NOT_FOUND';
        throw err;
      }
      if (
        item.reviewStatus !== SOURCE_REVIEW_STATES.REJECTED &&
        item.reviewStatus !== SOURCE_REVIEW_STATES.NEEDS_CORRECTION
      ) {
        const err = new Error('Only rejected or needs_correction items may be appealed.');
        err.code = 'INVALID_APPEAL_STATE';
        throw err;
      }

      const prevStatus = item.reviewStatus;
      const updated = {
        ...item,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        appealReason: cleanReason,
        appealedAt: now(),
      };
      map.set(targetId, updated);

      const auditEntry = appendAudit(
        actor,
        'decision_appealed',
        targetKind,
        targetId,
        prevStatus,
        SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        cleanReason
      );
      return { item: structuredClone(updated), auditEntry };
    },

    getReviewQueue(actor) {
      assertReviewer(actor);
      return {
        centres: this.listCentres(),
        sources: this.listSources(),
        corrections: this.listCorrections(),
      };
    },

    getAuditLog(actor) {
      assertAuditor(actor);
      return auditLog.map((entry) => structuredClone(entry));
    },
  };
}

/**
 * Safely migrates legacy v0 workspace state into v1 without data loss.
 */
export function migrateMediationDirectoryState(rawState) {
  if (!rawState || typeof rawState !== 'object') {
    return {
      schemaVersion: SCHEMA_VERSION,
      actorId: null,
      consentGranted: false,
      triageInput: validateTriageInput({}).normalized,
      checkedItemIds: [],
      privateNotes: '',
      updatedAt: null,
    };
  }

  const triageCheck = validateTriageInput(rawState.triageInput || {});
  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: rawState.actorId || null,
    consentGranted: Boolean(rawState.consentGranted),
    triageInput: triageCheck.normalized,
    checkedItemIds: Array.isArray(rawState.checkedItemIds) ? [...rawState.checkedItemIds] : [],
    privateNotes: sanitizePlainText(String(rawState.privateNotes || ''), { max: 4000 }),
    updatedAt: rawState.updatedAt || null,
    migratedFrom:
      rawState.schemaVersion && rawState.schemaVersion !== SCHEMA_VERSION
        ? rawState.schemaVersion
        : undefined,
  };
}

/**
 * Safely rolls back v1 state into v0 snapshot.
 */
export function rollbackMediationDirectoryState(v1State) {
  if (!v1State || typeof v1State !== 'object') return null;
  return {
    schemaVersion: 'chs-mediation-directory/v0',
    actorId: v1State.actorId || null,
    consentGranted: Boolean(v1State.consentGranted),
    triageInput: {
      jurisdiction: v1State.triageInput?.jurisdiction || 'All India',
      matterCategory: v1State.triageInput?.matterCategory || '',
      safetyFlags: Array.isArray(v1State.triageInput?.safetyFlags) ? [...v1State.triageInput.safetyFlags] : [],
    },
    checkedItemIds: Array.isArray(v1State.checkedItemIds) ? [...v1State.checkedItemIds] : [],
    privateNotes: v1State.privateNotes || '',
  };
}
