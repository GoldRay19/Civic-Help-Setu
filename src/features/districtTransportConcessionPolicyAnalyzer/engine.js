/**
 * @file engine.js
 * @description Core rule enrichment, strict jurisdiction filtering, circular
 * version comparison, searchable timeline construction, segregated user
 * observations, role-aware human editorial review, and exportable evidence
 * bundle generation (#5621).
 */

import { getCurrentActor, roleOf } from '../../services/accessControl.js';
import { formatVerificationDate } from '../../services/sourceVerificationService.js';
import {
  AUTHORITIES,
  CONCESSION_RULES,
  JURISDICTIONS,
  OFFICIAL_DOCUMENTS,
  PROGRAMMES,
} from './catalog.js';
import { computeDeterministicHash, detectRuleConflicts } from './ingestion.js';
import {
  assertNoPersonalEligibilityFields,
  containsSensitiveIdentifier,
  csvCell,
  findForbiddenKeys,
  getSafeOfficialHref,
  redactTransportText,
  stripForbiddenKeys,
} from './privacy.js';
import {
  COMPARISON_DIFF_FIELDS,
  DEFAULT_REFERENCE_DATE,
  EDITORIAL_DECISIONS,
  EDITORIAL_FLAG_REASONS,
  OBSERVATION_CATEGORIES,
  RECORD_LANES,
  deriveRecordStatus,
  effectivePeriodsOverlap,
  formatNullableValue,
  matchJurisdiction,
  parseStrictIsoDate,
} from './schema.js';

/**
 * Enriches official documents with derived status, age, and sanitized official link.
 */
export function buildEnrichedDocuments({
  documents = OFFICIAL_DOCUMENTS,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  return documents.map((doc) => {
    const statusObj = deriveRecordStatus(doc, referenceDate);
    return {
      ...doc,
      recordLane: RECORD_LANES.AUTHORITY_PUBLISHED,
      derivedStatus: statusObj.code,
      statusDetail: statusObj,
      safeOfficialHref: getSafeOfficialHref(doc.sourceUrl),
      formattedPublishedDate: formatVerificationDate(doc.publishedDate) || 'Unavailable',
      formattedEffectiveFrom: formatVerificationDate(doc.effectiveFrom) || 'Unavailable',
      formattedEffectiveUntil: formatVerificationDate(doc.effectiveUntil) || 'Open-ended / Unavailable',
      formattedReviewedAt: formatVerificationDate(doc.reviewedAt) || 'Unreviewed / Unavailable',
      formattedRetrievedAt: formatVerificationDate(doc.retrievedAt) || 'Unavailable',
    };
  });
}

/**
 * Enriches concession rules with full source traceability, jurisdiction metadata,
 * explicit status, and active-rule conflict flags.
 */
export function buildEnrichedRules({
  rules = CONCESSION_RULES,
  documents = OFFICIAL_DOCUMENTS,
  authorities = AUTHORITIES,
  programmes = PROGRAMMES,
  jurisdictions = JURISDICTIONS,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const enrichedDocs = buildEnrichedDocuments({ documents, referenceDate });
  const docMap = new Map(enrichedDocs.map((d) => [d.documentId, d]));
  const authMap = new Map(authorities.map((a) => [a.authorityId, a]));
  const progMap = new Map(programmes.map((p) => [p.programmeId, p]));
  const jurMap = new Map(jurisdictions.map((j) => [j.jurisdictionKey, j]));
  const conflicts = detectRuleConflicts(rules, documents);

  const conflictMap = new Map();
  for (const conflict of conflicts) {
    for (const ruleId of conflict.ruleIds) {
      if (!conflictMap.has(ruleId)) conflictMap.set(ruleId, []);
      conflictMap.get(ruleId).push(conflict);
    }
  }

  return rules.map((rule) => {
    const doc = docMap.get(rule.documentId) || null;
    const authority = authMap.get(rule.authorityId) || null;
    const programme = progMap.get(rule.programmeId) || null;
    const jurisdiction = jurMap.get(rule.jurisdictionKey) || null;
    const ruleConflicts = conflictMap.get(rule.ruleId) || [];

    const hasConflict = ruleConflicts.length > 0 || doc?.derivedStatus === 'conflicting';
    const effectiveStatus = hasConflict
      ? 'conflicting'
      : doc?.derivedStatus || 'unavailable';
    const hasUnavailableFields = [
      rule.benefitSummary,
      rule.renewalWindowLabel,
      rule.routeScope,
      doc?.effectiveFrom,
      doc?.reviewedAt,
    ].some((value) => value === null || value === undefined || value === '');

    return {
      ...rule,
      recordLane: RECORD_LANES.AUTHORITY_PUBLISHED,
      document: doc,
      authority,
      programme,
      jurisdiction,
      derivedStatus: effectiveStatus,
      hasConflict,
      conflicts: ruleConflicts,
      hasUnavailableFields,
      sourceCitation: doc
        ? {
            documentId: doc.documentId,
            circularNumber: doc.circularNumber,
            version: doc.version,
            sourceUrl: doc.sourceUrl,
            safeOfficialHref: doc.safeOfficialHref,
            retrievedAt: doc.retrievedAt,
            reviewedAt: doc.reviewedAt,
            effectiveFrom: doc.effectiveFrom,
            effectiveUntil: doc.effectiveUntil,
            dataOrigin: doc.dataOrigin,
          }
        : null,
    };
  });
}

/**
 * Strictly filters rules and documents by jurisdiction, programme, service
 * category, status, effective period overlap, and free-text query.
 * Flags whenever matching results span multiple authorities.
 */
export function filterRecordsByJurisdictionAndQuery({
  rules = [],
  documents = [],
  filters = {},
} = {}) {
  const {
    stateCode = '',
    district = '',
    jurisdictionKey = '',
    authorityId = '',
    programmeId = '',
    serviceCategory = '',
    status = '',
    query = '',
    dateFrom = '',
    dateTo = '',
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  const matchesDocPeriod = (doc) => {
    if (!dateFrom && !dateTo) return true;
    if (!doc) return false;
    return effectivePeriodsOverlap(doc.effectiveFrom, doc.effectiveUntil, dateFrom || null, dateTo || null);
  };

  const matchedRules = rules.filter((rule) => {
    const jMatch = matchJurisdiction(rule.jurisdiction, { stateCode, district, jurisdictionKey });
    if (!jMatch.matches) return false;
    if (authorityId && rule.authorityId !== authorityId) return false;
    if (programmeId && rule.programmeId !== programmeId) return false;
    if (serviceCategory && !(rule.serviceCategories || []).includes(serviceCategory)) return false;
    if (status && rule.derivedStatus !== status) return false;
    if (!matchesDocPeriod(rule.document)) return false;

    if (q) {
      const haystack = [
        rule.ruleId,
        rule.categoryKey,
        rule.ageBandLabel,
        rule.routeScope,
        rule.benefitSummary,
        rule.renewalWindowLabel,
        rule.transitionGuidance,
        rule.jurisdictionKey,
        rule.authority?.name,
        rule.programme?.name,
        rule.document?.circularNumber,
        rule.document?.title,
        rule.document?.plainSummary,
        ...(rule.serviceCategories || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const matchedDocuments = documents.filter((doc) => {
    const jur = {
      stateCode: doc.jurisdictionKey?.split('/')[0] || '',
      district: doc.jurisdictionKey?.split('/')[1] || '',
      jurisdictionKey: doc.jurisdictionKey || '',
    };
    const jMatch = matchJurisdiction(jur, { stateCode, district, jurisdictionKey });
    if (!jMatch.matches) return false;
    if (authorityId && doc.authorityId !== authorityId) return false;
    if (programmeId && !(doc.programmeIds || []).includes(programmeId)) return false;
    if (status && doc.derivedStatus !== status) return false;
    if (!matchesDocPeriod(doc)) return false;

    if (q) {
      const haystack = [
        doc.documentId,
        doc.circularNumber,
        doc.title,
        doc.version,
        doc.jurisdictionKey,
        doc.plainSummary,
        doc.officialClauseExcerpt,
        doc.transitionNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const authorityIds = [...new Set(matchedRules.map((r) => r.authorityId).filter(Boolean))];
  const spansMultipleAuthorities = authorityIds.length > 1;
  const warnings = [];
  if (spansMultipleAuthorities) {
    warnings.push(
      `Results span ${authorityIds.length} distinct authorities. Concession rules are not interchangeable across jurisdictions.`,
    );
  }

  return {
    rules: matchedRules,
    documents: matchedDocuments,
    matchedAuthorityIds: authorityIds,
    spansMultipleAuthorities,
    warnings,
  };
}

function buildCitation(doc) {
  if (!doc) return null;
  return {
    documentId: doc.documentId,
    circularNumber: doc.circularNumber,
    title: doc.title,
    version: doc.version,
    authorityId: doc.authorityId,
    jurisdictionKey: doc.jurisdictionKey,
    publishedDate: doc.publishedDate,
    effectiveFrom: doc.effectiveFrom,
    effectiveUntil: doc.effectiveUntil,
    sourceUrl: doc.sourceUrl,
    safeOfficialHref: getSafeOfficialHref(doc.sourceUrl),
    retrievedAt: doc.retrievedAt,
    reviewedAt: doc.reviewedAt,
    lifecycleStatus: doc.lifecycleStatus,
    derivedStatus: doc.derivedStatus,
    dataOrigin: doc.dataOrigin,
  };
}

function normalizeDiffValue(value) {
  if (value === null || value === undefined || value === '') return null;
  if (Array.isArray(value)) return [...value].sort().join(', ');
  return String(value);
}

/**
 * Compares two circular versions side-by-side.
 *
 * Guarantees:
 * - Cites both old and new circulars with sourceUrl, retrievedAt, reviewedAt, effective periods.
 * - Rejects personal data / personal eligibility inputs explicitly.
 * - Flags conflicting, stale, unavailable, and withdrawn states.
 * - Warns loudly if comparing across different jurisdictions.
 */
export function compareCircularVersions(oldDocId, newDocId, options = {}) {
  const guard = assertNoPersonalEligibilityFields(options);
  if (!guard.ok) {
    return {
      ok: false,
      error: `Refused personal-data input (${guard.blockedFields.join(', ')}). Eligibility is never inferred from personal data.`,
      blockedFields: guard.blockedFields,
    };
  }

  const {
    documents = OFFICIAL_DOCUMENTS,
    rules = CONCESSION_RULES,
    programmeId = null,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = options;

  const enrichedDocs = buildEnrichedDocuments({ documents, referenceDate });
  const oldDoc = enrichedDocs.find((d) => d.documentId === oldDocId) || null;
  const newDoc = enrichedDocs.find((d) => d.documentId === newDocId) || null;

  if (!oldDoc || !newDoc) {
    return {
      ok: false,
      error: 'Both old and new circulars must exist in the authority-published catalog to generate a comparison.',
    };
  }

  const pickRule = (docId) => {
    const candidates = rules.filter((r) => r.documentId === docId);
    if (programmeId) {
      const exact = candidates.find((r) => r.programmeId === programmeId);
      if (exact) return exact;
    }
    return candidates[0] || null;
  };

  const oldRule = pickRule(oldDoc.documentId);
  const newRule = pickRule(newDoc.documentId);

  const crossJurisdictionWarning = oldDoc.jurisdictionKey !== newDoc.jurisdictionKey;
  const warnings = [];
  if (crossJurisdictionWarning) {
    warnings.push(
      `Cross-jurisdiction comparison (${oldDoc.jurisdictionKey} vs ${newDoc.jurisdictionKey}): these circulars are issued under separate authorities.`,
    );
  }
  if (oldDoc.derivedStatus === 'conflicting' || newDoc.derivedStatus === 'conflicting') {
    warnings.push('One or both circulars are explicitly flagged as CONFLICTING and require human editorial reconciliation.');
  }
  if (oldDoc.derivedStatus === 'stale' || newDoc.derivedStatus === 'stale') {
    warnings.push('One or both circulars are STALE (>180 days since last review). Confirm latest rules on official portals.');
  }
  if (oldDoc.derivedStatus === 'withdrawn' || newDoc.derivedStatus === 'withdrawn') {
    warnings.push('One or both circulars are WITHDRAWN and retained strictly for audit traceability.');
  }
  if (oldDoc.derivedStatus === 'unavailable' || newDoc.derivedStatus === 'unavailable') {
    warnings.push('One or both circulars have UNAVAILABLE verified source text; missing fields are never guessed or set to zero.');
  }

  const getFieldValue = (doc, rule, key) => {
    if (key === 'effectiveFrom' || key === 'effectiveUntil') return doc[key] ?? null;
    if (!rule) return null;
    return rule[key] ?? null;
  };

  const missingOrUnavailableFields = [];
  const diffs = COMPARISON_DIFF_FIELDS.map(([fieldKey, label]) => {
    const oldVal = getFieldValue(oldDoc, oldRule, fieldKey);
    const newVal = getFieldValue(newDoc, newRule, fieldKey);
    const oldNorm = normalizeDiffValue(oldVal);
    const newNorm = normalizeDiffValue(newVal);
    const oldUnavailable = oldNorm === null;
    const newUnavailable = newNorm === null;

    if (oldUnavailable || newUnavailable) {
      missingOrUnavailableFields.push(fieldKey);
    }

    let changeType = 'unchanged';
    if (oldUnavailable && newUnavailable) changeType = 'unavailable';
    else if (oldUnavailable && !newUnavailable) changeType = 'added';
    else if (!oldUnavailable && newUnavailable) changeType = 'removed_or_unavailable';
    else if (oldNorm !== newNorm) changeType = 'modified';

    return {
      fieldKey,
      label,
      oldValue: oldVal,
      newValue: newVal,
      oldDisplay: formatNullableValue(oldVal, 'Unavailable'),
      newDisplay: formatNullableValue(newVal, 'Unavailable'),
      changed: changeType !== 'unchanged' && changeType !== 'unavailable',
      changeType,
    };
  });

  const oldServices = new Set(oldRule?.serviceCategories || []);
  const newServices = new Set(newRule?.serviceCategories || []);
  const addedServices = [...newServices].filter((s) => !oldServices.has(s));
  const removedServices = [...oldServices].filter((s) => !newServices.has(s));

  const oldGrace = typeof oldRule?.gracePeriodDays === 'number' ? oldRule.gracePeriodDays : null;
  const newGrace = typeof newRule?.gracePeriodDays === 'number' ? newRule.gracePeriodDays : null;
  const graceDeltaDays = oldGrace !== null && newGrace !== null ? newGrace - oldGrace : null;

  const hasConflict =
    oldDoc.derivedStatus === 'conflicting' ||
    newDoc.derivedStatus === 'conflicting' ||
    effectivePeriodsOverlap(
      oldDoc.effectiveFrom,
      oldDoc.effectiveUntil,
      newDoc.effectiveFrom,
      newDoc.effectiveUntil,
    ) &&
      oldDoc.lifecycleStatus === 'active' &&
      newDoc.lifecycleStatus === 'active' &&
      oldDoc.documentId !== newDoc.documentId &&
      oldDoc.jurisdictionKey === newDoc.jurisdictionKey;

  if (hasConflict && !warnings.some((w) => w.includes('CONFLICTING'))) {
    warnings.push('Overlapping active circulars detected within the same jurisdiction — conflict flagged for editorial review.');
  }

  return {
    ok: true,
    comparedAt: referenceDate,
    oldCitation: buildCitation(oldDoc),
    newCitation: buildCitation(newDoc),
    oldRuleId: oldRule?.ruleId || null,
    newRuleId: newRule?.ruleId || null,
    programmeId: newRule?.programmeId || oldRule?.programmeId || null,
    crossJurisdictionWarning,
    hasConflict,
    warnings,
    missingOrUnavailableFields,
    diffs,
    transitionSummary: {
      transitionEffectiveFrom: newDoc.effectiveFrom || null,
      previousEffectiveUntil: oldDoc.effectiveUntil || null,
      renewalImplication: newRule?.renewalWindowLabel || null,
      graceDeltaDays,
      addedServiceCategories: addedServices,
      removedServiceCategories: removedServices,
      transitionGuidance: newRule?.transitionGuidance || newDoc.transitionNote || null,
    },
    eligibilityNotice:
      'Policy comparison only. Eligibility is NOT inferred from personal data, and this output is not a legal determination.',
  };
}

/**
 * Builds a chronological, searchable timeline of policy publication, effective
 * dates, transitions, withdrawals, supersessions, and review timestamps.
 */
export function buildSearchableTimeline({
  documents = [],
  filters = {},
} = {}) {
  const { query = '', eventType = '', stateCode = '', district = '', status = '' } = filters;
  const q = String(query || '').trim().toLowerCase();
  const events = [];

  for (const doc of documents) {
    const parts = (doc.jurisdictionKey || '').split('/');
    const jur = {
      stateCode: parts[0] || '',
      district: parts[1] || '',
      jurisdictionKey: doc.jurisdictionKey || '',
    };
    if (!matchJurisdiction(jur, { stateCode, district }).matches) continue;
    if (status && doc.derivedStatus !== status) continue;

    const pushEvent = (dateStr, type, label, detail) => {
      if (!dateStr || !parseStrictIsoDate(String(dateStr).slice(0, 10))) return;
      const isoDay = String(dateStr).slice(0, 10);
      events.push({
        eventId: `${doc.documentId}:${type}:${isoDay}`,
        date: isoDay,
        eventType: type,
        label,
        detail,
        documentId: doc.documentId,
        circularNumber: doc.circularNumber,
        version: doc.version,
        jurisdictionKey: doc.jurisdictionKey,
        derivedStatus: doc.derivedStatus,
        dataOrigin: doc.dataOrigin,
        sourceUrl: doc.sourceUrl,
        safeOfficialHref: getSafeOfficialHref(doc.sourceUrl),
        reviewedAt: doc.reviewedAt,
        retrievedAt: doc.retrievedAt,
      });
    };

    pushEvent(doc.publishedDate, 'published', `Published ${doc.circularNumber} (v${doc.version})`, doc.title);
    pushEvent(doc.effectiveFrom, 'effective_from', `Effective from ${doc.effectiveFrom}`, doc.transitionNote || doc.plainSummary);
    pushEvent(doc.effectiveUntil, 'effective_until', `Effective period ends (${doc.circularNumber})`, doc.lifecycleStatus === 'withdrawn' ? doc.withdrawnReason : 'Check renewal transition guidance.');
    if (doc.lifecycleStatus === 'withdrawn') {
      pushEvent(doc.effectiveUntil || doc.reviewedAt || doc.publishedDate, 'withdrawn', `Withdrawn: ${doc.circularNumber}`, doc.withdrawnReason || 'Circular withdrawn.');
    }
    if (doc.lifecycleStatus === 'superseded') {
      pushEvent(doc.effectiveUntil || doc.reviewedAt, 'superseded', `Superseded: ${doc.circularNumber}`, doc.supersededByDocumentId ? `Replaced by ${doc.supersededByDocumentId}` : 'Replaced by newer circular.');
    }
    pushEvent(doc.reviewedAt, 'reviewed', `Editorial review logged (${doc.circularNumber})`, `Status: ${doc.derivedStatus}`);
    pushEvent(doc.retrievedAt, 'retrieved', `Source retrieved (${doc.circularNumber})`, `Origin: ${doc.dataOrigin}`);
  }

  const filtered = events.filter((ev) => {
    if (eventType && ev.eventType !== eventType) return false;
    if (q) {
      const hay = `${ev.label} ${ev.detail} ${ev.circularNumber} ${ev.jurisdictionKey} ${ev.eventType} ${ev.derivedStatus}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.eventId.localeCompare(b.eventId)));
}

/**
 * Validates and creates a segregated user-submitted observation.
 * NEVER touches authority-published documents or rules.
 */
export function submitUserObservation(input = {}, existingObservations = [], { nowIso = '2026-12-30T12:00:00Z' } = {}) {
  const errors = [];
  const forbidden = findForbiddenKeys(input);
  if (forbidden.length > 0) {
    errors.push(`Personal-data fields are not allowed: ${forbidden.join(', ')}.`);
  }

  const rawSummary = String(input.summary || '').trim();
  const rawSourceNote = String(input.sourceNote || '').trim();
  const category = OBSERVATION_CATEGORIES.includes(input.category)
    ? input.category
    : 'general_clarification_needed';

  if (!String(input.jurisdictionKey || '').trim()) {
    errors.push('Select a district authority / jurisdiction.');
  }
  if (!String(input.observedDate || '').trim() || !parseStrictIsoDate(input.observedDate)) {
    errors.push('Provide a valid observation date (YYYY-MM-DD).');
  }
  if (rawSummary.length < 10) {
    errors.push('Provide an objective factual observation (at least 10 characters).');
  }
  if (errors.length > 0) {
    return { ok: false, errors, observation: null, redacted: false, isDuplicate: false };
  }

  const redactedSummary = redactTransportText(rawSummary, { max: 800, multiline: true });
  const redactedNote = redactTransportText(rawSourceNote, { max: 300, multiline: false });
  const wasRedacted =
    redactedSummary.redacted ||
    redactedNote.redacted ||
    containsSensitiveIdentifier(rawSummary) ||
    containsSensitiveIdentifier(rawSourceNote);

  const fingerprint = computeDeterministicHash(
    `${input.jurisdictionKey}|${input.programmeId || ''}|${input.observedDate}|${redactedSummary.text.toLowerCase()}`,
  );
  const isDuplicate = existingObservations.some(
    (obs) => obs.fingerprint === fingerprint || obs.summary.toLowerCase() === redactedSummary.text.toLowerCase(),
  );

  const observation = Object.freeze({
    observationId: `obs-${fingerprint}`,
    recordLane: RECORD_LANES.USER_OBSERVATION,
    isAuthorityPublished: false,
    verificationStatus: 'unverified_observation',
    jurisdictionKey: String(input.jurisdictionKey).trim(),
    programmeId: String(input.programmeId || 'prog-commuter-monthly').trim(),
    category,
    observedDate: String(input.observedDate).trim(),
    summary: redactedSummary.text,
    sourceNote: redactedNote.text || 'Public sighting note (no personal data recorded).',
    redactedOnSave: wasRedacted,
    fingerprint,
    dataOrigin: 'user_submitted_observation',
    createdAt: nowIso,
  });

  return {
    ok: true,
    errors: [],
    observation,
    redacted: wasRedacted,
    isDuplicate,
  };
}

/**
 * Adds a conflict, sensitive-content, or legal-ambiguity flag to the human editorial review queue.
 */
export function flagForEditorialReview(input = {}, existingQueue = [], { nowIso = '2026-12-30T12:00:00Z' } = {}) {
  const reason = EDITORIAL_FLAG_REASONS.includes(input.reason) ? input.reason : 'legal_ambiguity';
  const targetIds = Array.isArray(input.targetIds)
    ? [...new Set(input.targetIds.filter((id) => typeof id === 'string' && id.trim()))]
    : [];
  if (targetIds.length === 0) {
    return { ok: false, error: 'At least one target document or rule ID is required.' };
  }
  const summaryRedacted = redactTransportText(input.summary, { max: 500, multiline: true });
  if (summaryRedacted.text.length < 10) {
    return { ok: false, error: 'Provide a clear reason summary (at least 10 characters).' };
  }

  const key = `${reason}:${[...targetIds].sort().join(',')}`;
  const duplicate = existingQueue.some(
    (q) => `${q.reason}:${[...(q.targetIds || [])].sort().join(',')}` === key && q.status === 'pending_human_review',
  );
  if (duplicate) {
    return { ok: false, error: 'A matching pending editorial review item already exists.' };
  }

  const item = Object.freeze({
    reviewId: `rev-${computeDeterministicHash(`${key}:${nowIso}`)}`,
    targetType: reason === 'conflict' ? 'conflict' : 'document',
    targetIds: Object.freeze(targetIds),
    jurisdictionKey: String(input.jurisdictionKey || '').trim() || 'UNSPECIFIED',
    reason,
    severity: ['conflict', 'sensitive_content', 'legal_ambiguity'].includes(reason) ? 'high' : 'medium',
    summary: summaryRedacted.text,
    status: 'pending_human_review',
    decision: null,
    rationale: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: nowIso,
  });

  return { ok: true, item };
}

/**
 * Applies a role-aware human editorial review decision.
 * Only `roleOf(actor) === 'admin'` may record review decisions.
 */
export function applyEditorialDecision(
  queueItem,
  decision,
  { actor = getCurrentActor(), rationale = '', nowIso = '2026-12-30T12:00:00Z' } = {},
) {
  if (!queueItem || typeof queueItem !== 'object') {
    return { ok: false, error: 'Missing editorial review queue item.' };
  }
  if (!actor || roleOf(actor) !== 'admin') {
    return {
      ok: false,
      error: 'Only authenticated admin editors may record human editorial review decisions. Citizen/guest sessions remain read-only.',
    };
  }
  if (!EDITORIAL_DECISIONS.includes(decision)) {
    return { ok: false, error: `Unsupported editorial decision: ${decision}.` };
  }
  const cleanRationale = redactTransportText(rationale, { max: 600, multiline: true });
  if (cleanRationale.text.length < 8) {
    return { ok: false, error: 'A rationale (at least 8 characters) is required for editorial audit traceability.' };
  }

  const reviewerLabel = String(actor.username || actor.role || 'admin').slice(0, 60);
  const updatedItem = Object.freeze({
    ...queueItem,
    status: decision === 'needs_clarification' || decision === 'escalated_legal_review'
      ? 'awaiting_followup'
      : 'reviewed',
    decision,
    rationale: cleanRationale.text,
    reviewedBy: reviewerLabel,
    reviewedAt: nowIso,
  });

  const auditEvent = Object.freeze({
    auditId: `aud-${computeDeterministicHash(`${queueItem.reviewId}:${decision}:${nowIso}`)}`,
    reviewId: queueItem.reviewId,
    targetIds: queueItem.targetIds,
    jurisdictionKey: queueItem.jurisdictionKey,
    reason: queueItem.reason,
    decision,
    rationale: cleanRationale.text,
    reviewedBy: reviewerLabel,
    reviewedAt: nowIso,
    note: 'Shared catalog publication requires a reviewed pull request updating catalog.js.',
  });

  return { ok: true, updatedItem, auditEvent };
}

/**
 * Generates an exportable, privacy-safe JSON + CSV evidence bundle with explicit
 * separation between authority-published records and user-submitted observations.
 */
export function buildEvidenceBundle({
  comparison = null,
  rules = [],
  documents = [],
  observations = [],
  auditLog = [],
  includeObservations = true,
  generatedAt = '2026-12-30T12:00:00Z',
} = {}) {
  const safeDocuments = documents.map((doc) =>
    stripForbiddenKeys({
      recordLane: RECORD_LANES.AUTHORITY_PUBLISHED,
      documentId: doc.documentId,
      circularNumber: doc.circularNumber,
      title: doc.title,
      version: doc.version,
      supersedesDocumentId: doc.supersedesDocumentId,
      supersededByDocumentId: doc.supersededByDocumentId,
      jurisdictionKey: doc.jurisdictionKey,
      authorityId: doc.authorityId,
      effectiveFrom: doc.effectiveFrom,
      effectiveUntil: doc.effectiveUntil,
      sourceUrl: doc.sourceUrl,
      safeOfficialHref: getSafeOfficialHref(doc.sourceUrl),
      retrievedAt: doc.retrievedAt,
      reviewedAt: doc.reviewedAt,
      lifecycleStatus: doc.lifecycleStatus,
      derivedStatus: doc.derivedStatus || deriveRecordStatus(doc).code,
      dataOrigin: doc.dataOrigin,
    }),
  );

  const safeRules = rules.map((rule) =>
    stripForbiddenKeys({
      recordLane: RECORD_LANES.AUTHORITY_PUBLISHED,
      ruleId: rule.ruleId,
      documentId: rule.documentId,
      circularNumber: rule.document?.circularNumber || rule.sourceCitation?.circularNumber || null,
      version: rule.document?.version || rule.sourceCitation?.version || null,
      jurisdictionKey: rule.jurisdictionKey,
      programmeId: rule.programmeId,
      categoryKey: rule.categoryKey,
      serviceCategories: rule.serviceCategories,
      routeScope: rule.routeScope,
      benefitSummary: rule.benefitSummary,
      renewalWindowLabel: rule.renewalWindowLabel,
      gracePeriodDays: rule.gracePeriodDays,
      transitionGuidance: rule.transitionGuidance,
      derivedStatus: rule.derivedStatus,
      hasConflict: Boolean(rule.hasConflict),
      sourceUrl: rule.document?.sourceUrl || rule.sourceCitation?.sourceUrl || null,
      reviewedAt: rule.document?.reviewedAt || rule.sourceCitation?.reviewedAt || null,
      retrievedAt: rule.document?.retrievedAt || rule.sourceCitation?.retrievedAt || null,
      dataOrigin: rule.dataOrigin,
    }),
  );

  const safeObservations = includeObservations
    ? observations.map((obs) =>
        stripForbiddenKeys({
          recordLane: RECORD_LANES.USER_OBSERVATION,
          isAuthorityPublished: false,
          verificationStatus: 'unverified_observation',
          observationId: obs.observationId,
          jurisdictionKey: obs.jurisdictionKey,
          programmeId: obs.programmeId,
          category: obs.category,
          observedDate: obs.observedDate,
          summary: redactTransportText(obs.summary, { max: 800, multiline: true }).text,
          sourceNote: redactTransportText(obs.sourceNote, { max: 300, multiline: false }).text,
        }),
      )
    : [];

  const safeComparison = comparison?.ok ? stripForbiddenKeys(comparison) : null;
  const safeAudit = auditLog.map((ev) => stripForbiddenKeys(ev));

  const payloadWithoutHash = {
    manifest: {
      bundleSchemaVersion: '1.0.0',
      moduleIssue: '#5621',
      generatedAt,
      laneSeparationEnforced: true,
      eligibilityInferredFromPersonalData: false,
      disclaimer:
        'Evidence bundle for informational comparison only. Does not decide legal rights, certify compliance, or submit applications.',
      counts: {
        authorityDocuments: safeDocuments.length,
        authorityRules: safeRules.length,
        userObservations: safeObservations.length,
        editorialAuditEvents: safeAudit.length,
      },
    },
    comparisonCitation: safeComparison,
    authorityPublishedRecords: {
      documents: safeDocuments,
      rules: safeRules,
    },
    userSubmittedObservations: safeObservations,
    editorialAuditLog: safeAudit,
  };

  const checksum = computeDeterministicHash(payloadWithoutHash);
  const bundle = {
    ...payloadWithoutHash,
    manifest: {
      ...payloadWithoutHash.manifest,
      checksum,
    },
  };

  const csvHeaders = [
    'record_lane',
    'record_id',
    'jurisdiction_key',
    'circular_number',
    'version',
    'status',
    'effective_from',
    'effective_until',
    'reviewed_at',
    'retrieved_at',
    'source_url',
    'data_origin',
    'summary',
  ];

  const csvRows = [csvHeaders.map(csvCell).join(',')];
  for (const r of safeRules) {
    const doc = safeDocuments.find((d) => d.documentId === r.documentId);
    csvRows.push(
      [
        RECORD_LANES.AUTHORITY_PUBLISHED,
        r.ruleId,
        r.jurisdictionKey,
        r.circularNumber,
        r.version,
        r.derivedStatus,
        doc?.effectiveFrom ?? null,
        doc?.effectiveUntil ?? null,
        r.reviewedAt,
        r.retrievedAt,
        r.sourceUrl,
        r.dataOrigin,
        r.benefitSummary ?? 'Unavailable',
      ]
        .map(csvCell)
        .join(','),
    );
  }
  for (const obs of safeObservations) {
    csvRows.push(
      [
        csvCell(RECORD_LANES.USER_OBSERVATION, { redact: false }),
        csvCell(obs.observationId, { redact: false }),
        csvCell(obs.jurisdictionKey),
        csvCell('USER-OBS (Not Official)', { redact: false }),
        csvCell('n/a', { redact: false }),
        csvCell(obs.verificationStatus, { redact: false }),
        csvCell(obs.observedDate, { redact: false }),
        csvCell('n/a', { redact: false }),
        csvCell('n/a', { redact: false }),
        csvCell(obs.observedDate, { redact: false }),
        csvCell(''),
        csvCell('user_submitted_observation', { redact: false }),
        csvCell(obs.summary),
      ].join(','),
    );
  }

  return {
    bundle,
    checksum,
    jsonString: JSON.stringify(bundle, null, 2),
    csvString: csvRows.join('\n'),
  };
}
