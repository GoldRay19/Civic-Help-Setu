/**
 * @file privacy.js
 * @description Data-minimization, sensitive-value detection/redaction,
 * role-based permission checks, URL stripping, and formula-safe CSV helpers
 * for the Railway Station Passenger Facility Tracker (#6105).
 *
 * Reuses shared utilities from src/utils/dataMinimization.js.
 */

import {
  minimizeForExternal,
  redactPersonalData,
  redactSecrets,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';

export { minimizeForExternal, redactPersonalData, redactSecrets, stripUrlForSharing };

const SENSITIVE_FIELD_CHECKS = [
  {
    code: 'password_or_otp',
    label: 'Password or OTP detected',
    pattern: /\b(?:otp|one[- ]time[- ]password|passcode|password|pin)\s*[:=#-]?\s*[A-Za-z0-9]{4,}\b/i,
    replacement: '[REDACTED_OTP_OR_PASSWORD]',
  },
  {
    code: 'bank_account',
    label: 'Possible bank account or IFSC detected',
    pattern: /\b(?:[A-Z]{4}0[A-Z0-9]{6}|(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18})\b/i,
    replacement: '[REDACTED_BANK_DETAIL]',
  },
  {
    code: 'pnr_or_ticket',
    label: 'Possible PNR or full ticket number detected',
    pattern: /\b(?:pnr|uts|ticket)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9-]{8,14}\b/i,
    replacement: '[REDACTED_TICKET_REF]',
  },
  {
    code: 'medical_or_disability_cert',
    label: 'Possible disability certificate or medical identifier detected',
    pattern: /\b(?:udid|disability\s*cert(?:ificate)?)\s*(?:no\.?|number|id|#)?\s*[:=-]?\s*[A-Z0-9/-]{5,}\b/i,
    replacement: '[REDACTED_CERT_REF]',
  },
];

const BLOCKED_OBJECT_KEYS = new Set([
  'password',
  'otp',
  'bankaccount',
  'bank_account',
  'ifsc',
  'cardnumber',
  'card_number',
  'cvv',
  'aadhaar',
  'aadhaarnumber',
  'aadhaar_number',
  'pan',
  'pannumber',
  'passport',
  'passportnumber',
  'voterid',
  'udid',
  'medicaldiagnosis',
  'medical_diagnosis',
  'disabilitycertificate',
  'disability_certificate',
  'accesstoken',
  'access_token',
  'refreshtoken',
  'refresh_token',
]);

/**
 * Inspects user-entered text for credentials, bank details, PNR/ticket numbers,
 * identity numbers, phone numbers, emails, and medical/certificate identifiers.
 */
export function detectSensitiveData(text) {
  const input = String(text ?? '');
  if (!input.trim()) {
    return { hasSensitiveData: false, findings: [] };
  }

  const findings = [];
  for (const check of SENSITIVE_FIELD_CHECKS) {
    if (check.pattern.test(input)) {
      findings.push({ code: check.code, label: check.label });
    }
  }

  const baseRedacted = minimizeForExternal(input);
  if (baseRedacted.includes('[REDACTED_EMAIL]')) {
    findings.push({ code: 'email', label: 'Email address detected' });
  }
  if (baseRedacted.includes('[REDACTED_PHONE]')) {
    findings.push({ code: 'phone', label: 'Phone number detected' });
  }
  if (baseRedacted.includes('[REDACTED_AADHAAR]')) {
    findings.push({ code: 'aadhaar', label: 'Possible Aadhaar / 12-digit ID detected' });
  }
  if (baseRedacted.includes('[REDACTED_PAN]')) {
    findings.push({ code: 'pan', label: 'Possible PAN number detected' });
  }
  if (baseRedacted.includes('[REDACTED_ID]')) {
    findings.push({ code: 'govt_id', label: 'Possible voter ID or passport number detected' });
  }
  if (baseRedacted.includes('[REDACTED_SECRET]')) {
    findings.push({ code: 'secret', label: 'Possible token or secret detected' });
  }
  if (baseRedacted.includes('[REDACTED_LOCATION]')) {
    findings.push({ code: 'gps', label: 'Exact coordinates detected' });
  }

  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

/**
 * Redacts both shared PII/secrets and railway-specific sensitive values.
 * Intended for logs, user notes, exported files, and fixture sanitization.
 */
export function sanitizeRailwayText(text) {
  let out = minimizeForExternal(String(text ?? ''));
  for (const check of SENSITIVE_FIELD_CHECKS) {
    const globalPattern = new RegExp(check.pattern.source, check.pattern.flags.includes('g') ? check.pattern.flags : `${check.pattern.flags}g`);
    out = out.replace(globalPattern, check.replacement);
  }
  return out;
}

/**
 * Recursively strips prohibited keys and redacts string values before logging or persistence.
 */
export function sanitizeForLog(value) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return sanitizeRailwayText(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeForLog(item));
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      const normalized = key.toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (BLOCKED_OBJECT_KEYS.has(normalized)) {
        clean[key] = '[REDACTED_BLOCKED_FIELD]';
      } else {
        clean[key] = sanitizeForLog(val);
      }
    }
    return clean;
  }
  return '';
}

/**
 * Prevents spreadsheet formula injection (CWE-1236) when exporting CSV.
 */
export function escapeCsvCell(value) {
  const safeText = sanitizeRailwayText(String(value ?? ''));
  const needsFormulaPrefix = /^[=+\-@\t\r]/.test(safeText);
  const guarded = needsFormulaPrefix ? `'${safeText}` : safeText;
  return `"${guarded.replace(/"/g, '""')}"`;
}

/**
 * Enforces role-based permissions for editorial/reviewer actions.
 */
export function canPerformAction(role, action) {
  const citizenActions = new Set([
    'view_records',
    'edit_draft',
    'add_user_note',
    'delete_user_note',
    'export_summary',
    'flag_outdated',
  ]);
  const reviewerActions = new Set([
    ...citizenActions,
    'add_reviewer_note',
    'mark_record_status',
    'resolve_duplicate',
  ]);

  if (role === 'reviewer') return reviewerActions.has(action);
  if (role === 'citizen') return citizenActions.has(action);
  return false;
}
