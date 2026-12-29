/**
 * Model & domain engine for the Public Government School Meal Quality Inspection
 * and Corrective Action Register (#5231).
 *
 * Shared cleanly between the React UI and the Vercel serverless API handler:
 * - Versioned record creation & superseding history preservation
 * - Strict separation between official inspection findings and parent/community observations
 * - Conflict, missing-field, duplicate, and cross-jurisdiction ingestion checks
 * - Plain-language + official-term search, multi-filter querying, deterministic sort & match reasons
 * - Aggregation metrics and private-by-default evidence upload validation
 */

import {
  RECORD_TIERS,
  INSPECTION_STATUSES,
  EVENT_TYPES,
  EVIDENCE_POLICY,
  SEARCH_SYNONYMS,
  ROLE_CAPABILITIES,
  generateStableId,
  detectSensitiveData,
  sanitizeText,
  redactRecordForPublic,
} from './catalog.js';

import {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createEmptyRecord,
  computeMissingFields,
  validateRecord,
  addStatusHistoryEntry,
  addCorrectiveAction,
  updateCorrectiveAction,
  deleteCorrectiveAction,
  addFollowUpVisit,
  updateFollowUpVisit,
  addAmendment,
  addReferral,
  markStale,
  isStale,
  getStaleThresholdMessage,
  daysSinceVerification,
  todayUtc,
} from './storage.js';

export {
  STORAGE_KEY,
  SCHEMA_VERSION,
  createEmptyRecord,
  computeMissingFields,
  validateRecord,
  addStatusHistoryEntry,
  addCorrectiveAction,
  updateCorrectiveAction,
  deleteCorrectiveAction,
  addFollowUpVisit,
  updateFollowUpVisit,
  addAmendment,
  addReferral,
  markStale,
  isStale,
  getStaleThresholdMessage,
  daysSinceVerification,
  todayUtc,
};

// ============================================================
// Record Lifecycle & Versioning
// ============================================================

/**
 * Creates a validated inspection record with initial audit history and missing-field metadata.
 */
export function createNewRecord(options = {}, now = new Date().toISOString()) {
  const jurisdiction = options.jurisdiction || 'IN';
  const authority = options.authority || 'IN_FSSAI';
  const pubDate = options.publicationDate || todayUtc(new Date(now));

  const record = createEmptyRecord({
    ...options,
    jurisdiction,
    authority,
    publicationDate: pubDate,
    stableId:
      options.stableId ||
      generateStableId(jurisdiction, authority, pubDate, options.sequenceNumber),
    createdAt: options.createdAt || now,
    updatedAt: options.updatedAt || now,
  });

  const validation = validateRecord(record);
  if (!validation.isValid) {
    throw new Error(`Record validation failed: ${validation.errors.join(', ')}`);
  }

  const missingFields = computeMissingFields(record);
  const initialDate =
    typeof record.publicationDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(record.publicationDate)
      ? record.publicationDate.slice(0, 10)
      : todayUtc(new Date(now));

  return {
    ...record,
    missingFields,
    changeHistory:
      record.changeHistory && record.changeHistory.length > 0
        ? record.changeHistory
        : [
            {
              id: 'init-1',
              at: record.createdAt,
              date: initialDate,
              eventType: EVENT_TYPES.RECORD_CREATED,
              actor: sanitizeText(options.actor || 'register-author', 64),
              initialStatus: record.status,
              note: 'Inspection record created',
              recordTier: record.recordTier,
            },
          ],
  };
}

/**
 * Transitions status with valid-transition checks, audit trailing, and stale detection.
 */
export function transitionStatus(
  record,
  newStatus,
  note = '',
  now = new Date().toISOString(),
  actor = 'moderator'
) {
  const { updatedRecord, entry } = addStatusHistoryEntry(record, newStatus, note, now, actor);
  const refDate = new Date(now);
  const staleCheck = isStale(updatedRecord, refDate);

  if (staleCheck && updatedRecord.status !== INSPECTION_STATUSES.STALE) {
    const staleRecord = markStale(updatedRecord, now, 'system-freshness');
    return {
      record: staleRecord,
      statusChange: entry,
      staleFlagged: true,
      staleMessage: getStaleThresholdMessage(staleRecord, refDate),
    };
  }

  return {
    record: updatedRecord,
    statusChange: entry,
    staleFlagged: updatedRecord.status === INSPECTION_STATUSES.STALE,
    staleMessage: staleCheck ? getStaleThresholdMessage(updatedRecord, refDate) : undefined,
  };
}

/**
 * Adds an unverified parent/community observation strictly within the community tier.
 * Rejects child-identifying PII before persistence.
 */
export function addCommunityObservation(
  record,
  observation,
  now = new Date().toISOString(),
  actor = 'community-member'
) {
  if (
    record.recordTier !== RECORD_TIERS.COMMUNITY_OBSERVATION &&
    record.status !== INSPECTION_STATUSES.COMMUNITY_FLAGGED
  ) {
    throw new Error(
      'Community observations must remain distinct and can only be added to COMMUNITY_OBSERVATION tier or COMMUNITY_FLAGGED records'
    );
  }
  const rawText = typeof observation === 'string' ? observation : observation?.text || '';
  if (!rawText.trim()) {
    throw new Error('Observation text is required');
  }
  const piiFindings = detectSensitiveData(rawText);
  if (piiFindings.length > 0) {
    throw new Error(
      `Personal or child identity details cannot be published (${piiFindings.map((f) => f.label).join(', ')})`
    );
  }

  const sanitizedObservation = sanitizeText(rawText, 500);
  const obsEntry = {
    id: `obs-${Date.now()}-${(record.parentObservations || []).length + 1}`,
    text: sanitizedObservation,
    source: 'parent_or_community',
    tier: RECORD_TIERS.COMMUNITY_OBSERVATION,
    submittedAt: now,
    verified: false,
    moderationStatus: 'pending_review',
  };

  return {
    ...record,
    parentObservations: [...(record.parentObservations || []), obsEntry],
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-cobs-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.COMMUNITY_OBSERVATION_ADDED,
        actor: sanitizeText(actor, 64) || 'community-member',
        observationId: obsEntry.id,
        note: 'Unverified parent/community observation added (kept distinct from official findings)',
      },
    ],
  };
}

/**
 * Moderates community observations WITHOUT erasing them or overwriting official findings.
 * Verified corroborations are linked as moderated community notes alongside official data.
 */
export function moderateCommunityObservations(
  record,
  moderatedDecisions = [],
  now = new Date().toISOString(),
  actor = 'moderator'
) {
  const existing = record.parentObservations || [];
  const decisionMap = new Map(
    (moderatedDecisions || []).map((d) => [d.id, d])
  );

  const updatedParentObservations = existing.map((obs) => {
    const decision = decisionMap.get(obs.id);
    if (!decision) return obs;
    const nextStatus = ['corroborated_note', 'needs_clarification', 'dismissed', 'pending_review'].includes(
      decision.moderationStatus
    )
      ? decision.moderationStatus
      : 'pending_review';
    return {
      ...obs,
      text: sanitizeText(decision.text || obs.text, 500),
      moderationStatus: nextStatus,
      moderatedAt: now,
      moderatedBy: sanitizeText(actor, 64) || 'moderator',
      moderationReason: sanitizeText(decision.reason || '', 240),
      // Community observations NEVER claim official authority verification on their own
      verified: false,
    };
  });

  return {
    ...record,
    parentObservations: updatedParentObservations,
    updatedAt: now,
    changeHistory: [
      ...(record.changeHistory || []),
      {
        id: `hist-mod-${Date.now()}-${(record.changeHistory || []).length + 1}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.COMMUNITY_OBSERVATION_MODERATED,
        actor: sanitizeText(actor, 64) || 'moderator',
        note: `Moderated ${moderatedDecisions.length} community observation(s) while preserving distinct origin`,
      },
    ],
  };
}

/**
 * Supersedes an older record with a newer version, preserving previous version snapshots,
 * amendment links, and full chronological audit history without erasing prior data.
 */
export function supersedeRecord(
  oldRecord,
  newRecordInput,
  now = new Date().toISOString(),
  actor = 'inspector'
) {
  const nextVersion = (Number(oldRecord.version) || 1) + 1;
  const baseNew = createNewRecord(
    {
      ...newRecordInput,
      version: nextVersion,
      supersedesRecordId: oldRecord.stableId,
    },
    now
  );

  const priorSnapshot = {
    version: Number(oldRecord.version) || 1,
    stableId: oldRecord.stableId,
    publicationDate: oldRecord.publicationDate,
    lastVerified: oldRecord.lastVerified,
    status: oldRecord.status,
    title: oldRecord.title,
    supersededAt: now,
  };

  const supersededOldRecord = {
    ...oldRecord,
    status: INSPECTION_STATUSES.ARCHIVED,
    supersedingRecordId: baseNew.stableId,
    updatedAt: now,
    amendments: [
      ...(oldRecord.amendments || []),
      {
        id: `am-sup-${Date.now()}`,
        amendedRecordId: baseNew.stableId,
        reason: 'Superseded by newer inspection version',
        createdAt: now,
      },
    ],
    changeHistory: [
      ...(oldRecord.changeHistory || []),
      {
        id: `hist-sup-old-${Date.now()}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.SUPERSEDED,
        actor: sanitizeText(actor, 64) || 'inspector',
        toStableId: baseNew.stableId,
        fromStatus: oldRecord.status,
        toStatus: INSPECTION_STATUSES.ARCHIVED,
        note: `Superseded by ${baseNew.stableId} (version ${nextVersion}) — history preserved`,
      },
    ],
  };

  const nextNewRecord = {
    ...baseNew,
    version: nextVersion,
    supersedesRecordId: oldRecord.stableId,
    previousVersions: [...(oldRecord.previousVersions || []), priorSnapshot],
    referredRecords: Array.from(
      new Set([...(baseNew.referredRecords || []), oldRecord.stableId])
    ),
    amendments: [
      ...(oldRecord.amendments || []),
      {
        id: `am-sup-new-${Date.now()}`,
        amendedRecordId: oldRecord.stableId,
        reason: 'Supersedes prior inspection record without erasing history',
        createdAt: now,
      },
    ],
    changeHistory: [
      ...(oldRecord.changeHistory || []),
      {
        id: `hist-sup-new-${Date.now()}`,
        at: now,
        date: now.slice(0, 10),
        eventType: EVENT_TYPES.SUPERSEDED,
        actor: sanitizeText(actor, 64) || 'inspector',
        fromStableId: oldRecord.stableId,
        toStableId: baseNew.stableId,
        note: `Created version ${nextVersion} superseding ${oldRecord.stableId}`,
      },
    ],
  };

  return {
    supersededOldRecord,
    newRecord: nextNewRecord,
  };
}

// ============================================================
// Conflict, Duplicate & Batch Ingestion Checks
// ============================================================

/**
 * Inspects a record for conflicts (e.g., pending/overdue corrective actions vs resolved status,
 * unresolved discrepancy notes, or conflicting verification dates).
 */
export function detectConflicts(record, referenceDate = new Date()) {
  const conflicts = Array.isArray(record?.conflicts) ? [...record.conflicts] : [];
  const today = todayUtc(referenceDate);

  const overdueActions = (record?.correctiveActions || []).filter(
    (a) => a.status !== 'completed' && a.dueDate && a.dueDate < today
  );
  if (overdueActions.length > 0 && record.status === INSPECTION_STATUSES.RESOLVED) {
    conflicts.push({
      id: 'auto-conflict-overdue-resolved',
      field: 'status',
      summary: `Record is marked resolved, but ${overdueActions.length} corrective action(s) are pending past due date.`,
      status: 'open',
    });
  }

  if (
    record?.recordTier === RECORD_TIERS.OFFICIAL_PUBLIC &&
    Array.isArray(record.parentObservations) &&
    record.parentObservations.length > 0
  ) {
    conflicts.push({
      id: 'auto-conflict-mixed-tier',
      field: 'recordTier',
      summary: 'Unverified community observations exist alongside an official record and must be displayed separately.',
      status: 'open',
    });
  }

  return conflicts;
}

/**
 * Ingests a batch of inspection records:
 * - Validates fields, dates, authority-jurisdiction mapping, and PII rules
 * - Skips identical duplicates cleanly
 * - Rejects conflicting duplicate stableIds transparently
 */
export function ingestInspectionBatch(records = [], existingRecords = []) {
  const byId = new Map((existingRecords || []).map((r) => [r.stableId, r]));
  const accepted = [];
  const skippedDuplicates = [];
  const rejected = [];

  for (const raw of records) {
    const validation = validateRecord(raw);
    if (!validation.isValid) {
      rejected.push({
        stableId: raw?.stableId || 'unknown',
        errors: validation.errors,
      });
      continue;
    }

    const prior = byId.get(raw.stableId);
    if (prior) {
      if (
        prior.title === raw.title &&
        prior.publicationDate === raw.publicationDate &&
        prior.sourceUrl === raw.sourceUrl &&
        prior.status === raw.status
      ) {
        skippedDuplicates.push(raw.stableId);
      } else {
        rejected.push({
          stableId: raw.stableId,
          errors: [`Conflicting duplicate stableId: ${raw.stableId}`],
        });
      }
      continue;
    }

    const clean = redactRecordForPublic({
      ...raw,
      missingFields: computeMissingFields(raw),
      conflicts: detectConflicts(raw),
    });
    byId.set(clean.stableId, clean);
    accepted.push(clean);
  }

  return {
    accepted,
    skippedDuplicates,
    rejected,
    allRecords: Array.from(byId.values()),
  };
}

// ============================================================
// Search, Filtering, Deterministic Sorting & Explainability
// ============================================================

function expandSearchTerms(rawTerm) {
  const clean = String(rawTerm || '').trim().toLowerCase();
  if (!clean) return [];
  const tokens = clean.split(/\s+/).filter(Boolean);
  const expanded = new Set([clean, ...tokens]);
  for (const token of tokens) {
    if (SEARCH_SYNONYMS[token]) {
      for (const syn of SEARCH_SYNONYMS[token]) {
        expanded.add(syn);
      }
    }
    for (const [key, syns] of Object.entries(SEARCH_SYNONYMS)) {
      if (syns.some((s) => s.includes(token))) {
        expanded.add(key);
        for (const syn of syns) expanded.add(syn);
      }
    }
  }
  return Array.from(expanded);
}

function getSearchMatchReasons(record, expandedTerms) {
  if (expandedTerms.length === 0) return [];
  const reasons = [];
  const checks = [
    ['title', record.title],
    ['locality', record.locality],
    ['jurisdiction/authority', `${record.jurisdiction} ${record.authority}`],
    [
      'official findings',
      (record.observations || [])
        .map((obs) => (typeof obs === 'string' ? obs : obs?.text || ''))
        .join(' '),
    ],
    [
      'community observations',
      (record.parentObservations || []).map((obs) => obs?.text || '').join(' '),
    ],
    [
      'corrective actions',
      (record.correctiveActions || [])
        .map((a) => `${a?.owner || ''} ${a?.description || ''}`)
        .join(' '),
    ],
    ['guidance', (record.explanatoryGuidance || []).map((g) => g?.text || '').join(' ')],
  ];

  for (const [label, haystackRaw] of checks) {
    const haystack = String(haystackRaw || '').toLowerCase();
    if (!haystack) continue;
    const hit = expandedTerms.find((t) => haystack.includes(t));
    if (hit) {
      reasons.push(`Matched "${hit}" in ${label}`);
    }
  }
  return reasons;
}

/**
 * Filters records across jurisdiction, locality, authority, date range, record type,
 * record tier, status, stale state, and plain-language/official-term search.
 * Applies deterministic sorting and attaches `whyMatched` reasons.
 */
export function filterRecords(records = [], filters = {}, referenceDate = new Date()) {
  const {
    jurisdiction,
    locality,
    authority,
    status,
    recordType,
    recordTier,
    dateFrom,
    dateTo,
    searchTerm,
    staleOnly,
    sortBy = 'default_stale_first',
    includePrivate = false,
  } = filters || {};

  const expandedTerms = expandSearchTerms(searchTerm);
  const localityNeedle = String(locality || '').trim().toLowerCase();

  const matched = [];
  for (const record of records) {
    if (!record) continue;
    if (!includePrivate && record.recordTier === RECORD_TIERS.PRIVATE_NOTE) {
      continue;
    }
    if (jurisdiction && record.jurisdiction !== jurisdiction) continue;
    if (authority && record.authority !== authority) continue;
    if (status && record.status !== status) continue;
    if (recordType && record.recordType !== recordType) continue;
    if (recordTier && record.recordTier !== recordTier) continue;
    if (localityNeedle && !String(record.locality || '').toLowerCase().includes(localityNeedle)) {
      continue;
    }

    if (dateFrom || dateTo) {
      const pubIso = String(record.publicationDate || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pubIso)) continue;
      if (dateFrom && pubIso < String(dateFrom).slice(0, 10)) continue;
      if (dateTo && pubIso > String(dateTo).slice(0, 10)) continue;
    }

    const recordStale = isStale(record, referenceDate);
    if (staleOnly && !recordStale) continue;

    let searchReasons = [];
    if (expandedTerms.length > 0) {
      searchReasons = getSearchMatchReasons(record, expandedTerms);
      if (searchReasons.length === 0) continue;
    }

    const filterReasons = [];
    if (jurisdiction) filterReasons.push(`Jurisdiction = ${jurisdiction}`);
    if (localityNeedle) filterReasons.push(`Locality matches "${locality}"`);
    if (authority) filterReasons.push(`Authority = ${authority}`);
    if (recordType) filterReasons.push(`Record type = ${recordType}`);
    if (recordTier) filterReasons.push(`Tier = ${recordTier}`);
    if (status) filterReasons.push(`Status = ${status}`);
    if (staleOnly) filterReasons.push('Flagged stale');

    matched.push({
      ...record,
      whyMatched: [...searchReasons, ...filterReasons],
    });
  }

  matched.sort((a, b) => {
    if (sortBy === 'publication_asc') {
      const cmp = String(a.publicationDate || '').localeCompare(String(b.publicationDate || ''));
      if (cmp !== 0) return cmp;
    } else if (sortBy === 'publication_desc') {
      const cmp = String(b.publicationDate || '').localeCompare(String(a.publicationDate || ''));
      if (cmp !== 0) return cmp;
    } else if (sortBy === 'verification_oldest') {
      const cmp = String(a.lastVerified || '').localeCompare(String(b.lastVerified || ''));
      if (cmp !== 0) return cmp;
    } else if (sortBy === 'title_asc') {
      const cmp = String(a.title || '').localeCompare(String(b.title || ''));
      if (cmp !== 0) return cmp;
    } else {
      // default_stale_first: stale records first, then newest publicationDate, then stableId
      const aStale = isStale(a, referenceDate);
      const bStale = isStale(b, referenceDate);
      if (aStale && !bStale) return -1;
      if (!aStale && bStale) return 1;
      const dateCmp = String(b.publicationDate || '').localeCompare(String(a.publicationDate || ''));
      if (dateCmp !== 0) return dateCmp;
    }
    return String(a.stableId || '').localeCompare(String(b.stableId || ''));
  });

  return matched;
}

/**
 * Summarizes active filters and explains why results matched.
 */
export function getFilterSummary(records = [], filters = {}) {
  const {
    jurisdiction,
    locality,
    authority,
    recordType,
    status,
    recordTier,
    dateFrom,
    dateTo,
    searchTerm,
    staleOnly,
  } = filters || {};

  const matchingCriteria = [];
  if (jurisdiction) matchingCriteria.push(`Jurisdiction: ${jurisdiction}`);
  if (locality) matchingCriteria.push(`Locality: "${locality}"`);
  if (authority) matchingCriteria.push(`Authority: ${authority}`);
  if (recordType) matchingCriteria.push(`Record type: ${recordType}`);
  if (status) matchingCriteria.push(`Status: ${status}`);
  if (recordTier) matchingCriteria.push(`Record tier: ${recordTier}`);
  if (dateFrom || dateTo) {
    matchingCriteria.push(`Date range: ${dateFrom || 'earliest'} to ${dateTo || 'latest'}`);
  }
  if (staleOnly) matchingCriteria.push('Stale records only');
  if (searchTerm) matchingCriteria.push(`Search: "${searchTerm}"`);

  return {
    totalRecords: records.length,
    matchingCriteria,
    explain: () => {
      if (matchingCriteria.length === 0) {
        return `Showing all ${records.length} record(s). Use filters or search to narrow results.`;
      }
      return `Showing ${records.length} record(s) matching: ${matchingCriteria.join(' • ')}`;
    },
  };
}

// ============================================================
// Aggregation & Analytics
// ============================================================

/**
 * Aggregates inspection, freshness, corrective-action, conflict, and follow-up statistics.
 */
export function aggregateRecords(records = [], referenceDate = new Date()) {
  if (!records || records.length === 0) {
    return {
      totalRecords: 0,
      byStatus: {},
      byTier: {},
      byType: {},
      byJurisdiction: {},
      staleCount: 0,
      conflictCount: 0,
      missingInfoCount: 0,
      totalCorrectiveActions: 0,
      pendingCorrectiveActions: 0,
      overdueCorrectiveActions: 0,
      completedCorrectiveActions: 0,
      totalFollowUpVisits: 0,
      communityObservationCount: 0,
      officialObservationCount: 0,
      averageDaysSinceVerification: 0,
    };
  }

  const byStatus = {};
  const byTier = {};
  const byType = {};
  const byJurisdiction = {};
  const today = todayUtc(referenceDate);

  let staleCount = 0;
  let conflictCount = 0;
  let missingInfoCount = 0;
  let totalCorrectiveActions = 0;
  let pendingCorrectiveActions = 0;
  let overdueCorrectiveActions = 0;
  let completedCorrectiveActions = 0;
  let totalFollowUpVisits = 0;
  let communityObservationCount = 0;
  let officialObservationCount = 0;
  let totalDaysSinceVerification = 0;
  let verifiedDaysCount = 0;

  for (const record of records) {
    byStatus[record.status] = (byStatus[record.status] || 0) + 1;
    byTier[record.recordTier] = (byTier[record.recordTier] || 0) + 1;
    if (record.recordType) {
      byType[record.recordType] = (byType[record.recordType] || 0) + 1;
    }
    byJurisdiction[record.jurisdiction] = (byJurisdiction[record.jurisdiction] || 0) + 1;

    if (isStale(record, referenceDate)) staleCount++;

    const conflicts = detectConflicts(record, referenceDate);
    if (conflicts.length > 0) conflictCount++;

    const missing = computeMissingFields(record);
    if (missing.length > 0 || (record.missingFields || []).length > 0) missingInfoCount++;

    for (const action of record.correctiveActions || []) {
      totalCorrectiveActions++;
      if (action.status === 'completed') {
        completedCorrectiveActions++;
      } else {
        pendingCorrectiveActions++;
        if (action.dueDate && action.dueDate < today) {
          overdueCorrectiveActions++;
        }
      }
    }

    totalFollowUpVisits += (record.followUpVisits || []).length;
    communityObservationCount += (record.parentObservations || []).length;
    officialObservationCount += (record.observations || []).length;

    const age = daysSinceVerification(record, referenceDate);
    if (age !== null && age >= 0) {
      totalDaysSinceVerification += age;
      verifiedDaysCount++;
    }
  }

  return {
    totalRecords: records.length,
    byStatus,
    byTier,
    byType,
    byJurisdiction,
    staleCount,
    conflictCount,
    missingInfoCount,
    totalCorrectiveActions,
    pendingCorrectiveActions,
    overdueCorrectiveActions,
    completedCorrectiveActions,
    totalFollowUpVisits,
    communityObservationCount,
    officialObservationCount,
    averageDaysSinceVerification:
      verifiedDaysCount > 0 ? Math.round(totalDaysSinceVerification / verifiedDaysCount) : 0,
  };
}

/**
 * Computes jurisdiction percentage distribution summing cleanly across records.
 */
export function getJurisdictionDistribution(records = []) {
  if (!records || records.length === 0) return {};
  const counts = {};
  for (const record of records) {
    counts[record.jurisdiction] = (counts[record.jurisdiction] || 0) + 1;
  }
  const total = records.length;
  return Object.fromEntries(
    Object.entries(counts).map(([key, value]) => [key, Math.round((value / total) * 100)])
  );
}

// ============================================================
// Role Permissions & Evidence Validation
// ============================================================

export function canPerformRoleAction(role = 'citizen', actionKey) {
  const normalized = Object.hasOwn(ROLE_CAPABILITIES, role) ? role : 'citizen';
  return Boolean(ROLE_CAPABILITIES[normalized]?.[actionKey]);
}

/**
 * Validates an evidence upload (extension, MIME type, size <= 5MB, zero SVG/script,
 * clean filename) and marks it private by default.
 */
export function validateEvidenceUpload(file, evidenceCategory = 'document') {
  const errors = [];
  const warnings = [];

  if (!file || typeof file !== 'object') {
    return { isValid: false, errors: ['No file provided'], warnings, privateByDefault: true };
  }

  const name = String(file.name || '').trim();
  const lowerName = name.toLowerCase();
  const mime = String(file.type || '').toLowerCase();
  const size = Number(file.size) || 0;

  if (!name) {
    errors.push('Filename is required');
  } else {
    const hasBlockedExt = EVIDENCE_POLICY.blockedExtensions.some((ext) => lowerName.endsWith(ext));
    if (hasBlockedExt) {
      errors.push(`Blocked unsafe file extension in ${name}`);
    }
    const hasAllowedExt = EVIDENCE_POLICY.allowedExtensions.some((ext) => lowerName.endsWith(ext));
    if (!hasAllowedExt) {
      errors.push(`Unsupported file extension for ${name} (allowed: JPG, PNG, WebP, PDF)`);
    }
    const pii = detectSensitiveData(name);
    if (pii.length > 0) {
      errors.push(`Filename contains sensitive identifier (${pii.map((f) => f.label).join(', ')}); rename before attaching`);
    }
  }

  if (!mime || !EVIDENCE_POLICY.allowedMimeTypes.includes(mime)) {
    errors.push(`Unsupported file type: ${mime || 'unknown'}`);
  }

  if (size <= 0) {
    errors.push('File is empty (0 B)');
  } else if (size > EVIDENCE_POLICY.maxSizeBytes) {
    errors.push(`File too large: ${formatBytes(size)} (max: ${formatBytes(EVIDENCE_POLICY.maxSizeBytes)})`);
  }

  if (mime === 'application/pdf') {
    warnings.push('PDF internal metadata is not stripped in-browser; verify no child names or contact details appear inside.');
  } else if (mime.startsWith('image/')) {
    warnings.push('Verify faces, school badges, and signboards are cropped/blurred before external sharing.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    category: evidenceCategory,
    privateByDefault: true,
    metadataStrippedRequired: mime.startsWith('image/'),
  };
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default {
  createNewRecord,
  transitionStatus,
  addCommunityObservation,
  moderateCommunityObservations,
  supersedeRecord,
  detectConflicts,
  ingestInspectionBatch,
  filterRecords,
  getFilterSummary,
  aggregateRecords,
  getJurisdictionDistribution,
  canPerformRoleAction,
  validateEvidenceUpload,
};
