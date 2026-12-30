/**
 * @file engine.js
 * @description Pure domain logic for freshness checks, conflict detection,
 * missing-locality & withdrawn-notice evaluation, jurisdiction-scoped routing,
 * unsupported health/treatment advice detection, and privacy-safe report/export
 * builders (#8094).
 */

import {
  ALLOWED_OFFICIAL_HOSTS,
  cleanLine,
  detectSensitivePatterns,
  neutralizeCsvCell,
  redactWaterAdvisoryText,
  safeOfficialHttpsUrl,
  safeShareableOfficialUrl,
} from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  REVIEW_SOON_DAYS,
  STALE_AFTER_DAYS,
  daysBetweenIsoDates,
  extractIsoDate,
  isValidIsoDate,
  isValidIsoTimestamp,
  validateDiscrepancyDraft,
} from './schema.js';

const UNSUPPORTED_GUIDANCE_PATTERNS = [
  {
    key: 'bleach_or_chlorine_dosage',
    label: 'DIY chemical disinfection or bleach/chlorine dosing instructions',
    regex: /\b(?:add|mix|use|put)\s+\d*\s*(?:drops?|ml|teaspoons?|tablets?)\s+(?:of\s+)?(?:bleach|chlorine|alum|iodine|potassium permanganate)\b/i,
  },
  {
    key: 'boiling_duration',
    label: 'Prescribed boiling duration instruction',
    regex: /\bboil\s+(?:the\s+)?water\s+(?:vigorously\s+)?for\s+(?:at\s+least\s+)?\d+\s*(?:min|mins|minutes|sec|seconds)\b/i,
  },
  {
    key: 'filter_guarantee',
    label: 'Unsupported home-filter safety guarantee',
    regex: /\b(?:ro|uv|uf|activated\s+carbon|ceramic\s+filter|boiling)\s+(?:guarantees?|removes?\s+all|makes?\s+it\s+100%\s+safe|always\s+safe)\b/i,
  },
  {
    key: 'medical_diagnosis_or_rx',
    label: 'Medical diagnosis or medication/home-remedy prescription',
    regex: /\b(?:take\s+antibiotics?|self-medicate|cures?\s+(?:cholera|typhoid|diarrh(?:oe|e)a)|home\s+remedy\s+for\s+contaminated)\b/i,
  },
  {
    key: 'all_clear_certification',
    label: 'Unverified claim declaring water safe to drink',
    regex: /\b(?:guaranteed|certified|confirmed)\s+safe\s+to\s+drink\b/i,
  },
];

const INCOMPATIBLE_CATEGORY_PAIRS = [
  ['all_clear_lifting', 'boil_water_notice'],
  ['all_clear_lifting', 'do_not_drink_notice'],
  ['all_clear_lifting', 'do_not_use_notice'],
  ['all_clear_lifting', 'testing_in_progress'],
];

/**
 * Checks whether free text contains unsupported DIY water-treatment or
 * medical/safety instructions that this navigator prohibits.
 */
export function checkUnsupportedHealthOrTreatmentAdvice(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { flagged: false, findings: [] };
  }
  const findings = UNSUPPORTED_GUIDANCE_PATTERNS
    .filter((rule) => rule.regex.test(text))
    .map((rule) => rule.label);
  return { flagged: findings.length > 0, findings };
}

/**
 * Evaluates an official source's freshness, URL validity, and actionability.
 * Never hides broken/conflicting/unavailable sources; instead withholds
 * clickable links and surfaces clear text explanations.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  if (!source || typeof source !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable',
      badgeTone: 'danger',
      symbol: '!',
      ageDays: null,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'Source record is missing or malformed.',
      needsVerification: true,
    };
  }

  const safeUrl = source.url ? safeOfficialHttpsUrl(source.url, ALLOWED_OFFICIAL_HOSTS) : '';
  const shareableUrl = safeUrl ? safeShareableOfficialUrl(safeUrl, ALLOWED_OFFICIAL_HOSTS) : '';

  if (source.dataStatus === 'unavailable') {
    return {
      status: 'unavailable',
      label: 'Source unavailable',
      badgeTone: 'danger',
      symbol: '×',
      ageDays: null,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'This source is offline, retired, or lacks a verified HTTPS official URL.',
      needsVerification: true,
    };
  }

  if (source.dataStatus === 'conflicting') {
    return {
      status: 'conflicting',
      label: 'Conflicting source',
      badgeTone: 'warning',
      symbol: '⚠',
      ageDays: null,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'Conflicting versions exist. Confirm directly with the issuing authority.',
      needsVerification: true,
    };
  }

  if (source.dataStatus === 'expired') {
    return {
      status: 'expired',
      label: 'Expired reference',
      badgeTone: 'warning',
      symbol: '◷',
      ageDays: null,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'This reference has expired and should not be relied upon without confirmation.',
      needsVerification: true,
    };
  }

  if (!source.url || !safeUrl) {
    return {
      status: 'unavailable',
      label: 'Link withheld',
      badgeTone: 'danger',
      symbol: '×',
      ageDays: null,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'Link withheld because URL is missing, non-HTTPS, or not on the verified allowlist.',
      needsVerification: true,
    };
  }

  if (!source.lastVerifiedDate) {
    return {
      status: 'missing_date',
      label: 'Verification date missing',
      badgeTone: 'warning',
      symbol: '?',
      ageDays: null,
      allowLink: true,
      safeUrl,
      shareableUrl,
      reason: 'No last-verified date is recorded. Confirm directly on the live official portal.',
      needsVerification: true,
    };
  }

  if (!isValidIsoDate(source.lastVerifiedDate)) {
    return {
      status: 'invalid_date',
      label: 'Invalid verification date',
      badgeTone: 'danger',
      symbol: '!',
      ageDays: null,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'Recorded verification date is not a valid calendar date.',
      needsVerification: true,
    };
  }

  if (source.publishedDate && isValidIsoDate(source.publishedDate) && source.publishedDate > source.lastVerifiedDate) {
    return {
      status: 'invalid_date',
      label: 'Date order conflict',
      badgeTone: 'danger',
      symbol: '!',
      ageDays: null,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'Publication date is later than last-verified date. Maintainer review required.',
      needsVerification: true,
    };
  }

  const ageDays = daysBetweenIsoDates(source.lastVerifiedDate, refDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'future_date',
      label: 'Future verification date',
      badgeTone: 'warning',
      symbol: '!',
      ageDays,
      allowLink: false,
      safeUrl: '',
      shareableUrl: '',
      reason: 'Verification date is in the future relative to the reference date.',
      needsVerification: true,
    };
  }

  if (source.dataStatus === 'stale' || ageDays > STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      label: 'Stale — re-verify',
      badgeTone: 'warning',
      symbol: '◷',
      ageDays,
      allowLink: true,
      safeUrl,
      shareableUrl,
      reason: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day freshness window). Confirm directly before relying on it.`,
      needsVerification: true,
    };
  }

  if (ageDays > REVIEW_SOON_DAYS) {
    return {
      status: 'review_soon',
      label: 'Review soon',
      badgeTone: 'neutral',
      symbol: '◔',
      ageDays,
      allowLink: true,
      safeUrl,
      shareableUrl,
      reason: `Verified ${ageDays} days ago; approaching the ${STALE_AFTER_DAYS}-day re-verification window.`,
      needsVerification: false,
    };
  }

  return {
    status: 'verified',
    label: 'Verified recently',
    badgeTone: 'success',
    symbol: '✓',
    ageDays,
    allowLink: true,
    safeUrl,
    shareableUrl,
    reason: `Last verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago against the official HTTPS portal.`,
    needsVerification: false,
  };
}

function areCategoriesIncompatible(catA, catB) {
  return INCOMPATIBLE_CATEGORY_PAIRS.some(
    ([x, y]) => (catA === x && catB === y) || (catA === y && catB === x),
  );
}

/**
 * Detects conflicting advisory pairs/groups without silently selecting a winner.
 * Matches either an explicit conflictGroupId or overlapping jurisdictionKey
 * entries with incompatible categories (neither withdrawn nor superseded).
 */
export function detectAdvisoryConflicts(advisories = []) {
  const list = Array.isArray(advisories) ? advisories : [];
  const groupsMap = new Map();

  const pushToGroup = (groupKey, advisory, reason) => {
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        groupKey,
        jurisdiction: advisory.jurisdiction,
        jurisdictionKey: advisory.jurisdictionKey,
        reasons: new Set(),
        advisoryIds: new Set(),
      });
    }
    const group = groupsMap.get(groupKey);
    group.reasons.add(reason);
    group.advisoryIds.add(advisory.id);
  };

  for (const item of list) {
    if (item?.conflictGroupId) {
      pushToGroup(
        item.conflictGroupId,
        item,
        'Explicitly linked conflicting notices require authority confirmation.',
      );
    }
  }

  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    if (!a || a.revisionStatus === 'withdrawn' || a.revisionStatus === 'superseded') continue;
    for (let j = i + 1; j < list.length; j += 1) {
      const b = list[j];
      if (!b || b.revisionStatus === 'withdrawn' || b.revisionStatus === 'superseded') continue;
      if (a.jurisdictionKey !== b.jurisdictionKey) continue;
      if (areCategoriesIncompatible(a.advisoryCategory, b.advisoryCategory)) {
        const key = a.conflictGroupId || b.conflictGroupId || `auto-${a.jurisdictionKey}`;
        pushToGroup(
          key,
          a,
          `Incompatible categories (${a.advisoryCategory} vs ${b.advisoryCategory}) for the same jurisdiction.`,
        );
        pushToGroup(
          key,
          b,
          `Incompatible categories (${a.advisoryCategory} vs ${b.advisoryCategory}) for the same jurisdiction.`,
        );
      }
    }
  }

  return Array.from(groupsMap.values())
    .filter((group) => group.advisoryIds.size > 1)
    .map((group) => ({
      groupKey: group.groupKey,
      jurisdiction: group.jurisdiction,
      jurisdictionKey: group.jurisdictionKey,
      reasons: Array.from(group.reasons),
      advisoryIds: Array.from(group.advisoryIds),
    }));
}

/**
 * Evaluates a single advisory record including conflict membership,
 * missing locality data, withdrawal state, publication timestamp integrity,
 * staleness, and safe link availability.
 */
export function evaluateAdvisoryStatus(
  advisory,
  allAdvisories = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
) {
  const refDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;
  const conflicts = detectAdvisoryConflicts(allAdvisories);
  const matchingConflict = conflicts.find((group) => group.advisoryIds.includes(advisory?.id)) || null;
  const flags = [];

  const hasValidPublicationTime = isValidIsoTimestamp(advisory?.publishedAt);
  const hasValidUpdatedTime = isValidIsoTimestamp(advisory?.updatedAt);
  const pubDate = extractIsoDate(advisory?.publishedAt);
  const verifiedDate = advisory?.lastVerifiedDate;
  const ageDays = isValidIsoDate(verifiedDate) ? daysBetweenIsoDates(verifiedDate, refDate) : null;
  const safeUrl = advisory?.sourceUrl
    ? safeOfficialHttpsUrl(advisory.sourceUrl, ALLOWED_OFFICIAL_HOSTS)
    : '';

  if (advisory?.revisionStatus === 'withdrawn') {
    flags.push('withdrawn');
  }
  if (advisory?.revisionStatus === 'superseded') {
    flags.push('superseded');
  }
  if (matchingConflict || advisory?.revisionStatus === 'conflicting') {
    flags.push('conflicting');
  }
  if (!advisory?.hasCompleteLocality || !String(advisory?.localityBoundary || '').trim()) {
    flags.push('missing_locality');
  }
  if (!hasValidPublicationTime) {
    flags.push('missing_publication_time');
  }
  if (pubDate && isValidIsoDate(refDate) && pubDate > refDate) {
    flags.push('future_publication_time');
  }
  if (advisory?.revisionStatus === 'unavailable' || advisory?.sourceStatus === 'unavailable' || !safeUrl) {
    flags.push('source_unavailable');
  }
  if (
    advisory?.revisionStatus === 'expired' ||
    advisory?.sourceStatus === 'stale' ||
    (ageDays !== null && ageDays > STALE_AFTER_DAYS)
  ) {
    flags.push('stale');
  }
  if (ageDays === null) {
    flags.push('missing_verification_date');
  } else if (ageDays < 0) {
    flags.push('future_verification_date');
  }

  let effectiveStatus = advisory?.revisionStatus || 'unavailable';
  if (flags.includes('withdrawn')) effectiveStatus = 'withdrawn';
  else if (flags.includes('conflicting')) effectiveStatus = 'conflicting';
  else if (flags.includes('source_unavailable')) effectiveStatus = 'unavailable';
  else if (flags.includes('missing_locality')) effectiveStatus = 'missing_locality';
  else if (flags.includes('superseded')) effectiveStatus = 'superseded';
  else if (flags.includes('stale')) effectiveStatus = 'stale';

  const statusMetaMap = {
    active: { label: 'Active (verify live)', tone: 'accent', symbol: '●' },
    revised: { label: 'Revised (verify live)', tone: 'accent', symbol: '↻' },
    superseded: { label: 'Superseded (old rev)', tone: 'neutral', symbol: '↺' },
    withdrawn: { label: 'Withdrawn (retracted)', tone: 'danger', symbol: '⊘' },
    conflicting: { label: 'Conflicting advisories', tone: 'warning', symbol: '⚠' },
    missing_locality: { label: 'Missing locality data', tone: 'warning', symbol: '?' },
    stale: { label: 'Stale — re-verify', tone: 'warning', symbol: '◷' },
    expired: { label: 'Expired — re-verify', tone: 'warning', symbol: '◷' },
    unavailable: { label: 'Source unavailable', tone: 'danger', symbol: '×' },
  };
  const meta = statusMetaMap[effectiveStatus] || statusMetaMap.unavailable;

  return {
    effectiveStatus,
    label: meta.label,
    tone: meta.tone,
    symbol: meta.symbol,
    flags,
    isConflicting: flags.includes('conflicting'),
    isWithdrawn: flags.includes('withdrawn'),
    isMissingLocality: flags.includes('missing_locality'),
    isStale: flags.includes('stale'),
    isSourceUnavailable: flags.includes('source_unavailable'),
    hasValidPublicationTime,
    hasValidUpdatedTime,
    ageDays,
    allowSourceLink: Boolean(safeUrl) && !flags.includes('source_unavailable'),
    safeUrl: safeUrl && !flags.includes('source_unavailable') ? safeUrl : '',
    conflictGroup: matchingConflict,
  };
}

/**
 * Resolves authority contacts and official portals strictly scoped to the
 * selected state/UT and supply setting. Never applies a city utility outside
 * its confirmed boundary.
 */
export function resolveJurisdictionContacts({
  stateId = 'other',
  supplySetting = 'urban_piped',
  confirmedLocalBoundary = false,
  authorities = [],
  sources = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const sourceById = new Map(sources.map((src) => [src.id, src]));
  const selected =
    authorities.find((entry) => entry.id === stateId) ||
    authorities.find((entry) => entry.id === 'other') ||
    null;

  if (!selected) {
    return {
      authority: null,
      routingStatus: 'unavailable',
      boundaryNote: 'No authority records are available.',
      primarySources: [],
      nationalFallbacks: [],
      helplineDisplay: 'Not verified here — confirm directly with your local authority.',
      showMunicipalHelpline: false,
    };
  }

  const ruralSetting = supplySetting === 'rural_jjm' || supplySetting === 'school_or_anganwadi';
  const relevantIds = new Set([
    ...(selected.sourceIds || []),
    ...(ruralSetting ? selected.ruralFallbackSourceIds || [] : []),
  ]);

  const primarySources = Array.from(relevantIds)
    .map((id) => sourceById.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  const nationalFallbacks = ['src-india-gov', 'src-cpgrams', 'src-jjm-wqmis-reports', 'src-nabl-directory']
    .map((id) => sourceById.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }));

  let showMunicipalHelpline = false;
  let helplineDisplay = selected.helplineScope || 'Not verified here — confirm directly with your local authority.';

  if (selected.verifiedHelpline && confirmedLocalBoundary && !ruralSetting) {
    showMunicipalHelpline = true;
    helplineDisplay = `${selected.verifiedHelpline} (${selected.helplineScope})`;
  } else if (selected.citySpecificHelpline && confirmedLocalBoundary && !ruralSetting) {
    showMunicipalHelpline = true;
    helplineDisplay = `${selected.citySpecificHelpline.number} — ${selected.citySpecificHelpline.cityLabel} only. ${selected.helplineScope}`;
  } else if (selected.verifiedHelpline || selected.citySpecificHelpline) {
    helplineDisplay = 'Confirm that your exact ward or colony lies inside the named utility boundary before using any city helpline.';
  }

  const anyStale = primarySources.some((src) => src.freshness.status === 'stale');
  const routingStatus =
    selected.coverageStatus === 'unavailable'
      ? 'unavailable'
      : anyStale || selected.coverageStatus === 'stale'
        ? 'stale'
        : 'scoped';

  return {
    authority: selected,
    routingStatus,
    boundaryNote: selected.boundaryWarning,
    primarySources,
    nationalFallbacks,
    helplineDisplay,
    showMunicipalHelpline,
  };
}

/**
 * Filters advisory records while preserving withdrawn notices by default so
 * retractions are never silently erased from view.
 */
export function filterAdvisories(
  advisories = [],
  {
    query = '',
    statusFilter = 'all',
    includeWithdrawn = true,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return advisories
    .map((advisory) => ({
      ...advisory,
      evaluation: evaluateAdvisoryStatus(advisory, advisories, referenceDate),
    }))
    .filter((item) => {
      if (!includeWithdrawn && item.evaluation.isWithdrawn) return false;
      if (statusFilter === 'conflicting' && !item.evaluation.isConflicting) return false;
      if (statusFilter === 'withdrawn' && !item.evaluation.isWithdrawn) return false;
      if (statusFilter === 'missing_locality' && !item.evaluation.isMissingLocality) return false;
      if (statusFilter === 'stale' && !item.evaluation.isStale) return false;
      if (statusFilter === 'unavailable' && !item.evaluation.isSourceUnavailable) return false;
      if (
        statusFilter !== 'all' &&
        !['conflicting', 'withdrawn', 'missing_locality', 'stale', 'unavailable'].includes(statusFilter) &&
        item.evaluation.effectiveStatus !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.title,
        item.jurisdiction,
        item.localityBoundary || '',
        item.issuingAuthority,
        item.revisionLabel,
        item.summary,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
}

/**
 * Filters official sources and enriches each with freshness metadata.
 */
export function filterSources(
  sources = [],
  { query = '', category = 'all', freshnessFilter = 'all', referenceDate = DEFAULT_REFERENCE_DATE } = {},
) {
  const q = String(query || '').trim().toLowerCase();
  return sources
    .map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    }))
    .filter((src) => {
      if (category !== 'all' && src.category !== category) return false;
      if (freshnessFilter === 'needs_review' && !src.freshness.needsVerification) return false;
      if (
        freshnessFilter !== 'all' &&
        freshnessFilter !== 'needs_review' &&
        src.freshness.status !== freshnessFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [src.title, src.authority, src.jurisdiction, src.summary, src.ownerNote]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
}

/**
 * Builds a spreadsheet-safe CSV export of advisory records.
 */
export function buildAdvisoryCsv(advisories = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const headers = [
    'ID',
    'Data Kind',
    'Title',
    'Jurisdiction',
    'Locality Boundary',
    'Issuing Authority',
    'Published At',
    'Revision',
    'Effective Status',
    'Flags',
    'Last Verified Date',
    'Source URL',
  ];
  const rows = advisories.map((advisory) => {
    const evalResult = advisory.evaluation || evaluateAdvisoryStatus(advisory, advisories, referenceDate);
    return [
      advisory.id,
      advisory.dataKind,
      advisory.title,
      advisory.jurisdiction,
      advisory.localityBoundary || 'MISSING_LOCALITY',
      advisory.issuingAuthority,
      advisory.publishedAt || 'NOT_PUBLISHED',
      advisory.revisionLabel,
      evalResult.effectiveStatus,
      evalResult.flags.join('; '),
      advisory.lastVerifiedDate || 'MISSING_DATE',
      evalResult.safeUrl || 'WITHHELD_OR_UNAVAILABLE',
    ]
      .map(neutralizeCsvCell)
      .join(',');
  });
  return [headers.map(neutralizeCsvCell).join(','), ...rows].join('\n');
}

/**
 * Builds a privacy-minimized, redacted source/advisory discrepancy report draft
 * in session memory. Never transmits data externally.
 */
export function buildDiscrepancyReport(rawDraft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const validation = validateDiscrepancyDraft(rawDraft);
  if (!validation.valid) {
    return {
      ok: false,
      errors: validation.errors,
      redactedWarnings: [],
      unsupportedAdviceWarnings: [],
      reportText: '',
      payload: null,
    };
  }

  const combinedRaw = `${rawDraft.jurisdictionNote}\n${rawDraft.details}`;
  const redactedWarnings = detectSensitivePatterns(combinedRaw);
  const adviceCheck = checkUnsupportedHealthOrTreatmentAdvice(rawDraft.details);
  const safeJurisdiction = cleanLine(rawDraft.jurisdictionNote, 160);
  const safeDetails = redactWaterAdvisoryText(rawDraft.details, { max: 1200, multiline: true });
  const rawUrl = String(rawDraft.officialReferenceUrl || '').trim();
  const safeRefUrl = rawUrl ? safeShareableOfficialUrl(rawUrl, ALLOWED_OFFICIAL_HOSTS) : '';
  const refUrlStatus = !rawUrl
    ? 'not_provided'
    : safeRefUrl
      ? 'verified_allowlist_host'
      : 'withheld_non_allowlisted_host';

  const payload = {
    schema: 'chs_water_advisory_discrepancy_v1',
    generatedOn: isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE,
    targetId: cleanLine(rawDraft.targetId, 120),
    reason: rawDraft.reason,
    jurisdictionNote: safeJurisdiction,
    details: safeDetails,
    officialReferenceUrl: safeRefUrl || null,
    referenceUrlStatus: refUrlStatus,
    redactedCategories: redactedWarnings,
    personalDataExcludedConfirmed: true,
    submittedExternally: false,
  };

  const lines = [
    'Civic Help Setu — Water Advisory / Source Discrepancy Draft (NOT submitted automatically)',
    `Date prepared: ${payload.generatedOn}`,
    `Record / Section ID: ${payload.targetId}`,
    `Issue category: ${payload.reason}`,
    `General jurisdiction / area: ${payload.jurisdictionNote}`,
    `Official reference URL: ${payload.officialReferenceUrl || (refUrlStatus === 'withheld_non_allowlisted_host' ? '[Withheld — host not on official allowlist]' : 'None provided')}`,
    '',
    'Redacted description:',
    payload.details,
  ];
  if (redactedWarnings.length > 0) {
    lines.push('', `Auto-redacted sensitive patterns: ${redactedWarnings.join(', ')}`);
  }
  if (adviceCheck.flagged) {
    lines.push(
      '',
      `Note: Description mentions health/treatment phrasing (${adviceCheck.findings.join(', ')}). Reviewers should verify against issuing-authority sources.`,
    );
  }
  lines.push(
    '',
    'Privacy notice: Double-check that zero names, phone numbers, Aadhaar/PAN, private addresses, or complaint IDs appear before sharing.',
  );

  return {
    ok: true,
    errors: [],
    redactedWarnings,
    unsupportedAdviceWarnings: adviceCheck.findings,
    reportText: lines.join('\n'),
    payload,
  };
}
