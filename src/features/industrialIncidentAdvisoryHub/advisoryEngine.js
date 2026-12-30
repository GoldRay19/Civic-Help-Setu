/**
 * @file advisoryEngine.js
 * @description Pure deterministic logic for freshness checks, withdrawn/conflicting/stale
 * advisory evaluation, district contact honesty states, correction draft validation,
 * public CSV export (CWE-1236 safe), and low-bandwidth plain-text summary generation.
 */

import {
  ILLUSTRATIVE_ADVISORIES,
  OFFICIAL_PUBLIC_INSTRUCTIONS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  detectProhibitedHandlingTerms,
  escapeCsvCell,
  redactSensitiveText,
  toPublicSourceRecord,
  validateOfficialUrl,
} from './privacy.js';
import {
  daysBetweenIsoDates,
  FRESHNESS_THRESHOLDS_DAYS,
  getTodayIsoDate,
  isValidIsoDate,
} from './schema.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

const SOURCE_MAP = new Map(OFFICIAL_SOURCES.map((source) => [source.id, source]));

export function getSourceById(id, sources = OFFICIAL_SOURCES) {
  if (sources === OFFICIAL_SOURCES) return SOURCE_MAP.get(id) || null;
  return sources.find((s) => s.id === id) || null;
}

export function getStateProfile(stateCode) {
  return (
    STATE_PROFILES.find((profile) => profile.code === stateCode) ||
    STATE_PROFILES.find((profile) => profile.code === 'OTHER')
  );
}

export function evaluateFreshness(record, referenceDate = getTodayIsoDate()) {
  const verifiedDate = record && record.lastVerifiedDate;
  if (!verifiedDate || !isValidIsoDate(verifiedDate) || !isValidIsoDate(referenceDate)) {
    return { state: 'unknown', ageDays: null, thresholdDays: null };
  }
  const ageDays = daysBetweenIsoDates(verifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return { state: 'unknown', ageDays, thresholdDays: null };
  }
  const category = (record && record.category) || 'pollution_board';
  const threshold = FRESHNESS_THRESHOLDS_DAYS[category] || FRESHNESS_THRESHOLDS_DAYS.pollution_board;
  if (ageDays > threshold.stale) {
    return { state: 'stale', ageDays, thresholdDays: threshold.stale };
  }
  if (ageDays > threshold.aging) {
    return { state: 'aging', ageDays, thresholdDays: threshold.aging };
  }
  return { state: 'fresh', ageDays, thresholdDays: threshold.stale };
}

export function evaluateSourceRecord(source, referenceDate = getTodayIsoDate()) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'unavailable',
      freshness: { state: 'unknown', ageDays: null, thresholdDays: null },
      urlValid: false,
      safeUrl: '',
      warnings: ['Source record is missing.'],
    };
  }
  const freshness = evaluateFreshness(source, referenceDate);
  const urlCheck = validateOfficialUrl(source.url);
  const warnings = [];

  let effectiveStatus = source.verificationStatus || 'unavailable';
  if (!source.url) {
    effectiveStatus = 'unavailable';
    warnings.push('Official HTTPS URL is unavailable in this catalog.');
  } else if (!urlCheck.valid) {
    effectiveStatus = 'unavailable';
    warnings.push(`Link withheld: ${urlCheck.reason}`);
  } else if (source.verificationStatus === 'outdated' || freshness.state === 'stale') {
    if (effectiveStatus !== 'conflicting' && effectiveStatus !== 'out_of_scope') {
      effectiveStatus = 'outdated';
    }
    warnings.push(
      freshness.ageDays !== null
        ? `Verification date is ${freshness.ageDays} days old (stale threshold: ${freshness.thresholdDays} days).`
        : 'Source verification date is outdated.'
    );
  } else if (freshness.state === 'aging') {
    warnings.push(`Verification date is ${freshness.ageDays} days old; re-check before relying on details.`);
  }

  if (source.conflictOrGapNote) {
    warnings.push(source.conflictOrGapNote);
  }

  return {
    ...source,
    effectiveStatus,
    freshness,
    urlValid: urlCheck.valid,
    safeUrl: urlCheck.valid ? urlCheck.normalizedUrl : '',
    warnings,
  };
}

export function evaluateAdvisoryState(advisory, referenceDate = getTodayIsoDate(), sources = OFFICIAL_SOURCES) {
  const source = getSourceById(advisory.sourceId, sources);
  const evaluatedSource = evaluateSourceRecord(source, referenceDate);
  const freshness = evaluateFreshness(
    { category: 'affected_area_notice', lastVerifiedDate: advisory.lastVerifiedDate },
    referenceDate
  );

  const hasConflict =
    advisory.status === 'conflicting' ||
    (Array.isArray(advisory.conflictingUpdates) && advisory.conflictingUpdates.length >= 2);
  const isWithdrawn = advisory.status === 'withdrawn' || advisory.status === 'superseded';
  const isUnavailable =
    advisory.status === 'unavailable' || !evaluatedSource.urlValid || evaluatedSource.effectiveStatus === 'unavailable';
  const isStale = !isWithdrawn && !isUnavailable && freshness.state === 'stale';

  let displayStatus = advisory.status;
  if (isWithdrawn) displayStatus = advisory.status;
  else if (hasConflict) displayStatus = 'conflicting';
  else if (isUnavailable) displayStatus = 'unavailable';
  else if (isStale) displayStatus = 'stale';

  const flags = {
    isWithdrawn,
    hasConflict,
    isUnavailable,
    isStale,
    districtContactUnavailable: advisory.districtContactStatus !== 'verified',
  };

  const warnings = [];
  if (isWithdrawn) {
    warnings.push('Withdrawn or superseded notice — do not act on older forwards.');
  }
  if (hasConflict) {
    warnings.push('Conflicting official updates detected — do not assume the softer notice overrides an emergency directive.');
  }
  if (isUnavailable) {
    warnings.push('Matching official portal URL or source record is unavailable — verify via IGOD, SACHET, or 112.');
  }
  if (isStale) {
    warnings.push(
      `Verification is ${freshness.ageDays} days old (stale threshold: ${freshness.thresholdDays} days). Re-check the issuing authority.`
    );
  }
  if (flags.districtContactUnavailable) {
    warnings.push('Live district control-room contact is unavailable in this catalog; none has been invented.');
  }

  return {
    ...advisory,
    displayStatus,
    freshness,
    source: evaluatedSource,
    flags,
    warnings,
    resolutionGuidance: hasConflict
      ? 'Compare both dated updates side by side, follow the stricter precautionary guidance from the competent emergency authority, and verify directly on SACHET or 112.'
      : isWithdrawn
        ? 'Retained solely so residents can confirm an older forward has been withdrawn.'
        : isUnavailable
          ? 'Use SACHET (sachet.ndma.gov.in), IGOD (igod.gov.in), or call 112 for authoritative guidance.'
          : null,
  };
}

export function resolveDistrictContactState(stateCode, referenceDate = getTodayIsoDate()) {
  const profile = getStateProfile(stateCode);
  const directory = evaluateSourceRecord(getSourceById('igod-districts'), referenceDate);
  const lgd = evaluateSourceRecord(getSourceById('lgd-directory'), referenceDate);
  const status = profile.districtContactStatus === 'verified' ? 'verified' : 'unavailable';

  return {
    stateCode: profile.code,
    stateName: profile.name,
    status,
    directPhone: null,
    directEmail: null,
    operatingHours: null,
    responseTimeline: null,
    explanation: profile.districtNote,
    fallbackSources: [directory, lgd],
    emergencyShortcode: '112',
  };
}

export function filterAdvisories(
  advisories = ILLUSTRATIVE_ADVISORIES,
  filters = {},
  referenceDate = getTodayIsoDate(),
  sources = OFFICIAL_SOURCES
) {
  const {
    stateCode = 'ALL',
    statusFilter = 'ALL',
    includeWithdrawn = true,
    includeDemoRecords = true,
    searchQuery = '',
  } = filters;

  const query = sanitizePlainText(searchQuery || '', { max: 120, multiline: false }).toLowerCase();

  return advisories
    .map((item) => evaluateAdvisoryState(item, referenceDate, sources))
    .filter((item) => {
      if (!includeDemoRecords && item.isIllustrative) return false;
      if (!includeWithdrawn && item.flags.isWithdrawn) return false;
      if (stateCode && stateCode !== 'ALL' && item.stateCode !== stateCode) return false;
      if (statusFilter && statusFilter !== 'ALL' && item.displayStatus !== statusFilter) return false;
      if (query) {
        const haystack = [
          item.title,
          item.jurisdiction,
          item.plainLanguageSummary,
          item.technicalSummary,
          item.displayStatus,
          item.affectedAreaSummary,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

export function resolveHubView({
  filters = {},
  referenceDate = getTodayIsoDate(),
  advisories = ILLUSTRATIVE_ADVISORIES,
  sources = OFFICIAL_SOURCES,
  forceState = null,
} = {}) {
  if (forceState === 'loading') {
    return { viewState: 'loading', items: [], evaluatedSources: [], hasStale: false, hasUnavailable: false };
  }
  if (forceState === 'error') {
    return { viewState: 'error', items: [], evaluatedSources: [], hasStale: false, hasUnavailable: false };
  }

  const evaluatedSources = sources.map((source) => evaluateSourceRecord(source, referenceDate));
  const items =
    forceState === 'empty'
      ? []
      : filterAdvisories(advisories, filters, referenceDate, sources);

  const hasStale =
    forceState === 'stale' ||
    items.some((i) => i.flags.isStale) ||
    evaluatedSources.some((s) => s.effectiveStatus === 'outdated' || s.freshness.state === 'stale');

  const hasUnavailable =
    forceState === 'unavailable-source' ||
    items.some((i) => i.flags.isUnavailable) ||
    evaluatedSources.some((s) => s.effectiveStatus === 'unavailable');

  let viewState = 'normal';
  if (forceState === 'unavailable-source') viewState = 'unavailable-source';
  else if (forceState === 'stale') viewState = 'stale';
  else if (items.length === 0) viewState = 'empty';
  else if (hasUnavailable) viewState = 'unavailable-source';
  else if (hasStale) viewState = 'stale';

  return {
    viewState,
    items,
    evaluatedSources,
    hasStale,
    hasUnavailable,
    referenceDate,
  };
}

export function validateCorrectionDraft(draft = {}, sources = OFFICIAL_SOURCES) {
  const errors = {};
  const sourceId = sanitizePlainText(draft.sourceId || '', { max: 80, multiline: false });
  if (!sourceId || !sources.some((s) => s.id === sourceId)) {
    errors.sourceId = 'Select a valid source record from the catalog.';
  }

  const category = sanitizePlainText(draft.category || '', { max: 80, multiline: false });
  if (!category) {
    errors.category = 'Select an issue category.';
  }

  const observedDate = sanitizePlainText(draft.observedDate || '', { max: 20, multiline: false });
  if (observedDate && !isValidIsoDate(observedDate)) {
    errors.observedDate = 'Use YYYY-MM-DD format or leave blank.';
  }

  const replacementUrlRaw = sanitizePlainText(draft.replacementUrl || '', { max: 500, multiline: false });
  let validatedReplacementUrl = '';
  if (replacementUrlRaw) {
    const check = validateOfficialUrl(replacementUrlRaw);
    if (!check.valid) {
      errors.replacementUrl = `Rejected URL: ${check.reason}`;
    } else {
      validatedReplacementUrl = check.normalizedUrl;
    }
  }

  const rawNotes = typeof draft.notes === 'string' ? draft.notes : '';
  const { redacted, findings } = redactSensitiveText(rawNotes, { max: 800 });
  if (!redacted || redacted.length < 10) {
    errors.notes = 'Provide at least 10 characters describing the factual change without personal data.';
  }

  const prohibited = detectProhibitedHandlingTerms(rawNotes);
  if (prohibited.length > 0) {
    errors.notes =
      'Do not include chemical-handling, neutralisation, or site-entry instructions. Describe only the public source or contact change.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, findings, draftRecord: null };
  }

  return {
    valid: true,
    errors: {},
    findings,
    draftRecord: {
      isPublicView: false,
      userSubmitted: true,
      submittedToServer: false,
      sourceId,
      category,
      observedDate: observedDate || null,
      replacementUrl: validatedReplacementUrl || null,
      notes: redacted,
      redactedCategories: findings,
      generatedAt: getTodayIsoDate(),
    },
  };
}

export function buildPublicSourceCsv(sources = OFFICIAL_SOURCES, referenceDate = getTodayIsoDate()) {
  const header = [
    'id',
    'title',
    'authority',
    'tier',
    'jurisdiction',
    'url',
    'publicationDate',
    'lastVerifiedDate',
    'verificationStatus',
    'freshnessState',
    'conflictOrGapNote',
  ];
  const rows = [header.map(escapeCsvCell).join(',')];

  for (const source of sources) {
    const projected = toPublicSourceRecord(source);
    if (!projected) continue;
    const freshness = evaluateFreshness(source, referenceDate);
    rows.push(
      [
        projected.id,
        projected.title,
        projected.authority,
        projected.tier,
        projected.jurisdiction,
        projected.url,
        projected.publicationDate,
        projected.lastVerifiedDate,
        projected.verificationStatus,
        freshness.state,
        projected.conflictOrGapNote,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}

export function buildAuthoritySummaryText({
  stateCode = 'OTHER',
  referenceDate = getTodayIsoDate(),
  sources = OFFICIAL_SOURCES,
} = {}) {
  const profile = getStateProfile(stateCode);
  const district = resolveDistrictContactState(stateCode, referenceDate);
  const lines = [
    'INDUSTRIAL INCIDENT PUBLIC ADVISORY & AUTHORITY CONTACT SUMMARY',
    `Jurisdiction: ${profile.name}`,
    `Reference date: ${referenceDate}`,
    'Notice: Civic information summary only. Not a live alert feed or emergency dispatch.',
    'Safety boundary: No chemical-handling, neutralisation, or site-entry instructions are included.',
    '',
    'IMMEDIATE EMERGENCY NUMBERS (INDIA)',
    '- ERSS single emergency number: 112',
    '- Fire & Rescue: 101',
    '- Ambulance: 108 (availability varies by state/district)',
    '',
    'DISTRICT EMERGENCY CONTROL ROOM / DDMA',
    `- Status: ${district.status}`,
    `- Note: ${district.explanation}`,
    '- Official district lookup: https://igod.gov.in/',
    '',
    'KEY OFFICIAL PORTALS',
  ];

  const ids = Array.from(
    new Set([
      'ndma-sachet',
      'ndma-main',
      'cpcb-main',
      'igod-districts',
      ...profile.pollutionSourceIds,
      ...profile.sdmaSourceIds,
      ...profile.safetySourceIds,
    ])
  );

  for (const id of ids) {
    const source = evaluateSourceRecord(getSourceById(id, sources), referenceDate);
    if (!source) continue;
    lines.push(
      `- ${source.title} | ${source.jurisdiction} | Verified: ${source.lastVerifiedDate || 'unknown'} | ${source.safeUrl || 'URL unavailable'}`
    );
  }

  lines.push('', 'PUBLIC PROTECTIVE STEPS (NDMA SUMMARY)');
  for (const step of OFFICIAL_PUBLIC_INSTRUCTIONS.dos) {
    lines.push(`- ${step}`);
  }
  lines.push('', 'DO NOT:');
  for (const step of OFFICIAL_PUBLIC_INSTRUCTIONS.donts) {
    lines.push(`- ${step}`);
  }

  return lines.join('\n');
}
