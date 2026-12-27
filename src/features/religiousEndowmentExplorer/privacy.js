/**
 * Privacy, personal-data protection, sensitive site-security guard,
 * and safe export utilities for the Religious Endowment Explorer.
 *
 * Safeguards:
 * - Blocks/redacts private beneficiary details (Aadhaar, PAN, phone, email,
 *   bank account numbers, residential addresses, private IDs).
 * - Flags/redacts sensitive site-security details (CCTV layouts, alarm codes,
 *   sanctum/strongroom key custody, guard rosters, treasury transfer routes).
 * - Neutralizes CSV spreadsheet formulas (=, +, -, @, \t, \r).
 */

const PII_PATTERNS = [
  { name: 'aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-AADHAAR]' },
  { name: 'pan', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g, replacement: '[REDACTED-PAN]' },
  { name: 'email', regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, replacement: '[REDACTED-EMAIL]' },
  { name: 'phone', regex: /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, replacement: '[REDACTED-PHONE]' },
  { name: 'ifsc', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED-IFSC]' },
  { name: 'bank_account', regex: /\b(?:a\/c|acct|account)\s*(?:no\.?|number|#)?\s*[:=-]?\s*\d{9,18}\b/gi, replacement: '[REDACTED-ACCOUNT]' },
];

const SITE_SECURITY_TERMS = [
  { name: 'cctv_blind_spot', regex: /\bcctv\s+(?:blind\s*spot|camera\s+layout|dead\s*zone|angle)\b/gi },
  { name: 'alarm_code', regex: /\b(?:alarm|keypad|vault|locker)\s+(?:code|pin|password|bypass)\b/gi },
  { name: 'key_custody', regex: /\b(?:sanctum|strongroom|treasury|hundi)\s+(?:key\s+custody|keyholder|master\s+key|combination)\b/gi },
  { name: 'guard_roster', regex: /\b(?:security\s+guard|watchman|patrol)\s+(?:roster|shift\s+gap|schedule|rotation)\b/gi },
  { name: 'treasury_route', regex: /\b(?:cash|treasury|jewellery|ornament|hundi)\s+(?:transfer\s+route|escort\s+route|pickup\s+time)\b/gi },
];

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'beneficiaryName',
  'beneficiaryPhone',
  'beneficiaryEmail',
  'beneficiaryAddress',
  'aadhaar',
  'aadhaarNumber',
  'pan',
  'panNumber',
  'bankAccount',
  'bankAccountNumber',
  'cctvMap',
  'alarmCode',
  'vaultCombination',
  'keyCustodyHolder',
  'guardRoster',
  'treasuryRoute',
  'strongroomFloorplan',
  'securityBlindSpots',
]);

/**
 * Redact common Indian PII patterns and sensitive site-security phrases from
 * user-entered notes before storing locally or exporting.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string') return '';
  let result = input;
  for (const rule of PII_PATTERNS) {
    result = result.replace(rule.regex, rule.replacement);
  }
  for (const sec of SITE_SECURITY_TERMS) {
    result = result.replace(sec.regex, '[REDACTED-SITE-SECURITY]');
  }
  return result;
}

/**
 * Scan a string and return categories of potential PII or site-security leaks.
 */
export function detectSensitiveContent(input) {
  if (typeof input !== 'string' || !input.trim()) {
    return { clean: true, piiFindings: [], securityFindings: [] };
  }
  const piiFindings = [];
  const securityFindings = [];

  for (const rule of PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(input)) {
      piiFindings.push(rule.name);
    }
  }
  for (const sec of SITE_SECURITY_TERMS) {
    sec.regex.lastIndex = 0;
    if (sec.regex.test(input)) {
      securityFindings.push(sec.name);
    }
  }
  return {
    clean: piiFindings.length === 0 && securityFindings.length === 0,
    piiFindings,
    securityFindings,
  };
}

/**
 * Recursively inspect a public record object to ensure no forbidden
 * private beneficiary fields, PII values, or sensitive site-security fields exist.
 */
export function assertPublicRecordSafe(record) {
  const violations = [];

  function walk(node, path) {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      const scan = detectSensitiveContent(node);
      if (!scan.clean) {
        violations.push(
          `Sensitive content at "${path}": ${[...scan.piiFindings, ...scan.securityFindings].join(', ')}`
        );
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        if (FORBIDDEN_PUBLIC_KEYS.has(key)) {
          violations.push(`Forbidden public field key "${key}" at "${path}.${key}"`);
        }
        walk(value, `${path}.${key}`);
      }
    }
  }

  walk(record, 'record');
  return {
    safe: violations.length === 0,
    violations,
  };
}

/**
 * Neutralize spreadsheet formula injection when exporting CSV cells.
 */
export function neutralizeCsvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(text);
  const safeText = needsPrefix ? `'${text}` : text;
  if (/[",\n\r]/.test(safeText)) {
    return `"${safeText.replaceAll('"', '""')}"`;
  }
  return safeText;
}

/**
 * Convert rows of provenance log entries to a formula-safe CSV string.
 */
export function exportProvenanceCsv(entries) {
  const headers = [
    'recordId',
    'fieldPath',
    'sourceRef',
    'sourceUrl',
    'extractionMethod',
    'extractedAt',
    'verifiedByRole',
    'lastVerifiedDate',
    'confidenceNote',
  ];
  const lines = [headers.join(',')];
  for (const row of Array.isArray(entries) ? entries : []) {
    lines.push(headers.map((col) => neutralizeCsvCell(row?.[col] ?? '')).join(','));
  }
  return lines.join('\n');
}

/**
 * Build a compact (< 4 KB) redacted plain-text query / objection preparation memo.
 * Does NOT submit anything online or claim official filing status.
 */
export function buildQueryObjectionMemo({
  record,
  submissionType,
  topic,
  draftNote,
  applicantCategory,
  preparedDate,
}) {
  const safeNote = redactSensitiveText(draftNote || '').trim();
  const safeTopic = redactSensitiveText(topic || '').trim();
  const lines = [
    'OFFICIAL QUERY / OBJECTION PREPARATION DRAFT (LOCAL ONLY — NOT SUBMITTED)',
    '=======================================================================',
    `Prepared on: ${preparedDate || 'Date not set'}`,
    `Submission type: ${submissionType === 'objection' ? 'Formal Objection' : 'Information Query'}`,
    `Authority: ${record?.authorityName || 'Not specified'} (${record?.jurisdiction || 'Not specified'})`,
    `District: ${record?.district || 'Not specified'}`,
    `Asset Reference: ${record?.assetReference || 'Not disclosed'}`,
    `Notice ID: ${record?.id || 'Not specified'}`,
    `Official Source URL: ${record?.officialSourceUrl || 'Not available'}`,
    `Latest Notice Effective Date: ${record?.effectiveDate || 'Not disclosed'}`,
    `Applicant Category: ${applicantCategory || 'Member of the Public'}`,
    '',
    `Subject: ${safeTopic || '[Enter brief subject without personal IDs]'}`,
    '',
    'Draft Query / Objection Statement:',
    safeNote || '[Add factual points referencing clause/order numbers only. Do not include Aadhaar, PAN, bank details, or private beneficiary names.]',
    '',
    'Reminder:',
    '- File through the official portal or administering office counter noted in the notice.',
    '- Keep your official acknowledgement receipt number safely offline.',
    '- This memo is a local preparation worksheet and is not transmitted to any authority.',
  ];
  return lines.join('\n').slice(0, 3900);
}
