/**
 * @file engine.js
 * @description Pure domain logic for source validation, staleness & conflict detection,
 * workflow transitions (milestones and correction reports), filtering, comparison, and
 * privacy-safe printable/text/JSON exports (#5456).
 */

import {
  DATA_LANES,
  DEFAULT_CHECKLIST_ITEMS,
  INSTRUMENT_TYPES,
  REFERENCE_DATE,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  maskReference,
  scanAndRedactSensitiveText,
  validateSafeHttpsUrl,
} from './privacy.js';

export const MILESTONE_STATUSES = Object.freeze([
  'not_started',
  'in_progress',
  'awaiting_authority',
  'blocked',
  'completed',
]);

export const MILESTONE_STATUS_LABELS = Object.freeze({
  not_started: 'Not Started',
  in_progress: 'In Progress',
  awaiting_authority: 'Awaiting Authority',
  blocked: 'Blocked / Missing Info',
  completed: 'Completed',
});

export const MILESTONE_TRANSITIONS = Object.freeze({
  not_started: ['in_progress', 'blocked'],
  in_progress: ['awaiting_authority', 'blocked', 'completed', 'not_started'],
  awaiting_authority: ['completed', 'blocked', 'in_progress'],
  blocked: ['in_progress', 'not_started'],
  completed: ['in_progress'],
});

export const OBSERVATION_STATUSES = Object.freeze([
  'reported',
  'pending_review',
  'corroborated_needs_catalog_update',
  'dismissed',
]);

export const OBSERVATION_STATUS_LABELS = Object.freeze({
  reported: 'Reported (Unverified)',
  pending_review: 'Pending Review (Unverified)',
  corroborated_needs_catalog_update: 'Queued for Official Re-Verification',
  dismissed: 'Dismissed / Not Applicable',
});

export const OBSERVATION_TRANSITIONS = Object.freeze({
  reported: ['pending_review', 'dismissed'],
  pending_review: ['corroborated_needs_catalog_update', 'dismissed', 'reported'],
  corroborated_needs_catalog_update: ['pending_review', 'dismissed'],
  dismissed: ['pending_review'],
});

function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Compute day difference (referenceDate - dateStr).
 * @param {string} dateStr
 * @param {string} [referenceDate=REFERENCE_DATE]
 * @returns {number | null}
 */
export function daysSince(dateStr, referenceDate = REFERENCE_DATE) {
  const target = parseIsoDate(dateStr);
  const ref = parseIsoDate(referenceDate);
  if (!target || !ref) return null;
  return Math.floor((ref.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Validate an official source record for required provenance metadata, HTTPS URL,
 * valid ISO dates, staleness, and non-future dates.
 * @param {object} record
 * @param {object} [options]
 * @param {string} [options.referenceDate=REFERENCE_DATE]
 * @param {number} [options.staleAfterDays=STALE_AFTER_DAYS]
 * @returns {{ valid: boolean, errors: string[], warnings: string[], isStale: boolean, ageDays: number | null }}
 */
export function validateSourceRecord(record, options = {}) {
  const referenceDate = options.referenceDate || REFERENCE_DATE;
  const staleAfterDays =
    typeof options.staleAfterDays === 'number'
      ? options.staleAfterDays
      : STALE_AFTER_DAYS;

  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return {
      valid: false,
      errors: ['Source record must be an object.'],
      warnings: [],
      isStale: false,
      ageDays: null,
    };
  }

  const requiredTextFields = [
    ['sourceTitle', 'Official source title'],
    ['sourceUrl', 'Official source URL'],
    ['jurisdiction', 'Jurisdiction'],
    ['effectiveDate', 'Effective date'],
    ['lastVerifiedDate', 'Last-verified date'],
  ];

  for (const [key, label] of requiredTextFields) {
    if (typeof record[key] !== 'string' || !record[key].trim()) {
      errors.push(`${label} is required.`);
    }
  }

  if (typeof record.sourceUrl === 'string' && record.sourceUrl.trim()) {
    const urlCheck = validateSafeHttpsUrl(record.sourceUrl);
    if (!urlCheck.valid) {
      errors.push(urlCheck.error || 'Official source URL must use HTTPS.');
    }
  }

  if (Array.isArray(record.secondarySources)) {
    for (const sec of record.secondarySources) {
      const check = validateSafeHttpsUrl(sec?.url || '');
      if (!sec?.url || !check.valid) {
        warnings.push(
          `Secondary source "${sec?.title || 'unnamed'}" has an invalid or non-HTTPS URL.`,
        );
      }
    }
  }

  const effAge = record.effectiveDate
    ? daysSince(record.effectiveDate, referenceDate)
    : null;
  if (record.effectiveDate && effAge === null) {
    errors.push('Effective date must be a valid YYYY-MM-DD date.');
  } else if (effAge !== null && effAge < 0) {
    warnings.push('Effective date is in the future relative to the reference date.');
  }

  const pubAge = record.publicationDate
    ? daysSince(record.publicationDate, referenceDate)
    : null;
  if (record.publicationDate && pubAge === null) {
    warnings.push('Publication date is not a valid YYYY-MM-DD date.');
  }

  const ageDays = record.lastVerifiedDate
    ? daysSince(record.lastVerifiedDate, referenceDate)
    : null;
  let isStale = false;

  if (record.lastVerifiedDate && ageDays === null) {
    errors.push('Last-verified date must be a valid YYYY-MM-DD date.');
  } else if (ageDays !== null && ageDays < 0) {
    warnings.push('Last-verified date is in the future relative to the reference date.');
  } else if (ageDays !== null && ageDays > staleAfterDays) {
    isStale = true;
    warnings.push(
      `Last verified ${ageDays} days ago (exceeds ${staleAfterDays}-day freshness threshold).`,
    );
  }

  if (record.lane && record.lane !== DATA_LANES.OFFICIAL_VERIFIED) {
    errors.push('Only official_verified records may appear in the verified source lane.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    isStale,
    ageDays,
  };
}

/**
 * Detect conflicting records across the official catalog AND unverified user observations.
 * Flags:
 * - Official records explicitly marked `conflicting_notice` or carrying `conflictFlag`
 * - Multiple official records sharing the exact same boardCode + academicYear with differing sourceUrl/instrumentType
 * - Unverified user observations linked to a record that report `conflicting_notice` or `circular_updated`
 * @param {Array<object>} officialRecords
 * @param {Array<object>} [observations=[]]
 * @returns {Record<string, { hasConflict: boolean, reasons: string[], hasUnverifiedFlag: boolean }>}
 */
export function detectRecordConflicts(officialRecords = [], observations = []) {
  const result = {};

  const byBoardYear = new Map();
  for (const rec of officialRecords) {
    if (!rec?.id) continue;
    const reasons = [];
    if (rec.recordStatus === 'conflicting_notice' || rec.conflictFlag) {
      reasons.push(
        rec.conflictFlag ||
          'Official disclosure is flagged as conflicting or overlapping across authorities.',
      );
    }
    result[rec.id] = {
      hasConflict: reasons.length > 0,
      reasons,
      hasUnverifiedFlag: false,
    };

    const groupKey = `${(rec.boardCode || '').toLowerCase()}::${rec.academicYear || ''}`;
    if (!byBoardYear.has(groupKey)) byBoardYear.set(groupKey, []);
    byBoardYear.get(groupKey).push(rec);
  }

  for (const group of byBoardYear.values()) {
    if (group.length > 1) {
      const urls = new Set(group.map((r) => r.sourceUrl));
      const types = new Set(group.map((r) => r.instrumentType));
      if (urls.size > 1 || types.size > 1) {
        for (const rec of group) {
          result[rec.id].hasConflict = true;
          result[rec.id].reasons.push(
            `Multiple catalog records exist for ${rec.boardCode} (${rec.academicYear}) with differing source URLs or instrument types.`,
          );
        }
      }
    }
  }

  for (const obs of observations) {
    if (!obs?.recordId || !result[obs.recordId]) continue;
    if (obs.status === 'dismissed') continue;
    if (obs.category === 'conflicting_notice' || obs.category === 'circular_updated') {
      result[obs.recordId].hasUnverifiedFlag = true;
      result[obs.recordId].reasons.push(
        `Unverified user observation flagged "${obs.category.replace('_', ' ')}" — pending authority confirmation (not an official finding).`,
      );
    }
  }

  return result;
}

/**
 * Derive an accessible freshness/status badge descriptor for a board record.
 */
export function getRecordHealth(record, validation, conflictInfo) {
  if (!validation.valid) {
    return { id: 'invalid', label: 'Metadata Incomplete', tone: 'error' };
  }
  if (conflictInfo?.hasConflict) {
    return { id: 'conflicting', label: 'Conflicting / Overlap', tone: 'warn' };
  }
  if (validation.isStale) {
    return { id: 'stale', label: `Stale (${validation.ageDays}d old)`, tone: 'warn' };
  }
  if (conflictInfo?.hasUnverifiedFlag) {
    return {
      id: 'unverified_discrepancy',
      label: 'Unverified Report Open',
      tone: 'info',
    };
  }
  return { id: 'verified_current', label: 'Verified Current', tone: 'ok' };
}

/**
 * Filter official board records using accessible search and multi-facet filters.
 */
export function filterBoardRecords(records, filters = {}, options = {}) {
  const query = (filters.query || '').trim().toLowerCase();
  const jurisdictionScope = filters.jurisdictionScope || 'all';
  const instrumentType = filters.instrumentType || 'all';
  const healthFilter = filters.healthFilter || 'all';
  const conflicts = options.conflicts || {};
  const referenceDate = options.referenceDate || REFERENCE_DATE;

  return records.filter((rec) => {
    if (jurisdictionScope !== 'all' && rec.jurisdictionScope !== jurisdictionScope) {
      return false;
    }
    if (instrumentType !== 'all' && rec.instrumentType !== instrumentType) {
      return false;
    }

    const validation = validateSourceRecord(rec, { referenceDate });
    const conflictInfo = conflicts[rec.id] || {
      hasConflict: false,
      hasUnverifiedFlag: false,
    };
    const health = getRecordHealth(rec, validation, conflictInfo);

    if (healthFilter === 'verified_current' && health.id !== 'verified_current') {
      return false;
    }
    if (healthFilter === 'stale' && !validation.isStale) {
      return false;
    }
    if (
      healthFilter === 'conflicting' &&
      !conflictInfo.hasConflict &&
      !conflictInfo.hasUnverifiedFlag
    ) {
      return false;
    }

    if (query) {
      const instrumentLabel =
        INSTRUMENT_TYPES.find((t) => t.id === rec.instrumentType)?.label || '';
      const haystack = [
        rec.boardCode,
        rec.boardName,
        rec.jurisdiction,
        rec.ruleTitle,
        rec.classesCovered,
        rec.sourceTitle,
        rec.academicYear,
        rec.eligibilitySummary,
        rec.authorityOwnership?.issuingAuthority,
        rec.authorityOwnership?.nodalOffice,
        instrumentLabel,
        ...(rec.notices || []).map((n) => `${n.title} ${n.summary}`),
        ...(rec.processStages || []).map((s) => `${s.label} ${s.terminology}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Validate and perform a follow-up milestone status transition, recording history.
 * @returns {{ ok: boolean, milestone?: object, error?: string }}
 */
export function transitionMilestoneStatus(milestone, nextStatus, meta = {}) {
  if (!milestone || !MILESTONE_STATUSES.includes(nextStatus)) {
    return { ok: false, error: 'Invalid milestone or target status.' };
  }
  const current = milestone.status || 'not_started';
  if (current === nextStatus) {
    return { ok: true, milestone };
  }
  const allowed = MILESTONE_TRANSITIONS[current] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot transition milestone directly from "${MILESTONE_STATUS_LABELS[current]}" to "${MILESTONE_STATUS_LABELS[nextStatus]}".`,
    };
  }

  const rawReason = typeof meta.reason === 'string' ? meta.reason.trim() : '';
  const safeReason = scanAndRedactSensitiveText(rawReason).redacted;
  const timestamp = meta.timestamp || new Date().toISOString();
  const maskedAckRef =
    typeof meta.ackRef === 'string' && meta.ackRef.trim()
      ? maskReference(meta.ackRef)
      : milestone.maskedAckRef || '';

  const entry = {
    id: `ms-evt-${Date.now()}-${(milestone.history?.length || 0) + 1}`,
    at: timestamp,
    fromStatus: current,
    toStatus: nextStatus,
    actorRole: meta.actorRole || 'Resident (local device)',
    reason: safeReason || `Status updated to ${MILESTONE_STATUS_LABELS[nextStatus]}.`,
  };

  return {
    ok: true,
    milestone: {
      ...milestone,
      status: nextStatus,
      maskedAckRef,
      history: [...(milestone.history || []), entry],
    },
  };
}

/**
 * Create a validated, privacy-safe user correction / discrepancy report.
 * Always stored in DATA_LANES.USER_OBSERVATION and never labeled official.
 */
export function createCorrectionObservation(input, officialRecords = []) {
  const errors = {};
  const recordId = (input?.recordId || '').trim();
  const matchedRecord = officialRecords.find((r) => r.id === recordId);

  if (!matchedRecord) {
    errors.recordId = 'Select the official board record this observation refers to.';
  }

  const category = (input?.category || '').trim();
  if (!category) {
    errors.category = 'Choose an observation category.';
  }

  const rawSummary = (input?.summary || '').trim();
  if (rawSummary.length < 12) {
    errors.summary = 'Provide at least 12 characters describing the discrepancy or update.';
  }

  const urlValidation = validateSafeHttpsUrl(input?.sourceUrl || '');
  if (!urlValidation.valid) {
    errors.sourceUrl = urlValidation.error;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const scannedSummary = scanAndRedactSensitiveText(rawSummary);
  const now = input?.createdAt || new Date().toISOString();

  return {
    ok: true,
    sensitiveRedacted: scannedSummary.hasSensitive,
    sensitiveFindings: scannedSummary.findings,
    observation: {
      id: `obs-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      lane: DATA_LANES.USER_OBSERVATION,
      officialFinding: false,
      recordId: matchedRecord.id,
      boardCode: matchedRecord.boardCode,
      jurisdiction: matchedRecord.jurisdiction,
      category,
      summary: scannedSummary.redacted,
      citedUrl: urlValidation.normalized,
      status: 'reported',
      createdAt: now,
      history: [
        {
          id: `obs-evt-${Date.now()}-1`,
          at: now,
          fromStatus: null,
          toStatus: 'reported',
          actorRole: 'Resident observation (unverified)',
          reason: 'Initial correction/discrepancy report submitted locally.',
        },
      ],
    },
  };
}

/**
 * Transition an unverified user observation through allowed review states.
 */
export function transitionObservationStatus(observation, nextStatus, meta = {}) {
  if (!observation || !OBSERVATION_STATUSES.includes(nextStatus)) {
    return { ok: false, error: 'Invalid observation or target status.' };
  }
  const current = observation.status || 'reported';
  if (current === nextStatus) {
    return { ok: true, observation };
  }
  const allowed = OBSERVATION_TRANSITIONS[current] || [];
  if (!allowed.includes(nextStatus)) {
    return {
      ok: false,
      error: `Cannot transition observation directly from "${OBSERVATION_STATUS_LABELS[current]}" to "${OBSERVATION_STATUS_LABELS[nextStatus]}".`,
    };
  }
  const safeReason = scanAndRedactSensitiveText(meta.reason || '').redacted;
  const entry = {
    id: `obs-evt-${Date.now()}-${(observation.history?.length || 0) + 1}`,
    at: meta.timestamp || new Date().toISOString(),
    fromStatus: current,
    toStatus: nextStatus,
    actorRole: meta.actorRole || 'Local review',
    reason: safeReason || `Moved to ${OBSERVATION_STATUS_LABELS[nextStatus]}.`,
  };
  return {
    ok: true,
    observation: {
      ...observation,
      status: nextStatus,
      history: [...(observation.history || []), entry],
    },
  };
}

/**
 * Compute checklist completion stats.
 */
export function getChecklistProgress(completedIds = [], items = DEFAULT_CHECKLIST_ITEMS) {
  const total = items.length;
  const doneSet = new Set(completedIds);
  const completed = items.filter((item) => doneSet.has(item.id)).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, percent };
}

/**
 * Build a privacy-safe plain-text checklist and comparison summary for download/copy/print.
 * Private notes are EXCLUDED by default unless includePrivateNotes is explicitly true.
 */
export function buildTextExport({
  comparedRecords = [],
  checklistItems = DEFAULT_CHECKLIST_ITEMS,
  completedChecklistIds = [],
  milestones = [],
  observations = [],
  privateNotes = [],
  includePrivateNotes = false,
  referenceDate = REFERENCE_DATE,
}) {
  const doneSet = new Set(completedChecklistIds);
  const progress = getChecklistProgress(completedChecklistIds, checklistItems);
  const lines = [
    'PUBLIC SCHOOL SCHOLARSHIP & FEE WAIVER RULE COMPARISON',
    `Reference date: ${referenceDate}`,
    'NOTICE: Information & follow-up summary only. Does NOT replace the school, DEO/BEO, or examination board.',
    'PRIVACY: Masked by default. Never attach Aadhaar, PAN, bank account numbers, OTPs, or passwords.',
    `Private notes included: ${includePrivateNotes ? 'YES (user opted in — redacted)' : 'NO (excluded by default)'}`,
    '',
    '=== 1. VERIFIED OFFICIAL DISCLOSURES COMPARED ===',
  ];

  if (comparedRecords.length === 0) {
    lines.push('No education boards selected for comparison.');
  } else {
    for (const rec of comparedRecords) {
      const val = validateSourceRecord(rec, { referenceDate });
      const inst =
        INSTRUMENT_TYPES.find((t) => t.id === rec.instrumentType)?.label ||
        rec.instrumentType;
      lines.push(
        `- ${rec.boardCode} — ${rec.boardName} (${rec.jurisdiction})`,
        `  Instrument: ${inst} | Classes: ${rec.classesCovered}`,
        `  Version: ${rec.version} | Effective: ${rec.effectiveDate} | Last verified: ${rec.lastVerifiedDate}${val.isStale ? ' [STALE]' : ''}`,
        `  Source: ${rec.sourceTitle} — ${rec.sourceUrl}`,
        `  Authority: ${rec.authorityOwnership?.issuingAuthority || 'Not stated'}`,
        `  Fees/deadlines: Not stated in static catalog — verify active circular.`,
      );
    }
  }

  lines.push('', `=== 2. FOLLOW-UP CHECKLIST (${progress.completed}/${progress.total}, ${progress.percent}%) ===`);
  for (const item of checklistItems) {
    lines.push(`[${doneSet.has(item.id) ? 'x' : ' '}] (${item.category}) ${item.label}`);
  }

  lines.push('', '=== 3. FOLLOW-UP MILESTONES (LOCAL) ===');
  for (const ms of milestones) {
    lines.push(
      `- [${MILESTONE_STATUS_LABELS[ms.status] || ms.status}] ${ms.title} (Owner: ${ms.ownerRole})${ms.maskedAckRef ? ` | Ack: ${maskReference(ms.maskedAckRef)}` : ''}`,
    );
  }

  lines.push('', '=== 4. USER OBSERVATIONS (UNVERIFIED — NOT OFFICIAL FINDINGS) ===');
  if (observations.length === 0) {
    lines.push('No unverified user observations recorded.');
  } else {
    for (const obs of observations) {
      lines.push(
        `- [${OBSERVATION_STATUS_LABELS[obs.status] || obs.status}] ${obs.boardCode} (${obs.category}): ${scanAndRedactSensitiveText(obs.summary).redacted}${obs.citedUrl ? ` | Ref: ${obs.citedUrl}` : ''}`,
      );
    }
  }

  if (includePrivateNotes) {
    lines.push('', '=== 5. PRIVATE NOTES (DEVICE-ONLY, REDACTED) ===');
    if (privateNotes.length === 0) {
      lines.push('No private notes saved.');
    } else {
      for (const note of privateNotes) {
        lines.push(
          `- (${note.boardCode || 'General'}) ${scanAndRedactSensitiveText(note.text).redacted}`,
        );
      }
    }
  }

  return lines.join('\n');
}

/**
 * Build a structured JSON export keeping official, unverified, and private lanes distinct.
 */
export function buildJsonExport({
  comparedRecords = [],
  checklistItems = DEFAULT_CHECKLIST_ITEMS,
  completedChecklistIds = [],
  milestones = [],
  observations = [],
  privateNotes = [],
  includePrivateNotes = false,
  referenceDate = REFERENCE_DATE,
}) {
  const payload = {
    schemaVersion: '1.0',
    feature: 'public-school-scholarship-fee-waiver-comparison',
    exportedAt: new Date().toISOString(),
    referenceDate,
    disclaimer:
      'Guidance and follow-up record only. Does not replace responsible education authorities.',
    lanes: {
      [DATA_LANES.OFFICIAL_VERIFIED]: comparedRecords.map((rec) => ({
        id: rec.id,
        boardCode: rec.boardCode,
        boardName: rec.boardName,
        jurisdiction: rec.jurisdiction,
        instrumentType: rec.instrumentType,
        version: rec.version,
        academicYear: rec.academicYear,
        effectiveDate: rec.effectiveDate,
        lastVerifiedDate: rec.lastVerifiedDate,
        sourceTitle: rec.sourceTitle,
        sourceUrl: rec.sourceUrl,
        stale: validateSourceRecord(rec, { referenceDate }).isStale,
      })),
      [DATA_LANES.USER_OBSERVATION]: observations.map((obs) => ({
        id: obs.id,
        officialFinding: false,
        recordId: obs.recordId,
        boardCode: obs.boardCode,
        category: obs.category,
        status: obs.status,
        summary: scanAndRedactSensitiveText(obs.summary).redacted,
        citedUrl: obs.citedUrl || '',
        createdAt: obs.createdAt,
      })),
      [DATA_LANES.PRIVATE_NOTE]: includePrivateNotes
        ? privateNotes.map((n) => ({
            id: n.id,
            boardCode: n.boardCode || 'General',
            text: scanAndRedactSensitiveText(n.text).redacted,
            createdAt: n.createdAt,
          }))
        : [],
    },
    checklist: checklistItems.map((item) => ({
      id: item.id,
      category: item.category,
      label: item.label,
      completed: completedChecklistIds.includes(item.id),
    })),
    milestones: milestones.map((ms) => ({
      id: ms.id,
      title: ms.title,
      ownerRole: ms.ownerRole,
      status: ms.status,
      maskedAckRef: ms.maskedAckRef ? maskReference(ms.maskedAckRef) : '',
      history: ms.history || [],
    })),
    privateNotesExcluded: !includePrivateNotes,
  };

  return JSON.stringify(payload, null, 2);
}
