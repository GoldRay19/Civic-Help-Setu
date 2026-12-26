/**
 * @file ingestion.js
 * @description Validated ingestion pipeline, deterministic deduplication (preserving version
 * history), source-health checks, cross-source conflict detection, and role-gated public
 * correction queue lifecycle for the Public Municipal Public Housing Common Area Repair
 * Contract and Resident Notice Tracker (#5645).
 */

import {
  DATA_LAYERS,
  PROVENANCE_REQUIRED_FIELDS,
  SCHEMA_VERSION,
  isOfficialGovernmentUrl,
  migrateRecordToCurrentVersion,
  validateEntityRecord,
} from './schemas.js';
import {
  PERMISSIONS,
  assertPermission,
  redactSensitiveText,
  resolveRole,
} from './privacy.js';

export const REVIEW_WARNING_DAYS = 120;
export const REVIEW_STALE_DAYS = 180;

export const CORRECTION_STATUSES = Object.freeze([
  'pending_triage',
  'under_review',
  'needs_evidence',
  'verified_for_draft',
  'published_overlay',
  'rejected',
]);

export const CORRECTION_ALLOWED_TRANSITIONS = Object.freeze({
  pending_triage: Object.freeze(['under_review', 'needs_evidence', 'rejected']),
  under_review: Object.freeze(['verified_for_draft', 'needs_evidence', 'rejected']),
  needs_evidence: Object.freeze(['under_review', 'rejected']),
  verified_for_draft: Object.freeze(['published_overlay', 'rejected']),
  published_overlay: Object.freeze([]),
  rejected: Object.freeze(['under_review']),
});

/**
 * Lightweight deterministic FNV-1a 32-bit hash encoded in hex (browser + Node safe).
 */
function fnv1aHex(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * Computes a deterministic deduplication key combining entity type, logical identity, and
 * version so historical revisions are never collapsed or lost.
 */
export function computeRecordDedupeKey(record) {
  if (!record || typeof record !== 'object') return 'invalid';
  const entityType = record.entityType || 'unknown';
  const version =
    record.documentVersion ||
    record.recordVersion ||
    record.provenance?.documentVersion ||
    '1.0.0';
  const logicalKey =
    record.logicalSeriesId ||
    record.referenceNumber ||
    record.id ||
    `${record.authorityId || 'na'}:${record.title || 'untitled'}`;
  return `${entityType}::${String(logicalKey).trim().toLowerCase()}::${String(version).trim().toLowerCase()}`;
}

/**
 * Computes a deterministic content fingerprint ignoring volatile retrieval timestamps.
 */
export function computeContentFingerprint(record) {
  if (!record || typeof record !== 'object') return '00000000';
  const clone = JSON.parse(JSON.stringify(record));
  if (clone.provenance) {
    delete clone.provenance.retrievedAt;
  }
  return fnv1aHex(stableStringify(clone));
}

function daysBetween(olderIso, referenceIso) {
  const olderMs = Date.parse(olderIso);
  const refMs = Date.parse(referenceIso);
  if (Number.isNaN(olderMs) || Number.isNaN(refMs)) return null;
  return Math.floor((refMs - olderMs) / (24 * 60 * 60 * 1000));
}

/**
 * Evaluates source health for a single record against a reference ISO date.
 */
export function evaluateRecordHealth(record, { referenceDate = '2026-12-25' } = {}) {
  const prov = record?.provenance;
  if (!prov || typeof prov !== 'object') {
    return {
      healthState: 'missing_provenance',
      ageDays: null,
      reviewWarning: false,
      reasons: ['Missing provenance metadata block.'],
    };
  }

  const missingFields = PROVENANCE_REQUIRED_FIELDS.filter(
    (field) => typeof prov[field] !== 'string' || !prov[field].trim()
  );
  if (missingFields.length > 0) {
    return {
      healthState: 'missing_provenance',
      ageDays: null,
      reviewWarning: false,
      reasons: [`Missing provenance field(s): ${missingFields.join(', ')}.`],
    };
  }

  if (record.dataLayer === 'official' && !isOfficialGovernmentUrl(prov.sourceUrl)) {
    return {
      healthState: 'missing_provenance',
      ageDays: null,
      reviewWarning: false,
      reasons: ['Official source URL is not an HTTPS .gov.in or .nic.in address.'],
    };
  }

  if (prov.availability === 'unavailable') {
    return {
      healthState: 'unavailable',
      ageDays: daysBetween(prov.reviewedAt, referenceDate),
      reviewWarning: false,
      reasons: [
        prov.availabilityNote ||
          'Source document was unreachable or withdrawn at last retrieval; last verified snapshot retained.',
      ],
    };
  }

  const ageDays = daysBetween(prov.reviewedAt, referenceDate);
  if (ageDays !== null && ageDays > REVIEW_STALE_DAYS) {
    return {
      healthState: 'stale',
      ageDays,
      reviewWarning: true,
      reasons: [
        `Last reviewed ${ageDays} days ago (exceeds ${REVIEW_STALE_DAYS}-day stale threshold).`,
      ],
    };
  }

  if (ageDays !== null && ageDays > REVIEW_WARNING_DAYS) {
    return {
      healthState: 'healthy',
      ageDays,
      reviewWarning: true,
      reasons: [
        `Approaching review window (${ageDays} days since last review; stale after ${REVIEW_STALE_DAYS} days).`,
      ],
    };
  }

  return {
    healthState: 'healthy',
    ageDays,
    reviewWarning: false,
    reasons: ['Provenance verified within the current review cycle.'],
  };
}

/**
 * Detects cross-source conflicts across linked official documents (e.g. resident notice vs
 * repair contract / contract amendment / inspection record) and active project versions.
 * Always emits results tagged as `dataLayer: 'derived'`.
 */
export function detectCrossSourceConflicts(records = []) {
  const conflicts = [];
  const officialRecords = records.filter((r) => r && r.dataLayer === 'official');

  // 1. Project-scoped document vs document disagreements (budget, completion date, contractor)
  const docsByProject = new Map();
  for (const rec of officialRecords) {
    if (rec.entityType !== 'document' || rec.supersededBy) continue;
    if (!docsByProject.has(rec.projectId)) docsByProject.set(rec.projectId, []);
    docsByProject.get(rec.projectId).push(rec);
  }

  for (const [projectId, docs] of docsByProject.entries()) {
    const activeDocs = docs.filter((d) => d.isCurrent !== false);
    if (activeDocs.length < 2) continue;

    const budgets = activeDocs
      .filter((d) => typeof d.disclosedBudgetInr === 'number')
      .map((d) => ({ id: d.id, kind: d.documentKind, value: d.disclosedBudgetInr, ref: d.referenceNumber }));
    if (new Set(budgets.map((b) => b.value)).size > 1) {
      conflicts.push({
        conflictId: `conflict-budget-${projectId}`,
        dataLayer: 'derived',
        projectId,
        field: 'disclosedBudgetInr',
        severity: 'high',
        summary: `Active official documents for ${projectId} report different approved repair budgets.`,
        evidence: budgets,
      });
    }

    const completions = activeDocs
      .filter((d) => typeof d.disclosedCompletionDate === 'string' && d.disclosedCompletionDate.trim())
      .map((d) => ({ id: d.id, kind: d.documentKind, value: d.disclosedCompletionDate, ref: d.referenceNumber }));
    if (new Set(completions.map((c) => c.value)).size > 1) {
      conflicts.push({
        conflictId: `conflict-completion-${projectId}`,
        dataLayer: 'derived',
        projectId,
        field: 'disclosedCompletionDate',
        severity: 'medium',
        summary: `Active official documents for ${projectId} cite conflicting planned completion dates.`,
        evidence: completions,
      });
    }

    const contractors = activeDocs
      .filter((d) => typeof d.contractorName === 'string' && d.contractorName.trim())
      .map((d) => ({ id: d.id, kind: d.documentKind, value: d.contractorName.trim(), ref: d.referenceNumber }));
    if (new Set(contractors.map((c) => c.value.toLowerCase())).size > 1) {
      conflicts.push({
        conflictId: `conflict-contractor-${projectId}`,
        dataLayer: 'derived',
        projectId,
        field: 'contractorName',
        severity: 'high',
        summary: `Active official documents for ${projectId} list different contractor names.`,
        evidence: contractors,
      });
    }
  }

  // 2. Same logicalSeriesId with two current project records disagreeing on key fields
  const projectsBySeries = new Map();
  for (const rec of officialRecords) {
    if (rec.entityType !== 'project' || rec.isCurrent === false) continue;
    if (!projectsBySeries.has(rec.logicalSeriesId)) projectsBySeries.set(rec.logicalSeriesId, []);
    projectsBySeries.get(rec.logicalSeriesId).push(rec);
  }

  for (const [seriesId, projects] of projectsBySeries.entries()) {
    if (projects.length < 2) continue;
    if (new Set(projects.map((p) => p.approvedBudgetInr)).size > 1) {
      conflicts.push({
        conflictId: `conflict-series-budget-${seriesId}`,
        dataLayer: 'derived',
        projectId: projects[0].id,
        logicalSeriesId: seriesId,
        field: 'approvedBudgetInr',
        severity: 'high',
        summary: `Multiple active project records in series ${seriesId} disagree on approved budget.`,
        evidence: projects.map((p) => ({
          id: p.id,
          kind: 'project',
          value: p.approvedBudgetInr,
          ref: `v${p.recordVersion}`,
        })),
      });
    }
  }

  return conflicts;
}

/**
 * Computes a complete source-health overview across a set of records.
 */
export function buildSourceHealthReport(records = [], { referenceDate = '2026-12-25' } = {}) {
  const conflicts = detectCrossSourceConflicts(records);
  const conflictedProjectIds = new Set(conflicts.map((c) => c.projectId));

  const counts = {
    total: 0,
    healthy: 0,
    reviewWarning: 0,
    stale: 0,
    conflicting: 0,
    unavailable: 0,
    missing_provenance: 0,
  };

  const byRecordId = {};

  for (const record of records) {
    if (!record || record.dataLayer === 'public_submission') continue;
    counts.total += 1;
    const base = evaluateRecordHealth(record, { referenceDate });
    const isConflicted =
      (record.entityType === 'project' && conflictedProjectIds.has(record.id)) ||
      (record.entityType === 'document' && conflictedProjectIds.has(record.projectId));

    const effectiveState =
      base.healthState === 'missing_provenance' || base.healthState === 'unavailable'
        ? base.healthState
        : isConflicted
          ? 'conflicting'
          : base.healthState;

    if (effectiveState === 'healthy') counts.healthy += 1;
    if (effectiveState === 'stale') counts.stale += 1;
    if (effectiveState === 'conflicting') counts.conflicting += 1;
    if (effectiveState === 'unavailable') counts.unavailable += 1;
    if (effectiveState === 'missing_provenance') counts.missing_provenance += 1;
    if (base.reviewWarning) counts.reviewWarning += 1;

    byRecordId[record.id] = {
      ...base,
      healthState: effectiveState,
      hasConflict: isConflicted,
    };
  }

  return {
    dataLayer: 'derived',
    referenceDate,
    schemaVersion: SCHEMA_VERSION,
    counts,
    conflicts,
    byRecordId,
  };
}

/**
 * Validates, migrates (v0.9.0 -> v1.0.0), deduplicates, and checks health for an incoming
 * batch of records while preserving version history.
 */
export function ingestRecordBatch(
  incomingRecords = [],
  {
    existingRecords = [],
    role = 'editor',
    requirePermission = false,
    referenceDate = '2026-12-25',
  } = {}
) {
  if (requirePermission) {
    assertPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);
  }

  const seenFingerprints = new Map();
  const seenSeries = new Set();

  for (const existing of existingRecords) {
    const key = computeRecordDedupeKey(existing);
    seenFingerprints.set(key, computeContentFingerprint(existing));
    if (existing.logicalSeriesId) seenSeries.add(`${existing.entityType}::${existing.logicalSeriesId}`);
  }

  const accepted = [];
  const versionUpdates = [];
  const migrated = [];
  const duplicates = [];
  const rejected = [];

  for (let i = 0; i < incomingRecords.length; i += 1) {
    const raw = incomingRecords[i];
    const migration = migrateRecordToCurrentVersion(raw);
    if (!migration.ok) {
      rejected.push({ index: i, id: raw?.id || null, errors: [migration.error] });
      continue;
    }

    const candidate = migration.record;
    const validation = validateEntityRecord(candidate);
    if (!validation.valid) {
      rejected.push({ index: i, id: candidate.id || null, errors: validation.errors });
      continue;
    }

    const dedupeKey = computeRecordDedupeKey(candidate);
    const fingerprint = computeContentFingerprint(candidate);

    if (seenFingerprints.has(dedupeKey) && seenFingerprints.get(dedupeKey) === fingerprint) {
      duplicates.push({
        index: i,
        id: candidate.id,
        dedupeKey,
        reason: 'Exact duplicate record (matching logical key, version, and content fingerprint).',
      });
      continue;
    }

    const seriesKey = candidate.logicalSeriesId
      ? `${candidate.entityType}::${candidate.logicalSeriesId}`
      : null;
    const isVersionUpdate = Boolean(
      (seenFingerprints.has(dedupeKey) && seenFingerprints.get(dedupeKey) !== fingerprint) ||
        (seriesKey && seenSeries.has(seriesKey))
    );

    const health = evaluateRecordHealth(candidate, { referenceDate });
    const entry = {
      record: candidate,
      dedupeKey,
      fingerprint,
      health,
      warnings: validation.warnings,
      migratedFromVersion: migration.migrated ? candidate.migratedFromVersion : null,
    };

    if (migration.migrated) migrated.push(candidate.id);
    if (isVersionUpdate) {
      versionUpdates.push(entry);
    }
    accepted.push(entry);

    seenFingerprints.set(dedupeKey, fingerprint);
    if (seriesKey) seenSeries.add(seriesKey);
  }

  return {
    summary: {
      received: incomingRecords.length,
      accepted: accepted.length,
      versionUpdates: versionUpdates.length,
      migrated: migrated.length,
      duplicates: duplicates.length,
      rejected: rejected.length,
    },
    accepted,
    versionUpdates,
    migrated,
    duplicates,
    rejected,
    healthReport: buildSourceHealthReport(
      [...existingRecords, ...accepted.map((a) => a.record)],
      { referenceDate }
    ),
  };
}

/**
 * Creates a sanitized public correction / common-area defect notice submission.
 * Always stored strictly in `dataLayer: 'public_submission'` with `isOfficialFinding: false`.
 */
export function createCorrectionSubmission(input = {}, { nowIso = new Date().toISOString() } = {}) {
  const errors = [];
  const submissionType = input.submissionType || 'record_correction';
  const validTypes = [
    'record_correction',
    'stale_notice_flag',
    'conflict_report',
    'unavailable_link_report',
    'unverified_common_area_defect',
  ];
  if (!validTypes.includes(submissionType)) {
    errors.push(`Invalid submissionType "${submissionType}".`);
  }

  if (!input.housingBlock || typeof input.housingBlock !== 'string' || !input.housingBlock.trim()) {
    errors.push('Public housing block / estate identifier is required.');
  }

  const sanitizedSummary = redactSensitiveText(input.summary || '');
  if (!sanitizedSummary.text || sanitizedSummary.text.length < 15) {
    errors.push('Please provide at least 15 characters describing the public common-area record or issue.');
  }

  const sanitizedRef = redactSensitiveText(input.officialReferenceUrl || '');
  const sanitizedNote = redactSensitiveText(input.referenceCitation || '');

  if (errors.length > 0) {
    return { ok: false, errors, submission: null };
  }

  const id = `SUB-${fnv1aHex(`${input.housingBlock}-${sanitizedSummary.text}-${nowIso}`).toUpperCase()}`;
  const submission = {
    id,
    entityType: 'status',
    schemaVersion: SCHEMA_VERSION,
    dataLayer: 'public_submission',
    isOfficialFinding: false,
    verifiedFinding: false,
    submissionType,
    targetEntityId: input.targetEntityId || null,
    housingBlock: redactSensitiveText(input.housingBlock).text,
    commonAreaLabel: redactSensitiveText(input.commonAreaLabel || 'General common area').text,
    summary: sanitizedSummary.text,
    referenceCitation: sanitizedNote.text,
    officialReferenceUrl:
      sanitizedRef.text && isOfficialGovernmentUrl(sanitizedRef.text) ? sanitizedRef.text : '',
    redactionsApplied: [
      ...sanitizedSummary.redactions,
      ...sanitizedNote.redactions,
    ],
    queueStatus: 'pending_triage',
    provenance: {
      sourceName: 'Public Submission Queue (Unverified)',
      sourceUrl: '',
      publishedAt: nowIso.slice(0, 10),
      retrievedAt: nowIso,
      reviewedAt: '',
      documentVersion: '1.0.0',
    },
    auditTrail: [
      {
        at: nowIso,
        actorRole: 'public_viewer',
        fromStatus: null,
        toStatus: 'pending_triage',
        note: sanitizedSummary.wasRedacted
          ? 'Submission queued; resident identity / private unit details automatically redacted.'
          : 'Submission queued for editorial review (not treated as an official finding).',
      },
    ],
  };

  // Sanity guarantee: never violate layer separation
  if (!DATA_LAYERS.includes(submission.dataLayer) || submission.isOfficialFinding !== false) {
    return { ok: false, errors: ['Submission violated public-layer safety invariant.'], submission: null };
  }

  return { ok: true, errors: [], submission };
}

/**
 * Transitions a correction queue item using strict role-based permissions and state machine rules.
 */
export function transitionCorrectionStatus(
  submission,
  nextStatus,
  { role = 'public_viewer', note = '', nowIso = new Date().toISOString() } = {}
) {
  const effectiveRole = resolveRole(role);
  if (!submission || typeof submission !== 'object') {
    throw new Error('Invalid correction submission.');
  }
  if (!CORRECTION_STATUSES.includes(nextStatus)) {
    throw new Error(`Invalid target status "${nextStatus}".`);
  }

  const allowedNext = CORRECTION_ALLOWED_TRANSITIONS[submission.queueStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new Error(
      `Invalid workflow transition from "${submission.queueStatus}" to "${nextStatus}".`
    );
  }

  if (nextStatus === 'published_overlay') {
    assertPermission(effectiveRole, PERMISSIONS.PUBLISH_OVERLAY);
  } else if (nextStatus === 'verified_for_draft') {
    assertPermission(effectiveRole, PERMISSIONS.VERIFY_CORRECTION_FOR_DRAFT);
  } else {
    assertPermission(effectiveRole, PERMISSIONS.TRIAGE_CORRECTION);
  }

  const sanitizedNote = redactSensitiveText(note || '');
  return {
    ...submission,
    queueStatus: nextStatus,
    // Even after verification or overlay publication, the original public submission stays
    // strictly separated from official source records.
    dataLayer: 'public_submission',
    isOfficialFinding: false,
    auditTrail: [
      ...(Array.isArray(submission.auditTrail) ? submission.auditTrail : []),
      {
        at: nowIso,
        actorRole: effectiveRole,
        fromStatus: submission.queueStatus,
        toStatus: nextStatus,
        note:
          sanitizedNote.text ||
          `Transitioned from ${submission.queueStatus} to ${nextStatus} by ${effectiveRole}.`,
      },
    ],
  };
}
