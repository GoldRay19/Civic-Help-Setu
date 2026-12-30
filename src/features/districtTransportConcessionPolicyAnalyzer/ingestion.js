/**
 * @file ingestion.js
 * @description Source ingestion pipeline with strict validation, deterministic
 * deduplication, version-update detection, stale-record detection, rule
 * conflict detection, and human editorial review routing (#5621).
 */

import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS,
  createDocumentRecord,
  daysBetweenUtc,
  deriveRecordStatus,
  effectivePeriodsOverlap,
  parseStrictIsoDate,
  validateDocument,
} from './schema.js';
import {
  containsSensitiveIdentifier,
  findForbiddenKeys,
  isOfficialTransportUrl,
  redactTransportText,
} from './privacy.js';

/**
 * Deterministic 32-bit FNV-1a hash encoded in lowercase hex for browser + SSR
 * deduplication and evidence bundle checksums (no Node crypto dependency).
 */
export function computeDeterministicHash(input) {
  const str = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeToken(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Computes a canonical fingerprint for a circular/document source.
 */
export function computeSourceFingerprint(doc) {
  const canonical = [
    normalizeToken(doc?.authorityId),
    normalizeToken(doc?.jurisdictionKey),
    normalizeToken(doc?.circularNumber),
    normalizeToken(doc?.version),
    normalizeToken(doc?.effectiveFrom),
    normalizeToken(doc?.effectiveUntil),
    normalizeToken(doc?.title),
    normalizeToken(doc?.plainSummary),
  ].join('|');
  return computeDeterministicHash(canonical);
}

/**
 * Validates an incoming source document before ingestion.
 * Rejects non-official URLs, invalid date orders, missing provenance,
 * forbidden personal-data keys, and embedded sensitive identifiers.
 */
export function validateIncomingSource(raw, context = {}) {
  const {
    authorities = [],
    programmes = [],
    jurisdictions = [],
  } = context;

  const errors = [];
  const warnings = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      errors: ['Incoming source must be a JSON object.'],
      warnings,
      normalized: null,
    };
  }

  const forbidden = findForbiddenKeys(raw);
  if (forbidden.length > 0) {
    errors.push(`Forbidden personal-data or verdict keys detected: ${forbidden.join(', ')}.`);
  }

  const normalized = createDocumentRecord({
    ...raw,
    title: redactTransportText(raw.title, { max: 240, multiline: false }).text,
    plainSummary: redactTransportText(raw.plainSummary, { max: 1200, multiline: true }).text,
    officialClauseExcerpt: raw.officialClauseExcerpt
      ? redactTransportText(raw.officialClauseExcerpt, { max: 1500, multiline: true }).text
      : null,
    transitionNote: raw.transitionNote
      ? redactTransportText(raw.transitionNote, { max: 600, multiline: true }).text
      : null,
    lifecycleStatus: raw.lifecycleStatus || 'draft',
  });

  const schemaCheck = validateDocument(normalized);
  errors.push(...schemaCheck.errors);

  // Check raw free-text fields for personal identifiers before redaction hides them
  const rawFreeText = [raw.title, raw.plainSummary, raw.officialClauseExcerpt, raw.transitionNote]
    .filter((v) => typeof v === 'string')
    .join(' ');
  if (containsSensitiveIdentifier(rawFreeText)) {
    errors.push('Incoming source text contains personal identifiers (Aadhaar, PAN, phone, email, OTP, or pass ID). Remove before ingesting.');
  }

  if (!normalized.sourceUrl || !isOfficialTransportUrl(normalized.sourceUrl)) {
    errors.push('sourceUrl must use HTTPS and belong to an official government or verified operator domain.');
  }
  if (!normalized.retrievedAt) {
    errors.push('retrievedAt timestamp is required for source provenance tracking.');
  }
  if (!normalized.effectiveFrom) {
    warnings.push('Missing effectiveFrom date — record will be flagged incomplete/pending review.');
  }
  if (!normalized.reviewedAt) {
    warnings.push('Missing reviewedAt date — human editorial review required before publication.');
  }

  if (authorities.length > 0 && !authorities.some((a) => a.authorityId === normalized.authorityId)) {
    errors.push(`Unknown authorityId: ${normalized.authorityId || '(empty)'}.`);
  }
  if (jurisdictions.length > 0 && !jurisdictions.some((j) => j.jurisdictionKey === normalized.jurisdictionKey)) {
    errors.push(`Unknown jurisdictionKey: ${normalized.jurisdictionKey || '(empty)'}.`);
  }
  if (programmes.length > 0 && Array.isArray(normalized.programmeIds)) {
    const validProgIds = new Set(programmes.map((p) => p.programmeId));
    const unknownProgs = normalized.programmeIds.filter((id) => !validProgIds.has(id));
    if (unknownProgs.length > 0) {
      errors.push(`Unknown programmeIds: ${unknownProgs.join(', ')}.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    normalized: errors.length === 0 ? normalized : null,
  };
}

/**
 * Classifies a candidate document against existing documents for exact duplicates,
 * near duplicates, or version-update candidates.
 */
export function detectDuplicates(candidate, existingDocs = []) {
  const candFingerprint = computeSourceFingerprint(candidate);
  const candCirc = normalizeToken(candidate?.circularNumber);
  const candVersion = normalizeToken(candidate?.version);
  const candAuth = normalizeToken(candidate?.authorityId);
  const candTitle = normalizeToken(candidate?.title);

  for (const existing of existingDocs) {
    const exFingerprint = computeSourceFingerprint(existing);
    if (candFingerprint === exFingerprint) {
      return {
        classification: 'exact_duplicate',
        matchedDocumentId: existing.documentId,
        reason: `Exact fingerprint match with ${existing.documentId} (${existing.circularNumber} v${existing.version}).`,
        fingerprint: candFingerprint,
      };
    }
    if (
      candAuth &&
      candAuth === normalizeToken(existing.authorityId) &&
      candCirc &&
      candCirc === normalizeToken(existing.circularNumber) &&
      candVersion === normalizeToken(existing.version)
    ) {
      return {
        classification: 'exact_duplicate',
        matchedDocumentId: existing.documentId,
        reason: `Duplicate circular number and version matching ${existing.documentId}.`,
        fingerprint: candFingerprint,
      };
    }
  }

  // Check explicit version update link
  if (candidate.supersedesDocumentId) {
    const superseded = existingDocs.find((d) => d.documentId === candidate.supersedesDocumentId);
    if (superseded) {
      return {
        classification: 'update_candidate',
        matchedDocumentId: superseded.documentId,
        reason: `Version update candidate superseding ${superseded.documentId} (${superseded.circularNumber} v${superseded.version}).`,
        fingerprint: candFingerprint,
      };
    }
  }

  // Check near-duplicate on same authority + circular number (different version) or same title + effectiveFrom
  for (const existing of existingDocs) {
    const sameAuthority = candAuth && candAuth === normalizeToken(existing.authorityId);
    if (!sameAuthority) continue;

    if (candCirc && candCirc === normalizeToken(existing.circularNumber)) {
      return {
        classification: 'update_candidate',
        matchedDocumentId: existing.documentId,
        reason: `New version (${candidate.version}) of existing circular ${existing.circularNumber} (${existing.version}).`,
        fingerprint: candFingerprint,
      };
    }
    if (
      candTitle &&
      candTitle === normalizeToken(existing.title) &&
      normalizeToken(candidate.effectiveFrom) === normalizeToken(existing.effectiveFrom)
    ) {
      return {
        classification: 'near_duplicate',
        matchedDocumentId: existing.documentId,
        reason: `Near-duplicate title and effective date matching ${existing.documentId}.`,
        fingerprint: candFingerprint,
      };
    }
  }

  return {
    classification: 'unique',
    matchedDocumentId: null,
    reason: 'No duplicate or superseding match found.',
    fingerprint: candFingerprint,
  };
}

/**
 * Detects stale (>180 days), aging (31–180 days), missing-timestamp, and
 * expired-effective-period records across authority documents.
 */
export function detectStaleRecords(docs = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const refParsed = parseStrictIsoDate(referenceDate);
  const findings = [];

  for (const doc of docs) {
    const derived = deriveRecordStatus(doc, referenceDate);
    const checkDate = doc.reviewedAt || doc.retrievedAt || doc.publishedDate;
    const ageDays = daysBetweenUtc(checkDate, referenceDate);
    const effectiveEnd = doc.effectiveUntil ? parseStrictIsoDate(doc.effectiveUntil) : null;
    const effectivePeriodExpired = Boolean(
      effectiveEnd && refParsed && effectiveEnd.getTime() < refParsed.getTime(),
    );

    const reasons = [];
    if (derived.code === 'stale') {
      reasons.push(`Exceeded ${FRESHNESS_THRESHOLDS.agingMaxDays}-day verification window (${ageDays} days old).`);
    } else if (derived.code === 'aging') {
      reasons.push(`Within aging window (${ageDays} days old; refresh due at ${FRESHNESS_THRESHOLDS.agingMaxDays} days).`);
    } else if (derived.code === 'unavailable' && ageDays === null) {
      reasons.push('Missing review and retrieval timestamps.');
    }
    if (effectivePeriodExpired && doc.lifecycleStatus === 'active') {
      reasons.push(`Effective period ended on ${doc.effectiveUntil} while lifecycle status is still active.`);
    }

    if (reasons.length > 0) {
      findings.push({
        documentId: doc.documentId,
        circularNumber: doc.circularNumber,
        jurisdictionKey: doc.jurisdictionKey,
        status: derived.code,
        ageDays,
        effectivePeriodExpired,
        reasons,
      });
    }
  }

  return findings;
}

/**
 * Detects conflicting active rules within the same jurisdiction, programme, and
 * concession category whose effective periods overlap with divergent terms.
 */
export function detectRuleConflicts(rules = [], docs = []) {
  const docById = new Map(docs.map((d) => [d.documentId, d]));
  const activeRules = rules.filter((rule) => {
    const doc = docById.get(rule.documentId);
    return doc && doc.lifecycleStatus === 'active';
  });

  const conflicts = [];
  const seenPairs = new Set();

  for (let i = 0; i < activeRules.length; i += 1) {
    for (let j = i + 1; j < activeRules.length; j += 1) {
      const a = activeRules[i];
      const b = activeRules[j];
      if (a.documentId === b.documentId) continue;
      if (
        a.jurisdictionKey !== b.jurisdictionKey ||
        a.programmeId !== b.programmeId ||
        a.categoryKey !== b.categoryKey
      ) {
        continue;
      }

      const docA = docById.get(a.documentId);
      const docB = docById.get(b.documentId);
      if (!effectivePeriodsOverlap(docA.effectiveFrom, docA.effectiveUntil, docB.effectiveFrom, docB.effectiveUntil)) {
        continue;
      }

      const divergentFields = [];
      if (normalizeToken(a.routeScope) !== normalizeToken(b.routeScope)) {
        divergentFields.push('routeScope');
      }
      const aServices = [...(a.serviceCategories || [])].sort().join(',');
      const bServices = [...(b.serviceCategories || [])].sort().join(',');
      if (aServices !== bServices) {
        divergentFields.push('serviceCategories');
      }
      if ((a.gracePeriodDays ?? null) !== (b.gracePeriodDays ?? null)) {
        divergentFields.push('gracePeriodDays');
      }
      if (normalizeToken(a.benefitSummary) !== normalizeToken(b.benefitSummary)) {
        divergentFields.push('benefitSummary');
      }

      if (divergentFields.length > 0) {
        const pairKey = [a.ruleId, b.ruleId].sort().join('::');
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        conflicts.push({
          conflictId: `conf-${computeDeterministicHash(pairKey)}`,
          jurisdictionKey: a.jurisdictionKey,
          programmeId: a.programmeId,
          categoryKey: a.categoryKey,
          ruleIds: [a.ruleId, b.ruleId],
          documentIds: [a.documentId, b.documentId],
          circularNumbers: [docA.circularNumber, docB.circularNumber],
          divergentFields,
          summary: `Overlapping active circulars ${docA.circularNumber} and ${docB.circularNumber} diverge on: ${divergentFields.join(', ')}.`,
        });
      }
    }
  }

  return conflicts;
}

/**
 * Runs a full non-destructive source ingestion batch: validation, deduplication,
 * staleness detection, conflict detection, and human editorial queue routing.
 */
export function ingestSourceBatch(batch = [], options = {}) {
  const {
    existingDocuments = [],
    existingRules = [],
    authorities = [],
    programmes = [],
    jurisdictions = [],
    existingQueue = [],
    referenceDate = DEFAULT_REFERENCE_DATE,
    nowIso = '2026-12-30T12:00:00Z',
  } = options;

  const items = Array.isArray(batch) ? batch : [batch];
  const accepted = [];
  const updateCandidates = [];
  const duplicates = [];
  const rejected = [];
  const reviewQueueAdditions = [];
  const workingDocs = [...existingDocuments];
  const existingQueueTargets = new Set(
    existingQueue.map((q) => `${q.reason}:${[...(q.targetIds || [])].sort().join(',')}`),
  );

  const enqueueReview = ({ targetIds, jurisdictionKey, reason, severity, summary }) => {
    const key = `${reason}:${[...targetIds].sort().join(',')}`;
    if (existingQueueTargets.has(key)) return;
    existingQueueTargets.add(key);
    reviewQueueAdditions.push({
      reviewId: `rev-ing-${computeDeterministicHash(`${key}:${nowIso}`)}`,
      targetType: reason === 'conflict' ? 'conflict' : 'document',
      targetIds: [...targetIds],
      jurisdictionKey,
      reason,
      severity,
      summary,
      status: 'pending_human_review',
      decision: null,
      rationale: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: nowIso,
    });
  };

  for (const rawItem of items) {
    const validation = validateIncomingSource(rawItem, { authorities, programmes, jurisdictions });
    if (!validation.valid) {
      rejected.push({
        documentId: rawItem?.documentId || '(unknown)',
        circularNumber: rawItem?.circularNumber || '(unknown)',
        errors: validation.errors,
        warnings: validation.warnings,
      });
      continue;
    }

    const candidate = validation.normalized;
    const dupCheck = detectDuplicates(candidate, workingDocs);

    if (dupCheck.classification === 'exact_duplicate' || dupCheck.classification === 'near_duplicate') {
      duplicates.push({
        documentId: candidate.documentId,
        circularNumber: candidate.circularNumber,
        classification: dupCheck.classification,
        matchedDocumentId: dupCheck.matchedDocumentId,
        reason: dupCheck.reason,
        fingerprint: dupCheck.fingerprint,
      });
      continue;
    }

    const derivedStatus = deriveRecordStatus(candidate, referenceDate);
    const enrichedCandidate = {
      ...candidate,
      contentHash: dupCheck.fingerprint,
      ingestionClassification: dupCheck.classification,
      validationWarnings: validation.warnings,
      derivedStatus: derivedStatus.code,
      derivedStatusReason: derivedStatus.reason,
    };

    if (dupCheck.classification === 'update_candidate') {
      updateCandidates.push({
        ...enrichedCandidate,
        replacesDocumentId: dupCheck.matchedDocumentId,
      });
      enqueueReview({
        targetIds: [dupCheck.matchedDocumentId, candidate.documentId].filter(Boolean),
        jurisdictionKey: candidate.jurisdictionKey,
        reason: 'source_update',
        severity: 'medium',
        summary: `Update candidate ${candidate.circularNumber} (v${candidate.version}) proposed to supersede ${dupCheck.matchedDocumentId}.`,
      });
    } else {
      accepted.push(enrichedCandidate);
    }

    if (candidate.sensitivityFlag || candidate.legalAmbiguityFlag) {
      enqueueReview({
        targetIds: [candidate.documentId],
        jurisdictionKey: candidate.jurisdictionKey,
        reason: candidate.legalAmbiguityFlag ? 'legal_ambiguity' : 'sensitive_content',
        severity: 'high',
        summary: `${candidate.circularNumber} flagged for human editorial review (${candidate.legalAmbiguityFlag ? 'legal ambiguity' : 'sensitive content'}).`,
      });
    }
    if (derivedStatus.code === 'stale') {
      enqueueReview({
        targetIds: [candidate.documentId],
        jurisdictionKey: candidate.jurisdictionKey,
        reason: 'stale_record',
        severity: 'medium',
        summary: `Ingested record ${candidate.circularNumber} exceeds ${FRESHNESS_THRESHOLDS.agingMaxDays}-day freshness threshold.`,
      });
    }
    if (!candidate.effectiveFrom || !candidate.reviewedAt) {
      enqueueReview({
        targetIds: [candidate.documentId],
        jurisdictionKey: candidate.jurisdictionKey,
        reason: 'incomplete_source',
        severity: 'low',
        summary: `Ingested record ${candidate.circularNumber} is missing effectiveFrom or reviewedAt metadata.`,
      });
    }

    workingDocs.push(candidate);
  }

  const staleDetected = detectStaleRecords(workingDocs, referenceDate);
  const conflictsDetected = detectRuleConflicts(existingRules, workingDocs);

  for (const conflict of conflictsDetected) {
    enqueueReview({
      targetIds: conflict.documentIds,
      jurisdictionKey: conflict.jurisdictionKey,
      reason: 'conflict',
      severity: 'high',
      summary: conflict.summary,
    });
  }

  return {
    processedAt: nowIso,
    referenceDate,
    summary: {
      totalInput: items.length,
      acceptedCount: accepted.length,
      updateCandidateCount: updateCandidates.length,
      duplicateCount: duplicates.length,
      rejectedCount: rejected.length,
      staleCount: staleDetected.length,
      conflictCount: conflictsDetected.length,
      reviewQueuedCount: reviewQueueAdditions.length,
    },
    accepted,
    updateCandidates,
    duplicates,
    rejected,
    staleDetected,
    conflictsDetected,
    reviewQueueAdditions,
  };
}
