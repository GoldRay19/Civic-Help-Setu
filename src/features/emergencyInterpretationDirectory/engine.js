/**
 * Pure domain logic for the Emergency Help Desk Multilingual Interpretation
 * Access Directory (#8045).
 *
 * Zero DOM access, zero network calls, zero fabricated coverage.
 */

import {
  CHANNEL_LABELS,
  DIRECTORY_META,
  INTERPRETATION_STATUS_META,
  LANGUAGE_CATALOG,
  OFFICIAL_SOURCES,
  RECORD_STATUS_META,
} from './catalog.js';
import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import { isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86400000;

const LANGUAGE_MAP = new Map(LANGUAGE_CATALOG.map((l) => [l.code, l]));

// Canonical token map covering native scripts, diacritic-stripped forms, and
// common romanization / transliteration spellings used across India.
const TRANSLITERATION_SYNONYMS = {
  hindi: 'hi',
  hin: 'hi',
  hindustani: 'hi',
  rajbhasha: 'hi',
  bengali: 'bn',
  bangla: 'bn',
  bangali: 'bn',
  ben: 'bn',
  tamil: 'ta',
  tamizh: 'ta',
  thamizh: 'ta',
  tam: 'ta',
  telugu: 'te',
  telgu: 'te',
  tel: 'te',
  marathi: 'mr',
  mar: 'mr',
  malayalam: 'ml',
  malyalam: 'ml',
  mal: 'ml',
  odia: 'or',
  oriya: 'or',
  oria: 'or',
  ori: 'or',
  assamese: 'as',
  asomiya: 'as',
  asamiya: 'as',
  axomiya: 'as',
  asm: 'as',
  kannada: 'kn',
  kanada: 'kn',
  kan: 'kn',
  gujarati: 'gu',
  gujrati: 'gu',
  guj: 'gu',
  punjabi: 'pa',
  panjabi: 'pa',
  pan: 'pa',
  urdu: 'ur',
  urd: 'ur',
  english: 'en',
  eng: 'en',
  angrezi: 'en',
  angreji: 'en',
  isl: 'ins',
  deaf: 'ins',
  sanketik: 'ins',
  sign: 'ins',
  caption: 'ins',
};

const TEXT_ALTERNATIVE_CHANNELS = new Set([
  'sms',
  'mobile_app',
  'web_portal',
  'email',
  'video_relay',
]);

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Deterministic FNV-1a 32-bit hex checksum for local correction packets.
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
 * Normalizes text for script- and diacritic-tolerant language search.
 * Strips combining diacritics (e.g., "ōḍiā" -> "odia", "baṅglā" -> "bangla"),
 * lowercases, and collapses punctuation/whitespace.
 */
export function normalizeSearchText(value = '') {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Resolves language codes matching a search query via native script, BCP-47
 * code, diacritic-stripped spelling, or transliteration aliases.
 */
export function resolveQueryLanguageCodes(query = '', languages = LANGUAGE_CATALOG) {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];
  const rawLower = String(query ?? '').normalize('NFC').toLowerCase().trim();
  const matched = new Set();

  for (const lang of languages) {
    const candidates = [lang.code, lang.name, lang.nativeName, ...(lang.aliases || [])];
    for (const candidate of candidates) {
      const cRaw = String(candidate || '').normalize('NFC').toLowerCase().trim();
      const cNorm = normalizeSearchText(candidate);
      if (!cRaw) continue;
      if (
        cRaw === rawLower ||
        cNorm === normalized ||
        (normalized.length >= 3 && (cNorm.includes(normalized) || normalized.includes(cNorm))) ||
        (rawLower.length >= 2 && cRaw.includes(rawLower))
      ) {
        matched.add(lang.code);
        break;
      }
    }
  }

  for (const token of normalized.split(' ')) {
    const mapped = TRANSLITERATION_SYNONYMS[token];
    if (mapped) matched.add(mapped);
  }

  return Array.from(matched);
}

/**
 * Evaluates freshness of an ISO date relative to `referenceDate`.
 */
export function evaluateFreshness(
  isoDate,
  {
    referenceDate = DIRECTORY_META.referenceDate,
    agingAfterDays = DIRECTORY_META.deskAgingAfterDays,
    staleAfterDays = DIRECTORY_META.deskStaleAfterDays,
  } = {},
) {
  const refMs = parseUtcDate(referenceDate);
  const dateMs = parseUtcDate(isoDate);

  if (refMs === null || dateMs === null) {
    return {
      state: 'unknown',
      ageDays: null,
      label: 'Date unavailable — verify officially',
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
      label: `Aging (${ageDays}d ago — re-check before relying)`,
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
 * Computes combined freshness for a help desk record, including propagation of
 * stale linked official sources.
 */
export function getDeskFreshness(
  desk,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const recordFreshness = evaluateFreshness(desk?.lastVerifiedAt, {
    referenceDate,
    agingAfterDays: DIRECTORY_META.deskAgingAfterDays,
    staleAfterDays: DIRECTORY_META.deskStaleAfterDays,
  });

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSourceTitles = [];

  for (const sid of desk?.sourceIds || []) {
    const source = sourceMap.get(sid);
    if (!source) continue;
    const sf = evaluateFreshness(source.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((source.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays) / 2),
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
    needsAttention:
      recordFreshness.state === 'stale' ||
      recordFreshness.state === 'unknown' ||
      staleSourceTitles.length > 0 ||
      ['unconfirmed', 'conflicting', 'incomplete', 'unavailable'].includes(desk?.status),
  };
}

/**
 * Detects whether a desk record contains conflicting contact details across
 * published sources so both variants are surfaced without guessing a winner.
 */
export function detectConflictingContacts(desk) {
  const variants = Array.isArray(desk?.contactVariants) ? desk.contactVariants : [];
  const distinctContacts = new Set(
    variants.map((v) => `${String(v?.contact || '').trim().toLowerCase()}|${String(v?.hours || '').trim().toLowerCase()}`),
  );
  const hasConflict = desk?.status === 'conflicting' || distinctContacts.size > 1;
  return {
    hasConflict,
    variantCount: variants.length,
    summary: hasConflict
      ? desk?.conflictSummary ||
        'Multiple sources list differing contact or operating details. Confirm via the official portal.'
      : '',
    variants,
  };
}

/**
 * Summarizes non-voice / text alternatives available for a desk record.
 * Excludes informational web_portal-only entries from being mislabeled as live
 * emergency text dispatch unless explicitly flagged as SMS/app/email/relay.
 */
export function getTextAlternativeSummary(desk) {
  const channels = Array.isArray(desk?.channels) ? desk.channels : [];
  const hasVoice = channels.some((c) => c.type === 'voice');
  const directTextChannels = channels.filter((c) =>
    ['sms', 'mobile_app', 'email', 'video_relay'].includes(c.type),
  );
  const anyNonVoiceChannels = channels.filter((c) => TEXT_ALTERNATIVE_CHANNELS.has(c.type));

  return {
    hasVoice,
    hasDirectTextAlternative: directTextChannels.length > 0,
    hasAnyNonVoiceChannel: anyNonVoiceChannels.length > 0,
    textChannels: directTextChannels,
    allNonVoiceChannels: anyNonVoiceChannels,
    warning:
      hasVoice && directTextChannels.length === 0
        ? 'No direct SMS/app/email/video-relay text alternative is confirmed here. Use 112 India App SOS in emergencies.'
        : '',
  };
}

/**
 * Filters emergency help desk records with language-first transliteration search.
 */
export function filterDesks(
  desks = [],
  filters = {},
  {
    sources = OFFICIAL_SOURCES,
    languages = LANGUAGE_CATALOG,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const rawQuery = String(filters.query || '').trim();
  const normQuery = normalizeSearchText(rawQuery);
  const matchedLangCodes = rawQuery ? resolveQueryLanguageCodes(rawQuery, languages) : [];
  const selectedLangCode = filters.languageCode || 'all';
  const stateId = filters.stateId || 'all';
  const channelType = filters.channelType || 'all';
  const interpretationStatus = filters.interpretationStatus || 'all';
  const status = filters.status || 'all';
  const freshness = filters.freshness || 'all';
  const requireTextAlternative = Boolean(filters.requireTextAlternative);
  const confirmedOnly = Boolean(filters.confirmedOnly);
  const officialOnly = Boolean(filters.officialOnly);

  return desks.filter((desk) => {
    if (stateId !== 'all' && desk.stateId !== stateId) return false;
    if (status !== 'all' && desk.status !== status) return false;
    if (interpretationStatus !== 'all' && desk.interpretationStatus !== interpretationStatus) {
      return false;
    }
    if (officialOnly && desk.dataKind !== 'official_reference') return false;
    if (confirmedOnly && desk.interpretationStatus !== 'confirmed') {
      const hasConfirmedLang = (desk.languages || []).some((l) => l.confirmation === 'confirmed');
      if (!hasConfirmedLang) return false;
    }
    if (selectedLangCode !== 'all') {
      const hasSelected = (desk.languages || []).some((l) => l.code === selectedLangCode);
      if (!hasSelected) return false;
    }
    if (channelType !== 'all') {
      const hasChannel = (desk.channels || []).some((c) => c.type === channelType);
      if (!hasChannel) return false;
    }
    if (requireTextAlternative) {
      const summary = getTextAlternativeSummary(desk);
      if (!summary.hasDirectTextAlternative) return false;
    }
    if (freshness !== 'all') {
      const f = getDeskFreshness(desk, { sources, referenceDate });
      if (freshness === 'fresh' && f.state !== 'fresh') return false;
      if (freshness === 'stale' && f.state !== 'stale' && f.state !== 'unknown') return false;
      if (freshness === 'needs_attention' && !f.needsAttention) return false;
    }

    if (normQuery) {
      const langMatch = (desk.languages || []).some((l) => matchedLangCodes.includes(l.code));
      const langText = (desk.languages || [])
        .map((l) => {
          const meta = LANGUAGE_MAP.get(l.code);
          return [l.code, l.note, meta?.name, meta?.nativeName, ...(meta?.aliases || [])]
            .filter(Boolean)
            .join(' ');
        })
        .join(' ');
      const channelText = (desk.channels || [])
        .map((c) => `${CHANNEL_LABELS[c.type] || c.type} ${c.value} ${c.accessibilityNote || ''}`)
        .join(' ');
      const haystack = normalizeSearchText(
        [
          desk.name,
          desk.agency,
          desk.jurisdiction,
          desk.operatingConditions,
          desk.limitations,
          desk.conflictSummary,
          RECORD_STATUS_META[desk.status]?.label || '',
          INTERPRETATION_STATUS_META[desk.interpretationStatus]?.label || '',
          langText,
          channelText,
        ]
          .filter(Boolean)
          .join(' '),
      );
      if (!langMatch && !haystack.includes(normQuery)) return false;
    }

    return true;
  });
}

/**
 * Deterministic sorting placing verified & confirmed records ahead of
 * unconfirmed/stale/unavailable entries.
 */
export function sortDesks(
  desks = [],
  sortBy = 'status_priority',
  { sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  const rank = {
    verified: 1,
    unconfirmed: 2,
    conflicting: 3,
    incomplete: 4,
    stale: 5,
    unavailable: 6,
  };
  const copy = [...desks];
  copy.sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'freshness') {
      const fa = getDeskFreshness(a, { sources, referenceDate });
      const fb = getDeskFreshness(b, { sources, referenceDate });
      return (fa.ageDays ?? 99999) - (fb.ageDays ?? 99999) || a.name.localeCompare(b.name);
    }
    if (sortBy === 'confirmed_first') {
      const ca = a.interpretationStatus === 'confirmed' ? 0 : a.interpretationStatus === 'relay_only' ? 1 : 2;
      const cb = b.interpretationStatus === 'confirmed' ? 0 : b.interpretationStatus === 'relay_only' ? 1 : 2;
      return ca - cb || a.name.localeCompare(b.name);
    }
    return (rank[a.status] ?? 9) - (rank[b.status] ?? 9) || a.name.localeCompare(b.name);
  });
  return copy;
}

/**
 * Summarizes overall dataset quality, freshness, conflicts, and gaps.
 */
export function buildDatasetAudit(
  desks = [],
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
) {
  const statusCounts = {
    verified: 0,
    unconfirmed: 0,
    stale: 0,
    conflicting: 0,
    incomplete: 0,
    unavailable: 0,
  };
  let missingTextAlternativeCount = 0;
  let conflictingContactCount = 0;
  let staleSourceCount = 0;

  for (const desk of desks) {
    if (Object.prototype.hasOwnProperty.call(statusCounts, desk.status)) {
      statusCounts[desk.status] += 1;
    }
    const textSummary = getTextAlternativeSummary(desk);
    if (textSummary.hasVoice && !textSummary.hasDirectTextAlternative) {
      missingTextAlternativeCount += 1;
    }
    if (detectConflictingContacts(desk).hasConflict) {
      conflictingContactCount += 1;
    }
  }

  for (const src of sources) {
    const sf = evaluateFreshness(src.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays) / 2),
      staleAfterDays: src.freshnessSlaDays || DIRECTORY_META.policyStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') {
      staleSourceCount += 1;
    }
  }

  return {
    totalDesks: desks.length,
    officialSources: sources.filter((s) => s.dataKind === 'official_reference').length,
    statusCounts,
    staleSourceCount,
    conflictingContactCount,
    missingTextAlternativeCount,
    unconfirmedCount: desks.filter((d) => d.interpretationStatus === 'unconfirmed').length,
  };
}

/**
 * Generates a plain-text, low-bandwidth brief suitable for copying/printing.
 */
export function buildPrintableDeskBrief(
  desk,
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const freshness = getDeskFreshness(desk, { sources, referenceDate });
  const conflict = detectConflictingContacts(desk);
  const textAlt = getTextAlternativeSummary(desk);
  const langs = (desk.languages || [])
    .map((l) => {
      const lm = LANGUAGE_MAP.get(l.code);
      const im = INTERPRETATION_STATUS_META[l.confirmation]?.label || l.confirmation;
      return `- ${lm?.name || l.code}: ${im}${l.note ? ` (${l.note})` : ''}`;
    })
    .join('\n');
  const chs = (desk.channels || [])
    .map((c) => `- ${CHANNEL_LABELS[c.type] || c.type}: ${c.value}`)
    .join('\n');
  const srcs = (desk.sourceIds || [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => `- ${s.title} (${s.jurisdiction}, verified ${s.lastVerifiedAt}): ${safeOfficialUrl(s.url)}`)
    .join('\n');

  return [
    `${desk.name}`,
    `Jurisdiction: ${desk.jurisdiction} | Agency: ${desk.agency}`,
    `Status: ${RECORD_STATUS_META[desk.status]?.label || desk.status} | Interpretation: ${INTERPRETATION_STATUS_META[desk.interpretationStatus]?.label || desk.interpretationStatus}`,
    `Freshness: ${freshness.label} (verified ${desk.lastVerifiedAt || 'unknown'})`,
    `Operating conditions: ${desk.operatingConditions}`,
    conflict.hasConflict ? `CONFLICTING CONTACTS: ${conflict.summary}` : '',
    textAlt.warning ? `TEXT ALTERNATIVE GAP: ${textAlt.warning}` : '',
    `Channels:\n${chs}`,
    `Languages:\n${langs}`,
    `Sources:\n${srcs}`,
    `Disclaimer: ${DIRECTORY_META.disclaimer}`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Builds a privacy-redacted, checksummed local-only correction packet.
 */
export function buildCorrectionPacket(draft = {}, desk = null, sources = OFFICIAL_SOURCES) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const linkedUrls = (desk?.sourceIds || [])
    .map((id) => safeOfficialUrl(sourceMap.get(id)?.url || ''))
    .filter(Boolean);

  const redacted = {
    schemaVersion: '1.0',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    deskId: redactUserText(draft.deskId || desk?.id || '', { max: 80, multiline: false }),
    deskName: redactUserText(desk?.name || '', { max: 160, multiline: false }),
    jurisdiction: redactUserText(desk?.jurisdiction || '', { max: 80, multiline: false }),
    submitterRole: redactUserText(draft.submitterRole || '', { max: 60, multiline: false }),
    section: redactUserText(draft.section || '', { max: 60, multiline: false }),
    languageCode: redactUserText(draft.languageCode || '', { max: 30, multiline: false }),
    observedDate: String(draft.observedDate || '').slice(0, 10),
    referenceIdMasked: maskReferenceId(draft.referenceId || ''),
    currentIssue: redactUserText(draft.currentIssue || '', { max: 1200, multiline: true }),
    proposedCorrection: redactUserText(draft.proposedCorrection || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(draft.evidenceUrl || ''),
    linkedOfficialSources: linkedUrls,
  };

  return {
    ...redacted,
    checksum: fnv1aChecksum(JSON.stringify(redacted)),
  };
}
