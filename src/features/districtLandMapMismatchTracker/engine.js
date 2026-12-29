/**
 * @file engine.js
 * @description Pure domain logic for official source freshness evaluation, multi-jurisdiction
 * authority & service routing, 3-layer record discrepancy diagnostics, numeric area
 * variance checks, survey stage tracking, and privacy-safe exports (#6453).
 */

import {
  CERTIFIED_COPY_GUIDE,
  DEPARTMENT_TRACK_META,
  DISCREPANCY_CATALOG,
  ESCALATION_TIERS,
  LOCALITY_TIER_META,
  OBJECTION_EVIDENCE_ITEMS,
  OFFICIAL_SOURCES,
  SERVICE_VARIATION_META,
  STATE_PROFILES,
  SURVEY_STAGE_CATALOG,
  TRACKER_META,
} from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactLandTrackerNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizeCaseRecordForStorage,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  NON_OWNERSHIP_SAFEGUARD,
  STALE_THRESHOLD_DAYS,
  isValidIsoDate,
  validateAreaComparisonInput,
  validateChronologyMilestone,
  validateSurveyCaseInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates an official source record against `referenceDate` without hiding
 * missing dates, stale sources (>180 days), conflicting notices, or unavailable links.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'incomplete',
      label: 'Missing Source',
      symbol: '[MISS]',
      ageDays: null,
      needsCaution: true,
      summary: 'Source record is missing or malformed.',
    };
  }

  const safeUrl = safeHttpsUrl(source.sourceUrl);
  const declared = source.dataStatus || 'verified';

  if (declared === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Unavailable Portal',
      symbol: '[UNAVAIL]',
      ageDays: null,
      needsCaution: true,
      summary:
        'Official portal link is currently marked unavailable or missing HTTPS. Use the listed offline/record-room fallback channel.',
    };
  }

  if (declared === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting / Custody Notice',
      symbol: '[CONFLICT]',
      ageDays:
        source.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)
          ? Math.floor(
              (toUtcMs(isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE) -
                toUtcMs(source.lastVerifiedDate)) /
                MS_PER_DAY
            )
          : null,
      needsCaution: true,
      summary:
        'Custody or portal rules may be in transition across departments. Confirm which office holds the active record before filing.',
    };
  }

  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate) || declared === 'incomplete') {
    return {
      status: 'incomplete',
      label: 'Missing Verification Date',
      symbol: '[MISSING-DATE]',
      ageDays: null,
      needsCaution: true,
      summary:
        'Verification date is not yet recorded. Treat schedule details as unconfirmed until checked directly with the district office.',
    };
  }

  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays = Math.floor((toUtcMs(effectiveRef) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY);

  if (declared === 'stale' || ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: 'stale',
      label: 'Stale (>180d)',
      symbol: '[STALE]',
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days before ${effectiveRef} (threshold ${STALE_THRESHOLD_DAYS} days). Re-verify current procedures and fees on the official site.`,
    };
  }

  return {
    status: 'verified',
    label: 'Verified',
    symbol: '[VERIFIED]',
    ageDays,
    needsCaution: false,
    summary: `Verified within ${STALE_THRESHOLD_DAYS} days (${ageDays} day(s) old as of ${effectiveRef}).`,
  };
}

/**
 * Enriches and filters official sources by search query, tier, stateId, or status.
 */
export function getEnrichedSources({
  referenceDate = DEFAULT_REFERENCE_DATE,
  query = '',
  tier = 'all',
  stateId = 'all',
  statusFilter = 'all',
} = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();

  return OFFICIAL_SOURCES.map((source) => {
    const safeUrl = safeHttpsUrl(source.sourceUrl);
    const freshness = evaluateSourceFreshness(source, referenceDate);
    return {
      ...source,
      safeUrl,
      shareUrl: safeShareableHttpsUrl(source.sourceUrl),
      freshness,
    };
  }).filter((item) => {
    if (tier !== 'all' && item.tier !== tier) return false;
    if (stateId !== 'all') {
      const matchesState = item.stateIds.includes('all') || item.stateIds.includes(stateId);
      if (!matchesState) return false;
    }
    if (statusFilter !== 'all' && item.freshness.status !== statusFilter) return false;
    if (normalizedQuery) {
      const haystack = `${item.title} ${item.authority} ${item.jurisdiction} ${item.notes} ${item.fallbackChannel}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Computes source health summary counts for auditing stale/unavailable/conflicting entries.
 */
export function summarizeSourcesHealth(referenceDate = DEFAULT_REFERENCE_DATE) {
  const enriched = getEnrichedSources({ referenceDate });
  const counts = {
    total: enriched.length,
    verified: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    incomplete: 0,
  };
  for (const source of enriched) {
    if (Object.hasOwn(counts, source.freshness.status)) {
      counts[source.freshness.status] += 1;
    }
  }
  return counts;
}

/**
 * Resolves competent authority guidance across State/UT, Locality Tier,
 * Department Track, Service Variation, and Discrepancy Type—without hard-coding
 * one locality or guessing uncurated rules.
 */
export function resolveDiscrepancyWorkflow({
  stateId = 'maharashtra',
  localityTier = 'rural_revenue_village',
  departmentTrack = 'survey_settlement',
  serviceVariation = 'online_portal',
  discrepancyType = 'area_mismatch_ror_vs_map',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = STATE_PROFILES[stateId] || STATE_PROFILES.other_state_ut;
  const locality =
    LOCALITY_TIER_META[localityTier] || LOCALITY_TIER_META.rural_revenue_village;
  const department =
    DEPARTMENT_TRACK_META[departmentTrack] || DEPARTMENT_TRACK_META.survey_settlement;
  const service =
    SERVICE_VARIATION_META[serviceVariation] || SERVICE_VARIATION_META.online_portal;
  const discrepancy =
    DISCREPANCY_CATALOG[discrepancyType] || DISCREPANCY_CATALOG.area_mismatch_ror_vs_map;

  const isGenericFallback = state.id === 'other_state_ut';
  const relevantSources = OFFICIAL_SOURCES.filter((src) => {
    if (state.primarySourceIds.includes(src.id)) return true;
    return src.stateIds.includes('all') || src.stateIds.includes(state.id);
  }).map((src) => ({
    ...src,
    safeUrl: safeHttpsUrl(src.sourceUrl),
    freshness: evaluateSourceFreshness(src, referenceDate),
  }));

  const requiredCopies = CERTIFIED_COPY_GUIDE.filter((copy) =>
    discrepancy.requiredCopyIds.includes(copy.id)
  );

  let primaryOfficeSummary = state.departments.survey;
  if (departmentTrack === 'revenue_tehsil') primaryOfficeSummary = state.departments.revenue;
  else if (departmentTrack === 'urban_cts') primaryOfficeSummary = state.departments.urban;
  else if (departmentTrack === 'district_collectorate') primaryOfficeSummary = state.departments.escalation;

  const warnings = [];
  if (isGenericFallback) {
    warnings.push(
      'Generic State/UT fallback active: verify local Tehsil/Survey office names, prescribed forms, fees, and appeal deadlines directly on official state directories.'
    );
  }
  if (localityTier === 'urban_city_survey' && departmentTrack === 'revenue_tehsil') {
    warnings.push(
      'Urban parcel note: City Survey (CTS) or Town Survey offices often hold urban property maps separately from rural Tehsil RoR.'
    );
  }
  if (localityTier === 'forest_riverine_fringe') {
    warnings.push(
      'Fringe boundary note: Parcels adjoining forests, wetlands, canals, or rivers often require joint demarcation across departments.'
    );
  }
  if (discrepancy.recommendedTrack !== departmentTrack) {
    const recLabel = DEPARTMENT_TRACK_META[discrepancy.recommendedTrack]?.label || discrepancy.recommendedTrack;
    warnings.push(
      `Track note: "${discrepancy.title}" is commonly handled via "${recLabel}". Confirm custody locally if your selected department differs.`
    );
  }

  for (const src of relevantSources) {
    if (src.freshness.status === 'unavailable') {
      warnings.push(`Source unavailable (${src.title}): ${src.fallbackChannel}`);
    } else if (src.freshness.status === 'conflicting') {
      warnings.push(`Jurisdiction/portal transition notice (${src.title}): ${src.notes}`);
    } else if (src.freshness.status === 'stale') {
      warnings.push(`Stale source alert (${src.title}): ${src.freshness.summary}`);
    }
  }

  return {
    isGenericFallback,
    state,
    locality,
    department,
    service,
    discrepancy,
    primaryOfficeSummary,
    requiredCopies,
    relevantSources,
    escalationLadder: ESCALATION_TIERS,
    warnings,
    nonOwnershipNotice: NON_OWNERSHIP_SAFEGUARD,
  };
}

/**
 * Compares entered area values across Textual RoR, Cadastral Map, and optional
 * observed field estimate purely for factual variance awareness—never asserts title
 * or which number legally prevails.
 */
export function compareAreaMeasurements(input) {
  const validation = validateAreaComparisonInput(input);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      disclaimer: NON_OWNERSHIP_SAFEGUARD,
    };
  }

  const textual = input.textualArea ? Number(input.textualArea) : null;
  const mapVal = input.mapArea ? Number(input.mapArea) : null;
  const fieldVal = input.observedFieldArea ? Number(input.observedFieldArea) : null;

  let diffTextVsMap = null;
  let pctTextVsMap = null;
  if (textual && mapVal) {
    diffTextVsMap = Number((mapVal - textual).toFixed(4));
    pctTextVsMap = Number((((mapVal - textual) / textual) * 100).toFixed(2));
  }

  let diffTextVsField = null;
  let pctTextVsField = null;
  if (textual && fieldVal) {
    diffTextVsField = Number((fieldVal - textual).toFixed(4));
    pctTextVsField = Number((((fieldVal - textual) / textual) * 100).toFixed(2));
  }

  let varianceNote =
    'Factual variance computed for preparation notes only. Confirm permissible measurement tolerance and authoritative record directly with the Survey/Revenue office.';
  if (pctTextVsMap !== null && Math.abs(pctTextVsMap) >= 5) {
    varianceNote =
      'Notable variance (>= 5%) between textual RoR and map area: obtain certified original FMB/Tippan and check for un-mapped sub-divisions or unit-conversion clerical errors before filing.';
  } else if (pctTextVsMap !== null && Math.abs(pctTextVsMap) > 0) {
    varianceNote =
      'Minor variance (< 5%) between textual RoR and map area: confirm state survey tolerance rules and digitised sheet scale with the survey office.';
  } else if (pctTextVsMap === 0) {
    varianceNote =
      'Entered textual and map areas match numerically; if boundary alignment still differs on ground, focus on Tippan/FMB offset measurements and physical demarcation.';
  }

  return {
    valid: true,
    errors: [],
    unit: input.unit,
    textual,
    mapVal,
    fieldVal,
    diffTextVsMap,
    pctTextVsMap,
    diffTextVsField,
    pctTextVsField,
    varianceNote,
    statusLabel: '[PREPARATION VARIANCE] Not a Legal or Survey Determination',
    disclaimer: NON_OWNERSHIP_SAFEGUARD,
  };
}

/**
 * Computes readiness and progress percentage across the 6 survey stages,
 * certified-copy checklist, and objection evidence checklist.
 */
export function computeSurveyCaseProgress(caseRecord) {
  const stageIndex = SURVEY_STAGE_CATALOG.findIndex((s) => s.id === caseRecord?.surveyStage);
  const currentOrder = stageIndex >= 0 ? stageIndex + 1 : 1;
  const completedIds = new Set(Array.isArray(caseRecord?.completedCheckIds) ? caseRecord.completedCheckIds : []);

  const copiesDone = CERTIFIED_COPY_GUIDE.filter((item) => completedIds.has(item.id)).length;
  const evidenceDone = OBJECTION_EVIDENCE_ITEMS.filter((item) => completedIds.has(item.id)).length;
  const totalChecks = CERTIFIED_COPY_GUIDE.length + OBJECTION_EVIDENCE_ITEMS.length;

  return {
    currentStageOrder: currentOrder,
    totalStages: SURVEY_STAGE_CATALOG.length,
    stagePercent: Math.round((currentOrder / SURVEY_STAGE_CATALOG.length) * 100),
    copiesDone,
    copiesTotal: CERTIFIED_COPY_GUIDE.length,
    evidenceDone,
    evidenceTotal: OBJECTION_EVIDENCE_ITEMS.length,
    readinessPercent: Math.round(((copiesDone + evidenceDone) / Math.max(totalChecks, 1)) * 100),
  };
}

/**
 * Validates, redacts PII/land references, and creates a safe local case entry.
 */
export function createLocalSurveyCase(input, existingCount = 0) {
  const validation = validateSurveyCaseInput(input);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, entry: null, redactedCategories: [] };
  }

  const combinedText = `${input.shortLabel || ''} ${input.districtAreaHint || ''} ${input.notes || ''}`;
  const redactedCategories = detectSensitivePatterns(combinedText);

  const sanitized = sanitizeCaseRecordForStorage({
    id: `case-${Date.now()}-${existingCount + 1}`,
    shortLabel: input.shortLabel,
    stateId: input.stateId,
    localityTier: input.localityTier,
    departmentTrack: input.departmentTrack,
    discrepancyType: input.discrepancyType,
    surveyStage: input.surveyStage,
    districtAreaHint: input.districtAreaHint,
    referenceInput: input.referenceInput || '',
    appliedDate: input.appliedDate || '',
    nextActionDate: input.nextActionDate || '',
    completedCheckIds: Array.isArray(input.completedCheckIds) ? input.completedCheckIds : [],
    notes: input.notes || '',
    chronology: Array.isArray(input.chronology) ? input.chronology : [],
    noPersonalDataConfirmed: Boolean(input.noPersonalDataConfirmed),
    recordOrigin: 'local_unverified_draft',
    updatedAt: new Date().toISOString().slice(0, 10),
  });

  return {
    valid: true,
    errors: [],
    entry: sanitized,
    redactedCategories,
  };
}

/**
 * Appends a validated, redacted chronology milestone to an existing case record.
 */
export function appendCaseMilestone(caseRecord, milestoneInput) {
  const validation = validateChronologyMilestone(milestoneInput);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, updatedCase: caseRecord, redactedCategories: [] };
  }

  const redactedCategories = detectSensitivePatterns(milestoneInput.summary || '');
  const nextEvent = {
    id: `ms-${Date.now()}-${(caseRecord?.chronology?.length || 0) + 1}`,
    date: milestoneInput.date.trim(),
    category: milestoneInput.category,
    summary: redactLandTrackerNote(milestoneInput.summary, { max: 180, multiline: false }),
  };

  const mergedChronology = [...(caseRecord?.chronology || []), nextEvent]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 25);

  return {
    valid: true,
    errors: [],
    updatedCase: sanitizeCaseRecordForStorage({
      ...caseRecord,
      chronology: mergedChronology,
      updatedAt: new Date().toISOString().slice(0, 10),
    }),
    redactedCategories,
  };
}

/**
 * Builds a structured, neutral JSON export packet with zero raw PII or unmasked IDs.
 */
export function exportCasePackageAsJson({
  caseRecord = null,
  workflow = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeCase = caseRecord ? sanitizeCaseRecordForStorage(caseRecord) : null;
  const sources = (workflow?.relevantSources || getEnrichedSources({ referenceDate })).map((src) => ({
    id: src.id,
    title: src.title,
    authority: src.authority,
    jurisdiction: src.jurisdiction,
    url: safeShareableHttpsUrl(src.sourceUrl),
    lastVerifiedDate: src.lastVerifiedDate || null,
    freshnessStatus: src.freshness?.status || evaluateSourceFreshness(src, referenceDate).status,
  }));

  return JSON.stringify(
    {
      schemaVersion: TRACKER_META.ruleVersion,
      exportedAt: new Date().toISOString(),
      disclaimer: NON_OWNERSHIP_SAFEGUARD,
      selectedJurisdiction: workflow
        ? {
            state: workflow.state.name,
            localityTier: workflow.locality.label,
            departmentTrack: workflow.department.label,
            discrepancyType: workflow.discrepancy.title,
          }
        : null,
      caseSummary: safeCase,
      officialSources: sources,
    },
    null,
    2
  );
}

/**
 * Builds a CSV export with formula-injection protection (`escapeCsvCell`) and masked refs.
 */
export function exportCasesAsCsv(cases = []) {
  const headers = [
    'Case ID',
    'Record Origin',
    'Label',
    'State ID',
    'Locality Tier',
    'Department Track',
    'Discrepancy Type',
    'Survey Stage',
    'District / Tehsil Hint',
    'Masked Reference',
    'Applied Date',
    'Next Action Date',
    'Notes (Redacted)',
  ];

  const rows = cases.map((item) => {
    const safe = sanitizeCaseRecordForStorage(item);
    return [
      safe.id,
      safe.recordOrigin,
      safe.shortLabel,
      safe.stateId,
      safe.localityTier,
      safe.departmentTrack,
      safe.discrepancyType,
      safe.surveyStage,
      safe.districtAreaHint,
      safe.maskedReference,
      safe.appliedDate || 'Not set',
      safe.nextActionDate || 'Not set',
      safe.notes,
    ].map(escapeCsvCell);
  });

  return [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Generates a neutral plain-text preparation summary for revenue/survey office visits.
 */
export function exportCaseAsPlainText({ caseRecord, workflow }) {
  const safe = sanitizeCaseRecordForStorage(caseRecord);
  const progress = computeSurveyCaseProgress(safe);
  const lines = [
    TRACKER_META.title,
    `Rule Version: ${TRACKER_META.ruleVersion} | Reference Date: ${TRACKER_META.lastVerifiedDate}`,
    `Record Classification: ${safe.recordOrigin === 'synthetic_sample' ? 'SYNTHETIC TRAINING EXAMPLE' : 'LOCAL USER PREPARATION DRAFT (UNVERIFIED)'}`,
    '',
    'NON-OWNERSHIP & NON-SUBMISSION NOTICE:',
    NON_OWNERSHIP_SAFEGUARD,
    '',
    `Case Label: ${safe.shortLabel}`,
    `Jurisdiction: ${workflow?.state?.name || safe.stateId} | ${workflow?.locality?.label || safe.localityTier}`,
    `District / Tehsil Area: ${safe.districtAreaHint}`,
    `Department Track: ${workflow?.department?.label || safe.departmentTrack}`,
    `Discrepancy Type: ${workflow?.discrepancy?.title || safe.discrepancyType}`,
    `Current Survey Stage: ${safe.surveyStage} (${progress.currentStageOrder}/${progress.totalStages})`,
    `Masked Reference: ${safe.maskedReference}`,
    `Application / Notice Date: ${safe.appliedDate || 'Not recorded'}`,
    `Next Action / Hearing Date: ${safe.nextActionDate || 'Not recorded'}`,
    '',
    'Notes (automatically sanitized):',
    safe.notes || 'None recorded',
    '',
    'Chronology Milestones:',
    ...(safe.chronology.length
      ? safe.chronology.map((m) => `- ${m.date} [${m.category}]: ${m.summary}`)
      : ['- No milestones recorded yet']),
    '',
    'Official Sources Checked:',
    ...(workflow?.relevantSources || []).map(
      (s) =>
        `- ${s.title} | ${s.authority} | ${safeShareableHttpsUrl(s.sourceUrl) || 'Offline fallback'} | Last verified: ${s.lastVerifiedDate || 'Missing'}`
    ),
  ];
  return lines.join('\n');
}
