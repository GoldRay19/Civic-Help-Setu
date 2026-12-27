/**
 * @file explainerEngine.js
 * @description Pure domain logic for the Family Maintenance Application Route and Document
 * Preparation Explainer (#3303):
 * - Distinguishes statutory maintenance routes and forum jurisdiction without making legal
 *   determinations or predicting maintenance amounts/outcomes.
 * - Surfaces urgent coercion/safety notices and overlapping-proceeding disclosures.
 * - Filters verified official legal-aid & statutory resources with freshness metadata.
 * - Validates and builds privacy-safe, non-predictive legal-aid consultation briefs and CSVs.
 */

import {
  CASE_POSTURES,
  CATALOG_REFERENCE_DATE,
  CLAIMANT_ROLES,
  COERCION_RISK_OPTIONS,
  EXISTING_PROCEEDING_OPTIONS,
  FORUM_JURISDICTIONS,
  FORUM_PRESENCE_OPTIONS,
  FRESHNESS_THRESHOLDS,
  MISSING_FIELD_LABEL,
  NO_PREDICTION_GUARDRAIL,
  OFFICIAL_RESOURCES,
  PERSONAL_LAW_CONTEXTS,
  PREPARATION_CHECKLIST,
  STATUTORY_ROUTES,
  URGENT_SAFETY_NOTICE,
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
 * Evaluates verification freshness relative to referenceDate.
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

function enrichRouteWithForum(route, forumPresence) {
  const urlCheck = isSafeAuthorityUrl(route.sourceUrl);
  const competentForum =
    forumPresence === 'family_court_exists'
      ? route.primaryForumWithFamilyCourt
      : route.fallbackForumWithoutFamilyCourt;
  return {
    ...route,
    competentForum,
    safeSourceUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    sourceStatus: urlCheck.status,
    freshness: evaluateSourceFreshness(route.lastVerifiedDate),
  };
}

/**
 * Evaluates relevant statutory maintenance routes and forum jurisdiction for a scenario
 * WITHOUT making legal determinations or predicting amounts/outcomes.
 * @param {{
 *   claimantRole?: string,
 *   personalLawContext?: string,
 *   casePosture?: string,
 *   forumPresence?: string,
 *   coercionOrUrgentRisk?: string,
 *   existingProceeding?: string,
 * }} [input]
 * @returns {object}
 */
export function evaluateMaintenanceRoutes({
  claimantRole = 'spouse_wife',
  personalLawContext = 'secular_any',
  casePosture = 'standalone_maintenance',
  forumPresence = 'family_court_exists',
  coercionOrUrgentRisk = 'none_reported',
  existingProceeding = 'none',
} = {}) {
  const validRole = CLAIMANT_ROLES.some((r) => r.id === claimantRole)
    ? claimantRole
    : 'spouse_wife';
  const validLaw = PERSONAL_LAW_CONTEXTS.some((l) => l.id === personalLawContext)
    ? personalLawContext
    : 'secular_any';
  const validPosture = CASE_POSTURES.some((p) => p.id === casePosture)
    ? casePosture
    : 'standalone_maintenance';
  const validForum = FORUM_PRESENCE_OPTIONS.some((f) => f.id === forumPresence)
    ? forumPresence
    : 'family_court_exists';
  const validRisk = COERCION_RISK_OPTIONS.some((c) => c.id === coercionOrUrgentRisk)
    ? coercionOrUrgentRisk
    : 'none_reported';
  const validProceeding = EXISTING_PROCEEDING_OPTIONS.some((e) => e.id === existingProceeding)
    ? existingProceeding
    : 'none';

  const byId = Object.fromEntries(
    STATUTORY_ROUTES.map((route) => [route.id, enrichRouteWithForum(route, validForum)]),
  );

  const primaryIds = [];
  const connectedIds = [];

  if (validRole === 'spouse_wife') {
    if (validPosture === 'domestic_violence_safety') {
      primaryIds.push('pwdva_20', 'bnss_144');
    } else if (validPosture === 'ancillary_matrimonial') {
      if (validLaw === 'hindu_buddhist_sikh_jain') {
        primaryIds.push('hma_24_25', 'bnss_144');
      } else {
        primaryIds.push('sma_personal_civil', 'bnss_144');
      }
      connectedIds.push('pwdva_20');
    } else {
      primaryIds.push('bnss_144');
      if (validLaw === 'hindu_buddhist_sikh_jain') {
        connectedIds.push('hama_18_20');
      } else if (validLaw !== 'secular_any') {
        connectedIds.push('sma_personal_civil');
      }
      connectedIds.push('pwdva_20');
    }
  } else if (validRole === 'spouse_husband') {
    if (validLaw === 'hindu_buddhist_sikh_jain') {
      primaryIds.push('hma_24_25');
    } else if (validLaw === 'parsi') {
      primaryIds.push('sma_personal_civil');
    } else {
      primaryIds.push('hma_24_25', 'sma_personal_civil');
    }
  } else if (validRole === 'child_minor_dependent') {
    primaryIds.push('bnss_144');
    if (validPosture === 'domestic_violence_safety') {
      primaryIds.push('pwdva_20');
    } else {
      connectedIds.push('pwdva_20');
    }
    if (validLaw === 'hindu_buddhist_sikh_jain' || validLaw === 'secular_any') {
      connectedIds.push('hama_18_20');
    }
    if (validPosture === 'ancillary_matrimonial') {
      connectedIds.push('hma_24_25');
    }
  } else if (validRole === 'parent_senior' || validRole === 'parent_under_60') {
    if (validPosture === 'property_transfer_neglect') {
      primaryIds.push('mwpsc_2007');
      connectedIds.push('bnss_144');
    } else {
      primaryIds.push('mwpsc_2007', 'bnss_144');
    }
    if (validLaw === 'hindu_buddhist_sikh_jain' || validLaw === 'secular_any') {
      connectedIds.push('hama_18_20');
    }
  } else {
    // mixed_household
    primaryIds.push('bnss_144');
    if (validPosture === 'domestic_violence_safety') {
      primaryIds.push('pwdva_20');
    } else {
      connectedIds.push('pwdva_20');
    }
    connectedIds.push('mwpsc_2007', 'hma_24_25', 'hama_18_20');
  }

  const dedupedPrimary = [...new Set(primaryIds)].map((id) => byId[id]).filter(Boolean);
  const primarySet = new Set(primaryIds);
  const dedupedConnected = [...new Set(connectedIds)]
    .filter((id) => !primarySet.has(id))
    .map((id) => byId[id])
    .filter(Boolean);

  const overlapNotices = [];
  if (validProceeding !== 'none') {
    overlapNotices.push(
      'Prior or pending proceedings reported/uncertain: under Supreme Court Rajnesh v. Neha guidelines, disclose every existing maintenance, DV Act, or matrimonial proceeding and prepare an Affidavit of Assets & Liabilities so the court can adjust overlapping relief.',
    );
  }
  if (
    validRole === 'parent_senior' ||
    validRole === 'parent_under_60' ||
    validRole === 'mixed_household'
  ) {
    overlapNotices.push(
      'MWPSC Act Section 12 election rule: a parent cannot simultaneously receive maintenance under both the Maintenance and Welfare of Parents and Senior Citizens Act, 2007 (SDM Tribunal) and BNSS Section 144 / CrPC 125 (Family Court / JMFC) for the same claim.',
    );
  }
  if (
    validPosture === 'ancillary_matrimonial' &&
    (validRole === 'spouse_wife' || validRole === 'child_minor_dependent' || validRole === 'mixed_household')
  ) {
    overlapNotices.push(
      'DV Act Section 26 coordination: if a Family Court or Civil Court matrimonial suit is already pending, ask counsel whether any PWDVA protection, residence, or monetary reliefs should be requested in that proceeding or before the JMFC.',
    );
  }
  if (validRole === 'spouse_husband') {
    overlapNotices.push(
      'Statutory distinction for husbands: BNSS Section 144 covers wives, children, and parents—not husbands. Ask counsel whether an ancillary HMA Section 24/25 petition (or applicable personal law such as Parsi Act Secs. 39–40) applies.',
    );
  }

  const safetyPriority = {
    isUrgent: validRisk !== 'none_reported' || validPosture === 'domestic_violence_safety',
    riskLevel: validRisk,
    headline:
      validRisk === 'immediate_danger_or_eviction'
        ? 'Immediate danger or eviction risk selected — contact 112 / 181 / 1098 / 14567 and a Protection Officer right away.'
        : validRisk === 'financial_coercion_or_threats' || validPosture === 'domestic_violence_safety'
          ? 'Coercion, threats, or domestic abuse flagged — ask about urgent Protection/Residence orders and use a safe device.'
          : 'Safety reminder: if coercion, threats, or urgent protection needs arise at any stage, prioritise immediate protection over routine paperwork.',
    actions: URGENT_SAFETY_NOTICE.guidancePoints,
    helplines: URGENT_SAFETY_NOTICE.helplines,
  };

  return {
    claimantRole: validRole,
    personalLawContext: validLaw,
    casePosture: validPosture,
    forumPresence: validForum,
    coercionOrUrgentRisk: validRisk,
    existingProceeding: validProceeding,
    primaryRoutes: dedupedPrimary,
    connectedRoutes: dedupedConnected,
    overlapNotices,
    safetyPriority,
    predictsMaintenanceAmount: false,
    predictsOutcome: false,
    hasLegallyValidatedCalculator: false,
    determinesEligibilityOrJurisdiction: false,
    submitsCourtFiling: false,
    nonPredictionDisclaimer: NO_PREDICTION_GUARDRAIL.body,
  };
}

/**
 * Filters statutory routes by search text across title, claimants, forum, and rules.
 * @param {string} [query]
 * @param {readonly object[]} [routes]
 * @returns {object[]}
 */
export function filterStatutoryRoutes(query = '', routes = STATUTORY_ROUTES) {
  const q = String(query || '').trim().toLowerCase();
  return routes
    .filter((route) => {
      if (!q) return true;
      const haystack = [
        route.title,
        route.formerReference,
        ...(route.applicableClaimants || []),
        route.religionScope,
        route.primaryForumWithFamilyCourt,
        route.fallbackForumWithoutFamilyCourt,
        route.natureOfRelief,
        route.overlapAndLimitations,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    })
    .map((route) => enrichRouteWithForum(route, 'family_court_exists'));
}

/**
 * Filters forum jurisdictions by search query.
 * @param {string} [query]
 * @param {readonly object[]} [forums]
 * @returns {readonly object[]}
 */
export function filterForumJurisdictions(query = '', forums = FORUM_JURISDICTIONS) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return forums;
  return forums.filter((item) =>
    [item.name, item.handlesRoutes, item.doesNotHandle, item.authorityHead, item.representationNote]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
}

/**
 * Resolves official legal-aid and statutory resource links with HTTPS validation and freshness.
 * @param {{ category?: string, provenance?: string, query?: string, referenceDate?: string }} [filters]
 * @returns {object[]}
 */
export function filterOfficialResources({
  category = 'all',
  provenance = 'all',
  query = '',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const q = String(query || '').trim().toLowerCase();
  return OFFICIAL_RESOURCES.map((item) => {
    const check = isSafeAuthorityUrl(item.url);
    return {
      ...item,
      safeUrl: check.valid ? check.normalizedUrl : '',
      urlStatus: check.status,
      freshness: evaluateSourceFreshness(item.lastVerifiedDate, referenceDate),
    };
  }).filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (provenance !== 'all' && item.provenance !== provenance) return false;
    if (!q) return true;
    return [item.title, item.authority, item.summary, item.category]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

/**
 * Summarizes preparation checklist completion without storing any sensitive data.
 * @param {readonly string[]} [checkedIds]
 * @param {readonly object[]} [items]
 * @returns {{ total: number, completed: number, percent: number, items: object[] }}
 */
export function summarizeChecklist(checkedIds = [], items = PREPARATION_CHECKLIST) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const total = items.length;
  const completed = items.filter((item) => checkedSet.has(item.id)).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return {
    total,
    completed,
    percent,
    items: items.map((item) => ({
      ...item,
      checked: checkedSet.has(item.id),
    })),
  };
}

/**
 * Validates a local legal-aid consultation brief for PII/credentials and unsafe amount/outcome claims.
 * @param {{
 *   districtLabel?: string,
 *   factualContext?: string,
 *   questionsForCounsel?: string,
 *   safetyNote?: string,
 * }} [draft]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateConsultationDraft({
  districtLabel = '',
  factualContext = '',
  questionsForCounsel = '',
  safetyNote = '',
} = {}) {
  const errors = [];
  const combined = [districtLabel, factualContext, questionsForCounsel, safetyNote].join('\n');

  const pii = scanSensitiveInput(combined);
  if (pii.hasSensitive) {
    errors.push(
      `Remove sensitive personal data before saving or exporting (${pii.labels.join(', ')}). Keep IDs, phone numbers, emails, and bank details offline.`,
    );
  }

  const unsafe = scanUnsafeClaims(combined);
  if (unsafe.hasUnsafeClaim) {
    errors.push(...unsafe.reasons);
  }

  if (!String(factualContext || '').trim() && !String(questionsForCounsel || '').trim()) {
    errors.push(
      'Enter at least a short non-sensitive situation summary or one question for your legal-aid advocate or authority office.',
    );
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Builds a neutral, non-predictive legal-aid consultation and document-inquiry brief.
 * @param {{
 *   claimantRole?: string,
 *   personalLawContext?: string,
 *   casePosture?: string,
 *   forumPresence?: string,
 *   coercionOrUrgentRisk?: string,
 *   existingProceeding?: string,
 *   districtLabel?: string,
 *   factualContext?: string,
 *   questionsForCounsel?: string,
 *   safetyNote?: string,
 *   checkedIds?: readonly string[],
 * }} [params]
 * @returns {string}
 */
export function buildConsultationBrief({
  claimantRole = 'spouse_wife',
  personalLawContext = 'secular_any',
  casePosture = 'standalone_maintenance',
  forumPresence = 'family_court_exists',
  coercionOrUrgentRisk = 'none_reported',
  existingProceeding = 'none',
  districtLabel = '',
  factualContext = '',
  questionsForCounsel = '',
  safetyNote = '',
  checkedIds = [],
} = {}) {
  const routeEval = evaluateMaintenanceRoutes({
    claimantRole,
    personalLawContext,
    casePosture,
    forumPresence,
    coercionOrUrgentRisk,
    existingProceeding,
  });
  const checklist = summarizeChecklist(checkedIds);

  const roleLabel =
    CLAIMANT_ROLES.find((r) => r.id === routeEval.claimantRole)?.label || MISSING_FIELD_LABEL;
  const lawLabel =
    PERSONAL_LAW_CONTEXTS.find((l) => l.id === routeEval.personalLawContext)?.label ||
    MISSING_FIELD_LABEL;
  const postureLabel =
    CASE_POSTURES.find((p) => p.id === routeEval.casePosture)?.label || MISSING_FIELD_LABEL;
  const safeDistrict = redactSensitiveText(districtLabel.trim()) || MISSING_FIELD_LABEL;
  const safeFacts = redactSensitiveText(factualContext.trim()) || MISSING_FIELD_LABEL;
  const safeQuestions = redactSensitiveText(questionsForCounsel.trim()) || MISSING_FIELD_LABEL;
  const safeSafety = redactSensitiveText(safetyNote.trim()) || 'None entered locally.';

  const lines = [
    'FAMILY MAINTENANCE LEGAL-AID CONSULTATION & DOCUMENT INQUIRY SHEET (LOCAL DRAFT)',
    '==============================================================================',
    `Guardrail: ${NO_PREDICTION_GUARDRAIL.heading}`,
    'Status: User preparation sheet only — NOT a court filing, legal opinion, or amount prediction.',
    '',
    '1. Scenario Summary (Non-Sensitive Labels Only)',
    `   - Claimant Role: ${roleLabel}`,
    `   - Personal Law / Marriage Context: ${lawLabel}`,
    `   - Case Posture: ${postureLabel}`,
    `   - District / Taluk Label: ${safeDistrict}`,
    `   - Preparation Checklist Completed: ${checklist.completed}/${checklist.total} (${checklist.percent}%)`,
    '',
    '2. Urgent Safety & Coercion Check',
    `   - Safety Priority: ${routeEval.safetyPriority.headline}`,
    `   - Safe-Contact / Support Note: ${safeSafety}`,
    '   - Emergency & Support Helplines: 112 (Police) | 181 (Women/OSC) | 1098 (Childline) | 14567 (Elderline) | 15100 (NALSA)',
    '',
    '3. Statutory Routes & Competent Forums to Discuss with Counsel',
    ...routeEval.primaryRoutes.map(
      (r) => `   - [Primary Route] ${r.title} -> Forum: ${r.competentForum}`,
    ),
    ...routeEval.connectedRoutes.map(
      (r) => `   - [Connected / Alternative Route] ${r.title} -> Forum: ${r.competentForum}`,
    ),
    '',
    '4. Overlap & Disclosure Notes',
    ...(routeEval.overlapNotices.length
      ? routeEval.overlapNotices.map((n) => `   - ${n}`)
      : ['   - Confirm whether any prior matrimonial, DV, or maintenance orders exist before filing.']),
    '',
    '5. Neutral Factual Notes & Questions for DLSA / Panel Advocate / Authority',
    `   - Summary: ${safeFacts}`,
    `   - Questions to Ask: ${safeQuestions}`,
    '',
    '6. Official Legal-Aid Portals to Verify Locally',
    '   - NALSA Legal Aid: https://nalsa.gov.in/legal-aid/',
    '   - NALSA LSMS Portal: https://scourtapp.nic.in/lsams/',
    '   - Tele-Law Pre-Litigation: https://www.tele-law.in/',
    '   - eCourts Case Status & District Locator: https://services.ecourts.gov.in/',
  ];

  return lines.join('\n');
}

/**
 * Exports checklist status and verified official legal-aid links as CWE-1236-safe CSV.
 * @param {readonly string[]} [checkedIds]
 * @returns {string}
 */
export function exportChecklistAndResourcesCsv(checkedIds = []) {
  const checklist = summarizeChecklist(checkedIds);
  const resources = filterOfficialResources({ provenance: 'official_portal' });
  const rows = [
    ['Section', 'Stage / Category', 'Title', 'Status / Authority', 'Detail / Verified HTTPS URL'],
    ...checklist.items.map((item) => [
      'Preparation Checklist',
      item.stage,
      item.title,
      item.checked ? 'Checked locally' : 'Pending',
      item.detail,
    ]),
    ...resources.map((res) => [
      'Official Resource',
      res.category,
      res.title,
      res.authority,
      res.safeUrl || MISSING_FIELD_LABEL,
    ]),
  ];

  return rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\n');
}
