/**
 * Data architecture validation, versioned lineage & relationship integrity, source provenance,
 * freshness evaluation, duplicate detection, PII redaction, and upload validation for Issue #5234.
 */

import { minimizeForExternal } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  ALLOWED_UPLOAD_MIME_TYPES,
  AUTHORITY_TIERS,
  DATE_SOURCE_KINDS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  KNOWLEDGE_LAYERS,
  MAX_UPLOAD_BYTES,
  RECORD_STATUSES,
  RECORD_TYPES,
  RELATIONSHIP_TYPES,
} from './constants.js';
import { isValidIsoCalendarDate } from './unitAndPeriodNormalizer.js';

const EXTRA_PII_PATTERNS = [
  { name: 'UPI_HANDLE', regex: /\b[a-z0-9._-]{3,}@(okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl|axl)\b/gi, replacement: '[REDACTED_UPI]' },
  { name: 'IFSC_CODE', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, replacement: '[REDACTED_IFSC]' },
  { name: 'BANK_ACCOUNT', regex: /\b(?:a\/c|acct|account)\s*(?:no\.?|#|:)?\s*\d{9,18}\b/gi, replacement: '[REDACTED_ACCOUNT]' },
  { name: 'HOUSE_ADDRESS', regex: /\b(?:flat|house|h\.?\s*no\.?|plot)\s*(?:no\.?|#|:)?\s*[a-z0-9/-]{1,12}\b/gi, replacement: '[REDACTED_ADDRESS]' },
];

const SENSITIVE_CHECK_RE = [
  { code: 'aadhaar', label: '12-digit Aadhaar-like number', regex: /(?<![0-9])\d{4}[\s-]?\d{4}[\s-]?\d{4}(?![0-9])/ },
  { code: 'pan', label: 'PAN identifier', regex: /(?<![A-Z0-9])[A-Z]{5}\d{4}[A-Z](?![A-Z0-9])/i },
  { code: 'phone', label: 'phone number', regex: /(?<![0-9])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![0-9])/ },
  { code: 'email', label: 'email address', regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { code: 'upi', label: 'UPI handle', regex: /[a-z0-9._-]{3,}@(okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl|axl)(?![a-z0-9])/i },
  { code: 'ifsc', label: 'IFSC code', regex: /(?<![A-Z0-9])[A-Z]{4}0[A-Z0-9]{6}(?![A-Z0-9])/ },
  { code: 'credential', label: 'password/OTP/JWT secret', regex: /(?:otp|password|passcode|mpin|cvv|bearer\s+[a-z0-9._-]+|eyJ[A-Za-z0-9_-]{6,})/i },
];

const OFFICIAL_DOMAIN_RE = /\.(?:gov\.in|nic\.in|org\.in|ac\.in)$/i;

/**
 * Redacts personal data, secrets, financial identifiers, and residential references.
 * Reuses repository-standard `minimizeForExternal` before applying extra financial/address masks.
 */
export function redactTextForPublicView(input, { max = 2000, multiline = true } = {}) {
  const plain = sanitizePlainText(input === null || input === undefined ? '' : String(input), { max, multiline });
  let masked = minimizeForExternal(plain);
  for (const rule of EXTRA_PII_PATTERNS) {
    masked = masked.replace(rule.regex, rule.replacement);
  }
  return masked.trim();
}

export function detectSensitiveDataMatches(payload) {
  const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload || {});
  const matches = [];
  for (const rule of SENSITIVE_CHECK_RE) {
    if (rule.regex.test(serialized)) {
      matches.push({ code: rule.code, label: rule.label });
    }
  }
  return matches;
}

export function hasProhibitedPersonalData(payload) {
  return detectSensitiveDataMatches(payload).length > 0;
}

export function daysBetweenDates(fromIso, toIso) {
  if (!isValidIsoCalendarDate(fromIso) || !isValidIsoCalendarDate(toIso)) return null;
  const start = Date.parse(`${fromIso}T00:00:00Z`);
  const end = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((end - start) / 86400000);
}

export function isOfficialAuthorityUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe || !safe.startsWith('https://')) return false;
  try {
    const parsed = new URL(safe);
    return OFFICIAL_DOMAIN_RE.test(parsed.hostname) || parsed.hostname.endsWith('.gov') || parsed.hostname.includes('greentribunal');
  } catch {
    return false;
  }
}

/**
 * Computes source freshness & status neutrally.
 * Missing disclosures never resolve as violations.
 */
export function evaluateSourceFreshness({
  publicationDate,
  lastVerifiedDate,
  referenceDate = DEFAULT_REFERENCE_DATE,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  hasMissingFields = false,
  hasConflict = false,
  isSuperseded = false,
  isRetracted = false,
  isUnverifiedObservation = false,
}) {
  if (isUnverifiedObservation) {
    return { status: RECORD_STATUSES.UNVERIFIED, ageDays: null, isStale: false, isViolation: false, reason: 'Unverified community observation kept separate from official disclosures.' };
  }
  if (isRetracted) {
    return { status: RECORD_STATUSES.RETRACTED, ageDays: null, isStale: false, isViolation: false, reason: 'Retracted by responsible authority; preserved for audit history.' };
  }
  if (isSuperseded) {
    return { status: RECORD_STATUSES.SUPERSEDED, ageDays: null, isStale: false, isViolation: false, reason: 'Superseded by a newer versioned official record.' };
  }
  if (hasConflict) {
    return { status: RECORD_STATUSES.CONFLICTING, ageDays: null, isStale: false, isViolation: false, reason: 'Conflicting values or statuses disclosed across authoritative sources.' };
  }
  if (hasMissingFields) {
    return { status: RECORD_STATUSES.MISSING_DISCLOSURE, ageDays: null, isStale: false, isViolation: false, reason: 'Incomplete or unpublished official disclosure (not treated as a violation).' };
  }
  if (!isValidIsoCalendarDate(lastVerifiedDate) || !isValidIsoCalendarDate(referenceDate)) {
    return { status: RECORD_STATUSES.PROVISIONAL, ageDays: null, isStale: true, isViolation: false, reason: 'Verification date is absent or invalid.' };
  }
  if (isValidIsoCalendarDate(publicationDate) && daysBetweenDates(publicationDate, lastVerifiedDate) < 0) {
    return { status: RECORD_STATUSES.CONFLICTING, ageDays: null, isStale: true, isViolation: false, reason: 'lastVerifiedDate precedes publicationDate.' };
  }
  const ageDays = daysBetweenDates(lastVerifiedDate, referenceDate);
  if (ageDays < 0) {
    return { status: RECORD_STATUSES.PROVISIONAL, ageDays, isStale: false, isViolation: false, reason: 'Verification date is ahead of reference evaluation date.' };
  }
  if (ageDays > staleAfterDays) {
    return { status: RECORD_STATUSES.STALE, ageDays, isStale: true, isViolation: false, reason: `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day review cadence).` };
  }
  return { status: RECORD_STATUSES.VERIFIED, ageDays, isStale: false, isViolation: false, reason: `Verified ${ageDays} days ago within ${staleAfterDays}-day cadence.` };
}

/**
 * Validates an individual versioned compliance disclosure record:
 * required fields, identifiers, dates, HTTPS source provenance, knowledge layer,
 * and relationship graph integrity.
 */
export function validateComplianceRecord(record, knownIds = null) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { valid: false, errors: ['Record must be a plain object.'], warnings };
  }

  if (typeof record.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{2,80}$/i.test(record.id)) {
    errors.push('Stable identifier `id` is required (3-80 alphanumeric/hyphen/underscore chars).');
  }
  if (!Number.isInteger(record.version) || record.version < 1) {
    errors.push('Numeric `version` (>= 1) is required for versioned records.');
  }
  if (typeof record.facilityId !== 'string' || !record.facilityId.trim()) {
    errors.push('`facilityId` is required.');
  }
  if (!Object.values(RECORD_TYPES).includes(record.recordType)) {
    errors.push(`Invalid recordType "${record.recordType}".`);
  }
  if (!Object.values(RECORD_STATUSES).includes(record.status)) {
    errors.push(`Invalid status "${record.status}".`);
  }
  if (!Object.values(KNOWLEDGE_LAYERS).includes(record.knowledgeLayer)) {
    errors.push(`Invalid knowledgeLayer "${record.knowledgeLayer}".`);
  }
  if (!record.jurisdiction || typeof record.jurisdiction !== 'object' || !record.jurisdiction.state || !record.jurisdiction.ulbName) {
    errors.push('`jurisdiction` must include state and ulbName.');
  }
  if (!record.responsibleAuthority || typeof record.responsibleAuthority !== 'object' || !record.responsibleAuthority.name) {
    errors.push('`responsibleAuthority` with name is required.');
  } else if (
    record.responsibleAuthority.tier &&
    !Object.values(AUTHORITY_TIERS).includes(record.responsibleAuthority.tier)
  ) {
    errors.push(`Invalid responsibleAuthority.tier "${record.responsibleAuthority.tier}".`);
  }

  const isOfficial = record.knowledgeLayer === KNOWLEDGE_LAYERS.OFFICIAL;
  if (isOfficial) {
    const safeUrl = safeHttpUrl(record.sourceUrl);
    if (!safeUrl || !safeUrl.startsWith('https://')) {
      errors.push('Official records require a valid HTTPS `sourceUrl` traced to a primary source.');
    } else if (!isOfficialAuthorityUrl(safeUrl)) {
      warnings.push('Source URL is HTTPS but does not use a standard .gov.in / .nic.in domain; verify institution authenticity.');
    }
    if (!isValidIsoCalendarDate(record.publicationDate)) {
      errors.push('Official records require a valid YYYY-MM-DD `publicationDate`.');
    }
    if (!isValidIsoCalendarDate(record.lastVerifiedDate)) {
      errors.push('Official records require a valid YYYY-MM-DD `lastVerifiedDate`.');
    }
    if (
      isValidIsoCalendarDate(record.publicationDate) &&
      isValidIsoCalendarDate(record.lastVerifiedDate) &&
      daysBetweenDates(record.publicationDate, record.lastVerifiedDate) < 0
    ) {
      errors.push('`lastVerifiedDate` cannot precede `publicationDate`.');
    }
  } else {
    if (record.publicationDate && !isValidIsoCalendarDate(record.publicationDate)) {
      errors.push('`publicationDate` must be a valid YYYY-MM-DD date when provided.');
    }
    if (record.lastVerifiedDate && !isValidIsoCalendarDate(record.lastVerifiedDate)) {
      errors.push('`lastVerifiedDate` must be a valid YYYY-MM-DD date when provided.');
    }
    if (record.verifiedOfficial === true) {
      errors.push('Non-official observations/guidance cannot set `verifiedOfficial: true`.');
    }
  }

  if (record.dateSource && !Object.values(DATE_SOURCE_KINDS).includes(record.dateSource)) {
    errors.push(`Invalid dateSource "${record.dateSource}".`);
  }

  // Validate relationships without erasing history
  const relationships = Array.isArray(record.relationships) ? record.relationships : [];
  for (const [idx, rel] of relationships.entries()) {
    if (!rel || typeof rel !== 'object') {
      errors.push(`relationships[${idx}] must be an object.`);
      continue;
    }
    if (!Object.values(RELATIONSHIP_TYPES).includes(rel.type)) {
      errors.push(`relationships[${idx}].type "${rel.type}" is invalid.`);
    }
    if (!rel.targetRecordId || typeof rel.targetRecordId !== 'string') {
      errors.push(`relationships[${idx}].targetRecordId is required.`);
    } else if (rel.targetRecordId === record.id) {
      errors.push(`relationships[${idx}] cannot self-reference record "${record.id}".`);
    } else if (knownIds && !knownIds.has(rel.targetRecordId)) {
      warnings.push(`relationships[${idx}] points to unindexed record "${rel.targetRecordId}".`);
    }
  }

  if (record.status === RECORD_STATUSES.SUPERSEDED && !Array.isArray(record.versionHistory)) {
    warnings.push('Superseded record should include `versionHistory` preserving prior revisions.');
  }

  if (hasProhibitedPersonalData({ title: record.title, summary: record.summary, notes: record.notes })) {
    errors.push('Record text contains unredacted personal data or secret tokens.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Validates relationship graph across a collection of records, checking for
 * superseding cycles and dangling links while ensuring version history is preserved.
 */
export function validateRecordCollectionIntegrity(records = []) {
  const idCounts = new Map();
  const byId = new Map();
  const fingerprintCounts = new Map();
  const duplicateIds = [];
  const duplicateFingerprints = [];

  for (const rec of records) {
    if (!rec || !rec.id) continue;
    idCounts.set(rec.id, (idCounts.get(rec.id) || 0) + 1);
    if (!byId.has(rec.id)) byId.set(rec.id, rec);
    if (idCounts.get(rec.id) === 2) duplicateIds.push(rec.id);

    const fp = [
      rec.facilityId || '',
      rec.recordType || '',
      rec.reportingPeriod || '',
      rec.sourceUrl ? rec.sourceUrl.trim().toLowerCase() : '',
      String(rec.version || 1),
    ].join('|');
    fingerprintCounts.set(fp, (fingerprintCounts.get(fp) || 0) + 1);
    if (fingerprintCounts.get(fp) === 2) duplicateFingerprints.push({ id: rec.id, fingerprint: fp });
  }

  const recordResults = records.map((rec) => ({
    id: rec?.id || '(unknown)',
    ...validateComplianceRecord(rec, new Set(byId.keys())),
  }));

  // Detect cycles in supersedes / amends edges
  const cycles = [];
  const visiting = new Set();
  const visited = new Set();

  function dfs(id, trail) {
    if (visiting.has(id)) {
      cycles.push([...trail, id]);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const node = byId.get(id);
    const edges = Array.isArray(node?.relationships)
      ? node.relationships.filter((r) => r.type === RELATIONSHIP_TYPES.SUPERSEDES || r.type === RELATIONSHIP_TYPES.AMENDS)
      : [];
    for (const edge of edges) {
      if (byId.has(edge.targetRecordId)) {
        dfs(edge.targetRecordId, [...trail, id]);
      }
    }
    visiting.delete(id);
    visited.add(id);
  }

  for (const id of byId.keys()) {
    dfs(id, []);
  }

  return {
    valid: duplicateIds.length === 0 && cycles.length === 0 && recordResults.every((r) => r.valid),
    duplicateIds,
    duplicateFingerprints,
    cycles,
    recordResults,
  };
}

/**
 * Validates an uploaded evidence file metadata + optional byte prefix without storing
 * raw binary bytes in browser storage or public logs.
 * Accepts PDF, JPEG, PNG up to 5 MB; rejects executables, SVGs, HTML, empty or corrupted headers.
 */
export function validateEvidenceUpload(fileInput) {
  const errors = [];
  if (!fileInput || typeof fileInput !== 'object') {
    return { valid: false, errors: ['Evidence file payload is required.'], sanitizedMetadata: null };
  }

  const rawName = typeof fileInput.name === 'string' ? fileInput.name.trim() : '';
  const cleanName = sanitizePlainText(rawName.replace(/[/\\]/g, '_'), { max: 120, multiline: false });
  if (!cleanName || cleanName.length < 3) {
    errors.push('File name is required.');
  }

  if (/\.(svg|html?|js|mjs|exe|bat|sh|cmd|php)$/i.test(cleanName)) {
    errors.push('Active scripts, HTML, SVG, and executable files are prohibited.');
  }

  const extMatch = /\.([a-z0-9]+)$/i.exec(cleanName);
  const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : '';
  if (!ALLOWED_UPLOAD_EXTENSIONS.includes(ext)) {
    errors.push(`Unsupported file extension "${ext || 'none'}". Allowed: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ')}.`);
  }

  const mimeType = typeof fileInput.type === 'string' ? fileInput.type.trim().toLowerCase() : '';
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(mimeType)) {
    errors.push(`Unsupported MIME type "${mimeType || 'unknown'}". Allowed: PDF, JPEG, or PNG.`);
  }

  // Extension and MIME consistency
  if (mimeType === 'application/pdf' && ext !== '.pdf') {
    errors.push('File extension does not match PDF MIME type.');
  }
  if ((mimeType === 'image/jpeg' && !['.jpg', '.jpeg'].includes(ext)) || (mimeType === 'image/png' && ext !== '.png')) {
    errors.push('File extension does not match image MIME type.');
  }

  const size = Number(fileInput.size);
  if (!Number.isFinite(size) || size <= 0) {
    errors.push('Empty or zero-byte files are rejected.');
  } else if (size > MAX_UPLOAD_BYTES) {
    errors.push(`File exceeds maximum allowed size of ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB.`);
  }

  if (hasProhibitedPersonalData(cleanName)) {
    errors.push('File name must not contain Aadhaar, PAN, phone number, or email identifiers.');
  }

  // Optional magic-byte header verification when bytesPrefix (Uint8Array / number[]) is supplied
  if (fileInput.bytesPrefix && (Array.isArray(fileInput.bytesPrefix) || ArrayBuffer.isView(fileInput.bytesPrefix))) {
    const bytes = Array.from(fileInput.bytesPrefix);
    if (mimeType === 'application/pdf') {
      const isPdf = bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
      if (!isPdf) errors.push('File header does not match %PDF signature.');
    } else if (mimeType === 'image/png') {
      const isPng = bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
      if (!isPng) errors.push('File header does not match PNG signature.');
    } else if (mimeType === 'image/jpeg') {
      const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      if (!isJpeg) errors.push('File header does not match JPEG signature.');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, sanitizedMetadata: null };
  }

  return {
    valid: true,
    errors: [],
    sanitizedMetadata: {
      id: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      fileName: cleanName,
      mimeType,
      sizeBytes: size,
      privateByDefault: true,
      rawBytesPersisted: false,
      exifStrippedConfirmed: Boolean(fileInput.exifStrippedConfirmed),
      addedAt: new Date().toISOString().slice(0, 10),
    },
  };
}

/**
 * Produces a non-reversible chronological update log from a record's version history and linked events.
 */
export function buildChronologicalHistory(record, allRecords = []) {
  const entries = [];

  for (const v of record?.versionHistory || []) {
    entries.push({
      kind: 'version_revision',
      version: v.version,
      date: v.publishedDate,
      dateSource: DATE_SOURCE_KINDS.OFFICIAL_PUBLICATION,
      status: v.superseded ? RECORD_STATUSES.SUPERSEDED : record.status,
      summary: v.changeNote || `Version ${v.version}`,
      sourceUrl: v.sourceUrl || record.sourceUrl || null,
      superseded: Boolean(v.superseded),
    });
  }

  for (const rel of record?.relationships || []) {
    const target = allRecords.find((r) => r.id === rel.targetRecordId);
    if (target) {
      entries.push({
        kind: 'linked_record',
        relationType: rel.type,
        targetRecordId: target.id,
        date: target.publicationDate || target.lastVerifiedDate || '',
        dateSource: target.dateSource || DATE_SOURCE_KINDS.OFFICIAL_PUBLICATION,
        status: target.status,
        summary: `${rel.type}: ${target.title}`,
        sourceUrl: target.sourceUrl || null,
        superseded: target.status === RECORD_STATUSES.SUPERSEDED,
      });
    }
  }

  return entries.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
