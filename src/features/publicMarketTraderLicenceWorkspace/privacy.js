/**
 * @file privacy.js
 * @description Deterministic privacy detection, redaction of personal, bank, and
 * tax identifiers, safe HTTPS official URL checks, deep-strip object sanitization,
 * and formula-injection-safe CSV escaping for exports (#5509).
 */

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const AADHAAR_COMPACT_RE = /\b\d{12}\b/g;
const GSTIN_RE = /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/gi;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const TAN_RE = /\b[A-Z]{4}\d{5}[A-Z]\b/gi;
const VOTER_ID_RE = /\b[A-Z]{3}\d{7}\b/gi;
const PASSPORT_RE = /\b[A-PR-WY][1-9]\d{6}\b/gi;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi;
const UPI_RE = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi|icici|hdfc)\b/gi;
const BANK_ACCOUNT_RE = /\b\d{9,18}\b/g;
const SECRET_RE = /\b(?:otp|passcode|password|pin|auth_?token|secret)\b\s*[:=]\s*\S+/gi;

const LABELED_TAX_ID_RE =
  /\b(GSTIN|GST\s*No\.?|PAN|TAN|TIN|VAT\s*No\.?|PTIN|Tax\s*ID|Assessment\s*Tax\s*No\.?)\s*(?:[:=#-]\s*|\s+(?=[A-Z0-9/-]*\d))([A-Z0-9/-]{6,20})/gi;

const LABELED_BANK_REF_RE =
  /\b(A\/c|Account\s*(?:No\.?|Number)?|Bank\s*Account|IFSC|UTR|Cheque\s*No\.?)\s*(?:[:=#-]\s*|\s+(?=[A-Z0-9-]*\d))([A-Z0-9-]{6,22})/gi;

const LABELED_PERSONAL_RE =
  /\b(Trader(?:\s+Name)?|Proprietor(?:\s+Name)?|Applicant(?:\s+Name)?|Owner(?:\s+Name)?|Representative(?:\s+Name)?|Father(?:'s)?\s+Name|Spouse(?:'s)?\s+Name|Residential\s+Address|Home\s+Address)\s*[:=]\s*(?!\[REDACTED)([^\n,;]+)/gi;

const RELATION_CUE_RE =
  /\b(s\/o|d\/o|w\/o|c\/o|son\s+of|daughter\s+of|wife\s+of|husband\s+of)\s+([A-Za-z][A-Za-z.\s]{1,40}?)(?=\s*(?:[,.;\n]|$))/gi;

const HONORIFIC_NAME_RE =
  /\b(Shri|Smt\.?|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,3})/g;

const SPECIFIC_IDENTIFIER_RULES = [
  { key: 'secret', group: 'personal', regex: SECRET_RE, replacement: '[REDACTED-SECRET]' },
  { key: 'gstin', group: 'tax', regex: GSTIN_RE, replacement: '[REDACTED-GSTIN]' },
  { key: 'pan', group: 'tax', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'tan', group: 'tax', regex: TAN_RE, replacement: '[REDACTED-TAN]' },
  { key: 'upi', group: 'bank', regex: UPI_RE, replacement: '[REDACTED-UPI]' },
  { key: 'email', group: 'personal', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'ifsc', group: 'bank', regex: IFSC_RE, replacement: '[REDACTED-IFSC]' },
  { key: 'aadhaar_spaced', group: 'personal', regex: AADHAAR_SPACED_RE, replacement: '[REDACTED-AADHAAR]' },
  { key: 'voter_id', group: 'personal', regex: VOTER_ID_RE, replacement: '[REDACTED-VOTER-ID]' },
  { key: 'passport', group: 'personal', regex: PASSPORT_RE, replacement: '[REDACTED-PASSPORT]' },
];

const GENERIC_NUMERIC_RULES = [
  { key: 'aadhaar_compact', group: 'personal', regex: AADHAAR_COMPACT_RE, replacement: '[REDACTED-AADHAAR]' },
  { key: 'phone', group: 'personal', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'bank_account', group: 'bank', regex: BANK_ACCOUNT_RE, replacement: '[REDACTED-BANK-ACCOUNT]' },
];

const IDENTIFIER_RULES = [...SPECIFIC_IDENTIFIER_RULES, ...GENERIC_NUMERIC_RULES];

const SENSITIVE_FIELD_KEYS = new Set([
  'aadhaar',
  'aadhar',
  'pan',
  'gstin',
  'tan',
  'tin',
  'ptin',
  'taxid',
  'taxnumber',
  'personaltaxnote',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'upi',
  'utr',
  'phone',
  'mobile',
  'email',
  'residentialaddress',
  'homeaddress',
  'password',
  'otp',
]);

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isVerifiedOfficialGovUrl(url) {
  if (!isSafeHttpUrl(url)) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host.endsWith('.gov.in') || host.endsWith('.nic.in');
  } catch {
    return false;
  }
}

/**
 * Inspects text for personal, bank, and tax identifiers without modifying the input.
 */
export function inspectSensitiveIdentifiers(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) {
    return {
      hasSensitiveData: false,
      groups: [],
      categories: [],
    };
  }

  const categories = new Set();
  const groups = new Set();

  for (const rule of IDENTIFIER_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(raw)) {
      categories.add(rule.key);
      groups.add(rule.group);
    }
    rule.regex.lastIndex = 0;
  }

  LABELED_TAX_ID_RE.lastIndex = 0;
  if (LABELED_TAX_ID_RE.test(raw)) {
    categories.add('labeled_tax_id');
    groups.add('tax');
  }
  LABELED_TAX_ID_RE.lastIndex = 0;

  LABELED_BANK_REF_RE.lastIndex = 0;
  if (LABELED_BANK_REF_RE.test(raw)) {
    categories.add('labeled_bank_ref');
    groups.add('bank');
  }
  LABELED_BANK_REF_RE.lastIndex = 0;

  for (const re of [LABELED_PERSONAL_RE, RELATION_CUE_RE, HONORIFIC_NAME_RE]) {
    re.lastIndex = 0;
    if (re.test(raw)) {
      categories.add('personal_name_or_address');
      groups.add('personal');
    }
    re.lastIndex = 0;
  }

  return {
    hasSensitiveData: categories.size > 0,
    groups: [...groups],
    categories: [...categories],
  };
}

/**
 * Redacts personal, bank, and tax identifiers deterministically from free text.
 */
export function redactTextForExport(input, { knownPersonalNames = [] } = {}) {
  let out = String(input ?? '').trim();
  if (!out) return '';

  for (const rule of SPECIFIC_IDENTIFIER_RULES) {
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }

  // Apply labeled tax/bank patterns before generic numeric rules so labeled TIN/UTR/A/c keep their category
  LABELED_TAX_ID_RE.lastIndex = 0;
  out = out.replace(LABELED_TAX_ID_RE, (_, label) => `${label}: [REDACTED-TAX-ID]`);
  LABELED_TAX_ID_RE.lastIndex = 0;

  LABELED_BANK_REF_RE.lastIndex = 0;
  out = out.replace(LABELED_BANK_REF_RE, (_, label) => `${label}: [REDACTED-BANK-REF]`);
  LABELED_BANK_REF_RE.lastIndex = 0;

  for (const rule of GENERIC_NUMERIC_RULES) {
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }

  for (const candidate of knownPersonalNames) {
    const cleaned = String(candidate ?? '').replace(/\s*\(Sample\)\s*/gi, '').trim();
    if (cleaned.length >= 2) {
      const tokenRe = new RegExp(`\\b${escapeRegex(cleaned)}\\b`, 'gi');
      out = out.replace(tokenRe, '[REDACTED-NAME]');
    }
  }

  LABELED_PERSONAL_RE.lastIndex = 0;
  out = out.replace(LABELED_PERSONAL_RE, (_, label) => {
    if (/address/i.test(label)) return `${label}: [REDACTED-ADDRESS]`;
    return `${label}: [REDACTED-NAME]`;
  });
  LABELED_PERSONAL_RE.lastIndex = 0;

  RELATION_CUE_RE.lastIndex = 0;
  out = out.replace(RELATION_CUE_RE, (_, cue) => `${cue} [REDACTED-FAMILY-DETAIL]`);
  RELATION_CUE_RE.lastIndex = 0;

  HONORIFIC_NAME_RE.lastIndex = 0;
  out = out.replace(HONORIFIC_NAME_RE, '[REDACTED-NAME]');
  HONORIFIC_NAME_RE.lastIndex = 0;

  return out;
}

/**
 * Masks payment receipt / challan / notice references while retaining prefix and tail characters.
 */
export function maskDocumentReference(rawRef) {
  const cleaned = redactTextForExport(String(rawRef ?? '').trim());
  if (!cleaned) return 'REF-UNSPECIFIED';
  if (cleaned.includes('[REDACTED')) return cleaned;
  const parts = cleaned.split(/([/-])/);
  if (parts.length >= 3) {
    const lastIndex = parts.length - 1;
    return parts
      .map((seg, idx) => {
        if (seg === '/' || seg === '-') return seg;
        if (idx === 0 && /^[A-Za-z]{2,10}$/.test(seg)) return seg;
        if (idx === lastIndex && seg.length >= 2) return `***${seg.slice(-2)}`;
        return '***';
      })
      .join('');
  }
  if (cleaned.length <= 4) return '****';
  return `${cleaned.slice(0, 2)}***${cleaned.slice(-2)}`;
}

/**
 * Neutralizes CSV spreadsheet formula injection prefixes (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Recursively strips prohibited personal/bank/tax keys from arbitrary objects for JSON export.
 */
export function sanitizeExportObject(value, knownPersonalNames = []) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return redactTextForExport(value, { knownPersonalNames });
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeExportObject(item, knownPersonalNames));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (SENSITIVE_FIELD_KEYS.has(normalized)) {
        out[key] = '[REDACTED-IDENTIFIER]';
      } else {
        out[key] = sanitizeExportObject(val, knownPersonalNames);
      }
    }
    return out;
  }
  return value;
}

/**
 * Produces a redacted copy of a market trader case record safe for TXT/JSON/CSV exports.
 */
export function redactCaseForExport(caseRecord = {}) {
  const knownPersonalNames = [caseRecord.traderName].filter(
    (v) => typeof v === 'string' && v.trim().length >= 2,
  );
  const opts = { knownPersonalNames };
  const notice = caseRecord.renewalNotice || {};

  return {
    caseId: caseRecord.caseId || 'MKT-CASE-DRAFT',
    authorityId: caseRecord.authorityId || '',
    stallLabel: redactTextForExport(caseRecord.stallLabel || '', opts),
    claimedCategoryId: caseRecord.claimedCategoryId || '',
    assessmentCategoryId: caseRecord.assessmentCategoryId || '',
    periodStart: caseRecord.periodStart || '',
    periodEnd: caseRecord.periodEnd || '',
    renewalDueDate: caseRecord.renewalDueDate || '',
    renewalFilingDate: caseRecord.renewalFilingDate || '',
    traderName: caseRecord.traderName ? '[REDACTED-TRADER-NAME]' : '[NOT-ENTERED]',
    personalTaxNote: caseRecord.personalTaxNote ? '[REDACTED-PERSONAL-BANK-TAX-ID]' : '',
    redactionApplied: true,
    redactionNotice:
      'Personal, bank, and tax identifiers are automatically redacted in all workspace exports.',
    renewalNotice: {
      noticeRef: notice.noticeRef ? maskDocumentReference(notice.noticeRef) : 'Not entered',
      noticeDate: notice.noticeDate || '',
      assessmentBasis: redactTextForExport(notice.assessmentBasis || '', opts),
      demandedBaseRenewalInr: Math.max(0, Number(notice.demandedBaseRenewalInr) || 0),
      demandedCategoryChangeInr: Math.max(0, Number(notice.demandedCategoryChangeInr) || 0),
      demandedPenaltyInr: Math.max(0, Number(notice.demandedPenaltyInr) || 0),
      demandedArrearsInr: Math.max(0, Number(notice.demandedArrearsInr) || 0),
      conflictingCircularRef: redactTextForExport(notice.conflictingCircularRef || '', opts),
      missingPagesNoted: redactTextForExport(notice.missingPagesNoted || '', opts),
    },
    receipts: (Array.isArray(caseRecord.receipts) ? caseRecord.receipts : []).map((r) => ({
      ...r,
      receiptRef: maskDocumentReference(r.receiptRef),
      paymentMode: redactTextForExport(r.paymentMode || '', opts),
      notes: redactTextForExport(r.notes || '', opts),
    })),
    correspondence: (Array.isArray(caseRecord.correspondence) ? caseRecord.correspondence : []).map((c) => ({
      ...c,
      authorityDesk: redactTextForExport(c.authorityDesk || '', opts),
      referenceNo: maskDocumentReference(c.referenceNo),
      summary: redactTextForExport(c.summary || '', opts),
      status: redactTextForExport(c.status || '', opts),
    })),
    extraDocuments: (Array.isArray(caseRecord.extraDocuments) ? caseRecord.extraDocuments : []).map((d) => ({
      ...d,
      title: redactTextForExport(d.title || '', opts),
      referenceNo: maskDocumentReference(d.referenceNo),
      notes: redactTextForExport(d.notes || '', opts),
    })),
  };
}
