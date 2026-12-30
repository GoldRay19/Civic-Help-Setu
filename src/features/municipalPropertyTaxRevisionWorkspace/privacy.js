import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, safeMailtoHref, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

export const ROLES = Object.freeze({
  CITIZEN: 'citizen',
  REVIEWER: 'reviewer',
  ADMIN: 'admin',
});

export const PERMISSIONS = Object.freeze({
  SUBMIT_PUBLIC_UPDATE: 'submit_public_update',
  REVIEW_SUBMISSION: 'review_submission',
  FLAG_DUPLICATE: 'flag_duplicate',
  REQUEST_CLARIFICATION: 'request_clarification',
  APPROVE_GUIDANCE: 'approve_guidance',
  REJECT_SUBMISSION: 'reject_submission',
  REOPEN_REVIEW: 'reopen_review',
});

const ROLE_PERMISSION_MAP = Object.freeze({
  [ROLES.CITIZEN]: new Set([PERMISSIONS.SUBMIT_PUBLIC_UPDATE]),
  [ROLES.REVIEWER]: new Set([
    PERMISSIONS.SUBMIT_PUBLIC_UPDATE,
    PERMISSIONS.REVIEW_SUBMISSION,
    PERMISSIONS.FLAG_DUPLICATE,
    PERMISSIONS.REQUEST_CLARIFICATION,
    PERMISSIONS.REJECT_SUBMISSION,
  ]),
  [ROLES.ADMIN]: new Set(Object.values(PERMISSIONS)),
});

export const FORBIDDEN_SENSITIVE_KEYS = Object.freeze([
  'aadhaar',
  'aadhar',
  'pan',
  'phone',
  'mobile',
  'email',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'otp',
  'password',
  'pid',
  'upic',
  'ptin',
  'sasNumber',
  'khataNumber',
  'deedNumber',
  'saleDeed',
  'ownerFullName',
  'citizenName',
  'homeAddress',
  'streetAddress',
  'flatNumber',
  'houseNumber',
  'doorNumber',
  'taxReceiptNumber',
]);

const EXTRA_REDACTION_PATTERNS = [
  // Property tax & municipal identifiers (PID / UPIC / PTIN / SAS / Khata / Deed / Challan / Receipt)
  [
    /\b(?:PID|UPIC|PTIN|SAS|ASSMT|ASM|KHATA|DEED|MUT|CHALLAN|UTR|RRN|TXN|RCPT|REC)[-_:/#\s]*[A-Z0-9]{4,24}\b/gi,
    '[REDACTED_PROPERTY_REF]',
  ],
  // Standalone long payment / assessment digit sequences (10-22 digits)
  [/\b\d{10,22}\b/g, '[REDACTED_NUMBER]'],
  // Bank account references
  [
    /\b(?:a\/c|acct|account|bank\s*no|account\s*no)\s*[:#-]?\s*[A-Z0-9-]{6,22}\b/gi,
    '[REDACTED_ACCOUNT]',
  ],
  // IFSC codes
  [/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]'],
  // UPI handles
  [/\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}\b/g, '[REDACTED_UPI]'],
  // OTP / verification codes
  [/\b(?:OTP|one[\s-]?time[\s-]?password|verification\s*code)\s*[:#-]?\s*\d{4,8}\b/gi, '[REDACTED_OTP]'],
  // Specific flat/house/door/plot numbers (must contain a digit so prose like "house tax" or "unit area" is ignored)
  [
    /\b(?:flat|house|door|plot|unit|apt|apartment|h\.?\s*no\.?)\s*[:#-]?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{1,14}\b/gi,
    '[REDACTED_ADDRESS_UNIT]',
  ],
];

const SENSITIVE_DETECTION_CHECKS = [
  { label: 'Aadhaar-like 12-digit ID', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { label: 'PAN-like identifier', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { label: 'Phone number', regex: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/ },
  { label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}\b/ },
  { label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  {
    label: 'Property / receipt / deed reference ID',
    regex: /\b(?:PID|UPIC|PTIN|SAS|ASSMT|KHATA|DEED|MUT|CHALLAN|UTR|RRN|RCPT)[-_:/#\s]*[A-Z0-9]{4,24}\b/i,
  },
  {
    label: 'Specific house / flat / plot unit',
    regex: /\b(?:flat|house|door|plot|unit|apt|apartment|h\.?\s*no\.?)\s*[:#-]?\s*(?=[A-Z0-9/-]*\d)[A-Z0-9/-]{1,14}\b/i,
  },
  {
    label: 'OTP / verification code',
    regex: /\b(?:OTP|one[\s-]?time[\s-]?password)\s*[:#-]?\s*\d{4,8}\b/i,
  },
];

export function redactSensitiveText(input, { max = 3000, multiline = true } = {}) {
  const plain = sanitizePlainText(input, { max, multiline });
  if (!plain) return '';
  const base = minimizeForExternal(plain);
  return EXTRA_REDACTION_PATTERNS.reduce(
    (acc, [pattern, replacement]) => acc.replace(pattern, replacement),
    base,
  );
}

export function detectSensitiveData(input) {
  if (typeof input !== 'string' || !input.trim()) return [];
  const findings = [];
  for (const check of SENSITIVE_DETECTION_CHECKS) {
    if (check.regex.test(input)) {
      findings.push(check.label);
    }
  }
  return findings;
}

export function findForbiddenSensitiveKeys(value, path = '', depth = 0) {
  if (!value || typeof value !== 'object' || depth > 5) return [];
  const forbiddenLower = new Set(FORBIDDEN_SENSITIVE_KEYS.map((key) => key.toLowerCase()));
  const hits = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...findForbiddenSensitiveKeys(item, `${path}[${index}]`, depth + 1));
    });
    return hits;
  }
  for (const [key, nested] of Object.entries(value)) {
    const currentPath = path ? `${path}.${key}` : key;
    if (forbiddenLower.has(key.toLowerCase())) {
      hits.push(currentPath);
    }
    hits.push(...findForbiddenSensitiveKeys(nested, currentPath, depth + 1));
  }
  return hits;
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

export { safeMailtoHref, safeTelHref, sanitizePlainText };

export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const redacted = redactSensitiveText(raw, { max: 1000, multiline: false });
  const formulaSafe = /^[=+\-@\t\r]/.test(redacted) ? `'${redacted}` : redacted;
  return `"${formulaSafe.replaceAll('"', '""')}"`;
}

export function hasPermission(role, permission) {
  const set = ROLE_PERMISSION_MAP[role];
  return Boolean(set && set.has(permission));
}

export function assertPermission(role, permission) {
  if (!hasPermission(role, permission)) {
    throw new Error(`Role "${role}" is not permitted to perform "${permission}".`);
  }
  return true;
}

const TRANSITION_RULES = Object.freeze({
  pending_review: {
    needs_clarification: PERMISSIONS.REQUEST_CLARIFICATION,
    duplicate_flagged: PERMISSIONS.FLAG_DUPLICATE,
    approved_guidance: PERMISSIONS.APPROVE_GUIDANCE,
    rejected: PERMISSIONS.REJECT_SUBMISSION,
  },
  needs_clarification: {
    pending_review: PERMISSIONS.SUBMIT_PUBLIC_UPDATE,
    duplicate_flagged: PERMISSIONS.FLAG_DUPLICATE,
    approved_guidance: PERMISSIONS.APPROVE_GUIDANCE,
    rejected: PERMISSIONS.REJECT_SUBMISSION,
  },
  duplicate_flagged: {
    needs_clarification: PERMISSIONS.REQUEST_CLARIFICATION,
    rejected: PERMISSIONS.REJECT_SUBMISSION,
    pending_review: PERMISSIONS.REOPEN_REVIEW,
  },
  approved_guidance: {
    needs_clarification: PERMISSIONS.REOPEN_REVIEW,
    rejected: PERMISSIONS.REOPEN_REVIEW,
  },
  rejected: {
    pending_review: PERMISSIONS.REOPEN_REVIEW,
  },
});

export function canTransitionReviewStatus(fromStatus, toStatus, role) {
  const targets = TRANSITION_RULES[fromStatus];
  if (!targets) return { allowed: false, reason: 'unknown_source_status' };
  const requiredPermission = targets[toStatus];
  if (!requiredPermission) return { allowed: false, reason: 'invalid_transition' };
  if (!hasPermission(role, requiredPermission)) {
    return { allowed: false, reason: 'insufficient_role_permission', requiredPermission };
  }
  return { allowed: true, reason: 'ok', requiredPermission };
}
