/**
 * @file engine.js
 * @description Pure decision logic for jurisdiction routing, fee estimation,
 * limitation checks, source-freshness scoring, document readiness, case-stage
 * explanations, conflict detection, and privacy-safe exports (#6900).
 */

import {
  AUTHORITY_HIERARCHY,
  CHECKLIST_ITEMS,
  CRORE_PAISE,
  FEE_TABLE_BANDS,
  FEE_TABLE_EFFECTIVE_FROM,
  GUIDE_META,
  NEAR_LIMIT_SHARE,
  OFFICIAL_SOURCES,
  PECUNIARY_LIMIT_VERSIONS,
  PROCESS_STAGES,
  STATE_PROFILES,
} from './catalog.js';
import {
  escapeCsvCell,
  redactConsumerNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  isValidIsoDate,
  parseConsiderationInput,
} from './schema.js';

export const FORUM_LABELS = {
  district: 'District Consumer Disputes Redressal Commission (DCDRC)',
  state: 'State Consumer Disputes Redressal Commission (SCDRC)',
  national: 'National Consumer Disputes Redressal Commission (NCDRC)',
};

export const TERRITORIAL_STATUS_LABELS = {
  matched: 'Territorial link matched',
  permission_flag: 'Commission permission may be required',
  incomplete: 'Territorial link needed',
  verify_higher_tier: 'Confirm State / National bench rules',
};

export function formatRupeesFromPaise(paise) {
  if (!Number.isInteger(paise)) return 'Not specified';
  if (paise === 0) return '₹0 (Nil)';
  const rupees = paise / 100;
  const hasDecimals = paise % 100 !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(rupees);
}

/**
 * Signed whole days from startIso to endIso (positive when endIso is later).
 */
export function daysBetweenIso(startIso, endIso) {
  if (!isValidIsoDate(startIso) || !isValidIsoDate(endIso)) return null;
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / 86400000);
}

/**
 * Adds whole calendar years; 29 February maps to 28 February in non-leap years.
 */
export function addCalendarYears(iso, years) {
  if (!isValidIsoDate(iso) || !Number.isInteger(years)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const targetYear = y + years;
  const lastDayOfMonth = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
  return `${String(targetYear).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(
    Math.min(d, lastDayOfMonth)
  ).padStart(2, '0')}`;
}

export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((source) => source.id === sourceId) || null;
}

export function getStateProfile(stateId) {
  return STATE_PROFILES.find((profile) => profile.id === stateId) || STATE_PROFILES[STATE_PROFILES.length - 1];
}

/**
 * Evaluates source freshness and provenance completeness transparently.
 * Returns normalized status, badge label, safe URL, age in days, and reason.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  if (!source || typeof source !== 'object') {
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays: null,
      safeUrl: '',
      reason: 'Source record is missing metadata.',
      needsVerification: true,
    };
  }

  const safeUrl = safeHttpsUrl(source.url);
  const shareUrl = safeShareableHttpsUrl(source.url);
  const explicitStatus = source.dataStatus || 'unverified';
  const hasDate = isValidIsoDate(source.lastVerifiedDate);
  const ageDays = hasDate ? daysBetweenIso(source.lastVerifiedDate, effectiveRef) : null;

  if (explicitStatus === 'superseded') {
    return {
      status: 'superseded',
      label: 'Superseded',
      ageDays,
      safeUrl,
      shareUrl,
      reason: source.supersedeNote || 'Replaced by a newer official portal or notification.',
      needsVerification: true,
    };
  }

  if (explicitStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      ageDays,
      safeUrl,
      shareUrl,
      reason: source.supersedeNote || 'Source did not respond when checked; confirm alternative official channel.',
      needsVerification: true,
    };
  }

  if (explicitStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting',
      ageDays,
      safeUrl,
      shareUrl,
      reason: source.note || 'Conflicting notices detected — rely on the current Gazette notification.',
      needsVerification: true,
    };
  }

  if (explicitStatus === 'incomplete' || !source.issuingAuthority || !source.ruleVersion || !safeUrl || !hasDate) {
    const gaps = [];
    if (!source.issuingAuthority) gaps.push('issuing authority');
    if (!source.ruleVersion) gaps.push('rule version');
    if (!safeUrl) gaps.push('valid HTTPS official URL');
    if (!hasDate) gaps.push('last-verified date');
    return {
      status: 'incomplete',
      label: 'Incomplete',
      ageDays,
      safeUrl,
      shareUrl,
      reason: gaps.length
        ? `Missing ${gaps.join(', ')}. Verify directly with the competent commission registry.`
        : source.note || 'Incomplete source metadata.',
      needsVerification: true,
    };
  }

  if (explicitStatus === 'unverified') {
    return {
      status: 'unverified',
      label: 'Unverified',
      ageDays,
      safeUrl,
      shareUrl,
      reason: source.note || 'Not independently verified yet — confirm on the official portal.',
      needsVerification: true,
    };
  }

  if (ageDays !== null && ageDays < 0) {
    return {
      status: 'incomplete',
      label: 'Future date',
      ageDays,
      safeUrl,
      shareUrl,
      reason: `Verification date (${source.lastVerifiedDate}) is after the selected reference date (${effectiveRef}). Check the reference date or review snapshot metadata.`,
      needsVerification: true,
    };
  }

  if (ageDays !== null && ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d ago)`,
      ageDays,
      safeUrl,
      shareUrl,
      reason: `Last verified ${ageDays} days before ${effectiveRef} (threshold: ${STALE_AFTER_DAYS} days). Re-check live portal.`,
      needsVerification: true,
    };
  }

  return {
    status: 'verified',
    label: 'Verified',
    ageDays,
    safeUrl,
    shareUrl,
    reason: `Checked ${ageDays !== null && ageDays >= 0 ? `${ageDays} day(s) ago` : 'recently'} against official source.`,
    needsVerification: false,
  };
}

/**
 * Selects the applicable pecuniary-limit version for a given filing date,
 * optionally including a user-entered newer notification.
 */
export function getLimitVersionForDate(filingDate, customRule = null) {
  const effectiveDate = isValidIsoDate(filingDate) ? filingDate : DEFAULT_REFERENCE_DATE;
  const candidates = [...PECUNIARY_LIMIT_VERSIONS];

  if (
    customRule &&
    isValidIsoDate(customRule.effectiveFrom) &&
    Number.isInteger(customRule.districtUpToPaise) &&
    Number.isInteger(customRule.stateUpToPaise) &&
    customRule.stateUpToPaise > customRule.districtUpToPaise
  ) {
    candidates.push({
      id: 'user_custom_notification',
      title: customRule.title || 'User-entered newer notification (unverified)',
      effectiveFrom: customRule.effectiveFrom,
      effectiveTo: null,
      districtUpToPaise: customRule.districtUpToPaise,
      stateUpToPaise: customRule.stateUpToPaise,
      unfairContractStateUpToPaise: 10 * CRORE_PAISE,
      sourceId: 'src-doca-acts',
      builtIn: false,
    });
  }

  const active = candidates.filter(
    (rule) =>
      (!rule.effectiveFrom || rule.effectiveFrom <= effectiveDate) &&
      (!rule.effectiveTo || rule.effectiveTo >= effectiveDate)
  );
  active.sort((a, b) => ((a.effectiveFrom || '') < (b.effectiveFrom || '') ? 1 : -1));
  return active[0] || PECUNIARY_LIMIT_VERSIONS[PECUNIARY_LIMIT_VERSIONS.length - 1];
}

/**
 * Looks up the Rule 7(2) complaint filing fee band (inclusive upper limits).
 * Returns null for dates before FEE_TABLE_EFFECTIVE_FROM or unknown value.
 */
export function getFeeBandForConsideration(valuePaise, filingDate) {
  if (!Number.isInteger(valuePaise) || valuePaise < 0) return null;
  if (!isValidIsoDate(filingDate) || filingDate < FEE_TABLE_EFFECTIVE_FROM) return null;
  let lowerPaise = 0;
  for (const band of FEE_TABLE_BANDS) {
    if (valuePaise <= band.upToPaise) {
      const bandLabel =
        band.upToPaise === Infinity
          ? `above ${formatRupeesFromPaise(lowerPaise)}`
          : `${lowerPaise > 0 ? `above ${formatRupeesFromPaise(lowerPaise)} and ` : ''}up to ${formatRupeesFromPaise(band.upToPaise)}`;
      return {
        feePaise: band.feePaise,
        feeLabel: formatRupeesFromPaise(band.feePaise),
        bandLabel,
        ruleVersion: 'Rule 7(2), G.S.R. 606(E) (2023-08-17); amounts unchanged since G.S.R. 892(E) (2022-12-21)',
        sourceId: 'src-fee-2023',
      };
    }
    lowerPaise = band.upToPaise;
  }
  return null;
}

function isNearThreshold(valuePaise, thresholdPaise) {
  if (!Number.isInteger(valuePaise) || !Number.isInteger(thresholdPaise) || thresholdPaise <= 0) {
    return false;
  }
  return Math.abs(valuePaise - thresholdPaise) <= thresholdPaise * NEAR_LIMIT_SHARE;
}

/**
 * Evaluates the 2-year limitation window under Section 69 of CPA 2019.
 * Flags conflicting multiple cause-of-action dates explicitly for legal aid.
 */
export function evaluateLimitation(causeDate, secondaryCauseDate, filingDate) {
  const effectiveFiling = isValidIsoDate(filingDate) ? filingDate : DEFAULT_REFERENCE_DATE;
  const dates = [];
  if (isValidIsoDate(causeDate)) dates.push({ label: 'Primary cause-of-action date', date: causeDate });
  if (isValidIsoDate(secondaryCauseDate) && secondaryCauseDate !== causeDate) {
    dates.push({ label: 'Alternate date (e.g., complaint / refusal)', date: secondaryCauseDate });
  }

  if (dates.length === 0) {
    return {
      status: 'incomplete',
      headline: 'Cause-of-action date not provided',
      detail: 'Section 69 sets a 2-year limitation period from when the cause of action arose. Add your purchase, defect, or refusal date to view a reference deadline.',
      deadlines: [],
      hasConflict: false,
      sourceId: 'src-cpa-2019',
    };
  }

  const futureDates = dates.filter((entry) => daysBetweenIso(entry.date, effectiveFiling) < 0);
  if (futureDates.length > 0) {
    return {
      status: 'conflicting',
      headline: 'Cause-of-action date is after the planned filing date',
      detail:
        'A filing date normally follows the date the cause of action arose. Check your selected dates (or the reference date) before relying on the 2-year limitation indicator.',
      deadlines: dates.map((entry) => ({
        label: entry.label,
        startDate: entry.date,
        deadlineDate: addCalendarYears(entry.date, 2),
        daysRemaining: daysBetweenIso(effectiveFiling, addCalendarYears(entry.date, 2)),
        band: 'future_start',
      })),
      hasConflict: true,
      sourceId: 'src-cpa-2019',
    };
  }

  const deadlines = dates.map((entry) => {
    const deadlineDate = addCalendarYears(entry.date, 2);
    const daysRemaining = daysBetweenIso(effectiveFiling, deadlineDate);
    let band = 'within_window';
    if (daysRemaining < 0) band = 'outside_window';
    else if (daysRemaining <= 60) band = 'urgent_window';
    return {
      label: entry.label,
      startDate: entry.date,
      deadlineDate,
      daysRemaining,
      band,
    };
  });

  const bands = new Set(deadlines.map((d) => d.band));
  const hasConflict =
    deadlines.length > 1 &&
    (bands.has('outside_window') || bands.has('urgent_window')) &&
    deadlines[0].band !== deadlines[1].band;

  if (hasConflict) {
    return {
      status: 'conflicting',
      headline: 'Dates disagree on the 2-year limitation window',
      detail: 'Different start dates lead to different deadlines. Which date starts the clock is a legal question — consult DLSA or a qualified advocate. Pre-litigation steps (e.g., NCH 1915) do not automatically stop limitation.',
      deadlines,
      hasConflict: true,
      sourceId: 'src-cpa-2019',
    };
  }

  if (deadlines.some((d) => d.band === 'outside_window')) {
    return {
      status: 'outside_window',
      headline: 'Appears beyond the 2-year reference period',
      detail: 'Filing after 2 years requires satisfying the Commission of "sufficient cause" for condonation of delay (Sec. 69(2)). Condonation is discretionary and never guaranteed — consult legal aid.',
      deadlines,
      hasConflict: false,
      sourceId: 'src-cpa-2019',
    };
  }

  if (deadlines.some((d) => d.band === 'urgent_window')) {
    return {
      status: 'urgent_window',
      headline: 'Approaching the 2-year reference deadline (≤ 60 days)',
      detail: 'Verify your exact filing date and seek prompt drafting/legal-aid assistance. Do not treat NCH 1915 tracking as pausing limitation.',
      deadlines,
      hasConflict: false,
      sourceId: 'src-cpa-2019',
    };
  }

  return {
    status: 'within_window',
    headline: 'Within the 2-year reference period (confirm exact trigger date)',
    detail: `Calculated relative to ${effectiveFiling} using Section 69 as an informational check — always confirm with the receiving Commission registry or legal aid.`,
    deadlines,
    hasConflict: false,
    sourceId: 'src-cpa-2019',
  };
}

/**
 * Evaluates territorial filing grounds for District Commission under Sec. 34(2).
 */
export function evaluateTerritorialGrounds(input = {}, forumLevel = 'district') {
  if (forumLevel !== 'district') {
    return {
      status: 'verify_higher_tier',
      statusLabel: TERRITORIAL_STATUS_LABELS.verify_higher_tier,
      grounds: [],
      requiresPermission: false,
      note: 'For State and National Commissions, confirm territorial and branch-bench rules directly on e-Jagriti and Sections 47/58 of CPA 2019 (not fully mapped in this district-level helper).',
    };
  }

  const grounds = [];
  if (input.complainantLivesHere) grounds.push('Where you ordinarily reside or personally work for gain (Sec. 34(2)(d))');
  if (input.causeAroseHere) grounds.push('Where the cause of action wholly or partly arose (Sec. 34(2)(c))');
  if (input.opBusinessHere) grounds.push('Where opposite party carries on business or has a branch office (Sec. 34(2)(a))');

  const requiresPermission = Boolean(input.multipleOppositeParties && input.onlySomeOpInDistrict);

  if (grounds.length === 0) {
    return {
      status: 'incomplete',
      statusLabel: TERRITORIAL_STATUS_LABELS.incomplete,
      grounds: [],
      requiresPermission,
      note: 'Select at least one Sec. 34(2) territorial link to confirm District Commission eligibility. If none applies in your planned district, check another commission zone.',
    };
  }

  if (requiresPermission) {
    return {
      status: 'permission_flag',
      statusLabel: TERRITORIAL_STATUS_LABELS.permission_flag,
      grounds,
      requiresPermission: true,
      note: 'When multiple opposite parties exist and only some reside or operate in the district, Section 34(2)(b) may require District Commission permission (or acquiescence). Flag this for legal-aid/registry review.',
    };
  }

  return {
    status: 'matched',
    statusLabel: TERRITORIAL_STATUS_LABELS.matched,
    grounds,
    requiresPermission: false,
    note: 'At least one District Commission territorial link under Section 34(2) is selected. In metro cities with multiple zones, confirm exact PIN/jurisdiction mapping on e-Jagriti.',
  };
}

/**
 * Primary decision engine combining pecuniary tier, territorial grounds,
 * fee lookup, limitation check, state/local-body profile, and conflict flags.
 */
export function resolveAuthorityAndJurisdiction(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveRef = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const filingDate = isValidIsoDate(input.plannedFilingDate) ? input.plannedFilingDate : effectiveRef;
  const stateProfile = getStateProfile(input.stateId);
  const disputeType = input.disputeType || 'goods_defect';
  const isUnfairContract = disputeType === 'unfair_contract';

  let customRule = null;
  let customRuleIncomplete = false;
  if (input.useCustomRule) {
    const dParsed = parseConsiderationInput(input.customDistrictUpToRupees);
    const sParsed = parseConsiderationInput(input.customStateUpToRupees);
    if (
      isValidIsoDate(input.customRuleDate) &&
      dParsed.ok &&
      sParsed.ok &&
      sParsed.valuePaise > dParsed.valuePaise
    ) {
      customRule = {
        title: redactConsumerNote(input.customRuleTitle || 'Newer notification entered by user', {
          max: 120,
          multiline: false,
        }),
        effectiveFrom: input.customRuleDate,
        districtUpToPaise: dParsed.valuePaise,
        stateUpToPaise: sParsed.valuePaise,
      };
    } else {
      customRuleIncomplete = true;
    }
  }

  const limitVersion = getLimitVersionForDate(filingDate, customRule);
  const parsedAmount = input.amountUnsure
    ? { ok: false, valuePaise: null, error: '' }
    : parseConsiderationInput(input.considerationRupees);
  const valuePaise = parsedAmount.ok ? parsedAmount.valuePaise : null;

  let forumLevel = null;
  if (valuePaise !== null) {
    if (isUnfairContract) {
      forumLevel = valuePaise <= limitVersion.unfairContractStateUpToPaise ? 'state' : 'national';
    } else if (valuePaise <= limitVersion.districtUpToPaise) {
      forumLevel = 'district';
    } else if (valuePaise <= limitVersion.stateUpToPaise) {
      forumLevel = 'state';
    } else {
      forumLevel = 'national';
    }
  }

  const warnings = [];
  if (input.amountUnsure) {
    warnings.push({
      kind: 'incomplete',
      text: 'Consideration paid is marked unsure. Confirm the actual amount paid (invoice/receipt) before selecting a forum or fee slab.',
    });
  }
  if (input.compensationMixedIn) {
    warnings.push({
      kind: 'conflicting',
      text: 'Do NOT add compensation or mental-agony claims to the consideration paid. Pecuniary jurisdiction and fee slabs use the actual value paid for goods/services.',
    });
  }
  if (valuePaise !== null && !isUnfairContract) {
    if (isNearThreshold(valuePaise, limitVersion.districtUpToPaise)) {
      warnings.push({
        kind: 'boundary',
        text: `Amount is within 10% of the District Commission limit (${formatRupeesFromPaise(limitVersion.districtUpToPaise)}). Confirm exact calculation (discounts/taxes/paid instalments) with legal aid.`,
      });
    } else if (isNearThreshold(valuePaise, limitVersion.stateUpToPaise)) {
      warnings.push({
        kind: 'boundary',
        text: `Amount is within 10% of the State Commission limit (${formatRupeesFromPaise(limitVersion.stateUpToPaise)}). Confirm exact calculation with legal aid.`,
      });
    }
  }
  if (valuePaise !== null && isUnfairContract && isNearThreshold(valuePaise, limitVersion.unfairContractStateUpToPaise)) {
    warnings.push({
      kind: 'boundary',
      text: `Unfair-contract amount is within 10% of the State Commission ₹10 crore threshold. Confirm routing with legal aid.`,
    });
  }
  if (forumLevel && input.plannedForum && input.plannedForum !== 'unsure' && input.plannedForum !== forumLevel) {
    warnings.push({
      kind: 'conflicting',
      text: `Your planned forum (${FORUM_LABELS[input.plannedForum]}) differs from the rule-based tier (${FORUM_LABELS[forumLevel]}). Verify consideration paid, dispute category, and latest notifications before filing.`,
    });
  }
  if (customRuleIncomplete) {
    warnings.push({
      kind: 'incomplete',
      text: 'Custom Gazette notification fields are incomplete or invalid — showing the latest built-in verified rule until valid date and limits are entered.',
    });
  }
  if (!limitVersion.builtIn) {
    warnings.push({
      kind: 'unverified',
      text: 'Using a newer limit notification entered by you. Civic Help Setu has not verified this custom rule — cross-check the official Gazette PDF.',
    });
  }
  if (input.stateId === 'jammu_kashmir') {
    warnings.push({
      kind: 'unverified',
      text: 'Jammu & Kashmir (UT) commission onboarding and transitional circulars should be verified directly on e-Jagriti and UT Consumer Affairs notices.',
    });
  }
  if (input.urgentSafetyOrLoss) {
    warnings.push({
      kind: 'safety',
      text: 'For acute safety danger, injury, or medical emergency, contact emergency services (112) or medical care first. This tool is informational only and not an emergency dispatch system.',
    });
  }

  const feeEstimate = valuePaise !== null ? getFeeBandForConsideration(valuePaise, filingDate) : null;
  if (valuePaise !== null && !feeEstimate) {
    warnings.push({
      kind: 'incomplete',
      text: `Filing fee table coverage starts from ${FEE_TABLE_EFFECTIVE_FROM} (G.S.R. 892(E) / G.S.R. 606(E)). For earlier filing dates, check the historical rules PDF directly.`,
    });
  }

  const territorial = evaluateTerritorialGrounds(input, forumLevel || 'district');
  const limitation = evaluateLimitation(input.causeDate, input.secondaryCauseDate, filingDate);

  if (limitation.hasConflict) {
    warnings.push({
      kind: 'conflicting',
      text: limitation.headline + ' — consult legal aid before filing.',
    });
  }
  if (territorial.requiresPermission) {
    warnings.push({
      kind: 'boundary',
      text: 'Multiple opposite parties outside district: District Commission permission under Sec. 34(2)(b) may be required.',
    });
  }

  const decorateSource = (sourceId) => {
    const src = getSourceById(sourceId);
    return src ? { ...src, freshness: evaluateSourceFreshness(src, effectiveRef) } : null;
  };

  const recommendedSources = [
    decorateSource('src-ejagriti'),
    decorateSource(limitVersion.sourceId),
    decorateSource('src-fee-2023'),
    decorateSource('src-cpa-2019'),
    disputeType === 'ecommerce' ? decorateSource('src-ecommerce-2020') : null,
    decorateSource('src-nalsa'),
  ].filter(Boolean);

  const findingSources = {
    forum: decorateSource(limitVersion.sourceId),
    fee: decorateSource('src-fee-2023'),
    territorial: decorateSource('src-cpa-2019'),
    limitation: decorateSource('src-cpa-2019'),
  };

  const evaluatedHierarchy = AUTHORITY_HIERARCHY.map((tier) => ({
    ...tier,
    source: decorateSource(tier.sourceId),
  }));

  return {
    referenceDate: effectiveRef,
    filingDate,
    disputeType,
    stateProfile,
    limitVersion,
    valuePaise,
    valueLabel: valuePaise !== null ? formatRupeesFromPaise(valuePaise) : 'Unsure / not entered',
    forumLevel,
    forumLabel: forumLevel ? FORUM_LABELS[forumLevel] : 'Undetermined — enter consideration paid or consult legal aid',
    isUnfairContract,
    feeEstimate,
    territorial,
    limitation,
    authorityHierarchy: evaluatedHierarchy,
    findingSources,
    warnings,
    recommendedSources,
    disclaimer:
      'Information and navigation aid only. Civic Help Setu is not a government service, legal determination, emergency dispatch system, or guarantee of eligibility or outcome.',
  };
}

/**
 * Filters checklist items relevant to the selected dispute type and filing mode.
 */
export function getApplicableChecklistItems(disputeType = 'goods_defect', filingMode = 'efiling_ejagriti') {
  return CHECKLIST_ITEMS.filter((item) => {
    if (item.requiredFor.includes('all')) return true;
    if (item.requiredFor.includes(disputeType)) return true;
    if (item.requiredFor.includes(filingMode)) return true;
    return false;
  });
}

export function computeDocumentReadiness(disputeType, filingMode, checkedIds = []) {
  const applicable = getApplicableChecklistItems(disputeType, filingMode);
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const completed = applicable.filter((item) => checkedSet.has(item.id)).length;
  const total = applicable.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { applicable, completed, total, percent };
}

export function explainCaseStatus(stageId) {
  return PROCESS_STAGES.find((stage) => stage.id === stageId) || PROCESS_STAGES[0];
}

/**
 * Builds a redacted, plain-text preparation summary for local copy/download/print.
 */
export function buildReadinessSummary(result, readiness, checkedIds = [], privateNote = '') {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const lines = [
    GUIDE_META.title.toUpperCase(),
    `Issues: #${GUIDE_META.relatedIssues.join(', #')} | Rule version: ${GUIDE_META.ruleVersion}`,
    `Reference date: ${result.referenceDate} | Planned filing date: ${result.filingDate}`,
    '',
    'FORUM & FEE ESTIMATE (INFORMATIONAL ONLY)',
    `- State / UT: ${result.stateProfile.name}`,
    `- Consideration paid: ${result.valueLabel}`,
    `- Suggested tier: ${result.forumLabel}`,
    `- Limit rule used: ${result.limitVersion.title}`,
    `- Fee band (G.S.R. 606(E)): ${result.feeEstimate ? `${result.feeEstimate.feeLabel} (${result.feeEstimate.bandLabel})` : 'Not available for selected date/amount'}`,
    `- Territorial check: ${result.territorial.note}`,
    `- Limitation check (Sec. 69): ${result.limitation.headline}`,
    '',
    `DOCUMENT READINESS (${readiness.completed}/${readiness.total} · ${readiness.percent}%)`,
    ...readiness.applicable.map((item) => `${checkedSet.has(item.id) ? '[x]' : '[ ]'} ${item.label}`),
  ];

  if (result.warnings.length > 0) {
    lines.push('', 'WARNINGS & UNCERTAINTIES');
    result.warnings.forEach((warning) => {
      lines.push(`- [${warning.kind.toUpperCase()}] ${warning.text}`);
    });
  }

  const sanitizedNote = redactConsumerNote(privateNote, { max: 600, multiline: true });
  if (sanitizedNote) {
    lines.push('', 'REDACTED PERSONAL NOTES', sanitizedNote);
  }

  lines.push(
    '',
    'OFFICIAL LINKS TO VERIFY DIRECTLY',
    ...result.recommendedSources
      .filter((s) => s.freshness.shareUrl)
      .map((s) => `- ${s.title}: ${s.freshness.shareUrl} (Status: ${s.freshness.label}, Verified: ${s.lastVerifiedDate || 'missing'})`),
    '',
    'DISCLAIMER',
    result.disclaimer,
    'Never include Aadhaar, PAN, OTPs, passwords, bank account numbers, or full case identifiers in public posts or issue trackers.'
  );

  return lines.join('\n');
}

/**
 * Exports local case-progress entries as CSV with formula-injection neutralization.
 */
export function buildProgressCsv(entries = []) {
  const header = [
    'Short Label',
    'State/UT',
    'Forum Tier',
    'Stage',
    'Date Checked',
    'Next Action Date',
    'Official Source Confirmed',
    'Redacted Notes',
    'Data Kind',
  ].map(escapeCsvCell).join(',');

  const rows = entries.map((entry) =>
    [
      redactConsumerNote(entry.shortLabel || '', { max: 100, multiline: false }),
      redactConsumerNote(entry.stateId || '', { max: 40, multiline: false }),
      redactConsumerNote(entry.forumLevel || '', { max: 20, multiline: false }),
      redactConsumerNote(entry.stage || '', { max: 40, multiline: false }),
      entry.checkedDate || '',
      entry.nextActionDate || '',
      entry.sourceConfirmed ? 'Yes' : 'No',
      redactConsumerNote(entry.notes || '', { max: 500, multiline: false }),
      'local_private_note',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

/**
 * Formats a sanitized, local-only source-correction report draft (zero submission).
 */
export function buildCorrectionDraft(draft = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const sanitizedSummary = redactConsumerNote(draft.summary || '', { max: 800, multiline: true });
  const sanitizedSourceId = redactConsumerNote(draft.sourceId || 'general', { max: 60, multiline: false });
  const sanitizedState = redactConsumerNote(draft.stateName || 'All-India', { max: 60, multiline: false });
  const safeUrl = draft.officialUrl ? safeShareableHttpsUrl(draft.officialUrl) : '';

  const lines = [
    `# Source Correction / Gap Draft — ${GUIDE_META.title} (#${GUIDE_META.relatedIssues.join(' / #')})`,
    '',
    `- **Issue type:** ${redactConsumerNote(draft.issueType || 'unspecified', { max: 50, multiline: false })}`,
    `- **Affected source / section:** ${sanitizedSourceId}`,
    `- **Applicable geography:** ${sanitizedState}`,
    `- **Reported on (reference date):** ${isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE}`,
    `- **Official HTTPS URL (if any):** ${safeUrl || 'Not supplied / verify official Gazette'}`,
    '',
    '## Sanitized Summary',
    sanitizedSummary || '(No summary entered)',
    '',
    '## Privacy Check',
    'Redacted locally. Do NOT paste Aadhaar, PAN, OTPs, phone numbers, email addresses, bank credentials, or private case numbers into a public issue.',
  ];

  return lines.join('\n');
}
