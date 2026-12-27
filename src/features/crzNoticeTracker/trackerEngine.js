/**
 * @file trackerEngine.js
 * @description Source-grounded CRZ notice, corrigenda, deadline extension, hearing location,
 * document replacement, duplicate-name isolation, concern organizing, and versioned draft engine (#5476).
 */

import {
  CATALOG_REFERENCE_DATE,
  CONCERN_DOMAINS,
  DOCUMENT_STATUSES,
  EVIDENCE_VERIFICATION_STATUSES,
  RECORD_CATEGORIES,
} from './catalog';
import { protectContributorIdentity, redactSensitiveText, sanitizeOfficialUrl } from './privacy';

export const LEGAL_NON_INFERENCE_RULE =
  'A single CRZ notice, draft notification, project document, or public comment never establishes environmental clearance, legal validity, or a statutory violation.';

const UNSUPPORTED_CLAIM_REGEX =
  /\b(project is approved|clearance (?:is )?granted|legally valid|proven illegal|court ordered|confirmed violation|guaranteed compensation)\b/i;

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeName(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Evaluates verification freshness from an ISO date/timestamp.
 * @param {string} lastVerifiedAt
 * @param {string|Date} [referenceDate]
 * @returns {'fresh' | 'aging' | 'stale' | 'unknown'}
 */
export function evaluateVerificationFreshness(lastVerifiedAt, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!lastVerifiedAt || typeof lastVerifiedAt !== 'string') return 'unknown';
  const verifiedMs = Date.parse(lastVerifiedAt);
  const refMs =
    referenceDate instanceof Date
      ? referenceDate.getTime()
      : Date.parse(String(referenceDate).includes('T') ? String(referenceDate) : `${referenceDate}T00:00:00Z`);
  if (!Number.isFinite(verifiedMs) || !Number.isFinite(refMs)) return 'unknown';
  const ageDays = Math.floor((refMs - verifiedMs) / (1000 * 60 * 60 * 24));
  if (ageDays < 0) return 'fresh';
  if (ageDays <= 14) return 'fresh';
  if (ageDays <= 45) return 'aging';
  return 'stale';
}

/**
 * Detects duplicate or colliding project names across notices without merging them.
 * @param {Array<object>} notices
 * @returns {Map<string, Array<{id: string, docketNumber: string, affectedLocality: string}>>}
 */
export function detectDuplicateProjectNames(notices = []) {
  const byName = new Map();
  for (const notice of notices) {
    const key = normalizeName(notice?.projectName);
    if (!key) continue;
    const list = byName.get(key) || [];
    list.push({
      id: notice.id,
      docketNumber: notice.docketNumber,
      affectedLocality: notice.affectedLocality,
    });
    byName.set(key, list);
  }
  const duplicatesByNoticeId = new Map();
  for (const notice of notices) {
    const key = normalizeName(notice?.projectName);
    const siblings = (byName.get(key) || []).filter((item) => item.id !== notice.id);
    duplicatesByNoticeId.set(notice.id, siblings);
  }
  return duplicatesByNoticeId;
}

/**
 * Computes effective notice state: comment window extensions, amended documents,
 * replaced document links, active vs rescheduled hearing locations, record category counts,
 * and strict non-inference metadata.
 *
 * @param {object} notice
 * @param {string|Date} [referenceDate]
 * @returns {object}
 */
export function resolveNoticeState(notice, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!notice || !notice.id) {
    return { error: 'missing_notice' };
  }

  const events = [...(notice.events || [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const documents = notice.documents || [];
  const hearings = notice.hearings || [];

  // Comment window & deadline extensions
  const originalDeadline = notice.commentWindow?.originalDeadline || null;
  let effectiveDeadline = originalDeadline;
  let deadlineSource = notice.commentWindow?.deadlineSource || 'Unverified deadline source';
  let deadlineSourceDate = notice.publicationDate || null;
  let extensionCount = 0;

  for (const evt of events) {
    if (evt.type === 'deadline_extension' && isValidIsoDate(evt.extendedDeadline)) {
      if (!effectiveDeadline || evt.extendedDeadline >= effectiveDeadline) {
        effectiveDeadline = evt.extendedDeadline;
        deadlineSource = `${evt.sourceRef || evt.title} (published ${evt.date})`;
        deadlineSourceDate = evt.date;
        extensionCount += 1;
      }
    }
  }

  // Document categorization & replacement lineage
  const docsById = new Map(documents.map((doc) => [doc.id, doc]));
  const normalizedDocuments = documents.map((doc) => {
    const urlCheck = sanitizeOfficialUrl(doc.url);
    const categoryInfo = RECORD_CATEGORIES[doc.category] || {
      id: doc.category,
      label: doc.category,
      operative: false,
    };
    const replacedByDoc = doc.replacedBy ? docsById.get(doc.replacedBy) || null : null;
    const replacesDoc = doc.replaces ? docsById.get(doc.replaces) || null : null;
    return {
      ...doc,
      categoryInfo,
      statusLabel: DOCUMENT_STATUSES[doc.status] || doc.status,
      urlCheck,
      replacedByTitle: replacedByDoc ? replacedByDoc.title : null,
      replacesTitle: replacesDoc ? replacesDoc.title : null,
    };
  });

  const categoryCounts = {
    draft_notification: 0,
    project_document: 0,
    final_decision: 0,
    public_comment: 0,
  };
  for (const doc of normalizedDocuments) {
    if (Object.hasOwn(categoryCounts, doc.category)) {
      categoryCounts[doc.category] += 1;
    }
  }

  // Hearings & multiple locations
  const activeHearings = hearings.filter((h) => h.status !== 'rescheduled' && h.status !== 'cancelled');
  const rescheduledHearings = hearings.filter((h) => h.status === 'rescheduled' || h.status === 'cancelled');

  // Amendment & replacement counters
  const corrigendumCount = events.filter((e) => e.type === 'corrigendum').length;
  const replacementCount = events.filter((e) => e.type === 'document_replacement').length;
  const rescheduleCount = events.filter((e) => e.type === 'hearing_reschedule').length;

  // Source freshness & missing metadata warnings
  const verificationFreshness = evaluateVerificationFreshness(notice.lastVerifiedAt, referenceDate);
  const missingProvenance = [];
  if (!isValidIsoDate(notice.publicationDate)) missingProvenance.push('publicationDate');
  if (!notice.commentWindow?.deadlineSource) missingProvenance.push('deadlineSource');
  if (!notice.jurisdiction) missingProvenance.push('jurisdiction');
  if (!notice.lastVerifiedAt) missingProvenance.push('lastVerifiedAt');

  const portalUrlCheck = sanitizeOfficialUrl(notice.officialPortalUrl);

  // Version stamp detects when official records changed relative to user drafts
  const noticeVersionStamp = JSON.stringify({
    id: notice.id,
    docket: notice.docketNumber,
    effectiveDeadline,
    docStatuses: normalizedDocuments.map((d) => [d.id, d.status, d.amendedDate || d.publishedDate]),
    eventIds: events.map((e) => e.id),
  });

  return {
    ...notice,
    portalUrlCheck,
    events,
    documents: normalizedDocuments,
    categoryCounts,
    hearings,
    activeHearings,
    rescheduledHearings,
    hasMultipleHearingLocations: activeHearings.length > 1,
    amendmentSummary: {
      corrigendumCount,
      extensionCount,
      replacementCount,
      rescheduleCount,
      hasAmendments: corrigendumCount + extensionCount + replacementCount + rescheduleCount > 0,
    },
    commentWindowResolved: {
      opensOn: notice.commentWindow?.opensOn || null,
      originalDeadline,
      effectiveDeadline,
      wasExtended: Boolean(originalDeadline && effectiveDeadline && effectiveDeadline !== originalDeadline),
      deadlineSource,
      deadlineSourceDate,
      submissionChannel: notice.commentWindow?.submissionChannel || 'Check official notice',
    },
    verificationFreshness,
    missingProvenance,
    nonInference: {
      rule: LEGAL_NON_INFERENCE_RULE,
      approvalStatus: 'undetermined_from_single_notice',
      legalStatus: 'not_established',
      hasFinalDecisionRecord: categoryCounts.final_decision > 0,
      hasOnlyDraftOrProjectDocs:
        categoryCounts.final_decision === 0 &&
        (categoryCounts.draft_notification > 0 || categoryCounts.project_document > 0),
    },
    noticeVersionStamp,
  };
}

/**
 * Validates a community concern entry to ensure domain validity and block unsupported legal claims.
 * @param {object} entry
 * @param {Array<object>} [documents]
 * @returns {{ ok: boolean, error?: string, warning?: string, normalized?: object }}
 */
export function validateConcernEntry(entry, documents = []) {
  const validDomains = new Set(CONCERN_DOMAINS.map((d) => d.id));
  if (!entry || !validDomains.has(entry.domain)) {
    return { ok: false, error: 'Choose a valid concern domain (access, livelihood, ecology, safety, or public_infrastructure).' };
  }
  const observation = String(entry.observation || '').trim();
  const requestedAction = String(entry.requestedAction || '').trim();
  if (!observation || !requestedAction) {
    return { ok: false, error: 'Both observed coastal concern and requested authority action are required.' };
  }
  if (UNSUPPORTED_CLAIM_REGEX.test(observation) || UNSUPPORTED_CLAIM_REGEX.test(requestedAction)) {
    return {
      ok: false,
      error:
        'Avoid unsupported legal conclusions (e.g., "project is approved" or "proven illegal"). Ground comments in observable locality facts and specific notice references.',
    };
  }

  const linkedDoc = documents.find((d) => d.id === entry.linkedDocumentId) || null;
  let warning = null;
  if (linkedDoc?.status === 'replaced') {
    warning = `Referenced document "${linkedDoc.title}" was replaced. Update reference to its replacement.`;
  } else if (!linkedDoc) {
    warning = 'No official document linked yet; tagged as citizen observation needing verification.';
  }

  return {
    ok: true,
    warning,
    normalized: {
      id: entry.id || `concern-${Date.now()}`,
      domain: entry.domain,
      observation: observation.slice(0, 600),
      requestedAction: requestedAction.slice(0, 400),
      linkedDocumentId: linkedDoc ? linkedDoc.id : '',
      verificationStatus: linkedDoc ? 'cross_checked_with_notice' : 'unverified',
    },
  };
}

/**
 * Groups concern entries across the 5 required domains in stable order.
 * @param {Array<object>} concerns
 * @returns {Record<string, Array<object>>}
 */
export function organizeConcernsByDomain(concerns = []) {
  const grouped = Object.fromEntries(CONCERN_DOMAINS.map((d) => [d.id, []]));
  for (const item of concerns) {
    if (item && Object.hasOwn(grouped, item.domain)) {
      grouped[item.domain].push(item);
    }
  }
  return grouped;
}

/**
 * Adds a structured evidence index item for user review.
 * @param {Array<object>} existingIndex
 * @param {object} item
 * @returns {{ ok: boolean, error?: string, index?: Array<object> }}
 */
export function addEvidenceIndexItem(existingIndex = [], item) {
  const title = String(item?.title || '').trim();
  const pageOrSheetRef = String(item?.pageOrSheetRef || '').trim();
  if (!title || !pageOrSheetRef) {
    return { ok: false, error: 'Evidence title and sheet/page/date reference are required.' };
  }
  const validDomains = new Set(CONCERN_DOMAINS.map((d) => d.id));
  const domain = validDomains.has(item.domain) ? item.domain : 'access';
  const verificationStatus = Object.hasOwn(EVIDENCE_VERIFICATION_STATUSES, item.verificationStatus)
    ? item.verificationStatus
    : 'unverified';
  const privacyLevel = item.privacyLevel === 'redacted_for_hearing' ? 'redacted_for_hearing' : 'private';

  const entry = {
    id: item.id || `ev-${existingIndex.length + 1}-${Date.now()}`,
    title: title.slice(0, 200),
    domain,
    linkedDocumentId: String(item.linkedDocumentId || ''),
    pageOrSheetRef: pageOrSheetRef.slice(0, 120),
    observedDate: isValidIsoDate(item.observedDate) ? item.observedDate : '',
    verificationStatus,
    privacyLevel,
  };
  return { ok: true, index: [...existingIndex, entry] };
}

/**
 * Creates a new immutable version of the user's comment draft.
 * Private by default; tracks noticeVersionStamp to alert when official records change later.
 *
 * @param {Array<object>} versions
 * @param {object} draftInput
 * @param {object} resolvedNotice
 * @returns {{ ok: boolean, error?: string, versions?: Array<object>, latestVersion?: object }}
 */
export function createDraftVersion(versions = [], draftInput, resolvedNotice) {
  const summary = String(draftInput?.summary || '').trim();
  const requestedAction = String(draftInput?.requestedAction || '').trim();
  const concerns = Array.isArray(draftInput?.concerns) ? draftInput.concerns : [];
  if (!summary && concerns.length === 0) {
    return { ok: false, error: 'Enter a comment summary or add at least one grounded concern before saving a version.' };
  }
  if (UNSUPPORTED_CLAIM_REGEX.test(summary) || UNSUPPORTED_CLAIM_REGEX.test(requestedAction)) {
    return {
      ok: false,
      error: 'Draft contains an unsupported legal/approval claim. Phrase observations as questions or requests grounded in notice records.',
    };
  }

  const nextNum = versions.length + 1;
  const previous = versions.at(-1) || null;
  const privacyMode = draftInput?.privacyMode === 'shareable_redacted' ? 'shareable_redacted' : 'private';

  const version = {
    versionNumber: nextNum,
    versionId: `v${nextNum}`,
    createdAt: draftInput?.createdAt || new Date().toISOString(),
    label: String(draftInput?.label || `Draft v${nextNum}`).trim().slice(0, 80),
    privacyMode,
    summary: summary.slice(0, 1500),
    requestedAction: requestedAction.slice(0, 800),
    privateNotes: String(draftInput?.privateNotes || '').slice(0, 1000),
    collectiveLabel: String(draftInput?.collectiveLabel || '').slice(0, 120),
    concerns,
    linkedEvidenceIds: Array.isArray(draftInput?.linkedEvidenceIds) ? [...draftInput.linkedEvidenceIds] : [],
    noticeId: resolvedNotice?.id || '',
    docketNumber: resolvedNotice?.docketNumber || '',
    noticeVersionStamp: resolvedNotice?.noticeVersionStamp || '',
    changedFromPrevious: previous
      ? previous.summary !== summary ||
        previous.concerns.length !== concerns.length ||
        previous.requestedAction !== requestedAction
      : true,
  };

  return {
    ok: true,
    versions: [...versions, version],
    latestVersion: version,
  };
}

/**
 * Checks whether a saved draft version predates official amendments or replaced documents.
 * @param {object} draftVersion
 * @param {object} resolvedNotice
 * @returns {boolean}
 */
export function isDraftStaleAgainstNotice(draftVersion, resolvedNotice) {
  if (!draftVersion || !resolvedNotice) return false;
  if (draftVersion.noticeId && draftVersion.noticeId !== resolvedNotice.id) return true;
  if (!draftVersion.noticeVersionStamp) return false;
  return draftVersion.noticeVersionStamp !== resolvedNotice.noticeVersionStamp;
}

/**
 * Generates a redacted, contributor-identity-protected public comment packet (JSON + TXT).
 * Private notes and personal identifiers are excluded.
 *
 * @param {object} resolvedNotice
 * @param {object} draftVersion
 * @param {Array<object>} evidenceIndex
 * @param {{ includeCollectiveLabel?: boolean }} [options]
 * @returns {{ jsonPayload: object, textOutput: string }}
 */
export function buildRedactedCommentPacket(resolvedNotice, draftVersion, evidenceIndex = [], options = {}) {
  const protectedBody = protectContributorIdentity(draftVersion, {
    includeCollectiveLabel: Boolean(options.includeCollectiveLabel),
    collectiveLabel: draftVersion?.collectiveLabel || '',
  });

  const shareableEvidence = (evidenceIndex || [])
    .filter((item) => item.privacyLevel === 'redacted_for_hearing')
    .map((item) => ({
      id: item.id,
      title: redactSensitiveText(item.title).text,
      domain: item.domain,
      linkedDocumentId: item.linkedDocumentId || null,
      pageOrSheetRef: redactSensitiveText(item.pageOrSheetRef).text,
      observedDate: item.observedDate || null,
      verificationStatus: item.verificationStatus,
    }));

  const jsonPayload = {
    schema: 'crz-public-comment-packet-v1',
    disclaimer: LEGAL_NON_INFERENCE_RULE,
    notice: {
      id: resolvedNotice.id,
      recordStatus: resolvedNotice.recordStatus || 'unverified_record',
      docketNumber: resolvedNotice.docketNumber,
      projectName: resolvedNotice.projectName,
      authority: resolvedNotice.authority,
      jurisdiction: resolvedNotice.jurisdiction,
      affectedLocality: resolvedNotice.affectedLocality,
      publicationDate: resolvedNotice.publicationDate,
      effectiveDeadline: resolvedNotice.commentWindowResolved?.effectiveDeadline || null,
      deadlineSource: resolvedNotice.commentWindowResolved?.deadlineSource || null,
      lastVerifiedAt: resolvedNotice.lastVerifiedAt,
    },
    draftVersion: draftVersion?.versionId || 'v1',
    ...protectedBody,
    evidenceIndex: shareableEvidence,
  };

  const lines = [
    'CRZ PUBLIC NOTICE COMMENT PACKET (UNOFFICIAL · NO SUBMISSION MADE)',
    ...(resolvedNotice.recordStatus === 'synthetic_fixture'
      ? ['SYNTHETIC FIXTURE DATA — NOT AN ACTUAL PUBLIC NOTICE OR HEARING RECORD']
      : []),
    `Disclaimer: ${LEGAL_NON_INFERENCE_RULE}`,
    `Notice ID: ${resolvedNotice.id} | Docket: ${resolvedNotice.docketNumber}`,
    `Project: ${resolvedNotice.projectName}`,
    `Authority: ${resolvedNotice.authority}`,
    `Jurisdiction: ${resolvedNotice.jurisdiction}`,
    `Affected Locality: ${resolvedNotice.affectedLocality}`,
    `Publication Date: ${resolvedNotice.publicationDate}`,
    `Effective Deadline: ${resolvedNotice.commentWindowResolved?.effectiveDeadline || 'Unknown'} (${resolvedNotice.commentWindowResolved?.deadlineSource || 'Unverified'})`,
    `Last Verified: ${resolvedNotice.lastVerifiedAt}`,
    `Contributor: ${protectedBody.contributor}`,
    `Draft Version: ${draftVersion?.versionId || 'v1'}`,
    '',
    'COMMENT SUMMARY:',
    protectedBody.summary || '(None)',
    '',
    'REQUESTED ACTION:',
    protectedBody.requestedAction || '(None)',
    '',
    'CONCERNS BY DOMAIN:',
    ...(protectedBody.concerns.length
      ? protectedBody.concerns.map(
          (c, i) =>
            `${i + 1}. [${c.domain}] ${c.observation} -> Request: ${c.requestedAction} (Doc: ${c.linkedDocumentId || 'Unlinked'})`,
        )
      : ['(None added)']),
    '',
    'SHAREABLE EVIDENCE INDEX (PRIVATE ITEMS EXCLUDED):',
    ...(shareableEvidence.length
      ? shareableEvidence.map(
          (e, i) => `${i + 1}. [${e.domain}] ${e.title} · Ref: ${e.pageOrSheetRef} · Status: ${e.verificationStatus}`,
        )
      : ['(No hearing-ready evidence items marked)']),
  ];

  return { jsonPayload, textOutput: lines.join('\n') };
}
