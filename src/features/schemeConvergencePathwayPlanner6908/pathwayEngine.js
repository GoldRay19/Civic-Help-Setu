/**
 * @file pathwayEngine.js
 * @description Pure deterministic workflow engine for Issue #6908:
 * - Source freshness computation (future/invalid dates always -> `unknown`)
 * - 4-tier jurisdiction & local-body authority resolution
 * - Dynamic State/UT source binding for state-portal schemes
 * - Explicit ID-matched pairwise convergence & conflict analysis (silence -> `UNKNOWN`)
 * - Recommended application sequencing (prerequisites before dependent schemes)
 * - De-duplicated document preparation checklist with missing-doc fallbacks
 * - CWE-1236-safe public source catalog CSV export
 *
 * Reuses `CONVERGENCE_STATUS`, `SCHEME_CONVERGENCE_DISCLAIMER`, and
 * `clusterSchemesByBenefitSector` from `src/services/civicSchemeConvergenceAnalyzerService.js`
 * without modifying that shared service.
 */

import {
  CONVERGENCE_STATUS,
  SCHEME_CONVERGENCE_DISCLAIMER,
  clusterSchemesByBenefitSector,
} from '../../services/civicSchemeConvergenceAnalyzerService.js';
import {
  APPLICANT_PROFILES,
  DEFAULT_REFERENCE_DATE,
  EXTENDED_CONVERGENCE_STATUS,
  FRESHNESS_THRESHOLDS_DAYS,
  LOCAL_BODY_TYPES,
  SITUATION_MODES,
  STATE_OPTIONS,
  isValidIsoDate,
} from './schema.js';
import {
  neutralizeCsvCell,
  safeOfficialUrl,
  toPublicSourceRecord,
} from './privacy.js';
import {
  CONVERGENCE_RULES,
  DOCUMENT_CATALOG,
  ESCALATION_LADDER,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  SCHEME_CATALOG,
  STATUS_CATALOG,
} from './sources.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const SCHEME_BY_ID = new Map(SCHEME_CATALOG.map((s) => [s.id, s]));
const STATE_LABEL = new Map(STATE_OPTIONS.map((s) => [s.code, s.label]));
const LOCAL_BODY_LABEL = new Map(LOCAL_BODY_TYPES.map((t) => [t.id, t.label]));
const PROFILE_LABEL = new Map(APPLICANT_PROFILES.map((p) => [p.id, p.label]));
const SITUATION_LABEL = new Map(SITUATION_MODES.map((m) => [m.id, m.label]));

export const KNOWN_SCHEME_IDS = new Set(SCHEME_CATALOG.map((s) => s.id));

function parseUtcDateMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Resolves the state/UT portal source entry for a given state code.
 * @param {string} stateCode
 * @returns {object | undefined}
 */
export function getStateSource(stateCode) {
  return (
    OFFICIAL_SOURCES.find((s) => s.tier === 'state' && s.stateCodes.includes(stateCode)) ||
    SOURCE_BY_ID.get('state-other')
  );
}

/**
 * Resolves the appropriate source record for a scheme in the active state.
 * State-level schemes whose default sourceId is a `state-*` entry bind
 * dynamically to the selected State/UT portal so one state's URL never leaks
 * into another jurisdiction.
 * @param {object} scheme
 * @param {string} stateCode
 * @returns {object | null}
 */
export function resolveSchemeSource(scheme, stateCode) {
  if (!scheme) return null;
  if (scheme.level === 'STATE' && typeof scheme.sourceId === 'string' && scheme.sourceId.startsWith('state-')) {
    const stateSrc = getStateSource(stateCode);
    if (stateSrc) {
      return {
        ...stateSrc,
        safeUrl: stateSrc.sourceUrl ? safeOfficialUrl(stateSrc.sourceUrl) : '',
      };
    }
  }
  return getSourceById(scheme.sourceId);
}

/**
 * Looks up a catalog source by id with sanitized URL metadata.
 * @param {string} sourceId
 * @returns {object | null}
 */
export function getSourceById(sourceId) {
  const source = SOURCE_BY_ID.get(sourceId);
  if (!source) return null;
  return {
    ...source,
    safeUrl: source.sourceUrl ? safeOfficialUrl(source.sourceUrl) : '',
  };
}

/**
 * Evaluates source freshness strictly relative to `referenceDate`.
 * Unparseable, missing, or strictly future dates ALWAYS return `unknown`.
 * Sources explicitly marked `outdated` always report `outdated`.
 * @param {object} source
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh'|'aging'|'outdated'|'unknown', ageDays: number | null, label: string }}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source || typeof source !== 'object') {
    return { status: 'unknown', ageDays: null, label: 'Freshness unknown' };
  }
  if (source.verificationStatus === 'outdated') {
    const verifiedMs = parseUtcDateMs(source.lastVerifiedDate);
    const refMs = parseUtcDateMs(referenceDate);
    const ageDays =
      verifiedMs !== null && refMs !== null && refMs >= verifiedMs
        ? Math.floor((refMs - verifiedMs) / 86400000)
        : null;
    return { status: 'outdated', ageDays, label: 'Outdated / superseded' };
  }

  const verifiedMs = parseUtcDateMs(source.lastVerifiedDate);
  const refMs = parseUtcDateMs(referenceDate);
  if (verifiedMs === null || refMs === null || verifiedMs > refMs) {
    return { status: 'unknown', ageDays: null, label: 'Freshness unknown' };
  }

  const ageDays = Math.floor((refMs - verifiedMs) / 86400000);
  const thresholds =
    FRESHNESS_THRESHOLDS_DAYS[source.category] || { agingAfter: 60, outdatedAfter: 120 };

  if (ageDays > thresholds.outdatedAfter) {
    return { status: 'outdated', ageDays, label: `Outdated (${ageDays}d old)` };
  }
  if (ageDays > thresholds.agingAfter) {
    return { status: 'aging', ageDays, label: `Aging (${ageDays}d old)` };
  }
  return { status: 'fresh', ageDays, label: `Fresh (${ageDays}d old)` };
}

/**
 * Resolves the 4-tier authority routing matrix for the chosen State/UT and local body.
 */
function resolveAuthorityMatrix(stateCode, localBodyType, referenceDate) {
  const centralIds = [
    'central-myscheme',
    'central-dbtbharat',
    'central-pfms',
    'central-cpgrams',
  ];
  const stateSource = getStateSource(stateCode);

  const districtSource = SOURCE_BY_ID.get('district-collector-gap');

  let localSources;
  if (localBodyType === 'rural_panchayat') {
    localSources = [SOURCE_BY_ID.get('local-rural-panchayat')];
  } else if (localBodyType === 'urban_ulb') {
    localSources = [SOURCE_BY_ID.get('local-urban-ulb')];
  } else if (localBodyType === 'cantonment_ut') {
    localSources = [SOURCE_BY_ID.get('local-cantonment-ut')];
  } else {
    localSources = [
      SOURCE_BY_ID.get('local-rural-panchayat'),
      SOURCE_BY_ID.get('local-urban-ulb'),
    ];
  }

  const decorate = (src, role) => ({
    ...src,
    safeUrl: src.sourceUrl ? safeOfficialUrl(src.sourceUrl) : '',
    freshness: evaluateSourceFreshness(src, referenceDate),
    tierRole: role,
  });

  return [
    {
      tier: 'central',
      heading: 'Central Government & National Infrastructure',
      summary:
        'Sets national scheme frameworks, myScheme discovery, DBT/NPCI/PFMS payment rails, and CPGRAMS/RTI escalation for Central ministries.',
      entries: centralIds
        .map((id) => SOURCE_BY_ID.get(id))
        .filter(Boolean)
        .map((src) => decorate(src, 'Central policy / rail / escalation')),
    },
    {
      tier: 'state',
      heading: `State / UT Level — ${STATE_LABEL.get(stateCode) || 'Other State / UT'}`,
      summary:
        'Operates state-specific top-ups, co-branding orders, income/domicile certificates, and state grievance portals. Rules differ sharply across states.',
      entries: [decorate(stateSource, 'State portal / grievance channel')],
    },
    {
      tier: 'district',
      heading: 'District Administration & Nodal Convergence Desks',
      summary:
        'Oversees Collectorate grievance days, District Social Welfare scrutiny, Disability Medical Boards, waiting lists, and inter-department convergence.',
      entries: [decorate(districtSource, 'District gap — confirm locally')],
    },
    {
      tier: 'local',
      heading: 'Local Body / Frontline Verification Tier',
      summary:
        'Handles household intake, Gram Sabha / Ward list verification, job cards, and Letters of Recommendation. Cannot override Central/State statutory exclusions.',
      entries: localSources
        .filter(Boolean)
        .map((src) => decorate(src, 'Frontline intake & verification only')),
    },
  ];
}

function findApplicableRule(idA, idB, stateCode) {
  const pairSet = new Set([idA, idB]);
  const candidates = CONVERGENCE_RULES.filter(
    (rule) => pairSet.has(rule.pair[0]) && pairSet.has(rule.pair[1])
  );
  if (candidates.length === 0) return null;

  // Prefer state-specific rule over generic 'ALL' rule.
  const exactState = candidates.find(
    (rule) => Array.isArray(rule.applicableStates) && rule.applicableStates.includes(stateCode)
  );
  if (exactState) return exactState;

  const fallbackAll = candidates.find(
    (rule) => Array.isArray(rule.applicableStates) && rule.applicableStates.includes('ALL')
  );
  return fallbackAll || null;
}

/**
 * Evaluates pairwise convergence strictly by canonical scheme IDs + geography.
 * Silence for same-sector pairs ALWAYS resolves to `UNKNOWN` (never excluded).
 */
export function evaluateJurisdictionPair(schemeA, schemeB, stateCode, referenceDate = DEFAULT_REFERENCE_DATE) {
  const rule = findApplicableRule(schemeA.id, schemeB.id, stateCode);

  if (rule) {
    const source = getSourceById(rule.sourceId);
    const freshness = evaluateSourceFreshness(source, referenceDate);
    return {
      pairKey: [schemeA.id, schemeB.id].sort().join('__'),
      schemeAId: schemeA.id,
      schemeBId: schemeB.id,
      schemeAName: schemeA.shortName || schemeA.name,
      schemeBName: schemeB.shortName || schemeB.name,
      status: rule.status,
      ruleId: rule.id,
      ruleOrNoticeVersion: rule.ruleOrNoticeVersion,
      issuingAuthority: rule.issuingAuthority,
      applicableGeography: rule.applicableStates.includes('ALL')
        ? 'All India (verify local order)'
        : `${STATE_LABEL.get(stateCode) || stateCode} (state-specific rule)`,
      lastVerifiedDate: rule.lastVerifiedDate,
      summary: rule.summary,
      clauseExcerpt: rule.clauseExcerpt,
      source,
      freshness,
      silentUnknown: false,
    };
  }

  // Different sectors with no documented non-duplication clause -> COMPLEMENTARY (verify independently)
  if (schemeA.benefitType !== schemeB.benefitType) {
    const fallbackSource = getSourceById('central-myscheme');
    return {
      pairKey: [schemeA.id, schemeB.id].sort().join('__'),
      schemeAId: schemeA.id,
      schemeBId: schemeB.id,
      schemeAName: schemeA.shortName || schemeA.name,
      schemeBName: schemeB.shortName || schemeB.name,
      status: CONVERGENCE_STATUS.COMPLEMENTARY,
      ruleId: null,
      ruleOrNoticeVersion: 'Cross-sector baseline (no restriction recorded in catalog)',
      issuingAuthority: 'Respective Nodal Departments',
      applicableGeography: `${STATE_LABEL.get(stateCode) || stateCode} & Central baseline`,
      lastVerifiedDate: fallbackSource?.lastVerifiedDate || null,
      summary: `Different welfare sectors (${schemeA.benefitType} vs. ${schemeB.benefitType}) with no published non-duplication rule recorded here. Separate eligibility rules still apply to each scheme.`,
      clauseExcerpt: '',
      source: fallbackSource,
      freshness: evaluateSourceFreshness(fallbackSource, referenceDate),
      silentUnknown: false,
    };
  }

  // Same benefit type without explicit rule -> STRICTLY UNKNOWN (never infer exclusion from silence!)
  const fallbackSource = getSourceById('central-myscheme');
  return {
    pairKey: [schemeA.id, schemeB.id].sort().join('__'),
    schemeAId: schemeA.id,
    schemeBId: schemeB.id,
    schemeAName: schemeA.shortName || schemeA.name,
    schemeBName: schemeB.shortName || schemeB.name,
    status: EXTENDED_CONVERGENCE_STATUS.UNKNOWN,
    ruleId: null,
    ruleOrNoticeVersion: 'No explicit convergence circular catalogued',
    issuingAuthority: 'Confirm with Block / District / State Nodal Office',
    applicableGeography: `${STATE_LABEL.get(stateCode) || stateCode} (unverified rule gap)`,
    lastVerifiedDate: fallbackSource?.lastVerifiedDate || null,
    summary: `Both schemes target the same benefit sector (${schemeA.benefitType}), but no explicit convergence or exclusion circular is recorded here. Silence does NOT mean exclusion — confirm in writing with the sanctioning authority.`,
    clauseExcerpt: '',
    source: fallbackSource,
    freshness: evaluateSourceFreshness(fallbackSource, referenceDate),
    silentUnknown: true,
  };
}

/**
 * Checks whether a scheme's rural/urban scope mismatches the chosen local body.
 */
function getLocalScopeMismatch(scheme, localBodyType) {
  if (localBodyType === 'rural_panchayat' && scheme.localScope === 'urban') {
    return 'This scheme is primarily for Urban Local Bodies (ULBs). Confirm eligibility if your area is Rural / Gram Panchayat.';
  }
  if (localBodyType === 'urban_ulb' && scheme.localScope === 'rural') {
    return 'This scheme is primarily for Rural / Gram Panchayat areas. Urban residents usually check urban equivalents (e.g., PMAY-Urban).';
  }
  return '';
}

function getSequenceReason(scheme, idx) {
  if (scheme.sequencePriority === 1) {
    return 'Foundation step: household record, registry, or job card checked by downstream schemes.';
  }
  if (scheme.sequencePriority === 2) {
    return 'Core Central/base application — complete e-KYC and acknowledgement before dependent top-ups.';
  }
  return idx === 0
    ? 'Check active base-scheme rules and local circular before submitting.'
    : 'Dependent / state-linked step — confirm coexistence rule with earlier scheme(s) before filing.';
}

/**
 * Main deterministic resolver producing the entire guided workflow state.
 * @param {object} input
 * @param {string} [referenceDate]
 */
export function resolvePathwayWorkflow(input = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const stateCode = STATE_LABEL.has(input.stateCode) ? input.stateCode : 'MH';
  const localBodyType = LOCAL_BODY_LABEL.has(input.localBodyType)
    ? input.localBodyType
    : 'unsure';
  const applicantProfile = PROFILE_LABEL.has(input.applicantProfile)
    ? input.applicantProfile
    : 'unsure';
  const situationMode = SITUATION_LABEL.has(input.situationMode)
    ? input.situationMode
    : 'exploring_new';

  const uniqueIds = Array.isArray(input.selectedSchemeIds)
    ? Array.from(new Set(input.selectedSchemeIds.filter((id) => SCHEME_BY_ID.has(id))))
    : [];

  const selectedSchemes = uniqueIds.map((id) => {
    const raw = SCHEME_BY_ID.get(id);
    const source = resolveSchemeSource(raw, stateCode);
    const freshness = evaluateSourceFreshness(source, referenceDate);
    const hasStateConflict = raw.stateConflictCodes.includes(stateCode);
    const localScopeMismatch = getLocalScopeMismatch(raw, localBodyType);
    return {
      ...raw,
      source,
      freshness,
      hasStateConflict,
      localScopeMismatch,
    };
  });

  // Pairwise convergence matrix
  const convergencePairs = [];
  for (let i = 0; i < selectedSchemes.length; i += 1) {
    for (let j = i + 1; j < selectedSchemes.length; j += 1) {
      convergencePairs.push(
        evaluateJurisdictionPair(selectedSchemes[i], selectedSchemes[j], stateCode, referenceDate)
      );
    }
  }

  // Portfolio status rollup
  let overallConvergenceStatus = EXTENDED_CONVERGENCE_STATUS.UNKNOWN;
  if (convergencePairs.length > 0) {
    const statuses = new Set(convergencePairs.map((p) => p.status));
    if (statuses.has(EXTENDED_CONVERGENCE_STATUS.RESTRICTED)) {
      overallConvergenceStatus = EXTENDED_CONVERGENCE_STATUS.RESTRICTED;
    } else if (statuses.has(EXTENDED_CONVERGENCE_STATUS.CONFLICTING)) {
      overallConvergenceStatus = EXTENDED_CONVERGENCE_STATUS.CONFLICTING;
    } else if (statuses.has(EXTENDED_CONVERGENCE_STATUS.UNKNOWN)) {
      overallConvergenceStatus = EXTENDED_CONVERGENCE_STATUS.UNKNOWN;
    } else if (statuses.has(EXTENDED_CONVERGENCE_STATUS.CONDITIONAL)) {
      overallConvergenceStatus = EXTENDED_CONVERGENCE_STATUS.CONDITIONAL;
    } else {
      overallConvergenceStatus = EXTENDED_CONVERGENCE_STATUS.COMPLEMENTARY;
    }
  }

  // Cluster using the shared service helper (reused read-only!)
  const sectorClusters = Array.from(clusterSchemesByBenefitSector(selectedSchemes).entries()).map(
    ([benefitType, schemes]) => ({
      benefitType,
      count: schemes.length,
      schemeIds: schemes.map((s) => s.id),
    })
  );

  // Recommended application sequence
  const applicationSequence = [...selectedSchemes]
    .sort((a, b) => {
      if (a.sequencePriority !== b.sequencePriority) {
        return a.sequencePriority - b.sequencePriority;
      }
      return a.name.localeCompare(b.name);
    })
    .map((scheme, idx) => ({
      ...scheme,
      sequenceOrder: idx + 1,
      sequenceReason: getSequenceReason(scheme, idx),
    }));

  // De-duplicated document checklist across selected schemes
  const docMap = new Map();
  for (const scheme of selectedSchemes) {
    for (const docId of scheme.prerequisiteDocIds) {
      const def = DOCUMENT_CATALOG[docId];
      if (!def) continue;
      if (!docMap.has(docId)) {
        const source = getSourceById(def.sourceId);
        docMap.set(docId, {
          ...def,
          sharedAcross: [scheme.shortName || scheme.name],
          source,
          freshness: evaluateSourceFreshness(source, referenceDate),
        });
      } else {
        docMap.get(docId).sharedAcross.push(scheme.shortName || scheme.name);
      }
    }
  }
  const documentChecklist = Array.from(docMap.values()).sort(
    (a, b) => b.sharedAcross.length - a.sharedAcross.length
  );

  // 4-tier authority matrix
  const authorityMatrix = resolveAuthorityMatrix(stateCode, localBodyType, referenceDate);

  // Process stages enriched with point-of-use source metadata
  const processStages = PROCESS_STAGES.map((stage) => {
    const source = getSourceById(stage.sourceId);
    return {
      ...stage,
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    };
  });

  // Status catalog enriched with point-of-use sources
  const statusGuides = STATUS_CATALOG.map((item) => {
    const source = getSourceById(item.sourceId);
    return {
      ...item,
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    };
  });

  // Escalation ladder enriched with point-of-use sources (swap Step 3 with state-specific portal!)
  const statePortalSource = getStateSource(stateCode);
  const statePortalFreshness = evaluateSourceFreshness(statePortalSource, referenceDate);

  const escalationLadder = ESCALATION_LADDER.map((entry) => {
    const chosenId = entry.step === 3 && statePortalSource ? statePortalSource.id : entry.sourceId;
    const source = getSourceById(chosenId);
    return {
      ...entry,
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    };
  });

  // All sources enriched with freshness
  const allSources = OFFICIAL_SOURCES.map((src) => ({
    ...src,
    safeUrl: src.sourceUrl ? safeOfficialUrl(src.sourceUrl) : '',
    freshness: evaluateSourceFreshness(src, referenceDate),
  }));

  // Transparent data-quality & edge-case alerts
  const alerts = [];
  if (input.hasConflictNotice || convergencePairs.some((p) => p.status === 'CONFLICTING')) {
    alerts.push({
      level: 'warning',
      title: 'Conflicting or state-divergent rule flagged',
      detail:
        'At least one selected scheme pair or state order has divergent central vs. state rules. Obtain written confirmation from the nodal/sanctioning office before withdrawing or duplicating an application.',
    });
  }
  if (selectedSchemes.some((s) => s.localScopeMismatch)) {
    alerts.push({
      level: 'warning',
      title: 'Local-body geography mismatch detected',
      detail:
        'One or more selected schemes target a different rural/urban local-body tier than your selection. Verify local eligibility rules before applying.',
    });
  }
  if (statePortalSource?.verificationStatus === 'unavailable') {
    alerts.push({
      level: 'warning',
      title: `State HTTPS URL unconfirmed for ${STATE_LABEL.get(stateCode)}`,
      detail:
        statePortalSource.conflictOrGapNote ||
        'Use India.gov.in, myScheme, or your District Collectorate until verified.',
    });
  }
  if (statePortalSource?.verificationStatus === 'conflicting') {
    alerts.push({
      level: 'warning',
      title: `Multi-agency or conflicting state portal variance for ${STATE_LABEL.get(stateCode)}`,
      detail:
        statePortalSource.conflictOrGapNote ||
        'Confirm which department or parallel state portal governs your scheme before applying.',
    });
  }
  if (
    statePortalSource?.verificationStatus === 'outdated' ||
    statePortalFreshness.status === 'outdated'
  ) {
    alerts.push({
      level: 'warning',
      title: `State portal metadata outdated for ${STATE_LABEL.get(stateCode)}`,
      detail:
        'The last verified date for this state portal entry has exceeded freshness thresholds. Confirm live circulars directly before acting on deadlines.',
    });
  }
  if (input.isOfflineVerifiedPending) {
    alerts.push({
      level: 'info',
      title: 'Offline / in-person verification pending',
      detail:
        'Keep stamped acknowledgements from CSC, Gram Panchayat/Block, Ward/ULB, or District Collectorate desks until portal records synchronize.',
    });
  }
  if (
    situationMode === 'portal_down_or_outdated' ||
    selectedSchemes.some((s) => s.freshness.status === 'outdated')
  ) {
    alerts.push({
      level: 'danger',
      title: 'Portal availability or outdated-notice check active',
      detail:
        'Do not rely solely on outdated snapshots or offline web forms near a deadline. Confirm current circular dates and offline filing desks (CSC / Block / Ward / Collectorate).',
    });
  }
  if (applicantProfile === 'unsure' || localBodyType === 'unsure' || stateCode === 'OTHER') {
    alerts.push({
      level: 'info',
      title: 'Incomplete profile — broad guidance shown',
      detail:
        'Missing or unsure context fields keep recommendations intentionally broad and avoid guessing eligibility.',
    });
  }

  return {
    referenceDate,
    stateCode,
    stateLabel: STATE_LABEL.get(stateCode) || 'Other State / UT',
    localBodyType,
    localBodyLabel: LOCAL_BODY_LABEL.get(localBodyType) || 'Unsure',
    applicantProfile,
    applicantProfileLabel: PROFILE_LABEL.get(applicantProfile) || 'Unsure',
    situationMode,
    situationLabel: SITUATION_LABEL.get(situationMode) || 'Exploring',
    selectedSchemes,
    convergencePairs,
    overallConvergenceStatus,
    sectorClusters,
    applicationSequence,
    documentChecklist,
    authorityMatrix,
    processStages,
    statusGuides,
    escalationLadder,
    allSources,
    alerts,
    disclaimer: SCHEME_CONVERGENCE_DISCLAIMER,
  };
}

/**
 * Generates an RFC-4180 CSV export of the public official-source catalog with
 * CWE-1236 spreadsheet formula neutralization. Zero user data is included.
 */
export function exportPublicSourcesCsv(sources = OFFICIAL_SOURCES, referenceDate = DEFAULT_REFERENCE_DATE) {
  const columns = [
    'sourceId',
    'title',
    'tier',
    'issuingAuthority',
    'applicableGeography',
    'sourceUrl',
    'ruleOrNoticeVersion',
    'lastVerifiedDate',
    'publicationDate',
    'verificationStatus',
    'freshnessStatus',
    'conflictOrGapNote',
  ];

  const headerLine = columns.map((col) => neutralizeCsvCell(col)).join(',');
  const rows = sources.map((source) => {
    const freshness = evaluateSourceFreshness(source, referenceDate);
    const publicRow = toPublicSourceRecord(source, freshness);
    return columns.map((col) => neutralizeCsvCell(publicRow[col])).join(',');
  });

  return [headerLine, ...rows].join('\n');
}
