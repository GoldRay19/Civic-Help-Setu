/**
 * Deterministic freshness evaluator, multi-level jurisdiction router,
 * document-readiness calculator, hotspot accountability filter/metrics,
 * and correction-report helpers (#6915).
 */

import {
  DOCUMENT_CHECKLIST,
  ESCALATION_LADDER,
  ILLUSTRATIVE_HOTSPOTS,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_TIERS,
  isValidIsoDate,
} from './schema.js';

function parseUtcDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates source freshness deterministically against referenceDate (YYYY-MM-DD).
 * Edge conditions (unavailable, conflicting, incomplete, missing_date) take precedence
 * over "fresh" so residents never see a falsely clean status badge.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      state: 'unavailable',
      badgeLabel: 'Unavailable',
      tone: 'danger',
      ageDays: null,
      maxAgeDays: null,
      message: 'Source record is unavailable.',
    };
  }

  const tier = FRESHNESS_TIERS[source.freshnessTier] || FRESHNESS_TIERS.grievance_portal;
  const maxAgeDays = tier.maxAgeDays;
  const refValid = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (source.status === 'unavailable' || source.sourceUrl === null) {
    return {
      state: 'unavailable',
      badgeLabel: 'Unavailable',
      tone: 'danger',
      ageDays: null,
      maxAgeDays,
      message: source.availabilityNote || 'Official source URL or live feed is currently unavailable.',
    };
  }

  const ageDays = isValidIsoDate(source.lastVerifiedDate)
    ? Math.max(0, Math.round((parseUtcDate(refValid) - parseUtcDate(source.lastVerifiedDate)) / 86400000))
    : null;

  if (source.status === 'missing_date' || ageDays === null) {
    return {
      state: 'missing_date',
      badgeLabel: 'Missing date',
      tone: 'warn',
      ageDays: null,
      maxAgeDays,
      message: 'Verification date is missing — confirm directly on the official portal before relying on this rule.',
    };
  }

  if (source.status === 'conflicting') {
    return {
      state: 'conflicting',
      badgeLabel: ageDays > maxAgeDays ? `Conflicting · Outdated (${ageDays}d)` : 'Conflicting',
      tone: 'warn',
      ageDays,
      maxAgeDays,
      message: source.conflictingNotes || 'Multiple authorities may share responsibility for this corridor or asset.',
    };
  }

  if (ageDays > maxAgeDays) {
    return {
      state: 'outdated',
      badgeLabel: `Outdated (${ageDays}d / ${maxAgeDays}d)`,
      tone: 'danger',
      ageDays,
      maxAgeDays,
      message: `Last verified ${ageDays} days ago, exceeding the ${maxAgeDays}-day window for ${tier.label.toLowerCase()}.`,
    };
  }

  if (source.status === 'incomplete') {
    return {
      state: 'incomplete',
      badgeLabel: 'Incomplete',
      tone: 'info',
      ageDays,
      maxAgeDays,
      message: Array.isArray(source.missingFields) && source.missingFields.length > 0
        ? source.missingFields.join(' ')
        : 'Coverage details are incomplete for this jurisdiction.',
    };
  }

  if (ageDays >= Math.ceil(maxAgeDays * tier.agingRatio)) {
    return {
      state: 'aging',
      badgeLabel: `Aging (${ageDays}d / ${maxAgeDays}d)`,
      tone: 'warn',
      ageDays,
      maxAgeDays,
      message: `Approaching the ${maxAgeDays}-day re-verification threshold (${ageDays} days elapsed).`,
    };
  }

  return {
    state: 'fresh',
    badgeLabel: `Fresh (${ageDays}d / ${maxAgeDays}d)`,
    tone: 'ok',
    ageDays,
    maxAgeDays,
    message: `Verified ${ageDays} days ago within the ${maxAgeDays}-day ${tier.label.toLowerCase()} window.`,
  };
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

/**
 * Resolves primary & secondary authorities based on user decision points:
 * - immediateDanger
 * - jurisdictionId
 * - corridorType
 * - drainAssetType
 * - recurringHotspot
 * - priorReferencePresent
 */
export function resolveJurisdictionRoute(answers = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === answers.jurisdictionId) ||
    JURISDICTIONS.find((j) => j.id === 'generic_fallback');

  const primaryIds = new Set();
  const routingReasons = [];

  if (answers.corridorType === 'national_highway') {
    primaryIds.add('CEN-NHAI-06');
    routingReasons.push('National Highway corridor selected: NHAI is added as primary corridor contact alongside local drainage handover checks.');
  } else if (answers.corridorType === 'railway_corridor') {
    primaryIds.add('CEN-RAIL-07');
    routingReasons.push('Railway corridor / underpass selected: Indian Railways shares responsibility with the local municipal body.');
  } else if (answers.corridorType === 'industrial_effluent') {
    const pollutionSource = jurisdiction.state === 'Maharashtra' ? 'ST-MH-MPCB-11' : 'CEN-CPCB-08';
    primaryIds.add(pollutionSource);
    routingReasons.push('Suspected industrial effluent selected: Pollution Control Board routing added (stormwater drains are separate from effluent discharge).');
  } else {
    primaryIds.add(jurisdiction.primarySourceId);
    routingReasons.push(`Standard routing for ${jurisdiction.label}.`);
  }

  const secondaryIds = new Set([
    jurisdiction.primarySourceId,
    ...(jurisdiction.secondarySourceIds || []),
  ]);

  if (answers.drainAssetType === 'sewer_manhole') {
    routingReasons.push('Foul-water/sewer manhole overflow may belong to a separate sewerage board rather than stormwater drains.');
  }
  if (answers.corridorType === 'arterial_pwd') {
    routingReasons.push('Arterial/PWD roads are often maintained by the State PWD rather than the local ward office; verify road ownership before closing transfers.');
  }
  if (answers.recurringHotspot) {
    secondaryIds.add('DIST-DDMA-GEN-14');
    secondaryIds.add('CEN-RTI-05');
    routingReasons.push('Recurring hotspot flagged: District coordination (DDMA) and RTI record-request guidance are highlighted for accountability follow-up.');
  }
  if (answers.priorReferencePresent) {
    secondaryIds.add('CEN-CPGRAMS-04');
    routingReasons.push('Prior complaint reference noted: formal escalation options (State portal / CPGRAMS for central agencies) are surfaced.');
  }

  // Keep primary first without duplicating in secondary.
  const primaryList = [...primaryIds]
    .map(getSourceById)
    .filter(Boolean)
    .map((source) => ({ source, freshness: evaluateSourceFreshness(source, referenceDate) }));

  const secondaryList = [...secondaryIds]
    .filter((id) => !primaryIds.has(id))
    .map(getSourceById)
    .filter(Boolean)
    .map((source) => ({ source, freshness: evaluateSourceFreshness(source, referenceDate) }));

  const primaryEntry = primaryList[0] || {
    source: getSourceById('DIST-DDMA-GEN-14'),
    freshness: evaluateSourceFreshness(getSourceById('DIST-DDMA-GEN-14'), referenceDate),
  };

  const hasDataCaveat = [...primaryList, ...secondaryList].some((entry) =>
    ['outdated', 'missing_date', 'incomplete', 'conflicting', 'unavailable'].includes(entry.freshness.state),
  );

  const recommendedEscalation = ESCALATION_LADDER.map((step) => {
    const src = getSourceById(step.sourceId);
    return {
      ...step,
      source: src,
      freshness: evaluateSourceFreshness(src, referenceDate),
      highlighted:
        (answers.recurringHotspot && ['esc-4', 'esc-6'].includes(step.id)) ||
        (answers.corridorType === 'industrial_effluent' && step.id === 'esc-3') ||
        (answers.priorReferencePresent && ['esc-2', 'esc-5'].includes(step.id)),
    };
  });

  return {
    jurisdiction,
    primarySource: primaryEntry.source,
    primaryFreshness: primaryEntry.freshness,
    primarySources: primaryList,
    secondarySources: secondaryList,
    routingReasons,
    hasDataCaveat,
    safetyTriggered: Boolean(answers.immediateDanger) || answers.depthBand === 'above_knee',
    recommendedEscalation,
  };
}

export function computeDocumentReadiness(checkedIds = [], items = DOCUMENT_CHECKLIST) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const required = items.filter((item) => item.required);
  const completedTotal = items.filter((item) => checkedSet.has(item.id)).length;
  const completedRequired = required.filter((item) => checkedSet.has(item.id)).length;
  const percent = items.length > 0 ? Math.round((completedTotal / items.length) * 100) : 0;

  return {
    completedTotal,
    totalCount: items.length,
    completedRequired,
    requiredCount: required.length,
    requiredComplete: completedRequired === required.length,
    percent,
  };
}

export function filterHotspots(filters = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const query = String(filters.query || '').trim().toLowerCase();
  const stateFilter = filters.state || 'all';
  const statusFilter = filters.status || 'all';
  const freshnessFilter = filters.freshness || 'all';

  return ILLUSTRATIVE_HOTSPOTS
    .map((item) => {
      const source = getSourceById(item.linkedSourceId);
      const freshness = evaluateSourceFreshness(source, referenceDate);
      return { ...item, source, freshness };
    })
    .filter((item) => {
      if (stateFilter !== 'all' && item.state !== stateFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (freshnessFilter !== 'all' && item.freshness.state !== freshnessFilter) return false;
      if (query) {
        const hay = `${item.wardLabel} ${item.landmark} ${item.state} ${item.statusLabel} ${item.note}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
}

export function computeAccountabilityMetrics(hotspots = [], sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const evaluated = sources.map((s) => evaluateSourceFreshness(s, referenceDate));
  const caveatCount = evaluated.filter((f) => f.state !== 'fresh').length;
  const unavailableCount = evaluated.filter((f) => f.state === 'unavailable').length;
  const recurringCount = hotspots.filter((h) => h.recurrenceCount >= 2).length;
  const disputeCount = hotspots.filter((h) => h.status === 'jurisdiction_dispute').length;

  return {
    totalSamples: hotspots.length,
    recurringCount,
    disputeCount,
    totalSources: sources.length,
    caveatSourceCount: caveatCount,
    unavailableSourceCount: unavailableCount,
  };
}

export function getSourceFreshnessSummary(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  return sources.map((source) => ({
    source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  }));
}
