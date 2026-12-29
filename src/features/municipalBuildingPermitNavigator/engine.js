/**
 * @file engine.js
 * @description Pure, deterministic workflow engine for the Municipal Building Permit and
 * Completion Certificate Navigator (#7278).
 *
 * Guarantees:
 * - Zero fabricated fees, approval guarantees, deemed approvals, or live government queries.
 * - Transparent surfacing of missing, conflicting, aging, stale, expired, and unavailable data.
 */

import {
  APPLICATION_PATHS,
  BUILDING_CATEGORIES,
  COMMON_SCRUTINY_REMARKS,
  ESCALATION_LADDER,
  FEE_CATEGORIES,
  FRESHNESS_THRESHOLDS,
  INSPECTION_CHECKLIST_ITEMS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  PROFESSIONAL_CERTIFICATIONS,
  REFERENCE_DATE,
  SPECIAL_OVERLAYS,
  STAGES,
} from './catalog.js';
import {
  findRiskyOutcomePhrases,
  redactPermitText,
  sanitizeCsvCell,
  stripUploadKeys,
} from './privacy.js';
import {
  isValidIsoDate,
  toUtcDayNumber,
  validateOfficialUrl,
  validateSourceUpdateInput,
} from './schema.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

/**
 * Computes transparent freshness status for an official source record.
 * @param {object} source
 * @param {string} [referenceDate]
 * @returns {{ status: string, ageDays: number | null, label: string, reason: string }}
 */
export function evaluateSourceFreshness(source, referenceDate = REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing',
      ageDays: null,
      label: 'Missing',
      reason: 'Source record is missing or unreadable.',
    };
  }

  if (source.catalogStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: null,
      label: 'Unavailable',
      reason: 'No live official API or automated integration is available in this guide.',
    };
  }

  if (source.catalogStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: null,
      label: 'Conflicting',
      reason:
        'Transitional or conflicting authority naming/rules detected — verify the active issuing office before filing.',
    };
  }

  if (source.catalogStatus === 'missing' || !source.sourceUrl || !source.sourceUrl.trim()) {
    return {
      status: 'missing',
      ageDays: null,
      label: 'Missing',
      reason: 'No verified official URL is published or allowlisted for this entry.',
    };
  }

  const urlCheck = validateOfficialUrl(source.sourceUrl);
  if (!urlCheck.valid) {
    return {
      status: 'missing',
      ageDays: null,
      label: 'Missing',
      reason: `URL failed official verification: ${urlCheck.errors[0]}`,
    };
  }

  if (!isValidIsoDate(source.lastVerifiedDate) || !isValidIsoDate(referenceDate)) {
    return {
      status: 'missing',
      ageDays: null,
      label: 'Missing',
      reason: 'Missing or invalid verification date.',
    };
  }

  const ageDays = toUtcDayNumber(referenceDate) - toUtcDayNumber(source.lastVerifiedDate);

  if (ageDays < 0) {
    return {
      status: 'conflicting',
      ageDays,
      label: 'Conflicting',
      reason: `Verification date (${source.lastVerifiedDate}) is after the check date (${referenceDate}).`,
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.verifiedMaxDays) {
    return {
      status: 'verified',
      ageDays,
      label: 'Verified',
      reason: `Checked ${ageDays} day(s) before ${referenceDate} (within ${FRESHNESS_THRESHOLDS.verifiedMaxDays}-day window).`,
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.agingMaxDays) {
    return {
      status: 'aging',
      ageDays,
      label: 'Aging',
      reason: `Last checked ${ageDays} days ago — re-verify notices before paying fees or submitting.`,
    };
  }

  if (ageDays <= FRESHNESS_THRESHOLDS.staleMaxDays) {
    return {
      status: 'stale',
      ageDays,
      label: 'Stale',
      reason: `Last checked ${ageDays} days ago (> ${FRESHNESS_THRESHOLDS.agingMaxDays} days) — confirm latest amendments on the portal.`,
    };
  }

  return {
    status: 'expired',
    ageDays,
    label: 'Expired',
    reason: `Last checked ${ageDays} days ago (> ${FRESHNESS_THRESHOLDS.staleMaxDays} days) — treat as needing fresh human verification.`,
  };
}

/**
 * Counts freshness statuses across a list of enriched sources.
 * @param {Array<{ freshness: { status: string } }>} items
 * @returns {Record<string, number>}
 */
export function summarizeFreshnessCounts(items) {
  const counts = {
    verified: 0,
    aging: 0,
    stale: 0,
    expired: 0,
    missing: 0,
    conflicting: 0,
    unavailable: 0,
  };
  for (const item of items || []) {
    const status = item?.freshness?.status;
    if (status && Object.prototype.hasOwnProperty.call(counts, status)) {
      counts[status] += 1;
    }
  }
  return counts;
}

/**
 * Enriches a source record with evaluated freshness metadata.
 * @param {string} sourceId
 * @param {string} [referenceDate]
 */
export function getEnrichedSource(sourceId, referenceDate = REFERENCE_DATE) {
  const source = SOURCE_BY_ID.get(sourceId);
  if (!source) return null;
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Evaluates prerequisite stage satisfaction without allowing users to treat skipped stages as done.
 * @param {string[]} completedStageIds
 * @param {Array<object>} activeStages
 */
export function evaluateStageDependencies(completedStageIds, activeStages) {
  const completedSet = new Set(Array.isArray(completedStageIds) ? completedStageIds : []);
  const activeIds = new Set((activeStages || []).map((s) => s.id));

  return (activeStages || []).map((stage) => {
    const relevantDeps = (stage.dependsOn || []).filter((depId) => activeIds.has(depId));
    const missingPrerequisites = relevantDeps.filter((depId) => !completedSet.has(depId));
    const isCompleted = completedSet.has(stage.id);

    let dependencyStatus = 'ready';
    if (isCompleted && missingPrerequisites.length > 0) {
      dependencyStatus = 'out_of_order';
    } else if (isCompleted) {
      dependencyStatus = 'completed';
    } else if (missingPrerequisites.length > 0) {
      dependencyStatus = 'blocked';
    }

    return {
      ...stage,
      relevantDeps,
      missingPrerequisites,
      isCompleted,
      dependencyStatus,
    };
  });
}

/**
 * Resolves the full jurisdiction-aware permit/completion workflow.
 * Returns { ok: false, error } for unknown IDs instead of inventing a fallback jurisdiction.
 * @param {object} params
 */
export function resolvePermitWorkflow({
  jurisdictionId = 'delhi-mcd',
  buildingCategoryId = 'standard-residential',
  applicationPath = 'new_plan',
  overlays = [],
  hasDeficiencies = false,
  completedStageIds = [],
  referenceDate = REFERENCE_DATE,
} = {}) {
  const jurisdiction = JURISDICTIONS.find((j) => j.id === jurisdictionId);
  if (!jurisdiction) {
    return { ok: false, error: `Unknown jurisdiction "${String(jurisdictionId)}". Select a listed authority.` };
  }

  const category = BUILDING_CATEGORIES.find((c) => c.id === buildingCategoryId);
  if (!category) {
    return { ok: false, error: `Unknown building category "${String(buildingCategoryId)}".` };
  }

  const pathInfo = APPLICATION_PATHS.find((p) => p.id === applicationPath);
  if (!pathInfo) {
    return { ok: false, error: `Unknown application path "${String(applicationPath)}".` };
  }

  if (!isValidIsoDate(referenceDate)) {
    return { ok: false, error: 'Reference check date must be a valid YYYY-MM-DD calendar date.' };
  }

  const overlaySet = new Set(Array.isArray(overlays) ? overlays : []);
  const activeOverlays = SPECIAL_OVERLAYS.filter((o) => overlaySet.has(o.id)).map((overlay) => ({
    ...overlay,
    source: getEnrichedSource(overlay.sourceId, referenceDate),
  }));

  const includeRevisionStage =
    applicationPath === 'revised_plan' || Boolean(hasDeficiencies);

  const filteredStages = STAGES.filter((stage) => {
    if (stage.id === 'revised-drawings') return includeRevisionStage;
    return stage.paths.includes(applicationPath);
  }).map((stage) => {
    const source = getEnrichedSource(stage.sourceId, referenceDate);
    const stageOverlays = activeOverlays.filter((o) => o.blockingStageId === stage.id);
    const nextDependsOn =
      stage.id === 'sanction-commencement' && includeRevisionStage
        ? ['revised-drawings']
        : stage.dependsOn;

    return {
      ...stage,
      dependsOn: nextDependsOn,
      source,
      overlayAlerts: stageOverlays,
    };
  });

  const stages = evaluateStageDependencies(completedStageIds, filteredStages);

  const certifications = PROFESSIONAL_CERTIFICATIONS.map((cert) => {
    let applicability = 'confirm_locally';
    if (cert.id === 'coa-architect') applicability = 'required';
    if (cert.id === 'structural-engineer' && category.requiresStructuralEngineer) applicability = 'required';
    if (cert.id === 'town-planner' && category.requiresTownPlanner) applicability = 'required';
    if (
      cert.id === 'fire-mep-consultant' &&
      (category.requiresFireConsultant || overlaySet.has('fire_assembly'))
    ) {
      applicability = 'required';
    }
    return {
      ...cert,
      applicability,
      source: getEnrichedSource(cert.sourceId, referenceDate),
    };
  });

  const jurisdictionSources = jurisdiction.sourceIds
    .map((id) => getEnrichedSource(id, referenceDate))
    .filter(Boolean);

  const allLinkedSourcesMap = new Map();
  for (const s of jurisdictionSources) allLinkedSourcesMap.set(s.id, s);
  for (const s of stages) if (s.source) allLinkedSourcesMap.set(s.source.id, s.source);
  for (const o of activeOverlays) if (o.source) allLinkedSourcesMap.set(o.source.id, o.source);
  const allLinkedSources = Array.from(allLinkedSourcesMap.values());

  const dataHealth = summarizeFreshnessCounts(allLinkedSources);
  const attentionCount =
    dataHealth.aging +
    dataHealth.stale +
    dataHealth.expired +
    dataHealth.missing +
    dataHealth.conflicting +
    dataHealth.unavailable;

  const primaryPortalSource = jurisdictionSources[0] || null;
  const fees = FEE_CATEGORIES.map((fee) => ({
    ...fee,
    officialChannel: jurisdiction.portalSystem,
    jurisdictionNote: jurisdiction.feeStatusNote,
    source: primaryPortalSource,
  }));

  const escalation = ESCALATION_LADDER.map((step) => ({
    ...step,
    source: getEnrichedSource(step.sourceId, referenceDate),
  }));

  return {
    ok: true,
    referenceDate,
    jurisdiction,
    category,
    pathInfo,
    includeRevisionStage,
    activeOverlays,
    stages,
    certifications,
    fees,
    escalation,
    jurisdictionSources,
    dataHealth,
    attentionCount,
    safeguards: {
      governmentAffiliated: false,
      applicationSubmitted: false,
      approvalGuaranteed: false,
      livePortalConnected: false,
    },
  };
}

/**
 * Matches plain-language scrutiny remark text against known remark categories.
 * Never certifies compliance or approval.
 * @param {string} rawQueryText
 * @param {string[]} [selectedRemarkIds]
 */
export function decodeScrutinyRemarks(rawQueryText = '', selectedRemarkIds = []) {
  const safeInput = redactPermitText(rawQueryText || '', { max: 1600, multiline: true });
  const lowered = safeInput.toLowerCase();
  const selectedSet = new Set(Array.isArray(selectedRemarkIds) ? selectedRemarkIds : []);
  const riskyPhrases = findRiskyOutcomePhrases(rawQueryText || '');

  const matched = COMMON_SCRUTINY_REMARKS.filter((remark) => {
    if (selectedSet.has(remark.id)) return true;
    if (!lowered) return false;
    return remark.keywords.some((kw) => lowered.includes(kw.toLowerCase()));
  });

  const requiresRevisedDrawings = matched.some((m) => m.requiresRevisedDrawings);
  const redactionOccurred = safeInput !== String(rawQueryText || '').trim();

  return {
    sanitizedQueryPreview: safeInput,
    redactionOccurred,
    riskyPhrases,
    matched,
    requiresRevisedDrawings,
    hasMatches: matched.length > 0,
    complianceConfirmed: false,
    approvalGuaranteed: false,
    advisory:
      matched.length === 0
        ? 'No preset remark category matched. Review the written bye-law clause on your official objection sheet with a licensed architect or municipal building desk.'
        : requiresRevisedDrawings
          ? 'At least one remark typically requires revised drawings with updated professional sign-offs before resubmission.'
          : 'Selected remarks appear document- or NOC-focused, though confirm directly with the scrutiny officer whether drawing revisions are also needed.',
  };
}

/**
 * Builds tailored inspection preparation checklist separating plinth, completion, and occupancy.
 * @param {object} params
 */
export function buildInspectionChecklist({
  applicationPath = 'new_plan',
  buildingCategoryId = 'standard-residential',
  overlays = [],
} = {}) {
  const overlaySet = new Set(Array.isArray(overlays) ? overlays : []);
  const items = INSPECTION_CHECKLIST_ITEMS.filter((item) =>
    item.appliesTo.includes(applicationPath)
  ).map((item) => ({ ...item }));

  if (buildingCategoryId === 'high-rise-assembly' || overlaySet.has('fire_assembly')) {
    items.push({
      id: 'insp-fire-noc-final',
      stageGroup: 'occupancy',
      label: 'Final Fire Clearance / NOC verified (separate from provisional Fire NOC)',
      detail: 'Provisional NOC issued at plan sanction stage does not authorize occupancy.',
      appliesTo: [applicationPath],
    });
  }

  if (overlaySet.has('rera_project')) {
    items.push({
      id: 'insp-rera-disclosure',
      stageGroup: 'occupancy',
      label: 'Confirm RERA portal disclosure matches stamped OC/CC revision',
      detail: 'Verify wing/tower coverage and promised common amenities before handover.',
      appliesTo: [applicationPath],
    });
  }

  if (overlaySet.has('heritage')) {
    items.push({
      id: 'insp-heritage-compliance',
      stageGroup: 'completion',
      label: 'Retain written heritage/ASI/NMA NOC conditions alongside completion copy',
      detail: 'Height/facade deviations near protected monuments may block occupancy clearance.',
      appliesTo: [applicationPath],
    });
  }

  return items;
}

/**
 * Filters and scores the official source catalog.
 * @param {Array<object>} sources
 * @param {object} options
 */
export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  {
    jurisdictionId = 'all',
    statusFilter = 'all',
    searchQuery = '',
    referenceDate = REFERENCE_DATE,
  } = {}
) {
  const enrichedAll = (sources || []).map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));

  const normalizedQuery = redactPermitText(searchQuery || '', { max: 120, multiline: false }).toLowerCase();

  const items = enrichedAll.filter((source) => {
    if (jurisdictionId && jurisdictionId !== 'all') {
      const tags = source.scopeTags || [];
      if (!tags.includes(jurisdictionId) && !tags.includes('national')) {
        return false;
      }
    }
    if (statusFilter && statusFilter !== 'all' && source.freshness.status !== statusFilter) {
      return false;
    }
    if (normalizedQuery) {
      const haystack = [
        source.title,
        source.authority,
        source.jurisdiction,
        source.sectionOrRef,
        source.notes,
        source.ruleVersion,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  return {
    items,
    healthCounts: summarizeFreshnessCounts(enrichedAll),
    filteredCounts: summarizeFreshnessCounts(items),
    totalCatalogCount: enrichedAll.length,
  };
}

/**
 * Produces a validated, redacted LOCAL_UNSENT_DRAFT source-update payload.
 * @param {object} input
 * @param {string} [referenceDate]
 */
export function buildSourceUpdateDraft(input, referenceDate = REFERENCE_DATE) {
  const check = validateSourceUpdateInput(input, referenceDate);
  if (!check.valid) {
    return { ok: false, errors: check.errors, draft: null };
  }
  return {
    ok: true,
    errors: [],
    draft: {
      mode: 'LOCAL_UNSENT_DRAFT',
      sentToServer: false,
      verifiedByMaintainer: false,
      preparedOn: referenceDate,
      record: {
        ...check.normalized,
        catalogStatus: 'active',
        notes: 'Draft prepared locally. Human maintainer must verify live portal wording before merging into catalog.js.',
      },
    },
  };
}

/**
 * Generates safe, redacted JSON, CSV (CWE-1236 protected), or plain-text export output.
 * @param {object} params
 */
export function buildSafeExport({
  format = 'json',
  workflow,
  notes = [],
  scrutinyResult = null,
  referenceDate = REFERENCE_DATE,
} = {}) {
  const safeNotes = (Array.isArray(notes) ? notes : []).map((note) => {
    const stripped = stripUploadKeys(note);
    return {
      title: redactPermitText(stripped?.title || '', { max: 100, multiline: false }),
      stageId: redactPermitText(stripped?.stageId || '', { max: 60, multiline: false }),
      maskedReference: redactPermitText(stripped?.maskedReference || '', { max: 40, multiline: false }),
      targetDate: redactPermitText(stripped?.targetDate || '', { max: 10, multiline: false }),
      summary: redactPermitText(stripped?.summary || '', { max: 800, multiline: true }),
      applicationSubmitted: false,
      officiallyApproved: false,
    };
  });

  const payload = {
    tool: 'Civic Help Setu — Municipal Building Permit & Completion Certificate Navigator (#7278)',
    exportedForCheckDate: referenceDate,
    notGovernmentPortal: true,
    applicationSubmitted: false,
    approvalGuaranteed: false,
    jurisdiction: workflow?.jurisdiction?.name || 'Not selected',
    authorityStatus: workflow?.jurisdiction?.status || 'unknown',
    applicationPath: workflow?.pathInfo?.label || 'Not selected',
    buildingCategory: workflow?.category?.label || 'Not selected',
    terminologyWarning: workflow?.jurisdiction?.localTerms?.ambiguityWarning || '',
    stages: (workflow?.stages || []).map((s) => ({
      order: s.order,
      title: s.title,
      dependencyStatus: s.dependencyStatus,
      missingPrerequisites: s.missingPrerequisites,
      sourceStatus: s.source?.freshness?.status || 'missing',
      sourceUrl: s.source?.sourceUrl || '',
    })),
    matchedScrutinyRemarks: (scrutinyResult?.matched || []).map((m) => m.label),
    localNotes: safeNotes,
  };

  if (format === 'csv') {
    const header = [
      'RowType',
      'Order',
      'Item',
      'Status',
      'Details',
      'OfficialSourceURL',
    ]
      .map(sanitizeCsvCell)
      .join(',');

    const stageRows = payload.stages.map((s) =>
      [
        'stage',
        String(s.order),
        s.title,
        `${s.dependencyStatus} / source:${s.sourceStatus}`,
        s.missingPrerequisites.length ? `Waiting on: ${s.missingPrerequisites.join(', ')}` : 'Prerequisites met',
        s.sourceUrl,
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );

    const noteRows = safeNotes.map((n, idx) =>
      [
        'local_note',
        String(idx + 1),
        n.title,
        n.stageId,
        `${n.maskedReference ? `[${n.maskedReference}] ` : ''}${n.summary}`,
        '',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );

    return {
      mimeType: 'text/csv;charset=utf-8',
      filename: 'building-permit-navigator-summary.csv',
      content: [header, ...stageRows, ...noteRows].join('\n'),
    };
  }

  if (format === 'txt') {
    const lines = [
      payload.tool,
      `Check date: ${payload.exportedForCheckDate}`,
      'SAFEGUARD: Not a government portal. Informational only; no application submitted or approval guaranteed.',
      '',
      `Jurisdiction: ${payload.jurisdiction} (status: ${payload.authorityStatus})`,
      `Building category: ${payload.buildingCategory}`,
      `Pathway: ${payload.applicationPath}`,
      `Terminology note: ${payload.terminologyWarning}`,
      '',
      'STAGES:',
      ...payload.stages.map(
        (s) =>
          `  ${s.order}. ${s.title} [${s.dependencyStatus} | source: ${s.sourceStatus}]${s.sourceUrl ? ` — ${s.sourceUrl}` : ''}`
      ),
      '',
      'LOCAL PREPARATION NOTES (redacted):',
      ...(safeNotes.length === 0
        ? ['  (none)']
        : safeNotes.map(
            (n) =>
              `  - [${n.stageId}] ${n.title}${n.maskedReference ? ` (${n.maskedReference})` : ''}: ${n.summary}`
          )),
    ];
    return {
      mimeType: 'text/plain;charset=utf-8',
      filename: 'building-permit-navigator-summary.txt',
      content: lines.join('\n'),
    };
  }

  return {
    mimeType: 'application/json;charset=utf-8',
    filename: 'building-permit-navigator-summary.json',
    content: JSON.stringify(payload, null, 2),
  };
}
