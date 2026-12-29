/**
 * @file engine.js
 * @description Pure deterministic logic for freshness evaluation, jurisdiction-
 * and concern-aware routing, adaptive checklists, source filtering, and redacted
 * exports for the Public School Midday Meal Quality and Grievance Workflow (#7330).
 */

import {
  CONCERN_PATHWAYS,
  EVIDENCE_CHECKLIST_ITEMS,
  FRESHNESS_WINDOW_DAYS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  OVERSIGHT_TIERS,
  SCHOOL_TYPES,
  STATUS_META,
  WORKFLOW_META,
} from './catalog.js';
import {
  detectSensitiveData,
  maskReferenceCode,
  redactChildAndSensitiveText,
  sanitizePlainText,
} from './privacy.js';
import { isValidIsoDate } from './schema.js';

function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Evaluates a source record's effective freshness status relative to referenceDate.
 * Automatically promotes aged verified records to 'outdated' and future dates to 'conflicting'.
 */
export function evaluateSourceStatus(
  record,
  referenceDate = WORKFLOW_META.referenceDate,
) {
  if (!record || typeof record !== 'object') {
    return { status: 'incomplete', ageDays: null, maxDays: WORKFLOW_META.maxFreshnessDays, reason: 'Missing source record.' };
  }
  const maxDays =
    FRESHNESS_WINDOW_DAYS[record.freshnessTier] || WORKFLOW_META.maxFreshnessDays;
  const ageDays = daysBetweenIso(record.lastVerifiedAt, referenceDate);

  if (ageDays === null) {
    return {
      status: 'incomplete',
      ageDays: null,
      maxDays,
      reason: 'Last-verified date is missing or invalid.',
    };
  }
  if (ageDays < 0) {
    return {
      status: 'conflicting',
      ageDays,
      maxDays,
      reason: 'Last-verified date is after the reference date (check clock/metadata).',
    };
  }
  if (record.dataKind === 'illustrative_demo' || record.verificationStatus === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays,
      maxDays,
      reason: 'Live status feed unavailable (illustrative record only).',
    };
  }
  if (record.verificationStatus === 'unsupported') {
    return {
      status: 'unsupported',
      ageDays,
      maxDays,
      reason: 'Scope boundary channel — not for routine cases.',
    };
  }
  if (record.verificationStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays,
      maxDays,
      reason: 'Conflicting scheme/portal notes require local confirmation.',
    };
  }
  if (ageDays > maxDays) {
    return {
      status: 'outdated',
      ageDays,
      maxDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${maxDays}-day freshness window).`,
    };
  }
  return {
    status: record.verificationStatus || 'incomplete',
    ageDays,
    maxDays,
    reason: STATUS_META[record.verificationStatus]?.description || 'Verify on official portal.',
  };
}

/**
 * Resolves the complete routing plan for a user's jurisdiction, school type,
 * concern pathway, acute-illness flag, and retaliation-concern flag.
 */
export function resolveWorkflowRoute({
  stateId = 'delhi',
  schoolType = 'government',
  concernId = 'meal_quality',
  suspectedIllness = false,
  retaliationConcern = false,
  referenceDate = WORKFLOW_META.referenceDate,
} = {}) {
  const jurisdiction =
    JURISDICTION_PROFILES.find((j) => j.id === stateId) ||
    JURISDICTION_PROFILES.find((j) => j.id === 'unlisted');
  const school =
    SCHOOL_TYPES.find((s) => s.id === schoolType) || SCHOOL_TYPES[0];
  const concern =
    CONCERN_PATHWAYS.find((c) => c.id === concernId) || CONCERN_PATHWAYS[0];

  const sourceMap = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
  const orderedIds = Array.from(
    new Set([
      ...(concern.sourceIds || []),
      ...(jurisdiction.portalIds || []),
      'SRC-INST-009',
      'SRC-DIST-011',
      ...(concernId === 'hygiene_safety' ? ['SRC-MUN-010'] : []),
      ...(suspectedIllness ? ['SRC-FOSCOS-005'] : []),
      ...(concernId === 'inclusion_barriers' ? ['SRC-NCPCR-008'] : []),
      'SRC-CPGR-007',
    ]),
  );

  const linkedSources = orderedIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      evaluation: evaluateSourceStatus(src, referenceDate),
    }));

  const warnings = [];
  if (suspectedIllness) {
    warnings.push({
      level: 'emergency',
      code: 'acute_illness_priority',
      title: 'Emergency medical care first (112 / 108)',
      detail:
        'Stop portal filing and seek emergency medical care immediately for any affected child. Afterwards, preserve non-identifying date/batch details for FSSAI Food Safety Connect (1800-11-2100) and the District Food Safety Officer.',
    });
  }
  if (!school.pmPoshanCovered) {
    warnings.push({
      level: 'scope',
      code: 'private_unaided_scope',
      title: 'Private unaided school — outside routine PM POSHAN',
      detail:
        'PM POSHAN meal-delivery channels usually do not cover private unaided schools unless a specific state order applies. Use FSSAI Eat Right School / Food Safety Connect for campus hygiene or food-safety issues.',
    });
  }
  if (jurisdiction.id === 'unlisted') {
    warnings.push({
      level: 'incomplete',
      code: 'unlisted_state_fallback',
      title: 'State-specific portal not bundled yet',
      detail:
        'Civic Help Setu never invents state portal URLs. Use the National Portal of India directory to locate your State/UT School Education Department while following the School → BEO/DEO → State → CPGRAMS chain.',
    });
  }
  if (jurisdiction.portalStatus === 'partial') {
    warnings.push({
      level: 'partial',
      code: 'state_portal_caveat',
      title: 'State portal has an access or completeness caveat',
      detail: jurisdiction.caveat,
    });
  }
  if (jurisdiction.conflictNote) {
    warnings.push({
      level: 'conflicting',
      code: 'jurisdiction_scope_conflict',
      title: 'Confirm applicable scheme circular',
      detail: jurisdiction.conflictNote,
    });
  }
  if (concernId === 'inclusion_barriers') {
    warnings.push({
      level: 'rights',
      code: 'inclusion_child_rights_note',
      title: 'Child rights & non-discrimination threshold',
      detail:
        'If a school excludes children, segregates seating/serving, or refuses disability/allergy accommodations, escalate beyond routine menu checks to District/State Education and, for serious or systemic refusal, NCPCR e-Baal Nidan — without publishing child identities.',
    });
  }
  if (retaliationConcern) {
    warnings.push({
      level: 'privacy',
      code: 'retaliation_protection',
      title: 'Anonymity & retaliation-safety tips enabled',
      detail:
        'Describe collective facts instead of naming one child, avoid submitting student roll numbers or faces, and consider raising the concern collectively through the SMC or parent representative. Note: some official portals require complainant verification — confirm confidentiality rules on the portal before filing.',
    });
  }

  return {
    jurisdiction,
    school,
    concern,
    tiers: OVERSIGHT_TIERS,
    linkedSources,
    warnings,
    feeGuidance: school.pmPoshanCovered
      ? concern.feeNote
      : 'FSSAI Food Safety Connect and public grievance portals charge ₹0; verify whether state consumer/education offices apply for private schools.',
    timelineGuidance: concern.timelineNote,
    noLiveStatusNotice:
      'Live school meal serving status and inspection scores are unavailable (no government API integration).',
  };
}

/**
 * Returns the evidence checklist adapted for the selected concern pathway.
 */
export function buildAdaptiveChecklist(concernId = 'meal_quality') {
  return EVIDENCE_CHECKLIST_ITEMS.map((item) => ({
    ...item,
    recommended: item.requiredFor.includes(concernId),
  })).sort((a, b) => Number(b.recommended) - Number(a.recommended));
}

/**
 * Filters official sources by text query, authority tier, and effective status.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  { query = '', tier = 'all', status = 'all', referenceDate = WORKFLOW_META.referenceDate } = {},
) {
  const normalizedQuery = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();
  return sources
    .map((src) => ({
      ...src,
      evaluation: evaluateSourceStatus(src, referenceDate),
    }))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (status !== 'all' && src.evaluation.status !== status) return false;
      if (!normalizedQuery) return true;
      const haystack = `${src.title} ${src.authority} ${src.jurisdiction} ${src.coversRule} ${src.limitation}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
}

/**
 * Summarizes source health counts across effective statuses.
 */
export function summarizeSourceHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = WORKFLOW_META.referenceDate,
) {
  const counts = {
    total: 0,
    verified: 0,
    partial: 0,
    outdated: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
    unsupported: 0,
  };
  for (const src of sources) {
    const { status } = evaluateSourceStatus(src, referenceDate);
    counts.total += 1;
    if (status in counts) counts[status] += 1;
  }
  return counts;
}

/**
 * Checks free text for sensitive child/personal identifiers and returns advice.
 */
export function inspectDraftPrivacy(summaryText = '', districtLabel = '') {
  const combined = `${summaryText}\n${districtLabel}`;
  return detectSensitiveData(combined);
}

/**
 * Builds a strictly redacted plain-text summary suitable for copying or .txt download.
 */
export function buildExportText({ draft, route, referenceDate = WORKFLOW_META.referenceDate }) {
  const safeDistrict = redactChildAndSensitiveText(draft.districtLabel || '').trim() || 'Not specified';
  const safeSummary = redactChildAndSensitiveText(draft.summary || '').trim() || 'No note entered.';
  const maskedRef = maskReferenceCode(draft.referenceCode || draft.maskedReference || '') || 'None recorded';
  const checkedItems = buildAdaptiveChecklist(draft.concernId).filter((item) =>
    (draft.checkedIds || []).includes(item.id),
  );

  const lines = [
    'Civic Help Setu — Public School Midday Meal Quality & Grievance Summary',
    `Independent guide (not a government filing) | Reference date: ${referenceDate}`,
    `Catalog version: ${WORKFLOW_META.catalogVersion}`,
    '---',
    `State / UT: ${route.jurisdiction.state}`,
    `District / Block: ${safeDistrict}`,
    `School type: ${route.school.label}`,
    `Primary concern: ${route.concern.label}`,
    `Observed date: ${draft.observedDate || 'Not specified'} | Session: ${draft.mealSession || 'Midday Meal (Noon)'}`,
    `Suspected acute illness: ${draft.suspectedIllness ? 'YES — call 112 / 108 first' : 'No'}`,
    `Retaliation/anonymity caution: ${draft.retaliationConcern ? 'Enabled' : 'Not flagged'}`,
    `Masked reference (last 4 only): ${maskedRef}`,
    '---',
    `Escalation chain: ${route.jurisdiction.authorityChain}`,
    `Fee guidance: ${route.feeGuidance}`,
    `Timeline guidance: ${route.timelineGuidance}`,
    '---',
    'Redacted observation summary (zero child identifiers):',
    safeSummary,
    '---',
    `Checklist items marked (${checkedItems.length}):`,
    ...(checkedItems.length > 0
      ? checkedItems.map((i) => `- [x] ${i.label}`)
      : ['- [ ] None marked yet']),
    '---',
    'Official references:',
    ...route.linkedSources.map(
      (s) => `- ${STATUS_META[s.evaluation.status]?.badge || '[INFO]'} ${s.title} (${s.jurisdiction}, verified ${s.lastVerifiedAt}): ${s.url}`,
    ),
    '---',
    WORKFLOW_META.disclaimer,
  ];
  return lines.join('\n');
}

/**
 * Builds a strictly redacted JSON export string.
 */
export function buildExportJson({ draft, route, referenceDate = WORKFLOW_META.referenceDate }) {
  return JSON.stringify(
    {
      schema: 'civic-help-setu.public-school-midday-meal-workflow/v1',
      independentPlatformNotice: WORKFLOW_META.disclaimer,
      referenceDate,
      catalogVersion: WORKFLOW_META.catalogVersion,
      liveStatusConnected: false,
      jurisdiction: {
        id: route.jurisdiction.id,
        state: route.jurisdiction.state,
        portalStatus: route.jurisdiction.portalStatus,
        lastVerifiedAt: route.jurisdiction.lastVerifiedAt,
        authorityChain: route.jurisdiction.authorityChain,
      },
      schoolType: route.school.id,
      concern: route.concern.id,
      observedDate: draft.observedDate || null,
      mealSession: draft.mealSession || 'Midday Meal (Noon)',
      suspectedIllness: Boolean(draft.suspectedIllness),
      retaliationConcern: Boolean(draft.retaliationConcern),
      districtLabel: redactChildAndSensitiveText(draft.districtLabel || ''),
      maskedReference: maskReferenceCode(draft.referenceCode || draft.maskedReference || ''),
      redactedSummary: redactChildAndSensitiveText(draft.summary || ''),
      checkedChecklistIds: Array.isArray(draft.checkedIds) ? draft.checkedIds : [],
      officialSources: route.linkedSources.map((s) => ({
        id: s.id,
        title: s.title,
        jurisdiction: s.jurisdiction,
        url: s.url,
        lastVerifiedAt: s.lastVerifiedAt,
        status: s.evaluation.status,
      })),
    },
    null,
    2,
  );
}
