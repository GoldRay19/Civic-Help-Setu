/**
 * @file engine.js
 * @description Pure domain logic for source freshness evaluation, 4-tier
 * jurisdiction routing (central/state/district/local body), document prep,
 * safe grievance draft generation, exports, and sanitized correction reports
 * (#6894). No network calls, DOM access, or government-approval claims.
 */

import {
  CORRECTION_ISSUE_META,
  DISPUTE_SCENARIOS,
  DOCUMENT_PREP_ITEMS,
  ESCALATION_LADDER,
  GUIDE_META,
  JURISDICTION_TIER_META,
  LOCAL_BODY_VARIATIONS,
  OFFICIAL_PROCESS_STAGES,
  OFFICIAL_SOURCES,
  PORTABILITY_MODE_META,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectSensitiveData,
  escapeCsvCell,
  redactPdsText,
  redactWithAudit,
  safeShareableHttpsUrl,
  sanitizeFollowUpRecord,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateCorrectionDraft,
  validateSourceRecord,
  validateWorkflowInput,
} from './schema.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const STATE_MAP = new Map(STATE_PROFILES.map((s) => [s.id, s]));
const SCENARIO_MAP = new Map(DISPUTE_SCENARIOS.map((s) => [s.id, s]));
const DOC_MAP = new Map(DOCUMENT_PREP_ITEMS.map((d) => [d.id, d]));
const STAGE_MAP = new Map(OFFICIAL_PROCESS_STAGES.map((s) => [s.id, s]));

export function getSourceById(sourceId) {
  return SOURCE_MAP.get(sourceId) || null;
}

export function getStateProfile(stateId) {
  return STATE_MAP.get(stateId) || STATE_MAP.get('other_state_ut');
}

export function getScenarioById(scenarioId) {
  return SCENARIO_MAP.get(scenarioId) || DISPUTE_SCENARIOS[0];
}

export function getStageById(stageId) {
  return STAGE_MAP.get(stageId) || OFFICIAL_PROCESS_STAGES[0];
}

/**
 * Evaluates a source record's freshness, URL safety, and metadata completeness
 * relative to a given ISO reference date. Never turns conflicting, superseded,
 * unavailable, or incomplete entries into "verified".
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

  if (!source || typeof source !== 'object') {
    return {
      source: null,
      effectiveStatus: 'unavailable',
      badgeLabel: 'Unavailable',
      ageDays: null,
      isStale: false,
      safeUrl: '',
      requiresManualVerification: true,
      reasons: ['Source record is missing or unavailable.'],
    };
  }

  const schemaCheck = validateSourceRecord(source);
  const safeUrl = safeShareableHttpsUrl(source.sourceUrl || '');
  const ageDays = source.lastVerifiedDate
    ? daysBetweenIsoDates(source.lastVerifiedDate, effectiveRefDate)
    : null;
  const reasons = [...schemaCheck.errors];

  let effectiveStatus = source.dataStatus || 'incomplete';

  if (source.dataStatus === 'unavailable') {
    reasons.push('Source or individual contact is not indexed here — verify directly via official directories.');
  } else if (source.dataStatus === 'conflicting') {
    reasons.push('Published guidance varies across states or channels — cross-check the official state portal.');
  } else if (source.dataStatus === 'superseded') {
    reasons.push('Superseded by newer guidance — do not rely on this circular/notice.');
  } else if (source.dataStatus === 'incomplete') {
    reasons.push('Metadata (such as notice URL or version date) is incomplete — confirm locally.');
  }

  let isStale = false;
  if (source.dataStatus === 'stale') {
    isStale = true;
    reasons.push(
      ageDays !== null
        ? `Marked stale (last verified ${ageDays} days ago; review window ${source.freshnessWindowDays} days).`
        : 'Marked stale pending re-verification.'
    );
  } else if (
    effectiveStatus === 'verified' &&
    (ageDays === null || !safeUrl)
  ) {
    effectiveStatus = 'incomplete';
    reasons.push(
      !safeUrl
        ? 'Missing valid HTTPS source URL — verify directly.'
        : 'Missing last-verified date — freshness cannot be confirmed.'
    );
  } else if (effectiveStatus === 'verified' && ageDays < 0) {
    effectiveStatus = 'incomplete';
    reasons.push(`Verification date (${source.lastVerifiedDate}) is after reference date (${effectiveRefDate}).`);
  } else if (
    effectiveStatus === 'verified' &&
    ageDays > source.freshnessWindowDays
  ) {
    effectiveStatus = 'stale';
    isStale = true;
    reasons.push(
      `Last verified ${ageDays} days ago (exceeds ${source.freshnessWindowDays}-day review window).`
    );
  }

  const badgeLabels = {
    verified: 'Verified',
    stale: 'Stale — re-verify',
    conflicting: 'Conflicting guidance',
    incomplete: 'Incomplete metadata',
    unavailable: 'Unavailable / unindexed',
    superseded: 'Superseded',
  };

  return {
    source,
    effectiveStatus,
    badgeLabel: badgeLabels[effectiveStatus] || 'Verify locally',
    ageDays,
    isStale,
    safeUrl,
    requiresManualVerification: effectiveStatus !== 'verified',
    reasons: Array.from(new Set(reasons)),
  };
}

/**
 * Evaluates all sources in the catalog with optional tier and status filters.
 */
export function filterAndEvaluateSources({
  tier = 'all',
  status = 'all',
  query = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const normalizedQuery = typeof query === 'string' ? query.trim().toLowerCase() : '';
  return OFFICIAL_SOURCES.map((source) => evaluateSourceFreshness(source, referenceDate)).filter(
    (item) => {
      if (tier !== 'all' && item.source.jurisdictionTier !== tier) return false;
      if (status !== 'all' && item.effectiveStatus !== status) return false;
      if (normalizedQuery) {
        const haystack = [
          item.source.title,
          item.source.issuingAuthority,
          item.source.applicableGeography,
          item.source.ruleVersion,
          item.source.summary,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    }
  );
}

/**
 * Returns required and optional document-prep items for a chosen scenario.
 */
export function buildDocumentChecklist(scenarioId) {
  const scenario = getScenarioById(scenarioId);
  const required = scenario.requiredDocIds
    .map((id) => DOC_MAP.get(id))
    .filter(Boolean);
  const optional = scenario.optionalDocIds
    .map((id) => DOC_MAP.get(id))
    .filter(Boolean);
  return {
    scenario,
    required,
    optional,
    all: [...required, ...optional],
  };
}

/**
 * Builds a complete, honest 4-tier jurisdiction plan with point-of-use sources,
 * freshness badges, local-body variations, and conflict/gap alerts.
 */
export function resolveJurisdictionPlan(input) {
  const referenceDate = isValidIsoDate(input?.referenceDate)
    ? input.referenceDate
    : DEFAULT_REFERENCE_DATE;
  const validation = validateWorkflowInput({ ...input, referenceDate });
  if (!validation.valid) {
    return { valid: false, fieldErrors: validation.fieldErrors, plan: null };
  }

  const homeState = getStateProfile(input.homeStateId);
  const isInterState = input.portabilityMode === 'inter_state';
  const destinationState = isInterState
    ? getStateProfile(input.destinationStateId)
    : homeState;
  const localBody = LOCAL_BODY_VARIATIONS[input.localBodyType] || LOCAL_BODY_VARIATIONS.urban_ulb;
  const scenario = getScenarioById(input.scenarioId);
  const portabilityMeta = PORTABILITY_MODE_META[input.portabilityMode];

  const centralSourceIds = isInterState
    ? ['src-impds', 'src-nfsa-portal', 'src-nfsa-grievance-dir', 'src-nfsa-helpline-dir', 'src-cpgrams']
    : ['src-nfsa-portal', 'src-nfsa-grievance-dir', 'src-nfsa-helpline-dir', 'src-annavitran', 'src-cpgrams'];

  const stateSourceIds = Array.from(
    new Set([homeState.stateSourceId, destinationState.stateSourceId].filter(Boolean))
  );

  const districtSourceIds = Array.from(
    new Set([...(destinationState.districtSourceIds || []), ...(homeState.districtSourceIds || [])])
  );
  if (districtSourceIds.length === 0) {
    districtSourceIds.push('src-district-dgro-unverified');
  }

  const localSourceIds = ['src-local-body-incomplete'];

  const mapEval = (ids) =>
    ids
      .map((id) => getSourceById(id))
      .filter(Boolean)
      .map((src) => evaluateSourceFreshness(src, referenceDate));

  const tiers = [
    {
      ...JURISDICTION_TIER_META.central,
      activeRole: isInterState
        ? 'Primary technical backbone for inter-state ONORC coordination (IM-PDS) and national escalation directory.'
        : 'Statutory NFSA framework, grievance directory, and CPGRAMS escalation portal.',
      evaluatedSources: mapEval(centralSourceIds),
    },
    {
      ...JURISDICTION_TIER_META.state,
      activeRole: isInterState
        ? `Dual state split: ${homeState.name} owns ration card data/e-KYC/member edits; ${destinationState.name} oversees the FPS visit, stock, and local complaints.`
        : `${homeState.name} owns both ration card records and FPS supervision.`,
      stateHighlights: isInterState
        ? [
            { role: 'Home State / UT (Card Ownership)', profile: homeState },
            { role: 'Destination State / UT (Shop & Distribution)', profile: destinationState },
          ]
        : [{ role: 'State / UT (Card & Shop)', profile: homeState }],
      evaluatedSources: mapEval(stateSourceIds),
    },
    {
      ...JURISDICTION_TIER_META.district,
      activeRole: isInterState
        ? `Approach the DSO/DGRO in ${destinationState.name} for shop refusal/overcharge/outage; approach ${homeState.name} DGRO if the card is suspended or member missing.`
        : `Approach the notified District Supply Officer (DSO) / NFSA DGRO in ${homeState.name} for unresolved denials or exception disputes.`,
      evaluatedSources: mapEval(districtSourceIds),
    },
    {
      ...JURISDICTION_TIER_META.local_body,
      activeRole: `${localBody.firstOffice} + Fair Price Shop operator. Local oversight: ${localBody.localOversight}.`,
      localBodyVariation: localBody,
      evaluatedSources: mapEval(localSourceIds),
    },
  ];

  const warnings = [];
  const allPointOfUseSources = tiers.flatMap((t) => t.evaluatedSources);
  const flaggedSources = allPointOfUseSources.filter((s) => s.requiresManualVerification);

  if (flaggedSources.length > 0) {
    const counts = flaggedSources.reduce((acc, item) => {
      acc[item.effectiveStatus] = (acc[item.effectiveStatus] || 0) + 1;
      return acc;
    }, {});
    const summaryParts = Object.entries(counts).map(([k, v]) => `${v} ${k}`);
    warnings.push({
      severity: 'warning',
      title: 'Some referenced sources require manual verification',
      detail: `At point of use: ${summaryParts.join(', ')}. Do not rely solely on stale, conflicting, incomplete, or unindexed entries — confirm directly on official .gov.in / .nic.in portals.`,
    });
  }

  if (homeState.id === 'other_state_ut' || destinationState.id === 'other_state_ut') {
    warnings.push({
      severity: 'info',
      title: 'Generic State / UT fallback active',
      detail: 'One selected jurisdiction is not individually indexed yet. Use the central NFSA online grievance directory to verify your state/UT portal, card categories, and DBT vs grain rules.',
    });
  }

  if (isInterState) {
    warnings.push({
      severity: 'info',
      title: 'Inter-state portability scope check',
      detail: 'Additional state-funded commodities or DBT schemes above baseline NFSA entitlements may NOT transfer across state borders. Always verify what applies under your home and destination state notices.',
    });
  }

  if (scenario.riskLevel === 'high_denial_risk') {
    warnings.push({
      severity: 'caution',
      title: 'Protection against improper denial',
      detail: 'Civic Help Setu cannot adjudicate eligibility, but official guidance advises asking for the exact error reason and escalating to the Block/Circle Supply Office or DGRO if entitled foodgrain is refused.',
    });
  }

  const escalationPath = ESCALATION_LADDER.map((step) => ({
    ...step,
    evaluatedSource: evaluateSourceFreshness(getSourceById(step.sourceId), referenceDate),
  }));

  const checklist = buildDocumentChecklist(scenario.id);
  const recommendedStage = getStageById(scenario.recommendedStage);

  return {
    valid: true,
    fieldErrors: {},
    plan: {
      generatedFromDate: referenceDate,
      guideRuleVersion: GUIDE_META.ruleVersion,
      homeState,
      destinationState,
      isInterState,
      portabilityMeta,
      localBody,
      scenario,
      recommendedStage,
      incidentDate: input.incidentDate || '',
      tiers,
      warnings,
      checklist,
      escalationPath,
      allSourcesFlaggedCount: flaggedSources.length,
      scopeDisclaimer:
        'Information and navigation aid only. Civic Help Setu does not verify live card status, determine legal eligibility, submit complaints, or guarantee outcomes.',
    },
  };
}

/**
 * Generates a redacted plain-text grievance preparation summary suitable for
 * offline reference when contacting an official office or .gov.in portal.
 * Never submits anything externally.
 */
export function buildSafeGrievanceDraft({
  plan,
  userSummary = '',
  checkedDocIds = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  if (!plan) return null;
  const audit = redactWithAudit(userSummary, { max: 500, multiline: true });
  const checkedLabels = plan.checklist.all
    .filter((item) => checkedDocIds.includes(item.id))
    .map((item) => `- [x] ${item.label}`);
  const missingRequired = plan.checklist.required
    .filter((item) => !checkedDocIds.includes(item.id))
    .map((item) => `- [ ] ${item.label}`);

  const lines = [
    '=== PRIVATE PREPARATION DRAFT (NOT SUBMITTED TO GOVERNMENT) ===',
    `Generated by Civic Help Setu informational guide v${GUIDE_META.ruleVersion} on ${referenceDate}`,
    'Status: Local draft only — verify official channels before submitting.',
    '',
    `Issue Category: ${plan.scenario.title}`,
    `Portability Mode: ${plan.portabilityMeta.label}`,
    `Home State / UT (Card Ownership): ${plan.homeState.name}`,
    plan.isInterState
      ? `Destination State / UT (FPS Location): ${plan.destinationState.name}`
      : `FPS State / UT: ${plan.homeState.name}`,
    `Local Area Type: ${plan.localBody.label}`,
    `First Local Office to Check: ${plan.localBody.firstOffice}`,
    plan.incidentDate ? `Date of Visit / Incident: ${plan.incidentDate}` : 'Date of Visit / Incident: [Add date privately offline]',
    '',
    'Factual Summary (auto-redacted; do NOT add Aadhaar/OTP/ration card number here):',
    audit.text || '[Add brief non-sensitive facts offline before filing]',
    '',
    'Checked Preparation Items:',
    checkedLabels.length > 0 ? checkedLabels.join('\n') : '- None checked yet',
  ];

  if (missingRequired.length > 0) {
    lines.push('', 'Still Needed Before Visiting / Filing:', ...missingRequired);
  }

  lines.push(
    '',
    'Official Escalation Reminders:',
    '1. Confirm FPS error/reason and shop display board.',
    `2. ${plan.localBody.firstOffice}.`,
    `3. Notified DGRO / DSO (${plan.isInterState ? `${plan.destinationState.name} for shop refusal; ${plan.homeState.name} for card status` : plan.homeState.name}).`,
    '4. State Food Commission (SFSC) / official state toll-free helpline (verify active number first).',
    '5. Central escalation (CPGRAMS): https://pgportal.gov.in/ (not an emergency service).',
    '',
    'Privacy Reminder: Keep Aadhaar numbers, ration card numbers, OTPs, phone numbers, and printed receipts strictly inside official verified government channels.'
  );

  return {
    text: lines.join('\n'),
    redactedNote: audit.text,
    redactionFindings: audit.findings,
    wasRedacted: audit.wasRedacted,
    missingRequiredCount: missingRequired.length,
  };
}

/**
 * Exports local follow-up chronology entries to CSV with formula-injection
 * neutralization and strict pre-export redaction.
 */
export function exportFollowUpsToCsv(entries = []) {
  const headers = [
    'Event Date',
    'Stage',
    'Jurisdiction Tier',
    'Short Label',
    'Next Check Date',
    'Redacted Note',
    'Data Kind',
  ];
  const rows = entries.map((raw) => {
    const item = sanitizeFollowUpRecord(raw);
    return [
      escapeCsvCell(item.eventDate),
      escapeCsvCell(item.stage),
      escapeCsvCell(item.jurisdictionTier),
      escapeCsvCell(item.shortLabel),
      escapeCsvCell(item.nextCheckDate),
      escapeCsvCell(item.note),
      escapeCsvCell(item.dataKind),
    ].join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Exports local follow-up chronology entries to sanitized JSON.
 */
export function exportFollowUpsToJson(entries = []) {
  const sanitized = entries.map(sanitizeFollowUpRecord);
  return JSON.stringify(
    {
      exportedAtRuleVersion: GUIDE_META.ruleVersion,
      notice:
        'Local unverified preparation log exported from Civic Help Setu. Sensitive identifiers are redacted.',
      entries: sanitized,
    },
    null,
    2
  );
}

/**
 * Validates and sanitizes a source-correction draft so zero personal identifiers
 * or unsafe URLs enter a copyable maintainer issue report.
 */
export function buildSanitizedCorrectionDraft(draft) {
  const validation = validateCorrectionDraft(draft);
  if (!validation.valid) {
    return { valid: false, fieldErrors: validation.fieldErrors, report: null };
  }

  const summaryAudit = redactWithAudit(draft.summary, { max: 600, multiline: true });
  const geographyAudit = redactWithAudit(draft.geography || 'Not specified', {
    max: 120,
    multiline: false,
  });
  const sourceRef = redactPdsText(draft.sourceId || 'General guide', {
    max: 80,
    multiline: false,
  });
  const safeUrl = draft.suggestedUrl ? safeShareableHttpsUrl(draft.suggestedUrl) : '';
  const allFindings = Array.from(
    new Set([...summaryAudit.findings, ...geographyAudit.findings])
  );

  // Also check if someone pasted personal data inside suggestedUrl
  if (draft.suggestedUrl && detectSensitiveData(draft.suggestedUrl).length > 0) {
    allFindings.push('identifier inside URL');
  }

  const issueLabel = CORRECTION_ISSUE_META[draft.issueType] || draft.issueType;
  const markdown = [
    `### Source Correction Report — Issue #${GUIDE_META.issueNumber} (${GUIDE_META.ruleVersion})`,
    `- **Issue Type:** ${issueLabel}`,
    `- **Affected Source / Section:** ${sourceRef}`,
    `- **Applicable Geography:** ${geographyAudit.text || 'Not specified'}`,
    `- **Observed Date:** ${draft.observedDate || 'Not specified'}`,
    safeUrl ? `- **Suggested Official HTTPS URL (query stripped):** ${safeUrl}` : '- **Suggested Official HTTPS URL:** None provided',
    '',
    '**Description (auto-redacted; do NOT post personal data publicly):**',
    summaryAudit.text,
    '',
    '> Privacy check: Civic Help Setu does NOT publish or submit this report automatically. Review carefully to confirm no personal details, ration card numbers, phone numbers, or receipts remain before opening a public issue.',
  ].join('\n');

  return {
    valid: true,
    fieldErrors: {},
    report: {
      markdown,
      sanitizedSummary: summaryAudit.text,
      safeUrl,
      redactionFindings: allFindings,
      wasRedacted: allFindings.length > 0,
    },
  };
}
