/**
 * @file privacy.js
 * @description Privacy, child-safety, park-security minimization, and
 * non-accusatory inference guards for the Municipal Park Closure Tracker (#5511).
 *
 * Enforces Acceptance Criteria:
 * - Avoid publishing children's images, reporter identities, or sensitive park security details.
 * - Do not infer contractor breach or misappropriation from schedule variance alone.
 * - Clearly separate official records from citizen observations.
 */

import {
  FORBIDDEN_INFERENCE_KEYS,
  FORBIDDEN_PII_AND_SAFETY_KEYS,
  OUTDATED_REPORT_CATEGORIES,
  PARK_AMENITIES,
  isHttpsUrl,
} from './schemas.js';

export const ROLES = Object.freeze([
  'public_viewer',
  'contributor',
  'reviewer',
  'editor',
  'maintainer',
]);

export const ROLE_LABELS = Object.freeze({
  public_viewer: 'Public Viewer',
  contributor: 'Community Contributor',
  reviewer: 'Editorial Reviewer',
  editor: 'Data Editor',
  maintainer: 'Maintainer',
});

export const PERMISSIONS = Object.freeze({
  public_viewer: Object.freeze([
    'read_public',
    'submit_citizen_observation',
    'submit_outdated_report',
    'export_official_references',
  ]),
  contributor: Object.freeze([
    'read_public',
    'submit_citizen_observation',
    'submit_outdated_report',
    'view_outdated_queue',
    'export_official_references',
  ]),
  reviewer: Object.freeze([
    'read_public',
    'submit_citizen_observation',
    'submit_outdated_report',
    'view_outdated_queue',
    'triage_outdated_report',
    'verify_outdated_report',
    'view_audit_log',
    'export_official_references',
  ]),
  editor: Object.freeze([
    'read_public',
    'submit_citizen_observation',
    'submit_outdated_report',
    'view_outdated_queue',
    'triage_outdated_report',
    'verify_outdated_report',
    'view_audit_log',
    'run_ingestion_batch',
    'export_official_references',
    'export_with_observations',
  ]),
  maintainer: Object.freeze([
    'read_public',
    'submit_citizen_observation',
    'submit_outdated_report',
    'view_outdated_queue',
    'triage_outdated_report',
    'verify_outdated_report',
    'view_audit_log',
    'run_ingestion_batch',
    'export_official_references',
    'export_with_observations',
  ]),
});

const FORBIDDEN_KEY_SET = new Set(
  [...FORBIDDEN_PII_AND_SAFETY_KEYS, ...FORBIDDEN_INFERENCE_KEYS].map((k) => k.toLowerCase()),
);

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const INDIAN_PHONE_RE = /(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}\b/g;
const UPI_RE = /\b[a-z0-9._-]{2,}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl)\b/gi;
const TOKEN_RE = /\b(?:Bearer\s+[A-Za-z0-9._~+/-]+=*|sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z_-]{20,})\b/g;
const EXACT_GPS_RE = /\b-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g;
const RESIDENTIAL_ADDRESS_RE =
  /\b(?:flat|apt|apartment|house|door|plot)\s*(?:no\.?|number|#)?\s*[A-Z0-9-]{1,10}\b/gi;
const REPORTER_LABEL_RE =
  /\b(?:reporter|reported\s+by|submitter|complainant|witness|resident\s+name|contact\s+person|my\s+name\s+is)\s*[:=-]?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/gi;
const HONORIFIC_NAME_RE =
  /\b(?:Mr|Mrs|Ms|Shri|Smt|Dr)\.\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g;

// Child image & media risk detection (strictly forbidden to store or publish)
const CHILDREN_IMAGE_RE =
  /\b(?:children['’]?s?\s*(?:photo|image|picture|selfie|video)|(?:photo|image|picture|video|snapshot)\s+of\s+(?:child|children|kids?|minors?|toddlers?)|child_photo|kids_pic|data:image\/[a-z0-9+.-]+;base64)/i;

// Sensitive park security detail detection (strictly forbidden to publish)
const PARK_SECURITY_DETAIL_RE =
  /\b(?:cctv\s*(?:blind\s*spot|coverage|angle|dead\s*zone)|camera\s*blind\s*spot|guard\s*(?:patrol|shift|roster|timing)|security\s*(?:guard\s*schedule|pin|code|blueprint)|alarm\s*(?:code|pin)|(?:padlock|gate\s*lock|lock)\s*(?:code|pin|combination)|keyholder\s*(?:name|phone|address)|perimeter\s*(?:breach\s*point|vulnerability))\b/i;

// Accusatory inference language (must NOT be inferred from schedule variance alone)
const ACCUSATORY_INFERENCE_RE =
  /\b(?:contractor\s+breach|breach\s+of\s+contract|misappropriat(?:e|ed|ion)|embezzl(?:e|ed|ement)|siphoned\s+funds|kickback|fraudulent\s+contractor|corrupt(?:ion)?\s+by\s+contractor|guilty\s+of\s+breach|stolen\s+public\s+funds)\b/i;

export function normalizeRole(role) {
  const cleaned = typeof role === 'string' ? role.trim().toLowerCase() : '';
  return ROLES.includes(cleaned) ? cleaned : 'public_viewer';
}

export function canPerform(role, permission) {
  const normalized = normalizeRole(role);
  return (PERMISSIONS[normalized] || PERMISSIONS.public_viewer).includes(permission);
}

export function assertRoleAllowed(role, permission) {
  const normalized = normalizeRole(role);
  if (!canPerform(normalized, permission)) {
    throw new Error(`Role "${normalized}" does not have permission "${permission}".`);
  }
  return true;
}

export function findForbiddenKeys(obj, prefix = '', matches = []) {
  if (!obj || typeof obj !== 'object') return matches;
  if (Array.isArray(obj)) {
    obj.forEach((item, index) => findForbiddenKeys(item, `${prefix}[${index}]`, matches));
    return matches;
  }
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (FORBIDDEN_KEY_SET.has(key.toLowerCase())) {
      matches.push(path);
    }
    if (value && typeof value === 'object') {
      findForbiddenKeys(value, path, matches);
    }
  }
  return matches;
}

/**
 * Checks whether free text contains forbidden children's images, sensitive park
 * security details, or unsupported breach/misappropriation inference claims.
 */
export function detectPolicyViolations(input) {
  const raw = String(input ?? '');
  const violations = [];
  if (CHILDREN_IMAGE_RE.test(raw)) {
    violations.push('children_image_disallowed');
  }
  if (PARK_SECURITY_DETAIL_RE.test(raw)) {
    violations.push('sensitive_security_detail_disallowed');
  }
  if (ACCUSATORY_INFERENCE_RE.test(raw)) {
    violations.push('prohibited_breach_or_misappropriation_inference');
  }
  return violations;
}

/**
 * Redacts reporter identities, PII, exact GPS coordinates, residential flat/house
 * numbers, and tokens from free text so location details stay privacy-safe.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') {
    return { text: '', redactionCount: 0, redactedCategories: [] };
  }
  let text = input;
  let redactionCount = 0;
  const categories = new Set();

  const replaceWithTag = (regex, category, replacement) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacement === 'function' ? replacement(...args) : replacement;
    });
    regex.lastIndex = 0;
  };

  replaceWithTag(TOKEN_RE, 'token', '[REDACTED_TOKEN]');
  replaceWithTag(UPI_RE, 'upi', '[REDACTED_UPI]');
  replaceWithTag(EMAIL_RE, 'email', '[REDACTED_EMAIL]');
  replaceWithTag(AADHAAR_RE, 'aadhaar', '[REDACTED_AADHAAR]');
  replaceWithTag(PAN_RE, 'pan', '[REDACTED_PAN]');
  replaceWithTag(IFSC_RE, 'ifsc', '[REDACTED_IFSC]');
  replaceWithTag(INDIAN_PHONE_RE, 'phone', '[REDACTED_PHONE]');
  replaceWithTag(EXACT_GPS_RE, 'exact_gps', '[REDACTED_PRECISE_COORDS]');
  replaceWithTag(RESIDENTIAL_ADDRESS_RE, 'residential_address', '[REDACTED_RESIDENTIAL_DETAIL]');
  replaceWithTag(REPORTER_LABEL_RE, 'reporter_identity', 'Reporter: [IDENTITY_WITHHELD]');
  replaceWithTag(HONORIFIC_NAME_RE, 'named_individual', '[IDENTITY_WITHHELD]');

  return {
    text: text.trim(),
    redactionCount,
    redactedCategories: Array.from(categories),
  };
}

/**
 * Normalizes a park location zone/landmark note so it describes only public park areas
 * (e.g., "East Gate Walking Track") without residential addresses or GPS coordinates.
 */
export function sanitizePublicParkLocation(rawLocation) {
  const { text, redactionCount, redactedCategories } = redactSensitiveText(
    String(rawLocation || ''),
  );
  return {
    safeLocationNote: text.slice(0, 140),
    redactionCount,
    redactedCategories,
  };
}

export function sanitizeCitizenObservationPayload(payload = {}) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Observation payload must be an object.'], sanitized: null };
  }
  const errors = [];
  const forbiddenKeys = findForbiddenKeys(payload);
  if (forbiddenKeys.length > 0) {
    errors.push(
      `Blocked forbidden identity, child-image, or security fields: ${forbiddenKeys.join(', ')}.`,
    );
  }

  const parkId = String(payload.parkId || '').trim();
  const amenity = String(payload.amenity || '').trim();
  const rawLocation = String(payload.safeLocationNote || '');
  const rawSummary = String(payload.summary || '');
  const observedDate = String(payload.observedDate || '').trim();

  if (!parkId) errors.push('Park selection is required.');
  if (!PARK_AMENITIES.includes(amenity)) {
    errors.push('Select a valid park amenity category.');
  }
  if (!observedDate || !/^\d{4}-\d{2}-\d{2}$/.test(observedDate)) {
    errors.push('Observed date must be in YYYY-MM-DD format.');
  }

  const policyCheck = detectPolicyViolations(`${rawLocation}\n${rawSummary}\n${payload.mediaAttachment || ''}`);
  if (policyCheck.includes('children_image_disallowed')) {
    errors.push(
      "Children's images or media depicting minors are strictly prohibited for child privacy and safety.",
    );
  }
  if (policyCheck.includes('sensitive_security_detail_disallowed')) {
    errors.push(
      'Sensitive park security details (CCTV blind spots, guard schedules, lock/alarm codes) cannot be published.',
    );
  }
  if (policyCheck.includes('prohibited_breach_or_misappropriation_inference')) {
    errors.push(
      'Observations must describe physical facility conditions factually without alleging contractor breach or misappropriation.',
    );
  }

  const locSanitized = sanitizePublicParkLocation(rawLocation);
  const summarySanitized = redactSensitiveText(rawSummary);

  if (!locSanitized.safeLocationNote || locSanitized.safeLocationNote.length < 4) {
    errors.push(
      'Provide a privacy-safe public park zone or gate reference (min 4 characters, no home addresses or exact GPS).',
    );
  }
  if (!summarySanitized.text || summarySanitized.text.length < 10) {
    errors.push('Provide a factual amenity or accessibility observation (min 10 characters).');
  }

  if (errors.length > 0) {
    return { valid: false, errors, sanitized: null };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      parkId,
      amenity,
      observedDate,
      safeLocationNote: locSanitized.safeLocationNote,
      summary: summarySanitized.text.slice(0, 500),
      reporterAlias: 'Community Contributor (Identity Withheld)',
      redactionsApplied: locSanitized.redactionCount + summarySanitized.redactionCount,
      redactedCategories: Array.from(
        new Set([...locSanitized.redactedCategories, ...summarySanitized.redactedCategories]),
      ),
    },
  };
}

export function sanitizeOutdatedReportPayload(payload = {}) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, errors: ['Report payload must be an object.'], sanitized: null };
  }
  const errors = [];
  const forbiddenKeys = findForbiddenKeys(payload);
  if (forbiddenKeys.length > 0) {
    errors.push(
      `Blocked forbidden identity, child-image, or security fields: ${forbiddenKeys.join(', ')}.`,
    );
  }

  const parkId = String(payload.parkId || '').trim();
  const category = String(payload.category || '').trim();
  const rawSummary = String(payload.summary || '');
  const rawDetails = String(payload.details || '');
  const sourceUrl = String(payload.officialNoticeUrl || '').trim();

  if (!parkId) errors.push('Target park record is required.');
  if (!OUTDATED_REPORT_CATEGORIES.includes(category)) {
    errors.push('Select a valid outdated-record report category.');
  }

  const policyCheck = detectPolicyViolations(`${rawSummary}\n${rawDetails}`);
  if (policyCheck.includes('children_image_disallowed')) {
    errors.push("Children's images or references to child photos cannot be submitted.");
  }
  if (policyCheck.includes('sensitive_security_detail_disallowed')) {
    errors.push('Sensitive park security details cannot be included in public reports.');
  }
  if (policyCheck.includes('prohibited_breach_or_misappropriation_inference')) {
    errors.push(
      'Reports must state factual record discrepancies without inferring contractor breach or misappropriation.',
    );
  }

  const cleanSummary = redactSensitiveText(rawSummary);
  const cleanDetails = redactSensitiveText(rawDetails);

  if (!cleanSummary.text || cleanSummary.text.length < 8) {
    errors.push('Provide a short factual summary (min 8 characters).');
  }
  if (!cleanDetails.text || cleanDetails.text.length < 12) {
    errors.push('Provide factual details of what changed or appears outdated (min 12 characters).');
  }
  if (sourceUrl && !isHttpsUrl(sourceUrl)) {
    errors.push('Official notice link must use HTTPS.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, sanitized: null };
  }

  return {
    valid: true,
    errors: [],
    sanitized: {
      parkId,
      targetNoticeId: String(payload.targetNoticeId || '').trim() || null,
      category,
      summary: cleanSummary.text.slice(0, 180),
      details: cleanDetails.text.slice(0, 600),
      officialNoticeUrl: sourceUrl,
      reporterAlias: 'Public Submitter (Identity Withheld)',
      redactionsApplied: cleanSummary.redactionCount + cleanDetails.redactionCount,
      redactedCategories: Array.from(
        new Set([...cleanSummary.redactedCategories, ...cleanDetails.redactedCategories]),
      ),
    },
  };
}

export function csvEscape(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = formulaSafe.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function buildAuditEntry({ actorRole, action, targetId, summary, timestamp }) {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: timestamp || new Date().toISOString(),
    actorRole: normalizeRole(actorRole),
    action,
    targetId,
    summary: redactSensitiveText(summary || '').text,
  };
}
