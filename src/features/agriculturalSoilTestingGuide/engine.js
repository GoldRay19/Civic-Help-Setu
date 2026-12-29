/**
 * engine.js
 *
 * Pure domain logic for Issue #6448:
 * - Official source freshness & audit engine
 * - Multi-state / district / lab category / service directory filtering with fallbacks
 * - Composite soil sampling plan calculator with contamination & recency warnings
 * - Non-prescriptive 12-parameter Soil Health Card reading evaluator
 * - Safe mg/kg <-> ppm notation equivalence (explicitly refuses kg/ha conversion)
 * - Agronomic dosage refusal guardrail redirecting to local experts
 * - Local sample tracking summary & follow-up prompts (never claiming guaranteed SLAs)
 * - Privacy-redacted, formula-safe CSV and Markdown local exports
 */

import {
  DOSAGE_REFUSAL_TERMS,
  FEATURE_META,
  LAB_CATEGORIES,
  OFFICIAL_SOURCES,
  REGIONAL_LAB_DIRECTORY,
  SAMPLE_STAGES,
  SAMPLING_PROFILES,
  SOIL_PARAMETERS,
  STATE_OPTIONS,
} from './catalog.js';
import {
  csvSafeCell,
  isSafeOfficialGovUrl,
  maskReferenceId,
  redactSensitiveText,
} from './privacy.js';
import { parseIsoDateMs } from './schema.js';

const MS_PER_DAY = 86400000;
const REVIEW_SOON_WINDOW_DAYS = 15;

export function getSourceById(sourceId, sources = OFFICIAL_SOURCES) {
  return sources.find((s) => s.id === sourceId) || null;
}

export function evaluateSourceFreshness(
  source,
  referenceDate = FEATURE_META.defaultReferenceDate
) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing_provenance',
      label: 'Missing provenance',
      ageDays: null,
      daysUntilReview: null,
      warning: 'No source metadata is attached to this entry.',
      safeUrl: '',
    };
  }

  if (source.lifecycleStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable / Link withheld',
      ageDays: null,
      daysUntilReview: null,
      warning:
        source.withheldUrlReason ||
        'This source is currently marked unavailable or insecure. Use the official national SHC portal instead.',
      safeUrl: '',
    };
  }

  if (source.lifecycleStatus === 'archived') {
    const safeUrl = isSafeOfficialGovUrl(source.url) ? source.url.trim() : '';
    return {
      status: 'archived',
      label: 'Archived / Superseded',
      ageDays: null,
      daysUntilReview: null,
      warning:
        source.notes ||
        'Historical reference only; rely on the active official portal for current procedures.',
      safeUrl,
    };
  }

  const safeUrl = isSafeOfficialGovUrl(source.url) ? source.url.trim() : '';
  const refMs = parseIsoDateMs(referenceDate);
  const verifiedMs = parseIsoDateMs(source.lastVerifiedDate);
  const cadence = Number(source.reviewCadenceDays) || 120;

  if (!source.authority || !source.jurisdiction || verifiedMs === null || refMs === null || !safeUrl) {
    return {
      status: 'missing_provenance',
      label: 'Missing provenance',
      ageDays: null,
      daysUntilReview: null,
      warning: safeUrl
        ? 'Missing authority, jurisdiction, or valid verification date.'
        : 'Source URL is missing or fails the HTTPS .gov.in/.nic.in/.res.in safety check.',
      safeUrl,
    };
  }

  const ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);
  if (ageDays < -1) {
    return {
      status: 'missing_provenance',
      label: 'Date check needed',
      ageDays,
      daysUntilReview: null,
      warning: 'Last-verified date is ahead of the current review date; re-verify manually.',
      safeUrl,
    };
  }

  const daysUntilReview = cadence - Math.max(0, ageDays);
  if (ageDays > cadence) {
    return {
      status: 'stale',
      label: 'Stale — re-verify',
      ageDays: Math.max(0, ageDays),
      daysUntilReview,
      warning: `Verified ${ageDays} days ago (exceeds ${cadence}-day cadence). Confirm live details directly on the official portal.`,
      safeUrl,
    };
  }

  if (daysUntilReview <= REVIEW_SOON_WINDOW_DAYS) {
    return {
      status: 'review_due_soon',
      label: 'Review due soon',
      ageDays: Math.max(0, ageDays),
      daysUntilReview,
      warning: `Due for periodic review in ${Math.max(0, daysUntilReview)} day(s).`,
      safeUrl,
    };
  }

  return {
    status: 'fresh',
    label: 'Recently verified',
    ageDays: Math.max(0, ageDays),
    daysUntilReview,
    warning: '',
    safeUrl,
  };
}

export function auditSources(
  sources = OFFICIAL_SOURCES,
  referenceDate = FEATURE_META.defaultReferenceDate
) {
  const counts = {
    total: 0,
    fresh: 0,
    review_due_soon: 0,
    stale: 0,
    unavailable: 0,
    archived: 0,
    missing_provenance: 0,
  };

  const items = sources.map((source) => {
    const freshness = evaluateSourceFreshness(source, referenceDate);
    counts.total += 1;
    counts[freshness.status] = (counts[freshness.status] || 0) + 1;
    return { source, freshness };
  });

  return {
    referenceDate,
    counts,
    needsAttentionCount:
      counts.review_due_soon +
      counts.stale +
      counts.unavailable +
      counts.archived +
      counts.missing_provenance,
    items,
  };
}

export function filterDirectory(
  {
    stateCode = 'ALL',
    districtQuery = '',
    labCategory = 'ALL',
    serviceType = 'ALL',
    recordType = 'ALL',
    search = '',
  } = {},
  directory = REGIONAL_LAB_DIRECTORY
) {
  const districtNeedle = String(districtQuery).trim().toLowerCase();
  const searchNeedle = String(search).trim().toLowerCase();

  const matches = directory.filter((entry) => {
    if (stateCode !== 'ALL') {
      // Always keep national routes alongside the chosen state so citizens can fall back cleanly.
      const stateHit =
        entry.stateCode === stateCode ||
        entry.stateCode === 'ALL' ||
        (stateCode === 'OTHER' && entry.stateCode === 'OTHER');
      if (!stateHit) return false;
    }
    if (labCategory !== 'ALL' && entry.labCategory !== labCategory) return false;
    if (
      serviceType !== 'ALL' &&
      !(Array.isArray(entry.services) && entry.services.includes(serviceType))
    ) {
      return false;
    }
    if (recordType !== 'ALL' && entry.recordType !== recordType) return false;
    if (districtNeedle) {
      const hay = `${entry.district} ${entry.stateLabel} ${entry.name}`.toLowerCase();
      if (!hay.includes(districtNeedle)) return false;
    }
    if (searchNeedle) {
      const hay = `${entry.name} ${entry.department} ${entry.district} ${entry.stateLabel} ${entry.contactRole} ${entry.submissionChannel}`.toLowerCase();
      if (!hay.includes(searchNeedle)) return false;
    }
    return true;
  });

  const fallbackRoute = directory.find((entry) => entry.id === 'route-nat-shc') || null;
  const otherStateFallback = directory.find((entry) => entry.id === 'route-other-ut') || null;

  return {
    items: matches,
    isEmpty: matches.length === 0,
    fallbackRoutes: [fallbackRoute, otherStateFallback].filter(Boolean),
    emptyStateMessage:
      matches.length === 0
        ? 'No directory entries matched your exact filters. Try clearing the district or service filter, or use the national Soil Health Card portal and Kisan Call Centre (1800-180-1551) to locate an authorized district lab.'
        : '',
  };
}

export function buildSamplingPlan({
  profileId = 'shallow_seasonal',
  plotAreaHectares = 1,
  uniformAppearance = true,
  recentFertilizerDays = '',
  hasProblemPatches = false,
} = {}) {
  const profile =
    SAMPLING_PROFILES.find((p) => p.id === profileId) || SAMPLING_PROFILES[0];
  const area = Math.max(0.05, Number(plotAreaHectares) || 1);
  const warnings = [];

  let recommendedCompositeBags = Math.max(1, Math.ceil(area / profile.maxUniformHectares));
  if (profile.separateProfilesRequired && profile.id === 'orchard_plantation') {
    recommendedCompositeBags *= 3;
    warnings.push(
      'Orchard/plantation profile requires 3 separate horizon bags (0–30 cm, 30–60 cm, 60–90 cm) per uniform block — do NOT mix depths.'
    );
  }
  if (!uniformAppearance) {
    recommendedCompositeBags += 1;
    warnings.push(
      'Plot does not look uniform: split into separate composite samples by soil colour, slope, or drainage rather than averaging opposite zones together.'
    );
  }
  if (hasProblemPatches) {
    recommendedCompositeBags += 1;
    warnings.push(
      'Salt-affected, waterlogged, or low-yielding patch flagged: bag and label that patch separately from healthy soil.'
    );
  }

  const fertDaysRaw =
    recentFertilizerDays === '' || recentFertilizerDays === null || recentFertilizerDays === undefined
      ? null
      : Number(recentFertilizerDays);
  if (fertDaysRaw !== null && Number.isFinite(fertDaysRaw) && fertDaysRaw < 30) {
    warnings.push(
      `Fertilizer/manure applied ${fertDaysRaw} day(s) ago: sampling right after application can skew readings. Wait or confirm with your District STL/KVK before collecting.`
    );
  }

  return {
    profile,
    areaHectares: area,
    recommendedCompositeBags,
    totalWeightGrams: recommendedCompositeBags * profile.compositeWeightGrams,
    subSamplesPerUnit: profile.subSampleRange,
    depthLabel: profile.depthLabel,
    dryingRule: 'Spread on clean paper/sheet in cool shade with airflow. Never oven-dry or bake in direct sun.',
    warnings,
    sourceId: profile.sourceId,
  };
}

export function normalizeUnit(unit) {
  return String(unit ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function convertMassFractionNotation(value, fromUnit, toUnit) {
  if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) {
    return {
      ok: false,
      error: 'Enter a valid numeric concentration value.',
    };
  }
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  const allowed = new Set(['mg/kg', 'ppm']);
  if (!allowed.has(from) || !allowed.has(to)) {
    return {
      ok: false,
      error:
        'Only mg/kg ↔ ppm mass-fraction notation is supported. Never convert kg/ha topsoil fertility indices, %, or dS/m values with a generic helper.',
    };
  }
  return {
    ok: true,
    value: Number(value),
    unit: to,
    note: '1 mg/kg equals 1 ppm as a mass-fraction notation. Keep the original unit printed on your laboratory report.',
  };
}

export function evaluateSoilReading({ parameterId, value, unit } = {}) {
  const param = SOIL_PARAMETERS.find((p) => p.id === parameterId);
  if (!param) {
    return {
      status: 'unknown_parameter',
      badge: 'Unknown field',
      detail: 'This parameter is not in the standard 12-parameter SHC catalog.',
      bandLabel: 'Not evaluated',
      rawValue: String(value ?? ''),
      rawUnit: String(unit ?? ''),
      plausibilityWarning: '',
      nonPrescriptionNotice:
        'Confirm any unlisted laboratory parameter directly with the issuing lab or local KVK soil scientist.',
    };
  }

  const rawValue = String(value ?? '').trim();
  const rawUnit = String(unit ?? '').trim();

  if (rawValue === '') {
    return {
      parameter: param,
      status: 'missing_value',
      badge: 'Value missing',
      bandLabel: 'Missing',
      rawValue,
      rawUnit,
      detail: 'Leave blank if the lab did not report it. Do not invent or carry over old numbers.',
      plausibilityWarning: '',
      nonPrescriptionNotice:
        'Ask the issuing lab whether this parameter was included in your selected test panel.',
    };
  }

  const numericValue = Number(rawValue);
  if (!Number.isFinite(numericValue)) {
    return {
      parameter: param,
      status: 'invalid_value',
      badge: 'Check number',
      bandLabel: 'Unreadable',
      rawValue,
      rawUnit,
      detail: 'Value is not a readable number. Compare against the original printed report.',
      plausibilityWarning: '',
      nonPrescriptionNotice: 'Do not act on a misread transcription.',
    };
  }

  if (!rawUnit) {
    return {
      parameter: param,
      status: 'missing_unit',
      badge: 'Unit missing',
      bandLabel: 'Unit required',
      rawValue,
      rawUnit,
      detail: `Do not guess the unit for ${param.label}. Check the printed card header or ask the issuing laboratory.`,
      plausibilityWarning: '',
      nonPrescriptionNotice:
        'No rating band is assigned without a confirmed unit to prevent misinterpretation.',
    };
  }

  const normUnit = normalizeUnit(rawUnit);
  const unitCompatible = param.compatibleUnits.includes(normUnit);
  if (!unitCompatible) {
    return {
      parameter: param,
      status: 'unit_mismatch',
      badge: 'Verify unit',
      bandLabel: 'No auto-conversion',
      rawValue,
      rawUnit,
      detail: `Preserved printed unit "${rawUnit}". Baseline band uses ${param.primaryUnit}; confirm any alternate unit/method with the issuing lab.`,
      plausibilityWarning: '',
      nonPrescriptionNotice:
        'This tool refuses to auto-convert incompatible units (e.g., kg/ha or mS/cm).',
    };
  }

  const isOutlier =
    numericValue < param.plausibleMin || numericValue > param.plausibleMax;
  const plausibilityWarning = isOutlier
    ? `Value ${numericValue} ${rawUnit} falls outside the typical field range (${param.plausibleMin}–${param.plausibleMax} ${param.primaryUnit}). Check for decimal-point typos, sample contamination, or request a lab verification/retest.`
    : '';

  const matchedBand = param.bands.find((b) =>
    b.maxInclusive ? numericValue <= b.max : numericValue < b.max
  );

  return {
    parameter: param,
    status: isOutlier ? 'plausibility_warning' : matchedBand?.status || 'evaluated',
    badge: isOutlier ? 'Check anomaly' : matchedBand?.label?.split(' (')[0] || 'Recorded',
    bandLabel: matchedBand ? matchedBand.label : 'Review with lab',
    rawValue,
    rawUnit,
    detail: param.meaning,
    plausibilityWarning,
    regionalVariationWarning:
      'State Agricultural Universities (SAUs) may use slightly adjusted regional critical limits; confirm locally.',
    nonPrescriptionNotice:
      'Reference band only — NOT a fertilizer or chemical dosage prescription.',
  };
}

export function evaluateResultReport(readings = [], labMeta = {}) {
  const evaluated = readings.map((r) => evaluateSoilReading(r));
  const summary = {
    totalFields: evaluated.length,
    recordedCount: 0,
    missingValueCount: 0,
    missingUnitCount: 0,
    unitMismatchCount: 0,
    invalidCount: 0,
    plausibilityWarningCount: 0,
    attentionFlags: [],
  };

  for (const item of evaluated) {
    if (item.status === 'missing_value') {
      summary.missingValueCount += 1;
    } else if (item.status === 'missing_unit') {
      summary.missingUnitCount += 1;
    } else if (item.status === 'unit_mismatch') {
      summary.unitMismatchCount += 1;
    } else if (item.status === 'invalid_value' || item.status === 'unknown_parameter') {
      summary.invalidCount += 1;
    } else {
      summary.recordedCount += 1;
    }

    if (item.plausibilityWarning) {
      summary.plausibilityWarningCount += 1;
      summary.attentionFlags.push(`${item.parameter?.code || 'Field'}: ${item.plausibilityWarning}`);
    } else if (
      ['acidic', 'alkaline', 'saline', 'critical', 'low', 'deficient'].includes(item.status)
    ) {
      summary.attentionFlags.push(`${item.parameter.code} (${item.bandLabel}): discuss local context with BTM/KVK before acting.`);
    }
  }

  const expertQuestions = [
    'Which extraction method (e.g., Olsen vs Bray for P; 1:2 vs saturation for EC) was used for each reported value?',
    'Do local State Agricultural University (SAU) critical limits differ from the national baseline bands shown here?',
    'How should organic matter, crop rotation, and irrigation-water quality be considered alongside this card?',
  ];
  if (summary.missingUnitCount > 0 || summary.unitMismatchCount > 0) {
    expertQuestions.unshift(
      'Can the issuing laboratory confirm or reissue the missing/unmatched measurement units in writing?'
    );
  }
  if (summary.plausibilityWarningCount > 0) {
    expertQuestions.unshift(
      'Could the flagged extreme value be a decimal error, rusty-tool contamination, or a reserve-sample retest candidate?'
    );
  }

  return {
    labMeta: {
      labLabel: String(labMeta.labLabel ?? '').trim() || 'Unspecified laboratory',
      reportDate: String(labMeta.reportDate ?? '').trim() || 'Undated',
      isSyntheticSample: Boolean(labMeta.isSyntheticSample),
    },
    evaluated,
    summary,
    expertQuestions,
    disclaimer:
      'Non-prescriptive interpretation: baseline bands help prepare informed questions for a qualified Agriculture Officer, District KVK soil scientist, or issuing STL chemist. They do NOT substitute for local expert advice.',
  };
}

export function checkAgronomicDosageGuardrail(query) {
  const raw = String(query ?? '').trim();
  const sanitized = redactSensitiveText(raw);
  const lower = sanitized.text.toLowerCase();

  if (!lower) {
    return {
      blocked: false,
      message: 'Enter a question about soil testing terms or report fields (for example: "What does EC mean?").',
      matchedTerms: [],
      referralSteps: [],
    };
  }

  const matchedTerms = DOSAGE_REFUSAL_TERMS.filter((term) => lower.includes(term));
  if (matchedTerms.length > 0) {
    return {
      blocked: true,
      matchedTerms,
      message:
        'Safe agronomic safeguard: this guide cannot prescribe crop-specific fertilizer, lime, gypsum, or pesticide quantities (such as urea/DAP/MOP doses or kg/acre schedules). Generic online advice can harm soil health, crops, or budgets.',
      referralSteps: [
        'Use the Soil Test Crop Response (STCR) recommendation printed on your official Soil Health Card.',
        'Consult your local Block Technology Manager (BTM/ATM), Agriculture Development Officer (ADO), or Krishi Bhavan / RSK officer with your crop variety and irrigation details.',
        'Contact your District Krishi Vigyan Kendra (https://kvk.icar.gov.in/) soil scientist or call the Kisan Call Centre at 1800-180-1551.',
      ],
    };
  }

  return {
    blocked: false,
    matchedTerms: [],
    message:
      'No crop-specific chemical dosage request detected. You can use the 12-parameter explainer above for general definitions — still verify local field actions with your Agriculture Officer or KVK.',
    referralSteps: [
      'Carry your original Soil Health Card and previous-season crop notes when consulting an extension officer.',
    ],
  };
}

export function computeTrackerSummary(
  samples = [],
  referenceDate = FEATURE_META.defaultReferenceDate
) {
  const refMs = parseIsoDateMs(referenceDate) ?? Date.UTC(2026, 11, 29);
  const byStage = {};
  for (const stage of SAMPLE_STAGES) byStage[stage.id] = 0;

  let followUpPromptCount = 0;
  const enriched = samples.map((sample) => {
    byStage[sample.stage] = (byStage[sample.stage] || 0) + 1;
    const subMs = sample.submissionDate ? parseIsoDateMs(sample.submissionDate) : null;
    const expectedDays = Number(sample.expectedDays) || null;
    const waiting = ['submitted', 'awaiting_result'].includes(sample.stage);
    const elapsedDays =
      subMs !== null ? Math.max(0, Math.floor((refMs - subMs) / MS_PER_DAY)) : null;
    const followUpDue = Boolean(
      waiting && elapsedDays !== null && expectedDays !== null && elapsedDays >= expectedDays
    );
    if (followUpDue) followUpPromptCount += 1;

    return {
      ...sample,
      maskedReference: maskReferenceId(sample.referenceCode),
      elapsedDays,
      followUpDue,
      followUpNote: followUpDue
        ? `Elapsed ${elapsedDays} day(s) since submission (your estimate: ${expectedDays}d). Contact the lab to check status — this is a follow-up prompt, not a guaranteed SLA breach.`
        : '',
    };
  });

  const reviewedCount = byStage.reviewed_with_officer || 0;
  return {
    total: samples.length,
    byStage,
    waitingCount: (byStage.submitted || 0) + (byStage.awaiting_result || 0),
    resultsReadyCount: (byStage.result_received || 0) + reviewedCount,
    reviewedCount,
    followUpPromptCount,
    enriched,
  };
}

export function buildTrackerCsv(samples = []) {
  const headers = [
    'Record ID',
    'Synthetic Sample',
    'Field Label',
    'State',
    'District / Block',
    'Lab Category',
    'Crop Profile',
    'Masked Reference',
    'Collection Date',
    'Submission Date',
    'Expected Inquiry Days',
    'Stage',
    'Submission Channel',
    'Notes (Redacted)',
  ];

  const labMap = Object.fromEntries(LAB_CATEGORIES.map((c) => [c.id, c.label]));
  const profileMap = Object.fromEntries(SAMPLING_PROFILES.map((p) => [p.id, p.label]));
  const stageMap = Object.fromEntries(SAMPLE_STAGES.map((s) => [s.id, s.label]));
  const stateMap = Object.fromEntries(STATE_OPTIONS.map((s) => [s.code, s.label]));

  const rows = samples.map((s) => [
    s.id,
    s.isSyntheticSample ? 'Yes' : 'No',
    redactSensitiveText(s.fieldLabel).text,
    stateMap[s.stateCode] || s.stateCode,
    redactSensitiveText(s.district).text,
    labMap[s.labCategory] || s.labCategory,
    profileMap[s.cropProfileId] || s.cropProfileId,
    maskReferenceId(s.referenceCode),
    s.collectionDate || '',
    s.submissionDate || '',
    s.expectedDays ?? '',
    stageMap[s.stage] || s.stage,
    redactSensitiveText(s.submissionChannel).text,
    redactSensitiveText(s.notes).text,
  ]);

  return [headers, ...rows]
    .map((line) => line.map(csvSafeCell).join(','))
    .join('\n');
}

export function buildPrepSheetMarkdown({
  selectedStateCode = 'ALL',
  samplingPlan = null,
  samples = [],
  reportSummary = null,
  referenceDate = FEATURE_META.defaultReferenceDate,
} = {}) {
  const stateLabel =
    STATE_OPTIONS.find((s) => s.code === selectedStateCode)?.label || 'All States / UTs';
  const lines = [
    '# Soil Testing Preparation & Result Review Sheet',
    '',
    `- **Generated locally:** ${referenceDate} (no data sent to any server)`,
    `- **Jurisdiction focus:** ${stateLabel}`,
    `- **Disclaimer:** Not an official government submission, lab accreditation certificate, or fertilizer prescription.`,
    `- **Official SHC Portal:** https://soilhealth.dac.gov.in/`,
    `- **District KVK Directory:** https://kvk.icar.gov.in/`,
    `- **National Helpline:** Kisan Call Centre (${FEATURE_META.nationalHelpline})`,
    '',
  ];

  if (samplingPlan) {
    lines.push(
      '## 1. Composite Sampling Plan',
      `- **Profile:** ${samplingPlan.profile.label}`,
      `- **Area:** ${samplingPlan.areaHectares} ha`,
      `- **Recommended composite bags (~500 g each):** ${samplingPlan.recommendedCompositeBags}`,
      `- **Depth:** ${samplingPlan.depthLabel}`,
      `- **Sub-sample spots:** ${samplingPlan.subSamplesPerUnit}`,
      `- **Drying rule:** ${samplingPlan.dryingRule}`,
      ''
    );
    if (samplingPlan.warnings.length > 0) {
      lines.push('### Planning Warnings');
      samplingPlan.warnings.forEach((w) => lines.push(`- ${w}`));
      lines.push('');
    }
  }

  if (samples.length > 0) {
    lines.push('## 2. Local Sample Tracker Summary (Masked References)');
    samples.forEach((s) => {
      const stageLabel = SAMPLE_STAGES.find((st) => st.id === s.stage)?.label || s.stage;
      lines.push(
        `- **${redactSensitiveText(s.fieldLabel).text}** (${s.stateCode}) — Stage: *${stageLabel}*, Ref: \`${maskReferenceId(s.referenceCode) || 'none'}\`, Collected: ${s.collectionDate || 'n/a'}, Submitted: ${s.submissionDate || 'n/a'}`
      );
    });
    lines.push('');
  }

  if (reportSummary) {
    lines.push(
      '## 3. Report Check Summary (Non-Prescriptive)',
      `- **Lab label:** ${redactSensitiveText(reportSummary.labMeta.labLabel).text} (${reportSummary.labMeta.reportDate})`,
      `- **Recorded / Missing value / Missing unit / Anomaly flags:** ${reportSummary.summary.recordedCount} / ${reportSummary.summary.missingValueCount} / ${reportSummary.summary.missingUnitCount} / ${reportSummary.summary.plausibilityWarningCount}`,
      '### Questions to Ask Your Local Officer / KVK / STL',
      ...reportSummary.expertQuestions.map((q) => `- ${q}`),
      ''
    );
  }

  lines.push(
    '---',
    'Bring your original printed receipt and Soil Health Card when meeting your Agriculture Officer or KVK soil scientist.'
  );
  return lines.join('\n');
}
