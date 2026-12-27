import { DATA_LAYERS } from './schemas.js';

// Keys that must never appear in public-facing permit disclosures or exports.
export const PROHIBITED_SENSITIVE_KEYS = Object.freeze([
  'enforcementPatrol',
  'patrolRoute',
  'raidSchedule',
  'checkpostShift',
  'informantId',
  'informantName',
  'seizureCustodyLocation',
  'officerRoster',
  'officerBadgeNumber',
  'cctvBlindSpot',
  'vehicleRegistration',
  'vehiclePlate',
  'truckNumber',
  'tractorNumber',
  'driverName',
  'driverLicense',
  'chassisNumber',
  'engineNumber',
  'ownerPhone',
  'phone',
  'mobile',
  'email',
  'aadhaar',
  'pan',
  'homeAddress',
  'exactPersonalGps',
  'reporterIdentity',
  'legalOutcomeInference',
]);

// Matches Indian vehicle registration plate shapes like "MH-12-AB-1234", "UP32 AB 9999", "DL 4C AB 1234"
// Avoids matching permit identifiers such as "MH-RSM-2026-001" by requiring 1-2 digits right after state code.
const VEHICLE_PLATE_RE =
  /\b(?:AN|AP|AR|AS|BR|CG|CH|DD|DL|DN|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|OR|PB|PY|RJ|SK|TN|TR|TS|UK|UP|WB)[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{4}\b/gi;

const PHONE_RE = /(?:\+91[-\s]?)?\b[6-9]\d{4}[-\s]?\d{5}\b/g;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const AADHAAR_RE = /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
// High-precision personal GPS coordinates inside free-text citizen observations (5+ decimals)
const PERSONAL_GPS_RE = /\b\d{1,2}\.\d{5,}\s*[,°]\s*\d{1,3}\.\d{5,}\b/g;

const ENFORCEMENT_BLOCK_PATTERNS = [
  {
    pattern: /\b(raid\s+schedule|surprise\s+raid|night\s+patrol\s+route|patrol\s+timing)\b/i,
    reason: 'Sensitive enforcement operation schedules cannot be published.',
  },
  {
    pattern: /\b(check\s*post\s+shift|guard\s+roster|officer\s+deployment|informant\s+(id|name|phone))\b/i,
    reason: 'Enforcement staffing and informant identities must remain confidential.',
  },
  {
    pattern: /\b(seizure\s+yard\s+code|custody\s+gate\s+code|cctv\s+blind\s*spot)\b/i,
    reason: 'Sensitive security or seizure custody details cannot be stored.',
  },
];

const ACCUSATORY_CLAIM_PATTERNS = [
  {
    pattern: /\b(illegal\s+confirmed|guilty\s+operator|convicted\s+of\s+theft|bribery\s+confirmed|sand\s+mafia\s+confirmed)\b/i,
    reason:
      'Do not record unverified legal conclusions or accusations; describe factual observations only.',
  },
];

export function redactCitizenText(input) {
  if (typeof input !== 'string') {
    return { sanitizedText: '', redactions: [] };
  }
  const redactions = [];
  let text = input;

  const rules = [
    { regex: VEHICLE_PLATE_RE, token: '[VEHICLE-REDACTED]', type: 'vehicle_plate' },
    { regex: EMAIL_RE, token: '[EMAIL-REDACTED]', type: 'email' },
    { regex: PHONE_RE, token: '[PHONE-REDACTED]', type: 'phone' },
    { regex: AADHAAR_RE, token: '[ID-REDACTED]', type: 'aadhaar' },
    { regex: PAN_RE, token: '[PAN-REDACTED]', type: 'pan' },
    { regex: PERSONAL_GPS_RE, token: '[PERSONAL-COORDS-REDACTED]', type: 'exact_gps' },
  ];

  for (const rule of rules) {
    let count = 0;
    text = text.replace(rule.regex, () => {
      count += 1;
      return rule.token;
    });
    if (count > 0) {
      redactions.push({ type: rule.type, count });
    }
  }

  return { sanitizedText: text.trim(), redactions };
}

export function validateCitizenObservation(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Observation input is required'], record: null, redactions: [] };
  }

  const permitId = typeof raw.permitId === 'string' ? raw.permitId.trim() : '';
  const summary = typeof raw.summary === 'string' ? raw.summary.trim() : '';
  const landmarkRef = typeof raw.landmarkRef === 'string' ? raw.landmarkRef.trim() : '';
  const observedDate = typeof raw.observedDate === 'string' ? raw.observedDate.trim() : '';

  if (!permitId) {
    errors.push('Select the permit ID associated with this observation.');
  }
  if (!summary || summary.length < 10) {
    errors.push('Enter a factual observation description (at least 10 characters).');
  }
  if (summary.length > 800) {
    errors.push('Keep observations concise (maximum 800 characters).');
  }
  if (!observedDate || !/^\d{4}-\d{2}-\d{2}$/.test(observedDate)) {
    errors.push('Provide the observation date in YYYY-MM-DD format.');
  }

  const combinedText = `${summary} ${landmarkRef}`;
  for (const rule of ENFORCEMENT_BLOCK_PATTERNS) {
    if (rule.pattern.test(combinedText)) {
      errors.push(rule.reason);
    }
  }
  for (const rule of ACCUSATORY_CLAIM_PATTERNS) {
    if (rule.pattern.test(combinedText)) {
      errors.push(rule.reason);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, record: null, redactions: [] };
  }

  const summaryRedaction = redactCitizenText(summary);
  const landmarkRedaction = redactCitizenText(landmarkRef);
  const redactions = [...summaryRedaction.redactions, ...landmarkRedaction.redactions];

  return {
    valid: true,
    errors: [],
    redactions,
    record: {
      id: raw.id || `OBS-${Date.now()}`,
      layer: DATA_LAYERS.CITIZEN_OBSERVATION,
      verificationStatus: 'unverified',
      permitId,
      observedDate,
      landmarkRef: landmarkRedaction.sanitizedText || 'Not specified',
      summary: summaryRedaction.sanitizedText,
      redactionsApplied: redactions.length > 0,
      storedLocallyOnly: true,
      note: 'Unverified local observation — does not alter official permit status or boundaries.',
    },
  };
}

export function sanitizePublicPermitRecord(value, removedKeys = []) {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePublicPermitRecord(item, removedKeys));
  }
  if (!value || typeof value !== 'object') {
    return value;
  }
  const clean = {};
  const blockedLower = new Set(PROHIBITED_SENSITIVE_KEYS.map((k) => k.toLowerCase()));
  for (const [key, entry] of Object.entries(value)) {
    if (blockedLower.has(key.toLowerCase())) {
      removedKeys.push(key);
      continue;
    }
    clean[key] = sanitizePublicPermitRecord(entry, removedKeys);
  }
  return clean;
}

export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  // Neutralize spreadsheet formula prefixes (CWE-1236)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}
