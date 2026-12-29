/**
 * @file privacy.js
 * @description Privacy guardrails for user-entered references, complaint notes,
 * and CSV/Markdown exports (#6449). Runs fully in-browser; nothing is transmitted.
 */

const AADHAAR_RE = /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_RE = /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|axl|paytm|apl)\b/gi;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const MOBILE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g;
const SECRET_KEYWORD_RE = /\b(?:otp|password|passcode|pin|cvv|mpin|bearer|secret|token)\b/i;
const BANK_ACCOUNT_RE = /\b\d{13,18}\b/g;

/**
 * Scans arbitrary text for accidental personal or sensitive identifiers.
 * Never echoes matched raw values back to the caller.
 * @param {string} text
 * @returns {{ hasSensitiveData: boolean, findings: Array<{ type: string, label: string, count: number }> }}
 */
export function scanSensitiveInput(text = '') {
  const value = String(text || '');
  if (!value.trim()) return { hasSensitiveData: false, findings: [] };

  const findings = [];
  const checks = [
    { type: 'aadhaar', label: 'Aadhaar-like 12-digit number', re: new RegExp(AADHAAR_RE.source, 'g') },
    { type: 'pan', label: 'PAN-like identifier', re: new RegExp(PAN_RE.source, 'gi') },
    { type: 'ifsc', label: 'IFSC bank code', re: new RegExp(IFSC_RE.source, 'gi') },
    { type: 'bank_account', label: 'Long bank/account-like digit sequence', re: new RegExp(BANK_ACCOUNT_RE.source, 'g') },
    { type: 'upi', label: 'UPI handle', re: new RegExp(UPI_RE.source, 'gi') },
    { type: 'email', label: 'Email address', re: new RegExp(EMAIL_RE.source, 'gi') },
    { type: 'mobile', label: '10-digit mobile number', re: new RegExp(MOBILE_RE.source, 'g') },
  ];

  for (const check of checks) {
    const matches = value.match(check.re);
    if (matches && matches.length > 0) {
      findings.push({ type: check.type, label: check.label, count: matches.length });
    }
  }

  if (SECRET_KEYWORD_RE.test(value)) {
    findings.push({
      type: 'secret_keyword',
      label: 'Credential keyword (OTP, password, PIN, or token)',
      count: 1,
    });
  }

  return { hasSensitiveData: findings.length > 0, findings };
}

/**
 * Replaces detected sensitive patterns with bracketed redaction markers.
 * @param {string} text
 * @returns {string}
 */
export function redactSensitiveText(text = '') {
  const value = String(text || '');
  if (!value) return '';
  return value
    .replace(UPI_RE, '[REDACTED-UPI]')
    .replace(EMAIL_RE, '[REDACTED-EMAIL]')
    .replace(PAN_RE, '[REDACTED-PAN]')
    .replace(IFSC_RE, '[REDACTED-IFSC]')
    .replace(BANK_ACCOUNT_RE, '[REDACTED-ACCOUNT]')
    .replace(AADHAAR_RE, '[REDACTED-AADHAAR]')
    .replace(MOBILE_RE, '[REDACTED-PHONE]');
}

/**
 * Masks user-entered licence, batch, invoice, or acknowledgement references so
 * only the trailing characters remain visible in saved drafts or exports.
 * @param {string} raw
 * @param {number} keepTail
 * @returns {string}
 */
export function maskReferenceCode(raw = '', keepTail = 4) {
  const cleaned = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const tailSize = Math.max(2, Math.min(6, Math.floor(Number(keepTail) || 4)));
  if (cleaned.length <= tailSize) {
    return '*'.repeat(cleaned.length);
  }
  const hiddenLen = Math.min(12, Math.max(3, cleaned.length - tailSize));
  return `${'*'.repeat(hiddenLen)}${cleaned.slice(-tailSize)}`;
}

/**
 * Sanitizes a complaint draft before saving to localStorage or exporting.
 * @param {object} draft
 * @returns {{ sanitized: object, redactionApplied: boolean, findings: Array<object> }}
 */
export function sanitizeDraftForLocalStorage(draft = {}) {
  const combined = [
    draft.district,
    draft.shopLabel,
    draft.productName,
    draft.summary,
    draft.licenceRef,
    draft.batchOrLot,
    draft.acknowledgementRef,
  ]
    .filter(Boolean)
    .join(' | ');

  const scan = scanSensitiveInput(combined);

  const sanitized = {
    id: String(draft.id || '').slice(0, 64),
    stateCode: String(draft.stateCode || '').trim().slice(0, 24),
    district: redactSensitiveText(String(draft.district || '').trim()).slice(0, 80),
    inputType: ['seeds', 'fertilizers', 'both'].includes(draft.inputType)
      ? draft.inputType
      : 'fertilizers',
    categoryId: String(draft.categoryId || '').trim().slice(0, 48),
    shopLabel: redactSensitiveText(String(draft.shopLabel || '').trim()).slice(0, 80),
    productName: redactSensitiveText(String(draft.productName || '').trim()).slice(0, 100),
    licenceRefMasked: maskReferenceCode(draft.licenceRef, 4),
    batchOrLotMasked: maskReferenceCode(draft.batchOrLot, 4),
    acknowledgementRefMasked: maskReferenceCode(draft.acknowledgementRef, 4),
    receiptGiven: String(draft.receiptGiven || 'unknown').slice(0, 24),
    incidentDate: String(draft.incidentDate || '').trim().slice(0, 10),
    listedPrice:
      draft.listedPrice === '' || draft.listedPrice === null || draft.listedPrice === undefined
        ? ''
        : Number(draft.listedPrice),
    chargedPrice:
      draft.chargedPrice === '' || draft.chargedPrice === null || draft.chargedPrice === undefined
        ? ''
        : Number(draft.chargedPrice),
    summary: redactSensitiveText(String(draft.summary || '').trim()).slice(0, 1000),
    checkedEvidence: Array.isArray(draft.checkedEvidence)
      ? [...new Set(draft.checkedEvidence.map((item) => String(item).slice(0, 64)))]
      : [],
    checkedPackageItems: Array.isArray(draft.checkedPackageItems)
      ? [...new Set(draft.checkedPackageItems.map((item) => String(item).slice(0, 64)))]
      : [],
    redactionApplied: scan.hasSensitiveData,
    savedAt: String(draft.savedAt || '').slice(0, 32),
  };

  return {
    sanitized,
    redactionApplied: scan.hasSensitiveData,
    findings: scan.findings,
  };
}

/**
 * Escapes a single CSV cell and neutralizes spreadsheet formula injection prefixes.
 * @param {unknown} value
 * @returns {string}
 */
export function csvCell(value) {
  let str = String(value ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}
