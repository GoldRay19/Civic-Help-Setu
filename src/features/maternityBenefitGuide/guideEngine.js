/**
 * @file guideEngine.js
 * @description Pure domain logic for Issue #3300: Maternity Benefit Claim and
 * Employer-Compliance Preparation Guide.
 *
 * Enforces:
 * - Explicit separation across applicable laws (Code on Social Security Ch. VI / Legacy MB Act,
 *   ESIC Ch. IV + Sec. 61 Continuity, DoPT CCS Leave Rules, State/PSU Rules, and Micro/PMMVY/JSY)
 *   and across employer categories.
 * - Explicit separation from workplace sexual-harassment redressal (POSH Act, 2013 IC / LC / SHe-Box).
 * - Rule-change flagging (Nov 2025 CoSS, May 2026 Central Rules, Jun 2024 CCS Surrogacy, Sep 2022 Stillbirth).
 * - Non-determination invariant: NEVER issues a final legal eligibility determination.
 */

import {
  APPLICABLE_LAW_FRAMEWORKS,
  CATALOG_REFERENCE_DATE,
  ELIGIBILITY_AND_BENEFIT_RULES,
  EMPLOYER_CATEGORIES,
  FRESHNESS_THRESHOLDS,
  JURISDICTION_SPHERES,
  MATERNITY_VS_POSH_BOUNDARY_MATRIX,
  OFFICIAL_SOURCES,
  PREPARATION_CHECKLIST_ITEMS,
  PROVENANCE_TYPES,
  REQUEST_TEMPLATE_MODES,
  RULE_CHANGE_ALERTS,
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

const lawById = new Map(APPLICABLE_LAW_FRAMEWORKS.map((item) => [item.id, item]));
const employerCategoryById = new Map(EMPLOYER_CATEGORIES.map((item) => [item.id, item]));
const jurisdictionById = new Map(JURISDICTION_SPHERES.map((item) => [item.id, item]));
const ruleById = new Map(ELIGIBILITY_AND_BENEFIT_RULES.map((item) => [item.id, item]));
const requestModeById = new Map(REQUEST_TEMPLATE_MODES.map((item) => [item.id, item]));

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
 * Adds signed calendar days to a strict YYYY-MM-DD UTC date.
 * @param {string} isoDate
 * @param {number} days
 * @returns {string | null}
 */
export function addDaysIso(isoDate, days) {
  if (!isValidIsoDate(isoDate) || !Number.isFinite(days)) return null;
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + Math.trunc(days));
  return dt.toISOString().slice(0, 10);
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
 * Resolves an official source record with safe URL check and freshness status.
 * @param {object} source
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveOfficialSource(source, referenceDate = CATALOG_REFERENCE_DATE) {
  const freshness = evaluateSourceFreshness(source?.lastVerifiedDate, referenceDate);
  const safeUrl = isSafeAuthorityUrl(source?.url) ? source.url : null;
  const isOfficial = source?.provenanceType === PROVENANCE_TYPES.OFFICIAL_SOURCE;
  return {
    ...source,
    safeUrl,
    isOfficial,
    provenanceLabel: isOfficial ? 'Verified Official Source' : '[Illustrative Demo]',
    freshness,
  };
}

/**
 * Filters official sources by search query and freshness.
 * @param {{ query?: string, freshness?: string, referenceDate?: string }} [filters]
 * @returns {object[]}
 */
export function filterOfficialSources({
  query = '',
  freshness = 'all',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_SOURCES.map((src) => resolveOfficialSource(src, referenceDate)).filter((src) => {
    if (!src.safeUrl) return false;
    if (freshness !== 'all' && src.freshness.status !== freshness) return false;
    if (!q) return true;
    const haystack = [src.title, src.authority, src.jurisdiction, src.note].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

function selectRuleChangeAlerts({ employerCategoryId, jurisdictionId, scenarioKey }) {
  const alerts = [];
  const pushById = (id) => {
    const found = RULE_CHANGE_ALERTS.find((item) => item.id === id);
    if (found && !alerts.some((a) => a.id === found.id)) alerts.push(found);
  };

  if (
    employerCategoryId === 'covered_private_non_esi' ||
    employerCategoryId === 'esi_covered_or_transition' ||
    employerCategoryId === 'contract_outsourced_fte' ||
    employerCategoryId === 'state_govt_psu_bank'
  ) {
    pushById('chg-coss-nov2025');
    pushById('chg-central-rules-may2026');
  }

  if (employerCategoryId === 'central_government_civil') {
    pushById('chg-dopt-surrogacy-jun2024');
    pushById('chg-dopt-stillbirth-sep2022');
  }

  if (scenarioKey === 'rule-commissioning-surrogacy') {
    pushById('chg-dopt-surrogacy-jun2024');
  }
  if (scenarioKey === 'rule-miscarriage-stillbirth-tubectomy') {
    pushById('chg-dopt-stillbirth-sep2022');
  }

  if (
    employerCategoryId === 'unorganised_gig_bocw' ||
    employerCategoryId === 'micro_establishment'
  ) {
    pushById('chg-gig-platform-rollout');
    pushById('chg-coss-nov2025');
  }

  if (jurisdictionId !== 'central_sphere') {
    pushById('chg-central-rules-may2026');
  }

  return alerts;
}

/**
 * Maps employer category, jurisdiction sphere, and factual context into an informational
 * preparation pathway. NEVER issues a final legal eligibility determination.
 * @param {object} [params]
 * @returns {object}
 */
export function assessPreparationPathway({
  employerCategoryId = 'covered_private_non_esi',
  jurisdictionId = 'central_sphere',
  scenarioKey = 'rule-first-two-children',
  esiDeductionStatus = 'unsure',
  headcountBand = '50_plus',
  daysWorkedBand = '80_plus',
  concurrentSexualHarassment = 'no',
} = {}) {
  const category =
    employerCategoryById.get(employerCategoryId) || employerCategoryById.get('covered_private_non_esi');
  const jurisdiction =
    jurisdictionById.get(jurisdictionId) || jurisdictionById.get('other_state_ut');
  const matchedRule =
    ruleById.get(scenarioKey) || ruleById.get('rule-first-two-children');

  const primaryLaw = lawById.get(category.primaryLawId);
  const secondaryLaws = category.secondaryLawIds
    .map((id) => lawById.get(id))
    .filter(Boolean);
  const poshTrack = lawById.get('posh_distinct_track');

  const verificationQuestions = [];
  let needsFactVerification = false;

  if (esiDeductionStatus === 'unsure') {
    needsFactVerification = true;
    verificationQuestions.push(
      'Check payslips / ESIC IP portal to confirm whether ESI deductions apply (up to ESI wage ceiling) and whether 70 contributory days exist across 2 consecutive contribution periods.',
    );
  } else if (
    esiDeductionStatus === 'yes' &&
    category.id === 'covered_private_non_esi'
  ) {
    needsFactVerification = true;
    verificationQuestions.push(
      'You indicated ESI deductions apply while selecting non-ESI private employment: verify whether ESIC pays cash maternity benefit (Ch. IV) while the employer remains bound by workplace protections (nursing breaks, crèche, no dismissal) or whether Sec. 61 transition applies.',
    );
  }

  if (headcountBand === 'unsure') {
    needsFactVerification = true;
    verificationQuestions.push(
      'Verify establishment headcount in the preceding 12 months (10+ triggers Chapter VI coverage; 50+ triggers mandatory crèche / Rule 37 allowance).',
    );
  } else if (headcountBand === 'under_10' && category.id !== 'central_government_civil') {
    needsFactVerification = true;
    verificationQuestions.push(
      'For <10 employees, confirm whether total headcount (including contract/part-time workers) ever reached 10+ in the last 12 months, whether a State notification covers smaller units, and register/check PMMVY & JSY in parallel.',
    );
  }

  if (daysWorkedBand === 'unsure' || daysWorkedBand === 'under_80') {
    needsFactVerification = true;
    if (category.id !== 'central_government_civil') {
      verificationQuestions.push(
        'Confirm exact days actually worked in the 12 months preceding expected delivery (including paid holidays/weekly offs/authorized leave counts under applicable rules) or check ESIC 70-day contributory history.',
      );
    }
  }

  if (category.id === 'contract_outsourced_fte') {
    needsFactVerification = true;
    verificationQuestions.push(
      'Confirm both the direct agency/contractor and the Principal Employer sphere (Central vs State) and check whether contract tenure overlaps with the maternity period.',
    );
  }

  if (category.id === 'state_govt_psu_bank') {
    needsFactVerification = true;
    verificationQuestions.push(
      'Obtain the published State Civil Service Leave Rules, PSU HR Manual, or Bank Bipartite Settlement — DoPT CCS (Leave) Rules do not automatically govern State/PSU staff.',
    );
  }

  if (jurisdiction.isFallback) {
    needsFactVerification = true;
    verificationQuestions.push(
      'Confirm your State/UT’s currently notified rules and forms via the CLC State Labour Departments directory before relying on Central Rules 2026 forms.',
    );
  }

  let crecheObligationNote =
    'Headcount not verified: confirm whether total establishment strength is 50+ (triggering Sec. 67 crèche & 4 daily visits; Rule 37 ₹500/month per child allowance option where Central Rules apply).';
  if (headcountBand === '50_plus') {
    crecheObligationNote =
      '50+ Employees Selected: Code on Social Security Sec. 67 (Legacy MB Act Sec. 11A) mandates a crèche facility within prescribed distance with 4 daily visits (including 2 nursing breaks). Under Social Security (Central) Rules, 2026 Rule 37, where physical crèche access is not provided, a minimum ₹500/month per child allowance (up to 2 children) is specified — verify State vs Central applicability.';
  } else if (headcountBand === '10_to_49') {
    crecheObligationNote =
      '10–49 Employees Selected: Statutory Chapter VI leave, ₹3,500 medical bonus (if no free care), dismissal protection, and 2 daily nursing breaks (Sec. 66) apply when covered, though the mandatory Sec. 67 crèche threshold begins at 50+ employees (check employer policy/State Shops rules).';
  } else if (headcountBand === 'under_10') {
    crecheObligationNote =
      'Under 10 Employees Selected: Mandatory Sec. 67 crèche (50+) and general Ch. VI coverage (10+) do not automatically trigger unless State-notified or contractually provided. Check PMMVY / JSY public schemes.';
  }

  const poshSeparationAction =
    concurrentSexualHarassment === 'yes'
      ? 'CO-OCCURRING SEXUAL HARASSMENT FLAGGED — USE TWO SEPARATE TRACKS: (1) File maternity leave, bonus, crèche, or pregnancy-dismissal claims strictly with HR / Labour Inspector-cum-Facilitator (SAMADHAN / State Labour) or ESIC / Service Authority. (2) File workplace sexual-harassment complaints separately with the POSH Internal Committee (10+ staff), District Local Committee (<10 staff or complaint against employer), or SHe-Box (https://shebox.wcd.gov.in/) within 3 months. Call 181 (Women Helpline) or 15100 (NALSA) if retaliation or safety risk exists.'
      : 'SEPARATE FROM POSH REDRESSAL: Maternity benefit claims, medical bonus withholding, nursing-break/crèche violations, and pregnancy-dismissal disputes are handled under Labour / ESIC / Service rules — NOT by the POSH Internal Committee (IC), Local Committee (LC), or SHe-Box, which govern workplace sexual harassment under the POSH Act, 2013.';

  const statusLabel = needsFactVerification
    ? 'Preparation Pathway Mapped — Fact & Rule Verification Required (No Final Legal Determination)'
    : 'Indicative Statutory Pathway Mapped — Confirm With Employer / Authority (No Final Legal Determination)';

  return {
    makesFinalLegalDetermination: false,
    guaranteesEntitlementOrPayout: false,
    submitsOfficialClaim: false,
    isPoshSexualHarassmentForum: false,
    pathwayStatus: needsFactVerification
      ? 'verification_required_before_relying'
      : 'preparation_pathway_identified',
    statusLabel,
    employerCategory: category,
    jurisdiction,
    primaryLaw,
    secondaryLaws,
    poshTrack,
    matchedRule,
    activeRuleChangeAlerts: selectRuleChangeAlerts({
      employerCategoryId: category.id,
      jurisdictionId: jurisdiction.id,
      scenarioKey: matchedRule.id,
    }),
    crecheObligationNote,
    poshSeparationAction,
    verificationQuestions,
    boundaryMatrix: MATERNITY_VS_POSH_BOUNDARY_MATRIX,
  };
}

/**
 * Computes informational notice, 48-hour payout, and 30/60-day appeal milestone dates.
 * Strictly validates ISO dates and makes no promise of binding deadlines.
 * @param {object} [dates]
 * @returns {object}
 */
export function evaluateTimelineDates({
  expectedDeliveryDate = '',
  noticeSentDate = '',
  deliveryProofDate = '',
  orderOrNoticeDate = '',
} = {}) {
  const errors = [];
  const fields = [
    ['expectedDeliveryDate', expectedDeliveryDate, 'Expected Delivery Date'],
    ['noticeSentDate', noticeSentDate, 'Notice Sent Date'],
    ['deliveryProofDate', deliveryProofDate, 'Delivery Proof Submitted Date'],
    ['orderOrNoticeDate', orderOrNoticeDate, 'Inspector Order or Employer Deprivation Notice Date'],
  ];

  for (const [, value, label] of fields) {
    if (value && !isValidIsoDate(value)) {
      errors.push(`${label} must be a valid calendar date in YYYY-MM-DD format.`);
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      makesFinalLegalDetermination: false,
      guaranteesDeadline: false,
      milestones: null,
    };
  }

  const milestones = {
    earliestPreDeliveryEightWeeks: expectedDeliveryDate
      ? addDaysIso(expectedDeliveryDate, -56)
      : null,
    earliestPreDeliverySixWeeks: expectedDeliveryDate
      ? addDaysIso(expectedDeliveryDate, -42)
      : null,
    mandatoryPostDeliveryRestEnd: deliveryProofDate
      ? addDaysIso(deliveryProofDate, 42)
      : null,
    postDeliveryFortyEightHourTarget: deliveryProofDate
      ? addDaysIso(deliveryProofDate, 2)
      : null,
    inspectorOrderThirtyDayAppealEnd: orderOrNoticeDate
      ? addDaysIso(orderOrNoticeDate, 30)
      : null,
    misconductDeprivationSixtyDayAppealEnd: orderOrNoticeDate
      ? addDaysIso(orderOrNoticeDate, 60)
      : null,
    noticeSentDate: noticeSentDate || null,
  };

  return {
    valid: true,
    errors: [],
    makesFinalLegalDetermination: false,
    guaranteesDeadline: false,
    milestones,
  };
}

/**
 * Validates the user's Employer-Request Template draft against PII leaks,
 * unsafe legal-determination claims, and POSH misrouting.
 * @param {object} [draft]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateEmployerRequestDraft(draft = {}) {
  const errors = [];
  const workplaceLabel = String(draft.workplaceOrDepartmentLabel || '').trim();
  const mode = requestModeById.get(draft.requestModeId);

  if (!workplaceLabel) {
    errors.push('Enter an Employer / Department / Contractor Name or Code before generating the template.');
  }
  if (!mode) {
    errors.push('Select a valid Employer-Request Template mode.');
  }

  const dateFields = [
    ['expectedAbsenceStartDate', draft.expectedAbsenceStartDate, 'Expected Leave Start Date'],
    ['expectedDeliveryOrEventDate', draft.expectedDeliveryOrEventDate, 'Expected Delivery / Handover / Event Date'],
    ['noticeDate', draft.noticeDate, 'Request Date'],
  ];
  for (const [, val, label] of dateFields) {
    if (val && !isValidIsoDate(val)) {
      errors.push(`${label} must be a valid YYYY-MM-DD date.`);
    }
  }

  const combinedText = [
    draft.workplaceOrDepartmentLabel,
    draft.roleOrDepartment,
    draft.daysOrServiceSummary,
    draft.complianceItemsRequested,
    draft.customNotes,
  ]
    .filter(Boolean)
    .join('\n');

  const pii = scanSensitiveInput(combinedText);
  if (pii.hasSensitiveData) {
    errors.push(
      `Remove sensitive personal, bank, or medical identifiers before generating or saving (${pii.matches.join(', ')}).`,
    );
  }

  const unsafe = scanUnsafeClaims(combinedText);
  if (unsafe.hasUnsafeClaim) {
    errors.push(...unsafe.reasons);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Builds a PII-scrubbed Employer-Request & Compliance Confirmation Template
 * based on the selected employer category, law track, and request mode.
 * @param {object} draft
 * @param {object} pathwayAssessment
 * @returns {string}
 */
export function buildEmployerRequestTemplate(draft, pathwayAssessment) {
  const mode = requestModeById.get(draft?.requestModeId) || REQUEST_TEMPLATE_MODES[0];
  const category = pathwayAssessment?.employerCategory || EMPLOYER_CATEGORIES[0];
  const jurisdiction = pathwayAssessment?.jurisdiction || JURISDICTION_SPHERES[0];
  const primaryLaw = pathwayAssessment?.primaryLaw || APPLICABLE_LAW_FRAMEWORKS[0];
  const checkedCount = Array.isArray(draft?.checkedItemIds) ? draft.checkedItemIds.length : 0;

  const workplace = redactSensitiveText(String(draft?.workplaceOrDepartmentLabel || '[Employer / Department]').trim());
  const role = redactSensitiveText(String(draft?.roleOrDepartment || '[Role / Designation — Optional]').trim());
  const requestDate = isValidIsoDate(draft?.noticeDate) ? draft.noticeDate : '[YYYY-MM-DD]';
  const startDate = isValidIsoDate(draft?.expectedAbsenceStartDate)
    ? draft.expectedAbsenceStartDate
    : '[Expected Leave Start Date]';
  const eventDate = isValidIsoDate(draft?.expectedDeliveryOrEventDate)
    ? draft.expectedDeliveryOrEventDate
    : '[Expected Delivery / Handover / Medical Event Date]';
  const serviceSummary = redactSensitiveText(
    String(draft?.daysOrServiceSummary || '').trim() ||
      'Please verify my continuous service / contributory days from official attendance and payroll records.',
  );
  const complianceAsk = redactSensitiveText(
    String(draft?.complianceItemsRequested || '').trim() || mode.summary,
  );
  const customNotes = redactSensitiveText(String(draft?.customNotes || '').trim());

  const lines = [
    '====================================================================',
    'MATERNITY BENEFIT & EMPLOYER-COMPLIANCE REQUEST TEMPLATE',
    'PREPARATION AID ONLY · NOT A FINAL LEGAL ELIGIBILITY DETERMINATION',
    '====================================================================',
    `Date: ${requestDate}`,
    `To: HR / Authorised Officer / Sanctioning Authority — ${workplace}`,
    `Role / Unit: ${role}`,
    `Selected Employer Category: ${category.label}`,
    `Selected Jurisdiction Sphere: ${jurisdiction.label}`,
    `Applicable Statutory / Rule Reference: ${primaryLaw.shortName}`,
    '',
    `Subject: ${mode.label}`,
    '',
    'Dear Sir / Madam,',
    '',
    `1. Purpose of Communication: I am writing to submit/confirm my maternity-related workplace request under ${primaryLaw.shortName} (read with applicable Central/State rules and workplace policy).`,
    `2. Indicative Timeline Details: Requesting absence / compliance review starting ${startDate}, in relation to event date ${eventDate}. Supporting medical proof (e.g., Form X / medical certificate / ESIC or CGHS certificate) will be shared separately through the official HR or designated portal channel — not via public tools.`,
    `3. Service / Coverage Reference to Verify: ${serviceSummary}`,
    `4. Specific Compliance & Benefit Items Requested: ${complianceAsk}`,
    '',
    '5. Requested Written Confirmations:',
    `   - Applicable form and submission channel (${category.noticeAndFormTrack}).`,
    '   - Applicable wage-calculation / benefit basis (including Code on Social Security Sec. 2(88) 50% allowance cap vs legacy rules, or ESIC Sec. 61 transition status where relevant).',
    '   - Pre-delivery payment schedule and post-delivery 48-hour settlement process upon delivery proof (Sec. 62), plus ₹3,500 medical bonus (Sec. 64) if free pre/post-natal care is not provided (or ESIC confinement coordination).',
    '   - Workplace protections & return-to-work compliance: Sec. 59 work restrictions, Sec. 66 nursing breaks (2/day until 15 months), Sec. 67 / Rule 37 crèche access or allowance (50+ establishments), Sec. 60(5) mutual WFH consideration, and Sec. 68 service protection.',
    '   - Written acknowledgement with date and reference number.',
  ];

  if (customNotes) {
    lines.push('', `6. Additional Factual Notes (PII-Scrubbed): ${customNotes}`);
  }

  lines.push(
    '',
    `Private Preparation Checklist Completed: ${checkedCount}/${PREPARATION_CHECKLIST_ITEMS.length} item(s).`,
    `Escalation / Grievance Forum Reference (if unresolved): ${category.complaintForum}`,
    'Boundary Note: This is a private preparation template for maternity benefit and employer compliance only. It is NOT a POSH Act workplace sexual-harassment complaint and does NOT constitute a binding legal eligibility determination.',
    '',
    'Sincerely,',
    '[Employee Name & Employee ID — fill offline before sending]',
  );

  return lines.join('\n');
}

/**
 * Exports the private preparation checklist and selected pathway summary as CWE-1236-safe CSV.
 * @param {{ checkedItemIds?: string[], pathwayAssessment?: object }} [params]
 * @returns {string}
 */
export function exportChecklistAndRulesCsv({
  checkedItemIds = [],
  pathwayAssessment = null,
} = {}) {
  const checkedSet = new Set(Array.isArray(checkedItemIds) ? checkedItemIds : []);
  const assessment = pathwayAssessment || assessPreparationPathway();

  const header = [
    'Row Type',
    'Stage / Category',
    'Item / Pathway Detail',
    'Completed / Status',
    'Rule / Boundary Note',
  ]
    .map(sanitizeCsvCell)
    .join(',');

  const summaryRow = [
    'Pathway Context (No Final Determination)',
    assessment.employerCategory.label,
    `${assessment.primaryLaw.shortName} | ${assessment.jurisdiction.label}`,
    assessment.statusLabel,
    'Separate from POSH sexual-harassment redressal; confirm facts with HR/ESIC/Authority.',
  ]
    .map(sanitizeCsvCell)
    .join(',');

  const itemRows = PREPARATION_CHECKLIST_ITEMS.map((item) =>
    [
      'Private Checklist',
      item.stage,
      item.label,
      checkedSet.has(item.id) ? 'Checked' : 'Pending',
      item.hint,
    ]
      .map(sanitizeCsvCell)
      .join(','),
  );

  return [header, summaryRow, ...itemRows].join('\n');
}
