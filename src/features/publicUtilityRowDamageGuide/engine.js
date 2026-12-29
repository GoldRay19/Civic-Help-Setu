/**
 * @file engine.js
 * @description Pure, deterministic logic for source freshness checks,
 * jurisdiction- & utility-aware claim routing, contractor/agency
 * identification hints, privacy-safe claim notice drafts, JSON/CSV exports,
 * and gap/correction formatting (#7313).
 */

import {
  DAMAGE_TYPES,
  DATA_STATUS_META,
  EVIDENCE_CHECKLIST,
  GUIDE_META,
  LAND_TENURES,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  UTILITY_TYPES,
} from './catalog.js';
import { escapeCsvCell, redactCivicNote, safeShareableHttpsUrl } from './privacy.js';
import {
  daysBetweenIsoDates,
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  STALE_THRESHOLD_DAYS,
  validateRouteInput,
} from './schema.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const STATE_MAP = new Map(STATE_PROFILES.map((s) => [s.id, s]));

/**
 * Computes transparent freshness status for an official source record.
 * Never fabricates missing dates or hides stale/expired/conflicting/unavailable states.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      badge: DATA_STATUS_META.unavailable,
      ageDays: null,
      warning: 'Source record is missing or malformed.',
      safeUrl: '',
    };
  }

  const safeUrl = safeShareableHttpsUrl(source.url || '');
  const ageDays =
    source.lastVerifiedDate && isValidIsoDate(referenceDate)
      ? daysBetweenIsoDates(source.lastVerifiedDate, referenceDate)
      : null;

  if (source.dataStatus === 'expired') {
    return {
      status: 'expired',
      badge: DATA_STATUS_META.expired,
      ageDays,
      warning: 'This guideline or rule is superseded/expired. Check the newer official notification before citing it.',
      safeUrl,
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      badge: DATA_STATUS_META.conflicting,
      ageDays,
      warning: 'Conflicting guidance exists between agencies or circulars. Request written clarification from the local authority.',
      safeUrl,
    };
  }

  if (source.dataStatus === 'unavailable' || !safeUrl) {
    return {
      status: 'unavailable',
      badge: DATA_STATUS_META.unavailable,
      ageDays,
      warning: 'Official URL is currently unavailable or not verified in this catalog. Verify on an official .gov.in / .nic.in directory.',
      safeUrl: '',
    };
  }

  if (!source.lastVerifiedDate || ageDays === null) {
    return {
      status: 'unverified',
      badge: DATA_STATUS_META.unverified,
      ageDays: null,
      warning: 'Last-verified date is missing or invalid. Treat details as unverified until confirmed on the official portal.',
      safeUrl,
    };
  }

  if (ageDays < 0) {
    return {
      status: 'unverified',
      badge: DATA_STATUS_META.unverified,
      ageDays,
      warning: 'Reference date is earlier than the recorded verification date — check your date filter.',
      safeUrl,
    };
  }

  if (source.dataStatus === 'stale' || ageDays > STALE_THRESHOLD_DAYS) {
    return {
      status: 'stale',
      badge: DATA_STATUS_META.stale,
      ageDays,
      warning: `Last verified ${ageDays} days ago (exceeds ${STALE_THRESHOLD_DAYS}-day freshness window). Re-check the official portal.`,
      safeUrl,
    };
  }

  return {
    status: 'verified',
    badge: DATA_STATUS_META.verified,
    ageDays,
    warning: '',
    safeUrl,
  };
}

/**
 * Resolves a source entry by ID along with its live freshness evaluation.
 */
export function resolveSourceWithFreshness(sourceId, referenceDate = DEFAULT_REFERENCE_DATE) {
  const source = SOURCE_MAP.get(sourceId);
  if (!source) {
    return null;
  }
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Filters and annotates the full official sources list.
 */
export function getAnnotatedSources({
  referenceDate = DEFAULT_REFERENCE_DATE,
  statusFilter = 'all',
  query = '',
} = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((source) => ({
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  })).filter((item) => {
    if (statusFilter !== 'all' && item.freshness.status !== statusFilter) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      item.title,
      item.authority,
      item.jurisdiction,
      item.covers,
      item.freshness.status,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

/**
 * Jurisdiction-aware and utility-aware claim routing engine.
 * Handles branching across telecom, HV transmission (>=66 kV), LV distribution (<66 kV),
 * PMP pipelines, CGD gas lines, water/sewerage, highway corridors, and unknown digging.
 */
export function resolveClaimRoute({
  stateId = 'maharashtra',
  utilityType = 'telecom_ofc_tower',
  damageType = 'property_structure',
  landTenure = 'private_owned',
  hasImmediateSafetyHazard = false,
  contractorIdentified = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const validation = validateRouteInput({
    stateId,
    utilityType,
    damageType,
    landTenure,
    referenceDate,
  });

  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
    };
  }

  const state = STATE_MAP.get(stateId) || STATE_MAP.get('other_state_ut');
  const utility = UTILITY_TYPES[utilityType];
  const damage = DAMAGE_TYPES[damageType];
  const tenureLabel = LAND_TENURES[landTenure];

  const warnings = [];
  const nextSteps = [];
  const sourceIds = new Set([...utility.sourceIds, state.grievanceSourceId, state.powerSourceId]);

  let primaryForum;
  let compensationBasis;
  let appealOrEscalation;
  let feeDisclosure = 'Not verified — check the cited official authority or court website.';
  let deadlineDisclosure = 'Not verified — statutory objection, defect-liability, and appeal timelines vary by rule and state notification.';

  if (hasImmediateSafetyHazard) {
    warnings.push({
      tone: 'critical',
      title: 'Immediate Safety Hazard — Act First',
      detail: `${utility.emergencyHazard} Do not wait to document close-up photos in an unsafe zone. Call 112 (national emergency) and secure the area from a safe distance.`,
    });
  }

  if (utilityType === 'telecom_ofc_tower') {
    if (landTenure === 'public_street_municipal' || damageType === 'public_access_street') {
      primaryForum = 'Local Public Authority (ULB / PWD / Road-Owning Body) + Licensed Telecom Facility Provider';
      compensationBasis =
        'Under the Telecommunications (Right of Way) Rules, 2024 (effective 1 Jan 2025), the facility provider must cause minimal damage and restore public property to its original state. Restoration charges/bank guarantees are paid to the public entity (e.g., standard CPWD/PWD rates) — private loss claims are separate.';
      sourceIds.add('src-conflicting-municipal-rate');
    } else {
      primaryForum = 'Licensed Telecom Facility Provider (written demand) + Local Authority / DoT if unresolved';
      compensationBasis =
        'Under Section 12 of the Telecommunications Act, 2023 (for property not covered as public property under s. 11), the facility provider seeks owner/occupier agreement; if restoration is incomplete, compensation is as mutually agreed or per applicable Central Government intervention terms.';
    }
    appealOrEscalation = 'Escalate unresolved central/PSU telecom matters via CPGRAMS (pgportal.gov.in) and request RoW permission copies via RTI where needed.';
    feeDisclosure = 'CPGRAMS is free. Specific local court/dispute fees are not verified — check official notices.';
    deadlineDisclosure = 'Exact restoration deadline depends on the issued RoW permission terms — request a copy from the local authority.';
  } else if (utilityType === 'electricity_transmission_hv') {
    primaryForum = 'District Magistrate (DM) / District Collector / Deputy Commissioner + Transmission Licensee';
    compensationBasis =
      'MoP Revised Guidelines (14 Jun 2024) apply to >=66 kV tower-based transmission lines (replacing superseded 2015 benchmarks): recommend 200% of land value for tower base area (+1 m extension) and 30% for the RoW corridor, PLUS assessed crop/tree damage. Uses circle rate or DM-evaluated market rate if higher. Subject to State/UT adoption.';
    appealOrEscalation = 'Under Rule 3(3) of the Works of Licensees Rules, 2006, DM orders on permissions/compensation are subject to revision by the Appropriate State/Joint Electricity Regulatory Commission (SERC/JERC).';
    warnings.push({
      tone: 'warning',
      title: 'Verify Whether State Adopted 2024 vs. 2015 Rates',
      detail: 'Land/RoW implementation is state-dependent. The 15 Oct 2015 MoP guidelines (85% / 15%) are superseded centrally, but confirm which notification your State/UT applies to your project date.',
    });
    if (state.rowAdoptionStatus === 'stale' || state.rowAdoptionStatus === 'unverified') {
      warnings.push({
        tone: 'info',
        title: `State Adoption Status (${state.label}): Not Live-Verified`,
        detail: state.rowAdoptionNote,
      });
    }
  } else if (utilityType === 'electricity_distribution_lv') {
    primaryForum = 'Local DISCOM Sub-Division Office; District Magistrate (DM) / Commissioner of Police if objection or damage dispute arises';
    compensationBasis =
      'Under Section 67 of the Electricity Act, 2003 and Works of Licensees Rules, 2006, prior owner/occupier consent is required for private property works; objections and statutory compensation/rent are decided by the DM/authorized officer. Note: MoP 2024 transmission guideline rates (200%/30%) EXCLUDE lines below 66 kV.';
    appealOrEscalation = 'DM orders may be placed in revision before the Appropriate State/Joint Electricity Regulatory Commission (Rule 3(3)).';
  } else if (utilityType === 'petroleum_mineral_pipeline') {
    primaryForum = 'Competent Authority appointed under the PMP Act, 1962 (first instance)';
    compensationBasis =
      'Under Section 10 of the PMP Act, 1962, compensation covers removal of trees/standing crops, temporary severance, and injury to movable/immovable property or personal earnings. Structures erected AFTER the s. 3(1) preliminary notification are excluded.';
    appealOrEscalation = 'If compensation is unacceptable, either party may apply to the District Judge with local jurisdiction (s. 10). Apportionment disputes go to the District Judge (s. 11(5)).';
    deadlineDisclosure = 'Check PMP Act/Rules 1963 filing window for applications before the District Judge — not hardcoded here.';
  } else if (utilityType === 'city_gas_distribution') {
    primaryForum = 'Authorised CGD Entity (asset owner) + Municipal Body / Road-Owning Agency (street restoration)';
    compensationBasis =
      'Road restoration is typically governed by the ULB/PWD digging permit & bank guarantee. For private property or shop-access damages, send a separate written claim to the PNGRB-authorised CGD entity (not only the local digging crew).';
    appealOrEscalation = 'Escalate unresolved safety/service complaints to PNGRB (pngrb.gov.in) or your state grievance portal.';
    sourceIds.add('src-conflicting-municipal-rate');
  } else if (utilityType === 'water_sewer_drainage') {
    primaryForum = 'ULB / Municipal Corporation / Jal Board / PHED Executive Engineer';
    compensationBasis =
      'Water/sewerage works are governed by state municipal/water board laws and the contract work order. There is no single uniform central compensation formula; document independent repair quotes and request a joint site memo.';
    appealOrEscalation = 'Use your state grievance portal, RTI for the work-order/defect-liability clause, and DLSA/Lok Adalat if monetary recovery remains disputed.';
    sourceIds.add('src-conflicting-municipal-rate');
  } else if (utilityType === 'highway_road_utility') {
    primaryForum = 'NHAI Project Implementation Unit (PIU) / Highway Administration + Executing Utility Agency';
    compensationBasis =
      'Highway RoW protection is governed by the Control of National Highways (Land and Traffic) Act, 2002. Distinguish highway-land restoration from private-property/shop damage outside the acquired highway boundary.';
    appealOrEscalation = 'Escalate NHAI/MoRTH matters on CPGRAMS (pgportal.gov.in); involve the District Collectorate where private adjacent land is affected.';
  } else {
    primaryForum = 'Identify the Principal Agency First — Municipal Ward Office / Gram Panchayat / District Collectorate';
    compensationBasis =
      'Compensation rules cannot be reliably determined until the utility type and asset owner are confirmed. Do not rely on verbal assurances from unnamed subcontractors.';
    appealOrEscalation = 'File an RTI request with the local road-owning authority for the digging permission/work-order copy, responsible agency name, and restoration guarantee.';
  }

  // Context-specific tailoring
  if (landTenure === 'private_leased_tenant') {
    warnings.push({
      tone: 'info',
      title: 'Tenant / Lessee Notice',
      detail: 'Land/structure owners are normally parties to permanent property-damage claims or statutory consent. Coordinate early with the owner while keeping proof of your own movable/livelihood loss.',
    });
  }

  if (landTenure === 'highway_corridor' && utilityType !== 'highway_road_utility') {
    sourceIds.add('src-morth');
    sourceIds.add('src-nhai');
    warnings.push({
      tone: 'info',
      title: 'Dual-Authority Highway Corridor',
      detail: 'Utility work inside or beside a National Highway involves both the utility operator and the Highway Administration / NHAI PIU. Notify both in writing.',
    });
  }

  if (damageType === 'livelihood_shop_access') {
    warnings.push({
      tone: 'info',
      title: 'Livelihood & Shop-Access Loss Needs Separate Proof',
      detail: 'Standard road-cut restoration rules pay to repair the street itself, not lost business earnings. Keep daily dated access photos and anonymized loss documentation, and consult a lawyer/DLSA before assuming loss of income is recoverable automatically.',
    });
  }

  if (!contractorIdentified) {
    nextSteps.push(
      'Identify BOTH the principal utility/public agency AND the executing contractor (use the Contractor ID tab and photograph boards/markers).'
    );
  }
  nextSteps.push(
    'Preserve dated photos with scale, nearby landmarks, and any visible permit or marker code BEFORE the trench is filled or debris is cleared.'
  );
  nextSteps.push(
    `Request a joint site inspection (panchnama / site memo) in writing from: ${primaryForum}.`
  );
  if (damageType === 'property_structure' || damageType === 'crops_trees_land') {
    nextSteps.push(
      'Obtain 2 itemized independent repair estimates (or written agriculture/horticulture crop-tree assessment for farmland).'
    );
  }
  nextSteps.push(
    'Keep private acknowledgements/receipts offline; escalate only through official channels linked below. Civic Help Setu never files claims on your behalf.'
  );

  const sources = Array.from(sourceIds)
    .map((id) => resolveSourceWithFreshness(id, referenceDate))
    .filter(Boolean);

  const staleOrProblematicCount = sources.filter(
    (s) => s.freshness.status !== 'verified'
  ).length;

  return {
    ok: true,
    jurisdictionLabel: state.label,
    authorityNote: state.authorityNote,
    utilityLabel: utility.label,
    utilityPlainExplanation: utility.plainExplanation,
    damageLabel: damage.label,
    damagePlainHint: damage.plainHint,
    tenureLabel,
    primaryLaw: utility.primaryLaw,
    responsibleChain: utility.responsibleChain,
    primaryForum,
    compensationBasis,
    appealOrEscalation,
    feeDisclosure,
    deadlineDisclosure,
    warnings,
    nextSteps,
    sources,
    staleOrProblematicCount,
    referenceDate,
    ruleVersion: GUIDE_META.ruleVersion,
    noLiveIntegrationNote:
      'Static reference routing only. No live portal status, award calculation, or agency acknowledgement is connected.',
  };
}

/**
 * Simple helper to suggest likely responsible agency & verification steps
 * based on visible site clues.
 */
export function identifyAgencyFromClues({
  hasPermitBoard = false,
  hasOrangeDuct = false,
  hasHvTowerPlate = false,
  hasStreetPoleOrTransformer = false,
  hasYellowGasMarker = false,
  hasMunicipalWaterStencil = false,
  nearNationalHighway = false,
} = {}) {
  const matches = [];
  if (hasPermitBoard) {
    matches.push({
      utilityType: 'recorded_on_board',
      label: 'Site Permission Board Visible',
      action: 'Record the principal department/utility name, contractor name, permission date, and defect-liability window directly from the board (blur personal phone numbers/plates before sharing publicly).',
    });
  }
  if (hasOrangeDuct) {
    matches.push({
      utilityType: 'telecom_ofc_tower',
      label: 'Likely Telecom / Fibre Optic (OFC) Work',
      action: 'Confirm the telecom facility provider with the local Municipal/PWD office under DoT RoW Rules, 2024.',
    });
  }
  if (hasHvTowerPlate) {
    matches.push({
      utilityType: 'electricity_transmission_hv',
      label: 'Likely High-Voltage Transmission (>=66 kV)',
      action: 'Note feeder/tower markings from a safe distance and confirm ownership with District Collectorate / State TRANSCO / PowerGrid.',
    });
  }
  if (hasStreetPoleOrTransformer) {
    matches.push({
      utilityType: 'electricity_distribution_lv',
      label: 'Likely Local Electricity Distribution (DISCOM)',
      action: 'Contact the local DISCOM sub-division office with nearest pole/transformer landmark.',
    });
  }
  if (hasYellowGasMarker) {
    matches.push({
      utilityType: 'city_gas_distribution',
      label: 'Likely Petroleum / Gas Pipeline or CGD Work',
      action: 'Check whether the marker names a cross-country pipeline (PMP Act, 1962) or a local CGD company (PNGRB). If gas odour exists, evacuate and call 112.',
    });
  }
  if (hasMunicipalWaterStencil) {
    matches.push({
      utilityType: 'water_sewer_drainage',
      label: 'Likely Water / Sewerage / Municipal Drain Work',
      action: 'Verify the work order and executive engineer contact at the ward office / Jal Board / PHED.',
    });
  }
  if (nearNationalHighway) {
    matches.push({
      utilityType: 'highway_road_utility',
      label: 'Highway Corridor Jurisdiction Overlap',
      action: 'Check with the NHAI Project Implementation Unit (PIU) or Highway Administration in addition to any utility operator.',
    });
  }

  if (matches.length === 0) {
    return {
      identified: false,
      recommendedUtilityType: 'unknown_unmarked_work',
      summary: 'No definitive agency clue selected. Treat as unmarked work and request the road-cut/RoW permission copy from the Municipal/PWD office or file an RTI.',
      matches: [],
    };
  }

  const firstSpecific = matches.find((m) => m.utilityType !== 'recorded_on_board');
  return {
    identified: true,
    recommendedUtilityType: firstSpecific ? firstSpecific.utilityType : 'unknown_unmarked_work',
    summary: `Found ${matches.length} identifying clue${matches.length === 1 ? '' : 's'}. Always address notices to the principal agency/owner, not solely to the digging subcontractor.`,
    matches,
  };
}

/**
 * Generates a privacy-redacted draft notice for joint inspection & damage documentation.
 */
export function buildPrivacySafeClaimDraft({
  route,
  areaHint = '',
  incidentDate = '',
  observedAgency = '',
  damageSummary = '',
  checkedChecklistIds = [],
} = {}) {
  const safeArea = redactCivicNote(areaHint, { max: 120, multiline: false }) || '[General ward / village / landmark]';
  const safeDate = isValidIsoDate(incidentDate) ? incidentDate : '[YYYY-MM-DD]';
  const safeAgency = redactCivicNote(observedAgency, { max: 120, multiline: false }) || '[Principal utility / public agency name]';
  const safeSummary =
    redactCivicNote(damageSummary, { max: 600, multiline: true }) ||
    '[Briefly describe visible damage without personal IDs, exact flat/house numbers, or phone numbers.]';

  const checkedItems = EVIDENCE_CHECKLIST.filter((item) =>
    checkedChecklistIds.includes(item.id)
  );

  const lines = [
    'DRAFT NOTICE — FOR PERSONAL PREPARATION ONLY (NOT SUBMITTED BY CIVIC HELP SETU)',
    '==============================================================================',
    `Jurisdiction: ${route?.jurisdictionLabel || '[State / UT]'}`,
    `Primary Forum / Addressee: ${route?.primaryForum || '[Responsible Agency / DM / Authority]'}`,
    `Observed Agency / Asset Owner: ${safeAgency}`,
    `General Area / Landmark: ${safeArea}`,
    `Date Damage Noticed: ${safeDate}`,
    `Utility Work Type: ${route?.utilityLabel || '[Utility Category]'}`,
    `Damage Category: ${route?.damageLabel || '[Damage Category]'}`,
    `Reference Law / Policy: ${route?.primaryLaw || '[Verify Official Statute]'}`,
    '',
    'Subject: Request for Joint Site Inspection, Restoration, and Compensation Information — Public Utility Work Damage',
    '',
    'Respected Sir / Madam,',
    '',
    `This is to bring to your attention property/livelihood/access damage observed on or about ${safeDate} near ${safeArea} during public utility / Right-of-Way works.`,
    '',
    `Observed Damage Summary: ${safeSummary}`,
    '',
    'I request the following in writing:',
    '1. Confirmation of the principal agency, executing contractor, and copy of the RoW / road-cutting permission or work order applicable to this stretch.',
    '2. A dated joint site inspection (panchnama / site memo) before debris is cleared or temporary backfilling obscures the damage.',
    '3. Clear timelines for full restoration and information on the official statutory/policy procedure for assessing and compensating verified damage.',
    '',
    `Evidence Checklist Prepared (${checkedItems.length}/${EVIDENCE_CHECKLIST.length}):`,
    ...(checkedItems.length > 0
      ? checkedItems.map((item) => `- [x] ${item.category}: ${item.text}`)
      : ['- [ ] (No checklist items marked yet)']),
    '',
    'Note: Add your contact details and official enclosures privately when submitting directly to the authority. Remove placeholder brackets before sending.',
    `Guide Rule Version: ${GUIDE_META.ruleVersion} (Reference Date: ${route?.referenceDate || DEFAULT_REFERENCE_DATE})`,
  ];

  return lines.join('\n');
}

/**
 * Exports follow-up entries as sanitized CSV with formula-injection neutralization.
 */
export function exportFollowUpsToCsv(entries = []) {
  const headers = [
    'ID',
    'Short Label',
    'Area Hint (Redacted)',
    'State',
    'Utility Type',
    'Damage Type',
    'Stage',
    'Incident Date',
    'Next Review Date',
    'Agency Role Observed',
    'Summary Notes (Redacted)',
    'Permit Board Seen',
    'Photos With Scale',
    'Data Kind',
  ];

  const rows = entries.map((e) =>
    [
      e.id,
      redactCivicNote(e.shortLabel, { max: 100, multiline: false }),
      redactCivicNote(e.areaHint, { max: 120, multiline: false }),
      e.stateId,
      e.utilityType,
      e.damageType,
      e.stage,
      e.incidentDate,
      e.nextReviewDate,
      redactCivicNote(e.agencyRoleObserved, { max: 120, multiline: false }),
      redactCivicNote(e.summaryNotes, { max: 600, multiline: true }),
      e.permitBoardSeen ? 'Yes' : 'No',
      e.photosWithScaleTaken ? 'Yes' : 'No',
      'local_draft_unverified',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Exports follow-up entries as structured JSON marked clearly as unverified local drafts.
 */
export function exportFollowUpsToJson(entries = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  return JSON.stringify(
    {
      schemaVersion: 1,
      guideId: GUIDE_META.id,
      ruleVersion: GUIDE_META.ruleVersion,
      exportedAtReferenceDate: referenceDate,
      dataKind: 'local_draft_unverified',
      disclaimer: GUIDE_META.disclaimer,
      records: entries.map((e) => ({
        ...e,
        shortLabel: redactCivicNote(e.shortLabel, { max: 100, multiline: false }),
        areaHint: redactCivicNote(e.areaHint, { max: 120, multiline: false }),
        agencyRoleObserved: redactCivicNote(e.agencyRoleObserved, { max: 120, multiline: false }),
        summaryNotes: redactCivicNote(e.summaryNotes, { max: 600, multiline: true }),
        dataKind: 'local_draft_unverified',
      })),
    },
    null,
    2
  );
}

/**
 * Formats a sanitized GitHub-issue-ready source-correction draft.
 */
export function formatCorrectionDraft({ sourceId, issueType, details, officialUrlHint = '' }) {
  const source = SOURCE_MAP.get(sourceId);
  const safeDetails = redactCivicNote(details, { max: 600, multiline: true });
  const safeHint = safeShareableHttpsUrl(officialUrlHint);

  return [
    `### Source Update / Gap Report — Public Utility RoW Damage Guide (#${GUIDE_META.issueNumber})`,
    `- **Source ID:** ${sourceId || 'unknown'}`,
    `- **Source Title:** ${source?.title || 'Not found'}`,
    `- **Issue Type:** ${issueType}`,
    `- **Suggested Official HTTPS URL:** ${safeHint || 'None provided'}`,
    `- **Sanitized Details:** ${safeDetails}`,
    '',
    '_Prepared locally without personal data. Civic Help Setu does not submit this automatically._',
  ].join('\n');
}
