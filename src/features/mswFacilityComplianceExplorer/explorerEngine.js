/**
 * Search, multi-facet filtering, match explanation, deterministic sorting,
 * moderation state transitions, and formula-safe exports for Issue #5234.
 */

import {
  ALLOWED_MODERATION_TRANSITIONS,
  DATE_SOURCE_KINDS,
  KNOWLEDGE_LAYERS,
  MODERATION_STATES,
  PLAIN_LANGUAGE_ALIASES,
  PLATFORM_BOUNDARIES_NOTICE,
  RECORD_STATUSES,
  RECORD_STATUS_LABELS,
  RECORD_TYPE_LABELS,
  SCHEMA_VERSION,
} from './constants.js';
import {
  evaluateSourceFreshness,
  hasProhibitedPersonalData,
  redactTextForPublicView,
} from './provenanceAndValidation.js';
import { isValidIsoCalendarDate, parseReportingPeriod } from './unitAndPeriodNormalizer.js';

export const DEFAULT_FILTERS = Object.freeze({
  search: '',
  jurisdiction: 'all',
  locality: 'all',
  authority: 'all',
  recordType: 'all',
  status: 'all',
  knowledgeLayer: 'all',
  dateFrom: '',
  dateTo: '',
  sortBy: 'newest_published',
  onlyMissingDisclosures: false,
  onlyConflicts: false,
});

function expandQueryTokens(rawQuery) {
  const cleaned = String(rawQuery || '').trim().toLowerCase();
  if (!cleaned) return { tokens: [], expandedAliases: [] };
  const baseTokens = cleaned.split(/\s+/).filter(Boolean);
  const aliasHits = [];

  for (const [phrase, targets] of Object.entries(PLAIN_LANGUAGE_ALIASES)) {
    if (cleaned.includes(phrase)) {
      aliasHits.push({ phrase, targets });
    }
  }

  const allTokens = new Set(baseTokens);
  for (const hit of aliasHits) {
    for (const target of hit.targets) {
      allTokens.add(target.toLowerCase());
    }
  }
  return { tokens: Array.from(allTokens), expandedAliases: aliasHits };
}

export function getExplorerFilterOptions(records = [], facilities = []) {
  const states = Array.from(new Set(records.map((r) => r.jurisdiction?.state).filter(Boolean))).sort();
  const localities = Array.from(
    new Set([
      ...records.map((r) => r.jurisdiction?.locality).filter(Boolean),
      ...facilities.map((f) => f.jurisdiction?.locality).filter(Boolean),
    ]),
  ).sort();
  const authorities = Array.from(
    new Set(records.map((r) => r.responsibleAuthority?.name).filter(Boolean)),
  ).sort();
  const recordTypes = Array.from(new Set(records.map((r) => r.recordType).filter(Boolean))).sort();
  const statuses = Array.from(new Set(records.map((r) => r.status).filter(Boolean))).sort();

  return { states, localities, authorities, recordTypes, statuses };
}

/**
 * Filters records with combined facets, deterministic sorting, and plain-language match reasons.
 */
export function filterAndExplainRecords(records = [], filters = {}, { facilities = [], referenceDate } = {}) {
  const merged = { ...DEFAULT_FILTERS, ...filters };
  const facilitiesById = new Map(facilities.map((f) => [f.id, f]));
  const { tokens, expandedAliases } = expandQueryTokens(merged.search);

  const enriched = [];

  for (const record of records) {
    const facility = facilitiesById.get(record.facilityId) || null;
    const matchReasons = [];

    // 1. Jurisdiction (State)
    if (merged.jurisdiction !== 'all') {
      if ((record.jurisdiction?.state || '') !== merged.jurisdiction) continue;
      matchReasons.push(`Jurisdiction: ${merged.jurisdiction}`);
    }

    // 2. Locality / Ward
    if (merged.locality !== 'all') {
      const recLocality = record.jurisdiction?.locality || facility?.jurisdiction?.locality || '';
      if (recLocality !== merged.locality) continue;
      matchReasons.push(`Locality: ${merged.locality}`);
    }

    // 3. Responsible Authority
    if (merged.authority !== 'all') {
      if ((record.responsibleAuthority?.name || '') !== merged.authority) continue;
      matchReasons.push(`Authority: ${merged.authority}`);
    }

    // 4. Record Type
    if (merged.recordType !== 'all') {
      if (record.recordType !== merged.recordType) continue;
      matchReasons.push(`Record type: ${RECORD_TYPE_LABELS[record.recordType] || record.recordType}`);
    }

    // 5. Status
    const freshness = evaluateSourceFreshness({
      publicationDate: record.publicationDate,
      lastVerifiedDate: record.lastVerifiedDate,
      referenceDate,
      hasMissingFields:
        record.status === RECORD_STATUSES.MISSING_DISCLOSURE ||
        (Array.isArray(record.metrics) && record.metrics.some((m) => m.value === null)),
      hasConflict: Boolean(record.hasConflict) || record.status === RECORD_STATUSES.CONFLICTING,
      isSuperseded: record.status === RECORD_STATUSES.SUPERSEDED,
      isRetracted: record.status === RECORD_STATUSES.RETRACTED,
      isUnverifiedObservation: record.knowledgeLayer === KNOWLEDGE_LAYERS.COMMUNITY,
    });

    const effectiveStatus =
      record.status === RECORD_STATUSES.UNDER_REMEDIATION ||
      record.status === RECORD_STATUSES.CLOSED ||
      record.status === RECORD_STATUSES.PUBLISHED
        ? (freshness.isStale ? RECORD_STATUSES.STALE : record.status)
        : freshness.status;

    if (merged.status !== 'all' && effectiveStatus !== merged.status) continue;
    if (merged.status !== 'all') {
      matchReasons.push(`Status: ${RECORD_STATUS_LABELS[effectiveStatus] || effectiveStatus}`);
    }

    // 6. Knowledge layer separation
    if (merged.knowledgeLayer !== 'all') {
      if (record.knowledgeLayer !== merged.knowledgeLayer) continue;
    }

    if (merged.onlyMissingDisclosures && effectiveStatus !== RECORD_STATUSES.MISSING_DISCLOSURE) continue;
    if (merged.onlyConflicts && effectiveStatus !== RECORD_STATUSES.CONFLICTING) continue;

    // 7. Date range filtering (against publicationDate or reportingPeriod startDate)
    const periodMeta = record.reportingPeriod ? parseReportingPeriod(record.reportingPeriod) : null;
    const effectiveDate = record.publicationDate || (periodMeta?.valid ? periodMeta.startDate : '');
    if (merged.dateFrom && isValidIsoCalendarDate(merged.dateFrom)) {
      if (!effectiveDate || effectiveDate < merged.dateFrom) continue;
    }
    if (merged.dateTo && isValidIsoCalendarDate(merged.dateTo)) {
      if (!effectiveDate || effectiveDate > merged.dateTo) continue;
    }

    // 8. Plain-language & official-term search
    if (tokens.length > 0) {
      const searchable = [
        record.id,
        record.title,
        record.summary,
        record.conflictSummary || '',
        record.recordType,
        RECORD_TYPE_LABELS[record.recordType] || '',
        effectiveStatus,
        RECORD_STATUS_LABELS[effectiveStatus] || '',
        record.reportingPeriod || '',
        record.jurisdiction?.state || '',
        record.jurisdiction?.district || '',
        record.jurisdiction?.ulbName || '',
        record.jurisdiction?.locality || '',
        record.jurisdiction?.ward || '',
        record.responsibleAuthority?.name || '',
        facility?.name || '',
        facility?.facilityCode || '',
        facility?.facilityType || '',
        ...(record.metrics || []).map((m) => `${m.metric} ${m.unit} ${m.valueKind}`),
      ]
        .join(' ')
        .toLowerCase();

      const matchedDirect = tokens.filter((tok) => searchable.includes(tok));
      if (matchedDirect.length === 0) continue;

      const aliasNotes = expandedAliases
        .filter((a) => a.targets.some((t) => searchable.includes(t.toLowerCase())))
        .map((a) => `Plain-language match "${a.phrase}" -> ${a.targets.slice(0, 3).join(', ')}`);

      if (aliasNotes.length > 0) {
        matchReasons.push(...aliasNotes);
      } else {
        matchReasons.push(`Matched keywords: ${matchedDirect.slice(0, 4).join(', ')}`);
      }
    }

    if (matchReasons.length === 0) {
      matchReasons.push(`Included under ${record.jurisdiction?.state || 'All'} ${RECORD_TYPE_LABELS[record.recordType] || record.recordType}`);
    }

    enriched.push({
      ...record,
      facility,
      effectiveStatus,
      freshness,
      matchReasons,
    });
  }

  // Deterministic sorting with stable ID tie-breaker
  enriched.sort((a, b) => {
    if (merged.sortBy === 'last_verified') {
      const cmp = String(b.lastVerifiedDate || '').localeCompare(String(a.lastVerifiedDate || ''));
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    }
    if (merged.sortBy === 'facility_name_az') {
      const cmp = String(a.facility?.name || a.title).localeCompare(String(b.facility?.name || b.title));
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    }
    if (merged.sortBy === 'staleness_priority') {
      const rank = (s) => (s === 'conflicting' ? 0 : s === 'stale' ? 1 : s === 'missing_disclosure' ? 2 : 3);
      const cmp = rank(a.effectiveStatus) - rank(b.effectiveStatus);
      return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
    }
    // default: newest_published
    const cmp = String(b.publicationDate || '').localeCompare(String(a.publicationDate || ''));
    return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
  });

  return enriched;
}

export function summarizeComplianceCounts(records = []) {
  const officialRecords = records.filter((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.OFFICIAL);
  const guidanceRecords = records.filter((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.GUIDANCE);
  const communityObservations = records.filter((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.COMMUNITY);

  return {
    totalShown: records.length,
    officialCount: officialRecords.length,
    guidanceCount: guidanceRecords.length,
    communityCount: communityObservations.length,
    missingDisclosureCount: officialRecords.filter((r) => (r.effectiveStatus || r.status) === RECORD_STATUSES.MISSING_DISCLOSURE).length,
    staleCount: officialRecords.filter((r) => (r.effectiveStatus || r.status) === RECORD_STATUSES.STALE).length,
    conflictingCount: officialRecords.filter((r) => (r.effectiveStatus || r.status) === RECORD_STATUSES.CONFLICTING).length,
    underRemediationCount: officialRecords.filter((r) => (r.effectiveStatus || r.status) === RECORD_STATUSES.UNDER_REMEDIATION).length,
    // Missing disclosures NEVER convert to violation totals
    missingTreatedAsViolations: 0,
  };
}

/**
 * Transitions a moderation / correction item through allowed auditable states.
 */
export function transitionModerationCase(existingCase, { nextStatus, actorId = 'moderator', actorRole = 'reviewer', note = '', decidedAt }) {
  if (!existingCase || typeof existingCase !== 'object') {
    throw new Error('Existing moderation case is required.');
  }
  const current = existingCase.moderationState || MODERATION_STATES.PENDING_REVIEW;
  const allowed = ALLOWED_MODERATION_TRANSITIONS[current] || [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(`Moderation transition "${current}" -> "${nextStatus}" is not permitted.`);
  }
  if (hasProhibitedPersonalData(note)) {
    throw new Error('Moderation note contains prohibited personal identifiers.');
  }
  const timestamp = decidedAt && isValidIsoCalendarDate(decidedAt) ? decidedAt : new Date().toISOString().slice(0, 10);
  const cleanNote = redactTextForPublicView(note || `Transitioned to ${nextStatus}`, { max: 400, multiline: false });

  return {
    ...existingCase,
    moderationState: nextStatus,
    revision: (Number.isInteger(existingCase.revision) ? existingCase.revision : 1) + 1,
    auditHistory: [
      ...(Array.isArray(existingCase.auditHistory) ? existingCase.auditHistory : []),
      {
        revision: (Number.isInteger(existingCase.revision) ? existingCase.revision : 1) + 1,
        fromStatus: current,
        toStatus: nextStatus,
        actorRole,
        actorRef: redactTextForPublicView(actorId, { max: 40, multiline: false }),
        note: cleanNote,
        timestamp,
      },
    ],
  };
}

/**
 * Validates and builds a local user-entered follow-up reminder, explicitly marked as non-official.
 */
export function createUserReminder({ facilityId, facilityName, reminderDate, note }) {
  if (!facilityId || !isValidIsoCalendarDate(reminderDate)) {
    throw new Error('Reminder requires a facilityId and valid YYYY-MM-DD reminderDate.');
  }
  if (hasProhibitedPersonalData(note)) {
    throw new Error('Reminder note must not contain Aadhaar, PAN, phone numbers, emails, or credentials.');
  }
  return {
    id: `rem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    facilityId,
    facilityName: redactTextForPublicView(facilityName || facilityId, { max: 140, multiline: false }),
    reminderDate,
    dateSource: DATE_SOURCE_KINDS.USER_REMINDER,
    isOfficialDeadline: false,
    note: redactTextForPublicView(note || 'Check SPCB/ULB portal for updated disclosure.', { max: 300, multiline: false }),
    createdAt: new Date().toISOString().slice(0, 10),
  };
}

export function escapeCsvCell(raw) {
  let str = raw === null || raw === undefined ? '' : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportComplianceRecordsCsv(records = []) {
  const headers = [
    'Record ID',
    'Version',
    'Facility ID',
    'Title',
    'Knowledge Layer',
    'Verified Official',
    'Record Type',
    'Status',
    'Jurisdiction',
    'Responsible Authority',
    'Reporting Period',
    'Publication Date',
    'Last Verified Date',
    'Source URL',
  ];
  const rows = records.map((r) => [
    r.id,
    r.version,
    r.facilityId,
    redactTextForPublicView(r.title, { max: 200, multiline: false }),
    r.knowledgeLayer,
    r.knowledgeLayer === KNOWLEDGE_LAYERS.OFFICIAL ? 'Yes' : 'No (Separate)',
    r.recordType,
    r.effectiveStatus || r.status,
    `${r.jurisdiction?.state || ''} / ${r.jurisdiction?.ulbName || ''}`,
    r.responsibleAuthority?.name || '',
    r.reportingPeriod || '',
    r.publicationDate || '',
    r.lastVerifiedDate || '',
    r.sourceUrl || '',
  ]);
  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function exportComplianceBundleJson({ records = [], reminders = [], filters = {} }) {
  return JSON.stringify(
    {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString().slice(0, 10),
      disclaimer: PLATFORM_BOUNDARIES_NOTICE,
      appliedFilters: filters,
      officialRecords: records.filter((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.OFFICIAL),
      explanatoryGuidance: records.filter((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.GUIDANCE),
      unverifiedCommunityObservations: records.filter((r) => r.knowledgeLayer === KNOWLEDGE_LAYERS.COMMUNITY),
      userEnteredReminders: reminders.map((rem) => ({ ...rem, isOfficialDeadline: false })),
    },
    null,
    2,
  );
}
