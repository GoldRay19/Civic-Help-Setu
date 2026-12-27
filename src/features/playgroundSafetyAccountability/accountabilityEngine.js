/**
 * @file accountabilityEngine.js
 * @description Pure domain engine for the Public Playground Safety Inspection and
 * Equipment Repair Accountability Tracker (#6089).
 *
 * Reuses existing repository modules:
 * - src/data/publicParksDirectoryData.js (PUBLIC_PARKS_DIRECTORY)
 * - src/services/parkMaintenanceScheduleService.js (sanitizeParkText, validateParkZeroPii, verifyParkSourceProvenance)
 * - src/services/parkEquipmentRepairService.js (EQUIPMENT_CATEGORIES, CHILD_SAFETY_INSTRUCTION, PRIVACY_BOUNDARY_NOTICE)
 * - src/services/piiLeakageGuardService.js (inspectStringForPII)
 */

import { PUBLIC_PARKS_DIRECTORY } from '../../data/publicParksDirectoryData.js';
import {
  sanitizeParkText,
  validateParkZeroPii,
  verifyParkSourceProvenance,
} from '../../services/parkMaintenanceScheduleService.js';
import {
  CHILD_SAFETY_INSTRUCTION,
  EQUIPMENT_CATEGORIES,
  PRIVACY_BOUNDARY_NOTICE,
} from '../../services/parkEquipmentRepairService.js';
import { inspectStringForPII } from '../../services/piiLeakageGuardService.js';
import {
  ACCOUNTABILITY_STAGES,
  ALLOWED_OFFICIAL_HOSTS,
  AUTHORITATIVE_SOURCES,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
  EVIDENCE_CHECKLIST_BY_JURISDICTION,
  JURISDICTIONS,
  RECORD_ORIGINS,
  STAGE_META,
  STAGE_TRANSITIONS,
  VERIFICATION_STATUSES,
} from './catalog.js';

export {
  CHILD_SAFETY_INSTRUCTION,
  EQUIPMENT_CATEGORIES,
  PRIVACY_BOUNDARY_NOTICE,
};

export class AccountabilityError extends Error {
  constructor(code, message, details = []) {
    super(message);
    this.name = 'AccountabilityError';
    this.code = code;
    this.details = details;
  }
}

const FORBIDDEN_FIELDS = new Set([
  'password',
  'otp',
  'aadhaar',
  'aadhar',
  'pan',
  'voterid',
  'passport',
  'bankaccount',
  'ifsc',
  'cvv',
  'pin',
  'upi',
  'photo',
  'photos',
  'image',
  'images',
  'childphoto',
  'childimage',
  'base64',
  'attachment',
  'attachments',
  'phone',
  'mobile',
  'email',
  'childname',
  'childage',
  'schoolname',
  'fullname',
  'reportername',
]);

const MEDIA_PATTERNS = [
  /data:(?:image|video|application\/octet-stream)\/[a-z0-9.+-]+;base64,/i,
  /\b[\w-]+\.(?:png|jpe?g|webp|gif|heic|bmp|svg|mp4|mov)\b/i,
];

const CHILD_ID_PATTERNS = [
  /\b(?:[Mm]y|[Oo]ur|[Tt]he)\s+(?:[Ss]on|[Dd]aughter|[Kk]id|[Cc]hild|[Bb]oy|[Gg]irl)\s+[A-Z][a-z]{2,}\b/,
  /\b(?:child|student|kid)\s*(?:name|age)\s*[:=-]/i,
  /\b(?:age|aged)\s*\d{1,2}\s*(?:years?|yrs?|yo)\b/i,
  /\bclass\s*(?:[1-9]|1[0-2])\s+(?:student|pupil)\b/i,
];

const EXTRA_SECRET_PATTERNS = [
  { type: 'otp', regex: /\botp\s*[:#=-]?\s*\d{4,8}\b/i },
  { type: 'password', regex: /\b(?:password|passwd|pwd)\s*[:=-]\s*\S+/i },
  { type: 'bank_account', regex: /\b(?:account|acct|a\/c)\s*(?:no|number|#)?\s*[:=-]?\s*\d{9,18}\b/i },
  { type: 'ifsc', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/ },
  { type: 'aadhaar_spaced', regex: /\b\d{4}\s\d{4}\s\d{4}\b/ },
  { type: 'pan_format', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/ },
  { type: 'email_inline', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { type: 'indian_phone', regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/ },
];

const EMERGENCY_TERMS = [
  'bleeding',
  'unconscious',
  'electrocuted',
  'child is hurt',
  'child got hurt',
  'injured child',
  'badly hurt',
  'trapped',
  'fracture',
];

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'that',
  'this',
  'into',
  'over',
  'under',
  'very',
  'has',
  'have',
  'was',
  'were',
  'are',
  'park',
  'playground',
  'play',
  'area',
]);

let localSeq = 0;

function nextId(prefix, referenceDate = DEFAULT_REFERENCE_DATE) {
  localSeq += 1;
  const compactDate = String(referenceDate).replace(/-/g, '').slice(0, 8) || '20261227';
  return `${prefix}-${compactDate}-${String(localSeq).padStart(3, '0')}`;
}

export function isValidIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function parseReferenceMs(referenceDate = DEFAULT_REFERENCE_DATE) {
  if (typeof referenceDate === 'number' && Number.isFinite(referenceDate)) {
    return referenceDate;
  }
  if (isValidIsoDate(referenceDate)) {
    return Date.parse(`${referenceDate}T12:00:00.000Z`);
  }
  const parsed = Date.parse(String(referenceDate || ''));
  return Number.isFinite(parsed) ? parsed : Date.parse(`${DEFAULT_REFERENCE_DATE}T12:00:00.000Z`);
}

function toIsoDate(referenceDate = DEFAULT_REFERENCE_DATE) {
  if (isValidIsoDate(referenceDate)) return referenceDate;
  return new Date(parseReferenceMs(referenceDate)).toISOString().slice(0, 10);
}

/**
 * Redacts potential sensitive values from strings before logging or export.
 */
export function redactSensitiveText(value) {
  let out = String(value ?? '');
  out = out.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-ID]');
  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED-PAN]');
  out = out.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/g, '[REDACTED-IFSC]');
  out = out.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED-EMAIL]');
  out = out.replace(/(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, '[REDACTED-PHONE]');
  out = out.replace(/\b(otp|password|passwd|pwd)\s*[:#=-]?\s*\S+/gi, '$1: [REDACTED]');
  out = out.replace(/data:(?:image|video|application\/octet-stream)\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+/gi, '[REDACTED-MEDIA]');
  return out;
}

/**
 * Strictly validates that user or reviewer payloads contain zero PII, credentials,
 * child-identifying text, image payloads, or active medical emergencies.
 */
export function assertPrivacySafe(payload, contextLabel = 'input') {
  if (payload === null || payload === undefined) return;
  const violations = [];

  function walk(node, path) {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      const lower = node.toLowerCase();
      for (const term of EMERGENCY_TERMS) {
        if (lower.includes(term)) {
          throw new AccountabilityError(
            'EMERGENCY_REDIRECT',
            'Active injury or medical emergency detected. Call 112 immediately rather than logging incident details here.'
          );
        }
      }
      for (const pat of MEDIA_PATTERNS) {
        if (pat.test(node)) {
          violations.push(`${path}: image or media uploads/filenames are prohibited to protect child privacy.`);
          break;
        }
      }
      for (const pat of CHILD_ID_PATTERNS) {
        if (pat.test(node)) {
          violations.push(`${path}: child-identifying details are not permitted.`);
          break;
        }
      }
      for (const rule of EXTRA_SECRET_PATTERNS) {
        if (rule.regex.test(node)) {
          violations.push(`${path}: sensitive value (${rule.type}) is prohibited.`);
        }
      }
      const pii = inspectStringForPII(node);
      if (!pii.clean) {
        violations.push(`${path}: personal information (${pii.violations.map((v) => v.type).join(', ')}) is prohibited.`);
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, val] of Object.entries(node)) {
        const normalizedKey = key.trim().toLowerCase();
        if (FORBIDDEN_FIELDS.has(normalizedKey) && val !== undefined && val !== null && String(val).trim() !== '') {
          violations.push(`${path}.${key}: field '${key}' is prohibited by the privacy boundary.`);
        }
        walk(val, `${path}.${key}`);
      }
    }
  }

  walk(payload, contextLabel);

  const zeroPii = validateParkZeroPii(payload, contextLabel);
  if (!zeroPii.valid) {
    for (const v of zeroPii.violations) {
      if (!violations.includes(v)) violations.push(v);
    }
  }

  if (violations.length > 0) {
    throw new AccountabilityError('PRIVACY_VIOLATION', violations[0], violations);
  }
}

/**
 * Accepts only HTTPS URLs pointing at allowlisted official government domains.
 */
export function isOfficialHttpsUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_OFFICIAL_HOSTS.includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function getJurisdictionById(jurisdictionId) {
  return JURISDICTIONS.find((j) => j.id === jurisdictionId) || null;
}

export function getParksForJurisdiction(jurisdictionId) {
  const jurisdiction = getJurisdictionById(jurisdictionId);
  if (!jurisdiction) return [];
  const linkedSet = new Set(jurisdiction.linkedParkIds || []);
  return PUBLIC_PARKS_DIRECTORY.filter((p) => linkedSet.has(p.id)).map((park) => ({
    id: park.id,
    name: park.name,
    jurisdictionId: park.jurisdictionId,
    wardNumber: park.wardNumber,
    wardName: park.wardName,
    address: park.address,
    authorityName: park.maintenanceAuthority?.name || jurisdiction.authorityName,
    inspectionCycle: park.maintenanceAuthority?.inspectionCycle || 'UNSPECIFIED',
  }));
}

export function getChecklistForJurisdiction(jurisdictionId) {
  return (
    EVIDENCE_CHECKLIST_BY_JURISDICTION[jurisdictionId] ||
    EVIDENCE_CHECKLIST_BY_JURISDICTION['OTHER-UNSPECIFIED']
  );
}

export function computeChecklistProgress(jurisdictionId, checkedIds = []) {
  const items = getChecklistForJurisdiction(jurisdictionId);
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const requiredItems = items.filter((item) => item.required);
  const optionalItems = items.filter((item) => !item.required);
  const requiredDone = requiredItems.filter((item) => checkedSet.has(item.id)).length;
  const optionalDone = optionalItems.filter((item) => checkedSet.has(item.id)).length;
  const totalDone = requiredDone + optionalDone;
  const percent = items.length ? Math.round((totalDone / items.length) * 100) : 0;
  return {
    total: items.length,
    totalDone,
    requiredTotal: requiredItems.length,
    requiredDone,
    optionalTotal: optionalItems.length,
    optionalDone,
    percent,
    requiredComplete: requiredDone === requiredItems.length,
  };
}

/**
 * Evaluates source freshness, missing metadata, URL safety, and review flags.
 * Reuses verifyParkSourceProvenance from parkMaintenanceScheduleService.js.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refMs = parseReferenceMs(referenceDate);
  const staleAfterDays = Number.isFinite(source?.staleAfterDays)
    ? source.staleAfterDays
    : DEFAULT_STALE_THRESHOLD_DAYS;

  const urlSafe = isOfficialHttpsUrl(source?.sourceUrl);
  const missingFields = [];
  if (!source?.issuingAuthority) missingFields.push('issuingAuthority');
  if (!source?.jurisdictionId) missingFields.push('jurisdictionId');
  if (!urlSafe) missingFields.push('sourceUrl');
  if (!isValidIsoDate(source?.publicationDate)) missingFields.push('publicationDate');
  if (!isValidIsoDate(source?.effectiveDate)) missingFields.push('effectiveDate');
  if (!isValidIsoDate(source?.lastVerifiedAt)) missingFields.push('lastVerifiedAt');

  const provenance = verifyParkSourceProvenance(
    {
      source: source?.title || '',
      jurisdiction: source?.jurisdictionId || '',
      effectiveDate: source?.effectiveDate || '',
      lastVerifiedAt: source?.lastVerifiedAt ? `${source.lastVerifiedAt}T00:00:00.000Z` : '',
      verified:
        source?.verificationStatus === VERIFICATION_STATUSES.VERIFIED && missingFields.length === 0,
    },
    refMs
  );

  let ageDays = null;
  let isStale = false;
  if (isValidIsoDate(source?.lastVerifiedAt)) {
    const verifiedMs = Date.parse(`${source.lastVerifiedAt}T00:00:00.000Z`);
    ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / (1000 * 60 * 60 * 24)));
    isStale = ageDays > staleAfterDays;
  }

  let effectiveStatus = source?.verificationStatus || VERIFICATION_STATUSES.INCOMPLETE;
  if (effectiveStatus === VERIFICATION_STATUSES.VERIFIED) {
    if (missingFields.length > 0) {
      effectiveStatus = VERIFICATION_STATUSES.INCOMPLETE;
    } else if (isStale) {
      effectiveStatus = VERIFICATION_STATUSES.STALE;
    }
  }

  const needsReview = [
    VERIFICATION_STATUSES.STALE,
    VERIFICATION_STATUSES.SUPERSEDED,
    VERIFICATION_STATUSES.CONFLICTING,
    VERIFICATION_STATUSES.INCOMPLETE,
    VERIFICATION_STATUSES.UNAVAILABLE,
  ].includes(effectiveStatus);

  return {
    effectiveStatus,
    ageDays,
    staleAfterDays,
    isStale,
    urlSafe,
    missingFields,
    needsReview,
    provenance,
  };
}

export function getSourcesForJurisdiction(jurisdictionId, sources = AUTHORITATIVE_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const list = Array.isArray(sources) ? sources : AUTHORITATIVE_SOURCES;
  return list
    .filter((s) => s.jurisdictionId === jurisdictionId)
    .map((s) => ({ ...s, health: evaluateSourceFreshness(s, referenceDate) }));
}

export function evaluateAllSources(sources = AUTHORITATIVE_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  return (Array.isArray(sources) ? sources : AUTHORITATIVE_SOURCES).map((s) => ({
    ...s,
    health: evaluateSourceFreshness(s, referenceDate),
  }));
}

/**
 * Flags records that span multiple authorities so UI never mixes rules silently.
 */
export function checkJurisdictionBoundary(selectedJurisdictionId, records = []) {
  const list = Array.isArray(records) ? records : [];
  const matching = list.filter((r) => r.jurisdictionId === selectedJurisdictionId);
  const distinctJurisdictions = [...new Set(list.map((r) => r.jurisdictionId))];
  return {
    selectedJurisdictionId,
    matchingCount: matching.length,
    totalCount: list.length,
    otherJurisdictionCount: list.length - matching.length,
    hasMixedAuthorities: distinctJurisdictions.length > 1,
    distinctJurisdictions,
  };
}

/**
 * Records a source amendment or verification update without overwriting history.
 */
export function recordSourceAmendment(
  source,
  { nextStatus, note, actorRole = 'resident', newLastVerifiedAt, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  if (actorRole !== 'reviewer') {
    throw new AccountabilityError(
      'PERMISSION_DENIED',
      'Only reviewer view mode can record source verification or amendment changes.'
    );
  }
  if (!source || typeof source !== 'object') {
    throw new AccountabilityError('VALIDATION_ERROR', 'Source record is required.');
  }
  if (!Object.values(VERIFICATION_STATUSES).includes(nextStatus)) {
    throw new AccountabilityError('VALIDATION_ERROR', `Unsupported verification status '${nextStatus}'.`);
  }
  assertPrivacySafe({ note, newLastVerifiedAt }, 'sourceAmendment');
  const cleanNote = sanitizeParkText(note || '', 260);
  if (cleanNote.length < 6) {
    throw new AccountabilityError('VALIDATION_ERROR', 'Amendment note must be at least 6 characters.');
  }
  const verifiedDate = newLastVerifiedAt !== undefined ? String(newLastVerifiedAt).trim() : source.lastVerifiedAt;
  if (nextStatus === VERIFICATION_STATUSES.VERIFIED && !isValidIsoDate(verifiedDate)) {
    throw new AccountabilityError(
      'VALIDATION_ERROR',
      'A valid YYYY-MM-DD last-verified date is required to mark a source verified.'
    );
  }

  const today = toIsoDate(referenceDate);
  const previousHistory = Array.isArray(source.amendmentHistory) ? source.amendmentHistory : [];
  const bumpedVersion = `${source.version || '1.0'}-rev${previousHistory.length + 1}`;

  return {
    ...source,
    version: bumpedVersion,
    verificationStatus: nextStatus,
    lastVerifiedAt: verifiedDate,
    reviewFlag: nextStatus === VERIFICATION_STATUSES.VERIFIED ? null : cleanNote,
    amendmentHistory: [
      ...previousHistory,
      {
        version: bumpedVersion,
        date: today,
        previousStatus: source.verificationStatus,
        status: nextStatus,
        note: cleanNote,
      },
    ],
  };
}

function tokenizeDefect(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 3 && !STOPWORDS.has(tok))
  );
}

function jaccardSimilarity(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let overlap = 0;
  for (const tok of setA) {
    if (setB.has(tok)) overlap += 1;
  }
  return overlap / (setA.size + setB.size - overlap);
}

/**
 * Detects potential duplicate defect logs in the same jurisdiction/park and category.
 */
export function detectDuplicateRecords(candidate, existingRecords = []) {
  const normPark = String(candidate?.parkName || '').trim().toLowerCase();
  const normCategory = String(candidate?.equipmentCategory || '').trim().toLowerCase();
  const candTokens = tokenizeDefect(candidate?.defectSummary || '');
  const candMs = isValidIsoDate(candidate?.observedDate)
    ? Date.parse(`${candidate.observedDate}T00:00:00.000Z`)
    : null;

  const matches = [];
  for (const existing of Array.isArray(existingRecords) ? existingRecords : []) {
    if (!existing || existing.recordId === candidate?.recordId) continue;
    const samePark =
      (candidate?.parkId && existing.parkId && candidate.parkId === existing.parkId) ||
      (normPark && String(existing.parkName || '').trim().toLowerCase() === normPark);
    if (!samePark) continue;

    const sameCategory = String(existing.equipmentCategory || '').trim().toLowerCase() === normCategory;
    if (!sameCategory) continue;

    const existingTokens = tokenizeDefect(existing.defectSummary || '');
    const similarity = jaccardSimilarity(candTokens, existingTokens);
    let daysApart = null;
    if (candMs !== null && isValidIsoDate(existing.observedDate)) {
      const exMs = Date.parse(`${existing.observedDate}T00:00:00.000Z`);
      daysApart = Math.abs(Math.round((candMs - exMs) / (1000 * 60 * 60 * 24)));
    }
    const closeDate = daysApart === null || daysApart <= 14;
    if (closeDate && (similarity >= 0.3 || String(existing.defectSummary || '').toLowerCase().trim() === String(candidate?.defectSummary || '').toLowerCase().trim())) {
      matches.push({
        recordId: existing.recordId,
        parkName: existing.parkName,
        equipmentCategory: existing.equipmentCategory,
        observedDate: existing.observedDate,
        stage: existing.stage,
        similarity: Number(similarity.toFixed(2)),
        daysApart,
        defectSummary: existing.defectSummary,
      });
    }
  }
  return matches.sort((a, b) => b.similarity - a.similarity);
}

/**
 * Validates and creates a new citizen-entered playground defect record.
 */
export function createDefectRecord(
  input,
  { existingRecords = [], allowDuplicate = false, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new AccountabilityError('VALIDATION_ERROR', 'Defect report details must be provided.');
  }

  assertPrivacySafe(input, 'defectRecord');

  const errors = [];
  const jurisdictionId = String(input.jurisdictionId || '').trim();
  const jurisdiction = getJurisdictionById(jurisdictionId);
  if (!jurisdiction) {
    errors.push('Select a valid authority boundary.');
  }

  const parkName = sanitizeParkText(input.parkName || '', 120);
  if (parkName.length < 3) {
    errors.push('Park or playground name must be at least 3 characters.');
  }

  const parkId = sanitizeParkText(input.parkId || '', 64);
  if (parkId && jurisdiction && jurisdiction.linkedParkIds.length > 0 && !jurisdiction.linkedParkIds.includes(parkId)) {
    throw new AccountabilityError(
      'JURISDICTION_MISMATCH',
      `Selected park does not belong to ${jurisdiction.shortLabel}. Switch authority boundary before logging.`
    );
  }

  const landmark = sanitizeParkText(input.landmark || '', 160);
  const equipmentCategory = String(input.equipmentCategory || '').trim();
  if (!EQUIPMENT_CATEGORIES.some((c) => c.id === equipmentCategory)) {
    errors.push('Select a valid playground equipment category.');
  }

  const defectSummary = sanitizeParkText(input.defectSummary || '', 280);
  if (defectSummary.length < 10) {
    errors.push('Defect description must be at least 10 characters.');
  }

  const today = toIsoDate(referenceDate);
  const observedDate = String(input.observedDate || '').trim();
  if (!isValidIsoDate(observedDate)) {
    errors.push('Observed date must be a valid YYYY-MM-DD date.');
  } else if (observedDate > today) {
    errors.push('Observed date cannot be in the future.');
  }

  if (errors.length > 0) {
    throw new AccountabilityError('VALIDATION_ERROR', errors[0], errors);
  }

  const duplicates = detectDuplicateRecords(
    { parkId, parkName, equipmentCategory, defectSummary, observedDate },
    existingRecords
  );
  if (duplicates.length > 0 && !allowDuplicate) {
    throw new AccountabilityError(
      'DUPLICATE_DETECTED',
      `Possible duplicate found (${duplicates[0].recordId}). Review existing logs or confirm this is a separate defect.`,
      duplicates
    );
  }

  const timestamp = `${today}T12:00:00.000Z`;
  return {
    recordId: nextId('PSA-USR', today),
    jurisdictionId,
    parkId: parkId || null,
    parkName,
    landmark,
    equipmentCategory,
    defectSummary,
    observedDate,
    stage: ACCOUNTABILITY_STAGES.REPORTED,
    origin: RECORD_ORIGINS.USER_ENTERED,
    isSyntheticExample: false,
    safetyIsolated: Boolean(input.safetyIsolated),
    sourceId: null,
    inspectionRecord: null,
    workOrder: null,
    closureEvidence: null,
    reviewerNotes: [],
    auditTrail: [
      {
        id: nextId('at', today),
        timestamp,
        actorRole: 'resident',
        action: 'created',
        fromStage: null,
        toStage: ACCOUNTABILITY_STAGES.REPORTED,
        note: allowDuplicate && duplicates.length > 0
          ? `Resident confirmed distinct from ${duplicates[0].recordId}.`
          : 'User-entered defect draft logged locally (not an official status).',
      },
    ],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

/**
 * Transitions a record through the accountability lifecycle with role checks and
 * required evidence validation for inspection, work order, and closure stages.
 */
export function transitionAccountabilityStage(
  record,
  payload = {},
  { actorRole = 'resident', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  if (!record || typeof record !== 'object') {
    throw new AccountabilityError('VALIDATION_ERROR', 'Record not found.');
  }
  const nextStage = String(payload.nextStage || '').trim();
  const allowed = STAGE_TRANSITIONS[record.stage] || [];
  if (!allowed.includes(nextStage)) {
    throw new AccountabilityError(
      'INVALID_TRANSITION',
      `Cannot move from '${record.stage}' to '${nextStage}'. Allowed: ${allowed.join(', ') || 'none (terminal)'}.`
    );
  }

  const stageMeta = STAGE_META[nextStage];
  if (stageMeta?.requiresOfficialRef && actorRole !== 'reviewer') {
    throw new AccountabilityError(
      'PERMISSION_DENIED',
      'Only reviewer view mode can attach inspection, work-order, or closure evidence stages.'
    );
  }

  assertPrivacySafe(payload, 'stageTransition');

  const today = toIsoDate(referenceDate);
  const timestamp = `${today}T12:00:00.000Z`;
  const cleanNote = sanitizeParkText(payload.note || '', 280);
  if (cleanNote.length < 5) {
    throw new AccountabilityError('VALIDATION_ERROR', 'Add a brief factual note (at least 5 characters).');
  }

  const updated = { ...record };

  if (nextStage === ACCOUNTABILITY_STAGES.CORDONED_AWAITING_INSPECTION) {
    updated.safetyIsolated = true;
  }

  if (nextStage === ACCOUNTABILITY_STAGES.INSPECTED) {
    const inspectionRef = sanitizeParkText(payload.inspectionRef || '', 64);
    const authorityUnit = sanitizeParkText(payload.authorityUnit || '', 120);
    const findings = sanitizeParkText(payload.findings || cleanNote, 280);
    if (inspectionRef.length < 3 || authorityUnit.length < 3) {
      throw new AccountabilityError(
        'VALIDATION_ERROR',
        'Inspection reference ID and authority unit are required to record an inspection.'
      );
    }
    updated.inspectionRecord = {
      inspectionRef,
      inspectedDate: isValidIsoDate(payload.inspectedDate) ? payload.inspectedDate : today,
      authorityUnit,
      outcome: sanitizeParkText(payload.outcome || 'hazard_confirmed', 40),
      findings,
      origin: RECORD_ORIGINS.USER_ENTERED,
    };
  }

  if (nextStage === ACCOUNTABILITY_STAGES.WORK_ORDER_ISSUED) {
    const workOrderRef = sanitizeParkText(payload.workOrderRef || '', 64);
    const scope = sanitizeParkText(payload.scope || cleanNote, 240);
    if (workOrderRef.length < 3 || scope.length < 6) {
      throw new AccountabilityError(
        'VALIDATION_ERROR',
        'Work order reference ID and repair scope are required.'
      );
    }
    updated.workOrder = {
      workOrderRef,
      issuedDate: isValidIsoDate(payload.issuedDate) ? payload.issuedDate : today,
      scope,
      contractorLabel: sanitizeParkText(payload.contractorLabel || 'Unpublished maintenance crew', 120),
      status: 'tracked_locally',
      origin: RECORD_ORIGINS.USER_ENTERED,
    };
  }

  if (nextStage === ACCOUNTABILITY_STAGES.CLOSED_WITH_EVIDENCE) {
    const closureRef = sanitizeParkText(payload.closureRef || '', 64);
    const verifiedByUnit = sanitizeParkText(payload.verifiedByUnit || '', 120);
    const checklistConfirmed = Array.isArray(payload.checklistConfirmed)
      ? payload.checklistConfirmed.map((item) => sanitizeParkText(item, 140)).filter(Boolean)
      : [];
    if (closureRef.length < 3 || verifiedByUnit.length < 3) {
      throw new AccountabilityError(
        'VALIDATION_ERROR',
        'Post-repair closure reference and verifying authority unit are required.'
      );
    }
    if (checklistConfirmed.length < 1) {
      throw new AccountabilityError(
        'VALIDATION_ERROR',
        'Confirm at least one closure evidence check before closing a defect.'
      );
    }
    updated.closureEvidence = {
      closureRef,
      closedDate: isValidIsoDate(payload.closedDate) ? payload.closedDate : today,
      verifiedByUnit,
      checklistConfirmed,
      notes: cleanNote,
      origin: RECORD_ORIGINS.USER_ENTERED,
    };
  }

  updated.stage = nextStage;
  updated.updatedAt = timestamp;
  updated.auditTrail = [
    ...(Array.isArray(record.auditTrail) ? record.auditTrail : []),
    {
      id: nextId('at', today),
      timestamp,
      actorRole,
      action: 'stage_change',
      fromStage: record.stage,
      toStage: nextStage,
      note: cleanNote,
    },
  ];

  return updated;
}

export function addReviewerNote(
  record,
  { note, actorRole = 'resident', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  if (actorRole !== 'reviewer') {
    throw new AccountabilityError(
      'PERMISSION_DENIED',
      'Switch to Reviewer (local simulation) mode to add reviewer notes.'
    );
  }
  assertPrivacySafe({ note }, 'reviewerNote');
  const cleanNote = sanitizeParkText(note || '', 280);
  if (cleanNote.length < 5) {
    throw new AccountabilityError('VALIDATION_ERROR', 'Reviewer note must be at least 5 characters.');
  }
  const today = toIsoDate(referenceDate);
  const timestamp = `${today}T12:00:00.000Z`;
  return {
    ...record,
    updatedAt: timestamp,
    reviewerNotes: [
      ...(Array.isArray(record.reviewerNotes) ? record.reviewerNotes : []),
      {
        id: nextId('rn', today),
        timestamp,
        role: 'reviewer',
        note: cleanNote,
      },
    ],
    auditTrail: [
      ...(Array.isArray(record.auditTrail) ? record.auditTrail : []),
      {
        id: nextId('at', today),
        timestamp,
        actorRole: 'reviewer',
        action: 'reviewer_note',
        fromStage: record.stage,
        toStage: record.stage,
        note: cleanNote,
      },
    ],
  };
}

export function getEquipmentLabel(categoryId) {
  return EQUIPMENT_CATEGORIES.find((c) => c.id === categoryId)?.label || categoryId || 'Unspecified';
}

export function buildPrintableSummary({
  jurisdictionId,
  records = [],
  sources = AUTHORITATIVE_SOURCES,
  checkedChecklistIds = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction = getJurisdictionById(jurisdictionId) || JURISDICTIONS[JURISDICTIONS.length - 1];
  const progress = computeChecklistProgress(jurisdiction.id, checkedChecklistIds);
  const scopedRecords = records.filter((r) => r.jurisdictionId === jurisdiction.id);
  const scopedSources = getSourcesForJurisdiction(jurisdiction.id, sources, referenceDate);

  const lines = [
    'PUBLIC PLAYGROUND SAFETY INSPECTION & REPAIR ACCOUNTABILITY SUMMARY',
    '='.repeat(67),
    `Prepared date: ${toIsoDate(referenceDate)}`,
    `Authority boundary: ${jurisdiction.label}`,
    `Responsible body: ${jurisdiction.authorityName}`,
    `Official portal: ${jurisdiction.officialPortalUrl}`,
    `Boundary rule: ${jurisdiction.boundaryRule}`,
    '',
    'IMPORTANT DISCLAIMER',
    'Civic Help Setu is an independent civic-information platform, NOT a government authority.',
    'User-entered notes are NOT live official case status. Synthetic examples are labelled.',
    CHILD_SAFETY_INSTRUCTION,
    PRIVACY_BOUNDARY_NOTICE,
    '',
    `CHECKLIST PROGRESS (${progress.requiredDone}/${progress.requiredTotal} required, ${progress.optionalDone}/${progress.optionalTotal} optional)`,
    ...getChecklistForJurisdiction(jurisdiction.id).map((item) => {
      const done = checkedChecklistIds.includes(item.id);
      return `${done ? '[x]' : '[ ]'} (${item.required ? 'Required' : 'Optional'}) ${item.label}`;
    }),
    '',
    `TRACKED RECORDS FOR THIS AUTHORITY (${scopedRecords.length})`,
  ];

  if (!scopedRecords.length) {
    lines.push('None logged for this authority yet.');
  } else {
    for (const rec of scopedRecords) {
      lines.push(
        `- ${rec.recordId} | ${rec.parkName} | ${getEquipmentLabel(rec.equipmentCategory)} | Stage: ${STAGE_META[rec.stage]?.label || rec.stage} | Origin: ${rec.isSyntheticExample ? 'Synthetic Example' : 'User-Entered Note'}`
      );
      lines.push(`  Observed: ${rec.observedDate} | Defect: ${redactSensitiveText(rec.defectSummary)}`);
      if (rec.inspectionRecord) {
        lines.push(`  Inspection: ${rec.inspectionRecord.inspectionRef} (${rec.inspectionRecord.inspectedDate}) — ${redactSensitiveText(rec.inspectionRecord.findings)}`);
      }
      if (rec.workOrder) {
        lines.push(`  Work order: ${rec.workOrder.workOrderRef} (${rec.workOrder.issuedDate}) — ${redactSensitiveText(rec.workOrder.scope)}`);
      }
      if (rec.closureEvidence) {
        lines.push(`  Closure evidence: ${rec.closureEvidence.closureRef} (${rec.closureEvidence.closedDate}) — ${redactSensitiveText(rec.closureEvidence.notes)}`);
      }
    }
  }

  lines.push('', `SOURCE PROVENANCE FOR THIS AUTHORITY (${scopedSources.length})`);
  for (const src of scopedSources) {
    lines.push(
      `- ${src.title} (v${src.version}) | Status: ${src.health.effectiveStatus} | Last verified: ${src.lastVerifiedAt || 'Not verified'} | URL: ${src.sourceUrl}`
    );
  }

  return lines.join('\n');
}
