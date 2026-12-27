/**
 * Privacy, bereavement-data avoidance, neutrality, and export-safety guards
 * for the Crematorium and Cemetery Environmental Compliance Notice Directory (#6222).
 */

export const PROHIBITED_PUBLIC_KEYS = Object.freeze([
  'deceasedName',
  'deceasedId',
  'dateOfDeath',
  'causeOfDeath',
  'familyName',
  'nextOfKin',
  'relativeName',
  'cremationToken',
  'deathCertificateNumber',
  'burialPlotOwner',
  'phone',
  'mobile',
  'email',
  'aadhaar',
  'pan',
  'homeAddress',
  'privateAddress',
  'reporterName',
  'reporterEmail',
  'reporterPhone',
  'vehicleNumber',
  'personalNotesPrivate',
]);

const PHONE_RE = /(?:\+91[-\s]?)?\b[6-9]\d{4}[-\s]?\d{5}\b/g;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const AADHAAR_RE = /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const VEHICLE_PLATE_RE =
  /\b(?:AN|AP|AR|AS|BR|CG|CH|DD|DL|DN|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|OR|PB|PY|RJ|SK|TN|TR|TS|UK|UP|WB)[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{4}\b/gi;

// Patterns suggesting personal details about deceased persons or grieving families
const BEREAVEMENT_PATTERNS = Object.freeze([
  {
    id: 'deceased_identity',
    pattern: /\b(deceased\s+(?:person|name|was)|late\s+(?:mr|mrs|ms|shri|smt)\.?|body\s+of)\b/i,
    message: 'Do not include names or identifiers of deceased persons.',
  },
  {
    id: 'death_certificate',
    pattern: /\b(death\s+cert(?:ificate)?(?:\s*(?:no|number|id|#))?|cremation\s+(?:token|slip|receipt)(?:\s*(?:no|number|#))?|burial\s+permit\s+(?:no|number))\b/i,
    message: 'Do not include death certificate, burial permit, or cremation token numbers.',
  },
  {
    id: 'cause_or_date_of_death',
    pattern: /\b(cause\s+of\s+death|died\s+(?:on|of|from)|passed\s+away\s+on)\b/i,
    message: 'Do not include cause or date of death for individuals.',
  },
  {
    id: 'family_details',
    pattern: /\b(next\s+of\s+kin|widow\s+of|son\s+of|daughter\s+of|wife\s+of|husband\s+of|family\s+(?:member|contact|address))\b/i,
    message: 'Do not include family relationships or private household details.',
  },
]);

// Patterns suggesting accusatory legal conclusions instead of neutral factual reporting
const ACCUSATORY_PATTERNS = Object.freeze([
  {
    term: 'illegal',
    suggestion: 'State what published document or condition could not be verified on the date checked.',
  },
  {
    term: 'violator',
    suggestion: 'Name the facility or operating body neutrally and ask the authority to confirm status.',
  },
  {
    term: 'violation',
    suggestion: 'Avoid asserting a violation; request clarification against the published condition.',
  },
  {
    term: 'guilty',
    suggestion: 'Only the competent authority or court can determine non-compliance.',
  },
  {
    term: 'corrupt',
    suggestion: 'Focus strictly on verifiable public documents, dates, and official URLs.',
  },
  {
    term: 'fraud',
    suggestion: 'Describe any discrepancy between two dated public records without alleging intent.',
  },
]);

export function detectPersonalOrBereavementData(text) {
  const input = String(text || '');
  const flags = [];
  if (!input.trim()) return { hasIssues: false, flags };

  if (PHONE_RE.test(input)) flags.push({ id: 'phone', message: 'Possible phone number detected — remove before saving or printing.' });
  PHONE_RE.lastIndex = 0;

  if (EMAIL_RE.test(input)) flags.push({ id: 'email', message: 'Possible email address detected — remove before saving or printing.' });
  EMAIL_RE.lastIndex = 0;

  if (AADHAAR_RE.test(input)) flags.push({ id: 'aadhaar', message: 'Possible 12-digit ID / Aadhaar number detected — remove immediately.' });
  AADHAAR_RE.lastIndex = 0;

  if (PAN_RE.test(input)) flags.push({ id: 'pan', message: 'Possible PAN identifier detected — remove immediately.' });
  PAN_RE.lastIndex = 0;

  if (VEHICLE_PLATE_RE.test(input)) flags.push({ id: 'vehicle', message: 'Possible vehicle registration number detected — remove before sharing.' });
  VEHICLE_PLATE_RE.lastIndex = 0;

  for (const rule of BEREAVEMENT_PATTERNS) {
    if (rule.pattern.test(input)) {
      flags.push({ id: rule.id, message: rule.message });
    }
  }

  return { hasIssues: flags.length > 0, flags };
}

export function detectAccusatoryLanguage(text) {
  const input = String(text || '');
  if (!input.trim()) return [];
  const findings = [];
  for (const rule of ACCUSATORY_PATTERNS) {
    const regex = new RegExp(`\\b${rule.term}\\b`, 'i');
    if (regex.test(input)) {
      findings.push({ term: rule.term, suggestion: rule.suggestion });
    }
  }
  return findings;
}

/**
 * Redacts common PII tokens and bereavement markers from free text before local storage or export.
 */
export function redactSensitiveText(text) {
  let out = String(text || '');
  out = out.replace(EMAIL_RE, '[REDACTED_EMAIL]');
  out = out.replace(AADHAAR_RE, '[REDACTED_ID]');
  out = out.replace(PAN_RE, '[REDACTED_PAN]');
  out = out.replace(PHONE_RE, '[REDACTED_PHONE]');
  out = out.replace(VEHICLE_PLATE_RE, '[REDACTED_VEHICLE]');
  // Reset stateful regex flags
  EMAIL_RE.lastIndex = 0;
  AADHAAR_RE.lastIndex = 0;
  PAN_RE.lastIndex = 0;
  PHONE_RE.lastIndex = 0;
  VEHICLE_PLATE_RE.lastIndex = 0;
  return out.trim();
}

/**
 * Recursively strips prohibited personal or bereavement keys from exported public records.
 */
export function stripProhibitedKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => stripProhibitedKeys(item));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const prohibited = new Set(PROHIBITED_PUBLIC_KEYS.map((k) => k.toLowerCase()));
  const cleaned = {};
  for (const [key, val] of Object.entries(value)) {
    if (prohibited.has(key.toLowerCase())) continue;
    cleaned[key] = stripProhibitedKeys(val);
  }
  return cleaned;
}

/**
 * Formula-safe CSV cell escaping (guards against CWE-1236 spreadsheet formula injection).
 */
export function escapeCsvCell(raw) {
  const str = String(raw ?? '');
  const trimmedLeading = str.replace(/^[\s]+/, '');
  const isFormulaRisk =
    trimmedLeading.length > 0 &&
    ['=', '+', '-', '@', '\t', '\r'].includes(trimmedLeading[0]);
  const safe = isFormulaRisk || str.startsWith('\t') || str.startsWith('\r') ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}
