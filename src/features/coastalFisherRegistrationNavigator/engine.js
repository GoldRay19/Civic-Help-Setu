/**
 * @file engine.js
 * @description Pure, deterministic logic for UTC source-freshness evaluation,
 * catalog health summaries, jurisdiction-aware routing, checklist filtering,
 * redacted printable summary generation, and CWE-1236-safe CSV export for the
 * Coastal Fisher Registration and Welfare Scheme Navigator (#7321).
 */

import {
  DEFAULT_REFERENCE_DATE,
  DOCUMENT_CHECKLIST,
  FISHING_BAN_WINDOWS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  TRACK_CATALOG,
  VESSEL_CLASS_PROFILES,
} from './catalog.js';
import { escapeCsvCell, redactSensitiveText } from './privacy.js';
import { isStrictIsoDate } from './schema.js';

const MS_PER_DAY = 86400000;

function parseUtcMidnight(isoDate) {
  if (!isStrictIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates source freshness strictly in UTC so results are identical across timezones.
 * Tiers:
 * - fresh: 0–90 days old
 * - aging: 91–180 days old
 * - stale: > 180 days old
 * - unknown: missing/invalid date or future-dated relative to referenceDate
 */
export function evaluateFreshness(lastVerifiedDate, referenceDate = DEFAULT_REFERENCE_DATE) {
  const verifiedMs = parseUtcMidnight(lastVerifiedDate);
  const refMs = parseUtcMidnight(referenceDate);

  if (verifiedMs === null || refMs === null) {
    return { tier: 'unknown', ageDays: null, label: 'Verification date unavailable' };
  }

  const ageDays = Math.floor((refMs - verifiedMs) / MS_PER_DAY);
  if (ageDays < 0) {
    return { tier: 'unknown', ageDays, label: 'Date newer than reference clock' };
  }
  if (ageDays <= 90) {
    return { tier: 'fresh', ageDays, label: `Fresh (${ageDays}d ago)` };
  }
  if (ageDays <= 180) {
    return { tier: 'aging', ageDays, label: `Aging (${ageDays}d ago — queue review)` };
  }
  return { tier: 'stale', ageDays, label: `Stale (${ageDays}d ago — re-verify)` };
}

/**
 * Aggregates freshness counts across official reference sources.
 */
export function analyzeCatalogHealth(
  sources = OFFICIAL_SOURCES,
  referenceDate = DEFAULT_REFERENCE_DATE
) {
  const summary = {
    total: 0,
    fresh: 0,
    aging: 0,
    stale: 0,
    unknown: 0,
    missingFeeProfiles: 0,
  };

  for (const src of sources) {
    if (src.recordType !== 'official_reference') continue;
    summary.total += 1;
    const { tier } = evaluateFreshness(src.lastVerifiedDate, referenceDate);
    if (tier === 'fresh') summary.fresh += 1;
    else if (tier === 'aging') summary.aging += 1;
    else if (tier === 'stale') summary.stale += 1;
    else summary.unknown += 1;
  }

  for (const profile of STATE_PROFILES) {
    if (profile.stateFeeStatus === 'missing' || profile.stateFeeStatus === 'unavailable') {
      summary.missingFeeProfiles += 1;
    }
  }

  return summary;
}

/**
 * Resolves the complete jurisdiction-aware guide for the user's selected
 * coastal State/UT, workflow track, and vessel/fisher category.
 */
export function resolveNavigatorGuide({
  stateId = 'maharashtra',
  trackId = 'fisher_identity',
  vesselClass = 'traditional_non_motorized',
  district = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const state = STATE_PROFILES.find((item) => item.id === stateId)
    || STATE_PROFILES.find((item) => item.id === 'unlisted');
  const track = TRACK_CATALOG.find((item) => item.id === trackId) || TRACK_CATALOG[0];
  const vessel = VESSEL_CLASS_PROFILES.find((item) => item.id === vesselClass)
    || VESSEL_CLASS_PROFILES[0];
  const banWindow = FISHING_BAN_WINDOWS[state.coastZone] || FISHING_BAN_WINDOWS.unlisted;

  const sourceMap = new Map(OFFICIAL_SOURCES.map((src) => [src.id, src]));
  const combinedSourceIds = [
    ...new Set([
      ...track.officialSourceIds,
      ...state.primarySourceIds,
      banWindow.sourceId,
      'cpgrams-portal',
    ]),
  ];

  const relevantSources = combinedSourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((src) => ({
      ...src,
      freshness: evaluateFreshness(src.lastVerifiedDate, referenceDate),
    }));

  const checklist = DOCUMENT_CHECKLIST.filter(
    (doc) => doc.tracks.includes(track.id) && doc.vesselClasses.includes(vessel.id)
  ).map((doc) => ({
    ...doc,
    source: sourceMap.get(doc.sourceId) || null,
  }));

  const { text: cleanDistrict } = redactSensitiveText(district || '', {
    max: 80,
    multiline: false,
  });

  const warnings = [];
  if (state.id === 'unlisted') {
    warnings.push(
      'Selected jurisdiction is unlisted — displaying central baseline guidance only. Verify State/UT rules directly.'
    );
  }
  if (state.id === 'puducherry') {
    warnings.push(
      'Puducherry enclave note: Mahe is on the West Coast (1 Jun–31 Jul EEZ ban), whereas Puducherry, Karaikal, and Yanam are on the East Coast (15 Apr–14 Jun EEZ ban).'
    );
  }
  if (state.stateFeeStatus === 'missing' || state.stateFeeStatus === 'unavailable') {
    warnings.push(
      'State fee amounts and annual circular deadlines are intentionally NOT hardcoded. Confirm directly on the linked official portal.'
    );
  }
  if (relevantSources.some((src) => src.freshness.tier === 'stale' || src.freshness.tier === 'unknown')) {
    warnings.push(
      'One or more linked references are stale or have an unknown verification date. Re-check directly on the official portal before acting.'
    );
  }

  return {
    state,
    track,
    vessel,
    banWindow,
    districtLabel: cleanDistrict,
    authorityLadder: [
      {
        tier: 'central',
        label: 'Central / National Level',
        body: 'Department of Fisheries (MoFAHD), NFDP, ReALCRaft, NFDB & CPGRAMS',
        role: 'National portals, uniform 61-day EEZ ban orders, PMMSY/PM-MKSSY framework, and central grievance escalation.',
      },
      {
        tier: 'state',
        label: `${state.type} Level`,
        body: state.stateAuthority,
        role: state.stateDifferenceNote,
      },
      {
        tier: 'district',
        label: 'District / Regional Level',
        body: cleanDistrict
          ? `${state.districtOfficeLabel} — ${cleanDistrict}`
          : state.districtOfficeLabel,
        role: 'Application verification, vessel inspection, deficiency memos, and first formal escalation point.',
      },
      {
        tier: 'local',
        label: 'Local / Landing Centre Level',
        body: state.localPointLabel,
        role: 'Local attestation, cooperative support, and collecting dated written acknowledgement receipts.',
      },
    ],
    checklist,
    relevantSources,
    warnings,
    dataTransparency: {
      liveStatusConnected: false,
      stateFeeStatus: state.stateFeeStatus,
      referenceDate,
    },
  };
}

/**
 * Filters official sources by text query, authority tier, and freshness tier.
 */
export function filterSources(
  sources = OFFICIAL_SOURCES,
  { query = '', tier = 'all', freshness = 'all', referenceDate = DEFAULT_REFERENCE_DATE } = {}
) {
  const q = String(query || '').trim().toLowerCase();

  return sources
    .filter((src) => src.recordType === 'official_reference')
    .map((src) => ({
      ...src,
      freshness: evaluateFreshness(src.lastVerifiedDate, referenceDate),
    }))
    .filter((src) => {
      if (tier !== 'all' && src.tier !== tier) return false;
      if (freshness !== 'all' && src.freshness.tier !== freshness) return false;
      if (!q) return true;
      return (
        src.title.toLowerCase().includes(q) ||
        src.authority.toLowerCase().includes(q) ||
        src.geography.toLowerCase().includes(q) ||
        src.notes.toLowerCase().includes(q)
      );
    });
}

/**
 * Builds a plain-text, privacy-redacted printable summary for clipboard or preview.
 */
export function buildPrintableSummaryText(guide, checkedDocIds = []) {
  const checkedSet = new Set(checkedDocIds);
  const lines = [
    'COASTAL FISHER REGISTRATION & WELFARE SCHEME NAVIGATOR',
    'Information & Navigation Aid Only — Not a Government Service / No Live Status',
    `Jurisdiction: ${guide.state.name}${guide.districtLabel ? ` (${guide.districtLabel})` : ''}`,
    `Track: ${guide.track.label}`,
    `Category: ${guide.vessel.label}`,
    `Reference Date (UTC): ${guide.dataTransparency.referenceDate}`,
    '',
    'SEASONAL FISHING BAN REFERENCE:',
    `- ${guide.banWindow.label}: ${guide.banWindow.dates}`,
    `- Vessel note: ${guide.vessel.banNote}`,
    `- Caveat: ${guide.banWindow.territorialCaveat}`,
    '',
    'AUTHORITY LADDER:',
    ...guide.authorityLadder.map((step) => `- ${step.label}: ${step.body}`),
    '',
    'DOCUMENT CHECKLIST:',
    ...guide.checklist.map(
      (doc) => `- [${checkedSet.has(doc.id) ? 'x' : ' '}] ${doc.title} (${doc.required ? 'Core' : 'Situational'})`
    ),
    '',
    'FOLLOW-UP STEPS:',
    ...guide.track.followUpSteps.map((step, i) => `${i + 1}. ${step}`),
    '',
    'OFFICIAL PORTAL LINKS:',
    ...guide.relevantSources.map(
      (src) => `- ${src.title} (Verified: ${src.lastVerifiedDate || 'Unknown'}): ${src.sourceUrl}`
    ),
  ];
  return lines.join('\n');
}

/**
 * Exports the tailored checklist as a CWE-1236 formula-safe CSV string.
 */
export function buildChecklistCsv(guide, checkedDocIds = []) {
  const checkedSet = new Set(checkedDocIds);
  const header = [
    'Jurisdiction',
    'Track',
    'Category',
    'Document',
    'Priority',
    'Prepared',
    'Notes',
    'Official Source',
    'Last Verified',
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = guide.checklist.map((doc) =>
    [
      guide.state.name,
      guide.track.label,
      guide.vessel.label,
      doc.title,
      doc.required ? 'Core' : 'Situational',
      checkedSet.has(doc.id) ? 'Yes' : 'No',
      doc.note,
      doc.source?.sourceUrl || '',
      doc.source?.lastVerifiedDate || 'Unknown',
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header, ...rows].join('\n');
}
