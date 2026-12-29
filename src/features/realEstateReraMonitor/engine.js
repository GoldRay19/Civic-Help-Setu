/**
 * @file engine.js
 * @description Pure domain logic for source freshness auditing, state-aware
 * RERA routing (including dual-bench Haryana and Sec. 3(2)(a) exemptions),
 * missing-data vs. non-compliance classification, privacy-safe complaint prep
 * drafts, local follow-up summaries, and CSV/JSON exports (#7311).
 */

import {
  COMPLAINT_CATEGORIES,
  DATA_STATUS_META,
  EVIDENCE_CHECKLIST,
  FOLLOW_UP_STAGES,
  GUIDE_META,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  escapeCsvCell,
  redactReraNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  isValidIsoDate,
  parseIsoDateUtc,
  validateCorrectionDraft,
  validateDisclosureCheckInput,
  validateSourceRecord,
} from './schema.js';

const MS_PER_DAY = 86400000;

/**
 * Evaluates freshness, URL integrity, expiry, and conflict state for a single source.
 */
export function getSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const schemaCheck = validateSourceRecord(source);
  const refMs = parseIsoDateUtc(referenceDate) ?? parseIsoDateUtc(DEFAULT_REFERENCE_DATE);

  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'missing',
      ageDays: null,
      isStale: true,
      isUsable: false,
      warnings: ['Source record is missing or malformed.'],
      meta: DATA_STATUS_META.missing,
    };
  }

  const warnings = [];
  let effectiveStatus = source.dataStatus || 'missing';
  let ageDays = null;

  const validUrl = safeHttpsUrl(source.sourceUrl || '');
  if (source.sourceUrl && !validUrl) {
    warnings.push('Source URL is invalid or not HTTPS.');
    if (effectiveStatus === 'verified') effectiveStatus = 'unavailable';
  }
  if (!source.sourceUrl && effectiveStatus === 'verified') {
    warnings.push('Official HTTPS URL is missing.');
    effectiveStatus = 'missing';
  }

  if (source.lastVerifiedDate) {
    const verMs = parseIsoDateUtc(source.lastVerifiedDate);
    if (verMs === null) {
      warnings.push('lastVerifiedDate is not a valid calendar date.');
      if (effectiveStatus === 'verified') effectiveStatus = 'missing';
    } else {
      ageDays = Math.floor((refMs - verMs) / MS_PER_DAY);
      if (ageDays < 0) {
        warnings.push('lastVerifiedDate is in the future relative to the selected reference date.');
      } else if (ageDays > STALE_AFTER_DAYS && effectiveStatus === 'verified') {
        effectiveStatus = 'stale';
        warnings.push(`Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day freshness window).`);
      }
    }
  } else if (effectiveStatus === 'verified') {
    warnings.push('Missing lastVerifiedDate — cannot confirm freshness.');
    effectiveStatus = 'missing';
  }

  if (source.expiryDate) {
    const expMs = parseIsoDateUtc(source.expiryDate);
    if (expMs !== null && refMs > expMs) {
      effectiveStatus = 'expired';
      warnings.push(`Reference passed listed expiry date (${source.expiryDate}).`);
    }
  }

  if (!schemaCheck.valid) {
    warnings.push(...schemaCheck.errors);
  }

  const meta = DATA_STATUS_META[effectiveStatus] || DATA_STATUS_META.missing;
  return {
    effectiveStatus,
    ageDays,
    isStale: effectiveStatus === 'stale' || effectiveStatus === 'expired',
    isUsable: effectiveStatus === 'verified' && Boolean(validUrl),
    safeUrl: safeShareableHttpsUrl(source.sourceUrl || ''),
    warnings: Array.from(new Set(warnings)),
    meta,
  };
}

/**
 * Evaluates all sources in a list and returns enriched records + summary counts.
 */
export function evaluateSources(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const items = sources.map((source) => ({
    ...source,
    freshness: getSourceFreshness(source, referenceDate),
  }));

  const summary = {
    total: items.length,
    verified: 0,
    stale: 0,
    expired: 0,
    conflicting: 0,
    unavailable: 0,
    superseded: 0,
    missing: 0,
    illustrativeCount: items.filter((i) => i.dataKind === 'illustrative_edge_case').length,
  };

  for (const item of items) {
    const key = item.freshness.effectiveStatus;
    if (Object.prototype.hasOwnProperty.call(summary, key)) {
      summary[key] += 1;
    }
  }

  return { items, summary };
}

/**
 * Resolves the state-aware RERA registry, Haryana bench split, Section 3(2)(a)
 * baseline registration exemption check, and complaint forum route.
 */
export function resolveReraRoute({
  stateId = 'maharashtra',
  haryanaBench = 'unspecified',
  complaintCategory = 'missing_or_inaccurate_qpr',
  landAreaSqm = '',
  apartmentCount = '',
  hasPreReraCc = false,
  isRenovationOnly = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const profile =
    STATE_PROFILES.find((s) => s.id === stateId) ||
    STATE_PROFILES.find((s) => s.id === 'other_state_ut');
  const category =
    COMPLAINT_CATEGORIES.find((c) => c.id === complaintCategory) ||
    COMPLAINT_CATEGORIES[0];

  const primarySourceRaw =
    OFFICIAL_SOURCES.find((s) => s.id === profile.primarySourceId) ||
    OFFICIAL_SOURCES.find((s) => s.id === 'src-national-portal');
  const actSourceRaw = OFFICIAL_SOURCES.find((s) => s.id === 'src-rera-act-2016');
  const appellateSourceRaw =
    OFFICIAL_SOURCES.find((s) => s.id === profile.appellateSourceId) || actSourceRaw;

  const primarySource = {
    ...primarySourceRaw,
    freshness: getSourceFreshness(primarySourceRaw, referenceDate),
  };
  const actSource = {
    ...actSourceRaw,
    freshness: getSourceFreshness(actSourceRaw, referenceDate),
  };
  const appellateSource = {
    ...appellateSourceRaw,
    freshness: getSourceFreshness(appellateSourceRaw, referenceDate),
  };

  const notices = [];
  let effectiveAuthorityName = profile.authorityName;

  if (profile.hasDualBench) {
    if (haryanaBench === 'gurugram') {
      effectiveAuthorityName = 'HRERA Gurugram Bench (Gurugram District)';
      notices.push('Haryana split jurisdiction: routed to HRERA Gurugram bench. Confirm project district is Gurugram.');
    } else if (haryanaBench === 'panchkula') {
      effectiveAuthorityName = 'HRERA Panchkula Bench (Rest of Haryana)';
      notices.push('Haryana split jurisdiction: routed to HRERA Panchkula bench (districts other than Gurugram).');
    } else {
      notices.push('Haryana has TWO separate RERA benches (Gurugram & Panchkula). Select the bench matching the project district before filing.');
    }
  }

  if (primarySource.freshness.effectiveStatus === 'stale') {
    notices.push(
      `The primary registry link for ${profile.name} was last verified ${primarySource.freshness.ageDays} days ago — re-verify current forms and URLs directly.`
    );
  }

  if (profile.id === 'kerala' || profile.id === 'karnataka') {
    notices.push('Disambiguation: both Karnataka RERA (rera.karnataka.gov.in) and Kerala RERA (rera.kerala.gov.in) are abbreviated "K-RERA". Confirm you are on the right state portal.');
  }

  // Section 3(2)(a) baseline registration threshold evaluation
  const parsedArea = landAreaSqm === '' || landAreaSqm === null || landAreaSqm === undefined ? null : Number(landAreaSqm);
  const parsedUnits = apartmentCount === '' || apartmentCount === null || apartmentCount === undefined ? null : Number(apartmentCount);

  let registrationScope = {
    code: 'verify_project_scope',
    label: 'Verify Registration Applicability on Official Portal',
    explanation:
      'Enter land area (sq. m) or apartment count if known. Central baseline (Sec. 3(2)(a)) exempts projects ≤500 sq. m OR ≤8 apartments unless a State Government notifies a lower threshold.',
    tone: 'neutral',
  };

  if (parsedArea !== null && (!Number.isFinite(parsedArea) || parsedArea < 0)) {
    registrationScope = {
      code: 'invalid_threshold_input',
      label: 'Invalid Land Area Entered',
      explanation: 'Provide a non-negative number in square metres to evaluate the Section 3(2)(a) baseline.',
      tone: 'warning',
    };
  } else if (parsedUnits !== null && (!Number.isInteger(parsedUnits) || parsedUnits < 0)) {
    registrationScope = {
      code: 'invalid_threshold_input',
      label: 'Invalid Apartment Count Entered',
      explanation: 'Provide a non-negative whole number of proposed apartments (inclusive of all phases).',
      tone: 'warning',
    };
  } else if (hasPreReraCc) {
    registrationScope = {
      code: 'possibly_exempt_pre_rera_cc',
      label: 'Possibly Exempt — Pre-RERA Completion Certificate (Sec. 3(2)(b))',
      explanation:
        'Projects that received a valid Completion Certificate before RERA commenced are generally exempt from registration. Verify the actual CC date and issuing local authority record.',
      tone: 'info',
    };
  } else if (isRenovationOnly) {
    registrationScope = {
      code: 'possibly_exempt_renovation',
      label: 'Possibly Exempt — Repair/Renovation Without New Sale (Sec. 3(2)(c))',
      explanation:
        'Renovation, repair, or redevelopment without marketing, advertising, selling, or new allotment is generally exempt under Sec. 3(2)(c). Confirm no new units are being offered.',
      tone: 'info',
    };
  } else if (
    (parsedArea !== null && parsedArea <= 500) ||
    (parsedUnits !== null && parsedUnits <= 8)
  ) {
    registrationScope = {
      code: 'possibly_exempt_small_project',
      label: 'Possibly Exempt Under Central Baseline — Check State Rules (Sec. 3(2)(a))',
      explanation:
        'Meets the Central baseline exemption (≤500 sq. m land OR ≤8 apartments across all phases). However, State Governments may notify stricter lower thresholds — verify directly with the State RERA before assuming exemption.',
      tone: 'warning',
    };
  } else if (
    (parsedArea !== null && parsedArea > 500) &&
    (parsedUnits !== null && parsedUnits > 8)
  ) {
    registrationScope = {
      code: 'likely_requires_registration',
      label: 'Likely Requires RERA Registration (Sec. 3)',
      explanation:
        'Exceeds both Central baseline thresholds (>500 sq. m AND >8 apartments). Registration is mandatory before advertising, booking, or selling unless another statutory exemption applies.',
      tone: 'accent',
    };
  } else if (
    (parsedArea !== null && parsedArea > 500) ||
    (parsedUnits !== null && parsedUnits > 8)
  ) {
    registrationScope = {
      code: 'partial_threshold_info',
      label: 'Incomplete Threshold Data — Check Both Land Area & Units',
      explanation:
        'Sec. 3(2)(a) exempts a project if EITHER land area ≤500 sq. m OR apartments ≤8 (unless lowered by the State). Enter both values or check the State RERA portal directly.',
      tone: 'neutral',
    };
  }

  let forumLabel = 'State RERA Authority (Section 31 Complaint)';
  let forumGuidance = 'File regulatory, disclosure, registration, delay-interest, refund, or defect-liability complaints with the State RERA Authority.';
  if (category.forum === 'adjudicating_officer_sec71') {
    forumLabel = 'Adjudicating Officer (Section 71 Compensation)';
    forumGuidance = 'Compensation claims under Sections 12, 14, 18, and 19 are adjudicated by the Adjudicating Officer; confirm exact state filing form (commonly Form N or equivalent).';
  } else if (category.forum === 'reat_sec44') {
    forumLabel = 'Real Estate Appellate Tribunal (REAT — Section 44 Appeal)';
    forumGuidance = 'Appeals against Authority/AO orders generally must be filed within 60 days of receiving the order. Promoters face Sec. 43(5) pre-deposit rules.';
  }

  return {
    profile,
    effectiveAuthorityName,
    category,
    forumLabel,
    forumGuidance,
    registrationScope,
    primarySource,
    actSource,
    appellateSource,
    notices,
    liveStatusDisclaimer:
      'No live State RERA API is connected. Always verify live project status, orders, fees, and filing forms directly on the official portal.',
  };
}

/**
 * Classifies what a citizen observed on a State RERA portal while strictly
 * distinguishing MISSING, UNAVAILABLE, GRACE-WINDOW, and CONFLICTING data
 * from verified legal NON-COMPLIANCE.
 */
export function classifyDisclosureStatus(input, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateDisclosureCheckInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      classification: null,
    };
  }

  const {
    registryStatus,
    observation,
    quarterWindow,
    landAreaSqm = '',
    apartmentCount = '',
    hasPreReraCc = false,
    portalCheckedDate = '',
    promisedCompletionDate = '',
  } = input;

  const refMs = parseIsoDateUtc(referenceDate) ?? parseIsoDateUtc(DEFAULT_REFERENCE_DATE);
  const checkedMs = portalCheckedDate ? parseIsoDateUtc(portalCheckedDate) : null;
  const checkAgeDays = checkedMs !== null ? Math.floor((refMs - checkedMs) / MS_PER_DAY) : null;
  const completionPassed =
    promisedCompletionDate && isValidIsoDate(promisedCompletionDate)
      ? promisedCompletionDate < (isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE)
      : false;

  const parsedArea = landAreaSqm === '' || landAreaSqm === null || landAreaSqm === undefined ? null : Number(landAreaSqm);
  const parsedUnits = apartmentCount === '' || apartmentCount === null || apartmentCount === undefined ? null : Number(apartmentCount);
  const belowCentralBaseline =
    hasPreReraCc ||
    (parsedArea !== null && parsedArea <= 500) ||
    (parsedUnits !== null && parsedUnits <= 8);

  const caveatNotes = [];
  if (checkAgeDays !== null && checkAgeDays > STALE_AFTER_DAYS) {
    caveatNotes.push(`Your portal screenshot/check is ${checkAgeDays} days old (>180 days) — take a fresh snapshot before escalating.`);
  }
  if (checkAgeDays !== null && checkAgeDays < 0) {
    caveatNotes.push('Entered portal check date is in the future relative to the selected reference date.');
  }
  if (completionPassed && observation !== 'expired_registration_or_date_passed') {
    caveatNotes.push('The entered completion date has passed — also check the portal for any approved Section 6 extension order or OC/CC.');
  }

  // 1. Official portal order/notice takes highest evidentiary precedence
  if (observation === 'official_order_or_notice_seen') {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'official_order_documented',
        label: 'Official Order / Notice Seen (Verify Current Status)',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'danger',
        symbol: '⚖',
        summary:
          'You noted an official RERA Authority order, penalty, or revocation notice. Download the signed order copy directly from the official portal and check whether it has been stayed or appealed before REAT.',
        nextSteps: [
          'Save the dated order PDF from the official State RERA portal.',
          'Check the orders/appeals section for any modification, stay, or compliance update.',
          'Prepare your complaint, execution (Sec. 40), or appeal (Sec. 44) checklist accordingly.',
        ],
        caveatNotes,
      },
    };
  }

  // 2. Revoked / suspended on portal
  if (registryStatus === 'marked_revoked_or_suspended') {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'listed_revoked_or_suspended_verify',
        label: 'Portal Shows Revoked / Suspended (Check Official Order)',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'danger',
        symbol: '⊘',
        summary:
          'A revoked or suspended listing is a serious official flag, but this tool cannot read the live order. Review the specific Authority order, appeal status, and allottee protection directions directly on the portal.',
        nextSteps: [
          'Download the revocation/suspension order and note the order date.',
          'Pause relying on broker assurances; consult official State RERA notices for affected allottees.',
          'Review Section 7 / Section 8 transition notes or consult a qualified legal practitioner.',
        ],
        caveatNotes,
      },
    };
  }

  // 3. Portal down or legacy URL
  if (observation === 'portal_down_or_unreachable') {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'portal_unavailable_not_violation',
        label: 'Missing Data — Portal Unavailable (NOT Non-Compliance)',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'warning',
        symbol: '?',
        summary:
          'An unreachable, slow, or legacy portal URL means data could not be checked — it does NOT indicate promoter non-compliance.',
        nextSteps: [
          'Confirm you are using the current official portal domain (e.g., maharera.maharashtra.gov.in rather than mahaonline).',
          'Retry during off-peak hours and note the date/time of the outage.',
          'Use the State RERA helpdesk or regional office fallback listed in the Official Sources tab.',
        ],
        caveatNotes,
      },
    };
  }

  // 4. Never checked on portal yet
  if (registryStatus === 'unknown_not_checked') {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'not_yet_checked',
        label: 'Not Checked Yet — Verify on Official Portal First',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'neutral',
        symbol: '○',
        summary:
          'No determination can be made before searching the project directly on the official State/UT RERA portal.',
        nextSteps: [
          'Search by project name, promoter name, district, or registration number on the official portal.',
          'Capture a dated screenshot showing the full URL and results.',
          'Re-run this classifier with what you actually observed.',
        ],
        caveatNotes,
      },
    };
  }

  // 5. Not found in portal search + possibly exempt under Sec. 3(2)
  if (registryStatus === 'not_found_on_portal' && belowCentralBaseline) {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'exempt_verify_state_threshold',
        label: 'Possibly Exempt — Verify State Threshold (NOT Confirmed Non-Compliance)',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'warning',
        symbol: '!',
        summary:
          'Not appearing in the registry does NOT automatically mean a violation when the project may meet a Section 3(2) exemption (≤500 sq. m, ≤8 apartments, or pre-RERA CC). Confirm whether your State lowered the threshold.',
        nextSteps: [
          'Verify land area, total apartments across all phases, and pre-RERA CC date with local planning records.',
          'Check State RERA circulars for lower registration thresholds.',
          'Ask the promoter in writing for the registration number or written exemption basis.',
        ],
        caveatNotes,
      },
    };
  }

  // 6. Conflicting brochure / Agreement / portal figures
  if (observation === 'conflicting_dates_or_counts') {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'conflicting_records_review',
        label: 'Conflicting Records — Clarification Required',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'danger',
        symbol: '≠',
        summary:
          'When marketing brochures, Agreement for Sale, and the RERA portal disagree, treat the record as conflicting rather than assuming which number is right or wrong.',
        nextSteps: [
          'Save dated copies/screenshots of every conflicting source side by side.',
          'Check the portal for approved revised plans, corrigenda, or Section 6 extension orders.',
          'Send a dated written query to the promoter; escalate under Sec. 31 if unresolved.',
        ],
        caveatNotes,
      },
    };
  }

  // 7. Missing/blank fields or no update, still inside typical quarter-end window
  if (
    (observation === 'missing_or_blank_fields' || observation === 'not_updated_after_quarter_end') &&
    quarterWindow === 'within_grace_window'
  ) {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'within_filing_window_pending',
        label: 'Pending Filing Window — Missing Data (NOT Yet Overdue)',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'warning',
        symbol: '◷',
        summary:
          'Because the quarter recently ended and the state filing window may still be open, a missing quarterly update is classified as pending data rather than non-compliance.',
        nextSteps: [
          'Check your State RERA circular for the exact quarterly update cut-off date.',
          'Set a reminder to re-check the official project page after the filing window closes.',
          'Keep your screenshot date in the local Follow-Up Log.',
        ],
        caveatNotes,
      },
    };
  }

  // 8. Passed completion / lapsed registration without visible extension
  if (
    registryStatus === 'marked_lapsed_or_expired' ||
    observation === 'expired_registration_or_date_passed' ||
    completionPassed
  ) {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'completion_date_passed_check_extension',
        label: 'Date Passed — Check Extension Orders & OC/CC Before Escalating',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'danger',
        symbol: '!',
        summary:
          'A lapsed date or passed completion date warrants prompt verification — it could reflect a pending Section 6 extension order, unuploaded OC/CC, or genuine delay.',
        nextSteps: [
          'Check the State RERA portal’s extension orders and project documents tab.',
          'Verify Occupation/Completion Certificate status with the local municipal/planning authority.',
          'Review Section 18 (delay interest/refund) and complaint checklist options if no valid extension or OC/CC exists.',
        ],
        caveatNotes,
      },
    };
  }

  // 9. Not found on portal (above threshold or unknown size)
  if (registryStatus === 'not_found_on_portal') {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'missing_data_verify_before_escalating',
        label: 'Not Found in Registry — Verify Alias, Phase, or Exemption',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'warning',
        symbol: '!',
        summary:
          'Absence from a single search result can occur due to spelling differences, parent/SPV promoter name, phase-wise registration, or exemption. Do not treat it as confirmed non-compliance without further checks.',
        nextSteps: [
          'Search using multiple fields (promoter name, district, village/survey, phase, and alternate spelling).',
          'Check land area/unit count against Sec. 3(2)(a) and State-specific rules.',
          'Request the official RERA registration certificate copy from the promoter before paying any booking amount.',
        ],
        caveatNotes,
      },
    };
  }

  // 10. Missing/blank fields or no update past window / unknown window
  if (observation === 'missing_or_blank_fields' || observation === 'not_updated_after_quarter_end') {
    return {
      ok: true,
      errors: [],
      classification: {
        code: 'missing_data_verify_before_escalating',
        label:
          quarterWindow === 'past_grace_window'
            ? 'Possible Disclosure Gap — Verify Directly Before Escalating'
            : 'Missing Data — Confirm State Filing Window First',
        isNonComplianceConfirmed: false,
        requiresVerification: true,
        tone: 'warning',
        symbol: '?',
        summary:
          quarterWindow === 'past_grace_window'
            ? 'Updates appear missing after the state filing window. This is a strong signal to document and raise a written query or Authority complaint — legal non-compliance is determined only by the RERA Authority.'
            : 'Fields appear blank or stale, and the state filing window is unknown. Confirm the official quarterly cut-off before treating the gap as overdue.',
        nextSteps: [
          'Record a dated screenshot of the blank/unupdated quarterly section.',
          'Confirm the exact State RERA QPR deadline and any extension circulars.',
          'Send a written clarification query to the promoter; prepare a Sec. 31 complaint if unanswered.',
        ],
        caveatNotes,
      },
    };
  }

  // 11. Appears registered and current
  return {
    ok: true,
    errors: [],
    classification: {
      code: 'no_issue_flagged_reference_only',
      label: 'No Gap Reported (User-Observed • Not Live Verified)',
      isNonComplianceConfirmed: false,
      requiresVerification: false,
      tone: 'success',
      symbol: '✓',
      summary:
        'Based solely on what you entered, the project appeared registered with quarterly disclosures visible. Civic Help Setu does not verify live portal accuracy.',
      nextSteps: [
        'Still cross-check the latest Architect, Engineer, and CA certificates and local municipal CC/OC records.',
        'Save a dated screenshot of the portal page and Agreement for Sale clauses offline.',
        'Re-check the project page after the next completed quarter.',
      ],
      caveatNotes,
    },
  };
}

/**
 * Computes checklist completion summary.
 */
export function buildEvidenceSummary(checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const essentialItems = EVIDENCE_CHECKLIST.filter((i) => i.essential);
  const essentialChecked = essentialItems.filter((i) => checkedSet.has(i.id)).length;
  const totalChecked = EVIDENCE_CHECKLIST.filter((i) => checkedSet.has(i.id)).length;

  return {
    total: EVIDENCE_CHECKLIST.length,
    totalChecked,
    essentialTotal: essentialItems.length,
    essentialChecked,
    readyForNextStep: essentialChecked === essentialItems.length,
    missingEssentialLabels: essentialItems
      .filter((i) => !checkedSet.has(i.id))
      .map((i) => i.label),
  };
}

/**
 * Builds a privacy-safe, offline preparation draft for promoter clarification or
 * complaint preparation. Never submits externally.
 */
export function buildComplaintPrepDraft({
  stateId = 'maharashtra',
  haryanaBench = 'unspecified',
  complaintCategory = 'missing_or_inaccurate_qpr',
  projectLabel = '',
  cityHint = '',
  summaryNote = '',
  checkedChecklistIds = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const route = resolveReraRoute({ stateId, haryanaBench, complaintCategory, referenceDate });
  const evidence = buildEvidenceSummary(checkedChecklistIds);
  const safeLabel = redactReraNote(projectLabel || '[Project short label]', { max: 100, multiline: false });
  const safeCity = redactReraNote(cityHint || '[City / District]', { max: 100, multiline: false });
  const safeSummary = redactReraNote(
    summaryNote || 'Describe the observed registration/disclosure gap, screenshot date, and clarification sought.',
    { max: 600, multiline: true }
  );

  const lines = [
    '=== CIVIC HELP SETU — OFFLINE RERA PREPARATION DRAFT (NOT SUBMITTED) ===',
    `Date prepared: ${isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE}`,
    `Rule catalog version: ${GUIDE_META.ruleVersion}`,
    '',
    `Jurisdiction: ${route.profile.name}`,
    `Authority: ${route.effectiveAuthorityName}`,
    `Official portal: ${route.primarySource.freshness.safeUrl || route.primarySource.fallbackChannel}`,
    `Suggested forum: ${route.forumLabel}`,
    `Issue category: ${route.category.label}`,
    '',
    `Project label (non-personal): ${safeLabel}`,
    `City / District hint: ${safeCity}`,
    '',
    'Observed facts (redacted automatically):',
    safeSummary,
    '',
    `Evidence checklist readiness: ${evidence.essentialChecked}/${evidence.essentialTotal} essential items checked (${evidence.totalChecked}/${evidence.total} total)`,
    ...EVIDENCE_CHECKLIST.map(
      (item) => `[${checkedChecklistIds.includes(item.id) ? 'x' : ' '}] ${item.label}`
    ),
    '',
    'IMPORTANT REMINDERS:',
    '- Do not send drafts containing blank placeholders. Insert exact registration numbers and unit details only directly on the official State RERA portal or legal counsel copy.',
    '- Verify current filing fees, forms (e.g., Form M/N or state equivalent), and QPR cut-off dates on the official portal before submitting.',
    '- Civic Help Setu does not submit complaints or guarantee outcomes.',
  ];

  return lines.join('\n');
}

/**
 * Summarizes locally tracked follow-up entries.
 */
export function buildFollowUpSummary(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const today = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const dueForReview = safeEntries.filter(
    (entry) => isValidIsoDate(entry.nextReviewDate) && entry.nextReviewDate <= today
  ).length;

  const byStage = {};
  for (const stage of FOLLOW_UP_STAGES) byStage[stage.id] = 0;
  for (const entry of safeEntries) {
    if (Object.prototype.hasOwnProperty.call(byStage, entry.stage)) {
      byStage[entry.stage] += 1;
    }
  }

  return {
    total: safeEntries.length,
    dueForReview,
    byStage,
  };
}

/**
 * Exports sanitized follow-up entries as JSON text.
 */
export function exportFollowUpsJson(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      exportedAt: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      schemaVersion: GUIDE_META.ruleVersion,
      disclaimer:
        'Local unverified notes exported from Civic Help Setu (#7311). Not official RERA records.',
      records: Array.isArray(entries) ? entries : [],
    },
    null,
    2
  );
}

/**
 * Exports sanitized follow-up entries as formula-injection-safe CSV.
 */
export function exportFollowUpsCsv(entries = []) {
  const headers = [
    'id',
    'shortLabel',
    'stateId',
    'haryanaBench',
    'cityOrDistrictHint',
    'stage',
    'registryStatus',
    'observation',
    'checkedDate',
    'nextReviewDate',
    'notes',
    'dataKind',
  ];
  const rows = (Array.isArray(entries) ? entries : []).map((entry) =>
    headers.map((h) => escapeCsvCell(entry?.[h] ?? '')).join(',')
  );
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Generates a sanitized source-correction issue draft for maintainers.
 */
export function buildCorrectionDraft({
  stateId = 'maharashtra',
  issueType = 'stale_url',
  officialUrl = '',
  observedDate = DEFAULT_REFERENCE_DATE,
  summary = '',
} = {}) {
  const validation = validateCorrectionDraft({ summary, officialUrl, observedDate });
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, draftText: '' };
  }
  const safeUrl = officialUrl ? safeShareableHttpsUrl(officialUrl) : '';
  const safeSummary = redactReraNote(summary, { max: 500, multiline: true });
  const profile = STATE_PROFILES.find((s) => s.id === stateId);

  const draftText = [
    `[Data Update] RERA Monitor (#7311) — ${profile ? profile.name : stateId} (${issueType})`,
    `Observed date: ${observedDate || DEFAULT_REFERENCE_DATE}`,
    `Official reference URL: ${safeUrl || 'Not provided'}`,
    '',
    'Sanitized description (no personal data):',
    safeSummary,
    '',
    'Reviewer checklist:',
    '- Confirm HTTPS domain belongs to .gov.in, .nic.in, or notified official State RERA host.',
    '- Update lastVerifiedDate and dataStatus in src/features/realEstateReraMonitor/catalog.js.',
  ].join('\n');

  return { ok: true, errors: [], draftText };
}
