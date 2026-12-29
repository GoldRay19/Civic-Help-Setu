/**
 * engine.js
 *
 * Pure read-time navigation, filtering, authority resolution, freshness
 * evaluation, conflict grouping, and safe export builders for Issue #6443.
 */

import {
  CATALOG_METADATA,
  FAMILY_CONVERSATION_CHECKLIST,
  FRESHNESS_BADGE_LABELS,
  HOSPITAL_COORDINATION_STAGES,
  OFFICIAL_SOURCES,
  REGISTRATION_PATHWAYS,
  STATE_PROFILES,
  SYNTHETIC_EDGE_CASE_SOURCES,
  UPDATE_AND_WITHDRAWAL_ROUTES,
} from './catalog.js';
import { sanitizeCsvCell, stripForbiddenKeys } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATUS,
  NON_CLAIM_NOTICES,
  SCHEMA_VERSION,
  SERVICE_TYPES,
  evaluateSourceRecord,
} from './schema.js';

/**
 * Returns the state/UT profile for a given code, falling back explicitly to
 * the All-India NOTTO fallback profile (`other_state_ut`).
 */
export function resolveStateProfile(stateCode) {
  const normalized = typeof stateCode === 'string' ? stateCode.trim() : '';
  const match = STATE_PROFILES.find(
    (s) => s.code.toLowerCase() === normalized.toLowerCase()
  );
  if (match) {
    return { profile: match, usedFallback: match.code === 'other_state_ut' };
  }
  const fallback = STATE_PROFILES.find((s) => s.code === 'other_state_ut');
  return { profile: fallback, usedFallback: true };
}

/**
 * Resolves and evaluates all sources (optionally including synthetic edge-case
 * fixtures to demonstrate stale/unavailable/missing-date/untrusted handling).
 */
export function evaluateAllSources({
  sources = OFFICIAL_SOURCES,
  includeEdgeCases = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const combined = includeEdgeCases
    ? [...sources, ...SYNTHETIC_EDGE_CASE_SOURCES]
    : [...sources];
  return combined.map((src) => evaluateSourceRecord(src, referenceDate));
}

/**
 * Computes freshness count summary across evaluated sources.
 */
export function summarizeFreshness(evaluatedSources = []) {
  const counts = {
    total: evaluatedSources.length,
    [FRESHNESS_STATUS.VERIFIED]: 0,
    [FRESHNESS_STATUS.REVIEW_DUE_SOON]: 0,
    [FRESHNESS_STATUS.STALE]: 0,
    [FRESHNESS_STATUS.MISSING_DATE]: 0,
    [FRESHNESS_STATUS.UNAVAILABLE]: 0,
    [FRESHNESS_STATUS.CONFLICTING]: 0,
    [FRESHNESS_STATUS.INCOMPLETE]: 0,
    attentionRequired: 0,
  };

  for (const src of evaluatedSources) {
    const key = src.freshnessStatus;
    if (Object.prototype.hasOwnProperty.call(counts, key)) {
      counts[key] += 1;
    }
    if (src.requiresManualCrossCheck) {
      counts.attentionRequired += 1;
    }
  }

  return counts;
}

/**
 * Groups sources that share a `conflictGroupId` so conflicting/differing
 * procedures are always shown side-by-side without hiding either view.
 */
export function groupConflictingSources(evaluatedSources = []) {
  const map = new Map();
  for (const src of evaluatedSources) {
    if (!src.conflictGroupId) continue;
    if (!map.has(src.conflictGroupId)) {
      map.set(src.conflictGroupId, []);
    }
    map.get(src.conflictGroupId).push(src);
  }
  return Array.from(map.entries()).map(([groupId, items]) => ({
    groupId,
    items,
  }));
}

/**
 * Filters evaluated sources by state/UT jurisdiction, department, service type,
 * freshness filter, and keyword query. Always preserves NATIONAL sources when
 * filtering by a specific state unless `scope === 'state_only'`.
 */
export function filterSources(
  evaluatedSources = [],
  {
    stateCode = 'DL',
    departmentId = 'all',
    serviceId = 'all',
    freshnessFilter = 'all',
    query = '',
    includeNational = true,
  } = {}
) {
  const q = typeof query === 'string' ? query.trim().toLowerCase() : '';

  return evaluatedSources.filter((src) => {
    const matchesJurisdiction =
      stateCode === 'all'
        ? true
        : src.jurisdictionCode === stateCode ||
          (includeNational && src.jurisdictionCode === 'NATIONAL') ||
          (stateCode === 'other_state_ut' &&
            (src.jurisdictionCode === 'NATIONAL' ||
              src.jurisdictionCode === 'other_state_ut'));

    if (!matchesJurisdiction) return false;

    if (departmentId !== 'all' && src.departmentId !== departmentId) {
      return false;
    }

    if (serviceId !== 'all' && !src.serviceIds.includes(serviceId)) {
      return false;
    }

    if (freshnessFilter === 'attention') {
      if (!src.requiresManualCrossCheck) return false;
    } else if (freshnessFilter !== 'all' && src.freshnessStatus !== freshnessFilter) {
      return false;
    }

    if (q) {
      const haystack = [
        src.title,
        src.authority,
        src.jurisdictionLabel,
        src.ruleRef,
        src.summary,
        src.url,
        src.freshnessStatus,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Builds the complete jurisdiction-aware authority routing summary for Tab 1.
 */
export function buildAuthoritySummary({
  stateCode = 'DL',
  customStateName = '',
  district = '',
  departmentId = 'all',
  serviceId = 'new_pledge_online',
  evaluatedSources = [],
} = {}) {
  const { profile, usedFallback } = resolveStateProfile(stateCode);
  const service =
    SERVICE_TYPES.find((s) => s.id === serviceId) || SERVICE_TYPES[0];
  const stateSource =
    evaluatedSources.find((s) => s.id === profile.stateSourceId) || null;
  const nottoApex =
    evaluatedSources.find((s) => s.id === 'src-notto-apex') || null;
  const nottoAbdm =
    evaluatedSources.find((s) => s.id === 'src-notto-abdm') || null;
  const igodSource =
    evaluatedSources.find((s) => s.id === 'src-igod-districts') || null;
  const parivahanSource =
    evaluatedSources.find((s) => s.id === 'src-morth-parivahan') || null;
  const grievanceSource =
    evaluatedSources.find((s) => s.id === 'src-cpgrams') || null;

  let primaryAuthority = nottoAbdm;
  if (service.id === 'driving_licence_declaration') {
    primaryAuthority = parivahanSource || nottoApex;
  } else if (
    service.id === 'new_pledge_offline' ||
    service.id === 'family_consent_and_hospital_process'
  ) {
    primaryAuthority = stateSource || nottoApex;
  } else if (service.id === 'status_check_and_grievance') {
    primaryAuthority = grievanceSource || nottoApex;
  } else if (service.id === 'pledge_withdrawal') {
    primaryAuthority = stateSource || nottoAbdm || nottoApex;
  }

  const displayState =
    profile.code === 'other_state_ut' && customStateName.trim()
      ? `${customStateName.trim()} (All-India NOTTO Fallback)`
      : profile.name;

  const displayDistrict = district.trim() || 'Not specified (showing state & national level)';

  return {
    stateProfile: profile,
    usedFallback,
    displayState,
    displayDistrict,
    selectedService: service,
    selectedDepartmentId: departmentId,
    primaryAuthority,
    stateSource,
    nottoApex,
    nottoAbdm,
    igodSource,
    recommendedAction:
      service.id === 'family_consent_and_hospital_process'
        ? 'Contact the registered Hospital Transplant Coordinator (NTORC) first; confirm state protocol with SOTTO/NOTTO.'
        : service.id === 'driving_licence_declaration'
          ? 'Review Form 2 on Parivahan Sewa and verify separately if you also want a NOTTO–ABDM Form 7 pledge card.'
          : service.id === 'status_check_and_grievance'
            ? 'Call 1800-11-4770 first; escalate unresolved central administrative delays via CPGRAMS (pgportal.gov.in).'
            : 'Use the official government link directly and keep a non-sensitive reminder with your close family.',
  };
}

/**
 * Returns registration pathways ordered with the selected service first.
 */
export function getOrderedRegistrationPathways(selectedServiceId, evaluatedSources = []) {
  const byId = new Map(evaluatedSources.map((s) => [s.id, s]));
  const items = REGISTRATION_PATHWAYS.map((pathway) => ({
    ...pathway,
    source: byId.get(pathway.sourceId) || null,
    isSelected: pathway.serviceId === selectedServiceId,
  }));
  return items.sort((a, b) => Number(b.isSelected) - Number(a.isSelected));
}

/**
 * Returns update/withdrawal/grievance routes enriched with evaluated source metadata.
 */
export function getUpdateRoutes(evaluatedSources = [], selectedServiceId = 'all') {
  const byId = new Map(evaluatedSources.map((s) => [s.id, s]));
  return UPDATE_AND_WITHDRAWAL_ROUTES.map((route) => ({
    ...route,
    source: byId.get(route.sourceId) || null,
    isSelected: selectedServiceId !== 'all' && route.serviceId === selectedServiceId,
  })).sort((a, b) => Number(b.isSelected) - Number(a.isSelected));
}

/**
 * Computes family conversation checklist progress without exposing health fields.
 */
export function buildFamilyChecklistState(completedIds = []) {
  const set = new Set(Array.isArray(completedIds) ? completedIds : []);
  const items = FAMILY_CONVERSATION_CHECKLIST.map((item) => ({
    ...item,
    completed: set.has(item.id),
  }));
  const completedCount = items.filter((i) => i.completed).length;
  const totalCount = items.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return {
    items,
    completedCount,
    totalCount,
    percent,
    hospitalStages: HOSPITAL_COORDINATION_STAGES,
  };
}

/**
 * Generates a plain-text, screen-reader-friendly summary for offline family discussion.
 */
export function buildPlainTextSummary({
  authoritySummary,
  checklistState,
  referenceNotes = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const safeNotes = stripForbiddenKeys(referenceNotes);
  const lines = [
    'STATE ORGAN DONATION PLEDGE REGISTRATION & FAMILY COMMUNICATION SUMMARY',
    `Generated from Civic Help Setu (Issue #6443, Schema v${SCHEMA_VERSION})`,
    `Reference Verification Date: ${referenceDate}`,
    '',
    `State / UT: ${authoritySummary?.displayState || 'All India'}`,
    `District: ${authoritySummary?.displayDistrict || 'Not specified'}`,
    `Responsible State/Regional Authority: ${authoritySummary?.stateProfile?.authorityName || 'NOTTO'}`,
    `24x7 Toll-Free National Helpline: ${CATALOG_METADATA.nationalHelpline}`,
    `Official Online Pledge Portal: https://notto.abdm.gov.in/`,
    `Apex Directory Portal: https://notto.mohfw.gov.in/`,
    '',
    'IMPORTANT BOUNDARIES:',
    `- ${NON_CLAIM_NOTICES.NO_OFFICIAL_SUBMISSION}`,
    `- ${NON_CLAIM_NOTICES.NO_MEDICAL_ELIGIBILITY}`,
    '',
    `FAMILY CONVERSATION CHECKLIST (${checklistState?.completedCount ?? 0}/${checklistState?.totalCount ?? 0} completed):`,
  ];

  for (const item of checklistState?.items || []) {
    lines.push(`- [${item.completed ? 'DONE' : 'TODO'}] ${item.title}`);
  }

  lines.push('');
  lines.push('SAVED LOCAL REFERENCE REMINDERS (MASKED, NO PII):');
  if (!safeNotes.length) {
    lines.push('- None added.');
  } else {
    for (const entry of safeNotes) {
      lines.push(
        `- ${entry.referenceLabel} ${entry.maskedReference || ''} (${entry.district || entry.stateCode}) — ${entry.note || 'No extra note'}`
      );
    }
  }

  return lines.join('\n');
}

/**
 * Exports a privacy-redacted JSON payload containing no forbidden keys.
 */
export function buildRedactedJsonExport({
  authoritySummary,
  evaluatedSources = [],
  checklistState,
  referenceNotes = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    issueNumber: CATALOG_METADATA.issueNumber,
    referenceDate,
    isOfficialSubmission: false,
    makesMedicalEligibilityDecisions: false,
    nonClaims: NON_CLAIM_NOTICES,
    jurisdiction: {
      state: authoritySummary?.displayState || 'All India',
      district: authoritySummary?.displayDistrict || 'Not specified',
      authority: authoritySummary?.stateProfile?.authorityName || 'NOTTO',
      helpline: CATALOG_METADATA.nationalHelpline,
    },
    familyChecklist: {
      completedCount: checklistState?.completedCount ?? 0,
      totalCount: checklistState?.totalCount ?? 0,
      completedIds: (checklistState?.items || [])
        .filter((i) => i.completed)
        .map((i) => i.id),
    },
    maskedReferenceNotes: stripForbiddenKeys(referenceNotes),
    sources: evaluatedSources.map((s) => ({
      id: s.id,
      title: s.title,
      authority: s.authority,
      jurisdictionCode: s.jurisdictionCode,
      url: s.isClickable ? s.url : '[SUPPRESSED]',
      hostTier: s.urlCheck?.hostTier,
      lastVerifiedDate: s.lastVerifiedDate || null,
      freshnessStatus: s.freshnessStatus,
      freshnessLabel: FRESHNESS_BADGE_LABELS[s.freshnessStatus] || s.freshnessStatus,
    })),
  };

  return JSON.stringify(stripForbiddenKeys(payload), null, 2);
}

/**
 * Exports formula-injection-safe CSV for official sources & freshness metadata.
 */
export function buildSourcesCsvExport(evaluatedSources = []) {
  const headers = [
    'Source ID',
    'Title',
    'Authority',
    'Jurisdiction',
    'Department',
    'Freshness Status',
    'Host Trust Tier',
    'Last Verified Date',
    'URL (Suppressed When Unavailable)',
    'Rule Reference',
  ];
  const rows = [headers.map(sanitizeCsvCell).join(',')];

  for (const s of evaluatedSources) {
    rows.push(
      [
        s.id,
        s.title,
        s.authority,
        s.jurisdictionLabel || s.jurisdictionCode,
        s.departmentId,
        FRESHNESS_BADGE_LABELS[s.freshnessStatus] || s.freshnessStatus,
        s.urlCheck?.hostTier || 'untrusted_or_invalid',
        s.lastVerifiedDate || 'MISSING',
        s.isClickable ? s.url : '[SUPPRESSED]',
        s.ruleRef || '',
      ]
        .map(sanitizeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}
