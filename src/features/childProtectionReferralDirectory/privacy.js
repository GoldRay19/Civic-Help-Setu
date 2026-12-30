/**
 * @file privacy.js
 * @description Data-minimization, Section 74 JJ Act 2015 minor-identity guard,
 * public-display gate, form validators, and case-safe summary export builder
 * for the Child Protection Service Referral and Case-Safe Follow-Up Directory (#6899).
 *
 * Never echoes raw sensitive strings back in validation messages or exports.
 */

import {
  CORRECTION_ISSUE_TYPES,
  isValidIsoDate,
  sanitizeOfficialUrl,
} from './schema.js';

export const ALLOWED_PUBLIC_HELPLINES = new Set(['112', '1098', '15100', '181', '1930', '100']);

const SENSITIVE_RULES = [
  {
    type: 'aadhaar',
    label: 'Aadhaar-like 12-digit identifier',
    pattern: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    type: 'pan',
    label: 'PAN-like tax identifier',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  },
  {
    type: 'bank_or_card',
    label: 'Bank account or card number',
    pattern: /\b(?:\d[\s-]?){13,19}\b/g,
  },
  {
    type: 'ifsc',
    label: 'Bank IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
  },
  {
    type: 'email',
    label: 'Email address',
    pattern: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
  },
  {
    type: 'phone_indian_mobile',
    label: 'Personal phone number',
    pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    allowWhitelistedHelpline: true,
  },
  {
    type: 'phone_landline',
    label: 'Formatted telephone number',
    pattern: /\b0\d{2,4}[\s-]\d{6,8}\b/g,
  },
  {
    type: 'credential',
    label: 'Password, OTP, PIN, or secret credential reference',
    pattern: /\b(?:password|passcode|otp|mpin|cvv|secret\s*key|auth\s*token)\b/gi,
  },
  {
    type: 'minor_identity',
    label: 'Possible child-identifying detail (Section 74 JJ Act safeguard)',
    pattern:
      /\b(?:child(?:'s)?\s+name|minor(?:'s)?\s+name|victim(?:'s)?\s+name|boy(?:'s)?\s+name|girl(?:'s)?\s+name|name\s+of\s+(?:the\s+)?(?:child|minor|victim)|(?:child|minor)(?:'s)?\s+age|son\s+of|daughter\s+of|s\/o|d\/o|c\/o|studies\s+in\s+class|school\s*name|school\s*:|date\s+of\s+birth|dob\s*[:=-]|photo(?:graph)?\s+of\s+(?:the\s+)?child|birth\s*mark)\b/gi,
  },
  {
    type: 'passport',
    label: 'Passport number reference',
    pattern: /\bpassport(?:\s*(?:no|number|#))?\s*[:=-]?\s*[A-PR-WY][1-9]\d{6}\b/gi,
  },
  {
    type: 'street_address',
    label: 'Possible home/street address',
    pattern:
      /\b(?:house\s*no|h\.?\s*no|flat\s*no|door\s*no|apartment\s*no|gali\s*no|lane\s*no|home\s+address|residence\s+of)\b/gi,
  },
];

const REDACTION_TOKENS = Object.freeze({
  aadhaar: '[REDACTED_ID]',
  pan: '[REDACTED_PAN]',
  bank_or_card: '[REDACTED_ACCOUNT]',
  ifsc: '[REDACTED_IFSC]',
  email: '[REDACTED_EMAIL]',
  phone_indian_mobile: '[REDACTED_PHONE]',
  phone_landline: '[REDACTED_PHONE]',
  credential: '[REDACTED_CREDENTIAL]',
  minor_identity: '[REDACTED_MINOR_INFO]',
  passport: '[REDACTED_PASSPORT]',
  street_address: '[REDACTED_ADDRESS]',
});

/**
 * Scan free text for sensitive PII, credentials, or child-identifying cues.
 * Never returns the raw matched substrings.
 * @param {unknown} value
 * @returns {{ hasSensitiveData: boolean, findings: Array<{ type: string, label: string, count: number }> }}
 */
export function detectSensitiveData(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return { hasSensitiveData: false, findings: [] };
  }
  const findings = [];
  for (const rule of SENSITIVE_RULES) {
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    let count = 0;
    let match = regex.exec(value);
    while (match !== null) {
      const normalized = match[0].replace(/\D/g, '');
      const isWhitelisted =
        rule.allowWhitelistedHelpline && ALLOWED_PUBLIC_HELPLINES.has(normalized);
      if (!isWhitelisted) {
        count += 1;
      }
      if (match.index === regex.lastIndex) regex.lastIndex += 1;
      match = regex.exec(value);
    }
    if (count > 0) {
      findings.push({ type: rule.type, label: rule.label, count });
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

/**
 * Redact sensitive patterns from text for defense-in-depth on exports or previews.
 * @param {unknown} value
 * @returns {string}
 */
export function redactSensitiveData(value) {
  if (typeof value !== 'string' || !value) return '';
  let output = value;
  for (const rule of SENSITIVE_RULES) {
    const token = REDACTION_TOKENS[rule.type] || '[REDACTED]';
    const regex = new RegExp(rule.pattern.source, rule.pattern.flags);
    output = output.replace(regex, (matched) => {
      const normalized = matched.replace(/\D/g, '');
      if (rule.allowWhitelistedHelpline && ALLOWED_PUBLIC_HELPLINES.has(normalized)) {
        return matched;
      }
      return token;
    });
  }
  return output;
}

const SAFE_REF_TAG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/_-]{0,39}$/;

/**
 * Validate a case-safe follow-up log entry. Always marks visibility private.
 * @param {object} input
 * @returns {{ ok: boolean, entry?: object, errors: Record<string, string>, sensitiveTypes: string[] }}
 */
export function validateFollowUpEntry(input = {}) {
  const errors = {};
  const sensitiveTypes = new Set();

  const stageId = typeof input.stageId === 'string' ? input.stageId.trim() : '';
  const authorityTier = typeof input.authorityTier === 'string' ? input.authorityTier.trim() : '';
  const actionDate = typeof input.actionDate === 'string' ? input.actionDate.trim() : '';
  const statusLabel = typeof input.statusLabel === 'string' ? input.statusLabel.trim() : '';
  const publicRefTag = typeof input.publicRefTag === 'string' ? input.publicRefTag.trim() : '';
  const note = typeof input.note === 'string' ? input.note.trim() : '';

  if (!stageId) errors.stageId = 'Select a process stage.';
  if (!authorityTier) errors.authorityTier = 'Select the authority tier contacted.';
  if (!isValidIsoDate(actionDate)) {
    errors.actionDate = 'Enter a valid date in YYYY-MM-DD format.';
  }
  if (!statusLabel) errors.statusLabel = 'Select a follow-up status.';

  if (publicRefTag) {
    const refScan = detectSensitiveData(publicRefTag);
    if (refScan.hasSensitiveData) {
      refScan.findings.forEach((f) => sensitiveTypes.add(f.type));
      errors.publicRefTag =
        'Do not enter phone numbers, IDs, or personal data in the reference tag.';
    } else if (!SAFE_REF_TAG_PATTERN.test(publicRefTag)) {
      errors.publicRefTag =
        'Use only letters, numbers, hyphens, underscores, or slashes (max 40 characters) for a non-identifying reminder label.';
    } else if (/^\d{10,12}$/.test(publicRefTag.replace(/\D/g, ''))) {
      sensitiveTypes.add('numeric_identifier');
      errors.publicRefTag =
        'Numeric 10–12 digit identifiers are blocked to avoid storing phone or Aadhaar numbers.';
    }
  }

  if (note.length > 300) {
    errors.note = 'Keep your note within 300 characters.';
  } else if (note) {
    const noteScan = detectSensitiveData(note);
    if (noteScan.hasSensitiveData) {
      noteScan.findings.forEach((f) => sensitiveTypes.add(f.type));
      errors.note = `Blocked for safeguarding (${noteScan.findings
        .map((f) => f.label)
        .join('; ')}). Remove identifying details and use general workflow notes only.`;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, sensitiveTypes: [...sensitiveTypes] };
  }

  return {
    ok: true,
    errors: {},
    sensitiveTypes: [],
    entry: {
      id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      stageId,
      authorityTier,
      actionDate,
      statusLabel,
      publicRefTag: publicRefTag || 'No tag recorded',
      note,
      visibility: 'session_only_private',
      publicDisplayAllowed: false,
      transmitted: false,
    },
  };
}

const VALID_CORRECTION_TYPE_IDS = new Set(CORRECTION_ISSUE_TYPES.map((t) => t.id));

/**
 * Validate a source-correction report draft. Never publishes to the directory
 * and never transmits externally.
 * @param {object} input
 * @returns {{ ok: boolean, report?: object, errors: Record<string, string>, sensitiveTypes: string[] }}
 */
export function validateCorrectionReport(input = {}) {
  const errors = {};
  const sensitiveTypes = new Set();

  const recordId = typeof input.recordId === 'string' ? input.recordId.trim() : '';
  const issueType = typeof input.issueType === 'string' ? input.issueType.trim() : '';
  const summary = typeof input.summary === 'string' ? input.summary.trim() : '';
  const officialEvidenceUrl =
    typeof input.officialEvidenceUrl === 'string' ? input.officialEvidenceUrl.trim() : '';
  const suggestedVersion =
    typeof input.suggestedVersion === 'string' ? input.suggestedVersion.trim() : '';

  if (!recordId) errors.recordId = 'Select the directory record or enter its ID.';
  if (!VALID_CORRECTION_TYPE_IDS.has(issueType)) {
    errors.issueType = 'Select a valid correction category.';
  }

  if (summary.length < 15) {
    errors.summary = 'Describe the directory/source issue in at least 15 characters.';
  } else if (summary.length > 500) {
    errors.summary = 'Keep the correction description within 500 characters.';
  } else {
    const scan = detectSensitiveData(summary);
    if (scan.hasSensitiveData) {
      scan.findings.forEach((f) => sensitiveTypes.add(f.type));
      errors.summary = `Blocked from draft (${scan.findings
        .map((f) => f.label)
        .join('; ')}). Do not include case details, phone numbers, emails, or child information.`;
    }
  }

  let normalizedUrl = '';
  if (officialEvidenceUrl) {
    const check = sanitizeOfficialUrl(officialEvidenceUrl);
    if (!check.ok) {
      errors.officialEvidenceUrl = check.reason;
    } else if (!check.isOfficialDomain) {
      errors.officialEvidenceUrl =
        'Correction evidence links must point to an official .gov.in or .nic.in domain.';
    } else {
      normalizedUrl = check.url;
    }
  }

  if (suggestedVersion.length > 60) {
    errors.suggestedVersion = 'Version / circular label must be 60 characters or fewer.';
  } else if (suggestedVersion) {
    const verScan = detectSensitiveData(suggestedVersion);
    if (verScan.hasSensitiveData) {
      verScan.findings.forEach((f) => sensitiveTypes.add(f.type));
      errors.suggestedVersion = 'Remove personal or sensitive details from the version label.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, sensitiveTypes: [...sensitiveTypes] };
  }

  return {
    ok: true,
    errors: {},
    sensitiveTypes: [],
    report: {
      id: `corr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      recordId,
      issueType,
      summary,
      officialEvidenceUrl: normalizedUrl,
      suggestedVersion,
      visibility: 'private_review_only',
      publicDisplayAllowed: false,
      transmitted: false,
      status: 'draft_local_only',
      createdOn: isValidIsoDate(input.createdOn) ? input.createdOn : '',
    },
  };
}

/**
 * Filter any collection to ensure items marked private are never surfaced in public lists.
 * @param {Array<object>} items
 * @returns {Array<object>}
 */
export function filterPubliclySafeRecords(items = []) {
  if (!Array.isArray(items)) return [];
  return items.filter(
    (item) => item && item.publicDisplayAllowed !== false && item.visibility !== 'private_review_only',
  );
}

/**
 * Build a sanitized, non-identifying plain-text and JSON summary for personal
 * preparation. Applies redaction as defense-in-depth.
 * @param {object} params
 * @returns {{ json: object, text: string }}
 */
export function buildSafeFollowUpSummary({
  stateName = 'Not selected',
  areaTypeLabel = 'Not selected',
  referenceDate = '',
  workflowTitle = 'General referral navigation',
  checkedItems = [],
  authorities = [],
  followUpEntries = [],
  qualityAlerts = [],
} = {}) {
  const safeAuthorities = authorities.map((auth) => ({
    id: auth.id,
    tier: auth.tier,
    authority: redactSensitiveData(auth.name),
    ruleVersion: auth.ruleVersion || 'Missing',
    lastVerifiedDate: auth.lastVerifiedDate || 'Missing',
    freshnessStatus: auth.freshness?.status || 'unknown',
    officialUrl: auth.freshness?.safeUrl || '',
  }));

  const safeEntries = followUpEntries.map((entry) => ({
    actionDate: entry.actionDate,
    stageId: redactSensitiveData(entry.stageId),
    authorityTier: redactSensitiveData(entry.authorityTier),
    statusLabel: redactSensitiveData(entry.statusLabel),
    publicRefTag: redactSensitiveData(entry.publicRefTag),
    note: redactSensitiveData(entry.note),
  }));

  const safeAlerts = qualityAlerts.map((alert) => redactSensitiveData(alert));

  const json = {
    tool: 'Civic Help Setu — Child Protection Service Referral and Case-Safe Follow-Up Directory (#6899)',
    disclaimer:
      'Information and navigation aid only. Civic Help Setu is NOT a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.',
    safeguardingNotice:
      'Section 74, Juvenile Justice (Care and Protection of Children) Act, 2015 prohibits disclosing the name, photograph, address, school, or identity of a child in any public platform or media.',
    emergencyNumbers: {
      nationalEmergency: '112',
      childHelpline: '1098',
      freeLegalAid: '15100',
    },
    referenceDate,
    geography: {
      stateOrUt: stateName,
      areaType: areaTypeLabel,
    },
    workflowGuidance: redactSensitiveData(workflowTitle),
    preparedChecklistItems: checkedItems.map((label) => redactSensitiveData(label)),
    dataQualityWarnings: safeAlerts,
    referencedAuthorities: safeAuthorities,
    privateFollowUpLog: safeEntries,
    privacy: {
      publicDisplayAllowed: false,
      transmittedByPlatform: false,
    },
  };

  const lines = [
    'CHILD PROTECTION SERVICE REFERRAL & CASE-SAFE FOLLOW-UP SUMMARY',
    'Issue: #6899 | Private preparation copy only — DO NOT POST PUBLICLY',
    '',
    'EMERGENCY CONTACTS (Verify locally if changed)',
    '- National Emergency (Police / Ambulance): 112',
    '- Child Helpline (Mission Vatsalya): 1098',
    '- Free Legal Aid (NALSA / DLSA): 15100',
    '',
    'IMPORTANT DISCLAIMER',
    json.disclaimer,
    json.safeguardingNotice,
    '',
    'SELECTED CONTEXT',
    `- Reference Date: ${referenceDate || 'Unspecified'}`,
    `- State / UT: ${stateName}`,
    `- Area Type: ${areaTypeLabel}`,
    `- Guidance Path: ${json.workflowGuidance}`,
    '',
    'DATA QUALITY / SOURCE FRESHNESS ALERTS',
    ...(safeAlerts.length > 0 ? safeAlerts.map((a) => `- ${a}`) : ['- None flagged for current selection.']),
    '',
    'REFERENCED OFFICIAL AUTHORITIES',
    ...safeAuthorities.map(
      (a) =>
        `- [${a.tier}] ${a.authority} | Status: ${a.freshnessStatus} | Version: ${a.ruleVersion} | Verified: ${a.lastVerifiedDate} | URL: ${a.officialUrl || 'Unavailable'}`,
    ),
    '',
    'CHECKED PREPARATION ITEMS',
    ...(json.preparedChecklistItems.length > 0
      ? json.preparedChecklistItems.map((item) => `- [x] ${item}`)
      : ['- None checked yet.']),
    '',
    'PRIVATE SESSION FOLLOW-UP LOG',
    ...(safeEntries.length > 0
      ? safeEntries.map(
          (e) =>
            `- ${e.actionDate} | ${e.authorityTier} | ${e.stageId} | ${e.statusLabel} | Tag: ${e.publicRefTag}${e.note ? ` | Note: ${e.note}` : ''}`,
        )
      : ['- No follow-up entries recorded.']),
  ];

  return { json, text: lines.join('\n') };
}

/**
 * Strip unknown keys and reject any persisted follow-up entry that fails PII screening.
 * @param {unknown} raw
 * @returns {object|null}
 */
export function sanitizeStoredState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const checkedIds = Array.isArray(raw.checkedIds)
    ? raw.checkedIds.filter((id) => typeof id === 'string').slice(0, 100)
    : [];
  const followUpEntries = Array.isArray(raw.followUpEntries)
    ? raw.followUpEntries
        .filter((entry) => {
          if (!entry || typeof entry !== 'object') return false;
          if (typeof entry.stageId !== 'string' || typeof entry.actionDate !== 'string') {
            return false;
          }
          const combined = [
            entry.stageId,
            entry.authorityTier,
            entry.statusLabel,
            entry.publicRefTag,
            entry.note,
          ]
            .filter((part) => typeof part === 'string')
            .join(' ');
          return !detectSensitiveData(combined).hasSensitiveData;
        })
        .slice(0, 50)
        .map((entry) => ({
          id: typeof entry.id === 'string' ? entry.id : `fu-${Math.random().toString(36).slice(2, 7)}`,
          stageId: entry.stageId,
          authorityTier: typeof entry.authorityTier === 'string' ? entry.authorityTier : 'district',
          actionDate: entry.actionDate,
          statusLabel: typeof entry.statusLabel === 'string' ? entry.statusLabel : 'Recorded locally',
          publicRefTag: typeof entry.publicRefTag === 'string' ? entry.publicRefTag.slice(0, 40) : 'No tag recorded',
          note: typeof entry.note === 'string' ? entry.note.slice(0, 300) : '',
          visibility: 'session_only_private',
          publicDisplayAllowed: false,
          transmitted: false,
        }))
    : [];

  return {
    stateCode: typeof raw.stateCode === 'string' ? raw.stateCode : 'KA',
    areaType: raw.areaType === 'rural' ? 'rural' : 'urban',
    checkedIds,
    followUpEntries,
  };
}
