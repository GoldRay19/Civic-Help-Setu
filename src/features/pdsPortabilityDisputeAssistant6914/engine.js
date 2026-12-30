/**
 * @file engine.js
 * @description Pure domain logic for #6914:
 * - Deterministic source freshness evaluation
 * - 4-tier (central / state / district / local) jurisdiction routing
 * - NFSA baseline safeguard checks (refusing to guess non-NFSA/state top-ups)
 * - Redacted grievance preparation drafts & sanitized CSV/JSON exports
 * - Sanitized correction / data-gap report previews
 */

import {
  DISPUTE_SCENARIOS,
  GUIDE_META,
  LOCAL_BODY_VARIATIONS,
  NFSA_CENTRAL_BASELINE,
  OFFICIAL_SOURCES,
  PORTABILITY_MODE_META,
  getSourceById,
  getStateProfileById,
} from './catalog.js';
import {
  neutralizeCsvCell,
  redactPdsText,
  sanitizeOfficialHttpsUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  diffDaysIso,
  isValidIsoDate,
  validateCorrectionInput,
  validateEntitlementInput,
} from './schema.js';

const STATUS_BADGE_LABELS = {
  verified: '[OK] Verified within review window',
  stale: '[OUTDATED] Stale — re-verify on official portal',
  conflicting: '[CONFLICT] Conflicting guidance — confirm locally',
  incomplete: '[INCOMPLETE] Partial metadata / local variation',
  unavailable: '[UNAVAILABLE] Intentionally unindexed',
  superseded: '[SUPERSEDED] Replaced by newer rule',
  out_of_scope: '[OUT OF SCOPE] Not for NFSA entitlement denials',
};

/**
 * Evaluates a catalog source record against a reference ISO date.
 * Returns normalized metadata with safe HTTPS URL and effective status.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) return null;
  const effectiveRef = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;
  const safeUrl = source.sourceUrl ? sanitizeOfficialHttpsUrl(source.sourceUrl) : '';
  const ageDays =
    source.lastVerifiedDate !== null
      ? diffDaysIso(source.lastVerifiedDate, effectiveRef)
      : null;

  let effectiveStatus = source.dataStatus;
  let staleByAge = false;
  if (
    effectiveStatus === 'verified' &&
    ageDays !== null &&
    ageDays > source.freshnessWindowDays
  ) {
    effectiveStatus = 'stale';
    staleByAge = true;
  }

  return {
    ...source,
    safeSourceUrl: safeUrl,
    ageDays,
    staleByAge,
    effectiveStatus,
    statusLabel: STATUS_BADGE_LABELS[effectiveStatus] || STATUS_BADGE_LABELS.incomplete,
    requiresCaution: effectiveStatus !== 'verified',
  };
}

/**
 * Resolves the 4-tier jurisdiction routing plan for the user's selections.
 */
export function resolveJurisdictionPlan({
  homeStateId = 'maharashtra',
  destinationStateId = 'uttar-pradesh',
  portabilityMode = 'inter_state',
  localBodyType = 'urban_ulb',
  scenarioId = 'inter_state_denial',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const homeState = getStateProfileById(homeStateId);
  const destinationState =
    portabilityMode === 'inter_state'
      ? getStateProfileById(destinationStateId)
      : homeState;
  const portabilityMeta =
    PORTABILITY_MODE_META[portabilityMode] || PORTABILITY_MODE_META.local_only;
  const localBodyMeta =
    LOCAL_BODY_VARIATIONS[localBodyType] || LOCAL_BODY_VARIATIONS.unknown_local_body;
  const scenario =
    DISPUTE_SCENARIOS.find((item) => item.id === scenarioId) || DISPUTE_SCENARIOS[0];

  const isInterStateSame =
    portabilityMode === 'inter_state' && homeState.id === destinationState.id;

  const warnings = [];
  if (isInterStateSame) {
    warnings.push(
      'Home and destination state are the same; switch to Intra-state portability if lifting from another shop inside the same state.'
    );
  }
  if (homeState.id === 'other_state_ut' || destinationState.id === 'other_state_ut') {
    warnings.push(
      'At least one selected State/UT uses the generic fallback profile. Check the NFSA State Grievance Directory for exact state-level rules.'
    );
  }

  const centralSource = evaluateSourceFreshness(getSourceById('src-impds'), referenceDate);
  const homeStateSource = evaluateSourceFreshness(getSourceById(homeState.sourceId), referenceDate);
  const destStateSource = evaluateSourceFreshness(
    getSourceById(destinationState.sourceId),
    referenceDate
  );
  const districtSource = evaluateSourceFreshness(
    getSourceById('src-district-dgro-unindexed'),
    referenceDate
  );
  const localSource = evaluateSourceFreshness(
    getSourceById('src-local-vigilance-notice'),
    referenceDate
  );

  const tierSources = [
    {
      tier: 'Central / Union',
      authority: 'DFPD / NIC (NFSA 2013 & IM-PDS/ONORC)',
      responsibility:
        'Sets baseline AAY/PHH quotas, central allocation/PMGKAY orders, and inter-state portability architecture.',
      source: centralSource,
    },
    {
      tier:
        portabilityMode === 'inter_state'
          ? `State / UT — Home (${homeState.name}) & Destination (${destinationState.name})`
          : `State / UT — ${homeState.name}`,
      authority:
        portabilityMode === 'inter_state'
          ? `Home: ${homeState.stateAuthority} | Destination: ${destinationState.stateAuthority}`
          : homeState.stateAuthority,
      responsibility: portabilityMeta.authoritySplit,
      source:
        portabilityMode === 'inter_state' && destStateSource?.requiresCaution
          ? destStateSource
          : homeStateSource,
      secondarySource:
        portabilityMode === 'inter_state' && homeState.id !== destinationState.id
          ? destStateSource
          : null,
    },
    {
      tier: 'District Level',
      authority: destinationState.districtAuthority,
      responsibility:
        'First-tier statutory grievance redressal (DGRO under NFSA Section 15), inspection coordination, and FPS action.',
      source: districtSource,
    },
    {
      tier: 'Local Body',
      authority:
        localBodyType === 'urban_ulb'
          ? destinationState.localUrbanLabel
          : destinationState.localRuralLabel,
      responsibility: `${localBodyMeta.verificationNote} ${localBodyMeta.vigilanceNote}`,
      source: localSource,
    },
  ];

  const scenarioSources = scenario.relevantSourceIds
    .map((id) => evaluateSourceFreshness(getSourceById(id), referenceDate))
    .filter(Boolean);

  const cautionCount = [
    centralSource,
    homeStateSource,
    destStateSource,
    ...scenarioSources,
  ].filter((src, idx, arr) => src && arr.findIndex((x) => x?.id === src.id) === idx)
    .filter((src) => src.requiresCaution).length;

  return {
    homeState,
    destinationState,
    portabilityMeta,
    localBodyMeta,
    scenario,
    tierSources,
    scenarioSources,
    warnings,
    cautionCount,
    ruleVersion: GUIDE_META.ruleVersion,
  };
}

/**
 * Evaluates central NFSA baseline ONLY. Deliberately returns null for
 * state_non_nfsa and unknown_card rather than fabricating entitlements.
 */
export function evaluateEntitlementBaseline(input) {
  const validation = validateEntitlementInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      expectedCentralKg: null,
      shortfallKg: null,
      status: 'invalid',
      caveat: NFSA_CENTRAL_BASELINE.caveat,
    };
  }

  const { cardCategory, seededMembers, receivedKg, includesStateTopUp = false } = input;
  const warnings = [];
  if (includesStateTopUp) {
    warnings.push(
      'State top-ups (pulses, oil, sugar, festival kits, DBT cash-in-lieu) are excluded from this central NFSA baseline. Verify monthly state orders on your official State portal.'
    );
  }

  if (cardCategory === 'state_non_nfsa' || cardCategory === 'unknown_card') {
    return {
      ok: true,
      errors: [],
      expectedCentralKg: null,
      shortfallKg: null,
      status: 'unverified_category',
      warnings: [
        ...warnings,
        'No central NFSA grain quota is calculated for non-NFSA or unknown card categories. Confirm card status on your official State Food portal.',
      ],
      caveat: NFSA_CENTRAL_BASELINE.caveat,
    };
  }

  const expectedCentralKg =
    cardCategory === 'aay'
      ? NFSA_CENTRAL_BASELINE.aayKgPerHousehold
      : Number(seededMembers) * NFSA_CENTRAL_BASELINE.phhKgPerMember;

  let shortfallKg = null;
  if (receivedKg !== '' && receivedKg !== null && receivedKg !== undefined) {
    shortfallKg = Math.max(0, Number((expectedCentralKg - Number(receivedKg)).toFixed(2)));
  }

  return {
    ok: true,
    errors: [],
    expectedCentralKg,
    shortfallKg,
    status: shortfallKg !== null && shortfallKg > 0 ? 'possible_shortfall' : 'baseline_checked',
    warnings,
    caveat: NFSA_CENTRAL_BASELINE.caveat,
  };
}

/**
 * Filters the source catalog cleanly for search / tier / status views.
 */
export function filterSources({
  query = '',
  tier = 'all',
  status = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((src) => evaluateSourceFreshness(src, referenceDate)).filter(
    (src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (status !== 'all' && src.effectiveStatus !== status) return false;
      if (!q) return true;
      const haystack = [
        src.title,
        src.issuingAuthority,
        src.applicableGeography,
        src.notes,
        src.caveat || '',
        src.ruleVersion,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    }
  );
}

/**
 * Builds a privacy-safe, review-gated local complaint preparation draft.
 * Never submits anything to any server.
 */
export function buildComplaintDraft({ plan, incidentDate = '', draftNote = '' }) {
  const cleanNote = redactPdsText(draftNote || '', { max: 800, multiline: true });
  const dateLabel = isValidIsoDate(incidentDate) ? incidentDate : 'Not recorded';
  const lines = [
    'PRIVATE PREPARATION DRAFT (NOT SUBMITTED TO ANY GOVERNMENT PORTAL)',
    `Rule catalog version: ${GUIDE_META.ruleVersion} (reviewed ${GUIDE_META.lastReviewedDate})`,
    '',
    `Scenario: ${plan.scenario.title}`,
    `Portability mode: ${plan.portabilityMeta.label}`,
    `Home State/UT: ${plan.homeState.name}`,
    `Destination State/UT: ${plan.destinationState.name}`,
    `Local body type: ${plan.localBodyMeta.label}`,
    `Incident date: ${dateLabel}`,
    '',
    'Target Authorities to Confirm Officially:',
    `- State/UT Portal: ${plan.destinationState.stateAuthority}`,
    `- District Grievance Officer: ${plan.destinationState.districtAuthority} (confirm exact contact on official portal)`,
    `- Local Office: ${plan.tierSources[3].authority}`,
    '',
    'Summary (redacted locally before preview):',
    cleanNote || '[Add concise non-sensitive facts here — no Aadhaar, ration card numbers, OTPs, phones, or bank details.]',
    '',
    'Reminder:',
    '- Add your private identifiers ONLY on the verified official HTTPS government portal or sealed paper filing.',
    '- Request and keep your official acknowledgment/docket number privately.',
  ];
  return lines.join('\n');
}

/**
 * Exports local redacted follow-up records as formula-safe CSV.
 */
export function buildSafeCsvExport(followUps = []) {
  const header = ['date', 'stage', 'summary']
    .map((h) => neutralizeCsvCell(h))
    .join(',');
  const rows = followUps.map((entry) =>
    [entry.date, entry.stage, entry.summary]
      .map((cell) => neutralizeCsvCell(cell))
      .join(',')
  );
  return [header, ...rows].join('\n');
}

/**
 * Exports local redacted follow-up records as sanitized JSON.
 */
export function buildSafeJsonExport(followUps = []) {
  const sanitized = followUps.map((entry) => ({
    date: isValidIsoDate(entry.date) ? entry.date : DEFAULT_REFERENCE_DATE,
    stage: entry.stage,
    summary: redactPdsText(entry.summary || '', { max: 300, multiline: false }),
  }));
  return JSON.stringify(
    {
      schema: 'chs-pds-6914-followup-log',
      ruleVersion: GUIDE_META.ruleVersion,
      exportedAtNote: 'Local user export — no government submission performed.',
      entries: sanitized,
    },
    null,
    2
  );
}

/**
 * Generates a sanitized Markdown correction / data-gap report preview.
 */
export function buildSanitizedCorrectionDraft(input) {
  const validation = validateCorrectionInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      markdown: '',
      urlRejected: false,
    };
  }

  let urlLine = 'None provided';
  let urlRejected = false;
  const rawUrl = String(input.officialUrl || '').trim();
  if (rawUrl) {
    const safeUrl = sanitizeOfficialHttpsUrl(rawUrl);
    if (safeUrl) {
      urlLine = safeUrl;
    } else {
      urlLine = '[REJECTED: only HTTPS official URLs are permitted]';
      urlRejected = true;
    }
  }

  const cleanGeo = redactPdsText(input.geography, { max: 120, multiline: false });
  const cleanDesc = redactPdsText(input.description, { max: 800, multiline: true });
  const sourceId = redactPdsText(input.sourceId || 'unspecified', {
    max: 64,
    multiline: false,
  });

  const markdown = [
    '### PDS Guide Correction / Gap Report (#6914)',
    `- **Issue type:** ${input.issueType}`,
    `- **Affected source ID:** ${sourceId}`,
    `- **Geography:** ${cleanGeo}`,
    `- **Observed date:** ${input.observedDate}`,
    `- **Official HTTPS reference:** ${urlLine}`,
    `- **Catalog rule version:** ${GUIDE_META.ruleVersion}`,
    '',
    '#### Details (auto-redacted preview)',
    cleanDesc,
    '',
    '_Review manually before sharing publicly to confirm zero personal data remains._',
  ].join('\n');

  return { ok: true, errors: [], markdown, urlRejected };
}
