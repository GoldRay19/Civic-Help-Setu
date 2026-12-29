/**
 * @file engine.js
 * @description Pure deterministic logic for the RTI Application Fee Exemption
 * and First Appeal Preparation Assistant (#7306): source freshness evaluation,
 * jurisdiction-aware routing, fee & BPL exemption calculation, Central vs State
 * rule comparison, RTI & First Appeal timeline calculation, privacy-safe draft
 * builders, administrator source maintenance preview, and safe JSON/CSV export.
 */

import {
  AUTHORITY_TIERS,
  FIRST_APPEAL_CHECKLIST,
  FIRST_APPEAL_GROUNDS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  REQUEST_DOCUMENT_CHECKLIST,
} from './catalog.js';
import {
  escapeCsvCell,
  findSensitiveDataCategories,
  isOfficialGovUrl,
  redactDraftObject,
  redactGuideText,
  sanitizePlainText,
} from './privacy.js';
import {
  isValidIsoDate,
  validateAdminSourceUpdate,
  validateFeeInputs,
  validateTrackingInput,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

function parseUtcDay(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addCalendarDays(isoDate, days) {
  if (!isValidIsoDate(isoDate) || !Number.isFinite(days)) return '';
  const dt = new Date(parseUtcDay(isoDate) + Math.round(days) * MS_PER_DAY);
  return dt.toISOString().slice(0, 10);
}

export function diffCalendarDays(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  return Math.round((parseUtcDay(toIso) - parseUtcDay(fromIso)) / MS_PER_DAY);
}

/**
 * Evaluates a source record's transparent freshness status relative to a
 * reference date. Verified sources older than 180 days are promoted to 'stale'.
 */
export function evaluateSourceStatus(
  source,
  referenceDate = GUIDE_META.referenceDate,
  staleThresholdDays = GUIDE_META.staleThresholdDays,
) {
  if (!source || typeof source !== 'object') {
    return { status: 'unavailable', ageDays: null, label: 'Unavailable', reasons: ['Source record is missing.'] };
  }

  const reasons = [];
  const ageDays =
    source.lastVerifiedDate && isValidIsoDate(source.lastVerifiedDate) && isValidIsoDate(referenceDate)
      ? diffCalendarDays(source.lastVerifiedDate, referenceDate)
      : null;

  if (source.freshnessState === 'unavailable') {
    reasons.push('No verified official online URL is currently available.');
    return { status: 'unavailable', ageDays, label: 'Unavailable', reasons };
  }
  if (source.freshnessState === 'expired') {
    reasons.push('Marked expired or superseded — verify the replacement official notification.');
    return { status: 'expired', ageDays, label: 'Expired', reasons };
  }
  if (source.freshnessState === 'conflicting') {
    reasons.push('Conflicting official guidance noted — verify directly on the portal before acting.');
    return { status: 'conflicting', ageDays, label: 'Conflicting', reasons };
  }
  if (source.freshnessState === 'unverified') {
    reasons.push('Not verified in this catalog — confirm details directly from the official portal.');
    return { status: 'unverified', ageDays, label: 'Unverified', reasons };
  }
  if (!source.sourceUrl || !isOfficialGovUrl(source.sourceUrl)) {
    reasons.push('Missing or non-official source URL.');
    return { status: 'unavailable', ageDays, label: 'Unavailable', reasons };
  }
  if (ageDays === null) {
    reasons.push('Last verified date is missing or invalid.');
    return { status: 'unverified', ageDays: null, label: 'Unverified', reasons };
  }
  if (ageDays < 0) {
    reasons.push('Verification date is in the future relative to reference date.');
    return { status: 'conflicting', ageDays, label: 'Conflicting', reasons };
  }
  if (source.freshnessState === 'stale' || ageDays > staleThresholdDays) {
    reasons.push(`Last verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day review window).`);
    return { status: 'stale', ageDays, label: 'Stale (>180d)', reasons };
  }

  return {
    status: 'verified',
    ageDays,
    label: 'Verified',
    reasons: [`Verified ${ageDays} day(s) ago against official domain.`],
  };
}

/**
 * Counts source health buckets across all catalog (or admin-preview) sources.
 */
export function summarizeSourceHealth(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  const counts = {
    total: 0,
    verified: 0,
    stale: 0,
    expired: 0,
    conflicting: 0,
    unavailable: 0,
    unverified: 0,
    illustrativeCount: 0,
  };
  for (const src of sources) {
    counts.total += 1;
    if (src.dataKind === 'illustrative_edge_case') counts.illustrativeCount += 1;
    const evalResult = evaluateSourceStatus(src, referenceDate);
    counts[evalResult.status] = (counts[evalResult.status] || 0) + 1;
  }
  return counts;
}

/**
 * Resolves the effective jurisdiction, official portal link, rule set, and
 * uncertainty caveats based on selected state/UT and public authority tier.
 *
 * Key Indian RTI rule: If the public authority belongs to the Central Government
 * (e.g., Railways, Posts, Central PSU, Delhi Police), Central RTI Rules 2012 apply
 * regardless of which state/UT the applicant resides in.
 */
export function resolveJurisdictionRouting({
  jurisdictionId = 'central',
  tierId = 'central',
  authorityExampleId = '',
  sources = OFFICIAL_SOURCES,
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const selectedProfile =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((j) => j.id === 'other_state_ut');
  const tierMeta =
    AUTHORITY_TIERS.find((t) => t.id === tierId) || AUTHORITY_TIERS[0];

  const isCentralOverride = tierId === 'central' && selectedProfile.id !== 'central';
  const effectiveProfile = isCentralOverride
    ? JURISDICTION_PROFILES.find((j) => j.id === 'central')
    : selectedProfile;

  const portalSource =
    sources.find((s) => s.id === effectiveProfile.portalSourceId) ||
    sources.find((s) => s.id === 'src-india-gov-directory');
  const ruleSource =
    sources.find((s) => s.id === effectiveProfile.ruleSourceId) ||
    sources.find((s) => s.id === 'src-rti-act-2005');

  const portalHealth = evaluateSourceStatus(portalSource, referenceDate);
  const ruleHealth = evaluateSourceStatus(ruleSource, referenceDate);

  const caveats = [];
  if (isCentralOverride) {
    caveats.push(
      `Central rule override: Because the public authority is Central Government, Central RTI Rules, 2012 apply even if you reside in ${selectedProfile.name}.`,
    );
  }
  if (tierId === 'district' || tierId === 'local_body') {
    caveats.push(
      'District and local bodies (municipalities / gram panchayats) frequently require offline submission or physical stamps even when a state online portal exists.',
    );
  }
  if (authorityExampleId === 'unsure') {
    caveats.push(
      'If you are unsure which authority holds the record, submit to the closest likely authority; under Section 6(3), it must transfer the request within 5 days of receipt.',
    );
  }
  if (effectiveProfile.type === 'ut' || tierId === 'ut') {
    caveats.push(
      'Union Territory Second Appeals generally lie with the Central Information Commission (CIC), while application fees follow the UT’s notified RTI Rules.',
    );
  }
  if (portalHealth.status !== 'verified') {
    caveats.push(`Portal source status is "${portalHealth.label}": ${portalHealth.reasons.join(' ')}`);
  }
  if (effectiveProfile.verificationStatus === 'conflicting') {
    caveats.push(effectiveProfile.gatewaySurchargeNote);
  }
  if (effectiveProfile.verificationStatus === 'unverified') {
    caveats.push('This State/UT is not individually verified in this catalog. Check the official directory link before paying any fee.');
  }

  return {
    selectedJurisdiction: selectedProfile,
    effectiveProfile,
    tierMeta,
    isCentralOverride,
    portalSource,
    portalHealth,
    ruleSource,
    ruleHealth,
    caveats,
  };
}

/**
 * Calculates applicable RTI application fee, BPL exemption status, delayed-reply
 * Section 7(6) free-information status, and additional copy/inspection fees.
 * Never invents missing state copy rates — reports them as null / unverified.
 */
export function evaluateFeeAndExemption({
  routing,
  isBpl = false,
  hasValidBplProof = false,
  isDelayedBeyondDeadline = false,
  pagesA3OrSmaller = 0,
  disksOrCds = 0,
  inspectionHours = 0,
  estimatedPostageInr = 0,
} = {}) {
  const inputValidation = validateFeeInputs({
    pagesA3OrSmaller,
    disksOrCds,
    inspectionHours,
    estimatedPostageInr,
  });
  if (!inputValidation.valid) {
    return {
      valid: false,
      errors: inputValidation.errors,
      applicationFeeInr: null,
      additionalFeesKnownInr: null,
      totalEstimatedInr: null,
      breakdown: [],
      exemptionSummary: '',
      warnings: [],
    };
  }

  const profile = routing?.effectiveProfile || JURISDICTION_PROFILES[0];
  const pages = Math.max(0, Math.floor(Number(pagesA3OrSmaller) || 0));
  const disks = Math.max(0, Math.floor(Number(disksOrCds) || 0));
  const hours = Math.max(0, Math.floor(Number(inspectionHours) || 0));
  const postage = Math.max(0, Number(estimatedPostageInr) || 0);

  const warnings = [];
  const breakdown = [];
  const bplQualified = Boolean(isBpl && hasValidBplProof);

  if (isBpl && !hasValidBplProof) {
    warnings.push(
      'BPL exemption requires attaching a valid government-issued BPL card/certificate copy. Without proof, the public authority may ask for the prescribed fee.',
    );
  }

  // Application fee
  let applicationFeeInr = profile.applicationFeeInr;
  if (bplQualified) {
    applicationFeeInr = 0;
    breakdown.push({
      label: 'Application fee (BPL Exempt — Sec 7(5) proviso)',
      amountInr: 0,
      verified: true,
      note: profile.bplRuleNote,
    });
  } else if (profile.applicationFeeInr === null) {
    breakdown.push({
      label: 'Application fee',
      amountInr: null,
      verified: false,
      note: 'Not verified for this State/UT — check official portal before paying.',
    });
  } else {
    breakdown.push({
      label: `Application fee (${profile.ruleSet})`,
      amountInr: profile.applicationFeeInr,
      verified: profile.verificationStatus === 'verified',
      note: profile.applicationFeeNote,
    });
  }

  // Additional copy/inspection/postal fees
  let additionalFeesKnownInr = 0;
  let hasUnverifiedAdditional = false;

  const addChargeRow = (label, qty, unitRate, note, waiveIfFree) => {
    if (qty <= 0) return;
    if (waiveIfFree) {
      breakdown.push({ label, amountInr: 0, verified: true, note: waiveIfFree });
      return;
    }
    if (unitRate === null || unitRate === undefined) {
      hasUnverifiedAdditional = true;
      breakdown.push({
        label,
        amountInr: null,
        verified: false,
        note: 'State/UT rate not verified in this catalog — do not assume Central Rule 4 rates apply.',
      });
      return;
    }
    const subtotal = qty * unitRate;
    additionalFeesKnownInr += subtotal;
    breakdown.push({ label, amountInr: subtotal, verified: true, note });
  };

  const freeReason = bplQualified
    ? 'Waived under BPL exemption (Section 7(5) proviso).'
    : isDelayedBeyondDeadline
      ? 'Waived because statutory reply deadline expired (Section 7(6) free information).'
      : '';

  addChargeRow(
    `Photocopies (A3/A4) × ${pages}`,
    pages,
    profile.copyRateA3Inr,
    profile.copyRateA3Inr !== null ? `₹${profile.copyRateA3Inr} per page (Central Rule 4(a)).` : '',
    freeReason,
  );
  addChargeRow(
    `CDs / Diskettes × ${disks}`,
    disks,
    profile.diskRateInr,
    profile.diskRateInr !== null ? `₹${profile.diskRateInr} per diskette/CD (Central Rule 4(c)).` : '',
    freeReason,
  );

  if (hours > 0) {
    if (freeReason) {
      breakdown.push({
        label: `Record inspection × ${hours} hr(s)`,
        amountInr: 0,
        verified: true,
        note: freeReason,
      });
    } else if (profile.inspectionFirstHourInr === null || profile.inspectionExtraHourInr === null) {
      hasUnverifiedAdditional = true;
      breakdown.push({
        label: `Record inspection × ${hours} hr(s)`,
        amountInr: null,
        verified: false,
        note: 'State/UT inspection fee not verified — check official portal.',
      });
    } else {
      const extraHours = Math.max(0, hours - 1);
      const fee = profile.inspectionFirstHourInr + extraHours * profile.inspectionExtraHourInr;
      additionalFeesKnownInr += fee;
      breakdown.push({
        label: `Record inspection × ${hours} hr(s)`,
        amountInr: fee,
        verified: true,
        note: 'First hour free; ₹5 for each subsequent hour or fraction (Central Rule 4(f)).',
      });
    }
  }

  if (postage > 0) {
    if (freeReason) {
      breakdown.push({
        label: `Postal charge (reported ₹${postage})`,
        amountInr: 0,
        verified: true,
        note: freeReason,
      });
    } else if (profile.postalThresholdInr === null) {
      hasUnverifiedAdditional = true;
      breakdown.push({
        label: `Postal charge (reported ₹${postage})`,
        amountInr: null,
        verified: false,
        note: 'State/UT postal threshold not verified — confirm with the PIO.',
      });
    } else {
      const chargeablePostage = Math.max(0, postage - profile.postalThresholdInr);
      additionalFeesKnownInr += chargeablePostage;
      breakdown.push({
        label: `Postal charge excess over ₹${profile.postalThresholdInr}`,
        amountInr: chargeablePostage,
        verified: true,
        note: `Under Central Rule 4, only actual postage above ₹${profile.postalThresholdInr} is charged.`,
      });
    }
  }

  if (isDelayedBeyondDeadline && !bplQualified) {
    warnings.push(
      'Section 7(6): If the PIO fails to respond within the statutory period, additional copy/inspection/postal fees cannot be demanded — information must be supplied free of charge. (The initial application fee is still required at filing unless BPL-exempt.)',
    );
  }
  if (profile.gatewaySurchargeNote && profile.verificationStatus === 'conflicting') {
    warnings.push(profile.gatewaySurchargeNote);
  }
  if (hasUnverifiedAdditional) {
    warnings.push(
      'One or more State/UT copy, inspection, or postal charges are unverified here and excluded from the numeric total. Check the official portal before paying.',
    );
  }

  const totalEstimatedInr =
    applicationFeeInr === null || hasUnverifiedAdditional
      ? null
      : applicationFeeInr + additionalFeesKnownInr;

  const exemptionSummary = bplQualified
    ? 'Eligible for full fee exemption (application fee + copy/inspection/postal charges) with valid BPL proof under Section 7(5) proviso.'
    : isDelayedBeyondDeadline
      ? 'Additional information supply fees are waived under Section 7(6) due to response delay beyond statutory limits.'
      : isBpl
        ? 'BPL exemption selected, but proof copy is not confirmed — attach valid BPL proof to claim exemption.'
        : 'Standard statutory fee applies unless another exemption is notified by the concerned authority.';

  return {
    valid: true,
    errors: [],
    bplQualified,
    applicationFeeInr,
    additionalFeesKnownInr: hasUnverifiedAdditional ? null : additionalFeesKnownInr,
    totalEstimatedInr,
    hasUnverifiedAdditional,
    breakdown,
    exemptionSummary,
    warnings,
  };
}

/**
 * Counts words and evaluates Central 500-word guideline + privacy hygiene.
 */
export function evaluateRequestText({
  text = '',
  effectiveProfile = JURISDICTION_PROFILES[0],
} = {}) {
  const cleaned = sanitizePlainText(text, { max: 10000 });
  const words = cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
  const sensitiveCategories = findSensitiveDataCategories(text);
  const guideline = effectiveProfile?.wordLimitGuideline || null;
  const exceedsGuideline = Boolean(guideline && words > guideline);

  return {
    words,
    guideline,
    exceedsGuideline,
    guidelineNote: guideline
      ? exceedsGuideline
        ? `Exceeds the ${guideline}-word Central guideline (${words} words). Under RTI Rules, 2012 Rule 3, an application cannot be rejected solely for exceeding 500 words, though concise questions get clearer replies.`
        : `Within the ${guideline}-word Central guideline (${words}/${guideline} words).`
      : `State-specific word limits are not verified for ${effectiveProfile?.name || 'this jurisdiction'}; keeping requests concise (around 500 words or fewer) is good practice.`,
    sensitiveCategories,
    hasSensitiveData: sensitiveCategories.length > 0,
  };
}

/**
 * Filters the RTI request document checklist dynamically for BPL & life/liberty.
 */
export function buildRequestChecklist({ isBpl = false, isLifeOrLiberty = false } = {}) {
  return REQUEST_DOCUMENT_CHECKLIST.filter((item) => {
    if (item.category === 'all') return true;
    if (item.category === 'bpl') return isBpl;
    if (item.category === 'non_bpl') return !isBpl;
    if (item.category === 'life_liberty') return isLifeOrLiberty;
    return false;
  });
}

/**
 * Computes non-binding statutory RTI & First Appeal timelines under Sections
 * 5(2), 6(3), 7(1), 7(2), 7(6), 19(1), and 19(6) of the RTI Act, 2005.
 */
export function calculateRtiAndAppealTimelines({
  filingDate = '',
  filedViaApio = false,
  isLifeOrLiberty = false,
  transferDate = '',
  responseDate = '',
  outcome = 'pending',
  referenceDate = GUIDE_META.referenceDate,
} = {}) {
  const validation = validateTrackingInput({
    filingDate,
    responseDate,
    transferDate,
    outcome,
  });
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, milestones: null };
  }

  const transferDeadline = addCalendarDays(filingDate, 5);
  const replyWindowDays = isLifeOrLiberty ? 2 : 30 + (filedViaApio ? 5 : 0);
  const replyDeadlineLabel = isLifeOrLiberty
    ? '48 hours (approx. 2 calendar days; Section 7(1) proviso)'
    : filedViaApio
      ? '35 calendar days (30 + 5 days APIO; Sections 5(2) & 7(1))'
      : '30 calendar days (Section 7(1))';

  // If transferred under Sec 6(3), receiving PIO counts from receipt; we show both transparently
  const effectiveBaseDate = transferDate && transferDate >= filingDate ? transferDate : filingDate;
  const replyDeadlineDate = addCalendarDays(effectiveBaseDate, replyWindowDays);

  const appealAnchorDate =
    responseDate && outcome !== 'no_response_deemed_refusal' ? responseDate : replyDeadlineDate;
  const firstAppealDeadlineDate = addCalendarDays(appealAnchorDate, 30);
  const faaTarget30Date = addCalendarDays(referenceDate, 30);
  const faaMax45Date = addCalendarDays(referenceDate, 45);

  const daysSinceFiling = diffCalendarDays(filingDate, referenceDate);
  const isOverdue =
    !responseDate &&
    daysSinceFiling !== null &&
    diffCalendarDays(replyDeadlineDate, referenceDate) > 0;
  const daysPastAppealWindow =
    isValidIsoDate(referenceDate) && isValidIsoDate(firstAppealDeadlineDate)
      ? diffCalendarDays(firstAppealDeadlineDate, referenceDate)
      : 0;
  const needsCondonation =
    (isOverdue || Boolean(responseDate)) && daysPastAppealWindow > 0;

  const transferDelayed =
    Boolean(transferDate) && diffCalendarDays(filingDate, transferDate) > 5;

  const nextAction = isOverdue || outcome === 'no_response_deemed_refusal'
    ? 'Reply window appears elapsed (deemed refusal under Section 7(2)). Prepare a First Appeal under Section 19(1) and note Section 7(6) free-information entitlement.'
    : outcome === 'fee_demand_received'
      ? 'Review the additional fee notice against your jurisdiction’s rules (and BPL / Section 7(6) exemptions). Pay only verified amounts or file a First Appeal if excessive.'
      : outcome === 'partial_or_unsatisfactory' || outcome === 'rejected'
        ? 'Prepare a First Appeal under Section 19(1) within 30 days of receiving the PIO decision.'
        : 'Log any transfer notice (Sec 6(3)), fee notice (Sec 7(3)), or PIO reply with its official receipt date. No live portal status is fetched automatically.';

  return {
    valid: true,
    errors: [],
    milestones: {
      filingDate,
      transferDeadline,
      transferDate: transferDate || null,
      transferDelayed,
      replyWindowDays,
      replyDeadlineLabel,
      replyDeadlineDate,
      appealAnchorDate,
      firstAppealDeadlineDate,
      faaTarget30Date,
      faaMax45Date,
      isOverdue,
      freeInfoEligibleSec7_6: isOverdue || outcome === 'no_response_deemed_refusal',
      needsCondonation,
      daysPastAppealWindow: Math.max(0, daysPastAppealWindow),
      nextAction,
      disclaimer:
        'Non-binding calendar estimate only. Postal transit, public holidays, APIO forwarding, and Section 6(3) transfer receipt dates can shift statutory deadlines.',
    },
  };
}

/**
 * Generates a structured, redacted RTI Request draft (offline text only).
 */
export function buildRtiRequestDraft({
  routing,
  feeResult,
  questionsText = '',
  isBpl = false,
  isLifeOrLiberty = false,
} = {}) {
  const profile = routing?.effectiveProfile || JURISDICTION_PROFILES[0];
  const safeQuestions = redactGuideText(questionsText || '[List specific numbered questions here — avoid personal IDs.]');
  const feeLine = isBpl
    ? 'Fee Exemption Claimed: Below Poverty Line (BPL) — attach valid BPL card/certificate copy under Section 7(5) proviso.'
    : profile.applicationFeeInr !== null
      ? `Prescribed Application Fee: ₹${profile.applicationFeeInr} (${profile.ruleSet}) — attach payment proof.`
      : 'Prescribed Application Fee: Verify current State/UT rule before submission.';

  const lines = [
    '=== DRAFT RTI APPLICATION (OFFLINE PREPARATION ONLY — NOT FILED) ===',
    `Jurisdiction: ${profile.name} (${profile.ruleSet})`,
    `Authority Tier: ${routing?.tierMeta?.labelEn || 'Public Authority'}`,
    `Official Portal: ${routing?.portalSource?.sourceUrl || 'Verify on india.gov.in'}`,
    `Last Verified: ${profile.lastVerifiedDate || 'Unverified'}`,
    '',
    'To,',
    'The Public Information Officer (CPIO / SPIO / PIO),',
    '[Insert Exact Name & Office Address of the Public Authority]',
    '',
    `Subject: Request for information under Section 6(1) of the Right to Information Act, 2005${isLifeOrLiberty ? ' [URGENT: Life or Liberty — Section 7(1) 48-hour proviso]' : ''}`,
    '',
    'Sir/Madam,',
    'Please provide the following information regarding existing official records:',
    safeQuestions,
    '',
    feeLine,
    feeResult?.exemptionSummary ? `Fee Note: ${feeResult.exemptionSummary}` : '',
    '',
    'Place & Date: [Insert offline before submitting]',
    'Applicant Name & Address for Reply: [Insert offline — do not type personal IDs into this web tool]',
    '',
    'Note: Civic Help Setu is an independent informational tool. Review and submit through official channels only.',
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''));

  return lines.join('\n');
}

/**
 * Generates a structured, redacted First Appeal draft under Section 19(1).
 */
export function buildFirstAppealDraft({
  routing,
  timelines,
  selectedGroundIds = [],
  summaryNotes = '',
  checkedChecklistIds = [],
} = {}) {
  const profile = routing?.effectiveProfile || JURISDICTION_PROFILES[0];
  const grounds = FIRST_APPEAL_GROUNDS.filter((g) => selectedGroundIds.includes(g.id));
  const safeNotes = redactGuideText(summaryNotes || '[Describe missing items or grievance briefly without personal IDs.]');
  const attachedDocs = FIRST_APPEAL_CHECKLIST.filter((c) => checkedChecklistIds.includes(c.id));

  const lines = [
    '=== DRAFT FIRST APPEAL — SECTION 19(1), RTI ACT, 2005 (OFFLINE ONLY) ===',
    `Jurisdiction: ${profile.name} (${profile.ruleSet})`,
    `Appellate Body: ${profile.appellateBody}`,
    `Official Source: ${routing?.portalSource?.sourceUrl || 'Verify on india.gov.in'}`,
    `Last Verified: ${profile.lastVerifiedDate || 'Unverified'}`,
    '',
    'To,',
    'The First Appellate Authority (FAA),',
    '[Insert Designation & Address of the FAA — senior to the PIO]',
    '',
    'Subject: First Appeal under Section 19(1) of the Right to Information Act, 2005',
    '',
    '1. Filing Date (logged): ' + (timelines?.filingDate || '[Enter date offline]'),
    '2. Estimated PIO Reply Deadline: ' + (timelines?.replyDeadlineDate || '[Not computed]'),
    '3. Estimated 30-Day Appeal Window Ends: ' + (timelines?.firstAppealDeadlineDate || '[Not computed]'),
    timelines?.needsCondonation
      ? `4. Delay Condonation Notice: Past estimated 30-day window by ~${timelines.daysPastAppealWindow} day(s) — add factual sufficient cause for delay.`
      : '4. Timeliness: Within estimated 30-day calendar window (non-binding estimate).',
    '',
    'Grounds of Appeal:',
    ...(grounds.length > 0
      ? grounds.map((g, i) => `  ${i + 1}. ${g.label} [${g.statutoryRef}]`)
      : ['  [Select one or more statutory grounds before finalizing.]']),
    '',
    timelines?.freeInfoEligibleSec7_6
      ? 'Section 7(6) Note: Request that information be supplied free of charge due to non-response within the statutory period.'
      : '',
    'Facts & Relief Sought (Redacted Notes):',
    safeNotes,
    '',
    'Checklist Items Prepared Offline:',
    ...(attachedDocs.length > 0
      ? attachedDocs.map((d) => `  [x] ${d.label}`)
      : ['  [ ] Attach original RTI, fee/BPL proof, filing proof, and PIO reply (if any).']),
    '',
    'Note: Do not paste Aadhaar, PAN, BPL numbers, phone numbers, or bank details here. Civic Help Setu does not file appeals or guarantee outcomes.',
  ].filter(Boolean);

  return lines.join('\n');
}

/**
 * Returns structured Central vs State comparison rows with source provenance.
 */
export function compareCentralVsStateRules(
  jurisdictionId = 'maharashtra',
  sources = OFFICIAL_SOURCES,
) {
  const central = JURISDICTION_PROFILES.find((j) => j.id === 'central');
  const selected =
    JURISDICTION_PROFILES.find((j) => j.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((j) => j.id === 'other_state_ut');

  const sourceFor = (id) => sources.find((s) => s.id === id);

  return {
    central,
    selected,
    rows: [
      {
        rule: 'Application fee',
        centralValue: `₹${central.applicationFeeInr} (Rule 3, RTI Rules 2012)`,
        selectedValue:
          selected.applicationFeeInr !== null
            ? `₹${selected.applicationFeeInr}${selected.verificationStatus === 'stale' ? ' (stale — re-verify)' : ''}`
            : 'Not verified — check official portal',
        sourceUrl: sourceFor(selected.portalSourceId)?.sourceUrl || '',
        lastVerifiedDate: selected.lastVerifiedDate || 'Unverified',
      },
      {
        rule: 'BPL fee exemption',
        centralValue: '100% exempt with valid BPL proof (Sec 7(5) & Rule 5)',
        selectedValue: 'Exempt with valid BPL proof (Sec 7(5) proviso); confirm state proof format',
        sourceUrl: sourceFor('src-rti-act-2005')?.sourceUrl || '',
        lastVerifiedDate: '2026-12-29',
      },
      {
        rule: 'Photocopy fee (A3/A4)',
        centralValue: '₹2 per page (Rule 4(a))',
        selectedValue:
          selected.copyRateA3Inr !== null
            ? `₹${selected.copyRateA3Inr} per page`
            : 'Not verified — check state RTI rules',
        sourceUrl: sourceFor(selected.portalSourceId)?.sourceUrl || '',
        lastVerifiedDate: selected.lastVerifiedDate || 'Unverified',
      },
      {
        rule: 'Inspection of records',
        centralValue: 'Free first hour; ₹5 per extra hour (Rule 4(f))',
        selectedValue:
          selected.inspectionFirstHourInr !== null
            ? `First hour ₹${selected.inspectionFirstHourInr}; extra ₹${selected.inspectionExtraHourInr}/hr`
            : 'Not verified — check state RTI rules',
        sourceUrl: sourceFor(selected.portalSourceId)?.sourceUrl || '',
        lastVerifiedDate: selected.lastVerifiedDate || 'Unverified',
      },
      {
        rule: '500-word guideline',
        centralValue: 'Ordinarily ≤500 words; cannot reject solely for exceeding (Rule 3)',
        selectedValue:
          selected.wordLimitGuideline !== null
            ? `≤${selected.wordLimitGuideline} words (not a sole rejection ground)`
            : 'Not verified — concise questions recommended',
        sourceUrl: sourceFor(selected.ruleSourceId)?.sourceUrl || '',
        lastVerifiedDate: selected.lastVerifiedDate || 'Unverified',
      },
      {
        rule: 'First Appeal fee',
        centralValue: '₹0 (No fee under Central Rules)',
        selectedValue: selected.firstAppealFeeVerified
          ? `₹${selected.firstAppealFeeInr}`
          : 'Not verified — check state rules (some states use court-fee stamps)',
        sourceUrl: sourceFor(selected.portalSourceId)?.sourceUrl || '',
        lastVerifiedDate: selected.lastVerifiedDate || 'Unverified',
      },
      {
        rule: 'Response & First Appeal deadlines',
        centralValue: '30d reply / 48h life & liberty / 30d appeal / 30–45d disposal',
        selectedValue: 'Same RTI Act, 2005 statutory core (Sections 7 & 19)',
        sourceUrl: sourceFor('src-rti-act-2005')?.sourceUrl || '',
        lastVerifiedDate: '2026-12-29',
      },
    ],
  };
}

/**
 * Applies an administrator source maintenance update in local preview memory
 * (never mutates server data or catalog constants). Returns updated source list
 * plus a sanitized audit log entry suitable for a GitHub issue or PR.
 */
export function applyAdminSourceUpdate(currentSources = OFFICIAL_SOURCES, updateInput = {}) {
  const validation = validateAdminSourceUpdate(updateInput);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      sources: currentSources,
      auditEntry: null,
    };
  }

  const target = currentSources.find((s) => s.id === updateInput.sourceId);
  if (!target) {
    return {
      ok: false,
      errors: [`Source record "${updateInput.sourceId}" was not found.`],
      sources: currentSources,
      auditEntry: null,
    };
  }

  const nextStateMap = {
    reverify: 'verified',
    update_url: 'verified',
    flag_conflicting: 'conflicting',
    flag_expired: 'expired',
    flag_unavailable: 'unavailable',
    flag_stale: 'stale',
  };

  const nextFreshness = nextStateMap[updateInput.action];
  const nextUrl =
    updateInput.action === 'flag_unavailable'
      ? ''
      : updateInput.proposedUrl
        ? updateInput.proposedUrl.trim()
        : target.sourceUrl;

  if (nextFreshness === 'verified' && !nextUrl) {
    return {
      ok: false,
      errors: ['Cannot mark a source as verified without an official HTTPS .gov.in or .nic.in URL.'],
      sources: currentSources,
      auditEntry: null,
    };
  }

  const cleanNote = redactGuideText(updateInput.note, { max: 1000 });
  const updatedRecord = {
    ...target,
    sourceUrl: nextUrl,
    freshnessState: nextFreshness,
    lastVerifiedDate: updateInput.reviewDate.trim(),
    covers: `${target.covers} [Admin review ${updateInput.reviewDate.trim()}: ${cleanNote}]`,
  };

  const sources = currentSources.map((s) => (s.id === target.id ? updatedRecord : s));
  const auditEntry = {
    id: `audit-${target.id}-${Date.now()}`,
    sourceId: target.id,
    title: target.title,
    action: updateInput.action,
    previousState: target.freshnessState,
    newState: nextFreshness,
    previousUrl: target.sourceUrl,
    newUrl: nextUrl,
    reviewDate: updateInput.reviewDate.trim(),
    note: cleanNote,
    persistedToServer: false,
  };

  return { ok: true, errors: [], sources, auditEntry };
}

/**
 * Builds a sanitized JSON export for citizen drafts or admin audit review.
 */
export function buildExportJson(payload) {
  const safe = redactDraftObject({
    exportedBy: 'Civic Help Setu — RTI Fee Exemption & First Appeal Assistant (#7306)',
    independentNotice: GUIDE_META.disclaimerEn,
    ruleVersion: GUIDE_META.ruleVersion,
    referenceDate: GUIDE_META.referenceDate,
    data: payload,
  });
  return JSON.stringify(safe, null, 2);
}

/**
 * Builds a formula-safe CSV of official sources & freshness statuses.
 */
export function buildSourcesCsv(sources = OFFICIAL_SOURCES, referenceDate = GUIDE_META.referenceDate) {
  const headers = [
    'ID',
    'Title',
    'Jurisdiction',
    'Authority',
    'Tier',
    'Status',
    'Last Verified',
    'Rule Version',
    'Data Kind',
    'Official URL',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const src of sources) {
    const evalStatus = evaluateSourceStatus(src, referenceDate);
    rows.push(
      [
        src.id,
        src.title,
        src.jurisdiction,
        src.authority,
        src.tier,
        evalStatus.label,
        src.lastVerifiedDate || 'Unverified',
        src.ruleVersion,
        src.dataKind,
        src.sourceUrl || 'Unavailable',
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}
