/**
 * Pure domain logic for Public Shelter Pet Accommodation & Animal Reunification
 * Support Directory (#8093).
 */

import {
  CAPACITY_STATE_META,
  CATALOG_REFERENCE_DATE,
  EVACUATION_CHECKLIST,
  FRESHNESS_BADGES,
  FRESHNESS_MAX_AGE_DAYS,
  OFFICIAL_SOURCES,
  SPECIES_LABELS,
  VERIFICATION_TIER_META,
} from './catalog.js';
import {
  detectPetSensitiveData,
  redactDraftObject,
  redactPetSensitiveText,
  safeStrippedUrl,
  sanitizeCoarseArea,
} from './privacy.js';
import { isValidIsoDate, validateCommunityReportInput } from './schema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const MS_PER_DAY = 86_400_000;

/**
 * Returns whole calendar days between two valid ISO dates (to - from).
 */
export function daysBetweenIso(fromIso, toIso = CATALOG_REFERENCE_DATE) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.floor((toUtc - fromUtc) / MS_PER_DAY);
}

/**
 * Evaluates effective freshness state, automatically expiring `verified`
 * records older than 180 days to `outdated`.
 */
export function evaluateFreshness(record, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return {
      effectiveState: 'unavailable',
      ageDays: null,
      isExpired: false,
      badge: FRESHNESS_BADGES.unavailable,
    };
  }
  const ageDays = daysBetweenIso(record.lastVerifiedAt, referenceDate);
  const isExpired = ageDays !== null && ageDays > FRESHNESS_MAX_AGE_DAYS;
  const rawState = record.freshnessState || 'incomplete';
  const effectiveState = rawState === 'verified' && isExpired ? 'outdated' : rawState;
  return {
    effectiveState,
    ageDays,
    isExpired,
    badge: FRESHNESS_BADGES[effectiveState] || FRESHNESS_BADGES.incomplete,
  };
}

/**
 * Evaluates capacity/update state without fabricating live bed counts.
 * Automatically downgrades stale snapshots (>180 days) to `outdated`.
 */
export function evaluateCapacityStatus(provider, referenceDate = CATALOG_REFERENCE_DATE) {
  if (!provider) {
    return {
      effectiveCapacityState: 'unavailable',
      meta: CAPACITY_STATE_META.unavailable,
      lastUpdatedAt: '',
      note: CAPACITY_STATE_META.unavailable.note,
    };
  }
  const freshness = evaluateFreshness(
    { lastVerifiedAt: provider.lastUpdatedAt || provider.lastVerifiedAt, freshnessState: 'verified' },
    referenceDate,
  );
  const rawCapacity = provider.capacityState || 'unavailable';
  const shouldDowngrade =
    freshness.isExpired &&
    (rawCapacity === 'reported_available' || rawCapacity === 'limited_space' || rawCapacity === 'full_reported');
  const effectiveCapacityState = shouldDowngrade ? 'outdated' : rawCapacity;
  const meta = CAPACITY_STATE_META[effectiveCapacityState] || CAPACITY_STATE_META.unavailable;
  return {
    effectiveCapacityState,
    meta,
    lastUpdatedAt: provider.lastUpdatedAt || '',
    note: shouldDowngrade
      ? 'Capacity snapshot is older than 180 days; re-verify directly before travelling.'
      : sanitizePlainText(provider.updateStatusNote || meta.note, { max: 320, multiline: false }),
  };
}

/**
 * Filters directory providers by state, verification tier, provider type,
 * accepted species, effective freshness state, and search text.
 */
export function filterProviders(
  providers = [],
  {
    stateId = 'all',
    includeNational = true,
    verificationTier = 'all',
    providerType = 'all',
    species = 'all',
    freshnessState = 'all',
    searchQuery = '',
  } = {},
  referenceDate = CATALOG_REFERENCE_DATE,
) {
  const query = sanitizePlainText(searchQuery, { max: 120, multiline: false }).toLowerCase();

  return providers.filter((item) => {
    if (stateId !== 'all') {
      const matchesState = item.stateId === stateId;
      const matchesNational = includeNational && item.stateId === 'all_india';
      if (!matchesState && !matchesNational) return false;
    }
    if (verificationTier !== 'all' && item.verificationTier !== verificationTier) {
      return false;
    }
    if (providerType !== 'all' && item.providerType !== providerType) {
      return false;
    }
    if (species !== 'all' && !(item.petPolicy?.acceptedSpecies || []).includes(species)) {
      return false;
    }
    if (freshnessState !== 'all') {
      const evalResult = evaluateFreshness(item, referenceDate);
      if (evalResult.effectiveState !== freshnessState) return false;
    }
    if (query) {
      const haystack = [
        item.name,
        item.coarseZone,
        item.managingBody,
        item.policySummary,
        item.updateStatusNote,
        item.contactChannel,
        item.petPolicy?.accommodationMode,
        item.petPolicy?.rulesNote,
        ...(item.petPolicy?.acceptedSpecies || []).map((s) => SPECIES_LABELS[s] || s),
        VERIFICATION_TIER_META[item.verificationTier]?.label || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Computes transparent counts across verification tiers and freshness states.
 */
export function computeDirectoryHealth(providers = [], referenceDate = CATALOG_REFERENCE_DATE) {
  const summary = {
    total: providers.length,
    official: 0,
    demo: 0,
    unconfirmed: 0,
    verified: 0,
    outdated: 0,
    conflicting: 0,
    unavailable: 0,
    incomplete: 0,
  };
  for (const item of providers) {
    if (item.verificationTier === 'official_reference') summary.official += 1;
    else if (item.verificationTier === 'illustrative_demo') summary.demo += 1;
    else if (item.verificationTier === 'unconfirmed_community') summary.unconfirmed += 1;

    const { effectiveState } = evaluateFreshness(item, referenceDate);
    if (effectiveState in summary) {
      summary[effectiveState] += 1;
    }
  }
  return summary;
}

/**
 * Filters verified official authorities & municipal services.
 */
export function filterOfficialSources(
  sources = OFFICIAL_SOURCES,
  { category = 'all', searchQuery = '' } = {},
) {
  const query = sanitizePlainText(searchQuery, { max: 120, multiline: false }).toLowerCase();
  return sources.filter((src) => {
    if (category !== 'all' && src.category !== category) return false;
    if (!query) return true;
    return [src.title, src.authority, src.geography, src.summary]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });
}

/**
 * Builds an unsent, redacted Lost / Found animal summary draft restricted to
 * coarse locations and non-identifying public descriptions.
 */
export function buildSafeLostFoundDraft({
  status = 'lost',
  species = 'dogs',
  coarseArea = '',
  dateSeen = CATALOG_REFERENCE_DATE,
  description = '',
  authorizationConfirmed = false,
} = {}) {
  const errors = [];
  if (status !== 'lost' && status !== 'found') {
    errors.push('Choose whether the animal is lost or found.');
  }
  if (!SPECIES_LABELS[species]) {
    errors.push('Choose a valid species category.');
  }
  const cleanArea = sanitizeCoarseArea(coarseArea);
  if (cleanArea.text.replace(/\[REDACTED_[A-Z_]+\]/g, '').trim().length < 3) {
    errors.push('Enter a coarse ward, district, or public landmark (at least 3 characters; no street/GPS).');
  }
  if (!isValidIsoDate(dateSeen)) {
    errors.push('Provide a valid date (YYYY-MM-DD).');
  }
  const descCheck = detectPetSensitiveData(description, { max: 500, multiline: true });
  if (descCheck.redacted.trim().length < 10) {
    errors.push('Provide a brief non-identifying description (at least 10 characters).');
  }
  if (authorizationConfirmed !== true) {
    errors.push(
      'Confirm that no owner private details or exact vulnerable-animal locations are shared without authorization.',
    );
  }
  if (errors.length > 0) {
    return { ok: false, errors, draftText: '', redactionApplied: false, redactionFlags: [] };
  }

  const combinedFlags = Array.from(new Set([...cleanArea.flags, ...descCheck.flags]));
  const statusLabel = status === 'found' ? 'FOUND ANIMAL (COARSE AREA ONLY)' : 'LOST ANIMAL (COARSE AREA ONLY)';
  const lines = [
    `[${statusLabel}]`,
    `Status label: [UNCONFIRMED] Verify directly through official municipal desk / 1077 / 1962.`,
    `Species: ${SPECIES_LABELS[species]}`,
    `Coarse area: ${cleanArea.text}`,
    `Date: ${dateSeen}`,
    `Public description: ${descCheck.redacted}`,
    `Privacy notice: Owner contact details, ID numbers, and exact locations are intentionally withheld. Verify guardianship privately via official desk.`,
    `Transmission status: Local unsent draft (not submitted to any authority).`,
  ];

  return {
    ok: true,
    errors: [],
    draftText: lines.join('\n'),
    redactionApplied: combinedFlags.length > 0,
    redactionFlags: combinedFlags,
    transmitted: false,
  };
}

/**
 * Builds an unsent, redacted community report or policy update draft strictly
 * tagged as `[UNCONFIRMED]`.
 */
export function buildCommunityReportDraft(input = {}) {
  const sanitizedInput = redactDraftObject(input);
  const rawUrl = typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '';
  const strippedUrl = rawUrl ? safeStrippedUrl(rawUrl) : '';
  const validation = validateCommunityReportInput({
    ...sanitizedInput,
    sourceUrl: rawUrl ? strippedUrl || rawUrl : '',
  });
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, draft: null };
  }

  const areaCheck = detectPetSensitiveData(input.coarseArea ?? '', { max: 120, multiline: false });
  const summaryCheck = detectPetSensitiveData(input.summary ?? '', { max: 1000, multiline: true });
  const redactionFlags = Array.from(new Set([...areaCheck.flags, ...summaryCheck.flags]));
  const safeSourceUrl = strippedUrl;

  const draft = {
    schemaVersion: '1.0.0',
    verificationTier: 'unconfirmed_community',
    badgeCode: '[UNCONFIRMED]',
    transmitted: false,
    createdDate: CATALOG_REFERENCE_DATE,
    reportType: sanitizedInput.reportType,
    coarseArea: areaCheck.redacted,
    summary: summaryCheck.redacted,
    sourceUrl: safeSourceUrl || null,
    redactionApplied: redactionFlags.length > 0,
    redactionFlags,
    verificationInstruction:
      'Must be checked against an official municipal, DDMA (1077), AWBI, or State AHD notice before directory promotion.',
  };

  return { ok: true, errors: [], draft };
}

/**
 * Generates a redacted plain-text or JSON export of the user's evacuation
 * checklist and local notes.
 */
export function buildChecklistExport({ lang = 'en', checkedIds = [], note = '' } = {}, format = 'txt') {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const cleanNote = redactPetSensitiveText(note, { max: 600, multiline: true });
  const items = EVACUATION_CHECKLIST.map((item) => ({
    id: item.id,
    label: item.label,
    checked: checkedSet.has(item.id),
  }));

  if (format === 'json') {
    return JSON.stringify(
      {
        directory: 'Public Shelter Pet Accommodation & Animal Reunification Directory (#8093)',
        language: lang,
        exportedDate: CATALOG_REFERENCE_DATE,
        transmitted: false,
        checklist: items,
        redactedNote: cleanNote,
        privacyNotice: 'Local redacted export only. No personal or exact-location data transmitted.',
      },
      null,
      2,
    );
  }

  const lines = [
    'Public Shelter Pet Accommodation & Animal Reunification Checklist (#8093)',
    `Exported: ${CATALOG_REFERENCE_DATE} | Local unsent summary`,
    'Emergency: 112 | District Control: 1077 | State Helpline: 1070 | MVU: 1962',
    '',
    ...items.map((item) => `[${item.checked ? 'x' : ' '}] ${item.label}`),
  ];
  if (cleanNote) {
    lines.push('', 'Redacted personal note:', cleanNote);
  }
  lines.push('', 'Privacy reminder: Do not publish owner private details or exact vulnerable-animal locations.');
  return lines.join('\n');
}
