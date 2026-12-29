/**
 * @file privacy.js
 * @description Data-minimization, upload-field stripping, and sensitive-content
 * redaction layer for Construction Worker Welfare Board tracker (#6944).
 * Reuses shared helpers from src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_UPLOAD_KEYS = Object.freeze([
  'file',
  'files',
  'attachment',
  'attachments',
  'document',
  'documents',
  'aadhaarCopy',
  'aadhaarNumber',
  'uanNumber',
  'passbook',
  'bankPassbook',
  'photo',
  'image',
  'biometric',
  'thumbprint',
  'otp',
  'pin',
  'password',
  'cvv',
  'selfie',
  'certificateScan',
]);

const EXTRA_SENSITIVE_RULES = Object.freeze([
  // BOCW / e-Shram / UAN / labour card / ration card labeled numbers
  {
    label: 'WORKER_CARD_ID',
    re: /\b(?:uan|eshram|e-shram|bocw|upbocw|mbocwwb|dbocwwb|kbocwwb|tncwwb|gbocwwb|pbocwwb|abocwwb|labour\s*card|board\s*(?:id|no|number)|ration\s*(?:card|no))\s*[:#=-]?\s*[A-Z0-9-]{6,22}\b/gi,
    replacement: '[REDACTED_WORKER_ID]',
  },
  // Claim / registration / grievance references
  {
    label: 'CLAIM_REF',
    re: /\b(?:BOCW|UPBOCW|MBOCW|DBOCW|KBOCW|TNCWWB|GBOCW|PBOCW|ABOCW|ESH|GMS|CLM|REG|APP|BEN)-[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  // Credit / debit card-like sequences (13-19 digits, optionally grouped)
  {
    label: 'CARD_NUMBER',
    re: /\b(?:\d{4}[\s-]){3}\d{1,7}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  // Bank account numbers (9-18 contiguous digits)
  {
    label: 'BANK_ACCOUNT',
    re: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_ACCOUNT]',
  },
  // IFSC code (4 letters + 0 + 6 alphanumeric)
  {
    label: 'IFSC',
    re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  // UPI handle (word@bank)
  {
    label: 'UPI',
    re: /\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g,
    replacement: '[REDACTED_UPI]',
  },
  // OTP / PIN / CVV labeled codes
  {
    label: 'OTP_OR_PIN',
    re: /\b(?:otp|pin|cvv|mpin|passcode)\s*[:#=-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP_PIN]',
  },
  // Labeled personal names
  {
    label: 'PERSONAL_NAME',
    re: /\b(?:name|worker|applicant|father|mother|spouse|nominee|contractor|employer)\s*[:=]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi,
    replacement: '[REDACTED_NAME]',
  },
]);

export function sanitizeText(value, max = 1000) {
  return sanitizePlainText(value, { max, multiline: true });
}

export function sanitizeUrlForExport(url) {
  return stripUrlForSharing(url);
}

export function detectSensitiveData(input) {
  const clean = sanitizeText(input, 4000);
  if (!clean) return { hasSensitiveData: false, categories: [] };

  const categories = new Set();
  const baseMinimized = minimizeForExternal(clean);
  if (baseMinimized !== clean) {
    if (baseMinimized.includes('[REDACTED_AADHAAR]')) categories.add('AADHAAR');
    if (baseMinimized.includes('[REDACTED_PHONE]')) categories.add('PHONE');
    if (baseMinimized.includes('[REDACTED_EMAIL]')) categories.add('EMAIL');
    if (baseMinimized.includes('[REDACTED_PAN]')) categories.add('PAN');
    if (baseMinimized.includes('[REDACTED_ID]')) categories.add('GOV_ID');
    if (baseMinimized.includes('[REDACTED_SECRET]')) categories.add('SECRET_TOKEN');
    if (baseMinimized.includes('[REDACTED_LOCATION]')) categories.add('COORDINATES');
    if (baseMinimized.includes('[REDACTED_REF]')) categories.add('REF_ID');
  }

  for (const rule of EXTRA_SENSITIVE_RULES) {
    rule.re.lastIndex = 0;
    if (rule.re.test(clean)) {
      categories.add(rule.label);
    }
  }

  return {
    hasSensitiveData: categories.size > 0,
    categories: Array.from(categories),
  };
}

export function redactSensitiveText(input) {
  const clean = sanitizeText(input, 4000);
  if (!clean) return { text: '', redacted: false, categories: [] };

  const detected = detectSensitiveData(clean);
  let out = clean;
  for (const rule of EXTRA_SENSITIVE_RULES) {
    rule.re.lastIndex = 0;
    out = out.replace(rule.re, rule.replacement);
  }
  out = minimizeForExternal(out);

  return {
    text: out,
    redacted: out !== clean || detected.hasSensitiveData,
    categories: detected.categories,
  };
}

export function stripDisallowedUploadFields(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { clean: {}, strippedKeys: [] };
  }
  const clean = {};
  const strippedKeys = [];
  for (const [key, value] of Object.entries(payload)) {
    if (DISALLOWED_UPLOAD_KEYS.includes(key)) {
      strippedKeys.push(key);
    } else {
      clean[key] = value;
    }
  }
  return { clean, strippedKeys };
}

export function redactDraftObject(rawDraft) {
  const { clean, strippedKeys } = stripDisallowedUploadFields(rawDraft);
  const redactedFields = [...strippedKeys];
  const draft = { ...clean };

  for (const field of ['notes', 'followUpNote']) {
    if (typeof draft[field] === 'string') {
      const result = redactSensitiveText(draft[field]);
      draft[field] = result.text;
      if (result.redacted) redactedFields.push(field);
    }
  }

  if (Array.isArray(draft.claimMilestones)) {
    draft.claimMilestones = draft.claimMilestones
      .filter((item) => item && typeof item === 'object')
      .slice(0, 20)
      .map((item) => {
        const noteResult = redactSensitiveText(item.note || '');
        if (noteResult.redacted && !redactedFields.includes('claimMilestones')) {
          redactedFields.push('claimMilestones');
        }
        return {
          stageId: sanitizeText(item.stageId || '', 60),
          recordedDate: sanitizeText(item.recordedDate || '', 16),
          statusCode: sanitizeText(item.statusCode || '', 40),
          note: noteResult.text,
        };
      });
  }

  return { draft, redactedFields };
}
