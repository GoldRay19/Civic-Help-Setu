/**
 * Applicant identity protection, sensitive eligibility-document safeguards,
 * PII scrubbing, and formula-safe text/CSV/JSON exports (#5510).
 *
 * Acceptance criteria enforced:
 * - Track a user's private application milestones without exposing other applicants' personal details.
 * - Protect applicant identities and sensitive eligibility documents.
 */

export const SENSITIVE_ELIGIBILITY_DOCUMENTS = Object.freeze([
  Object.freeze({
    id: 'income_certificate',
    label: 'Family Income Certificate / BPL Card',
    sensitivity: 'high',
    guidance:
      'Keep original/digital certificate on official portals or physical files only. Do not enter certificate numbers, household income figures with names, or scan images here.',
  }),
  Object.freeze({
    id: 'caste_tribe_ews_certificate',
    label: 'Caste / Tribe / EWS / Non-Creamy Layer Certificate',
    sensitivity: 'high',
    guidance:
      'Used by the competent authority solely for category reservation verification. Never paste certificate serial numbers or personal family particulars into browser tools.',
  }),
  Object.freeze({
    id: 'disability_udid_certificate',
    label: 'UDID Card / Medical Disability Assessment Certificate',
    sensitivity: 'critical',
    guidance:
      'Contains protected health and identity data. Never upload medical reports or enter UDID/enrolment numbers into this explorer.',
  }),
  Object.freeze({
    id: 'identity_address_proof',
    label: 'Aadhaar / Voter ID / Ration Card / Domicile Proof',
    sensitivity: 'critical',
    guidance:
      'Do not enter Aadhaar, VID, PAN, mobile numbers, bank account numbers, or full residential street addresses.',
  }),
  Object.freeze({
    id: 'admission_bonafide_employment',
    label: 'Bonafide Admission Receipt / Employment & Salary Letter',
    sensitivity: 'moderate',
    guidance:
      'Confirm institution/employer endorsement offline. Track only completion status ("Verified offline") and non-sensitive filing dates.',
  }),
]);

export const FORBIDDEN_PII_KEYS = Object.freeze([
  'aadhaar',
  'aadhar',
  'pan',
  'phone',
  'mobile',
  'telephone',
  'whatsapp',
  'email',
  'contactEmail',
  'bankAccount',
  'accountNumber',
  'ifsc',
  'upi',
  'udidNumber',
  'incomeCertificateNo',
  'casteCertificateNo',
  'applicantName',
  'otherApplicantName',
  'candidateList',
  'studentNames',
  'meritListPersonalRows',
  'rollNumber',
  'roomNumber',
  'homeAddress',
]);

const FORBIDDEN_PII_KEY_SET = new Set(FORBIDDEN_PII_KEYS.map((k) => k.toLowerCase()));

const PII_PATTERNS = Object.freeze([
  {
    key: 'aadhaar',
    label: 'Aadhaar-like number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-AADHAAR]',
  },
  {
    key: 'pan',
    label: 'PAN',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'udid',
    label: 'UDID number',
    regex: /\b(?:UDID|MH|KA|OD|UP|DL|TN)[A-Z0-9-]{10,20}\b/g,
    replacement: '[REDACTED-UDID]',
  },
  {
    key: 'email',
    label: 'Email address',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'phone',
    label: 'Phone number',
    regex: /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED-IFSC]',
  },
  {
    key: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|oksbi|okhdfcbank|okicici|paytm|ibl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    key: 'bank_account',
    label: 'Account number',
    regex: /\b(?:a\/c|acct|account)[\s:#-]*(?:no\.?[\s:#-]*)?\d{9,18}\b/gi,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    key: 'named_applicant',
    label: 'Applicant/student personal reference',
    regex: /\b(?:Applicant|Candidate|Student|Resident|Roommate|Roll\s*No\.?|Room\s*No\.?)\s*[:=-]\s*[A-Za-z0-9.-]+(?:\s+[A-Za-z0-9.-]+){0,2}/gi,
    replacement: '[REDACTED-IDENTITY]',
  },
]);

/**
 * Scrub sensitive personal identifiers and other-applicant references from free text.
 */
export function redactSensitiveText(rawText) {
  if (typeof rawText !== 'string') {
    return { sanitized: '', redactions: [], hadSensitiveData: false };
  }
  let sanitized = rawText;
  const redactions = [];

  for (const rule of PII_PATTERNS) {
    const matches = sanitized.match(rule.regex);
    if (matches && matches.length > 0) {
      redactions.push({ type: rule.key, label: rule.label, count: matches.length });
      sanitized = sanitized.replace(rule.regex, rule.replacement);
    }
  }

  return {
    sanitized,
    redactions,
    hadSensitiveData: redactions.length > 0,
  };
}

/**
 * Verify that public dataset entries and saved objects contain no PII keys
 * or exposed peer-applicant details.
 */
export function assertNoOtherApplicantDetails(value, contextPath = 'record') {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoOtherApplicantDetails(item, `${contextPath}[${index}]`));
    return true;
  }
  if (typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_PII_KEY_SET.has(key.toLowerCase())) {
        const err = new Error(
          `Forbidden applicant PII or sensitive document key "${key}" at "${contextPath}".`
        );
        err.code = 'PII_KEY_FORBIDDEN';
        throw err;
      }
      assertNoOtherApplicantDetails(nested, `${contextPath}.${key}`);
    }
  }
  return true;
}

/**
 * Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) before quoting.
 */
export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  const { sanitized } = redactSensitiveText(str);
  const safe = /^[=+\-@\t\r]/.test(sanitized) ? `'${sanitized}` : sanitized;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Export official seat-category & waitlist comparison rows as formula-safe CSV.
 * Never exports private user milestones or peer-applicant identities.
 */
export function exportComparisonCsv(rows) {
  const headers = [
    'Hostel / Scheme',
    'Hostel Type',
    'Source Authority',
    'Academic Year',
    'Effective Date',
    'Verification Timestamp',
    'Published Total Seats',
    'Published Allotted Seats',
    'Live Vacancy Status',
    'Waitlist Disclosure Status',
    'Merit List Revision Status',
    'Official Portal URL',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows || []) {
    lines.push(
      [
        row.hostelName,
        row.hostelTypeLabel,
        row.sourceAuthorityName,
        row.academicYear,
        row.effectiveDate,
        row.verificationTimestamp,
        row.publishedTotalSeats ?? 'Not disclosed',
        row.publishedAllottedSeats ?? 'Not disclosed',
        row.liveVacancyLabel,
        row.waitlistStatusLabel,
        row.revisionStatusLabel,
        row.portalUrl,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

/**
 * Export a low-bandwidth plain-text official brief + user clarification checklist.
 * Scrubs any accidentally typed sensitive identifiers first.
 */
export function buildPlainTextClarificationMemo({
  hostelName,
  authorityName,
  department,
  academicYear,
  portalUrl,
  scenarioTitle,
  checkedItems,
  userQuestionNote,
  referencePlaceholder = '[Your Official Application Reference ID — keep private]',
}) {
  const { sanitized: cleanQuestion } = redactSensitiveText(userQuestionNote || '');
  const lines = [
    'GOVERNMENT HOSTEL STATUS CLARIFICATION & TRANSPARENCY RECORD',
    'Generated locally in Civic Help Setu (not submitted automatically)',
    '',
    `Hostel / Programme: ${hostelName || 'Not selected'}`,
    `Competent Authority: ${authorityName || 'Not specified'} (${department || 'Department'})`,
    `Academic Year: ${academicYear || 'Not specified'}`,
    `Official Source URL: ${portalUrl || 'Verify via state/institution portal'}`,
    `Clarification Topic: ${scenarioTitle || 'General application / waitlist status'}`,
    `Reference Placeholder: ${referencePlaceholder}`,
    '',
    'CHECKLIST ITEMS CONFIRMED:',
    ...(checkedItems && checkedItems.length
      ? checkedItems.map((item) => `- [x] ${item}`)
      : ['- [ ] No checklist items marked yet']),
    '',
    'SPECIFIC NON-SENSITIVE CLARIFICATION QUESTION:',
    cleanQuestion.trim() || 'Requesting confirmation of published allotment notice / waitlist movement schedule and document verification status.',
    '',
    'PRIVACY & NON-PREDICTION SAFEGUARDS:',
    '- Do NOT include Aadhaar, PAN, phone number, bank details, caste/income/UDID certificate numbers, or scans.',
    '- Do NOT request other applicants’ personal details, contact information, or confidential records.',
    '- This note does not estimate rank, predict selection, or confirm live vacancy.',
  ];
  return lines.join('\n');
}
