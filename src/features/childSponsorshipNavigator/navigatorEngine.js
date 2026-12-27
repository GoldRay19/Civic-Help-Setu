/**
 * @file navigatorEngine.js
 * @description Deterministic, SSR-safe pathway mapping, scholarship-boundary
 * separation, district authority & referral document filtering, school re-entry
 * & record-transfer planning, local checklist summarization, and CWE-1236-safe
 * CSV export logic for Issue #3299.
 *
 * Strictly privacy-preserving and offline:
 * - Zero network calls, zero server persistence, zero child PII transmission.
 * - Never duplicates general merit/means scholarship catalogues or guarantees
 *   sponsorship sanction, monthly disbursement, or school seat allotment.
 */

import {
  AGE_CARE_STAGE_OPTIONS,
  AREA_CONTEXT_OPTIONS,
  CARE_SPONSORSHIP_PATHWAYS,
  CATALOG_REFERENCE_DATE,
  DISTRICT_AUTHORITY_ROLES,
  FRESHNESS_THRESHOLDS,
  HARDSHIP_SITUATION_OPTIONS,
  OFFICIAL_PORTALS_DIRECTORY,
  PREPARATION_CHECKLIST_ITEMS,
  QUERY_TARGET_AUTHORITIES,
  REFERRAL_DOCUMENTS,
  SCHOOLING_STATUS_OPTIONS,
  SCHOOL_REENTRY_STEPS,
  SOURCE_BACKED_CAVEATS,
  URGENT_HELPLINES,
} from './catalog.js';
import {
  isOfficialPortalUrl,
  redactSensitiveChildText,
  safeHelplineHref,
  sanitizeCsvCell,
  scanSensitiveChildInput,
  scanUnsafeSponsorshipClaims,
} from './privacy.js';

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'Fresh (Verified within 90 days)',
  aging: 'Aging (Verified 91–180 days ago)',
  stale: 'Stale (>180 days old — verify official circular)',
  unverified: 'Unverified / Missing verification date',
});

export const TRANSITION_TYPE_OPTIONS = Object.freeze([
  { id: 'out_of_school_reentry', label: 'Out-of-school / mid-session dropout re-entry' },
  { id: 'inter_school_or_district_transfer', label: 'Transferring schools or moving districts/states due to crisis' },
  { id: 'missing_tc_or_age_proof', label: 'Transfer Certificate (TC) withheld/lost or missing birth certificate' },
  { id: 'cci_to_community_school', label: 'Transitioning from Child Care Institution (CCI) / KGBV into community school' },
  { id: 'secondary_or_open_schooling', label: 'Classes IX–XII board transfer or NIOS flexible continuity' },
]);

export const CLASS_BAND_OPTIONS = Object.freeze([
  { id: 'classes_1_to_5', label: 'Classes I–V (Primary — RTE Act covered)' },
  { id: 'classes_6_to_8', label: 'Classes VI–VIII (Upper Primary — RTE Act covered)' },
  { id: 'classes_9_to_10', label: 'Classes IX–X (Secondary — Board / State / NIOS rules)' },
  { id: 'classes_11_to_12', label: 'Classes XI–XII (Senior Secondary — Board / Stream rules)' },
]);

export const RECORD_AVAILABILITY_OPTIONS = Object.freeze([
  { id: 'has_tc_and_pen', label: 'Have Transfer Certificate (TC) and 12-digit UDISE+ PEN' },
  { id: 'has_pen_no_tc', label: 'Have previous school details / PEN, but TC is pending or delayed' },
  { id: 'missing_all_records', label: 'No TC, no PEN, or no birth record available right now' },
]);

const SITUATION_PATHWAY_MAP = Object.freeze({
  single_parent_hardship: ['mission_vatsalya_preventive', 'rte_samagra_school_continuity'],
  kinship_extended_family: ['mission_vatsalya_preventive', 'kinship_foster_care_distinction', 'rte_samagra_school_continuity'],
  parent_illness_incapacity: ['mission_vatsalya_preventive', 'rte_samagra_school_continuity'],
  post_institutional_reintegration: ['mission_vatsalya_rehabilitative', 'rte_samagra_school_continuity', 'kinship_foster_care_distinction'],
  guardian_loss_calamity_covid: ['pm_cares_and_state_crisis_check', 'mission_vatsalya_preventive', 'rte_samagra_school_continuity'],
  youth_aftercare_transition: ['aftercare_youth_18_23', 'mission_vatsalya_rehabilitative'],
  general_merit_scholarship_check: [],
});

const SITUATION_AUTHORITY_MAP = Object.freeze({
  single_parent_hardship: ['auth_dcpu_dcpo', 'auth_po_nic', 'auth_sfcac', 'auth_beo_deo', 'auth_dlsa'],
  kinship_extended_family: ['auth_dcpu_dcpo', 'auth_cwc', 'auth_po_nic', 'auth_sfcac', 'auth_beo_deo', 'auth_dlsa'],
  parent_illness_incapacity: ['auth_dcpu_dcpo', 'auth_po_nic', 'auth_sfcac', 'auth_beo_deo'],
  post_institutional_reintegration: ['auth_cwc', 'auth_dcpu_dcpo', 'auth_po_nic', 'auth_sfcac', 'auth_beo_deo'],
  guardian_loss_calamity_covid: ['auth_dcpu_dcpo', 'auth_cwc', 'auth_sfcac', 'auth_dlsa', 'auth_beo_deo'],
  youth_aftercare_transition: ['auth_dcpu_dcpo', 'auth_cwc', 'auth_sfcac', 'auth_dlsa'],
  general_merit_scholarship_check: ['auth_beo_deo'],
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
 * Computes signed day difference (endDate - startDate) for strict ISO dates.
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
 * Evaluates verification freshness relative to referenceDate.
 * @param {string | null | undefined} lastVerifiedDate
 * @param {string} [referenceDate]
 * @returns {{ status: 'fresh' | 'aging' | 'stale' | 'unverified', label: string, ageDays: number | null }}
 */
export function evaluateFreshness(lastVerifiedDate, referenceDate = CATALOG_REFERENCE_DATE) {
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

function enrichWithUrlAndFreshness(item, urlField, referenceDate = CATALOG_REFERENCE_DATE) {
  const rawUrl = item[urlField];
  const urlCheck = isOfficialPortalUrl(rawUrl);
  return {
    ...item,
    safeUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    urlStatus: urlCheck.status,
    freshness: evaluateFreshness(item.lastVerifiedDate, referenceDate),
  };
}

/**
 * Returns verified national helplines with sanitized tel: hrefs and official URLs.
 * @param {string} [referenceDate]
 */
export function getVerifiedHelplines(referenceDate = CATALOG_REFERENCE_DATE) {
  return URGENT_HELPLINES.map((item) => {
    const urlCheck = isOfficialPortalUrl(item.sourceUrl);
    return {
      ...item,
      telHref: safeHelplineHref(item.number),
      safeSourceUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
      freshness: evaluateFreshness(item.lastVerifiedDate, referenceDate),
    };
  });
}

/**
 * Evaluates caregiver inputs and recommends child-protection sponsorship pathways,
 * district authorities, school continuity steps, and source-backed caveats while
 * separating general student scholarships.
 */
export function evaluateCareContinuityPathway(
  {
    hardshipSituation = 'single_parent_hardship',
    ageCareStage = 'elementary_rte',
    schoolingStatus = 'enrolled_at_risk',
    areaContext = 'uncertain_verify_state',
  } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const situationObj =
    HARDSHIP_SITUATION_OPTIONS.find((item) => item.id === hardshipSituation) ||
    HARDSHIP_SITUATION_OPTIONS[0];
  const ageObj =
    AGE_CARE_STAGE_OPTIONS.find((item) => item.id === ageCareStage) ||
    AGE_CARE_STAGE_OPTIONS[1];
  const schoolingObj =
    SCHOOLING_STATUS_OPTIONS.find((item) => item.id === schoolingStatus) ||
    SCHOOLING_STATUS_OPTIONS[0];
  const areaObj =
    AREA_CONTEXT_OPTIONS.find((item) => item.id === areaContext) ||
    AREA_CONTEXT_OPTIONS[2];

  const isGeneralScholarshipRedirect =
    situationObj.id === 'general_merit_scholarship_check';

  const pathwayIds = new Set(SITUATION_PATHWAY_MAP[situationObj.id] || []);
  if (!isGeneralScholarshipRedirect && ageObj.id === 'aftercare_18_23') {
    pathwayIds.add('aftercare_youth_18_23');
  }
  if (
    !isGeneralScholarshipRedirect &&
    (schoolingObj.id === 'dropped_out_gap' ||
      schoolingObj.id === 'inter_district_relocation' ||
      schoolingObj.id === 'exiting_cci_shelter')
  ) {
    pathwayIds.add('rte_samagra_school_continuity');
  }

  const recommendedPathways = CARE_SPONSORSHIP_PATHWAYS.filter((item) =>
    pathwayIds.has(item.id),
  ).map((item) => enrichWithUrlAndFreshness(item, 'officialUrl', referenceDate));

  const authorityIds = SITUATION_AUTHORITY_MAP[situationObj.id] || ['auth_dcpu_dcpo'];
  const recommendedAuthorities = authorityIds
    .map((id) => DISTRICT_AUTHORITY_ROLES.find((a) => a.id === id))
    .filter(Boolean)
    .map((item) => enrichWithUrlAndFreshness(item, 'officialUrl', referenceDate));

  const caveats = SOURCE_BACKED_CAVEATS.map((item) =>
    enrichWithUrlAndFreshness(item, 'sourceUrl', referenceDate),
  );

  let areaCaveat =
    'Confirm your State/UT Child Protection Society (SCPS) and DCPU active income threshold and priority category rules before applying.';
  if (areaObj.id === 'rural_area') {
    areaCaveat =
      'Rural area context: Mission Vatsalya 2022 preventive guidelines reference ₹72,000/year rural household income benchmark (alongside category-based orphan/single-parent/illness rules) — confirm active State SCPS/DCPU ceiling.';
  } else if (areaObj.id === 'urban_area') {
    areaCaveat =
      'Urban area context: Mission Vatsalya 2022 preventive guidelines reference ₹96,000/year urban/other household income benchmark (alongside category-based orphan/single-parent/illness rules) — confirm active State SCPS/DCPU ceiling.';
  }

  let ageCaveat =
    'RTE Act statutory no-TC/no-age-proof denial rules cover ages 6–14 (Classes I–VIII); verify State/Board or NIOS pathways for ages 14–18.';
  if (ageObj.id === 'early_childhood') {
    ageCaveat =
      'Under 6 years: Combine DCPU preventive sponsorship inquiry with local Anganwadi (ICDS / Saksham Anganwadi) nutrition, health, and Balvatika school-readiness linkage.';
  } else if (ageObj.id === 'elementary_rte') {
    ageCaveat =
      'Ages 6–14 (Classes I–VIII): RTE Act Sections 4, 5 & 14 prohibit denying or delaying school admission for missing TC or birth certificate and provide Special Training for out-of-school re-entry.';
  } else if (ageObj.id === 'secondary_adolescent') {
    ageCaveat =
      'Ages 14–18 (Classes IX–XII): Mission Vatsalya sponsorship continues up to age 18; school transfer/re-entry beyond Class VIII follows State Education Dept, Board migration rules, KGBV (where eligible), or NIOS.';
  } else if (ageObj.id === 'aftercare_18_23') {
    ageCaveat =
      'Age 18–21 (up to 23): Youth leaving institutional/foster care transition from child sponsorship to JJ Act Sec. 46 After Care (requires pre-18 ICP transition review with DCPU/CWC).';
  }

  return {
    hardshipSituation: situationObj,
    ageCareStage: ageObj,
    schoolingStatus: schoolingObj,
    areaContext: areaObj,
    isGeneralScholarshipRedirect,
    recommendedPathways,
    recommendedAuthorities,
    applicableCaveats: caveats,
    areaCaveat,
    ageCaveat,
    boundaryNotice: isGeneralScholarshipRedirect
      ? 'Boundary Redirect: Routine academic merit, pre-matric/post-matric, or caste/category scholarships are outside child-protection sponsorship. Use National Scholarship Portal (NSP) or Civic Help Setu’s scholarship/fee-waiver comparison tool rather than approaching DCPU/CWC.'
      : 'Child-Protection Pathway: Focuses on family preservation, guardianship/CNCP protection, and uninterrupted schooling—distinct from merit scholarship portals.',
    duplicatesGeneralScholarshipCatalogue: false,
    determinesBindingEligibility: false,
    guaranteesSponsorshipOrAdmission: false,
    submitsOfficialApplication: false,
    protectsChildIdentityUnderSec74: true,
  };
}

/**
 * Generates an actionable school re-entry and record-transfer preparation plan.
 */
export function buildSchoolReentryPlan({
  transitionType = 'out_of_school_reentry',
  classBand = 'classes_6_to_8',
  recordAvailability = 'has_pen_no_tc',
} = {}) {
  const transitionObj =
    TRANSITION_TYPE_OPTIONS.find((item) => item.id === transitionType) ||
    TRANSITION_TYPE_OPTIONS[0];
  const classObj =
    CLASS_BAND_OPTIONS.find((item) => item.id === classBand) || CLASS_BAND_OPTIONS[1];
  const recordObj =
    RECORD_AVAILABILITY_OPTIONS.find((item) => item.id === recordAvailability) ||
    RECORD_AVAILABILITY_OPTIONS[1];

  const isElementaryRte =
    classObj.id === 'classes_1_to_5' || classObj.id === 'classes_6_to_8';

  const steps = SCHOOL_REENTRY_STEPS.map((step) => ({
    ...step,
    applicableToSelectedBand: step.applicableStages.includes(classObj.id),
  }));

  const rteProtections = isElementaryRte
    ? [
        'RTE Act Sec. 4: Right to age-appropriate admission plus Special Training bridge instruction if the child dropped out or never enrolled.',
        'RTE Act Sec. 5: Previous school must issue Transfer Certificate promptly; delay in producing a TC cannot delay or deny admission in the receiving school.',
        'RTE Act Sec. 14: No child can be denied elementary admission for lack of an official birth certificate.',
      ]
    : [
        'Classes IX–XII lie above the statutory RTE elementary age cap (14 years); check State Education Dept transfer circulars and examination board registration deadlines.',
        'Where prolonged family crisis interrupted attendance, check NIOS (nios.ac.in) secondary/senior-secondary registration or State open-school pathways.',
      ];

  const recordRecoveryActions = [];
  if (recordObj.id === 'has_tc_and_pen') {
    recordRecoveryActions.push(
      'Verify with the sending school that the child’s exit status is marked in UDISE+ SDMS so the 12-digit PEN moves into the Drop Box for immediate import by the receiving school.',
    );
  } else if (recordObj.id === 'has_pen_no_tc') {
    recordRecoveryActions.push(
      'Request provisional admission at the receiving school (mandatory under RTE Sec. 5 for Classes I–VIII) while submitting a written request to the prior school and BEO/DEO to release the TC and UDISE+ Drop Box entry.',
    );
  } else {
    recordRecoveryActions.push(
      'Seek provisional elementary entry under RTE Secs. 5 & 14 using hospital/Anganwadi age records or caregiver declaration, ask the BEO/DEO to locate the child’s existing UDISE+ PEN by previous school details without creating duplicate records, and contact DLSA (15100) if formal birth/death records are missing.',
    );
  }

  if (transitionObj.id === 'cci_to_community_school') {
    recordRecoveryActions.push(
      'Attach only the minimum required CWC restoration / DCPU education continuity forwarding letter in a sealed envelope for the School Head, and record the new school enrolment slip in the child’s Individual Care Plan (ICP).',
    );
  }

  return {
    transitionType: transitionObj,
    classBand: classObj,
    recordAvailability: recordObj,
    isElementaryRte,
    rteProtections,
    recordRecoveryActions,
    steps,
    guaranteesAdmission: false,
  };
}

/**
 * Filters district authority roles by scope and search text.
 */
export function filterDistrictAuthorities(
  { roleScope = 'all', query = '' } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const q = String(query || '').trim().toLowerCase();
  return DISTRICT_AUTHORITY_ROLES.filter((item) => {
    if (roleScope !== 'all' && item.roleScope !== roleScope) return false;
    if (!q) return true;
    const blob = [
      item.name,
      item.shortRole,
      item.statutoryBasis,
      ...item.whatTheyDo,
      ...item.whatTheyDoNotDo,
      item.whenCaregiverApproaches,
    ]
      .join(' ')
      .toLowerCase();
    return blob.includes(q);
  }).map((item) => enrichWithUrlAndFreshness(item, 'officialUrl', referenceDate));
}

/**
 * Filters referral documents by category and search text.
 */
export function filterReferralDocuments({ categoryFilter = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return REFERRAL_DOCUMENTS.filter((doc) => {
    if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
    if (!q) return true;
    const blob = [doc.title, doc.issuedBy, doc.requiredStage, doc.fallbackIfMissing, doc.privacyNote]
      .join(' ')
      .toLowerCase();
    return blob.includes(q);
  });
}

/**
 * Filters verified official portals and separated illustrative demo entries.
 */
export function filterOfficialPortals(
  { provenanceFilter = 'all', query = '' } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_PORTALS_DIRECTORY.filter((entry) => {
    if (provenanceFilter !== 'all' && entry.provenance !== provenanceFilter) return false;
    if (!q) return true;
    const blob = [entry.name, entry.authority, entry.scope, entry.contactDetail]
      .join(' ')
      .toLowerCase();
    return blob.includes(q);
  }).map((entry) => enrichWithUrlAndFreshness(entry, 'url', referenceDate));
}

/**
 * Filters source-backed eligibility caveats by topic and search query.
 */
export function filterSourceCaveats(
  { topicFilter = 'all', query = '' } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const q = String(query || '').trim().toLowerCase();
  return SOURCE_BACKED_CAVEATS.filter((item) => {
    if (topicFilter !== 'all' && item.topic !== topicFilter) return false;
    if (!q) return true;
    const blob = [item.title, item.sourceAuthority, item.caveatText].join(' ').toLowerCase();
    return blob.includes(q);
  }).map((item) => enrichWithUrlAndFreshness(item, 'sourceUrl', referenceDate));
}

/**
 * Summarizes completion state of the 12-item caregiver preparation checklist.
 * @param {string[]} checkedIds
 */
export function summarizePrepChecklist(checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const stages = [];
  const byStage = new Map();

  for (const item of PREPARATION_CHECKLIST_ITEMS) {
    if (!byStage.has(item.stage)) {
      const stageEntry = { stage: item.stage, items: [], completedCount: 0, totalCount: 0 };
      byStage.set(item.stage, stageEntry);
      stages.push(stageEntry);
    }
    const bucket = byStage.get(item.stage);
    const checked = checkedSet.has(item.id);
    bucket.items.push({ ...item, checked });
    bucket.totalCount += 1;
    if (checked) bucket.completedCount += 1;
  }

  const totalCount = PREPARATION_CHECKLIST_ITEMS.length;
  const completedCount = PREPARATION_CHECKLIST_ITEMS.filter((i) => checkedSet.has(i.id)).length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { stages, completedCount, totalCount, percent };
}

/**
 * Validates non-identifying preparation notes against JJ Act Sec. 74 child-privacy
 * rules, PII detection, and unsafe sponsorship/admission guarantee claims.
 */
export function validatePrepDraft({
  childAlias = '',
  districtLabel = '',
  targetAuthorityId = 'dcpu_dcpo',
  hardshipSummary = '',
  schoolTransferNote = '',
  caregiverQuestions = '',
} = {}) {
  const errors = [];
  const fields = [
    { name: 'Non-identifying Child Alias', value: childAlias },
    { name: 'District / Block Label', value: districtLabel },
    { name: 'Hardship Context Note', value: hardshipSummary },
    { name: 'School Re-Entry / Transfer Note', value: schoolTransferNote },
    { name: 'Questions for DCPU / BEO / School', value: caregiverQuestions },
  ];

  for (const field of fields) {
    const pii = scanSensitiveChildInput(field.value);
    if (pii.hasSensitive) {
      errors.push(
        `${field.name} appears to contain identifying child or personal details (${pii.findings.map((f) => f.label).join(', ')}). Remove names, DOBs, Aadhaar/PEN/account numbers, or contacts to keep child data private.`,
      );
    }
    const unsafe = scanUnsafeSponsorshipClaims(field.value);
    if (unsafe.hasUnsafeClaim) {
      errors.push(`${field.name}: ${unsafe.reasons.join(' ')}`);
    }
  }

  const authorityValid = QUERY_TARGET_AUTHORITIES.some((a) => a.id === targetAuthorityId);
  if (!authorityValid) {
    errors.push('Select a valid target authority office.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds an offline, redacted plain-text preparation sheet for caregiver visits
 * to DCPU, CWC, BEO/DEO, or the receiving school.
 */
export function buildLocalPrepBrief({
  childAlias = 'Child A (Non-Identifying Alias)',
  districtLabel = 'Verify District DCPU / BEO Desk',
  targetAuthorityId = 'dcpu_dcpo',
  hardshipSituation = 'single_parent_hardship',
  ageCareStage = 'elementary_rte',
  schoolingStatus = 'enrolled_at_risk',
  hardshipSummary = '',
  schoolTransferNote = '',
  caregiverQuestions = '',
  checkedIds = [],
} = {}) {
  const authority =
    QUERY_TARGET_AUTHORITIES.find((a) => a.id === targetAuthorityId) ||
    QUERY_TARGET_AUTHORITIES[0];
  const evaluation = evaluateCareContinuityPathway({
    hardshipSituation,
    ageCareStage,
    schoolingStatus,
  });
  const checklist = summarizePrepChecklist(checkedIds);

  const safeAlias =
    redactSensitiveChildText(childAlias).trim() || 'Child A (Non-Identifying Alias)';
  const safeDistrict =
    redactSensitiveChildText(districtLabel).trim() || 'Local District Desk (Verify In Person)';
  const safeHardship =
    redactSensitiveChildText(hardshipSummary).trim() ||
    'Not specified — discuss confidentially during DCPU/PO-NIC intake.';
  const safeTransfer =
    redactSensitiveChildText(schoolTransferNote).trim() ||
    'Check UDISE+ Drop Box / RTE provisional entry step with School Head / BEO.';
  const safeQuestions =
    redactSensitiveChildText(caregiverQuestions).trim() ||
    '1. Confirm active State Mission Vatsalya income/category rules and SIR schedule.\n2. Confirm school enrolment / UDISE+ transfer action needed before SFCAC review.';

  return [
    '=== CIVIC HELP SETU — PRIVATE CAREGIVER PREPARATION SHEET (OFFLINE ONLY) ===',
    'Notice: For personal offline preparation only. NOT an official DCPU/CWC/RTE application.',
    'Privacy Guard (JJ Act Sec. 74): Child identity, Aadhaar, PEN, and bank details intentionally omitted.',
    '',
    `Non-Identifying Alias: ${safeAlias}`,
    `District / Block Label: ${safeDistrict}`,
    `Target Desk: ${authority.label}`,
    `Hardship Pathway Selected: ${evaluation.hardshipSituation.label}`,
    `Age / Care Stage: ${evaluation.ageCareStage.label}`,
    `School Continuity Status: ${evaluation.schoolingStatus.label}`,
    `Checklist Progress: ${checklist.completedCount}/${checklist.totalCount} (${checklist.percent}%)`,
    '',
    'Recommended District Authorities:',
    ...evaluation.recommendedAuthorities.map((a, idx) => `  ${idx + 1}. ${a.name} — ${a.shortRole}`),
    '',
    'Caregiver Context Note (Redacted):',
    safeHardship,
    '',
    'School Re-Entry / Record-Transfer Note (Redacted):',
    safeTransfer,
    '',
    'Questions to Ask Authority Desk:',
    safeQuestions,
    '',
    'Important Caveats:',
    `  - ${evaluation.areaCaveat}`,
    `  - ${evaluation.ageCaveat}`,
    '  - Official DCPU/CWC/RTE services charge zero agent fees. Helplines: 1098 (Childline), 112 (Emergency), 15100 (DLSA Legal Aid), 1930 (Fraud).',
  ].join('\n');
}

/**
 * Exports preparation checklist status, source-backed caveats, and redacted caregiver
 * notes as a CWE-1236 formula-safe CSV document.
 */
export function exportPrepSheetCsv({
  checkedIds = [],
  childAlias = '',
  districtLabel = '',
  caregiverQuestions = '',
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const headers = ['Row Type', 'Stage / Topic', 'Item', 'Status / Value', 'Reference Note'];
  const rows = [headers];

  rows.push([
    'Meta',
    'Privacy Notice',
    'Alias / District',
    `${childAlias || 'Child A (Alias)'} | ${districtLabel || 'Unspecified District'}`,
    'Strictly local offline export; JJ Act Sec. 74 child privacy preserved',
  ]);

  for (const item of PREPARATION_CHECKLIST_ITEMS) {
    rows.push([
      'Checklist',
      item.stage,
      item.title,
      checkedSet.has(item.id) ? 'Prepared' : 'Pending',
      item.detail,
    ]);
  }

  for (const caveat of SOURCE_BACKED_CAVEATS) {
    rows.push([
      'Source Caveat',
      caveat.sourceAuthority,
      caveat.title,
      caveat.sourceUrl,
      caveat.caveatText,
    ]);
  }

  if (caregiverQuestions && caregiverQuestions.trim()) {
    rows.push([
      'Caregiver Note',
      'Authority Visit Questions',
      'Draft Questions (Redacted)',
      caregiverQuestions,
      'Do not include child name, DOB, PEN, or Aadhaar',
    ]);
  }

  return rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\n');
}
