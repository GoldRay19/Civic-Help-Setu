/**
 * @file privacy.js
 * @description Official-URL allowlisting, operational-responder & firefighting-tactic
 * guardrails, PII redaction, and safe offline export helpers for Issue #8091.
 *
 * Reuses Civic Help Setu shared helpers:
 * - src/utils/dataMinimization.js (minimizeForExternal, stripUrlForSharing)
 * - src/utils/safeContent.js (safeHttpUrl, safeTelHref, sanitizePlainText)
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import { SAFETY_BLOCK_CATEGORIES } from './schema.js';

/**
 * Verified official Indian government, fire service, disaster-management,
 * and public health facility directory hosts only.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // National emergency, disaster management & alert portals
  '112.gov.in',
  'www.112.gov.in',
  'ndma.gov.in',
  'www.ndma.gov.in',
  'sachet.ndma.gov.in',
  'ndmindia.mha.gov.in',
  'mha.gov.in',
  'www.mha.gov.in',
  'nidm.gov.in',
  'www.nidm.gov.in',
  'india.gov.in',
  'www.india.gov.in',
  // Public hospital directories & health portals
  'mohfw.gov.in',
  'www.mohfw.gov.in',
  'nhp.gov.in',
  'www.nhp.gov.in',
  'abdm.gov.in',
  'www.abdm.gov.in',
  'ors.gov.in',
  'www.ors.gov.in',
  'pmjay.gov.in',
  'www.pmjay.gov.in',
  // State / UT Fire & Emergency Services portals
  'dfs.delhi.gov.in',
  'mahafireservice.gov.in',
  'www.mahafireservice.gov.in',
  'tnfrs.tn.gov.in',
  'www.tnfrs.tn.gov.in',
  'www.karnataka.gov.in',
  'karnataka.gov.in',
  'fire.kerala.gov.in',
  'wbfes.gov.in',
  'www.wbfes.gov.in',
  'www.upfireservice.gov.in',
  'upfireservice.gov.in',
  'gujfiresafetycop.in',
  'www.gujfiresafetycop.in',
  'fire.telangana.gov.in',
  'odishafire.odisha.gov.in',
  'fire.ap.gov.in',
  'fescassam.gov.in',
  'home.bihar.gov.in',
  'firenoc.lgpunjab.gov.in',
  'ulbharyana.gov.in',
  'mpenagarpalika.gov.in',
  // State / UT Disaster Management Authorities (SDMA / Relief)
  'ddma.delhi.gov.in',
  'msdma.maharashtra.gov.in',
  'tnsmart.tn.gov.in',
  'ksndmc.org',
  'www.ksndmc.org',
  'sdma.kerala.gov.in',
  'wbdmd.gov.in',
  'rahat.up.nic.in',
  'gsdma.org',
  'www.gsdma.org',
  'osdma.org',
  'www.osdma.org',
  'apsdma.ap.gov.in',
  'asdma.assam.gov.in',
  'bsdma.bihar.gov.in',
  'revenue.punjab.gov.in',
  'dmrelief.rajasthan.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const OPERATIONAL_RESPONDER_PATTERNS = Object.freeze([
  {
    id: 'radio_frequency',
    label: 'Radio frequency or tactical channel',
    regex: /\b(?:vhf|uhf|mhz|khz|simplex|trunk(?:ed)?\s*channel|radio\s*(?:freq(?:uency)?|channel))\b/i,
  },
  {
    id: 'callsign_deployment',
    label: 'Responder callsign or internal deployment roster',
    regex: /\b(?:call\s*sign|tactical\s*unit|shift\s*roster|duty\s*roster|crew\s*strength|responder\s*name|officer\s*shift|turnout\s*schedule|manpower\s*count)\b/i,
  },
  {
    id: 'apparatus_staging',
    label: 'Internal apparatus count, staging route, or hydrant pressure',
    regex: /\b(?:engine\s*count|tender\s*deployment|staging\s*coordinates|hydrant\s*pressure|pump\s*output|internal\s*attack|breach\s*point|command\s*post\s*gps)\b/i,
  },
  {
    id: 'access_credentials',
    label: 'Building access code, keybox PIN, or gate override',
    regex: /\b(?:key\s*box\s*(?:code|pin)|gate\s*code|access\s*code|override\s*code|door\s*pin|control\s*room\s*password)\b/i,
  },
  {
    id: 'coordinates',
    label: 'Exact GPS coordinates',
    regex: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/,
  },
]);

const FIREFIGHTING_OR_ENTRY_PATTERNS = Object.freeze([
  {
    id: 'firefighting_tactic',
    category: SAFETY_BLOCK_CATEGORIES.FIREFIGHTING_TACTIC,
    label: 'Firefighting tactic or suppression advice',
    regex: /\b(?:pour\s+water\s+on|spray\s+water\s+on|attack\s+the\s+fire|fight\s+the\s+fire\s+yourself|douse\s+the\s+flames|smother\s+with\s+blanket|aim\s+the\s+hose|break\s+down\s+the\s+door\s+to\s+fight|ventilate\s+the\s+blaze|open\s+windows\s+to\s+clear\s+flames)\b/i,
  },
  {
    id: 'entry_encouragement',
    category: SAFETY_BLOCK_CATEGORIES.BUILDING_ENTRY_ENCOURAGEMENT,
    label: 'Encourages entering or re-entering an affected building',
    regex: /\b(?:re-?enter\s+(?:the\s+)?(?:building|home|office|flat|structure)|go\s+back\s+inside|run\s+back\s+in|enter\s+(?:the\s+)?burning|take\s+the\s+(?:lift|elevator)|use\s+the\s+(?:lift|elevator)\s+during|rescue\s+(?:someone\s+)?inside\s+(?:yourself|alone))\b/i,
  },
]);

const EXTRA_PII_PATTERNS = Object.freeze([
  {
    id: 'otp_pin_secret',
    label: 'OTP, PIN, or secret credential',
    regex: /\b(?:otp|mpin|cvv|passcode|password|bearer|token)\s*[:=-]?\s*[a-zA-Z0-9._~+@#*-]{3,32}\b/gi,
  },
  {
    id: 'upi_id',
    label: 'UPI handle',
    regex: /\b[a-zA-Z0-9._-]{2,64}@(?:upi|ybl|oksbi|okaxis|okicici|okhdfcbank|paytm|ibl|axl)\b/gi,
  },
  {
    id: 'labeled_name_or_flat',
    label: 'Labeled personal name or unit address',
    regex: /\b(?:victim\s*name|caller\s*name|patient\s*name|injured\s*person|flat\s*(?:no|number)|house\s*(?:no|number)|aadhaar|abha)\s*[:#-]\s*[^\n,;]{2,48}/gi,
  },
]);

/**
 * Validates that a URL is credential-free HTTPS on the verified official host allowlist.
 *
 * @param {unknown} rawUrl
 * @returns {{ valid: boolean, normalizedUrl: string, shareUrl: string, host: string, reason: string }}
 */
export function validateOfficialUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') {
    return {
      valid: false,
      normalizedUrl: '',
      shareUrl: '',
      host: '',
      reason: 'Missing official source URL.',
    };
  }
  const safe = safeHttpUrl(rawUrl);
  if (!safe) {
    return {
      valid: false,
      normalizedUrl: '',
      shareUrl: '',
      host: '',
      reason: 'URL is malformed, uses an unsafe scheme, or contains embedded credentials.',
    };
  }
  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      shareUrl: '',
      host: '',
      reason: 'URL could not be parsed.',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      shareUrl: '',
      host: parsed.hostname.toLowerCase(),
      reason: 'Official source URL must use HTTPS.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOST_SET.has(host)) {
    return {
      valid: false,
      normalizedUrl: '',
      shareUrl: '',
      host,
      reason: `Host "${host}" is not in the verified official source allowlist.`,
    };
  }
  return {
    valid: true,
    normalizedUrl: safe,
    shareUrl: stripUrlForSharing(safe),
    host,
    reason: '',
  };
}

/**
 * Validates a telephone link via shared safeTelHref helper.
 *
 * @param {unknown} rawPhone
 * @returns {string}
 */
export function safeContactTelHref(rawPhone) {
  return safeTelHref(rawPhone);
}

/**
 * Detects operational responder metadata that must never be published.
 *
 * @param {unknown} text
 * @returns {string[]} Matched labels
 */
export function detectOperationalResponderInfo(text) {
  const input = String(text ?? '');
  if (!input.trim()) return [];
  const findings = [];
  for (const pattern of OPERATIONAL_RESPONDER_PATTERNS) {
    if (pattern.regex.test(input)) findings.push(pattern.label);
  }
  return findings;
}

/**
 * Detects unsafe firefighting tactics or instructions encouraging entry/re-entry
 * or elevator use during a fire. Negated safety warnings ("Do NOT re-enter",
 * "Never use the lift") are allowed.
 *
 * @param {unknown} text
 * @returns {{ category: string, label: string }[]}
 */
export function detectFirefightingOrEntryHazard(text) {
  const input = String(text ?? '');
  if (!input.trim()) return [];

  // Strip explicitly negated safety sentences/clauses so official warnings pass cleanly.
  const withoutNegations = input
    .replace(/\b(?:do\s+not|don't|never|avoid|must\s+not)\s+(?:ever\s+)?[^.!?\n;]{0,60}/gi, ' ')
    .trim();

  const findings = [];
  for (const pattern of FIREFIGHTING_OR_ENTRY_PATTERNS) {
    if (pattern.regex.test(withoutNegations)) {
      findings.push({ category: pattern.category, label: pattern.label });
    }
  }
  return findings;
}

/**
 * Detects personal data or credentials using shared dataMinimization + domain checks.
 *
 * @param {unknown} text
 * @returns {{ hasPersonalData: boolean, redactedText: string, reasons: string[] }}
 */
export function inspectAndRedactPersonalData(text) {
  const raw = sanitizePlainText(text, { max: 4000, multiline: true });
  if (!raw) {
    return { hasPersonalData: false, redactedText: '', reasons: [] };
  }
  const reasons = [];
  let redacted = minimizeForExternal(raw);
  if (redacted !== raw) {
    reasons.push('Personal identifier, phone, email, location, or secret pattern detected');
  }
  for (const pattern of EXTRA_PII_PATTERNS) {
    if (pattern.regex.test(redacted)) {
      reasons.push(pattern.label);
      pattern.regex.lastIndex = 0;
      redacted = redacted.replace(pattern.regex, '[REDACTED]');
    } else {
      pattern.regex.lastIndex = 0;
    }
  }
  return {
    hasPersonalData: reasons.length > 0,
    redactedText: redacted,
    reasons,
  };
}

/**
 * Sanitizes text for safe plain-text React rendering and offline export.
 *
 * @param {unknown} text
 * @param {number} max
 * @returns {string}
 */
export function sanitizePublicText(text, max = 1200) {
  const cleaned = sanitizePlainText(text, { max, multiline: false });
  return minimizeForExternal(cleaned);
}

/**
 * Neutralizes spreadsheet formula prefixes (CWE-1236) if text is exported in tabular form.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function neutralizeFormulaPrefix(value) {
  const str = String(value ?? '');
  if (/^\s*[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Strictly validates an advisory candidate before it may be shown to the public.
 * Blocks unverified incident details, unallowed URLs, missing jurisdiction/timestamps,
 * operational responder info, firefighting tactics, entry encouragement, and PII.
 *
 * @param {object} advisory
 * @returns {{ allowed: boolean, blocks: { category: string, message: string }[], sanitized: object|null }}
 */
export function validatePublicAdvisoryRecord(advisory) {
  const blocks = [];
  if (!advisory || typeof advisory !== 'object') {
    return {
      allowed: false,
      blocks: [
        {
          category: SAFETY_BLOCK_CATEGORIES.UNVERIFIED_INCIDENT_DETAIL,
          message: 'Advisory record is missing or malformed.',
        },
      ],
      sanitized: null,
    };
  }

  if (advisory.isVerifiedOfficial !== true || advisory.verificationStatus === 'unverified') {
    blocks.push({
      category: SAFETY_BLOCK_CATEGORIES.UNVERIFIED_INCIDENT_DETAIL,
      message: 'Unverified incident details or crowdsourced rumors cannot be published.',
    });
  }

  const urlCheck = validateOfficialUrl(advisory.sourceUrl);
  if (!urlCheck.valid) {
    blocks.push({
      category: SAFETY_BLOCK_CATEGORIES.UNALLOWED_SOURCE_URL,
      message: urlCheck.reason,
    });
  }

  const jurisdiction = sanitizePlainText(advisory.jurisdiction, { max: 140, multiline: false });
  const authority = sanitizePlainText(advisory.issuingAuthority, { max: 160, multiline: false });
  const title = sanitizePlainText(advisory.title, { max: 200, multiline: false });
  const summary = sanitizePlainText(advisory.summary, { max: 1200, multiline: true });

  if (!jurisdiction || !authority || !title || !advisory.issuedAt) {
    blocks.push({
      category: SAFETY_BLOCK_CATEGORIES.MISSING_PROVENANCE,
      message: 'Official advisories must include title, issuing authority, jurisdiction, and issued timestamp.',
    });
  }

  const combinedText = [title, summary, advisory.evacuationNote || '', advisory.areaLabel || ''].join(' \n ');

  const opsFindings = detectOperationalResponderInfo(combinedText);
  if (opsFindings.length > 0) {
    blocks.push({
      category: SAFETY_BLOCK_CATEGORIES.OPERATIONAL_RESPONDER_INFO,
      message: `Blocked operational responder details: ${opsFindings.join('; ')}.`,
    });
  }

  const hazardFindings = detectFirefightingOrEntryHazard(combinedText);
  for (const finding of hazardFindings) {
    blocks.push({
      category: finding.category,
      message: `Blocked unsafe guidance: ${finding.label}.`,
    });
  }

  const piiCheck = inspectAndRedactPersonalData(combinedText);
  if (piiCheck.hasPersonalData) {
    blocks.push({
      category: SAFETY_BLOCK_CATEGORIES.PERSONAL_DATA,
      message: `Blocked personal data or credentials: ${piiCheck.reasons.join('; ')}.`,
    });
  }

  if (blocks.length > 0) {
    return { allowed: false, blocks, sanitized: null };
  }

  return {
    allowed: true,
    blocks: [],
    sanitized: {
      id: sanitizePlainText(advisory.id || '', { max: 100, multiline: false }),
      noticeId: sanitizePlainText(advisory.noticeId || advisory.id || '', { max: 100, multiline: false }),
      title,
      summary: sanitizePlainText(advisory.summary, { max: 1200, multiline: true }),
      evacuationNote: sanitizePlainText(advisory.evacuationNote || '', { max: 500, multiline: false }),
      areaLabel: sanitizePlainText(advisory.areaLabel || '', { max: 160, multiline: false }),
      jurisdiction,
      stateCode: sanitizePlainText(advisory.stateCode || 'OTHER', { max: 10, multiline: false }).toUpperCase(),
      districtId: sanitizePlainText(advisory.districtId || '', { max: 80, multiline: false }),
      issuingAuthority: authority,
      sourceUrl: urlCheck.normalizedUrl,
      sourceHost: urlCheck.host,
      issuedAt: sanitizePlainText(advisory.issuedAt, { max: 40, multiline: false }),
      updatedAt: sanitizePlainText(advisory.updatedAt || advisory.issuedAt, { max: 40, multiline: false }),
      expiresAt: advisory.expiresAt ? sanitizePlainText(advisory.expiresAt, { max: 40, multiline: false }) : null,
      lastVerifiedDate: advisory.lastVerifiedDate
        ? sanitizePlainText(advisory.lastVerifiedDate, { max: 20, multiline: false })
        : '',
      verificationStatus: advisory.verificationStatus || 'verified',
      isVerifiedOfficial: true,
      isIllustrativeSample: Boolean(advisory.isIllustrativeSample),
      isPublicView: true,
      scope: 'official_advisory',
    },
  };
}
