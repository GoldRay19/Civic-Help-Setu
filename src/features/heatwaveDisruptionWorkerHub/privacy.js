import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  [/\b(?:otp|pin|cvv|mpin)\s*[:=-]?\s*\d{4,8}\b/gi, '[REDACTED_SECRET]'],
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  [/\b[A-Za-z0-9._-]{1,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl|axl)\b/gi, '[REDACTED_UPI]'],
  [/\b(?:\d[ -]?){13,19}\b/g, '[REDACTED_CARD]'],
  [/\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{6,18}\b/gi, '[REDACTED_ACCOUNT]'],
  [
    /\b(?:diagnosed with|medical history|blood sugar|diabetes|asthma|pregnant|pregnancy|prescription|medication|heart patient|bp is|heat ?stroke symptoms?:?|symptoms?:)\s*[^.,;\n]{0,60}/gi,
    '[REDACTED_HEALTH_INFO]',
  ],
  [
    /\b(?:house no\.?|h\.?\s*no\.?|flat no\.?|door no\.?|plot no\.?)\s*[A-Za-z0-9/-]{1,20}/gi,
    '[REDACTED_ADDRESS]',
  ],
  [
    /\b(?:salary|wage|contractor phone|supervisor phone)\s*[:=-]\s*[0-9₹$,.\s+-]{3,20}/gi,
    '[REDACTED_SENSITIVE]',
  ],
];

const REFERENCE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/_-]{2,31}$/;

/**
 * Redacts personal identifiers, secrets, health notes, bank/UPI details, home-address markers,
 * and coordinates before storing notes locally or exporting summaries.
 */
export function redactHubText(rawText, { max = 420 } = {}) {
  const sanitized = sanitizePlainText(rawText ?? '', { max, multiline: false });
  if (!sanitized) return { text: '', redactions: [] };

  let text = minimizeForExternal(sanitized);
  const found = new Set(text.match(/\[REDACTED_[A-Z_]+\]/g) || []);

  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    pattern.lastIndex = 0;
    if (pattern.test(text)) {
      found.add(replacement);
      pattern.lastIndex = 0;
      text = text.replace(pattern, replacement);
    }
  }

  return {
    text,
    redactions: [...found],
  };
}

/**
 * Validates an official grievance/ticket reference code before masking.
 */
export function validateReferenceCode(rawRef) {
  const trimmed = sanitizePlainText(rawRef ?? '', { max: 64, multiline: false });
  if (!trimmed) return { valid: true, value: '', error: '' };
  if (!REFERENCE_PATTERN.test(trimmed)) {
    return {
      valid: false,
      value: '',
      error: 'Reference code may only contain letters, digits, hyphens, slashes, or underscores (3–32 characters).',
    };
  }
  return { valid: true, value: trimmed, error: '' };
}

/**
 * Masks a ticket/reference ID so full IDs are never persisted or shown in summaries.
 * Example: "SAMADHAN-2026-8472" -> "**************8472"
 */
export function maskReferenceCode(rawRef) {
  const cleaned = sanitizePlainText(rawRef ?? '', { max: 64, multiline: false }).replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) {
    return `${'*'.repeat(Math.max(cleaned.length - 1, 1))}${cleaned.slice(-1)}`;
  }
  return `${'*'.repeat(cleaned.length - 4)}${cleaned.slice(-4)}`;
}

/**
 * Allows only valid HTTPS URLs without embedded credentials.
 */
export function safeOfficialHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Builds a privacy-minimized local case/reference entry.
 */
export function buildRedactedLocalNote({
  referenceCode = '',
  note = '',
  stateCode = '',
  category = '',
  tier = '',
  createdAt = new Date().toISOString(),
}) {
  const refCheck = validateReferenceCode(referenceCode);
  if (!refCheck.valid) {
    return { ok: false, errorCode: 'invalid_ref', error: refCheck.error };
  }

  const redactedNote = redactHubText(note);
  if (!refCheck.value && !redactedNote.text) {
    return {
      ok: false,
      errorCode: 'empty',
      error: 'Enter a reference code or a short non-personal note before saving.',
    };
  }

  return {
    ok: true,
    entry: {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      maskedReference: maskReferenceCode(refCheck.value),
      note: redactedNote.text,
      redactions: redactedNote.redactions,
      stateCode: sanitizePlainText(stateCode, { max: 16, multiline: false }),
      category: sanitizePlainText(category, { max: 40, multiline: false }),
      tier: sanitizePlainText(tier, { max: 30, multiline: false }),
      createdAt,
    },
  };
}

/**
 * Builds a privacy-scrubbed local draft for reporting outdated, conflicting, or broken source entries.
 * Never transmitted automatically.
 */
export function buildRedactedCorrectionDraft({
  recordId = '',
  issueType = 'outdated',
  detail = '',
  suggestedUrl = '',
  createdAt = new Date().toISOString(),
}) {
  const allowedTypes = new Set(['outdated', 'conflict', 'broken_link', 'incomplete', 'wrong_jurisdiction']);
  const safeType = allowedTypes.has(issueType) ? issueType : 'outdated';
  const cleanRecordId = sanitizePlainText(recordId, { max: 80, multiline: false });
  const redactedDetail = redactHubText(detail, { max: 500 });

  if (!redactedDetail.text) {
    return {
      ok: false,
      errorCode: 'empty',
      error: 'Describe what looks outdated, conflicting, or incorrect (no personal data).',
    };
  }

  const trimmedUrl = sanitizePlainText(suggestedUrl, { max: 300, multiline: false });
  const safeUrl = trimmedUrl ? safeOfficialHttpsUrl(trimmedUrl) : '';
  if (trimmedUrl && !safeUrl) {
    return {
      ok: false,
      errorCode: 'invalid_url',
      error: 'Suggested official source URL must start with https:// and contain no embedded credentials.',
    };
  }

  return {
    ok: true,
    draft: {
      id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      recordId: cleanRecordId || 'general',
      issueType: safeType,
      detail: redactedDetail.text,
      redactions: redactedDetail.redactions,
      suggestedUrl: safeUrl,
      createdAt,
      status: 'local_draft_only',
    },
  };
}
