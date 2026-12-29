/**
 * @file engine.js
 * @description Pure logic for freshness/conflict detection, jurisdiction-aware
 * workflow routing, tailored document checklists, register filtering, health
 * summaries, safe escalation pathways, and privacy-safe export summaries.
 */

import {
  DEFAULT_AS_OF_DATE,
  DOCUMENT_CHECKLIST_ITEMS,
  ESCALATION_LADDER,
  JURISDICTION_RULES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  SCENARIO_OPTIONS,
  STALE_AFTER_DAYS,
  STATE_PROFILES,
} from './catalog.js';
import { redactWorkflowDraft, safeHttpUrl } from './privacy.js';
import { isValidIsoDate } from './schema.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));

/**
 * Computes day difference between two ISO dates (asOf - target).
 * Returns null if either date is invalid.
 * @param {string} targetIso
 * @param {string} asOfIso
 * @returns {number | null}
 */
export function daysSinceDate(targetIso, asOfIso = DEFAULT_AS_OF_DATE) {
  if (!isValidIsoDate(targetIso) || !isValidIsoDate(asOfIso)) return null;
  const [ty, tm, td] = targetIso.split('-').map(Number);
  const [ay, am, ad] = asOfIso.split('-').map(Number);
  const diffMs = Date.UTC(ay, am - 1, ad) - Date.UTC(ty, tm - 1, td);
  return Math.floor(diffMs / 86400000);
}

/**
 * Resolves the effective data-quality status for any register record or source,
 * transparently flagging stale (>180 days), missing/incomplete, conflicting,
 * unavailable, and superseded states.
 *
 * @param {object} item
 * @param {string} [asOfDate]
 * @returns {{
 *   effectiveStatus: string,
 *   daysOld: number | null,
 *   isStale: boolean,
 *   reason: string,
 * }}
 */
export function evaluateSourceFreshness(item, asOfDate = DEFAULT_AS_OF_DATE) {
  const declared = item?.verificationStatus || item?.dataQualityStatus || 'incomplete';
  const rawUrl = item?.sourceUrl ?? item?.url ?? '';
  const hasValidUrl = Boolean(safeHttpUrl(rawUrl));
  const daysOld = daysSinceDate(item?.lastVerifiedAt, asOfDate);

  if (declared === 'superseded') {
    return {
      effectiveStatus: 'superseded',
      daysOld,
      isStale: false,
      reason: item?.supersededBy
        ? `Superseded by ${item.supersededBy}. Kept for transparency only.`
        : 'Superseded by a newer rule or register edition.',
    };
  }

  if (declared === 'conflicting') {
    return {
      effectiveStatus: 'conflicting',
      daysOld,
      isStale: daysOld !== null && daysOld > STALE_AFTER_DAYS,
      reason: 'Multiple notices or departmental summaries disagree; verify directly with the issuing authority.',
    };
  }

  if (declared === 'unavailable' || (!hasValidUrl && declared !== 'incomplete')) {
    return {
      effectiveStatus: 'unavailable',
      daysOld,
      isStale: false,
      reason: 'No verified official URL is currently published in this snapshot.',
    };
  }

  if (declared === 'incomplete' || !hasValidUrl || !isValidIsoDate(item?.lastVerifiedAt) || !item?.ruleVersion) {
    return {
      effectiveStatus: 'incomplete',
      daysOld,
      isStale: daysOld !== null && daysOld > STALE_AFTER_DAYS,
      reason: 'Missing one or more required provenance fields (source URL, verification date, or rule version).',
    };
  }

  if (daysOld !== null && daysOld > STALE_AFTER_DAYS) {
    return {
      effectiveStatus: 'stale',
      daysOld,
      isStale: true,
      reason: `Last verified ${daysOld} days ago (threshold: ${STALE_AFTER_DAYS} days). Re-check the official portal.`,
    };
  }

  return {
    effectiveStatus: 'verified',
    daysOld,
    isStale: false,
    reason:
      daysOld !== null && daysOld >= 0
        ? `Verified ${daysOld} day${daysOld === 1 ? '' : 's'} ago within the ${STALE_AFTER_DAYS}-day freshness window.`
        : 'Verification date is present and within the freshness window.',
  };
}

/**
 * Resolves the state profile, scenario, tailored official sources, process
 * stages, document checklist, and non-emergency escalation ladder for a user's
 * guided selection.
 *
 * @param {{ stateId?: string, localBodyType?: string, scenarioId?: string }} [selection]
 * @param {string} [asOfDate]
 */
export function resolveJurisdictionWorkflow(selection = {}, asOfDate = DEFAULT_AS_OF_DATE) {
  const stateProfile =
    STATE_PROFILES.find((s) => s.id === selection.stateId) ||
    STATE_PROFILES.find((s) => s.id === 'Other');
  const scenario =
    SCENARIO_OPTIONS.find((s) => s.id === selection.scenarioId) || SCENARIO_OPTIONS[0];
  const localBodyType = selection.localBodyType || 'municipal_corporation';

  const centralSource = SOURCE_BY_ID.get('src-nba');
  const stateSource = SOURCE_BY_ID.get(stateProfile.stateSourceId) || centralSource;
  const escalationSource = SOURCE_BY_ID.get('src-cpgrams');

  const localSources = OFFICIAL_SOURCES.filter(
    (s) => s.tier === 'local_body' && s.geography.includes(stateProfile.id),
  );

  const recommendedSources = [stateSource, ...localSources, centralSource, escalationSource]
    .filter(Boolean)
    .filter((src, idx, arr) => arr.findIndex((other) => other.id === src.id) === idx)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, asOfDate),
    }));

  const stages = scenario.stageOrder
    .map((stageId) => PROCESS_STAGES[stageId])
    .filter(Boolean);

  const documents = buildDocumentChecklist(scenario.id);
  const escalation = buildEscalationPathways({
    stateProfile,
    scenario,
    localBodyType,
  });

  const applicableRules = JURISDICTION_RULES.filter(
    (rule) => rule.state === 'All India' || rule.state === stateProfile.id,
  ).map((rule) => {
    const source = SOURCE_BY_ID.get(rule.sourceId);
    return {
      ...rule,
      sourceUrl: source ? safeHttpUrl(source.url) : '',
      freshness: evaluateSourceFreshness(
        { ...rule, sourceUrl: source ? source.url : '' },
        asOfDate,
      ),
    };
  });

  return {
    stateProfile,
    scenario,
    localBodyType,
    recommendedSources,
    stages,
    documents,
    escalation,
    applicableRules,
    disclaimer:
      'Navigation aid only — Civic Help Setu does not submit, verify, or approve requests, and is not an emergency dispatch system.',
  };
}

/**
 * Returns required and optional document preparation items for a scenario.
 * @param {string} scenarioId
 * @returns {{ required: object[], optional: object[] }}
 */
export function buildDocumentChecklist(scenarioId) {
  const scenario = SCENARIO_OPTIONS.find((s) => s.id === scenarioId) || SCENARIO_OPTIONS[0];
  return {
    required: scenario.requiredDocs.map((id) => DOCUMENT_CHECKLIST_ITEMS[id]).filter(Boolean),
    optional: scenario.optionalDocs.map((id) => DOCUMENT_CHECKLIST_ITEMS[id]).filter(Boolean),
  };
}

/**
 * Builds the safe, non-emergency escalation ladder tailored to the user's
 * selected state and local body type.
 */
export function buildEscalationPathways({ stateProfile, scenario, localBodyType } = {}) {
  const bodyNote =
    localBodyType === 'cantonment_or_board'
      ? 'Confirm whether park trees fall under a Cantonment Board or special area authority before approaching the municipality.'
      : localBodyType === 'town_panchayat'
        ? 'Check whether the local Gram/Town Panchayat BMC holds the latest biodiversity register.'
        : 'Confirm the specific municipal ward / zone office managing the park.';

  return ESCALATION_LADDER.map((step) => {
    const isHighlighted =
      (scenario && step.tier === scenario.primaryTier) ||
      (scenario && step.tier === scenario.escalationTier);
    const contextDetail =
      step.tier === 'state' && stateProfile
        ? stateProfile.stateAuthority
        : step.tier === 'local_body'
          ? bodyNote
          : step.tier === 'district' && stateProfile
            ? stateProfile.districtNote
            : step.note;

    return {
      ...step,
      isHighlighted,
      contextDetail,
    };
  });
}

/**
 * Filters register records by text query, state, jurisdiction tier, maintenance
 * status, and effective (dynamically computed) data-quality status.
 */
export function filterRegisterRecords(records = [], filters = {}, asOfDate = DEFAULT_AS_OF_DATE) {
  const query = String(filters.query || '').trim().toLowerCase();

  return records
    .map((record) => ({
      ...record,
      freshness: evaluateSourceFreshness(record, asOfDate),
    }))
    .filter((record) => {
      if (filters.state && filters.state !== 'all' && record.state !== filters.state) return false;
      if (filters.tier && filters.tier !== 'all' && record.tier !== filters.tier) return false;
      if (
        filters.maintenanceStatus &&
        filters.maintenanceStatus !== 'all' &&
        record.maintenanceStatus !== filters.maintenanceStatus
      ) {
        return false;
      }
      if (
        filters.dataQualityStatus &&
        filters.dataQualityStatus !== 'all' &&
        record.freshness.effectiveStatus !== filters.dataQualityStatus
      ) {
        return false;
      }
      if (query) {
        const haystack = [
          record.parkLabel,
          record.geography,
          record.authority,
          record.biodiversityNotes,
          record.ruleVersion,
          record.caveat,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      }
      return true;
    });
}

/**
 * Aggregates counts of effective data-quality statuses for the health dashboard.
 */
export function summarizeRegisterHealth(records = [], asOfDate = DEFAULT_AS_OF_DATE) {
  const counts = {
    total: records.length,
    verified: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    superseded: 0,
  };

  for (const record of records) {
    const { effectiveStatus } = evaluateSourceFreshness(record, asOfDate);
    if (Object.prototype.hasOwnProperty.call(counts, effectiveStatus)) {
      counts[effectiveStatus] += 1;
    }
  }

  return counts;
}

/**
 * Groups jurisdiction rules cleanly into separated tier buckets so central,
 * state, district, and local-body rules are never conflated.
 */
export function groupRulesByTier(rules = [], stateFilter = 'all', asOfDate = DEFAULT_AS_OF_DATE) {
  const grouped = {
    central: [],
    state: [],
    district: [],
    local_body: [],
  };

  for (const rule of rules) {
    if (stateFilter !== 'all' && rule.state !== 'All India' && rule.state !== stateFilter) {
      continue;
    }
    const source = SOURCE_BY_ID.get(rule.sourceId);
    const enriched = {
      ...rule,
      sourceUrl: source ? safeHttpUrl(source.url) : '',
      freshness: evaluateSourceFreshness(
        { ...rule, sourceUrl: source ? source.url : '' },
        asOfDate,
      ),
    };
    if (grouped[rule.tier]) {
      grouped[rule.tier].push(enriched);
    }
  }

  return grouped;
}

/**
 * Generates a plain-text redacted summary that residents can copy or print for
 * their own reference before visiting an official authority portal.
 */
export function buildRedactedExportSummary(draft = {}, resolution = null) {
  const { draft: safeDraft, redactedFields } = redactWorkflowDraft(draft);
  const stateLabel = resolution?.stateProfile?.label || safeDraft.stateId || 'Not specified';
  const scenarioLabel = resolution?.scenario?.label || safeDraft.scenarioId || 'General lookup';
  const primarySource = resolution?.recommendedSources?.[0];

  const lines = [
    '=== CIVIC HELP SETU — LOCAL PREPARATION NOTE (UNVERIFIED) ===',
    'Notice: Information/navigation aid only. NOT a government submission, approval, legal determination, or emergency dispatch.',
    `Workflow: ${scenarioLabel}`,
    `Geography / State: ${stateLabel}`,
    `Park Name: ${safeDraft.parkName || '(not entered)'}`,
    `Locality / Ward: ${safeDraft.locality || '(not entered)'}`,
    `Observation Summary: ${safeDraft.observationSummary || '(not entered)'}`,
    `Notice / Register Ref: ${safeDraft.noticeRef || '(not entered)'}`,
    `Official Authority to Verify: ${primarySource?.authority || 'Check State / Municipal Portal'}`,
    `Official Source URL: ${primarySource?.url || 'Unavailable — verify via NBA/municipal portal'}`,
    `Rule Version: ${primarySource?.ruleVersion || 'Verify live version'}`,
    `Source Last Verified: ${primarySource?.lastVerifiedAt || 'Check portal'}`,
    redactedFields.length > 0
      ? `Privacy Protection: Automatically redacted sensitive content in [${redactedFields.join(', ')}].`
      : 'Privacy Protection: No sensitive identifiers detected in text fields.',
    'Status: local_draft_unverified (kept strictly on this device).',
  ];

  return {
    text: lines.join('\n'),
    redactedFields,
    officialStatus: 'local_draft_unverified',
  };
}
