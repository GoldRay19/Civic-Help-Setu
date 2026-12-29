/**
 * @file engine.js
 * @description Pure domain logic for Issue #6874: source freshness evaluation,
 * multi-tier jurisdiction workflow resolver (central / state / district /
 * local-body / FPS counter / boundary), decision-point branching, status
 * explanations, privacy-minimized draft & correction report builders, and safe
 * TXT/CSV/JSON exports.
 */

import {
  OFFICIAL_SOURCES,
  PREP_CHECKLIST,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  SUPPORTED_STATES,
} from './catalog.js';
import {
  escapeCsvCell,
  maskReferenceCode,
  projectPublicSourceRecord,
  redactSensitiveText,
  sanitizeOfficialUrl,
  scrubControlChars,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  MAX_TEXT_LENGTH,
  PRIVACY_FLAGS,
  SCENARIO_TYPES,
} from './schema.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtc(dateStr) {
  if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

/**
 * Computes source freshness against `referenceDate` without assuming missing
 * dates are fresh.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || source.verificationStatus === 'unavailable') {
    return { freshnessState: 'unavailable', ageDays: null };
  }
  if (source.verificationStatus === 'outdated') {
    const verifiedUtc = parseIsoDateUtc(source.lastVerifiedDate);
    const refUtc = parseIsoDateUtc(referenceDate);
    const ageDays =
      verifiedUtc !== null && refUtc !== null
        ? Math.max(0, Math.round((refUtc - verifiedUtc) / MS_PER_DAY))
        : null;
    return { freshnessState: 'outdated', ageDays };
  }

  const verifiedUtc = parseIsoDateUtc(source.lastVerifiedDate);
  const refUtc = parseIsoDateUtc(referenceDate);
  if (verifiedUtc === null || refUtc === null) {
    return { freshnessState: 'unavailable', ageDays: null };
  }

  const ageDays = Math.max(0, Math.round((refUtc - verifiedUtc) / MS_PER_DAY));
  const threshold =
    FRESHNESS_THRESHOLDS_DAYS[source.freshnessTier] ||
    FRESHNESS_THRESHOLDS_DAYS.statutory_framework;

  if (ageDays > threshold.outdated) {
    return { freshnessState: 'outdated', ageDays };
  }
  if (ageDays > threshold.aging) {
    return { freshnessState: 'aging', ageDays };
  }
  return { freshnessState: 'fresh', ageDays };
}

/**
 * Returns a strictly public, sanitized, freshness-annotated view of official
 * catalog records. Private drafts can never enter this list.
 */
export function getPublicSourceDirectory(
  referenceDate = DEFAULT_REFERENCE_DATE,
  { stateCode = 'ALL', status = 'all', authorityLevel = 'all', search = '' } = {},
) {
  const normalizedSearch = scrubControlChars(search).trim().toLowerCase();

  return OFFICIAL_SOURCES.map((source) => {
    const { freshnessState, ageDays } = evaluateSourceFreshness(source, referenceDate);
    const safeUrl = sanitizeOfficialUrl(source.url);
    return projectPublicSourceRecord({
      ...source,
      url: safeUrl,
      freshnessState,
      ageDays,
    });
  })
    .filter(Boolean)
    .filter((item) => {
      if (stateCode && stateCode !== 'ALL') {
        const matchesState =
          item.geography.toLowerCase().includes('all india') ||
          OFFICIAL_SOURCES.find((s) => s.id === item.id)?.stateCode === stateCode ||
          OFFICIAL_SOURCES.find((s) => s.id === item.id)?.stateCode === 'ALL';
        if (!matchesState) return false;
      }
      if (status && status !== 'all') {
        if (status === 'needs_caution') {
          if (
            !['conflicting', 'outdated', 'unavailable', 'partial'].includes(item.verificationStatus) &&
            !['outdated', 'aging', 'unavailable'].includes(item.freshnessState)
          ) {
            return false;
          }
        } else if (item.verificationStatus !== status && item.freshnessState !== status) {
          return false;
        }
      }
      if (authorityLevel && authorityLevel !== 'all' && item.authorityLevel !== authorityLevel) {
        return false;
      }
      if (normalizedSearch) {
        const haystack = [
          item.id,
          item.title,
          item.issuingAuthority,
          item.geography,
          item.ruleOrNoticeVersion,
          item.conflictOrGapNote,
          item.limitationNotice,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedSearch)) return false;
      }
      return true;
    });
}

function getSourceById(id, referenceDate) {
  const raw = OFFICIAL_SOURCES.find((s) => s.id === id);
  if (!raw) return null;
  const { freshnessState, ageDays } = evaluateSourceFreshness(raw, referenceDate);
  return {
    ...projectPublicSourceRecord({
      ...raw,
      url: sanitizeOfficialUrl(raw.url),
      freshnessState,
      ageDays,
    }),
    officialSummary: raw.officialSummary,
  };
}

function getStateProfile(stateCode) {
  return STATE_PROFILES[stateCode] || STATE_PROFILES.OTHER;
}

function pickDistrictAuthority(profile, localAreaType) {
  if (localAreaType === 'metro_rationing_zone') return profile.districtAuthorityMetro;
  if (localAreaType === 'rural_panchayat') return profile.districtAuthorityRural;
  return profile.districtAuthorityUrban;
}

export function getStateName(stateCode) {
  return SUPPORTED_STATES.find((s) => s.code === stateCode)?.name || 'Other / Unlisted State or UT';
}

/**
 * Resolves the full jurisdiction-aware PDS portability & ration entitlement
 * dispute workflow with explicit central / state / district / local-body
 * separation and transparent uncertainty flags.
 */
export function resolvePdsWorkflow({
  homeStateCode = 'MH',
  destinationStateCode = 'MH',
  localAreaType = 'urban_municipality',
  scenarioType = 'interstate_onorc_failure',
  cardCategory = 'phh',
  biometricFallbackTried = 'not_offered',
  priorEscalationStage = 'at_fps_not_escalated',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const homeProfile = getStateProfile(homeStateCode);
  const destProfile = getStateProfile(destinationStateCode);
  const isInterState = homeStateCode !== destinationStateCode;
  const scenarioObj = SCENARIO_TYPES.find((s) => s.id === scenarioType) || SCENARIO_TYPES[0];

  const isPortabilityScenario =
    scenarioType === 'interstate_onorc_failure' ||
    scenarioType === 'intrastate_portability_failure' ||
    isInterState;

  const isBiometricScenario =
    scenarioType === 'biometric_epos_denial' || scenarioType === 'proxy_nominee_refusal';
  const isDisputeScenario =
    scenarioType === 'quantity_shortfall_weighment' ||
    scenarioType === 'overcharge_or_fee_demand' ||
    scenarioType === 'receipt_or_duplicate_draw' ||
    scenarioType === 'food_security_allowance_query';

  // Assemble point-of-use sources per tier (deduplicated per tier)
  const centralSources = [
    getSourceById('SRC-IN-NFSA', referenceDate),
    ...(isPortabilityScenario ? [getSourceById('SRC-IN-IMPDS', referenceDate)] : []),
    getSourceById('SRC-IN-DFPD-RULES', referenceDate),
    getSourceById('SRC-IN-HELPLINES', referenceDate),
    ...(isBiometricScenario ? [getSourceById('SRC-IN-LEGACY-ANN', referenceDate)] : []),
  ].filter(Boolean);

  const homeStateSources = homeProfile.sourceIds
    .map((id) => getSourceById(id, referenceDate))
    .filter(Boolean);

  const destStateSources = isInterState
    ? destProfile.sourceIds.map((id) => getSourceById(id, referenceDate)).filter(Boolean)
    : [];

  const districtSources = [
    getSourceById('SRC-IN-DGRO', referenceDate),
    ...(priorEscalationStage === 'dgro_pending' ||
    priorEscalationStage === 'dgro_order_received' ||
    scenarioType === 'stalled_grievance_appeal'
      ? [getSourceById('SRC-IN-SFC', referenceDate)]
      : []),
    ...(destinationStateCode === 'MH' && localAreaType === 'metro_rationing_zone'
      ? [getSourceById('SRC-MH-MUMBAI-COR', referenceDate)]
      : []),
  ].filter(Boolean);

  const localSources = [
    getSourceById('SRC-IN-FPS-DUTY', referenceDate),
    getSourceById('SRC-IN-VIGILANCE', referenceDate),
  ].filter(Boolean);

  const escalationSources = [
    getSourceById('SRC-IN-STATE-GRIEVANCE', referenceDate),
    getSourceById('SRC-IN-CPGRAMS', referenceDate),
    getSourceById('SRC-IN-RTI', referenceDate),
    getSourceById('SRC-IN-NCH-BOUNDARY', referenceDate),
  ].filter(Boolean);

  // Deduplicate all referenced sources to surface warnings upfront
  const allReferencedMap = new Map();
  [
    ...centralSources,
    ...homeStateSources,
    ...destStateSources,
    ...districtSources,
    ...localSources,
    ...escalationSources,
  ].forEach((src) => {
    if (src && !allReferencedMap.has(src.id)) {
      allReferencedMap.set(src.id, src);
    }
  });
  const allReferenced = Array.from(allReferencedMap.values());

  const uncertaintyWarnings = [];
  if (homeStateCode === 'OTHER' || destinationStateCode === 'OTHER') {
    uncertaintyWarnings.push({
      severity: 'warning',
      title: 'Unlisted State/UT — State-specific portals not pinned here',
      detail:
        'Do not assume another State’s quotas, control orders, or office titles apply. Start from the DFPD/NFSA State grievance directory.',
    });
  }
  if (isInterState && scenarioType === 'intrastate_portability_failure') {
    uncertaintyWarnings.push({
      severity: 'info',
      title: 'Jurisdiction mismatch auto-detected',
      detail: `You selected different home (${homeProfile.name}) and destination (${destProfile.name}) States, so inter-state ONORC dual-state checks are shown.`,
    });
  }
  if (!isInterState && scenarioType === 'interstate_onorc_failure') {
    uncertaintyWarnings.push({
      severity: 'info',
      title: 'Same home and destination State selected',
      detail:
        'If you are travelling across States, switch Destination State/UT so both State portals and variation notes appear side by side.',
    });
  }
  if (cardCategory === 'state_non_nfsa') {
    uncertaintyWarnings.push({
      severity: 'warning',
      title: 'State non-NFSA / universal card selected',
      detail:
        'Central PHH/AAY quotas and ONORC inter-state portability rules may NOT apply to State-only card categories. Confirm eligibility directly with your State Food Department.',
    });
  }
  allReferenced.forEach((src) => {
    if (src.verificationStatus === 'conflicting' || src.verificationStatus === 'outdated' || src.freshnessState === 'outdated') {
      uncertaintyWarnings.push({
        severity: src.verificationStatus === 'outdated' || src.freshnessState === 'outdated' ? 'warning' : 'caution',
        title: `${src.title} (${src.verificationStatus === 'outdated' || src.freshnessState === 'outdated' ? 'outdated' : 'conflicting'})`,
        detail: src.conflictOrGapNote || 'Verify the latest notice directly on the official portal.',
      });
    }
  });

  // Multi-tier authority breakdown
  const authorityTiers = [
    {
      tierKey: 'central',
      levelLabel: 'Central / National Layer',
      authority: 'Department of Food and Public Distribution (DFPD) & IM-PDS / NIC',
      role: isPortabilityScenario
        ? 'Maintains the NFSA framework, ONORC / IM-PDS interoperability gateway, PMGKAY central allocation framework, and central helpline 14445.'
        : 'Sets the NFSA 2013 statutory baseline, TPDS (Control) Order 2015, Food Security Allowance Rules 2015, and national directory of State grievance portals.',
      variationNote:
        'Central rules set baseline entitlements; State/UT governments implement cards, e-PoS fallbacks, distribution windows, and additional State commodities.',
      sources: centralSources,
    },
    {
      tierKey: 'home_state',
      levelLabel: isInterState ? `Home (Issuing) State/UT — ${homeProfile.name}` : `State/UT Layer — ${homeProfile.name}`,
      authority: homeProfile.departmentName,
      role: isInterState
        ? `Governs your active ration card record, household member list, e-KYC status, and card category (${cardCategory.toUpperCase()}).`
        : 'Administers ration card eligibility, FPS licensing, online grievance portal, e-PoS dashboards, and State-notified entitlement schedules.',
      variationNote: homeProfile.variationNote,
      helplines: homeProfile.helplines,
      sources: homeStateSources,
    },
    ...(isInterState
      ? [
          {
            tierKey: 'destination_state',
            levelLabel: `Destination (Shop) State/UT — ${destProfile.name}`,
            authority: destProfile.departmentName,
            role: 'Governs the Fair Price Shop where you attempted collection, destination e-PoS uptime, local stock display, weighment, and FPS dealer compliance.',
            variationNote: destProfile.variationNote,
            helplines: destProfile.helplines,
            sources: destStateSources,
          },
        ]
      : []),
    {
      tierKey: 'district',
      levelLabel: `District / Rationing Zone & Appeal Layer — ${destProfile.name}`,
      authority: pickDistrictAuthority(destProfile, localAreaType),
      role: 'Receives shop-level non-distribution and entitlement complaints; the designated District Grievance Redressal Officer (DGRO, NFSA Sec 15) handles formal complaints, with appeals to the State Food Commission (Sec 16).',
      variationNote:
        'Exact DGRO office addresses, emails, and appeal timelines vary by district and State rules — marked unavailable here rather than guessed.',
      sources: districtSources,
    },
    {
      tierKey: 'local_body',
      levelLabel: 'Local-Body & FPS Counter Layer',
      authority: `${destProfile.localOversight} & Licensed FPS Counter`,
      role: 'FPS dealers document transactions, display monthly stock/price boards, and apply authorized fallback steps. Vigilance Committees (Sec 29) monitor fairness and report violations in writing to the DGRO.',
      variationNote:
        'Local committee member rosters are intentionally excluded for privacy and freshness; check municipal ward or Gram Panchayat notice boards.',
      sources: localSources,
    },
  ];

  // Clear decision points tailored to current selections
  const decisionPoints = [
    {
      id: 'dp-scope',
      question: 'Is this a statutory PDS/NFSA entitlement or portability issue (vs a private shop sale)?',
      answer:
        'Keep statutory ration disputes within State Food Departments, DGRO (Sec 15), and State Food Commissions (Sec 16). Do NOT misroute to National Consumer Helpline (NCH), which covers paid commercial disputes only.',
      outcome: 'Route inside PDS / NFSA chain',
    },
    {
      id: 'dp-jurisdiction',
      question: 'Does home State/UT match the State/UT of the Fair Price Shop?',
      answer: isInterState
        ? `No — dual-state check needed. Check active card & e-KYC on ${homeProfile.name} portal, and check FPS behaviour, stock, & receipt on ${destProfile.name} portal (plus central ONORC helpline 14445).`
        : `Yes — single-state workflow under ${homeProfile.name}. Check whether a metro rationing zone (${localAreaType === 'metro_rationing_zone' ? 'active' : 'not selected'}) uses a Controller of Rationing or Circle Office instead of a rural DSO.`,
      outcome: isInterState ? 'Dual-state ONORC path' : 'Single-state path',
    },
    {
      id: 'dp-card-type',
      question: 'Which card category is involved?',
      answer:
        cardCategory === 'state_non_nfsa'
          ? 'State / non-NFSA or universal PDS cards follow State-specific rules. Verify whether ONORC portability or central PMGKAY terms apply before escalating.'
          : cardCategory === 'unsure'
            ? 'Verify exact card category (PHH / AAY / State-only) on the home State portal before asserting a specific grain quota.'
            : `${cardCategory.toUpperCase()} falls under the central NFSA framework (baseline administered with free central PMGKAY allocation w.e.f. 1 Jan 2024 for 5 years, plus any State top-ups like Karnataka Anna Bhagya or Tamil Nadu add-ons).`,
      outcome: cardCategory === 'state_non_nfsa' ? 'Check State-only terms' : 'Verify State + Central entitlement',
    },
    {
      id: 'dp-auth-fallback',
      question: 'Was biometric authentication failure or proxy refusal involved?',
      answer: isBiometricScenario
        ? `Selected fallback status: "${biometricFallbackTried.replace(/_/g, ' ')}". Document the exact error and whether iris, OTP, nominee/proxy, or manual exception register was offered. Verify current State circular (older central advisory snapshot is flagged outdated for re-verification).`
        : 'If an issue later triggers fingerprint/iris failure, record date, time, and fallback availability without storing biometric images or OTPs.',
      outcome: isBiometricScenario ? 'Include fallback record in complaint' : 'Standard evidence set',
    },
    {
      id: 'dp-stage',
      question: 'What is the safe next official stage?',
      answer:
        priorEscalationStage === 'dgro_order_received'
          ? 'Prepare an appeal summary for the State Food Commission (NFSA Sec 16) using your masked DGRO order reference. Check exact filing deadline on your State Food Commission notice.'
          : priorEscalationStage === 'dgro_pending'
            ? 'Track the existing DGRO ticket on the official State portal; if the State-notified timeline lapses without an order, prepare a State Food Commission (Sec 16) appeal or State RTI request for status records.'
            : priorEscalationStage === 'state_portal_filed'
              ? 'Escalate to the district DGRO (Sec 15) quoting your State portal acknowledgement date & masked reference. Do not submit duplicate complaints unnecessarily.'
              : priorEscalationStage === 'helpline_tried'
                ? `Log a written complaint on the ${destProfile.name} grievance portal (or NFSA directory fallback) so you receive a traceable acknowledgement number.`
                : `Document the visit details, call ${isInterState ? '14445 (ONORC) / ' : ''}${destProfile.helplines}, and submit a traceable written grievance on the official State portal.`,
      outcome: 'Next official step identified',
    },
  ];

  // Official process stages (clearly explaining Civic Help Setu plays no government role)
  const processStages = [
    {
      step: 1,
      title: 'Verify & document at the FPS counter',
      status: priorEscalationStage === 'at_fps_not_escalated' ? 'current' : 'completed',
      description:
        'Check displayed monthly stock/price board, request the e-PoS error message or receipt, and note date/time and fallback options offered. Do not leave personal OTPs or Aadhaar copies.',
      handledBy: 'Resident + Licensed FPS Counter',
    },
    {
      step: 2,
      title: 'Call official helpline & cross-check portal status',
      status:
        priorEscalationStage === 'helpline_tried'
          ? 'current'
          : priorEscalationStage === 'at_fps_not_escalated'
            ? 'upcoming'
            : 'completed',
      description: isInterState
        ? `Check home card status (${homeProfile.name}) and call 14445 (ONORC central helpline) plus ${destProfile.name} helpline (${destProfile.helplines}).`
        : `Verify distribution record on ${homeProfile.name} portal and call ${homeProfile.helplines}.`,
      handledBy: 'Official Call Centre / State Portal',
    },
    {
      step: 3,
      title: 'File written grievance on State PDS portal',
      status:
        priorEscalationStage === 'state_portal_filed'
          ? 'current'
          : ['dgro_pending', 'dgro_order_received'].includes(priorEscalationStage)
            ? 'completed'
            : 'upcoming',
      description:
        'Submit a concise factual complaint directly on the official HTTPS State portal (not on Civic Help Setu). Save only the acknowledgement date and a masked reference locally.',
      handledBy: `${destProfile.departmentName} (or Home State for card-record issues)`,
    },
    {
      step: 4,
      title: 'Formal redressal by DGRO (NFSA Section 15)',
      status:
        priorEscalationStage === 'dgro_pending'
          ? 'current'
          : priorEscalationStage === 'dgro_order_received'
            ? 'completed'
            : 'upcoming',
      description:
        'Present dated evidence and prior complaint reference to the District Grievance Redressal Officer (for non-distribution, denial, or Section 8 Food Security Allowance procedures).',
      handledBy: pickDistrictAuthority(destProfile, localAreaType),
    },
    {
      step: 5,
      title: 'Appeal to State Food Commission (NFSA Section 16) / Oversight',
      status: priorEscalationStage === 'dgro_order_received' ? 'current' : 'upcoming',
      description:
        'Appeal an unsatisfactory or delayed DGRO order within your State’s prescribed deadline. For systemic shop issues, share anonymized facts with the Section 29 Vigilance Committee; request official logs via State RTI PIO (not central RTI Online for State FPS records).',
      handledBy: 'State Food Commission / Vigilance Committee / State RTI PIO',
    },
  ];

  // Safe escalation options (with explicit boundary notice)
  const escalationOptions = [
    {
      id: 'esc-helpline',
      label: isInterState ? 'ONORC Helpline (14445) & State Helplines' : 'State Toll-Free Helpline & 1967',
      when: 'Immediate troubleshooting, portal confirmation, or recording first refusal',
      safeAction: 'Ask for a complaint/call reference number and note the date/time. Confirm active 1800 number on the NFSA directory if 1967 does not connect.',
      source: getSourceById('SRC-IN-HELPLINES', referenceDate),
    },
    {
      id: 'esc-state-portal',
      label: 'Official State/UT PDS Grievance Portal',
      when: 'Written traceable record needed after visit or helpline call',
      safeAction: 'Enter card/ID details strictly on the verified HTTPS `.gov.in` / `.nic.in` portal. Save only a masked reference here.',
      source: getSourceById('SRC-IN-STATE-GRIEVANCE', referenceDate),
    },
    {
      id: 'esc-dgro',
      label: 'District Grievance Redressal Officer (DGRO — Sec 15)',
      when: 'Unresolved denial, shortfall, duplicate draw, or Section 8 FSA query',
      safeAction: 'Bring offline copies of your factual summary and prior reference. Confirm the current DGRO office address on your State portal.',
      source: getSourceById('SRC-IN-DGRO', referenceDate),
    },
    {
      id: 'esc-sfc',
      label: 'State Food Commission (Sec 16 Appeal)',
      when: 'Appeal against DGRO order or prolonged non-action',
      safeAction: 'Attach masked/redacted summary plus offline copy of your DGRO complaint/order. Verify exact State appeal deadline and fee/form rules.',
      source: getSourceById('SRC-IN-SFC', referenceDate),
    },
    {
      id: 'esc-vigilance-rti',
      label: 'Vigilance Committee (Sec 29) / CPGRAMS / State RTI',
      when: 'Recurring shop-wide issues, cross-state systemic block, or requesting official e-PoS/allocation logs',
      safeAction: 'Share only anonymized patterns with Vigilance Committees. Use CPGRAMS for DFPD/central escalation, and State RTI (not central RTI Online) for local FPS logs.',
      source: getSourceById('SRC-IN-CPGRAMS', referenceDate),
    },
  ];

  const checklist = PREP_CHECKLIST.filter((item) => {
    if (item.requiredFor === 'all') return true;
    if (item.requiredFor === 'dispute') return isDisputeScenario;
    if (item.requiredFor === 'biometric') return isBiometricScenario;
    if (item.requiredFor === 'escalation') {
      return priorEscalationStage !== 'at_fps_not_escalated' || scenarioType === 'stalled_grievance_appeal';
    }
    return false;
  });

  return {
    scopeNotice:
      'Information and navigation aid only — Civic Help Setu does not deliver rations, verify live card eligibility, file complaints, calculate guaranteed rupee payouts, or guarantee outcomes.',
    scenario: scenarioObj,
    homeStateName: homeProfile.name,
    destinationStateName: destProfile.name,
    isInterState,
    authorityTiers,
    decisionPoints,
    processStages,
    escalationOptions,
    statusExplanations: STATUS_EXPLANATIONS,
    checklist,
    uncertaintyWarnings,
    boundaryNotice: getSourceById('SRC-IN-NCH-BOUNDARY', referenceDate),
    referenceDate,
  };
}

/**
 * Validates and sanitizes a local-only private draft note. Sensitive IDs and
 * secrets are detected and redacted BEFORE returning.
 */
export function buildPrivateDraft({
  title = '',
  incidentDate = '',
  homeStateCode = 'MH',
  destinationStateCode = 'MH',
  scenarioType = 'interstate_onorc_failure',
  maskedRef = '',
  summary = '',
} = {}) {
  const errors = {};
  const cleanTitleRaw = scrubControlChars(title).trim();
  const cleanSummaryRaw = scrubControlChars(summary, { allowNewlines: true }).trim();

  if (cleanTitleRaw.length < 4) {
    errors.title = 'Enter a short title (at least 4 characters, no personal IDs).';
  }
  if (cleanTitleRaw.length > 100) {
    errors.title = 'Keep the title under 100 characters.';
  }
  if (incidentDate && !parseIsoDateUtc(incidentDate)) {
    errors.incidentDate = 'Use a valid YYYY-MM-DD date or leave blank.';
  }
  if (cleanSummaryRaw.length < 10) {
    errors.summary = 'Add a brief factual note (at least 10 characters) without sensitive IDs.';
  }
  if (cleanSummaryRaw.length > MAX_TEXT_LENGTH) {
    errors.summary = `Keep notes under ${MAX_TEXT_LENGTH} characters.`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, draft: null };
  }

  const titleCheck = redactSensitiveText(cleanTitleRaw, 100);
  const summaryCheck = redactSensitiveText(cleanSummaryRaw, MAX_TEXT_LENGTH);
  const detectedTypes = Array.from(
    new Set([...titleCheck.detectedTypes, ...summaryCheck.detectedTypes]),
  );

  const safeRef = maskedRef.trim() ? maskReferenceCode(maskedRef) : 'Not recorded';

  return {
    ok: true,
    errors: {},
    hadSensitiveData: detectedTypes.length > 0,
    detectedTypes,
    draft: {
      id: `draft-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      title: titleCheck.sanitizedText,
      incidentDate: incidentDate || null,
      homeStateCode,
      destinationStateCode,
      scenarioType,
      maskedRef: safeRef,
      summary: summaryCheck.sanitizedText,
      hadSensitiveDataRedacted: detectedTypes.length > 0,
      ...PRIVACY_FLAGS,
    },
  };
}

/**
 * Validates and builds a local-only incorrect-information report draft.
 * Nothing is transmitted silently to a server.
 */
export function buildCorrectionReportDraft({
  sourceId = '',
  issueKind = 'broken_or_moved_url',
  note = '',
} = {}) {
  const errors = {};
  const trimmedSource = scrubControlChars(sourceId).trim();
  const trimmedNote = scrubControlChars(note, { allowNewlines: true }).trim();

  if (!trimmedSource) {
    errors.sourceId = 'Select the official source record that needs review.';
  }
  if (trimmedNote.length < 10) {
    errors.note = 'Describe what looks incorrect or outdated (at least 10 characters).';
  }
  if (trimmedNote.length > MAX_TEXT_LENGTH) {
    errors.note = `Keep your note under ${MAX_TEXT_LENGTH} characters.`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, report: null };
  }

  const redacted = redactSensitiveText(trimmedNote, MAX_TEXT_LENGTH);
  return {
    ok: true,
    errors: {},
    hadSensitiveData: redacted.hadSensitiveData,
    detectedTypes: redacted.detectedTypes,
    report: {
      id: `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      sourceId: trimmedSource,
      issueKind,
      note: redacted.sanitizedText,
      hadSensitiveDataRedacted: redacted.hadSensitiveData,
      submittedToServer: false,
      isPublicView: false,
    },
  };
}

/**
 * Builds a privacy-minimized plain-text export summary for offline reading or
 * reference when filing on an official HTTPS government portal.
 */
export function formatDraftsAsText(drafts = []) {
  const header = [
    'Civic Help Setu — Private Preparation Notes (PDS Portability & Ration Dispute)',
    'NOTICE: Information & navigation aid ONLY. NOT a government filing, approval, or legal determination.',
    'All entries are local-only, privacy-minimized, and automatically redacted where sensitive patterns were detected.',
    '',
  ];
  if (!drafts.length) {
    return [...header, 'No local drafts saved.'].join('\n');
  }
  const body = drafts.flatMap((d, idx) => [
    `#${idx + 1}: ${d.title}`,
    `  Home State: ${getStateName(d.homeStateCode)} | Destination State: ${getStateName(d.destinationStateCode)}`,
    `  Scenario: ${d.scenarioType}`,
    `  Incident date: ${d.incidentDate || 'Not specified'} | Masked ref: ${d.maskedRef || 'Not recorded'}`,
    `  Public view: NO | Submitted to government: NO | Officially confirmed: NO`,
    `  Notes: ${d.summary}`,
    '',
  ]);
  return [...header, ...body].join('\n');
}

/**
 * Builds a CWE-1236 formula-injection-safe CSV export of local drafts.
 */
export function formatDraftsAsCsv(drafts = []) {
  const headers = [
    'Title',
    'HomeState',
    'DestinationState',
    'Scenario',
    'IncidentDate',
    'MaskedRef',
    'IsPublicView',
    'SubmittedToGovernment',
    'Notes',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  drafts.forEach((d) => {
    rows.push(
      [
        d.title,
        getStateName(d.homeStateCode),
        getStateName(d.destinationStateCode),
        d.scenarioType,
        d.incidentDate || '',
        d.maskedRef || '',
        'false',
        'false',
        d.summary,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  });
  return rows.join('\n');
}
