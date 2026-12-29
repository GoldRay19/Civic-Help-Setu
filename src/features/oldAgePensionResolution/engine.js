/**
 * @file engine.js
 * @description Pure deterministic logic for jurisdiction-aware routing,
 * source-freshness checks, document checklists, redacted draft generation,
 * follow-up exports, and local administrator content-maintenance updates
 * (#7293).
 */

import {
  AUTH_FAILURE_SCENARIOS,
  DOCUMENT_CHECKLIST_ITEMS,
  FOLLOW_UP_STAGE_LABELS,
  GUIDE_META,
  OFFICIAL_SOURCES,
  PAYMENT_ISSUE_SCENARIOS,
  SCHEME_PROFILES,
  STATE_PROFILES,
  SUBMISSION_CHANNELS,
} from './catalog.js';
import { escapeCsvCell, redactSafeText, safeHttpsUrl } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  diffIsoDays,
  isValidIsoDate,
  STALE_AFTER_DAYS,
  validateAdminUpdateInput,
  validateFollowUpInput,
  validateRouteQuery,
} from './schema.js';

/**
 * Merges base catalog sources with local admin maintenance overrides.
 * Never mutates the base catalog array.
 *
 * @param {readonly object[]} baseSources
 * @param {Record<string, object>} overrides
 * @returns {object[]}
 */
export function mergeSourcesWithOverrides(baseSources = OFFICIAL_SOURCES, overrides = {}) {
  const safeOverrides = overrides && typeof overrides === 'object' ? overrides : {};
  return baseSources.map((src) => {
    const patch = safeOverrides[src.id];
    if (!patch || typeof patch !== 'object') return { ...src, hasLocalOverride: false };
    return {
      ...src,
      ...patch,
      id: src.id,
      hasLocalOverride: true,
    };
  });
}

/**
 * Evaluates a source record's freshness and transparency status relative to
 * an ISO reference date.
 *
 * @param {object | null | undefined} source
 * @param {string} [referenceDate=DEFAULT_REFERENCE_DATE]
 * @returns {object}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

  if (!source) {
    return {
      effectiveStatus: 'missing_source',
      statusLabel: 'Missing source',
      daysSinceVerified: null,
      isFresh: false,
      needsAttention: true,
      safeUrl: '',
      statusNote: 'No official source record is linked. Verify directly with your administering office.',
    };
  }

  const safeUrl = safeHttpsUrl(source.url);
  const daysSinceVerified = isValidIsoDate(source.lastVerifiedDate)
    ? diffIsoDays(source.lastVerifiedDate, refDate)
    : null;

  if (source.dataStatus === 'unavailable' || (!safeUrl && source.dataStatus !== 'conflicting' && source.dataStatus !== 'expired')) {
    return {
      effectiveStatus: 'unavailable',
      statusLabel: 'Unavailable / unverified link',
      daysSinceVerified,
      isFresh: false,
      needsAttention: true,
      safeUrl,
      statusNote: 'Official URL is missing, retired, or unavailable. Do not rely on guessed links.',
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      effectiveStatus: 'conflicting',
      statusLabel: 'Conflicting guidance',
      daysSinceVerified,
      isFresh: false,
      needsAttention: true,
      safeUrl,
      statusNote: source.conflictNote || 'Conflicting rules or dates exist between sources; follow the written order of your administering PDA.',
    };
  }

  if (source.dataStatus === 'expired' || (isValidIsoDate(source.expiresOn) && diffIsoDays(source.expiresOn, refDate) > 0)) {
    return {
      effectiveStatus: 'expired',
      statusLabel: 'Expired',
      daysSinceVerified,
      isFresh: false,
      needsAttention: true,
      safeUrl,
      statusNote: isValidIsoDate(source.expiresOn)
        ? `Notice expired on ${source.expiresOn}. Check for a newer official circular.`
        : 'This record has expired. Confirm the active notice with the issuing authority.',
    };
  }

  if (daysSinceVerified === null) {
    return {
      effectiveStatus: 'stale',
      statusLabel: 'Missing verification date',
      daysSinceVerified: null,
      isFresh: false,
      needsAttention: true,
      safeUrl,
      statusNote: 'Last-verified date is missing or invalid; re-verify before acting.',
    };
  }

  if (source.dataStatus === 'stale' || daysSinceVerified > STALE_AFTER_DAYS) {
    return {
      effectiveStatus: 'stale',
      statusLabel: 'Stale — re-verify',
      daysSinceVerified,
      isFresh: false,
      needsAttention: true,
      safeUrl,
      statusNote:
        daysSinceVerified > STALE_AFTER_DAYS
          ? `Last verified ${daysSinceVerified} days ago (exceeds ${STALE_AFTER_DAYS}-day review window). Confirm current details on the official portal.`
          : 'Flagged for re-verification. Confirm current rules and dates on the official portal.',
    };
  }

  return {
    effectiveStatus: 'verified',
    statusLabel: daysSinceVerified < 0 ? 'Future review date' : 'Verified',
    daysSinceVerified,
    isFresh: daysSinceVerified >= 0 && daysSinceVerified <= STALE_AFTER_DAYS,
    needsAttention: daysSinceVerified < 0,
    safeUrl,
    statusNote:
      daysSinceVerified < 0
        ? `Verification date (${source.lastVerifiedDate}) is after reference date (${refDate}).`
        : `Last verified on ${source.lastVerifiedDate} (${daysSinceVerified} days before ${refDate}).`,
  };
}

/**
 * Looks up a source by id and attaches freshness metadata.
 *
 * @param {readonly object[]} sources
 * @param {string} id
 * @param {string} [referenceDate=DEFAULT_REFERENCE_DATE]
 * @returns {object | null}
 */
export function resolveSourceWithFreshness(sources, id, referenceDate = DEFAULT_REFERENCE_DATE) {
  const source = sources.find((s) => s.id === id) || null;
  if (!source) return null;
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Builds the jurisdiction-aware escalation ladder for a scheme, state, and issue.
 * Strictly separates Bank/RBI Ombudsman, Central CPENGRAMS, EPFO EPFiGMS, and
 * State social-security portals so authorities are never misattributed.
 */
function buildEscalationLadder({ scheme, state, paymentIssue, problemArea, daysSinceBankComplaint, bankRejectedComplaint, sources, refDate }) {
  const ladder = [];
  const isBankSide =
    paymentIssue?.authorityType === 'bank' ||
    problemArea === 'bank_correction';
  const daysWaited =
    daysSinceBankComplaint !== undefined && daysSinceBankComplaint !== '' && Number.isFinite(Number(daysSinceBankComplaint))
      ? Number(daysSinceBankComplaint)
      : null;

  if (scheme.id === 'defence_sparsh') {
    ladder.push({
      level: 1,
      authority: 'SPARSH Service Centre / Pensioner Portal',
      action: 'Submit identification/grievance under your SPARSH profile (not legacy bank code) and save the ticket number.',
      timelineNote: 'Verify SLA on ticket acknowledgement.',
      source: resolveSourceWithFreshness(sources, 'src-sparsh', refDate),
    });
    ladder.push({
      level: 2,
      authority: 'PCDA (Pensions) / CPENGRAMS',
      action: 'Escalate unresolved Central Defence pension or life-certificate sync issues through CPENGRAMS.',
      timelineNote: 'Free official portal.',
      source: resolveSourceWithFreshness(sources, 'src-cpengrams', refDate),
    });
  } else if (scheme.id === 'central_civil_cpao') {
    ladder.push({
      level: 1,
      authority: 'Disbursing Bank CPPC / Departmental PDA',
      action: 'Submit stamped life-certificate acknowledgement or written payment-delay request; collect diary/complaint ID.',
      timelineNote: 'Confirm written acknowledgement date.',
      source: resolveSourceWithFreshness(sources, 'src-cpao', refDate),
    });
    ladder.push({
      level: 2,
      authority: 'CPAO / CPENGRAMS (DoPPW)',
      action: 'File a Central pension grievance if the PDA or CPPC does not resolve the delay.',
      timelineNote: 'Free official portal.',
      source: resolveSourceWithFreshness(sources, 'src-cpengrams', refDate),
    });
  } else if (scheme.id === 'epfo_eps95') {
    ladder.push({
      level: 1,
      authority: 'EPFO Regional Office (concerned PPO office)',
      action: 'Submit written discrepancy or DLC acknowledgement copy referencing your pension record.',
      timelineNote: 'Do not file on CPENGRAMS for EPS-95.',
      source: resolveSourceWithFreshness(sources, 'src-epfo', refDate),
    });
    ladder.push({
      level: 2,
      authority: 'EPFiGMS (Official EPFO Grievance Portal)',
      action: 'Lodge an online grievance specifically for EPS-95 life-certificate rejection, bank correction, or delayed credit.',
      timelineNote: 'Free official portal.',
      source: resolveSourceWithFreshness(sources, 'src-epfigms', refDate),
    });
  } else {
    ladder.push({
      level: 1,
      authority: state.primaryAuthority,
      action: 'Submit a written representation with passbook copy, dated life-certificate/KYC receipt, and any bank/PFMS rejection note. Request a stamped inward receipt.',
      timelineNote: 'Local turnaround time is not verified here — ask for the State Citizen Charter timeline.',
      source: resolveSourceWithFreshness(sources, state.portalSourceId, refDate),
    });
    if (state.grievanceSourceId !== 'src-cpgrams') {
      ladder.push({
        level: 2,
        authority: `${state.name} Official Grievance Portal`,
        action: 'Escalate with the local inward receipt date and issue summary (keep sensitive numbers out of public notes).',
        timelineNote: 'Free official portal.',
        source: resolveSourceWithFreshness(sources, state.grievanceSourceId, refDate),
      });
    }
    ladder.push({
      level: ladder.length + 1,
      authority: 'CPGRAMS (National Public Grievance Portal)',
      action: 'Use CPGRAMS if local and state grievance routes stall. State-specific pension subjects may be routed to the State Government.',
      timelineNote: 'Note: CPENGRAMS is for Central Government pensioners, not state-only social-security pensions.',
      source: resolveSourceWithFreshness(sources, 'src-cpgrams', refDate),
    });
  }

  if (isBankSide || problemArea === 'escalation') {
    const rbiReady = bankRejectedComplaint === true || (daysWaited !== null && daysWaited >= 30);
    const rbiNote = rbiReady
      ? 'Eligible to check RBI CMS filing: either bank rejected/gave an unsatisfactory reply, or 30+ days have passed since written bank complaint.'
      : daysWaited !== null
        ? `Bank-first prerequisite: ${30 - daysWaited} day(s) remain in the standard 30-day wait window (unless the bank already rejected or sent an unsatisfactory reply).`
        : 'Mandatory prerequisite: complain to your bank in writing first and wait 30 days (unless rejected earlier or unsatisfactory reply).';

    ladder.push({
      level: ladder.length + 1,
      authority: 'Disbursing Bank Grievance Desk → RBI Integrated Ombudsman (CMS)',
      action: `For bank-side failures (refusal to accept life certificate, dormant/KYC block, failed reversal, or Aadhaar-DBT seeding error), escalate via cms.rbi.org.in or helpline 14448.`,
      timelineNote: rbiNote,
      rbiEligible: rbiReady,
      source: resolveSourceWithFreshness(sources, 'src-rbi-cms', refDate),
    });
  }

  return ladder;
}

/**
 * Generates a jurisdiction-aware, source-traceable civic workflow route.
 *
 * @param {object} rawInput
 * @param {readonly object[]} [sources=OFFICIAL_SOURCES]
 * @returns {{ valid: boolean, errors: string[], route: object | null }}
 */
export function resolvePensionRoute(rawInput = {}, sources = OFFICIAL_SOURCES) {
  const validation = validateRouteQuery(rawInput);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, route: null };
  }

  const refDate = isValidIsoDate(rawInput.referenceDate)
    ? rawInput.referenceDate
    : DEFAULT_REFERENCE_DATE;
  const scheme = SCHEME_PROFILES.find((s) => s.id === rawInput.schemeId) || SCHEME_PROFILES[0];
  const state = STATE_PROFILES.find((st) => st.id === rawInput.stateId) || STATE_PROFILES[0];
  const problemArea = rawInput.problemArea || 'life_certificate_channel';
  const ageBand = rawInput.ageBand || '60_79';
  const mobilityMode = rawInput.mobilityMode || 'self_digital';
  const monthsDelayed =
    rawInput.monthsDelayed !== undefined && rawInput.monthsDelayed !== ''
      ? Number(rawInput.monthsDelayed)
      : 0;
  const daysSinceBankComplaint =
    rawInput.daysSinceBankComplaint !== undefined && rawInput.daysSinceBankComplaint !== ''
      ? Number(rawInput.daysSinceBankComplaint)
      : undefined;
  const bankRejectedComplaint = Boolean(rawInput.bankRejectedComplaint);

  const authFailure =
    problemArea === 'auth_failure'
      ? AUTH_FAILURE_SCENARIOS.find((a) => a.id === rawInput.authFailureId) || AUTH_FAILURE_SCENARIOS[0]
      : null;

  const paymentIssue =
    problemArea === 'delayed_credit' || problemArea === 'bank_correction' || problemArea === 'escalation'
      ? PAYMENT_ISSUE_SCENARIOS.find((p) => p.id === rawInput.paymentIssueId) || PAYMENT_ISSUE_SCENARIOS[0]
      : null;

  // Age-specific cycle guidance
  let cycleGuidance = scheme.lifeCertCycle;
  if (scheme.id === 'central_civil_cpao' && ageBand === '80_plus') {
    cycleGuidance = 'Super-senior (80+) early window: 1 Oct–30 Nov every year (Central Civil DoPPW rule).';
  } else if (scheme.id === 'nsap_ignoaps' && ageBand === '80_plus') {
    cycleGuidance = `${scheme.lifeCertCycle} Central IGNOAPS floor rises to ₹500/month at age 80+ (confirm state top-up separately).`;
  } else if (ageBand === 'under_60_check') {
    cycleGuidance = 'Age eligibility check: NSAP IGNOAPS requires age 60+. Some state schemes or non-old-age pensions differ — verify your scheme notification directly.';
  }

  // Rank channels for scheme + mobility preference (offline-safe & bedridden prioritized)
  const matchingChannels = SUBMISSION_CHANNELS.filter((ch) =>
    ch.supportedSchemes.includes(scheme.id)
  ).map((ch) => {
    const exactMobilityFit = ch.mobilityFit.includes(mobilityMode);
    let rankScore = exactMobilityFit ? 10 : 0;
    if (mobilityMode === 'bedridden_exception' && ch.id === 'ch-bedridden-exception') rankScore += 20;
    if (mobilityMode === 'home_doorstep' && ch.id === 'ch-ippb-doorstep') rankScore += 12;
    if (problemArea === 'auth_failure' && ch.offline) rankScore += 8;
    if (ageBand === '80_plus' && ch.offline) rankScore += 5;
    return {
      ...ch,
      exactMobilityFit,
      rankScore,
      source: resolveSourceWithFreshness(sources, ch.sourceId, refDate),
    };
  }).sort((a, b) => b.rankScore - a.rankScore);

  const checklist = DOCUMENT_CHECKLIST_ITEMS.filter((item) => {
    if (item.id === 'doc-medical-exception' && mobilityMode !== 'bedridden_exception') {
      return false;
    }
    return item.appliesTo.includes(problemArea);
  });

  const escalationLadder = buildEscalationLadder({
    scheme,
    state,
    paymentIssue,
    problemArea,
    daysSinceBankComplaint,
    bankRejectedComplaint,
    sources,
    refDate,
  });

  // Delay urgency guidance (never promises release)
  const delayNotice =
    monthsDelayed >= 3
      ? `You noted a delay of ${monthsDelayed} month(s). Check PFMS / official portal status directly and lodge a written inquiry with dated acknowledgement — avoid waiting informally.`
      : monthsDelayed > 0
        ? `Short gap noted (${monthsDelayed} month(s)). First confirm whether your scheme pays monthly or quarterly before escalating.`
        : '';

  const ageWarning =
    ageBand === 'under_60_check'
      ? 'This guide covers Old Age Pensions (typically age 60+ under NSAP IGNOAPS). If you receive a widow, disability, or retired-employee pension under 60, confirm scheme-specific rules with your administering authority.'
      : '';

  // Collect all unique referenced sources and surface freshness warnings
  const referencedIds = new Set([
    ...scheme.sourceIds,
    state.portalSourceId,
    state.grievanceSourceId,
    ...(authFailure ? [authFailure.sourceId] : []),
    ...(paymentIssue ? [paymentIssue.sourceId] : []),
  ]);
  const referencedSources = Array.from(referencedIds)
    .map((id) => resolveSourceWithFreshness(sources, id, refDate))
    .filter(Boolean);

  const freshnessWarnings = referencedSources
    .filter((src) => src.freshness.needsAttention)
    .map((src) => ({
      sourceId: src.id,
      title: src.title,
      status: src.freshness.effectiveStatus,
      note: src.freshness.statusNote,
    }));

  const summaryActions = [];
  if (problemArea === 'auth_failure' && authFailure) {
    summaryActions.push(...authFailure.immediateSteps);
  } else if (paymentIssue) {
    summaryActions.push(...paymentIssue.immediateSteps);
  } else {
    summaryActions.push(
      `Confirm your administering authority (${scheme.adminLevel}${scheme.id === 'state_old_age' || scheme.id === 'nsap_ignoaps' ? ` — ${state.primaryAuthority}` : ''}).`,
      `Choose the best-fitting submission option below (top match: ${matchingChannels[0]?.title || 'Disbursing Bank Branch / Local Office'}).`,
      'Save a dated acknowledgement slip or printed receipt and do not share OTPs or biometric captures.'
    );
  }

  return {
    valid: true,
    errors: [],
    route: {
      referenceDate: refDate,
      ruleVersion: GUIDE_META.ruleVersion,
      scheme,
      state,
      problemArea,
      ageBand,
      mobilityMode,
      monthsDelayed,
      daysSinceBankComplaint: daysSinceBankComplaint ?? null,
      bankRejectedComplaint,
      cycleGuidance,
      delayNotice,
      ageWarning,
      authFailure: authFailure
        ? { ...authFailure, source: resolveSourceWithFreshness(sources, authFailure.sourceId, refDate) }
        : null,
      paymentIssue: paymentIssue
        ? { ...paymentIssue, source: resolveSourceWithFreshness(sources, paymentIssue.sourceId, refDate) }
        : null,
      channels: matchingChannels,
      checklist,
      escalationLadder,
      referencedSources,
      freshnessWarnings,
      summaryActions,
      portalSource: resolveSourceWithFreshness(sources, state.portalSourceId, refDate),
      grievanceSource: resolveSourceWithFreshness(sources, scheme.grievancePortalId, refDate),
    },
  };
}

/**
 * Generates a privacy-safe, plain-language written representation draft.
 * Never claims to submit to any portal and strips sensitive identifiers.
 *
 * @param {object} route
 * @param {object} draftInput
 * @returns {string}
 */
export function buildSafeComplaintDraft(route, draftInput = {}) {
  const safeOffice = redactSafeText(
    draftInput.officeName || route?.state?.primaryAuthority || 'Pension Disbursing Authority / Bank Branch',
    { max: 140, multiline: false }
  );
  const safeDate = isValidIsoDate(draftInput.actionDate) ? draftInput.actionDate : DEFAULT_REFERENCE_DATE;
  const safeNotes = redactSafeText(draftInput.notes || '', { max: 500, multiline: true });
  const checkedItems = Array.isArray(draftInput.checkedLabels) ? draftInput.checkedLabels : [];

  const subjectLine =
    route?.problemArea === 'auth_failure'
      ? `Request for alternate life-certificate acceptance (${route.authFailure?.label || 'authentication failure'})`
      : route?.problemArea === 'bank_correction'
        ? `Request for bank/DBT correction (${route.paymentIssue?.label || 'account/seeding update'})`
        : route?.problemArea === 'delayed_credit'
          ? `Inquiry regarding delayed pension credit (${route.monthsDelayed || 'unspecified'} month(s))`
          : route?.problemArea === 'escalation'
            ? 'Escalation of unresolved pension / life-certificate grievance'
            : 'Life-certificate submission / verification confirmation request';

  const lines = [
    `Date: ${safeDate}`,
    `To: ${safeOffice}`,
    `Subject: ${subjectLine}`,
    `Scheme: ${route?.scheme?.label || 'Old Age Pension'} (${route?.state?.name || 'India'})`,
    '',
    'Respected Sir/Madam,',
    '',
    `I am writing regarding my pension record under ${route?.scheme?.label || 'the Old Age Pension scheme'}. [Attach PPO / Sanction ID / Bank Passbook copy offline — do not type sensitive numbers into online helper tools.]`,
    '',
    `Issue noted: ${route?.authFailure?.label || route?.paymentIssue?.label || 'Annual life-certificate submission / verification'}.`,
  ];

  if (route?.monthsDelayed > 0) {
    lines.push(`Approximate delay noted: ${route.monthsDelayed} month(s).`);
  }
  if (safeNotes) {
    lines.push('', `Summary (redacted for safety): ${safeNotes}`);
  }
  if (checkedItems.length > 0) {
    lines.push('', 'Enclosures prepared:');
    checkedItems.forEach((label) => lines.push(`- ${redactSafeText(label, { max: 180, multiline: false })}`));
  }
  lines.push(
    '',
    'Requested action:',
    '1. Please confirm the exact status of my life certificate and/or pension credit in writing.',
    '2. If any bank, Aadhaar-DBT seeding, or PFMS mismatch exists, kindly specify the exact rejection reason so it can be rectified.',
    '3. Please provide a dated, stamped inward receipt or complaint reference number for follow-up.',
    '',
    'Sincerely,',
    '[Pensioner Name / Authorised Representative]',
    '[Signature / Thumb Impression]',
    '',
    '---',
    'Draft note: Prepared locally by Civic Help Setu (independent informational guide). This tool has NOT submitted this request to any office or portal.'
  );

  return lines.join('\n');
}

/**
 * Validates and creates a sanitized local follow-up log entry.
 *
 * @param {object} rawEntry
 * @returns {{ valid: boolean, errors: string[], entry: object | null }}
 */
export function createFollowUpEntry(rawEntry = {}) {
  const validation = validateFollowUpInput(rawEntry);
  if (!validation.valid) {
    return { valid: false, errors: validation.errors, entry: null };
  }

  const entry = {
    id: `fu-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actionDate: rawEntry.actionDate,
    stage: rawEntry.stage,
    stageLabel: FOLLOW_UP_STAGE_LABELS[rawEntry.stage] || rawEntry.stage,
    channelOrOffice: redactSafeText(rawEntry.channelOrOffice, { max: 140, multiline: false }),
    summary: redactSafeText(rawEntry.summary || '', { max: 500, multiline: true }),
    reminderDate: isValidIsoDate(rawEntry.reminderDate) ? rawEntry.reminderDate : '',
    createdLocallyAt: DEFAULT_REFERENCE_DATE,
  };

  return { valid: true, errors: [], entry };
}

/**
 * Exports follow-up entries as a formula-injection-safe CSV string.
 *
 * @param {readonly object[]} entries
 * @returns {string}
 */
export function exportFollowUpCsv(entries = []) {
  const header = ['Action Date', 'Stage', 'Channel / Office', 'Summary (Redacted)', 'Reminder Date'];
  const rows = entries.map((e) => [
    escapeCsvCell(e.actionDate),
    escapeCsvCell(e.stageLabel || e.stage),
    escapeCsvCell(e.channelOrOffice),
    escapeCsvCell(e.summary),
    escapeCsvCell(e.reminderDate),
  ]);
  return [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
}

/**
 * Validates and applies an administrator content-maintenance update to local
 * source overrides, appending an audit entry. Never writes to any server.
 *
 * @param {Record<string, object>} currentOverrides
 * @param {readonly object[]} currentAuditLog
 * @param {readonly object[]} baseSources
 * @param {object} rawUpdate
 * @returns {{ valid: boolean, errors: string[], overrides: Record<string, object>, auditLog: object[] }}
 */
export function applyAdminSourceUpdate(
  currentOverrides = {},
  currentAuditLog = [],
  baseSources = OFFICIAL_SOURCES,
  rawUpdate = {}
) {
  const validation = validateAdminUpdateInput(rawUpdate);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      overrides: currentOverrides,
      auditLog: currentAuditLog,
    };
  }

  const baseSource = baseSources.find((s) => s.id === rawUpdate.sourceId);
  if (!baseSource) {
    return {
      valid: false,
      errors: [`Unknown source id: ${rawUpdate.sourceId}.`],
      overrides: currentOverrides,
      auditLog: currentAuditLog,
    };
  }

  const trimmedUrl = typeof rawUpdate.sourceUrl === 'string' ? rawUpdate.sourceUrl.trim() : '';
  const verifiedUrl = trimmedUrl ? safeHttpsUrl(trimmedUrl) : '';
  if (trimmedUrl && !verifiedUrl) {
    return {
      valid: false,
      errors: ['Official source URL must use https:// with no embedded credentials.'],
      overrides: currentOverrides,
      auditLog: currentAuditLog,
    };
  }
  if (rawUpdate.dataStatus === 'verified' && !verifiedUrl) {
    return {
      valid: false,
      errors: ['A verified record requires a valid https:// official source URL.'],
      overrides: currentOverrides,
      auditLog: currentAuditLog,
    };
  }

  const cleanNote = redactSafeText(rawUpdate.reviewNote, { max: 300, multiline: false });
  const cleanConflictNote = redactSafeText(rawUpdate.conflictNote || '', { max: 300, multiline: false });
  const cleanDeadlineNote =
    rawUpdate.deadlineNote !== undefined
      ? redactSafeText(rawUpdate.deadlineNote, { max: 240, multiline: false })
      : undefined;
  const cleanFeeNote =
    rawUpdate.feeNote !== undefined
      ? redactSafeText(rawUpdate.feeNote, { max: 240, multiline: false })
      : undefined;

  const patch = {
    dataStatus: rawUpdate.dataStatus,
    lastVerifiedDate: rawUpdate.lastVerifiedDate,
    expiresOn: isValidIsoDate(rawUpdate.expiresOn) ? rawUpdate.expiresOn : '',
    url: verifiedUrl,
    conflictNote: rawUpdate.dataStatus === 'conflicting' ? cleanConflictNote : '',
    ...(cleanDeadlineNote !== undefined && cleanDeadlineNote !== '' ? { deadlineNote: cleanDeadlineNote } : {}),
    ...(cleanFeeNote !== undefined && cleanFeeNote !== '' ? { feeNote: cleanFeeNote } : {}),
  };

  const nextOverrides = {
    ...currentOverrides,
    [rawUpdate.sourceId]: {
      ...(currentOverrides[rawUpdate.sourceId] || {}),
      ...patch,
    },
  };

  const auditEntry = {
    id: `adm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sourceId: rawUpdate.sourceId,
    sourceTitle: baseSource.title,
    previousStatus: (currentOverrides[rawUpdate.sourceId]?.dataStatus) || baseSource.dataStatus,
    newStatus: rawUpdate.dataStatus,
    lastVerifiedDate: rawUpdate.lastVerifiedDate,
    reviewNote: cleanNote,
    reviewerLabel: redactSafeText(rawUpdate.reviewerLabel || 'Local reviewer', { max: 80, multiline: false }),
  };

  return {
    valid: true,
    errors: [],
    overrides: nextOverrides,
    auditLog: [auditEntry, ...currentAuditLog].slice(0, 50),
  };
}

/**
 * Summarizes source-verification health for the Admin Maintenance Workbench.
 *
 * @param {readonly object[]} sources
 * @param {string} [referenceDate=DEFAULT_REFERENCE_DATE]
 * @returns {object}
 */
export function buildAdminAuditSummary(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    verified: 0,
    stale: 0,
    expired: 0,
    conflicting: 0,
    unavailable: 0,
    illustrative: 0,
    localOverrides: 0,
    needsAttention: 0,
  };

  for (const src of sources) {
    const freshness = evaluateSourceFreshness(src, referenceDate);
    if (counts[freshness.effectiveStatus] !== undefined) {
      counts[freshness.effectiveStatus] += 1;
    }
    if (src.dataKind === 'illustrative_edge_case') counts.illustrative += 1;
    if (src.hasLocalOverride) counts.localOverrides += 1;
    if (freshness.needsAttention) counts.needsAttention += 1;
  }

  return counts;
}
