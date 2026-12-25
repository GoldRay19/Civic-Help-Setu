/**
 * Privacy-by-default redaction and safe local storage helpers for Issue #5482.
 *
 * - Redacts household identifiers (Aadhaar, consumer/application IDs, door/house numbers,
 *   phones, emails, meter serials) and payment details (cards, bank accounts, IFSC,
 *   UPI IDs, UTR/receipt references, OTP/PIN phrases) by default.
 * - Blocks raw forbidden secrets (Aadhaar, OTPs, CVVs, PINs, passwords, full card numbers)
 *   from being persisted to localStorage.
 */

export const STORAGE_KEY = 'civic-help-setu.water-connection-restoration.v1';

const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const CARD_REGEX = /\b(?:\d[ -]?){13,19}\b/g;
const UPI_REGEX = /\b[a-zA-Z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|sbi|icici|hdfcbank|kotak|fbl|jio|pnb)\b/gi;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_REGEX = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const IFSC_REGEX = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const BANK_REF_REGEX = /\b(?:UTR|IMPS|NEFT|RTGS|TXN|RCPT|DMD)[\s:#-]*[A-Z0-9-]{5,}\b/gi;
const ACCOUNT_LABEL_REGEX = /\b(?:acct?|account|a\/c|card|otp|pin|cvv|pass(?:word)?)\s*(?:no\.?|number|#|:|\*)*\s*[*xX]*\d{3,18}\b/gi;
const FORBIDDEN_KEYWORD_REGEX = /\b(?:otp|cvv|mpin|password)\b\s*[:=-]?\s*[A-Za-z0-9@#]{3,}/i;
const HOUSE_ADDR_PREFIX_REGEX = /\b(?:house|door|flat|plot|bungalow|apt|apartment|unit)\s*(?:no\.?|number|#)?\s*[A-Za-z0-9/-]+/gi;
const LONG_DIGITS_REGEX = /\b\d{9,18}\b/g;

/**
 * Mask a structured identifier leaving only the last 4 visible characters.
 */
export function maskIdentifier(value, { label = 'REDACTED', keepLast = 4 } = {}) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const compact = raw.replace(/\s+/g, '');
  if (compact.length <= keepLast) {
    return `[${label}:****]`;
  }
  return `[${label}:****${compact.slice(-keepLast)}]`;
}

/**
 * Mask a household address/door reference while keeping optional generic locality words.
 */
export function redactHouseholdIdentifier(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  // Redact explicit house/door/flat/plot numbers first; if the whole string is short or an ID, mask fully.
  const replaced = raw
    .replace(HOUSE_ADDR_PREFIX_REGEX, '[HOUSEHOLD-ID REDACTED]')
    .replace(AADHAAR_REGEX, '[AADHAAR REDACTED]')
    .replace(PHONE_REGEX, '[PHONE REDACTED]')
    .replace(EMAIL_REGEX, '[EMAIL REDACTED]');

  if (replaced === raw) {
    return maskIdentifier(raw, { label: 'HOUSEHOLD-ID', keepLast: 0 });
  }
  return replaced;
}

/**
 * Mask a payment reference (receipt ID, UTR, UPI, bank account, card).
 */
export function redactPaymentDetail(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const sanitized = redactFreeText(raw);
  if (sanitized !== raw) {
    return sanitized;
  }
  return maskIdentifier(raw, { label: 'PAYMENT-REF', keepLast: 4 });
}

/**
 * Redact sensitive household identifiers and payment patterns inside free-text notes.
 */
export function redactFreeText(value) {
  const raw = String(value ?? '');
  if (!raw) return '';
  return raw
    .replace(AADHAAR_REGEX, '[AADHAAR REDACTED]')
    .replace(UPI_REGEX, '[UPI REDACTED]')
    .replace(EMAIL_REGEX, '[EMAIL REDACTED]')
    .replace(IFSC_REGEX, '[IFSC REDACTED]')
    .replace(CARD_REGEX, (match) => {
      const digits = match.replace(/\D/g, '');
      return digits.length >= 13 && digits.length <= 19 ? '[CARD REDACTED]' : match;
    })
    .replace(PHONE_REGEX, '[PHONE REDACTED]')
    .replace(BANK_REF_REGEX, (match) => {
      const tail = match.replace(/\s+/g, '').slice(-4);
      return `[PAYMENT-REF:****${tail}]`;
    })
    .replace(ACCOUNT_LABEL_REGEX, '[PAYMENT/SECRET REDACTED]')
    .replace(HOUSE_ADDR_PREFIX_REGEX, '[HOUSEHOLD-ID REDACTED]')
    .replace(LONG_DIGITS_REGEX, (match) => `[NUMBER-REDACTED:****${match.slice(-4)}]`);
}

/**
 * Detect whether a case or set of text inputs contains potentially sensitive household
 * or payment patterns. Flags `hasHardSecret` for Aadhaar / card / OTP / password patterns.
 */
export function detectSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? {});
  const findings = [];
  let hasHardSecret = false;

  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) {
    findings.push('12-digit identifier (possible Aadhaar number)');
    hasHardSecret = true;
  }
  if (FORBIDDEN_KEYWORD_REGEX.test(text)) {
    findings.push('OTP / PIN / CVV / password phrase');
    hasHardSecret = true;
  }
  if (/\b(?:\d[ -]?){13,19}\b/.test(text)) {
    const matches = text.match(/\b(?:\d[ -]?){13,19}\b/g) || [];
    if (matches.some((m) => m.replace(/\D/g, '').length >= 13)) {
      findings.push('Possible payment card number');
      hasHardSecret = true;
    }
  }
  if (/\b[a-zA-Z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|sbi|icici|hdfcbank|kotak|fbl|jio|pnb)\b/i.test(text)) {
    findings.push('UPI ID');
  }
  if (/\b[A-Z]{4}0[A-Z0-9]{6}\b/.test(text)) {
    findings.push('IFSC code');
  }
  if (/(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/.test(text)) {
    findings.push('Phone number');
  }
  if (/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(text)) {
    findings.push('Email address');
  }

  return {
    detected: findings.length > 0,
    hasHardSecret,
    findings,
  };
}

/**
 * Produce a redacted copy of a case record suitable for default display, export,
 * and safe offline sharing.
 */
export function redactCaseRecord(caseData) {
  if (!caseData || typeof caseData !== 'object') return caseData;
  return {
    ...caseData,
    householdRef: redactHouseholdIdentifier(caseData.householdRef),
    applicationRef: maskIdentifier(caseData.applicationRef, { label: 'APP-ID', keepLast: 4 }),
    consumerRef: maskIdentifier(caseData.consumerRef, { label: 'CONSUMER-ID', keepLast: 4 }),
    caseNotes: redactFreeText(caseData.caseNotes),
    milestones: (caseData.milestones || []).map((m) => ({
      ...m,
      reference: maskIdentifier(m.reference, { label: 'REF', keepLast: 4 }),
      notes: redactFreeText(m.notes),
    })),
    documents: (caseData.documents || []).map((d) => ({
      ...d,
      notes: redactFreeText(d.notes),
    })),
    inspections: (caseData.inspections || []).map((insp) => ({
      ...insp,
      observation: redactFreeText(insp.observation),
      followUpAction: redactFreeText(insp.followUpAction),
    })),
    rejections: (caseData.rejections || []).map((rej) => ({
      ...rej,
      statedReason: redactFreeText(rej.statedReason),
      notes: redactFreeText(rej.notes),
    })),
    fees: (caseData.fees || []).map((fee) => ({
      ...fee,
      receiptRef: redactPaymentDetail(fee.receiptRef),
      paymentMethod: redactPaymentDetail(fee.paymentMethod),
      notes: redactFreeText(fee.notes),
    })),
    handoffs: (caseData.handoffs || []).map((h) => ({
      ...h,
      handoverDocRef: maskIdentifier(h.handoverDocRef, { label: 'HO-REF', keepLast: 4 }),
      openItems: redactFreeText(h.openItems),
      notes: redactFreeText(h.notes),
    })),
  };
}

let memoryStore = null;

function getSafeStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = `${STORAGE_KEY}.__probe`;
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSavedCase() {
  const storage = getSafeStorage();
  if (!storage) return memoryStore;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Persist a redacted-by-default case snapshot locally on the user's device.
 * Refuses to store unredacted forbidden secrets (Aadhaar / OTP / password / card number).
 */
export function saveCaseLocally(caseData) {
  const safeSnapshot = redactCaseRecord(caseData);
  const check = detectSensitiveData(safeSnapshot);
  if (check.hasHardSecret) {
    return { saved: false, reason: 'hard_secret_blocked', findings: check.findings };
  }
  memoryStore = safeSnapshot;
  const storage = getSafeStorage();
  if (!storage) {
    return { saved: true, storageMode: 'memory' };
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(safeSnapshot));
    return { saved: true, storageMode: 'localStorage' };
  } catch {
    return { saved: true, storageMode: 'memory' };
  }
}

export function clearSavedCase() {
  memoryStore = null;
  const storage = getSafeStorage();
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
  }
}
