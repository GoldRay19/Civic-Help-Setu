/**
 * Client-side privacy minimization, sensitive-data scanning/redaction,
 * allowlist-only local draft projection, attachment metadata screening,
 * and formula-safe CSV escaping (#6915).
 *
 * All checks run strictly in the browser; nothing is transmitted externally.
 */

import { DATA_LAYERS, SCHEMA_VERSION } from './schema.js';

const DETECTION_RULES = [
  {
    id: 'credentials_secret',
    label: 'Password / OTP / API secret',
    severity: 'blocking',
    replacement: '[REDACTED_SECRET]',
    regex: /\b(?:password|passwd|otp|pin\s*code|api[_\s-]*key|bearer\s+token|access[_\s-]*token)\s*[:=#-]\s*\S+/gi,
  },
  {
    id: 'critical_infra',
    label: 'Critical infrastructure / control-system detail',
    severity: 'blocking',
    replacement: '[REDACTED_INFRA_DETAIL]',
    regex: /\b(?:SCADA|PLC|RTU|override\s*code|valve\s*code|restricted\s*blueprint|cctv\s*feed|pump\s*password|substation\s*key)\b/gi,
  },
  {
    id: 'aadhaar_number',
    label: 'Aadhaar-like 12-digit number',
    severity: 'redactable',
    replacement: '[REDACTED_AADHAAR]',
    regex: /\b[2-9]\d{3}[\s-]?\d{4}[\s-]?\d{4}\b/g,
  },
  {
    id: 'pan_number',
    label: 'PAN identifier',
    severity: 'redactable',
    replacement: '[REDACTED_PAN]',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
  },
  {
    id: 'card_or_bank',
    label: 'Card or bank account number',
    severity: 'redactable',
    replacement: '[REDACTED_FINANCIAL_ID]',
    regex: /\b(?:\d[ -]*?){13,18}\b/g,
  },
  {
    id: 'ifsc_code',
    label: 'Bank IFSC code',
    severity: 'redactable',
    replacement: '[REDACTED_IFSC]',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
  },
  {
    id: 'upi_handle',
    label: 'UPI payment handle',
    severity: 'redactable',
    replacement: '[REDACTED_UPI]',
    regex: /\b[a-z0-9._-]{2,40}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|ibl|paytm|axl)\b/gi,
  },
  {
    id: 'email_address',
    label: 'Email address',
    severity: 'redactable',
    replacement: '[REDACTED_EMAIL]',
    regex: /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi,
  },
  {
    id: 'indian_phone',
    label: 'Phone number',
    severity: 'redactable',
    replacement: '[REDACTED_PHONE]',
    regex: /(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
  },
  {
    id: 'vehicle_plate',
    label: 'Vehicle registration plate',
    severity: 'redactable',
    replacement: '[REDACTED_VEHICLE]',
    regex: /\b[A-Z]{2}[\s-]?\d{2}[\s-]?[A-Z]{1,2}[\s-]?\d{4}\b/g,
  },
  {
    id: 'precise_gps',
    label: 'Exact GPS coordinates (3+ decimals)',
    severity: 'redactable',
    replacement: '[REDACTED_COORDS]',
    regex: /(?<![\d.])-?\d{1,2}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}(?!\d|\.\d)/g,
  },
  {
    id: 'house_flat_number',
    label: 'House / flat / apartment identifier',
    severity: 'redactable',
    replacement: '[REDACTED_ADDRESS]',
    regex: /\b(?:house|h\.?\s*no\.?|flat|apt|apartment|door\s*no\.?|plot)\s*[:#-]?\s*[a-z0-9/-]+/gi,
  },
  {
    id: 'named_person',
    label: 'Prefixed person name',
    severity: 'redactable',
    replacement: '[REDACTED_NAME]',
    regex: /\b(?:Mr\.?|Mrs\.?|Ms\.?|Shri|Smt\.?|Dr\.?)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\b/g,
  },
];

function cloneRegex(regex) {
  return new RegExp(regex.source, regex.flags);
}

/**
 * Scans text for sensitive categories and returns both findings and redacted text.
 */
export function scanAndRedactText(input) {
  const source = typeof input === 'string' ? input : String(input ?? '');
  if (!source) {
    return {
      originalLength: 0,
      redactedText: '',
      findings: [],
      hasSensitiveData: false,
      hasBlockingData: false,
    };
  }
  let redacted = source;
  const findings = [];

  for (const rule of DETECTION_RULES) {
    const matches = redacted.match(cloneRegex(rule.regex));
    if (matches && matches.length > 0) {
      findings.push({
        id: rule.id,
        label: rule.label,
        severity: rule.severity,
        count: matches.length,
      });
      redacted = redacted.replace(cloneRegex(rule.regex), rule.replacement);
    }
  }

  return {
    originalLength: source.length,
    redactedText: redacted,
    findings,
    hasSensitiveData: findings.length > 0,
    hasBlockingData: findings.some((item) => item.severity === 'blocking'),
  };
}

/**
 * Allowlist-only projection of a local draft for preview or export.
 * Explicitly excludes privateNote, raw unredacted strings, and publication flags.
 */
export function buildPublicHotspotProjection(draft = {}) {
  const fieldsToScan = [
    draft.wardOrZone || '',
    draft.publicLandmark || '',
    draft.summary || '',
  ];
  const combinedScan = scanAndRedactText(fieldsToScan.join('\n'));
  const wardScan = scanAndRedactText(draft.wardOrZone || '');
  const landmarkScan = scanAndRedactText(draft.publicLandmark || '');
  const summaryScan = scanAndRedactText(draft.summary || '');

  return {
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.RESIDENT_LOCAL,
    isPubliclyPublished: false,
    isSubmittedToAuthority: false,
    submissionNotice: 'NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY — local preparation preview only.',
    jurisdictionId: String(draft.jurisdictionId || 'generic_fallback'),
    observedDate: String(draft.observedDate || ''),
    drainAssetType: String(draft.drainAssetType || 'unsure'),
    corridorType: String(draft.corridorType || 'ward_street'),
    depthBand: String(draft.depthBand || 'unknown'),
    recurringHotspot: Boolean(draft.recurringHotspot),
    priorReferencePresent: Boolean(draft.priorReferencePresent),
    wardOrZone: wardScan.redactedText.trim(),
    publicLandmark: landmarkScan.redactedText.trim(),
    summary: summaryScan.redactedText.trim(),
    hasSensitiveData: combinedScan.hasSensitiveData,
    hasBlockingData: combinedScan.hasBlockingData,
    findings: combinedScan.findings,
    privateNoteExcluded: true,
    blockedReason: combinedScan.hasBlockingData
      ? 'Preview and export are blocked until credentials, OTPs, or critical-infrastructure details are removed.'
      : null,
  };
}

/**
 * Sanitizes a user discrepancy report before appending to the local correction queue.
 * Guarantees mutatesOfficialCatalog === false.
 */
export function sanitizeCorrectionForQueue(report = {}, createdAt = '2026-12-30T00:00:00.000Z') {
  const descScan = scanAndRedactText(report.description || '');
  const noteScan = scanAndRedactText(report.evidenceNote || '');
  return {
    id: `COR-${Math.abs(hashString(`${report.targetSourceId}|${createdAt}|${descScan.redactedText}`)).toString(36).slice(0, 8).toUpperCase()}`,
    schemaVersion: SCHEMA_VERSION,
    dataLayer: DATA_LAYERS.COMMUNITY_CORRECTION,
    targetSourceId: String(report.targetSourceId || '').trim(),
    discrepancyType: String(report.discrepancyType || 'missing_info'),
    description: descScan.redactedText.trim(),
    suggestedUrl: String(report.suggestedUrl || '').trim() || null,
    evidenceNote: noteScan.redactedText.trim() || null,
    redactionApplied: descScan.hasSensitiveData || noteScan.hasSensitiveData,
    findings: [...descScan.findings, ...noteScan.findings],
    blocked: descScan.hasBlockingData || noteScan.hasBlockingData,
    status: 'local_queued_not_sent',
    mutatesOfficialCatalog: false,
    createdAt,
  };
}

function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash;
}

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'pdf']);
const BLOCKED_EXTENSIONS = new Set([
  'svg', 'html', 'htm', 'js', 'mjs', 'cjs', 'exe', 'bat', 'cmd', 'sh', 'php', 'py', 'zip',
]);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Local-only attachment metadata screen. Never uploads bytes or claims EXIF stripping.
 */
export function inspectAttachmentMetadata(file) {
  if (!file || typeof file !== 'object') {
    return { allowed: false, reason: 'No file selected.', warnings: [] };
  }
  const name = String(file.name || '').trim();
  const type = String(file.type || '').trim().toLowerCase();
  const size = Number(file.size || 0);
  const parts = name.toLowerCase().split('.').filter(Boolean);

  if (parts.length < 2) {
    return { allowed: false, reason: 'File must have a safe image or PDF extension.', warnings: [] };
  }
  const finalExt = parts[parts.length - 1];
  const priorExts = parts.slice(1, -1);

  if (BLOCKED_EXTENSIONS.has(finalExt) || priorExts.some((ext) => BLOCKED_EXTENSIONS.has(ext))) {
    return {
      allowed: false,
      reason: `Blocked unsafe or double extension in "${name}". Scripts, SVG, HTML, archives, and executables are rejected.`,
      warnings: [],
    };
  }
  if (!ALLOWED_EXTENSIONS.has(finalExt)) {
    return {
      allowed: false,
      reason: `Unsupported extension ".${finalExt}". Use JPG, PNG, WebP, or PDF only.`,
      warnings: [],
    };
  }
  if (type && !ALLOWED_MIME_TYPES.has(type)) {
    return {
      allowed: false,
      reason: `Unsupported MIME type "${type}". Use JPEG, PNG, WebP, or PDF.`,
      warnings: [],
    };
  }
  if (!Number.isFinite(size) || size <= 0 || size > MAX_FILE_BYTES) {
    return {
      allowed: false,
      reason: 'File size must be between 1 byte and 10 MB for local check.',
      warnings: [],
    };
  }

  return {
    allowed: true,
    name,
    type: type || `extension:.${finalExt}`,
    sizeBytes: size,
    uploaded: false,
    warnings: [
      'Checked locally only — bytes are never uploaded or stored.',
      'This tool does NOT automatically strip EXIF GPS tags, PDF author metadata, faces, or vehicle plates. Clean photos before filing on any official portal.',
    ],
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const needsPrefix = /^[=+\-@\t\r]/.test(raw);
  const safe = needsPrefix ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildSafeCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

export function formatPreparationPacketText(projection, resolution, checklistItems = [], checkedIds = []) {
  const completed = checklistItems.filter((item) => checkedIds.includes(item.id));
  const missing = checklistItems.filter((item) => !checkedIds.includes(item.id));

  const lines = [
    '============================================================',
    'CIVIC HELP SETU — URBAN FLOODING PREPARATION PACKET',
    'NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY',
    'Information & navigation aid only; not legal advice or dispatch.',
    '============================================================',
    '',
    `Schema Version: ${SCHEMA_VERSION}`,
    `Geography / Jurisdiction: ${resolution?.jurisdiction?.label || projection.jurisdictionId}`,
    `Primary Authority: ${resolution?.primarySource?.authority || 'See official portal'}`,
    `Primary Official URL: ${resolution?.primarySource?.sourceUrl || 'Unavailable'}`,
    `Source Last Verified: ${resolution?.primarySource?.lastVerifiedDate || 'Missing date'}`,
    `Rule / Notice Version: ${resolution?.primarySource?.ruleVersion || 'Unverified'}`,
    '',
    '--- Redacted Hotspot Summary (Private notes excluded) ---',
    `Observed Date: ${projection.observedDate || 'Not entered'}`,
    `Ward / Zone: ${projection.wardOrZone || 'Not entered'}`,
    `Public Landmark: ${projection.publicLandmark || 'Not entered'}`,
    `Drainage Asset Type: ${projection.drainAssetType}`,
    `Corridor Type: ${projection.corridorType}`,
    `Depth Band: ${projection.depthBand}`,
    `Recurring Hotspot: ${projection.recurringHotspot ? 'Yes' : 'No'}`,
    `Prior Reference Present: ${projection.priorReferencePresent ? 'Yes' : 'No'}`,
    `Observation: ${projection.summary || 'Not entered'}`,
    '',
    `--- Document Checklist (${completed.length}/${checklistItems.length} checked) ---`,
    ...completed.map((item) => `[x] ${item.title}`),
    ...missing.map((item) => `[ ] ${item.title}`),
    '',
    'Note: Verify active circulars and filing rules on the official .gov.in/.nic.in portal before submission.',
  ];
  return lines.join('\n');
}
