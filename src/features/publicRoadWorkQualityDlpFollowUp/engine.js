/**
 * @file engine.js
 * @description Pure deterministic routing, source freshness evaluation, filtering,
 * privacy-safe exports, and local correction-draft builder for Issue #6926:
 * Public Road Work Quality Inspection and Defect Liability Follow-Up.
 */

import {
  CATALOG_METADATA,
  DOCUMENT_CHECKLIST,
  ESCALATION_OPTIONS,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATE_PROFILES,
  STATUS_GLOSSARY,
} from './catalog.js';
import {
  isSafeIsoDate,
  safeHttpsUrl,
  sanitizeCorrectionDraft,
  sanitizeTextField,
  sanitizeTrackerEntry,
} from './privacy.js';
import {
  AGING_AFTER_DAYS,
  DEFAULT_REFERENCE_DATE,
  DEFECT_SCENARIOS,
  DLP_WINDOW_OPTIONS,
  FRESHNESS_STATUSES,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  LOCAL_BODY_TYPES,
  REPORTER_ROLES,
  ROAD_CATEGORIES,
  STALE_AFTER_DAYS,
} from './schema.js';

function parseUtcDate(isoDate) {
  if (!isSafeIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes source freshness deterministically with transparent handling of
 * unavailable, conflicting, incomplete, future-dated, stale, and aging metadata.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const safeRef = isSafeIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const refMs = parseUtcDate(safeRef);
  const safeUrl = safeHttpsUrl(source?.sourceUrl || '');
  const verifiedDate = isSafeIsoDate(source?.lastVerifiedDate)
    ? source.lastVerifiedDate.trim()
    : '';
  const reported = String(source?.reportedStatus || '').toLowerCase();

  let ageDays = null;
  if (verifiedDate && refMs !== null) {
    const verifiedMs = parseUtcDate(verifiedDate);
    if (verifiedMs !== null) {
      ageDays = Math.floor((refMs - verifiedMs) / 86400000);
    }
  }

  let status = FRESHNESS_STATUSES.VERIFIED;
  let label = 'Verified Snapshot';
  let needsCaution = false;
  let reason = ageDays !== null ? `Verified ${ageDays} days ago relative to ${safeRef}.` : 'Current snapshot.';

  if (reported === FRESHNESS_STATUSES.UNAVAILABLE) {
    status = FRESHNESS_STATUSES.UNAVAILABLE;
    label = 'Unavailable (Use Offline Fallback)';
    needsCaution = true;
    reason = 'Marked temporarily unreachable or unreliable in this snapshot. Use the listed offline/in-person fallback.';
  } else if (reported === FRESHNESS_STATUSES.CONFLICTING) {
    status = FRESHNESS_STATUSES.CONFLICTING;
    label = 'Conflicting Guidance Flagged';
    needsCaution = true;
    reason = 'Different official agencies or contracts cite varying terms. Verify the exact signed work order or local circular.';
  } else if (
    reported === FRESHNESS_STATUSES.INCOMPLETE ||
    !verifiedDate ||
    !source?.authority ||
    !source?.ruleVersion ||
    !source?.geography ||
    !safeUrl ||
    (ageDays !== null && ageDays < 0)
  ) {
    status = FRESHNESS_STATUSES.INCOMPLETE;
    label = 'Incomplete Metadata / Date Check Needed';
    needsCaution = true;
    if (ageDays !== null && ageDays < 0) {
      reason = `Verification date (${verifiedDate}) is after reference date (${safeRef}); treat as unconfirmed.`;
    } else if (!safeUrl) {
      reason = 'Official URL missing or blocked by host allowlist; rely on offline fallback.';
    } else {
      reason = 'Verification date, authority, geography, or rule version is incomplete.';
    }
  } else if (ageDays > STALE_AFTER_DAYS) {
    status = FRESHNESS_STATUSES.STALE;
    label = `Stale (>${STALE_AFTER_DAYS} days)`;
    needsCaution = true;
    reason = `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day threshold). Re-verify directly on the official portal.`;
  } else if (ageDays > AGING_AFTER_DAYS) {
    status = FRESHNESS_STATUSES.AGING;
    label = `Aging (>${AGING_AFTER_DAYS} days)`;
    needsCaution = true;
    reason = `Last verified ${ageDays} days ago (exceeds ${AGING_AFTER_DAYS}-day review window). Confirm current circulars before relying on it.`;
  }

  return {
    status,
    label,
    needsCaution,
    ageDays,
    safeUrl,
    verifiedDate: verifiedDate || 'Not recorded',
    referenceDate: safeRef,
    reason,
  };
}

export function decorateSource(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const freshness = evaluateSourceFreshness(source, referenceDate);
  return {
    ...source,
    safeUrl: freshness.safeUrl,
    freshness,
  };
}

function getSourceMap(referenceDate) {
  const map = new Map();
  for (const src of OFFICIAL_SOURCES) {
    map.set(src.id, decorateSource(src, referenceDate));
  }
  return map;
}

export function findStateProfile(stateCode) {
  const normalized = String(stateCode || 'OTHER').toUpperCase();
  return (
    STATE_PROFILES.find((item) => item.code === normalized) ||
    STATE_PROFILES.find((item) => item.code === 'OTHER')
  );
}

/**
 * Pure deterministic jurisdiction router returning the 4-tier authority map,
 * alerts, tailored document checklist, process stages, glossary, escalation
 * ladder, and point-of-use official sources with freshness indicators.
 */
export function buildJurisdictionPlan({
  stateCode = 'MH',
  roadCategoryId = 'urban_municipal_road',
  localBodyTypeId = 'municipal_corporation',
  defectScenarioId = 'premature_surface_failure',
  dlpWindowId = 'active_dlp',
  reporterRoleId = 'resident_commuter',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = findStateProfile(stateCode);
  const road =
    ROAD_CATEGORIES.find((item) => item.id === roadCategoryId) || ROAD_CATEGORIES[3];
  const localBody =
    LOCAL_BODY_TYPES.find((item) => item.id === localBodyTypeId) || LOCAL_BODY_TYPES[0];
  const defect =
    DEFECT_SCENARIOS.find((item) => item.id === defectScenarioId) || DEFECT_SCENARIOS[1];
  const dlpWindow =
    DLP_WINDOW_OPTIONS.find((item) => item.id === dlpWindowId) || DLP_WINDOW_OPTIONS[1];
  const role =
    REPORTER_ROLES.find((item) => item.id === reporterRoleId) || REPORTER_ROLES[0];

  const sourceMap = getSourceMap(referenceDate);

  // Pick point-of-use sources cleanly and deterministically
  const sourceIdSet = new Set(['igod-directory', 'rti-online-central', 'nalsa-legal-aid']);

  if (defect.id === 'active_hazard') sourceIdSet.add('erss-112');
  if (road.id === 'national_highway') {
    sourceIdSet.add('morth-portal');
    sourceIdSet.add('nhai-portal');
    sourceIdSet.add('cpgrams-portal');
  } else if (road.id === 'pmgsy_rural_road') {
    sourceIdSet.add('pmgsy-omms');
    sourceIdSet.add('pmgsy-root');
    sourceIdSet.add('cpgrams-portal');
  } else if (road.id === 'urban_municipal_road' || road.id === 'utility_road_cut') {
    sourceIdSet.add('mohua-urban');
  } else if (road.id === 'state_highway_mdr') {
    sourceIdSet.add('morth-portal');
  } else if (road.id === 'unknown_corridor') {
    sourceIdSet.add('morth-portal');
    sourceIdSet.add('cpgrams-portal');
    sourceIdSet.add('eprocure-portal-snapshot');
  }

  if (localBody.id === 'cantonment_board') {
    sourceIdSet.add('cpwd-manual');
    sourceIdSet.add('cpgrams-portal');
  }

  if (
    dlpWindow.id === 'active_dlp' ||
    dlpWindow.id === 'near_expiry' ||
    dlpWindow.id === 'unclear_unknown' ||
    defect.id === 'disputed_dlp_completion'
  ) {
    sourceIdSet.add('dlp-clause-conflict-note');
  }

  if (defect.id === 'material_spec_concern' || defect.id === 'inspection_info_first') {
    sourceIdSet.add('eprocure-portal-snapshot');
  }

  if (role.id === 'confidential_whistleblower') {
    sourceIdSet.add('cvc-vigilance');
  }

  for (const stateSrcId of state.sourceIds) {
    sourceIdSet.add(stateSrcId);
  }

  const sources = Array.from(sourceIdSet)
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  // Determine primary executing tier label
  let primaryTier = GOVERNANCE_TIERS.LOCAL_BODY;
  let primaryAuthority = `${localBody.label} Engineering Desk`;
  if (road.id === 'national_highway') {
    primaryTier = GOVERNANCE_TIERS.CENTRAL;
    primaryAuthority = 'NHAI Project Implementation Unit (PIU) / MoRTH-entrusted NH Wing';
  } else if (road.id === 'pmgsy_rural_road') {
    primaryTier = GOVERNANCE_TIERS.DISTRICT;
    primaryAuthority = 'PMGSY District/Block Programme Implementation Unit (PIU) under SRRDA';
  } else if (road.id === 'state_highway_mdr') {
    primaryTier = GOVERNANCE_TIERS.STATE;
    primaryAuthority = state.stateAuthority;
  } else if (localBody.id === 'cantonment_board') {
    primaryTier = GOVERNANCE_TIERS.LOCAL_BODY;
    primaryAuthority = 'Cantonment Board Engineering Section (Defence Estates oversight)';
  } else if (localBody.id === 'development_authority') {
    primaryTier = GOVERNANCE_TIERS.LOCAL_BODY;
    primaryAuthority = 'Development Authority / Smart City SPV Engineering Wing (confirm ULB handover)';
  } else if (road.id === 'unknown_corridor') {
    primaryTier = GOVERNANCE_TIERS.DISTRICT;
    primaryAuthority = 'Verify Ownership First via District Collectorate / Municipal Ward Desk / IGOD';
  }

  // 4-tier authority map
  const tiers = [
    {
      tier: GOVERNANCE_TIERS.CENTRAL,
      label: GOVERNANCE_TIER_LABELS.central,
      authority:
        road.id === 'national_highway'
          ? 'MoRTH & NHAI (primary for NH stretches; helpline 1033 for highway emergencies)'
          : road.id === 'pmgsy_rural_road'
            ? 'Ministry of Rural Development / NRRDA — PMGSY & OMMS 3-tier quality framework'
            : localBody.id === 'cantonment_board'
              ? 'Ministry of Defence / CPWD standards & CPGRAMS central routing'
              : 'MoHUA advisories, CPGRAMS (central routing), RTI Online (central), CVC (central agencies), ERSS 112',
      roleSummary:
        road.id === 'national_highway'
          ? 'Direct policy, contract oversight, and commuter grievance routing on NHAI-managed stretches.'
          : road.id === 'pmgsy_rural_road'
            ? 'Sets programme quality monitoring rules (PIU / SQM / NQM) and OMMS disclosure structure.'
            : 'National framework, emergency 112 precaution, and escalation only for central public authorities.',
      isPrimary: primaryTier === GOVERNANCE_TIERS.CENTRAL,
    },
    {
      tier: GOVERNANCE_TIERS.STATE,
      label: GOVERNANCE_TIER_LABELS.state,
      authority: state.stateAuthority,
      roleSummary: state.localNote,
      isPrimary: primaryTier === GOVERNANCE_TIERS.STATE,
    },
    {
      tier: GOVERNANCE_TIERS.DISTRICT,
      label: GOVERNANCE_TIER_LABELS.district,
      authority: state.districtAuthority,
      roleSummary:
        road.id === 'pmgsy_rural_road'
          ? 'District/Block PIU executes PMGSY contracts and coordinates SQM/NQM site visits.'
          : 'Coordinates inter-agency road ownership overlaps, Collectorate grievance days, DDMA hazard alerts, and DLSA free legal aid (15100).',
      isPrimary: primaryTier === GOVERNANCE_TIERS.DISTRICT,
    },
    {
      tier: GOVERNANCE_TIERS.LOCAL_BODY,
      label: GOVERNANCE_TIER_LABELS.local_body,
      authority:
        localBody.id === 'gram_panchayat'
          ? 'Gram Panchayat / Block Engineering Desk & Gram Sabha Review'
          : localBody.id === 'cantonment_board'
            ? 'Cantonment Board Engineering Section (distinct from adjoining municipal corporation)'
            : localBody.id === 'development_authority'
              ? 'Development Authority / Smart City SPV (verify whether handed over to ULB)'
              : `${localBody.label} — Ward/Zone Road Engineering Desk`,
      roleSummary:
        road.id === 'utility_road_cut'
          ? 'Track both the excavating utility agency and the local body road-cut reinstatement desk.'
          : 'Handles site inspection, citizen information boards, patch rectification follow-up, and local complaint inward receipts.',
      isPrimary: primaryTier === GOVERNANCE_TIERS.LOCAL_BODY,
    },
  ];

  // Contextual transparent alerts
  const alerts = [];
  if (defect.id === 'active_hazard') {
    alerts.push({
      id: 'alert-safety-112',
      severity: 'danger',
      title: 'Immediate Safety Precaution: Call 112 (or 1033 on National Highways)',
      body: 'Open unbarricaded trenches, road cave-ins, or live traffic hazards require urgent response from official emergency/traffic services. Civic Help Setu does NOT dispatch emergency teams or file complaints on your behalf.',
    });
  }

  if (role.id === 'confidential_whistleblower') {
    alerts.push({
      id: 'alert-privacy-protection',
      severity: 'info',
      title: 'Confidentiality & Low-Exposure Guidance',
      body: 'Minimize identifying details in local notes and public submissions. For central agency malfeasance, review CVC PIDPI guidance; for free confidential guidance on safe options, contact NALSA/DLSA (15100). Collective RWA or Gram Sabha representations can also reduce individual exposure.',
    });
  }

  if (road.id === 'unknown_corridor') {
    alerts.push({
      id: 'alert-jurisdiction-overlap',
      severity: 'warning',
      title: 'Overlapping / Unclear Road Ownership',
      body: 'In India, adjacent stretches are often split among NHAI, State PWD, Municipal Corporation, Development Authority, Cantonment Board, and Gram Panchayat. Confirm the Citizen Information Board or ask the District Collectorate / Municipal Ward desk before filing an RTI or appeal.',
    });
  }

  if (road.id === 'utility_road_cut' || defect.id === 'incomplete_restoration') {
    alerts.push({
      id: 'alert-utility-dlp',
      severity: 'warning',
      title: 'Utility Road-Cut vs Contractor DLP Conflict',
      body: 'Excavation by a water, sewer, gas, power, or telecom utility may exclude the original paving contractor from DLP responsibility for the cut strip. Request both the road-cut restoration status and the original road DLP clause.',
    });
  }

  if (localBody.id === 'cantonment_board') {
    alerts.push({
      id: 'alert-cantonment',
      severity: 'info',
      title: 'Cantonment Board Jurisdiction Note',
      body: 'Cantonment roads are governed separately from adjoining municipal corporations under Defence Estates structures. Use Central RTI Online (rtionline.gov.in) rather than state municipal RTI portals when filing record requests.',
    });
  }

  if (localBody.id === 'development_authority') {
    alerts.push({
      id: 'alert-handover-gap',
      severity: 'warning',
      title: 'Possible Authority-to-ULB Handover Gap',
      body: 'Roads built by a Development Authority or Smart City SPV sometimes sit in a handover transition where both bodies deny responsibility. Ask in writing for the road handover memo date.',
    });
  }

  if (dlpWindow.id === 'near_expiry') {
    alerts.push({
      id: 'alert-dlp-expiry',
      severity: 'warning',
      title: 'DLP End Date Appears Close — Document Promptly',
      body: 'If you believe defects fall within an expiring Defect Liability Period, submit a dated written notice directly to the executing division and keep the acknowledgement. Civic Help Setu cannot confirm whether a contract deadline is still open.',
    });
  } else if (dlpWindow.id === 'expired_or_post_dlp') {
    alerts.push({
      id: 'alert-post-dlp',
      severity: 'info',
      title: 'Post-DLP / Routine Maintenance Stage',
      body: 'Once a verified DLP ends, contractor warranty repair typically no longer applies. Request routine maintenance scheduling or inclusion in the next ward/PWD annual resurfacing budget.',
    });
  } else if (dlpWindow.id === 'unclear_unknown' || defect.id === 'disputed_dlp_completion') {
    alerts.push({
      id: 'alert-dlp-unknown',
      severity: 'warning',
      title: 'Missing / Unverified Completion & DLP Records',
      body: 'Without the signed work order or Completion Certificate, contractor defect liability cannot be assumed. File a narrow RTI Section 6(1) request for work-order date, completion date, and DLP clause.',
    });
  }

  if (defect.id === 'material_spec_concern') {
    alerts.push({
      id: 'alert-neutral-quality',
      severity: 'info',
      title: 'Evidence-First Neutrality Reminder',
      body: 'Suspected thin layers or premature crumbling indicate grounds to request official inspection, Measurement Book (MB) extracts, and lab test summaries—not proof of fraud or wrongdoing.',
    });
  }

  const flaggedSources = sources.filter((src) =>
    [
      FRESHNESS_STATUSES.UNAVAILABLE,
      FRESHNESS_STATUSES.CONFLICTING,
      FRESHNESS_STATUSES.INCOMPLETE,
      FRESHNESS_STATUSES.STALE,
    ].includes(src.freshness.status),
  );
  if (flaggedSources.length > 0) {
    alerts.push({
      id: 'alert-source-freshness',
      severity: 'warning',
      title: `${flaggedSources.length} Matched Official Source(s) Need Extra Verification`,
      body: `Transparent data-quality notice: ${flaggedSources
        .map((src) => `${src.title} [${src.freshness.label}]`)
        .join('; ')}. Verify live terms directly on the official portal or via the offline fallback.`,
    });
  }

  // Tailored documents checklist
  const documents = DOCUMENT_CHECKLIST.filter((doc) => {
    if (doc.requiredFor.includes('ALL')) return true;
    return (
      doc.requiredFor.includes(defect.id) ||
      doc.requiredFor.includes(road.id) ||
      (doc.id === 'doc-work-order-dlp' && dlpWindow.id !== 'work_in_progress')
    );
  });

  // Escalations enriched with live freshness metadata
  const escalations = ESCALATION_OPTIONS.map((item) => {
    const linkedSource = sourceMap.get(item.sourceId) || null;
    return {
      ...item,
      source: linkedSource,
    };
  });

  // Highlight recommended stage based on scenario/DLP
  let activeRecommendedStep = 2;
  if (defect.id === 'active_hazard') activeRecommendedStep = 1;
  else if (dlpWindow.id === 'work_in_progress' || defect.id === 'premature_surface_failure') activeRecommendedStep = 3;
  else if (defect.id === 'material_spec_concern') activeRecommendedStep = 4;
  else if (dlpWindow.id === 'expired_or_post_dlp') activeRecommendedStep = 6;

  const stages = PROCESS_STAGES.map((stage) => ({
    ...stage,
    recommended: stage.step === activeRecommendedStep,
  }));

  return {
    meta: {
      ruleVersion: CATALOG_METADATA.ruleVersion,
      schemaVersion: CATALOG_METADATA.schemaVersion,
      referenceDate: isSafeIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
      stateCode: state.code,
      stateName: state.name,
      roadCategoryId: road.id,
      roadCategoryLabel: road.label,
      localBodyTypeId: localBody.id,
      localBodyLabel: localBody.label,
      defectScenarioId: defect.id,
      defectScenarioLabel: defect.label,
      dlpWindowId: dlpWindow.id,
      dlpWindowLabel: dlpWindow.label,
      reporterRoleId: role.id,
      reporterRoleLabel: role.label,
      primaryTier,
      primaryAuthority,
    },
    tiers,
    alerts,
    documents,
    stages,
    glossary: STATUS_GLOSSARY,
    escalations,
    sources,
    flaggedSourceCount: flaggedSources.length,
  };
}

/**
 * Filters the complete official sources directory by search text, tier, freshness, and state.
 */
export function filterSources({
  query = '',
  tier = 'all',
  freshness = 'all',
  stateCode = 'all',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeQuery = sanitizeTextField(query, 100).toLowerCase();
  const normalizedState = String(stateCode || 'all').toUpperCase();

  return OFFICIAL_SOURCES.map((src) => decorateSource(src, referenceDate)).filter((src) => {
    if (tier !== 'all' && src.tier !== tier) return false;
    if (freshness !== 'all' && src.freshness.status !== freshness) return false;
    if (
      normalizedState !== 'ALL' &&
      !src.stateCodes.includes('ALL') &&
      !src.stateCodes.includes(normalizedState)
    ) {
      return false;
    }
    if (safeQuery) {
      const haystack = [
        src.title,
        src.authority,
        src.geography,
        src.ruleVersion,
        src.caveat,
        src.fallbackChannel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(safeQuery)) return false;
    }
    return true;
  });
}

/**
 * Builds a plain-text, privacy-minimized local summary export.
 */
export function buildSafeExportText(plan, trackerEntries = [], checkedDocIds = []) {
  const checkedSet = new Set(checkedDocIds);
  const safeEntries = trackerEntries
    .map((entry) => sanitizeTrackerEntry(entry))
    .filter(Boolean);

  const lines = [
    'PUBLIC ROAD WORK QUALITY INSPECTION & DEFECT LIABILITY FOLLOW-UP (#6926)',
    'INFORMATION & NAVIGATION AID ONLY — NOT AN OFFICIAL GOVERNMENT SUBMISSION',
    'transmitted: false | officiallyConfirmed: false | localOnly: true',
    `Rule Version: ${plan.meta.ruleVersion} | Reference Date: ${plan.meta.referenceDate}`,
    `Jurisdiction: ${plan.meta.stateName} | ${plan.meta.localBodyLabel} | ${plan.meta.roadCategoryLabel}`,
    `Primary Authority Hint: ${plan.meta.primaryAuthority}`,
    `Scenario: ${plan.meta.defectScenarioLabel}`,
    `DLP Window: ${plan.meta.dlpWindowLabel}`,
    '',
    'CHECKLIST STATUS:',
    ...plan.documents.map(
      (doc) => `- [${checkedSet.has(doc.id) ? 'x' : ' '}] ${doc.label}`,
    ),
    '',
    'OFFICIAL SOURCES (VERIFY LIVE):',
    ...plan.sources.map(
      (src) =>
        `- ${src.title} | ${src.authority} | ${src.geography} | Verified: ${src.freshness.verifiedDate} | Rule: ${src.ruleVersion} | Status: ${src.freshness.label} | URL: ${src.safeUrl || 'blocked/offline'}`,
    ),
    '',
    'LOCAL FOLLOW-UP NOTES (MASKED, DEVICE-ONLY):',
    ...(safeEntries.length === 0
      ? ['- (No local tracker notes saved)']
      : safeEntries.map(
          (entry) =>
            `- ${entry.stretchLabel} | Ref: ${entry.maskedRefId || 'none'} | Status: ${entry.status} | DLP End: ${entry.dlpEndDate || 'unknown'} | Note: ${entry.note || 'none'}`,
        )),
  ];

  return lines.join('\n');
}

/**
 * Builds a structured JSON export payload with strict local-only / unconfirmed flags.
 */
export function buildSafeExportJson(plan, trackerEntries = [], checkedDocIds = []) {
  const safeEntries = trackerEntries
    .map((entry) => sanitizeTrackerEntry(entry))
    .filter(Boolean);

  return JSON.stringify(
    {
      schemaVersion: plan.meta.schemaVersion,
      ruleVersion: plan.meta.ruleVersion,
      referenceDate: plan.meta.referenceDate,
      localOnly: true,
      transmitted: false,
      officiallyConfirmed: false,
      scopeNotice: CATALOG_METADATA.scopeNotice,
      routing: plan.meta,
      checkedDocIds: checkedDocIds.filter((id) => typeof id === 'string').slice(0, 50),
      sources: plan.sources.map((src) => ({
        id: src.id,
        authority: src.authority,
        title: src.title,
        sourceUrl: src.safeUrl,
        lastVerifiedDate: src.freshness.verifiedDate,
        geography: src.geography,
        ruleVersion: src.ruleVersion,
        freshnessStatus: src.freshness.status,
      })),
      trackerEntries: safeEntries,
    },
    null,
    2,
  );
}

/**
 * Validates and builds a local-only source correction report draft.
 * Never transmits externally; rejects non-allowlisted replacement URLs.
 */
export function buildCorrectionDraft({
  sourceId = 'general-catalog',
  correctionType = 'outdated_rule',
  summary = '',
  suggestedUrl = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const createdDate = isSafeIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const id = `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return sanitizeCorrectionDraft({
    id,
    sourceId,
    correctionType,
    summary,
    suggestedUrl,
    createdDate,
  });
}
