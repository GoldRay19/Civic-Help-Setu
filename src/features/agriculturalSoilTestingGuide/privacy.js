/**
 * privacy.js
 *
 * Privacy-conscious detection, redaction, masking, URL validation, and
 * formula-safe CSV escaping for Issue #6448.
 */

const PII_PATTERNS = Object.freeze([
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-AADHAAR]' },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, replacement: '[REDACTED-PAN]' },
  { id: 'ifsc', label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, replacement: '[REDACTED-IFSC]' },
  { id: 'bank_account', label: 'Long bank account number', regex: /\b\d{11,18}\b/g, replacement: '[REDACTED-ACCOUNT]' },
  { id: 'upi', label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g, replacement: '[REDACTED-UPI]' },
  { id: 'email', label: 'Email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED-EMAIL]' },
  { id: 'mobile', label: '10-digit mobile number', regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, replacement: '[REDACTED-PHONE]' },
  {
    id: 'secret_keyword',
    label: 'Secret / credential keyword with value',
    regex: /\b(?:otp|password|passcode|pin|cvv)\s*[:=-]?\s*[A-Za-z0-9@#$%!*-]{3,}/gi,
    replacement: '[REDACTED-SECRET]',
  },
]);

export function redactSensitiveText(input) {
  const original = String(input ?? '');
  let redacted = original;
  const matchedLabels = [];

  for (const rule of PII_PATTERNS) {
    // Email runs before generic UPI in case both look similar, wait: UPI regex could
    // match `user@bank` without TLD; ensure email runs accurately by checking full match first.
    if (rule.id === 'upi') continue;
    rule.regex.lastIndex = 0;
    if (rule.regex.test(redacted)) {
      matchedLabels.push(rule.label);
      rule.regex.lastIndex = 0;
      redacted = redacted.replace(rule.regex, rule.replacement);
    }
  }

  // Run UPI check after email redaction so plain emails are not double-flagged.
  const upiRule = PII_PATTERNS.find((r) => r.id === 'upi');
  if (upiRule) {
    upiRule.regex.lastIndex = 0;
    if (upiRule.regex.test(redacted)) {
      matchedLabels.push(upiRule.label);
      upiRule.regex.lastIndex = 0;
      redacted = redacted.replace(upiRule.regex, upiRule.replacement);
    }
  }

  return {
    text: redacted,
    wasRedacted: matchedLabels.length > 0,
    matchedLabels: [...new Set(matchedLabels)],
  };
}

export function maskReferenceId(raw) {
  const cleaned = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return cleaned;
  const tail = cleaned.slice(-4);
  return `${'•'.repeat(Math.min(6, cleaned.length - 4))}${tail}`;
}

export function sanitizeSampleDraft(draft) {
  const source = draft && typeof draft === 'object' ? draft : {};
  const warnings = [];
  const cleanField = (key, label, maxLen = 240) => {
    const raw = String(source[key] ?? '').trim().slice(0, maxLen);
    const result = redactSensitiveText(raw);
    if (result.wasRedacted) {
      warnings.push(`${label}: redacted ${result.matchedLabels.join(', ')}.`);
    }
    return result.text;
  };

  const refRaw = cleanField('referenceCode', 'Sample / Receipt Reference', 60);

  return {
    sanitized: {
      ...source,
      fieldLabel: cleanField('fieldLabel', 'Field label', 100),
      district: cleanField('district', 'District / Block', 100),
      submissionChannel: cleanField('submissionChannel', 'Submission channel', 120),
      referenceCode: refRaw.replace(/[^A-Za-z0-9•\-_/]/g, '').slice(0, 32),
      notes: cleanField('notes', 'Notes', 400),
    },
    warnings,
  };
}

export function csvSafeCell(value) {
  const raw = String(value ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
  const neutralized = /^[=+\-@\t]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Strict official Indian government / ICAR research HTTPS URL gate.
 * Rejects http:, javascript:, data:, userinfo, IP literals, and non-official hosts.
 */
export function isSafeOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  if (!host || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
  return (
    host.endsWith('.gov.in') ||
    host.endsWith('.nic.in') ||
    host === 'gov.in' ||
    host === 'nic.in' ||
    host.endsWith('.res.in')
  );
}
