/**
 * Pure domain logic for the Accessible Emergency Transport & Evacuation
 * Assistance Directory (#8042).
 *
 * No DOM calls, no network requests, no fake dispatch/submission actions.
 */

import {
  DIRECTORY_META,
  OFFICIAL_SOURCES,
  REQUEST_PREP_CHECKLIST,
  SUPPORT_LEVEL_LABELS,
  TRANSPORT_MODE_LABELS,
} from './catalog.js';
import { maskReferenceId, redactPublicReportText, safeOfficialUrl } from './privacy.js';
import { isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86400000;

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Deterministic FNV-1a 32-bit hex checksum for local draft integrity display.
 */
export function fnv1aChecksum(text = '') {
  let hash = 0x811c9dc5;
  const str = String(text);
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Evaluates freshness of an ISO date string relative to `referenceDate`.
 */
export function evaluateFreshness(
  isoDate,
  {
    referenceDate = DIRECTORY_META.referenceDate,
    agingAfterDays = DIRECTORY_META.providerAgingAfterDays,
    staleAfterDays = DIRECTORY_META.providerStaleAfterDays,
  } = {},
) {
  const refMs = parseUtcDate(referenceDate);
  const dateMs = parseUtcDate(isoDate);

  if (refMs === null || dateMs === null) {
    return {
      state: 'unknown',
      ageDays: null,
      label: 'Date unavailable — verify locally',
      lastVerifiedAt: '',
    };
  }

  const ageDays = Math.max(0, Math.round((refMs - dateMs) / MS_PER_DAY));
  if (ageDays > staleAfterDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d ago — older than ${staleAfterDays}d window)`,
      lastVerifiedAt: isoDate,
    };
  }
  if (ageDays > agingAfterDays) {
    return {
      state: 'aging',
      ageDays,
      label: `Aging (${ageDays}d ago — re-check before travel)`,
      lastVerifiedAt: isoDate,
    };
  }
  return {
    state: 'fresh',
    ageDays,
    label: ageDays === 0 ? 'Verified today' : `Fresh (${ageDays}d ago)`,
    lastVerifiedAt: isoDate,
  };
}

/**
 * Evaluates combined freshness for a provider record and flags any linked
 * official source that has crossed its SLA threshold.
 */
export function getProviderFreshness(
  provider,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const recordFreshness = evaluateFreshness(provider?.lastVerifiedAt, {
    referenceDate,
    agingAfterDays: DIRECTORY_META.providerAgingAfterDays,
    staleAfterDays: DIRECTORY_META.providerStaleAfterDays,
  });

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSourceTitles = [];

  for (const sid of provider?.sourceIds || []) {
    const source = sourceMap.get(sid);
    if (!source) continue;
    const sf = evaluateFreshness(source.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor(
        (source.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays) / 2,
      ),
      staleAfterDays: source.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') {
      staleSourceTitles.push(source.title);
    }
  }

  return {
    ...recordFreshness,
    staleSourceCount: staleSourceTitles.length,
    staleSourceTitles,
    needsConfirmation:
      recordFreshness.state === 'stale' ||
      recordFreshness.state === 'unknown' ||
      staleSourceTitles.length > 0 ||
      ['incomplete', 'conflicting', 'unavailable'].includes(provider?.status),
  };
}

const GAP_LABELS = {
  'wheelchairAccess.lowFloorOrRamp': 'Ramp / low-floor entry',
  'wheelchairAccess.hydraulicLift': 'Hydraulic lift',
  'wheelchairAccess.securementPoints': 'Wheelchair tie-down points',
  'wheelchairAccess.foldingChairStorage': 'Folding chair storage',
  'wheelchairAccess.companionSeat': 'Companion / attendant seat',
  'wheelchairAccess.serviceAnimalAllowed': 'Service / assistance animal rule',
  'communicationSupport.textFirstOption': 'Text-first request option',
  'communicationSupport.relayOrSmsSupport': 'SMS / relay confirmation',
  'communicationSupport.captionOrVisualBoard': 'Visual boarding info',
  'communicationSupport.signLanguageSupport': 'Sign language support',
  'communicationSupport.plainLanguageInstructions': 'Plain-language guide',
};

/**
 * Computes human-readable missing accessibility or communication fields so
 * incomplete provider data is surfaced explicitly instead of silently omitted.
 */
export function getProviderDataGaps(provider) {
  const gaps = new Set();
  for (const key of provider?.missingFields || []) {
    if (GAP_LABELS[key]) gaps.add(GAP_LABELS[key]);
  }
  const wa = provider?.wheelchairAccess || {};
  for (const [field, label] of Object.entries(GAP_LABELS)) {
    const [group, key] = field.split('.');
    const val = group === 'wheelchairAccess' ? wa[key] : provider?.communicationSupport?.[key];
    if (val === 'unknown') gaps.add(label);
  }
  return Array.from(gaps);
}

/**
 * Filters provider records across search text, state, mode, status, freshness,
 * wheelchair access, text-first support, language support, and availability.
 */
export function filterProviders(
  providers = [],
  filters = {},
  { sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  const q = String(filters.query || '').trim().toLowerCase();

  return providers.filter((p) => {
    if (filters.stateId && filters.stateId !== 'all' && p.stateId !== filters.stateId) {
      return false;
    }
    if (
      filters.transportMode &&
      filters.transportMode !== 'all' &&
      p.transportMode !== filters.transportMode
    ) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && p.status !== filters.status) {
      return false;
    }
    if (filters.hideUnavailable && p.status === 'unavailable') {
      return false;
    }
    if (filters.requireWheelchairRamp && p.wheelchairAccess?.lowFloorOrRamp !== 'yes') {
      return false;
    }
    if (filters.requireCompanionSeat && p.wheelchairAccess?.companionSeat !== 'yes') {
      return false;
    }
    if (filters.requireTextFirst && p.communicationSupport?.textFirstOption !== 'yes') {
      return false;
    }
    if (
      filters.language &&
      filters.language !== 'all' &&
      !(Array.isArray(p.languages) && p.languages.includes(filters.language))
    ) {
      return false;
    }
    if (filters.freshness && filters.freshness !== 'all') {
      const f = getProviderFreshness(p, { sources, referenceDate });
      if (filters.freshness === 'fresh' && f.state !== 'fresh') return false;
      if (filters.freshness === 'stale' && f.state !== 'stale' && f.state !== 'unknown') {
        return false;
      }
      if (filters.freshness === 'needs_confirmation' && !f.needsConfirmation) return false;
    }
    if (q) {
      const haystack = [
        p.name,
        p.jurisdictionLabel,
        p.coverageArea,
        p.operatingAgency,
        TRANSPORT_MODE_LABELS[p.transportMode] || '',
        p.wheelchairAccess?.notes || '',
        p.communicationSupport?.notes || '',
        p.conflictSummary || '',
        p.unavailableReason || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

const STATUS_PRIORITY = {
  verified: 1,
  incomplete: 2,
  stale: 3,
  conflicting: 4,
  unavailable: 5,
};

/**
 * Sorts providers deterministically.
 */
export function sortProviders(
  providers = [],
  sortBy = 'status_priority',
  { sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  const list = [...providers];
  if (sortBy === 'name') {
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sortBy === 'freshness') {
    return list.sort((a, b) => {
      const fa = getProviderFreshness(a, { sources, referenceDate }).ageDays ?? 99999;
      const fb = getProviderFreshness(b, { sources, referenceDate }).ageDays ?? 99999;
      return fa - fb || a.name.localeCompare(b.name);
    });
  }
  return list.sort(
    (a, b) =>
      (STATUS_PRIORITY[a.status] || 99) - (STATUS_PRIORITY[b.status] || 99) ||
      a.name.localeCompare(b.name),
  );
}

/**
 * Computes dataset summary counts for the header strip.
 */
export function buildDatasetAudit(
  providers = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
) {
  let verified = 0;
  let incomplete = 0;
  let stale = 0;
  let conflicting = 0;
  let unavailable = 0;
  let staleLinked = 0;

  for (const p of providers) {
    if (p.status === 'verified') verified += 1;
    if (p.status === 'incomplete') incomplete += 1;
    if (p.status === 'stale') stale += 1;
    if (p.status === 'conflicting') conflicting += 1;
    if (p.status === 'unavailable') unavailable += 1;
    const f = getProviderFreshness(p, { sources, referenceDate });
    if (f.staleSourceCount > 0) staleLinked += 1;
  }

  let staleSources = 0;
  for (const s of sources) {
    const sf = evaluateFreshness(s.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((s.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays) / 2),
      staleAfterDays: s.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') staleSources += 1;
  }

  return {
    totalProviders: providers.length,
    verified,
    incomplete,
    stale,
    conflicting,
    unavailable,
    staleLinked,
    totalSources: sources.length,
    staleSources,
  };
}

/**
 * Builds a low-bandwidth plain-text brief for one provider record.
 */
export function buildTextFirstBrief(provider, sources = OFFICIAL_SOURCES) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const gaps = getProviderDataGaps(provider);
  const links = (provider.sourceIds || [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => `- ${s.title} (${s.jurisdiction}, verified ${s.lastVerifiedAt}): ${safeOfficialUrl(s.url)}`);

  const lines = [
    provider.name,
    `Jurisdiction: ${provider.jurisdictionLabel}`,
    `Mode: ${TRANSPORT_MODE_LABELS[provider.transportMode] || provider.transportMode}`,
    `Status: ${provider.status.toUpperCase()} | Last verified: ${provider.lastVerifiedAt || 'Unavailable'}`,
    `Data kind: ${provider.dataKind === 'illustrative_demo' ? 'Illustrative sample (NOT live dispatch)' : 'Official reference'}`,
    `Ramp / low-floor: ${SUPPORT_LEVEL_LABELS[provider.wheelchairAccess?.lowFloorOrRamp] || 'Unknown'}`,
    `Companion seat: ${SUPPORT_LEVEL_LABELS[provider.wheelchairAccess?.companionSeat] || 'Unknown'}`,
    `Text-first option: ${SUPPORT_LEVEL_LABELS[provider.communicationSupport?.textFirstOption] || 'Unknown'}`,
    `Languages: ${(provider.languages || []).join(', ') || 'Not listed'}`,
    `Unconfirmed / missing: ${gaps.length ? gaps.join(', ') : 'None flagged (still confirm live status)'}`,
    `Official channel note: ${provider.officialChannelLabel}`,
    'Notice: Information only — this platform cannot dispatch vehicles or guarantee pickup times.',
    'Sources:',
    ...links,
  ];
  return lines.join('\n');
}

/**
 * Summarizes minimal request-preparation checklist progress into a private
 * placeholder template (never injects disability status or coordinates).
 */
export function buildChecklistSummary(checkedIds = [], preferredLanguage = 'en') {
  const set = new Set(checkedIds);
  const done = REQUEST_PREP_CHECKLIST.filter((item) => set.has(item.id));
  const pending = REQUEST_PREP_CHECKLIST.filter((item) => !set.has(item.id));
  const template = [
    'Emergency transport request prep (send ONLY via official 112 / DEOC channel):',
    `Area/landmark: [broad landmark — add door detail privately only]`,
    `Preferred language: ${preferredLanguage}`,
    `Communication preference: [SMS / short text / voice / relay]`,
    `Boarding aid count/space: [e.g. 1 folding chair — no diagnosis needed]`,
    `Companion or service animal: [yes/no count]`,
  ].join('\n');

  return {
    total: REQUEST_PREP_CHECKLIST.length,
    completedCount: done.length,
    remainingCount: pending.length,
    doneItems: done,
    pendingItems: pending,
    template,
  };
}

/**
 * Builds a redacted, local-only public barrier report packet.
 * Explicit guarantee: `submissionState: 'NOT_SUBMITTED_LOCAL_ONLY'` and
 * personal disability status / precise locations are stripped before output.
 */
export function buildPublicBarrierReportPacket(draft = {}, providers = []) {
  const provider = providers.find((p) => p.id === draft.providerId);
  const redactedArea = redactPublicReportText(draft.generalArea || '', {
    max: 140,
    multiline: false,
  });
  const redactedNote = redactPublicReportText(draft.barrierNote || '', {
    max: 1000,
    multiline: true,
  });
  const maskedRef = maskReferenceId(draft.referenceCode || '');
  const cleanUrl = draft.evidenceUrl ? safeOfficialUrl(draft.evidenceUrl) : '';

  const payload = {
    providerId: draft.providerId || '',
    providerName: provider?.name || 'General corridor / unlisted',
    jurisdictionLabel: provider?.jurisdictionLabel || 'General',
    barrierCategory: redactPublicReportText(draft.barrierCategory || '', {
      max: 60,
      multiline: false,
    }),
    generalArea: redactedArea,
    barrierNote: redactedNote,
    referenceMasked: maskedRef,
    evidenceUrl: cleanUrl,
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    privacyNote: 'Personal disability status, IDs, contacts, and precise locations are redacted and not stored publicly.',
  };

  const checksum = fnv1aChecksum(JSON.stringify(payload));
  return { ...payload, checksum };
}
