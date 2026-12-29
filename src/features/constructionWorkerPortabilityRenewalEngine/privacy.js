/**
 * @file privacy.js
 * @description Privacy-by-design minimization, credential/PII detection,
 * disallowed upload-field stripping, and safe URL sanitization for the
 * Construction Worker Welfare Benefit Portability & Renewal Engine (#7501).
 * Reuses src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const DISALLOWED_CREDENTIAL_AND_UPLOAD_KEYS = Object.freeze([
  'password',
  'passcode',
  'otp',
  'mpin',
  'pin',
  'cvv',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'secret',
  'aadhaar',
  'aadhaarNumber',
  'aadhaarCopy',
  'pan',
  'panNumber',
  'uan',
  'uanNumber',
  'eshramNumber',
  'bankAccount',
  'bankPassbook',
  'passbook',
  'ifsc',
  'upi',
  'biometric',
  'thumbprint',
  'file',
  'files',
  'attachment',
  'attachments',
  'documentScan',
  'certificateScan',
  'photo',
  'selfie',
  'image',
]);

export const PRIVACY_NOTICE_SUMMARY = Object.freeze({
  noCredentialsRequested: true,
  noFileUploadsAllowed: true,
  consentGatedLocalOnly: true,
  autoRedactionOnSaveAndExport: true,
  statement:
    'Privacy-by-design: Do NOT enter passwords, OTPs, Aadhaar, PAN, bank account numbers, IFSC, UPI IDs, e-Shram/BOCW card numbers, phone numbers, emails, or personal names. No files are uploaded and nothing is transmitted to any server.',
});

const DOMAIN_SENSITIVE_RULES = Object.freeze([
  {
    label: 'BOCW_OR_ESHRAM_ID',
    re: /\b(?:bocw|upbocw|mbocwwb|dbocwwb|kbocwwb|tncwwb|gbocwwb|e-?shram|uan|labour\s*card|welfare\s*card|ration\s*card)\s*[:#=-]?\s*[A-Z0-9/-]{6,24}\b/gi,
    replacement: '[REDACTED_WORKER_ID]',
  },
  {
    label: 'APPLICATION_REF',
    re: /\b(?:BOCW|UPBOCW|MBOCW|DBOCW|KBOCW|TNCWWB|GBOCW|ESH|CLM|REG|PORT|RNW)-[A-Z0-9-]{4,}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  {
    label: 'BANK_ACCOUNT',
    re: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    label: 'IFSC',
    re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    label: 'UPI',
    re: /\b[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}\b/g,
    replacement: '[REDACTED_UPI]',
  },
  {
    label: 'CREDENTIAL_OR_OTP',
    re: /\b(?:otp|pin|mpin|cvv|passcode|password|pwd|secret)\s*[:#=-]?\s*[^\s,;]{3,32}\b/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    label: 'PERSONAL_NAME_LABEL',
    re: /\b(?:name|worker|applicant|father|mother|spouse|nominee|contractor|employer)\s*[:=]\s*[A-Za-z][A-Za-z .'-]{1,40}/gi,
    replacement: '[REDACTED_NAME]',
  },
]);

export function sanitizeText(value, max = 1200) {
  return sanitizePlainText(value, { max, multiline: true });
}

export function sanitizeUrl(value) {
  return safeHttpUrl(value);
}

export function sanitizeUrlForExport(value) {
  const safe = safeHttpUrl(value);
  return safe ? stripUrlForSharing(safe) : '';
}

export function detectSensitiveData(input) {
  const clean = sanitizeText(input, 4000);
  if (!clean) {
    return { hasSensitiveData: false, categories: [] };
  }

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

  for (const rule of DOMAIN_SENSITIVE_RULES) {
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

export function redactSensitiveText(input, max = 1200) {
  const clean = sanitizeText(input, max);
  if (!clean) return { text: '', redactedCategories: [] };

  const detected = detectSensitiveData(clean);
  let out = minimizeForExternal(clean);
  for (const rule of DOMAIN_SENSITIVE_RULES) {
    rule.re.lastIndex = 0;
    out = out.replace(rule.re, rule.replacement);
  }
  return {
    text: out,
    redactedCategories: detected.categories,
  };
}

export function stripDisallowedFields(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { clean: {}, strippedKeys: [] };
  }
  const disallowedLower = new Set(DISALLOWED_CREDENTIAL_AND_UPLOAD_KEYS.map((k) => k.toLowerCase()));
  const clean = {};
  const strippedKeys = [];

  for (const [key, value] of Object.entries(record)) {
    if (disallowedLower.has(key.toLowerCase())) {
      strippedKeys.push(key);
    } else {
      clean[key] = value;
    }
  }

  return { clean, strippedKeys };
}

export function sanitizeCaseRecord(record) {
  const { clean, strippedKeys } = stripDisallowedFields(record);
  const redactedFields = new Set(strippedKeys);

  const labelRedacted = redactSensitiveText(clean.caseLabel || '', 160);
  if (labelRedacted.redactedCategories.length > 0) redactedFields.add('caseLabel');

  const notesRedacted = redactSensitiveText(clean.notes || '', 800);
  if (notesRedacted.redactedCategories.length > 0) redactedFields.add('notes');

  const sanitized = {
    caseLabel: labelRedacted.text,
    originJurisdictionId: sanitizePlainText(clean.originJurisdictionId || '', { max: 60, multiline: false }),
    destinationJurisdictionId: sanitizePlainText(clean.destinationJurisdictionId || '', {
      max: 60,
      multiline: false,
    }),
    isInterStateMove: Boolean(clean.isInterStateMove),
    workerAge:
      clean.workerAge === '' || clean.workerAge === null || clean.workerAge === undefined
        ? ''
        : Number(clean.workerAge),
    registrationStatus: sanitizePlainText(clean.registrationStatus || 'unknown', {
      max: 40,
      multiline: false,
    }),
    lastRenewalDate: sanitizePlainText(clean.lastRenewalDate || '', { max: 16, multiline: false }),
    expiryDate: sanitizePlainText(clean.expiryDate || '', { max: 16, multiline: false }),
    workedDaysLast12Months:
      clean.workedDaysLast12Months === '' ||
      clean.workedDaysLast12Months === null ||
      clean.workedDaysLast12Months === undefined
        ? ''
        : Number(clean.workedDaysLast12Months),
    hasWorkCertificate: Boolean(clean.hasWorkCertificate),
    hasActiveDestinationRegistration: Boolean(clean.hasActiveDestinationRegistration),
    requestedBenefitIds: Array.isArray(clean.requestedBenefitIds)
      ? clean.requestedBenefitIds
          .filter((id) => typeof id === 'string')
          .map((id) => sanitizePlainText(id, { max: 50, multiline: false }))
          .slice(0, 10)
      : [],
    hasPendingClaimInOrigin: Boolean(clean.hasPendingClaimInOrigin),
    moneyDemanded: Boolean(clean.moneyDemanded),
    worksiteEmergency: Boolean(clean.worksiteEmergency),
    currentStage: sanitizePlainText(clean.currentStage || 'intake_orientation', {
      max: 60,
      multiline: false,
    }),
    actorRole: sanitizePlainText(clean.actorRole || 'worker_applicant', {
      max: 60,
      multiline: false,
    }),
    checkedEvidenceLabels: Array.isArray(clean.checkedEvidenceLabels)
      ? clean.checkedEvidenceLabels
          .filter((label) => typeof label === 'string')
          .map((label) => redactSensitiveText(label, 120).text)
          .slice(0, 20)
      : [],
    notes: notesRedacted.text,
  };

  return {
    record: sanitized,
    redactedFields: Array.from(redactedFields),
    strippedKeys,
  };
}

export function validateNoSensitiveFieldsForExport(value) {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value || {});
  const result = detectSensitiveData(serialized);
  return {
    safe: !result.hasSensitiveData,
    categories: result.categories,
  };
}
