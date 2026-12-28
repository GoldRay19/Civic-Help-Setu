/**
 * @file engine.js
 * @description Pure domain logic for the Forest Rights Claim Status and
 * Gram Sabha Documentation Navigator (#6954).
 */

import {
  AUTHORITATIVE_SOURCES,
  CLAIMANT_CATEGORY_PROFILES,
  CLAIM_STATUS_GUIDES,
  CLAIM_TYPE_PROFILES,
  DOCUMENTATION_CHECKLIST,
  ESCALATION_OPTIONS,
  JURISDICTIONS,
  LOCAL_BODY_PROFILES,
  PROCESS_STAGES,
} from './catalog.js';
import { escapeCsvCell, maskReferenceCode, redactSensitiveText } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  isAllowedOfficialUrl,
  parseIsoDate,
} from './schema.js';

const MS_PER_DAY = 86_400_000;

/**
 * Evaluates source freshness and effective data-quality state relative to a reference date.
 *
 * @param {object} source
 * @param {string} referenceDate
 * @returns {object}
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refMs = parseIsoDate(referenceDate) ?? parseIsoDate(DEFAULT_REFERENCE_DATE);
  const verifiedMs = parseIsoDate(source?.lastVerifiedDate);
  const ageDays =
    verifiedMs !== null && refMs !== null
      ? Math.max(0, Math.floor((refMs - verifiedMs) / MS_PER_DAY))
      : null;

  const isExpired =
    ageDays !== null &&
    typeof source?.reviewCycleDays === 'number' &&
    ageDays > source.reviewCycleDays;

  let effectiveQuality = source?.dataQuality || 'incomplete';
  if (effectiveQuality === 'complete' && (!source?.lastVerifiedDate || ageDays === null)) {
    effectiveQuality = 'incomplete';
  } else if (effectiveQuality === 'complete' && isExpired) {
    effectiveQuality = 'outdated';
  }

  const isSafeUrl = source?.sourceUrl ? isAllowedOfficialUrl(source.sourceUrl) : false;

  return {
    ...source,
    ageDays,
    isExpired,
    effectiveQuality,
    isSafeUrl,
    needsAttention: effectiveQuality !== 'complete',
  };
}

/**
 * Resolves a jurisdiction profile with all four authority tiers (central, state, district, local_body)
 * and freshness-evaluated source records.
 *
 * @param {string} jurisdictionId
 * @param {string} referenceDate
 * @returns {object}
 */
export function resolveJurisdictionBundle(
  jurisdictionId,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[0];

  const sourceMap = new Map(AUTHORITATIVE_SOURCES.map((s) => [s.id, s]));
  const sources = jurisdiction.sourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => evaluateSourceFreshness(src, referenceDate));

  const byTier = {
    central: sources.filter((s) => s.authorityTier === 'central'),
    state: sources.filter((s) => s.authorityTier === 'state'),
    district: sources.filter((s) => s.authorityTier === 'district'),
    local_body: sources.filter((s) => s.authorityTier === 'local_body'),
  };

  const healthCounts = {
    total: sources.length,
    complete: 0,
    outdated: 0,
    superseded: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
  };

  for (const s of sources) {
    if (healthCounts[s.effectiveQuality] !== undefined) {
      healthCounts[s.effectiveQuality] += 1;
    }
  }

  const qualityWarnings = [];
  if (healthCounts.outdated > 0) qualityWarnings.push('outdated');
  if (healthCounts.superseded > 0) qualityWarnings.push('superseded');
  if (healthCounts.conflicting > 0) qualityWarnings.push('conflicting');
  if (healthCounts.incomplete > 0) qualityWarnings.push('incomplete');
  if (healthCounts.unavailable > 0) qualityWarnings.push('unavailable');

  return {
    jurisdiction,
    sources,
    byTier,
    healthCounts,
    qualityWarnings,
    hasDataQualityAlert: qualityWarnings.length > 0,
  };
}

/**
 * Resolves a list of source IDs with freshness status.
 *
 * @param {string[]} sourceIds
 * @param {string} referenceDate
 * @returns {object[]}
 */
export function resolveSourcesByIds(sourceIds = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const sourceMap = new Map(AUTHORITATIVE_SOURCES.map((s) => [s.id, s]));
  return sourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => evaluateSourceFreshness(s, referenceDate));
}

/**
 * Returns the full guided decision outcome for a resident's current selections.
 *
 * @param {object} selection
 * @param {string} referenceDate
 * @returns {object}
 */
export function buildGuidedOutcome(selection = {}, referenceDate = DEFAULT_REFERENCE_DATE) {
  const bundle = resolveJurisdictionBundle(selection.jurisdiction || 'national', referenceDate);
  const claimType =
    CLAIM_TYPE_PROFILES.find((c) => c.id === selection.claimType) || CLAIM_TYPE_PROFILES[0];
  const localBody =
    LOCAL_BODY_PROFILES.find((l) => l.id === selection.localBodyType) || LOCAL_BODY_PROFILES[0];
  const claimant =
    CLAIMANT_CATEGORY_PROFILES.find((c) => c.id === selection.claimantCategory) ||
    CLAIMANT_CATEGORY_PROFILES[0];
  const statusGuide =
    CLAIM_STATUS_GUIDES.find((s) => s.id === selection.claimStatus) || CLAIM_STATUS_GUIDES[0];

  const checklist = getChecklistForSelection(claimType.id, claimant.id);
  const escalationOptions = getEscalationOptionsForStatus(statusGuide.id, bundle.jurisdiction.id);
  const edgeCaseFlags = [];

  if (localBody.id === 'urban_fringe_body') {
    edgeCaseFlags.push({
      id: 'edge-urban-fringe',
      severity: 'warning',
      message:
        'Municipal/peri-urban fringe selected: standard rural Gram Sabha structures may not apply automatically. Confirm the notified FRA authority in writing.',
    });
  }
  if (localBody.id === 'forest_village_hamlet') {
    edgeCaseFlags.push({
      id: 'edge-forest-village',
      severity: 'info',
      message:
        'Forest village / unsurveyed hamlet selected: verify Section 3(1)(h) conversion & local notice-serving procedures with the District Collectorate.',
    });
  }
  if (claimant.id === 'otfd') {
    edgeCaseFlags.push({
      id: 'edge-otfd-75',
      severity: 'info',
      message:
        'OTFD pathway requires documenting 3 generations (75 years) of forest residence/dependence prior to 13 December 2005.',
    });
  }
  if (claimant.id === 'unsure') {
    edgeCaseFlags.push({
      id: 'edge-category-unsure',
      severity: 'warning',
      message:
        'Claimant category is marked Unsure: confirm FDST/OTFD/community documentation requirements with the FRC before filing.',
    });
  }
  if (bundle.hasDataQualityAlert) {
    edgeCaseFlags.push({
      id: 'edge-data-quality',
      severity: 'warning',
      message: `Selected jurisdiction includes data-quality flags (${bundle.qualityWarnings.join(', ')}). Check point-of-use badges and official portals before relying on any summary.`,
    });
  }

  return {
    bundle,
    claimType,
    localBody,
    claimant,
    statusGuide,
    stages: PROCESS_STAGES,
    checklist,
    escalationOptions,
    edgeCaseFlags,
  };
}

/**
 * Filters checklist items relevant to the selected claim type and claimant category.
 */
export function getChecklistForSelection(claimTypeId, claimantCategoryId) {
  return DOCUMENTATION_CHECKLIST.filter(
    (item) =>
      item.requiredFor.includes(claimTypeId) &&
      item.categories.includes(claimantCategoryId)
  );
}

/**
 * Calculates checklist completion metrics.
 */
export function calculateChecklistProgress(checklist = [], checkedIds = []) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const total = checklist.length;
  const completed = checklist.filter((item) => checkedSet.has(item.id)).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
  return { total, completed, remaining: total - completed, percent };
}

/**
 * Prioritizes safe escalation pathways for a given claim status and jurisdiction.
 */
export function getEscalationOptionsForStatus(statusId, jurisdictionId = 'national') {
  const status = CLAIM_STATUS_GUIDES.find((s) => s.id === statusId) || CLAIM_STATUS_GUIDES[0];
  const jurisdiction =
    JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[0];

  return ESCALATION_OPTIONS.map((opt) => {
    const isRecommended = opt.tier === status.escalationTier;
    const adjustedSources =
      opt.id === 'esc-rti-pio' && jurisdiction.id === 'maharashtra'
        ? ['src-state-mh-rti', 'src-escalation-rti-central']
        : opt.id === 'esc-rti-pio'
          ? ['src-escalation-rti-central']
          : opt.sourceIds;

    return {
      ...opt,
      isRecommended,
      resolvedSourceIds: adjustedSources,
    };
  }).sort((a, b) => Number(b.isRecommended) - Number(a.isRecommended));
}

/**
 * Estimates an indicative 60-day statutory appeal window from a written order receipt date.
 * Never fabricates a deadline when no valid receipt date is supplied.
 */
export function estimateAppealWindow(
  noticeDate,
  referenceDate = DEFAULT_REFERENCE_DATE,
  windowDays = 60
) {
  const startMs = parseIsoDate(noticeDate);
  const refMs = parseIsoDate(referenceDate) ?? parseIsoDate(DEFAULT_REFERENCE_DATE);
  if (startMs === null) {
    return {
      available: false,
      deadlineDate: null,
      daysRemaining: null,
      status: 'date_missing',
      note: 'No valid written order receipt date entered. Statutory windows count from written communication, not verbal updates.',
    };
  }
  const deadlineMs = startMs + windowDays * MS_PER_DAY;
  const deadlineDate = new Date(deadlineMs).toISOString().slice(0, 10);
  const daysRemaining = refMs !== null ? Math.ceil((deadlineMs - refMs) / MS_PER_DAY) : null;

  return {
    available: true,
    deadlineDate,
    daysRemaining,
    status: daysRemaining !== null && daysRemaining < 0 ? 'window_elapsed' : 'within_window',
    note:
      'Indicative 60-day estimate only. Verify exact holidays, condonation rules, and filing procedures with qualified legal aid / DLSA.',
  };
}

/**
 * Builds a privacy-safe, offline acknowledgement request or status follow-up draft.
 */
export function buildSafeFollowUpDraft(input = {}) {
  const bundle = resolveJurisdictionBundle(input.jurisdiction || 'national');
  const claimType =
    CLAIM_TYPE_PROFILES.find((c) => c.id === input.claimType) || CLAIM_TYPE_PROFILES[0];
  const maskedRef = input.maskedRef ? maskReferenceCode(input.maskedRef) : '[NO-REF-ENTERED]';
  const cleanedNote = redactSensitiveText(input.redactedNote || '');
  const submissionDate = parseIsoDate(input.submissionDate) ? input.submissionDate : '[INSERT DATE]';

  return [
    'DRAFT FOR LOCAL OFFLINE USE ONLY — NOT SUBMITTED BY CIVIC HELP SETU',
    '=================================================================',
    `Subject: Written Request for Claim Status / Dated Acknowledgement (${claimType.formCode})`,
    `Jurisdiction: ${bundle.jurisdiction.name}`,
    `To: Forest Rights Committee (FRC) / SDLC / DLC Office (fill locally)`,
    `Masked Reference: ${maskedRef}`,
    `Submission Date (if known): ${submissionDate}`,
    '',
    'Respected Chairperson / Secretary,',
    '',
    `I am writing to request written confirmation of the register entry, current processing stage, and any pending deficiency or hearing notice for the ${claimType.label} referenced above.`,
    'Please provide the official acknowledgement number, forwarding date (if sent to SDLC/DLC), and any written order or remand memo so that statutory steps can be followed properly.',
    '',
    cleanedNote ? `Redacted procedural note: ${cleanedNote}` : 'Procedural note: [add non-sensitive details offline if needed]',
    '',
    'Note: Do not attach original identity documents to unverified digital forms. Retain originals and add contact details only on your printed offline letter.',
    '',
    `Source baseline: FRA 2006 & Amendment Rules 2012 (${bundle.jurisdiction.stateRuleVersion})`,
  ].join('\n');
}

/**
 * Builds a privacy-safe local correction report draft (never auto-transmitted).
 */
export function buildCorrectionReportDraft(report = {}) {
  const source = AUTHORITATIVE_SOURCES.find((s) => s.id === report.sourceId);
  const summary = redactSensitiveText(report.summary || '');
  const refUrl =
    report.officialRefUrl && isAllowedOfficialUrl(report.officialRefUrl)
      ? report.officialRefUrl.trim()
      : 'none provided';

  return [
    'CIVIC HELP SETU — LOCAL SOURCE CORRECTION REPORT DRAFT',
    '======================================================',
    `Date Prepared: ${report.referenceDate || DEFAULT_REFERENCE_DATE}`,
    `Source ID: ${report.sourceId || 'unspecified'}`,
    `Source Title: ${source ? source.title : 'General Navigator Content'}`,
    `Category: ${report.category || 'other'}`,
    `Verified Official URL (if supplied): ${refUrl}`,
    '',
    'Observed Issue (Redacted):',
    summary || '[no summary]',
    '',
    'Privacy Check: Personal identifiers, GPS coordinates, and forest compartment numbers are automatically redacted before export.',
    'Next Step: Paste this non-sensitive draft into a repository issue or maintainer review queue manually.',
  ].join('\n');
}

/**
 * Builds a formula-injection-safe CSV export of the current checklist state.
 */
export function buildChecklistCsv(selection = {}, checkedIds = []) {
  const outcome = buildGuidedOutcome(selection);
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const maskedRef = selection.maskedRef ? maskReferenceCode(selection.maskedRef) : '';

  const header = [
    'MaskedRef',
    'Jurisdiction',
    'ClaimType',
    'ItemId',
    'ChecklistItem',
    'Tier',
    'Checked',
    'RuleVersion',
  ];

  const rows = outcome.checklist.map((item) => [
    maskedRef,
    outcome.bundle.jurisdiction.name,
    outcome.claimType.formCode,
    item.id,
    item.label,
    item.tier,
    checkedSet.has(item.id) ? 'YES' : 'NO',
    outcome.bundle.jurisdiction.stateRuleVersion,
  ]);

  return [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\n');
}

/**
 * Resolves the UI recovery state descriptor for normal, loading, empty, offline, or error modes.
 */
export function resolveViewStateDescriptor(mode, isOnline = true) {
  if (mode === 'loading') {
    return {
      mode: 'loading',
      title: 'Loading jurisdiction rules and source records...',
      message: 'Checking local reference catalog and verifying provenance metadata.',
      canRetry: false,
    };
  }
  if (mode === 'error') {
    return {
      mode: 'error',
      title: 'Unable to load updated guidance right now',
      message:
        'A simulated or unexpected error occurred. No personal data was transmitted. You can retry or continue with offline checklist notes.',
      canRetry: true,
    };
  }
  if (mode === 'empty') {
    return {
      mode: 'empty',
      title: 'No matching local records found',
      message:
        'Try resetting your filters or selecting the National Framework baseline to view statutory Forest Rights Act steps.',
      canRetry: true,
    };
  }
  if (mode === 'offline' || !isOnline) {
    return {
      mode: 'offline',
      title: 'Offline mode active',
      message:
        'All guidance, checklists, redaction checks, and local exports continue working offline. External official links require an internet connection to open.',
      canRetry: false,
    };
  }
  return {
    mode: 'normal',
    title: null,
    message: null,
    canRetry: false,
  };
}
