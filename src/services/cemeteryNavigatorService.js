/**
 * @file cemeteryNavigatorService.js
 * @description Domain engine for Public Cemetery Land Record, Plot Allocation and
 * Maintenance Grievance Evidence Navigator (#4901).
 *
 * Works identically in browser (Vite) and plain Node ESM (api/[...path].js).
 * All relative imports carry explicit `.js` extensions and zero Node-only modules are used.
 *
 * Core Safeguards:
 * - Zero file upload requirement: supports receipt, correspondence, and reference-number checklists.
 * - Explicit separation of plot-record enquiries, maintenance complaints, access concerns, and fee disputes.
 * - Routes unknown, unlisted, stale, or conflicting local procedures to official confirmation.
 * - Never claims land/plot ownership or validates plot title.
 * - Protects family and deceased-person information from public exposure and unconsented storage.
 */

import {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  CEMETERY_GLOSSARY_TERMS,
  CEMETERY_KINDS,
  CEMETERY_LOCAL_BODIES,
  CHECKLIST_ITEM_STATES,
  CHECKLIST_ITEM_TYPES,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FAMILY_PRIVACY_NOTICE,
  FEATURE_SPEC,
  FORBIDDEN_TITLE_CLAIM_KEYS,
  HANDOFF_MILESTONE_STAGES,
  ISSUE_TRACKS,
  JOURNEY_STATES,
  MILESTONE_STATUSES,
  NON_OWNERSHIP_DISCLAIMER,
  OFFICIAL_CEMETERY_SOURCES,
  OFFICIAL_CONFIRMATION_NOTICE,
  PUBLISHED_CEMETERY_RULES,
  SCHEMA_VERSION,
  SETTLEMENT_AREAS,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  UPLOAD_FREE_NOTICE,
  VOLATILITY_INTERVALS,
} from '../data/cemeteryNavigatorData.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  CEMETERY_GLOSSARY_TERMS,
  CEMETERY_KINDS,
  CEMETERY_LOCAL_BODIES,
  CHECKLIST_ITEM_STATES,
  CHECKLIST_ITEM_TYPES,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FAMILY_PRIVACY_NOTICE,
  FEATURE_SPEC,
  FORBIDDEN_TITLE_CLAIM_KEYS,
  HANDOFF_MILESTONE_STAGES,
  ISSUE_TRACKS,
  JOURNEY_STATES,
  MILESTONE_STATUSES,
  NON_OWNERSHIP_DISCLAIMER,
  OFFICIAL_CEMETERY_SOURCES,
  OFFICIAL_CONFIRMATION_NOTICE,
  PUBLISHED_CEMETERY_RULES,
  SCHEMA_VERSION,
  SETTLEMENT_AREAS,
  SOURCE_REVIEW_STATES,
  SOURCE_SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  UPLOAD_FREE_NOTICE,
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

const VALID_TRACK_IDS = new Set(ISSUE_TRACKS.map((t) => t.id));
const VALID_CHECKLIST_STATES = new Set(CHECKLIST_ITEM_STATES.map((s) => s.id));
const VALID_MILESTONE_STAGES = new Set(HANDOFF_MILESTONE_STAGES.map((s) => s.id));
const VALID_MILESTONE_STATUSES = new Set(MILESTONE_STATUSES.map((s) => s.id));
const VALID_REVIEW_STATES = new Set(Object.values(SOURCE_REVIEW_STATES));
const VALID_BINDING_NATURES = new Set(Object.values(BINDING_NATURE));
const VALID_AUTHORITY_LEVELS = new Set(AUTHORITY_LEVELS.map((l) => l.id));
const ALLOWED_MODERATION_ROLES = new Set(['admin', 'reviewer', 'approver']);

/**
 * Sensitive personal, family, and deceased-person patterns blocked from public records and storage.
 */
const CEMETERY_PII_PATTERNS = [
  { code: 'AADHAAR', label: '12-digit Aadhaar-like ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { code: 'PAN', label: 'PAN identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
  { code: 'PHONE', label: 'phone number', regex: /(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { code: 'EMAIL', label: 'email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { code: 'IFSC', label: 'IFSC bank code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { code: 'BANK_ACCOUNT', label: 'long bank/account number', regex: /\b\d{11,18}\b/ },
  { code: 'CREDENTIAL_SECRET', label: 'OTP, password, or passcode', regex: /\b(?:otp|password|passcode|mpin|cvv|biometric)\b\s*[:=#-]?\s*\S+/i },
  { code: 'AUTH_TOKEN', label: 'auth token / JWT', regex: /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/ },
  {
    code: 'DECEASED_IDENTITY',
    label: 'deceased-person name or clinical death detail',
    regex: /\b(?:deceased\s+name|name\s+of\s+deceased|cause\s+of\s+death)\s*[:=-]\s*[A-Za-z]{2,}/i,
  },
  {
    code: 'DECEASED_INTERMENT_NAME',
    label: 'deceased-person interment reference',
    regex: /\b(?:burial\s+of|cremation\s+of|interment\s+of)\s+[A-Z][a-z]{2,}/,
  },
  {
    code: 'LATE_MARKER',
    label: 'deceased name prefix (Late <Name>)',
    regex: /\bLate\s+[A-Z][a-z]{2,}/,
  },
  {
    code: 'KIN_MARKER',
    label: 'family kinship marker (S/o / D/o / W/o)',
    regex: /\b(?:s\/o|d\/o|w\/o)\s+[A-Za-z]{2,}/i,
  },
  {
    code: 'FAMILY_IDENTITY',
    label: 'family or next-of-kin personal name',
    regex: /\b(?:next\s+of\s+kin|applicant\s+name|family\s+member|father(?:'s)?\s+name|mother(?:'s)?\s+name|spouse\s+name|guardian\s+name)\s*[:=-]\s*[A-Za-z]{2,}/i,
  },
  {
    code: 'DEATH_CERT_SERIAL',
    label: 'full death certificate registration ID',
    regex: /(?:\bdeath\s+cert(?:ificate)?\s*(?:no|number|id)\.?\s*[:#-]?\s*[A-Z0-9-]*\d[A-Z0-9-]{3,}|\bDC-\d{4}-[A-Z0-9-]{4,})/i,
  },
  {
    code: 'GRAVE_COORDINATES',
    label: 'exact GPS coordinates',
    regex: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
  },
];

const FORBIDDEN_PII_KEY_RE =
  /^(?:aadhaar\w*|aadhar\w*|pan\w*|phone|mobile|email|e_?mail|ifsc\w*|bank_?account\w*|deceased_?name|cause_?of_?death|next_?of_?kin|applicant_?name|family_?name|father_?name|mother_?name|spouse_?name|guardian_?name|death_?cert\w*|grave_?coordinates|gps_?location|full_?address|otp|password|passcode|mpin|cvv|biometric\w*)$/i;

const FORBIDDEN_TITLE_CLAIM_SET = new Set(
  FORBIDDEN_TITLE_CLAIM_KEYS.map((k) => k.toLowerCase())
);

/**
 * Pure-JS synchronous SHA-256 hex digest (works identically in Browser & Node).
 */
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
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

export function computeStableId(prefix, payload) {
  return `${prefix}-${sha256SyncHex(JSON.stringify(payload)).slice(0, 12)}`;
}

export function computeRecordFingerprint(record) {
  const canonical = {
    jurisdiction: String(record?.jurisdiction || '').trim().toLowerCase(),
    district: String(record?.district || '').trim().toLowerCase(),
    cemeteryKind: String(record?.cemeteryKind || '').trim().toLowerCase(),
    trackId: String(record?.trackId || '').trim().toLowerCase(),
    title: String(record?.title || '').trim().toLowerCase().replace(/\s+/g, ' '),
    sourceUrl: String(record?.sourceUrl || '').trim().toLowerCase(),
  };
  return sha256SyncHex(JSON.stringify(canonical)).slice(0, 20);
}

export function parseIsoDateUtc(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = ISO_DAY_RE.exec(trimmed);
  if (!match) return null;
  const parsed = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10) === trimmed ? parsed : null;
}

export function daysBetweenIso(earlierIso, laterIso) {
  const d1 = parseIsoDateUtc(earlierIso);
  const d2 = parseIsoDateUtc(laterIso);
  if (!d1 || !d2) return null;
  return Math.floor((d2.getTime() - d1.getTime()) / 86400000);
}

/**
 * Validates that a URL is HTTPS and not a URL shortener, IP literal, or credentialed URL.
 */
export function isOfficialSafeUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return { ok: false, reason: 'invalid_url', isOfficialDomain: false };
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') {
      return { ok: false, reason: 'https_required', isOfficialDomain: false };
    }
    const host = parsed.hostname.toLowerCase();
    if (SHORTENER_HOST_RE.test(host) || IPV4_RE.test(host) || host === 'localhost') {
      return { ok: false, reason: 'untrusted_host', isOfficialDomain: false };
    }
    const isOfficialDomain = OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
    return { ok: true, url: parsed.href, isOfficialDomain };
  } catch {
    return { ok: false, reason: 'invalid_url', isOfficialDomain: false };
  }
}

/**
 * Detects personal identifiers AND family/deceased-person identifying information.
 */
export function detectCemeteryPII(value, depth = 0, seen = new Set()) {
  const matches = [];
  const walk = (node, curDepth) => {
    if (node === null || node === undefined || curDepth > 8) return;
    if (typeof node === 'string') {
      for (const rule of CEMETERY_PII_PATTERNS) {
        if (rule.regex.test(node)) {
          matches.push({ code: rule.code, label: rule.label });
        }
      }
      return;
    }
    if (typeof node !== 'object') return;
    if (seen.has(node)) return;
    seen.add(node);
    if (Array.isArray(node)) {
      node.forEach((item) => walk(item, curDepth + 1));
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (FORBIDDEN_PII_KEY_RE.test(k) && v !== null && v !== undefined && String(v).trim() !== '') {
        matches.push({ code: 'FORBIDDEN_FIELD', label: `restricted field "${k}"` });
      }
      walk(v, curDepth + 1);
    }
  };
  walk(value, depth);
  const deduped = [];
  const seenCodes = new Set();
  for (const m of matches) {
    const sig = `${m.code}:${m.label}`;
    if (!seenCodes.has(sig)) {
      seenCodes.add(sig);
      deduped.push(m);
    }
  }
  return {
    hasSensitiveData: deduped.length > 0,
    matches: deduped,
  };
}

export function hasForbiddenCemeteryPII(value) {
  return detectCemeteryPII(value).hasSensitiveData;
}

/**
 * Detects disallowed ownership-claim or plot-title-validation assertions.
 */
export function hasForbiddenTitleClaimFields(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 8) return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasForbiddenTitleClaimFields(item, depth + 1));
  }
  for (const [k, v] of Object.entries(value)) {
    if (FORBIDDEN_TITLE_CLAIM_SET.has(k.toLowerCase()) && v !== undefined && v !== false && v !== null) {
      return true;
    }
    if (v && typeof v === 'object' && hasForbiddenTitleClaimFields(v, depth + 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Redacts personal, family, and deceased-person identifiers before display/sharing.
 */
export function redactCemeterySensitiveText(text, max = 1200) {
  if (typeof text !== 'string') return '';
  let cleaned = minimizeForExternal(sanitizePlainText(text, { max, multiline: true }));
  cleaned = cleaned
    .replace(/\b(?:deceased\s+name|name\s+of\s+deceased|cause\s+of\s+death|burial\s+of|cremation\s+of|interment\s+of)\s*[:=-]?\s*[^\n,;]+/gi, '[REDACTED_DECEASED_DETAIL]')
    .replace(/\b(?:late\s+[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})*)/g, '[REDACTED_DECEASED_NAME]')
    .replace(/\b(?:s\/o|d\/o|w\/o)\s+[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})*/gi, '[REDACTED_KINSHIP]')
    .replace(/\b(?:next\s+of\s+kin|applicant\s+name|family\s+member|father(?:'s)?\s+name|mother(?:'s)?\s+name|spouse\s+name|guardian\s+name)\s*[:=-]?\s*[^\n,;]+/gi, '[REDACTED_FAMILY_DETAIL]')
    .replace(/\b(?:death\s+cert(?:ificate)?\s*(?:no|number|id)?|DC-\d{4}-)\s*[:#-]?\s*[A-Z0-9-]{4,}/gi, '[REDACTED_CERT_REF]')
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]')
    .replace(/\b\d{11,18}\b/g, '[REDACTED_NUMBER]');
  return cleaned.trim().slice(0, max);
}

/**
 * Evaluates freshness and review status of a source or rule against referenceDate.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unknown',
      isStale: true,
      daysSinceReview: null,
      daysUntilDue: null,
      officialConfirmationRequired: true,
      reasons: ['Missing source metadata'],
    };
  }

  const reasons = [];
  const lastReviewedAt = source.lastReviewedAt || source.lastVerified || null;
  const intervalDays = Number(source.reviewIntervalDays) || VOLATILITY_INTERVALS[source.volatility] || 90;
  const parsedReview = parseIsoDateUtc(lastReviewedAt);
  const parsedRef = parseIsoDateUtc(referenceDate);
  const parsedDue = parseIsoDateUtc(source.reviewDueDate);

  let daysSinceReview = null;
  let daysUntilDue = null;
  let status;
  let isStale = false;

  if (!parsedReview || !parsedRef) {
    status = 'unknown';
    isStale = true;
    reasons.push('Review date missing or unparseable');
  } else {
    daysSinceReview = daysBetweenIso(lastReviewedAt, referenceDate);
    if (daysSinceReview < 0) {
      status = 'future_dated';
      isStale = false;
      reasons.push('Review date is ahead of reference date');
    } else if (parsedDue) {
      daysUntilDue = daysBetweenIso(referenceDate, source.reviewDueDate);
      if (daysUntilDue < 0) {
        status = 'stale';
        isStale = true;
        reasons.push(`Past scheduled review date (${source.reviewDueDate})`);
      } else if (daysUntilDue <= 14) {
        status = 'aging';
        reasons.push(`Review due soon (${source.reviewDueDate})`);
      } else {
        status = 'fresh';
      }
    } else if (daysSinceReview > intervalDays) {
      status = 'stale';
      isStale = true;
      reasons.push(`Reviewed ${daysSinceReview} days ago (> ${intervalDays}-day cadence)`);
    } else if (daysSinceReview > Math.floor(intervalDays * 0.75)) {
      status = 'aging';
    } else {
      status = 'fresh';
    }
  }

  const hasConflict = Boolean(source.hasConflict);
  const missingFields = Array.isArray(source.missingFields) ? source.missingFields.filter(Boolean) : [];
  const awaitingVerification =
    source.reviewStatus === SOURCE_REVIEW_STATES.AWAITING_VERIFICATION ||
    source.reviewStatus === SOURCE_REVIEW_STATES.NEEDS_CORRECTION;

  if (hasConflict) reasons.push(source.conflictNote || 'Conflicting local circular or boundary notice');
  if (missingFields.length > 0) reasons.push(`Missing local fields: ${missingFields.join(', ')}`);
  if (awaitingVerification) reasons.push(`Review status: ${source.reviewStatus}`);

  const urlCheck = isOfficialSafeUrl(source.url || source.sourceUrl);
  if (!urlCheck.ok) reasons.push('Missing or non-HTTPS official URL');

  const officialConfirmationRequired = Boolean(
    source.officialConfirmationRequired ||
      isStale ||
      hasConflict ||
      missingFields.length > 0 ||
      awaitingVerification ||
      !urlCheck.ok
  );

  return {
    status,
    isStale,
    hasConflict,
    missingFields,
    awaitingVerification,
    daysSinceReview,
    daysUntilDue,
    lastReviewedAt,
    reviewDueDate: source.reviewDueDate || null,
    urlValid: urlCheck.ok,
    isOfficialDomain: urlCheck.isOfficialDomain,
    officialConfirmationRequired,
    reasons,
  };
}

/**
 * Identifies the likely managing authority and separates maintenance/register custody
 * from underlying land-record custody. Unknown/unlisted procedures route to official confirmation.
 */
export function identifyManagingAuthority({
  jurisdiction = '',
  settlementArea = 'municipal_corporation',
  cemeteryKind = 'municipal_public_cemetery',
  authorities = CEMETERY_LOCAL_BODIES,
  sources = OFFICIAL_CEMETERY_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedJurisdiction = sanitizePlainText(jurisdiction, { max: 80, multiline: false }).toLowerCase();
  const normalizedArea = sanitizePlainText(settlementArea, { max: 50, multiline: false }) || 'municipal_corporation';
  const normalizedKind = sanitizePlainText(cemeteryKind, { max: 50, multiline: false }) || 'municipal_public_cemetery';

  const sourceMap = new Map((sources || []).map((s) => [s.id, s]));
  const revenueCustodian =
    authorities.find((a) => a.id === 'auth-district-revenue-land') ||
    authorities.find((a) => a.authorityLevel === 'revenue') ||
    null;

  // Unknown area or unknown cemetery custody explicitly avoids guessing a single local office.
  const isExplicitlyUnknown =
    normalizedKind === 'unknown_or_mixed' || normalizedArea === 'unknown_area';

  const scored = [];
  for (const auth of authorities) {
    if (auth.id === 'auth-district-revenue-land' && !isExplicitlyUnknown) continue;
    let score = 0;
    const authJur = String(auth.jurisdiction || '').toLowerCase();
    const isMultiState = authJur.startsWith('all india');
    const exactStateMatch = normalizedJurisdiction && authJur === normalizedJurisdiction;
    if (exactStateMatch) score += 50;
    else if (!normalizedJurisdiction || isMultiState) score += 15;
    else continue; // Different specific state authority does not apply.

    if (Array.isArray(auth.cemeteryKinds) && auth.cemeteryKinds.includes(normalizedKind)) {
      score += 35;
    } else if (isExplicitlyUnknown) {
      score += 5;
    }

    if (Array.isArray(auth.settlementAreas) && auth.settlementAreas.includes(normalizedArea)) {
      score += 20;
    }

    scored.push({ auth, score, exactStateMatch, isMultiState });
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0] || null;
  const matchedAuthority = top ? top.auth : revenueCustodian;

  const matchedSource = matchedAuthority ? sourceMap.get(matchedAuthority.sourceId) || null : null;
  const freshness = matchedSource
    ? evaluateSourceFreshness(matchedSource, referenceDate)
    : {
        status: 'unknown',
        isStale: true,
        officialConfirmationRequired: true,
        reasons: ['No jurisdiction-specific source verified'],
      };

  const isExactLocalBody = Boolean(
    top &&
      top.exactStateMatch &&
      Array.isArray(matchedAuthority.cemeteryKinds) &&
      matchedAuthority.cemeteryKinds.includes(normalizedKind) &&
      !isExplicitlyUnknown
  );

  const officialConfirmationRequired = Boolean(
    isExplicitlyUnknown ||
      !isExactLocalBody ||
      matchedAuthority?.officialConfirmationRequired ||
      freshness.officialConfirmationRequired
  );

  let confidence = 'unknown_requires_official_confirmation';
  if (isExactLocalBody && !officialConfirmationRequired) {
    confidence = 'high_published_local_body';
  } else if (top && !isExplicitlyUnknown) {
    confidence = 'pattern_match_confirm_locally';
  }

  const confirmationReasons = [];
  if (isExplicitlyUnknown) {
    confirmationReasons.push('Cemetery custody or settlement boundary was marked unsure/mixed.');
  }
  if (!isExactLocalBody && normalizedJurisdiction) {
    confirmationReasons.push(
      `No exact local cemetery bye-law catalogue entry exists for "${sanitizePlainText(jurisdiction, { max: 60, multiline: false })}" (${normalizedKind}); routing to official local confirmation.`
    );
  }
  if (freshness.reasons?.length) {
    confirmationReasons.push(...freshness.reasons);
  }

  const confirmationRoutes = [
    {
      label: 'Local Municipal / Panchayat / Trust Inward Desk',
      action:
        'Request written confirmation of the cemetery register custodian, posted tariff schedule, and maintenance engineer/wing.',
      url: safeHttpUrl(matchedAuthority?.officialPortalUrl) || 'https://services.india.gov.in/',
    },
    {
      label: 'District Revenue / Tehsildar / Municipal Estate Office',
      action:
        'Confirm underlying public land survey / Khasra / GLR custody (administrative land classification only—does not issue private plot title).',
      url: safeHttpUrl(revenueCustodian?.officialPortalUrl) || 'https://services.india.gov.in/',
    },
    {
      label: 'Right to Information Act, 2005 — Section 6(1) Official Confirmation',
      action:
        'When local rules, reopening windows, or responsible departments remain undocumented, request written PIO confirmation without including family PII.',
      url: 'https://rtionline.gov.in/',
    },
    {
      label: 'CPGRAMS / State Grievance Portal',
      action:
        'Escalate unacknowledged custody or service handoffs with your inward docket suffix.',
      url: safeHttpUrl(matchedAuthority?.grievanceUrl) || 'https://pgportal.gov.in/',
    },
  ];

  return {
    jurisdiction: sanitizePlainText(jurisdiction, { max: 80, multiline: false }) || 'Unspecified',
    settlementArea: normalizedArea,
    cemeteryKind: normalizedKind,
    confidence,
    officialConfirmationRequired,
    confirmationReasons: Array.from(new Set(confirmationReasons)),
    confirmationRoutes,
    primaryManagingAuthority: matchedAuthority,
    landRecordCustodian: revenueCustodian,
    source: matchedSource,
    freshness,
    handoffChain: matchedAuthority?.handoffChain || revenueCustodian?.handoffChain || [],
    claimsOwnership: false,
    validatesPlotTitle: false,
    nonOwnershipDisclaimer: NON_OWNERSHIP_DISCLAIMER,
  };
}

/**
 * Returns one of the 4 separated issue tracks enriched with source freshness and review dates.
 */
export function getProcessTrackWithProvenance(
  trackId = 'plot_record_enquiry',
  { sources = OFFICIAL_CEMETERY_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const track = ISSUE_TRACKS.find((t) => t.id === trackId) || ISSUE_TRACKS[0];
  const sourceMap = new Map((sources || []).map((s) => [s.id, s]));

  const steps = track.steps.map((step) => {
    const linkedSource = sourceMap.get(step.sourceId) || null;
    const freshness = linkedSource
      ? evaluateSourceFreshness(linkedSource, referenceDate)
      : evaluateSourceFreshness(
          {
            url: step.sourceUrl,
            lastReviewedAt: step.lastReviewedAt,
            reviewDueDate: step.reviewDueDate,
          },
          referenceDate
        );
    return {
      ...step,
      sourceUrl: safeHttpUrl(linkedSource?.url || step.sourceUrl) || 'https://services.india.gov.in/',
      lastReviewedAt: linkedSource?.lastReviewedAt || step.lastReviewedAt,
      reviewDueDate: linkedSource?.reviewDueDate || step.reviewDueDate,
      freshness,
    };
  });

  const anyOfficialConfirmationNeeded = steps.some(
    (s) => s.freshness.officialConfirmationRequired
  );

  return {
    ...track,
    steps,
    requiresOfficialConfirmationForOutdatedSteps: anyOfficialConfirmationNeeded,
    claimsOwnership: false,
    validatesPlotTitle: false,
  };
}

/**
 * Returns upload-free checklist items strictly separated by the selected issue track.
 */
export function getChecklistForTrack(trackId = 'plot_record_enquiry') {
  const validTrack = VALID_TRACK_IDS.has(trackId) ? trackId : 'plot_record_enquiry';
  return EVIDENCE_CHECKLIST_ITEMS.filter(
    (item) => Array.isArray(item.tracks) && item.tracks.includes(validTrack)
  );
}

/**
 * Summarizes user-entered authority handoffs and response milestones.
 */
export function summarizeHandoffTimeline(
  milestones = [],
  { expectedResponseDays = 15, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const normalized = Array.isArray(milestones)
    ? milestones.map((m, idx) => ({
        id: sanitizePlainText(m?.id || `ms-${idx + 1}`, { max: 60, multiline: false }),
        stageId: VALID_MILESTONE_STAGES.has(m?.stageId) ? m.stageId : 'enquiry_prepared',
        status: VALID_MILESTONE_STATUSES.has(m?.status) ? m.status : 'pending',
        date: parseIsoDateUtc(m?.date) ? m.date.trim() : '',
        fromAuthority: sanitizePlainText(m?.fromAuthority || '', { max: 120, multiline: false }),
        toAuthority: sanitizePlainText(m?.toAuthority || '', { max: 120, multiline: false }),
        referenceSuffix: sanitizePlainText(m?.referenceSuffix || '', { max: 40, multiline: false }),
        summary: sanitizePlainText(m?.summary || '', { max: 400, multiline: true }),
      }))
    : [];

  normalized.sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99'));

  const handoffCount = normalized.filter(
    (m) => m.stageId === 'authority_handoff' || m.status === 'handed_off'
  ).length;
  const responseCount = normalized.filter(
    (m) => m.stageId === 'response_received' || m.status === 'response_received'
  ).length;
  const confirmationRequestedCount = normalized.filter(
    (m) =>
      m.stageId === 'official_confirmation_requested' ||
      m.status === 'official_confirmation_needed'
  ).length;

  const latest = normalized.length ? normalized[normalized.length - 1] : null;
  const daysSinceLastUpdate =
    latest?.date ? daysBetweenIso(latest.date, referenceDate) : null;
  const responseWindowExceeded =
    daysSinceLastUpdate !== null &&
    daysSinceLastUpdate > expectedResponseDays &&
    latest?.status !== 'response_received';

  return {
    totalMilestones: normalized.length,
    handoffCount,
    responseCount,
    confirmationRequestedCount,
    currentCustodian: latest?.toAuthority || latest?.fromAuthority || 'Not yet logged',
    latestStageId: latest?.stageId || null,
    latestStatus: latest?.status || null,
    latestDate: latest?.date || null,
    daysSinceLastUpdate,
    expectedResponseDays,
    responseWindowExceeded,
    milestones: normalized,
  };
}

/**
 * Validates and creates a single sanitized, non-PII handoff milestone entry.
 */
export function createHandoffMilestoneEntry(rawInput = {}) {
  if (hasForbiddenTitleClaimFields(rawInput)) {
    return {
      ok: false,
      code: 'title_claim_rejected',
      error: 'Ownership claims or plot-title validation fields are not permitted.',
    };
  }
  const piiCheck = detectCemeteryPII(rawInput);
  if (piiCheck.hasSensitiveData) {
    return {
      ok: false,
      code: 'personal_data_rejected',
      error: `Personal, family, or deceased-person identifiers blocked (${piiCheck.matches.map((m) => m.label).join(', ')}). Use masked suffixes only.`,
      matches: piiCheck.matches,
    };
  }

  const stageId = VALID_MILESTONE_STAGES.has(rawInput.stageId)
    ? rawInput.stageId
    : 'submitted_to_custodian';
  const status = VALID_MILESTONE_STATUSES.has(rawInput.status) ? rawInput.status : 'pending';
  const date = sanitizePlainText(rawInput.date || '', { max: 20, multiline: false });
  if (!parseIsoDateUtc(date)) {
    return { ok: false, code: 'invalid_date', error: 'Provide a valid milestone date (YYYY-MM-DD).' };
  }

  const toAuthority = sanitizePlainText(rawInput.toAuthority || '', { max: 120, multiline: false });
  const summary = sanitizePlainText(rawInput.summary || '', { max: 400, multiline: true });
  if (!toAuthority || !summary) {
    return {
      ok: false,
      code: 'missing_required_fields',
      error: 'Receiving authority/wing and non-PII milestone summary are required.',
    };
  }

  const entry = {
    id: sanitizePlainText(rawInput.id || '', { max: 60, multiline: false }) || computeStableId('ms', { stageId, date, toAuthority, summary }),
    stageId,
    status,
    date,
    fromAuthority: sanitizePlainText(rawInput.fromAuthority || 'Applicant / Current Desk', { max: 120, multiline: false }),
    toAuthority,
    referenceSuffix: sanitizePlainText(rawInput.referenceSuffix || '', { max: 32, multiline: false }),
    summary,
  };

  return { ok: true, milestone: entry };
}

/**
 * Evaluates full preparation state for the selected cemetery track without requiring uploads.
 */
export function evaluateCemeteryEvidencePrep(
  rawInput = {},
  {
    authorities = CEMETERY_LOCAL_BODIES,
    sources = OFFICIAL_CEMETERY_SOURCES,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const input = rawInput && typeof rawInput === 'object' ? rawInput : {};
  const piiCheck = detectCemeteryPII(input);
  const titleClaimBlocked = hasForbiddenTitleClaimFields(input);

  const trackId = VALID_TRACK_IDS.has(input.trackId) ? input.trackId : 'plot_record_enquiry';
  const track = getProcessTrackWithProvenance(trackId, { sources, referenceDate });
  const authorityResolution = identifyManagingAuthority({
    jurisdiction: input.jurisdiction || '',
    settlementArea: input.settlementArea || 'municipal_corporation',
    cemeteryKind: input.cemeteryKind || 'municipal_public_cemetery',
    authorities,
    sources,
    referenceDate,
  });

  const checklistItems = getChecklistForTrack(trackId);
  const rawStates =
    input.checklistStates && typeof input.checklistStates === 'object' ? input.checklistStates : {};

  const evaluatedItems = checklistItems.map((item) => {
    const entry = rawStates[item.id] && typeof rawStates[item.id] === 'object' ? rawStates[item.id] : {};
    const status = VALID_CHECKLIST_STATES.has(entry.status) ? entry.status : 'not_checked';
    return {
      ...item,
      status,
      referenceSuffix: sanitizePlainText(entry.referenceSuffix || '', { max: 32, multiline: false }),
      noteDate: parseIsoDateUtc(entry.noteDate) ? entry.noteDate.trim() : '',
      summaryNote: sanitizePlainText(entry.summaryNote || '', { max: 240, multiline: false }),
    };
  });

  const applicableItems = evaluatedItems.filter((i) => i.status !== 'not_applicable');
  const heldItems = applicableItems.filter((i) => i.status === 'held');
  const missingItems = applicableItems.filter((i) => i.status === 'missing');
  const byType = CHECKLIST_ITEM_TYPES.map((typeDef) => {
    const scoped = applicableItems.filter((i) => i.itemType === typeDef.id);
    const held = scoped.filter((i) => i.status === 'held').length;
    return {
      type: typeDef.id,
      label: typeDef.label,
      total: scoped.length,
      held,
    };
  });

  const readinessPercent = applicableItems.length
    ? Math.round((heldItems.length / applicableItems.length) * 100)
    : 0;

  const expectedDays = authorityResolution.primaryManagingAuthority?.expectedResponseDays || 21;
  const handoffTimeline = summarizeHandoffTimeline(input.handoffMilestones || [], {
    expectedResponseDays: expectedDays,
    referenceDate,
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    trackId,
    track,
    authorityResolution,
    requiresFileUploads: false,
    claimsOwnership: false,
    validatesPlotTitle: false,
    nonOwnershipDisclaimer: NON_OWNERSHIP_DISCLAIMER,
    piiBlocked: piiCheck.hasSensitiveData,
    piiMatches: piiCheck.matches,
    titleClaimBlocked,
    checklist: {
      totalApplicable: applicableItems.length,
      heldCount: heldItems.length,
      missingCount: missingItems.length,
      readinessPercent,
      byType,
      items: evaluatedItems,
    },
    handoffTimeline,
    officialConfirmationRequired:
      authorityResolution.officialConfirmationRequired ||
      track.requiresOfficialConfirmationForOutdatedSteps ||
      handoffTimeline.confirmationRequestedCount > 0,
  };
}

/**
 * Searches & filters published cemetery rules with explicit match reasons & freshness badges.
 */
export function createDefaultCemeteryFilters() {
  return {
    jurisdiction: 'All',
    trackId: 'all',
    cemeteryKind: 'all',
    confirmationOnly: false,
    query: '',
    sortBy: 'review_newest',
  };
}

export function searchAndFilterCemeteryNavigator(
  {
    rules = PUBLISHED_CEMETERY_RULES,
    sources = OFFICIAL_CEMETERY_SOURCES,
    filters = createDefaultCemeteryFilters(),
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const safeFilters = { ...createDefaultCemeteryFilters(), ...(filters || {}) };
  const query = sanitizePlainText(safeFilters.query || '', { max: 120, multiline: false }).toLowerCase();
  const sourceMap = new Map((sources || []).map((s) => [s.id, s]));

  const matchedRules = [];
  for (const rule of rules || []) {
    const linkedSource = sourceMap.get(rule.sourceId) || null;
    const freshness = evaluateSourceFreshness(linkedSource || rule, referenceDate);

    if (
      safeFilters.jurisdiction &&
      safeFilters.jurisdiction !== 'All' &&
      rule.jurisdiction !== safeFilters.jurisdiction &&
      !String(rule.jurisdiction || '').startsWith('All India')
    ) {
      continue;
    }

    if (safeFilters.trackId && safeFilters.trackId !== 'all' && rule.trackId !== safeFilters.trackId) {
      continue;
    }

    if (
      safeFilters.cemeteryKind &&
      safeFilters.cemeteryKind !== 'all' &&
      rule.cemeteryKind !== safeFilters.cemeteryKind
    ) {
      continue;
    }

    const needsConfirmation = Boolean(
      rule.officialConfirmationRequired || freshness.officialConfirmationRequired
    );
    if (safeFilters.confirmationOnly && !needsConfirmation) {
      continue;
    }

    const matchReasons = [];
    if (query) {
      const hay = [
        rule.title,
        rule.jurisdiction,
        rule.district,
        rule.authorityName,
        rule.summary,
        rule.recordScope,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(query)) continue;
      matchReasons.push(`Matches "${query}"`);
    } else {
      matchReasons.push(`Jurisdiction: ${rule.jurisdiction}`);
    }

    if (needsConfirmation) {
      matchReasons.push('Routes to official local confirmation');
    } else {
      matchReasons.push(`Verified (${rule.lastReviewedAt})`);
    }

    matchedRules.push({
      ...rule,
      sourceUrl: safeHttpUrl(rule.sourceUrl || linkedSource?.url) || 'https://services.india.gov.in/',
      freshness,
      officialConfirmationRequired: needsConfirmation,
      matchReasons,
    });
  }

  matchedRules.sort((a, b) => {
    if (safeFilters.sortBy === 'review_oldest') {
      return String(a.lastReviewedAt || '').localeCompare(String(b.lastReviewedAt || ''));
    }
    if (safeFilters.sortBy === 'title_asc') {
      return String(a.title || '').localeCompare(String(b.title || ''));
    }
    if (safeFilters.sortBy === 'confirmation_first') {
      const diff = Number(b.officialConfirmationRequired) - Number(a.officialConfirmationRequired);
      if (diff !== 0) return diff;
    }
    return String(b.lastReviewedAt || '').localeCompare(String(a.lastReviewedAt || ''));
  });

  return {
    filters: safeFilters,
    totalCount: (rules || []).length,
    rules: matchedRules,
    sources: (sources || []).map((s) => ({
      ...s,
      url: safeHttpUrl(s.url) || 'https://services.india.gov.in/',
      freshness: evaluateSourceFreshness(s, referenceDate),
    })),
  };
}

/**
 * Strips any non-allowlisted fields before returning sources or rules publicly.
 */
export function projectPublicSources(sources = []) {
  return (sources || []).map((s) => ({
    id: s.id,
    sourceName: sanitizePlainText(s.sourceName || '', { max: 200, multiline: false }),
    authorityId: s.authorityId || '',
    authority: sanitizePlainText(s.authority || '', { max: 160, multiline: false }),
    authorityLevel: s.authorityLevel || 'municipal',
    jurisdiction: sanitizePlainText(s.jurisdiction || '', { max: 80, multiline: false }),
    district: sanitizePlainText(s.district || '', { max: 80, multiline: false }),
    cemeteryKind: s.cemeteryKind || 'municipal_public_cemetery',
    url: safeHttpUrl(s.url) || '',
    issueDate: s.issueDate || null,
    lastReviewedAt: s.lastReviewedAt || null,
    reviewDueDate: s.reviewDueDate || null,
    reviewIntervalDays: Number(s.reviewIntervalDays) || 90,
    bindingNature: VALID_BINDING_NATURES.has(s.bindingNature)
      ? s.bindingNature
      : BINDING_NATURE.EXPLANATORY_NOTE,
    reviewStatus: VALID_REVIEW_STATES.has(s.reviewStatus)
      ? s.reviewStatus
      : SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
    hasConflict: Boolean(s.hasConflict),
    conflictNote: sanitizePlainText(s.conflictNote || '', { max: 240, multiline: false }),
    missingFields: Array.isArray(s.missingFields) ? [...s.missingFields] : [],
    officialConfirmationRequired: Boolean(s.officialConfirmationRequired),
    summary: sanitizePlainText(s.summary || '', { max: 400, multiline: true }),
  }));
}

export function projectPublicRules(rules = []) {
  return (rules || []).map((r) => ({
    id: r.id,
    title: sanitizePlainText(r.title || '', { max: 200, multiline: false }),
    jurisdiction: sanitizePlainText(r.jurisdiction || '', { max: 80, multiline: false }),
    district: sanitizePlainText(r.district || '', { max: 80, multiline: false }),
    authorityId: r.authorityId || '',
    authorityName: sanitizePlainText(r.authorityName || '', { max: 160, multiline: false }),
    authorityLevel: r.authorityLevel || 'municipal',
    cemeteryKind: r.cemeteryKind || 'municipal_public_cemetery',
    trackId: VALID_TRACK_IDS.has(r.trackId) ? r.trackId : 'plot_record_enquiry',
    sourceId: r.sourceId || '',
    sourceUrl: safeHttpUrl(r.sourceUrl) || '',
    lastReviewedAt: r.lastReviewedAt || null,
    reviewDueDate: r.reviewDueDate || null,
    bindingNature: VALID_BINDING_NATURES.has(r.bindingNature)
      ? r.bindingNature
      : BINDING_NATURE.EXPLANATORY_NOTE,
    reviewStatus: VALID_REVIEW_STATES.has(r.reviewStatus)
      ? r.reviewStatus
      : SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
    hasConflict: Boolean(r.hasConflict),
    missingFields: Array.isArray(r.missingFields) ? [...r.missingFields] : [],
    officialConfirmationRequired: Boolean(r.officialConfirmationRequired),
    summary: sanitizePlainText(r.summary || '', { max: 400, multiline: true }),
    recordScope: sanitizePlainText(r.recordScope || '', { max: 240, multiline: false }),
    confirmationNote: sanitizePlainText(r.confirmationNote || '', { max: 240, multiline: false }),
    claimsOwnership: false,
    validatesPlotTitle: false,
  }));
}

/**
 * Builds structured non-PII summary & export bundles (no upload or login required).
 */
export function buildStructuredCemeterySummary(evaluation, rawInput = {}) {
  const safeZone = redactCemeterySensitiveText(rawInput?.cemeteryZoneLabel || 'Unspecified public cemetery', 120);
  const track = evaluation.track;
  const auth = evaluation.authorityResolution;
  const timeline = evaluation.handoffTimeline;

  const lines = [
    `Public Cemetery Evidence & Grievance Summary (#4901)`,
    `Issue Track: ${track.label}`,
    `Jurisdiction: ${auth.jurisdiction} | Settlement Area: ${auth.settlementArea} | Cemetery Type: ${auth.cemeteryKind}`,
    `Public Zone / Ground Label (Non-PII): ${safeZone}`,
    ``,
    `1. Likely Managing Authority & Record Custody`,
    `- Primary Managing Authority: ${auth.primaryManagingAuthority?.name || 'Official confirmation required'}`,
    `- Underlying Land-Record Custodian: ${auth.landRecordCustodian?.name || 'District Revenue / Tehsildar'}`,
    `- Authority Confidence: ${auth.confidence}`,
    `- Official Confirmation Needed: ${auth.officialConfirmationRequired ? 'YES — Route to written official confirmation' : 'No (published rule matched; verify current circular locally)'}`,
    ``,
    `2. Source-Backed Process Steps (Last Reviewed: ${track.reviewDate} | Next Review Due: ${track.reviewDueDate})`,
    ...track.steps.map(
      (s) =>
        `- Step ${s.step}: ${s.title} [Source: ${s.sourceName} | ${s.sourceUrl} | Reviewed: ${s.lastReviewedAt}]`
    ),
    ``,
    `3. Upload-Free Evidence Checklist (${evaluation.checklist.heldCount}/${evaluation.checklist.totalApplicable} held — ${evaluation.checklist.readinessPercent}%)`,
    ...evaluation.checklist.items.map(
      (i) =>
        `- [${i.status.toUpperCase()}] (${i.itemType}) ${i.label}${i.referenceSuffix ? ` — Ref Suffix: ${redactCemeterySensitiveText(i.referenceSuffix, 32)}` : ''}${i.noteDate ? ` (${i.noteDate})` : ''}`
    ),
    ``,
    `4. Authority Handoffs & Response Milestones (${timeline.totalMilestones} logged | Handoffs: ${timeline.handoffCount})`,
    ...(timeline.milestones.length
      ? timeline.milestones.map(
          (m) =>
            `- ${m.date} | ${m.stageId} (${m.status}): ${redactCemeterySensitiveText(m.fromAuthority, 80)} -> ${redactCemeterySensitiveText(m.toAuthority, 80)}${m.referenceSuffix ? ` [${redactCemeterySensitiveText(m.referenceSuffix, 28)}]` : ''} — ${redactCemeterySensitiveText(m.summary, 180)}`
        )
      : ['- No response milestones logged yet.']),
    ``,
    `5. Boundary & Privacy Guarantees`,
    `- ${NON_OWNERSHIP_DISCLAIMER}`,
    `- ${FAMILY_PRIVACY_NOTICE}`,
  ];

  return lines.join('\n');
}

export function exportCemeteryEvidenceBundle(evaluation, rawInput = {}) {
  const markdown = buildStructuredCemeterySummary(evaluation, rawInput);
  const jsonIndex = JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      generatedAt: new Date().toISOString().slice(0, 10),
      requiresFileUploads: false,
      claimsOwnership: false,
      validatesPlotTitle: false,
      nonOwnershipDisclaimer: NON_OWNERSHIP_DISCLAIMER,
      trackId: evaluation.trackId,
      trackLabel: evaluation.track.label,
      jurisdiction: evaluation.authorityResolution.jurisdiction,
      officialConfirmationRequired: evaluation.officialConfirmationRequired,
      primaryManagingAuthority: evaluation.authorityResolution.primaryManagingAuthority?.name || null,
      landRecordCustodian: evaluation.authorityResolution.landRecordCustodian?.name || null,
      checklistSummary: {
        heldCount: evaluation.checklist.heldCount,
        totalApplicable: evaluation.checklist.totalApplicable,
        readinessPercent: evaluation.checklist.readinessPercent,
        items: evaluation.checklist.items.map((item) => ({
          id: item.id,
          itemType: item.itemType,
          label: item.label,
          status: item.status,
          referenceSuffix: redactCemeterySensitiveText(item.referenceSuffix, 32),
          noteDate: item.noteDate,
        })),
      },
      handoffTimeline: {
        totalMilestones: evaluation.handoffTimeline.totalMilestones,
        handoffCount: evaluation.handoffTimeline.handoffCount,
        currentCustodian: evaluation.handoffTimeline.currentCustodian,
        milestones: evaluation.handoffTimeline.milestones.map((m) => ({
          stageId: m.stageId,
          status: m.status,
          date: m.date,
          fromAuthority: redactCemeterySensitiveText(m.fromAuthority, 80),
          toAuthority: redactCemeterySensitiveText(m.toAuthority, 80),
          referenceSuffix: redactCemeterySensitiveText(m.referenceSuffix, 32),
          summary: redactCemeterySensitiveText(m.summary, 200),
        })),
      },
      sources: evaluation.track.steps.map((s) => ({
        step: s.step,
        sourceName: s.sourceName,
        sourceUrl: s.sourceUrl,
        lastReviewedAt: s.lastReviewedAt,
        reviewDueDate: s.reviewDueDate,
      })),
    },
    null,
    2
  );

  return { markdown, jsonIndex };
}

export function prepareCemeterySummarySharePayload({
  summaryText = '',
  reviewedConfirmed = false,
} = {}) {
  if (!reviewedConfirmed) {
    return {
      ok: false,
      code: 'review_confirmation_required',
      error: 'Confirm that you reviewed the summary for deceased/family privacy and non-title boundaries before copying or printing.',
    };
  }
  const piiCheck = detectCemeteryPII(summaryText);
  if (piiCheck.hasSensitiveData) {
    return {
      ok: false,
      code: 'personal_data_rejected',
      error: `Remove personal, family, or deceased-person identifiers (${piiCheck.matches.map((m) => m.label).join(', ')}) before copying or printing.`,
      matches: piiCheck.matches,
    };
  }
  const safeText = sanitizePlainText(summaryText, { max: 8000, multiline: true });
  const finalText = safeText.includes('does not claim land or plot ownership')
    ? safeText
    : `${safeText}\n\n${NON_OWNERSHIP_DISCLAIMER}`;
  return {
    ok: true,
    text: finalText,
  };
}

/**
 * Source Governance Engine with RBAC enforcement and hash-chained audit trail.
 */
export function createCemeteryGovernanceEngine({
  initialSources = OFFICIAL_CEMETERY_SOURCES,
  initialRules = PUBLISHED_CEMETERY_RULES,
  initialSubmissions = [],
  initialAudit = [],
  enforceClientPermission = false,
} = {}) {
  const sourcesMap = new Map((initialSources || []).map((s) => [s.id, structuredClone(s)]));
  const rulesMap = new Map((initialRules || []).map((r) => [r.id, structuredClone(r)]));
  const submissionsMap = new Map((initialSubmissions || []).map((s) => [s.id, structuredClone(s)]));
  const auditTrail = Array.isArray(initialAudit) ? structuredClone(initialAudit) : [];
  const fingerprints = new Set(
    Array.from(rulesMap.values()).map((r) => computeRecordFingerprint(r))
  );

  const appendAudit = ({ actorId, actorRole, action, targetKind, targetId, fromStatus, toStatus, reason, at }) => {
    const prevHash = auditTrail.length ? auditTrail[auditTrail.length - 1].entryHash : 'GENESIS';
    const entryBase = {
      id: computeStableId('aud', { seq: auditTrail.length + 1, targetId, action, at }),
      seq: auditTrail.length + 1,
      at: at || new Date().toISOString(),
      actorRef: sanitizePlainText(String(actorId || 'system'), { max: 64, multiline: false }),
      actorRole: sanitizePlainText(String(actorRole || 'unknown'), { max: 32, multiline: false }),
      action,
      targetKind,
      targetId,
      fromStatus,
      toStatus,
      reason: redactCemeterySensitiveText(reason || '', 240),
      prevHash,
    };
    const entryHash = sha256SyncHex(JSON.stringify(entryBase));
    const entry = { ...entryBase, entryHash };
    auditTrail.push(entry);
    return entry;
  };

  const assertAdmin = (actor, permissionName) => {
    if (enforceClientPermission) {
      requirePermission(permissionName, actor);
    }
    const role = String(actor?.role || '').toLowerCase();
    if (!ALLOWED_MODERATION_ROLES.has(role)) {
      return { ok: false, status: 403, code: 'forbidden', error: 'Moderator or admin role required.' };
    }
    return { ok: true, role };
  };

  return {
    listSources: () => Array.from(sourcesMap.values()).map((s) => structuredClone(s)),
    listRules: () => Array.from(rulesMap.values()).map((r) => structuredClone(r)),
    listSubmissions: () => Array.from(submissionsMap.values()).map((s) => structuredClone(s)),

    submitPublicRuleProposal(payload = {}, { now = new Date().toISOString() } = {}) {
      if (hasForbiddenTitleClaimFields(payload)) {
        return {
          ok: false,
          status: 400,
          code: 'title_claim_rejected',
          error: 'Public cemetery rules cannot claim plot ownership or validate title.',
        };
      }
      const pii = detectCemeteryPII(payload);
      if (pii.hasSensitiveData) {
        return {
          ok: false,
          status: 400,
          code: 'personal_data_rejected',
          error: 'Personal, family, or deceased-person data is prohibited in public submissions.',
          matches: pii.matches,
        };
      }

      const title = sanitizePlainText(payload.title || '', { max: 200, multiline: false });
      const jurisdiction = sanitizePlainText(payload.jurisdiction || '', { max: 80, multiline: false });
      const summary = sanitizePlainText(payload.summary || '', { max: 400, multiline: true });
      const authorityName = sanitizePlainText(payload.authorityName || '', { max: 160, multiline: false });
      if (!title || !jurisdiction || !summary) {
        return { ok: false, status: 400, code: 'missing_required_fields', error: 'title, jurisdiction, and summary are required.' };
      }

      const urlCheck = isOfficialSafeUrl(payload.sourceUrl || '');
      if (!urlCheck.ok) {
        return { ok: false, status: 400, code: 'invalid_source_url', error: 'Provide a valid HTTPS source URL.' };
      }

      const candidate = {
        id: computeStableId('rule-sub', { title, jurisdiction, sourceUrl: urlCheck.url }),
        title,
        jurisdiction,
        district: sanitizePlainText(payload.district || 'Locality Unconfirmed', { max: 80, multiline: false }),
        authorityId: 'auth-district-revenue-land',
        authorityName: authorityName || 'Pending Official Authority Confirmation',
        authorityLevel: VALID_AUTHORITY_LEVELS.has(payload.authorityLevel) ? payload.authorityLevel : 'municipal',
        cemeteryKind: sanitizePlainText(payload.cemeteryKind || 'unknown_or_mixed', { max: 50, multiline: false }),
        trackId: VALID_TRACK_IDS.has(payload.trackId) ? payload.trackId : 'plot_record_enquiry',
        sourceId: '',
        sourceUrl: urlCheck.url,
        lastReviewedAt: String(now).slice(0, 10),
        reviewDueDate: null,
        bindingNature: BINDING_NATURE.UNVERIFIED_SUBMISSION,
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        hasConflict: false,
        missingFields: urlCheck.isOfficialDomain ? [] : ['officialGovernmentDomainConfirmation'],
        officialConfirmationRequired: true,
        summary,
        recordScope: 'Citizen-submitted local rule awaiting human verification',
        confirmationNote: 'Pending verification against official local circular.',
        claimsOwnership: false,
        validatesPlotTitle: false,
      };

      const fp = computeRecordFingerprint(candidate);
      if (fingerprints.has(fp)) {
        return { ok: false, status: 409, code: 'duplicate_record', error: 'A rule with matching jurisdiction and source URL already exists.' };
      }

      fingerprints.add(fp);
      rulesMap.set(candidate.id, candidate);
      return { ok: true, status: 201, record: structuredClone(candidate) };
    },

    submitSourceFlag(payload = {}, { now = new Date().toISOString() } = {}) {
      if (hasForbiddenTitleClaimFields(payload)) {
        return { ok: false, status: 400, code: 'title_claim_rejected', error: 'Title claims are not allowed.' };
      }
      const pii = detectCemeteryPII(payload);
      if (pii.hasSensitiveData) {
        return { ok: false, status: 400, code: 'personal_data_rejected', error: 'Personal, family, or deceased-person data is prohibited.' };
      }
      const sourceId = sanitizePlainText(payload.sourceId || '', { max: 80, multiline: false });
      const reportedIssue = sanitizePlainText(payload.reportedIssue || '', { max: 400, multiline: true });
      if (!sourceId || !reportedIssue || reportedIssue.length < 8) {
        return { ok: false, status: 400, code: 'missing_required_fields', error: 'sourceId and a detailed reportedIssue (>= 8 chars) are required.' };
      }

      const id = computeStableId('sub', { sourceId, reportedIssue });
      if (submissionsMap.has(id)) {
        return { ok: false, status: 409, code: 'duplicate_submission', error: 'Duplicate flag already queued.' };
      }
      const sub = {
        id,
        sourceId,
        reportedIssue,
        suggestedUrl: isOfficialSafeUrl(payload.suggestedUrl || '').url || '',
        reviewStatus: SOURCE_REVIEW_STATES.AWAITING_VERIFICATION,
        createdAt: now,
      };
      submissionsMap.set(id, sub);
      return { ok: true, status: 201, submission: structuredClone(sub) };
    },

    moderateItem(actor, { targetKind = 'source', targetId, decision, reason = '', at } = {}) {
      const auth = assertAdmin(actor, 'cemeteryNavigator.review');
      if (!auth.ok) return auth;

      if (!VALID_REVIEW_STATES.has(decision)) {
        return { ok: false, status: 400, code: 'invalid_decision', error: 'Invalid moderation decision.' };
      }
      const cleanReason = sanitizePlainText(reason, { max: 240, multiline: false });
      if (cleanReason.length < 5) {
        return { ok: false, status: 400, code: 'reason_required', error: 'Provide a neutral moderation reason (>= 5 characters).' };
      }
      if (hasForbiddenCemeteryPII(cleanReason)) {
        return { ok: false, status: 400, code: 'personal_data_rejected', error: 'Moderation reason cannot contain personal data.' };
      }

      const storeMap =
        targetKind === 'rule'
          ? rulesMap
          : targetKind === 'submission'
            ? submissionsMap
            : sourcesMap;

      const item = storeMap.get(targetId);
      if (!item) {
        return { ok: false, status: 404, code: 'not_found', error: 'Target item not found.' };
      }

      if (
        decision === SOURCE_REVIEW_STATES.APPROVED &&
        (item.hasConflict || (Array.isArray(item.missingFields) && item.missingFields.length > 0))
      ) {
        return {
          ok: false,
          status: 409,
          code: 'conflict_or_incomplete_source',
          error: 'Cannot approve an item with unresolved conflicts or missing required fields.',
        };
      }

      const fromStatus = item.reviewStatus;
      item.reviewStatus = decision;
      if (decision === SOURCE_REVIEW_STATES.APPROVED) {
        item.lastReviewedAt = String(at || DEFAULT_REFERENCE_DATE).slice(0, 10);
      }
      storeMap.set(targetId, item);

      const auditEntry = appendAudit({
        actorId: actor?.id || actor?.actorId || 'admin',
        actorRole: auth.role,
        action: `moderate_${targetKind}`,
        targetKind,
        targetId,
        fromStatus,
        toStatus: decision,
        reason: cleanReason,
        at,
      });

      return { ok: true, status: 200, item: structuredClone(item), auditEntry };
    },

    getAuditLog(actor) {
      const auth = assertAdmin(actor, 'cemeteryNavigator.audit');
      if (!auth.ok) return auth;
      return { ok: true, status: 200, entries: structuredClone(auditTrail) };
    },
  };
}

/**
 * Migrates browser-local state from v0 -> v1 and supports lossless rollback to v0.
 */
export function createDefaultWorkspaceState(actorId = null) {
  return {
    schemaVersion: SCHEMA_VERSION,
    actorId: actorId || null,
    consentGranted: false,
    jurisdiction: 'Delhi',
    settlementArea: 'municipal_corporation',
    cemeteryKind: 'municipal_public_cemetery',
    trackId: 'plot_record_enquiry',
    cemeteryZoneLabel: '',
    checklistStates: {},
    handoffMilestones: [],
    summaryDraft: '',
    updatedAt: '',
  };
}

export function migrateCemeteryNavigatorState(raw) {
  const base = createDefaultWorkspaceState(raw?.actorId || null);
  if (!raw || typeof raw !== 'object') return base;

  const trackId = VALID_TRACK_IDS.has(raw.trackId) ? raw.trackId : base.trackId;
  const checklistStates = {};
  if (raw.checklistStates && typeof raw.checklistStates === 'object') {
    for (const [k, v] of Object.entries(raw.checklistStates)) {
      if (v && typeof v === 'object') {
        checklistStates[k] = {
          status: VALID_CHECKLIST_STATES.has(v.status) ? v.status : 'not_checked',
          referenceSuffix: sanitizePlainText(v.referenceSuffix || '', { max: 32, multiline: false }),
          noteDate: parseIsoDateUtc(v.noteDate) ? v.noteDate.trim() : '',
          summaryNote: sanitizePlainText(v.summaryNote || '', { max: 240, multiline: false }),
        };
      }
    }
  }

  return {
    ...base,
    schemaVersion: SCHEMA_VERSION,
    actorId: raw.actorId || null,
    consentGranted: Boolean(raw.consentGranted),
    jurisdiction: sanitizePlainText(raw.jurisdiction || base.jurisdiction, { max: 80, multiline: false }),
    settlementArea: sanitizePlainText(raw.settlementArea || base.settlementArea, { max: 50, multiline: false }),
    cemeteryKind: sanitizePlainText(raw.cemeteryKind || base.cemeteryKind, { max: 50, multiline: false }),
    trackId,
    cemeteryZoneLabel: sanitizePlainText(raw.cemeteryZoneLabel || '', { max: 120, multiline: false }),
    checklistStates,
    handoffMilestones: summarizeHandoffTimeline(raw.handoffMilestones || []).milestones,
    summaryDraft: sanitizePlainText(raw.summaryDraft || '', { max: 8000, multiline: true }),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function rollbackCemeteryNavigatorState(v1State) {
  const safe = migrateCemeteryNavigatorState(v1State);
  return {
    schemaVersion: 'chs-cemetery-navigator/v0',
    actorId: safe.actorId,
    consentGranted: safe.consentGranted,
    jurisdiction: safe.jurisdiction,
    settlementArea: safe.settlementArea,
    cemeteryKind: safe.cemeteryKind,
    trackId: safe.trackId,
    cemeteryZoneLabel: safe.cemeteryZoneLabel,
    checklistStates: safe.checklistStates,
    handoffMilestones: safe.handoffMilestones,
    summaryDraft: safe.summaryDraft,
    updatedAt: safe.updatedAt,
  };
}
