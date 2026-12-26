/**
 * Privacy-by-default redaction and safe local storage helpers for Issues #5482 & #5502.
 *
 * - Redacts household identifiers (Aadhaar, PAN, consumer/application IDs, door/house numbers,
 *   phones, emails, meter serials) and payment details (cards, bank accounts, IFSC,
 *   UPI IDs, UTR/receipt references, OTP/PIN phrases) by default.
 * - Sanitizes user-entered URLs (HTTPS-only, strips credentials, query strings, and fragments).
 * - Blocks raw forbidden secrets (Aadhaar, PAN, OTPs, CVVs, PINs, passwords, full card numbers)
 *   from being persisted to localStorage.
 */

export const STORAGE_KEY = 'civic-help-setu.water-connection-restoration.v1';

const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_REGEX = /\b[A-Za-z]{5}\d{4}[A-Za-z]\b/g;
const CARD_REGEX = /\b(?:\d[ -]?){13,19}\b/g;
const UPI_REGEX =
  /\b[a-zA-Z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|sbi|icici|hdfcbank|axisbank|kotak|fbl|jio|pnb|indus|federal|barodampay|wa(?:axis|hdfcbank|icici|sbi)|payzapp|freecharge|amazonpay|slice|fam)\b/gi;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_REGEX = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const IFSC_REGEX = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const BANK_REF_REGEX = /\b(?:UTR|IMPS|NEFT|RTGS|TXN|RCPT|DMD)[\s:#-]*[A-Z0-9-]{5,}\b/gi;
const ACCOUNT_LABEL_REGEX = /\b(?:acct?|account|a\/c|card|otp|pin|cvv|pass(?:word)?)\s*(?:no\.?|number|#|:|\*)*\s*[*xX]*\d{3,18}\b/gi;
const FORBIDDEN_KEYWORD_REPLACE_REGEX = /\b(?:otp|cvv|mpin|password)\b\s*[:=-]?\s*[A-Za-z0-9@#*_!.-]{3,}/gi;
const FORBIDDEN_KEYWORD_TEST_REGEX = /\b(?:otp|cvv|mpin|password)\b\s*[:=-]?\s*[A-Za-z0-9@#*_!.-]{3,}/i;
const HOUSE_ADDR_PREFIX_REGEX =
  /\b(?:house|door|flat|plot|bungalow|apt|apartment|unit)\s*(?:(?:no\.?|number|#)\s*[A-Za-z0-9/-]+|(?:[A-Z]-?\d+[A-Za-z0-9/-]*|[A-Za-z]?\d+[A-Za-z0-9/-]*))\b/gi;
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
 * Sanitize a user-entered external URL: require HTTPS and strip credentials,
 * query parameters, and fragments before storing or rendering.
 */
export function sanitizeSourceUrl(rawUrl) {
  const value = String(rawUrl ?? '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return '';
    parsed.username = '';
    parsed.password = '';
    parsed.search = '';
    parsed.hash = '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Redact sensitive household identifiers and payment patterns inside free-text notes.
 */
export function redactFreeText(value) {
  const raw = String(value ?? '');
  if (!raw) return '';
  return raw
    .replace(AADHAAR_REGEX, '[AADHAAR REDACTED]')
    .replace(PAN_REGEX, '[PAN REDACTED]')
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
    .replace(FORBIDDEN_KEYWORD_REPLACE_REGEX, '[SECRET REDACTED]')
    .replace(ACCOUNT_LABEL_REGEX, '[PAYMENT/SECRET REDACTED]')
    .replace(HOUSE_ADDR_PREFIX_REGEX, '[HOUSEHOLD-ID REDACTED]')
    .replace(LONG_DIGITS_REGEX, (match) => `[NUMBER-REDACTED:****${match.slice(-4)}]`);
}

/**
 * Detect whether a case or set of text inputs contains potentially sensitive household
 * or payment patterns. Flags `hasHardSecret` for Aadhaar / PAN / card / OTP / password patterns.
 */
export function detectSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? {});
  const findings = [];
  let hasHardSecret = false;

  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) {
    findings.push('12-digit identifier (possible Aadhaar number)');
    hasHardSecret = true;
  }
  if (/\b[A-Za-z]{5}\d{4}[A-Za-z]\b/.test(text)) {
    findings.push('PAN number pattern');
    hasHardSecret = true;
  }
  if (FORBIDDEN_KEYWORD_TEST_REGEX.test(text)) {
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
  if (
    /\b[a-zA-Z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|apl|sbi|icici|hdfcbank|axisbank|kotak|fbl|jio|pnb|indus|federal|barodampay|wa(?:axis|hdfcbank|icici|sbi)|payzapp|freecharge|amazonpay|slice|fam)\b/i.test(
      text
    )
  ) {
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
    title: redactFreeText(caseData.title),
    localityLabel: redactFreeText(caseData.localityLabel),
    propertyCategory: redactFreeText(caseData.propertyCategory),
    householdRef: redactHouseholdIdentifier(caseData.householdRef),
    applicationRef: maskIdentifier(caseData.applicationRef, { label: 'APP-ID', keepLast: 4 }),
    consumerRef: maskIdentifier(caseData.consumerRef, { label: 'CONSUMER-ID', keepLast: 4 }),
    caseNotes: redactFreeText(caseData.caseNotes),
    actors: (Array.isArray(caseData.actors) ? caseData.actors : []).map((a) => ({
      ...a,
      name: redactFreeText(a.name),
      role: redactFreeText(a.role),
      referenceChannel: redactFreeText(a.referenceChannel),
    })),
    milestones: (Array.isArray(caseData.milestones) ? caseData.milestones : []).map((m) => ({
      ...m,
      title: redactFreeText(m.title),
      reference: maskIdentifier(m.reference, { label: 'REF', keepLast: 4 }),
      notes: redactFreeText(m.notes),
    })),
    documents: (Array.isArray(caseData.documents) ? caseData.documents : []).map((d) => ({
      ...d,
      name: redactFreeText(d.name),
      requestedBy: redactFreeText(d.requestedBy),
      notes: redactFreeText(d.notes),
    })),
    inspections: (Array.isArray(caseData.inspections) ? caseData.inspections : []).map((insp) => ({
      ...insp,
      inspectorRole: redactFreeText(insp.inspectorRole),
      observation: redactFreeText(insp.observation),
      followUpAction: redactFreeText(insp.followUpAction),
      evidenceTag: redactFreeText(insp.evidenceTag),
    })),
    rejections: (Array.isArray(caseData.rejections) ? caseData.rejections : []).map((rej) => ({
      ...rej,
      authority: redactFreeText(rej.authority),
      statedReason: redactFreeText(rej.statedReason),
      policyCited: redactFreeText(rej.policyCited),
      notes: redactFreeText(rej.notes),
    })),
    fees: (Array.isArray(caseData.fees) ? caseData.fees : []).map((fee) => ({
      ...fee,
      label: redactFreeText(fee.label),
      payee: redactFreeText(fee.payee),
      receiptRef: redactPaymentDetail(fee.receiptRef),
      paymentMethod: redactPaymentDetail(fee.paymentMethod),
      notes: redactFreeText(fee.notes),
    })),
    handoffs: (Array.isArray(caseData.handoffs) ? caseData.handoffs : []).map((h) => ({
      ...h,
      handoverDocRef: maskIdentifier(h.handoverDocRef, { label: 'HO-REF', keepLast: 4 }),
      openItems: redactFreeText(h.openItems),
      notes: redactFreeText(h.notes),
    })),
    customSources: (Array.isArray(caseData.customSources) ? caseData.customSources : []).map((src) => ({
      ...src,
      title: redactFreeText(src.title),
      authority: redactFreeText(src.authority),
      sourceUrl: sanitizeSourceUrl(src.sourceUrl),
    })),
  };
}

/**
 * Normalize an untrusted or locally stored case record against a clean fallback shape
 * so missing arrays or legacy snapshots cannot crash UI rendering.
 */
export function normalizeLoadedCase(raw, fallbackCase) {
  if (!raw || typeof raw !== 'object') return fallbackCase;
  const base = fallbackCase || {};
  return {
    ...base,
    ...raw,
    trackStatuses: {
      ...(base.trackStatuses || {}),
      ...(raw.trackStatuses && typeof raw.trackStatuses === 'object' ? raw.trackStatuses : {}),
    },
    actors: Array.isArray(raw.actors) ? raw.actors : base.actors || [],
    handoffs: Array.isArray(raw.handoffs) ? raw.handoffs : [],
    milestones: Array.isArray(raw.milestones) ? raw.milestones : [],
    documents: Array.isArray(raw.documents) ? raw.documents : [],
    inspections: Array.isArray(raw.inspections) ? raw.inspections : [],
    rejections: Array.isArray(raw.rejections) ? raw.rejections : [],
    fees: Array.isArray(raw.fees) ? raw.fees : [],
    customSources: Array.isArray(raw.customSources) ? raw.customSources : [],
    checkedEvidenceIds: Array.isArray(raw.checkedEvidenceIds) ? raw.checkedEvidenceIds : [],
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
