/**
 * @file explainerEngine.js
 * @description Pure domain logic for the Coastal Regulation Zone Classification and
 * Development-Notice Explainer (#3312): freshness evaluation, CZMP map-scale & transition
 * limitations, location-sensitive official source lookup without parcel-level legal
 * determinations, draft-vs-approved-vs-final stage decoding, authority directory filtering,
 * and privacy-/safety-checked public-notice response brief & CSV export.
 */

import {
  AUTHORITY_DIRECTORY,
  CATALOG_REFERENCE_DATE,
  CRZ_CATEGORIES,
  DOCUMENT_STAGES,
  FRESHNESS_THRESHOLDS,
  LOCATION_PROFILES,
  MISSING_FIELD_LABEL,
  NON_DETERMINATION_GUARDRAIL,
  OFFICIAL_NOTIFICATIONS,
  PUBLIC_NOTICE_RESPONSE_CHECKLIST,
} from './catalog.js';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (Last verified >180 days ago — re-check official portal)',
  unverified: 'Unverified / Missing verification date',
});

export const MAP_SCALE_BAND_LABELS = Object.freeze({
  cadastral_overlay: 'Cadastral / Site Range (≤ 1:5,000) — still requires SCZMA & datum check',
  corridor_planning: 'Planning / Corridor Scale (1:5,001 – 1:19,999) — NOT parcel-accurate',
  regional_czmp: 'Regional CZMP Grid Scale (≥ 1:20,000) — CANNOT resolve individual plots',
  unknown_scale: 'Scale Unstated — confirm scale bar & authorised sheet before relying',
});

/**
 * Checks whether a value is a strict YYYY-MM-DD calendar date.
 * @param {string | null | undefined} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Returns signed day difference (endDate - startDate) for strict ISO dates.
 * @param {string | null | undefined} startDate
 * @param {string | null | undefined} endDate
 * @returns {number | null}
 */
export function diffDays(startDate, endDate) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return null;
  const a = new Date(`${startDate}T00:00:00Z`).getTime();
  const b = new Date(`${endDate}T00:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Evaluates source verification freshness relative to referenceDate.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateSourceFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
  const ageDays = diffDays(lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { status: 'unverified', label: FRESHNESS_LABELS.unverified, ageDays: null };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.agingDays) {
    return { status: 'fresh', label: FRESHNESS_LABELS.fresh, ageDays };
  }
  if (ageDays <= FRESHNESS_THRESHOLDS.staleDays) {
    return { status: 'aging', label: FRESHNESS_LABELS.aging, ageDays };
  }
  return { status: 'stale', label: FRESHNESS_LABELS.stale, ageDays };
}

/**
 * Resolves official notification records with validated HTTPS links and freshness metadata.
 * @param {string} [referenceDate]
 * @returns {object[]}
 */
export function resolveOfficialNotifications(referenceDate = CATALOG_REFERENCE_DATE) {
  return OFFICIAL_NOTIFICATIONS.map((item) => {
    const primary = isSafeAuthorityUrl(item.sourceUrl);
    const fallback = isSafeAuthorityUrl(item.fallbackPortalUrl);
    return {
      ...item,
      safeSourceUrl: primary.valid ? primary.normalizedUrl : '',
      sourceStatus: primary.status,
      safeFallbackUrl: fallback.valid ? fallback.normalizedUrl : '',
      freshness: evaluateSourceFreshness(item.lastVerifiedDate, referenceDate),
    };
  });
}

/**
 * Filters CRZ categories by search query across code, title, rules, and map markers.
 * @param {string} [query]
 * @param {readonly object[]} [categories]
 * @returns {object[]}
 */
export function filterCrzCategories(query = '', categories = CRZ_CATEGORIES) {
  const q = String(query || '').trim().toLowerCase();
  return categories
    .filter((cat) => {
      if (!q) return true;
      const haystack = [
        cat.code,
        cat.title,
        cat.zoneType,
        cat.notificationBasis,
        cat.ndzOrSetbackRule,
        cat.mapLegendHints,
        cat.highLevelActivityNote,
        cat.commonMisconceptions,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .map((cat) => {
      const linkCheck = isSafeAuthorityUrl(cat.sourceUrl);
      return {
        ...cat,
        safeSourceUrl: linkCheck.valid ? linkCheck.normalizedUrl : '',
      };
    });
}

/**
 * Evaluates CZMP map scale, 2011 vs 2019 CZMP status, survey currency, and cadastral
 * overlay availability without making any parcel-level legal determination.
 * @param {object} [params]
 * @returns {object}
 */
export function evaluateMapReadingLimits({
  scaleDenominator = 25000,
  czmpEdition = 'approved_2019',
  surveyYear = 2019,
  hasCadastralOverlay = false,
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const refYear = isValidIsoDate(referenceDate)
    ? Number(referenceDate.slice(0, 4))
    : Number(CATALOG_REFERENCE_DATE.slice(0, 4));

  const parsedScale =
    typeof scaleDenominator === 'number'
      ? scaleDenominator
      : typeof scaleDenominator === 'string' && scaleDenominator.trim()
        ? Number(scaleDenominator)
        : null;

  const validScale =
    typeof parsedScale === 'number' &&
    Number.isFinite(parsedScale) &&
    parsedScale >= 100 &&
    parsedScale <= 1000000
      ? Math.round(parsedScale)
      : null;

  const groundPerMmMetres = validScale ? Number((validScale / 1000).toFixed(2)) : null;
  const halfMmLineMetres = validScale ? Number((0.5 * (validScale / 1000)).toFixed(2)) : null;

  let scaleBand = 'unknown_scale';
  if (validScale !== null) {
    if (validScale <= 5000) scaleBand = 'cadastral_overlay';
    else if (validScale < 20000) scaleBand = 'corridor_planning';
    else scaleBand = 'regional_czmp';
  }

  const parsedSurveyYear =
    typeof surveyYear === 'number'
      ? surveyYear
      : typeof surveyYear === 'string' && surveyYear.trim()
        ? Number(surveyYear)
        : null;

  const validSurveyYear =
    typeof parsedSurveyYear === 'number' &&
    Number.isInteger(parsedSurveyYear) &&
    parsedSurveyYear >= 1950 &&
    parsedSurveyYear <= refYear
      ? parsedSurveyYear
      : null;

  const surveyAgeYears = validSurveyYear !== null ? refYear - validSurveyYear : null;
  const findings = [];

  if (validScale === null) {
    findings.push(
      'Map scale is unstated. Confirm the published scale bar before comparing any coastal line to a property.',
    );
  } else {
    findings.push(
      `At 1:${validScale.toLocaleString('en-US')}, 1 mm on the map equals ${groundPerMmMetres} m on the ground (a 0.5 mm boundary line spans ${halfMmLineMetres} m).`,
    );
    if (scaleBand !== 'cadastral_overlay') {
      findings.push(
        'Regional/planning scale maps cannot resolve survey/khasra boundaries; superimposition on a 1:4,000 cadastral map by an authorised agency is required.',
      );
    }
  }

  if (czmpEdition === 'draft_2019') {
    findings.push(
      'Draft 2019 CZMP: Not yet operative. Earlier MoEF&CC-approved CZMP provisions continue until formal MoEF&CC approval is gazetted/issued.',
    );
  } else if (czmpEdition === 'interim_2011') {
    findings.push(
      'Interim 2011 CZMP: Where the 2019 CZMP is not yet approved for a district, 2011 CZMP setbacks (e.g., 200 m NDZ in CRZ-III and 100 m tidal waterbody buffer) continue to govern.',
    );
  } else {
    findings.push(
      'Approved 2019 CZMP selected: Confirm the district-specific MoEF&CC approval letter and sheet number on the SCZMA portal.',
    );
  }

  if (!hasCadastralOverlay) {
    findings.push(
      'No 1:4,000 cadastral survey overlay is confirmed. Visual comparison against general maps cannot determine plot status.',
    );
  }

  if (validSurveyYear === null) {
    findings.push(
      'HTL/LTL survey year is unstated; verify whether coastal erosion or accretion occurred after mapping.',
    );
  } else if (surveyAgeYears >= 5) {
    findings.push(
      `HTL/base survey (${validSurveyYear}) is ${surveyAgeYears} years old; check SCZMA records for revised shoreline or mangrove updates.`,
    );
  }

  return {
    scaleDenominator: validScale,
    groundPerMmMetres,
    halfMmLineMetres,
    scaleBand,
    scaleBandLabel: MAP_SCALE_BAND_LABELS[scaleBand],
    czmpEdition,
    surveyYear: validSurveyYear,
    surveyAgeYears,
    hasCadastralOverlay: Boolean(hasCadastralOverlay),
    parcelDeterminationPossible: false,
    findings,
    nonDeterminationDisclaimer: NON_DETERMINATION_GUARDRAIL,
  };
}

/**
 * Resolves location-sensitive official CRZ / CZMP source links for a State/UT & district
 * without ever making parcel-level legal determinations.
 * @param {{ stateId?: string, districtName?: string, localityNote?: string, referenceDate?: string }} [params]
 * @returns {object}
 */
export function resolveLocationSources({
  stateId = LOCATION_PROFILES[0].id,
  districtName = '',
  localityNote = '',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const profile =
    LOCATION_PROFILES.find((item) => item.id === stateId) ||
    LOCATION_PROFILES.find((item) => item.id === 'other_coastal_or_islands') ||
    LOCATION_PROFILES[0];

  const trimmedDistrict = String(districtName || '').trim();
  const recognizedDistrict = trimmedDistrict
    ? profile.districts.find((d) => d.toLowerCase() === trimmedDistrict.toLowerCase()) || null
    : null;

  const trimmedNote = String(localityNote || '').trim();
  const piiCheck = scanSensitiveInput(trimmedNote);
  const safeLocalityNote = trimmedNote ? redactSensitiveText(trimmedNote) : '';

  const verifiedSources = (Array.isArray(profile.sources) ? profile.sources : []).map((src) => {
    const check = isSafeAuthorityUrl(src.url);
    return {
      label: src.label,
      role: src.role,
      url: check.valid ? check.normalizedUrl : '',
      status: check.status,
      host: check.host,
    };
  });

  const freshness = evaluateSourceFreshness(profile.lastVerifiedDate, referenceDate);

  return {
    stateId: profile.id,
    stateOrUt: profile.stateOrUt,
    sczmaName: profile.sczmaName,
    districts: profile.districts,
    selectedDistrict: recognizedDistrict || trimmedDistrict || null,
    districtRecognized: Boolean(recognizedDistrict),
    czmpStatusNote: profile.czmpStatusNote,
    lastVerifiedDate: profile.lastVerifiedDate,
    freshness,
    verifiedSources,
    safeLocalityNote,
    localityHadPii: piiCheck.hasSensitive,
    localityPiiCategories: piiCheck.categories,
    parcelDeterminationSupported: false,
    determinationWarning:
      'Location lookup returns official State/UT CZMP and clearance portals only. It does NOT verify whether any specific survey number, village plot, or building lies inside CRZ-I/II/III/IV or an NDZ.',
  };
}

/**
 * Classifies a notice or CRZ document based on observable signals so residents can
 * distinguish Draft Proposals, Approved Plans, and Final Permissions.
 * @param {object} [signals]
 * @returns {object}
 */
export function classifyNoticeDocumentSignals({
  hasDraftObjectionDeadline = false,
  isProponentFormOnly = false,
  hasMoefccCzmpApproval = false,
  hasPriorCrzClearanceOrder = false,
  hasLocalBuildingSanction = false,
  isCorrigendumOrSuperseded = false,
} = {}) {
  if (isCorrigendumOrSuperseded) {
    const stageMeta = DOCUMENT_STAGES.find((s) => s.id === 'corrigendum_superseded');
    return {
      detectedStageId: stageMeta.id,
      stageLabel: stageMeta.label,
      legalEffectBadge: stageMeta.legalEffectBadge,
      isApprovedPlan: false,
      isFinalPermission: false,
      parcelDeterminationSupported: false,
      guidance:
        'A corrigendum or superseding order modifies or replaces an earlier document. Read the updated notice and parent record together before relying on dates or map sheets.',
      missingChecks: [
        'Verify the latest active notice number and extended comment deadline on SCZMA/SPCB/PARIVESH.',
      ],
    };
  }

  if (hasPriorCrzClearanceOrder && !hasDraftObjectionDeadline && !isProponentFormOnly) {
    const stageMeta = DOCUMENT_STAGES.find((s) => s.id === 'final_permission');
    const missingChecks = [
      'Verify all specific and general conditions, validity period, and whether an appeal is pending before NGT.',
    ];
    if (!hasLocalBuildingSanction) {
      missingChecks.push(
        'A Prior CRZ Clearance alone does NOT substitute for Municipal/Panchayat building sanction or SPCB Consent where applicable.',
      );
    }
    return {
      detectedStageId: stageMeta.id,
      stageLabel: stageMeta.label,
      legalEffectBadge: stageMeta.legalEffectBadge,
      isApprovedPlan: true,
      isFinalPermission: true,
      parcelDeterminationSupported: false,
      guidance:
        'Carries indicators of a Final Permission (Prior CRZ Clearance). Confirm exact project boundaries, compliance conditions, and concurrent local/SPCB permissions.',
      missingChecks,
    };
  }

  if (hasMoefccCzmpApproval && !hasDraftObjectionDeadline && !isProponentFormOnly) {
    const stageMeta = DOCUMENT_STAGES.find((s) => s.id === 'approved_plan');
    return {
      detectedStageId: stageMeta.id,
      stageLabel: stageMeta.label,
      legalEffectBadge: stageMeta.legalEffectBadge,
      isApprovedPlan: true,
      isFinalPermission: false,
      parcelDeterminationSupported: false,
      guidance:
        'Indicates an Approved Plan (CZMP). It establishes macro coastal zoning rules, NOT permission to build or undertake a project on a specific plot.',
      missingChecks: [
        'Individual projects still require Prior CRZ Clearance (where triggered) and local Municipal/Panchayat sanction.',
        'Parcel-level boundaries require 1:4,000 cadastral superimposition.',
      ],
    };
  }

  if (hasDraftObjectionDeadline || isProponentFormOnly) {
    const stageMeta = DOCUMENT_STAGES.find((s) => s.id === 'draft_proposal');
    return {
      detectedStageId: stageMeta.id,
      stageLabel: stageMeta.label,
      legalEffectBadge: stageMeta.legalEffectBadge,
      isApprovedPlan: false,
      isFinalPermission: false,
      parcelDeterminationSupported: false,
      guidance:
        'Indicates a Draft Proposal, public consultation notice, or proponent application. It does NOT create final legal permissions or replace the operative approved CZMP.',
      missingChecks: [
        'Check objection deadline, hearing venue, and official filing channel.',
        'Check whether a later corrigendum or final order has since been issued.',
      ],
    };
  }

  return {
    detectedStageId: 'ambiguous_incomplete',
    stageLabel: 'Insufficient Signals — Verify Document Header & Issuing Authority',
    legalEffectBadge: 'STAGE UNCONFIRMED · DO NOT ASSUME PERMISSION OR ZONING',
    isApprovedPlan: false,
    isFinalPermission: false,
    parcelDeterminationSupported: false,
    guidance:
      'Select at least one observable document characteristic (or inspect the official header, signature, and portal docket) before treating a notice as an approved plan or final permission.',
    missingChecks: [
      'Locate the issuing authority, gazette/order number, and date on SCZMA, PARIVESH, or e-Gazette.',
    ],
  };
}

/**
 * Resolves a sample/reference notice with URL safety, freshness, and stage metadata.
 * @param {object} rawRecord
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveNoticeExample(rawRecord, referenceDate = CATALOG_REFERENCE_DATE) {
  const stageMeta =
    DOCUMENT_STAGES.find((s) => s.id === rawRecord.stage) || DOCUMENT_STAGES[0];
  const urlCheck = isSafeAuthorityUrl(rawRecord.sourceUrl, {
    allowIllustrativeExample: Boolean(rawRecord.isIllustrativeDemo),
  });
  const freshness = evaluateSourceFreshness(rawRecord.lastVerifiedDate, referenceDate);

  return {
    ...rawRecord,
    stageLabel: stageMeta.label,
    legalEffectBadge: stageMeta.legalEffectBadge,
    isApprovedPlan: stageMeta.isApprovedPlan,
    isFinalPermission: stageMeta.isFinalPermission,
    safeSourceUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    sourceLinkStatus: urlCheck.status,
    freshness,
  };
}

/**
 * Filters resolved notice examples by stage, provenance type, and search query.
 * @param {readonly object[]} records
 * @param {{ stage?: string, provenanceType?: string, query?: string }} [filters]
 * @returns {object[]}
 */
export function filterNoticeExamples(
  records,
  { stage = 'all', provenanceType = 'all', query = '' } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return (Array.isArray(records) ? records : []).filter((rec) => {
    if (stage !== 'all' && rec.stage !== stage) return false;
    if (provenanceType !== 'all' && rec.provenanceType !== provenanceType) return false;
    if (q) {
      const hay = [
        rec.title,
        rec.jurisdiction,
        rec.issuingAuthority,
        rec.summary,
        rec.distinctionNote,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filters authority directory entries by tier and search query, ensuring safe URLs.
 * @param {{ tier?: string, query?: string }} [filters]
 * @param {readonly object[]} [directory]
 * @returns {object[]}
 */
export function filterAuthorityDirectory(
  { tier = 'all', query = '' } = {},
  directory = AUTHORITY_DIRECTORY,
) {
  const q = String(query || '').trim().toLowerCase();
  return directory
    .filter((entry) => {
      if (tier !== 'all' && entry.tier !== tier) return false;
      if (q) {
        const hay = [
          entry.name,
          entry.tier,
          entry.jurisdictionScope,
          entry.responsibilityCategory,
          entry.handlesActivities,
          entry.handlesObjections,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((entry) => {
      const primary = isSafeAuthorityUrl(entry.portalUrl);
      const secondary = isSafeAuthorityUrl(entry.secondaryUrl);
      return {
        ...entry,
        safePortalUrl: primary.valid ? primary.normalizedUrl : '',
        safeSecondaryUrl: secondary.valid ? secondary.normalizedUrl : '',
      };
    });
}

/**
 * Computes checklist completion summary.
 * @param {readonly string[]} checkedIds
 * @returns {{ completedCount: number, totalCount: number, percent: number }}
 */
export function summarizeChecklistProgress(checkedIds = []) {
  const validSet = new Set(PUBLIC_NOTICE_RESPONSE_CHECKLIST.map((item) => item.id));
  const uniqueChecked = new Set(
    (Array.isArray(checkedIds) ? checkedIds : []).filter((id) => validSet.has(id)),
  );
  const totalCount = PUBLIC_NOTICE_RESPONSE_CHECKLIST.length;
  const completedCount = uniqueChecked.size;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percent };
}

/**
 * Validates a public-notice response/clarification draft against PII and unsafe
 * parcel-level legal determination claims.
 * @param {object} [draft]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateNoticeResponseDraft(draft = {}) {
  const errors = [];
  const noticeRef = String(draft.noticeReference || '').trim();
  const parcelRef = String(draft.parcelReference || '').trim();
  const observations = String(draft.factualObservations || '').trim();
  const questions = String(draft.questionsForAuthority || '').trim();

  if (!noticeRef) {
    errors.push('Enter the notice, docket, or CZMP sheet reference you are responding to.');
  }
  if (!observations) {
    errors.push(
      'Enter factual observations (such as map scale gaps, mangrove/access impacts, or timeline discrepancies).',
    );
  }

  for (const [label, text] of [
    ['Notice reference', noticeRef],
    ['Locality / survey reference', parcelRef],
    ['Factual observations', observations],
    ['Questions for authority', questions],
  ]) {
    const pii = scanSensitiveInput(text);
    if (pii.hasSensitive) {
      errors.push(
        `${label} contains personal/sensitive details (${pii.categories.join(', ')}). Remove phone numbers, emails, Aadhaar/PAN/Voter IDs, UPI/IFSC, credentials, or 5+ decimal GPS coordinates.`,
      );
    }
    const unsafe = scanUnsafeClaims(text);
    if (unsafe.hasUnsafeClaim) {
      errors.push(`${label}: ${unsafe.matchedReasons[0]}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a printable plain-text Public-Notice Response & Authority Clarification Brief
 * (never a legal filing or parcel determination).
 * @param {object} [draft]
 * @param {object | null} [locationResult]
 * @returns {string}
 */
export function buildNoticeResponsePacket(draft = {}, locationResult = null) {
  const noticeRef = redactSensitiveText(String(draft.noticeReference || '').trim()) || MISSING_FIELD_LABEL;
  const parcelRef = redactSensitiveText(String(draft.parcelReference || '').trim()) || MISSING_FIELD_LABEL;
  const observations =
    redactSensitiveText(String(draft.factualObservations || '').trim()) || 'None entered.';
  const questions =
    redactSensitiveText(String(draft.questionsForAuthority || '').trim()) || 'None entered.';

  const stageMeta =
    DOCUMENT_STAGES.find((s) => s.id === draft.documentStage) || DOCUMENT_STAGES[0];
  const checkedIds = Array.isArray(draft.checkedIds) ? draft.checkedIds : [];
  const checkedItems = PUBLIC_NOTICE_RESPONSE_CHECKLIST.filter((item) =>
    checkedIds.includes(item.id),
  );

  const lines = [
    '====================================================================',
    'CRZ PUBLIC-NOTICE RESPONSE & AUTHORITY CLARIFICATION BRIEF (DRAFT)',
    '====================================================================',
    'NON-DETERMINATION NOTICE: This preparation note is NOT an official filing,',
    'legal opinion, or parcel-level CRZ boundary determination.',
    '',
    `1. TARGET NOTICE / CZMP SHEET REFERENCE: ${noticeRef}`,
    `   Document Stage Identified: ${stageMeta.label}`,
    `   Legal Effect Status: ${stageMeta.legalEffectBadge}`,
    `2. STATE / UT & SCZMA: ${locationResult?.stateOrUt || 'Confirm State/UT'} — ${locationResult?.sczmaName || 'Respective SCZMA'}`,
    `   District / Coastal Stretch: ${locationResult?.selectedDistrict || 'Verify district from official sheet'}`,
    `   Non-Identifying Locality / Survey Ref: ${parcelRef}`,
    '',
    '3. FACTUAL OBSERVATIONS (MAP / NOTICE / COASTAL ACCESS / ECOLOGY):',
    observations,
    '',
    '4. CLARIFICATION / INSPECTION REQUESTS FOR COMPETENT AUTHORITY:',
    questions,
    '',
    `5. CHECKLIST STEPS COMPLETED (${checkedItems.length}/${PUBLIC_NOTICE_RESPONSE_CHECKLIST.length}):`,
    ...(checkedItems.length
      ? checkedItems.map((item) => `- [${item.stepGroup}] ${item.label}`)
      : ['- No checklist items marked yet']),
    '',
    '6. VERIFIED PORTAL LINKS FOR SUBMISSION / RECORD CHECK:',
    ...(locationResult?.verifiedSources?.length
      ? locationResult.verifiedSources
          .filter((s) => s.url)
          .map((s) => `- ${s.label} (${s.role}): ${s.url}`)
      : ['- Verify official SCZMA / PARIVESH portal URL before filing']),
    '',
    `7. GUARDRAIL: ${NON_DETERMINATION_GUARDRAIL}`,
    '====================================================================',
  ];

  return lines.join('\n');
}

/**
 * Exports location portals and checklist/draft summary as CWE-1236-safe CSV.
 * @param {{ checkedIds?: string[], locationResult?: object | null, draft?: object }} [params]
 * @returns {string}
 */
export function exportChecklistAndSourcesCsv({
  checkedIds = [],
  locationResult = null,
  draft = {},
} = {}) {
  const headers = [
    'Section',
    'Item ID',
    'Group / Role',
    'Title / Prompt',
    'Status / Value',
    'Reference URL',
  ];

  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const rows = [];

  for (const item of PUBLIC_NOTICE_RESPONSE_CHECKLIST) {
    rows.push([
      'Checklist',
      item.id,
      item.stepGroup,
      item.label,
      checkedSet.has(item.id) ? 'Checked' : 'Pending',
      '',
    ]);
  }

  for (const src of locationResult?.verifiedSources || []) {
    rows.push([
      'Location Source',
      locationResult.stateId,
      src.role,
      `${locationResult.stateOrUt} — ${src.label}`,
      locationResult.freshness?.label || '',
      src.url || MISSING_FIELD_LABEL,
    ]);
  }

  if (draft.noticeReference) {
    rows.push([
      'Draft Brief',
      'notice_ref',
      draft.documentStage || 'draft_proposal',
      redactSensitiveText(String(draft.noticeReference)),
      redactSensitiveText(String(draft.parcelReference || '')),
      '',
    ]);
  }

  return [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(',')),
  ].join('\n');
}
