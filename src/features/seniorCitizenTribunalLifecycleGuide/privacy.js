/**
 * @file privacy.js
 * @description Client-side sensitive personal data redaction and URL safety
 * guards for the Senior Citizen Maintenance Tribunal Case Lifecycle Guide (#7292).
 * Prevents storing Aadhaar, PAN, phone numbers, email addresses, bank account
 * numbers, or IFSC codes in local notes or exported drafts.
 */

const REDACTION_RULES = Object.freeze([
  {
    key: 'aadhaar',
    label: 'Aadhaar-like number',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN-like identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'ifsc',
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'email',
    label: 'Email address',
    pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'phone',
    label: 'Phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'account_number',
    label: 'Long numeric ID / bank account',
    pattern: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
]);

/**
 * Masks sensitive personal identifiers inside free-text input.
 * @param {unknown} input
 * @returns {{ text: string, redactedKinds: string[] }}
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return { text: '', redactedKinds: [] };
  }
  let text = input;
  const redactedKinds = [];
  for (const rule of REDACTION_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(text)) {
      redactedKinds.push(rule.label);
      rule.pattern.lastIndex = 0;
      text = text.replace(rule.pattern, rule.replacement);
    }
  }
  return { text, redactedKinds };
}

/**
 * Detects whether a free-text string appears to contain sensitive personal data.
 * @param {unknown} input
 * @returns {string[]}
 */
export function detectSensitiveData(input) {
  return redactSensitiveText(input).redactedKinds;
}

/**
 * Allows only safe http/https URLs. Returns empty string for invalid or unsafe
 * schemes such as javascript:, data:, vbscript:, or file:.
 * @param {unknown} rawUrl
 * @returns {string}
 */
export function sanitizeOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Deeply sanitizes a follow-up entry before saving locally.
 * @param {Record<string, unknown>} entry
 * @returns {{ sanitized: Record<string, string>, redactedKinds: string[] }}
 */
export function sanitizeFollowUpEntry(entry = {}) {
  const titleRes = redactSensitiveText(String(entry.title ?? '').trim());
  const notesRes = redactSensitiveText(String(entry.notes ?? '').trim());
  const refRes = redactSensitiveText(String(entry.caseReference ?? '').trim());
  const redactedKinds = Array.from(
    new Set([
      ...titleRes.redactedKinds,
      ...notesRes.redactedKinds,
      ...refRes.redactedKinds,
    ])
  );
  return {
    sanitized: {
      id: String(entry.id ?? '').trim() || `note-${Date.now()}`,
      stageId: String(entry.stageId ?? 'stage-1-prepare'),
      title: titleRes.text,
      date: String(entry.date ?? '').trim(),
      nextActionDate: String(entry.nextActionDate ?? '').trim(),
      caseReference: refRes.text,
      notes: notesRes.text,
    },
    redactedKinds,
  };
}
