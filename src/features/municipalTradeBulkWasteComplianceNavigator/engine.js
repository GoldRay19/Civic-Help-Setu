/**
 * @file engine.js
 * @description Pure, deterministic domain engine for Issue #7314:
 * - Source freshness & data-quality classification
 * - National BWG threshold evaluation with strict input validation
 * - City-aware routing (national vs. local by-laws, conflicts, unavailable states)
 * - Segregation record summarization & CSV export with formula neutralization
 * - Official source filtering
 */

import {
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  GENERATOR_CATEGORIES,
  NATIONAL_ANNUAL_RETURN_DEADLINE,
  NATIONAL_BWG_THRESHOLDS,
  STALE_AFTER_DAYS,
  isIsoDate,
} from './schema.js';
import {
  CITY_PROFILES,
  EVIDENCE_CHECKLIST_ITEMS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { neutralizeCsvCell, sanitizeExternalPortalUrl } from './privacy.js';

const MS_PER_DAY = 86400000;

export function daysSinceDate(isoDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!isIsoDate(isoDate) || !isIsoDate(referenceDate)) return null;
  const from = Date.parse(`${isoDate}T00:00:00Z`);
  const to = Date.parse(`${referenceDate}T00:00:00Z`);
  return Math.floor((to - from) / MS_PER_DAY);
}

/**
 * Computes effective data-quality status transparently. Never upgrades an
 * unavailable, conflicting, incomplete, or stale source to verified.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return { status: 'unavailable', ageDays: null, label: 'Unavailable', reason: 'Source record missing.' };
  }
  if (source.declaredStatus === 'unavailable' || !source.sourceUrl) {
    return {
      status: 'unavailable',
      ageDays: null,
      label: 'Unavailable',
      reason: source.unavailableReason || 'No verified official source URL available.',
    };
  }
  const ageDays = daysSinceDate(source.lastVerifiedDate, referenceDate);

  if (source.declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays,
      label: 'Conflicting / Overlap',
      reason: 'Local and national requirements or split municipal zones require explicit verification.',
    };
  }
  if (source.declaredStatus === 'incomplete') {
    return {
      status: 'incomplete',
      ageDays,
      label: 'Incomplete',
      reason: 'Published fee, penalty, or rule detail could not be fully verified.',
    };
  }
  if (source.declaredStatus === 'stale' || (ageDays !== null && ageDays > STALE_AFTER_DAYS)) {
    return {
      status: 'stale',
      ageDays,
      label: 'Stale (>180 days)',
      reason: 'Exceeds 180-day verification window. Re-verify directly on the official portal.',
    };
  }
  if (ageDays === null) {
    return {
      status: 'incomplete',
      ageDays: null,
      label: 'Verification Date Missing',
      reason: 'Last-verified date is missing; confirm directly with the authority.',
    };
  }
  if (ageDays < 0) {
    return {
      status: 'incomplete',
      ageDays,
      label: 'Date Check Required',
      reason: 'Verification date is ahead of the selected reference date.',
    };
  }
  if (ageDays > AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      ageDays,
      label: 'Aging (91–180 days)',
      reason: 'Approaching re-verification window; confirm latest circulars.',
    };
  }
  return {
    status: 'verified',
    ageDays,
    label: 'Verified Reference',
    reason: 'Reviewed within 90 days (point-in-time, not live status).',
  };
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((src) => src.id === sourceId) || null;
}

export function getCityById(cityId) {
  return CITY_PROFILES.find((city) => city.id === cityId) || null;
}

export function getCategoryById(categoryId) {
  return GENERATOR_CATEGORIES.find((cat) => cat.id === categoryId) || null;
}

function parseOptionalMetric(rawValue, label, maxAllowed) {
  if (rawValue === '' || rawValue === null || rawValue === undefined) {
    return { value: null, error: null };
  }
  const num = Number(rawValue);
  if (!Number.isFinite(num) || Number.isNaN(num)) {
    return { value: null, error: `${label} must be a valid number.` };
  }
  if (num < 0) {
    return { value: null, error: `${label} cannot be negative.` };
  }
  if (num > maxAllowed) {
    return { value: null, error: `${label} exceeds the supported sanity limit (${maxAllowed.toLocaleString('en-IN')}).` };
  }
  return { value: num, error: null };
}

/**
 * Deterministically evaluates national Bulk Waste Generator (BWG) applicability
 * from optional user-supplied facility metrics. Never guesses missing inputs.
 */
export function evaluateBwgApplicability({
  wasteKgPerDay = '',
  floorAreaSqm = '',
  waterLitersPerDay = '',
  cityId = 'mumbai',
} = {}) {
  const waste = parseOptionalMetric(wasteKgPerDay, 'Daily solid waste (kg/day)', 500000);
  const area = parseOptionalMetric(floorAreaSqm, 'Floor area (m²)', 5000000);
  const water = parseOptionalMetric(waterLitersPerDay, 'Daily water consumption (L/day)', 50000000);

  const errors = {};
  if (waste.error) errors.wasteKgPerDay = waste.error;
  if (area.error) errors.floorAreaSqm = area.error;
  if (water.error) errors.waterLitersPerDay = water.error;

  if (Object.keys(errors).length > 0) {
    return {
      status: 'invalid',
      isNationalBwg: null,
      matchedTriggers: [],
      missingFields: [],
      errors,
      headline: 'Check metric inputs',
      explanation: 'One or more numeric inputs are invalid. Fix highlighted fields to evaluate national BWG thresholds.',
      cityCaveat: null,
    };
  }

  const missingFields = [];
  if (waste.value === null) missingFields.push('Daily solid waste (kg/day)');
  if (area.value === null) missingFields.push('Floor area (m²)');
  if (water.value === null) missingFields.push('Daily water consumption (L/day)');

  const matchedTriggers = [];
  if (waste.value !== null && waste.value >= NATIONAL_BWG_THRESHOLDS.wasteKgPerDay) {
    matchedTriggers.push(`Solid waste ${waste.value} kg/day (≥ ${NATIONAL_BWG_THRESHOLDS.wasteKgPerDay} kg/day)`);
  }
  if (area.value !== null && area.value >= NATIONAL_BWG_THRESHOLDS.floorAreaSqm) {
    matchedTriggers.push(`Floor area ${area.value.toLocaleString('en-IN')} m² (≥ ${NATIONAL_BWG_THRESHOLDS.floorAreaSqm.toLocaleString('en-IN')} m²)`);
  }
  if (water.value !== null && water.value >= NATIONAL_BWG_THRESHOLDS.waterLitersPerDay) {
    matchedTriggers.push(`Water use ${water.value.toLocaleString('en-IN')} L/day (≥ ${NATIONAL_BWG_THRESHOLDS.waterLitersPerDay.toLocaleString('en-IN')} L/day)`);
  }

  const city = getCityById(cityId);
  const cityCaveat = city?.conflictAlert || (city?.id === 'other_unmapped'
    ? 'Local municipality by-laws are unmapped; stricter local thresholds may still apply.'
    : null);

  if (missingFields.length === 3) {
    return {
      status: 'insufficient_input',
      isNationalBwg: null,
      matchedTriggers: [],
      missingFields,
      errors: {},
      headline: 'Enter at least one facility metric',
      explanation:
        'Provide daily waste (kg), built-up floor area (m²), or daily water use (L) to compare against national BWG criteria. Do not enter personal or registration numbers.',
      cityCaveat,
    };
  }

  if (matchedTriggers.length > 0) {
    return {
      status: 'meets_national_bwg',
      isNationalBwg: true,
      matchedTriggers,
      missingFields,
      errors: {},
      headline: 'Likely meets national BWG threshold (self-check only)',
      explanation:
        `Matched criterion: ${matchedTriggers.join('; ')}. Under the national SWM Rules, 2026 framework, qualifying BWGs must register on swmp.cpcb.gov.in, segregate four streams, process wet waste on-site or use EBWGR, and file annual returns by ${NATIONAL_ANNUAL_RETURN_DEADLINE}. This is not a legal determination.`,
      cityCaveat,
    };
  }

  if (missingFields.length > 0) {
    return {
      status: 'partial_below_threshold',
      isNationalBwg: null,
      matchedTriggers: [],
      missingFields,
      errors: {},
      headline: 'Entered metric(s) below threshold — incomplete check',
      explanation:
        `Provided metrics are below national BWG cut-offs, but ${missingFields.join(', ')} was not entered. Because meeting ANY one threshold qualifies an entity, complete all three metrics before concluding non-BWG status.`,
      cityCaveat,
    };
  }

  return {
    status: 'below_national_threshold',
    isNationalBwg: false,
    matchedTriggers: [],
    missingFields: [],
    errors: {},
    headline: 'Below national BWG thresholds — trade-waste rules may still apply',
    explanation:
      'All three entered metrics are below national BWG cut-offs. You must still follow local municipal segregation rules, trade-waste user charges, and any stricter local by-law definitions (for example apartment unit-count rules).',
    cityCaveat,
  };
}

export function buildComplianceRoutingPlan({
  cityId = 'mumbai',
  categoryId = 'housing_society',
  wasteKgPerDay = '',
  floorAreaSqm = '',
  waterLitersPerDay = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const city = getCityById(cityId) || getCityById('other_unmapped');
  const category = getCategoryById(categoryId) || GENERATOR_CATEGORIES[0];

  const nationalRuleSource = getSourceById('src-pib-swm-2026');
  const cpcbPortalSource = getSourceById('src-cpcb-swmp');
  const localSource = getSourceById(city.localSourceId);
  const spcbSource = getSourceById(city.spcbSourceId);

  const localFreshness = evaluateSourceFreshness(localSource, referenceDate);
  const spcbFreshness = evaluateSourceFreshness(spcbSource, referenceDate);
  const nationalFreshness = evaluateSourceFreshness(nationalRuleSource, referenceDate);

  const applicability = evaluateBwgApplicability({
    wasteKgPerDay,
    floorAreaSqm,
    waterLitersPerDay,
    cityId: city.id,
  });

  const isLocalDataHealthy =
    localFreshness.status === 'verified' && !city.conflictAlert;

  const followUpSteps = [
    {
      id: 'step-check-jurisdiction',
      title: `Confirm ward & ${city.ulbName} by-law edition`,
      detail: city.localThresholdNote,
      authority: city.ulbName,
      url: sanitizeExternalPortalUrl(localSource?.sourceUrl || ''),
      status: localFreshness.status,
    },
    {
      id: 'step-national-portal',
      title: 'Check national SWM Rules, 2026 & CPCB portal requirements',
      detail:
        applicability.status === 'meets_national_bwg'
          ? `Your self-check matches a national BWG threshold. Review registration and EBWGR requirements on swmp.cpcb.gov.in; annual returns are due ${NATIONAL_ANNUAL_RETURN_DEADLINE}.`
          : `Confirm whether national BWG rules (100 kg/day, 20,000 m², or 40,000 L/day) apply to your facility; keep 4-stream segregation active regardless.`,
      authority: 'Central Pollution Control Board (CPCB)',
      url: sanitizeExternalPortalUrl(cpcbPortalSource?.sourceUrl || ''),
      status: nationalFreshness.status,
    },
    {
      id: 'step-segregation-records',
      title: 'Maintain four-stream segregation & handover logs',
      detail:
        'Separate Wet, Dry, Sanitary, and Special-Care waste at source. Keep anonymised weight logs and verify collector/recycler authorisation with your ULB or SPCB.',
      authority: 'Facility / Authorised Collector',
      url: sanitizeExternalPortalUrl(getSourceById('src-sbmu')?.sourceUrl || ''),
      status: 'verified',
    },
    {
      id: 'step-fee-verification',
      title: 'Verify notified user charges & environmental compensation rules',
      detail: city.feeAndPenaltyNote,
      authority: spcbSource?.authority || 'ULB / SPCB',
      url: sanitizeExternalPortalUrl(spcbSource?.sourceUrl || ''),
      status: spcbFreshness.status,
    },
    {
      id: 'step-inspection',
      title: 'Prepare for municipal inspection & annual reporting',
      detail: city.inspectionNote,
      authority: `${city.ulbName} Ward / SWM Inspection`,
      url: sanitizeExternalPortalUrl(localSource?.sourceUrl || ''),
      status: localFreshness.status,
    },
  ];

  const evidenceChecklist = EVIDENCE_CHECKLIST_ITEMS.map((item) => {
    const src = getSourceById(item.sourceId);
    return {
      ...item,
      sourceTitle: src?.title || 'Official source',
      sourceUrl: sanitizeExternalPortalUrl(src?.sourceUrl || ''),
      lastVerifiedDate: src?.lastVerifiedDate || null,
    };
  });

  return {
    city,
    category,
    referenceDate,
    isLocalDataHealthy,
    hasConflictOrGap:
      Boolean(city.conflictAlert) ||
      ['conflicting', 'incomplete', 'stale', 'unavailable', 'aging'].includes(localFreshness.status) ||
      ['conflicting', 'incomplete', 'stale', 'unavailable'].includes(spcbFreshness.status),
    applicability,
    sources: {
      national: { ...nationalRuleSource, freshness: nationalFreshness },
      cpcbPortal: { ...cpcbPortalSource, freshness: evaluateSourceFreshness(cpcbPortalSource, referenceDate) },
      local: { ...localSource, freshness: localFreshness },
      spcb: { ...spcbSource, freshness: spcbFreshness },
    },
    followUpSteps,
    evidenceChecklist,
  };
}

export function filterOfficialSources({
  query = '',
  tier = 'all',
  status = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
    safeUrl: sanitizeExternalPortalUrl(source.sourceUrl || ''),
  })).filter((item) => {
    if (tier !== 'all' && item.tier !== tier) return false;
    if (status !== 'all' && item.freshness.status !== status) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.authority.toLowerCase().includes(q) ||
      item.jurisdiction.toLowerCase().includes(q) ||
      item.summary.toLowerCase().includes(q)
    );
  });
}

export function summarizeSegregationRecords(records = []) {
  const totalsByStream = { wet: 0, dry: 0, sanitary: 0, special_care: 0 };
  let totalKg = 0;
  let openNotices = 0;
  let sampleCount = 0;

  for (const rec of records) {
    const kg = Number(rec.quantityKg);
    if (Number.isFinite(kg) && kg >= 0) {
      totalKg += kg;
      if (Object.hasOwn(totalsByStream, rec.streamId)) {
        totalsByStream[rec.streamId] += kg;
      }
    }
    if (['improvement_notice', 'show_cause_notice', 'penalty_or_ec_proposed'].includes(rec.inspectionStatus)) {
      openNotices += 1;
    }
    if (rec.provenance === 'illustrative_sample') {
      sampleCount += 1;
    }
  }

  return {
    recordCount: records.length,
    totalKg: Math.round(totalKg * 100) / 100,
    totalsByStream,
    openNotices,
    sampleCount,
  };
}

export function buildSegregationCsv(records = []) {
  const headers = [
    'Masked Facility Ref',
    'City',
    'Category',
    'Log Date',
    'Stream',
    'Quantity (kg)',
    'Authorised Collector / Processor Note',
    'Inspection Status',
    'Provenance',
    'Officially Confirmed',
  ];
  const rows = records.map((rec) => [
    neutralizeCsvCell(rec.maskedFacilityRef),
    neutralizeCsvCell(rec.cityId),
    neutralizeCsvCell(rec.categoryId),
    neutralizeCsvCell(rec.logDate),
    neutralizeCsvCell(rec.streamId),
    neutralizeCsvCell(String(rec.quantityKg)),
    neutralizeCsvCell(rec.collectorRef),
    neutralizeCsvCell(rec.inspectionStatus),
    neutralizeCsvCell(rec.provenance),
    neutralizeCsvCell('No - local user log only'),
  ]);
  return [headers.map(neutralizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}
