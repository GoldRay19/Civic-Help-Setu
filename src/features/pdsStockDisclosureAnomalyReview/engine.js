/**
 * @file engine.js
 * @description Configurable review engine for Public Distribution stock
 * disclosure reconciliation, jurisdiction-aware entitlement verification,
 * source freshness tracking, anomaly detection, separated community signal
 * evaluation, authority escalation routing, and safe exports (Issue #7489).
 */

import {
  ANOMALY_TYPES,
  CATALOG_METADATA,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  escapeCsvCell,
  redactSensitiveText,
  sanitizeMaskedShopCode,
  sanitizePlainLine,
} from './privacy.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  ANOMALY_SEVERITIES,
  DEFAULT_CONFIG,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATES,
  PROVENANCE_TYPES,
  REVIEW_STATES,
  isIsoDateString,
  validateCommunityReportSchema,
  validateReviewRecordSchema,
  validateStockSnapshotInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;

function toUtcMidnightMs(isoDate) {
  if (!isIsoDateString(isoDate)) return null;
  const ms = Date.parse(`${isoDate}T00:00:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

export function resolveConfig(overrides = {}) {
  return { ...DEFAULT_CONFIG, ...overrides };
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE, config = DEFAULT_CONFIG) {
  if (!source) {
    return {
      status: FRESHNESS_STATES.UNAVAILABLE,
      label: 'Unavailable',
      ageDays: null,
      caution: true,
      reason: 'No source metadata available.',
    };
  }

  if (source.qualityOverride === FRESHNESS_STATES.UNAVAILABLE) {
    return {
      status: FRESHNESS_STATES.UNAVAILABLE,
      label: 'Unavailable',
      ageDays: null,
      caution: true,
      reason: source.uncertaintyNote || 'Source text could not be confirmed.',
    };
  }

  if (source.qualityOverride === FRESHNESS_STATES.CONFLICTING) {
    return {
      status: FRESHNESS_STATES.CONFLICTING,
      label: 'Conflicting',
      ageDays: null,
      caution: true,
      reason: source.uncertaintyNote || 'Published circulars show conflicting guidance.',
    };
  }

  if (source.qualityOverride === FRESHNESS_STATES.INCOMPLETE || !source.effectiveDate) {
    return {
      status: FRESHNESS_STATES.INCOMPLETE,
      label: 'Incomplete',
      ageDays: null,
      caution: true,
      reason: source.uncertaintyNote || 'Effective date or scope metadata is incomplete.',
    };
  }

  const refMs = toUtcMidnightMs(referenceDate) ?? Date.parse(`${DEFAULT_REFERENCE_DATE}T00:00:00Z`);
  const verifiedMs = toUtcMidnightMs(source.lastVerified);
  if (verifiedMs === null) {
    return {
      status: FRESHNESS_STATES.INCOMPLETE,
      label: 'Incomplete',
      ageDays: null,
      caution: true,
      reason: 'No verification date recorded.',
    };
  }

  const ageDays = Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY));
  if (ageDays > config.freshnessAgingMaxDays) {
    return {
      status: FRESHNESS_STATES.STALE,
      label: `Stale (>${config.freshnessAgingMaxDays} days)`,
      ageDays,
      caution: true,
      reason: source.uncertaintyNote || `Last verified ${ageDays} days ago; re-check official portal.`,
    };
  }
  if (ageDays > config.freshnessVerifiedMaxDays) {
    return {
      status: FRESHNESS_STATES.AGING,
      label: `Aging (${ageDays}d)`,
      ageDays,
      caution: true,
      reason: source.uncertaintyNote || `Last verified ${ageDays} days ago; verify before relying.`,
    };
  }

  return {
    status: FRESHNESS_STATES.VERIFIED,
    label: `Verified (${ageDays}d)`,
    ageDays,
    caution: false,
    reason: '',
  };
}

export function filterOfficialSources({
  tier = 'all',
  quality = 'all',
  stateCode = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
  config = DEFAULT_CONFIG,
} = {}) {
  const needle = sanitizePlainLine(query, 100).toLowerCase();
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate, config),
  })).filter((item) => {
    if (tier !== 'all' && item.tier !== tier) return false;
    if (quality !== 'all' && item.freshness.status !== quality) return false;
    if (stateCode !== 'all' && item.stateCode !== stateCode && item.stateCode !== 'CENTRAL') {
      return false;
    }
    if (needle) {
      const hay = `${item.title} ${item.publisher} ${item.stateCode} ${item.scope} ${item.uncertaintyNote}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}

export function getJurisdictionProfile(stateCode) {
  return JURISDICTION_PROFILES[stateCode] || null;
}

export function resolveEntitlementRule({
  stateCode = 'UP',
  cardCategory = 'PHH',
  householdUnits = 1,
  referenceDate = DEFAULT_REFERENCE_DATE,
  config = DEFAULT_CONFIG,
} = {}) {
  const profile = getJurisdictionProfile(stateCode);
  if (!profile) {
    return {
      stateCode,
      cardCategory,
      confirmed: false,
      expectedKg: null,
      maxPricePerKgInr: null,
      status: FRESHNESS_STATES.UNAVAILABLE,
      basisLabel: 'Unknown jurisdiction',
      note: 'Selected jurisdiction is not mapped in this catalog. Verify official norms directly.',
      sources: [],
      cautionSources: [],
    };
  }

  const sources = profile.sourceIds
    .map((id) => OFFICIAL_SOURCES.find((s) => s.id === id))
    .filter(Boolean)
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate, config) }));
  const cautionSources = sources.filter((src) => src.freshness.caution);

  if (cardCategory === 'UNKNOWN') {
    return {
      stateCode,
      stateName: profile.stateName,
      cardCategory,
      confirmed: false,
      expectedKg: null,
      maxPricePerKgInr: null,
      status: FRESHNESS_STATES.INCOMPLETE,
      basisLabel: 'Card category not specified',
      note: 'Cannot compute expected entitlement without knowing whether the card is AAY, PHH, or a state-specific tier.',
      sources,
      cautionSources,
    };
  }

  const rule = profile.entitlements[cardCategory];
  if (!rule || rule.status === FRESHNESS_STATES.UNAVAILABLE) {
    return {
      stateCode,
      stateName: profile.stateName,
      cardCategory,
      confirmed: false,
      expectedKg: null,
      maxPricePerKgInr: null,
      status: FRESHNESS_STATES.UNAVAILABLE,
      basisLabel: 'Unavailable from verified snapshot',
      note: rule?.grainSplitNote || 'Entitlement rule is unavailable in the local catalog snapshot.',
      sources,
      cautionSources,
    };
  }

  const units = Number.isFinite(Number(householdUnits)) && Number(householdUnits) > 0
    ? Math.floor(Number(householdUnits))
    : 1;

  let expectedKg = null;
  let basisLabel = 'State rule';
  if (cardCategory === 'AAY' && typeof rule.totalKgPerHousehold === 'number') {
    expectedKg = rule.totalKgPerHousehold;
    basisLabel = 'Per household / month';
  } else if (cardCategory === 'PHH' && typeof rule.perPersonKg === 'number') {
    expectedKg = rule.perPersonKg * units;
    basisLabel = `${rule.perPersonKg} kg × ${units} unit${units === 1 ? '' : 's'} / month`;
  }

  const confirmed =
    expectedKg !== null &&
    (rule.status === FRESHNESS_STATES.VERIFIED || rule.status === FRESHNESS_STATES.AGING);

  return {
    stateCode,
    stateName: profile.stateName,
    cardCategory,
    confirmed: rule.status === FRESHNESS_STATES.VERIFIED && expectedKg !== null,
    provisional: confirmed && rule.status === FRESHNESS_STATES.AGING,
    expectedKg,
    maxPricePerKgInr: rule.maxPricePerKgInr,
    status: rule.status,
    basisLabel,
    note: rule.grainSplitNote,
    sources,
    cautionSources,
  };
}

export function analyzeStockDisclosure(rawSnapshot = {}, options = {}) {
  const config = resolveConfig(options.config);
  const referenceDate = options.referenceDate || DEFAULT_REFERENCE_DATE;
  const validation = validateStockSnapshotInput(rawSnapshot);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      status: 'invalid_input',
      indeterminate: true,
      computedClosingKg: null,
      closingVarianceKg: null,
      eposVarianceKg: null,
      boardAgeDays: null,
      findings: [],
    };
  }

  const s = validation.normalized;
  const findings = [];
  const missingFields = [];

  if (s.openingKg === null) missingFields.push('openingKg');
  if (s.receivedKg === null) missingFields.push('receivedKg');
  if (s.distributedKg === null) missingFields.push('distributedKg');
  if (s.closingKg === null) missingFields.push('closingKg');
  if (!s.disclosureDate) missingFields.push('disclosureDate');

  let boardAgeDays = null;
  if (s.disclosureDate) {
    const refMs = toUtcMidnightMs(referenceDate);
    const discMs = toUtcMidnightMs(s.disclosureDate);
    if (refMs !== null && discMs !== null) {
      boardAgeDays = Math.max(0, Math.floor((refMs - discMs) / MS_PER_DAY));
      if (boardAgeDays > config.stockBoardStaleDays) {
        findings.push({
          type: 'stale_or_missing_board',
          severity: ANOMALY_SEVERITIES.MEDIUM,
          confidence: 'rule_verified',
          title: 'Stock disclosure date is stale',
          detail: `Displayed stock date (${s.disclosureDate}) is ${boardAgeDays} days old (threshold: ${config.stockBoardStaleDays} days).`,
        });
      }
    }
  } else {
    findings.push({
      type: 'stale_or_missing_board',
      severity: ANOMALY_SEVERITIES.INDETERMINATE,
      confidence: 'insufficient_data',
      title: 'Disclosure date missing',
      detail: 'No stock board date was provided. Do not assume the figures reflect the current distribution cycle.',
    });
  }

  let computedClosingKg = null;
  let closingVarianceKg = null;
  let eposVarianceKg = null;

  if (s.openingKg !== null && s.receivedKg !== null && s.distributedKg !== null) {
    computedClosingKg = Math.round((s.openingKg + s.receivedKg - s.distributedKg) * 100) / 100;
    if (computedClosingKg < 0) {
      findings.push({
        type: 'stock_closing_mismatch',
        severity: ANOMALY_SEVERITIES.HIGH,
        confidence: 'arithmetic_check',
        title: 'Negative computed balance',
        detail: `Opening (${s.openingKg} kg) + received (${s.receivedKg} kg) - distributed (${s.distributedKg} kg) yields ${computedClosingKg} kg, indicating missing allocation or recording error.`,
      });
    }
    if (s.closingKg !== null) {
      closingVarianceKg = Math.round((s.closingKg - computedClosingKg) * 100) / 100;
      if (Math.abs(closingVarianceKg) > config.balanceToleranceKg) {
        findings.push({
          type: 'stock_closing_mismatch',
          severity: Math.abs(closingVarianceKg) >= 50 ? ANOMALY_SEVERITIES.CRITICAL : ANOMALY_SEVERITIES.HIGH,
          confidence: 'arithmetic_check',
          title: 'Closing balance variance exceeds tolerance',
          detail: `Displayed closing (${s.closingKg} kg) differs from computed closing (${computedClosingKg} kg) by ${closingVarianceKg > 0 ? '+' : ''}${closingVarianceKg} kg (tolerance: ±${config.balanceToleranceKg} kg).`,
        });
      }
    }
  }

  if (s.closingKg !== null && s.eposClosingKg !== null) {
    eposVarianceKg = Math.round((s.closingKg - s.eposClosingKg) * 100) / 100;
    if (Math.abs(eposVarianceKg) > config.balanceToleranceKg) {
      findings.push({
        type: 'stock_closing_mismatch',
        severity: Math.abs(eposVarianceKg) >= 50 ? ANOMALY_SEVERITIES.HIGH : ANOMALY_SEVERITIES.MEDIUM,
        confidence: 'arithmetic_check',
        title: 'Board vs e-PoS closing balance mismatch',
        detail: `Public board closing (${s.closingKg} kg) differs from e-PoS balance (${s.eposClosingKg} kg) by ${eposVarianceKg > 0 ? '+' : ''}${eposVarianceKg} kg.`,
      });
    }
  }

  const indeterminate = computedClosingKg === null || s.closingKg === null;
  let status = 'balanced';
  if (findings.some((f) => f.type === 'stock_closing_mismatch')) status = 'mismatch_detected';
  else if (indeterminate) status = 'incomplete_data';
  else if (findings.some((f) => f.type === 'stale_or_missing_board')) status = 'stale_disclosure';

  return {
    valid: true,
    errors: [],
    status,
    indeterminate,
    missingFields,
    computedClosingKg,
    closingVarianceKg,
    eposVarianceKg,
    boardAgeDays,
    findings,
  };
}

export function evaluateCommunityReports(
  reports = [],
  { referenceDate = DEFAULT_REFERENCE_DATE, decayHours = DEFAULT_CONFIG.communityDecayHours, shopCodeFilter = '', consensusMinCount = DEFAULT_CONFIG.communityConsensusMinCount } = {},
) {
  const refMs = Date.parse(`${referenceDate}T23:59:59Z`);
  const normalizedFilter = shopCodeFilter ? sanitizeMaskedShopCode(shopCodeFilter) : '';
  const windowMs = decayHours * MS_PER_HOUR;

  const classified = (Array.isArray(reports) ? reports : [])
    .filter((r) => !normalizedFilter || r.maskedShopCode === normalizedFilter)
    .map((r) => {
      const ts = Date.parse(r.reportedAt);
      const ageHours = Number.isNaN(ts) ? null : Math.max(0, Math.round(((refMs - ts) / MS_PER_HOUR) * 10) / 10);
      const isFresh = ageHours !== null && (refMs - ts) <= windowMs && ts <= refMs + MS_PER_HOUR;
      return {
        ...r,
        provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
        officiallyConfirmed: false,
        altersOfficialRecord: false,
        ageHours,
        decayStatus: isFresh ? 'active_unverified' : 'archived_stale',
      };
    })
    .sort((a, b) => String(b.reportedAt).localeCompare(String(a.reportedAt)));

  const active = classified.filter((r) => r.decayStatus === 'active_unverified');
  const archived = classified.filter((r) => r.decayStatus === 'archived_stale');

  const countsByShop = {};
  for (const r of active) {
    countsByShop[r.maskedShopCode] = (countsByShop[r.maskedShopCode] || 0) + 1;
  }

  const consensusShops = Object.entries(countsByShop)
    .filter(([, count]) => count >= consensusMinCount)
    .map(([maskedShopCode, activeCount]) => ({
      maskedShopCode,
      activeCount,
      signalLabel: 'Cross-check recommended (unverified community consensus)',
      officialConfirmation: false,
      altersOfficialRecord: false,
    }));

  return {
    active,
    archived,
    countsByShop,
    consensusShops,
    officialConfirmation: false,
    altersOfficialRecord: false,
  };
}

export function detectEntitlementAnomalies({
  stateCode = 'UP',
  cardCategory = 'PHH',
  householdUnits = 1,
  receivedByCitizenKg = '',
  chargedInr = '',
  slipIssued = 'yes',
  biometricRefusedNoFallback = false,
  stockBoardPresent = true,
  stockSnapshot = null,
  communityReports = [],
  maskedShopCode = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
  configOverrides = {},
} = {}) {
  const config = resolveConfig(configOverrides);
  const entitlement = resolveEntitlementRule({
    stateCode,
    cardCategory,
    householdUnits,
    referenceDate,
    config,
  });
  const stockAnalysis = stockSnapshot
    ? analyzeStockDisclosure(stockSnapshot, { config, referenceDate })
    : null;
  const community = evaluateCommunityReports(communityReports, {
    referenceDate,
    decayHours: config.communityDecayHours,
    shopCodeFilter: maskedShopCode,
    consensusMinCount: config.communityConsensusMinCount,
  });

  const findings = [];

  if (entitlement.status === FRESHNESS_STATES.CONFLICTING || entitlement.status === FRESHNESS_STATES.UNAVAILABLE || entitlement.status === FRESHNESS_STATES.INCOMPLETE || entitlement.status === FRESHNESS_STATES.STALE) {
    findings.push({
      type: 'rule_conflict_review',
      severity: ANOMALY_SEVERITIES.INDETERMINATE,
      confidence: 'rule_uncertain',
      officiallyConfirmed: false,
      title: `Official rule status: ${entitlement.status}`,
      detail: entitlement.note,
    });
  }

  const receivedNum = receivedByCitizenKg === '' || receivedByCitizenKg === null || receivedByCitizenKg === undefined
    ? null
    : Number(receivedByCitizenKg);

  if (receivedNum !== null && Number.isFinite(receivedNum) && receivedNum >= 0 && entitlement.expectedKg !== null) {
    const shortfall = Math.round((entitlement.expectedKg - receivedNum) * 100) / 100;
    if (shortfall > 0.25) {
      findings.push({
        type: 'under_allocation',
        severity: entitlement.confirmed ? ANOMALY_SEVERITIES.HIGH : ANOMALY_SEVERITIES.MEDIUM,
        confidence: entitlement.confirmed ? 'rule_verified' : 'provisional_rule_uncertain',
        officiallyConfirmed: false,
        title: entitlement.confirmed
          ? `Observed shortfall of ${shortfall} kg against verified norm`
          : `Possible shortfall of ${shortfall} kg (rule provisional/uncertain — verify first)`,
        detail: `Observed ${receivedNum} kg vs ${entitlement.expectedKg} kg (${entitlement.basisLabel}).`,
      });
    }
  }

  const chargedNum = chargedInr === '' || chargedInr === null || chargedInr === undefined
    ? null
    : Number(chargedInr);

  if (chargedNum !== null && Number.isFinite(chargedNum) && chargedNum > 0 && entitlement.maxPricePerKgInr === 0) {
    findings.push({
      type: 'overcharging',
      severity: entitlement.confirmed ? ANOMALY_SEVERITIES.HIGH : ANOMALY_SEVERITIES.MEDIUM,
      confidence: entitlement.confirmed ? 'rule_verified' : 'provisional_rule_uncertain',
      officiallyConfirmed: false,
      title: `Payment of Rs. ${chargedNum} reported for zero-tariff category`,
      detail: 'Confirm whether charge relates to optional non-NFSA items before alleging overcharging.',
    });
  }

  if (slipIssued === 'no') {
    findings.push({
      type: 'missing_pos_slip',
      severity: ANOMALY_SEVERITIES.MEDIUM,
      confidence: 'citizen_observation',
      officiallyConfirmed: false,
      title: 'Printed e-PoS receipt slip not issued',
      detail: 'Record the date, time, and masked FPS code. Request a printed slip or transaction summary.',
    });
  }

  if (biometricRefusedNoFallback) {
    findings.push({
      type: 'biometric_denial_no_exception',
      severity: ANOMALY_SEVERITIES.HIGH,
      confidence: 'citizen_observation',
      officiallyConfirmed: false,
      title: 'Biometric failure without exception fallback',
      detail: 'Document the error state and escalate to the Supply Inspector / DSO helpline 1967.',
    });
  }

  if (!stockBoardPresent) {
    findings.push({
      type: 'stale_or_missing_board',
      severity: ANOMALY_SEVERITIES.MEDIUM,
      confidence: 'citizen_observation',
      officiallyConfirmed: false,
      title: 'Mandatory stock / entitlement board absent or unreadable',
      detail: 'Capture non-personal factual note of the missing display without filming bystanders.',
    });
  }

  if (stockAnalysis?.valid) {
    for (const f of stockAnalysis.findings) {
      findings.push({ ...f, officiallyConfirmed: false });
    }
  }

  // Strictly quarantined community signal: NEVER elevates to confirmed violation or alters stock math
  const shopCode = sanitizeMaskedShopCode(maskedShopCode);
  const shopRefusalSignals = community.active.filter(
    (r) => r.observationType === 'stock_out_claimed' && (!shopCode || r.maskedShopCode === shopCode),
  );
  const displayedSurplus = stockSnapshot && stockAnalysis?.valid && Number(stockSnapshot.closingKg) > 500;
  if (shopRefusalSignals.length > 0 && displayedSurplus) {
    findings.push({
      type: 'surplus_ledger_refusal',
      severity: ANOMALY_SEVERITIES.HIGH,
      confidence: 'community_signal_only',
      officiallyConfirmed: false,
      title: 'Cross-check recommended: unverified stock-out reports alongside surplus displayed stock',
      detail: `${shopRefusalSignals.length} fresh unverified community report(s) mention stock-out refusal while entered closing balance is ${stockSnapshot.closingKg} kg. Official stock figures remain unchanged.`,
    });
  } else if (community.consensusShops.length > 0 && shopCode) {
    const matched = community.consensusShops.find((c) => c.maskedShopCode === shopCode);
    if (matched) {
      findings.push({
        type: 'surplus_ledger_refusal',
        severity: ANOMALY_SEVERITIES.MEDIUM,
        confidence: 'community_signal_only',
        officiallyConfirmed: false,
        title: `Unverified community consensus (${matched.activeCount} fresh reports)`,
        detail: 'Independent inspector verification is recommended. Community reports are unverified and never auto-confirm a violation.',
      });
    }
  }

  return {
    entitlement,
    stockAnalysis,
    community,
    findings,
    hasConfirmedOfficialViolation: false,
    note: 'Findings are citizen-side review signals only. Official confirmation requires the competent Food & Civil Supplies authority.',
  };
}

export function canTransitionReviewState(fromState, toState) {
  if (fromState === toState) return true;
  const allowed = ALLOWED_REVIEW_TRANSITIONS[fromState] || [];
  return allowed.includes(toState);
}

export function buildAuthorityEscalationPlan({
  stateCode = 'UP',
  anomalyType = 'stock_closing_mismatch',
  referenceDate = DEFAULT_REFERENCE_DATE,
  config = DEFAULT_CONFIG,
} = {}) {
  const profile = getJurisdictionProfile(stateCode);
  const anomalyMeta = ANOMALY_TYPES.find((a) => a.id === anomalyType) || ANOMALY_TYPES[0];

  if (!profile) {
    return {
      stateCode,
      found: false,
      recommendedTier: anomalyMeta.defaultTier,
      authorityChain: [],
      helpline: CATALOG_METADATA.nationalHelpline,
      cautionSources: [],
      slaNote: 'Jurisdiction unmapped. Contact national PDS helpline 1967.',
    };
  }

  const order = ['fps_level', 'circle_block', 'sub_division', 'district', 'state_commission'];
  const tierLabels = {
    fps_level: 'Tier 1 — Shop Level',
    circle_block: 'Tier 2 — Block / Circle Officer',
    sub_division: 'Tier 3 — Sub-Division / Taluk',
    district: 'Tier 4 — District Nodal Authority',
    state_commission: 'Tier 5 — State Food Commission / Vigilance',
  };

  const authorityChain = order.map((tier) => ({
    tier,
    tierLabel: tierLabels[tier],
    authorityName: profile.authorities[tier],
    recommendedStart: tier === anomalyMeta.defaultTier,
  }));

  const cautionSources = profile.sourceIds
    .map((id) => OFFICIAL_SOURCES.find((s) => s.id === id))
    .filter(Boolean)
    .map((src) => ({ ...src, freshness: evaluateSourceFreshness(src, referenceDate, config) }))
    .filter((src) => src.freshness.caution);

  return {
    stateCode: profile.stateCode,
    stateName: profile.stateName,
    department: profile.department,
    found: true,
    helpline: profile.helpline,
    portalUrl: profile.portalUrl,
    ruleConfidence: profile.ruleConfidence,
    distributionWindowNote: profile.distributionWindowNote,
    recommendedTier: anomalyMeta.defaultTier,
    authorityChain,
    cautionSources,
    slaNote: profile.slaNote,
    legalBasis: CATALOG_METADATA.legalBasis,
  };
}

export function createSanitizedReviewRecord(raw = {}) {
  const redactions = [];
  const summaryRed = redactSensitiveText(sanitizePlainLine(raw.summary, 160));
  const notesRed = redactSensitiveText(sanitizePlainLine(raw.evidenceNotes, 600));
  const districtRed = redactSensitiveText(sanitizePlainLine(raw.districtLabel, 80));
  redactions.push(...summaryRed.redactions, ...notesRed.redactions, ...districtRed.redactions);

  const anomalyMeta = ANOMALY_TYPES.find((a) => a.id === raw.anomalyType) || ANOMALY_TYPES[0];
  const profile = getJurisdictionProfile(raw.stateCode);

  const record = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    maskedRef: sanitizePlainLine(raw.maskedRef, 40).toUpperCase(),
    maskedShopCode: sanitizeMaskedShopCode(raw.maskedShopCode),
    stateCode: sanitizePlainLine(raw.stateCode, 10).toUpperCase(),
    districtLabel: districtRed.sanitized || 'Unspecified district',
    commodityId: sanitizePlainLine(raw.commodityId, 40) || 'rice',
    cardCategory: sanitizePlainLine(raw.cardCategory, 24) || 'PHH',
    anomalyType: anomalyMeta.id,
    severity: Object.values(ANOMALY_SEVERITIES).includes(raw.severity)
      ? raw.severity
      : ANOMALY_SEVERITIES.MEDIUM,
    reviewState: Object.values(REVIEW_STATES).includes(raw.reviewState)
      ? raw.reviewState
      : REVIEW_STATES.INTAKE,
    observedDate: sanitizePlainLine(raw.observedDate, 10),
    summary: summaryRed.sanitized,
    evidenceNotes: notesRed.sanitized,
    assignedTier: raw.assignedTier || anomalyMeta.defaultTier,
    sourceIds: profile ? profile.sourceIds : ['src-nfsa-act'],
    provenance: PROVENANCE_TYPES.USER_ENTERED_REVIEW,
    isIllustrativeSample: false,
    officiallyConfirmed: false,
  };

  const validation = validateReviewRecordSchema(record);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, record: null, redactions: [] };
  }

  return {
    ok: true,
    errors: [],
    record,
    redactions: [...new Set(redactions)],
  };
}

export function createSanitizedCommunityReport(raw = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const noteRed = redactSensitiveText(sanitizePlainLine(raw.note, 400));
  const report = {
    id: `comm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    maskedShopCode: sanitizeMaskedShopCode(raw.maskedShopCode),
    stateCode: sanitizePlainLine(raw.stateCode, 10).toUpperCase(),
    observationType: sanitizePlainLine(raw.observationType, 48),
    reportedAt: raw.reportedAt || `${referenceDate}T12:00:00Z`,
    note: noteRed.sanitized,
    provenance: PROVENANCE_TYPES.COMMUNITY_UNVERIFIED,
    isIllustrativeSample: false,
    officiallyConfirmed: false,
    altersOfficialRecord: false,
  };

  const validation = validateCommunityReportSchema(report);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, report: null, redactions: [] };
  }

  return {
    ok: true,
    errors: [],
    report,
    redactions: noteRed.redactions,
  };
}

export function buildSourceCorrectionDraft({ sourceId, stateCode, issueSummary, officialUrl } = {}) {
  const source = OFFICIAL_SOURCES.find((s) => s.id === sourceId);
  const cleanedSummary = redactSensitiveText(sanitizePlainLine(issueSummary, 350));
  if (!cleanedSummary.sanitized || cleanedSummary.sanitized.length < 10) {
    return { ok: false, error: 'Describe the circular change or broken link in at least 10 characters.', text: '' };
  }
  const lines = [
    'Civic Help Setu — Source Correction / Freshness Review Draft (Local Only)',
    `Source ID: ${source?.id || sourceId || 'unspecified'}`,
    `Source Title: ${source?.title || 'Unspecified source'}`,
    `Jurisdiction: ${stateCode || source?.stateCode || 'unspecified'}`,
    `Reference URL: ${officialUrl || source?.url || 'provide official https:// URL'}`,
    `Issue Summary: ${cleanedSummary.sanitized}`,
    'Verification Status: Pending human maintainer review against official government notification.',
    'Note: This draft is not transmitted automatically and contains no personal beneficiary records.',
  ];
  return {
    ok: true,
    error: '',
    text: lines.join('\n'),
    redactions: cleanedSummary.redactions,
  };
}

export function filterReviewRecords(records = [], { stateCode = 'all', reviewState = 'all', severity = 'all', query = '' } = {}) {
  const needle = sanitizePlainLine(query, 100).toLowerCase();
  return (Array.isArray(records) ? records : []).filter((r) => {
    if (stateCode !== 'all' && r.stateCode !== stateCode) return false;
    if (reviewState !== 'all' && r.reviewState !== reviewState) return false;
    if (severity !== 'all' && r.severity !== severity) return false;
    if (needle) {
      const hay = `${r.maskedRef} ${r.maskedShopCode} ${r.summary} ${r.evidenceNotes} ${r.anomalyType} ${r.districtLabel}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
}

export function summarizeReviewRegister(records = [], communityReports = [], options = {}) {
  const list = Array.isArray(records) ? records : [];
  const community = evaluateCommunityReports(communityReports, options);
  return {
    totalReviews: list.length,
    illustrativeSamples: list.filter((r) => r.isIllustrativeSample).length,
    readyOrEscalated: list.filter(
      (r) => r.reviewState === REVIEW_STATES.FLAGGED_FOR_AUTHORITY || r.reviewState === REVIEW_STATES.ESCALATED,
    ).length,
    needsCrossCheck: list.filter(
      (r) => r.reviewState === REVIEW_STATES.CROSS_CHECK_NEEDED || r.reviewState === REVIEW_STATES.INSUFFICIENT_DATA,
    ).length,
    activeCommunityReports: community.active.length,
    archivedCommunityReports: community.archived.length,
    consensusSignals: community.consensusShops.length,
  };
}

export function exportReviewsAsJson(records = [], communityReports = []) {
  return JSON.stringify(
    {
      exportedBy: 'Civic Help Setu — PDS Stock Disclosure & Entitlement Anomaly Review (Local Only)',
      ruleVersion: CATALOG_METADATA.ruleVersion,
      officiallyConfirmed: false,
      officialReviews: records,
      unverifiedCommunityReports: communityReports,
    },
    null,
    2,
  );
}

export function exportReviewsAsCsv(records = []) {
  const header = [
    'masked_ref',
    'masked_shop_code',
    'state_code',
    'commodity',
    'card_category',
    'anomaly_type',
    'severity',
    'review_state',
    'observed_date',
    'provenance',
    'officially_confirmed',
    'summary',
  ].join(',');

  const rows = (Array.isArray(records) ? records : []).map((r) =>
    [
      r.maskedRef,
      r.maskedShopCode,
      r.stateCode,
      r.commodityId,
      r.cardCategory,
      r.anomalyType,
      r.severity,
      r.reviewState,
      r.observedDate,
      r.provenance,
      'false',
      r.summary,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return [header, ...rows].join('\n');
}

export function exportReviewsAsText(records = []) {
  if (!Array.isArray(records) || records.length === 0) {
    return 'No local review records saved. All entries remain strictly local and unconfirmed.';
  }
  const lines = [
    'Civic Help Setu — PDS Stock Disclosure & Entitlement Anomaly Brief (Local Only)',
    `Rule version: ${CATALOG_METADATA.ruleVersion}`,
    'Notice: Records below are user-entered or illustrative and are NOT officially confirmed.',
    '',
  ];
  for (const r of records) {
    lines.push(
      `[${r.maskedRef}] ${r.maskedShopCode} (${r.stateCode}) | ${r.severity.toUpperCase()} | ${r.reviewState}`,
      `  Observed: ${r.observedDate} | Type: ${r.anomalyType} | Provenance: ${r.provenance}`,
      `  Summary: ${r.summary}`,
      '',
    );
  }
  return lines.join('\n').trim();
}
