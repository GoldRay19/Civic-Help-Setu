/**
 * Pure domain logic for School Emergency Reunification & Guardian Procedure Guide (#8053).
 *
 * Covers:
 * - Date-stamped freshness checks for procedures (>30d), contact channels (>60d),
 *   and official statutory frameworks (>180d)
 * - Automatic AND explicit school-vs-district conflict detection
 * - Unavailable-source detection and fallback recommendations
 * - Filtering, sorting, and dataset audit summaries
 * - Printable low-bandwidth plain-text checklist export
 * - Redacted local-only education-authority source review packet builder
 */

import { GUIDE_META } from './catalog.js';
import {
  maskReferenceCode,
  redactUserText,
  safeOfficialUrl,
} from './privacy.js';
import { isValidIsoDate, validateSourceReviewDraft } from './schema.js';

const MS_PER_DAY = 86_400_000;

/**
 * Computes whole calendar days from `earlierIso` to `laterIso`.
 */
export function daysBetweenIso(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return null;
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((t2 - t1) / MS_PER_DAY);
}

/**
 * Evaluates freshness for a YYYY-MM-DD date string against `referenceDate`.
 */
export function evaluateFreshness(
  dateIso,
  referenceDate = GUIDE_META.referenceDate,
  maxAgeDays = GUIDE_META.staleProcedureDays,
) {
  const ageDays = daysBetweenIso(dateIso, referenceDate);
  if (ageDays === null) {
    return { state: 'unknown', ageDays: null, isStale: false };
  }
  const isStale = ageDays > maxAgeDays;
  return {
    state: isStale ? 'stale' : 'current',
    ageDays,
    isStale,
  };
}

/**
 * Detects explicit (`conflictsWithId`) AND implicit school-vs-district conflicts
 * within the same state + district on release zone, travel directive, or ID rule.
 */
export function detectProcedureConflicts(records = []) {
  const byId = new Map(records.map((r) => [r.id, r]));
  const conflictsById = new Map();

  const pushConflict = (sourceId, entry) => {
    const existing = conflictsById.get(sourceId) || [];
    const duplicate = existing.some(
      (c) => c.otherId === entry.otherId && c.field === entry.field,
    );
    if (!duplicate) {
      conflictsById.set(sourceId, [...existing, entry]);
    }
  };

  for (const record of records) {
    if (record.conflictsWithId) {
      const peer = byId.get(record.conflictsWithId);
      if (peer) {
        const message =
          record.conflictSummary ||
          `Published conflict between "${record.title}" and "${peer.title}". Confirm with the District Education Officer before an incident.`;
        pushConflict(record.id, {
          otherId: peer.id,
          otherTitle: peer.title,
          otherScope: peer.scope,
          field: 'declared_conflict',
          summary: message,
        });
        pushConflict(peer.id, {
          otherId: record.id,
          otherTitle: record.title,
          otherScope: record.scope,
          field: 'declared_conflict',
          summary: message,
        });
      }
    }

    if (record.scope !== 'school') continue;

    for (const candidate of records) {
      if (
        candidate.scope !== 'district' ||
        candidate.stateId !== record.stateId ||
        candidate.districtId !== record.districtId
      ) {
        continue;
      }

      if (
        record.releaseLocationType &&
        candidate.releaseLocationType &&
        record.releaseLocationType !== 'unknown' &&
        candidate.releaseLocationType !== 'unknown' &&
        record.releaseLocationType !== candidate.releaseLocationType
      ) {
        const summary = `Release zone mismatch: school lists "${record.releaseLocationType.replaceAll('_', ' ')}" while district lists "${candidate.releaseLocationType.replaceAll('_', ' ')}".`;
        pushConflict(record.id, {
          otherId: candidate.id,
          otherTitle: candidate.title,
          otherScope: candidate.scope,
          field: 'releaseLocationType',
          summary,
        });
        pushConflict(candidate.id, {
          otherId: record.id,
          otherTitle: record.title,
          otherScope: record.scope,
          field: 'releaseLocationType',
          summary,
        });
      }

      if (
        record.travelDirective &&
        candidate.travelDirective &&
        record.travelDirective !== 'unknown' &&
        candidate.travelDirective !== 'unknown' &&
        record.travelDirective !== candidate.travelDirective
      ) {
        const summary = `Travel instruction mismatch: school lists "${record.travelDirective.replaceAll('_', ' ')}" while district lists "${candidate.travelDirective.replaceAll('_', ' ')}".`;
        pushConflict(record.id, {
          otherId: candidate.id,
          otherTitle: candidate.title,
          otherScope: candidate.scope,
          field: 'travelDirective',
          summary,
        });
        pushConflict(candidate.id, {
          otherId: record.id,
          otherTitle: record.title,
          otherScope: record.scope,
          field: 'travelDirective',
          summary,
        });
      }

      if (
        record.guardianIdRule &&
        candidate.guardianIdRule &&
        record.guardianIdRule !== 'not_published' &&
        candidate.guardianIdRule !== 'not_published' &&
        record.guardianIdRule !== candidate.guardianIdRule &&
        record.status !== 'stale'
      ) {
        const summary = `Guardian verification mismatch: school lists "${record.guardianIdRule.replaceAll('_', ' ')}" while district lists "${candidate.guardianIdRule.replaceAll('_', ' ')}".`;
        pushConflict(record.id, {
          otherId: candidate.id,
          otherTitle: candidate.title,
          otherScope: candidate.scope,
          field: 'guardianIdRule',
          summary,
        });
        pushConflict(candidate.id, {
          otherId: record.id,
          otherTitle: record.title,
          otherScope: record.scope,
          field: 'guardianIdRule',
          summary,
        });
      }
    }
  }

  return conflictsById;
}

/**
 * Evaluates full health signals for a single procedure record:
 * procedure freshness, contact freshness, stale linked sources, unavailable
 * sources, missing child-safeguarding/verification info, and active conflicts.
 */
export function evaluateProcedureHealth(
  record,
  {
    sourceMap = new Map(),
    conflictsById = new Map(),
    referenceDate = GUIDE_META.referenceDate,
    staleProcedureDays = GUIDE_META.staleProcedureDays,
    staleContactDays = GUIDE_META.staleContactDays,
  } = {},
) {
  const procedureFreshness = evaluateFreshness(
    record.lastVerifiedAt,
    referenceDate,
    staleProcedureDays,
  );
  const contactFreshness = evaluateFreshness(
    record.contactLastVerifiedAt,
    referenceDate,
    staleContactDays,
  );

  const staleSourceIds = [];
  const unavailableSourceIds = [];

  for (const sid of record.sourceIds || []) {
    const src = sourceMap.get(sid);
    if (!src) {
      unavailableSourceIds.push(sid);
      continue;
    }
    if (src.availability === 'unavailable') {
      unavailableSourceIds.push(sid);
    }
    const maxAge = src.reviewCadenceDays || GUIDE_META.staleFrameworkDays;
    if (evaluateFreshness(src.lastVerifiedAt, referenceDate, maxAge).isStale) {
      staleSourceIds.push(sid);
    }
  }

  const conflicts = conflictsById.get(record.id) || [];
  const missingSafeguarding =
    !Array.isArray(record.childSafeguarding) || record.childSafeguarding.length === 0;
  const missingVerification =
    !Array.isArray(record.guardianVerificationSteps) ||
    record.guardianVerificationSteps.length === 0;

  const isUnavailable =
    record.status === 'unavailable' || unavailableSourceIds.length > 0;
  const hasConflict =
    record.status === 'conflicting' || conflicts.length > 0;
  const isContactStale = contactFreshness.isStale;
  const isProcedureStale =
    record.status === 'stale' ||
    procedureFreshness.isStale ||
    staleSourceIds.length > 0;

  let effectiveStatus = record.status;
  if (hasConflict) effectiveStatus = 'conflicting';
  else if (isUnavailable) effectiveStatus = 'unavailable';
  else if (isProcedureStale || isContactStale) effectiveStatus = 'stale';
  else if (missingSafeguarding || missingVerification) effectiveStatus = 'incomplete';

  return {
    effectiveStatus,
    procedureFreshness,
    contactFreshness,
    staleSourceIds,
    unavailableSourceIds,
    conflicts,
    hasConflict,
    isContactStale,
    isProcedureStale,
    isUnavailable,
    missingSafeguarding,
    missingVerification,
  };
}

/**
 * Filters procedure records based on user-selected facets.
 */
export function filterProcedures(
  records = [],
  filters = {},
  {
    sourceMap = new Map(),
    conflictsById = null,
    referenceDate = GUIDE_META.referenceDate,
  } = {},
) {
  const conflictIndex = conflictsById || detectProcedureConflicts(records);
  const query = String(filters.query || '').trim().toLowerCase();

  return records.filter((rec) => {
    if (filters.stateId && filters.stateId !== 'all' && rec.stateId !== filters.stateId) {
      return false;
    }
    if (
      filters.districtId &&
      filters.districtId !== 'all' &&
      rec.districtId !== filters.districtId
    ) {
      return false;
    }
    if (filters.scope && filters.scope !== 'all' && rec.scope !== filters.scope) {
      return false;
    }

    const health = evaluateProcedureHealth(rec, {
      sourceMap,
      conflictsById: conflictIndex,
      referenceDate,
    });

    if (
      filters.status &&
      filters.status !== 'all' &&
      health.effectiveStatus !== filters.status
    ) {
      return false;
    }
    if (filters.onlyConflicts && !health.hasConflict) return false;
    if (filters.onlyStaleContacts && !health.isContactStale) return false;
    if (filters.hideUnavailable && health.isUnavailable) return false;

    if (query) {
      const haystack = [
        rec.title,
        rec.jurisdiction,
        rec.authorityRole,
        rec.summary,
        rec.uncertaintyNote,
        ...(rec.communicationChannels || []),
        ...(rec.guardianVerificationSteps || []),
        ...(rec.childSafeguarding || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

const STATUS_RANK = {
  conflicting: 0,
  unavailable: 1,
  stale: 2,
  incomplete: 3,
  verified: 4,
  superseded: 5,
};

/**
 * Sorts filtered procedure records cleanly.
 */
export function sortProcedures(
  records = [],
  sortBy = 'status_priority',
  {
    sourceMap = new Map(),
    conflictsById = null,
    referenceDate = GUIDE_META.referenceDate,
  } = {},
) {
  const conflictIndex = conflictsById || detectProcedureConflicts(records);
  const copy = [...records];

  copy.sort((a, b) => {
    const ha = evaluateProcedureHealth(a, {
      sourceMap,
      conflictsById: conflictIndex,
      referenceDate,
    });
    const hb = evaluateProcedureHealth(b, {
      sourceMap,
      conflictsById: conflictIndex,
      referenceDate,
    });

    if (sortBy === 'recently_verified') {
      return (b.lastVerifiedAt || '').localeCompare(a.lastVerifiedAt || '');
    }
    if (sortBy === 'school_first') {
      if (a.scope !== b.scope) return a.scope === 'school' ? -1 : 1;
      return a.title.localeCompare(b.title);
    }
    if (sortBy === 'district_first') {
      if (a.scope !== b.scope) return a.scope === 'district' ? -1 : 1;
      return a.title.localeCompare(b.title);
    }
    // Default: surface conflicts, unavailable, stale, incomplete first for safety visibility
    const ra = STATUS_RANK[ha.effectiveStatus] ?? 9;
    const rb = STATUS_RANK[hb.effectiveStatus] ?? 9;
    if (ra !== rb) return ra - rb;
    return a.title.localeCompare(b.title);
  });

  return copy;
}

/**
 * Builds summary KPI counts across all procedures and official sources.
 */
export function buildAuditSummary(
  records = [],
  sources = [],
  referenceDate = GUIDE_META.referenceDate,
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const conflictsById = detectProcedureConflicts(records);

  let verifiedCount = 0;
  let conflictingCount = 0;
  let staleContactCount = 0;
  let unavailableProcedureCount = 0;
  let incompleteCount = 0;

  for (const rec of records) {
    const health = evaluateProcedureHealth(rec, {
      sourceMap,
      conflictsById,
      referenceDate,
    });
    if (health.effectiveStatus === 'verified') verifiedCount += 1;
    if (health.hasConflict) conflictingCount += 1;
    if (health.isContactStale) staleContactCount += 1;
    if (health.isUnavailable) unavailableProcedureCount += 1;
    if (health.missingSafeguarding || health.missingVerification) incompleteCount += 1;
  }

  let staleSourceCount = 0;
  let unavailableSourceCount = 0;
  for (const src of sources) {
    const maxAge = src.reviewCadenceDays || GUIDE_META.staleFrameworkDays;
    if (evaluateFreshness(src.lastVerifiedAt, referenceDate, maxAge).isStale) {
      staleSourceCount += 1;
    }
    if (src.availability === 'unavailable') {
      unavailableSourceCount += 1;
    }
  }

  return {
    totalProcedures: records.length,
    verifiedCount,
    conflictingCount,
    staleContactCount,
    unavailableProcedureCount,
    incompleteCount,
    totalSources: sources.length,
    staleSourceCount,
    unavailableSourceCount,
    conflictsById,
  };
}

/**
 * Generates a plain-text, low-bandwidth printable preparedness checklist
 * with zero personal child fields stored digitally.
 */
export function buildPrintableChecklistText(checklist, procedure = null, sources = []) {
  const lines = [
    'CIVIC HELP SETU — SCHOOL EMERGENCY REUNIFICATION CHECKLIST',
    `Checklist: ${checklist?.title || 'Preparedness Checklist'}`,
    `Phase: ${checklist?.phase === 'live_incident_protocol' ? 'LIVE INCIDENT INSTRUCTIONS (verify active official alerts first)' : 'GENERAL PREPARATION (before an emergency)'}`,
    `Reference date: ${GUIDE_META.referenceDate}`,
    '',
    'PRIVACY REMINDER: Do NOT enter child names, school IDs, or guardian phone numbers online.',
    '',
  ];

  if (procedure) {
    lines.push(`Scoped procedure: ${procedure.title}`);
    lines.push(`Jurisdiction: ${procedure.jurisdiction}`);
    lines.push(`Last verified: ${procedure.lastVerifiedAt || 'Not recorded'}`);
    lines.push(`Contact last verified: ${procedure.contactLastVerifiedAt || 'Not recorded'}`);
    lines.push(`Note: ${procedure.uncertaintyNote || ''}`);
    lines.push('');
  }

  lines.push('CHECKLIST ITEMS:');
  for (const item of checklist?.items || []) {
    lines.push(`[ ] ${item.text}`);
  }

  if (checklist?.paperPrompt) {
    lines.push('');
    lines.push(checklist.paperPrompt);
  }

  const relevantSources = (procedure?.sourceIds || [])
    .map((id) => sources.find((s) => s.id === id))
    .filter(Boolean);

  if (relevantSources.length > 0) {
    lines.push('');
    lines.push('AUTHORITATIVE SOURCE REFERENCES:');
    for (const src of relevantSources) {
      lines.push(`- ${src.title} | ${src.jurisdiction} | Verified: ${src.lastVerifiedAt} | ${src.url}`);
    }
  }

  lines.push('');
  lines.push(GUIDE_META.disclaimer);
  return lines.join('\n');
}

/**
 * Simple deterministic 32-bit FNV-1a checksum (hex) for local review packets.
 */
export function computePacketChecksum(text = '') {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Validates, redacts, and builds a local-only education-authority review packet.
 * Never claims submission to any external/government system.
 */
export function buildSourceReviewPacket(rawDraft = {}, procedures = []) {
  const validation = validateSourceReviewDraft(rawDraft);
  if (!validation.valid) {
    return { ok: false, fieldErrors: validation.fieldErrors, packet: null };
  }

  const procedure = procedures.find((p) => p.id === rawDraft.procedureId) || null;
  const createdAt = rawDraft.createdAt || new Date().toISOString();
  const safeUrl = safeOfficialUrl(rawDraft.evidenceUrl || '');
  const summary = redactUserText(rawDraft.summary || '', { max: 1200, multiline: true });
  const proposedAction = redactUserText(rawDraft.proposedAction || '', {
    max: 1200,
    multiline: true,
  });
  const referenceCodeMasked = maskReferenceCode(rawDraft.referenceCode || '');

  const payload = JSON.stringify({
    procedureId: rawDraft.procedureId,
    reviewerRole: rawDraft.reviewerRole,
    finding: rawDraft.finding,
    observedDate: rawDraft.observedDate || GUIDE_META.referenceDate,
    summary,
    proposedAction,
    evidenceUrl: safeUrl,
    referenceCodeMasked,
  });

  const checksum = computePacketChecksum(payload);

  return {
    ok: true,
    fieldErrors: {},
    packet: {
      id: `rev-${checksum}-${String(Date.now()).slice(-6)}`,
      createdAt,
      procedureId: rawDraft.procedureId,
      procedureTitle: procedure ? procedure.title : rawDraft.procedureId,
      jurisdiction: procedure ? procedure.jurisdiction : 'Unspecified',
      reviewerRole: rawDraft.reviewerRole,
      finding: rawDraft.finding,
      observedDate: rawDraft.observedDate || GUIDE_META.referenceDate,
      referenceCodeMasked,
      summary,
      proposedAction,
      evidenceUrl: safeUrl,
      checksum,
      reviewState: 'LOCAL_DRAFT_NOT_SUBMITTED',
      submittedToAuthority: false,
    },
  };
}
