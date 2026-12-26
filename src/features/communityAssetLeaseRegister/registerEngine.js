/**
 * @file registerEngine.js
 * @description Core domain logic for the Public Community Asset Lease Renewal &
 * Fee Disclosure Register (#5459): source enrichment & validation, multi-facet
 * filtering/sorting, document dependency evaluation, record-layer separation,
 * redacted enquiry drafting, acknowledgement/follow-up tracking, correction
 * flagging, status history logging, and printable/exportable checklists.
 */

import {
  ASSET_CATEGORIES,
  CATALOG_REFERENCE_DATE,
  CORRECTION_REASONS,
  JURISDICTIONS,
  NOT_PUBLISHED_LABEL,
  OFFICIAL_SOURCE_REGISTRY,
  PROCESS_STAGES,
  PUBLISHED_STATUSES,
  RESPONSIBLE_AUTHORITIES,
} from './catalog.js';
import {
  isVerifiedOfficialUrl,
  maskAcknowledgementRef,
  maskLeaseReference,
  redactSensitiveText,
  sanitizeRoleAlias,
  stripProhibitedFields,
  validateSourceRecord,
} from './privacy.js';

const JURISDICTION_MAP = new Map(JURISDICTIONS.map((item) => [item.id, item]));
const AUTHORITY_MAP = new Map(RESPONSIBLE_AUTHORITIES.map((item) => [item.id, item]));
const CATEGORY_MAP = new Map(ASSET_CATEGORIES.map((item) => [item.id, item]));
const STATUS_MAP = new Map(PUBLISHED_STATUSES.map((item) => [item.id, item]));
const STAGE_MAP = new Map(PROCESS_STAGES.map((item) => [item.id, item]));
const REASON_MAP = new Map(CORRECTION_REASONS.map((item) => [item.id, item]));

export function getJurisdictionLabel(id) {
  return JURISDICTION_MAP.get(id)?.label || 'Unspecified Jurisdiction';
}

export function getAuthorityLabel(id) {
  return AUTHORITY_MAP.get(id)?.label || 'Unspecified Authority';
}

export function getCategoryLabel(id) {
  return CATEGORY_MAP.get(id)?.label || 'Uncategorized Asset';
}

export function getStatusMeta(id) {
  return (
    STATUS_MAP.get(id) || {
      id: 'unknown',
      label: 'Status Unconfirmed',
      description: 'Verify current status directly with the issuing authority.',
    }
  );
}

export function getStageLabel(id) {
  return STAGE_MAP.get(id)?.label || 'Process Stage';
}

/**
 * Enriches a register record with masked references, resolved taxonomy labels,
 * validated official source metadata, and stale/unavailable source warnings.
 */
export function enrichRegisterRecord(
  record,
  sources = OFFICIAL_SOURCE_REGISTRY,
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const source = sources[record.sourceId] || null;
  const sourceValidation = validateSourceRecord(source, referenceDate);
  const statusMeta = getStatusMeta(record.publishedStatusId);

  return {
    ...record,
    leaseReferenceMasked: maskLeaseReference(record.leaseReferenceRaw || record.leaseReferenceMasked),
    jurisdictionLabel: getJurisdictionLabel(record.jurisdictionId),
    authorityLabel: getAuthorityLabel(record.authorityId),
    categoryLabel: getCategoryLabel(record.categoryId),
    statusLabel: statusMeta.label,
    statusDescription: statusMeta.description,
    source,
    sourceValidation,
    isStaleSource: sourceValidation.freshness === 'stale',
    isUnavailableSource:
      sourceValidation.freshness === 'unavailable' ||
      record.publishedStatusId === 'source_unavailable',
    notices: (record.notices || []).map((notice) => ({
      ...notice,
      referenceMasked: maskLeaseReference(notice.referenceRaw || notice.referenceMasked),
      layer: 'official_record',
    })),
    acknowledgementRefs: (record.acknowledgementRefs || []).map((ack) => ({
      ...ack,
      refMasked: maskAcknowledgementRef(ack.refRaw || ack.refMasked),
    })),
    communityObservations: (record.communityObservations || []).map((obs) => ({
      ...obs,
      layer: 'community_observation',
      verificationStatus: 'unverified',
    })),
    privateNotes: (record.privateNotes || []).map((note) => ({
      ...note,
      layer: 'private_note',
    })),
    statusHistory: [...(record.statusHistory || [])].sort((a, b) =>
      String(b.timestamp || '').localeCompare(String(a.timestamp || '')),
    ),
  };
}

/**
 * Filters and sorts enriched register records using accessible multi-facet controls.
 */
export function filterAndSortRecords(records, filters = {}) {
  const {
    search = '',
    jurisdictionId = 'all',
    authorityId = 'all',
    categoryId = 'all',
    publishedStatusId = 'all',
    freshness = 'all',
    dateFrom = '',
    dateTo = '',
    sortBy = 'date_desc',
  } = filters;

  const query = String(search).trim().toLowerCase();

  const filtered = records.filter((record) => {
    if (jurisdictionId !== 'all' && record.jurisdictionId !== jurisdictionId) return false;
    if (authorityId !== 'all' && record.authorityId !== authorityId) return false;
    if (categoryId !== 'all' && record.categoryId !== categoryId) return false;
    if (publishedStatusId !== 'all' && record.publishedStatusId !== publishedStatusId) return false;
    if (freshness !== 'all' && record.sourceValidation?.freshness !== freshness) return false;
    if (dateFrom && String(record.recordDate || '') < dateFrom) return false;
    if (dateTo && String(record.recordDate || '') > dateTo) return false;

    if (query) {
      const haystack = [
        record.assetTitle,
        record.leaseReferenceMasked,
        record.jurisdictionLabel,
        record.authorityLabel,
        record.categoryLabel,
        record.statusLabel,
        record.source?.title,
        record.source?.issuingAuthority,
        ...(record.notices || []).map((n) => `${n.title} ${n.summary}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'date_asc') {
      return String(a.recordDate || '').localeCompare(String(b.recordDate || ''));
    }
    if (sortBy === 'title_asc') {
      return String(a.assetTitle || '').localeCompare(String(b.assetTitle || ''));
    }
    if (sortBy === 'stale_first') {
      const weight = { unavailable: 0, stale: 1, unknown: 2, fresh: 3 };
      const diff =
        (weight[a.sourceValidation?.freshness] ?? 2) -
        (weight[b.sourceValidation?.freshness] ?? 2);
      if (diff !== 0) return diff;
    }
    return String(b.recordDate || '').localeCompare(String(a.recordDate || ''));
  });

  return sorted;
}

/**
 * Evaluates document dependency readiness for a record given checked document IDs.
 */
export function evaluateDocumentDependencies(record, checkedDocIds = []) {
  const checkedSet = new Set(checkedDocIds);
  const docs = record?.documentDependencies || [];
  const docLabelMap = new Map(docs.map((d) => [d.id, d.label]));

  const items = docs.map((doc) => {
    const dependsOn = doc.dependsOn || [];
    const unmetDependencies = dependsOn.filter((depId) => !checkedSet.has(depId));
    const isChecked = checkedSet.has(doc.id);
    const readiness = isChecked ? 'completed' : unmetDependencies.length > 0 ? 'blocked' : 'ready';

    return {
      ...doc,
      stageLabel: getStageLabel(doc.stageId),
      checked: isChecked,
      unmetDependencies,
      unmetDependencyLabels: unmetDependencies.map((id) => docLabelMap.get(id) || id),
      readiness,
    };
  });

  const requiredItems = items.filter((item) => item.required);
  const completedRequired = requiredItems.filter((item) => item.checked).length;
  const blockedCount = items.filter((item) => item.readiness === 'blocked').length;
  const readyCount = items.filter((item) => item.readiness === 'ready').length;

  return {
    items,
    totalCount: items.length,
    completedCount: items.filter((item) => item.checked).length,
    requiredCount: requiredItems.length,
    completedRequired,
    blockedCount,
    readyCount,
    allRequiredComplete: requiredItems.length > 0 && completedRequired === requiredItems.length,
  };
}

/**
 * Creates a privacy-safe, unverified community observation entry.
 * Never alters official record fields or marks the entry as an official finding.
 */
export function createCommunityObservation(input = {}) {
  const { sanitized } = stripProhibitedFields(input);
  const aliasResult = sanitizeRoleAlias(sanitized.authorAlias, 'Community Resident');
  const textResult = redactSensitiveText(sanitized.summary || '');
  const trimmedSummary = textResult.text.trim();

  if (!trimmedSummary) {
    return { ok: false, error: 'Observation summary is required.' };
  }

  const totalRedactions = textResult.redactionCount + (aliasResult.piiDetected ? 1 : 0);
  const categories = [...new Set([...textResult.categories, ...aliasResult.categories])];

  return {
    ok: true,
    redactionCount: totalRedactions,
    redactedCategories: categories,
    entry: {
      id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: sanitized.date || new Date().toISOString().slice(0, 10),
      authorAlias: aliasResult.label,
      layer: 'community_observation',
      verificationStatus: 'unverified',
      summary: trimmedSummary,
    },
  };
}

/**
 * Creates a local-only private user note entry with PII/credential redaction.
 */
export function createPrivateNote(input = {}) {
  const { sanitized } = stripProhibitedFields(input);
  const textResult = redactSensitiveText(sanitized.text || '');
  const trimmedText = textResult.text.trim();

  if (!trimmedText) {
    return { ok: false, error: 'Note text is required.' };
  }

  return {
    ok: true,
    redactionCount: textResult.redactionCount,
    redactedCategories: textResult.categories,
    entry: {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: sanitized.date || new Date().toISOString().slice(0, 10),
      layer: 'private_note',
      text: trimmedText,
    },
  };
}

/**
 * Logs a masked acknowledgement reference and optional follow-up note.
 */
export function createAcknowledgementEntry(input = {}) {
  const { sanitized } = stripProhibitedFields(input);
  const rawRef = String(sanitized.refRaw || '').trim();
  if (!rawRef) {
    return { ok: false, error: 'Acknowledgement reference is required.' };
  }
  const channelRedacted = redactSensitiveText(sanitized.channel || 'Official portal / desk');
  const summaryRedacted = redactSensitiveText(sanitized.summary || '');

  return {
    ok: true,
    redactionCount: channelRedacted.redactionCount + summaryRedacted.redactionCount,
    entry: {
      id: `ack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      refMasked: maskAcknowledgementRef(rawRef),
      submittedDate: sanitized.submittedDate || new Date().toISOString().slice(0, 10),
      channel: channelRedacted.text.trim() || 'Official portal / desk',
      summary: summaryRedacted.text.trim() || 'Official acknowledgement logged for tracking.',
    },
  };
}

/**
 * Creates a follow-up action item without inventing statutory deadlines.
 */
export function createFollowUpAction(input = {}) {
  const { sanitized } = stripProhibitedFields(input);
  const labelResult = redactSensitiveText(sanitized.label || '');
  const noteResult = redactSensitiveText(sanitized.note || '');
  const roleResult = sanitizeRoleAlias(sanitized.ownerRole, 'Resident / Enquiry Preparer');

  if (!labelResult.text.trim()) {
    return { ok: false, error: 'Follow-up action description is required.' };
  }

  return {
    ok: true,
    redactionCount: labelResult.redactionCount + noteResult.redactionCount,
    entry: {
      id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: labelResult.text.trim(),
      ownerRole: roleResult.label,
      targetDateLabel: sanitized.targetDate?.trim()
        ? `Personal reminder: ${sanitized.targetDate.trim()} (not a statutory deadline)`
        : 'Not published — set your own reminder',
      status: 'open',
      note: noteResult.text.trim(),
    },
  };
}

/**
 * Creates a correction, stale-source, or unavailable-source flag marked awaiting_verification.
 */
export function createCorrectionFlag(input = {}) {
  const { sanitized } = stripProhibitedFields(input);
  const reasonId = REASON_MAP.has(sanitized.reasonId) ? sanitized.reasonId : 'stale_source';
  const detailsResult = redactSensitiveText(sanitized.details || '');
  const candidateUrl = String(sanitized.suggestedOfficialUrl || '').trim();

  if (!detailsResult.text.trim()) {
    return { ok: false, error: 'Please describe the correction or stale-source issue.' };
  }

  if (candidateUrl && !isVerifiedOfficialUrl(candidateUrl)) {
    return {
      ok: false,
      error:
        'Suggested replacement URL must be HTTPS on an official .gov.in or .nic.in domain, or left blank.',
    };
  }

  return {
    ok: true,
    redactionCount: detailsResult.redactionCount,
    redactedCategories: detailsResult.categories,
    entry: {
      id: `flag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recordId: sanitized.recordId || null,
      recordTitle: sanitized.recordTitle || 'Register Record',
      reasonId,
      reasonLabel: REASON_MAP.get(reasonId)?.label || 'Source correction',
      suggestedOfficialUrl: candidateUrl || null,
      details: detailsResult.text.trim(),
      status: 'awaiting_verification',
      createdAt: new Date().toISOString().slice(0, 10),
    },
  };
}

/**
 * Builds a redacted, official-source-cited enquiry draft without inventing contacts or fees.
 */
export function buildEnquiryDraft(record, input = {}, depSummary = null) {
  const { sanitized } = stripProhibitedFields(input);
  const topicResult = redactSensitiveText(
    sanitized.topic || 'Published lease renewal status and fee disclosure circular',
  );
  const questionsResult = redactSensitiveText(sanitized.specificQuestions || '');
  const ackNote = sanitized.ackRef ? maskAcknowledgementRef(sanitized.ackRef) : null;

  const lines = [
    'Subject: Request for Published Record & Fee Disclosure Verification',
    `Record Reference (Masked): ${record.leaseReferenceMasked}`,
    `Asset Category: ${record.categoryLabel}`,
    `Jurisdiction: ${record.jurisdictionLabel}`,
    `Responsible Authority: ${record.authorityLabel}`,
    `Current Register Status (Unverified Snapshot): ${record.statusLabel}`,
    '',
    'Official Source Cited:',
    `- Title: ${record.source?.title || 'Unavailable'}`,
    `- Official URL: ${record.source?.officialUrl || 'Unavailable'}`,
    `- Publication / Effective Date: ${record.source?.publicationOrEffectiveDate || 'Not published'}`,
    `- Last Verified Date: ${record.source?.lastVerifiedDate || 'Unavailable'}`,
    `- Source Freshness: ${record.sourceValidation?.freshness || 'unknown'}`,
  ];

  if (record.sourceValidation?.warnings?.length) {
    lines.push(`- Note: ${record.sourceValidation.warnings[0]}`);
  }

  lines.push(
    '',
    `Enquiry Topic: ${topicResult.text.trim()}`,
    '',
    'Information Requested:',
    '1. Copy or official URL of the latest published lease renewal notice or resolution.',
    '2. Published fee/premium disclosure circular and its effective date (if applicable).',
    '3. Confirmation of the responsible office channel for submitting formal follow-up queries.',
  );

  if (questionsResult.text.trim()) {
    lines.push(`4. Specific question: ${questionsResult.text.trim()}`);
  }

  if (ackNote) {
    lines.push('', `Prior Acknowledgement Reference (Masked): ${ackNote}`);
  }

  if (depSummary) {
    lines.push(
      '',
      `Preparation Checklist Progress: ${depSummary.completedRequired}/${depSummary.requiredCount} required documents ready.`,
    );
  }

  lines.push(
    '',
    'Privacy & Reliability Statement:',
    '- No passwords, OTPs, full ID numbers, or bank details are included in this draft.',
    `- Fees/deadlines not published on the official portal are listed as: ${NOT_PUBLISHED_LABEL}.`,
    '- This draft is generated locally and is NOT automatically submitted to any authority.',
  );

  return {
    draftText: lines.join('\n'),
    redactionCount: topicResult.redactionCount + questionsResult.redactionCount,
    redactedCategories: [
      ...new Set([...topicResult.categories, ...questionsResult.categories]),
    ],
  };
}

/**
 * Generates a printable/exportable Markdown checklist with explicit separation of
 * official records, unverified community observations, and optional private notes.
 */
export function buildChecklistMarkdown(record, options = {}) {
  const {
    checkedDocIds = [],
    includeCommunityObservations = false,
    includePrivateNotes = false,
    observations = [],
    privateNotes = [],
    enquiryDraft = '',
  } = options;

  const depEval = evaluateDocumentDependencies(record, checkedDocIds);
  const lines = [
    `# Community Asset Lease Renewal & Fee Disclosure Checklist`,
    '',
    `> Illustrative / transparency guidance record. Not an official determination or approval.`,
    '',
    `## 1. Public Official Record Metadata`,
    `- **Asset Entry:** ${record.assetTitle}`,
    `- **Masked Reference:** ${record.leaseReferenceMasked}`,
    `- **Jurisdiction:** ${record.jurisdictionLabel}`,
    `- **Responsible Authority:** ${record.authorityLabel}`,
    `- **Category:** ${record.categoryLabel}`,
    `- **Record Date:** ${record.recordDate || 'Not published'}`,
    `- **Current Published Status:** ${record.statusLabel}`,
    `- **Fee Disclosure:** ${record.feeDisclosure?.amountDisplay || NOT_PUBLISHED_LABEL}`,
    `- **Contact / Deadline / Eligibility:** ${NOT_PUBLISHED_LABEL}`,
    '',
    `## 2. Source Provenance`,
    `- **Source Title:** ${record.source?.title || 'Unavailable'}`,
    `- **Official URL:** ${record.source?.officialUrl || 'Unavailable'}`,
    `- **Publication / Effective Date:** ${record.source?.publicationOrEffectiveDate || 'Not published'}`,
    `- **Last Verified Date:** ${record.source?.lastVerifiedDate || 'Unavailable'}`,
    `- **Freshness Status:** ${record.sourceValidation?.freshness || 'unknown'}`,
  ];

  if (record.sourceValidation?.warnings?.length) {
    lines.push(`- **Warning:** ${record.sourceValidation.warnings.join(' ')}`);
  }

  lines.push('', `## 3. Document Dependency Checklist`);
  depEval.items.forEach((item) => {
    const mark = item.checked ? 'x' : ' ';
    const depText =
      item.unmetDependencyLabels.length > 0
        ? ` _(Depends on: ${item.unmetDependencyLabels.join('; ')})_`
        : '';
    lines.push(`- [${mark}] **${item.label}** (${item.stageLabel})${depText}`);
  });

  lines.push('', `## 4. Milestones & Status History`);
  (record.milestones || []).forEach((ms) => {
    lines.push(`- ${ms.label} — Status: ${ms.status} — Date: ${ms.date || 'Not published'}`);
  });
  (record.statusHistory || []).forEach((sh) => {
    lines.push(`- [${sh.timestamp}] ${getStatusMeta(sh.statusId).label}: ${sh.summary}`);
  });

  if (includeCommunityObservations) {
    lines.push('', `## 5. Community Observations (Unverified — Not Official Findings)`);
    if (observations.length === 0) {
      lines.push('- None logged.');
    } else {
      observations.forEach((obs) => {
        lines.push(`- [${obs.createdAt}] (${obs.authorAlias}, unverified): ${obs.summary}`);
      });
    }
  }

  if (includePrivateNotes) {
    lines.push('', `## 6. Private User Notes (Local Export Opt-In)`);
    if (privateNotes.length === 0) {
      lines.push('- None logged.');
    } else {
      privateNotes.forEach((note) => {
        lines.push(`- [${note.createdAt}] ${note.text}`);
      });
    }
  }

  if (enquiryDraft) {
    lines.push('', `## Prepared Enquiry Draft (Redacted)`, '', '```', enquiryDraft, '```');
  }

  return lines.join('\n');
}

/**
 * Generates a structured JSON export keeping official records, unverified community
 * observations, and private notes explicitly segregated in separate top-level keys.
 */
export function buildStructuredJsonExport(record, options = {}) {
  const {
    checkedDocIds = [],
    includeCommunityObservations = false,
    includePrivateNotes = false,
    observations = [],
    privateNotes = [],
    acknowledgementRefs = [],
    followUpActions = [],
    correctionFlags = [],
  } = options;

  const depEval = evaluateDocumentDependencies(record, checkedDocIds);

  return JSON.stringify(
    {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      disclaimer:
        'Civic transparency and process-guidance export. Not an official government determination. Private notes and unverified observations are separated from official record fields.',
      officialRecordLayer: {
        id: record.id,
        isSyntheticDemo: Boolean(record.isSyntheticDemo),
        assetTitle: record.assetTitle,
        leaseReferenceMasked: record.leaseReferenceMasked,
        jurisdiction: record.jurisdictionLabel,
        responsibleAuthority: record.authorityLabel,
        category: record.categoryLabel,
        recordDate: record.recordDate,
        publishedStatus: record.statusLabel,
        feeDisclosure: record.feeDisclosure,
        sourceProvenance: {
          title: record.source?.title || null,
          officialUrl: record.source?.officialUrl || null,
          jurisdiction: record.source?.jurisdiction || null,
          publicationOrEffectiveDate: record.source?.publicationOrEffectiveDate || null,
          lastVerifiedDate: record.source?.lastVerifiedDate || null,
          freshness: record.sourceValidation?.freshness || 'unknown',
          warnings: record.sourceValidation?.warnings || [],
        },
        notices: record.notices || [],
        milestones: record.milestones || [],
        statusHistory: record.statusHistory || [],
        documentChecklist: depEval.items.map((item) => ({
          id: item.id,
          label: item.label,
          stage: item.stageLabel,
          required: item.required,
          readiness: item.readiness,
          checked: item.checked,
          dependsOn: item.dependsOn || [],
        })),
        acknowledgementRefsMasked: acknowledgementRefs.map((ack) => ({
          refMasked: ack.refMasked,
          submittedDate: ack.submittedDate,
          channel: ack.channel,
          summary: ack.summary,
        })),
        followUpActions,
        correctionFlagsAwaitingVerification: correctionFlags,
      },
      communityObservationsUnverified: includeCommunityObservations ? observations : [],
      privateUserNotesLocalOnly: includePrivateNotes ? privateNotes : [],
    },
    null,
    2,
  );
}
