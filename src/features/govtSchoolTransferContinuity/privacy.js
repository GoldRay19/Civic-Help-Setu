/**
 * @file privacy.js
 * @description Data-minimization guardrails, PII detection/redaction, and public-safe
 * correction-report projection for Government School Transfer and Inter-State Student
 * Record Continuity (#6898).
 *
 * Design guarantees:
 * - Sensitive matched values are NEVER echoed back into error messages or UI alerts.
 * - Exported preparation packets and local correction-report drafts strip/block PII.
 * - Correction drafts are explicitly local-only and are never published automatically.
 */

import { isSafeOfficialUrl } from './schemas.js';

export const PRIVACY_BOUNDARY_NOTICE =
  'Data minimization active: Do not enter Aadhaar, APAAR, PEN, student full names, exact date of birth, phone numbers, emails, bank details, passwords, or OTPs. Civic Help Setu stores drafts in this browser session only and never sends them to any server.';

export const PUBLIC_DRAFT_NOTICE =
  'Local draft only — NOT published or submitted publicly. Sensitive fields are screened and removed before preview or export so student details never appear in public issue trackers or shared records.';

export const PROHIBITED_DATA_LIST = Object.freeze([
  'Aadhaar number (12 digits)',
  'APAAR ID / UDISE+ PEN / Student Registration Number',
  'Full student name, home address, or exact Date of Birth',
  'Phone number, personal email address, or WhatsApp number',
  'PAN, passport number, voter ID (EPIC), bank account, or IFSC',
  'Portal passwords, OTPs, PINs, or security answers',
]);

const SENSITIVE_PATTERNS = Object.freeze([
  {
    type: 'credential_otp',
    label: 'Password / OTP / PIN credential',
    severity: 'block',
    guidance: 'Remove passwords, OTPs, PINs, or access codes immediately.',
    regex: /\b(?:otp|one[- ]time[- ]password|password|passcode|cvv|mpin|pin\s*code)\s*(?:is|=|:|-)?\s*[A-Za-z0-9@#$%^&*!._-]{3,}/gi,
  },
  {
    type: 'email',
    label: 'Email address',
    severity: 'block',
    guidance: 'Remove personal email addresses; reference only the office role or portal URL.',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    type: 'pan',
    label: 'PAN identifier',
    severity: 'block',
    guidance: 'Remove PAN card numbers.',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
  },
  {
    type: 'ifsc',
    label: 'Bank IFSC code',
    severity: 'block',
    guidance: 'Remove bank branch IFSC codes.',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
  },
  {
    type: 'bank_account',
    label: 'Bank account reference',
    severity: 'block',
    guidance: 'Remove bank account numbers.',
    regex: /\b(?:account|acct|a\/c|bank\s*no\.?)\s*(?:no\.?|number|#)?\s*(?::|-|=)?\s*\d{6,18}\b/gi,
  },
  {
    type: 'labelled_student_name',
    label: 'Student / child name',
    severity: 'block',
    guidance: 'Remove student or child names; describe only the authority level, grade stage, or source issue.',
    regex: /\b(?:student|child|pupil|ward)(?:'s)?\s+(?:full\s+)?name\s*(?:is|:|=|-)\s*[A-Za-z][A-Za-z.' -]{1,50}/gi,
  },
  {
    type: 'labelled_student_id',
    label: 'APAAR / PEN / Student ID',
    severity: 'block',
    guidance: 'Do not enter APAAR ID, UDISE+ PEN, roll number, or admission number here.',
    regex: /\b(?:apaar(?:\s*id)?|pen(?:\s*no\.?|\s*number)?|srn|admission\s*(?:no\.?|number)|roll\s*(?:no\.?|number)|student\s*id)\s*(?:is|=|:|#|-)?\s*(?=[A-Z0-9-]*\d)[A-Z0-9-]{6,20}\b/gi,
  },
  {
    type: 'aadhaar_or_12digit',
    label: 'Aadhaar / 12-digit ID number',
    severity: 'block',
    guidance: 'Remove 12-digit identity numbers (Aadhaar / APAAR-style numbers).',
    regex: /(?<!\d)(?:\d{4}[\s-]\d{4}[\s-]\d{4}|\d{12})(?!\d)/g,
  },
  {
    type: 'phone',
    label: 'Phone / mobile number',
    severity: 'block',
    guidance: 'Remove personal mobile or telephone numbers.',
    regex: /(?<!\d)(?:\+91[\s.-]?|0)?[6-9](?:\d{9}|\d{4}[\s.-]\d{5}|\d{2}[\s.-]\d{3}[\s.-]\d{4}|\d{2}[\s.-]\d{2}[\s.-]\d{5}|\d{3}[\s.-]\d{3}[\s.-]\d{3})(?!\d)/g,
  },
  {
    type: 'voter_id',
    label: 'Voter ID (EPIC)',
    severity: 'block',
    guidance: 'Remove voter ID / EPIC numbers.',
    regex: /\b[A-Z]{3}\d{7}\b/g,
  },
  {
    type: 'passport',
    label: 'Passport number',
    severity: 'block',
    guidance: 'Remove passport numbers.',
    regex: /\bpassport\s*(?:no\.?|number|#|:|-)?\s*[A-PR-WYa-pr-wy][1-9]\d{6}\b/gi,
  },
  {
    type: 'dob',
    label: 'Date of birth',
    severity: 'block',
    guidance: 'Avoid entering a student date of birth; select the general grade stage instead.',
    regex: /\b(?:dob|date\s+of\s+birth|born\s+on)\s*(?:is|=|:|-)?\s*\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/gi,
  },
  {
    type: 'student_date_dmy',
    label: 'Calendar date (verify it is not a student DOB)',
    severity: 'warn',
    guidance: 'Ensure this DD/MM/YYYY date refers to a public circular/notice, not a student date of birth.',
    regex: /\b(?:0?[1-9]|[12]\d|3[01])\/(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}\b/g,
  },
]);

export function scanForSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return {
      hasSensitiveData: false,
      hasBlockingData: false,
      findings: [],
      matchTypes: [],
    };
  }

  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
    const re = new RegExp(rule.regex.source, flags);
    const matches = text.match(re);
    if (matches && matches.length > 0) {
      findings.push({
        type: rule.type,
        label: rule.label,
        severity: rule.severity,
        guidance: rule.guidance,
        count: matches.length,
      });
    }
  }

  const hasBlockingData = findings.some((f) => f.severity === 'block');
  return {
    hasSensitiveData: findings.length > 0,
    hasBlockingData,
    findings,
    matchTypes: findings.map((f) => f.type),
  };
}

export function redactSensitiveData(text) {
  if (typeof text !== 'string') return '';
  let redacted = text;
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.severity !== 'block') continue;
    const flags = rule.regex.flags.includes('g') ? rule.regex.flags : `${rule.regex.flags}g`;
    const re = new RegExp(rule.regex.source, flags);
    redacted = redacted.replace(re, `[REDACTED:${rule.type.toUpperCase()}]`);
  }
  return redacted;
}

export function validateFreeTextField(label, text, { maxLength = 600, allowEmpty = true } = {}) {
  const value = typeof text === 'string' ? text : '';
  const trimmed = value.trim();

  if (!allowEmpty && !trimmed) {
    return {
      valid: false,
      error: `${label} is required.`,
      warnings: [],
      scan: scanForSensitiveData(''),
    };
  }

  if (trimmed.length > maxLength) {
    return {
      valid: false,
      error: `${label} must be ${maxLength} characters or fewer (currently ${trimmed.length}).`,
      warnings: [],
      scan: scanForSensitiveData(trimmed),
    };
  }

  const scan = scanForSensitiveData(trimmed);
  if (scan.hasBlockingData) {
    const blockedLabels = scan.findings
      .filter((f) => f.severity === 'block')
      .map((f) => f.label)
      .join(', ');
    return {
      valid: false,
      error: `${label} blocked because it appears to contain sensitive data (${blockedLabels}). Remove those identifiers before continuing.`,
      warnings: [],
      scan,
    };
  }

  const warnings = scan.findings
    .filter((f) => f.severity === 'warn')
    .map((f) => `${f.label}: ${f.guidance}`);

  return {
    valid: true,
    error: null,
    warnings,
    scan,
  };
}

export const ALLOWED_CORRECTION_ISSUE_TYPES = Object.freeze([
  'outdated_circular',
  'broken_official_link',
  'conflicting_rule',
  'missing_local_authority',
  'wrong_geography',
  'accessibility_or_clarity',
]);

export function buildPublicSafeCorrectionReport(draft, sourceRecord = null, { now = '2026-12-30' } = {}) {
  const raw = draft && typeof draft === 'object' ? draft : {};
  const issueType = ALLOWED_CORRECTION_ISSUE_TYPES.includes(raw.issueType)
    ? raw.issueType
    : null;

  const errors = {};
  if (!issueType) {
    errors.issueType = 'Select the type of source or workflow issue to report.';
  }

  const geographyCheck = validateFreeTextField(
    'Applicable State / District / Local Body',
    raw.applicableGeography,
    { maxLength: 140, allowEmpty: false },
  );
  if (!geographyCheck.valid) {
    errors.applicableGeography = geographyCheck.error;
  }

  const summaryCheck = validateFreeTextField(
    'Correction summary',
    raw.summary,
    { maxLength: 500, allowEmpty: false },
  );
  if (!summaryCheck.valid) {
    errors.summary = summaryCheck.error;
  }

  let safeReferenceUrl = null;
  if (typeof raw.suggestedReferenceUrl === 'string' && raw.suggestedReferenceUrl.trim()) {
    const urlCheck = isSafeOfficialUrl(raw.suggestedReferenceUrl);
    if (!urlCheck.safe) {
      errors.suggestedReferenceUrl = `Only valid HTTPS official URLs may be attached (${urlCheck.reason}).`;
    } else if (!urlCheck.isOfficialGovDomain) {
      errors.suggestedReferenceUrl =
        'Reference URL must belong to an official .gov.in, .nic.in, .edu.in, or .ac.in domain.';
    } else {
      safeReferenceUrl = urlCheck.normalizedUrl;
    }
  }

  const rawSourceId = typeof raw.sourceId === 'string' && raw.sourceId.trim()
    ? raw.sourceId.trim().slice(0, 80)
    : sourceRecord?.id || 'general-workflow';

  const blockedFields = Object.keys(errors);
  if (blockedFields.length > 0) {
    return {
      ok: false,
      errors,
      report: null,
      publicSafe: false,
    };
  }

  // Strict allowlist projection: never copies arbitrary keys, names, phone numbers, or case IDs.
  const report = Object.freeze({
    draftId: `draft-${rawSourceId}-${now}`,
    visibility: 'local_draft_only',
    published: false,
    publicSafe: true,
    issueType,
    sourceId: rawSourceId,
    sourceTitle: sourceRecord?.title || 'General workflow guidance',
    sourceVersion: sourceRecord?.ruleVersion || 'Unversioned',
    applicableGeography: redactSensitiveData(raw.applicableGeography.trim()),
    summary: redactSensitiveData(raw.summary.trim()),
    suggestedReferenceUrl: safeReferenceUrl,
    reportedOn: now,
    warnings: [...geographyCheck.warnings, ...summaryCheck.warnings],
    notice: PUBLIC_DRAFT_NOTICE,
  });

  return {
    ok: true,
    errors: {},
    report,
    publicSafe: true,
  };
}

export function buildSafePacketText({
  input,
  result,
  checkedDocIds = {},
  generalNote = '',
  referenceDate = '2026-12-30',
} = {}) {
  const safeNote = redactSensitiveData(String(generalNote || '').trim());
  const noteScan = scanForSensitiveData(String(generalNote || ''));

  const lines = [
    'GOVERNMENT SCHOOL TRANSFER & INTER-STATE RECORD CONTINUITY',
    'Issue #6898 / #6918 | Personal preparation packet (NOT an official application or approval)',
    `Generated reference date: ${referenceDate}`,
    '',
    'SCENARIO SUMMARY',
    `- Transfer scope: ${result?.scopeLabel || input?.transferScope || 'Not set'}`,
    `- Origin State / UT: ${input?.originState || 'Not set'}`,
    `- Destination State / UT: ${input?.destinationState || input?.originState || 'Not set'}`,
    `- School management: ${result?.managementLabel || input?.schoolManagement || 'Not set'}`,
    ...(input?.localBodyType ? [`- Local body type: ${result?.localBodyLabel || input.localBodyType}`] : []),
    `- Grade stage: ${result?.stageLabel || input?.gradeStage || 'Not set'}`,
    `- Transfer Certificate (TC) status: ${result?.tcStatusLabel || input?.tcStatus || 'Not set'}`,
    `- Board transition: ${result?.boardTransitionLabel || input?.boardTransition || 'Not set'}`,
    '',
    'AUTHORITY CHAIN (Central / State / District / Local Body)',
    ...(result?.authorityChain || []).map(
      (tier) =>
        `- [${tier.levelLabel}] ${tier.authorityName}: ${tier.roleSummary} (Last verified: ${tier.primarySource?.lastVerified || 'Missing'}, Version: ${tier.primarySource?.ruleVersion || 'Unversioned'}, Status: ${tier.freshness?.label || 'Check locally'})`,
    ),
    '',
    'DOCUMENT PREPARATION CHECKLIST',
    ...(result?.documents || []).map((doc) => {
      const done = Boolean(checkedDocIds[doc.id]);
      const sourceNote = doc.source?.sourceUrl ? doc.source.sourceUrl : 'No online link — verify at office';
      return `${done ? '[x]' : '[ ]'} [${doc.requirementLevel.toUpperCase()}] ${doc.title} — ${doc.issuingAuthority} (${doc.freshness?.label || 'Verify'} | ${sourceNote})`;
    }),
    '',
    'PROCESS STAGES & STATUS GUIDANCE',
    ...(result?.stages || []).map(
      (stage, index) => `${index + 1}. ${stage.title} — ${stage.authorityName} (${stage.freshness?.label || 'Check locally'})`,
    ),
    '',
    'SAFE ESCALATION PATH',
    ...(result?.escalations || []).map(
      (step, index) => `${index + 1}. ${step.levelLabel}: ${step.authorityName} — ${step.action} (${step.source?.sourceUrl || 'Confirm locally'})`,
    ),
  ];

  if (result?.dataQualityAlerts?.length) {
    lines.push('', 'DATA QUALITY, STALENESS & CONFLICT ALERTS');
    for (const alert of result.dataQualityAlerts) {
      lines.push(`- [${alert.severity.toUpperCase()}] ${alert.title}: ${alert.detail}`);
    }
  }

  if (safeNote) {
    lines.push(
      '',
      'PERSONAL NON-SENSITIVE REMINDER NOTE (LOCAL ONLY)',
      safeNote,
      ...(noteScan.hasBlockingData
        ? ['(Sensitive values were automatically redacted from this export.)']
        : []),
    );
  }

  lines.push(
    '',
    'IMPORTANT DISCLAIMER',
    'Civic Help Setu provides information and navigation aid only. It is NOT a government service,',
    'legal determination, emergency dispatch system, or guarantee of admission, eligibility, or outcome.',
    'Never attach Aadhaar, APAAR/PEN, student names, DOB, phone numbers, passwords, or OTPs.',
  );

  return lines.join('\n');
}
