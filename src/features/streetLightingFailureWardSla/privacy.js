/**
 * @file privacy.js
 * @description Data-minimization, PII/location auto-redaction, masked grievance
 * references, pole-label sanitization, forbidden-key stripping, and allowlist-
 * enforced HTTPS URL validation for Issue #6925.
 *
 * Civic Help Setu never collects resident names, phone numbers, emails, door
 * numbers, Aadhaar/PAN, GPS coordinates, or uploaded photos. Everything stays
 * strictly local in browser storage or in-memory session state.
 */

import {
  ALLOWED_OFFICIAL_HOSTS,
  FAILURE_SCENARIOS,
  MAP_RECORD_STATUSES,
  RECORD_DATA_KINDS,
  TRACKER_STATUSES,
  isValidIsoDate,
} from './schema.js';

const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_REGEX = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const VOTER_ID_REGEX = /\b[A-Z]{3}\d{7}\b/gi;
const PASSPORT_REGEX = /\b(?:passport\s*(?:no\.?|number|#|:)?\s*)?[A-Z][1-9]\d{6}\b/gi;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const PIN_CODE_REGEX = /\b(?:pin(?:\s*code)?[\s:#-]*)?[1-9]\d{5}\b/gi;
const GPS_COORD_REGEX = /\b-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g;
const UNIT_ADDRESS_REGEX =
  /\b(?:flat|apt|apartment|house|door|room|plot|shop|villa|h\.?no\.?)\s*(?:no\.?|number|#|:)?\s*[A-Za-z0-9/-]{1,12}\b/gi;
const NAMED_PERSON_REGEX =
  /\b(owner|tenant|occupant|complainant|resident|caller|reporter|neighbour|neighbor|witness|contractor|name|lineman)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}/gi;
const URL_CREDENTIAL_REGEX = /(https?:\/\/)([^/\s:@]+:[^/\s@]+@)/gi;

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS.map((h) => h.toLowerCase()));
const VALID_FAILURE_SET = new Set(FAILURE_SCENARIOS.map((f) => f.id));
const VALID_MAP_STATUS_SET = new Set(MAP_RECORD_STATUSES.map((s) => s.id));
const VALID_TRACKER_STATUS_SET = new Set(TRACKER_STATUSES.map((s) => s.id));

export const FORBIDDEN_KEYS = Object.freeze([
  'name',
  'fullName',
  'reporterName',
  'complainantName',
  'phone',
  'mobile',
  'email',
  'aadhaar',
  'pan',
  'passport',
  'voterId',
  'epic',
  'address',
  'homeAddress',
  'doorNumber',
  'flatNumber',
  'pinCode',
  'latitude',
  'longitude',
  'lat',
  'lng',
  'gps',
  'coordinates',
  'photo',
  'photos',
  'imageData',
  'rawTicketId',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_KEYS.map((k) => k.toLowerCase()));

/**
 * Validates that a link is a credential-free HTTPS URL strictly matching an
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
 * Normalizes whitespace/line breaks, strips control characters, and redacts
 * personal identifiers and private location details.
 *
 * @param {string} input
 * @param {number} [maxLength]
 * @returns {{ text: string, redactedKinds: string[] }}
 */
export function redactSensitiveText(input, maxLength = 320) {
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
 * Retains at most the last 4 alphanumeric characters of an official grievance
 * or docket ID so full personal ticket numbers are never stored or exported.
 *
 * @param {string} rawId
 * @returns {string}
 */
export function maskReferenceId(rawId) {
  if (typeof rawId !== 'string') return '';
  const cleaned = rawId.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!cleaned) return '';
  if (cleaned.length <= 4) return `****${cleaned}`;
  return `****${cleaned.slice(-4)}`;
}

/**
 * Sanitizes a public painted pole stencil or feeder pillar label.
 * Rejects personal identifiers via redactSensitiveText and limits characters.
 *
 * @param {string} rawLabel
 * @returns {{ value: string, redactedKinds: string[] }}
 */
export function sanitizePublicAssetLabel(rawLabel) {
  const { text, redactedKinds } = redactSensitiveText(String(rawLabel || ''), 60);
  const cleaned = text.replace(/\s{2,}/g, ' ').trim();
  return { value: cleaned, redactedKinds };
}

/**
 * Recursively strips forbidden personal/location keys from an object or array.
 *
 * @param {unknown} input
 * @returns {unknown}
 */
export function stripForbiddenKeys(input) {
  if (Array.isArray(input)) {
    return input.map((item) => stripForbiddenKeys(item));
  }
  if (!input || typeof input !== 'object') {
    return input;
  }
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      continue;
    }
    output[key] = stripForbiddenKeys(value);
  }
  return output;
}

/**
 * Sanitizes a local ward-level outage observation for failure mapping and SLA
 * monitoring. Zero personal details or GPS coordinates are accepted.
 *
 * @param {object} rawEntry
 * @returns {{ entry: object|null, redactedKinds: string[], errors: string[] }}
 */
export function sanitizeMapEntry(rawEntry) {
  const errors = [];
  if (!rawEntry || typeof rawEntry !== 'object') {
    return { entry: null, redactedKinds: [], errors: ['Entry details are missing.'] };
  }

  const wardClean = sanitizePublicAssetLabel(rawEntry.wardLabel);
  const poleClean = sanitizePublicAssetLabel(rawEntry.poleOrFeederLabel);
  const landmarkClean = redactSensitiveText(String(rawEntry.publicLandmark || ''), 120);
  const noteClean = redactSensitiveText(String(rawEntry.note || ''), 240);

  if (!wardClean.value) {
    errors.push('Enter a public ward label or zone name (e.g., Ward 14 — North Zone).');
  }
  if (!poleClean.value) {
    errors.push('Enter a painted pole stencil, feeder pillar ID, or public stretch label.');
  }

  const reportedDate =
    typeof rawEntry.reportedDate === 'string' ? rawEntry.reportedDate.trim() : '';
  if (!isValidIsoDate(reportedDate)) {
    errors.push('Enter a valid observed/reported date in YYYY-MM-DD format.');
  }

  const targetDueDate =
    typeof rawEntry.targetDueDate === 'string' ? rawEntry.targetDueDate.trim() : '';
  if (targetDueDate && !isValidIsoDate(targetDueDate)) {
    errors.push('Official target date must be a valid YYYY-MM-DD date or left blank.');
  }

  const priorClosureDate =
    typeof rawEntry.priorClosureDate === 'string' ? rawEntry.priorClosureDate.trim() : '';
  if (priorClosureDate && !isValidIsoDate(priorClosureDate)) {
    errors.push('Prior closure date must be a valid YYYY-MM-DD date or left blank.');
  }

  const poleCountRaw = Number(rawEntry.poleCount);
  const poleCount = Number.isFinite(poleCountRaw) && poleCountRaw >= 1
    ? Math.min(250, Math.round(poleCountRaw))
    : 1;

  if (errors.length > 0) {
    return {
      entry: null,
      redactedKinds: [
        ...new Set([
          ...wardClean.redactedKinds,
          ...poleClean.redactedKinds,
          ...landmarkClean.redactedKinds,
          ...noteClean.redactedKinds,
        ]),
      ],
      errors,
    };
  }

  const failureType = VALID_FAILURE_SET.has(rawEntry.failureType)
    ? rawEntry.failureType
    : 'single_pole_dark';
  const status = VALID_MAP_STATUS_SET.has(rawEntry.status)
    ? rawEntry.status
    : 'reported_open';
  const dataKind =
    rawEntry.dataKind === RECORD_DATA_KINDS.SYNTHETIC_SAMPLE
      ? RECORD_DATA_KINDS.SYNTHETIC_SAMPLE
      : RECORD_DATA_KINDS.LOCAL_OBSERVATION;
  const maskedRef = maskReferenceId(
    typeof rawEntry.maskedRef === 'string' ? rawEntry.maskedRef : '',
  );

  const redactedKinds = Array.from(
    new Set([
      ...wardClean.redactedKinds,
      ...poleClean.redactedKinds,
      ...landmarkClean.redactedKinds,
      ...noteClean.redactedKinds,
    ]),
  );

  const id =
    typeof rawEntry.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(rawEntry.id)
      ? rawEntry.id
      : `obs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    entry: {
      id,
      wardLabel: wardClean.value,
      poleOrFeederLabel: poleClean.value,
      publicLandmark: landmarkClean.text,
      failureType,
      poleCount,
      reportedDate,
      targetDueDate,
      priorClosureDate,
      status,
      maskedRef,
      note: noteClean.text,
      dataKind,
      transmitted: false,
      officiallyConfirmed: false,
    },
    redactedKinds,
    errors: [],
  };
}

/**
 * Sanitizes a local grievance tracker entry, masking ticket IDs and redacting
 * personal/location details.
 *
 * @param {object} rawEntry
 * @returns {{ entry: object|null, redactedKinds: string[], error: string }}
 */
export function sanitizeTrackerEntry(rawEntry) {
  if (!rawEntry || typeof rawEntry !== 'object') {
    return { entry: null, redactedKinds: [], error: 'Tracker entry is missing.' };
  }

  const labelClean = sanitizePublicAssetLabel(rawEntry.wardCorridor);
  const noteClean = redactSensitiveText(String(rawEntry.note || ''), 280);
  if (!labelClean.value && !noteClean.text) {
    return {
      entry: null,
      redactedKinds: [...new Set([...labelClean.redactedKinds, ...noteClean.redactedKinds])],
      error: 'Enter a public ward/corridor label or a short non-personal status note.',
    };
  }

  const dateStr = typeof rawEntry.date === 'string' ? rawEntry.date.trim() : '';
  if (dateStr && !isValidIsoDate(dateStr)) {
    return {
      entry: null,
      redactedKinds: [...new Set([...labelClean.redactedKinds, ...noteClean.redactedKinds])],
      error: 'Enter a valid date in YYYY-MM-DD format or leave it blank.',
    };
  }

  const dueDateStr = typeof rawEntry.targetDueDate === 'string' ? rawEntry.targetDueDate.trim() : '';
  if (dueDateStr && !isValidIsoDate(dueDateStr)) {
    return {
      entry: null,
      redactedKinds: [...new Set([...labelClean.redactedKinds, ...noteClean.redactedKinds])],
      error: 'Target SLA date must be a valid YYYY-MM-DD date or blank.',
    };
  }

  const status = VALID_TRACKER_STATUS_SET.has(rawEntry.status)
    ? rawEntry.status
    : 'draft_local';
  const maskedRef = maskReferenceId(
    typeof rawEntry.maskedRef === 'string' ? rawEntry.maskedRef : '',
  );
  const id =
    typeof rawEntry.id === 'string' && /^[a-zA-Z0-9_-]{3,64}$/.test(rawEntry.id)
      ? rawEntry.id
      : `trk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  return {
    entry: {
      id,
      date: dateStr,
      targetDueDate: dueDateStr,
      wardCorridor: labelClean.value || 'Unspecified public corridor',
      maskedRef,
      status,
      note: noteClean.text,
      transmitted: false,
      officiallyConfirmed: false,
    },
    redactedKinds: Array.from(
      new Set([...labelClean.redactedKinds, ...noteClean.redactedKinds]),
    ),
    error: '',
  };
}

/**
 * Validates and sanitizes a local-only source correction report draft.
 *
 * @param {object} rawDraft
 * @returns {{ draft: object|null, redactedKinds: string[], error: string }}
 */
export function sanitizeCorrectionDraftInput(rawDraft) {
  if (!rawDraft || typeof rawDraft !== 'object') {
    return { draft: null, redactedKinds: [], error: 'Correction details are required.' };
  }

  const sourceId = typeof rawDraft.sourceId === 'string'
    ? rawDraft.sourceId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
    : '';
  if (!sourceId) {
    return { draft: null, redactedKinds: [], error: 'Select the official source needing review.' };
  }

  const summaryClean = redactSensitiveText(String(rawDraft.summary || ''), 360);
  if (summaryClean.text.length < 10) {
    return {
      draft: null,
      redactedKinds: summaryClean.redactedKinds,
      error: 'Describe the outdated rule, broken link, or conflicting SLA note (at least 10 characters).',
    };
  }

  const rawSuggestedUrl =
    typeof rawDraft.suggestedUrl === 'string' ? rawDraft.suggestedUrl.trim() : '';
  let verifiedSuggestedUrl = '';
  if (rawSuggestedUrl) {
    const validated = safeHttpsUrl(rawSuggestedUrl);
    if (!validated) {
      return {
        draft: null,
        redactedKinds: summaryClean.redactedKinds,
        error:
          'Suggested URL must use HTTPS and belong to an allowlisted official government domain (.gov.in, .nic.in, or official ULB host).',
      };
    }
    verifiedSuggestedUrl = validated;
  }

  const issueKind = ['broken_link', 'outdated_date', 'conflicting_sla', 'wrong_authority', 'other'].includes(
    rawDraft.issueKind,
  )
    ? rawDraft.issueKind
    : 'other';

  return {
    draft: {
      sourceId,
      issueKind,
      summary: summaryClean.text,
      suggestedUrl: verifiedSuggestedUrl,
    },
    redactedKinds: summaryClean.redactedKinds,
    error: '',
  };
}
