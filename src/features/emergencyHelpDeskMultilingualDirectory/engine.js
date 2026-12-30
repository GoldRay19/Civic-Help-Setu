/**
 * Pure domain logic for the Emergency Help Desk Multilingual Interpretation
 * Access Directory (#8045).
 *
 * Includes transliteration-aware language-first search, text-alternative
 * checks for voice channels, freshness/stale-linked-source propagation,
 * conflicting contact-detail auditing, authority routing, and redacted local
 * correction packet generation.
 */

import {
  CHANNEL_TYPE_LABELS,
  DIRECTORY_META,
  INTERPRETATION_STATUS_META,
  LANGUAGE_REGISTRY,
  OFFICIAL_SOURCES,
  RECORD_STATUS_META,
  STATE_PROFILES,
} from './catalog.js';
import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import {
  isValidIsoDate,
  validateHelpDeskRecord,
  validateOfficialSource,
} from './schema.js';

const MS_PER_DAY = 86400000;

const LANGUAGE_BY_CODE = new Map(LANGUAGE_REGISTRY.map((l) => [l.code, l]));

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Deterministic non-cryptographic checksum (FNV-1a 32-bit hex) for local draft integrity.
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
 * Normalizes text for resilient script & Roman transliteration matching:
 * - Unicode NFC/NFD fold stripping Latin combining diacritics (preserving Indic vowel signs)
 * - Lowercases and collapses punctuation/whitespace
 * - Normalizes common Romanized spelling variants (aa->a, ee->i, oo->u, zh->l, ox->as)
 */
export function normalizeSearchText(raw = '') {
  const str = String(raw ?? '').trim().toLowerCase();
  if (!str) return '';
  // Strip Latin combining marks while keeping Indic scripts intact
  const stripped = str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC');
  return stripped
    .replace(/[.,/\\()_[\]{}:;!?'"`-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Folds frequent Indian Romanization variants for fuzzy transliteration matching.
 */
export function foldTransliteration(text = '') {
  return normalizeSearchText(text)
    .replace(/oriya|uriya/g, 'odia')
    .replace(/bangla|bangali/g, 'bengali')
    .replace(/tamizh|thamizh/g, 'tamil')
    .replace(/asomiya|oxomiya|asamiya/g, 'assamese')
    .replace(/hindee|hindustani/g, 'hindi')
    .replace(/marati/g, 'marathi')
    .replace(/telgu/g, 'telugu')
    .replace(/kanada|cannada/g, 'kannada')
    .replace(/malayali/g, 'malayalam')
    .replace(/sanketik(\s+bhasha)?/g, 'isl')
    .replace(/sign\s+language/g, 'isl')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/\s+/g, ' ')
    .trim();
}

const SEARCH_STOP_WORDS = new Set([
  'language',
  'languages',
  'bhasha',
  'such',
  'none',
  'no',
  'of',
  'the',
  'and',
  'for',
  'with',
  'from',
  'help',
  'desk',
]);

/**
 * Resolves language codes whose canonical label, native label, ISO code, or
 * transliteration aliases match a search query.
 */
export function matchLanguageCodes(query = '', languages = LANGUAGE_REGISTRY) {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  const folded = foldTransliteration(query);
  const tokens = norm.split(' ').filter((t) => t.length >= 2 && !SEARCH_STOP_WORDS.has(t));
  const foldedTokens = folded.split(' ').filter((t) => t.length >= 2 && !SEARCH_STOP_WORDS.has(t));

  const matched = new Set();
  for (const lang of languages) {
    const candidates = [
      lang.code,
      lang.label,
      lang.nativeLabel,
      ...(lang.aliases || []),
    ];
    const isHit = candidates.some((cand) => {
      const cNorm = normalizeSearchText(cand);
      const cFold = foldTransliteration(cand);
      if (!cNorm) return false;
      if (cNorm === norm || cFold === folded) return true;
      if (norm.length >= 3 && !SEARCH_STOP_WORDS.has(norm) && (cNorm.includes(norm) || cFold.includes(folded))) {
        return true;
      }
      return tokens.some((tok, idx) => {
        const fTok = foldedTokens[idx] || tok;
        if (cNorm === tok || cFold === fTok) return true;
        return tok.length >= 4 && (cNorm.startsWith(tok) || cFold.startsWith(fTok));
      });
    });
    if (isHit) matched.add(lang.code);
  }
  return Array.from(matched);
}

export function getLanguageMeta(code) {
  return LANGUAGE_BY_CODE.get(code) || {
    code,
    label: String(code || '').toUpperCase(),
    nativeLabel: '',
    aliases: [],
  };
}

/**
 * Evaluates freshness of an ISO date string relative to `referenceDate`.
 */
export function evaluateFreshness(
  isoDate,
  {
    referenceDate = DIRECTORY_META.referenceDate,
    agingAfterDays = DIRECTORY_META.recordAgingAfterDays,
    staleAfterDays = DIRECTORY_META.recordStaleAfterDays,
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
 * Computes combined freshness for a help desk, propagating stale linked sources.
 */
export function getHelpDeskFreshness(
  desk,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const recordFreshness = evaluateFreshness(desk?.lastVerifiedAt, {
    referenceDate,
    agingAfterDays: DIRECTORY_META.recordAgingAfterDays,
    staleAfterDays: DIRECTORY_META.recordStaleAfterDays,
  });

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSources = [];
  for (const sid of desk?.sourceIds || []) {
    const src = sourceMap.get(sid);
    if (!src) continue;
    const srcFresh = evaluateFreshness(src.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: DIRECTORY_META.sourceAgingAfterDays,
      staleAfterDays: DIRECTORY_META.sourceStaleAfterDays,
    });
    if (srcFresh.state === 'stale' || srcFresh.state === 'unknown') {
      staleSources.push({ id: src.id, title: src.title, freshness: srcFresh });
    }
  }

  return {
    ...recordFreshness,
    hasStaleLinkedSource: staleSources.length > 0,
    staleSources,
    effectiveState:
      recordFreshness.state === 'unknown'
        ? 'unknown'
        : recordFreshness.state === 'stale' || staleSources.length > 0
          ? 'stale'
          : recordFreshness.state,
  };
}

/**
 * Returns whether a help desk offers at least one verified text alternative for voice channels.
 */
export function hasTextAlternative(desk) {
  return Array.isArray(desk?.textAlternatives) && desk.textAlternatives.length > 0;
}

/**
 * Returns whether a desk supports a given language code AND whether that coverage
 * is confirmed/supported vs listed as unconfirmed.
 */
export function getLanguageCoverage(desk, languageCode) {
  if (!languageCode || languageCode === 'all') return 'any';
  if ((desk?.supportedLanguages || []).includes(languageCode)) return 'supported';
  if ((desk?.unconfirmedLanguages || []).includes(languageCode)) return 'unconfirmed';
  return 'none';
}

/**
 * Multi-facet language-first filter for help desk records.
 */
export function filterHelpDesks(
  desks = [],
  filters = {},
  {
    sources = OFFICIAL_SOURCES,
    languages = LANGUAGE_REGISTRY,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const {
    query = '',
    languageCode = 'all',
    includeUnconfirmedMatches = true,
    stateId = 'all',
    channel = 'all',
    interpretationStatus = 'all',
    status = 'all',
    freshness = 'all',
    requireTextAlternative = false,
    onlyConflicts = false,
  } = filters;

  const qNorm = normalizeSearchText(query);
  const qFold = foldTransliteration(query);
  const matchedLangs = qNorm ? matchLanguageCodes(query, languages) : [];

  return desks.filter((desk) => {
    if (stateId !== 'all' && desk.stateId !== stateId) return false;
    if (status !== 'all' && desk.status !== status) return false;
    if (interpretationStatus !== 'all' && desk.interpretationStatus !== interpretationStatus) {
      return false;
    }
    if (channel !== 'all' && !(desk.channels || []).includes(channel)) return false;
    if (requireTextAlternative && !hasTextAlternative(desk)) return false;
    if (onlyConflicts && (!Array.isArray(desk.conflicts) || desk.conflicts.length === 0)) {
      return false;
    }

    if (languageCode !== 'all') {
      const coverage = getLanguageCoverage(desk, languageCode);
      if (coverage === 'none') return false;
      if (coverage === 'unconfirmed' && !includeUnconfirmedMatches) return false;
    }

    if (freshness !== 'all') {
      const f = getHelpDeskFreshness(desk, { sources, referenceDate });
      if (freshness === 'fresh' && f.effectiveState !== 'fresh') return false;
      if (freshness === 'stale' && f.effectiveState !== 'stale' && f.effectiveState !== 'unknown') {
        return false;
      }
    }

    if (qNorm) {
      const langLabels = [
        ...(desk.supportedLanguages || []),
        ...(includeUnconfirmedMatches ? desk.unconfirmedLanguages || [] : []),
      ].flatMap((code) => {
        const meta = getLanguageMeta(code);
        return [meta.code, meta.label, meta.nativeLabel, ...(meta.aliases || [])];
      });

      const haystack = [
        desk.name,
        desk.jurisdiction,
        desk.operator,
        desk.contactSummary,
        desk.operatingConditions,
        desk.interpretationNote,
        desk.accessibilityNotes,
        ...(desk.channels || []).map((c) => CHANNEL_TYPE_LABELS[c] || c),
        ...(desk.textAlternatives || []).flatMap((a) => [a.label, a.detail]),
        ...(desk.conflicts || []).flatMap((c) => [c.field, c.sourceAValue, c.sourceBValue]),
        ...langLabels,
      ].join(' ');

      const hNorm = normalizeSearchText(haystack);
      const hFold = foldTransliteration(haystack);
      const textHit = hNorm.includes(qNorm) || hFold.includes(qFold);
      const langHit = matchedLangs.some((code) => {
        const cov = getLanguageCoverage(desk, code);
        return cov === 'supported' || (includeUnconfirmedMatches && cov === 'unconfirmed');
      });

      if (!textHit && !langHit) return false;
    }

    return true;
  });
}

/**
 * Sorts help desks deterministically for citizens and reviewers.
 */
export function sortHelpDesks(
  desks = [],
  sortBy = 'priority',
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  const list = [...desks];
  return list.sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'verified_desc') {
      return (b.lastVerifiedAt || '0000-00-00').localeCompare(a.lastVerifiedAt || '0000-00-00');
    }
    if (sortBy === 'conflicts_first') {
      const diff = (b.conflicts?.length || 0) - (a.conflicts?.length || 0);
      if (diff !== 0) return diff;
    }
    if (sortBy === 'text_alt_first') {
      const diff = Number(hasTextAlternative(b)) - Number(hasTextAlternative(a));
      if (diff !== 0) return diff;
    }
    if (sortBy === 'freshness') {
      const fa = getHelpDeskFreshness(a, { sources, referenceDate }).ageDays ?? 99999;
      const fb = getHelpDeskFreshness(b, { sources, referenceDate }).ageDays ?? 99999;
      if (fa !== fb) return fa - fb;
    }
    const pa = RECORD_STATUS_META[a.status]?.priority ?? 99;
    const pb = RECORD_STATUS_META[b.status]?.priority ?? 99;
    if (pa !== pb) return pa - pb;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Summarizes directory coverage, unconfirmed interpretation, conflicts, and freshness.
 */
export function buildDirectorySummary(
  desks = [],
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  let verifiedCount = 0;
  let unconfirmedInterpCount = 0;
  let conflictRecordCount = 0;
  let totalConflicts = 0;
  let staleOrUnknownCount = 0;
  let withTextAlternativeCount = 0;
  let unavailableCount = 0;

  for (const desk of desks) {
    if (desk.status === 'verified') verifiedCount += 1;
    if (desk.status === 'unavailable') unavailableCount += 1;
    if (desk.interpretationStatus === 'unconfirmed') unconfirmedInterpCount += 1;
    if (Array.isArray(desk.conflicts) && desk.conflicts.length > 0) {
      conflictRecordCount += 1;
      totalConflicts += desk.conflicts.length;
    }
    if (hasTextAlternative(desk)) withTextAlternativeCount += 1;
    const f = getHelpDeskFreshness(desk, { sources, referenceDate });
    if (f.effectiveState === 'stale' || f.effectiveState === 'unknown') {
      staleOrUnknownCount += 1;
    }
  }

  return {
    total: desks.length,
    verifiedCount,
    unconfirmedInterpCount,
    conflictRecordCount,
    totalConflicts,
    staleOrUnknownCount,
    withTextAlternativeCount,
    unavailableCount,
  };
}

/**
 * Validates the full dataset (official sources + help desks + linkage).
 */
export function buildDatasetAudit(
  desks = [],
  sources = OFFICIAL_SOURCES,
  languages = LANGUAGE_REGISTRY,
) {
  const sourceIdSet = new Set(sources.map((s) => s.id));
  const languageCodeSet = new Set(languages.map((l) => l.code));
  const sourceErrors = sources.flatMap((s) => {
    const res = validateOfficialSource(s);
    return res.valid ? [] : res.errors.map((e) => `[source:${s.id}] ${e}`);
  });
  const deskErrors = desks.flatMap((d) => {
    const res = validateHelpDeskRecord(d, sourceIdSet, languageCodeSet);
    return res.valid ? [] : res.errors.map((e) => `[desk:${d.id}] ${e}`);
  });
  return {
    valid: sourceErrors.length === 0 && deskErrors.length === 0,
    sourceErrors,
    deskErrors,
  };
}

/**
 * Resolves official authority portal links for a state/jurisdiction.
 */
export function resolveAuthority({
  stateId = 'national',
  sources = OFFICIAL_SOURCES,
} = {}) {
  const profile =
    STATE_PROFILES.find((p) => p.id === stateId) || STATE_PROFILES[0];
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  return {
    ...profile,
    primaryPortal: sourceMap.get(profile.primaryPortalId) || null,
    fallbackPortal: sourceMap.get(profile.fallbackPortalId) || null,
    grievancePortal: sourceMap.get(profile.grievancePortalId) || null,
  };
}

/**
 * Builds a printable plain-text brief for low-bandwidth / offline sharing.
 */
export function buildPrintableDeskBrief(
  desk,
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
) {
  if (!desk) return '';
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const freshness = getHelpDeskFreshness(desk, { sources, referenceDate });
  const interp = INTERPRETATION_STATUS_META[desk.interpretationStatus]?.label || desk.interpretationStatus;
  const supported = (desk.supportedLanguages || []).map((c) => getLanguageMeta(c).label).join(', ') || 'None confirmed';
  const unconfirmed = (desk.unconfirmedLanguages || []).map((c) => getLanguageMeta(c).label).join(', ') || 'None listed';
  const sourceLines = (desk.sourceIds || [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => `- ${s.title} (${s.jurisdiction}, verified ${s.lastVerifiedAt}): ${safeOfficialUrl(s.url)}`);
  const altLines = (desk.textAlternatives || []).map(
    (a) => `- ${a.label}: ${a.detail}${a.url ? ` (${safeOfficialUrl(a.url)})` : ''}`,
  );
  const conflictLines = (desk.conflicts || []).map(
    (c) => `- CONFLICT [${c.field}]: A="${c.sourceAValue}" | B="${c.sourceBValue}"`,
  );

  return [
    `${desk.name}`,
    `Jurisdiction: ${desk.jurisdiction}`,
    `Operator: ${desk.operator}`,
    `Data type: ${desk.dataKind}`,
    `Interpretation status: ${interp}`,
    `Verification freshness: ${freshness.label}`,
    `Supported languages: ${supported}`,
    `Unconfirmed languages: ${unconfirmed}`,
    `Channels: ${(desk.channels || []).map((c) => CHANNEL_TYPE_LABELS[c] || c).join(', ')}`,
    `Operating conditions: ${desk.operatingConditions}`,
    `Text alternatives:`,
    ...(altLines.length ? altLines : ['- None verified — use official fallback portals']),
    ...(conflictLines.length ? ['Conflicting contact details:', ...conflictLines] : []),
    'Official sources:',
    ...sourceLines,
    'Disclaimer: Informational directory only. Civic Help Setu does not dispatch emergency help or verify live interpreter staffing.',
  ].join('\n');
}

/**
 * Builds a privacy-redacted, checksum-tagged local correction packet.
 * Never transmits data to any external server.
 */
export function buildCorrectionPacket(draft = {}, desk = null) {
  const currentIssue = redactUserText(draft.currentIssue || '', { max: 1200, multiline: true });
  const proposedCorrection = redactUserText(draft.proposedCorrection || '', {
    max: 1200,
    multiline: true,
  });
  const evidenceUrl = safeOfficialUrl(draft.evidenceUrl || '');
  const referenceIdMasked = maskReferenceId(draft.referenceId || '');
  const basePayload = {
    deskId: redactUserText(draft.deskId || desk?.id || '', { max: 80, multiline: false }),
    deskName: redactUserText(desk?.name || '', { max: 180, multiline: false }),
    submitterRole: redactUserText(draft.submitterRole || '', { max: 60, multiline: false }),
    section: redactUserText(draft.section || '', { max: 60, multiline: false }),
    observedDate: String(draft.observedDate || '').slice(0, 10),
    referenceIdMasked,
    currentIssue,
    proposedCorrection,
    evidenceUrl,
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
  const checksum = fnv1aChecksum(JSON.stringify(basePayload));
  return {
    ...basePayload,
    checksum,
  };
}
