/**
 * @file ingestion.js
 * @description Provenance validation, milestone-vs-completion comparison,
 * conflicting reopening notice detection, contractor change extraction,
 * source health evaluation, and outdated-record workflow for #5511.
 */

import {
  CLOSURE_REASONS,
  CLOSURE_SCOPES,
  CONFIDENCE_STATUSES,
  DATA_LAYERS,
  ENTITY_TYPES,
  LEGACY_SCHEMA_VERSION,
  OUTDATED_REPORT_STATUSES,
  PARK_AMENITIES,
  RETRIEVAL_STATUSES,
  SCHEMA_VERSION,
  diffCalendarDays,
  isValidIsoDate,
  isValidSemver,
  migrateLegacyRecord,
  parseTimestamp,
  validateOfficialUrl,
} from './schemas.js';
import {
  assertRoleAllowed,
  buildAuditEntry,
  detectPolicyViolations,
  findForbiddenKeys,
  normalizeRole,
  redactSensitiveText,
  sanitizeCitizenObservationPayload,
  sanitizeOutdatedReportPayload,
} from './privacy.js';

const MS_PER_DAY = 86_400_000;
export const REVIEW_SOON_DAYS = 120;
export const STALE_DAYS = 180;

const ALLOWED_OUTDATED_TRANSITIONS = Object.freeze({
  submitted: Object.freeze(['under_review', 'needs_official_source', 'rejected']),
  under_review: Object.freeze([
    'needs_official_source',
    'verified_update_queued',
    'rejected',
  ]),
  needs_official_source: Object.freeze([
    'under_review',
    'verified_update_queued',
    'rejected',
  ]),
  verified_update_queued: Object.freeze(['under_review']),
  rejected: Object.freeze(['under_review']),
});

export function validateProvenance(record) {
  const errors = [];
  const p = record?.provenance;
  if (!p || typeof p !== 'object') {
    errors.push('Missing provenance object.');
    return errors;
  }

  if (!String(p.sourceName || '').trim()) {
    errors.push('provenance.sourceName is required.');
  }

  if (record.dataLayer === 'official_record') {
    const urlCheck = validateOfficialUrl(p.sourceUrl);
    if (!urlCheck.valid) {
      errors.push(`provenance.sourceUrl: ${urlCheck.reason}`);
    }
  } else if (p.sourceUrl) {
    try {
      const parsed = new URL(String(p.sourceUrl));
      if (parsed.protocol !== 'https:') {
        errors.push('provenance.sourceUrl must use HTTPS when provided.');
      }
    } catch {
      errors.push('provenance.sourceUrl is malformed.');
    }
  }

  if (!isValidIsoDate(p.publishedAt)) {
    errors.push('provenance.publishedAt must be a valid ISO-8601 date.');
  }
  if (!isValidIsoDate(p.retrievedAt)) {
    errors.push('provenance.retrievedAt must be a valid ISO-8601 timestamp.');
  }
  if (!isValidIsoDate(p.reviewedAt)) {
    errors.push('provenance.reviewedAt must be a valid ISO-8601 date.');
  }

  const pubMs = parseTimestamp(p.publishedAt);
  const retMs = parseTimestamp(p.retrievedAt);
  if (pubMs !== null && retMs !== null && retMs < pubMs) {
    errors.push('provenance.retrievedAt cannot be earlier than provenance.publishedAt.');
  }

  if (!isValidSemver(p.documentVersion)) {
    errors.push('provenance.documentVersion must be a semantic version (x.y.z).');
  }
  if (!RETRIEVAL_STATUSES.includes(p.retrievalStatus)) {
    errors.push(`Invalid provenance.retrievalStatus: ${String(p.retrievalStatus)}.`);
  }

  return errors;
}

export function validateRecord(record) {
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], needsMigration: false };
  }

  const needsMigration = record.schemaVersion === LEGACY_SCHEMA_VERSION;
  if (!String(record.id || '').trim()) {
    errors.push('Record id is required.');
  }
  if (!ENTITY_TYPES.includes(record.entityType)) {
    errors.push(`Unsupported entityType: ${String(record.entityType)}.`);
  }
  if (record.schemaVersion !== SCHEMA_VERSION && !needsMigration) {
    errors.push(`Unsupported schemaVersion: ${String(record.schemaVersion)}.`);
  }
  if (!DATA_LAYERS.includes(record.dataLayer)) {
    errors.push(`Invalid dataLayer: ${String(record.dataLayer)}.`);
  }

  const forbidden = findForbiddenKeys(record);
  if (forbidden.length > 0) {
    errors.push(`Forbidden identity, child-image, security, or inference keys: ${forbidden.join(', ')}.`);
  }

  const policyViolations = detectPolicyViolations(JSON.stringify(record));
  if (policyViolations.length > 0) {
    errors.push(`Policy violation(s) detected: ${policyViolations.join(', ')}.`);
  }

  if (!needsMigration && record.entityType !== 'citizen_observation') {
    errors.push(...validateProvenance(record));
  }

  if (record.entityType === 'authority') {
    if (!String(record.name || '').trim()) errors.push('authority.name is required.');
    if (!String(record.jurisdiction || '').trim()) errors.push('authority.jurisdiction is required.');
  }

  if (record.entityType === 'park') {
    if (!String(record.parkName || '').trim()) errors.push('park.parkName is required.');
    if (!String(record.ward || '').trim()) errors.push('park.ward is required.');
    if (!String(record.municipality || '').trim()) errors.push('park.municipality is required.');
    if (!String(record.authorityId || '').trim()) errors.push('park.authorityId is required.');
  }

  if (record.entityType === 'closure_notice' && !needsMigration) {
    if (!String(record.parkId || '').trim()) errors.push('closure_notice.parkId is required.');
    if (!String(record.authorityId || '').trim()) errors.push('closure_notice.authorityId is required.');
    if (!String(record.noticeRef || '').trim()) errors.push('closure_notice.noticeRef is required.');
    if (!CLOSURE_SCOPES.includes(record.closureScope)) {
      errors.push(`Invalid closureScope: ${String(record.closureScope)}.`);
    }
    if (!CLOSURE_REASONS.includes(record.statedReasonCategory)) {
      errors.push(`Invalid statedReasonCategory: ${String(record.statedReasonCategory)}.`);
    }
    if (!String(record.statedReason || '').trim()) {
      errors.push('closure_notice.statedReason is required.');
    }
    if (
      record.expectedReopeningDate !== null &&
      record.expectedReopeningDate !== undefined &&
      !isValidIsoDate(record.expectedReopeningDate)
    ) {
      errors.push('closure_notice.expectedReopeningDate must be null or a valid ISO date.');
    }
    if (Array.isArray(record.affectedAmenities)) {
      const invalidAmenity = record.affectedAmenities.filter((a) => !PARK_AMENITIES.includes(a));
      if (invalidAmenity.length > 0) {
        errors.push(`Invalid affectedAmenities: ${invalidAmenity.join(', ')}.`);
      }
    }
  }

  if (record.entityType === 'contract' && !needsMigration) {
    if (!String(record.parkId || '').trim()) errors.push('contract.parkId is required.');
    if (!String(record.contractRef || '').trim()) errors.push('contract.contractRef is required.');
    if (!String(record.contractorName || '').trim()) {
      errors.push('contract.contractorName is required.');
    }
    if (!isValidIsoDate(record.originalCompletionDate)) {
      errors.push('contract.originalCompletionDate must be a valid ISO date.');
    }
    if (Array.isArray(record.revisedCompletionDates)) {
      record.revisedCompletionDates.forEach((rev, idx) => {
        if (!isValidIsoDate(rev.date)) {
          errors.push(`contract.revisedCompletionDates[${idx}].date must be a valid ISO date.`);
        }
        if (!String(rev.noticeRef || '').trim()) {
          errors.push(`contract.revisedCompletionDates[${idx}].noticeRef is required.`);
        }
      });
    }
  }

  if (record.entityType === 'work_order' && !needsMigration) {
    if (!String(record.parkId || '').trim()) errors.push('work_order.parkId is required.');
    if (!String(record.contractId || '').trim()) errors.push('work_order.contractId is required.');
    if (!String(record.workOrderRef || '').trim()) {
      errors.push('work_order.workOrderRef is required.');
    }
    if (!Array.isArray(record.announcedMilestones) || record.announcedMilestones.length === 0) {
      errors.push('work_order.announcedMilestones must include at least one milestone.');
    }
  }

  if (record.entityType === 'completion_notice' && !needsMigration) {
    if (!String(record.parkId || '').trim()) errors.push('completion_notice.parkId is required.');
    if (!String(record.contractId || '').trim()) {
      errors.push('completion_notice.contractId is required.');
    }
    if (!String(record.noticeRef || '').trim()) {
      errors.push('completion_notice.noticeRef is required.');
    }
    if (!isValidIsoDate(record.issuedDate)) {
      errors.push('completion_notice.issuedDate must be a valid ISO date.');
    }
  }

  if (record.entityType === 'citizen_observation') {
    if (record.dataLayer !== 'citizen_observation') {
      errors.push('citizen_observation records must stay in citizen_observation dataLayer.');
    }
    if (record.verifiedOfficial !== false) {
      errors.push('citizen_observation records must set verifiedOfficial: false.');
    }
    if (!String(record.parkId || '').trim()) errors.push('citizen_observation.parkId is required.');
    if (!String(record.safeLocationNote || '').trim()) {
      errors.push('citizen_observation.safeLocationNote is required.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    needsMigration,
  };
}

/**
 * Evaluates source freshness and provenance completeness for a record.
 */
export function evaluateSourceHealth(record, options = {}) {
  const nowMs = parseTimestamp(options.now || new Date().toISOString()) ?? Date.now();
  const conflictNoticeIds = options.conflictNoticeIds || new Set();
  const p = record?.provenance;

  if (!p) {
    return {
      state: 'missing_provenance',
      ageDays: null,
      reasons: ['Provenance metadata is missing.'],
    };
  }

  const reasons = [];
  if (p.retrievalStatus === 'unavailable' || p.retrievalStatus === 'withdrawn') {
    reasons.push(`Official source status is "${p.retrievalStatus}".`);
  }
  if (record.dataLayer === 'official_record' && !validateOfficialUrl(p.sourceUrl).valid) {
    reasons.push('Missing verified .gov.in / .nic.in official source link.');
  }
  if (conflictNoticeIds.has(record.id)) {
    reasons.push('Active conflicting official reopening or status notices exist for this park.');
  }

  const reviewedMs = parseTimestamp(p.reviewedAt);
  const ageDays =
    reviewedMs !== null ? Math.max(0, Math.floor((nowMs - reviewedMs) / MS_PER_DAY)) : null;

  if (ageDays === null) {
    reasons.push('Missing reviewedAt date.');
  } else if (ageDays > STALE_DAYS) {
    reasons.push(`Last reviewed ${ageDays} days ago (exceeds ${STALE_DAYS}-day threshold).`);
  } else if (ageDays > REVIEW_SOON_DAYS) {
    reasons.push(`Reviewed ${ageDays} days ago (review due soon).`);
  }

  let state = 'healthy';
  if (
    !p.sourceName ||
    !isValidIsoDate(p.publishedAt) ||
    (record.dataLayer === 'official_record' && !validateOfficialUrl(p.sourceUrl).valid)
  ) {
    state = 'missing_provenance';
  } else if (conflictNoticeIds.has(record.id)) {
    state = 'conflicting';
  } else if (p.retrievalStatus === 'unavailable' || p.retrievalStatus === 'withdrawn') {
    state = 'unavailable';
  } else if (ageDays === null || ageDays > STALE_DAYS) {
    state = 'stale';
  } else if (ageDays > REVIEW_SOON_DAYS) {
    state = 'review_due_soon';
  }

  return {
    state,
    ageDays,
    reasons,
  };
}

/**
 * Detects conflicting non-superseded official closure / reopening notices for the same park.
 */
export function detectConflictingReopeningNotices(closureNotices = []) {
  const activeByPark = new Map();

  const supersededIds = new Set(
    closureNotices.map((n) => n.supersedesNoticeId).filter(Boolean),
  );

  for (const notice of closureNotices) {
    if (!notice || notice.entityType !== 'closure_notice') continue;
    if (notice.provenance?.supersededBy || supersededIds.has(notice.id)) continue;
    if (notice.provenance?.retrievalStatus === 'withdrawn') continue;

    if (!activeByPark.has(notice.parkId)) {
      activeByPark.set(notice.parkId, []);
    }
    activeByPark.get(notice.parkId).push(notice);
  }

  const conflicts = [];
  for (const [parkId, notices] of activeByPark.entries()) {
    if (notices.length < 2) continue;
    const reopeningDates = new Set(
      notices.map((n) => (n.expectedReopeningDate ? n.expectedReopeningDate : 'UNPUBLISHED')),
    );
    const scopes = new Set(notices.map((n) => n.closureScope));

    if (reopeningDates.size > 1 || scopes.size > 1) {
      conflicts.push({
        parkId,
        type: reopeningDates.size > 1 ? 'conflicting_reopening_dates' : 'conflicting_closure_scope',
        notices: notices.map((n) => ({
          noticeId: n.id,
          noticeRef: n.noticeRef,
          closureScope: n.closureScope,
          expectedReopeningDate: n.expectedReopeningDate ?? null,
          publishedAt: n.provenance?.publishedAt || '',
          sourceName: n.provenance?.sourceName || '',
          sourceUrl: n.provenance?.sourceUrl || '',
        })),
        summary: `Conflicting active official notices found (${notices.map((n) => n.noticeRef).join(' vs ')}). Displayed side-by-side without guessing.`,
      });
    }
  }

  return conflicts;
}

/**
 * Extracts contractor assignment and reassignment history across contracts for a park.
 */
export function extractContractorChanges(contracts = []) {
  const changes = [];
  for (const contract of contracts) {
    const history = Array.isArray(contract.contractorHistory) ? contract.contractorHistory : [];
    if (history.length > 1) {
      changes.push({
        contractId: contract.id,
        contractRef: contract.contractRef,
        parkId: contract.parkId,
        initialContractor: history[0].contractorName,
        currentContractor: history[history.length - 1].contractorName,
        changeCount: history.length - 1,
        entries: history,
      });
    }
  }
  return changes;
}

/**
 * Compares announced work-order milestones against published completion records
 * without inferring contractor breach or misappropriation from schedule variance alone.
 */
export function compareMilestonesAndCompletions({
  contracts = [],
  workOrders = [],
  completionNotices = [],
  referenceDate = '2026-12-25',
}) {
  const contractById = new Map(contracts.map((c) => [c.id, c]));
  const completionByMilestone = new Map();

  for (const comp of completionNotices) {
    for (const mId of comp.completedMilestoneIds || []) {
      completionByMilestone.set(mId, comp);
    }
  }

  const comparisons = [];
  for (const wo of workOrders) {
    const contract = contractById.get(wo.contractId) || null;
    for (const milestone of wo.announcedMilestones || []) {
      const comp = completionByMilestone.get(milestone.id) || null;
      const effectiveTarget = milestone.revisedDate || milestone.targetDate;
      const varianceDays = comp
        ? diffCalendarDays(milestone.targetDate, comp.issuedDate)
        : milestone.revisedDate
          ? diffCalendarDays(milestone.targetDate, milestone.revisedDate)
          : diffCalendarDays(milestone.targetDate, referenceDate) > 0
            ? diffCalendarDays(milestone.targetDate, referenceDate)
            : 0;

      let comparisonStatus = 'in_progress_within_target';
      if (comp) {
        comparisonStatus =
          (varianceDays ?? 0) > 0 || Boolean(milestone.revisedDate)
            ? 'completed_after_revision'
            : 'completed_as_scheduled';
      } else if (milestone.revisedDate) {
        comparisonStatus = 'schedule_revised_pending';
      } else {
        const daysPastOriginal = diffCalendarDays(milestone.targetDate, referenceDate);
        if (daysPastOriginal !== null && daysPastOriginal > 0) {
          comparisonStatus = 'past_original_target_no_completion';
        }
      }

      comparisons.push({
        layer: 'derived_comparison',
        parkId: wo.parkId,
        workOrderId: wo.id,
        workOrderRef: wo.workOrderRef,
        contractId: wo.contractId,
        contractRef: contract?.contractRef || 'Unknown',
        contractorName: contract?.contractorName || 'Not listed',
        milestoneId: milestone.id,
        title: milestone.title,
        originalTargetDate: milestone.targetDate,
        revisedTargetDate: milestone.revisedDate || null,
        revisionNoticeRef: milestone.revisionNoticeRef || null,
        completionNoticeId: comp?.id || null,
        completionNoticeRef: comp?.noticeRef || null,
        completionIssuedDate: comp?.issuedDate || null,
        completionScope: comp?.scopeCovered || null,
        completionSourceUrl: comp?.provenance?.sourceUrl || null,
        effectiveTargetDate: effectiveTarget,
        varianceDays,
        comparisonStatus,
        breachInferred: false,
        inferencePolicyNote:
          'Schedule variance is a factual milestone-vs-completion date comparison only; contractor breach or misappropriation is never inferred from variance alone.',
      });
    }
  }

  return comparisons;
}

/**
 * Computes park-level confidence & verification status from official provenance and conflicts.
 */
export function deriveParkConfidenceStatus({
  closureNotices = [],
  contracts = [],
  conflicts = [],
  healthStates = [],
}) {
  if (conflicts.length > 0) return 'conflicting_official';
  if (healthStates.includes('unavailable') || healthStates.includes('missing_provenance')) {
    return 'source_unavailable';
  }
  if (healthStates.includes('stale')) {
    return 'stale_record';
  }

  const activeNotices = closureNotices.filter((n) => !n.provenance?.supersededBy);
  const hasUnpublishedReopening = activeNotices.some(
    (n) => n.closureScope !== 'open' && !n.expectedReopeningDate,
  );
  if (hasUnpublishedReopening) {
    return 'expected_date_unpublished';
  }

  const hasRevisedSchedule = contracts.some(
    (c) => Array.isArray(c.revisedCompletionDates) && c.revisedCompletionDates.length > 0,
  );
  if (hasRevisedSchedule) {
    return 'official_revised';
  }

  return CONFIDENCE_STATUSES.includes('verified_official') ? 'verified_official' : 'verified_official';
}

export function createCitizenObservation(payload, options = {}) {
  const check = sanitizeCitizenObservationPayload(payload);
  if (!check.valid) {
    return { ok: false, errors: check.errors, observation: null, auditEntry: null };
  }

  const createdAt = options.now || new Date().toISOString();
  const observation = {
    id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    entityType: 'citizen_observation',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'citizen_observation',
    verifiedOfficial: false,
    confidenceStatus: 'unverified_citizen_observation',
    ...check.sanitized,
    createdAt,
  };

  const auditEntry = buildAuditEntry({
    actorRole: options.actorRole || 'public_viewer',
    action: 'citizen_observation_logged',
    targetId: observation.id,
    summary: `Logged privacy-safe citizen observation for park ${observation.parkId} (${observation.redactionsApplied} redaction(s)).`,
    timestamp: createdAt,
  });

  return { ok: true, errors: [], observation, auditEntry };
}

export function createOutdatedRecordReport(payload, options = {}) {
  const check = sanitizeOutdatedReportPayload(payload);
  if (!check.valid) {
    return { ok: false, errors: check.errors, report: null, auditEntry: null };
  }

  const createdAt = options.now || new Date().toISOString();
  const report = {
    id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    dataLayer: 'citizen_observation',
    verifiedOfficial: false,
    status: 'submitted',
    ...check.sanitized,
    submittedAt: createdAt,
    updatedAt: createdAt,
    reviewerNotes: [],
  };

  const auditEntry = buildAuditEntry({
    actorRole: options.actorRole || 'public_viewer',
    action: 'outdated_record_reported',
    targetId: report.id,
    summary: `Queued outdated-record report (${report.category}) for park ${report.parkId}.`,
    timestamp: createdAt,
  });

  return { ok: true, errors: [], report, auditEntry };
}

export function transitionOutdatedReportStatus(report, nextStatus, options = {}) {
  const role = normalizeRole(options.actorRole);
  if (nextStatus === 'verified_update_queued') {
    assertRoleAllowed(role, 'verify_outdated_report');
  } else {
    assertRoleAllowed(role, 'triage_outdated_report');
  }

  if (!OUTDATED_REPORT_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid outdated report status: ${nextStatus}`);
  }
  const allowed = ALLOWED_OUTDATED_TRANSITIONS[report.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Transition from "${report.status}" to "${nextStatus}" is not allowed.`);
  }

  const cleanNote = redactSensitiveText(options.note || '').text;
  if (detectPolicyViolations(cleanNote).length > 0) {
    throw new Error('Reviewer note violates privacy, safety, or non-inference policy.');
  }
  if (nextStatus === 'verified_update_queued' && !report.officialNoticeUrl && !options.officialNoticeUrl) {
    throw new Error('Cannot verify record update without an HTTPS official notice URL.');
  }

  const updatedAt = options.now || new Date().toISOString();
  const updated = {
    ...report,
    status: nextStatus,
    officialNoticeUrl: options.officialNoticeUrl || report.officialNoticeUrl,
    updatedAt,
    reviewerNotes: [
      ...(report.reviewerNotes || []),
      {
        at: updatedAt,
        actorRole: role,
        status: nextStatus,
        note: cleanNote || `Moved to ${nextStatus}.`,
      },
    ],
  };

  const auditEntry = buildAuditEntry({
    actorRole: role,
    action: `outdated_report_${nextStatus}`,
    targetId: report.id,
    summary: `Outdated report ${report.id} moved from ${report.status} to ${nextStatus}.`,
    timestamp: updatedAt,
  });

  return { report: updated, auditEntry };
}

export function ingestParkBatch(existingRecords = [], incomingRecords = [], options = {}) {
  const role = normalizeRole(options.actorRole);
  assertRoleAllowed(role, 'run_ingestion_batch');

  const now = options.now || new Date().toISOString();
  const byId = new Map(existingRecords.map((r) => [r.id, r]));
  const accepted = [];
  const migrated = [];
  const rejected = [];

  for (const raw of incomingRecords) {
    let candidate = raw;
    let wasMigrated = false;

    if (raw?.schemaVersion === LEGACY_SCHEMA_VERSION) {
      try {
        candidate = migrateLegacyRecord(raw);
        wasMigrated = true;
      } catch (err) {
        rejected.push({ id: raw?.id || '(unknown)', errors: [err.message] });
        continue;
      }
    }

    const check = validateRecord(candidate);
    if (!check.valid) {
      rejected.push({ id: candidate?.id || '(unknown)', errors: check.errors });
      continue;
    }

    byId.set(candidate.id, candidate);
    accepted.push(candidate.id);
    if (wasMigrated) migrated.push(candidate.id);
  }

  const updatedRecords = Array.from(byId.values());
  const auditEntry = buildAuditEntry({
    actorRole: role,
    action: 'ingestion_batch_run',
    targetId: `batch-${accepted.length}`,
    summary: `Ingested ${accepted.length} record(s) (${migrated.length} migrated), rejected ${rejected.length}.`,
    timestamp: now,
  });

  return {
    records: updatedRecords,
    report: {
      acceptedCount: accepted.length,
      migratedCount: migrated.length,
      rejectedCount: rejected.length,
      accepted,
      migrated,
      rejected,
    },
    auditEntry,
  };
}
