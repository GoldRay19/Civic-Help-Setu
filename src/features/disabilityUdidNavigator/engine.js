/**
 * Pure branching, jurisdiction routing, freshness audit, document variant selection,
 * appeal window calculation, and privacy-safe export logic (#7271).
 */

import {
  CARD_STATUSES,
  CENTRAL_VS_STATE_MATRIX,
  DOCUMENT_VARIANTS,
  GUIDE_META,
  JOURNEYS,
  OFFICIAL_SOURCES,
  PERCENTAGE_BANDS,
  STATE_PROFILES,
} from './catalog.js';
import { escapeCsvCell, redactNavigatorText, safeOfficialHttpsUrl } from './privacy.js';
import { isValidIsoDate, validateNavigatorInput } from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseUtcMidnight(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates source freshness and data transparency status relative to referenceDate.
 */
export function evaluateSourceFreshness(source, referenceDate = GUIDE_META.referenceDate) {
  if (!source || typeof source !== 'object') {
    return { status: 'unverified', ageDays: null, needsReview: true, reason: 'Missing source record.' };
  }
  if (source.dataStatus === 'conflicting') {
    return { status: 'conflicting', ageDays: null, needsReview: true, reason: 'Local practice or secondary notes conflict with written guidance.' };
  }
  if (source.dataStatus === 'expired') {
    return { status: 'expired', ageDays: null, needsReview: true, reason: 'Superseded or expired official reference.' };
  }
  if (source.dataStatus === 'unavailable') {
    return { status: 'unavailable', ageDays: null, needsReview: true, reason: 'Live official data feed is unavailable offline.' };
  }
  if (source.dataStatus === 'unverified') {
    return { status: 'unverified', ageDays: null, needsReview: true, reason: 'Official HTTPS link or rule could not be independently verified.' };
  }
  const safeUrl = safeOfficialHttpsUrl(source.url);
  if (!safeUrl) {
    return { status: 'unavailable', ageDays: null, needsReview: true, reason: 'Official HTTPS URL missing or invalid.' };
  }
  if (!source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return { status: 'unverified', ageDays: null, needsReview: true, reason: 'Missing or invalid last-verified date.' };
  }
  const refMs = parseUtcMidnight(referenceDate);
  const verMs = parseUtcMidnight(source.lastVerifiedDate);
  if (refMs === null || verMs === null) {
    return { status: 'unverified', ageDays: null, needsReview: true, reason: 'Unable to compute verification age.' };
  }
  const ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);
  if (ageDays > GUIDE_META.staleThresholdDays) {
    return {
      status: 'stale',
      ageDays,
      needsReview: true,
      reason: `Last verified ${ageDays} days ago (exceeds ${GUIDE_META.staleThresholdDays}-day review threshold).`,
    };
  }
  return {
    status: 'active',
    ageDays: Math.max(0, ageDays),
    needsReview: false,
    reason: ageDays >= 0 ? `Verified ${ageDays} day(s) ago.` : 'Scheduled future verification date — double check.',
  };
}

/**
 * Returns a state profile object, falling back cleanly to OTHER when unknown.
 */
export function getStateProfile(stateCode) {
  return (
    STATE_PROFILES.find((s) => s.code === stateCode) ||
    STATE_PROFILES.find((s) => s.code === 'OTHER')
  );
}

/**
 * Finds an official source record by ID.
 */
export function getSourceById(sourceId) {
  return OFFICIAL_SOURCES.find((s) => s.id === sourceId) || null;
}

/**
 * Computes the Section 59(1) 90-day statutory appeal window from a Form-VIII rejection date.
 * Never fabricates a date if input is missing or invalid.
 */
export function calculateAppealWindow(rejectionDate, referenceDate = GUIDE_META.referenceDate) {
  if (!rejectionDate || !String(rejectionDate).trim()) {
    return {
      state: 'missing_date',
      summary: 'Enter the date shown on your Form-VIII rejection notice to estimate the 90-day appeal window.',
      deadlineDate: null,
      daysRemaining: null,
      sourceId: 'src-rpwd-amendment-2024',
    };
  }
  const rejMs = parseUtcMidnight(rejectionDate);
  const refMs = parseUtcMidnight(referenceDate);
  if (rejMs === null || refMs === null) {
    return {
      state: 'invalid_date',
      summary: 'Invalid date format. Use YYYY-MM-DD (for example, 2026-11-15).',
      deadlineDate: null,
      daysRemaining: null,
      sourceId: 'src-rpwd-amendment-2024',
    };
  }
  if (rejMs > refMs) {
    return {
      state: 'future_date',
      summary: 'The rejection date is in the future relative to the guide reference date. Double-check the date on your Form-VIII notice.',
      deadlineDate: null,
      daysRemaining: null,
      sourceId: 'src-rpwd-amendment-2024',
    };
  }
  const deadlineMs = rejMs + 90 * MS_PER_DAY;
  const deadlineIso = new Date(deadlineMs).toISOString().slice(0, 10);
  const daysRemaining = Math.floor((deadlineMs - refMs) / MS_PER_DAY);
  if (daysRemaining < 0) {
    return {
      state: 'past_window',
      summary: `Estimated 90-day window ended on ${deadlineIso} (${Math.abs(daysRemaining)} day(s) ago). Confirm with the State Appellate Authority whether delay condonation is permitted.`,
      deadlineDate: deadlineIso,
      daysRemaining,
      sourceId: 'src-rpwd-amendment-2024',
    };
  }
  return {
    state: daysRemaining <= 15 ? 'urgent' : 'within_window',
    summary: `Estimated 90-day statutory appeal deadline: ${deadlineIso} (${daysRemaining} day(s) remaining from ${referenceDate}). Verify exact computation rules with the Appellate Authority.`,
    deadlineDate: deadlineIso,
    daysRemaining,
    sourceId: 'src-rpwd-amendment-2024',
  };
}

/**
 * Selects relevant document variants based on journey, disability scope, band, minor, and legacy status.
 */
export function getDocumentVariants({
  journey = 'fresh_assessment',
  disabilityScope = 'unsure',
  percentageBand = 'unknown',
  isMinor = false,
  hasLegacyCert = false,
} = {}) {
  return DOCUMENT_VARIANTS.filter((doc) => {
    if (doc.id === 'form_v' && disabilityScope === 'multiple') return false;
    if (doc.id === 'form_vi' && disabilityScope === 'single') return false;
    if (doc.category === 'card_band') {
      if (percentageBand !== 'unknown') return doc.band === percentageBand;
      return doc.appliesTo.includes(journey);
    }
    if (doc.id === 'minor_guardian_variant') {
      return Boolean(isMinor);
    }
    if (doc.id === 'legacy_paper_cert') {
      return Boolean(hasLegacyCert) || journey === 'udid_enrolment';
    }
    return doc.appliesTo.includes(journey);
  });
}

/**
 * Generates an actionable, plain-language checklist tailored to the selected journey & states.
 */
export function buildChecklist(input = {}) {
  const {
    journey = 'fresh_assessment',
    originStateCode = 'MH',
    destinationStateCode = 'KA',
    cardStatus = 'none',
    isMinor = false,
    hasLegacyCert = false,
  } = input;

  const origin = getStateProfile(originStateCode);
  const destination = getStateProfile(destinationStateCode);
  const items = [];

  if (journey === 'fresh_assessment') {
    items.push(
      { id: 'fa_swavlamban', group: 'Central Portal', text: 'Create an account directly on swavlambancard.gov.in (do not share OTPs or credentials with third-party sites).' },
      { id: 'fa_form_iv', group: 'Application', text: 'Prepare Form-IV details matching your primary identity and address proof to prevent later spelling mismatches.' },
      { id: 'fa_board', group: `${origin.name} Medical Board`, text: `Confirm which notified hospital or authority (${origin.medicalBoardLabel}) is mapped to your district on the portal.` },
      { id: 'fa_records', group: 'Clinical Records', text: 'Carry relevant treating-doctor records to the in-person assessment under the March 2024 notified guidelines (never upload them here).' },
      { id: 'fa_ack', group: 'Tracking', text: 'Save your official enrolment/acknowledgement receipt and check whether the issued certificate is Permanent or Temporary.' },
    );
  } else if (journey === 'udid_enrolment') {
    items.push(
      { id: 'ue_legacy', group: 'Existing Record', text: 'Keep your existing state paper certificate ready to verify issuing hospital, date, and permanent vs. temporary status.' },
      { id: 'ue_portal', group: 'Central Portal', text: 'Select the existing-certificate / UDID enrolment workflow on swavlambancard.gov.in rather than creating duplicate profiles.' },
      { id: 'ue_match', group: 'Data Alignment', text: 'Ensure name, date of birth, and address match your primary ID proof before submitting for district verification.' },
      { id: 'ue_reassess', group: `${origin.name} Verification`, text: 'Confirm with the mapped district authority whether your legacy certificate needs a fresh medical assessment or only record digitization.' },
    );
  } else if (journey === 'renewal') {
    items.push(
      { id: 'rn_expiry', group: 'Validity Check', text: 'Check the exact expiry / reassessment date printed on your temporary disability certificate or UDID card.' },
      { id: 'rn_login', group: 'Central Portal', text: 'Log into swavlambancard.gov.in and choose the Renewal workflow so your existing UDID history stays linked.' },
      { id: 'rn_records', group: 'Updated Records', text: 'Gather updated specialist/medical evaluation documents required under the 12 March 2024 assessment guidelines.' },
      { id: 'rn_board', group: `${origin.name} Medical Board`, text: `Confirm reassessment schedule directly with ${origin.medicalBoardLabel}; do not rely on unverified camp dates.` },
    );
  } else if (journey === 'correction') {
    items.push(
      { id: 'cr_field', group: 'Discrepancy Audit', text: 'List the exact field mismatch (spelling, DOB, guardian name, address, or mobile) compared with your primary identity proof.' },
      { id: 'cr_portal', group: 'Central Portal', text: 'Use the Update Profile / Correction Request workflow on swavlambancard.gov.in and retain the acknowledgement ID.' },
      { id: 'cr_proof', group: 'Supporting Proof', text: 'Attach self-attested identity/address proof only on the official government portal (never send documents to unofficial agents).' },
      { id: 'cr_verify', group: `${origin.name} Verification`, text: 'Track verification by the district authority and re-download the updated e-UDID PDF once approved.' },
    );
  } else if (journey === 'cross_state_move') {
    items.push(
      { id: 'cs_validity', group: 'Pan-India Validity (Central)', text: 'Carry your existing e-UDID card and statutory certificate (Form-V/VI). Under Section 58(3), RPwD Act 2016, a valid card has pan-India validity.' },
      { id: 'cs_address', group: 'Central Portal Update', text: `Update your current residential address from ${origin.name} to ${destination.name} via the Swavlamban profile update workflow.` },
      { id: 'cs_legacy', group: 'Origin Record Status', text: hasLegacyCert || cardStatus === 'legacy_state_paper' ? `Since you hold a legacy ${origin.name} paper certificate, prioritize digitizing it into a national e-UDID card so ${destination.name} offices can verify it online.` : 'Confirm whether your card is permanent or temporary (if expiring soon, plan reassessment in your destination district).' },
      { id: 'cs_destination_board', group: `${destination.name} Medical Board`, text: `Only expect a fresh medical reassessment in ${destination.name} (${destination.medicalBoardLabel}) if your certificate is temporary/expired or you request a reassessment — ask for written grounds if a valid permanent UDID is refused.` },
      { id: 'cs_state_schemes', group: `${destination.name} State Schemes`, text: `Check ${destination.name}-specific welfare pensions, bus passes, and housing rules separately; pan-India UDID validity does not automatically override state residency criteria.` },
    );
  } else if (journey === 'appeal_rejection') {
    items.push(
      { id: 'ap_form_viii', group: 'Rejection Record', text: 'Obtain the written Form-VIII rejection intimation (required within 1 month of decision under Rule 18(5)) listing reasons for rejection.' },
      { id: 'ap_90day', group: 'Statutory Deadline', text: 'Count 90 days from the Form-VIII rejection notification date under Section 59(1), RPwD Act 2016.' },
      { id: 'ap_forum', group: `${origin.name} Appellate Authority`, text: `Confirm the notified filing channel with ${origin.appellateBodyHint}. Save a dated acknowledgement receipt.` },
      { id: 'ap_escalate', group: 'Parallel Rights Check', text: 'If the grievance involves a Central Govt/PSU body, review CCPD (ccpdcourt.gov.in). Administrative grievances on CPGRAMS do not pause a 90-day statutory appeal.' },
    );
  }

  if (isMinor) {
    items.push({
      id: 'opt_minor',
      group: 'Minor / Guardian Variant',
      text: 'Verify parent/guardian proof requirements and note any temporary reassessment date applicable to growing children.',
    });
  }

  if (cardStatus === 'udid_temporary_expired') {
    items.push({
      id: 'opt_expired',
      group: 'Expired Certificate Alert',
      text: 'Your certificate is marked expired — local authorities may require renewal/reassessment before continuing benchmark-dependent benefits.',
    });
  }

  return items;
}

/**
 * Main jurisdiction router: returns central rules, origin/destination state profiles,
 * portability guidance, freshness warnings, document variants, appeal window, and checklist.
 */
export function routeJurisdiction(input = {}, referenceDate = GUIDE_META.referenceDate) {
  const validation = validateNavigatorInput(input);
  const journey = JOURNEYS.find((j) => j.id === input.journey) || JOURNEYS[0];
  const originState = getStateProfile(input.originStateCode);
  const destinationState =
    input.journey === 'cross_state_move' ? getStateProfile(input.destinationStateCode) : null;

  const originSource = getSourceById(originState.localPortalSourceId);
  const destinationSource = destinationState ? getSourceById(destinationState.localPortalSourceId) : null;

  const freshnessWarnings = [];
  if (originSource) {
    const check = evaluateSourceFreshness(originSource, referenceDate);
    if (check.needsReview) {
      freshnessWarnings.push({
        sourceId: originSource.id,
        title: originSource.title,
        jurisdiction: originSource.jurisdiction,
        ...check,
      });
    }
  }
  if (destinationSource && (!originSource || destinationSource.id !== originSource.id)) {
    const check = evaluateSourceFreshness(destinationSource, referenceDate);
    if (check.needsReview) {
      freshnessWarnings.push({
        sourceId: destinationSource.id,
        title: destinationSource.title,
        jurisdiction: destinationSource.jurisdiction,
        ...check,
      });
    }
  }

  const portabilitySummary =
    input.journey === 'cross_state_move'
      ? {
          panIndiaRule:
            'Under Section 58(3) of the RPwD Act, 2016, a valid UDID card / statutory disability certificate is valid across all States and Union Territories.',
          requiresNewAssessment:
            input.cardStatus === 'udid_temporary_expired' ||
            input.cardStatus === 'none'
              ? 'likely'
              : input.cardStatus === 'legacy_state_paper' ||
                  input.cardStatus === 'udid_temporary_active'
                ? 'conditional'
                : 'no_unless_disputed_or_reassessed',
          explanation:
            input.cardStatus === 'udid_permanent'
              ? `Moving from ${originState.name} to ${destinationState.name} does NOT invalidate a permanent national UDID card. Update your address on Swavlamban and check ${destinationState.name} residency rules only for state-funded schemes.`
              : input.cardStatus === 'udid_temporary_expired'
                ? `Because your temporary card/certificate is expired, ${destinationState.name} medical authorities will generally require renewal/reassessment under the March 2024 guidelines.`
                : input.cardStatus === 'legacy_state_paper'
                  ? `You hold a legacy ${originState.name} paper certificate. Digitizing into a national e-UDID card on Swavlamban reduces verification friction in ${destinationState.name}.`
                  : input.cardStatus === 'udid_temporary_active'
                    ? `Your temporary UDID remains valid until its printed expiry date. Update your address and plan your next reassessment in ${destinationState.name} before expiry.`
                    : `Review ${originState.name} and ${destinationState.name} medical-board procedures carefully and verify current validity status on swavlambancard.gov.in.`,
        }
      : null;

  const appealWindow =
    input.journey === 'appeal_rejection' || input.cardStatus === 'rejected_form_viii'
      ? calculateAppealWindow(input.rejectionDate, referenceDate)
      : null;

  const checklist = buildChecklist({
    ...input,
    originStateCode: originState.code,
    destinationStateCode: destinationState ? destinationState.code : originState.code,
  });

  const documentVariants = getDocumentVariants(input);

  return {
    validation,
    journey,
    originState,
    destinationState,
    originSource,
    destinationSource,
    centralVsState: CENTRAL_VS_STATE_MATRIX,
    portabilitySummary,
    appealWindow,
    checklist,
    documentVariants,
    freshnessWarnings,
    cardStatusLabel:
      (CARD_STATUSES.find((c) => c.id === input.cardStatus) || CARD_STATUSES[0]).label,
    percentageBandLabel:
      (PERCENTAGE_BANDS.find((b) => b.id === input.percentageBand) || PERCENTAGE_BANDS[0]).label,
  };
}

/**
 * Generates a privacy-safe plain-text preparation summary (no personal IDs or uploads).
 */
export function buildPreparationSummary(result, checkedItems = {}) {
  const lines = [
    'DISABILITY CERTIFICATE & UDID CROSS-STATE SERVICE NAVIGATOR',
    `Independent Informational Guide (Issue #${GUIDE_META.issue}) — NOT a government application`,
    `Rule version: ${GUIDE_META.ruleVersion} | Reference date: ${GUIDE_META.referenceDate}`,
    '',
    `Journey: ${result.journey.label}`,
    `Origin / Current State or UT: ${result.originState.name}`,
  ];
  if (result.destinationState) {
    lines.push(`Destination State or UT: ${result.destinationState.name}`);
  }
  lines.push(
    `Card / Certificate Status: ${result.cardStatusLabel}`,
    `Percentage Band: ${result.percentageBandLabel}`,
    '',
    'CHECKLIST (Local Preparation Only)',
  );
  for (const item of result.checklist) {
    const mark = checkedItems[item.id] ? '[x]' : '[ ]';
    lines.push(`${mark} (${item.group}) ${item.text}`);
  }
  if (result.appealWindow) {
    lines.push('', 'SECTION 59 APPEAL CHECK', result.appealWindow.summary);
  }
  if (result.freshnessWarnings.length > 0) {
    lines.push('', 'SOURCE FRESHNESS WARNINGS');
    for (const warn of result.freshnessWarnings) {
      lines.push(`- [${warn.status.toUpperCase()}] ${warn.title}: ${warn.reason}`);
    }
  }
  lines.push(
    '',
    'SAFEGUARDS',
    'Do not enter Aadhaar, UDID numbers, OTPs, passwords, medical reports, or bank details.',
    'Always verify rules, fees, and timelines directly on swavlambancard.gov.in and official state portals.',
  );
  return redactNavigatorText(lines.join('\n'), { max: 8000, multiline: true });
}

/**
 * Exports checklist items as JSON string (privacy-safe).
 */
export function exportChecklistJson(result, checkedItems = {}) {
  const payload = {
    meta: {
      guide: 'Disability Certificate & UDID Cross-State Service Navigator',
      issue: GUIDE_META.issue,
      ruleVersion: GUIDE_META.ruleVersion,
      referenceDate: GUIDE_META.referenceDate,
      affiliationDisclaimer: 'Independent informational guide; not affiliated with any government agency.',
    },
    journey: result.journey.id,
    originState: result.originState.code,
    destinationState: result.destinationState ? result.destinationState.code : null,
    checklist: result.checklist.map((item) => ({
      id: item.id,
      group: item.group,
      checked: Boolean(checkedItems[item.id]),
      step: item.text,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Exports checklist items as CSV string with formula-injection neutralization.
 */
export function exportChecklistCsv(result, checkedItems = {}) {
  const header = ['Done', 'Group', 'Step', 'Journey', 'Origin State', 'Destination State'];
  const rows = result.checklist.map((item) => [
    checkedItems[item.id] ? 'Yes' : 'No',
    item.group,
    item.text,
    result.journey.label,
    result.originState.name,
    result.destinationState ? result.destinationState.name : '',
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

/**
 * Builds a sanitized GitHub issue / correction draft for reporting broken links or rule gaps.
 */
export function buildSourceGapDraft(input = {}) {
  const topic = redactNavigatorText(input.topic || '', { max: 160, multiline: false });
  const stateCode = redactNavigatorText(input.stateCode || 'CENTRAL', { max: 20, multiline: false });
  const issueType = redactNavigatorText(input.issueType || 'outdated_rule', { max: 40, multiline: false });
  const details = redactNavigatorText(input.details || '', { max: 1200, multiline: true });
  const officialUrl = safeOfficialHttpsUrl(input.officialUrl || '', { stripQuery: true });

  return [
    `### Source Gap / Correction Report (#${GUIDE_META.issue})`,
    `- **Jurisdiction:** ${stateCode}`,
    `- **Category:** ${issueType}`,
    `- **Affected rule / portal:** ${topic}`,
    `- **Official HTTPS URL:** ${officialUrl || 'Not provided'}`,
    `- **Details (redacted, non-personal):**`,
    details,
    '',
    '_Submitted as a citizen documentation check. No personal or medical data included._',
  ].join('\n');
}
