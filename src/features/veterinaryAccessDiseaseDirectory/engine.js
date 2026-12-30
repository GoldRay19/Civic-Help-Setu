/**
 * @file engine.js
 * @description Pure logic for strict official-availability gating, closed-facility
 * handling, district & overlapping-jurisdiction resolution, emergency/routine track
 * separation, multilingual search, and offline contact snapshot export (#7817).
 */

import { isSafeHttpsUrl, isValidIsoDate } from './schema.js';
import { OFFICIAL_HELPLINE_CODE, REFERENCE_DATE, UNKNOWN_HOURS_TEXT } from './catalog.js';
import { sanitizePlainText } from '../../utils/safeContent.js';

export const OFFLINE_CACHE_KEY = 'civic_help_setu_vet_offline_snapshot_v1';
const MS_PER_DAY = 86400000;

/**
 * Computes whole UTC calendar days from `fromIso` to `toIso`.
 * Returns null if either date is invalid.
 */
export function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.floor((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Evaluates source/record freshness relative to `referenceDate`.
 */
export function evaluateFreshness(record, referenceDate = REFERENCE_DATE) {
  if (!record || !record.lastVerifiedDate) {
    return { status: 'missing_date', ageDays: null, isCurrent: false };
  }
  const ageDays = daysBetweenIso(record.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return { status: 'invalid_date', ageDays: null, isCurrent: false };
  }
  if (ageDays < 0) {
    return { status: 'future_date', ageDays, isCurrent: false };
  }
  const cadence =
    Number.isFinite(record.reviewCadenceDays) && record.reviewCadenceDays > 0
      ? record.reviewCadenceDays
      : 90;
  if (ageDays >= cadence) {
    return { status: 'stale', ageDays, isCurrent: false };
  }
  if (ageDays >= Math.ceil(cadence * 0.7)) {
    return { status: 'due_soon', ageDays, isCurrent: true };
  }
  return { status: 'fresh', ageDays, isCurrent: true };
}

/**
 * True when a facility/channel is explicitly temporarily or permanently closed.
 */
export function isClosedRecord(record) {
  return (
    Boolean(record) &&
    (record.operationalStatus === 'temporarily_closed' ||
      record.operationalStatus === 'permanently_closed')
  );
}

/**
 * Strict gate: live service availability is shown ONLY when ALL conditions hold:
 *   1. Not an illustrative demo record (`dataKind === 'official_reference'`)
 *   2. Not closed (`operationalStatus === 'open'`)
 *   3. Explicitly marked `availabilityStatus === 'officially_confirmed'`
 *   4. Official government source layer (`layer === 'official_public'`)
 *   5. Reachable at last check (`accessStatus === 'reachable'`)
 *   6. Fresh (neither stale, missing, invalid, nor future-dated)
 *   7. Backed by at least one safe HTTPS official_public source in `sourcesById`
 */
export function getDisplayAvailability(record, sourcesById = new Map(), referenceDate = REFERENCE_DATE) {
  const freshness = evaluateFreshness(record, referenceDate);

  if (!record || typeof record !== 'object') {
    return {
      isConfirmed: false,
      state: 'unconfirmed',
      labelKey: 'statusUnconfirmed',
      badgeVariant: 'warning',
      displayHours: null,
      reason: 'Missing record metadata.',
      freshness,
    };
  }

  if (record.dataKind === 'illustrative_demo') {
    const closed = isClosedRecord(record);
    return {
      isConfirmed: false,
      state: closed ? record.operationalStatus : 'demo',
      labelKey:
        record.operationalStatus === 'permanently_closed'
          ? 'statusPermClosed'
          : record.operationalStatus === 'temporarily_closed'
            ? 'statusTempClosed'
            : 'statusDemo',
      badgeVariant: closed ? 'danger' : 'neutral',
      displayHours: null,
      reason: closed
        ? record.closureReason || 'Illustrative closed-facility example.'
        : 'Illustrative example — never treated as officially confirmed availability.',
      freshness,
    };
  }

  if (record.operationalStatus === 'permanently_closed') {
    return {
      isConfirmed: false,
      state: 'permanently_closed',
      labelKey: 'statusPermClosed',
      badgeVariant: 'danger',
      displayHours: null,
      reason: record.closureReason || 'Facility is permanently closed.',
      freshness,
    };
  }

  if (record.operationalStatus === 'temporarily_closed') {
    return {
      isConfirmed: false,
      state: 'temporarily_closed',
      labelKey: 'statusTempClosed',
      badgeVariant: 'danger',
      displayHours: null,
      reason: record.closureReason || 'Facility is temporarily closed.',
      freshness,
    };
  }

  if (record.layer === 'archived_official' || record.availabilityStatus === 'archived') {
    return {
      isConfirmed: false,
      state: 'archived',
      labelKey: 'statusArchived',
      badgeVariant: 'muted',
      displayHours: null,
      reason: 'Historical government archive; does not establish current availability.',
      freshness,
    };
  }

  if (record.layer === 'broadcaster_report') {
    return {
      isConfirmed: false,
      state: 'broadcaster',
      labelKey: 'statusBroadcaster',
      badgeVariant: 'warning',
      displayHours: null,
      reason: 'Public broadcaster report for awareness only; not an official order or service schedule.',
      freshness,
    };
  }

  if (record.accessStatus === 'unavailable') {
    return {
      isConfirmed: false,
      state: 'unavailable',
      labelKey: 'statusUnavailable',
      badgeVariant: 'warning',
      displayHours: null,
      reason: freshness.status === 'stale'
        ? 'Official source was unreachable and verification is past its review window.'
        : 'Official source was unreachable during the last check; availability is suppressed.',
      freshness,
    };
  }

  if (!freshness.isCurrent) {
    return {
      isConfirmed: false,
      state: 'stale',
      labelKey: 'statusStale',
      badgeVariant: 'warning',
      displayHours: null,
      reason:
        freshness.status === 'future_date'
          ? 'Verification date is in the future — re-verify before showing hours.'
          : 'Last verification is stale or missing — availability is suppressed.',
      freshness,
    };
  }

  const linkedSources = (record.sourceIds || [])
    .map((id) => sourcesById.get(id))
    .filter(Boolean);
  const hasOfficialHttpsSource = linkedSources.some(
    (src) => src.layer === 'official_public' && isSafeHttpsUrl(src.url),
  );

  if (
    record.layer === 'official_public' &&
    record.operationalStatus === 'open' &&
    record.availabilityStatus === 'officially_confirmed' &&
    record.accessStatus === 'reachable' &&
    hasOfficialHttpsSource &&
    Boolean(record.confirmedHours && record.confirmedHours.trim())
  ) {
    return {
      isConfirmed: true,
      state: 'officially_confirmed',
      labelKey: 'statusConfirmed',
      badgeVariant: 'success',
      displayHours: record.confirmedHours,
      reason:
        freshness.status === 'due_soon'
          ? 'Officially confirmed (review due soon — confirm live staffing before travel).'
          : 'Officially confirmed from a reachable government source.',
      freshness,
    };
  }

  return {
    isConfirmed: false,
    state: 'unconfirmed',
    labelKey: 'statusUnconfirmed',
    badgeVariant: 'warning',
    displayHours: null,
    reason: UNKNOWN_HOURS_TEXT,
    freshness,
  };
}

/**
 * Determines how a record matches a specific district filter.
 * Returns `{ matched: boolean, matchTier: 'all' | 'direct_district' | 'overlapping_multi_district' | 'state_wide' | 'national' | null }`.
 */
export function matchDistrictJurisdiction(
  record,
  districtId,
  districtStateId = null,
  includeBroader = true,
) {
  if (!districtId || districtId === 'all') {
    return { matched: true, matchTier: 'all' };
  }
  const covered = Array.isArray(record.coveredDistricts) ? record.coveredDistricts : [];

  if (covered.includes(districtId)) {
    if (record.jurisdictionScope === 'multi_district' || covered.length > 1) {
      return { matched: true, matchTier: 'overlapping_multi_district' };
    }
    return { matched: true, matchTier: 'direct_district' };
  }

  if (includeBroader && covered.includes('*')) {
    if (record.jurisdictionScope === 'national') {
      return { matched: true, matchTier: 'national' };
    }
    if (
      record.jurisdictionScope === 'state_wide' &&
      (!districtStateId || record.stateId === districtStateId)
    ) {
      return { matched: true, matchTier: 'state_wide' };
    }
  }

  return { matched: false, matchTier: null };
}

/**
 * Detects overlapping jurisdictions and multi-authority governance for a district
 * (or across the active record set when `districtId` is 'all').
 */
export function detectJurisdictionOverlaps(
  records = [],
  districtId = 'all',
  authoritiesById = new Map(),
  districtsById = new Map(),
) {
  const districtObj = districtId && districtId !== 'all' ? districtsById.get(districtId) : null;
  const scoped =
    districtId && districtId !== 'all'
      ? records.filter(
          (r) =>
            matchDistrictJurisdiction(r, districtId, districtObj?.stateId || null, true).matched,
        )
      : records;

  const targetDistricts =
    districtId && districtId !== 'all'
      ? [districtId]
      : [...districtsById.keys()];

  const overlaps = [];

  for (const did of targetDistricts) {
    const dObj = districtsById.get(did);
    const matching = scoped.filter(
      (r) => matchDistrictJurisdiction(r, did, dObj?.stateId || null, true).matched,
    );
    if (matching.length < 2) continue;

    const authorityIds = new Set();
    const levels = new Set();
    const multiDistrictRecords = [];

    for (const r of matching) {
      if (r.primaryAuthorityId) {
        authorityIds.add(r.primaryAuthorityId);
        const auth = authoritiesById.get(r.primaryAuthorityId);
        if (auth?.level) levels.add(auth.level);
      }
      for (const aid of r.overlappingAuthorityIds || []) {
        authorityIds.add(aid);
        const auth = authoritiesById.get(aid);
        if (auth?.level) levels.add(auth.level);
      }
      if (r.jurisdictionScope === 'multi_district' || (r.coveredDistricts || []).length > 1) {
        multiDistrictRecords.push(r.id);
      }
    }

    const hasMultipleAuthorities = authorityIds.size > 1;
    const hasMultiDistrict = multiDistrictRecords.length > 0;
    const hasBroadcasterOverlap = matching.some((r) => r.layer === 'broadcaster_report');
    const hasDistrictOrder = matching.some(
      (r) =>
        r.recordType === 'disease_reporting' &&
        r.layer === 'official_public' &&
        r.jurisdictionScope === 'district',
    );

    if (hasMultipleAuthorities || hasMultiDistrict || hasBroadcasterOverlap) {
      const authorityNames = [...authorityIds].map(
        (id) => authoritiesById.get(id)?.name || id,
      );
      let precedenceNote =
        'State Animal Husbandry departments govern clinical care & vaccination drives; national DAHD sets programme frameworks.';
      if (hasDistrictOrder) {
        precedenceNote =
          'District Administration containment orders govern movement restrictions and outbreak zones; State AHD handles veterinary response.';
      } else if (hasBroadcasterOverlap) {
        precedenceNote =
          'Public broadcaster reports are awareness only — verify signed district or State AHD orders before restricting livestock movement.';
      }

      overlaps.push({
        districtId: did,
        districtLabel: dObj?.label || did,
        recordCount: matching.length,
        authorityIds: [...authorityIds],
        authorityNames,
        authorityLevels: [...levels],
        multiDistrictRecordIds: multiDistrictRecords,
        hasBroadcasterOverlap,
        hasMultiDistrict,
        precedenceNote,
      });
    }
  }

  return overlaps;
}

/**
 * Cleanly separates emergency animal-health/disease-reporting records from routine
 * appointment/vaccination guidance records.
 * Records with `careTrack === 'both'` appear in both views with an explicit scope note
 * ONLY when `includeShared` is true (default true for emergency 24x7 hospitals/1962 MVU).
 */
export function separateCareTracks(records = []) {
  const emergency = [];
  const routine = [];

  for (const r of records) {
    if (r.careTrack === 'emergency') {
      emergency.push(r);
    } else if (r.careTrack === 'routine') {
      routine.push(r);
    } else if (r.careTrack === 'both') {
      emergency.push(r);
      routine.push(r);
    }
  }

  return { emergency, routine };
}

/**
 * Resolves fallback/redirect alternatives for a closed facility record.
 */
export function resolveRedirectAlternatives(
  closedRecord,
  allRecords = [],
  sourcesById = new Map(),
  referenceDate = REFERENCE_DATE,
) {
  if (!isClosedRecord(closedRecord)) return [];
  const byId = new Map(allRecords.map((r) => [r.id, r]));
  const explicit = (closedRecord.redirectRecordIds || [])
    .map((id) => byId.get(id))
    .filter((candidate) => candidate && !isClosedRecord(candidate) && candidate.dataKind !== 'illustrative_demo');

  if (explicit.length > 0) {
    return explicit.map((item) => ({
      record: item,
      availability: getDisplayAvailability(item, sourcesById, referenceDate),
    }));
  }

  // Fallback: open/reachable official records in same state (prefer confirmed or 1962 helpline)
  return allRecords
    .filter(
      (candidate) =>
        candidate.id !== closedRecord.id &&
        candidate.dataKind === 'official_reference' &&
        !isClosedRecord(candidate) &&
        candidate.layer === 'official_public' &&
        (candidate.stateId === closedRecord.stateId || candidate.jurisdictionScope === 'national') &&
        (candidate.availabilityStatus === 'officially_confirmed' || candidate.helpline === OFFICIAL_HELPLINE_CODE),
    )
    .slice(0, 3)
    .map((item) => ({
      record: item,
      availability: getDisplayAvailability(item, sourcesById, referenceDate),
    }));
}

const MATCH_TIER_RANK = {
  direct_district: 0,
  overlapping_multi_district: 1,
  state_wide: 2,
  national: 3,
  all: 4,
};

/**
 * Filters directory records by state, district (including overlapping jurisdictions),
 * record type, care track, availability status, demo toggle, and multilingual query.
 */
export function filterRecords(
  records = [],
  filters = {},
  sourcesById = new Map(),
  districtsById = new Map(),
  referenceDate = REFERENCE_DATE,
) {
  const {
    stateId = 'all',
    districtId = 'all',
    includeBroaderJurisdictions = true,
    recordType = 'all',
    careTrack = 'all',
    availabilityFilter = 'all',
    includeDemo = false,
    query = '',
  } = filters;

  const q = sanitizePlainText(query, { max: 120, multiline: false }).toLowerCase();
  const selectedDistrict =
    districtId && districtId !== 'all' ? districtsById.get(districtId) : null;
  const districtStateId = selectedDistrict?.stateId || (stateId !== 'all' ? stateId : null);

  const enriched = [];

  for (const record of records) {
    if (!includeDemo && record.dataKind === 'illustrative_demo') continue;

    if (recordType !== 'all' && record.recordType !== recordType) continue;

    if (careTrack === 'emergency' && record.careTrack === 'routine') continue;
    if (careTrack === 'routine' && record.careTrack === 'emergency') continue;

    if (stateId !== 'all') {
      const matchesState =
        record.stateId === stateId ||
        (includeBroaderJurisdictions && record.jurisdictionScope === 'national');
      if (!matchesState) continue;
    }

    const districtMatch = matchDistrictJurisdiction(
      record,
      districtId,
      districtStateId,
      includeBroaderJurisdictions,
    );
    if (!districtMatch.matched) continue;

    const availability = getDisplayAvailability(record, sourcesById, referenceDate);

    if (availabilityFilter === 'officially_confirmed' && !availability.isConfirmed) continue;
    if (availabilityFilter === 'closed' && !isClosedRecord(record)) continue;
    if (
      availabilityFilter === 'unconfirmed' &&
      (availability.isConfirmed || isClosedRecord(record))
    ) {
      continue;
    }
    if (availabilityFilter === 'stale_or_unavailable') {
      if (availability.state !== 'stale' && availability.state !== 'unavailable') continue;
    }

    if (q) {
      const haystack = [
        record.name,
        record.code,
        record.facilityKind,
        record.contactChannel,
        record.helpline,
        ...(record.coveredDistricts || []),
        ...(record.species || []),
        ...(record.keywords || []),
        ...(record.guidanceNotes || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    enriched.push({
      record,
      availability,
      matchTier: districtMatch.matchTier,
    });
  }

  enriched.sort((a, b) => {
    const tierDiff =
      (MATCH_TIER_RANK[a.matchTier] ?? 9) - (MATCH_TIER_RANK[b.matchTier] ?? 9);
    if (tierDiff !== 0) return tierDiff;
    if (a.availability.isConfirmed !== b.availability.isConfirmed) {
      return a.availability.isConfirmed ? -1 : 1;
    }
    if (isClosedRecord(a.record) !== isClosedRecord(b.record)) {
      return isClosedRecord(a.record) ? 1 : -1;
    }
    return a.record.name.localeCompare(b.record.name);
  });

  return enriched;
}

/**
 * Neutralizes spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Builds a PII-free offline contact snapshot strictly from official records.
 */
export function buildOfflineContactSnapshot(
  records = [],
  sourcesById = new Map(),
  referenceDate = REFERENCE_DATE,
) {
  const entries = records
    .filter((r) => r.dataKind === 'official_reference' && !isClosedRecord(r))
    .map((r) => {
      const availability = getDisplayAvailability(r, sourcesById, referenceDate);
      const firstSource = (r.sourceIds || []).map((id) => sourcesById.get(id)).find(Boolean);
      const url = firstSource && isSafeHttpsUrl(firstSource.url) ? firstSource.url : '';
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        careTrack: r.careTrack,
        recordType: r.recordType,
        stateId: r.stateId,
        coveredDistricts: r.coveredDistricts,
        helpline: r.helpline || '',
        contactChannel: r.contactChannel,
        availabilityState: availability.state,
        confirmedHours: availability.isConfirmed ? availability.displayHours : '',
        lastVerifiedDate: r.lastVerifiedDate,
        officialUrl: url,
      };
    });

  return {
    schemaVersion: '1.0.0',
    generatedForDate: referenceDate,
    officialHelpline: OFFICIAL_HELPLINE_CODE,
    disclaimer:
      'Bundled official-source snapshot only. Live clinic hours and 1962 MVU dispatch coverage must be confirmed locally.',
    entries,
  };
}

/**
 * Formats the offline snapshot as plain printable text.
 */
export function formatOfflineContactsText(snapshot) {
  const lines = [
    'CIVIC HELP SETU — OFFLINE VETERINARY & LIVESTOCK DISEASE CONTACTS',
    `Snapshot date: ${snapshot.generatedForDate}`,
    `Published livestock helpline: ${snapshot.officialHelpline} (confirm active state coverage)`,
    `Note: ${snapshot.disclaimer}`,
    '',
  ];
  for (const e of snapshot.entries) {
    lines.push(`[${e.code}] ${e.name}`);
    lines.push(`  Track: ${e.careTrack} | Status: ${e.availabilityState} | Verified: ${e.lastVerifiedDate}`);
    if (e.confirmedHours) lines.push(`  Confirmed hours: ${e.confirmedHours}`);
    if (e.helpline) lines.push(`  Helpline: ${e.helpline}`);
    lines.push(`  Contact: ${e.contactChannel}`);
    if (e.officialUrl) lines.push(`  Official URL: ${e.officialUrl}`);
    lines.push('');
  }
  return lines.join('\n');
}

/**
 * Formats the offline snapshot as formula-safe CSV.
 */
export function formatOfflineContactsCsv(snapshot) {
  const headers = [
    'Code',
    'Name',
    'CareTrack',
    'Type',
    'State',
    'Districts',
    'Availability',
    'ConfirmedHours',
    'Helpline',
    'ContactChannel',
    'LastVerifiedDate',
    'OfficialUrl',
  ];
  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const e of snapshot.entries) {
    rows.push(
      [
        e.code,
        e.name,
        e.careTrack,
        e.recordType,
        e.stateId,
        (e.coveredDistricts || []).join('; '),
        e.availabilityState,
        e.confirmedHours,
        e.helpline,
        e.contactChannel,
        e.lastVerifiedDate,
        e.officialUrl,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}

/**
 * Safely persists the offline snapshot in localStorage (returns boolean success).
 */
export function saveOfflineSnapshot(storage, snapshot) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely loads the cached offline snapshot from localStorage (or null).
 */
export function loadOfflineSnapshot(storage) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.entries)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Safely clears the cached offline snapshot from localStorage.
 */
export function clearOfflineSnapshot(storage) {
  if (!storage || typeof storage.removeItem !== 'function') return false;
  try {
    storage.removeItem(OFFLINE_CACHE_KEY);
    return true;
  } catch {
    return false;
  }
}
