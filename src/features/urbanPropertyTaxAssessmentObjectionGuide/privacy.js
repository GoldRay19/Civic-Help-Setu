import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { sanitizePlainText, safeHttpUrl } from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // Property tax identifiers: PID / UPIC / PTIN / Assessment / Notice / SAS numbers
  [
    /\b(?:PID|UPIC|PTIN|SAS|ASSMT|ASM|NOTICE|CHALLAN|UTR|RRN|TXN|RCPT|REC|DEED|DOC|MUT)[-_:/#\s]*[A-Z0-9]{4,24}\b/gi,
    '[REDACTED_PROPERTY_REF]',
  ],
  // Long standalone alphanumeric payment/receipt references (10-22 digits)
  [/\b\d{10,22}\b/g, '[REDACTED_NUMBER]'],
  // Bank account labels
  [
    /\b(?:a\/c|acct|account|bank\s*no|account\s*no)\s*[:#-]?\s*[A-Z0-9-]{6,22}\b/gi,
    '[REDACTED_ACCOUNT]',
  ],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}\b/g, '[REDACTED_UPI]'],
  // OTP codes
  [/\b(?:OTP|one[\s-]?time[\s-]?password|verification\s*code)\s*[:#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Specific house/flat/door/plot numbers
  [
    /\b(?:flat|house|door|plot|unit|apt|apartment|h\.?\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{1,14}\b/gi,
    '[REDACTED_ADDRESS_UNIT]',
  ],
];

const DETECTION_CHECKS = [
  { label: 'Aadhaar-like 12-digit ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'PAN-like identifier', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { label: 'Phone number', regex: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}\b/ },
  { label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  {
    label: 'Property/notice/payment reference ID',
    regex: /\b(?:PID|UPIC|PTIN|SAS|CHALLAN|UTR|RRN|DEED|MUT)[-_:/#\s]*[A-Z0-9]{4,24}\b/i,
  },
  {
    label: 'OTP / verification code',
    regex: /\b(?:OTP|one[\s-]?time[\s-]?password)\s*[:#-]?\s*\d{4,8}\b/i,
  },
];

export function redactSensitiveText(input, { max = 3000, multiline = true } = {}) {
  const plain = sanitizePlainText(input, { max, multiline });
  if (!plain) return '';
  const baseRedacted = minimizeForExternal(plain);
  return EXTRA_SENSITIVE_PATTERNS.reduce(
    (acc, [pattern, replacement]) => acc.replace(pattern, replacement),
    baseRedacted,
  );
}

export function detectSensitiveData(input) {
  if (typeof input !== 'string' || !input.trim()) return [];
  const findings = [];
  for (const check of DETECTION_CHECKS) {
    if (check.regex.test(input)) {
      findings.push(check.label);
    }
  }
  return findings;
}

export function safeHttpsUrl(value) {
  const normalized = safeHttpUrl(value);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function escapeCsvCell(value) {
  const str = redactSensitiveText(value === null || value === undefined ? '' : String(value), {
    max: 1000,
    multiline: false,
  });
  const formulaNeutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaNeutralized.replaceAll('"', '""')}"`;
}

export function sanitizeCaseRecordForStorage(record) {
  if (!record || typeof record !== 'object') return null;
  return {
    id: sanitizePlainText(String(record.id || ''), { max: 80, multiline: false }),
    title: redactSensitiveText(record.title || '', { max: 140, multiline: false }),
    municipalityId: sanitizePlainText(String(record.municipalityId || ''), { max: 60, multiline: false }),
    applicantRole: record.applicantRole === 'authorised_representative' ? 'authorised_representative' : 'owner',
    workflow: sanitizePlainText(String(record.workflow || ''), { max: 60, multiline: false }),
    stage: sanitizePlainText(String(record.stage || 'draft_prepared'), { max: 40, multiline: false }),
    financialYear: sanitizePlainText(String(record.financialYear || ''), { max: 12, multiline: false }),
    note: redactSensitiveText(record.note || '', { max: 600, multiline: true }),
    createdAt: sanitizePlainText(String(record.createdAt || ''), { max: 40, multiline: false }),
  };
}
