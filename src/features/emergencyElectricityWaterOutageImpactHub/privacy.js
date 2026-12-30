/**
 * @file privacy.js
 * @description Privacy minimisation, PII and sensitive health/household
 * vulnerability blocking, redaction, safe URL validation, and structured
 * impact report validation for the Emergency Electricity & Water Outage Impact
 * Reporting Hub (#8041).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { hasForbiddenOutagePII } from '../../services/utilityOutageAssistanceService.js';

export const PII_PATTERNS = [
  {
    id: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
  },
  {
    id: 'pan',
    label: 'PAN-like identifier',
    regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
    replacement: '[REDACTED_PAN]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?[6-9]\d{9}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    id: 'upi',
    label: 'UPI handle',
    regex: /\b[a-z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm|ibl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    id: 'consumer_id',
    label: 'Consumer, meter, or account ID',
    regex: /\b(?:consumer|meter|account|ca|k[\s-]?no)\s*(?:no|number|id|#)?\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi,
    replacement: '[REDACTED_ACCOUNT_ID]',
  },
  {
    id: 'house_address',
    label: 'Exact house, flat, or plot number',
    regex: /\b(?:house|flat|apt|apartment|plot|door|h\.?\s*no|d\.?\s*no)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_ADDRESS]',
  },
  {
    id: 'secret_keyword',
    label: 'OTP, password, or biometric reference',
    regex: /\b(?:otp|one[\s-]?time[\s-]?password|password|passcode|pin|biometric|fingerprint|iris)\b/gi,
    replacement: '[REDACTED_SECRET]',
  },
];

export const SENSITIVE_HEALTH_OR_VULNERABILITY_PATTERNS = [
  {
    id: 'medical_equipment',
    label: 'Medical or life-support detail',
    regex: /\b(?:oxygen\s*(?:concentrator|cylinder|support)|ventilator|dialysis|nebulizer|nebuliser|insulin|cpap|pacemaker|chemo(?:therapy)?|bedridden|hospitalized|hospitalised|pregnant|pregnancy|postpartum|newborn|infant|toddler)\b/gi,
    replacement: '[REDACTED_HEALTH_DETAIL]',
  },
  {
    id: 'health_condition',
    label: 'Health condition or disability detail',
    regex: /\b(?:diabetes|diabetic|asthma|cancer|epilepsy|heart\s*(?:disease|patient|condition)|kidney\s*failure|medical\s*(?:condition|emergency|history|record)|disability|disabled|wheelchair|blind|visually\s*impaired|deaf|mental\s*health|dementia|alzheimer|alzheimer's|prescription|medication|medicine\s*name|patient\s*name)\b/gi,
    replacement: '[REDACTED_HEALTH_DETAIL]',
  },
  {
    id: 'household_vulnerability',
    label: 'Household vulnerability or demographic detail',
    regex: /\b(?:living\s*alone|lives\s*alone|elderly\s*(?:woman|man|parent|relative|person)|senior\s*living\s*alone|widow|orphan|single\s*mother|minor\s*alone|bpl\s*(?:card|family)|below\s*poverty|ration\s*card|caste|religion|income\s*(?:level|amount)|domestic\s*violence)\b/gi,
    replacement: '[REDACTED_VULNERABILITY_DETAIL]',
  },
];

const ALL_REDACTION_PATTERNS = [...PII_PATTERNS, ...SENSITIVE_HEALTH_OR_VULNERABILITY_PATTERNS];

/**
 * Ensures external URLs only ever use safe http:// or https:// schemes.
 */
export function safeExternalUrl(rawUrl) {
  return safeHttpUrl(rawUrl);
}

/**
 * Plain-text sanitizer stripping tags, scripts, comments, and control chars.
 */
export function cleanText(value, options) {
  return sanitizePlainText(value, options);
}

/**
 * Detects both direct PII and sensitive health / household vulnerability text.
 *
 * @param {unknown} input
 * @returns {{ hasSensitive: boolean, piiFindings: string[], vulnerabilityFindings: string[], allFindings: string[] }}
 */
export function detectSensitiveContent(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const piiFindings = [];
  const vulnerabilityFindings = [];

  for (const pattern of PII_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(text)) {
      piiFindings.push(pattern.label);
    }
  }

  for (const pattern of SENSITIVE_HEALTH_OR_VULNERABILITY_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(text)) {
      vulnerabilityFindings.push(pattern.label);
    }
  }

  if (piiFindings.length === 0 && hasForbiddenOutagePII(text)) {
    piiFindings.push('Sensitive personal identifier');
  }

  const uniquePii = Array.from(new Set(piiFindings));
  const uniqueVuln = Array.from(new Set(vulnerabilityFindings));
  const allFindings = Array.from(new Set([...uniquePii, ...uniqueVuln]));

  return {
    hasSensitive: allFindings.length > 0,
    piiFindings: uniquePii,
    vulnerabilityFindings: uniqueVuln,
    allFindings,
  };
}

/**
 * Redacts PII and sensitive health/vulnerability phrases from exported or stored text.
 */
export function redactSensitiveText(value) {
  let output = cleanText(value, { max: 2000, multiline: true });
  for (const pattern of ALL_REDACTION_PATTERNS) {
    pattern.regex.lastIndex = 0;
    output = output.replace(pattern.regex, pattern.replacement);
  }
  return output;
}

/**
 * Validates a structured local outage impact report.
 * Rejects PII and sensitive health / household vulnerability details rather
 * than silently storing them.
 *
 * @param {object} report
 * @returns {{ valid: boolean, errors: Record<string, string>, findings: string[] }}
 */
export function validateImpactReport(report = {}) {
  const errors = {};
  const allowedUtilities = ['electricity', 'water'];
  const allowedScopes = ['single_street', 'multiple_blocks', 'ward_wide', 'public_facility'];

  const utility = cleanText(report.utility || '', { max: 24, multiline: false });
  const jurisdictionId = cleanText(report.jurisdictionId || '', { max: 32, multiline: false });
  const locality = cleanText(report.locality || '', { max: 140, multiline: false });
  const category = cleanText(report.category || '', { max: 40, multiline: false });
  const impactScope = cleanText(report.impactScope || '', { max: 40, multiline: false });
  const observedAt = cleanText(report.observedAt || '', { max: 40, multiline: false });
  const summary = cleanText(report.summary || '', { max: 500, multiline: true });

  if (!allowedUtilities.includes(utility)) {
    errors.utility = 'Choose electricity or water.';
  }
  if (!jurisdictionId) {
    errors.jurisdictionId = 'Select a jurisdiction or "Other / Unindexed District".';
  }
  if (locality.length < 4) {
    errors.locality = 'Enter a broad ward, sector, or street corridor (at least 4 characters, no house number).';
  } else {
    const locCheck = detectSensitiveContent(locality);
    if (locCheck.hasSensitive) {
      errors.locality = `Remove sensitive details from locality: ${locCheck.allFindings.join(', ')}.`;
    }
  }
  if (!category) {
    errors.category = 'Select the disruption category.';
  }
  if (!allowedScopes.includes(impactScope)) {
    errors.impactScope = 'Select the broad area affected.';
  }
  if (observedAt) {
    const parsedTime = new Date(observedAt).getTime();
    if (!Number.isFinite(parsedTime)) {
      errors.observedAt = 'Enter a valid date and time.';
    }
  }
  if (summary.length < 10) {
    errors.summary = 'Add a short public-impact note (at least 10 characters) describing service symptoms only.';
  } else if (summary.length > 400) {
    errors.summary = 'Keep notes under 400 characters for low-bandwidth sharing.';
  } else {
    const sumCheck = detectSensitiveContent(summary);
    if (sumCheck.hasSensitive) {
      errors.summary = `Do not include personal, health, or household vulnerability details (${sumCheck.allFindings.join(', ')}). Call 112 for urgent medical emergencies.`;
    }
  }

  const combinedCheck = detectSensitiveContent(`${locality}\n${summary}`);
  return {
    valid: Object.keys(errors).length === 0 && !combinedCheck.hasSensitive,
    errors,
    findings: combinedCheck.allFindings,
  };
}
