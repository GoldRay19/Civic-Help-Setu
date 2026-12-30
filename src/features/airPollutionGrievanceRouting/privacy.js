/**
 * @file privacy.js
 * @description Strict official-URL validation, sensitive personal-data detection
 * and redaction, and public-view sanitization for the Air Pollution Grievance
 * Evidence and Multi-Authority Routing System (#6883 / #6863 / #6923).
 */

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze(
  new Set([
    'cpcb.gov.in',
    'airquality.cpcb.gov.in',
    'moef.gov.in',
    'www.indiacode.nic.in',
    'pgportal.gov.in',
    'www.india.gov.in',
    'www.mha.gov.in',
    'caqm.nic.in',
    'dpcc.delhi.gov.in',
    'mcdonline.nic.in',
    'www.mpcb.gov.in',
    'portal.mcgm.gov.in',
    'www.tnpcb.gov.in',
    'kspcb.gov.in',
    'bbmp.gov.in',
    'www.uppcb.com',
    'hspcb.gov.in',
    'wbpcb.gov.in',
    'gpcb.gujarat.gov.in',
    'rpcb.rajasthan.gov.in',
  ])
);

const SENSITIVE_PATTERNS = Object.freeze([
  {
    type: 'BANK_ACCOUNT',
    label: 'Bank account number',
    buildRegex: () =>
      /\b(?:account|a\/c|acct|bank)\s*(?:no\.?|number)?\s*(?:#|:)?\s*\d(?:[\s-]?\d){8,17}(?!\d)/gi,
  },
  {
    type: 'AADHAAR',
    label: 'Aadhaar-like 12-digit number',
    buildRegex: () => /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g,
  },
  {
    type: 'PAN',
    label: 'PAN-like tax ID',
    buildRegex: () => /(?<![A-Z0-9])[A-Z]{5}\d{4}[A-Z](?![A-Z0-9])/gi,
  },
  {
    type: 'EMAIL',
    label: 'Email address',
    buildRegex: () => /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  },
  {
    type: 'UPI_ID',
    label: 'UPI payment handle',
    buildRegex: () =>
      /(?<![A-Z0-9._%+-])[A-Z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl|fbl|sbi|icici|hdfcbank|barodampay|kotak)(?![A-Z0-9.-])/gi,
  },
  {
    type: 'PHONE',
    label: 'Phone number',
    buildRegex: () =>
      /(?<!\d)(?:(?:\+91[\s-]?)?[6-9]\d{2}(?:\d{2}[\s-]?\d{5}|[\s-]\d{3}[\s-]\d{4})|0[\s-]?[6-9]\d{2}(?:\d{2}[\s-]?\d{5}|[\s-]\d{3}[\s-]\d{4}))(?!\d)/g,
  },
  {
    type: 'IFSC',
    label: 'Bank IFSC code',
    buildRegex: () => /(?<![A-Z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Z0-9])/gi,
  },
  {
    type: 'BANK_ACCOUNT',
    label: 'Bank account number',
    buildRegex: () =>
      /\b(?:account|a\/c|acct|bank)\s*(?:no\.?|number)?\s*(?:#|:)?\s*\d(?:[\s-]?\d){8,17}\b/gi,
  },
  {
    type: 'PASSPORT',
    label: 'Passport-like number',
    buildRegex: () =>
      /\b(?:passport\s*(?:no\.?|number|#|:)?\s*)?[A-PR-WY][1-9]\d{6}\b/gi,
  },
  {
    type: 'BEARER_TOKEN',
    label: 'Bearer / auth token',
    buildRegex: () => /\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi,
  },
  {
    type: 'SECRET_VALUE',
    label: 'OTP, password, or secret value',
    buildRegex: () =>
      /\b(?:otp|password|passwd|pwd|pin|secret|token|api[_\s-]?key)\s*(?:is|=|:|-)\s*[^\s,;]{3,}/gi,
  },
]);

/**
 * Validates that a URL uses HTTPS, carries no embedded credentials, and points
 * to an explicitly allowlisted official domain. Returns the normalized URL or null.
 */
export function safeOfficialHttpsUrl(rawUrl) {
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
  if (parsed.port && parsed.port !== '443') return null;

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_OFFICIAL_HOSTS.has(host)) return null;

  return parsed.href;
}

/**
 * Returns an official HTTPS URL stripped of query parameters and fragments
 * so citations or copied links do not carry tracking tokens or session secrets.
 */
export function safeShareableOfficialUrl(rawUrl) {
  const safe = safeOfficialHttpsUrl(rawUrl);
  if (!safe) return null;
  const parsed = new URL(safe);
  parsed.search = '';
  parsed.hash = '';
  return parsed.href;
}

/**
 * Detects likely sensitive personal identifiers or credentials in user input.
 * Returns a deduplicated list of `{ type, label, count }`.
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = [];

  for (const pattern of SENSITIVE_PATTERNS) {
    const matches = text.match(pattern.buildRegex());
    if (matches && matches.length > 0) {
      findings.push({
        type: pattern.type,
        label: pattern.label,
        count: matches.length,
      });
    }
  }

  return findings;
}

/**
 * Replaces detected sensitive identifiers and credentials with typed redaction
 * tokens so they cannot leak into summaries, drafts, or exports.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string' || !text) return '';
  let output = text;

  for (const pattern of SENSITIVE_PATTERNS) {
    output = output.replace(pattern.buildRegex(), `[REDACTED_${pattern.type}]`);
  }

  return output;
}

/**
 * Strips all personally identifiable or free-text fields to construct a strictly
 * non-sensitive record suitable for public-view displays or issue previews.
 * Raw reference IDs, general street landmarks, and free-text notes are NEVER exposed.
 */
export function sanitizePublicSummaryRecord({
  stateId = 'other_unknown',
  stateLabel = 'Unspecified',
  localBodyId = 'unknown_local',
  categoryId = 'mixed_unclear',
  categoryLabel = 'Unspecified',
  stageId = 'preparing',
  routeState = 'incomplete',
  ncrApplied = false,
  hasSensitiveInputDetected = false,
  sourceCount = 0,
  referenceDate = '',
} = {}) {
  const safeLabel = (val, fallback) => redactSensitiveText(String(val || fallback));

  return Object.freeze({
    visibility: 'public-safe-aggregate-preview',
    stateId: safeLabel(stateId, 'other_unknown'),
    jurisdiction: safeLabel(stateLabel, 'Unspecified'),
    localBodyCategory: safeLabel(localBodyId, 'unknown_local'),
    ncrOverlayApplied: Boolean(ncrApplied),
    grievanceCategory: safeLabel(categoryLabel || categoryId, 'Unspecified'),
    processStage: safeLabel(stageId, 'preparing'),
    sourceFreshnessState: safeLabel(routeState, 'incomplete'),
    officialSourcesLinked: Number.isFinite(sourceCount) ? Math.max(0, Math.floor(sourceCount)) : 0,
    referenceDate: /^\d{4}-\d{2}-\d{2}$/.test(String(referenceDate || ''))
      ? String(referenceDate)
      : 'unspecified',
    personalIdentifiersIncluded: false,
    freeTextSummaryIncluded: false,
    rawReferenceIdIncluded: false,
    sensitiveContentBlocked: Boolean(hasSensitiveInputDetected),
  });
}
