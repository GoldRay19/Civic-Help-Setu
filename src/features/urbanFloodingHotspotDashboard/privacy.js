/**
 * Privacy minimization, sensitive-data detection, redaction, public-projection
 * isolation, and export gating for the Urban Flooding Hotspot Reporting and
 * Drainage Accountability Dashboard (#6895).
 */

import {
  DATA_LAYERS,
  EVIDENCE_ALLOWED_EXTENSIONS,
  EVIDENCE_BLOCKED_EXTENSIONS,
  EVIDENCE_MAX_BYTES,
} from './schema.js';

const MAX_SCAN_LENGTH = 5000;

const SENSITIVE_RULES = Object.freeze([
  {
    type: 'password_or_otp',
    label: 'Password, OTP, PIN, or secret token',
    severity: 'blocking',
    replacement: '[REDACTED-SECRET]',
    regex:
      /\b(?:otp|one[- ]time[- ]password|password|passcode|pin|api[-_ ]?key|bearer|secret|access[-_ ]?token)\s*[:=-]?\s*[A-Za-z0-9._~+/=-]{4,}\b|\b(?:AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|sk_(?:live|test)_[0-9A-Za-z]{16,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/gi,
  },
  {
    type: 'aadhaar',
    label: 'Aadhaar-like 12-digit identifier',
    severity: 'blocking',
    replacement: '[REDACTED-AADHAAR]',
    regex:
      /\b(?:aadhaar|aadhar|uidai)?\s*[:#-]?\s*[2-9]\d{3}[\s-]\d{4}[\s-]\d{4}\b|\b(?:aadhaar|aadhar|uidai)\s*(?:no\.?|number|#|:|-)?\s*[2-9]\d{11}\b/gi,
  },
  {
    type: 'pan',
    label: 'PAN-like tax identifier',
    severity: 'blocking',
    replacement: '[REDACTED-PAN]',
    regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g,
  },
  {
    type: 'bank_or_card',
    label: 'Bank account, card number, or IFSC code',
    severity: 'blocking',
    replacement: '[REDACTED-FINANCIAL-ID]',
    regex: /\b(?:\d[ -]*?){13,19}\b|\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
  },
  {
    type: 'upi',
    label: 'UPI payment handle',
    severity: 'blocking',
    replacement: '[REDACTED-UPI]',
    regex:
      /\b[a-zA-Z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|barodampay|idfcbank|kotak|sbi|hdfcbank|icici)\b/gi,
  },
  {
    type: 'email',
    label: 'Email address',
    severity: 'blocking',
    replacement: '[REDACTED-EMAIL]',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  },
  {
    type: 'phone',
    label: 'Phone or mobile number',
    severity: 'blocking',
    replacement: '[REDACTED-PHONE]',
    regex:
      /(?:\+91[\s-]?)?(?<!\d)[6-9]\d{9}(?!\d)|(?:\+91[\s-]?)?[6-9]\d{4}[\s-]\d{5}(?!\d)|\b0\d{2,4}[-\s]\d{6,8}\b/g,
  },
  {
    type: 'vehicle_plate',
    label: 'Vehicle registration number',
    severity: 'blocking',
    replacement: '[REDACTED-VEHICLE]',
    regex: /\b(?:AP|AR|AS|BR|CG|CH|DD|DL|DN|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|OR|PB|PY|RJ|SK|TN|TR|TS|UK|UP|WB)[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi,
  },
  {
    type: 'exact_gps',
    label: 'Exact GPS coordinates (3+ decimal places)',
    severity: 'blocking',
    replacement: '[REDACTED-EXACT-GPS]',
    regex: /(?<!\d)-?\d{1,2}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}(?!\d)/g,
  },
  {
    type: 'critical_infrastructure',
    label: 'Sensitive critical-infrastructure detail',
    severity: 'blocking',
    replacement: '[REDACTED-RESTRICTED-INFRA]',
    regex:
      /\b(?:scada|plc\s*\/?\s*rtu|valve\s+override(?:\s+code)?|gate\s+override|restricted\s+blueprint|subsurface\s+schematic|cctv\s+(?:feed|password|url)|telemetry\s+endpoint|control\s+room\s+login)\b/gi,
  },
  {
    type: 'house_address',
    label: 'Exact house, flat, or door number',
    severity: 'warning',
    replacement: '[REDACTED-UNIT]',
    regex:
      /\b(?:flat|apt|apartment|house|h\.?\s*no\.?|door\s*no\.?|plot\s*no\.?|room\s*no\.?|bungalow)\s*#?\s*:?\s*[A-Za-z0-9/-]{1,12}\b/gi,
  },
  {
    type: 'private_person_name',
    label: 'Possible named private individual',
    severity: 'warning',
    replacement: '[REDACTED-NAME]',
    regex:
      /\b(?:Mr\.|Mrs\.|Ms\.|Shri|Smt\.|complainant|resident|owner|caller)\s*[:=-]?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
  },
]);

/**
 * Removes non-printable ASCII control characters and trims length safely.
 */
export function stripUnsafeControlChars(value, maxLength = MAX_SCAN_LENGTH) {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length && out.length < maxLength; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || code >= 32) {
      if (code !== 127) {
        out += value[i];
      }
    }
  }
  return out;
}

/**
 * Scans text for sensitive personal, financial, credential, or restricted
 * infrastructure disclosures without echoing raw matched values.
 */
export function detectSensitiveData(value) {
  const safeText = stripUnsafeControlChars(value);
  if (!safeText) {
    return {
      hasSensitiveData: false,
      hasBlockingData: false,
      findings: [],
    };
  }

  const findings = [];
  for (const rule of SENSITIVE_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    const matches = safeText.match(matcher);
    if (matches && matches.length > 0) {
      findings.push({
        type: rule.type,
        label: rule.label,
        severity: rule.severity,
        count: matches.length,
      });
    }
  }

  return {
    hasSensitiveData: findings.length > 0,
    hasBlockingData: findings.some((f) => f.severity === 'blocking'),
    findings,
  };
}

/**
 * Redacts all matching sensitive patterns deterministically.
 */
export function redactSensitiveText(value) {
  let text = stripUnsafeControlChars(value);
  if (!text) {
    return { redactedText: '', replacementCount: 0, findingTypes: [] };
  }

  let replacementCount = 0;
  const findingTypes = [];
  for (const rule of SENSITIVE_RULES) {
    const matcher = new RegExp(rule.regex.source, rule.regex.flags);
    const matches = text.match(matcher);
    if (matches && matches.length > 0) {
      replacementCount += matches.length;
      findingTypes.push(rule.type);
      text = text.replace(matcher, rule.replacement);
    }
  }

  return {
    redactedText: text.replace(/\s{2,}/g, ' ').trim(),
    replacementCount,
    findingTypes,
  };
}

/**
 * Removes exact GPS coordinates and house/unit numbers from a public landmark
 * label so only a coarse public stretch remains.
 */
export function coarsenLocationHint(landmark) {
  const result = redactSensitiveText(landmark);
  return {
    coarseLandmark: result.redactedText,
    wasCoarsened: result.replacementCount > 0,
    removedTypes: result.findingTypes,
  };
}

/**
 * Builds an allowlist-only redacted preview from a local hotspot draft.
 * Private notes, contact reminders, exact coordinates, and raw unredacted text
 * are strictly excluded. This projection NEVER publishes to any external server.
 */
export function buildPublicHotspotProjection(draft) {
  const titleScan = redactSensitiveText(draft?.title || '');
  const wardScan = redactSensitiveText(draft?.wardArea || '');
  const landmarkScan = coarsenLocationHint(draft?.landmark || '');
  const summaryScan = redactSensitiveText(draft?.observationSummary || '');

  const combinedFindings = new Set([
    ...titleScan.findingTypes,
    ...wardScan.findingTypes,
    ...landmarkScan.removedTypes,
    ...summaryScan.findingTypes,
  ]);

  const rawPrivateNotePresent = Boolean(
    typeof draft?.privateNotes === 'string' && draft.privateNotes.trim().length > 0,
  );

  const hasCriticalExposure =
    combinedFindings.has('password_or_otp') ||
    combinedFindings.has('critical_infrastructure');

  const blockedReasons = [];
  if (hasCriticalExposure) {
    blockedReasons.push(
      'Contains credential/OTP or restricted infrastructure details. Remove them before previewing.',
    );
  }

  return {
    id: String(draft?.id || 'local-draft'),
    dataLayer: DATA_LAYERS.RESIDENT_LOCAL,
    isOfficialRecord: false,
    isPubliclyPublished: false,
    visibility: hasCriticalExposure ? 'blocked_sensitive' : 'local_redacted_preview',
    title: hasCriticalExposure ? '[Hidden until sensitive content is removed]' : titleScan.redactedText,
    jurisdictionId: String(draft?.jurisdictionId || 'unsure_overlap'),
    issueCategory: String(draft?.issueCategory || 'road_waterlogging'),
    wardArea: wardScan.redactedText || 'General area',
    coarseLandmark: hasCriticalExposure
      ? '[Hidden until sensitive content is removed]'
      : landmarkScan.coarseLandmark,
    severity: String(draft?.severity || 'moderate'),
    waterDepthBand: String(draft?.waterDepthBand || 'unknown'),
    recurrence: String(draft?.recurrence || 'first_observed'),
    observedDate: String(draft?.observedDate || ''),
    observationSummary: hasCriticalExposure
      ? '[Hidden until sensitive content is removed]'
      : summaryScan.redactedText,
    privateNotesExcluded: rawPrivateNotePresent,
    redactionApplied: combinedFindings.size > 0,
    redactedCategories: Array.from(combinedFindings),
    blockedReasons,
  };
}

/**
 * Gates copy, download, and print exports on explicit acknowledgment and
 * absence of blocking sensitive data in the generated export text.
 */
export function evaluateExportGate({ text, acknowledged }) {
  const scan = detectSensitiveData(text);
  const blockers = [];
  const warnings = [
    'This summary is NOT submitted to any government authority.',
    'If you attach photos or PDFs later on an official portal, strip EXIF GPS tags, faces, vehicle plates, and house numbers manually.',
  ];

  if (!acknowledged) {
    blockers.push(
      'Confirm that you reviewed the checklist for personal details and understand this is not an official submission.',
    );
  }
  if (scan.hasBlockingData) {
    const labels = scan.findings
      .filter((f) => f.severity === 'blocking')
      .map((f) => f.label);
    blockers.push(
      `Blocked because sensitive data remains in the export text: ${labels.join(', ')}.`,
    );
  }
  if (scan.findings.some((f) => f.severity === 'warning')) {
    warnings.push(
      'Possible house/flat numbers or personal names were detected. Redact them before sharing.',
    );
  }

  return {
    allowed: blockers.length === 0,
    blockers,
    warnings,
    scan,
  };
}

const MIME_BY_EXT = Object.freeze({
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.pdf': ['application/pdf'],
});

/**
 * Validates file metadata for an optional local preparation checklist note
 * without uploading or storing file bytes anywhere.
 */
export function validateEvidenceMetadata({ fileName, mimeType = '', sizeBytes = 0 }) {
  const errors = [];
  const warnings = [
    'EXIF GPS tags, PDF metadata, faces, house numbers, and vehicle plates are NOT automatically stripped by this browser tool.',
    'Civic Help Setu does not upload or store your file.',
  ];

  const cleanName = stripUnsafeControlChars(String(fileName || ''), 180).trim();
  if (!cleanName) {
    return { valid: false, errors: ['Provide a file name to check.'], warnings };
  }

  const lower = cleanName.toLowerCase();
  const dotParts = lower.split('.').filter(Boolean);
  if (dotParts.length < 2) {
    errors.push('File must include an extension (.jpg, .jpeg, .png, .webp, or .pdf).');
  } else {
    const finalExt = `.${dotParts[dotParts.length - 1]}`;
    const intermediateExts = dotParts.slice(1, -1).map((part) => `.${part}`);

    if (EVIDENCE_BLOCKED_EXTENSIONS.includes(finalExt)) {
      errors.push(`Executable or script file type "${finalExt}" is not allowed.`);
    } else if (!EVIDENCE_ALLOWED_EXTENSIONS.includes(finalExt)) {
      errors.push(
        `Unsupported file extension "${finalExt}". Allowed: ${EVIDENCE_ALLOWED_EXTENSIONS.join(', ')}.`,
      );
    }

    const suspiciousIntermediate = intermediateExts.find((ext) =>
      EVIDENCE_BLOCKED_EXTENSIONS.includes(ext),
    );
    if (suspiciousIntermediate) {
      errors.push(`Double extension containing "${suspiciousIntermediate}" is rejected.`);
    }

    const normalizedMime = String(mimeType || '').trim().toLowerCase();
    const expectedMimes = MIME_BY_EXT[finalExt];
    if (normalizedMime && expectedMimes && !expectedMimes.includes(normalizedMime)) {
      errors.push(
        `File type mismatch: "${finalExt}" does not match MIME type "${normalizedMime}".`,
      );
    }
  }

  const safeSize = Number(sizeBytes);
  if (!Number.isFinite(safeSize) || safeSize <= 0) {
    errors.push('File size must be greater than 0 bytes.');
  } else if (safeSize > EVIDENCE_MAX_BYTES) {
    errors.push('File exceeds the 10 MB reference limit used by many municipal portals.');
  }

  const nameScan = detectSensitiveData(cleanName);
  if (nameScan.hasSensitiveData) {
    warnings.push(
      'File name itself may contain personal details (phone, plate, email, or unit number). Rename it before uploading to an official portal.',
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    sanitizedName: redactSensitiveText(cleanName).redactedText,
  };
}

/**
 * Redacts and isolates a source-correction report before queuing locally.
 * Guarantees corrections never mutate official records directly.
 */
export function sanitizeCorrectionForQueue(report) {
  const summaryScan = redactSensitiveText(report?.summary || '');
  return {
    id: String(report?.id || `corr-${Date.now()}`),
    dataLayer: DATA_LAYERS.COMMUNITY_CORRECTION,
    targetRecordId: String(report?.targetRecordId || '').trim(),
    issueType: String(report?.issueType || 'other'),
    summary: summaryScan.redactedText,
    suggestedOfficialUrl: String(report?.suggestedOfficialUrl || '').trim() || null,
    redactionApplied: summaryScan.replacementCount > 0,
    redactedCategories: summaryScan.findingTypes,
    status: 'local_queued_not_sent',
    mutatesOfficialCatalog: false,
    createdAt: String(report?.createdAt || new Date().toISOString()),
  };
}
