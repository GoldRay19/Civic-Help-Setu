/**
 * @file navigatorEngine.js
 * @description Pure domain logic for Issue #3308: Apprenticeship Contract, Stipend and
 * Training-Grievance Navigator. Covers source freshness evaluation, legal-status
 * distinction (apprentice vs regular employee vs unregistered trainee — never implying
 * every trainee is legally an apprentice), G.S.R. 610(E) / Rule 11–13 contract & stipend
 * checking, escalation contact routing, checklist resolution, grievance draft validation,
 * and CWE-1236-safe CSV export.
 */

import {
  CATALOG_REFERENCE_DATE,
  DISCREPANCY_CHECKLIST,
  DISCREPANCY_GROUNDS,
  ESCALATION_CONTACTS,
  FRAMEWORK_RECORDS,
  FRESHNESS_THRESHOLDS,
  JURISDICTION_PROFILES,
  MISSING_FIELD_LABEL,
  NON_APPRENTICE_AND_NON_ADJUDICATION_GUARDRAIL,
  STIPEND_TIERS_GSR_610E,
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
 * Resolves a framework/portal catalog record with URL verification and freshness status.
 * @param {object} record
 * @param {string} [referenceDate]
 * @returns {object}
 */
export function resolveFrameworkRecord(record, referenceDate = CATALOG_REFERENCE_DATE) {
  const urlCheck = isSafeAuthorityUrl(record.officialUrl);
  const freshness = evaluateSourceFreshness(record.lastVerifiedDate, referenceDate);
  return {
    ...record,
    publishedDateDisplay: isValidIsoDate(record.publishedDate)
      ? record.publishedDate
      : MISSING_FIELD_LABEL,
    urlCheck,
    safeOfficialUrl: urlCheck.valid ? urlCheck.normalizedUrl : null,
    freshness,
  };
}

/**
 * Filters framework/portal records by track, provenance, freshness, and query.
 * @param {object[]} records
 * @param {object} [filters]
 * @returns {object[]}
 */
export function filterFrameworkRecords(
  records = FRAMEWORK_RECORDS.map((r) => resolveFrameworkRecord(r)),
  { frameworkTrack = 'all', provenanceType = 'all', freshness = 'all', query = '' } = {},
) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return records.filter((item) => {
    if (frameworkTrack !== 'all' && item.frameworkTrack !== frameworkTrack) return false;
    if (provenanceType !== 'all' && item.provenanceType !== provenanceType) return false;
    if (freshness !== 'all' && item.freshness?.status !== freshness) return false;
    if (normalizedQuery) {
      const haystack = [
        item.title,
        item.summary,
        item.ruleReference,
        item.appliesTo,
        item.portalAuthority,
        item.jurisdictionName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Distinguishes whether a workplace arrangement looks like a registered statutory
 * apprentice (NAPS/NATS), a regular employee, or an unregistered trainee/intern —
 * explicitly NEVER implying that every workplace trainee is legally an apprentice.
 *
 * @param {object} [params]
 * @returns {object}
 */
export function evaluateTraineeStatus({
  portalRegistration = 'registered_naps',
  roleLabel = 'apprentice_designated_optional',
  trainingStructure = 'structured_curriculum_with_mentor',
  deductionPattern = 'stipend_only_no_epf_esi',
} = {}) {
  const flags = [];
  let classificationId;
  let classificationLabel;
  let legallyStatutoryApprenticeLikely;
  let applicableFramework;
  let recommendedChannel;
  let primaryPortalUrl;

  if (portalRegistration === 'registered_naps') {
    classificationId = 'statutory_apprentice_naps';
    classificationLabel = 'Statutory Apprentice Indicator — NAPS / Trade Track (Registered Contract)';
    legallyStatutoryApprenticeLikely = true;
    applicableFramework = 'Apprentices Act, 1961 (Sec. 18 trainee status) & Apprenticeship Rules, 1992 (NAPS)';
    recommendedChannel =
      'Verify approved contract on Apprenticeship India; escalate unresolved contract/stipend/training breaches to your Jurisdictional Apprenticeship Adviser / RDSDE.';
    primaryPortalUrl = 'https://www.apprenticeshipindia.gov.in/';
  } else if (portalRegistration === 'registered_nats') {
    classificationId = 'statutory_apprentice_nats';
    classificationLabel =
      'Statutory Apprentice Indicator — NATS Graduate/Diploma Track (Registered Contract)';
    legallyStatutoryApprenticeLikely = true;
    applicableFramework =
      'Apprentices Act, 1961 (Sec. 18 trainee status) & Apprenticeship Rules, 1992 (NATS / BOAT-BOPT)';
    recommendedChannel =
      'Verify contract and DBT status on NATS 2.0; escalate unresolved grievances to your regional BOAT/BOPT or Central Apprenticeship Adviser.';
    primaryPortalUrl = 'https://nats.education.gov.in/';
  } else if (roleLabel === 'regular_worker') {
    classificationId = 'regular_employee';
    classificationLabel = 'Regular Employee / Contract Worker (NOT an Apprentice)';
    legallyStatutoryApprenticeLikely = false;
    applicableFramework =
      'Employment Contract, Minimum Wages Act, Payment of Wages Act, Industrial Disputes / Labour Codes, EPF & ESI';
    recommendedChannel =
      'Use HR / internal grievance mechanism, then Jurisdictional Labour Commissioner or Ministry of Labour SAMADHAN Portal.';
    primaryPortalUrl = 'https://samadhan.labour.gov.in/';
  } else {
    classificationId = 'unregistered_trainee_not_apprentice';
    classificationLabel =
      'Unregistered Trainee / Intern / Probationer (NOT Automatically an Apprentice)';
    legallyStatutoryApprenticeLikely = false;
    applicableFramework =
      'Not covered as a statutory apprentice without a registered NAPS/NATS contract; governed by offer letter, academic MoU, or regular labour law if performing worker duties.';
    recommendedChannel =
      'Do NOT assume Section 18 apprentice status or NAPS/NATS protection. Request written clarification of registration, or check college placement cell / Labour Commissioner (SAMADHAN) if performing regular employee work.';
    primaryPortalUrl = 'https://samadhan.labour.gov.in/';
  }

  if (
    (portalRegistration === 'unregistered_written_offer' ||
      portalRegistration === 'verbal_only' ||
      portalRegistration === 'unknown') &&
    (roleLabel === 'apprentice_designated_optional' || roleLabel === 'apprentice_grad_diploma')
  ) {
    flags.push(
      'Critical Mismatch: A job letter or verbal promise calling you an "Apprentice" without NAPS/NATS portal contract registration does NOT automatically make you a statutory apprentice under the Apprentices Act, 1961.',
    );
  }

  if (
    legallyStatutoryApprenticeLikely &&
    trainingStructure === 'production_work_no_curriculum'
  ) {
    flags.push(
      'Training Obligation Discrepancy: Registered apprentices must receive structured trade/departmental training and supervision (Sec. 11 & 14), not routine unmentored production work.',
    );
  }

  if (legallyStatutoryApprenticeLikely && deductionPattern === 'epf_esi_salary_deductions') {
    flags.push(
      'Status & Deduction Mismatch: Section 18 treats statutory apprentices as trainees rather than workers; unexplained EPF/ESI deductions or employee payroll classifications should be clarified against your registered contract.',
    );
  }

  if (!legallyStatutoryApprenticeLikely && deductionPattern === 'unpaid_or_ad_hoc') {
    flags.push(
      'Unregistered / Unpaid Trainee Alert: Unregistered workplace trainees are not covered by NAPS/NATS minimum stipend DBT. If performing productive worker duties, check applicable minimum wage & Labour Commissioner rules.',
    );
  }

  if (portalRegistration === 'registered_naps' && roleLabel === 'apprentice_grad_diploma') {
    flags.push(
      'Track Cross-Check: Engineering graduate/diploma apprenticeships usually register on NATS (BOAT/BOPT), though some degree/optional trades use NAPS. Confirm which portal issued your contract ID.',
    );
  }

  const urlCheck = isSafeAuthorityUrl(primaryPortalUrl);

  return {
    classificationId,
    classificationLabel,
    legallyStatutoryApprenticeLikely,
    neverImpliesAllTraineesAreApprentices: true,
    canAdjudicateLegalStatus: false,
    applicableFramework,
    recommendedChannel,
    primaryPortalUrl: urlCheck.valid ? urlCheck.normalizedUrl : 'https://www.apprenticeshipindia.gov.in/',
    flags,
    boundaryNote: NON_APPRENTICE_AND_NON_ADJUDICATION_GUARDRAIL,
  };
}

/**
 * Evaluates apprentice stipend, payment timing, leave deductions, working hours, and
 * termination process against Apprenticeship Rules, 1992 (including G.S.R. 610(E) 2025).
 * @param {object} [params]
 * @returns {object}
 */
export function evaluateContractAndStipend({
  tierId = 'iti_certificate',
  monthlyStipendInr = '',
  paidByDayOfNextMonth = 'on_or_before_10',
  leaveDeductionApplied = 'no',
  weeklyHours = '',
  under18NightOrOutsideWindow = 'no',
  terminationWithoutAdviser = 'no',
} = {}) {
  const tier =
    STIPEND_TIERS_GSR_610E.find((item) => item.id === tierId) || STIPEND_TIERS_GSR_610E[0];

  const findings = [];
  const parsedStipend =
    typeof monthlyStipendInr === 'number'
      ? monthlyStipendInr
      : typeof monthlyStipendInr === 'string' && monthlyStipendInr.trim()
        ? Number(monthlyStipendInr)
        : null;

  let stipendStatus = 'not_entered';
  if (parsedStipend !== null && Number.isFinite(parsedStipend) && parsedStipend >= 0) {
    if (parsedStipend < tier.previousMinInr) {
      stipendStatus = 'below_legacy_and_revised_floor';
      findings.push(
        `Entered stipend (₹${parsedStipend}/mo) is below both the revised G.S.R. 610(E) minimum (₹${tier.revisedMinInr}/mo, effective 11 Sep 2025) and the prior baseline (₹${tier.previousMinInr}/mo) for ${tier.qualification}.`,
      );
    } else if (parsedStipend < tier.revisedMinInr) {
      stipendStatus = 'below_gsr_610e_revised_floor';
      findings.push(
        `Entered stipend (₹${parsedStipend}/mo) is below the revised G.S.R. 610(E) minimum of ₹${tier.revisedMinInr}/mo (effective 11 Sep 2025) for ${tier.qualification}. Confirm your contract effective/renewal date and NAPS/NATS portal circular.`,
      );
    } else {
      stipendStatus = 'meets_minimum_floor';
    }
  }

  if (paidByDayOfNextMonth === 'after_10' || paidByDayOfNextMonth === 'unpaid') {
    findings.push(
      'Payment Timing Discrepancy (Rule 11): Monthly stipend must ordinarily be paid on or before the 10th day of the following month. Log exact unpaid/late months and portal attendance approval status.',
    );
  }

  if (leaveDeductionApplied === 'yes') {
    findings.push(
      'Improper Deduction Alert (Rule 11 & Rule 13): Deductions from stipend are not permitted for sanctioned casual leave (up to 12 days/yr) or medical leave (up to 15 days/yr).',
    );
  }

  const parsedHours =
    typeof weeklyHours === 'number'
      ? weeklyHours
      : typeof weeklyHours === 'string' && weeklyHours.trim()
        ? Number(weeklyHours)
        : null;

  if (parsedHours !== null && Number.isFinite(parsedHours) && parsedHours > 48) {
    findings.push(
      `Working Hours Discrepancy (Rule 12): Entered ${parsedHours} hrs/week exceeds the 42–48 hr/week trade apprentice band (inclusive of Related Instruction). Check department schedule and registered contract terms.`,
    );
  }

  if (under18NightOrOutsideWindow === 'yes') {
    findings.push(
      'Under-18 Timing Alert (Rule 12): Apprentices under 18 years cannot be scheduled outside 8:00 AM – 6:00 PM without specific Apprenticeship Adviser approval.',
    );
  }

  if (terminationWithoutAdviser === 'yes') {
    findings.push(
      'Premature Termination Discrepancy (Section 7 & Rule 8): Registered apprenticeship contracts require Apprenticeship Adviser application/approval for premature termination — verbal dismissal is non-compliant.',
    );
  }

  return {
    tier,
    stipendStatus,
    parsedStipend: Number.isFinite(parsedStipend) ? parsedStipend : null,
    parsedHours: Number.isFinite(parsedHours) ? parsedHours : null,
    findings,
    hasDiscrepancy: findings.length > 0,
    canAdjudicatePayout: false,
    ruleSummary:
      'Verification note: Statutory minimum floors apply to valid contracts registered under the Apprentices Act, 1961. Unregistered workplace trainees are NOT automatically entitled to NAPS/NATS statutory stipend mechanisms.',
  };
}

/**
 * Resolves a state/regional jurisdiction profile with verified HTTPS links.
 * @param {string} jurisdictionId
 * @returns {object}
 */
export function resolveJurisdictionProfile(jurisdictionId) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) || JURISDICTION_PROFILES[0];
  const primaryCheck = isSafeAuthorityUrl(profile.portalUrl);
  const secondaryCheck = isSafeAuthorityUrl(profile.secondaryPortalUrl);
  const nonApprenticeCheck = isSafeAuthorityUrl(profile.nonApprenticeUrl);
  return {
    ...profile,
    publishedDateDisplay: isValidIsoDate(profile.publishedDate)
      ? profile.publishedDate
      : MISSING_FIELD_LABEL,
    freshness: evaluateSourceFreshness(profile.lastVerifiedDate),
    safePortalUrl: primaryCheck.valid ? primaryCheck.normalizedUrl : null,
    safeSecondaryPortalUrl: secondaryCheck.valid ? secondaryCheck.normalizedUrl : null,
    safeNonApprenticeUrl: nonApprenticeCheck.valid ? nonApprenticeCheck.normalizedUrl : null,
  };
}

/**
 * Filters escalation contacts by jurisdiction, channel category, and search query.
 * @param {object} [params]
 * @returns {object[]}
 */
export function filterEscalationContacts({
  jurisdictionId = 'all',
  channelCategory = 'all',
  query = '',
} = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  return ESCALATION_CONTACTS.map((entry) => {
    const urlCheck = isSafeAuthorityUrl(entry.officialUrl);
    return {
      ...entry,
      safeOfficialUrl: urlCheck.valid ? urlCheck.normalizedUrl : null,
      freshness: evaluateSourceFreshness(entry.lastVerifiedDate),
    };
  }).filter((entry) => {
    if (
      jurisdictionId !== 'all' &&
      entry.jurisdictionId !== jurisdictionId &&
      entry.jurisdictionId !== 'central'
    ) {
      return false;
    }
    if (channelCategory !== 'all' && entry.channelCategory !== channelCategory) return false;
    if (normalizedQuery) {
      const haystack = [entry.name, entry.track, entry.role, entry.whenToUse]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });
}

/**
 * Returns discrepancy checklist items with verified HTTPS reference links.
 * @returns {object[]}
 */
export function resolveDiscrepancyChecklist() {
  return DISCREPANCY_CHECKLIST.map((item) => {
    const urlCheck = isSafeAuthorityUrl(item.sourceUrl);
    return {
      ...item,
      safeSourceUrl: urlCheck.valid ? urlCheck.normalizedUrl : null,
    };
  });
}

/**
 * Validates grievance / clarification draft fields against completeness, PII leakage,
 * and blanket trainee/adjudication claims before generating a local export.
 * @param {object} [draft]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateGrievanceDraft(draft = {}) {
  const errors = [];
  const registrationState = String(draft.registrationState || '').trim();
  const establishmentContext = String(draft.establishmentContext || '').trim();
  const factualSummary = String(draft.factualSummary || '').trim();
  const writtenQuestions = String(draft.writtenQuestions || '').trim();
  const selectedGrounds = Array.isArray(draft.selectedGrounds) ? draft.selectedGrounds : [];

  if (!registrationState) {
    errors.push('Select your contract registration status (NAPS, NATS, or Unregistered Trainee/Employee).');
  }
  if (establishmentContext.length < 4) {
    errors.push('Enter the establishment/sector & trade context (without sensitive bank/ID numbers).');
  }
  if (selectedGrounds.length === 0) {
    errors.push('Select at least one discrepancy ground from the list.');
  }
  if (factualSummary.length < 15) {
    errors.push('Provide at least 15 characters describing the factual contract/stipend/training mismatch.');
  }

  const combinedText = [establishmentContext, factualSummary, writtenQuestions].join(' ');
  const piiCheck = scanSensitiveInput(combinedText);
  if (piiCheck.hasSensitive) {
    errors.push(
      `Remove sensitive personal/financial data (${piiCheck.categories.join(', ')}) before exporting. Never put bank account numbers, IFSC, Aadhaar, PAN, OTPs, phone numbers, or emails in a template draft.`,
    );
  }

  const unsafeCheck = scanUnsafeClaims(combinedText);
  if (unsafeCheck.hasUnsafeClaim) {
    errors.push(...unsafeCheck.reasons);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a privacy-safe, source-cited grievance & clarification preparation brief.
 * @param {object} draft
 * @param {object} [jurisdictionProfile]
 * @returns {string}
 */
export function buildGrievanceBrief(draft, jurisdictionProfile) {
  const profile = jurisdictionProfile || resolveJurisdictionProfile('central');
  const checkedIds = Array.isArray(draft.checkedItemIds) ? draft.checkedItemIds : [];
  const resolvedChecklist = resolveDiscrepancyChecklist();
  const checkedItems = resolvedChecklist.filter((item) => checkedIds.includes(item.id));
  const selectedGroundLabels = DISCREPANCY_GROUNDS.filter((g) =>
    (draft.selectedGrounds || []).includes(g.id),
  ).map((g) => g.label);

  const lines = [
    'APPRENTICESHIP CONTRACT, STIPEND & TRAINING GRIEVANCE PREPARATION BRIEF',
    '======================================================================',
    `Jurisdiction Focus: ${profile.name}`,
    `Contract / Registration Status: ${redactSensitiveText(draft.registrationState || '')}`,
    `Establishment / Trade Context: ${redactSensitiveText(draft.establishmentContext || '')}`,
    `Affected Period (Months/Dates): ${redactSensitiveText(draft.affectedPeriod || 'Not specified')}`,
    '',
    'STATUTORY BOUNDARY NOTICE:',
    NON_APPRENTICE_AND_NON_ADJUDICATION_GUARDRAIL,
    '',
    'DISCREPANCY GROUNDS FLAGGED:',
    ...(selectedGroundLabels.length
      ? selectedGroundLabels.map((label) => `- ${label}`)
      : ['- None selected']),
    '',
    'FACTUAL OBSERVATION SUMMARY (PII-SCRUBBED):',
    redactSensitiveText(draft.factualSummary || ''),
    '',
    'WRITTEN CLARIFICATION / ACTION REQUESTED:',
    redactSensitiveText(
      draft.writtenQuestions ||
        'Please confirm registered contract status, provide a month-wise stipend & attendance reconciliation under Rule 11/Rule 13, and confirm the competent grievance authority.',
    ),
    '',
    'VERIFIED CHECKLIST REFERENCES:',
    ...(checkedItems.length
      ? checkedItems.map(
          (item) =>
            `- [${item.stage}] ${item.label} | Ref: ${item.documentRef}${item.safeSourceUrl ? ` (${item.safeSourceUrl})` : ''}`,
        )
      : ['- No checklist items checked yet']),
    '',
    'OFFICIAL ESCALATION PORTALS:',
    `- NAPS Authority: ${profile.napsAuthority}`,
    `- NATS Authority: ${profile.natsAuthority}`,
    ...(profile.safePortalUrl ? [`- Primary Portal: ${profile.safePortalUrl}`] : []),
    ...(profile.safeSecondaryPortalUrl
      ? [`- Secondary / Regional Portal: ${profile.safeSecondaryPortalUrl}`]
      : []),
    ...(profile.safeNonApprenticeUrl
      ? [`- Non-Apprentice / Regular Worker Route: ${profile.safeNonApprenticeUrl}`]
      : []),
    '- Central Grievance Portal (CPGRAMS): https://pgportal.gov.in/',
    '- Free Legal Aid (NALSA Helpline): 15100 (https://nalsa.gov.in/)',
    '',
    'NOTE: Generated locally in your browser. Attach actual portal contract PDFs and bank/attendance proof only inside official authenticated .gov.in portals.',
  ];

  return lines.join('\n');
}

/**
 * Exports framework/portal catalog records as CWE-1236-neutralized CSV.
 * @param {object[]} records
 * @returns {string}
 */
export function exportFrameworkCatalogToCsv(records = []) {
  const headers = [
    'ID',
    'Title',
    'Track',
    'Provenance',
    'Rule Reference',
    'Published Date',
    'Last Verified Date',
    'Freshness',
    'Official URL',
    'Authority',
  ];
  const rows = [headers.map((h) => sanitizeCsvCell(h)).join(',')];
  for (const item of records) {
    const resolved = item.freshness ? item : resolveFrameworkRecord(item);
    rows.push(
      [
        resolved.id,
        resolved.title,
        resolved.frameworkTrack,
        resolved.provenanceType,
        resolved.ruleReference,
        resolved.publishedDateDisplay,
        resolved.lastVerifiedDate,
        resolved.freshness?.status,
        resolved.safeOfficialUrl || 'URL unavailable',
        resolved.portalAuthority,
      ]
        .map((cell) => sanitizeCsvCell(cell))
        .join(','),
    );
  }
  return rows.join('\n');
}
