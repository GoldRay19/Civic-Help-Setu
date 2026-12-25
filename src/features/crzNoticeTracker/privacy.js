/**
 * @file privacy.js
 * @description Contributor identity protection, PII/credential redaction, and
 * safe URL verification for the CRZ Notice Participation Tracker (#5476).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const CREDENTIAL_PATTERN = /\b(?:password|passcode|otp|pin|secret_?key|auth_?token)\b\s*[:=]\s*\S+/gi;

const SENSITIVE_DETECTORS = [
  { category: 'email', pattern: EMAIL_PATTERN },
  { category: 'phone', pattern: PHONE_PATTERN },
  { category: 'aadhaar', pattern: AADHAAR_SPACED_PATTERN },
  { category: 'aadhaar_compact', pattern: AADHAAR_COMPACT_PATTERN },
  { category: 'pan', pattern: PAN_PATTERN },
  { category: 'voter_id', pattern: VOTER_ID_PATTERN },
  { category: 'ifsc', pattern: IFSC_PATTERN },
  { category: 'upi', pattern: UPI_PATTERN },
  { category: 'credential', pattern: CREDENTIAL_PATTERN },
];

/**
 * Scans text for sensitive PII or credential patterns without mutating it.
 * @param {string} input
 * @returns {{ blocked: boolean, categories: string[] }}
 */
export function scanSensitiveInput(input) {
  const raw = String(input ?? '');
  if (!raw.trim()) return { blocked: false, categories: [] };
  const categories = [];
  for (const { category, pattern } of SENSITIVE_DETECTORS) {
    pattern.lastIndex = 0;
    if (pattern.test(raw)) {
      categories.push(category);
    }
    pattern.lastIndex = 0;
  }
  return { blocked: categories.length > 0, categories };
}

/**
 * Deterministically redacts emails, phones, IDs, UPI/IFSC, and credential strings.
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const applyMask = (regex, category, replacer) => {
    regex.lastIndex = 0;
    text = text.replace(regex, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
    regex.lastIndex = 0;
  };

  applyMask(CREDENTIAL_PATTERN, 'credential', '[REDACTED-CREDENTIAL]');
  applyMask(UPI_PATTERN, 'upi', '[REDACTED-UPI]');
  applyMask(EMAIL_PATTERN, 'email', (match) => {
    const [local = '', domain = ''] = match.split('@');
    return `${local.slice(0, 1) || '*'}***@${domain}`;
  });
  applyMask(AADHAAR_SPACED_PATTERN, 'aadhaar', (match) => `XXXX-XXXX-${match.slice(-4)}`);
  applyMask(AADHAAR_COMPACT_PATTERN, 'aadhaar_compact', (_, _head, tail) => `XXXXXXXX${tail}`);
  applyMask(PAN_PATTERN, 'pan', '[REDACTED-PAN]');
  applyMask(VOTER_ID_PATTERN, 'voter_id', '[REDACTED-ID]');
  applyMask(IFSC_PATTERN, 'ifsc', (match) => `${match.slice(0, 4)}0XXXXXX`);
  applyMask(PHONE_PATTERN, 'phone', (match) => {
    const digits = match.replace(/\D/g, '');
    return `XXXXXX${digits.slice(-2)}`;
  });

  return { text, redactionCount, categories: [...categories] };
}

/**
 * Validates that an official link uses HTTPS without embedded credentials or unsafe schemes.
 * @param {string} rawUrl
 * @returns {{ valid: boolean, status: 'verified' | 'insecure_http' | 'invalid_url' | 'unverified', normalizedUrl: string }}
 */
export function sanitizeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, status: 'unverified', normalizedUrl: '' };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) {
      return { valid: false, status: 'invalid_url', normalizedUrl: '' };
    }
    if (parsed.protocol === 'http:') {
      return { valid: false, status: 'insecure_http', normalizedUrl: '' };
    }
    if (parsed.protocol !== 'https:') {
      return { valid: false, status: 'invalid_url', normalizedUrl: '' };
    }
    return { valid: true, status: 'verified', normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, status: 'invalid_url', normalizedUrl: '' };
  }
}

/**
 * Produces a contributor-identity-protected public comment export payload.
 * Never leaks private notes or contributor identity unless explicitly opted in
 * with a non-identifying collective label (and still redacts any PII).
 *
 * @param {object} draftVersion
 * @param {{ includeCollectiveLabel?: boolean, collectiveLabel?: string }} [options]
 * @returns {object}
 */
export function protectContributorIdentity(draftVersion, options = {}) {
  const { includeCollectiveLabel = false, collectiveLabel = '' } = options;
  const safeLabel = includeCollectiveLabel
    ? redactSensitiveText(String(collectiveLabel || '').trim()).text
    : '';
  const contributorDisplay = safeLabel || 'Anonymous / Identity Protected';

  const summaryRes = redactSensitiveText(draftVersion?.summary || '');
  const requestsRes = redactSensitiveText(draftVersion?.requestedAction || '');
  const sanitizedConcerns = (draftVersion?.concerns || []).map((item) => {
    const obs = redactSensitiveText(item.observation || '');
    const req = redactSensitiveText(item.requestedAction || '');
    return {
      id: item.id,
      domain: item.domain,
      observation: obs.text,
      requestedAction: req.text,
      linkedDocumentId: item.linkedDocumentId || null,
      verificationStatus: item.verificationStatus || 'unverified',
    };
  });

  return {
    contributor: contributorDisplay,
    identityProtected: true,
    privateNotesExcluded: true,
    summary: summaryRes.text,
    requestedAction: requestsRes.text,
    concerns: sanitizedConcerns,
    redactionApplied:
      summaryRes.redactionCount > 0 ||
      requestsRes.redactionCount > 0 ||
      sanitizedConcerns.some((c, idx) => {
        const orig = draftVersion?.concerns?.[idx];
        return orig && (c.observation !== orig.observation || c.requestedAction !== orig.requestedAction);
      }),
  };
}
