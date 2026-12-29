/**
 * @file engine.js
 * @description Pure, deterministic domain logic for the Disaster Relief
 * Household Damage Assessment and Claim Guide (#7322).
 *
 * Zero network calls, zero fabricated values, zero guarantees of relief.
 */

import {
  ASSESSMENT_STAGES,
  CHECKLIST_ITEMS,
  DAMAGE_TYPE_OPTIONS,
  ELIGIBILITY_FACTORS,
  ESCALATION_LADDER,
  FRESHNESS_LABELS,
  GUIDE_META,
  HAZARD_OPTIONS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  OUTCOME_OPTIONS,
  PATHWAY_OPTIONS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  detectClaimSensitiveData,
  redactClaimSensitiveText,
  redactDraftObject,
} from './privacy.js';
import {
  isValidIsoDate,
  validateCorrectionReportInput,
} from './schema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseUtcMidnight(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes age in days from `lastVerifiedAt` to `referenceDate` and promotes
 * `verified` records older than `GUIDE_META.staleThresholdDays` (180 days) to
 * `outdated` (`[OUTDATED]`).
 */
export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
) {
  if (!source || typeof source !== 'object') {
    return {
      id: 'src_missing',
      title: 'Unavailable source reference',
      authority: 'Not verified',
      sourceUrl: '',
      lastVerifiedAt: '',
      geography: 'Unknown',
      ruleVersion: 'UNAVAILABLE',
      tier: 'central',
      dataKind: 'illustrative_demo',
      coverageNote: 'Source record is missing or unavailable. Do not assume rules or deadlines.',
      effectiveStatus: 'unavailable',
      badge: FRESHNESS_LABELS.unavailable,
      daysSinceVerified: null,
      isStale: false,
    };
  }

  const refMs = parseUtcMidnight(referenceDate);
  const verMs = parseUtcMidnight(source.lastVerifiedAt);
  const daysSinceVerified =
    refMs !== null && verMs !== null ? Math.floor((refMs - verMs) / MS_PER_DAY) : null;

  let effectiveStatus = source.freshnessState;
  let isStale = false;

  if (!FRESHNESS_LABELS[effectiveStatus]) {
    effectiveStatus = 'unavailable';
  } else if (verMs === null || refMs === null) {
    effectiveStatus = 'incomplete';
  } else if (daysSinceVerified < 0) {
    // Future verification date indicates data mismatch; flag for review.
    effectiveStatus = 'conflicting';
  } else if (
    effectiveStatus === 'verified' &&
    daysSinceVerified > GUIDE_META.staleThresholdDays
  ) {
    effectiveStatus = 'outdated';
    isStale = true;
  } else if (effectiveStatus === 'outdated') {
    isStale = true;
  }

  return {
    ...source,
    effectiveStatus,
    badge: FRESHNESS_LABELS[effectiveStatus] || FRESHNESS_LABELS.unavailable,
    daysSinceVerified,
    isStale,
  };
}

export function getSourceById(sourceId, referenceDate = GUIDE_META.referenceDate) {
  const found = OFFICIAL_SOURCES.find((item) => item.id === sourceId);
  return evaluateSourceStatus(found || null, referenceDate);
}

/**
 * Resolves the jurisdiction-aware, multi-hazard household damage pathway with
 * explicit emergency-vs-claim separation, point-of-use provenance, and warnings.
 */
export function resolveClaimPathway({
  jurisdictionId = 'national_central',
  tierId = 'local_body',
  hazardId = 'flood_inundation',
  pathwayId = 'report_damage',
  damageTypeId = 'kutcha_or_pucca_house',
  outcomeId = 'none_yet',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES[0];
  const tier =
    TIER_OPTIONS.find((t) => t.id === tierId) || TIER_OPTIONS[3];
  const hazard =
    HAZARD_OPTIONS.find((h) => h.id === hazardId) || HAZARD_OPTIONS[0];
  const pathway =
    PATHWAY_OPTIONS.find((p) => p.id === pathwayId) || PATHWAY_OPTIONS[0];
  const damageType =
    DAMAGE_TYPE_OPTIONS.find((d) => d.id === damageTypeId) || DAMAGE_TYPE_OPTIONS[0];
  const outcome =
    OUTCOME_OPTIONS.find((o) => o.id === outcomeId) || OUTCOME_OPTIONS[0];

  const primarySource = getSourceById(jurisdiction.primarySourceId, referenceDate);
  const grievanceSource = getSourceById(jurisdiction.grievanceSourceId, referenceDate);
  const localSource = getSourceById(jurisdiction.localSourceId, referenceDate);
  const tierSource = getSourceById(tier.sourceId, referenceDate);
  const hazardSource = getSourceById(hazard.sourceId, referenceDate);
  const damageTypeSource = getSourceById(damageType.sourceId, referenceDate);
  const outcomeSource = getSourceById(outcome.sourceId, referenceDate);

  const warnings = [];
  if (primarySource.effectiveStatus === 'outdated') {
    warnings.push({
      code: '[OUTDATED]',
      message: `${jurisdiction.label} primary source was last verified on ${primarySource.lastVerifiedAt} (>180 days ago). Confirm active circulars before acting.`,
    });
  }
  if (primarySource.effectiveStatus === 'conflicting') {
    warnings.push({
      code: '[CONFLICT]',
      message: `${jurisdiction.label} has conflicting official portal/mirror references. Verify which domain your District Collectorate/Tehsil names in the active notice.`,
    });
  }
  if (
    primarySource.effectiveStatus === 'incomplete' ||
    jurisdiction.freshnessState === 'incomplete'
  ) {
    warnings.push({
      code: '[INCOMPLETE]',
      message: `State-specific filing fees, deadlines, and camp dates for ${jurisdiction.label} are not hardcoded here. Check the official portal directly.`,
    });
  }
  if (hazard.id === 'drought_heatwave' && damageType.id === 'kutcha_or_pucca_house') {
    warnings.push({
      code: '[CONFLICT]',
      message:
        'Structural house-damage claims normally do NOT match drought or heatwave relief norms. Verify whether a separate water-scarcity, livelihood, or health order applies.',
    });
  }
  if (damageType.id === 'rental_or_informal_home') {
    warnings.push({
      code: '[CONFLICT]',
      message:
        'Tenant and informal-dwelling eligibility differs across states. Some orders pay structural repair relief only to owners, while tenants may claim lost household articles.',
    });
  }
  if (outcome.id === 'bank_dbt_failed') {
    warnings.push({
      code: '[UNAVAILABLE]',
      message:
        'Live PFMS/DBT payment status is unavailable in this tool. Check account seeding and rejection codes directly with your bank branch or official PFMS/DBT portals.',
    });
  }

  const eligibilityFactors = ELIGIBILITY_FACTORS.map((item) => ({
    ...item,
    source: getSourceById(item.sourceId, referenceDate),
  }));

  return {
    jurisdiction,
    tier,
    hazard,
    pathway,
    damageType,
    outcome,
    primarySource,
    grievanceSource,
    localSource,
    tierSource,
    hazardSource,
    damageTypeSource,
    outcomeSource,
    warnings,
    eligibilityFactors,
    hasLiveStatusIntegration: false,
    reliefGuaranteed: false,
    isGovernmentPortal: false,
    emergencyNumber: GUIDE_META.emergencyNumber,
  };
}

/**
 * Builds an adaptive document & evidence checklist tailored to hazard,
 * damage type, and workflow pathway. Every item includes evaluated source data.
 */
export function buildEvidenceChecklist({
  hazardId = 'flood_inundation',
  damageTypeId = 'kutcha_or_pucca_house',
  pathwayId = 'report_damage',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  return CHECKLIST_ITEMS.filter((item) => {
    const hazardMatch =
      item.hazards.includes('all') || item.hazards.includes(hazardId);
    const damageMatch =
      item.damageTypes.includes('all') || item.damageTypes.includes(damageTypeId);
    const pathwayMatch =
      item.pathways.includes('all') || item.pathways.includes(pathwayId);
    return hazardMatch && damageMatch && pathwayMatch;
  }).map((item) => ({
    ...item,
    source: getSourceById(item.sourceId, referenceDate),
  }));
}

export function getStagesWithProvenance(referenceDate = GUIDE_META.referenceDate) {
  return ASSESSMENT_STAGES.map((stage) => ({
    ...stage,
    source: getSourceById(stage.sourceId, referenceDate),
  }));
}

export function getEscalationLadder({
  outcomeId = 'none_yet',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  return ESCALATION_LADDER.map((step) => ({
    ...step,
    recommendedForOutcome: step.outcomes.includes(outcomeId),
    source: getSourceById(step.sourceId, referenceDate),
  }));
}

export function filterSources({
  tier = 'all',
  freshnessState = 'all',
  dataKind = 'all',
  query = '',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const normalizedQuery = sanitizePlainText(query, {
    max: 120,
    multiline: false,
  }).toLowerCase();

  return OFFICIAL_SOURCES.map((source) =>
    evaluateSourceStatus(source, referenceDate),
  ).filter((source) => {
    if (tier !== 'all' && source.tier !== tier) return false;
    if (freshnessState !== 'all' && source.effectiveStatus !== freshnessState) {
      return false;
    }
    if (dataKind !== 'all' && source.dataKind !== dataKind) return false;
    if (normalizedQuery) {
      const haystack = [
        source.title,
        source.authority,
        source.geography,
        source.coverageNote,
        source.ruleVersion,
        source.effectiveStatus,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

export function computeCatalogHealth(referenceDate = GUIDE_META.referenceDate) {
  const evaluated = OFFICIAL_SOURCES.map((s) =>
    evaluateSourceStatus(s, referenceDate),
  );
  const summary = {
    total: evaluated.length,
    official: 0,
    illustrative: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
  };
  for (const item of evaluated) {
    if (item.dataKind === 'official_reference') summary.official += 1;
    else summary.illustrative += 1;
    if (Object.prototype.hasOwnProperty.call(summary, item.effectiveStatus)) {
      summary[item.effectiveStatus] += 1;
    }
  }
  return summary;
}

/**
 * Generates a redacted, non-live, non-guarantee JSON export payload.
 */
export function buildExportPayload({
  selection = {},
  checkedIds = [],
  note = '',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const resolved = resolveClaimPathway({ ...selection, referenceDate });
  const checklist = buildEvidenceChecklist({
    hazardId: resolved.hazard.id,
    damageTypeId: resolved.damageType.id,
    pathwayId: resolved.pathway.id,
    referenceDate,
  });
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const sensitiveCheck = detectClaimSensitiveData(note);

  return redactDraftObject({
    guide: GUIDE_META.id,
    issueNumber: GUIDE_META.issueNumber,
    exportedOn: referenceDate,
    transmitted: false,
    isGovernmentSubmission: false,
    reliefGuaranteed: false,
    hasLiveStatusIntegration: false,
    disclaimer: GUIDE_META.disclaimerShort,
    selection: {
      jurisdiction: resolved.jurisdiction.label,
      tier: resolved.tier.label,
      hazard: resolved.hazard.label,
      pathway: resolved.pathway.label,
      damageType: resolved.damageType.label,
      outcome: resolved.outcome.label,
    },
    competentAuthority: resolved.tier.authorityName,
    officialLinks: {
      primaryStateOrNational: resolved.primarySource.sourceUrl,
      grievanceChannel: resolved.grievanceSource.sourceUrl,
      localReference: resolved.localSource.sourceUrl,
    },
    feeDisclosure: resolved.jurisdiction.feeDisclosure,
    deadlineDisclosure: resolved.jurisdiction.deadlineDisclosure,
    warnings: resolved.warnings.map((w) => `${w.code} ${w.message}`),
    checklist: checklist.map((item) => ({
      id: item.id,
      label: item.label,
      requirement: item.requirement,
      checked: checkedSet.has(item.id),
      sourceUrl: item.source.sourceUrl,
      lastVerifiedAt: item.source.lastVerifiedAt,
    })),
    redactedNote: redactClaimSensitiveText(note, { max: 800, multiline: true }),
    sensitiveDataRedacted: sensitiveCheck.hasSensitiveData,
  });
}

export function buildExportText(params = {}) {
  const payload = buildExportPayload(params);
  const lines = [
    'DISASTER RELIEF HOUSEHOLD DAMAGE ASSESSMENT & CLAIM GUIDE',
    '==========================================================',
    `Notice: ${payload.disclaimer}`,
    `Emergency Life-Safety Number: ${GUIDE_META.emergencyNumber} (No claim form needed first)`,
    `Generated on: ${payload.exportedOn} | Transmitted: NO (local summary only)`,
    '',
    `State / UT: ${payload.selection.jurisdiction}`,
    `Authority Tier: ${payload.selection.tier} (${payload.competentAuthority})`,
    `Hazard: ${payload.selection.hazard}`,
    `Pathway: ${payload.selection.pathway}`,
    `Damage Type: ${payload.selection.damageType}`,
    `Current Stage: ${payload.selection.outcome}`,
    '',
    `Fee Disclosure: ${payload.feeDisclosure}`,
    `Deadline Disclosure: ${payload.deadlineDisclosure}`,
    '',
    'Official Portal Links:',
    `- Primary: ${payload.officialLinks.primaryStateOrNational}`,
    `- Grievance: ${payload.officialLinks.grievanceChannel}`,
    `- Local / Framework: ${payload.officialLinks.localReference}`,
  ];

  if (payload.warnings.length > 0) {
    lines.push('', 'Important Warnings & Data Status:');
    for (const w of payload.warnings) lines.push(`- ${w}`);
  }

  lines.push('', 'Evidence Checklist:');
  for (const item of payload.checklist) {
    lines.push(
      `[${item.checked ? 'x' : ' '}] (${item.requirement.toUpperCase()}) ${item.label} — verified ${item.lastVerifiedAt}`,
    );
  }

  if (payload.redactedNote) {
    lines.push('', 'Personal Reminder Note (Redacted):', payload.redactedNote);
  }

  return lines.join('\n');
}

/**
 * Validates and creates a local, unsent correction-report draft JSON without
 * echoing raw sensitive text back.
 */
export function buildCorrectionReportDraft(
  input,
  referenceDate = GUIDE_META.referenceDate,
) {
  const validation = validateCorrectionReportInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      draft: null,
      sensitiveFlags: [],
    };
  }

  const geographyCheck = detectClaimSensitiveData(input.geography, {
    max: 120,
    multiline: false,
  });
  const summaryCheck = detectClaimSensitiveData(input.summary, {
    max: 800,
    multiline: true,
  });
  const sensitiveFlags = Array.from(
    new Set([...geographyCheck.flags, ...summaryCheck.flags]),
  );

  const draft = {
    schemaVersion: '1.0',
    guideId: GUIDE_META.id,
    issueNumber: GUIDE_META.issueNumber,
    createdOn: referenceDate,
    transmitted: false,
    category: input.category,
    geography: geographyCheck.redacted,
    officialUrl: sanitizePlainText(input.officialUrl || '', {
      max: 300,
      multiline: false,
    }),
    summary: summaryCheck.redacted,
    redactionApplied: sensitiveFlags.length > 0,
    redactionFlags: sensitiveFlags,
    nextStep:
      'Review this local unsent JSON and submit verified updates as a GitHub issue or PR against src/features/disasterHouseholdDamageClaimGuide/catalog.js.',
  };

  return {
    ok: true,
    errors: {},
    draft,
    sensitiveFlags,
  };
}
