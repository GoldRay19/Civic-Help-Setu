/**
 * Core Coordination, Provenance, Duplicate Detection, Jurisdiction Validation,
 * Amendment History, and Auditable Review Engine (#6109).
 *
 * Pure and deterministic — accepts explicit `asOf` timestamps and `role` inputs.
 * Never makes official approvals, legal determinations, or fabricated live claims.
 */

import { canonicalStringify, sha256Hex } from '../../services/privacyIntegrityService.js';
import {
  compareSemver,
  computeRecordHash,
  isValidIsoTimestamp,
  JURISDICTION_TIERS,
  REVIEW_SOON_DAYS,
  sealRecord,
  STALE_THRESHOLD_DAYS,
  validateCoordinationRecord,
} from './schema.js';
import { redactSensitiveText } from './privacy.js';

export const GENESIS_HASH = '0'.repeat(64);
export const ROLES = Object.freeze(['public_viewer', 'reviewer', 'editor']);

export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  unverified: ['verified', 'incomplete', 'conflicting', 'unavailable', 'stale'],
  incomplete: ['unverified', 'verified', 'unavailable', 'conflicting'],
  stale: ['verified', 'superseded', 'unavailable', 'conflicting'],
  conflicting: ['verified', 'superseded', 'unavailable', 'stale'],
  unavailable: ['verified', 'unverified', 'stale', 'superseded'],
  verified: ['stale', 'conflicting', 'superseded', 'unavailable'],
  superseded: [],
});

const DAY_MS = 86_400_000;

export function normalizeRole(role) {
  return ROLES.includes(role) ? role : 'public_viewer';
}

export function canReviewRecords(role) {
  const safe = normalizeRole(role);
  return safe === 'reviewer' || safe === 'editor';
}

export function canIngestOrEditRecords(role) {
  return normalizeRole(role) === 'editor';
}

/**
 * Evaluates source freshness and effective review health for a record.
 * Never mutates the underlying record.
 */
export function evaluateSourceHealth(record, asOfIso = new Date().toISOString()) {
  const validation = validateCoordinationRecord(record);
  const reasons = [];

  if (!validation.valid) {
    reasons.push(...validation.errors);
    return {
      status: 'incomplete',
      label: 'Invalid / Incomplete',
      needsReview: true,
      daysSinceVerified: null,
      reasons,
      completenessIssues: validation.completenessIssues,
    };
  }

  if (record.verificationStatus === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded (History Preserved)',
      needsReview: false,
      daysSinceVerified: daysBetween(record.lastVerifiedAt, asOfIso),
      reasons: record.supersededBy
        ? [`Replaced by ${record.supersededBy}. Kept for amendment history.`]
        : ['Marked superseded. Kept for amendment history.'],
      completenessIssues: validation.completenessIssues,
    };
  }

  if (record.sourceUnavailable || record.verificationStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Source Unavailable',
      needsReview: true,
      daysSinceVerified: daysBetween(record.lastVerifiedAt, asOfIso),
      reasons: ['Upstream official source could not be verified or is temporarily unavailable.'],
      completenessIssues: validation.completenessIssues,
    };
  }

  if (record.verificationStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting Disclosures',
      needsReview: true,
      daysSinceVerified: daysBetween(record.lastVerifiedAt, asOfIso),
      reasons: ['Active records in this series disagree on dates, obligations, or responsibility.'],
      completenessIssues: validation.completenessIssues,
    };
  }

  if (
    record.verificationStatus === 'incomplete' ||
    validation.completenessIssues.some((msg) =>
      /sourceUrl|work period|Restoration obligation/i.test(msg),
    )
  ) {
    return {
      status: 'incomplete',
      label: 'Incomplete Record',
      needsReview: true,
      daysSinceVerified: daysBetween(record.lastVerifiedAt, asOfIso),
      reasons: validation.completenessIssues,
      completenessIssues: validation.completenessIssues,
    };
  }

  const age = daysBetween(record.lastVerifiedAt, asOfIso);
  if (age === null || age < 0) {
    return {
      status: 'unverified',
      label: 'Unverified Timestamp',
      needsReview: true,
      daysSinceVerified: age,
      reasons: ['lastVerifiedAt timestamp is missing or ahead of evaluation clock.'],
      completenessIssues: validation.completenessIssues,
    };
  }

  if (age > STALE_THRESHOLD_DAYS || record.verificationStatus === 'stale') {
    return {
      status: 'stale',
      label: `Stale (${age}d since check)`,
      needsReview: true,
      daysSinceVerified: age,
      reasons: [`Last verified ${age} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day threshold).`],
      completenessIssues: validation.completenessIssues,
    };
  }

  if (age > REVIEW_SOON_DAYS) {
    return {
      status: 'review_due_soon',
      label: `Review Due Soon (${age}d)`,
      needsReview: false,
      daysSinceVerified: age,
      reasons: [`Approaching ${STALE_THRESHOLD_DAYS}-day freshness review window.`],
      completenessIssues: validation.completenessIssues,
    };
  }

  if (record.verificationStatus === 'unverified') {
    return {
      status: 'unverified',
      label: 'Unverified',
      needsReview: true,
      daysSinceVerified: age,
      reasons: ['Record has not yet completed independent source verification.'],
      completenessIssues: validation.completenessIssues,
    };
  }

  return {
    status: 'verified',
    label: `Source Checked (${age}d ago)`,
    needsReview: false,
    daysSinceVerified: age,
    reasons: validation.completenessIssues.length
      ? [`Verified link; noted gaps: ${validation.completenessIssues.join(' ')}`]
      : ['Verified within freshness window.'],
    completenessIssues: validation.completenessIssues,
  };
}

function daysBetween(fromIso, toIso) {
  if (!isValidIsoTimestamp(fromIso) || !isValidIsoTimestamp(toIso)) return null;
  return Math.floor((Date.parse(toIso) - Date.parse(fromIso)) / DAY_MS);
}

/**
 * Checks jurisdiction boundaries across records sharing a seriesId or linked references.
 * Keeps national, state, district, municipal, and agency rules explicitly separate.
 */
export function checkJurisdictionBoundaries(records = []) {
  const issues = [];
  const bySeries = new Map();
  for (const r of records) {
    if (!r?.seriesId) continue;
    if (!bySeries.has(r.seriesId)) bySeries.set(r.seriesId, []);
    bySeries.get(r.seriesId).push(r);
  }

  for (const [seriesId, group] of bySeries.entries()) {
    if (group.length < 2) continue;
    const states = new Set(group.map((r) => r.jurisdictionScope?.stateCode).filter(Boolean));
    const tiers = new Set(group.map((r) => r.jurisdictionTier));

    if (states.size > 1) {
      issues.push({
        kind: 'cross_state_mismatch',
        seriesId,
        recordIds: group.map((r) => r.id),
        message: `Series ${seriesId} mixes records from multiple states (${[...states].join(', ')}).`,
      });
    }
    if (tiers.size > 1) {
      issues.push({
        kind: 'cross_tier_coordination',
        seriesId,
        recordIds: group.map((r) => r.id),
        tiers: [...tiers],
        message: `Series ${seriesId} spans multiple tiers (${[...tiers].join(' + ')}). Keep each tier's rules separate — agency or district notices do not replace the road owner's permit.`,
      });
    }
  }

  return issues;
}

/**
 * Detects exact duplicates, immutable version collisions, and potential overlapping
 * corridor/date duplicate permits across records.
 */
export function detectDuplicates(records = []) {
  const findings = [];
  const bySeriesVersion = new Map();

  for (const rec of records) {
    const key = `${rec.seriesId}::${rec.version}`;
    // Always recompute content hash so tampered payloads reusing an old contentHash are caught.
    const hash = computeRecordHash(rec);
    if (bySeriesVersion.has(key)) {
      const existing = bySeriesVersion.get(key);
      if (existing.hash === hash) {
        findings.push({
          type: 'exact_duplicate',
          severity: 'info',
          recordIds: [existing.id, rec.id],
          seriesId: rec.seriesId,
          message: `Exact duplicate payload for ${rec.seriesId} v${rec.version}.`,
        });
      } else {
        findings.push({
          type: 'version_collision',
          severity: 'high',
          recordIds: [existing.id, rec.id],
          seriesId: rec.seriesId,
          message: `Immutable version collision: ${rec.seriesId} v${rec.version} has conflicting content hashes.`,
        });
      }
    } else {
      bySeriesVersion.set(key, { id: rec.id, hash });
    }
  }

  // Detect overlapping active permits/notices on same corridor & state
  const active = records.filter((r) => r.verificationStatus !== 'superseded' && r.workPeriod?.startDate);
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const a = active[i];
      const b = active[j];
      const sameCorridor =
        a.roadCorridor &&
        b.roadCorridor &&
        a.roadCorridor.trim().toLowerCase() === b.roadCorridor.trim().toLowerCase();
      const sameState =
        (a.jurisdictionScope?.stateCode || '') === (b.jurisdictionScope?.stateCode || '');
      const aEnd = a.workPeriod.extendedEndDate || a.workPeriod.endDate || a.workPeriod.startDate;
      const bEnd = b.workPeriod.extendedEndDate || b.workPeriod.endDate || b.workPeriod.startDate;
      const datesOverlap = a.workPeriod.startDate <= bEnd && b.workPeriod.startDate <= aEnd;

      if (sameCorridor && sameState && datesOverlap) {
        const sameSeries = a.seriesId === b.seriesId;
        findings.push({
          type: sameSeries ? 'conflicting_series_disclosure' : 'overlapping_corridor_work',
          severity: sameSeries ? 'high' : 'review',
          recordIds: [a.id, b.id],
          seriesId: a.seriesId,
          message: sameSeries
            ? `Active disclosures in ${a.seriesId} overlap with potentially conflicting dates on "${a.roadCorridor}".`
            : `Overlapping work windows detected on "${a.roadCorridor}" (${a.utilityType} vs ${b.utilityType}). Confirm coordination.`,
        });
      }
    }
  }

  return findings;
}

/**
 * Finds conflicting pairs within the same seriesId among non-superseded records.
 */
export function findSeriesConflicts(records = []) {
  const conflicts = [];
  const bySeries = new Map();
  for (const r of records) {
    if (r.verificationStatus === 'superseded') continue;
    if (!bySeries.has(r.seriesId)) bySeries.set(r.seriesId, []);
    bySeries.get(r.seriesId).push(r);
  }
  for (const [seriesId, group] of bySeries.entries()) {
    if (group.length < 2) continue;
    const endDates = new Set(group.map((g) => g.workPeriod?.extendedEndDate || g.workPeriod?.endDate || 'unknown'));
    const deadlines = new Set(group.map((g) => g.restorationObligation?.deadlineDate || 'unknown'));
    if (endDates.size > 1 || deadlines.size > 1 || group.some((g) => g.verificationStatus === 'conflicting')) {
      conflicts.push({
        seriesId,
        records: group,
        differences: {
          workEndDatesDiffer: endDates.size > 1,
          restorationDeadlinesDiffer: deadlines.size > 1,
        },
      });
    }
  }
  return conflicts;
}

/**
 * Appends an immutable, hash-chained entry to the auditable change history.
 */
export function appendAuditEntry(auditLog = [], { actorRole, action, targetId, summary, timestamp }) {
  const safeRole = normalizeRole(actorRole);
  const previousHash = auditLog.length ? auditLog[auditLog.length - 1].entryHash : GENESIS_HASH;
  const safeSummary = redactSensitiveText(summary || '').text;
  const entryCore = {
    seq: auditLog.length + 1,
    timestamp: timestamp || new Date().toISOString(),
    actorRole: safeRole,
    action: String(action || 'unknown'),
    targetId: String(targetId || 'system'),
    summary: safeSummary,
    previousHash,
  };
  const entryHash = sha256Hex(canonicalStringify(entryCore));
  return [...auditLog, { ...entryCore, entryHash }];
}

export function verifyAuditChain(auditLog = []) {
  let prev = GENESIS_HASH;
  for (let i = 0; i < auditLog.length; i += 1) {
    const entry = auditLog[i];
    if (entry.previousHash !== prev) {
      return { valid: false, brokenAtSeq: entry.seq || i + 1, reason: 'previousHash mismatch' };
    }
    const { entryHash, ...core } = entry;
    const recomputed = sha256Hex(canonicalStringify(core));
    if (recomputed !== entryHash) {
      return { valid: false, brokenAtSeq: entry.seq || i + 1, reason: 'entryHash mismatch' };
    }
    prev = entryHash;
  }
  return { valid: true, entriesVerified: auditLog.length };
}

/**
 * Batch ingestion with validation, duplicate skipping, immutable version collision
 * protection, and amendment history preservation.
 */
export function ingestRecordsBatch(existingRecords = [], incomingRecords = [], { role = 'public_viewer', auditLog = [], timestamp } = {}) {
  if (!canIngestOrEditRecords(role)) {
    return {
      ok: false,
      error: 'Permission denied: only the "editor" role may ingest records.',
      records: existingRecords,
      auditLog: appendAuditEntry(auditLog, {
        actorRole: role,
        action: 'ingest_denied',
        targetId: 'batch',
        summary: 'Unauthorized ingestion attempt blocked (fail-closed).',
        timestamp,
      }),
      stats: { added: 0, superseded: 0, skippedDuplicates: 0, rejected: incomingRecords.length },
      report: [],
    };
  }

  let working = [...existingRecords];
  let log = [...auditLog];
  const stats = { added: 0, superseded: 0, skippedDuplicates: 0, rejected: 0 };
  const report = [];

  for (const raw of incomingRecords) {
    const validation = validateCoordinationRecord(raw);
    if (!validation.valid) {
      stats.rejected += 1;
      report.push({ id: raw?.id || 'unknown', outcome: 'rejected', reasons: validation.errors });
      log = appendAuditEntry(log, {
        actorRole: role,
        action: 'record_rejected',
        targetId: raw?.id || 'unknown',
        summary: `Rejected invalid record: ${validation.errors.join('; ')}`,
        timestamp,
      });
      continue;
    }

    const sealed = sealRecord(raw);
    const sameSeries = working.filter((r) => r.seriesId === sealed.seriesId);
    const exactVersion = sameSeries.find((r) => r.version === sealed.version);

    if (exactVersion) {
      if (exactVersion.contentHash === sealed.contentHash) {
        stats.skippedDuplicates += 1;
        report.push({ id: sealed.id, outcome: 'skipped_duplicate', reasons: ['Identical series, version, and hash already stored.'] });
        continue;
      }
      stats.rejected += 1;
      report.push({ id: sealed.id, outcome: 'rejected', reasons: [`Immutable version collision for ${sealed.seriesId} v${sealed.version}.`] });
      log = appendAuditEntry(log, {
        actorRole: role,
        action: 'version_collision_rejected',
        targetId: sealed.id,
        summary: `Rejected colliding payload for ${sealed.seriesId} v${sealed.version}.`,
        timestamp,
      });
      continue;
    }

    const activePrev = sameSeries
      .filter((r) => r.verificationStatus !== 'superseded')
      .sort((a, b) => compareSemver(b.version, a.version))[0];

    if (activePrev) {
      const cmp = compareSemver(sealed.version, activePrev.version);
      if (cmp < 0) {
        stats.rejected += 1;
        report.push({ id: sealed.id, outcome: 'rejected', reasons: [`Version regression: ${sealed.version} < ${activePrev.version}.`] });
        continue;
      }

      // Preserve prior snapshot in amendmentHistory and mark old record superseded
      const archiveEntry = {
        id: activePrev.id,
        version: activePrev.version,
        effectiveDate: activePrev.effectiveDate,
        archivedAt: timestamp || new Date().toISOString(),
        reason: `Superseded by ${sealed.id} (v${sealed.version}).`,
        snapshot: {
          workPeriod: activePrev.workPeriod || null,
          restorationDeadlineDate: activePrev.restorationObligation?.deadlineDate || null,
          verificationStatus: 'superseded',
          contentHash: activePrev.contentHash,
        },
      };

      const updatedOld = sealRecord({
        ...activePrev,
        verificationStatus: 'superseded',
        supersededBy: sealed.id,
      });

      const updatedNew = sealRecord({
        ...sealed,
        supersedesId: activePrev.id,
        amendmentHistory: [...(activePrev.amendmentHistory || []), archiveEntry],
      });

      working = working.map((r) => (r.id === activePrev.id ? updatedOld : r)).concat(updatedNew);
      stats.superseded += 1;
      report.push({ id: sealed.id, outcome: 'superseded', reasons: [`Updated ${activePrev.id} v${activePrev.version} -> v${sealed.version} with archived history.`] });
      log = appendAuditEntry(log, {
        actorRole: role,
        action: 'record_superseded',
        targetId: sealed.id,
        summary: `Ingested v${sealed.version}; archived ${activePrev.id} v${activePrev.version}.`,
        timestamp,
      });
    } else {
      working.push(sealed);
      stats.added += 1;
      report.push({ id: sealed.id, outcome: 'added', reasons: ['Validated new record added.'] });
      log = appendAuditEntry(log, {
        actorRole: role,
        action: 'record_added',
        targetId: sealed.id,
        summary: `Added validated record ${sealed.seriesId} v${sealed.version}.`,
        timestamp,
      });
    }
  }

  return { ok: true, records: working, auditLog: log, stats, report };
}

/**
 * Adds a PII-redacted reviewer note and optionally transitions verification status
 * with role gating and state-machine enforcement.
 */
export function applyReviewerAction(records, auditLog, { role, recordId, note, nextStatus, timestamp }) {
  if (!canReviewRecords(role)) {
    return {
      ok: false,
      error: 'Permission denied: reviewer or editor role required.',
      records,
      auditLog: appendAuditEntry(auditLog, {
        actorRole: role,
        action: 'review_denied',
        targetId: recordId,
        summary: 'Unauthorized review action blocked.',
        timestamp,
      }),
    };
  }

  const target = records.find((r) => r.id === recordId);
  if (!target) {
    return { ok: false, error: `Record "${recordId}" not found.`, records, auditLog };
  }

  const redaction = redactSensitiveText(note || '');
  if (!redaction.text.trim()) {
    return { ok: false, error: 'Reviewer note cannot be empty.', records, auditLog };
  }

  let updatedStatus = target.verificationStatus;
  if (nextStatus && nextStatus !== target.verificationStatus) {
    const allowed = ALLOWED_STATUS_TRANSITIONS[target.verificationStatus] || [];
    if (!allowed.includes(nextStatus)) {
      return {
        ok: false,
        error: `Transition from "${target.verificationStatus}" to "${nextStatus}" is not allowed.`,
        records,
        auditLog,
      };
    }
    updatedStatus = nextStatus;
  }

  const ts = timestamp || new Date().toISOString();
  const newNote = {
    id: `rn-${recordId}-${(target.reviewerNotes?.length || 0) + 1}`,
    role: normalizeRole(role),
    note: redaction.text.trim(),
    redacted: redaction.redacted,
    createdAt: ts,
  };

  const updatedRecord = sealRecord({
    ...target,
    verificationStatus: updatedStatus,
    lastVerifiedAt: updatedStatus === 'verified' ? ts : target.lastVerifiedAt,
    reviewerNotes: [...(target.reviewerNotes || []), newNote],
  });

  const nextRecords = records.map((r) => (r.id === recordId ? updatedRecord : r));
  const nextLog = appendAuditEntry(auditLog, {
    actorRole: role,
    action: nextStatus && nextStatus !== target.verificationStatus ? 'status_transition' : 'reviewer_note_added',
    targetId: recordId,
    summary:
      nextStatus && nextStatus !== target.verificationStatus
        ? `${target.verificationStatus} -> ${updatedStatus}: ${redaction.text.trim()}`
        : `Note added: ${redaction.text.trim()}`,
    timestamp: ts,
  });

  return { ok: true, records: nextRecords, auditLog: nextLog, redacted: redaction.redacted };
}

/**
 * Filters records by jurisdiction tier, health status, utility type, and search query.
 */
export function filterRecords(records, { tier = 'all', status = 'all', utility = 'all', query = '' } = {}, asOfIso) {
  const words = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return records
    .map((record) => ({ record, health: evaluateSourceHealth(record, asOfIso) }))
    .filter(({ record, health }) => {
      if (tier !== 'all' && JURISDICTION_TIERS.includes(tier) && record.jurisdictionTier !== tier) {
        return false;
      }
      if (status !== 'all') {
        if (status === 'needs_review') {
          if (!health.needsReview) return false;
        } else if (health.status !== status && record.verificationStatus !== status) {
          return false;
        }
      }
      if (utility !== 'all' && record.utilityType !== utility) {
        return false;
      }
      if (words.length > 0) {
        const haystack = [
          record.id,
          record.seriesId,
          record.title,
          record.summary,
          record.issuingAuthority,
          record.utilityOwner,
          record.utilityType,
          record.roadCorridor,
          record.jurisdictionTier,
          record.jurisdictionScope?.label,
          health.label,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!words.every((w) => haystack.includes(w))) return false;
      }
      return true;
    });
}
