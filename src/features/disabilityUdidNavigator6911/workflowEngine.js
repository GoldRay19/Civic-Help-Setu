/**
 * @file workflowEngine.js
 * @description Deterministic, pure client-side routing engine for Issue #6911:
 * resolves Central, State/UT, District, and Local-Body authorities, decision points,
 * escalation paths, source freshness, Section 59(1) windows, safe exports, and correction drafts.
 */

import {
  CATALOG_VERSION,
  FRESHNESS_THRESHOLDS_DAYS,
  ISSUE_NUMBER,
  VERIFICATION_STATUS_META,
  daysBetweenIsoDates,
  getTodayIsoDate,
  isValidIsoDate,
  parseUtcDateMs,
  validateGuideInput,
  VALID_CORRECTION_IDS,
} from './schema.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  getSafeOfficialUrl,
  isAllowedOfficialHttpsUrl,
  maskReferenceId,
  redactSensitiveText,
  toPublicCatalogRecord,
} from './privacy.js';
import {
  CHECKLIST_ITEMS,
  DATA_GAPS_REGISTER,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
} from './sources.js';

export const ALLOWED_STATE_CODES = new Set(STATE_PROFILES.map((s) => s.code));

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));
const STATE_MAP = new Map(STATE_PROFILES.map((state) => [state.code, state]));

export function getStateProfile(stateCode) {
  return STATE_MAP.get(stateCode) || STATE_MAP.get('OTHER');
}

export function getSourceById(sourceId) {
  return SOURCE_MAP.get(sourceId) || null;
}

/**
 * Evaluates source freshness deterministically against `asOfDate`.
 */
export function evaluateSourceFreshness(source, asOfDate = getTodayIsoDate()) {
  if (!source || !source.lastVerifiedDate || !isValidIsoDate(source.lastVerifiedDate)) {
    return Object.freeze({
      state: 'missing',
      marker: '[UNVERIFIED]',
      label: 'Verification date missing',
      ageDays: null,
      isStale: true,
    });
  }

  const effectiveAsOf = isValidIsoDate(asOfDate) ? asOfDate : getTodayIsoDate();
  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, effectiveAsOf);

  if (ageDays === null) {
    return Object.freeze({
      state: 'missing',
      marker: '[UNVERIFIED]',
      label: 'Unable to evaluate date',
      ageDays: null,
      isStale: true,
    });
  }

  if (ageDays < 0) {
    return Object.freeze({
      state: 'future',
      marker: '[CONFLICT]',
      label: `Future verification date (${source.lastVerifiedDate})`,
      ageDays,
      isStale: true,
    });
  }

  const thresholds = FRESHNESS_THRESHOLDS_DAYS[source.sourceKind] || { aging: 60, stale: 120 };
  if (ageDays > thresholds.stale) {
    return Object.freeze({
      state: 'stale',
      marker: '[STALE]',
      label: `Stale (${ageDays}d old; threshold ${thresholds.stale}d)`,
      ageDays,
      isStale: true,
    });
  }
  if (ageDays > thresholds.aging) {
    return Object.freeze({
      state: 'aging',
      marker: '[AGING]',
      label: `Aging (${ageDays}d old; re-check soon)`,
      ageDays,
      isStale: false,
    });
  }
  return Object.freeze({
    state: 'fresh',
    marker: '[OK]',
    label: `Fresh (${ageDays}d since check)`,
    ageDays,
    isStale: false,
  });
}

function addDaysIso(isoDate, days) {
  const ms = parseUtcDateMs(isoDate);
  if (ms === null) return '';
  const dt = new Date(ms + days * 86_400_000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Estimates the RPwD Act Section 59(1) 90-day appeal window from a Form-VIII rejection date.
 * Always advisory only — never legal advice.
 */
export function calculateSection59Window(rejectionDate, asOfDate = getTodayIsoDate()) {
  if (!rejectionDate) {
    return Object.freeze({ status: 'missing', message: 'Enter a Form-VIII date to estimate the 90-day appeal window (advisory only).' });
  }
  if (!isValidIsoDate(rejectionDate)) {
    return Object.freeze({ status: 'invalid', message: 'Rejection date must be a valid calendar date (YYYY-MM-DD).' });
  }
  const effectiveAsOf = isValidIsoDate(asOfDate) ? asOfDate : getTodayIsoDate();
  const elapsed = daysBetweenIsoDates(rejectionDate, effectiveAsOf);
  const deadline = addDaysIso(rejectionDate, 90);

  if (elapsed < 0) {
    return Object.freeze({
      status: 'future',
      deadline,
      elapsedDays: elapsed,
      remainingDays: null,
      message: `Entered rejection date (${rejectionDate}) is after ${effectiveAsOf}. Check the date printed on Form-VIII.`,
    });
  }

  const remaining = 90 - elapsed;
  if (remaining < 0) {
    return Object.freeze({
      status: 'expired',
      deadline,
      elapsedDays: elapsed,
      remainingDays: remaining,
      message: `Estimated 90-day window ended on ${deadline} (${Math.abs(remaining)} day(s) ago). Consult your District Legal Services Authority (DLSA) or appellate authority regarding condonation rules.`,
    });
  }
  if (remaining <= 14) {
    return Object.freeze({
      status: 'urgent',
      deadline,
      elapsedDays: elapsed,
      remainingDays: remaining,
      message: `Only ${remaining} day(s) remaining until estimated deadline ${deadline}. Consider filing the Section 59(1) appeal promptly; CPGRAMS does NOT pause this statutory clock.`,
    });
  }
  return Object.freeze({
    status: 'open',
    deadline,
    elapsedDays: elapsed,
    remainingDays: remaining,
    message: `Estimated 90-day window open until ${deadline} (${remaining} day(s) remaining). Confirm exact filing rules with the notified appellate authority.`,
  });
}

function resolveLocalBodyText(profile, geography) {
  if (geography === 'rural') return profile.localRural;
  if (geography === 'cantonment_or_ut') {
    return 'Cantonment Board / UT Administration Social Welfare Cell (verify notified hospital catchment directly)';
  }
  return profile.localUrban;
}

function resolveRelevantSourceIds(form, originProfile, destinationProfile) {
  const ids = new Set(['src-udid-portal', 'src-rpwd-amendment-2024', originProfile.sourceId]);

  if (form.moveToDifferentState && destinationProfile) {
    ids.add(destinationProfile.sourceId);
  }

  switch (form.track) {
    case 'initial_certification':
    case 'renewal_reassessment':
      ids.add('src-so-6289-2026');
      ids.add('src-so-1338-2024-legacy');
      ids.add('src-depwd');
      break;
    case 'legacy_digitization':
      ids.add('src-digilocker');
      ids.add('src-depwd');
      break;
    case 'profile_correction_portability':
      ids.add('src-digilocker');
      ids.add('src-railways-divyangjan');
      ids.add('src-depwd');
      break;
    case 'railway_concession':
      ids.add('src-railways-divyangjan');
      ids.add('src-ccpd-court');
      break;
    case 'pension_social_security':
      ids.add('src-nsap-dord');
      ids.add('src-nsap-legacy');
      ids.add('src-myscheme');
      break;
    case 'education_scholarship':
      ids.add('src-nsp');
      ids.add('src-myscheme');
      break;
    case 'aids_livelihood_legal':
      ids.add('src-alimco');
      ids.add('src-ndfdc');
      ids.add('src-myscheme');
      ids.add('src-nalsa');
      break;
    case 'appeal_rejection':
      ids.add('src-so-6289-2026');
      ids.add('src-ccpd-court');
      ids.add('src-ccpd-info');
      ids.add('src-cpgrams');
      ids.add('src-nalsa');
      break;
    default:
      ids.add('src-depwd');
      break;
  }

  if (form.cardStatus === 'rejected_form_viii') {
    ids.add('src-ccpd-court');
    ids.add('src-nalsa');
  }
  if (form.cardStatus === 'application_pending') {
    ids.add('src-cpgrams');
  }

  return Array.from(ids).filter((id) => SOURCE_MAP.has(id));
}

function buildDecisionAdvisories(form, originProfile, destinationProfile) {
  const advisories = [];

  if (form.track === 'initial_certification' || form.track === 'renewal_reassessment') {
    advisories.push({
      severity: 'warn',
      title: 'Check active assessment guideline (S.O. 6289(E) vs. S.O. 1338(E))',
      body: 'Confirm with the notified hospital medical board whether it assesses under S.O. 6289(E) (published 19 Nov 2026) or still references legacy S.O. 1338(E).',
    });
  }

  if (form.cardStatus === 'legacy_state_paper') {
    advisories.push({
      severity: 'info',
      title: 'Legacy paper certificate digitization recommended',
      body: 'Use the Swavlamban portal to digitize older state paper certificates into e-UDID so DigiLocker and cross-department portals can verify them.',
    });
  }

  if (form.cardStatus === 'udid_temporary_expired') {
    advisories.push({
      severity: 'error',
      title: 'Temporary certificate appears expired',
      body: 'Benefit portals (pensions, scholarships, Railway concessions) typically pause verification after temporary validity ends. Start renewal/reassessment promptly.',
    });
  }

  if (form.percentageBand === 'below_40') {
    advisories.push({
      severity: 'info',
      title: 'Below 40% (White UDID card band)',
      body: 'Many benchmark-disability reservations and schemes require 40% or above (Yellow/Blue bands). Verify scheme-specific rules on myScheme or the issuing department notice.',
    });
  } else if (form.percentageBand === 'band_80_plus') {
    advisories.push({
      severity: 'info',
      title: '80%+ (Blue card — severe / high-support band)',
      body: 'Check IGNDPS (NSAP) and state severe-disability assistance rules; income/BPL and local-body verification criteria apply separately.',
    });
  }

  if (form.track === 'railway_concession') {
    advisories.push({
      severity: 'warn',
      title: 'Cross-department split: Indian Railways',
      body: 'A UDID card alone does NOT automatically activate online Railway concessions. Apply separately on divyangjanid.indianrail.gov.in with a hospital-stamped Railway Concession Certificate.',
    });
  }

  if (form.moveToDifferentState && destinationProfile) {
    advisories.push({
      severity: 'warn',
      title: `Cross-state move: ${originProfile.name} -> ${destinationProfile.name} (Section 58(3))`,
      body: 'Under Section 58(3) of the RPwD Act, a valid UDID card is recognized pan-India for certification identity. However, state pensions, bus passes, scholarships, and local-body schemes require separate re-mapping in the destination state.',
    });
  }

  if (form.isMinor) {
    advisories.push({
      severity: 'info',
      title: 'Minor applicant (under 18)',
      body: 'Keep parent or legal-guardian identity proof and relationship documents ready for hospital boards and scholarship portals.',
    });
  }

  if (form.track === 'appeal_rejection' || form.cardStatus === 'rejected_form_viii') {
    advisories.push({
      severity: 'error',
      title: 'Statutory appeal clock vs. CPGRAMS',
      body: 'Filing an administrative grievance on CPGRAMS does NOT pause the 90-day Section 59(1) appeal window from your Form-VIII rejection date. Approach the State Commissioner for state-board issues, CCPD for Central/PSU matters, and DLSA (NALSA) for free legal aid.',
    });
  }

  return advisories;
}

function buildEscalationLadder(form, originProfile) {
  const isCentralMatter = form.track === 'railway_concession';
  return [
    {
      step: 1,
      level: 'Local / Facility',
      authority: originProfile.districtAuthority,
      action: 'Keep written acknowledgement, hospital referral slips, and defect notices; ask which assessment guideline (S.O. 6289(E)) applies.',
    },
    {
      step: 2,
      level: 'District Administration',
      authority: 'District Collector / District Social Welfare Officer (DSWO / DDAWO)',
      action: 'Escalate prolonged board scheduling delays, missing camp information, or local-body pension/verification stalls.',
    },
    {
      step: 3,
      level: isCentralMatter ? 'Central Statutory Body' : 'State Statutory Body',
      authority: isCentralMatter
        ? 'Chief Commissioner for Persons with Disabilities (CCPD — ccpdcourt.gov.in)'
        : originProfile.stateAuthority,
      action: isCentralMatter
        ? 'File Rule 38 complaints for Indian Railways / Central Ministries / PSUs (Central jurisdiction).'
        : 'For Form-VIII rejections, file Section 59(1) appeal within 90 days; for state hospital or welfare grievances, approach the State Commissioner.',
    },
    {
      step: 4,
      level: 'Administrative & Free Legal Aid',
      authority: 'CPGRAMS (pgportal.gov.in) & District Legal Services Authority (NALSA)',
      action: 'Use CPGRAMS for non-statutory delay tracking (never a substitute for Section 59 appeal) and contact DLSA for free statutory legal assistance.',
    },
  ];
}

/**
 * Resolves the complete jurisdiction-aware workflow object for the supplied form state.
 */
export function resolveJurisdictionWorkflow(formInput, asOfDate = getTodayIsoDate()) {
  const form = formInput && typeof formInput === 'object' ? formInput : {};
  const validation = validateGuideInput(form, ALLOWED_STATE_CODES);
  const originProfile = getStateProfile(form.stateCode || 'OTHER');
  const destinationProfile = form.moveToDifferentState
    ? getStateProfile(form.destinationStateCode || 'OTHER')
    : null;

  const authorityChain = [
    {
      tier: 'Central',
      authority: 'DEPwD (MoSJE) / Swavlamban UDID Portal',
      role: 'Statutory RPwD framework, S.O. 6289(E) guidelines, Form-IV–VIII portal infrastructure, and cross-ministry standards.',
      geography: 'India (All States & UTs)',
    },
    {
      tier: 'State / UT',
      authority: originProfile.stateAuthority,
      role: 'State RPwD rules, appellate authority oversight, state disability welfare schemes, and commissioner grievance redressal.',
      geography: originProfile.name,
    },
    {
      tier: 'District',
      authority: originProfile.districtAuthority,
      role: 'Clinical assessment board, Form-V/VI certification, Form-VIII rejection intimation, and district welfare camp scheduling.',
      geography: `${originProfile.name} (district catchment)`,
    },
    {
      tier: 'Local Body',
      authority: resolveLocalBodyText(originProfile, form.geography),
      role: 'Frontline assistance and physical/residence verification for local pensions and municipal/panchayat welfare schemes.',
      geography: form.geography === 'rural' ? 'Rural' : form.geography === 'cantonment_or_ut' ? 'Cantonment / UT' : 'Urban',
    },
  ];

  const sourceIds = resolveRelevantSourceIds(form, originProfile, destinationProfile);
  const sources = sourceIds
    .map((id) => SOURCE_MAP.get(id))
    .filter(Boolean)
    .map((source) => ({
      ...source,
      safeUrl: getSafeOfficialUrl(source.url),
      freshness: evaluateSourceFreshness(source, asOfDate),
      statusMeta: VERIFICATION_STATUS_META[source.verificationStatus] || VERIFICATION_STATUS_META.unverified,
    }));

  const checklist = CHECKLIST_ITEMS.filter((item) => {
    const trackMatch = item.tracks.includes(form.track);
    const minorMatch = item.appliesTo === 'all' || (item.appliesTo === 'minor' && Boolean(form.isMinor));
    return trackMatch && minorMatch;
  });

  const relevantStatuses = STATUS_EXPLANATIONS.filter((st) => st.tracks.includes(form.track));
  const section59 = calculateSection59Window(form.rejectionDate, asOfDate);
  const advisories = buildDecisionAdvisories(form, originProfile, destinationProfile);
  const escalationLadder = buildEscalationLadder(form, originProfile);

  const staleOrRiskySources = sources.filter(
    (s) =>
      s.freshness.isStale ||
      ['conflicting', 'outdated', 'unavailable', 'unverified'].includes(s.verificationStatus)
  );

  return {
    issueNumber: ISSUE_NUMBER,
    catalogVersion: CATALOG_VERSION,
    validation,
    originProfile,
    destinationProfile,
    authorityChain,
    advisories,
    escalationLadder,
    sources,
    staleOrRiskySources,
    checklist,
    relevantStatuses,
    section59,
    dataGaps: DATA_GAPS_REGISTER,
  };
}

export function filterSources({ query = '', jurisdictionLevel = 'all', status = 'all' } = {}, asOfDate = getTodayIsoDate()) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    safeUrl: getSafeOfficialUrl(source.url),
    freshness: evaluateSourceFreshness(source, asOfDate),
    statusMeta: VERIFICATION_STATUS_META[source.verificationStatus] || VERIFICATION_STATUS_META.unverified,
  })).filter((source) => {
    if (jurisdictionLevel !== 'all' && source.jurisdictionLevel !== jurisdictionLevel) {
      return false;
    }
    if (status === 'stale') {
      if (!source.freshness.isStale) return false;
    } else if (status !== 'all' && source.verificationStatus !== status) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      source.title,
      source.authority,
      source.geography,
      source.ruleOrNoticeVersion,
      source.summary,
      source.conflictOrGapNote,
      ...(source.tags || []),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function filterStatuses({ query = '', track = 'all' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return STATUS_EXPLANATIONS.filter((item) => {
    if (track !== 'all' && !item.tracks.includes(track)) return false;
    if (!q) return true;
    const haystack = [item.code, item.stage, item.meaning, item.nextStep, item.caution]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Generates a public-safe, formula-injection-neutralized (CWE-1236) CSV export
 * containing ONLY vetted public catalog records.
 */
export function buildPublicCatalogCsv(asOfDate = getTodayIsoDate()) {
  const headers = [
    'id',
    'title',
    'authority',
    'jurisdictionLevel',
    'geography',
    'sourceKind',
    'ruleOrNoticeVersion',
    'lastVerifiedDate',
    'freshnessState',
    'verificationStatus',
    'url',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const source of OFFICIAL_SOURCES) {
    const publicRecord = toPublicCatalogRecord(source);
    if (!publicRecord) continue;
    const freshness = evaluateSourceFreshness(source, asOfDate);
    rows.push(
      [
        publicRecord.id,
        publicRecord.title,
        publicRecord.authority,
        publicRecord.jurisdictionLevel,
        publicRecord.geography,
        publicRecord.sourceKind,
        publicRecord.ruleOrNoticeVersion,
        publicRecord.lastVerifiedDate,
        freshness.state,
        publicRecord.verificationStatus,
        publicRecord.url,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

/**
 * Generates a privacy-minimized private session packet (explicitly marked `isPublicView: false`).
 */
export function buildPrivatePacket(sessionState, routing, asOfDate = getTodayIsoDate()) {
  const safeForm = sessionState?.form || {};
  const completedIds = Object.entries(sessionState?.checkedItems || {})
    .filter(([, checked]) => Boolean(checked))
    .map(([id]) => id);

  return {
    isPublicView: false,
    generatedBy: `Civic Help Setu — Issue #${ISSUE_NUMBER} (information/navigation aid only)`,
    catalogVersion: CATALOG_VERSION,
    asOfDate,
    disclaimer:
      'Not a government submission, medical assessment, legal opinion, or guarantee of approval.',
    selections: {
      track: safeForm.track,
      stateCode: safeForm.stateCode,
      moveToDifferentState: Boolean(safeForm.moveToDifferentState),
      destinationStateCode: safeForm.moveToDifferentState ? safeForm.destinationStateCode : null,
      geography: safeForm.geography,
      cardStatus: safeForm.cardStatus,
      percentageBand: safeForm.percentageBand,
      isMinor: Boolean(safeForm.isMinor),
      rejectionDate: safeForm.rejectionDate || null,
      maskedReference: maskReferenceId(safeForm.maskedReference || ''),
    },
    redactedPrivateNotes: redactSensitiveText(safeForm.privateNotes || '', 600),
    completedChecklistIds: completedIds,
    authorities: routing.authorityChain,
    escalationLadder: routing.escalationLadder,
    section59Estimate: routing.section59,
    officialSources: routing.sources.map((s) => ({
      id: s.id,
      title: s.title,
      authority: s.authority,
      ruleOrNoticeVersion: s.ruleOrNoticeVersion,
      lastVerifiedDate: s.lastVerifiedDate,
      verificationStatus: s.verificationStatus,
      freshness: s.freshness.state,
      url: s.safeUrl,
    })),
  };
}

/**
 * Builds a redacted, private correction-report draft suitable for pasting into
 * `.github/ISSUE_TEMPLATE/incorrect_information.md`.
 */
export function buildCorrectionDraft(input, asOfDate = getTodayIsoDate()) {
  const data = input && typeof input === 'object' ? input : {};
  const errors = {};
  const source = SOURCE_MAP.get(data.sourceId);

  if (!source) {
    errors.sourceId = 'Select the official source record that needs review.';
  }
  if (!VALID_CORRECTION_IDS.has(data.category)) {
    errors.category = 'Select what kind of issue you noticed.';
  }
  const rawDescription = typeof data.description === 'string' ? data.description.trim() : '';
  if (rawDescription.length < 10) {
    errors.description = 'Describe what looks outdated, missing, or conflicting (at least 10 characters, no personal data).';
  }
  const trimmedUrl = typeof data.proposedUrl === 'string' ? data.proposedUrl.trim() : '';
  let validatedUrl = '';
  if (trimmedUrl) {
    if (!isAllowedOfficialHttpsUrl(trimmedUrl)) {
      errors.proposedUrl =
        'Proposed URL must use HTTPS and belong to a vetted official .gov.in/.nic.in/PSU host in the allowlist.';
    } else {
      validatedUrl = getSafeOfficialUrl(trimmedUrl);
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, draft: null, detectedFindings: [] };
  }

  const detection = detectSensitiveData(rawDescription);
  const redactedDescription = redactSensitiveText(rawDescription, 800);

  const markdown = [
    `### Correction Report — Issue #${ISSUE_NUMBER} (${CATALOG_VERSION})`,
    '',
    `- **Source ID:** ${source.id}`,
    `- **Source Title:** ${source.title}`,
    `- **Current Last-Verified Date:** ${source.lastVerifiedDate || 'missing'}`,
    `- **Current Rule / Notice Version:** ${source.ruleOrNoticeVersion}`,
    `- **Category:** ${data.category}`,
    `- **Proposed Official HTTPS URL:** ${validatedUrl || '(none provided)'}`,
    `- **Draft Date:** ${asOfDate}`,
    '',
    '#### What Needs Review (redacted)',
    redactedDescription,
    '',
    '> Please submit using `.github/ISSUE_TEMPLATE/incorrect_information.md`. Never include Aadhaar, UDID numbers, phone numbers, medical details, or passwords.',
  ].join('\n');

  return {
    valid: true,
    errors: {},
    detectedFindings: detection.findings,
    draft: {
      isPublicView: false,
      sourceId: source.id,
      category: data.category,
      proposedUrl: validatedUrl,
      redactedDescription,
      templatePath: '.github/ISSUE_TEMPLATE/incorrect_information.md',
      markdown,
    },
  };
}
