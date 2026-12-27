/**
 * @file navigatorEngine.js
 * @description Pure domain engine for the Public Mine Rehabilitation and Resettlement
 * Entitlement Document Navigator (#6211).
 *
 * Handles:
 * - Date-boundary freshness evaluation (`current`, `stale`, `upcoming`, `superseded`,
 *   `conflicting`, `unavailable`, `invalid_date`)
 * - Strict separation/joining of source records and editorial explanations
 * - Multi-facet filtering (project, phase, pathway, jurisdiction, status, search)
 * - Plan version comparisons & authority jurisdiction change detection
 * - Automatic editorial follow-up flagging for missing, broken, stale, or conflicting records
 * - Simulated document retrieval lifecycle (`loading`, `ready`, `empty`, `error`, `stale`, `unavailable`)
 * - PII-sanitized printable evidence & question checklist generation
 */

import { redactSensitiveText, validateOfficialUrl, maskReferenceCode } from './privacy.js';
import { parseIsoDateStrict } from './schemas.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Evaluates document freshness and status against an explicit reference ISO date.
 * Boundary rule: `ageDays > staleThresholdDays` is stale; `ageDays === staleThresholdDays` is still current.
 *
 * @param {object} doc
 * @param {string} referenceDateIso
 * @param {number} staleThresholdDays
 * @returns {{
 *   freshness: 'current' | 'stale' | 'upcoming' | 'superseded' | 'corrected' | 'conflicting' | 'unavailable' | 'invalid_date',
 *   ageDays: number | null,
 *   isActionableCurrent: boolean,
 *   reasons: string[]
 * }}
 */
export function evaluateDocumentFreshness(
  doc,
  referenceDateIso = '2026-12-27',
  staleThresholdDays = 180,
) {
  if (!doc || typeof doc !== 'object') {
    return {
      freshness: 'invalid_date',
      ageDays: null,
      isActionableCurrent: false,
      reasons: ['Missing document record.'],
    };
  }

  const reasons = [];
  if (doc.availability === 'missing' || doc.availability === 'broken_link' || doc.status === 'unavailable') {
    reasons.push(`Source availability is "${doc.availability || 'unavailable'}".`);
    return {
      freshness: 'unavailable',
      ageDays: null,
      isActionableCurrent: false,
      reasons,
    };
  }

  if (doc.status === 'conflicting') {
    reasons.push(doc.conflictNote || 'Document conflicts with another indexed order.');
    return {
      freshness: 'conflicting',
      ageDays: null,
      isActionableCurrent: false,
      reasons,
    };
  }

  if (doc.status === 'superseded') {
    reasons.push(
      doc.supersededBy
        ? `Superseded by ${doc.supersededBy}. Retained for version comparison only.`
        : 'Superseded by a newer approved document.',
    );
    return {
      freshness: 'superseded',
      ageDays: null,
      isActionableCurrent: false,
      reasons,
    };
  }

  const ref = parseIsoDateStrict(referenceDateIso);
  const eff = parseIsoDateStrict(doc.effectiveDate);
  const ver = parseIsoDateStrict(doc.lastVerifiedDate);

  if (!ref.valid || !ver.valid || !eff.valid) {
    reasons.push('One or more required ISO dates (reference/effective/lastVerified) are invalid.');
    return {
      freshness: 'invalid_date',
      ageDays: null,
      isActionableCurrent: false,
      reasons,
    };
  }

  const ageDays = Math.floor((ref.timestamp - ver.timestamp) / MS_PER_DAY);

  if (eff.timestamp > ref.timestamp) {
    reasons.push(`Not yet effective (effectiveDate ${doc.effectiveDate}).`);
    return {
      freshness: 'upcoming',
      ageDays,
      isActionableCurrent: false,
      reasons,
    };
  }

  const urlCheck = validateOfficialUrl(doc.sourceUrl);
  if (!urlCheck.valid) {
    reasons.push(`Source URL failed official HTTPS check (${urlCheck.status}).`);
    return {
      freshness: 'unavailable',
      ageDays,
      isActionableCurrent: false,
      reasons,
    };
  }

  if (ageDays < 0) {
    reasons.push('lastVerifiedDate is in the future relative to referenceDate — needs manual check.');
    return {
      freshness: 'invalid_date',
      ageDays,
      isActionableCurrent: false,
      reasons,
    };
  }

  if (ageDays > staleThresholdDays) {
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day threshold).`);
    return {
      freshness: 'stale',
      ageDays,
      isActionableCurrent: false,
      reasons,
    };
  }

  if (doc.status === 'corrected') {
    reasons.push(
      doc.correctsDocId
        ? `Corrigendum correcting ${doc.correctsDocId}. Verify both documents together.`
        : 'Corrected order / corrigendum.',
    );
    return {
      freshness: 'corrected',
      ageDays,
      isActionableCurrent: true,
      reasons,
    };
  }

  reasons.push(`Verified ${ageDays} days ago against official portal reference.`);
  return {
    freshness: 'current',
    ageDays,
    isActionableCurrent: true,
    reasons,
  };
}

/**
 * Filters source documents by project, phase, pathway, jurisdiction, status/freshness, and free-text query.
 * Attaches computed freshness metadata without mutating original source records.
 *
 * @param {object[]} documents
 * @param {object} filters
 * @param {{ referenceDate?: string, staleThresholdDays?: number }} options
 * @returns {object[]}
 */
export function filterSourceDocuments(
  documents,
  filters = {},
  options = {},
) {
  const {
    projectId = 'all',
    phaseId = 'all',
    pathway = 'all',
    jurisdiction = 'all',
    freshnessFilter = 'all',
    query = '',
  } = filters;

  const referenceDate = options.referenceDate || '2026-12-27';
  const staleThresholdDays =
    typeof options.staleThresholdDays === 'number' ? options.staleThresholdDays : 180;
  const normalizedQuery = String(query ?? '').trim().toLowerCase();

  return (Array.isArray(documents) ? documents : [])
    .map((doc) => ({
      ...doc,
      _evaluation: evaluateDocumentFreshness(doc, referenceDate, staleThresholdDays),
      _urlCheck: validateOfficialUrl(doc.sourceUrl),
    }))
    .filter((doc) => {
      if (projectId !== 'all' && doc.projectId !== projectId) return false;
      if (phaseId !== 'all' && doc.phaseId !== phaseId) return false;
      if (pathway !== 'all' && (!Array.isArray(doc.pathways) || !doc.pathways.includes(pathway))) {
        return false;
      }
      if (jurisdiction !== 'all' && doc.jurisdiction !== jurisdiction) return false;
      if (freshnessFilter !== 'all' && doc._evaluation.freshness !== freshnessFilter) {
        return false;
      }
      if (normalizedQuery) {
        const haystack = [
          doc.title,
          doc.documentNumber,
          doc.version,
          doc.clauseRef,
          doc.issuingAuthority,
          doc.jurisdiction,
          doc.statutoryBasis,
          doc.officialExcerpt,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
}

/**
 * Joins editorial explanations strictly to their backing authoritative source records,
 * keeping `sourceRecord` and `editorialRecord` clearly separated in the returned structure.
 *
 * @param {object[]} explanations
 * @param {object[]} sourceDocuments
 * @param {{ projectId?: string, pathway?: string, referenceDate?: string, staleThresholdDays?: number }} options
 * @returns {Array<{ editorialRecord: object, sourceRecord: object | null, evaluation: object, traceabilityComplete: boolean }>}
 */
export function pairEditorialWithSources(
  explanations,
  sourceDocuments,
  options = {},
) {
  const {
    projectId = 'all',
    pathway = 'all',
    referenceDate = '2026-12-27',
    staleThresholdDays = 180,
  } = options;

  const sourceMap = new Map(
    (Array.isArray(sourceDocuments) ? sourceDocuments : []).map((d) => [d.id, d]),
  );

  return (Array.isArray(explanations) ? explanations : [])
    .map((exp) => {
      const sourceRecord = sourceMap.get(exp.sourceId) || null;
      const evaluation = sourceRecord
        ? evaluateDocumentFreshness(sourceRecord, referenceDate, staleThresholdDays)
        : {
            freshness: 'unavailable',
            ageDays: null,
            isActionableCurrent: false,
            reasons: ['Linked source document record is missing from index.'],
          };
      const traceabilityComplete = Boolean(
        sourceRecord &&
          exp.clauseRef &&
          typeof exp.pageNumber === 'number' &&
          sourceRecord.clauseRef === exp.clauseRef &&
          sourceRecord.pageNumber === exp.pageNumber &&
          validateOfficialUrl(sourceRecord.sourceUrl).valid,
      );
      return {
        editorialRecord: exp,
        sourceRecord,
        evaluation,
        traceabilityComplete,
      };
    })
    .filter((entry) => {
      if (pathway !== 'all' && entry.editorialRecord.pathway !== pathway) return false;
      if (projectId !== 'all') {
        if (!entry.sourceRecord || entry.sourceRecord.projectId !== projectId) return false;
      }
      return true;
    });
}

/**
 * Computes authority jurisdiction transitions across phases for a project.
 *
 * @param {object} project
 * @returns {Array<{ phaseId: string, label: string, from: string, to: string, note: string }>}
 */
export function detectJurisdictionChanges(project) {
  if (!project || !Array.isArray(project.phases)) return [];
  const changes = [];
  for (let i = 0; i < project.phases.length; i += 1) {
    const phase = project.phases[i];
    if (phase.jurisdictionChangedFrom && phase.jurisdictionChangedFrom !== phase.jurisdiction) {
      changes.push({
        phaseId: phase.id,
        label: phase.label,
        from: phase.jurisdictionChangedFrom,
        to: phase.jurisdiction,
        note: phase.jurisdictionChangeNote || 'Authority jurisdiction updated in this phase.',
      });
    } else if (i > 0 && project.phases[i - 1].jurisdiction !== phase.jurisdiction) {
      changes.push({
        phaseId: phase.id,
        label: phase.label,
        from: project.phases[i - 1].jurisdiction,
        to: phase.jurisdiction,
        note: 'Jurisdiction differs from the preceding project phase.',
      });
    }
  }
  return changes;
}

/**
 * Returns version comparison entries enriched with resolved source document metadata.
 *
 * @param {object[]} comparisons
 * @param {object[]} documents
 * @param {{ projectId?: string, baseDocId?: string, targetDocId?: string, pathway?: string }} filters
 * @returns {object[]}
 */
export function buildPlanComparisons(comparisons, documents, filters = {}) {
  const docMap = new Map((Array.isArray(documents) ? documents : []).map((d) => [d.id, d]));
  const {
    projectId = 'all',
    baseDocId = 'all',
    targetDocId = 'all',
    pathway = 'all',
  } = filters;

  return (Array.isArray(comparisons) ? comparisons : [])
    .filter((item) => {
      if (projectId !== 'all' && item.projectId !== projectId) return false;
      if (baseDocId !== 'all' && item.baseDocId !== baseDocId) return false;
      if (targetDocId !== 'all' && item.targetDocId !== targetDocId) return false;
      if (pathway !== 'all' && item.pathway !== pathway) return false;
      return true;
    })
    .map((item) => ({
      ...item,
      baseDocument: docMap.get(item.baseDocId) || null,
      targetDocument: docMap.get(item.targetDocId) || null,
      missingBaseline: !docMap.get(item.baseDocId) || !docMap.get(item.targetDocId),
    }));
}

/**
 * Builds the automatic editorial follow-up queue for unavailable, broken,
 * stale, conflicting, or user-flagged documents.
 *
 * @param {object[]} documents
 * @param {string[]} userFlaggedIds
 * @param {{ referenceDate?: string, staleThresholdDays?: number }} options
 * @returns {Array<{ docId: string, title: string, reasonCodes: string[], priority: 'high' | 'medium' }>}
 */
export function buildEditorialFollowUpQueue(
  documents,
  userFlaggedIds = [],
  options = {},
) {
  const flaggedSet = new Set(Array.isArray(userFlaggedIds) ? userFlaggedIds : []);
  const referenceDate = options.referenceDate || '2026-12-27';
  const staleThresholdDays =
    typeof options.staleThresholdDays === 'number' ? options.staleThresholdDays : 180;

  const queue = [];
  for (const doc of Array.isArray(documents) ? documents : []) {
    const evalResult = evaluateDocumentFreshness(doc, referenceDate, staleThresholdDays);
    const reasonCodes = [];
    if (evalResult.freshness === 'unavailable') reasonCodes.push('source_unavailable');
    if (evalResult.freshness === 'conflicting') reasonCodes.push('conflict_resolution_needed');
    if (evalResult.freshness === 'stale') reasonCodes.push('verification_stale');
    if (evalResult.freshness === 'invalid_date') reasonCodes.push('invalid_date_metadata');
    if (!validateOfficialUrl(doc.sourceUrl).valid) reasonCodes.push('url_validation_failed');
    if (flaggedSet.has(doc.id)) reasonCodes.push('community_flagged');

    if (reasonCodes.length > 0) {
      const highPriority =
        reasonCodes.includes('source_unavailable') ||
        reasonCodes.includes('conflict_resolution_needed') ||
        reasonCodes.includes('url_validation_failed');
      queue.push({
        docId: doc.id,
        title: doc.title,
        reasonCodes,
        priority: highPriority ? 'high' : 'medium',
      });
    }
  }
  return queue;
}

/**
 * Retrieves records cleanly with explicit error / empty / stale / unavailable recovery metadata.
 * Allows UI & integration tests to exercise failure recovery deterministically.
 *
 * @param {{ simulateFailure?: boolean, documents?: object[] }} params
 * @returns {{ ok: boolean, state: 'ready' | 'empty' | 'error', documents: object[], error: string | null, recoveryHint: string | null }}
 */
export function loadDocumentIndex({ simulateFailure = false, documents = [] } = {}) {
  if (simulateFailure) {
    return {
      ok: false,
      state: 'error',
      documents: [],
      error: 'Unable to retrieve public rehabilitation document index (simulated source retrieval failure).',
      recoveryHint:
        'Check your network connection, retry loading, or consult the official DoLR / Ministry of Coal / Ministry of Mines portals directly while offline copies are verified.',
    };
  }
  if (!Array.isArray(documents) || documents.length === 0) {
    return {
      ok: true,
      state: 'empty',
      documents: [],
      error: null,
      recoveryHint: 'No source documents matched the current dataset. Reset filters or check back after the next manual index update.',
    };
  }
  return {
    ok: true,
    state: 'ready',
    documents,
    error: null,
    recoveryHint: null,
  };
}

/**
 * Builds a PII-redacted plain-text printable packet combining checklist state,
 * recorded notice/meeting/acknowledgement entries, and prepared questions.
 *
 * @param {object} payload
 * @returns {{ text: string, redactionCount: number, maskedEntries: object[] }}
 */
export function buildPrintableChecklistPacket({
  projectName = 'Selected Mine Project',
  jurisdiction = 'Verify current authority',
  pathwayLabel = 'All pathways',
  checkedItems = [],
  entries = [],
  questions = [],
  referenceDate = '2026-12-27',
} = {}) {
  let redactionCount = 0;
  const maskedEntries = entries.map((entry) => {
    const noticeRedacted = redactSensitiveText(entry.noticeRef || '');
    const notesRedacted = redactSensitiveText(entry.notes || '');
    redactionCount += noticeRedacted.redactionCount + notesRedacted.redactionCount;
    return {
      type: entry.type || 'notice',
      date: entry.date || 'Date not entered',
      maskedRef: maskReferenceCode(noticeRedacted.text),
      notes: notesRedacted.text,
    };
  });

  const lines = [
    'MINE REHABILITATION & RESETTLEMENT — PRINTABLE EVIDENCE & QUESTION CHECKLIST',
    `Prepared on: ${referenceDate} | Project: ${redactSensitiveText(projectName).text}`,
    `Current Jurisdiction: ${redactSensitiveText(jurisdiction).text}`,
    `Impact Pathway: ${pathwayLabel}`,
    'Disclaimer: Educational preparation sheet only — not legal advice or an eligibility determination.',
    'Privacy: Personal identity documents and sensitive numbers are masked/excluded.',
    '',
    '1. CHECKLIST ITEMS CONFIRMED',
    ...(checkedItems.length > 0
      ? checkedItems.map((label) => `[x] ${redactSensitiveText(label).text}`)
      : ['[ ] No checklist items marked yet.']),
    '',
    '2. RECORDED NOTICES, MEETING DATES & MASKED ACKNOWLEDGEMENT REFERENCES',
    ...(maskedEntries.length > 0
      ? maskedEntries.map(
          (e) => `- [${e.type}] ${e.date} | Ref: ${e.maskedRef}${e.notes ? ` | Note: ${e.notes}` : ''}`,
        )
      : ['- No entries recorded yet.']),
    '',
    '3. QUESTIONS FOR OFFICIAL CONSULTATION / GRIEVANCE DESK',
    ...(questions.length > 0
      ? questions.map((q, idx) => `${idx + 1}. ${redactSensitiveText(q).text}`)
      : ['1. No questions selected yet.']),
  ];

  return {
    text: lines.join('\n'),
    redactionCount,
    maskedEntries,
  };
}
