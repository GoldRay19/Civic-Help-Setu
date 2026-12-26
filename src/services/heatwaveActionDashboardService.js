/**
 * Heatwave Relief, Cooling-Shelter and Worker Protection Action Dashboard Service (#3793)
 *
 * Implements:
 * - Jurisdiction-aware civic workflow for official heat alerts, cooling centres,
 *   water points, worker advisories, facility correction reports, and stale-data alerts.
 * - Explicit modeling of authority, geography, service category, official source URLs,
 *   and publication / effective / verification dates.
 * - Strict no-inference policy for eligibility, deadlines, amounts, and legal outcomes.
 * - Explicit surfacing of unknown, unavailable, incomplete, stale, and conflicting records.
 * - Privacy-by-default community observations & private case milestones + downloadable chronology.
 * - Human review queue for corrections, conflicts, duplicates, and outdated entries with audit history.
 * - Multilingual copy, plain-language steps, glossary, role checklists, and low-bandwidth compaction.
 */

import {
  HEATWAVE_MODULE_METADATA,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  RECORD_ORIGIN,
  DATA_TRUST_STATUS,
  JURISDICTIONS,
  OFFICIAL_HEATWAVE_RECORDS,
  PLAIN_LANGUAGE_STEPS,
  HEATWAVE_GLOSSARY,
  ROLE_CHECKLISTS,
  DASHBOARD_TRANSLATIONS,
  SUPPORTED_LANGUAGES,
  WORKER_ROLES,
} from '../data/heatwaveActionDashboardData.js';
import { inspectStringForPII } from './piiLeakageGuardService.js';
import {
  readHeatwaveActionState,
  writeHeatwaveActionState,
  setHeatwaveStorageConsent,
  resetHeatwaveActionStorageForTesting,
} from './heatwaveActionStorage.js';

export {
  HEATWAVE_MODULE_METADATA,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  RECORD_ORIGIN,
  DATA_TRUST_STATUS,
  SUPPORTED_LANGUAGES,
  WORKER_ROLES,
  setHeatwaveStorageConsent,
  resetHeatwaveActionStorageForTesting,
};

const CREDENTIAL_OR_PII_KEY_REGEX = /\b(aadhaar|pan|otp|password|passcode|pin|secret|token|jwt|apiKey|biometric|bankAccount|ifsc)\b/i;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/i;
const CREDENTIAL_TEXT_REGEX = /\b(?:otp\s*(?:is|:)?\s*\d{4,6}|password\s*(?:is|:)|bearer\s+[A-Za-z0-9._-]+|sk-[A-Za-z0-9]{12,})\b/i;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateMs(value) {
  if (!value || typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

function toIsoDate(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
}

/**
 * Recursively scans an input payload for prohibited credentials or PII.
 */
export function detectSensitiveOrCredentialInput(payload) {
  const violations = [];

  function walk(node, path = 'root') {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      const pii = inspectStringForPII(node);
      if (!pii.clean) {
        pii.violations.forEach((v) => violations.push({ path, type: v.type }));
      }
      if (EMAIL_REGEX.test(node)) {
        violations.push({ path, type: 'EMAIL_DETECTED' });
      }
      if (CREDENTIAL_TEXT_REGEX.test(node)) {
        violations.push({ path, type: 'CREDENTIAL_TEXT_DETECTED' });
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${path}[${idx}]`));
      return;
    }
    if (typeof node === 'object') {
      Object.entries(node).forEach(([key, val]) => {
        if (CREDENTIAL_OR_PII_KEY_REGEX.test(key) && val !== undefined && val !== null && String(val).trim() !== '') {
          violations.push({ path: `${path}.${key}`, type: 'PROHIBITED_SENSITIVE_FIELD' });
        }
        walk(val, `${path}.${key}`);
      });
    }
  }

  walk(payload);
  return {
    clean: violations.length === 0,
    violations,
  };
}

function hasValidHttpsUrl(url) {
  return typeof url === 'string' && /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(url.trim());
}

/**
 * Evaluates source completeness, effective dates, and staleness for an official record.
 */
export function evaluateRecordTrustStatus(record, asOfDate = new Date()) {
  if (!record || typeof record !== 'object') {
    return {
      trustStatus: DATA_TRUST_STATUS.UNAVAILABLE,
      reasons: ['Record payload is missing or unavailable.'],
      isComplete: false,
      isCurrent: false,
      isStale: false,
      isExpired: false,
      daysSinceVerification: null,
    };
  }

  const reasons = [];
  const period = record.effectivePeriod || {};
  const pubMs = parseIsoDateMs(period.publicationDate);
  const effFromMs = parseIsoDateMs(period.effectiveFrom);
  const effUntilMs = parseIsoDateMs(period.effectiveUntil);
  const verMs = parseIsoDateMs(period.verificationDate);
  const nowMs = parseIsoDateMs(toIsoDate(asOfDate));

  if (!record.authority?.name) reasons.push('Missing issuing authority name.');
  if (!record.geography?.state || !record.geography?.district) reasons.push('Missing jurisdiction geography.');
  if (!record.serviceCategory) reasons.push('Missing service category.');
  if (!hasValidHttpsUrl(record.officialSourceUrl)) reasons.push('Missing or invalid official source URL.');
  if (pubMs === null) reasons.push('Missing publicationDate.');
  if (effFromMs === null) reasons.push('Missing effectiveFrom date.');
  if (verMs === null) reasons.push('Missing verificationDate.');

  const isComplete = reasons.length === 0;
  const isExpired = effUntilMs !== null && nowMs !== null && effUntilMs < nowMs;
  const isNotYetEffective = effFromMs !== null && nowMs !== null && effFromMs > nowMs;

  const thresholdDays =
    typeof period.stalenessThresholdDays === 'number' && period.stalenessThresholdDays > 0
      ? period.stalenessThresholdDays
      : 14;
  const daysSinceVerification =
    verMs !== null && nowMs !== null ? Math.floor((nowMs - verMs) / MS_PER_DAY) : null;
  const isStale = daysSinceVerification !== null && daysSinceVerification > thresholdDays;

  if (isExpired) {
    reasons.push(`Effective period ended on ${period.effectiveUntil}.`);
  }
  if (isNotYetEffective) {
    reasons.push(`Record is not effective until ${period.effectiveFrom}.`);
  }
  if (isStale) {
    reasons.push(
      `Verification date (${period.verificationDate}) is ${daysSinceVerification} days old (threshold: ${thresholdDays} days).`
    );
  }

  let trustStatus = DATA_TRUST_STATUS.CURRENT;
  if (isExpired) {
    trustStatus = DATA_TRUST_STATUS.EXPIRED;
  } else if (!isComplete) {
    trustStatus = DATA_TRUST_STATUS.INCOMPLETE;
  } else if (isStale) {
    trustStatus = DATA_TRUST_STATUS.STALE;
  } else if (isNotYetEffective) {
    trustStatus = DATA_TRUST_STATUS.UNKNOWN;
  }

  return {
    trustStatus,
    reasons,
    isComplete,
    isCurrent: trustStatus === DATA_TRUST_STATUS.CURRENT,
    isStale,
    isExpired,
    daysSinceVerification,
  };
}

/**
 * Detects stale/expired/incomplete records and conflicting official bulletins.
 */
export function detectStaleAndConflictingRecords(records, asOfDate = new Date()) {
  const staleAlerts = [];
  const conflictGroups = new Map();

  records.forEach((rec) => {
    const evalRes = evaluateRecordTrustStatus(rec, asOfDate);
    if (
      evalRes.trustStatus === DATA_TRUST_STATUS.STALE ||
      evalRes.trustStatus === DATA_TRUST_STATUS.EXPIRED ||
      evalRes.trustStatus === DATA_TRUST_STATUS.INCOMPLETE
    ) {
      staleAlerts.push({
        recordId: rec.id,
        title: rec.title,
        serviceCategory: rec.serviceCategory,
        jurisdictionCode: rec.jurisdictionCode,
        trustStatus: evalRes.trustStatus,
        reasons: evalRes.reasons,
        verificationDate: rec.effectivePeriod?.verificationDate || null,
        effectiveUntil: rec.effectivePeriod?.effectiveUntil || null,
        officialSourceUrl: rec.officialSourceUrl || null,
      });
    }

    if (rec.conflictGroupId) {
      if (!conflictGroups.has(rec.conflictGroupId)) {
        conflictGroups.set(rec.conflictGroupId, []);
      }
      conflictGroups.get(rec.conflictGroupId).push(rec);
    }
  });

  const conflicts = [];
  conflictGroups.forEach((groupRecords, groupId) => {
    if (groupRecords.length > 1) {
      conflicts.push({
        conflictGroupId: groupId,
        jurisdictionCode: groupRecords[0].jurisdictionCode,
        recordIds: groupRecords.map((r) => r.id),
        titles: groupRecords.map((r) => r.title),
        summary: `Conflicting official bulletins detected (${groupRecords.map((r) => r.alertSeverity || r.title).join(' vs ')}). Do not infer which supersedes the other without DDMA confirmation.`,
      });
    }
  });

  return { staleAlerts, conflicts };
}

/**
 * Strictly refuses to infer eligibility, deadlines, amounts, or legal outcomes
 * unless backed by a current, non-conflicting authoritative source containing that field.
 */
export function evaluateClaimWithoutInference(record, claimType, asOfDate = new Date(), conflictingRecordIds = new Set()) {
  const validTypes = new Set(['eligibility', 'deadline', 'amount', 'legalOutcome']);
  if (!validTypes.has(claimType)) {
    return {
      status: DATA_TRUST_STATUS.UNKNOWN,
      inferred: false,
      value: null,
      reason: 'Unsupported claim dimension.',
      officialSourceUrl: record?.officialSourceUrl || null,
    };
  }

  if (!record) {
    return {
      status: DATA_TRUST_STATUS.UNAVAILABLE,
      inferred: false,
      value: null,
      reason: 'No authoritative record available for this jurisdiction.',
      officialSourceUrl: null,
    };
  }

  const trust = evaluateRecordTrustStatus(record, asOfDate);
  if (conflictingRecordIds.has(record.id)) {
    return {
      status: DATA_TRUST_STATUS.CONFLICTING,
      inferred: false,
      value: null,
      reason: 'Authoritative sources contain conflicting values; human review required before relying on this rule.',
      officialSourceUrl: record.officialSourceUrl || null,
    };
  }

  if (!trust.isCurrent) {
    return {
      status: trust.trustStatus,
      inferred: false,
      value: null,
      reason: `Cannot state ${claimType}: source record is ${trust.trustStatus} (${trust.reasons.join(' ')}).`,
      officialSourceUrl: record.officialSourceUrl || null,
    };
  }

  const fieldMap = {
    eligibility: 'eligibilityNote',
    deadline: 'deadlineNote',
    amount: 'amountNote',
    legalOutcome: 'legalOutcomeNote',
  };

  const rawValue = record[fieldMap[claimType]];
  if (!rawValue || typeof rawValue !== 'string' || rawValue.trim() === '') {
    return {
      status: DATA_TRUST_STATUS.UNAVAILABLE,
      inferred: false,
      value: null,
      reason: `Not specified in current official source (${record.authority?.name || 'Unknown Authority'}). Never inferred.`,
      officialSourceUrl: record.officialSourceUrl,
    };
  }

  return {
    status: DATA_TRUST_STATUS.CURRENT,
    inferred: false,
    value: rawValue,
    reason: 'Backed by current authoritative source.',
    officialSourceUrl: record.officialSourceUrl,
    verificationDate: record.effectivePeriod.verificationDate,
  };
}

/**
 * Normalizes a facility or advisory record with explicit unknown/unavailable fallbacks
 * and trust status annotations.
 */
function enrichRecord(record, asOfDate, conflictIds, reviewDecisions) {
  const trust = evaluateRecordTrustStatus(record, asOfDate);
  const decision = reviewDecisions[record.id] || null;
  const effectiveTrustStatus =
    decision?.action === 'mark_reverified'
      ? DATA_TRUST_STATUS.CURRENT
      : conflictIds.has(record.id) && decision?.action !== 'resolve_conflict'
        ? DATA_TRUST_STATUS.CONFLICTING
        : trust.trustStatus;

  return {
    ...record,
    recordOrigin: RECORD_ORIGIN.OFFICIAL,
    trustStatus: effectiveTrustStatus,
    trustReasons: trust.reasons,
    daysSinceVerification: trust.daysSinceVerification,
    reviewOverride: decision,
    unknownFields: [
      !record.officialSourceUrl ? 'officialSourceUrl' : null,
      !record.effectivePeriod?.verificationDate ? 'verificationDate' : null,
      !record.effectivePeriod?.effectiveUntil ? 'effectiveUntil' : null,
      record.serviceCategory === SERVICE_CATEGORIES.COOLING_CENTRE && !record.operatingHours ? 'operatingHours' : null,
      record.serviceCategory === SERVICE_CATEGORIES.COOLING_CENTRE && record.wheelchairAccessible === null ? 'wheelchairAccessible' : null,
      record.serviceCategory === SERVICE_CATEGORIES.WORKER_ADVISORY && !record.amountNote ? 'compensationAmount' : null,
    ].filter(Boolean),
    claimEvaluations: {
      eligibility: evaluateClaimWithoutInference(record, 'eligibility', asOfDate, conflictIds),
      deadline: evaluateClaimWithoutInference(record, 'deadline', asOfDate, conflictIds),
      amount: evaluateClaimWithoutInference(record, 'amount', asOfDate, conflictIds),
      legalOutcome: evaluateClaimWithoutInference(record, 'legalOutcome', asOfDate, conflictIds),
    },
  };
}

/**
 * Builds a compact text-first payload for low-bandwidth / 2G mode.
 */
export function buildLowBandwidthSnapshot(snapshot) {
  return {
    lowBandwidthMode: true,
    jurisdictionCode: snapshot.jurisdiction?.code || 'UNKNOWN',
    jurisdictionLabel: snapshot.jurisdiction?.label || 'Unavailable',
    asOfDate: snapshot.asOfDate,
    helpline: snapshot.jurisdiction?.emergencyHelpline || null,
    ambulance: snapshot.jurisdiction?.ambulanceHelpline || null,
    staleAlertCount: snapshot.staleAlerts.length,
    conflictCount: snapshot.conflicts.length,
    records: snapshot.officialRecords.map((r) => ({
      id: r.id,
      title: r.title,
      cat: r.serviceCategory,
      origin: r.recordOrigin,
      status: r.trustStatus,
      hrs: r.operatingHours || r.recommendedRestWindow || 'Unknown',
      verified: r.effectivePeriod?.verificationDate || 'Unknown',
      url: r.officialSourceUrl || 'Unavailable',
    })),
    publicCommunityObservations: snapshot.publicCommunityObservations.map((obs) => ({
      id: obs.id,
      targetId: obs.targetRecordId,
      issue: obs.issueType,
      origin: obs.recordOrigin,
      observedAt: obs.submittedAt,
    })),
  };
}

/**
 * Queries jurisdiction-aware dashboard data with filters, freshness checks,
 * conflict surfacing, and strict separation of official vs community records.
 */
export function getJurisdictionDashboardSnapshot({
  jurisdictionCode = 'UP-LUCKNOW',
  serviceCategory = 'all',
  searchQuery = '',
  onlyWheelchairAccessible = false,
  onlyOrsAvailable = false,
  lowBandwidthMode = false,
  asOfDate = new Date(),
  records = OFFICIAL_HEATWAVE_RECORDS,
  customStorage,
} = {}) {
  const jurisdiction = JURISDICTIONS.find((j) => j.code === jurisdictionCode);
  if (!jurisdiction) {
    return {
      ok: false,
      errorCode: 'UNKNOWN_JURISDICTION',
      errorMessage: `Jurisdiction "${jurisdictionCode}" is not recognized. Select a supported district or state.`,
      availableJurisdictions: JURISDICTIONS,
    };
  }

  const state = readHeatwaveActionState(customStorage);
  const scopedRecords = (records || []).filter((r) => r.jurisdictionCode === jurisdictionCode);
  const { staleAlerts, conflicts } = detectStaleAndConflictingRecords(scopedRecords, asOfDate);

  const conflictIds = new Set();
  conflicts.forEach((c) => {
    const resolved = state.reviewDecisions[c.conflictGroupId]?.action === 'resolve_conflict';
    if (!resolved) {
      c.recordIds.forEach((id) => conflictIds.add(id));
    }
  });

  const enrichedAll = scopedRecords.map((r) =>
    enrichRecord(r, asOfDate, conflictIds, state.reviewDecisions)
  );

  // Per-category availability check (explicit unavailable when missing)
  const categoryAvailability = {};
  Object.values(SERVICE_CATEGORIES).forEach((cat) => {
    const count = enrichedAll.filter((r) => r.serviceCategory === cat).length;
    categoryAvailability[cat] =
      count > 0 ? DATA_TRUST_STATUS.CURRENT : DATA_TRUST_STATUS.UNAVAILABLE;
  });

  const queryNorm = String(searchQuery || '').trim().toLowerCase();
  const filteredOfficial = enrichedAll.filter((r) => {
    if (serviceCategory && serviceCategory !== 'all' && r.serviceCategory !== serviceCategory) {
      return false;
    }
    if (onlyWheelchairAccessible && r.wheelchairAccessible !== true) {
      return false;
    }
    if (onlyOrsAvailable && r.hasOrsPackets !== true) {
      return false;
    }
    if (queryNorm) {
      const haystack = `${r.title} ${r.summary || ''} ${r.geography?.wardOrZone || ''} ${r.authority?.name || ''}`.toLowerCase();
      if (!haystack.includes(queryNorm)) return false;
    }
    return true;
  });

  // Only community observations that are BOTH explicitly shared AND approved by human review appear publicly
  const publicCommunityObservations = state.observations.filter(
    (obs) =>
      obs.jurisdictionCode === jurisdictionCode &&
      obs.visibility === 'public' &&
      obs.explicitShareConsent === true &&
      obs.moderationStatus === 'approved'
  );

  const privateObservationsCount = state.observations.filter(
    (obs) => obs.jurisdictionCode === jurisdictionCode && obs.visibility !== 'public'
  ).length;

  const snapshot = {
    ok: true,
    asOfDate: toIsoDate(asOfDate),
    jurisdiction,
    overallAvailability:
      enrichedAll.length === 0 ? DATA_TRUST_STATUS.UNAVAILABLE : DATA_TRUST_STATUS.CURRENT,
    categoryAvailability,
    officialRecords: filteredOfficial,
    totalOfficialRecordsInJurisdiction: enrichedAll.length,
    staleAlerts: staleAlerts.filter(
      (alert) => state.reviewDecisions[alert.recordId]?.action !== 'mark_reverified'
    ),
    conflicts: conflicts.filter(
      (c) => state.reviewDecisions[c.conflictGroupId]?.action !== 'resolve_conflict'
    ),
    publicCommunityObservations,
    privateObservationsCount,
    lowBandwidthMode: Boolean(lowBandwidthMode),
  };

  if (lowBandwidthMode) {
    snapshot.compactPayload = buildLowBandwidthSnapshot(snapshot);
  }

  return snapshot;
}

/**
 * Submits a community facility correction report or field observation.
 * - Defaults to private (`visibility: 'private'`, `moderationStatus: 'private_draft'`).
 * - Even if `explicitShareConsent: true`, it enters `pending_review` until human moderation approves.
 * - Rejects credentials, Aadhaar, PAN, personal phone numbers, emails, or incomplete inputs.
 * - Detects duplicate reports for the same targetRecordId + issueType + jurisdictionCode.
 */
export function submitFacilityCorrectionReport(payload, asOfDate = new Date(), customStorage) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, errorCode: 'INVALID_PAYLOAD', errors: ['Observation payload must be an object.'] };
  }

  const piiCheck = detectSensitiveOrCredentialInput(payload);
  if (!piiCheck.clean) {
    return {
      ok: false,
      errorCode: 'SENSITIVE_DATA_REJECTED',
      errors: piiCheck.violations.map(
        (v) => `Prohibited personal or credential data (${v.type}) at ${v.path}. Remove sensitive details before saving.`
      ),
    };
  }

  const errors = [];
  if (!payload.jurisdictionCode || !JURISDICTIONS.some((j) => j.code === payload.jurisdictionCode)) {
    errors.push('Valid jurisdictionCode is required.');
  }
  if (!payload.targetRecordId || String(payload.targetRecordId).trim().length < 2) {
    errors.push('targetRecordId is required.');
  }
  if (!payload.issueType || String(payload.issueType).trim().length < 2) {
    errors.push('issueType (e.g., closed_early, no_water, no_ors, shade_missing, hours_changed) is required.');
  }
  if (!payload.observationNote || String(payload.observationNote).trim().length < 8) {
    errors.push('observationNote must be at least 8 characters describing the observed condition.');
  }

  if (errors.length > 0) {
    return { ok: false, errorCode: 'INCOMPLETE_REPORT', errors };
  }

  const state = readHeatwaveActionState(customStorage);
  const normTarget = String(payload.targetRecordId).trim();
  const normIssue = String(payload.issueType).trim().toLowerCase();

  // Duplicate detection against existing non-rejected reports
  const duplicateMatch = state.observations.find(
    (existing) =>
      existing.jurisdictionCode === payload.jurisdictionCode &&
      existing.targetRecordId === normTarget &&
      existing.issueType.toLowerCase() === normIssue &&
      existing.moderationStatus !== 'rejected_duplicate'
  );

  const explicitShareConsent = Boolean(payload.explicitShareConsent);
  const nowIso = asOfDate instanceof Date ? asOfDate.toISOString() : new Date(asOfDate).toISOString();

  const observation = {
    id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    recordOrigin: RECORD_ORIGIN.COMMUNITY,
    jurisdictionCode: payload.jurisdictionCode,
    targetRecordId: normTarget,
    issueType: normIssue,
    observedStatus: payload.observedStatus || 'needs_verification',
    observationNote: String(payload.observationNote).trim(),
    reporterRole: payload.reporterRole || 'community_member',
    explicitShareConsent,
    visibility: 'private',
    moderationStatus: duplicateMatch
      ? 'flagged_duplicate'
      : explicitShareConsent
        ? 'pending_review'
        : 'private_draft',
    duplicateOfId: duplicateMatch ? duplicateMatch.id : null,
    submittedAt: nowIso,
  };

  const nextObservations = [observation, ...state.observations];
  const auditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso,
    actorRole: observation.reporterRole,
    action: duplicateMatch ? 'observation_flagged_duplicate' : 'observation_submitted',
    targetId: observation.id,
    previousStatus: null,
    newStatus: observation.moderationStatus,
    rationale: duplicateMatch
      ? `Potential duplicate of ${duplicateMatch.id} for ${normTarget} (${normIssue}). Kept private pending human review.`
      : explicitShareConsent
        ? 'Submitted with share consent; held private in human review queue until approved.'
        : 'Saved as private user observation (not shared publicly).',
  };

  const writeRes = writeHeatwaveActionState(
    {
      ...state,
      observations: nextObservations,
      auditHistory: [auditEntry, ...state.auditHistory],
    },
    customStorage
  );

  return {
    ok: true,
    isDuplicate: Boolean(duplicateMatch),
    duplicateOfId: duplicateMatch ? duplicateMatch.id : null,
    observation,
    persistedToBrowser: writeRes.persistedToBrowser,
  };
}

/**
 * Returns all private observations and submitted drafts for the local user.
 */
export function getAllUserObservations(customStorage) {
  return readHeatwaveActionState(customStorage).observations;
}

/**
 * Builds the Human Review Queue covering:
 * - Community corrections (pending_review & flagged_duplicate)
 * - Stale, expired, and incomplete official records
 * - Conflicting official bulletins
 */
export function getHumanReviewQueue({
  jurisdictionCode = 'all',
  asOfDate = new Date(),
  records = OFFICIAL_HEATWAVE_RECORDS,
  customStorage,
} = {}) {
  const state = readHeatwaveActionState(customStorage);
  const scopedRecords =
    jurisdictionCode === 'all'
      ? records
      : records.filter((r) => r.jurisdictionCode === jurisdictionCode);

  const { staleAlerts, conflicts } = detectStaleAndConflictingRecords(scopedRecords, asOfDate);
  const queueItems = [];

  state.observations
    .filter((obs) => jurisdictionCode === 'all' || obs.jurisdictionCode === jurisdictionCode)
    .filter((obs) => obs.moderationStatus === 'pending_review' || obs.moderationStatus === 'flagged_duplicate')
    .forEach((obs) => {
      queueItems.push({
        queueId: obs.id,
        itemType: obs.moderationStatus === 'flagged_duplicate' ? 'duplicate_report' : 'facility_correction',
        jurisdictionCode: obs.jurisdictionCode,
        title: `Correction for ${obs.targetRecordId} (${obs.issueType})`,
        status: obs.moderationStatus,
        recordOrigin: RECORD_ORIGIN.COMMUNITY,
        details: obs.observationNote,
        duplicateOfId: obs.duplicateOfId,
        createdAt: obs.submittedAt,
      });
    });

  conflicts.forEach((c) => {
    const decision = state.reviewDecisions[c.conflictGroupId];
    if (decision?.action !== 'resolve_conflict') {
      queueItems.push({
        queueId: c.conflictGroupId,
        itemType: 'source_conflict',
        jurisdictionCode: c.jurisdictionCode,
        title: `Conflicting Official Bulletins: ${c.titles.join(' vs ')}`,
        status: DATA_TRUST_STATUS.CONFLICTING,
        recordOrigin: RECORD_ORIGIN.OFFICIAL,
        details: c.summary,
        createdAt: toIsoDate(asOfDate),
      });
    }
  });

  staleAlerts.forEach((alert) => {
    const decision = state.reviewDecisions[alert.recordId];
    if (!decision || (decision.action !== 'mark_reverified' && decision.action !== 'archive_stale')) {
      queueItems.push({
        queueId: alert.recordId,
        itemType: 'stale_or_incomplete_entry',
        jurisdictionCode: alert.jurisdictionCode,
        title: `${alert.title} (${alert.trustStatus})`,
        status: alert.trustStatus,
        recordOrigin: RECORD_ORIGIN.OFFICIAL,
        details: alert.reasons.join(' '),
        officialSourceUrl: alert.officialSourceUrl,
        createdAt: alert.verificationDate || toIsoDate(asOfDate),
      });
    }
  });

  return {
    queueCount: queueItems.length,
    items: queueItems,
    auditHistory: state.auditHistory,
  };
}

/**
 * Processes a human moderator decision and appends an immutable audit history record.
 */
export function processReviewQueueDecision({
  queueId,
  action,
  rationale,
  actorRole = 'human_moderator',
  asOfDate = new Date(),
  customStorage,
}) {
  const allowedActions = new Set([
    'approve_correction',
    'reject_duplicate',
    'keep_private',
    'resolve_conflict',
    'mark_reverified',
    'archive_stale',
  ]);

  if (!queueId || !allowedActions.has(action)) {
    return { ok: false, errorCode: 'INVALID_REVIEW_ACTION', error: 'Invalid queueId or moderation action.' };
  }
  if (!rationale || String(rationale).trim().length < 5) {
    return { ok: false, errorCode: 'MISSING_RATIONALE', error: 'Moderation rationale (at least 5 characters) is required.' };
  }

  const piiCheck = detectSensitiveOrCredentialInput({ rationale });
  if (!piiCheck.clean) {
    return { ok: false, errorCode: 'SENSITIVE_DATA_REJECTED', error: 'Moderation rationale must not contain PII or credentials.' };
  }

  const state = readHeatwaveActionState(customStorage);
  const nowIso = asOfDate instanceof Date ? asOfDate.toISOString() : new Date(asOfDate).toISOString();

  let previousStatus = 'pending';
  let newStatus = action;

  const updatedObservations = state.observations.map((obs) => {
    if (obs.id !== queueId) return obs;
    previousStatus = obs.moderationStatus;

    if (action === 'approve_correction') {
      newStatus = obs.explicitShareConsent ? 'approved' : 'approved_private_only';
      return {
        ...obs,
        moderationStatus: newStatus,
        visibility: obs.explicitShareConsent ? 'public' : 'private',
        moderatedAt: nowIso,
      };
    }
    if (action === 'reject_duplicate') {
      newStatus = 'rejected_duplicate';
      return {
        ...obs,
        moderationStatus: newStatus,
        visibility: 'private',
        moderatedAt: nowIso,
      };
    }
    if (action === 'keep_private') {
      newStatus = 'private_only';
      return {
        ...obs,
        moderationStatus: newStatus,
        visibility: 'private',
        moderatedAt: nowIso,
      };
    }
    return obs;
  });

  const nextDecisions = {
    ...state.reviewDecisions,
    [queueId]: {
      action,
      rationale: String(rationale).trim(),
      actorRole,
      decidedAt: nowIso,
    },
  };

  const auditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso,
    actorRole,
    action,
    targetId: queueId,
    previousStatus,
    newStatus,
    rationale: String(rationale).trim(),
  };

  writeHeatwaveActionState(
    {
      ...state,
      observations: updatedObservations,
      reviewDecisions: nextDecisions,
      auditHistory: [auditEntry, ...state.auditHistory],
    },
    customStorage
  );

  return { ok: true, auditEntry };
}

/**
 * Private user-entered case milestones & downloadable chronology.
 */
export function addCaseMilestone(payload, asOfDate = new Date(), customStorage) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, errorCode: 'INVALID_MILESTONE', errors: ['Milestone payload is required.'] };
  }

  const piiCheck = detectSensitiveOrCredentialInput(payload);
  if (!piiCheck.clean) {
    return {
      ok: false,
      errorCode: 'SENSITIVE_DATA_REJECTED',
      errors: piiCheck.violations.map((v) => `Prohibited personal or credential data (${v.type}) in milestone.`),
    };
  }

  const errors = [];
  if (!payload.title || String(payload.title).trim().length < 3) {
    errors.push('Milestone title must be at least 3 characters.');
  }
  if (!payload.jurisdictionCode) {
    errors.push('jurisdictionCode is required.');
  }
  if (errors.length > 0) {
    return { ok: false, errorCode: 'INCOMPLETE_MILESTONE', errors };
  }

  const state = readHeatwaveActionState(customStorage);
  const nowIso = asOfDate instanceof Date ? asOfDate.toISOString() : new Date(asOfDate).toISOString();

  const milestone = {
    id: `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    jurisdictionCode: payload.jurisdictionCode,
    role: payload.role || 'outdoor_worker',
    category: payload.category || 'worker_protection',
    title: String(payload.title).trim(),
    notes: String(payload.notes || '').trim(),
    occurredAt: payload.occurredAt || toIsoDate(asOfDate),
    recordedAt: nowIso,
    visibility: 'private',
  };

  const auditEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowIso,
    actorRole: 'user_private',
    action: 'milestone_added',
    targetId: milestone.id,
    previousStatus: null,
    newStatus: 'private',
    rationale: `Private case milestone recorded for ${milestone.jurisdictionCode}.`,
  };

  writeHeatwaveActionState(
    {
      ...state,
      milestones: [milestone, ...state.milestones],
      auditHistory: [auditEntry, ...state.auditHistory],
    },
    customStorage
  );

  return { ok: true, milestone };
}

export function getCaseMilestones(jurisdictionCode = 'all', customStorage) {
  const milestones = readHeatwaveActionState(customStorage).milestones;
  const filtered =
    jurisdictionCode === 'all'
      ? milestones
      : milestones.filter((m) => m.jurisdictionCode === jurisdictionCode);

  return [...filtered].sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt)));
}

export function removeCaseMilestone(milestoneId, customStorage) {
  const state = readHeatwaveActionState(customStorage);
  const remaining = state.milestones.filter((m) => m.id !== milestoneId);
  writeHeatwaveActionState({ ...state, milestones: remaining }, customStorage);
  return { ok: true, removed: remaining.length < state.milestones.length };
}

/**
 * Generates a downloadable chronology bundle (JSON or plain-text) from private milestones
 * and private user observations. Never leaks PII or credentials.
 */
export function exportChronology({
  jurisdictionCode = 'all',
  format = 'json',
  asOfDate = new Date(),
  customStorage,
} = {}) {
  const state = readHeatwaveActionState(customStorage);
  const milestones = getCaseMilestones(jurisdictionCode, customStorage);
  const userObservations = state.observations.filter(
    (o) => jurisdictionCode === 'all' || o.jurisdictionCode === jurisdictionCode
  );

  const entries = [
    ...milestones.map((m) => ({
      timestamp: m.occurredAt,
      entryType: 'private_case_milestone',
      jurisdictionCode: m.jurisdictionCode,
      title: m.title,
      details: m.notes || 'No extra notes',
      visibility: 'private',
    })),
    ...userObservations.map((o) => ({
      timestamp: o.submittedAt,
      entryType: 'community_observation',
      jurisdictionCode: o.jurisdictionCode,
      title: `Facility observation (${o.targetRecordId}: ${o.issueType})`,
      details: o.observationNote,
      visibility: o.visibility,
      moderationStatus: o.moderationStatus,
    })),
  ].sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));

  const generatedAt = toIsoDate(asOfDate);

  if (format === 'text') {
    const lines = [
      `HEATWAVE ACTION PRIVATE CHRONOLOGY (${generatedAt})`,
      `Jurisdiction Filter: ${jurisdictionCode}`,
      'Notice: Private user-entered chronology. Do not add Aadhaar, phone numbers, or passwords.',
      '------------------------------------------------------------',
      ...entries.map(
        (e, idx) =>
          `${idx + 1}. [${e.timestamp}] (${e.entryType} | ${e.visibility}) ${e.title}\n   ${e.details}`
      ),
    ];
    if (entries.length === 0) {
      lines.push('No private milestones or observations recorded yet.');
    }
    return {
      format: 'text',
      filename: `heatwave-chronology-${jurisdictionCode.toLowerCase()}-${generatedAt}.txt`,
      mimeType: 'text/plain;charset=utf-8',
      content: lines.join('\n'),
      entryCount: entries.length,
    };
  }

  const payload = {
    schemaVersion: '1.0.0',
    generatedAt,
    jurisdictionCode,
    privacyNotice: 'Private chronology exported by user. Official records are not modified by local milestones.',
    entryCount: entries.length,
    entries,
  };

  return {
    format: 'json',
    filename: `heatwave-chronology-${jurisdictionCode.toLowerCase()}-${generatedAt}.json`,
    mimeType: 'application/json;charset=utf-8',
    content: JSON.stringify(payload, null, 2),
    entryCount: entries.length,
  };
}

export function getDashboardCopy(language = 'en') {
  return DASHBOARD_TRANSLATIONS[language] || DASHBOARD_TRANSLATIONS.en;
}

export function getPlainLanguageSteps() {
  return PLAIN_LANGUAGE_STEPS;
}

export function searchGlossary(query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return HEATWAVE_GLOSSARY;
  return HEATWAVE_GLOSSARY.filter(
    (item) =>
      item.term.toLowerCase().includes(q) ||
      item.plainLanguage.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
  );
}

export function getRoleChecklist(roleId = 'outdoor_worker') {
  return ROLE_CHECKLISTS[roleId] || ROLE_CHECKLISTS.outdoor_worker;
}

export function getAuditHistory(customStorage) {
  return readHeatwaveActionState(customStorage).auditHistory;
}
