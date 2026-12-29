/**
 * @file engine.js
 * @description Pure deterministic workflow, freshness, conflict-detection,
 * authority mapping, provenance-segregated reporting, and export logic
 * for Issue #7494: Rural Public Works Social Audit Document Explorer.
 */

import {
  AUTHORITY_MATRIX,
  DOCUMENT_TYPES,
  ILLUSTRATIVE_DOCUMENT_PACKETS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  SCHEMES,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizePlainText,
  validateMaskedWorkRef,
  validateOfficialUrlField,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  PROVENANCE_TYPES,
  STALE_AFTER_DAYS,
  isIsoDate,
  validateCommunityReportInput,
  validateCorrectionDraftInput,
  validateDocumentPacket,
  validateSourceRecord,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function daysBetweenIso(fromIso, toIso = DEFAULT_REFERENCE_DATE) {
  if (!isIsoDate(fromIso) || !isIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const schemaCheck = validateSourceRecord(source);
  if (!schemaCheck.valid) {
    return {
      status: 'incomplete',
      ageDays: null,
      reason: `Metadata incomplete: ${schemaCheck.errors[0]}`,
      urlValid: false,
      needsAttention: true,
    };
  }

  const urlCheck = validateOfficialUrlField(source.sourceUrl);

  if (source.declaredStatus === 'unavailable' || !source.sourceUrl) {
    return {
      status: 'unavailable',
      ageDays: null,
      reason: 'No public official URL verified; request inspection via office/RTI.',
      urlValid: urlCheck.valid,
      needsAttention: true,
    };
  }

  if (!urlCheck.valid) {
    return {
      status: 'incomplete',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      reason: urlCheck.reason,
      urlValid: false,
      needsAttention: true,
    };
  }

  if (source.declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      reason: 'Conflicting records reported across official portals.',
      urlValid: true,
      needsAttention: true,
    };
  }

  if (source.declaredStatus === 'incomplete') {
    return {
      status: 'incomplete',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      reason: 'Incomplete scheme/state disclosure metadata.',
      urlValid: true,
      needsAttention: true,
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'incomplete',
      ageDays: null,
      reason: 'Verification date missing or after reference date.',
      urlValid: true,
      needsAttention: true,
    };
  }

  if (source.declaredStatus === 'stale' || ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold).`,
      urlValid: true,
      needsAttention: true,
    };
  }

  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      ageDays,
      reason: `Last verified ${ageDays} days ago (review recommended after ${AGING_AFTER_DAYS} days).`,
      urlValid: true,
      needsAttention: true,
    };
  }

  return {
    status: 'verified',
    ageDays,
    reason: `Verified ${ageDays} days ago on an allowlisted official host.`,
    urlValid: true,
    needsAttention: false,
  };
}

export function auditCatalogIntegrity(referenceDate = DEFAULT_REFERENCE_DATE) {
  const sourceReports = OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));

  const statusCounts = {
    verified: 0,
    aging: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
  };

  for (const item of sourceReports) {
    statusCounts[item.freshness.status] = (statusCounts[item.freshness.status] || 0) + 1;
  }

  const invalidPackets = ILLUSTRATIVE_DOCUMENT_PACKETS.map((pkt) => ({
    id: pkt.id,
    ...validateDocumentPacket(pkt),
  })).filter((r) => !r.valid);

  return {
    totalSources: sourceReports.length,
    statusCounts,
    sources: sourceReports,
    invalidPackets,
    allPacketsValid: invalidPackets.length === 0,
  };
}

export function resolveJurisdiction(stateCode, referenceDate = DEFAULT_REFERENCE_DATE) {
  const match =
    JURISDICTIONS.find((j) => j.code === stateCode) ||
    JURISDICTIONS.find((j) => j.code === 'OTHER');

  const isFallback = match.code === 'OTHER';
  const ageDays = daysBetweenIso(match.lastVerifiedDate, referenceDate);
  let freshnessStatus = 'verified';
  if (isFallback || !match.lastVerifiedDate) {
    freshnessStatus = 'unavailable';
  } else if (ageDays === null || ageDays < 0) {
    freshnessStatus = 'incomplete';
  } else if (ageDays > STALE_AFTER_DAYS) {
    freshnessStatus = 'stale';
  } else if (ageDays > AGING_AFTER_DAYS) {
    freshnessStatus = 'aging';
  }

  const urlCheck = validateOfficialUrlField(match.officialUrl);

  return {
    ...match,
    isFallback,
    ageDays,
    freshnessStatus,
    urlValid: urlCheck.valid,
    isConfirmedRuleSet: !isFallback && freshnessStatus === 'verified',
  };
}

export function buildWorkflowAndAuthorityPlan({
  stateCode = 'TN',
  schemeId = 'mgnrega_works',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const jurisdiction = resolveJurisdiction(stateCode, referenceDate);
  const scheme = SCHEMES.find((s) => s.id === schemeId) || SCHEMES[0];

  const mandatoryDocTypes = DOCUMENT_TYPES.filter((dt) =>
    dt.mandatoryFor.includes(scheme.id),
  );

  const stages = WORKFLOW_STAGES.map((stage) => ({
    ...stage,
    authority: AUTHORITY_MATRIX.find((a) => a.tier === stage.responsibleTier) || null,
    documents: mandatoryDocTypes.filter((dt) => dt.stageId === stage.id),
  }));

  const warnings = [];
  if (jurisdiction.isFallback) {
    warnings.push(
      'State/UT rules are unverified in this catalog. Do not assume central summaries reflect local deadlines or portal fees.',
    );
  } else if (jurisdiction.freshnessStatus === 'stale') {
    warnings.push(
      `${jurisdiction.name} jurisdiction snapshot is stale (${jurisdiction.ageDays} days old). Re-verify on the official portal.`,
    );
  } else if (jurisdiction.freshnessStatus === 'aging') {
    warnings.push(
      `${jurisdiction.name} jurisdiction snapshot is aging (${jurisdiction.ageDays} days old). Confirm current circular before acting.`,
    );
  }

  if (scheme.reviewState !== 'catalog_reviewed') {
    warnings.push(
      `${scheme.shortName} social audit coverage varies by state and is flagged for portal re-verification.`,
    );
  }

  return {
    jurisdiction,
    scheme,
    stages,
    authorities: AUTHORITY_MATRIX,
    mandatoryDocTypes,
    warnings,
    referenceDate,
  };
}

/**
 * Deterministic cross-document consistency checks for a rural public works packet.
 * Flags discrepancies as review items — never declares fraud, guilt, or legal verdicts.
 */
export function detectPacketConflicts(packet, referenceDate = DEFAULT_REFERENCE_DATE) {
  const conflicts = [];
  if (!packet || typeof packet !== 'object') return conflicts;

  const { financials, sanctionedWindow, reportedMisStatus, documents = [], schemeId } = packet;

  if (financials) {
    const { sanctionedInr, measuredInr, billedInr } = financials;
    if (
      typeof sanctionedInr === 'number' &&
      typeof billedInr === 'number' &&
      billedInr > sanctionedInr
    ) {
      conflicts.push({
        id: `${packet.id}-billed-gt-sanctioned`,
        severity: 'high',
        title: 'Billed total exceeds sanctioned cost ceiling',
        detail: `Billed (₹${billedInr.toLocaleString('en-IN')}) is higher than Technical Sanction (₹${sanctionedInr.toLocaleString('en-IN')}). Check if a revised sanction exists.`,
      });
    }
    if (
      typeof measuredInr === 'number' &&
      typeof billedInr === 'number' &&
      billedInr > measuredInr
    ) {
      conflicts.push({
        id: `${packet.id}-billed-gt-mb`,
        severity: 'high',
        title: 'Billed total exceeds Measurement Book (MB) extract',
        detail: `Billed (₹${billedInr.toLocaleString('en-IN')}) is higher than published MB value (₹${measuredInr.toLocaleString('en-IN')}). Request updated/full MB pages.`,
      });
    }
    if (
      measuredInr === null &&
      typeof billedInr === 'number' &&
      billedInr > 0
    ) {
      conflicts.push({
        id: `${packet.id}-paid-without-mb`,
        severity: 'medium',
        title: 'Billed expenditure shown without published MB amount',
        detail: `Expenditure (₹${billedInr.toLocaleString('en-IN')}) is listed, but no MB value is publicly available in this snapshot.`,
      });
    }
  }

  if (sanctionedWindow && isIsoDate(sanctionedWindow.start) && isIsoDate(sanctionedWindow.end)) {
    for (const doc of documents) {
      if (doc.executionStart && isIsoDate(doc.executionStart) && doc.executionStart < sanctionedWindow.start) {
        conflicts.push({
          id: `${packet.id}-${doc.docTypeId}-start-early`,
          severity: 'medium',
          title: `Document start date precedes sanctioned window (${doc.docTypeId})`,
          detail: `Recorded start ${doc.executionStart} is earlier than sanctioned start ${sanctionedWindow.start}. Verify revision/work-order dates.`,
        });
      }
      if (doc.executionEnd && isIsoDate(doc.executionEnd) && doc.executionEnd > sanctionedWindow.end) {
        conflicts.push({
          id: `${packet.id}-${doc.docTypeId}-end-late`,
          severity: 'medium',
          title: `Document end date extends past sanctioned window (${doc.docTypeId})`,
          detail: `Recorded end ${doc.executionEnd} is later than sanctioned end ${sanctionedWindow.end}. Check for an extension order.`,
        });
      }
    }
  }

  if (reportedMisStatus === 'completed' && !packet.gramSabhaReadoutRecorded) {
    conflicts.push({
      id: `${packet.id}-completed-no-readout`,
      severity: 'medium',
      title: 'Work marked completed without recorded Gram Sabha readout',
      detail:
        'MIS snapshot shows completed status, while Gram Sabha social audit readout is not yet recorded.',
    });
  }

  const mandatoryForScheme = DOCUMENT_TYPES.filter((dt) => dt.mandatoryFor.includes(schemeId));
  const missingDocs = [];
  for (const dt of mandatoryForScheme) {
    const entry = documents.find((d) => d.docTypeId === dt.id);
    if (!entry || entry.availability === 'missing' || entry.availability === 'unavailable') {
      missingDocs.push(dt.title);
    }
  }
  if (missingDocs.length > 0) {
    conflicts.push({
      id: `${packet.id}-missing-docs`,
      severity: 'low',
      title: `${missingDocs.length} expected document(s) missing or unavailable`,
      detail: `Not visible on this snapshot: ${missingDocs.join(', ')}. Absence here does not confirm a violation.`,
    });
  }

  const staleDocs = documents.filter((d) => {
    const age = daysBetweenIso(d.lastUpdatedDate, referenceDate);
    return age !== null && age > STALE_AFTER_DAYS;
  });
  if (staleDocs.length > 0) {
    conflicts.push({
      id: `${packet.id}-stale-docs`,
      severity: 'low',
      title: `${staleDocs.length} document snapshot(s) older than ${STALE_AFTER_DAYS} days`,
      detail: 'Re-verify current portal uploads before relying on these figures.',
    });
  }

  return conflicts;
}

export function enrichDocumentPacket(packet, referenceDate = DEFAULT_REFERENCE_DATE) {
  const source = OFFICIAL_SOURCES.find((s) => s.id === packet.sourceId) || null;
  const sourceFreshness = source
    ? evaluateSourceFreshness(source, referenceDate)
    : { status: 'unavailable', ageDays: null, reason: 'No linked official source.', urlValid: false, needsAttention: true };
  const jurisdiction = resolveJurisdiction(packet.stateCode, referenceDate);
  const scheme = SCHEMES.find((s) => s.id === packet.schemeId) || null;
  const conflicts = detectPacketConflicts(packet, referenceDate);

  const docs = packet.documents.map((d) => {
    const meta = DOCUMENT_TYPES.find((dt) => dt.id === d.docTypeId);
    const ageDays = daysBetweenIso(d.lastUpdatedDate, referenceDate);
    let docFreshness;
    if (d.availability === 'conflicting') docFreshness = 'conflicting';
    else if (d.availability === 'missing' || d.availability === 'unavailable') docFreshness = 'unavailable';
    else if (d.availability === 'partial') docFreshness = 'incomplete';
    else if (ageDays === null || ageDays < 0) docFreshness = 'incomplete';
    else if (ageDays > STALE_AFTER_DAYS) docFreshness = 'stale';
    else if (ageDays > AGING_AFTER_DAYS) docFreshness = 'aging';
    else docFreshness = 'verified';

    return {
      ...d,
      title: meta ? meta.title : d.docTypeId,
      whatToCheck: meta ? meta.whatToCheck : [],
      privacyNote: meta ? meta.privacyNote : '',
      ageDays,
      freshnessStatus: docFreshness,
    };
  });

  const availableCount = docs.filter((d) => d.availability === 'published').length;
  const unavailableCount = docs.filter(
    (d) => d.availability === 'missing' || d.availability === 'unavailable',
  ).length;
  const conflictingCount = docs.filter((d) => d.availability === 'conflicting').length;

  return {
    ...packet,
    scheme,
    jurisdiction,
    source,
    sourceFreshness,
    documents: docs,
    conflicts,
    hasHighOrMediumConflict: conflicts.some((c) => c.severity === 'high' || c.severity === 'medium'),
    completenessSummary: {
      totalDocs: docs.length,
      availableCount,
      unavailableCount,
      conflictingCount,
    },
  };
}

/**
 * Filter illustrative document packets.
 * Deliberately never merges or counts unverified community reports into official totals.
 */
export function queryDocumentPackets({
  stateCode = 'ALL',
  schemeId = 'ALL',
  workType = 'ALL',
  reviewState = 'ALL',
  conflictsOnly = false,
  search = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedSearch = sanitizePlainText(search, 120).toLowerCase();

  const enriched = ILLUSTRATIVE_DOCUMENT_PACKETS.map((pkt) =>
    enrichDocumentPacket(pkt, referenceDate),
  );

  const filtered = enriched.filter((pkt) => {
    if (stateCode !== 'ALL' && pkt.stateCode !== stateCode) return false;
    if (schemeId !== 'ALL' && pkt.schemeId !== schemeId) return false;
    if (workType !== 'ALL' && pkt.workType !== workType) return false;
    if (reviewState !== 'ALL' && pkt.reviewState !== reviewState) return false;
    if (conflictsOnly && !pkt.hasHighOrMediumConflict) return false;
    if (normalizedSearch) {
      const haystack = [
        pkt.title,
        pkt.maskedWorkRef,
        pkt.districtLabel,
        pkt.summary,
        pkt.scheme ? pkt.scheme.name : '',
        pkt.jurisdiction ? pkt.jurisdiction.name : '',
        ...pkt.documents.map((d) => d.title),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedSearch)) return false;
    }
    return true;
  });

  return {
    items: filtered,
    totalCatalogCount: enriched.length,
    conflictPacketCount: enriched.filter((p) => p.hasHighOrMediumConflict).length,
    unavailablePacketCount: enriched.filter(
      (p) => p.reviewState === 'pending_state_confirmation' || p.sourceFreshness.status === 'unavailable',
    ).length,
    provenanceNote:
      'Counts reflect illustrative sample packets only and strictly exclude unverified community observations.',
  };
}

/**
 * Build a strictly segregated unverified community observation record.
 * Always redacts PII/secrets/names and pins provenance/reviewState so it can never be
 * promoted to official status by user input.
 */
export function buildCommunityReportRecord(input, idFactory = null) {
  const validation = validateCommunityReportInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, record: null };
  }

  const refCheck = validateMaskedWorkRef(input.maskedWorkRef || '');
  if (!refCheck.valid) {
    return { valid: false, errors: [refCheck.error], record: null };
  }

  const summaryRedaction = redactSensitiveText(input.summary, 500);
  if (summaryRedaction.sanitized.length < 8) {
    return {
      valid: false,
      errors: ['Summary is too short after removing sensitive/personal data.'],
      record: null,
    };
  }

  const id =
    typeof idFactory === 'function'
      ? idFactory()
      : `cr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  const record = {
    id,
    stateCode: input.stateCode,
    categoryId: input.categoryId,
    maskedWorkRef: refCheck.value || 'UNSPECIFIED',
    observedDate: isIsoDate(input.observedDate) ? input.observedDate : null,
    summary: summaryRedaction.sanitized,
    hadRedactions: summaryRedaction.hadRedactions,
    detectedRedactionTypes: summaryRedaction.detectedTypes,
    // Immutable segregation markers — never overridden by caller input
    provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
    reviewState: 'unverified_community_report',
    isOfficialFact: false,
    createdAt: new Date().toISOString(),
  };

  return { valid: true, errors: [], record };
}

export function buildSourceCorrectionDraft(input, idFactory = null) {
  const validation = validateCorrectionDraftInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draft: null };
  }

  const descRedaction = redactSensitiveText(input.description, 500);
  const urlCheck = input.suggestedUrl
    ? validateOfficialUrlField(input.suggestedUrl)
    : { valid: true, normalized: null, reason: '' };

  if (input.suggestedUrl && !urlCheck.valid) {
    return { valid: false, errors: [urlCheck.reason], draft: null };
  }

  const id =
    typeof idFactory === 'function'
      ? idFactory()
      : `cor-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    valid: true,
    errors: [],
    draft: {
      id,
      sourceId: sanitizePlainText(input.sourceId || 'general', 60),
      issueType: input.issueType,
      description: descRedaction.sanitized,
      hadRedactions: descRedaction.hadRedactions,
      suggestedUrl: urlCheck.normalized,
      status: 'draft_local_only',
      createdAt: new Date().toISOString(),
    },
  };
}

export function exportCommunityReportsToCsv(reports = []) {
  const header = [
    'id',
    'provenance',
    'review_state',
    'is_official_fact',
    'state_code',
    'category_id',
    'masked_work_ref',
    'observed_date',
    'summary_redacted',
  ]
    .map(neutralizeCsvCell)
    .join(',');

  const rows = reports.map((r) =>
    [
      r.id,
      PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
      'unverified_community_report',
      'false',
      r.stateCode,
      r.categoryId,
      r.maskedWorkRef,
      r.observedDate || '',
      r.summary,
    ]
      .map(neutralizeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}

export function exportExplorerSnapshotJson({
  checkedDocTypes = [],
  communityReports = [],
  correctionDrafts = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      referenceDate,
      notice:
        'Local-only Civic Help Setu export. Official catalog references and unverified community reports are strictly separated.',
      officialChecklist: {
        provenance: PROVENANCE_TYPES.USER_CHECKLIST,
        checkedDocTypes,
      },
      unverifiedCommunityReports: {
        provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
        isOfficialFact: false,
        items: communityReports.map((r) => ({
          ...r,
          provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
          reviewState: 'unverified_community_report',
          isOfficialFact: false,
        })),
      },
      sourceCorrectionDrafts: {
        status: 'draft_local_only',
        items: correctionDrafts,
      },
    },
    null,
    2,
  );
}
