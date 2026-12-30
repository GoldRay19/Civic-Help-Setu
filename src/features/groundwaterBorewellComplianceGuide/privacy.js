/**
 * @file privacy.js
 * @description Data-minimization, sensitive-data blocking, safe redaction preview,
 * and non-identifying export builders for Issue #6896.
 *
 * Civic Help Setu collects NO name, phone, email, Aadhaar, PAN, bank info, exact address,
 * GPS coordinates, or document uploads in this guide. Free-text fields (label, note,
 * correction description) strictly reject sensitive values before saving or exporting.
 */

import { CORRECTION_CATEGORIES, SCHEMA_VERSION } from './schema.js';

export const MAX_CASE_LABEL_LENGTH = 60;
export const MAX_PRIVATE_NOTE_LENGTH = 300;
export const MAX_CORRECTION_DESC_LENGTH = 400;

const SENSITIVE_PATTERNS = Object.freeze([
  {
    code: 'aadhaar',
    label: 'Aadhaar-like 12-digit number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/,
  },
  {
    code: 'pan',
    label: 'PAN identifier',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  },
  {
    code: 'ifsc',
    label: 'Bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  },
  {
    code: 'email',
    label: 'Email address',
    regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  },
  {
    code: 'phone',
    label: 'Phone / mobile number',
    regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b|\b\d{3,5}[\s-]\d{6,8}\b/,
  },
  {
    code: 'secret_token',
    label: 'Token / API key / JWT / password / OTP',
    regex: /\b(?:eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{6,}|Bearer\s+\S+|AIza[0-9A-Za-z_-]{10,}|sk-[A-Za-z0-9]{10,}|password\s*[:=]\s*\S+|otp\s*[:=]\s*\d{4,8})\b/i,
  },
  {
    code: 'coordinates',
    label: 'Exact GPS / decimal coordinates',
    regex: /[-+]?(?:[1-8]?\d(?:\.\d{3,})|90(?:\.0{3,}))\s*,\s*[-+]?(?:1[0-7]\d(?:\.\d{3,})|\d{1,2}(?:\.\d{3,})|180(?:\.0{3,}))/,
  },
  {
    code: 'long_number',
    label: 'Long numeric ID (8+ digits, e.g. account, consumer, or survey number)',
    regex: /\b\d{8,}\b/,
  },
  {
    code: 'address_hint',
    label: 'House / flat / door / plot identifier',
    regex: /\b(?:flat|apt|apartment|house|door|plot|survey|khata|khasra|gat)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9/-]*\d[A-Z0-9/-]*\b/i,
  },
  {
    code: 'markup',
    label: 'HTML / script markup',
    regex: /<\s*\/?\s*[a-z][^>]*>|javascript:|on(?:error|load|click)\s*=/i,
  },
]);

/**
 * Strips ASCII control characters (except newlines when allowed) and collapses outer whitespace.
 */
export function stripControlChars(input, { allowNewlines = false } = {}) {
  if (typeof input !== 'string') return '';
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (allowNewlines && (code === 10 || code === 13)) {
      out += '\n';
    } else if (code >= 32 && code !== 127) {
      out += input[i];
    }
  }
  return allowNewlines ? out.trim() : out.replace(/\s+/g, ' ').trim();
}

/**
 * Detects personal identifiers, credentials, exact location markers, or markup in free text.
 * Returns an array of `{ code, label }` findings (empty when safe).
 */
export function detectSensitiveData(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return [];
  const findings = [];
  for (const rule of SENSITIVE_PATTERNS) {
    if (rule.regex.test(rawText)) {
      findings.push({ code: rule.code, label: rule.label });
    }
  }
  return findings;
}

/**
 * Validates optional non-identifying label (e.g., "East block check").
 */
export function validateCaseLabel(rawLabel) {
  const cleaned = stripControlChars(rawLabel, { allowNewlines: false });
  if (cleaned.length > MAX_CASE_LABEL_LENGTH) {
    return {
      ok: false,
      value: cleaned.slice(0, MAX_CASE_LABEL_LENGTH),
      error: `Keep the private label under ${MAX_CASE_LABEL_LENGTH} characters.`,
      findings: [],
    };
  }
  const findings = detectSensitiveData(cleaned);
  if (findings.length > 0) {
    return {
      ok: false,
      value: '',
      error: `Removed blocked sensitive pattern: ${findings.map((f) => f.label).join(', ')}. Use a generic label only.`,
      findings,
    };
  }
  return { ok: true, value: cleaned, error: '', findings: [] };
}

/**
 * Validates optional private preparation note.
 */
export function validatePrivateNote(rawNote) {
  const cleaned = stripControlChars(rawNote, { allowNewlines: true });
  if (cleaned.length > MAX_PRIVATE_NOTE_LENGTH) {
    return {
      ok: false,
      value: cleaned.slice(0, MAX_PRIVATE_NOTE_LENGTH),
      error: `Keep private notes under ${MAX_PRIVATE_NOTE_LENGTH} characters.`,
      findings: [],
    };
  }
  const findings = detectSensitiveData(cleaned);
  if (findings.length > 0) {
    return {
      ok: false,
      value: '',
      error: `Private note rejected: detected ${findings.map((f) => f.label).join(', ')}. Do not enter personal IDs, contacts, addresses, coordinates, or secrets.`,
      findings,
    };
  }
  return { ok: true, value: cleaned, error: '', findings: [] };
}

/**
 * Validates a private, non-public source correction report draft.
 */
export function validateCorrectionInput({
  recordId,
  ruleVersion,
  category,
  description,
  publicDataConfirmed,
} = {}) {
  const errors = {};
  const cleanRecordId = stripControlChars(recordId, { allowNewlines: false }).slice(0, 80);
  const cleanVersion = stripControlChars(ruleVersion, { allowNewlines: false }).slice(0, 40);
  const cleanDesc = stripControlChars(description, { allowNewlines: true });

  if (!cleanRecordId) {
    errors.recordId = 'Select a source record to reference.';
  }
  if (!CORRECTION_CATEGORIES.includes(category)) {
    errors.category = 'Choose a valid correction category.';
  }
  if (cleanDesc.length < 15) {
    errors.description = 'Describe the issue in at least 15 characters (no personal data).';
  } else if (cleanDesc.length > MAX_CORRECTION_DESC_LENGTH) {
    errors.description = `Keep the description under ${MAX_CORRECTION_DESC_LENGTH} characters.`;
  } else {
    const findings = detectSensitiveData(cleanDesc);
    if (findings.length > 0) {
      errors.description = `Blocked sensitive content: ${findings.map((f) => f.label).join(', ')}. Remove personal or account details before drafting.`;
    }
  }
  if (publicDataConfirmed !== true) {
    errors.publicDataConfirmed = 'Confirm that this draft contains no personal data or private complaints.';
  }

  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    sanitized: ok
      ? {
          id: `corr-${cleanRecordId.slice(0, 24)}-${category}`,
          recordId: cleanRecordId,
          ruleVersion: cleanVersion || 'unspecified',
          category,
          description: cleanDesc,
          visibility: 'private-local-draft-only',
          personalDataCollected: false,
        }
      : null,
  };
}

/**
 * Produces a redacted text preview showing what a sanitized correction draft looks like.
 * Never includes user identity, timestamps with timezone fingerprinting, or browser metadata.
 */
export function buildSanitizedCorrectionPreview(draft) {
  if (!draft) return '';
  return [
    'Civic Help Setu — Source Correction Draft (NOT a government complaint)',
    'Visibility: Private local draft (never posted publicly by this app)',
    `Source Record ID: ${draft.recordId}`,
    `Referenced Rule/Notice Version: ${draft.ruleVersion}`,
    `Category: ${draft.category}`,
    'Summary (sanitized, no personal identifiers):',
    draft.description,
    '',
    'Before sharing externally: verify official .gov.in/.nic.in circular details and re-check for any personal info.',
  ].join('\n');
}

/**
 * Builds a plain-text preparation summary for download/printing.
 * Deliberately OMITS `caseLabel` and `privateNote` to protect privacy on shared devices.
 */
export function buildPlainTextSummary({
  plan,
  checklistGroups,
  checkedItemIds,
  currentStage,
  ruleVersion,
  referenceDate,
}) {
  const checkedSet = new Set(checkedItemIds || []);
  const lines = [
    'Groundwater Extraction Permission & Borewell Compliance — Preparation Summary',
    'DISCLAIMER: Information and navigation aid only. Civic Help Setu does not issue approvals, verify legality, or act as a government service.',
    `Catalog Rule Version: ${ruleVersion}`,
    `Reference Date: ${referenceDate}`,
    '',
    `State / District: ${plan?.jurisdictionLabel || 'Incomplete selection'}`,
    `Local Area Type: ${plan?.localAreaLabel || 'Not selected'}`,
    `Activity: ${plan?.activityLabel || 'Not selected'}`,
    `Routing Note: ${plan?.summaryNote || 'Confirm current requirements directly with the issuing authority.'}`,
    `Current Self-Tracked Stage: ${currentStage?.label || '1. Verify jurisdiction & official notices'}`,
    '',
    'Authorities & Sources to Verify:',
  ];

  (plan?.tierAssignments || []).forEach((item) => {
    lines.push(
      `- [${item.tierLabel}] ${item.authorityName} | URL: ${item.officialUrl || 'Unavailable — verify offline'} | Last verified: ${item.lastVerified || 'Unverified'} | Version: ${item.ruleVersion || 'Not published'} | Freshness: ${item.freshness?.label || 'Unverified'}`,
    );
  });

  if (plan?.alerts?.length) {
    lines.push('', 'Transparency Alerts:');
    plan.alerts.forEach((alert) => {
      lines.push(`- [${alert.kind.toUpperCase()}] ${alert.title}: ${alert.message}`);
    });
  }

  lines.push('', 'Preparation Checklist (private labels and notes intentionally omitted):');
  (checklistGroups || []).forEach((group) => {
    lines.push(`\n${group.title} (${group.sourceAuthority} | ${group.ruleVersion || 'Verify version'})`);
    group.items.forEach((item) => {
      const mark = checkedSet.has(item.id) ? '[x]' : '[ ]';
      lines.push(`  ${mark} ${item.label} (${item.requirementTag})`);
    });
  });

  lines.push('', 'Emergency safety: For open/abandoned borewell hazards, call 112 immediately.');
  return lines.join('\n');
}

/**
 * Serializes a sanitized offline JSON draft (never includes correction reports containing unexpected keys).
 */
export function buildJsonDraftPayload({
  ruleVersion,
  workflow,
  currentStageId,
  checkedItemIds,
  caseLabel,
  privateNote,
}) {
  const labelCheck = validateCaseLabel(caseLabel);
  const noteCheck = validatePrivateNote(privateNote);
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      sourceRuleVersion: ruleVersion,
      workflow,
      currentStageId,
      checkedItemIds: Array.isArray(checkedItemIds) ? [...new Set(checkedItemIds)] : [],
      caseLabel: labelCheck.ok ? labelCheck.value : '',
      privateNote: noteCheck.ok ? noteCheck.value : '',
    },
    null,
    2,
  );
}
