/**
 * @file privacy.js
 * @description Data-minimization, PII auto-redaction, reference masking, and
 * official HTTPS URL allowlist checks for Issue #6927.
 *
 * Civic Help Setu never uploads photos, structural reports, or personal details
 * to any server. These helpers prevent accidental retention of sensitive
 * resident, tenant, whistle-blower, or address identifiers in browser storage,
 * exports, and local correction report drafts.
 */

import { ALLOWED_OFFICIAL_HOSTS, TRACKER_STATUSES, isValidIsoDate } from './schema.js';

const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_REGEX = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const PASSPORT_REGEX = /\b(?:passport\s*(?:no\.?|number|#|:)?\s*)?[A-Z][1-9]\d{6}\b/gi;
const VOTER_ID_REGEX = /\b[A-Z]{3}\d{7}\b/gi;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const PIN_CODE_REGEX = /\b(?:pin(?:\s*code)?[\s:#-]*)?[1-9]\d{5}\b/gi;
const GPS_COORD_REGEX = /\b-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g;
const UNIT_ADDRESS_REGEX =
  /\b(?:flat|apt|apartment|house|door|room|plot|shop|villa)\s*(?:no\.?|number|#|:)?\s*[A-Za-z0-9/-]{1,12}\b/gi;
const NAMED_PERSON_REGEX =
  /\b(owner|tenant|occupant|complainant|resident|landlord|builder|contractor|engineer|witness|neighbour|neighbor|watchman|secretary|name)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}/gi;
const URL_CREDENTIAL_REGEX = /(https?:\/\/)([^/\s:@]+:[^/\s@]+@)/gi;

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS.map((h) => h.toLowerCase()));
const VALID_STATUS_SET = new Set(TRACKER_STATUSES.map((s) => s.id));

/**
 * Validates that a link is a credential-free HTTPS URL pointing strictly to an
 * allowlisted official government/statutory host (or its exact subdomain).
 *
 * @param {string} rawUrl
 * @param {string[]} [customAllowlist]
 * @returns {string|null}
 */
export function safeHttpsUrl(rawUrl, customAllowlist = null) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;

  const hostname = parsed.hostname.toLowerCase();
  const allowSet = Array.isArray(customAllowlist)
    ? new Set(customAllowlist.map((h) => String(h).toLowerCase()))
    : ALLOWED_HOST_SET;

  const isAllowed =
    allowSet.has(hostname) ||
    Array.from(allowSet).some((allowed) => hostname.endsWith(`.${allowed}`));

  if (!isAllowed) return null;
  return parsed.toString();
}

/**
 * Strips control characters, trims length, and redacts sensitive identifiers
 * (Aadhaar, PAN, EPIC, passport, email, phone, GPS coordinates, PIN codes,
 * flat/door numbers, named person labels, and URL credentials).
 *
 * @param {string} input
 * @param {number} [maxLength]
 * @returns {{ text: string, redactedKinds: string[] }}
 */
export function redactSensitiveText(input, maxLength = 400) {
  if (typeof input !== 'string') {
    return { text: '', redactedKinds: [] };
  }

  let output = Array.from(input)
    .map((ch) => (ch === '\r' || ch === '\n' || ch === '\t' ? ' ' : ch))
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .trim();

  const redactedKinds = [];

  const applyRule = (regex, replacement, kind) => {
    regex.lastIndex = 0;
    if (regex.test(output)) {
      regex.lastIndex = 0;
      output = output.replace(regex, replacement);
      redactedKinds.push(kind);
    }
  };

  applyRule(URL_CREDENTIAL_REGEX, '$1[REDACTED-CREDENTIALS]@', 'url_credentials');
  applyRule(EMAIL_REGEX, '[REDACTED-EMAIL]', 'email');
  applyRule(AADHAAR_REGEX, '[REDACTED-AADHAAR]', 'aadhaar');
  applyRule(PAN_REGEX, '[REDACTED-PAN]', 'pan');
  applyRule(VOTER_ID_REGEX, '[REDACTED-EPIC]', 'voter_id');
  applyRule(PASSPORT_REGEX, '[REDACTED-PASSPORT]', 'passport');
  applyRule(PHONE_REGEX, '[REDACTED-PHONE]', 'phone');
  applyRule(GPS_COORD_REGEX, '[REDACTED-COORDS]', 'gps_coords');
  applyRule(PIN_CODE_REGEX, '[REDACTED-PIN]', 'pin_code');
  applyRule(UNIT_ADDRESS_REGEX, '[REDACTED-UNIT]', 'unit_address');
  applyRule(NAMED_PERSON_REGEX, '$1: [REDACTED-NAME]', 'personal_name');

  if (output.length > maxLength) {
    output = output.slice(0, maxLength);
  }

  return { text: output, redactedKinds };
}

/**
 * Masks an optional municipal grievance/SRN/ward diary code so only the last
 * 4 characters remain stored locally.
 *
 * @param {string} rawCode
 * @returns {string}
 */
export function maskReferenceId(rawCode) {
  if (typeof rawCode !== 'string') return '';
  const trimmed = rawCode.trim();
  if (/^\*+[A-Za-z0-9/-]{1,4}$/.test(trimmed)) {
    return trimmed;
  }
  const cleaned = trimmed.replace(/[^A-Za-z0-9/-]/g, '').slice(0, 32);
  if (!cleaned) return '';
  if (cleaned.length <= 4) return `****${cleaned}`;
  return `${'*'.repeat(Math.min(cleaned.length - 4, 8))}${cleaned.slice(-4)}`;
}

/**
 * Validates and sanitizes a local tracker entry before saving or rendering.
 *
 * @param {object} entry
 * @returns {{ entry: object|null, errors: string[], redactedKinds: string[] }}
 */
export function sanitizeTrackerEntry(entry) {
  const errors = [];
  if (!entry || typeof entry !== 'object') {
    return { entry: null, errors: ['Tracker entry must be an object.'], redactedKinds: [] };
  }

  const labelCheck = redactSensitiveText(String(entry.label || ''), 80);
  const noteCheck = redactSensitiveText(String(entry.note || ''), 300);
  const redactedKinds = Array.from(
    new Set([...labelCheck.redactedKinds, ...noteCheck.redactedKinds]),
  );

  if (!labelCheck.text) {
    errors.push('Enter a short non-personal label (e.g., "East wing beam crack — Ward 9").');
  }

  const statusId = VALID_STATUS_SET.has(entry.statusId)
    ? entry.statusId
    : 'safety_screening';

  const milestoneDate = entry.milestoneDate ? String(entry.milestoneDate).trim() : '';
  if (milestoneDate && !isValidIsoDate(milestoneDate)) {
    errors.push('Milestone date must be empty or a valid YYYY-MM-DD date.');
  }

  if (errors.length > 0) {
    return { entry: null, errors, redactedKinds };
  }

  const safeId =
    typeof entry.id === 'string' && /^[a-zA-Z0-9_-]{4,48}$/.test(entry.id)
      ? entry.id
      : `mbs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  return {
    entry: {
      id: safeId,
      label: labelCheck.text,
      stateCode:
        typeof entry.stateCode === 'string'
          ? entry.stateCode.replace(/[^A-Z_]/g, '').slice(0, 12) || 'OTHER'
          : 'OTHER',
      statusId,
      maskedRef: maskReferenceId(entry.maskedRef || ''),
      milestoneDate,
      note: noteCheck.text,
      updatedAt: isValidIsoDate(entry.updatedAt) ? entry.updatedAt : '',
    },
    errors: [],
    redactedKinds,
  };
}

/**
 * Sanitizes a local-only source correction report draft. Never transmits data.
 *
 * @param {object} draft
 * @returns {{ draft: object|null, errors: string[], redactedKinds: string[] }}
 */
export function sanitizeCorrectionDraft(draft) {
  const errors = [];
  if (!draft || typeof draft !== 'object') {
    return { draft: null, errors: ['Draft payload is invalid.'], redactedKinds: [] };
  }

  const sourceId = typeof draft.sourceId === 'string' ? draft.sourceId.trim().slice(0, 64) : '';
  const issueType = typeof draft.issueType === 'string' ? draft.issueType.trim().slice(0, 48) : '';
  const summaryCheck = redactSensitiveText(String(draft.summary || ''), 400);
  const rawSuggestedUrl = typeof draft.suggestedUrl === 'string' ? draft.suggestedUrl.trim() : '';

  if (!sourceId) {
    errors.push('Select the official source entry you want to flag.');
  }
  if (!issueType) {
    errors.push('Choose the issue type.');
  }
  if (!summaryCheck.text || summaryCheck.text.length < 12) {
    errors.push('Describe the discrepancy in at least 12 characters without personal details.');
  }

  let verifiedSuggestedUrl = null;
  if (rawSuggestedUrl) {
    verifiedSuggestedUrl = safeHttpsUrl(rawSuggestedUrl);
    if (!verifiedSuggestedUrl) {
      errors.push('Suggested replacement URL must be an HTTPS link on an official government domain.');
    }
  }

  if (errors.length > 0) {
    return { draft: null, errors, redactedKinds: summaryCheck.redactedKinds };
  }

  return {
    draft: {
      sourceId,
      issueType,
      summary: summaryCheck.text,
      suggestedUrl: verifiedSuggestedUrl,
      redactedKinds: summaryCheck.redactedKinds,
      isLocalDraftOnly: true,
      transmitted: false,
      officiallyConfirmed: false,
    },
    errors: [],
    redactedKinds: summaryCheck.redactedKinds,
  };
}

/**
 * Strips unexpected personal, location, or credential keys before local
 * persistence or export.
 */
export function stripForbiddenKeys(record) {
  const forbidden = new Set([
    'aadhaar',
    'pan',
    'passport',
    'epic',
    'voterid',
    'phone',
    'mobile',
    'email',
    'address',
    'flatno',
    'doorno',
    'gps',
    'latitude',
    'longitude',
    'coords',
    'ownername',
    'tenantname',
    'complainantname',
    'photos',
    'attachments',
    'password',
    'token',
  ]);
  if (!record || typeof record !== 'object') return {};
  return Object.entries(record).reduce((acc, [key, value]) => {
    if (!forbidden.has(key.toLowerCase())) {
      acc[key] = value;
    }
    return acc;
  }, {});
}
