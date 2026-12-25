/**
 * @file privacy.js
 * @description Deterministic masking and redaction helpers for identity and bank details
 * in exports, JSON dossiers, and printable case summaries (#5480).
 */

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const UPI_PATTERN = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|sbi|hdfcbank|icici|barodampay|kotak|fbl|indus)\b/gi;
const PAN_PATTERN = /\b([A-Z]{5})([0-9]{4})([A-Z])\b/gi;
const IFSC_PATTERN = /\b([A-Z]{4}0)([A-Z0-9]{6})\b/gi;
const AADHAAR_SPACED_PATTERN = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_PATTERN = /\b(\d{8})(\d{4})\b/g;
const LABELED_BANK_PATTERN =
  /((?:a\/c|acct|account|bank(?:\s+account|\s+no\.?)?|folio)\s*(?:no\.?|number|ref|#|:|-)?\s*)([A-Z0-9-]{6,22})/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const VOTER_ID_PATTERN = /\b([A-Z]{3})(\d{4})(\d{3})\b/gi;

/**
 * Masks a structured identity/document value while keeping at most the last 4 characters.
 * @param {string} value
 * @returns {string}
 */
export function maskIdentityValue(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const compact = raw.replace(/[\s-]/g, '');
  if (compact.length <= 4) return 'XXXX';
  const tail = compact.slice(-4);
  return `XXXX-XXXX-${tail}`;
}

/**
 * Masks a structured bank account number, preserving only the last 4 digits.
 * @param {string} value
 * @returns {string}
 */
export function maskBankAccountValue(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const compact = raw.replace(/[\s-]/g, '');
  if (compact.length <= 4) return '****';
  return `****${compact.slice(-4)}`;
}

/**
 * Masks an IFSC code (keeps bank prefix + last 2 characters).
 * @param {string} value
 * @returns {string}
 */
export function maskIfscValue(value) {
  const raw = String(value ?? '').trim().toUpperCase();
  if (!raw) return '';
  if (raw.length <= 5) return 'XXXXX';
  return `${raw.slice(0, 4)}0XXXX${raw.slice(-2)}`;
}

/**
 * Masks a phone number while keeping the last 2 digits.
 * @param {string} value
 * @returns {string}
 */
export function maskPhoneValue(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return 'XXXXXX';
  return `XXXXXX${digits.slice(-2)}`;
}

/**
 * Masks an email address.
 * @param {string} value
 * @returns {string}
 */
export function maskEmailValue(value) {
  const raw = String(value ?? '').trim();
  if (!raw || !raw.includes('@')) return raw ? '[redacted-email]' : '';
  const [local, domain] = raw.split('@');
  const head = local ? local[0] : '*';
  return `${head}***@${domain}`;
}

/**
 * Redacts identity, bank, IFSC, UPI, email, and phone patterns inside free text.
 * Returns both the sanitized text and the count of redactions applied.
 *
 * @param {string} input
 * @returns {{ text: string, redactionCount: number, categories: string[] }}
 */
export function redactSensitiveText(input) {
  let text = String(input ?? '');
  if (!text) return { text: '', redactionCount: 0, categories: [] };

  let redactionCount = 0;
  const categories = new Set();

  const replaceWith = (pattern, category, replacer) => {
    text = text.replace(pattern, (...args) => {
      redactionCount += 1;
      categories.add(category);
      return typeof replacer === 'function' ? replacer(...args) : replacer;
    });
  };

  replaceWith(UPI_PATTERN, 'upi', '[masked-upi]');
  replaceWith(EMAIL_PATTERN, 'email', (m) => maskEmailValue(m));
  replaceWith(AADHAAR_SPACED_PATTERN, 'identity', (m) => {
    const digits = m.replace(/\D/g, '');
    return `XXXX-XXXX-${digits.slice(-4)}`;
  });
  replaceWith(LABELED_BANK_PATTERN, 'bank', (_, prefix, acct) => {
    return `${prefix}${maskBankAccountValue(acct)}`;
  });
  replaceWith(IFSC_PATTERN, 'ifsc', (_, head, tail) => `${head}XXXX${tail.slice(-2)}`);
  replaceWith(PAN_PATTERN, 'identity', (_, _p, _d, end) => `XXXXX-XXXX-${end.toUpperCase()}`);
  replaceWith(VOTER_ID_PATTERN, 'identity', (_, prefix, _m, tail) => `${prefix}XXXX${tail}`);
  replaceWith(PHONE_PATTERN, 'phone', (m) => maskPhoneValue(m));
  replaceWith(AADHAAR_COMPACT_PATTERN, 'identity', (_, _head, tail) => `XXXX-XXXX-${tail}`);

  return {
    text,
    redactionCount,
    categories: Array.from(categories),
  };
}

/**
 * Validates that a URL uses http: or https: before rendering as a link.
 * @param {string} url
 * @returns {boolean}
 */
export function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(String(url ?? '').trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Returns a deep-masked copy of a case record safe for export or masked printing.
 * Identity and bank details are always replaced with masked tokens.
 *
 * @param {Object} caseData
 * @returns {{ maskedCase: Object, totalRedactions: number, redactedCategories: string[] }}
 */
export function maskCaseForExport(caseData = {}) {
  let totalRedactions = 0;
  const catSet = new Set();

  const trackField = (raw, maskedValue, category) => {
    if (String(raw ?? '').trim()) {
      totalRedactions += 1;
      catSet.add(category);
    }
    return maskedValue;
  };

  const trackText = (value) => {
    const result = redactSensitiveText(value);
    totalRedactions += result.redactionCount;
    result.categories.forEach((c) => catSet.add(c));
    return result.text;
  };

  const maskedEvidenceNotes = {};
  Object.entries(caseData.evidenceNotes || {}).forEach(([key, value]) => {
    maskedEvidenceNotes[key] = trackText(value);
  });

  const maskedTimeline = (caseData.timelineEntries || []).map((entry) => ({
    ...entry,
    authority: trackText(entry.authority),
    reference: trackText(entry.reference),
    notes: trackText(entry.notes),
  }));

  const maskedCase = {
    ...caseData,
    caseTitle: trackText(caseData.caseTitle),
    applicantLabel: trackText(caseData.applicantLabel),
    municipality: trackText(caseData.municipality),
    wardOrLocality: trackText(caseData.wardOrLocality),
    localNoticeSummary: trackText(caseData.localNoticeSummary),
    notes: trackText(caseData.notes),
    identityRef: trackField(caseData.identityRef, maskIdentityValue(caseData.identityRef), 'identity'),
    bankAccountRef: trackField(
      caseData.bankAccountRef,
      maskBankAccountValue(caseData.bankAccountRef),
      'bank',
    ),
    bankIfscRef: trackField(caseData.bankIfscRef, maskIfscValue(caseData.bankIfscRef), 'ifsc'),
    contactPhone: trackField(caseData.contactPhone, maskPhoneValue(caseData.contactPhone), 'phone'),
    contactEmail: trackField(caseData.contactEmail, maskEmailValue(caseData.contactEmail), 'email'),
    evidenceNotes: maskedEvidenceNotes,
    timelineEntries: maskedTimeline,
  };

  return {
    maskedCase,
    totalRedactions,
    redactedCategories: Array.from(catSet),
  };
}
