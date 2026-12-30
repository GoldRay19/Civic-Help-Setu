/**
 * @file workflowEngine.js
 * @description Pure domain logic for Issue #8097:
 * Emergency crop loss assessment and farmer relief claim preparation workflow.
 *
 * Guarantees:
 * - Never promises eligibility, approval, or compensation amounts.
 * - Keeps Crop Insurance, Government Relief, and Other Schemes clearly distinct.
 * - Flags aging, outdated, partial, conflicting, unavailable, and out-of-scope sources honestly.
 * - Never encourages unsafe field visits; attaches safe alternatives to every evidence item.
 * - Neutralizes CSV formulas (CWE-1236) and redacts sensitive fields in drafts/exports.
 */

import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  INDEPENDENCE_NOTICE,
  ISSUE_REF,
  NON_PROMISE_NOTICE,
  PERIL_TYPES,
  STATE_OPTIONS,
  VERIFICATION_STATUS,
  isValidIsoDate,
  validateGuideInput,
} from './schema.js';
import {
  escapeCsvCell,
  maskReferenceCode,
  redactSensitiveText,
  sanitizeShareableUrl,
  validateOfficialUrl,
} from './privacy.js';
import {
  APPEAL_LADDER,
  AUTHORITY_TIERS,
  DEADLINE_CONFLICTS_AND_NOTES,
  EVIDENCE_CHECKLIST,
  OFFICIAL_SOURCES,
  SCHEME_COMPARISON_CATALOG,
  STATE_PROFILES,
} from './sources.js';

const MS_PER_DAY = 86400000;

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseUtcDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDaysToIsoDate(isoDate, days) {
  if (!isValidIsoDate(isoDate)) return null;
  const shifted = new Date(parseUtcDate(isoDate) + days * MS_PER_DAY);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysBetweenIsoDates(fromDate, toDate) {
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) return null;
  return Math.round((parseUtcDate(toDate) - parseUtcDate(fromDate)) / MS_PER_DAY);
}

export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const thresholds =
    FRESHNESS_THRESHOLDS_DAYS[source.category] || FRESHNESS_THRESHOLDS_DAYS.state_portal;

  const urlCheck = source.sourceUrl
    ? validateOfficialUrl(source.sourceUrl)
    : { valid: false, reason: 'missing_url', host: null, url: null };

  const ageDays = isValidIsoDate(source.lastVerifiedDate)
    ? daysBetweenIsoDates(source.lastVerifiedDate, refDate)
    : null;

  if (source.catalogStatus === VERIFICATION_STATUS.OUT_OF_SCOPE) {
    return {
      status: VERIFICATION_STATUS.OUT_OF_SCOPE,
      ageDays,
      urlValid: urlCheck.valid,
      urlReason: urlCheck.reason,
      reason: 'Emergency or non-claim service — listed for safety only.',
    };
  }

  if (source.catalogStatus === VERIFICATION_STATUS.UNAVAILABLE || !urlCheck.valid) {
    return {
      status: VERIFICATION_STATUS.UNAVAILABLE,
      ageDays,
      urlValid: urlCheck.valid,
      urlReason: urlCheck.reason,
      reason: !source.sourceUrl
        ? 'Official HTTPS URL unconfirmed or not centrally indexed.'
        : urlCheck.valid
          ? 'Live local notice/portal is not centrally indexed.'
          : `Link blocked by safety allowlist (${urlCheck.reason}).`,
    };
  }

  if (ageDays === null) {
    return {
      status: VERIFICATION_STATUS.PARTIAL,
      ageDays: null,
      urlValid: true,
      urlReason: null,
      reason: 'Verification date missing — confirm directly on the official portal.',
    };
  }

  if (ageDays < 0) {
    return {
      status: VERIFICATION_STATUS.CONFLICTING,
      ageDays,
      urlValid: true,
      urlReason: null,
      reason: 'Verification date is ahead of the current reference date — check source metadata.',
    };
  }

  if (source.catalogStatus === VERIFICATION_STATUS.CONFLICTING) {
    return {
      status: VERIFICATION_STATUS.CONFLICTING,
      ageDays,
      urlValid: true,
      urlReason: null,
      reason: 'Official editions or rules contain known amendments/conflicts — verify current circular.',
    };
  }

  if (source.catalogStatus === VERIFICATION_STATUS.PARTIAL) {
    return {
      status: VERIFICATION_STATUS.PARTIAL,
      ageDays,
      urlValid: true,
      urlReason: null,
      reason: 'Partial coverage — confirm state/district circular details locally.',
    };
  }

  if (ageDays > thresholds.outdatedAfter) {
    return {
      status: VERIFICATION_STATUS.OUTDATED,
      ageDays,
      urlValid: true,
      urlReason: null,
      reason: `Last verified ${ageDays} days ago (exceeds ${thresholds.outdatedAfter}-day threshold).`,
    };
  }

  if (ageDays > thresholds.agingAfter) {
    return {
      status: VERIFICATION_STATUS.AGING,
      ageDays,
      urlValid: true,
      urlReason: null,
      reason: `Last verified ${ageDays} days ago (review recommended after ${thresholds.agingAfter} days).`,
    };
  }

  return {
    status: VERIFICATION_STATUS.VERIFIED,
    ageDays,
    urlValid: true,
    urlReason: null,
    reason: `Verified within the last ${thresholds.agingAfter} days (${ageDays}d ago).`,
  };
}

export function enrichSource(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const freshness = evaluateSourceFreshness(source, referenceDate);
  return {
    ...source,
    safeUrl: freshness.urlValid ? source.sourceUrl : null,
    freshness,
  };
}

export function estimateReportingWindows(input, referenceDate = DEFAULT_REFERENCE_DATE) {
  const peril = PERIL_TYPES.find((p) => p.id === input.perilId) || PERIL_TYPES[0];
  const isPostHarvest =
    input.perilId === 'post_harvest_loss' || input.cropStageId === 'cut_drying';
  const isIndividualPmfby = Boolean(peril.pmfbyIndividual72h || isPostHarvest);
  const hasEventDate = isValidIsoDate(input.eventDate);
  const hasHarvestDate = isValidIsoDate(input.harvestDate);
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  const daysSinceEvent = hasEventDate ? daysBetweenIsoDates(input.eventDate, refDate) : null;
  const pmfbyRefDate = hasEventDate && isIndividualPmfby ? addDaysToIsoDate(input.eventDate, 3) : null;

  let pmfbyWindowState = 'verify_season_notification';
  let pmfbySummary =
    'Confirm whether your peril triggers individual 72-hour intimation or area-level assessment in the current state notification.';

  if (input.enrolmentStatusId === 'not_insured') {
    pmfbyWindowState = 'not_enrolled_focus_relief';
    pmfbySummary =
      'Since you indicated no PMFBY/RWBCIS enrolment, focus on Government Disaster Relief (SDRF/NDRF) and any state non-insurance schemes. Double-check bank/KCC statements in case automatic deduction occurred.';
  } else if (input.perilId === 'wildlife_attack') {
    pmfbyWindowState = 'state_specific_check';
    pmfbySummary =
      'Wild-animal crop damage is generally handled via state Forest Department ex-gratia, and covered under PMFBY only where a state has specifically notified it. Verify both offices immediately.';
  } else if (isIndividualPmfby) {
    if (!hasEventDate) {
      pmfbyWindowState = 'awaiting_date';
      pmfbySummary =
        'Under revamped PMFBY operational guidelines, individual localized calamities and post-harvest losses carry a 72-hour intimation reference window. Enter the event date to view a reference date estimate.';
    } else if (daysSinceEvent < 0) {
      pmfbyWindowState = 'future_date';
      pmfbySummary = 'Entered damage date is in the future relative to the reference date. Check the date.';
    } else if (daysSinceEvent <= 3) {
      pmfbyWindowState = 'within_reference_window';
      pmfbySummary = `Reference 72-hour intimation date estimate: ${pmfbyRefDate} (exact deadline runs hour-by-hour from peril occurrence; report as soon as safely possible via KRPH 14447 / NCIP / App / insurer).`;
    } else {
      pmfbyWindowState = 'past_reference_window';
      pmfbySummary = `Entered date is ${daysSinceEvent} days before ${refDate}, past the typical 3-day (72-hour) reference estimate (${pmfbyRefDate}). Do NOT assume outcome — still contact KRPH 14447 / local Agriculture office and document any safety/connectivity delay while also checking Government Relief channels.`;
    }
  } else if (input.perilId === 'flood_widespread') {
    pmfbyWindowState = 'area_or_mixed';
    pmfbySummary =
      'Widespread floods may trigger area-level notification (mid-season adversity / CCE), while localized plot inundation can still involve 72-hour intimation. If insured and safe, calling KRPH 14447 helps verify which track applies.';
  } else if (input.perilId === 'drought_dry_spell') {
    pmfbyWindowState = 'area_trigger';
    pmfbySummary =
      'Drought, deficit rain, and prevented sowing are normally assessed on an area basis after state notification rather than individual 72-hour filing. Keep dated records and check state/district circulars.';
  }

  let postHarvestCheck = null;
  if (isPostHarvest) {
    if (!hasHarvestDate || !hasEventDate) {
      postHarvestCheck = {
        state: 'awaiting_dates',
        daysAfterHarvest: null,
        message:
          'PMFBY post-harvest coverage generally applies for up to 14 days while harvested crop stays cut-and-spread in the field. Enter both harvest date and damage date to compare against this reference cap.',
      };
    } else {
      const daysAfterHarvest = daysBetweenIsoDates(input.harvestDate, input.eventDate);
      if (daysAfterHarvest !== null && daysAfterHarvest <= 14) {
        postHarvestCheck = {
          state: 'within_14_day_reference',
          daysAfterHarvest,
          message: `Damage occurred ${daysAfterHarvest} day(s) after the entered harvest date (within the typical 14-day cut-and-spread reference cap — confirm active state notification and policy terms).`,
        };
      } else {
        postHarvestCheck = {
          state: 'exceeds_14_day_reference',
          daysAfterHarvest,
          message: `Damage occurred ${daysAfterHarvest} day(s) after the entered harvest date (exceeds the typical 14-day cut-and-spread reference cap). Verify exact terms with your insurer/DGRC and check separate Government Relief notices.`,
        };
      }
    }
  }

  return {
    referenceDate: refDate,
    pmfbyIndividualExpected: isIndividualPmfby,
    pmfbyRefDate,
    daysSinceEvent,
    pmfbyWindowState,
    pmfbySummary,
    postHarvestCheck,
    reliefDeadlineNotice:
      'Government disaster relief (SDRF/NDRF) and state-scheme deadlines are set by State/District calamity notifications — they are NOT centrally indexed and cannot be auto-calculated here.',
    nonPromiseReminder: NON_PROMISE_NOTICE,
  };
}

export function buildAssessmentSteps(input, stateProfile, windows) {
  const isInsuredPossible = input.enrolmentStatusId !== 'not_insured';
  return [
    {
      step: 1,
      title: 'Safety & Hazard Check (Immediate)',
      channel: 'Personal Safety / SACHET / IMD / ERSS 112',
      action:
        'Do NOT enter flooded, unstable, lightning-prone, wildlife-active, or fire-damaged fields to gather photos. Monitor SACHET and IMD alerts remotely. Call 112 only for life-threatening emergencies.',
    },
    {
      step: 2,
      title: 'Separate Your Reporting Channels',
      channel: isInsuredPossible
        ? 'Channel A: Crop Insurance + Channel B: Government Relief'
        : 'Channel B: Government Relief + Other State Schemes',
      action: isInsuredPossible
        ? `Keep two separate folders: (A) PMFBY/RWBCIS intimation (${windows.pmfbyIndividualExpected ? '72-hour reference rule' : 'check area-level notification'}) via KRPH 14447 / NCIP / insurer, and (B) ${stateProfile.reliefSchemeName}.`
        : `Verify whether you have KCC auto-enrolment just in case. Focus primary filing on ${stateProfile.reliefSchemeName} and any active state non-insurance scheme.`,
    },
    {
      step: 3,
      title: 'Prepare Records Privately (No Risky Re-Entry)',
      channel: 'Home Records / DigiLocker / CSC / Land Portal',
      action: `Assemble land records (${stateProfile.landCropRegistry}), enrolment receipt if insured, sowing proof, and bank passbook copies for official submission only.${input.hasLostDocuments ? ' Flag disaster-lost documents in writing to request certified duplicates.' : ''}${input.tenancyTypeId === 'tenant_sharecropper' ? ' Confirm tenant/sharecropper documentation accepted in your state before filing.' : ''}`,
    },
    {
      step: 4,
      title: 'Official Assessment & Field Verification',
      channel: stateProfile.assessmentMethod,
      action:
        'Rely on authorized government/insurer inspectors (joint survey, Revenue panchnama, Girdawari, or CCE/YES-TECH). Never rely on unverified middlemen or unauthorized private surveys. Request a written copy or receipt of the survey reference.',
    },
    {
      step: 5,
      title: 'Track Status & Follow Appeal Ladder If Needed',
      channel: stateProfile.grievanceNote,
      action:
        'If your plot is missing, assessment seems inaccurate, or payment is delayed without explanation, escalate chronologically with dated receipts: local ticket → DGRC / Tehsildar-Collector → SGRC / Relief Commissioner / IRDAI Bima Bharosa → CPGRAMS / RTI / NALSA.',
    },
  ];
}

export function buildStateVariationMatrix(referenceDate = DEFAULT_REFERENCE_DATE) {
  const sourceById = new Map(
    OFFICIAL_SOURCES.map((src) => [src.id, enrichSource(src, referenceDate)]),
  );

  return STATE_OPTIONS.map((option) => {
    const profile = STATE_PROFILES[option.code] || STATE_PROFILES.OTHER;
    const sources = profile.sourceIds.map((id) => sourceById.get(id)).filter(Boolean);
    const oldestVerification = sources
      .map((s) => s.lastVerifiedDate)
      .filter(Boolean)
      .sort()[0] || null;
    const latestVerification = sources
      .map((s) => s.lastVerifiedDate)
      .filter(Boolean)
      .sort()
      .slice(-1)[0] || null;

    return {
      ...profile,
      sources,
      oldestVerification,
      latestVerification,
      hasConflictOrGap:
        profile.verificationStatus === VERIFICATION_STATUS.CONFLICTING ||
        profile.verificationStatus === VERIFICATION_STATUS.PARTIAL ||
        profile.verificationStatus === VERIFICATION_STATUS.UNAVAILABLE ||
        sources.some(
          (s) =>
            s.freshness.status === VERIFICATION_STATUS.CONFLICTING ||
            s.freshness.status === VERIFICATION_STATUS.UNAVAILABLE ||
            s.freshness.status === VERIFICATION_STATUS.OUTDATED,
        ),
    };
  });
}

export function resolveEmergencyCropLossWorkflow(
  rawInput = {},
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const validated = validateGuideInput(rawInput);
  const input = validated.input;
  const peril = PERIL_TYPES.find((p) => p.id === input.perilId) || PERIL_TYPES[0];
  const stateProfile = STATE_PROFILES[input.stateCode] || STATE_PROFILES.OTHER;

  const allSources = OFFICIAL_SOURCES.map((src) => enrichSource(src, refDate));
  const sourceById = new Map(allSources.map((src) => [src.id, src]));

  const stateSources = stateProfile.sourceIds.map((id) => sourceById.get(id)).filter(Boolean);
  const centralSources = allSources.filter((s) => s.jurisdiction === 'IN');
  const reportingWindows = estimateReportingWindows(input, refDate);
  const assessmentSteps = buildAssessmentSteps(input, stateProfile, reportingWindows);

  const checklist = EVIDENCE_CHECKLIST.map((item) => {
    const isRelevant =
      item.appliesTo.includes('all') ||
      item.appliesTo.includes(input.enrolmentStatusId) ||
      item.appliesTo.includes(input.tenancyTypeId) ||
      item.appliesTo.includes(input.cropStageId) ||
      (input.hasLostDocuments && item.appliesTo.includes('lost_docs'));
    return {
      ...item,
      isRelevant,
    };
  });

  const appeals = APPEAL_LADDER.map((item) => ({
    ...item,
    source: sourceById.get(item.sourceId) || null,
  }));

  const conflicts = DEADLINE_CONFLICTS_AND_NOTES.map((item) => ({
    ...item,
    source: sourceById.get(item.sourceId) || null,
  }));

  const schemeCards = SCHEME_COMPARISON_CATALOG.map((card) => ({
    ...card,
    sources: card.primarySourceIds.map((id) => sourceById.get(id)).filter(Boolean),
  }));

  const stateMatrix = buildStateVariationMatrix(refDate);

  const sourceCounts = allSources.reduce(
    (acc, src) => {
      acc.total += 1;
      acc[src.freshness.status] = (acc[src.freshness.status] || 0) + 1;
      return acc;
    },
    { total: 0 },
  );

  return {
    issueRef: ISSUE_REF,
    referenceDate: refDate,
    input,
    validationErrors: validated.errors,
    peril,
    stateProfile,
    stateSources,
    centralSources,
    allSources,
    sourceCounts,
    reportingWindows,
    assessmentSteps,
    checklist,
    schemeCards,
    authorityTiers: AUTHORITY_TIERS,
    appeals,
    conflicts,
    stateMatrix,
    independenceNotice: INDEPENDENCE_NOTICE,
    nonPromiseNotice: NON_PROMISE_NOTICE,
  };
}

export function buildSafeExportPacket(
  resolved,
  checkedEvidenceIds = [],
  optionalRefHint = '',
) {
  const checkedSet = new Set(Array.isArray(checkedEvidenceIds) ? checkedEvidenceIds : []);
  const maskedRef = maskReferenceCode(optionalRefHint);

  return {
    schemaVersion: 1,
    issueRef: ISSUE_REF,
    isPublicView: false,
    generatedForDate: resolved.referenceDate,
    officialConfirmation: false,
    noEligibilityGuarantee: true,
    disclaimer: `${INDEPENDENCE_NOTICE} ${NON_PROMISE_NOTICE}`,
    safetyReminder:
      'Do NOT visit hazardous, flooded, unstable, or wildlife-active fields to collect evidence. Call 112 for emergencies.',
    selectionSummary: {
      stateCode: resolved.stateProfile.code,
      stateName: resolved.stateProfile.name,
      perilId: resolved.peril.id,
      perilLabel: resolved.peril.label,
      cropStageId: resolved.input.cropStageId,
      seasonId: resolved.input.seasonId,
      enrolmentStatusId: resolved.input.enrolmentStatusId,
      tenancyTypeId: resolved.input.tenancyTypeId,
      hasLostDocuments: resolved.input.hasLostDocuments,
      eventDate: resolved.input.eventDate || null,
      harvestDate: resolved.input.harvestDate || null,
      maskedReferenceHint: maskedRef || null,
    },
    referenceWindows: {
      pmfbyRefDate: resolved.reportingWindows.pmfbyRefDate,
      pmfbyWindowState: resolved.reportingWindows.pmfbyWindowState,
      pmfbySummary: resolved.reportingWindows.pmfbySummary,
      reliefDeadlineNotice: resolved.reportingWindows.reliefDeadlineNotice,
    },
    evidenceProgress: {
      checkedCount: resolved.checklist.filter((c) => checkedSet.has(c.id)).length,
      totalItems: resolved.checklist.length,
      checkedItems: resolved.checklist
        .filter((c) => checkedSet.has(c.id))
        .map((c) => ({ id: c.id, title: c.title, safetyLevel: c.safetyLevel })),
    },
    keyOfficialUrls: [...resolved.stateSources, ...resolved.centralSources]
      .filter((s) => s.safeUrl)
      .slice(0, 12)
      .map((s) => ({
        id: s.id,
        title: s.title,
        url: sanitizeShareableUrl(s.safeUrl),
        lastVerifiedDate: s.lastVerifiedDate,
        freshnessStatus: s.freshness.status,
      })),
  };
}

export function buildPrintableSummaryText(
  resolved,
  checkedEvidenceIds = [],
  optionalRefHint = '',
) {
  const checkedSet = new Set(Array.isArray(checkedEvidenceIds) ? checkedEvidenceIds : []);
  const maskedRef = maskReferenceCode(optionalRefHint);
  const lines = [
    `Civic Help Setu — Emergency Crop Loss & Relief Claim Preparation Summary (${ISSUE_REF})`,
    `Reference Date: ${resolved.referenceDate}`,
    `DISCLAIMER: ${NON_PROMISE_NOTICE}`,
    'SAFETY: Do NOT enter flooded, unstable, lightning-prone, or wildlife-active fields for photos. Call 112 for emergencies.',
    '',
    `State / UT: ${resolved.stateProfile.name} (${resolved.stateProfile.code})`,
    `Peril: ${resolved.peril.label}`,
    `Season: ${resolved.input.seasonId} | Crop Stage: ${resolved.input.cropStageId}`,
    `Enrolment: ${resolved.input.enrolmentStatusId} | Land Tenure: ${resolved.input.tenancyTypeId}`,
    `Damage Date: ${resolved.input.eventDate || 'Not entered'} | Harvest Date: ${resolved.input.harvestDate || 'Not entered'}`,
    maskedRef ? `Masked Reference Hint: ${maskedRef}` : 'Masked Reference Hint: None',
    '',
    '--- Scheme Separation ---',
    `1. Crop Insurance: ${resolved.stateProfile.insuranceChannel}`,
    `2. Government Relief: ${resolved.stateProfile.reliefSchemeName}`,
    `3. Assessment Method: ${resolved.stateProfile.assessmentMethod}`,
    `4. Land / Crop Registry: ${resolved.stateProfile.landCropRegistry}`,
    `5. Grievance / Appeal Note: ${resolved.stateProfile.grievanceNote}`,
    '',
    '--- Reference Reporting Window (Estimate Only) ---',
    resolved.reportingWindows.pmfbySummary,
    resolved.reportingWindows.reliefDeadlineNotice,
    '',
    '--- Evidence Checklist Progress ---',
  ];

  for (const item of resolved.checklist) {
    const mark = checkedSet.has(item.id) ? '[x]' : '[ ]';
    lines.push(`${mark} ${item.title}`);
    lines.push(`    Safe alternative: ${item.safeAlternative}`);
  }

  lines.push('', '--- Key Dated Official Links ---');
  const seen = new Set();
  for (const src of [...resolved.stateSources, ...resolved.centralSources]) {
    if (seen.has(src.id)) continue;
    seen.add(src.id);
    lines.push(
      `- ${src.title}: ${src.safeUrl || 'URL unconfirmed / unavailable'} (verified: ${src.lastVerifiedDate || 'unknown'}, status: ${src.freshness.status})`,
    );
  }

  return lines.join('\n');
}

export function buildPublicSourcesCsv(referenceDate = DEFAULT_REFERENCE_DATE) {
  const headers = [
    'id',
    'title',
    'authority',
    'jurisdiction',
    'pillar',
    'kind',
    'safe_url',
    'publication_date',
    'last_verified_date',
    'freshness_status',
    'rule_version',
    'note',
  ];

  const rows = OFFICIAL_SOURCES.map((src) => {
    const enriched = enrichSource(src, referenceDate);
    return [
      enriched.id,
      enriched.title,
      enriched.authority,
      enriched.jurisdiction,
      enriched.pillar,
      enriched.kind,
      enriched.safeUrl ? sanitizeShareableUrl(enriched.safeUrl) : '',
      enriched.publicationDate || '',
      enriched.lastVerifiedDate || '',
      enriched.freshness.status,
      enriched.ruleVersion,
      enriched.note,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function buildCorrectionDraft({
  sourceId = '',
  category = 'outdated_deadline_or_norm',
  observedDate = '',
  suggestedUrl = '',
  description = '',
} = {}) {
  const target = OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
  const redacted = redactSensitiveText(description, 600);
  let urlStatus = 'none';
  let safeSuggestedUrl = null;

  if (typeof suggestedUrl === 'string' && suggestedUrl.trim()) {
    const check = validateOfficialUrl(suggestedUrl.trim());
    if (check.valid) {
      urlStatus = 'accepted';
      safeSuggestedUrl = sanitizeShareableUrl(check.url);
    } else {
      urlStatus = `rejected:${check.reason}`;
    }
  }

  const validObservedDate = isValidIsoDate(observedDate) ? observedDate : null;

  return {
    issueRef: ISSUE_REF,
    isPublicView: false,
    sourceId: target ? target.id : 'unknown',
    sourceTitle: target ? target.title : 'General catalog feedback',
    category,
    observedDate: validObservedDate,
    suggestedOfficialUrl: safeSuggestedUrl,
    urlValidation: urlStatus,
    redactedDescription: redacted.sanitized,
    redactionsApplied: redacted.redactions,
    warning:
      'Review this local draft before submitting it to the repository Incorrect Information issue template. Do not include Aadhaar, phone numbers, bank/KCC details, or private coordinates.',
  };
}
