/**
 * @file engine.js
 * @description Pure domain engine for jurisdiction-aware routing, source/expiry
 * verification, conflict/missing transparency, citizen prep/follow-up summaries,
 * and permission-gated administrator maintenance (#7308).
 *
 * Reuses repository services:
 * - `src/services/accessControl.js`: can, requirePermission, actorLabel
 * - `src/services/civicServiceOutageDirectoryService.js`: INCIDENT_STATUS, INCIDENT_TIER, OUTAGE_SERVICE_DISCLAIMER, isValidOfficialUrl
 * - `src/services/serviceAvailabilityNoticeService.js`: NOTICE_TIME_ZONE_LABEL
 */

import { actorLabel, can, requirePermission } from '../../services/accessControl.js';
import {
  INCIDENT_STATUS,
  INCIDENT_TIER,
  OUTAGE_SERVICE_DISCLAIMER,
  isValidOfficialUrl,
} from '../../services/civicServiceOutageDirectoryService.js';
import { NOTICE_TIME_ZONE_LABEL } from '../../services/serviceAvailabilityNoticeService.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';
import {
  CHANNEL_TYPES,
  CHANNEL_TYPE_LABELS,
  DEFAULT_REFERENCE_DATE,
  EXPIRING_SOON_DAYS,
  JURISDICTION_LABELS,
  validateCorrectionReport,
  validateDirectoryRecord,
  validateFollowUpInput,
  validateRoutingInput,
} from './schema.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactText,
  safeOfficialUrl,
  sanitizeForAuditLog,
} from './privacy.js';
import { DOCUMENT_CHECKLIST_ITEMS, STATE_PROFILES } from './catalog.js';

export const ADMIN_PERMISSION = 'availabilityNotices.manage';

export {
  INCIDENT_STATUS,
  INCIDENT_TIER,
  NOTICE_TIME_ZONE_LABEL,
  OUTAGE_SERVICE_DISCLAIMER,
  isValidOfficialUrl,
};

const normalizePortalKey = (record = {}) =>
  String(record.portalKey || record.serviceName || record.title || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const tokenize = (text = '') =>
  new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 3)
  );

const jaccard = (a, b) => {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (!setA.size && !setB.size) return 0;
  let shared = 0;
  for (const tok of setA) {
    if (setB.has(tok)) shared += 1;
  }
  const union = setA.size + setB.size - shared;
  return union === 0 ? 0 : shared / union;
};

const makeId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/**
 * Checks if the actor holds permission to maintain directory records.
 */
export function canManageDirectory(actor) {
  return can(ADMIN_PERMISSION, actor);
}

/**
 * Evaluates a record's effective verification and expiry state relative to `referenceDate`.
 * Automatically surfaces: superseded, conflicting, missing, incomplete, unavailable,
 * expired, stale, expiring_soon, unverified, or verified.
 */
export function evaluateRecordStatus(record, allRecords = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const flags = [];
  const validation = validateDirectoryRecord(record);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  const verifiedMs = record?.lastVerifiedDate ? Date.parse(`${record.lastVerifiedDate}T00:00:00Z`) : NaN;
  const expiryMs = record?.expiryDate ? Date.parse(`${record.expiryDate}T00:00:00Z`) : NaN;
  const ttlDays = Number.isFinite(Number(record?.ttlDays)) && Number(record.ttlDays) > 0 ? Number(record.ttlDays) : 90;

  const isSuperseded = Boolean(record?.supersededById) || record?.dataStatus === 'superseded';
  if (isSuperseded) flags.push('superseded');

  if (record?.sourceReachable === false || record?.dataStatus === 'unavailable') {
    flags.push('unavailable');
  }

  const missingCoreDates = !record?.lastVerifiedDate || !record?.expiryDate || !record?.sourceUrl;
  if (record?.dataStatus === 'missing' || missingCoreDates) {
    flags.push('missing');
  } else if (validation.isIncomplete || record?.dataStatus === 'incomplete') {
    flags.push('incomplete');
  }

  let daysUntilExpiry = null;
  if (!Number.isNaN(expiryMs) && !Number.isNaN(refMs)) {
    daysUntilExpiry = Math.round((expiryMs - refMs) / 86400000);
    if (!isSuperseded && daysUntilExpiry < 0) {
      flags.push('expired');
    } else if (!isSuperseded && daysUntilExpiry <= EXPIRING_SOON_DAYS) {
      flags.push('expiring_soon');
    }
  }

  let daysSinceVerified = null;
  if (!Number.isNaN(verifiedMs) && !Number.isNaN(refMs)) {
    daysSinceVerified = Math.max(0, Math.round((refMs - verifiedMs) / 86400000));
    if (!isSuperseded && daysSinceVerified > ttlDays) {
      flags.push('stale');
    }
  }

  if (!isSuperseded) {
    const myKey = normalizePortalKey(record);
    const myJurisdiction = String(record?.jurisdictionLabel || '').trim().toLowerCase();
    const peers = allRecords.filter(
      (other) =>
        other &&
        other.id !== record.id &&
        !other.supersededById &&
        other.dataStatus !== 'superseded' &&
        normalizePortalKey(other) === myKey &&
        other.jurisdictionLevel === record.jurisdictionLevel &&
        String(other.jurisdictionLabel || '').trim().toLowerCase() === myJurisdiction
    );
    const hasConflict = peers.some((other) => {
      if (record.operationalNote && other.operationalNote && record.operationalNote !== other.operationalNote) {
        return true;
      }
      return false;
    });
    if (hasConflict || record?.dataStatus === 'conflicting') {
      flags.push('conflicting');
    }
  }

  const officialSourceOk = Boolean(record?.sourceUrl && isValidOfficialUrl(safeHttpUrl(record.sourceUrl)));
  if (!officialSourceOk && !flags.includes('missing') && !isSuperseded) {
    flags.push('unverified');
  }

  let effectiveStatus = 'unverified';
  if (flags.includes('superseded')) effectiveStatus = 'superseded';
  else if (flags.includes('conflicting')) effectiveStatus = 'conflicting';
  else if (flags.includes('missing')) effectiveStatus = 'missing';
  else if (flags.includes('incomplete')) effectiveStatus = 'incomplete';
  else if (flags.includes('unavailable')) effectiveStatus = 'unavailable';
  else if (flags.includes('expired')) effectiveStatus = 'expired';
  else if (flags.includes('stale')) effectiveStatus = 'stale';
  else if (flags.includes('unverified')) effectiveStatus = 'unverified';
  else if (flags.includes('expiring_soon') && record?.dataStatus === 'verified' && validation.isValid) {
    effectiveStatus = 'expiring_soon';
  } else if (record?.dataStatus === 'verified' && validation.isValid) {
    effectiveStatus = 'verified';
  }

  const needsReview = flags.some((f) =>
    ['expired', 'stale', 'conflicting', 'missing', 'incomplete', 'unavailable', 'unverified', 'expiring_soon'].includes(f)
  );
  const isTrustworthyActive = effectiveStatus === 'verified' || effectiveStatus === 'expiring_soon';

  return {
    effectiveStatus,
    flags: [...new Set(flags)],
    needsReview,
    isTrustworthyActive,
    daysUntilExpiry,
    daysSinceVerified,
    ttlDays,
    validation,
    incidentTier: isTrustworthyActive ? INCIDENT_TIER.VERIFIED_OFFICIAL : INCIDENT_TIER.COMMUNITY_REPORTED,
    incidentStatus:
      effectiveStatus === 'expired' || effectiveStatus === 'stale'
        ? INCIDENT_STATUS.STALE_EXPIRED
        : effectiveStatus === 'superseded'
          ? INCIDENT_STATUS.ARCHIVED
          : INCIDENT_STATUS.ACTIVE,
  };
}

/**
 * Jurisdiction-aware routing engine for citizens facing an inaccessible government portal.
 * Returns ranked official alternatives plus transparent cautions for expired/conflicting/
 * missing/unavailable matches and explicit state-level context.
 */
export function routeOfflineAlternatives(input, records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateRoutingInput({ ...input, referenceDate });
  if (!validation.isValid) {
    return { ok: false, errors: validation.errors, matches: [], caveats: [], stateProfile: null, summaryText: '' };
  }

  const stateCode = input.stateCode || 'ALL';
  const stateProfile = STATE_PROFILES.find((s) => s.code === stateCode) || STATE_PROFILES[STATE_PROFILES.length - 1];
  const needsAssisted =
    Boolean(input.needsAssistedAccess) ||
    input.outageScenario === 'no_internet_device' ||
    input.outageScenario === 'accessibility_assistance';

  const evaluated = records
    .map((record) => ({ record, meta: evaluateRecordStatus(record, records, referenceDate) }))
    .filter(({ meta }) => meta.effectiveStatus !== 'superseded');

  const ranked = evaluated
    .map(({ record, meta }) => {
      let score = 0;
      const reasons = [];

      // Exact category match vs general fallback
      if (record.serviceCategory === input.serviceCategory) {
        score += 40;
        reasons.push('Matches your selected service category.');
      } else if (record.serviceCategory === 'general_civic') {
        score += 12;
        reasons.push('General official fallback directory or assisted centre network.');
      } else {
        return null;
      }

      // Jurisdiction boundary check — never wrongly route another state's service
      if (record.stateCode && record.stateCode !== 'ALL') {
        if (stateCode !== 'ALL' && stateCode !== 'OTHER' && record.stateCode !== stateCode) {
          return null;
        }
        if (stateCode === 'ALL' || stateCode === 'OTHER') {
          return null;
        }
        score += 30;
        reasons.push(`Local pathway for ${record.jurisdictionLabel}.`);
      } else if (input.jurisdictionLevel === 'central' && record.jurisdictionLevel === 'central') {
        score += 20;
        reasons.push('Matches central/national jurisdiction.');
      } else if (input.jurisdictionLevel === 'agency' && record.jurisdictionLevel === 'agency') {
        score += 25;
        reasons.push('Matches statutory agency jurisdiction boundary.');
      } else if (input.jurisdictionLevel === record.jurisdictionLevel) {
        score += 18;
        reasons.push(`Matches ${JURISDICTION_LABELS[record.jurisdictionLevel]} jurisdiction.`);
      }

      // Scenario support
      if (Array.isArray(record.supportedScenarios) && record.supportedScenarios.includes(input.outageScenario)) {
        score += 15;
        reasons.push('Supports your reported access issue or outage scenario.');
      }

      // Assisted / offline preference
      if (needsAssisted && (record.channelType === 'assisted_service_centre' || record.channelType === 'offline_counter')) {
        score += 12;
        reasons.push('Offers in-person or assisted access.');
      }

      // Deadline urgency favours physical/postal/receipt-generating routes
      if (input.hasUpcomingDeadline && ['offline_counter', 'assisted_service_centre', 'postal_written'].includes(record.channelType)) {
        score += 8;
        reasons.push('Can provide dated submission proof — confirm deadline rules directly.');
      }

      // Freshness / trust ranking
      if (meta.effectiveStatus === 'verified') {
        score += 20;
      } else if (meta.effectiveStatus === 'expiring_soon') {
        score += 12;
        reasons.push(`Approaching expiry date (${record.expiryDate}) — re-check official portal.`);
      } else {
        score -= 10;
        reasons.push(`Flagged "${meta.effectiveStatus}" — do NOT treat as current without checking the official source.`);
      }

      return { record, meta, score, reasons };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.record.serviceName.localeCompare(b.record.serviceName));

  const caveats = [];
  if (input.jurisdictionLevel === 'unsure') {
    caveats.push(
      'Jurisdiction marked "Not sure": verify whether your service is handled by a Central Ministry, State Department, District Office, Municipal Body, or Statutory Agency before visiting a counter.'
    );
  }
  if (input.hasUpcomingDeadline) {
    caveats.push(
      'Upcoming deadline noted: portal downtime does NOT automatically extend legal deadlines unless the issuing authority publishes an official extension notice. Keep dated proof of every attempt.'
    );
  }
  if (ranked.some(({ meta }) => !meta.isTrustworthyActive)) {
    caveats.push(
      'One or more matching entries are expired, conflicting, missing metadata, or source-unavailable. Verify directly on the official .gov.in / .nic.in portal before travelling or paying fees.'
    );
  }
  if (stateCode === 'OTHER') {
    caveats.push(
      'No state-specific catalog entry is seeded for your selected State/UT yet. Showing verified national portals and CSC networks; verify your State e-District portal via services.india.gov.in.'
    );
  }
  if (input.outageScenario === 'payment_upload_failure') {
    caveats.push(
      'If a payment was already debited during a failure, do NOT pay again immediately. Check official payment reconciliation guidance and retain your bank transaction date.'
    );
  }

  const verifiedCount = ranked.filter(({ meta }) => meta.isTrustworthyActive).length;
  const flaggedCount = ranked.length - verifiedCount;
  const summaryText = `Found ${ranked.length} relevant pathway(s) (${verifiedCount} active verified/expiring soon, ${flaggedCount} flagged for verification) for ${stateProfile.label}. No live portal status is implied.`;

  return {
    ok: true,
    errors: [],
    matches: ranked,
    caveats,
    stateProfile,
    summaryText,
    referenceDate,
  };
}

/**
 * Filters directory records with explicit jurisdiction, channel, state, and status controls.
 */
export function filterDirectoryRecords(
  records = [],
  {
    query = '',
    jurisdictionLevel = 'all',
    channelType = 'all',
    stateCode = 'all',
    status = 'all',
    includeSuperseded = false,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const q = String(query || '').trim().toLowerCase();

  return records
    .map((record) => ({
      record,
      meta: evaluateRecordStatus(record, records, referenceDate),
    }))
    .filter(({ record, meta }) => {
      if (!includeSuperseded && meta.effectiveStatus === 'superseded' && status !== 'superseded') {
        return false;
      }
      if (jurisdictionLevel !== 'all' && record.jurisdictionLevel !== jurisdictionLevel) return false;
      if (channelType !== 'all' && record.channelType !== channelType) return false;
      if (stateCode !== 'all' && record.stateCode !== stateCode && !(stateCode === 'ALL' && record.stateCode === 'ALL')) {
        return false;
      }
      if (status !== 'all') {
        if (meta.effectiveStatus !== status && !meta.flags.includes(status)) return false;
      }
      if (q) {
        const hay = [
          record.serviceName,
          record.title,
          record.authorityName,
          record.jurisdictionLabel,
          record.jurisdictionLevel,
          record.channelType,
          CHANNEL_TYPE_LABELS[record.channelType] || '',
          record.plainExplanation,
          record.officialSourceName,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dateA = a.record.lastVerifiedDate || '0000-00-00';
      const dateB = b.record.lastVerifiedDate || '0000-00-00';
      return dateB.localeCompare(dateA);
    });
}

/**
 * Computes summary counts for the citizen/admin overview bar.
 */
export function computeDirectoryMetrics(records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: 0,
    active: 0,
    verified: 0,
    expiringSoon: 0,
    expired: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    missingOrIncomplete: 0,
    superseded: 0,
  };

  for (const record of records) {
    counts.total += 1;
    const { effectiveStatus } = evaluateRecordStatus(record, records, referenceDate);
    if (effectiveStatus === 'superseded') {
      counts.superseded += 1;
      continue;
    }
    counts.active += 1;
    if (effectiveStatus === 'verified') counts.verified += 1;
    else if (effectiveStatus === 'expiring_soon') counts.expiringSoon += 1;
    else if (effectiveStatus === 'expired') counts.expired += 1;
    else if (effectiveStatus === 'stale') counts.stale += 1;
    else if (effectiveStatus === 'conflicting') counts.conflicting += 1;
    else if (effectiveStatus === 'unavailable') counts.unavailable += 1;
    else if (effectiveStatus === 'missing' || effectiveStatus === 'incomplete') counts.missingOrIncomplete += 1;
  }

  counts.needsAttention =
    counts.expiringSoon +
    counts.expired +
    counts.stale +
    counts.conflicting +
    counts.unavailable +
    counts.missingOrIncomplete;

  return counts;
}

/**
 * Detects potential duplicates within the SAME jurisdiction boundary.
 */
export function detectDuplicateRecords(candidate, existingRecords = []) {
  if (!candidate || typeof candidate !== 'object') return [];
  const candKey = normalizePortalKey(candidate);
  const candJuris = String(candidate.jurisdictionLabel || '').trim().toLowerCase();
  const candUrl = safeOfficialUrl(candidate.sourceUrl || '');

  return existingRecords
    .filter((rec) => rec && rec.id !== candidate.id && rec.dataStatus !== 'superseded' && !rec.supersededById)
    .map((rec) => {
      const sameJurisdiction =
        rec.jurisdictionLevel === candidate.jurisdictionLevel &&
        String(rec.jurisdictionLabel || '').trim().toLowerCase() === candJuris;
      if (!sameJurisdiction) return null;

      const samePortal = Boolean(candKey && normalizePortalKey(rec) === candKey);
      const sameChannel = rec.channelType === candidate.channelType;
      const sameUrl = Boolean(candUrl && safeOfficialUrl(rec.sourceUrl || '') === candUrl);
      const similarity = jaccard(candidate.title || '', rec.title || '');

      let reason = '';
      if (samePortal && sameChannel && !candidate.operationalNote) {
        reason = 'Active record already exists for this portal, channel type, and jurisdiction.';
      } else if (sameUrl && sameChannel && similarity >= 0.55) {
        reason = 'Same official source URL, channel type, and jurisdiction with highly similar title.';
      } else if (samePortal && similarity >= 0.7) {
        reason = 'Highly similar title already exists in the same jurisdiction.';
      }

      return reason
        ? { existingId: rec.id, existingTitle: rec.title, reason, similarity: Number(similarity.toFixed(2)) }
        : null;
    })
    .filter(Boolean);
}

function normalizeRecordInput(input, existingId, referenceDate) {
  const safeSrc = safeHttpUrl(input.sourceUrl || '');
  const safePortal = safeHttpUrl(input.officialPortalUrl || '') || safeSrc;
  const makeDetail = (detail, fallbackText) => {
    if (detail && typeof detail === 'object') {
      return {
        text: redactText(detail.text || fallbackText, { max: 400, multiline: false }).text,
        sourceUrl: safeHttpUrl(detail.sourceUrl || safeSrc),
        jurisdictionLabel: redactText(detail.jurisdictionLabel || input.jurisdictionLabel || '', { max: 140, multiline: false }).text,
        lastVerifiedDate: sanitizePlainText(detail.lastVerifiedDate || input.lastVerifiedDate || '', { max: 20, multiline: false }),
        expiryDate: sanitizePlainText(detail.expiryDate || input.expiryDate || '', { max: 20, multiline: false }),
        verified: Boolean(detail.verified ?? (input.dataStatus === 'verified' && isValidOfficialUrl(safeHttpUrl(detail.sourceUrl || safeSrc)))),
      };
    }
    return {
      text: redactText(fallbackText, { max: 400, multiline: false }).text,
      sourceUrl: safeSrc,
      jurisdictionLabel: redactText(input.jurisdictionLabel || '', { max: 140, multiline: false }).text,
      lastVerifiedDate: sanitizePlainText(input.lastVerifiedDate || '', { max: 20, multiline: false }),
      expiryDate: sanitizePlainText(input.expiryDate || '', { max: 20, multiline: false }),
      verified: Boolean(input.dataStatus === 'verified' && isValidOfficialUrl(safeSrc)),
    };
  };

  return {
    id: existingId || input.id || makeId('alt'),
    portalKey: normalizePortalKey(input),
    serviceCategory: input.serviceCategory,
    serviceName: redactText(input.serviceName || '', { max: 140, multiline: false }).text,
    title: redactText(input.title || '', { max: 180, multiline: false }).text,
    channelType: CHANNEL_TYPES.includes(input.channelType) ? input.channelType : 'offline_counter',
    jurisdictionLevel: input.jurisdictionLevel,
    jurisdictionLabel: redactText(input.jurisdictionLabel || '', { max: 140, multiline: false }).text,
    stateCode: sanitizePlainText(input.stateCode || 'ALL', { max: 10, multiline: false }),
    authorityName: redactText(input.authorityName || '', { max: 160, multiline: false }).text,
    officialPortalUrl: safePortal,
    officialSourceName: redactText(input.officialSourceName || input.authorityName || '', { max: 140, multiline: false }).text,
    sourceUrl: safeSrc,
    helplinePhone: input.helplinePhone && safeTelHref(input.helplinePhone) ? sanitizePlainText(input.helplinePhone, { max: 24, multiline: false }) : '',
    supportedScenarios: Array.isArray(input.supportedScenarios) && input.supportedScenarios.length > 0
      ? input.supportedScenarios
      : ['full_portal_down', 'no_internet_device'],
    operationalNote: redactText(input.operationalNote || '', { max: 200, multiline: false }).text,
    eligibilityRule: makeDetail(input.eligibilityRule, 'Eligibility depends on the concerned department — confirm at official source.'),
    feeDetail: makeDetail(input.feeDetail, 'Not verified locally — confirm official fee schedule before paying.'),
    deadlineDetail: makeDetail(input.deadlineDetail, 'Verify deadline rules directly with the issuing authority.'),
    authorityDetail: makeDetail(input.authorityDetail, input.authorityName || 'Verify processing authority at official source.'),
    plainExplanation: redactText(input.plainExplanation || '', { max: 600 }).text,
    submissionProcedure: Array.isArray(input.submissionProcedure)
      ? input.submissionProcedure.map((s) => redactText(s, { max: 260, multiline: false }).text).filter(Boolean)
      : [],
    followUpSteps: Array.isArray(input.followUpSteps)
      ? input.followUpSteps.map((s) => redactText(s, { max: 260, multiline: false }).text).filter(Boolean)
      : [],
    lastVerifiedDate: sanitizePlainText(input.lastVerifiedDate || '', { max: 20, multiline: false }),
    expiryDate: sanitizePlainText(input.expiryDate || '', { max: 20, multiline: false }),
    ttlDays: Number.isFinite(Number(input.ttlDays)) && Number(input.ttlDays) > 0 ? Number(input.ttlDays) : 90,
    dataKind: input.dataKind || 'admin_maintained',
    dataStatus: input.dataStatus || 'unverified',
    sourceReachable: input.sourceReachable !== false,
    version: Number.isInteger(input.version) && input.version > 0 ? input.version : 1,
    supersededById: input.supersededById || null,
    amendmentReason: redactText(input.amendmentReason || `Maintained on ${referenceDate}`, { max: 300, multiline: false }).text,
    versionHistory: Array.isArray(input.versionHistory) ? input.versionHistory : [],
    terminologyNotes: Array.isArray(input.terminologyNotes)
      ? input.terminologyNotes.map((t) => redactText(t, { max: 160, multiline: false }).text).filter(Boolean)
      : [],
  };
}

/**
 * Publishes a new directory entry. Enforces admin permission, sensitive-data check,
 * official URL + verification/expiry date validation, and duplicate checking.
 */
export function publishDirectoryEntry(
  input,
  { actor, records = [], auditLog = [], allowDuplicate = false, referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  requirePermission(ADMIN_PERMISSION, actor);

  const sensitivity = detectSensitiveData(input);
  if (sensitivity.hasViolation) {
    throw new Error(`Sensitive data rejected: ${sensitivity.findings.join(' ')}`);
  }

  const validation = validateDirectoryRecord(input);
  if (!validation.isValid) {
    throw new Error(`Validation failed: ${validation.errors.join(' ')}`);
  }

  const duplicates = detectDuplicateRecords(input, records);
  if (duplicates.length > 0 && !allowDuplicate) {
    const err = new Error(`Potential duplicate found (${duplicates[0].existingId}): ${duplicates[0].reason}`);
    err.code = 'DUPLICATE_RECORD';
    err.duplicates = duplicates;
    throw err;
  }

  const status =
    validation.isIncomplete && input.dataStatus === 'verified'
      ? 'missing'
      : input.dataStatus || (validation.isIncomplete ? 'missing' : 'unverified');

  const record = normalizeRecordInput({ ...input, dataStatus: status }, undefined, referenceDate);
  const auditEntry = {
    auditId: makeId('aud'),
    timestamp: new Date().toISOString(),
    referenceDate,
    actor: sanitizeForAuditLog(actor?.username || actor?.email || actorLabel('Admin')),
    role: actor?.role || 'admin',
    action: 'publish_entry',
    recordId: record.id,
    jurisdictionLevel: record.jurisdictionLevel,
    dataStatus: record.dataStatus,
    note: sanitizeForAuditLog(record.amendmentReason),
  };

  return {
    record,
    auditEntry,
    warnings: validation.warnings,
    records: [record, ...records],
    auditLog: [auditEntry, ...auditLog],
  };
}

/**
 * Amends an existing directory entry while preserving full version lineage.
 * Marks the previous version `superseded` instead of overwriting history.
 */
export function amendDirectoryEntry(
  targetId,
  updates,
  { actor, records = [], auditLog = [], amendmentReason = '', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  requirePermission(ADMIN_PERMISSION, actor);

  const existing = records.find((r) => r.id === targetId);
  if (!existing) throw new Error(`Entry "${targetId}" was not found.`);

  const reason = redactText(amendmentReason || updates?.amendmentReason || '', { max: 300, multiline: false }).text;
  if (!reason) throw new Error('An amendment reason is required to preserve version history.');

  const sensitivity = detectSensitiveData(updates);
  if (sensitivity.hasViolation) {
    throw new Error(`Sensitive data rejected: ${sensitivity.findings.join(' ')}`);
  }

  const candidate = {
    ...existing,
    ...updates,
    id: makeId('alt'),
    version: (existing.version || 1) + 1,
    supersededById: null,
    amendmentReason: reason,
    versionHistory: [
      {
        version: existing.version || 1,
        recordedAt: existing.lastVerifiedDate || referenceDate,
        summary: existing.title,
        sourceUrl: existing.sourceUrl,
        changedBy: sanitizeForAuditLog(actor?.username || actorLabel('Admin')),
        recordId: existing.id,
      },
      ...(existing.versionHistory || []),
    ],
  };

  const validation = validateDirectoryRecord(candidate);
  if (!validation.isValid) {
    throw new Error(`Amendment validation failed: ${validation.errors.join(' ')}`);
  }

  const nextRecord = normalizeRecordInput(candidate, candidate.id, referenceDate);
  const supersededPrev = {
    ...existing,
    dataStatus: 'superseded',
    supersededById: nextRecord.id,
  };

  const auditEntry = {
    auditId: makeId('aud'),
    timestamp: new Date().toISOString(),
    referenceDate,
    actor: sanitizeForAuditLog(actor?.username || actor?.email || actorLabel('Admin')),
    role: actor?.role || 'admin',
    action: 'amend_entry',
    recordId: nextRecord.id,
    previousRecordId: existing.id,
    jurisdictionLevel: nextRecord.jurisdictionLevel,
    dataStatus: nextRecord.dataStatus,
    note: reason,
  };

  return {
    record: nextRecord,
    superseded: supersededPrev,
    auditEntry,
    records: [nextRecord, ...records.map((r) => (r.id === targetId ? supersededPrev : r))],
    auditLog: [auditEntry, ...auditLog],
  };
}

/**
 * Returns a redacted copy of the admin audit log.
 */
export function getSanitizedAuditLog(auditLog = [], actor) {
  requirePermission(ADMIN_PERMISSION, actor);
  return auditLog.map((entry) => sanitizeForAuditLog(entry));
}

/**
 * Creates a citizen local note stamped as non-official, with automatic PII redaction.
 */
export function createLocalNote(text, actionDate = DEFAULT_REFERENCE_DATE) {
  const redacted = redactText(text, { max: 400 });
  if (!redacted.text) {
    throw new Error('Enter a brief non-sensitive note before saving.');
  }
  return {
    note: {
      id: makeId('note'),
      actionDate,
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
 * Creates a validated, PII-redacted local follow-up record.
 */
export function createFollowUpRecord(input) {
  const validation = validateFollowUpInput(input);
  if (!validation.isValid) {
    throw new Error(validation.errors.join(' '));
  }
  const summary = redactText(input.summary || '', { max: 400 });
  return {
    entry: {
      id: makeId('fup'),
      serviceLabel: redactText(input.serviceLabel, { max: 140, multiline: false }).text,
      channelUsed: sanitizePlainText(input.channelUsed || 'offline_counter', { max: 60, multiline: false }),
      stage: input.stage,
      actionDate: input.actionDate,
      nextReviewDate: input.nextReviewDate || '',
      summary: summary.text,
      hasAcknowledgementSlip: Boolean(input.hasAcknowledgementSlip),
      isOfficialStatus: false,
    },
    redactionCount: summary.redactionCount,
  };
}

/**
 * Builds a sanitized gap/correction report draft formatted for GitHub/maintainer review.
 */
export function buildCorrectionDraft(input, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateCorrectionReport(input);
  if (!validation.isValid) {
    return { ok: false, errors: validation.errors, markdown: '' };
  }
  const desc = redactText(input.description, { max: 600 });
  const target = redactText(input.recordId || 'General directory / new entry', { max: 120, multiline: false });
  const officialUrl = input.suggestedSourceUrl ? safeOfficialUrl(input.suggestedSourceUrl) : 'Not provided';

  const markdown = [
    `### Directory Source / Expiry Update Suggestion (#7308)`,
    `- **Issue type:** ${input.issueType}`,
    `- **Record / Service:** ${target.text}`,
    `- **Suggested official source:** ${officialUrl}`,
    `- **Date prepared:** ${referenceDate}`,
    `- **Description (redacted):** ${desc.text}`,
    `- **Note:** Submitted via Civic Help Setu local draft builder. Do not include personal data.`,
  ].join('\n');

  return {
    ok: true,
    errors: [],
    markdown,
    redactionCount: desc.redactionCount + target.redactionCount,
  };
}

/**
 * Builds a plain-text printable preparation summary separating official reference
 * records from user-entered notes.
 */
export function buildPrintablePrepSummary({
  routingResult = null,
  checkedDocIds = [],
  notes = [],
  followUps = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const lines = [
    'CIVIC HELP SETU — PORTAL OUTAGE & OFFLINE ALTERNATIVES SUMMARY',
    '==============================================================',
    MODULE_FOOTER_LINE,
    `Prepared on: ${referenceDate} (${NOTICE_TIME_ZONE_LABEL})`,
    'This summary does NOT imply live portal status or official filing.',
    '',
  ];

  if (routingResult && routingResult.matches?.length > 0) {
    lines.push('1. MATCHED OFFICIAL ALTERNATIVES');
    lines.push('--------------------------------');
    routingResult.matches.slice(0, 6).forEach(({ record, meta }, idx) => {
      lines.push(`${idx + 1}. ${record.serviceName} — ${record.title}`);
      lines.push(`   Channel: ${CHANNEL_TYPE_LABELS[record.channelType] || record.channelType}`);
      lines.push(`   Jurisdiction: ${record.jurisdictionLabel}`);
      lines.push(`   Status: ${meta.effectiveStatus.toUpperCase()} | Verified: ${record.lastVerifiedDate || 'MISSING'} | Expires: ${record.expiryDate || 'MISSING'}`);
      lines.push(`   Source: ${record.sourceUrl || 'MISSING'}`);
      lines.push(`   Fee: ${record.feeDetail?.text || 'Not verified'}`);
      lines.push(`   Deadline: ${record.deadlineDetail?.text || 'Not verified'}`);
    });
    lines.push('');
  }

  lines.push('2. DOCUMENT & EVIDENCE CHECKLIST');
  lines.push('--------------------------------');
  DOCUMENT_CHECKLIST_ITEMS.forEach((item) => {
    const done = checkedDocIds.includes(item.id) ? '[x]' : '[ ]';
    lines.push(`${done} ${item.label}${item.required ? ' (Required)' : ' (Optional)'}`);
  });
  lines.push('');

  if (notes.length > 0) {
    lines.push('3. USER-ENTERED NOTES (NOT OFFICIAL CASE STATUS)');
    lines.push('------------------------------------------------');
    notes.forEach((n) => {
      lines.push(`- [${n.actionDate}] ${redactText(n.text, { max: 400 }).text}`);
    });
    lines.push('');
  }

  if (followUps.length > 0) {
    lines.push('4. LOCAL FOLLOW-UP LOG (PERSONAL TRACKING ONLY)');
    lines.push('-----------------------------------------------');
    followUps.forEach((f) => {
      lines.push(`- [${f.actionDate}] ${f.serviceLabel} (${f.stage}) — ${redactText(f.summary || '', { max: 250 }).text}`);
    });
  }

  return lines.join('\n');
}

const MODULE_FOOTER_LINE = 'Independent informational platform. Not affiliated with any government authority.';

/**
 * Exports sanitized directory snapshot as JSON string.
 */
export function exportDirectoryJson(records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const payload = {
    schemaVersion: '1.0.0',
    issue: 7308,
    exportedOn: referenceDate,
    disclaimer: OUTAGE_SERVICE_DISCLAIMER,
    records: records.map((record) => ({
      id: record.id,
      serviceName: record.serviceName,
      title: record.title,
      channelType: record.channelType,
      jurisdictionLevel: record.jurisdictionLevel,
      jurisdictionLabel: record.jurisdictionLabel,
      stateCode: record.stateCode,
      authorityName: record.authorityName,
      sourceUrl: safeOfficialUrl(record.sourceUrl || ''),
      lastVerifiedDate: record.lastVerifiedDate,
      expiryDate: record.expiryDate,
      effectiveStatus: evaluateRecordStatus(record, records, referenceDate).effectiveStatus,
      dataKind: record.dataKind,
      version: record.version,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Exports sanitized directory snapshot as CSV with formula-injection protection.
 */
export function exportDirectoryCsv(records = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const headers = [
    'ID',
    'Service Name',
    'Title',
    'Channel Type',
    'Jurisdiction Level',
    'Jurisdiction Label',
    'Authority',
    'Official Source URL',
    'Last Verified Date',
    'Expiry Date',
    'Effective Status',
    'Data Kind',
  ];
  const rows = records.map((record) => {
    const meta = evaluateRecordStatus(record, records, referenceDate);
    return [
      record.id,
      record.serviceName,
      record.title,
      CHANNEL_TYPE_LABELS[record.channelType] || record.channelType,
      record.jurisdictionLevel,
      record.jurisdictionLabel,
      record.authorityName,
      safeOfficialUrl(record.sourceUrl || ''),
      record.lastVerifiedDate || 'MISSING',
      record.expiryDate || 'MISSING',
      meta.effectiveStatus,
      record.dataKind,
    ].map(escapeCsvCell).join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}
