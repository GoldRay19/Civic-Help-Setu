/**
 * @file privacy.js
 * @description Privacy and operational-safety guards for the Quarry Rehabilitation Plan
 * Milestone & Post-Closure Monitoring Explorer (#6224).
 *
 * Responsibilities:
 * - Strip operationally sensitive site-access details (gate PINs, keybox codes, exact GPS
 *   access coordinates, explosive/magazine bunker locations, security shift rosters).
 * - Redact personal/confidential identifiers (emails, phone numbers, Aadhaar-like numbers,
 *   PAN-like identifiers, bank account hints) from public-facing text and local drafts.
 * - Validate official source URLs strictly (http/https only; reject script/data URIs).
 * - Neutralize CSV formula injection on exported text values.
 */

export const SENSITIVE_SITE_ACCESS_KEYS = Object.freeze([
  'gateCode',
  'gatePin',
  'keyboxCode',
  'accessKey',
  'securityRoster',
  'securityShiftSchedule',
  'magazineLocation',
  'explosiveStorageDetails',
  'exactAccessCoordinates',
  'haulRoadEntryPin',
  'cctvBlindSpots',
  'internalAccessNotes',
  'contractorPrivatePhone',
  'siteManagerEmail',
  'ownerPersonalAddress',
  'aadhaarNumber',
  'panNumber',
  'bankAccount',
]);

const REDACTION_RULES = [
  {
    name: 'email',
    pattern: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'phone',
    pattern: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'aadhaar',
    pattern: /(?<!\d)\d{4}[\s-]?\d{4}[\s-]?\d{4}(?!\d)/g,
    replacement: '[REDACTED_ID]',
  },
  {
    name: 'pan',
    pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED_TAX_ID]',
  },
  {
    name: 'gateOrAccessCode',
    pattern:
      /\b(?:gate\s*(?:code|pin|password)|keybox\s*(?:code|pin)|padlock\s*code|access\s*(?:code|pin|key))\s*[:=#-]?\s*[A-Z0-9*#_-]{3,20}\b/gi,
    replacement: '[REDACTED_SITE_ACCESS]',
  },
  {
    name: 'exactCoordinates',
    pattern: /\b-?(?:[1-8]?\d\.\d{4,})\s*,\s*-?(?:1[0-7]\d|[1-9]?\d)\.\d{4,}\b/g,
    replacement: '[REDACTED_COORDINATES]',
  },
  {
    name: 'magazineLocation',
    pattern:
      /\b(?:explosive(?:s)?\s+magazine|detonator\s+bunker|blast(?:ing)?\s+shed)\s*(?:at|near|behind|located|:)\s*[^.;\n]{3,80}/gi,
    replacement: '[REDACTED_SENSITIVE_LOCATION]',
  },
];

/**
 * Redact personal identifiers and operationally sensitive site-access details from text.
 * Returns both the sanitized string and the categories that triggered redaction.
 */
export function redactSensitiveText(input) {
  if (typeof input !== 'string' || input.length === 0) {
    return { redacted: '', flags: [], wasRedacted: false };
  }

  let output = input;
  const flags = new Set();

  for (const rule of REDACTION_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(output)) {
      flags.add(rule.name);
      rule.pattern.lastIndex = 0;
      output = output.replace(rule.pattern, rule.replacement);
    }
  }

  return {
    redacted: output,
    flags: Array.from(flags),
    wasRedacted: flags.size > 0,
  };
}

/**
 * Recursively remove operationally sensitive site-access keys and PII fields from a
 * record before exposing it in public-facing views, citations, or print summaries.
 */
export function stripOperationalAndPersonalFields(value) {
  if (Array.isArray(value)) {
    return value.map(stripOperationalAndPersonalFields);
  }
  if (!value || typeof value !== 'object') {
    if (typeof value === 'string') {
      return redactSensitiveText(value).redacted;
    }
    return value;
  }

  const forbidden = new Set(SENSITIVE_SITE_ACCESS_KEYS.map((k) => k.toLowerCase()));
  const cleaned = {};

  for (const [key, entry] of Object.entries(value)) {
    if (forbidden.has(key.toLowerCase())) {
      continue;
    }
    cleaned[key] = stripOperationalAndPersonalFields(entry);
  }

  return cleaned;
}

/**
 * Check whether an object still contains any forbidden operational/personal keys.
 */
export function findSensitiveFieldKeys(record) {
  const found = new Set();
  const forbidden = new Set(SENSITIVE_SITE_ACCESS_KEYS.map((k) => k.toLowerCase()));

  function walk(node, path) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    for (const [key, val] of Object.entries(node)) {
      const nextPath = path ? `${path}.${key}` : key;
      if (forbidden.has(key.toLowerCase())) {
        found.add(nextPath);
      } else {
        walk(val, nextPath);
      }
    }
  }

  walk(record, '');
  return Array.from(found);
}

/**
 * Strictly validate an external official URL. Only http: and https: URLs with a valid
 * hostname are allowed. Returns null for empty, malformed, or unsafe URLs.
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!parsed.hostname || parsed.hostname.includes(' ')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) when formatting exports.
 */
export function sanitizeExportCell(value) {
  const str = String(value ?? '');
  const redacted = redactSensitiveText(str).redacted;
  if (/^[=+\-@\t\r]/.test(redacted)) {
    return `'${redacted}`;
  }
  return redacted;
}
