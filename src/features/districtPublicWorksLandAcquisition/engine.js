/**
 * @file engine.js
 * @description Pure deterministic domain engine for the Public District Public Works
 * Land Acquisition Compensation Record Navigation Workspace (#5619).
 *
 * Reuses Civic Help Setu shared services:
 *  - parseDay / istDay (src/services/issue2356ScholarshipAlertService.js)
 *  - checkSourceFreshness (src/services/issue3384LandAcquisitionAwardExplainerService.js)
 *  - roleOf (src/services/accessControl.js)
 *
 * Covers:
 *  - Explicit status & staleness resolution (unavailable/conflicting/withdrawn/superseded/stale/verified)
 *  - Hierarchical jurisdiction matching & cross-jurisdiction isolation warning
 *  - Source ingestion with validation, deduplication, source updates, conflict & stale detection
 *  - Side-by-side document version comparison diffs
 *  - Searchable timeline keeping authority_published separate from user_observation
 *  - Role-gated human editorial review workflow with append-only audit log
 *  - Privacy-audited evidence bundle export (JSON, CSV, plain text) with zero legal calculations
 */

import { roleOf } from '../../services/accessControl.js';
import { istDay, parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { checkSourceFreshness } from '../../services/issue3384LandAcquisitionAwardExplainerService.js';
import {
  auditPayloadForSensitiveData,
  canonicalizeSourceUrl,
  containsSensitiveLandholderData,
  escapeCsvCell,
  getSafeOfficialHttpsUrl,
  redactLandholderText,
  sanitizeParcelAlias,
  sanitizeText,
} from './privacy.js';
import {
  BOUNDARY_NOTICES,
  DATA_LAYERS,
  DATA_LAYER_LABELS,
  DEFAULT_REFERENCE_DATE,
  EDITORIAL_CATEGORIES,
  EDITORIAL_DECISIONS,
  MODULE_SCHEMA_VERSION,
  OBSERVATION_TYPES,
  RECORD_STATUSES,
  STATUS_DEFINITIONS,
  buildDocumentContentFingerprint,
  computeDeterministicChecksum,
  createDocumentSchema,
  isValidIsoDay,
  validateEntityRecord,
} from './schemas.js';

export function getReferenceDay(overrideDay) {
  if (overrideDay && parseDay(overrideDay)) return overrideDay;
  return istDay(Date.now()) || DEFAULT_REFERENCE_DATE;
}

/**
 * Resolves a document's explicit display status and flags.
 * Explicit states (`unavailable`, `conflicting`, `withdrawn`, `superseded`, `rejected`)
 * always take precedence over age-based freshness.
 */
export function resolveRecordStatus(doc, referenceDay = DEFAULT_REFERENCE_DATE) {
  const refDay = getReferenceDay(referenceDay);
  const checkDate = doc?.lastReviewedAt || (typeof doc?.retrievedAt === 'string' ? doc.retrievedAt.slice(0, 10) : null);
  const refDateObj = new Date(`${refDay}T23:59:59Z`);
  const freshness = checkDate
    ? checkSourceFreshness(`${checkDate}T00:00:00Z`, refDateObj)
    : { fresh: false, ageDays: null, status: 'UNKNOWN' };
  const futureDate = Boolean(
    (checkDate && checkDate > refDay) || (doc?.publishedDate && doc.publishedDate > refDay),
  );
  const flags = [];

  if (doc?.availability === 'unavailable' && doc?.status !== RECORD_STATUSES.WITHDRAWN) {
    flags.push('unavailable');
    if (!freshness.fresh) flags.push('stale');
    return {
      status: RECORD_STATUSES.UNAVAILABLE,
      definition: STATUS_DEFINITIONS.unavailable,
      freshness,
      checkDate,
      futureDate,
      flags,
    };
  }

  if (doc?.status === RECORD_STATUSES.REJECTED) {
    return {
      status: RECORD_STATUSES.REJECTED,
      definition: STATUS_DEFINITIONS.rejected,
      freshness,
      checkDate,
      futureDate,
      flags: ['rejected'],
    };
  }

  if (doc?.status === RECORD_STATUSES.WITHDRAWN) {
    return {
      status: RECORD_STATUSES.WITHDRAWN,
      definition: STATUS_DEFINITIONS.withdrawn,
      freshness,
      checkDate,
      futureDate,
      flags: ['withdrawn'],
    };
  }

  if (doc?.status === RECORD_STATUSES.CONFLICTING || doc?.conflictWithId) {
    flags.push('conflicting');
    if (!freshness.fresh) flags.push('stale');
    return {
      status: RECORD_STATUSES.CONFLICTING,
      definition: STATUS_DEFINITIONS.conflicting,
      freshness,
      checkDate,
      futureDate,
      flags,
    };
  }

  if (doc?.status === RECORD_STATUSES.SUPERSEDED || doc?.supersededById) {
    return {
      status: RECORD_STATUSES.SUPERSEDED,
      definition: STATUS_DEFINITIONS.superseded,
      freshness,
      checkDate,
      futureDate,
      flags: ['superseded'],
    };
  }

  if (futureDate) {
    return {
      status: RECORD_STATUSES.PENDING_REVIEW,
      definition: STATUS_DEFINITIONS.pending_review,
      freshness,
      checkDate,
      futureDate: true,
      flags: ['future_timestamp', 'pending_review'],
    };
  }

  if (doc?.status === RECORD_STATUSES.PENDING_REVIEW) {
    if (!freshness.fresh) flags.push('stale');
    flags.push('pending_review');
    return {
      status: RECORD_STATUSES.PENDING_REVIEW,
      definition: STATUS_DEFINITIONS.pending_review,
      freshness,
      checkDate,
      futureDate,
      flags,
    };
  }

  if (!checkDate || !freshness.fresh || doc?.status === RECORD_STATUSES.STALE) {
    return {
      status: RECORD_STATUSES.STALE,
      definition: STATUS_DEFINITIONS.stale,
      freshness,
      checkDate,
      futureDate,
      flags: ['stale'],
    };
  }

  if (doc?.effectivePeriod?.end && doc.effectivePeriod.end < refDay) {
    flags.push('period_ended');
  }

  return {
    status: RECORD_STATUSES.VERIFIED,
    definition: STATUS_DEFINITIONS.verified,
    freshness,
    checkDate,
    futureDate,
    flags,
  };
}

/**
 * Matches a record's jurisdiction key against a selected scope using strict
 * hierarchical ancestry (`IN` -> `IN/MH` -> `IN/MH/NASHIK` -> `IN/MH/NASHIK/RING-RD`).
 *
 * Returns:
 *  - `exact`: exact scope match
 *  - `descendant`: narrower child record inside the selected scope
 *  - `ancestor_statute`: broader parent/national reference applicable only after local confirmation
 *  - `unrelated`: different district/branch (must NOT silently mix)
 */
export function matchJurisdiction(recordJurisdictionKey, selectedJurisdictionKey) {
  const recKey = String(recordJurisdictionKey || '').trim().toUpperCase();
  const selKey = String(selectedJurisdictionKey || '').trim().toUpperCase();

  if (!selKey || selKey === 'ALL') {
    return { matched: true, relation: 'all', localApplicability: recKey === 'IN' ? 'confirm_locally' : 'scoped' };
  }
  if (!recKey) {
    return { matched: false, relation: 'unrelated', localApplicability: 'unknown' };
  }
  if (recKey === selKey) {
    return { matched: true, relation: 'exact', localApplicability: 'direct' };
  }
  if (recKey.startsWith(`${selKey}/`)) {
    return { matched: true, relation: 'descendant', localApplicability: 'direct_subscope' };
  }
  if (selKey.startsWith(`${recKey}/`)) {
    return { matched: true, relation: 'ancestor_statute', localApplicability: 'confirm_locally' };
  }
  return { matched: false, relation: 'unrelated', localApplicability: 'out_of_scope' };
}

export function filterDocumentsByJurisdiction(documents = [], selectedJurisdictionKey = 'ALL', { includeAncestors = true } = {}) {
  return documents
    .map((doc) => ({ doc, match: matchJurisdiction(doc.jurisdictionKey, selectedJurisdictionKey) }))
    .filter(({ match }) => {
      if (!match.matched) return false;
      if (!includeAncestors && match.relation === 'ancestor_statute') return false;
      return true;
    })
    .map(({ doc, match }) => ({
      ...doc,
      jurisdictionMatch: match,
    }));
}

export function detectCrossJurisdictionMix(records = []) {
  const districtScopes = new Set();
  for (const record of records) {
    const parts = String(record?.jurisdictionKey || '').toUpperCase().split('/').filter(Boolean);
    if (parts.length >= 3) {
      districtScopes.add(parts.slice(0, 3).join('/'));
    }
  }
  const scopes = [...districtScopes].sort();
  return {
    mixed: scopes.length > 1,
    scopes,
  };
}

/**
 * Side-by-side comparison of two document versions or records.
 */
export function compareDocumentVersions(leftDoc, rightDoc) {
  if (!leftDoc || !rightDoc) {
    return {
      comparable: false,
      sameDocumentFamily: false,
      diffs: [],
      changedCount: 0,
      hasEffectivePeriodShift: false,
      hasSourceChange: false,
      hasStatusChange: false,
    };
  }

  const normalizeArray = (arr) => (Array.isArray(arr) ? arr.map((x) => String(x)).sort().join(', ') : '');
  const normalizeForms = (forms) =>
    Array.isArray(forms) ? forms.map((f) => `${f.formCode || ''}:${f.title || ''}`).sort().join(' | ') : '';

  const fields = [
    { key: 'versionLabel', label: 'Version', left: leftDoc.versionLabel || `v${leftDoc.version ?? 1}`, right: rightDoc.versionLabel || `v${rightDoc.version ?? 1}` },
    { key: 'status', label: 'Status', left: leftDoc.status || '', right: rightDoc.status || '' },
    { key: 'availability', label: 'Availability', left: leftDoc.availability || 'available', right: rightDoc.availability || 'available' },
    { key: 'authorityId', label: 'Responsible Authority', left: leftDoc.authorityId || '', right: rightDoc.authorityId || '' },
    { key: 'jurisdictionKey', label: 'Jurisdiction', left: leftDoc.jurisdictionKey || '', right: rightDoc.jurisdictionKey || '' },
    { key: 'title', label: 'Title', left: leftDoc.title || '', right: rightDoc.title || '' },
    { key: 'referenceCode', label: 'Reference Code', left: leftDoc.referenceCode || '', right: rightDoc.referenceCode || '' },
    { key: 'sourceUrl', label: 'Source URL', left: leftDoc.sourceUrl || '', right: rightDoc.sourceUrl || '' },
    { key: 'publishedDate', label: 'Published Date', left: leftDoc.publishedDate || 'Unavailable', right: rightDoc.publishedDate || 'Unavailable' },
    { key: 'effectiveStart', label: 'Effective Start', left: leftDoc.effectivePeriod?.start || 'Unavailable', right: rightDoc.effectivePeriod?.start || 'Unavailable' },
    { key: 'effectiveEnd', label: 'Effective End', left: leftDoc.effectivePeriod?.end || (leftDoc.effectivePeriod?.ongoing ? 'Ongoing' : 'Unavailable'), right: rightDoc.effectivePeriod?.end || (rightDoc.effectivePeriod?.ongoing ? 'Ongoing' : 'Unavailable') },
    { key: 'retrievedAt', label: 'Retrieved At (UTC)', left: leftDoc.retrievedAt || '', right: rightDoc.retrievedAt || '' },
    { key: 'lastReviewedAt', label: 'Last Reviewed Date', left: leftDoc.lastReviewedAt || 'Not reviewed', right: rightDoc.lastReviewedAt || 'Not reviewed' },
    { key: 'stageIds', label: 'Linked Stages', left: normalizeArray(leftDoc.stageIds), right: normalizeArray(rightDoc.stageIds) },
    { key: 'forms', label: 'Published Forms', left: normalizeForms(leftDoc.forms) || 'None listed', right: normalizeForms(rightDoc.forms) || 'None listed' },
    { key: 'summary', label: 'Summary', left: leftDoc.summary || '', right: rightDoc.summary || '' },
    { key: 'officialRuleNote', label: 'Official Rule Note', left: leftDoc.officialRuleNote || '', right: rightDoc.officialRuleNote || '' },
  ];

  const diffs = fields.map((f) => {
    let changeType = 'unchanged';
    if (f.left !== f.right) {
      if (!f.left || f.left === 'Unavailable' || f.left === 'None listed') changeType = 'added';
      else if (!f.right || f.right === 'Unavailable' || f.right === 'None listed') changeType = 'removed';
      else changeType = 'changed';
    }
    return { ...f, changeType };
  });

  const changedFields = diffs.filter((d) => d.changeType !== 'unchanged');
  const changedKeys = new Set(changedFields.map((d) => d.key));

  return {
    comparable: true,
    sameDocumentFamily: Boolean(leftDoc.documentKey && leftDoc.documentKey === rightDoc.documentKey),
    leftId: leftDoc.id,
    rightId: rightDoc.id,
    diffs,
    changedCount: changedFields.length,
    hasEffectivePeriodShift: changedKeys.has('effectiveStart') || changedKeys.has('effectiveEnd'),
    hasSourceChange: changedKeys.has('sourceUrl'),
    hasStatusChange: changedKeys.has('status') || changedKeys.has('availability'),
  };
}

/**
 * Source ingestion pipeline:
 *  - Validates schema, official HTTPS URL, domain allowlist, dates, authority/jurisdiction links, & zero PII
 *  - Deduplicates identical records by checksum or (documentKey/canonicalUrl + version + fingerprint)
 *  - Detects source updates (higher version supersedes older version; lower version rejected)
 *  - Detects conflicts (same id or canonical URL + version with divergent content/dates)
 *  - Detects stale records relative to `referenceDate`
 */
export function ingestSourceRecords(
  existingDocuments = [],
  incomingRecords = [],
  { referenceDate = DEFAULT_REFERENCE_DATE, authorities = [], jurisdictions = [] } = {},
) {
  const refDay = getReferenceDay(referenceDate);
  const authorityIds = new Set(authorities.map((a) => a.id));
  const jurisdictionMap = new Map(jurisdictions.map((j) => [j.key.toUpperCase(), j]));

  let docs = existingDocuments.map((d) => ({ ...d }));
  const events = [];
  const generatedEditorialFlags = [];
  const summary = {
    accepted: 0,
    updated: 0,
    superseded: 0,
    duplicates: 0,
    conflicts: 0,
    stale: 0,
    rejected: 0,
  };

  if (!Array.isArray(incomingRecords)) {
    return {
      documents: existingDocuments,
      summary: { ...summary, rejected: 1 },
      events: [{ outcome: 'rejected', id: 'batch', reasons: ['Incoming payload must be an array of document objects.'] }],
      generatedEditorialFlags,
    };
  }

  for (const raw of incomingRecords) {
    const reasons = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      summary.rejected += 1;
      events.push({ outcome: 'rejected', id: 'invalid-item', reasons: ['Item must be a plain object.'] });
      continue;
    }

    const candidate = createDocumentSchema({
      ...raw,
      id: sanitizeText(raw.id || '', 81).toLowerCase(),
      documentKey: sanitizeText(raw.documentKey || raw.id || '', 81).toLowerCase(),
      title: sanitizeText(raw.title || '', 220),
      summary: sanitizeText(raw.summary || '', 500),
      officialRuleNote: sanitizeText(raw.officialRuleNote || '', 300),
      sourceName: sanitizeText(raw.sourceName || 'Official Source', 160),
      sourceUrl: typeof raw.sourceUrl === 'string' ? raw.sourceUrl.trim() : '',
      jurisdictionKey: String(raw.jurisdictionKey || '').trim().toUpperCase(),
      authorityId: sanitizeText(raw.authorityId || '', 80),
      referenceCode: raw.referenceCode ? sanitizeText(raw.referenceCode, 60) : null,
      checksum: undefined,
    });

    const structural = validateEntityRecord(candidate);
    if (!structural.valid) reasons.push(...structural.errors);

    const jurisdiction = jurisdictionMap.get(candidate.jurisdictionKey);
    if (jurisdictions.length > 0 && !jurisdiction) {
      reasons.push(`Unknown jurisdictionKey: ${candidate.jurisdictionKey}`);
    }
    if (authorities.length > 0 && !authorityIds.has(candidate.authorityId)) {
      reasons.push(`Unknown authorityId: ${candidate.authorityId}`);
    }

    const safeUrl = getSafeOfficialHttpsUrl(candidate.sourceUrl, {
      officialOnly: true,
      allowedHosts: jurisdiction?.officialHostAllowlist || [],
    });
    if (!safeUrl) {
      reasons.push('sourceUrl must be a credential-free HTTPS URL on an allowlisted .gov.in/.nic.in host.');
    }

    const textToAudit = [candidate.title, candidate.summary, candidate.officialRuleNote, candidate.referenceCode || ''].join(' ');
    if (containsSensitiveLandholderData(textToAudit)) {
      reasons.push('Rejected due to potential personal/sensitive landholder data.');
    }

    if (reasons.length > 0) {
      summary.rejected += 1;
      events.push({ outcome: 'rejected', id: candidate.id || 'unknown', reasons });
      continue;
    }

    const candidateCanonicalUrl = canonicalizeSourceUrl(safeUrl);
    const fingerprint = buildDocumentContentFingerprint(candidate);
    const sealed = createDocumentSchema({ ...candidate, sourceUrl: safeUrl, checksum: fingerprint });

    const sourceSignature = (doc) =>
      JSON.stringify({
        documentKey: doc.documentKey || doc.id,
        version: doc.version,
        kind: doc.kind,
        authorityId: doc.authorityId,
        jurisdictionKey: doc.jurisdictionKey,
        title: doc.title,
        summary: doc.summary,
        canonicalUrl: canonicalizeSourceUrl(doc.sourceUrl),
        publishedDate: doc.publishedDate || null,
        effectiveStart: doc.effectivePeriod?.start || null,
        effectiveEnd: doc.effectivePeriod?.end || null,
        availability: doc.availability || 'available',
        officialRuleNote: doc.officialRuleNote || '',
      });
    const candidateSignature = sourceSignature(sealed);

    const exactDuplicate = docs.find(
      (existing) =>
        existing.checksum === sealed.checksum ||
        sourceSignature(existing) === candidateSignature,
    );
    if (exactDuplicate) {
      summary.duplicates += 1;
      events.push({
        outcome: 'duplicate',
        id: sealed.id,
        existingId: exactDuplicate.id,
        reasons: ['Exact checksum or canonical URL/version duplicate skipped.'],
      });
      continue;
    }

    const familyMatches = docs.filter(
      (existing) =>
        existing.documentKey === sealed.documentKey ||
        existing.id === sealed.id ||
        canonicalizeSourceUrl(existing.sourceUrl) === candidateCanonicalUrl,
    );

    const exactVersionConflict = familyMatches.find(
      (existing) =>
        (existing.id === sealed.id || existing.documentKey === sealed.documentKey) &&
        existing.version === sealed.version,
    );

    if (exactVersionConflict) {
      const conflictNote = `Ingestion conflict detected between ${exactVersionConflict.id} and ${sealed.id} (v${sealed.version}) on ${refDay}.`;
      const incomingId =
        docs.some((d) => d.id === sealed.id) ? `${sealed.id}-conflict-${sealed.checksum.slice(-4)}` : sealed.id;
      const flaggedExisting = createDocumentSchema({
        ...exactVersionConflict,
        status: RECORD_STATUSES.CONFLICTING,
        conflictWithId: incomingId,
        conflictNote,
        checksum: undefined,
      });
      const flaggedIncoming = createDocumentSchema({
        ...sealed,
        id: incomingId,
        status: RECORD_STATUSES.CONFLICTING,
        conflictWithId: exactVersionConflict.id,
        conflictNote,
        checksum: undefined,
      });
      docs = docs.map((d) => (d.id === exactVersionConflict.id ? flaggedExisting : d));
      docs.push(flaggedIncoming);
      summary.conflicts += 1;
      events.push({
        outcome: 'conflict',
        id: incomingId,
        existingId: exactVersionConflict.id,
        reasons: [conflictNote],
      });
      generatedEditorialFlags.push({
        id: `ed-ingest-conflict-${computeDeterministicChecksum(`${exactVersionConflict.id}:${incomingId}`)}`,
        dataLayer: DATA_LAYERS.EDITORIAL_REVIEW,
        category: 'conflict',
        linkedDocumentId: exactVersionConflict.id,
        jurisdictionKey: sealed.jurisdictionKey,
        summary: conflictNote,
        submittedByRole: 'system_ingestion',
        submittedAt: sealed.retrievedAt,
        status: 'open',
        decision: null,
        reviewerNote: null,
        reviewedAt: null,
        reviewedByRole: null,
      });
      continue;
    }

    const sameFamily = familyMatches.filter((existing) => existing.documentKey === sealed.documentKey);
    if (sameFamily.length > 0) {
      const highestExisting = sameFamily.reduce((max, cur) => (cur.version > max.version ? cur : max));
      if (sealed.version < highestExisting.version) {
        summary.rejected += 1;
        events.push({
          outcome: 'downgrade_rejected',
          id: sealed.id,
          existingId: highestExisting.id,
          reasons: [
            `Version v${sealed.version} is older than existing v${highestExisting.version}; silent downgrades are blocked.`,
          ],
        });
        continue;
      }

      const resolvedIncoming = resolveRecordStatus(sealed, refDay);
      const nextStatus =
        resolvedIncoming.status === RECORD_STATUSES.STALE ? RECORD_STATUSES.STALE : sealed.status;
      const supersededExisting = createDocumentSchema({
        ...highestExisting,
        status: RECORD_STATUSES.SUPERSEDED,
        supersededById: sealed.id,
        checksum: undefined,
      });
      const updatedIncoming = createDocumentSchema({
        ...sealed,
        supersedesId: highestExisting.id,
        status: nextStatus,
        checksum: undefined,
      });

      docs = docs.map((d) => (d.id === highestExisting.id ? supersededExisting : d));
      docs.push(updatedIncoming);
      summary.updated += 1;
      summary.superseded += 1;
      if (nextStatus === RECORD_STATUSES.STALE) summary.stale += 1;
      events.push({
        outcome: 'updated',
        id: updatedIncoming.id,
        supersededId: highestExisting.id,
        status: nextStatus,
        reasons: [`Newer version v${sealed.version} supersedes ${highestExisting.id} (v${highestExisting.version}).`],
      });
      continue;
    }

    const resolvedNew = resolveRecordStatus(sealed, refDay);
    const finalStatus =
      resolvedNew.status === RECORD_STATUSES.STALE ? RECORD_STATUSES.STALE : sealed.status;
    const finalDoc = createDocumentSchema({ ...sealed, status: finalStatus, checksum: undefined });
    docs.push(finalDoc);
    summary.accepted += 1;
    if (finalStatus === RECORD_STATUSES.STALE) summary.stale += 1;
    events.push({
      outcome: 'accepted',
      id: finalDoc.id,
      status: finalStatus,
      reasons:
        finalStatus === RECORD_STATUSES.STALE
          ? ['Accepted with STALE flag: retrieval/review date exceeds 90 days.']
          : ['Accepted into authority-published index.'],
    });
  }

  return { documents: docs, summary, events, generatedEditorialFlags };
}

/**
 * Validates and sanitizes a user-maintained chronology entry.
 * User observations stay strictly in `DATA_LAYERS.USER_OBSERVATION` and never
 * mutate authority-published documents.
 */
export function createUserObservationEntry(input, existingId = null) {
  const errors = [];
  const observationType = OBSERVATION_TYPES.includes(input?.observationType)
    ? input.observationType
    : 'notice_received';
  const eventDate = typeof input?.eventDate === 'string' ? input.eventDate.trim() : '';
  if (!isValidIsoDay(eventDate)) {
    errors.push('Event date must be a valid calendar date (YYYY-MM-DD).');
  }
  const jurisdictionKey = String(input?.jurisdictionKey || '').trim().toUpperCase();
  if (!jurisdictionKey) {
    errors.push('Select a jurisdiction scope before saving an observation.');
  }
  const rawAlias = typeof input?.parcelAlias === 'string' ? input.parcelAlias.trim() : '';
  const parcelAlias = rawAlias ? sanitizeParcelAlias(rawAlias, 12) : '';
  if (rawAlias && !parcelAlias) {
    errors.push('Parcel alias must be a short non-sensitive code (for example, P-01), not a khasra/survey/ID number.');
  }

  const redactedTitle = redactLandholderText(input?.title || '', 120);
  if (!redactedTitle.sanitized) {
    errors.push('Short factual title is required.');
  }
  const redactedNote = redactLandholderText(input?.note || '', 500);
  const redactionsApplied = [...new Set([...redactedTitle.redactions, ...redactedNote.redactions])];

  if (errors.length > 0) {
    return { ok: false, errors, entry: null, redactionsApplied };
  }

  const nowIso = new Date().toISOString();
  const id =
    existingId ||
    `obs-${computeDeterministicChecksum(`${eventDate}:${jurisdictionKey}:${redactedTitle.sanitized}:${Date.now()}`).slice(-8)}`;

  return {
    ok: true,
    errors: [],
    redactionsApplied,
    entry: {
      id,
      dataLayer: DATA_LAYERS.USER_OBSERVATION,
      observationType,
      eventDate,
      jurisdictionKey,
      stageId: sanitizeText(input?.stageId || '', 60) || null,
      linkedDocumentId: sanitizeText(input?.linkedDocumentId || '', 81) || null,
      parcelAlias,
      title: redactedTitle.sanitized,
      note: redactedNote.sanitized,
      redactionsApplied,
      recordedAt: nowIso,
      verificationLabel: 'Unverified user-maintained note',
    },
  };
}

/**
 * Builds a unified searchable timeline while explicitly preserving
 * `dataLayer` (`authority_published` vs `user_observation`) on every item.
 */
export function buildSearchableTimeline({
  documents = [],
  userObservations = [],
  authorities = [],
  filters = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const authorityById = new Map(authorities.map((a) => [a.id, a]));
  const refDay = getReferenceDay(referenceDate);
  const {
    query = '',
    jurisdictionKey = 'ALL',
    dataLayer = 'ALL',
    status = 'ALL',
    stageId = 'ALL',
    dateFrom = '',
    dateTo = '',
    sort = 'newest',
  } = filters;

  const officialEntries = documents.map((doc) => {
    const resolved = resolveRecordStatus(doc, refDay);
    const auth = authorityById.get(doc.authorityId);
    const date = doc.effectivePeriod?.start || doc.publishedDate || doc.retrievedAt.slice(0, 10);
    return {
      id: `tl-doc-${doc.id}`,
      sourceRecordId: doc.id,
      dataLayer: DATA_LAYERS.AUTHORITY_PUBLISHED,
      layerLabel: DATA_LAYER_LABELS.authority_published,
      date,
      title: doc.title,
      summary: doc.summary,
      jurisdictionKey: doc.jurisdictionKey,
      authorityLabel: auth?.shortName || doc.authorityId,
      stageIds: doc.stageIds || [],
      status: resolved.status,
      statusLabel: resolved.definition.label,
      sourceUrl: doc.sourceUrl,
      lastReviewedAt: doc.lastReviewedAt || doc.retrievedAt.slice(0, 10),
      versionLabel: doc.versionLabel || `v${doc.version}`,
      referenceCode: doc.referenceCode || null,
      jurisdictionMatch: matchJurisdiction(doc.jurisdictionKey, jurisdictionKey),
      illustrative: Boolean(doc.illustrative),
    };
  });

  const observationEntries = userObservations.map((obs) => ({
    id: `tl-obs-${obs.id}`,
    sourceRecordId: obs.id,
    dataLayer: DATA_LAYERS.USER_OBSERVATION,
    layerLabel: DATA_LAYER_LABELS.user_observation,
    date: obs.eventDate,
    title: obs.title,
    summary: obs.note,
    jurisdictionKey: obs.jurisdictionKey,
    authorityLabel: 'User-entered observation (not verified)',
    stageIds: obs.stageId ? [obs.stageId] : [],
    status: 'user_note',
    statusLabel: 'Personal Note (Unverified)',
    sourceUrl: null,
    lastReviewedAt: null,
    versionLabel: obs.parcelAlias ? `Alias ${obs.parcelAlias}` : 'Private note',
    referenceCode: obs.linkedDocumentId || null,
    jurisdictionMatch: matchJurisdiction(obs.jurisdictionKey, jurisdictionKey),
    illustrative: false,
  }));

  const normalizedQuery = String(query || '').trim().toLowerCase();

  return [...officialEntries, ...observationEntries]
    .filter((entry) => {
      if (dataLayer !== 'ALL' && entry.dataLayer !== dataLayer) return false;
      if (!entry.jurisdictionMatch.matched) return false;
      if (status !== 'ALL' && entry.status !== status) return false;
      if (stageId !== 'ALL' && !entry.stageIds.includes(stageId)) return false;
      if (dateFrom && entry.date < dateFrom) return false;
      if (dateTo && entry.date > dateTo) return false;
      if (normalizedQuery) {
        const haystack = [
          entry.title,
          entry.summary,
          entry.authorityLabel,
          entry.jurisdictionKey,
          entry.referenceCode || '',
          entry.statusLabel,
          entry.layerLabel,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === 'oldest') return a.date.localeCompare(b.date) || a.id.localeCompare(b.id);
      if (sort === 'title') return a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id);
      return b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
    });
}

/**
 * Creates a privacy-redacted editorial review flag for conflicts, sensitive
 * content, legal ambiguity, stale sources, or broken links.
 */
export function submitEditorialFlag(input, actor = null) {
  const errors = [];
  const category = EDITORIAL_CATEGORIES.includes(input?.category) ? input.category : 'metadata_correction';
  const linkedDocumentId = sanitizeText(input?.linkedDocumentId || '', 81);
  if (!linkedDocumentId) errors.push('Linked official document is required.');
  const redactedSummary = redactLandholderText(input?.summary || '', 450);
  if (!redactedSummary.sanitized) errors.push('Describe the conflict, sensitivity, or ambiguity briefly.');

  if (errors.length > 0) {
    return { ok: false, errors, item: null, redactionsApplied: redactedSummary.redactions };
  }

  const submittedAt = new Date().toISOString();
  const id = `ed-${computeDeterministicChecksum(`${linkedDocumentId}:${category}:${submittedAt}`).slice(-8)}`;
  return {
    ok: true,
    errors: [],
    redactionsApplied: redactedSummary.redactions,
    item: {
      id,
      dataLayer: DATA_LAYERS.EDITORIAL_REVIEW,
      category,
      linkedDocumentId,
      jurisdictionKey: String(input?.jurisdictionKey || 'IN').toUpperCase(),
      summary: redactedSummary.sanitized,
      submittedByRole: actor ? roleOf(actor) : 'guest',
      submittedAt,
      status: 'open',
      decision: null,
      reviewerNote: null,
      reviewedAt: null,
      reviewedByRole: null,
    },
  };
}

/**
 * Role-gated editorial review decision. Reuses `roleOf(actor)` from accessControl.js.
 * Only `admin` actors may record editorial decisions; non-admins are refused with
 * zero mutation. Never silently modifies the bundled static catalog.
 */
export function applyEditorialDecision({ queue = [], auditTrail = [], itemId, decision, note = '', actor = null }) {
  const actorRole = actor ? roleOf(actor) : 'guest';
  if (actorRole !== 'admin') {
    return {
      ok: false,
      code: 'FORBIDDEN',
      error: 'Only authenticated admin reviewers may record editorial decisions.',
      queue,
      auditTrail,
      auditEvent: null,
    };
  }
  if (!EDITORIAL_DECISIONS.includes(decision)) {
    return {
      ok: false,
      code: 'INVALID_DECISION',
      error: `Unsupported editorial decision: ${String(decision)}`,
      queue,
      auditTrail,
      auditEvent: null,
    };
  }
  const target = queue.find((item) => item.id === itemId);
  if (!target) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      error: `Editorial item not found: ${String(itemId)}`,
      queue,
      auditTrail,
      auditEvent: null,
    };
  }

  const redactedNote = redactLandholderText(note || '', 300);
  const reviewedAt = new Date().toISOString();
  const nextStatus = decision === 'reject_flag' ? 'dismissed' : decision === 'request_clarification' ? 'under_review' : 'resolved';

  const updatedItem = {
    ...target,
    status: nextStatus,
    decision,
    reviewerNote: redactedNote.sanitized || `Decision recorded: ${decision}`,
    reviewedAt,
    reviewedByRole: 'admin',
  };

  const prevDigest = auditTrail.length > 0 ? auditTrail[auditTrail.length - 1].eventDigest : 'GENESIS';
  const eventPayload = {
    itemId,
    linkedDocumentId: target.linkedDocumentId,
    category: target.category,
    beforeStatus: target.status,
    afterStatus: nextStatus,
    decision,
    reviewerRole: 'admin',
    note: updatedItem.reviewerNote,
    reviewedAt,
    prevDigest,
  };
  const auditEvent = {
    id: `aud-${computeDeterministicChecksum(JSON.stringify(eventPayload)).slice(-8)}`,
    ...eventPayload,
    eventDigest: computeDeterministicChecksum(JSON.stringify(eventPayload)),
  };

  return {
    ok: true,
    code: 'OK',
    error: null,
    queue: queue.map((item) => (item.id === itemId ? updatedItem : item)),
    auditTrail: [...auditTrail, auditEvent],
    auditEvent,
  };
}

/**
 * Builds an exportable evidence bundle separating authority-published records,
 * user-maintained chronology, version comparison diffs, and editorial statuses.
 * Zero compensation-due calculations.
 */
export function buildEvidenceBundle({
  jurisdictionKey = 'ALL',
  documents = [],
  authorities = [],
  userObservations = [],
  editorialQueue = [],
  comparison = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const refDay = getReferenceDay(referenceDate);
  const authorityById = new Map(authorities.map((a) => [a.id, a]));

  const officialRecords = documents
    .filter((doc) => matchJurisdiction(doc.jurisdictionKey, jurisdictionKey).matched)
    .map((doc) => {
      const resolved = resolveRecordStatus(doc, refDay);
      const auth = authorityById.get(doc.authorityId);
      return {
        dataLayer: DATA_LAYERS.AUTHORITY_PUBLISHED,
        id: doc.id,
        documentKey: doc.documentKey,
        title: doc.title,
        kind: doc.kind,
        version: doc.versionLabel || `v${doc.version}`,
        status: resolved.status,
        availability: doc.availability,
        authority: auth?.name || doc.authorityId,
        jurisdictionKey: doc.jurisdictionKey,
        effectivePeriod: doc.effectivePeriod,
        sourceUrl: doc.sourceUrl,
        retrievedAt: doc.retrievedAt,
        lastReviewedAt: doc.lastReviewedAt,
        referenceCode: doc.referenceCode,
        checksum: doc.checksum,
        officialRuleNote: doc.officialRuleNote,
      };
    });

  const userChronology = userObservations
    .filter((obs) => matchJurisdiction(obs.jurisdictionKey, jurisdictionKey).matched)
    .map((obs) => ({
      dataLayer: DATA_LAYERS.USER_OBSERVATION,
      verificationLabel: 'Unverified user-maintained note',
      id: obs.id,
      eventDate: obs.eventDate,
      observationType: obs.observationType,
      jurisdictionKey: obs.jurisdictionKey,
      parcelAlias: obs.parcelAlias || '',
      linkedDocumentId: obs.linkedDocumentId || null,
      title: redactLandholderText(obs.title, 120).sanitized,
      note: redactLandholderText(obs.note, 500).sanitized,
      recordedAt: obs.recordedAt,
    }));

  const editorialStatuses = editorialQueue
    .filter((item) => matchJurisdiction(item.jurisdictionKey, jurisdictionKey).matched)
    .map((item) => ({
      dataLayer: DATA_LAYERS.EDITORIAL_REVIEW,
      id: item.id,
      category: item.category,
      linkedDocumentId: item.linkedDocumentId,
      status: item.status,
      decision: item.decision,
      reviewedAt: item.reviewedAt,
      summary: redactLandholderText(item.summary, 400).sanitized,
    }));

  const bundle = {
    schemaVersion: MODULE_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    referenceDate: refDay,
    jurisdictionScope: jurisdictionKey,
    legalNotice: {
      nonGovernment: BOUNDARY_NOTICES.nonGovernment,
      noCompensationCalculated: BOUNDARY_NOTICES.noCalculation,
      outOfScope: BOUNDARY_NOTICES.outOfScope,
      layerSeparation: BOUNDARY_NOTICES.layerSeparation,
    },
    compensationCalculationPerformed: false,
    officialRecords,
    userChronology,
    editorialStatuses,
    comparisonSummary: comparison?.comparable
      ? {
          sameDocumentFamily: comparison.sameDocumentFamily,
          leftId: comparison.leftId,
          rightId: comparison.rightId,
          changedCount: comparison.changedCount,
          hasEffectivePeriodShift: comparison.hasEffectivePeriodShift,
          hasSourceChange: comparison.hasSourceChange,
          hasStatusChange: comparison.hasStatusChange,
          changes: comparison.diffs.filter((d) => d.changeType !== 'unchanged'),
        }
      : null,
  };

  const privacyAudit = auditPayloadForSensitiveData(bundle);
  return {
    ...bundle,
    privacyAudit,
    bundleChecksum: computeDeterministicChecksum(JSON.stringify({
      referenceDate: bundle.referenceDate,
      jurisdictionScope: bundle.jurisdictionScope,
      officialIds: officialRecords.map((r) => `${r.id}:${r.checksum}`),
      userIds: userChronology.map((u) => u.id),
    })),
  };
}

export function formatBundleAsJson(bundle) {
  return JSON.stringify(bundle, null, 2);
}

export function formatBundleAsCsv(bundle) {
  const headers = [
    'Data Layer',
    'Record ID',
    'Date / Effective Start',
    'Effective End',
    'Jurisdiction',
    'Authority / Origin',
    'Status',
    'Version / Alias',
    'Title',
    'Source URL',
    'Last Reviewed / Retrieved',
    'Note',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const rec of bundle.officialRecords || []) {
    rows.push(
      [
        'authority_published',
        rec.id,
        rec.effectivePeriod?.start || 'unavailable',
        rec.effectivePeriod?.end || (rec.effectivePeriod?.ongoing ? 'ongoing' : 'unavailable'),
        rec.jurisdictionKey,
        rec.authority,
        rec.status,
        rec.version,
        rec.title,
        rec.sourceUrl,
        rec.lastReviewedAt || rec.retrievedAt,
        rec.officialRuleNote || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  for (const obs of bundle.userChronology || []) {
    rows.push(
      [
        'user_observation_unverified',
        obs.id,
        obs.eventDate,
        '',
        obs.jurisdictionKey,
        'User-entered (unverified)',
        'user_note',
        obs.parcelAlias || '',
        obs.title,
        '',
        obs.recordedAt,
        obs.note || '',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return rows.join('\n');
}

export function formatBundleAsText(bundle) {
  const lines = [
    'DISTRICT PUBLIC WORKS LAND ACQUISITION RECORD NAVIGATION — EVIDENCE BUNDLE',
    `Schema: ${bundle.schemaVersion} | Reference Date: ${bundle.referenceDate} | Scope: ${bundle.jurisdictionScope}`,
    `Bundle Checksum: ${bundle.bundleChecksum} | Privacy Audit Clean: ${bundle.privacyAudit?.clean ? 'YES' : 'NO'}`,
    '',
    'BOUNDARIES & DISCLAIMERS',
    `- ${BOUNDARY_NOTICES.nonGovernment}`,
    `- ${BOUNDARY_NOTICES.noCalculation}`,
    `- ${BOUNDARY_NOTICES.outOfScope}`,
    '',
    `AUTHORITY-PUBLISHED RECORDS (${bundle.officialRecords?.length || 0})`,
    ...(bundle.officialRecords || []).map(
      (r) =>
        `- [${r.status.toUpperCase()}] ${r.title} (${r.version}) | ${r.jurisdictionKey} | ${r.authority} | Effective: ${r.effectivePeriod?.start || 'unavailable'} to ${r.effectivePeriod?.end || (r.effectivePeriod?.ongoing ? 'ongoing' : 'unavailable')} | Reviewed: ${r.lastReviewedAt || 'unknown'} | ${r.sourceUrl}`,
    ),
    '',
    `USER-MAINTAINED OBSERVATIONS — UNVERIFIED (${bundle.userChronology?.length || 0})`,
    ...(bundle.userChronology?.length
      ? bundle.userChronology.map(
          (u) =>
            `- [${u.eventDate}] ${u.title}${u.parcelAlias ? ` (Alias: ${u.parcelAlias})` : ''} | ${u.jurisdictionKey} | ${u.note}`,
        )
      : ['- None recorded.']),
    '',
    `EDITORIAL REVIEW STATUS (${bundle.editorialStatuses?.length || 0})`,
    ...(bundle.editorialStatuses || []).map(
      (e) => `- [${e.status.toUpperCase()}] (${e.category}) ${e.linkedDocumentId}: ${e.summary}`,
    ),
  ];
  return lines.join('\n');
}
