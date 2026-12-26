/**
 * Domain engine for the Official Portal Outage Notice and Alternate Service
 * Channel Directory (#6135).
 *
 * Reuses existing repository services and utilities:
 * - civicServiceOutageDirectoryService.js: isValidOfficialUrl, OUTAGE_SERVICE_DISCLAIMER, INCIDENT_TIER, INCIDENT_STATUS
 * - serviceAvailabilityNoticeService.js: formatNoticeTime, NOTICE_TIME_ZONE, NOTICE_TIME_ZONE_LABEL
 * - safeContent.js: sanitizePlainText, safeHttpUrl, safeTelHref
 * - accessControl.js: can, requirePermission, actorLabel (permission: availabilityNotices.manage)
 */

import {
  INCIDENT_STATUS,
  INCIDENT_TIER,
  OUTAGE_SERVICE_DISCLAIMER,
  isValidOfficialUrl,
} from '../../services/civicServiceOutageDirectoryService.js';
import {
  NOTICE_TIME_ZONE,
  NOTICE_TIME_ZONE_LABEL,
  formatNoticeTime,
} from '../../services/serviceAvailabilityNoticeService.js';
import {
  safeHttpUrl,
  safeTelHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';
import {
  actorLabel,
  can,
  requirePermission,
} from '../../services/accessControl.js';
import {
  CHANNEL_TYPES,
  JURISDICTION_LEVELS,
  SEED_OUTAGE_RECORDS,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  detectSensitiveData,
  redactSensitiveText,
  sanitizeForLog,
} from './privacy.js';

export const DIRECTORY_STORAGE_KEY = 'chs_portal_outage_directory_v1';
export const DRAFT_STORAGE_KEY = 'chs_portal_outage_citizen_draft_v1';
export const REVIEW_PERMISSION = 'availabilityNotices.manage';

const VALID_JURISDICTION_IDS = new Set(JURISDICTION_LEVELS.map((j) => j.id));
const VALID_CHANNEL_TYPE_IDS = new Set(CHANNEL_TYPES.map((c) => c.id));
const VALID_STATUS_IDS = new Set(Object.keys(VERIFICATION_STATUSES));

export {
  INCIDENT_STATUS,
  INCIDENT_TIER,
  NOTICE_TIME_ZONE,
  NOTICE_TIME_ZONE_LABEL,
  OUTAGE_SERVICE_DISCLAIMER,
  formatNoticeTime,
  isValidOfficialUrl,
};

const getStorage = (customStorage) => {
  if (customStorage) return customStorage;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};

const parseDateMs = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
};

const normalizePortalKey = (record = {}) => {
  const raw = record.portalKey || record.serviceName || record.title || '';
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

const normalizeTokenSet = (text = '') =>
  new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 3)
  );

const jaccardSimilarity = (a, b) => {
  const setA = normalizeTokenSet(a);
  const setB = normalizeTokenSet(b);
  if (setA.size === 0 && setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

export const canManageDirectoryRecords = (actor) => can(REVIEW_PERMISSION, actor);

/**
 * Validates a directory notice record. Checks provenance completeness,
 * jurisdiction level, date ordering, official URL requirements, alternate
 * channel safety, and forbids sensitive credentials/PII.
 */
export function validateOutageRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { isValid: false, isIncomplete: true, errors: ['Record must be an object.'], warnings };
  }

  const sensitivity = detectSensitiveData(record);
  if (sensitivity.hasViolation) {
    errors.push(...sensitivity.findings);
  }

  const title = sanitizePlainText(record.title || '', { max: 180, multiline: false });
  if (!title) errors.push('Notice title is required.');

  const serviceName = sanitizePlainText(record.serviceName || '', { max: 140, multiline: false });
  if (!serviceName) errors.push('Portal or service name is required.');

  const issuingAuthority = sanitizePlainText(record.issuingAuthority || '', { max: 160, multiline: false });
  if (!issuingAuthority) errors.push('Issuing authority is required.');

  if (!VALID_JURISDICTION_IDS.has(record.jurisdictionLevel)) {
    errors.push('Jurisdiction level must be one of: national, state, district, municipal, or agency.');
  }

  const jurisdictionLabel = sanitizePlainText(record.jurisdictionLabel || '', { max: 120, multiline: false });
  if (!jurisdictionLabel) errors.push('Jurisdiction name/boundary label is required.');

  const hasSourceUrl = typeof record.sourceUrl === 'string' && record.sourceUrl.trim() !== '';
  if (hasSourceUrl) {
    const safeUrl = safeHttpUrl(record.sourceUrl);
    if (!safeUrl) {
      errors.push('Source URL must be a valid http or https link with no embedded credentials.');
    } else if (!isValidOfficialUrl(safeUrl)) {
      if (record.verificationStatus === 'verified') {
        errors.push('Verified records must link to an official HTTPS government domain (.gov.in, .nic.in, .gov, .tnega.org, or .org.in).');
      } else {
        warnings.push('Source URL is not a recognized official government domain; kept unverified pending review.');
      }
    }
  } else if (record.verificationStatus === 'verified') {
    errors.push('Verified records require an authoritative source URL.');
  } else {
    warnings.push('Missing source URL — record will be flagged as incomplete.');
  }

  const pubMs = parseDateMs(record.publicationDate);
  const effMs = parseDateMs(record.effectiveDate);
  const verMs = parseDateMs(record.lastVerifiedAt);
  const winStartMs = parseDateMs(record.windowStart);
  const winEndMs = parseDateMs(record.windowEnd);

  if (record.publicationDate && pubMs === null) errors.push('Publication date is not a valid date.');
  if (record.effectiveDate && effMs === null) errors.push('Effective date is not a valid date.');
  if (record.lastVerifiedAt && verMs === null) errors.push('Last-verified timestamp is not a valid date.');
  if (pubMs !== null && effMs !== null && effMs < pubMs) {
    errors.push('Effective date cannot be earlier than the publication date.');
  }
  if (record.windowStart && winStartMs === null) errors.push('Maintenance/outage window start time is invalid.');
  if (record.windowEnd && winEndMs === null) errors.push('Maintenance/outage window end time is invalid.');
  if (winStartMs !== null && winEndMs !== null && winEndMs <= winStartMs) {
    errors.push('Window end time must be after the window start time.');
  }

  if (record.verificationStatus && !VALID_STATUS_IDS.has(record.verificationStatus)) {
    errors.push('Verification status is not recognized.');
  }

  if (Array.isArray(record.alternateChannels)) {
    record.alternateChannels.forEach((ch, idx) => {
      if (!ch || typeof ch !== 'object') {
        errors.push(`Alternate channel #${idx + 1} must be an object.`);
        return;
      }
      if (!VALID_CHANNEL_TYPE_IDS.has(ch.type)) {
        errors.push(`Alternate channel #${idx + 1} has an unrecognized type.`);
      }
      if (!sanitizePlainText(ch.label || '', { max: 120, multiline: false })) {
        errors.push(`Alternate channel #${idx + 1} requires a label.`);
      }
      if (ch.url) {
        const safeChUrl = safeHttpUrl(ch.url);
        if (!safeChUrl) {
          errors.push(`Alternate channel #${idx + 1} URL is invalid.`);
        } else if (!isValidOfficialUrl(safeChUrl)) {
          errors.push(`Alternate channel #${idx + 1} URL must belong to an official HTTPS government domain.`);
        }
      }
      if (ch.phone && !safeTelHref(ch.phone)) {
        errors.push(`Alternate channel #${idx + 1} phone value is not in a safe dialable format.`);
      }
    });
  }

  const missingProvenance =
    !hasSourceUrl || pubMs === null || effMs === null || verMs === null;
  if (missingProvenance) {
    warnings.push('One or more provenance fields (source URL, publication date, effective date, or last-verified timestamp) are missing.');
  }

  return {
    isValid: errors.length === 0,
    isIncomplete: missingProvenance,
    errors,
    warnings,
  };
}

/**
 * Computes duplicate candidates for a proposed record against existing records.
 * Respects jurisdiction boundaries: identical portal names under different
 * jurisdiction levels are NOT flagged as exact duplicates.
 */
export function detectDuplicateRecords(candidate, existingRecords = []) {
  if (!candidate || typeof candidate !== 'object') return [];
  const candKey = normalizePortalKey(candidate);
  const candLevel = candidate.jurisdictionLevel || '';
  const candLabel = String(candidate.jurisdictionLabel || '').trim().toLowerCase();
  const candUrl = safeHttpUrl(candidate.sourceUrl || '');

  return existingRecords
    .filter((rec) => rec && rec.id !== candidate.id && rec.verificationStatus !== 'superseded')
    .map((rec) => {
      const recKey = normalizePortalKey(rec);
      const sameJurisdiction =
        rec.jurisdictionLevel === candLevel &&
        String(rec.jurisdictionLabel || '').trim().toLowerCase() === candLabel;

      if (!sameJurisdiction) return null;

      const samePortalKey = candKey && recKey && candKey === recKey;
      const sameUrl = Boolean(candUrl && safeHttpUrl(rec.sourceUrl || '') === candUrl);
      const titleScore = jaccardSimilarity(candidate.title || '', rec.title || '');
      const samePubDate =
        Boolean(candidate.publicationDate && rec.publicationDate && candidate.publicationDate === rec.publicationDate);

      let reason = '';
      if (samePortalKey && samePubDate) {
        reason = 'Same portal, jurisdiction, and publication date.';
      } else if (samePortalKey && titleScore >= 0.5) {
        reason = 'Same portal and jurisdiction with highly similar notice title.';
      } else if (sameUrl && titleScore >= 0.6) {
        reason = 'Same official source URL and jurisdiction with similar title.';
      } else if (samePortalKey && candidate.noticeType && rec.noticeType === candidate.noticeType && !candidate.operationalNote) {
        reason = 'Active record of the same notice type already exists for this portal and jurisdiction.';
      }

      if (!reason) return null;
      return { existingId: rec.id, existingTitle: rec.title, reason, similarity: Number(titleScore.toFixed(2)) };
    })
    .filter(Boolean);
}

/**
 * Evaluates a record's effective display status and review flags at `now`,
 * comparing against all records to flag stale, incomplete, unavailable,
 * superseded, and conflicting notices.
 */
export function evaluateRecordFlags(record, allRecords = [], now = new Date()) {
  const flags = [];
  const validation = validateOutageRecord(record);
  const nowMs = now instanceof Date ? now.getTime() : parseDateMs(String(now));
  const ttlDays = Number.isFinite(Number(record.ttlDays)) && Number(record.ttlDays) > 0 ? Number(record.ttlDays) : 14;
  const lastVerifiedMs = parseDateMs(record.lastVerifiedAt);

  const isSuperseded = Boolean(record.supersededById) || record.verificationStatus === 'superseded';
  if (isSuperseded) flags.push('superseded');

  if (record.sourceReachable === false || record.verificationStatus === 'unavailable') {
    flags.push('unavailable');
  }

  if (validation.isIncomplete || record.verificationStatus === 'incomplete') {
    flags.push('incomplete');
  }

  if (
    !isSuperseded &&
    lastVerifiedMs !== null &&
    nowMs !== null &&
    !Number.isNaN(nowMs) &&
    nowMs - lastVerifiedMs > ttlDays * 24 * 60 * 60 * 1000
  ) {
    flags.push('stale');
  }

  // Conflict detection: two non-superseded records with the same portalKey + jurisdiction
  // and distinct operationalNote values or conflicting notice types / statuses.
  if (!isSuperseded) {
    const key = normalizePortalKey(record);
    const matches = allRecords.filter(
      (other) =>
        other &&
        other.id !== record.id &&
        !other.supersededById &&
        other.verificationStatus !== 'superseded' &&
        normalizePortalKey(other) === key &&
        other.jurisdictionLevel === record.jurisdictionLevel &&
        String(other.jurisdictionLabel || '').trim().toLowerCase() ===
          String(record.jurisdictionLabel || '').trim().toLowerCase()
    );
    const hasConflict = matches.some((other) => {
      if (record.operationalNote && other.operationalNote && record.operationalNote !== other.operationalNote) {
        return true;
      }
      if (
        (record.noticeType === 'outage_notice' && other.noticeType === 'service_advisory') ||
        (record.noticeType === 'service_advisory' && other.noticeType === 'outage_notice')
      ) {
        return true;
      }
      return false;
    });
    if (hasConflict || record.verificationStatus === 'conflicting') {
      flags.push('conflicting');
    }
  }

  if (!record.sourceUrl || !isValidOfficialUrl(safeHttpUrl(record.sourceUrl))) {
    if (!flags.includes('incomplete') && record.verificationStatus !== 'superseded') {
      flags.push('unverified');
    }
  }

  // Priority order for single effective status badge
  let effectiveStatus = record.verificationStatus || 'unverified';
  if (flags.includes('superseded')) effectiveStatus = 'superseded';
  else if (flags.includes('conflicting')) effectiveStatus = 'conflicting';
  else if (flags.includes('incomplete')) effectiveStatus = 'incomplete';
  else if (flags.includes('unavailable')) effectiveStatus = 'unavailable';
  else if (flags.includes('stale')) effectiveStatus = 'stale';
  else if (flags.includes('unverified')) effectiveStatus = 'unverified';
  else if (record.verificationStatus === 'verified' && validation.isValid) effectiveStatus = 'verified';

  const statusMeta = VERIFICATION_STATUSES[effectiveStatus] || VERIFICATION_STATUSES.unverified;
  const ageDays =
    lastVerifiedMs !== null && nowMs !== null && !Number.isNaN(nowMs)
      ? Math.max(0, Math.floor((nowMs - lastVerifiedMs) / (24 * 60 * 60 * 1000)))
      : null;

  return {
    effectiveStatus,
    statusMeta,
    flags: [...new Set(flags)],
    needsReview: flags.some((f) => ['stale', 'conflicting', 'incomplete', 'unavailable', 'unverified'].includes(f)),
    ageDays,
    ttlDays,
    validation,
    incidentTier: effectiveStatus === 'verified' ? INCIDENT_TIER.VERIFIED_OFFICIAL : INCIDENT_TIER.COMMUNITY_REPORTED,
    incidentStatus:
      effectiveStatus === 'stale'
        ? INCIDENT_STATUS.STALE_EXPIRED
        : effectiveStatus === 'superseded'
          ? INCIDENT_STATUS.ARCHIVED
          : INCIDENT_STATUS.ACTIVE,
  };
}

/**
 * Loads directory records and audit log from localStorage (falling back safely
 * to seeded reference records if absent or corrupted).
 */
export function loadDirectoryState(customStorage) {
  const storage = getStorage(customStorage);
  if (!storage) {
    return {
      records: SEED_OUTAGE_RECORDS.map((r) => ({ ...r })),
      auditLog: [],
      recoveredFromCorrupt: false,
    };
  }
  try {
    const raw = storage.getItem(DIRECTORY_STORAGE_KEY);
    if (!raw) {
      return {
        records: SEED_OUTAGE_RECORDS.map((r) => ({ ...r })),
        auditLog: [],
        recoveredFromCorrupt: false,
      };
    }
    const parsed = JSON.parse(raw);
    const records = Array.isArray(parsed?.records)
      ? parsed.records.filter((r) => r && typeof r === 'object' && typeof r.id === 'string')
      : [];
    const auditLog = Array.isArray(parsed?.auditLog) ? parsed.auditLog : [];
    if (records.length === 0) {
      return {
        records: SEED_OUTAGE_RECORDS.map((r) => ({ ...r })),
        auditLog,
        recoveredFromCorrupt: false,
      };
    }
    return { records, auditLog, recoveredFromCorrupt: false };
  } catch {
    return {
      records: SEED_OUTAGE_RECORDS.map((r) => ({ ...r })),
      auditLog: [],
      recoveredFromCorrupt: true,
    };
  }
}

function saveDirectoryState(state, customStorage) {
  const storage = getStorage(customStorage);
  if (!storage) return false;
  storage.setItem(
    DIRECTORY_STORAGE_KEY,
    JSON.stringify({
      records: state.records,
      auditLog: state.auditLog,
      updatedAt: new Date().toISOString(),
    })
  );
  return true;
}

const makeId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function normalizeRecord(input, existingId) {
  const nowIso = new Date().toISOString();
  const titleRedacted = redactSensitiveText(input.title || '', { max: 180, multiline: false }).text;
  const summaryRedacted = redactSensitiveText(input.summary || '', { max: 1000 }).text;
  const reviewerRedacted = redactSensitiveText(input.reviewerNotes || '', { max: 600 }).text;

  const alternateChannels = Array.isArray(input.alternateChannels)
    ? input.alternateChannels
        .filter((ch) => ch && typeof ch === 'object' && VALID_CHANNEL_TYPE_IDS.has(ch.type))
        .map((ch) => ({
          type: ch.type,
          label: redactSensitiveText(ch.label || '', { max: 120, multiline: false }).text,
          description: redactSensitiveText(ch.description || '', { max: 320 }).text,
          url: safeHttpUrl(ch.url || ''),
          phone: ch.phone && safeTelHref(ch.phone) ? sanitizePlainText(ch.phone, { max: 24, multiline: false }) : '',
          authorityVerified: Boolean(ch.authorityVerified && isValidOfficialUrl(safeHttpUrl(ch.url || ''))),
        }))
    : [];

  return {
    id: existingId || input.id || makeId('pod'),
    portalKey: normalizePortalKey(input),
    serviceName: redactSensitiveText(input.serviceName || '', { max: 140, multiline: false }).text,
    title: titleRedacted,
    summary: summaryRedacted,
    issuingAuthority: redactSensitiveText(input.issuingAuthority || '', { max: 160, multiline: false }).text,
    jurisdictionLevel: input.jurisdictionLevel,
    jurisdictionLabel: redactSensitiveText(input.jurisdictionLabel || '', { max: 120, multiline: false }).text,
    noticeType: sanitizePlainText(input.noticeType || 'service_advisory', { max: 40, multiline: false }),
    sourceUrl: safeHttpUrl(input.sourceUrl || ''),
    sourceName: redactSensitiveText(input.sourceName || input.issuingAuthority || '', { max: 120, multiline: false }).text,
    sourceReachable: input.sourceReachable !== false,
    publicationDate: sanitizePlainText(input.publicationDate || '', { max: 40, multiline: false }),
    effectiveDate: sanitizePlainText(input.effectiveDate || '', { max: 40, multiline: false }),
    windowStart: sanitizePlainText(input.windowStart || '', { max: 40, multiline: false }) || null,
    windowEnd: sanitizePlainText(input.windowEnd || '', { max: 40, multiline: false }) || null,
    lastVerifiedAt: sanitizePlainText(input.lastVerifiedAt || '', { max: 40, multiline: false }),
    ttlDays: Number.isFinite(Number(input.ttlDays)) && Number(input.ttlDays) > 0 ? Number(input.ttlDays) : 14,
    verificationStatus: VALID_STATUS_IDS.has(input.verificationStatus) ? input.verificationStatus : 'unverified',
    isReferenceSample: Boolean(input.isReferenceSample),
    operationalNote: redactSensitiveText(input.operationalNote || '', { max: 200, multiline: false }).text,
    version: Number.isInteger(input.version) && input.version > 0 ? input.version : 1,
    amendmentReason: redactSensitiveText(input.amendmentReason || 'Initial entry', { max: 300, multiline: false }).text,
    supersededById: input.supersededById || null,
    versionHistory: Array.isArray(input.versionHistory) ? input.versionHistory : [],
    alternateChannels,
    reviewerNotes: reviewerRedacted,
    terminologyNotes: Array.isArray(input.terminologyNotes)
      ? input.terminologyNotes.map((n) => sanitizePlainText(n, { max: 160, multiline: false })).filter(Boolean)
      : [],
    createdAt: input.createdAt || nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Publishes a new public directory record. Enforces reviewer permission via
 * accessControl.requirePermission('availabilityNotices.manage', actor),
 * validates schema + PII rules, checks duplicates, and appends to auditLog.
 */
export function publishDirectoryRecord(input, { actor, customStorage, allowDuplicate = false, now = new Date() } = {}) {
  requirePermission(REVIEW_PERMISSION, actor);

  const state = loadDirectoryState(customStorage);
  const validation = validateOutageRecord(input);
  if (!validation.isValid) {
    throw new Error(`Invalid notice record: ${validation.errors.join(' ')}`);
  }

  const duplicates = detectDuplicateRecords(input, state.records);
  if (duplicates.length > 0 && !allowDuplicate) {
    const err = new Error(`Potential duplicate detected (${duplicates[0].existingId}): ${duplicates[0].reason}`);
    err.code = 'DUPLICATE_RECORD';
    err.duplicates = duplicates;
    throw err;
  }

  const status = validation.isIncomplete && input.verificationStatus === 'verified'
    ? 'incomplete'
    : input.verificationStatus || (validation.isIncomplete ? 'incomplete' : 'unverified');

  const record = normalizeRecord({
    ...input,
    verificationStatus: status,
    createdAt: now instanceof Date ? now.toISOString() : String(now),
  });

  const auditEntry = {
    auditId: makeId('aud'),
    timestamp: record.updatedAt,
    actor: sanitizeForLog(actor?.username || actor?.email || actorLabel('Reviewer')),
    role: actor?.role || 'admin',
    action: 'publish_record',
    recordId: record.id,
    jurisdictionLevel: record.jurisdictionLevel,
    verificationStatus: record.verificationStatus,
    reviewerNote: sanitizeForLog(record.reviewerNotes || 'Published new directory record.'),
  };

  const nextState = {
    records: [record, ...state.records],
    auditLog: [auditEntry, ...state.auditLog],
  };
  saveDirectoryState(nextState, customStorage);
  return { record, auditEntry, warnings: validation.warnings, state: nextState };
}

/**
 * Amends an existing record while preserving full version & amendment history.
 * Marks the previous version record as `superseded` instead of overwriting it.
 */
export function amendDirectoryRecord(targetId, updates, { actor, amendmentReason, customStorage, now = new Date() } = {}) {
  requirePermission(REVIEW_PERMISSION, actor);

  const state = loadDirectoryState(customStorage);
  const existing = state.records.find((r) => r.id === targetId);
  if (!existing) throw new Error(`Record "${targetId}" was not found.`);

  const reason = redactSensitiveText(amendmentReason || updates?.amendmentReason || '', {
    max: 300,
    multiline: false,
  }).text;
  if (!reason) throw new Error('An amendment reason is required to preserve version lineage.');

  const candidate = {
    ...existing,
    ...updates,
    id: makeId('pod'),
    version: (existing.version || 1) + 1,
    supersededById: null,
    amendmentReason: reason,
    versionHistory: [
      {
        version: existing.version || 1,
        recordedAt: existing.updatedAt || existing.lastVerifiedAt || (now instanceof Date ? now.toISOString() : String(now)),
        summary: existing.title,
        sourceUrl: existing.sourceUrl,
        changedBy: sanitizeForLog(actor?.username || actorLabel('Reviewer')),
        recordId: existing.id,
      },
      ...(existing.versionHistory || []),
    ],
  };

  const validation = validateOutageRecord(candidate);
  if (!validation.isValid) {
    throw new Error(`Invalid amended record: ${validation.errors.join(' ')}`);
  }

  const nextRecord = normalizeRecord(candidate, candidate.id);
  const nowIso = now instanceof Date ? now.toISOString() : String(now);
  const supersededPrev = {
    ...existing,
    verificationStatus: 'superseded',
    supersededById: nextRecord.id,
    updatedAt: nowIso,
  };

  const auditEntry = {
    auditId: makeId('aud'),
    timestamp: nowIso,
    actor: sanitizeForLog(actor?.username || actor?.email || actorLabel('Reviewer')),
    role: actor?.role || 'admin',
    action: 'amend_record',
    recordId: nextRecord.id,
    previousRecordId: existing.id,
    jurisdictionLevel: nextRecord.jurisdictionLevel,
    verificationStatus: nextRecord.verificationStatus,
    reviewerNote: reason,
  };

  const nextRecords = state.records.map((r) => (r.id === targetId ? supersededPrev : r));
  const nextState = {
    records: [nextRecord, ...nextRecords],
    auditLog: [auditEntry, ...state.auditLog],
  };
  saveDirectoryState(nextState, customStorage);
  return { record: nextRecord, superseded: supersededPrev, auditEntry, state: nextState };
}

/**
 * Returns the redacted audit history. Requires reviewer permission.
 */
export function getDirectoryAuditLog({ actor, customStorage } = {}) {
  requirePermission(REVIEW_PERMISSION, actor);
  const state = loadDirectoryState(customStorage);
  return state.auditLog.map((entry) => sanitizeForLog(entry));
}

/**
 * Filters directory records while keeping jurisdiction boundaries explicit.
 */
export function filterDirectoryRecords(
  records,
  {
    query = '',
    jurisdictionLevel = 'all',
    status = 'all',
    channelType = 'all',
    includeSuperseded = false,
    now = new Date(),
  } = {}
) {
  const q = String(query || '').trim().toLowerCase();

  return records
    .map((record) => ({
      record,
      meta: evaluateRecordFlags(record, records, now),
    }))
    .filter(({ record, meta }) => {
      if (!includeSuperseded && meta.effectiveStatus === 'superseded' && status !== 'superseded') {
        return false;
      }
      if (jurisdictionLevel !== 'all' && record.jurisdictionLevel !== jurisdictionLevel) {
        return false;
      }
      if (status !== 'all') {
        const matchesEffective = meta.effectiveStatus === status;
        const matchesFlag = meta.flags.includes(status);
        if (!matchesEffective && !matchesFlag) return false;
      }
      if (channelType !== 'all') {
        const hasChannel = (record.alternateChannels || []).some((ch) => ch.type === channelType);
        if (!hasChannel) return false;
      }
      if (q) {
        const haystack = [
          record.serviceName,
          record.title,
          record.summary,
          record.issuingAuthority,
          record.jurisdictionLabel,
          record.jurisdictionLevel,
          record.sourceName,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dateA = parseDateMs(a.record.lastVerifiedAt || a.record.publicationDate) || 0;
      const dateB = parseDateMs(b.record.lastVerifiedAt || b.record.publicationDate) || 0;
      return dateB - dateA;
    });
}

/**
 * Local draft storage for the citizen guided journey checklist and personal
 * chronology notes. Strictly isolated from public directory records.
 */
export function createEmptyCitizenDraft() {
  return {
    version: 1,
    portalName: '',
    jurisdictionLevel: 'national',
    checkedEvidenceIds: [],
    completedStepIds: [],
    personalNotes: [],
    savedAt: null,
  };
}

export function loadCitizenDraft(customStorage) {
  const storage = getStorage(customStorage);
  if (!storage) return { draft: createEmptyCitizenDraft(), hasSavedDraft: false, recoveredFromCorrupt: false };
  try {
    const raw = storage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return { draft: createEmptyCitizenDraft(), hasSavedDraft: false, recoveredFromCorrupt: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { draft: createEmptyCitizenDraft(), hasSavedDraft: false, recoveredFromCorrupt: true };
    }
    return {
      draft: {
        ...createEmptyCitizenDraft(),
        portalName: redactSensitiveText(parsed.portalName || '', { max: 140, multiline: false }).text,
        jurisdictionLevel: VALID_JURISDICTION_IDS.has(parsed.jurisdictionLevel) ? parsed.jurisdictionLevel : 'national',
        checkedEvidenceIds: Array.isArray(parsed.checkedEvidenceIds) ? parsed.checkedEvidenceIds : [],
        completedStepIds: Array.isArray(parsed.completedStepIds) ? parsed.completedStepIds : [],
        personalNotes: Array.isArray(parsed.personalNotes)
          ? parsed.personalNotes.map((note) => ({
              ...note,
              text: redactSensitiveText(note?.text || '', { max: 400 }).text,
              provenance: 'user_entered',
              isOfficialStatus: false,
            }))
          : [],
        savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
      },
      hasSavedDraft: true,
      recoveredFromCorrupt: false,
    };
  } catch {
    return { draft: createEmptyCitizenDraft(), hasSavedDraft: false, recoveredFromCorrupt: true };
  }
}

export function saveCitizenDraft(draft, customStorage) {
  const storage = getStorage(customStorage);
  const redactedPortal = redactSensitiveText(draft?.portalName || '', { max: 140, multiline: false });
  const sanitized = {
    version: 1,
    portalName: redactedPortal.text,
    jurisdictionLevel: VALID_JURISDICTION_IDS.has(draft?.jurisdictionLevel) ? draft.jurisdictionLevel : 'national',
    checkedEvidenceIds: Array.isArray(draft?.checkedEvidenceIds) ? draft.checkedEvidenceIds : [],
    completedStepIds: Array.isArray(draft?.completedStepIds) ? draft.completedStepIds : [],
    personalNotes: Array.isArray(draft?.personalNotes)
      ? draft.personalNotes.map((note) => ({
          id: note.id || makeId('note'),
          timestamp: note.timestamp || new Date().toISOString(),
          text: redactSensitiveText(note.text || '', { max: 400 }).text,
          provenance: 'user_entered',
          isOfficialStatus: false,
        }))
      : [],
    savedAt: new Date().toISOString(),
  };

  if (storage) {
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(sanitized));
  }
  return { draft: sanitized, redactionCount: redactedPortal.redactionCount };
}

export function clearCitizenDraft(customStorage) {
  const storage = getStorage(customStorage);
  if (storage) storage.removeItem(DRAFT_STORAGE_KEY);
  return createEmptyCitizenDraft();
}

/**
 * Adds a citizen-entered chronology entry, explicitly stamped as user-entered
 * and NEVER official case status. Auto-redacts sensitive patterns.
 */
export function createUserNoteEntry(text, timestamp = new Date().toISOString()) {
  const redacted = redactSensitiveText(text, { max: 400 });
  if (!redacted.text) {
    throw new Error('Please write a short non-sensitive observation before adding it.');
  }
  return {
    entry: {
      id: makeId('note'),
      timestamp,
      text: redacted.text,
      provenance: 'user_entered',
      isOfficialStatus: false,
      label: 'User-entered note — NOT official case status',
    },
    redactionCount: redacted.redactionCount,
    redactions: redacted.redactions,
  };
}

/**
 * Builds a plain-text printable summary clearly separating Official Reference
 * Notices from User-Entered Preparation Notes, with sensitive patterns redacted.
 */
export function buildPrintableSummary({ draft, selectedRecords = [], evidenceItems = [] }) {
  const lines = [
    'CIVIC HELP SETU — PORTAL OUTAGE & ALTERNATE CHANNEL SUMMARY',
    '===========================================================',
    'Independent civic-information platform. NOT a government authority.',
    'This printout is for personal preparation only. It does NOT confirm live',
    'portal status, deadlines, eligibility, fees, or official case status.',
    `Generated: ${formatNoticeTime(new Date().toISOString())} (${NOTICE_TIME_ZONE})`,
    '',
    'SECTION 1: PERSONAL PREPARATION DETAILS (USER-ENTERED)',
    '------------------------------------------------------',
    `Portal being checked: ${redactSensitiveText(draft?.portalName || '(Not entered)', { multiline: false }).text}`,
    `Selected jurisdiction level: ${draft?.jurisdictionLevel || 'national'}`,
    '',
    'Checklist progress:',
  ];

  const checkedSet = new Set(draft?.checkedEvidenceIds || []);
  for (const item of evidenceItems) {
    const marker = checkedSet.has(item.id) ? '[x]' : '[ ]';
    const reqLabel = item.required ? 'Required' : 'Optional';
    lines.push(`  ${marker} (${reqLabel}) ${item.label}`);
  }

  lines.push('', 'User-entered chronology notes (NOT official case status):');
  if (!draft?.personalNotes || draft.personalNotes.length === 0) {
    lines.push('  (No personal notes recorded.)');
  } else {
    for (const note of draft.personalNotes) {
      const ts = formatNoticeTime(note.timestamp) || note.timestamp;
      lines.push(`  - [${ts}] ${redactSensitiveText(note.text, { multiline: false }).text} [USER-ENTERED]`);
    }
  }

  lines.push('', 'SECTION 2: REFERENCED PUBLIC NOTICES (VERIFY DIRECTLY AT SOURCE)');
  lines.push('----------------------------------------------------------------');
  if (selectedRecords.length === 0) {
    lines.push('  (No notices selected.)');
  } else {
    for (const item of selectedRecords) {
      const rec = item.record || item;
      const status = item.meta?.effectiveStatus || rec.verificationStatus;
      lines.push(`  * ${rec.serviceName} — ${rec.title}`);
      lines.push(`    Authority: ${rec.issuingAuthority}`);
      lines.push(`    Jurisdiction: ${rec.jurisdictionLevel.toUpperCase()} — ${rec.jurisdictionLabel}`);
      lines.push(`    Status: ${status.toUpperCase()}${rec.isReferenceSample ? ' (Illustrative Reference Sample)' : ''}`);
      lines.push(`    Source URL: ${rec.sourceUrl || 'Missing / Unavailable'}`);
      lines.push(`    Last verified: ${rec.lastVerifiedAt ? formatNoticeTime(rec.lastVerifiedAt) : 'Not recorded'}`);
      if (rec.alternateChannels && rec.alternateChannels.length > 0) {
        lines.push('    Authorized alternate channels:');
        for (const ch of rec.alternateChannels) {
          lines.push(`      - ${ch.label}${ch.url ? ` (${ch.url})` : ''}`);
        }
      }
      lines.push('');
    }
  }

  lines.push(OUTAGE_SERVICE_DISCLAIMER);
  return lines.join('\n');
}
