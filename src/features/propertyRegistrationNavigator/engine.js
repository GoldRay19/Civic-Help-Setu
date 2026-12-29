/**
 * @file engine.js
 * @description Pure domain logic for source freshness checks, state/locality/deed
 * jurisdiction routing, indicative stamp duty reference estimation, identity &
 * witness checklists, common document defect search, privacy-safe prep entries,
 * and exports (#6454).
 */

import {
  APPOINTMENT_STEP_TEMPLATE,
  BUYER_PROFILE_META,
  DEED_TYPE_META,
  DOCUMENT_DEFECTS_CATALOG,
  IDENTITY_WITNESS_MATRIX,
  LOCALITY_TIER_META,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  redactRegistrationNote,
  safeHttpsUrl,
  sanitizePrepEntryForStorage,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  STALE_THRESHOLD_DAYS,
  isValidIsoDate,
  validateCorrectionDraft,
  validateEstimateInput,
  validatePrepEntry,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

function toUtcMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates source freshness and transparency status relative to `referenceDate`.
 * Never invents missing dates or silently treats conflicting/unavailable sources as verified.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'missing',
      label: 'Missing Source',
      symbol: '[MISS]',
      ageDays: null,
      needsCaution: true,
      summary: 'Source record is missing or invalid.',
    };
  }

  const safeUrl = safeHttpsUrl(source.sourceUrl);
  const declaredStatus = source.dataStatus || 'verified';

  if (declaredStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Unavailable Link',
      symbol: '[UNAVAIL]',
      ageDays: null,
      needsCaution: true,
      summary:
        'Official HTTPS link is currently unavailable or offline. Follow the listed Sub-Registrar counter / District Registrar fallback.',
    };
  }

  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const ageDays =
    source.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate)
      ? Math.floor((toUtcMs(effectiveRef) - toUtcMs(source.lastVerifiedDate)) / MS_PER_DAY)
      : null;

  if (declaredStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting / Dual Portals',
      symbol: '[CONFLICT]',
      ageDays,
      needsCaution: true,
      summary:
        'Multiple official portals or transition notices exist. Confirm the active SRO workflow before paying stamp duty or booking slots.',
    };
  }

  if (declaredStatus === 'expired' || declaredStatus === 'superseded') {
    return {
      status: declaredStatus,
      label: declaredStatus === 'expired' ? 'Expired' : 'Superseded',
      symbol: declaredStatus === 'expired' ? '[EXP]' : '[OLD-VER]',
      ageDays,
      needsCaution: true,
      summary:
        'This notification or circular has expired or been replaced. Confirm the latest official rate table before relying on it.',
    };
  }

  if (ageDays === null) {
    return {
      status: 'incomplete',
      label: 'Missing Verification Date',
      symbol: '[NO-DATE]',
      ageDays: null,
      needsCaution: true,
      summary: 'Verification date is missing or invalid; treat freshness as unconfirmed.',
    };
  }

  if (ageDays < 0) {
    return {
      status: 'incomplete',
      label: 'Date Ahead of Reference',
      symbol: '[CHECK]',
      ageDays,
      needsCaution: true,
      summary: `Source date (${source.lastVerifiedDate}) is after reference date (${effectiveRef}). Verify your reference date.`,
    };
  }

  if (declaredStatus === 'stale' || ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d)`,
      symbol: '[STALE]',
      ageDays,
      needsCaution: true,
      summary: `Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day review window). Confirm live rates and slot rules on the official portal.`,
    };
  }

  return {
    status: 'verified',
    label: `Verified (${ageDays}d ago)`,
    symbol: '[OK]',
    ageDays,
    needsCaution: false,
    summary: `Checked within the ${STALE_THRESHOLD_DAYS}-day window (last verified ${source.lastVerifiedDate}).`,
  };
}

export function getSourceById(sourceId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const found = OFFICIAL_SOURCES.find((item) => item.id === sourceId);
  if (!found) return null;
  return {
    ...found,
    safeUrl: safeHttpsUrl(found.sourceUrl),
    freshness: evaluateSourceFreshness(found, referenceDate),
  };
}

export function getEnrichedSources(referenceDate = DEFAULT_REFERENCE_DATE, filters = {}) {
  const { tier = 'all', status = 'all', query = '', includeEdgeCases = true } = filters;
  const q = String(query || '').trim().toLowerCase();

  return OFFICIAL_SOURCES.filter((item) => {
    if (!includeEdgeCases && item.dataKind === 'illustrative_edge_case') return false;
    if (tier !== 'all' && item.tier !== tier) return false;
    return true;
  })
    .map((item) => ({
      ...item,
      safeUrl: safeHttpsUrl(item.sourceUrl),
      freshness: evaluateSourceFreshness(item, referenceDate),
    }))
    .filter((item) => {
      if (status === 'needs_caution') {
        if (!item.freshness.needsCaution) return false;
      } else if (status !== 'all' && item.freshness.status !== status) {
        return false;
      }
      if (!q) return true;
      const haystack = [item.title, item.authority, item.jurisdiction, item.summary, item.caveat]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
}

export function summarizeSourcesHealth(enrichedSources) {
  const counts = {
    total: enrichedSources.length,
    verified: 0,
    stale: 0,
    unavailable: 0,
    conflicting: 0,
    incomplete: 0,
    needsCaution: 0,
  };
  for (const src of enrichedSources) {
    const st = src.freshness?.status;
    if (st === 'verified') counts.verified += 1;
    else if (st === 'stale') counts.stale += 1;
    else if (st === 'unavailable') counts.unavailable += 1;
    else if (st === 'conflicting') counts.conflicting += 1;
    else counts.incomplete += 1;
    if (src.freshness?.needsCaution) counts.needsCaution += 1;
  }
  return counts;
}

/**
 * Resolves state, locality tier, and deed-specific registration authority,
 * official portals, e-stamping channel, mutation department, and prerequisites.
 */
export function resolveRegistrationJurisdiction({
  stateId = 'maharashtra',
  localityTier = 'municipal_corporation',
  deedType = 'sale_deed',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state =
    STATE_PROFILES.find((s) => s.id === stateId) ||
    STATE_PROFILES.find((s) => s.id === 'other_state_ut');
  const locality =
    LOCALITY_TIER_META.find((l) => l.id === localityTier) || LOCALITY_TIER_META[0];
  const deed = DEED_TYPE_META.find((d) => d.id === deedType) || DEED_TYPE_META[0];

  const primarySource = getSourceById(state.primarySourceId, referenceDate);
  const secondaryConflictSource = state.secondaryConflictSourceId
    ? getSourceById(state.secondaryConflictSourceId, referenceDate)
    : null;
  const registrationActSource = getSourceById('src-reg-act-1908', referenceDate);
  const shcilSource = getSourceById('src-shcil-estamp', referenceDate);

  const jurisdictionWarnings = [];
  if (state.id === 'other_state_ut') {
    jurisdictionWarnings.push(
      'State-specific schedule is not curated for this fallback selection. Verify exact rates, stamp payment channel, and SRO slot rules on NGDRS or your State IGR portal.'
    );
  }
  if (primarySource?.freshness?.needsCaution) {
    jurisdictionWarnings.push(
      `${primarySource.freshness.symbol} ${primarySource.freshness.summary}`
    );
  }
  if (secondaryConflictSource) {
    jurisdictionWarnings.push(
      `Dual/transition portal notice (${secondaryConflictSource.title}): ${secondaryConflictSource.caveat}`
    );
  }
  if (locality.id === 'rural_panchayat') {
    jurisdictionWarnings.push(
      'Rural / agricultural parcels frequently require ROR / 7-12 / Jamabandi / Patta verification and state tenancy or ceiling law checks before registration.'
    );
  }
  if (locality.id === 'cantonment_or_special_zone') {
    jurisdictionWarnings.push(
      'Authority-allotted / Cantonment / leasehold plots often require a prior Transfer Memorandum or Sale Permission NOC before the SRO accepts the deed.'
    );
  }

  return {
    state,
    locality,
    deed,
    primaryAuthority: `${state.departmentName} — Jurisdictional Sub-Registrar Office (Sec 28)`,
    mutationAuthority: state.mutationAuthority,
    eStampChannel: state.eStampChannel,
    valuationTerm: state.valuationTerm,
    calculatorUrl: safeHttpsUrl(state.calculatorUrl),
    appointmentUrl: safeHttpsUrl(state.appointmentUrl),
    ecSearchUrl: safeHttpsUrl(state.ecSearchUrl),
    primarySource,
    secondaryConflictSource,
    registrationActSource,
    shcilSource,
    appointmentSteps: APPOINTMENT_STEP_TEMPLATE,
    jurisdictionWarnings,
  };
}

/**
 * Computes an explicitly labeled indicative stamp duty & registration fee estimate.
 * Refuses to invent rates when a state or deed schedule is not curated.
 */
export function estimateStampDutyReference({
  stateId = 'maharashtra',
  localityTier = 'municipal_corporation',
  deedType = 'sale_deed',
  buyerProfile = 'standard_individual',
  declaredConsideration,
  guidelineValue = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const validation = validateEstimateInput({
    stateId,
    localityTier,
    deedType,
    buyerProfile,
    declaredConsideration,
    guidelineValue,
  });

  if (!validation.valid) {
    return {
      valid: false,
      status: 'validation_error',
      errors: validation.errors,
      isEstimate: true,
      isOfficialAssessment: false,
    };
  }

  const state =
    STATE_PROFILES.find((s) => s.id === stateId) ||
    STATE_PROFILES.find((s) => s.id === 'other_state_ut');
  const locality =
    LOCALITY_TIER_META.find((l) => l.id === localityTier) || LOCALITY_TIER_META[0];
  const deed = DEED_TYPE_META.find((d) => d.id === deedType) || DEED_TYPE_META[0];
  const buyer = BUYER_PROFILE_META.find((b) => b.id === buyerProfile) || BUYER_PROFILE_META[0];

  const declared = Number(declaredConsideration);
  const guideline =
    guidelineValue !== undefined && guidelineValue !== '' && guidelineValue !== null
      ? Number(guidelineValue)
      : 0;

  const valuationBase = Math.max(declared, guideline);
  const undervaluationRisk = guideline > 0 && declared < guideline;

  const schedule = state.schedules?.[deed.id] || null;
  const source = getSourceById(schedule?.sourceId || state.primarySourceId, referenceDate);

  if (!schedule || schedule.rateStatus !== 'indicative_available') {
    return {
      valid: true,
      status: 'unavailable_rate',
      errors: [],
      isEstimate: true,
      isOfficialAssessment: false,
      state,
      locality,
      deed,
      buyer,
      declaredConsiderationInr: declared,
      guidelineValueInr: guideline,
      valuationBaseInr: valuationBase,
      undervaluationRisk,
      officialCalculatorUrl: safeHttpsUrl(state.calculatorUrl),
      source,
      explanation:
        `No curated indicative rate table is stored for "${deed.label}" in "${state.name}". ` +
        'Civic Help Setu does not guess missing state tax schedules. Use the official state calculator link below to compute exact duty and exemptions.',
    };
  }

  const baseRatePct =
    schedule.ratesByLocality?.[locality.id] ?? schedule.ratesByLocality?.municipal_corporation;

  if (typeof baseRatePct !== 'number') {
    return {
      valid: true,
      status: 'unavailable_rate',
      errors: [],
      isEstimate: true,
      isOfficialAssessment: false,
      state,
      locality,
      deed,
      buyer,
      declaredConsiderationInr: declared,
      guidelineValueInr: guideline,
      valuationBaseInr: valuationBase,
      undervaluationRisk,
      officialCalculatorUrl: safeHttpsUrl(state.calculatorUrl),
      source,
      explanation: 'Rate not configured for this locality tier. Check official state calculator.',
    };
  }

  let appliedConcessionPct = 0;
  let concessionSummary = 'No gender-based reduction applied.';
  if (buyer.id === 'woman_sole_buyer' && schedule.womenSoleRebatePct > 0) {
    appliedConcessionPct = schedule.womenSoleRebatePct;
    concessionSummary = schedule.womenRebateCondition;
  } else if (buyer.id === 'joint_with_woman' && schedule.jointWithWomanRebatePct > 0) {
    appliedConcessionPct = schedule.jointWithWomanRebatePct;
    concessionSummary = `Joint ownership partial concession (${appliedConcessionPct}%): ${schedule.womenRebateCondition}`;
  } else if (buyer.id === 'woman_sole_buyer' || buyer.id === 'joint_with_woman') {
    concessionSummary = schedule.womenRebateCondition || 'Verify any women-buyer rules on official portal.';
  } else if (buyer.id === 'senior_citizen') {
    concessionSummary =
      'Senior citizen relief is not auto-applied because eligibility varies sharply by state scheme; confirm directly on the official portal.';
  } else if (buyer.id === 'entity_or_nri') {
    concessionSummary =
      'Corporate/trust/NRI executions generally attract standard duty and require entity/FEMA compliance verification.';
  }

  const effectiveRatePct = Math.max(0, Number((baseRatePct - appliedConcessionPct).toFixed(2)));
  const rawStampBeforeCap = Math.round(valuationBase * (baseRatePct / 100));
  let rebateAmountInr = Math.round(valuationBase * (appliedConcessionPct / 100));
  let rebateCapApplied = false;
  if (schedule.womenRebateMaxInr && rebateAmountInr > schedule.womenRebateMaxInr) {
    rebateAmountInr = schedule.womenRebateMaxInr;
    rebateCapApplied = true;
  }
  const estimatedStampDutyInr = Math.max(0, rawStampBeforeCap - rebateAmountInr);

  let estimatedRegFeeInr = Math.round(valuationBase * ((schedule.regFeePct || 0) / 100));
  let regFeeCapped = false;
  if (schedule.regFeeType === 'percent_women_waived' && buyer.id === 'woman_sole_buyer') {
    estimatedRegFeeInr = 0;
  } else if (schedule.regFeeCapInr && estimatedRegFeeInr > schedule.regFeeCapInr) {
    estimatedRegFeeInr = schedule.regFeeCapInr;
    regFeeCapped = true;
  }

  const estimatedTotalOutlayInr = estimatedStampDutyInr + estimatedRegFeeInr;
  const tds194IaAppliesNote =
    valuationBase >= 5_000_000 && deed.id === 'sale_deed'
      ? 'Note: Consideration/benchmark >= ₹50,00,000 may attract 1% buyer TDS (Form 26QB, Income Tax Sec 194-IA) on non-agricultural property — verify with official Income Tax guidance.'
      : '';

  return {
    valid: true,
    status: 'estimated',
    errors: [],
    isEstimate: true,
    isOfficialAssessment: false,
    disclaimer:
      'ILLUSTRATIVE ESTIMATE ONLY — NOT AN OFFICIAL ASSESSMENT. Sub-Registrar assessment depends on exact Ready Reckoner / Circle Rate parameters, local cess, and deed clauses.',
    state,
    locality,
    deed,
    buyer,
    declaredConsiderationInr: declared,
    guidelineValueInr: guideline,
    valuationBaseInr: valuationBase,
    undervaluationRisk,
    baseRatePct,
    appliedConcessionPct,
    effectiveRatePct,
    rebateAmountInr,
    rebateCapApplied,
    concessionSummary,
    estimatedStampDutyInr,
    estimatedRegFeeInr,
    regFeeCapped,
    regFeeNote: schedule.regFeeNote,
    surchargeNote: schedule.surchargeNote,
    estimatedTotalOutlayInr,
    effectiveFrom: schedule.effectiveFrom,
    tds194IaAppliesNote,
    officialCalculatorUrl: safeHttpsUrl(state.calculatorUrl),
    source,
  };
}

/**
 * Generates tailored identity, witness, POA, and high-value PAN/TDS reminders.
 */
export function buildIdentityWitnessChecklist({
  stateId = 'maharashtra',
  deedType = 'sale_deed',
  buyerProfile = 'standard_individual',
  usesPoa = false,
  declaredConsideration = 0,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state =
    STATE_PROFILES.find((s) => s.id === stateId) ||
    STATE_PROFILES.find((s) => s.id === 'other_state_ut');
  const deed = DEED_TYPE_META.find((d) => d.id === deedType) || DEED_TYPE_META[0];
  const amount = Number(declaredConsideration) || 0;

  const cards = IDENTITY_WITNESS_MATRIX.filter((card) => {
    if (card.id === 'id-poa-representative') {
      return Boolean(usesPoa || buyerProfile === 'entity_or_nri' || deed.id === 'power_of_attorney');
    }
    return true;
  }).map((card) => ({
    ...card,
    source: getSourceById(card.sourceId, referenceDate),
  }));

  const complianceAlerts = [
    `Presentation deadline: Under Sec 23 of the Registration Act, 1908, present the signed deed within 4 months of execution (condonation up to +4 months with fine under Sec 25).`,
    `Territorial SRO check: Under Sec 28, present at the SRO having jurisdiction over the property location in ${state.name}.`,
  ];

  if (amount >= 5_000_000) {
    complianceAlerts.push(
      'High-value property check (>= ₹50 lakh): Verify mandatory PAN quoting (Rule 114B) and 1% buyer TDS (Form 26QB, Sec 194-IA) for non-agricultural property.'
    );
  } else if (amount >= 1_000_000) {
    complianceAlerts.push(
      'PAN quoting check: Confirm PAN details (or eligible Form 60 declaration) of buyer and seller per Income Tax Rule 114B before SRO data entry.'
    );
  }

  if (usesPoa) {
    complianceAlerts.push(
      'POA presentation rule (Sec 32–33): Unregistered or unauthenticated Powers of Attorney are rejected at SRO counters. Carry original authenticated POA + principal alive declaration.'
    );
  }

  return {
    state,
    deed,
    cards,
    complianceAlerts,
  };
}

/**
 * Filters common SRO document defect & objection cures.
 */
export function searchDocumentDefects({
  category = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return DOCUMENT_DEFECTS_CATALOG.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const text = [
      item.title,
      item.severity,
      item.statutoryBasis,
      item.plainExplanation,
      ...(item.preAppointmentCure || []),
    ]
      .join(' ')
      .toLowerCase();
    return text.includes(q);
  }).map((item) => ({
    ...item,
    source: getSourceById(item.sourceId, referenceDate),
  }));
}

/**
 * Creates a privacy-scrubbed local preparation note (never sent to any server).
 */
export function createPrepEntry(rawInput, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validatePrepEntry(rawInput);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, entry: null, redactedFields: [] };
  }

  const combinedText = `${rawInput.shortLabel || ''} ${rawInput.sroJurisdictionHint || ''} ${rawInput.notes || ''}`;
  const redactedFields = detectSensitivePatterns(combinedText);
  const nowDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  const entry = sanitizePrepEntryForStorage({
    id:
      globalThis.crypto?.randomUUID?.() ||
      `prep-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    shortLabel: rawInput.shortLabel,
    sroJurisdictionHint: rawInput.sroJurisdictionHint,
    stateId: rawInput.stateId,
    localityTier: rawInput.localityTier || 'municipal_corporation',
    deedType: rawInput.deedType || 'sale_deed',
    stage: rawInput.stage || 'pre_draft_review',
    executionDate: rawInput.executionDate || '',
    targetSlotDate: rawInput.targetSlotDate || '',
    notes: rawInput.notes || '',
    noPersonalDataConfirmed: Boolean(rawInput.noPersonalDataConfirmed),
    updatedAt: nowDate,
  });

  return { valid: true, errors: [], entry, redactedFields };
}

export function exportPrepPackageAsCsv(entries) {
  const headers = [
    'Label',
    'State',
    'Locality Tier',
    'Deed Type',
    'Stage',
    'SRO Hint',
    'Execution Date',
    'Target Slot Date',
    'Notes (Redacted)',
    'Record Kind',
    'Updated At',
  ];
  const rows = (entries || []).map((e) =>
    [
      e.shortLabel,
      e.stateId,
      e.localityTier,
      e.deedType,
      e.stage,
      e.sroJurisdictionHint,
      e.executionDate,
      e.targetSlotDate,
      e.notes,
      'local_prep_draft_unverified_not_official_booking',
      e.updatedAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function exportPrepPackageAsJson(entries, jurisdiction, referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      schemaVersion: NAVIGATOR_META.ruleVersion,
      exportedAtReferenceDate: referenceDate,
      disclaimer:
        'LOCAL PREPARATION EXPORT ONLY — NOT AN OFFICIAL REGISTRATION APPLICATION, STAMP ASSESSMENT, OR SRO SLOT CONFIRMATION.',
      selectedJurisdiction: jurisdiction
        ? {
            state: jurisdiction.state.name,
            authority: jurisdiction.primaryAuthority,
            portalUrl: jurisdiction.calculatorUrl,
            lastVerifiedDate: jurisdiction.state.lastVerifiedDate,
          }
        : null,
      entries: (entries || []).map((entry) => ({
        ...sanitizePrepEntryForStorage(entry),
        dataKind: 'local_prep_draft_unverified',
      })),
    },
    null,
    2
  );
}

/**
 * Validates and builds a local-only sanitized source correction / stale-data report.
 */
export function buildSourceCorrectionDraft(draft) {
  const validation = validateCorrectionDraft(draft);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, draftText: '' };
  }

  const safeUrl = safeHttpsUrl(draft.officialUrl || '');
  const cleanNote = redactRegistrationNote(draft.note, { max: 800 });
  const source = draft.sourceId ? getSourceById(draft.sourceId) : null;

  const lines = [
    'SOURCE CORRECTION DRAFT (LOCAL ONLY — NOT AUTOMATICALLY SENT)',
    `Issue Type: ${draft.issueType}`,
    `Target Record: ${source ? `${source.title} (${source.id})` : 'General / Unlisted State Rule'}`,
    `Suggested Official HTTPS URL: ${safeUrl || 'Not provided / Verify official IGR portal'}`,
    `Redacted Details: ${cleanNote}`,
    'Privacy Note: Personal names, Aadhaar, PAN, phone, and deed/challan IDs are scrubbed before display.',
  ];

  return {
    valid: true,
    errors: [],
    draftText: lines.join('\n'),
    redactedFields: detectSensitivePatterns(draft.note || ''),
  };
}
