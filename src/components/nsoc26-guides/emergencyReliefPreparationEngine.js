const MAX_TEXT = 500;
const SENSITIVE_PATTERNS = [
  { name: 'Aadhaar-like number', pattern: /\b\d{12}\b/ },
  { name: 'OTP or one-time password', pattern: /\b(?:otp|one[- ]time password)\b/i },
  { name: 'bank account detail', pattern: /\b(?:account number|a\/c no\.?|ifsc)\b/i },
  { name: 'password or PIN', pattern: /\b(?:password|passcode|pin)\b/i },
];

export const RELIEF_FIELDS = [
  { name: 'jurisdiction', label: 'State / district / block', required: true, maxLength: 160 },
  { name: 'reliefType', label: 'Relief service or benefit', required: true, maxLength: 120 },
  { name: 'preferredLanguage', label: 'Preferred assistance language', required: true, maxLength: 80 },
  { name: 'formTitle', label: 'Official form title / version', required: false, maxLength: 160 },
  { name: 'issuingAuthority', label: 'Issuing department / authority', required: false, maxLength: 160 },
  { name: 'publicationDate', label: 'Form publication / revision date', required: false, maxLength: 10 },
  { name: 'officialFormUrl', label: 'Official form URL', required: false, maxLength: 500 },
  { name: 'difficulty', label: 'Non-sensitive form question or difficulty', required: true, maxLength: MAX_TEXT },
];

export const RELIEF_CHECKLIST_GROUPS = [
  { id: 'source', title: 'Confirm the official form', items: [
    'Locate the notice on the responsible State/UT or district website.',
    'Record the form title, issuing department, version and publication date.',
    'Open the source and confirm it is controlled by the responsible authority.',
    'Ask the department which version is accepted if multiple versions appear.',
  ] },
  { id: 'language', title: 'Check language assistance', items: [
    'Ask whether an official translation or assisted-filling service is available.',
    'Confirm that the translated copy matches the current official form version.',
    'Mark any field whose meaning differs between the official and assisted copy.',
    'Do not treat machine translation or forwarded social-media copies as official.',
  ] },
  { id: 'documents', title: 'Prepare only required documents', items: [
    'Use the current authority checklist; do not infer extra documents.',
    'Check whether originals, self-attested copies or digital uploads are required.',
    'Keep identity numbers, bank details, OTPs and medical records out of this workspace.',
  ] },
  { id: 'grievance', title: 'Choose the right grievance channel', items: [
    'Confirm the office responsible for the specific relief programme.',
    'Use the published State/UT or district grievance route where applicable.',
    'Use CPGRAMS only for matters within Central Government jurisdiction.',
    'Keep the acknowledgement and reference number privately after submission.',
  ] },
];

export const RELIEF_SCENARIOS = [
  { id: 'no-translation', title: 'No official translation is published', guidance: 'Ask the issuing department or an authorised facilitation centre whether assisted filling is available. Do not submit a machine-translated form as if it were an official version.' },
  { id: 'conflicting-versions', title: 'Two form versions appear online', guidance: 'Compare publication dates and issuing authorities. If acceptance is unclear, request written confirmation from the issuing office before preparing the final application.' },
  { id: 'portal-language', title: 'The portal is not available in the preferred language', guidance: 'Look for an officially listed help desk, facilitation centre or assisted service. Never share passwords, OTPs or account credentials with an intermediary.' },
  { id: 'wrong-office', title: 'A grievance is redirected to another office', guidance: 'Record the receiving office and reason for redirection. Confirm the competent authority from an official department directory; do not assume the first office has accepted the case.' },
];

export function isOfficialHttpsUrl(value) {
  if (!String(value || '').trim()) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function detectSensitiveContent(value) {
  const text = String(value || '');
  return SENSITIVE_PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);
}

export function validateReliefPreparation(values) {
  const errors = {};
  const warnings = [];
  for (const field of RELIEF_FIELDS) {
    const value = String(values[field.name] || '').trim();
    if (field.required && !value) errors[field.name] = 'This field is required.';
    if (value.length > field.maxLength) errors[field.name] = `Keep this entry within ${field.maxLength} characters.`;
    const sensitive = detectSensitiveContent(value);
    if (sensitive.length) errors[field.name] = 'Remove sensitive identifiers or credentials before continuing.';
  }
  if (values.officialFormUrl && !isOfficialHttpsUrl(values.officialFormUrl)) {
    errors.officialFormUrl = 'Use an HTTPS link without embedded credentials, or leave this field blank until verified.';
  }
  if (values.publicationDate) {
    const parsed = new Date(values.publicationDate + 'T00:00:00Z');
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== values.publicationDate) {
      errors.publicationDate = 'Enter a valid publication date.';
    } else if (values.publicationDate > new Date().toISOString().slice(0, 10)) {
      errors.publicationDate = 'Publication date cannot be in the future.';
    }
  }
  if (!values.formTitle?.trim() || !values.issuingAuthority?.trim() || !values.publicationDate) {
    warnings.push('Form identity is incomplete. Confirm the current version with the issuing authority before relying on it.');
  }
  return { errors, warnings, valid: Object.keys(errors).length === 0 };
}

export function validateChronology(entries) {
  const errors = {};
  entries.forEach((entry, index) => {
    if (!entry.date) errors[index] = 'Add the date or remove this empty chronology row.';
    else {
      const parsed = new Date(entry.date + 'T00:00:00Z');
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== entry.date) errors[index] = 'Enter a valid date.';
    }
    if (String(entry.event || '').length > 240) errors[index] = 'Keep the event description within 240 characters.';
    if (detectSensitiveContent(entry.event).length) errors[index] = 'Remove sensitive identifiers or credentials.';
  });
  return errors;
}

export function getFormFreshness(publicationDate, asOf = new Date().toISOString().slice(0, 10)) {
  if (!publicationDate) return { state: 'unknown', label: 'Revision date not recorded' };
  const parsed = new Date(publicationDate + 'T00:00:00Z');
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== publicationDate) return { state: 'invalid', label: 'Revision date is invalid' };
  if (publicationDate > asOf) return { state: 'future', label: 'Revision date is in the future' };
  const age = Math.floor((Date.parse(asOf + 'T00:00:00Z') - parsed.getTime()) / 86400000);
  return age > 365 ? { state: 'stale', label: 'Revision is over one year old; reconfirm current version' } : { state: 'recorded', label: 'Revision date recorded; acceptance still needs authority confirmation' };
}

export function buildReliefPreparationNote(values, completedIds, chronology = []) {
  const validation = validateReliefPreparation(values);
  const chronologyErrors = validateChronology(chronology);
  if (!validation.valid || Object.keys(chronologyErrors).length) {
    return { ok: false, errors: validation.errors, chronologyErrors, warnings: validation.warnings, text: '' };
  }
  const rows = [
    'Emergency relief grievance preparation note',
    'Prepared locally: ' + new Date().toISOString(),
    '',
    ...RELIEF_FIELDS.map((field) => field.label + ': ' + (String(values[field.name] || '').trim() || 'Not supplied')),
    '',
    'Form revision check: ' + getFormFreshness(values.publicationDate).label,
    '',
    'Issue chronology:',
    ...(chronology.length ? chronology.map((row) => row.date + ' — ' + row.event) : ['No chronology entries supplied.']),
    '',
    'Preparation checklist:',
    ...RELIEF_CHECKLIST_GROUPS.flatMap((group) => [group.title, ...group.items.map((item, index) => (completedIds.includes(group.id + ':' + index) ? '[x] ' : '[ ] ') + item)]),
    '',
    'Important: This is a citizen-prepared note only. It has not been translated by an authorised translator, submitted to an authority, or accepted as a grievance. Confirm the current form, eligibility and channel directly with the issuing department.',
  ];
  return { ok: true, errors: {}, chronologyErrors: {}, warnings: validation.warnings, text: rows.join('\n') };
}
