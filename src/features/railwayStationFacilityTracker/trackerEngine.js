/**
 * @file trackerEngine.js
 * @description Pure domain logic for source freshness/health evaluation,
 * jurisdiction filtering, duplicate detection, division escalation routing,
 * reviewer actions with auditable change history, printable summary generation,
 * and safe CSV/JSON exports (#6105).
 */

import {
  DEFAULT_STALE_DAYS,
  FACILITY_LABELS,
  JURISDICTION_LABELS,
  VERIFICATION_STATUS_LABELS,
  DATA_LAYER_LABELS,
  validateFacilityRecord,
} from './schemas.js';
import { canPerformAction, escapeCsvCell, sanitizeForLog, sanitizeRailwayText } from './privacy.js';

const MS_PER_DAY = 86_400_000;

/**
 * Evaluates source freshness and structural health flags for a record.
 * Never mutates the input record.
 */
export function evaluateRecordHealth(record, nowIso = new Date().toISOString(), staleDays = DEFAULT_STALE_DAYS) {
  const validation = validateFacilityRecord(record);
  const flags = new Set();

  if (record.verificationStatus === 'superseded' || record.supersededBy) {
    flags.add('superseded');
  }
  if (
    record.verificationStatus === 'conflicting' ||
    (Array.isArray(record.conflictsWith) && record.conflictsWith.length > 0)
  ) {
    flags.add('conflicting');
  }
  if (
    record.verificationStatus === 'unavailable' ||
    record.provenance?.retrievalStatus === 'unavailable'
  ) {
    flags.add('unavailable');
  }
  if (
    record.verificationStatus === 'incomplete' ||
    validation.missingFields.length > 0 ||
    !validation.valid
  ) {
    flags.add('incomplete');
  }

  let ageDays = null;
  const lastVerifiedMs = Date.parse(record.provenance?.lastVerifiedAt || '');
  const nowMs = Date.parse(nowIso);
  if (Number.isFinite(lastVerifiedMs) && Number.isFinite(nowMs)) {
    ageDays = Math.floor((nowMs - lastVerifiedMs) / MS_PER_DAY);
    if (ageDays > staleDays || record.verificationStatus === 'stale') {
      flags.add('stale');
    }
  } else {
    flags.add('incomplete');
  }

  if (record.verificationStatus === 'unverified') {
    flags.add('unverified');
  }

  // Determine effective display status without hiding review flags.
  let effectiveStatus = record.verificationStatus;
  if (flags.has('superseded')) effectiveStatus = 'superseded';
  else if (flags.has('conflicting')) effectiveStatus = 'conflicting';
  else if (flags.has('unavailable')) effectiveStatus = 'unavailable';
  else if (flags.has('incomplete')) effectiveStatus = 'incomplete';
  else if (flags.has('stale')) effectiveStatus = 'stale';

  return {
    effectiveStatus,
    flags: Array.from(flags),
    ageDays,
    isStale: flags.has('stale'),
    needsReview: flags.size > 0 && !(flags.size === 1 && flags.has('unverified') && record.dataLayer === 'general_guidance'),
    validation,
  };
}

/**
 * Enriches records with health metadata, reviewer notes, and any local status override.
 */
export function buildEnrichedRecords({
  records,
  reviewerNotes = {},
  statusOverrides = {},
  nowIso,
  staleDays = DEFAULT_STALE_DAYS,
}) {
  return records.map((record) => {
    const overrideStatus = statusOverrides[record.id];
    const effectiveRecord = overrideStatus
      ? { ...record, verificationStatus: overrideStatus }
      : record;
    const health = evaluateRecordHealth(effectiveRecord, nowIso, staleDays);
    const mergedReviewerNotes = [
      ...(Array.isArray(record.reviewerNotes) ? record.reviewerNotes : []),
      ...(Array.isArray(reviewerNotes[record.id]) ? reviewerNotes[record.id] : []),
    ];
    return {
      ...effectiveRecord,
      health,
      reviewerNotes: mergedReviewerNotes,
    };
  });
}

/**
 * Filters enriched records by facility, jurisdiction, division/zone, status, and text query.
 */
export function filterRecords(records, filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const facility = filters.facilityCategory || 'all';
  const jurisdiction = filters.jurisdictionLevel || 'all';
  const status = filters.status || 'all';
  const dataLayer = filters.dataLayer || 'all';
  const zone = filters.zoneCode || 'all';

  return records.filter((record) => {
    if (facility !== 'all' && record.facilityCategory !== facility) return false;
    if (jurisdiction !== 'all' && record.jurisdictionLevel !== jurisdiction) return false;
    if (dataLayer !== 'all' && record.dataLayer !== dataLayer) return false;
    if (zone !== 'all' && (record.zoneCode || 'none') !== zone) return false;
    if (status !== 'all') {
      const hasStatus =
        record.health?.effectiveStatus === status ||
        record.verificationStatus === status ||
        (Array.isArray(record.health?.flags) && record.health.flags.includes(status));
      if (!hasStatus) return false;
    }
    if (query) {
      const haystack = [
        record.id,
        record.title,
        record.plainSummary,
        record.issuingAuthority,
        record.jurisdictionScope,
        record.zoneCode,
        record.divisionCode,
        FACILITY_LABELS[record.facilityCategory],
        JURISDICTION_LABELS[record.jurisdictionLevel],
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

function normalizeForDuplicateCheck(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenJaccardSimilarity(a, b) {
  const setA = new Set(normalizeForDuplicateCheck(a).split(' ').filter((t) => t.length > 2));
  const setB = new Set(normalizeForDuplicateCheck(b).split(' ').filter((t) => t.length > 2));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Detects duplicate or near-duplicate public records based on facility,
 * jurisdiction level, and normalized title / source URL overlap.
 */
export function detectDuplicateRecords(records) {
  const duplicates = [];
  for (let i = 0; i < records.length; i += 1) {
    for (let j = i + 1; j < records.length; j += 1) {
      const a = records[i];
      const b = records[j];
      const exactTitle =
        normalizeForDuplicateCheck(a.title) === normalizeForDuplicateCheck(b.title);
      const similarity = tokenJaccardSimilarity(a.title, b.title);
      const sameScope =
        a.facilityCategory === b.facilityCategory &&
        a.jurisdictionLevel === b.jurisdictionLevel &&
        (a.divisionCode || '') === (b.divisionCode || '');

      if (exactTitle || (sameScope && similarity >= 0.65)) {
        duplicates.push({
          recordAId: a.id,
          recordBId: b.id,
          reason: exactTitle
            ? 'Exact normalized title match'
            : `High title similarity (${Math.round(similarity * 100)}%) in same facility/jurisdiction scope`,
          similarity: Number(similarity.toFixed(2)),
        });
      }
    }
  }
  return duplicates;
}

/**
 * Checks whether a citizen draft closely matches an existing user note in the chronology.
 */
export function detectDuplicateDraftNote(draft, userNotes = []) {
  const station = normalizeForDuplicateCheck(draft?.stationName);
  const summary = normalizeForDuplicateCheck(draft?.issueSummary);
  if (!station || !summary) return null;

  for (const note of userNotes) {
    const noteStation = normalizeForDuplicateCheck(note.stationName);
    const noteSummary = normalizeForDuplicateCheck(note.summary);
    const sameFacility = note.facilityCategory === draft.facilityCategory;
    if (sameFacility && noteStation === station && tokenJaccardSimilarity(summary, noteSummary) >= 0.6) {
      return note;
    }
  }
  return null;
}

/**
 * Returns plain-language escalation routing tailored to the selected facility and jurisdiction.
 */
export function resolveEscalationPath(enrichedRecords, facilityCategory, jurisdictionLevel) {
  const matching = enrichedRecords.filter(
    (rec) =>
      (rec.facilityCategory === facilityCategory || rec.facilityCategory === 'passenger_assistance') &&
      rec.dataLayer === 'official_record' &&
      rec.health?.effectiveStatus !== 'superseded',
  );

  const byJurisdiction = matching.filter((rec) => rec.jurisdictionLevel === jurisdictionLevel);
  const nationalFallback = enrichedRecords.filter(
    (rec) =>
      rec.jurisdictionLevel === 'national' &&
      rec.dataLayer === 'official_record' &&
      rec.health?.effectiveStatus !== 'superseded',
  );

  return {
    selectedJurisdiction: jurisdictionLevel,
    primaryReferences: byJurisdiction.length > 0 ? byJurisdiction : nationalFallback,
    nationalBackstop: nationalFallback,
    boundaryReminder:
      jurisdictionLevel === 'municipal' || jurisdictionLevel === 'district' || jurisdictionLevel === 'state'
        ? 'This issue may sit outside railway station engineering jurisdiction. Verify the exact boundary before submitting.'
        : 'Confirm whether the facility is operated by Indian Railways (RailMadad / Division) or a separate metro rail authority.',
  };
}

/**
 * Adds a reviewer note and appends an auditable entry. Enforces reviewer role permission.
 */
export function applyReviewerNote({
  role,
  recordId,
  noteText,
  reviewerNotes,
  auditLog,
  nowIso = new Date().toISOString(),
}) {
  if (!canPerformAction(role, 'add_reviewer_note')) {
    return {
      ok: false,
      error: 'Permission denied: only reviewers can add public reviewer notes.',
    };
  }
  const cleanNote = sanitizeRailwayText(String(noteText || '').trim());
  if (cleanNote.length < 5) {
    return {
      ok: false,
      error: 'Reviewer note must be at least 5 characters.',
    };
  }
  const entry = {
    id: `rn-${Date.now()}`,
    createdAt: nowIso,
    authorRole: 'reviewer',
    note: cleanNote,
  };
  const nextReviewerNotes = {
    ...reviewerNotes,
    [recordId]: [...(reviewerNotes[recordId] || []), entry],
  };
  const auditEntry = sanitizeForLog({
    id: `audit-${Date.now()}`,
    timestamp: nowIso,
    actorRole: role,
    recordId,
    action: 'reviewer_note_added',
    summary: cleanNote,
  });
  return {
    ok: true,
    reviewerNotes: nextReviewerNotes,
    auditLog: [auditEntry, ...auditLog],
  };
}

/**
 * Changes a record verification status override and records an auditable log entry.
 */
export function applyStatusReview({
  role,
  recordId,
  newStatus,
  reason,
  statusOverrides,
  auditLog,
  nowIso = new Date().toISOString(),
}) {
  if (!canPerformAction(role, 'mark_record_status')) {
    return {
      ok: false,
      error: 'Permission denied: only reviewers can change record verification status.',
    };
  }
  const validStatuses = ['verified', 'unverified', 'stale', 'superseded', 'conflicting', 'incomplete', 'unavailable'];
  if (!validStatuses.includes(newStatus)) {
    return { ok: false, error: `Invalid status: ${newStatus}` };
  }
  const cleanReason = sanitizeRailwayText(String(reason || '').trim()) || `Status updated to ${newStatus}`;
  const nextOverrides = { ...statusOverrides, [recordId]: newStatus };
  const auditEntry = sanitizeForLog({
    id: `audit-${Date.now()}`,
    timestamp: nowIso,
    actorRole: role,
    recordId,
    action: 'status_reviewed',
    summary: `Marked ${newStatus}: ${cleanReason}`,
  });
  return {
    ok: true,
    statusOverrides: nextOverrides,
    auditLog: [auditEntry, ...auditLog],
  };
}

/**
 * Generates a plain-text, privacy-redacted printable summary of the citizen's draft,
 * checklist progress, and user-entered chronology (never labelled as official status).
 */
export function buildPrintableSummary({
  draft,
  checklist,
  checkedEvidenceIds = [],
  userNotes = [],
  escalationRefs = [],
}) {
  const lines = [
    'CIVIC HELP SETU — RAILWAY STATION FACILITY COMPLAINT PREPARATION SUMMARY',
    'Notice: Independent civic-information worksheet. NOT a government submission or live status.',
    '',
    '--- DRAFT DETAILS (USER-ENTERED) ---',
    `Facility category: ${FACILITY_LABELS[draft.facilityCategory] || draft.facilityCategory}`,
    `Jurisdiction layer: ${JURISDICTION_LABELS[draft.jurisdictionLevel] || draft.jurisdictionLevel}`,
    `Zone / Division: ${sanitizeRailwayText(draft.zoneOrDivision || 'Not entered')}`,
    `Station name: ${sanitizeRailwayText(draft.stationName || 'Not entered')}`,
    `Platform / FOB / area: ${sanitizeRailwayText(draft.platformOrArea || 'Not entered')}`,
    `Observed date: ${sanitizeRailwayText(draft.observedDate || 'Not entered')}`,
    `Summary: ${sanitizeRailwayText(draft.issueSummary || 'Not entered')}`,
    `Masked acknowledgement ref: ${sanitizeRailwayText(draft.officialReferenceId || 'Not entered')}`,
    '',
    `--- EVIDENCE CHECKLIST (${checkedEvidenceIds.length}/${checklist.length}) ---`,
  ];

  for (const item of checklist) {
    const mark = checkedEvidenceIds.includes(item.id) ? '[x]' : '[ ]';
    const tag = item.required ? '(Required)' : '(Optional)';
    lines.push(`${mark} ${tag} ${item.label}`);
  }

  lines.push('', '--- SUGGESTED OFFICIAL REFERENCES TO CHECK ---');
  if (escalationRefs.length === 0) {
    lines.push('Verify current official channels on https://indianrailways.gov.in/ and https://railmadad.indianrailways.gov.in/');
  } else {
    for (const ref of escalationRefs) {
      const statusLabel = VERIFICATION_STATUS_LABELS[ref.health?.effectiveStatus || ref.verificationStatus] || ref.verificationStatus;
      lines.push(`- ${ref.title} [${JURISDICTION_LABELS[ref.jurisdictionLevel]} | ${statusLabel}]`);
      lines.push(`  Authority: ${ref.issuingAuthority}`);
      lines.push(`  Source: ${ref.provenance?.sourceUrl || 'Not available'}`);
    }
  }

  lines.push('', '--- USER-ENTERED EVIDENCE CHRONOLOGY (NOT OFFICIAL CASE STATUS) ---');
  if (userNotes.length === 0) {
    lines.push('No user-entered notes recorded yet.');
  } else {
    for (const note of userNotes) {
      lines.push(`- [${note.observedDate || 'Date not set'}] ${sanitizeRailwayText(note.stationName)} (${FACILITY_LABELS[note.facilityCategory] || note.facilityCategory}): ${sanitizeRailwayText(note.summary)} [USER NOTE — NOT OFFICIAL STATUS]`);
    }
  }

  lines.push('', 'Privacy reminder: Do not attach passwords, OTPs, bank credentials, or full identity numbers.');
  return lines.join('\n');
}

/**
 * Exports records to formula-safe, PII-redacted CSV.
 */
export function exportRecordsToCsv(enrichedRecords) {
  const headers = [
    'id',
    'title',
    'facilityCategory',
    'jurisdictionLevel',
    'jurisdictionScope',
    'dataLayer',
    'effectiveStatus',
    'issuingAuthority',
    'sourceUrl',
    'publishedAt',
    'lastVerifiedAt',
    'documentVersion',
  ];
  const rows = enrichedRecords.map((rec) =>
    [
      rec.id,
      rec.title,
      FACILITY_LABELS[rec.facilityCategory] || rec.facilityCategory,
      JURISDICTION_LABELS[rec.jurisdictionLevel] || rec.jurisdictionLevel,
      rec.jurisdictionScope,
      DATA_LAYER_LABELS[rec.dataLayer] || rec.dataLayer,
      VERIFICATION_STATUS_LABELS[rec.health?.effectiveStatus || rec.verificationStatus] || rec.verificationStatus,
      rec.issuingAuthority,
      rec.provenance?.sourceUrl || '',
      rec.provenance?.publishedAt || '',
      rec.provenance?.lastVerifiedAt || '',
      rec.provenance?.documentVersion || '',
    ]
      .map(escapeCsvCell)
      .join(','),
  );
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Exports records to PII-redacted JSON.
 */
export function exportRecordsToJson(enrichedRecords) {
  return JSON.stringify(
    enrichedRecords.map((rec) =>
      sanitizeForLog({
        id: rec.id,
        schemaVersion: rec.schemaVersion,
        title: rec.title,
        facilityCategory: rec.facilityCategory,
        jurisdictionLevel: rec.jurisdictionLevel,
        jurisdictionScope: rec.jurisdictionScope,
        dataLayer: rec.dataLayer,
        verificationStatus: rec.health?.effectiveStatus || rec.verificationStatus,
        flags: rec.health?.flags || [],
        issuingAuthority: rec.issuingAuthority,
        provenance: rec.provenance,
        amendmentHistory: rec.amendmentHistory,
      }),
    ),
    null,
    2,
  );
}
