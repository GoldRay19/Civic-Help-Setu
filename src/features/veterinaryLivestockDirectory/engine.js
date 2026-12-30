/**
 * Pure domain logic for Veterinary Hospital Access and Livestock Disease
 * Reporting Directory (#7817).
 *
 * Enforces:
 *  - Strict official confirmation gate for service availability
 *  - Closed / superseded facility suppression and safe fallback routing
 *  - Overlapping jurisdiction detection and emergency vs routine separation
 *  - District/state/species/availability filtering
 *  - Offline institutional contact sheet generation
 */

import {
  DIRECTORY_META,
  DISTRICTS,
  EMERGENCY_REPORTING_CHANNELS,
  OFFLINE_CONTACTS,
  OFFICIAL_SOURCES,
  ROUTINE_GUIDANCE_CHANNELS,
  VACCINATION_PROGRAMS,
  VETERINARY_FACILITIES,
} from './catalog.js';
import { getUiText } from './i18n.js';
import { CLOSED_STATUSES, isValidIsoDate } from './schema.js';
import { safeHttpUrl, safeTelHref, sanitizePlainText } from '../../utils/safeContent.js';

const MS_PER_DAY = 86400000;

function parseUtcMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function safeExternalUrl(url) {
  return safeHttpUrl(url);
}

export function safePhoneHref(phone) {
  return safeTelHref(phone);
}

/**
 * Evaluates record freshness relative to `referenceDate`.
 */
export function evaluateFreshness(
  isoDate,
  referenceDate = DIRECTORY_META.referenceDate,
  maxAgeDays = DIRECTORY_META.defaultReviewCadenceDays,
) {
  const refMs = parseUtcMs(referenceDate);
  const dateMs = parseUtcMs(isoDate);
  if (refMs === null || dateMs === null) {
    return { isStale: true, ageDays: null, label: 'date_unknown' };
  }
  const ageDays = Math.max(0, Math.round((refMs - dateMs) / MS_PER_DAY));
  const isStale = ageDays > maxAgeDays;
  return {
    isStale,
    ageDays,
    label: isStale ? 'stale' : 'fresh',
  };
}

/**
 * Strict service-availability gate.
 * Service availability text is exposed ONLY when:
 *  - record is NOT closed/superseded
 *  - record.availabilityStatus === 'officially_confirmed'
 *  - record.layer === 'official_public'
 *  - record.accessStatus !== 'unavailable'
 *  - record.officialConfirmationRef is non-empty
 *  - record.lastVerifiedAt is valid and within reviewCadenceDays
 */
export function evaluateAvailability(
  record,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
  } = {},
) {
  if (!record || typeof record !== 'object') {
    return {
      showConfirmedAvailability: false,
      statusCode: 'unconfirmed',
      isClosed: false,
      isStale: true,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: 'Missing record metadata.',
    };
  }

  const rawStatus = record.availabilityStatus || 'unconfirmed';
  const isClosed = CLOSED_STATUSES.has(rawStatus);
  const fallbackId = record.supersededById || record.fallbackFacilityId || null;

  if (isClosed) {
    return {
      showConfirmedAvailability: false,
      statusCode: rawStatus,
      isClosed: true,
      isStale: false,
      confirmedAvailabilityText: null,
      fallbackId,
      reason: sanitizePlainText(record.closureReason || 'Facility closed or superseded.', {
        max: 400,
      }),
    };
  }

  if (record.layer === 'archived_official' || rawStatus === 'archived') {
    return {
      showConfirmedAvailability: false,
      statusCode: 'archived',
      isClosed: false,
      isStale: true,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: 'Archived historical release — does not confirm active availability.',
    };
  }

  if (record.layer !== 'official_public') {
    return {
      showConfirmedAvailability: false,
      statusCode: 'unconfirmed',
      isClosed: false,
      isStale: false,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: 'Not an official government confirmation layer (broadcaster/secondary report).',
    };
  }

  if (rawStatus === 'link_unavailable' || record.accessStatus === 'unavailable') {
    return {
      showConfirmedAvailability: false,
      statusCode: 'link_unavailable',
      isClosed: false,
      isStale: false,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: 'Official source page unavailable at last check — verify directly.',
    };
  }

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const hasOfficialSource = (record.sourceIds || []).some((sid) => {
    const src = sourceMap.get(sid);
    return src && src.layer === 'official_public' && Boolean(safeHttpUrl(src.url));
  });

  if (!hasOfficialSource) {
    return {
      showConfirmedAvailability: false,
      statusCode: 'unconfirmed',
      isClosed: false,
      isStale: false,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: 'No reachable official source linked to confirm service availability.',
    };
  }

  const cadence = Number(record.reviewCadenceDays) || DIRECTORY_META.defaultReviewCadenceDays;
  const freshness = evaluateFreshness(record.lastVerifiedAt, referenceDate, cadence);

  if (freshness.isStale) {
    return {
      showConfirmedAvailability: false,
      statusCode: 'stale',
      isClosed: false,
      isStale: true,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: `Confirmation window expired (${freshness.ageDays ?? 'unknown'}d old; SLA ${cadence}d).`,
    };
  }

  const ref = sanitizePlainText(record.officialConfirmationRef || '', { max: 120, multiline: false });
  if (rawStatus !== 'officially_confirmed' || !ref) {
    return {
      showConfirmedAvailability: false,
      statusCode: 'unconfirmed',
      isClosed: false,
      isStale: false,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: 'Awaiting explicit official availability confirmation.',
    };
  }

  const text = sanitizePlainText(record.publishedAvailability || '', { max: 400 });
  if (!text) {
    return {
      showConfirmedAvailability: false,
      statusCode: 'unconfirmed',
      isClosed: false,
      isStale: false,
      confirmedAvailabilityText: null,
      fallbackId: null,
      reason: 'Official availability details missing.',
    };
  }

  return {
    showConfirmedAvailability: true,
    statusCode: 'officially_confirmed',
    isClosed: false,
    isStale: false,
    confirmedAvailabilityText: text,
    confirmationRef: ref,
    ageDays: freshness.ageDays,
    fallbackId: null,
    reason: 'Confirmed by fresh official government source.',
  };
}

/**
 * Resolves a safe active fallback for a closed or superseded facility.
 * Never returns another closed or superseded facility.
 */
export function getClosedFallback(
  closedRecord,
  allFacilities = VETERINARY_FACILITIES,
  { sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  if (!closedRecord) return null;
  const isActiveCandidate = (candidate) => {
    if (!candidate || candidate.id === closedRecord.id) return false;
    if (CLOSED_STATUSES.has(candidate.availabilityStatus)) return false;
    return evaluateAvailability(candidate, { sources, referenceDate }).showConfirmedAvailability;
  };

  const explicitId = closedRecord.supersededById || closedRecord.fallbackFacilityId;
  if (explicitId) {
    const direct = allFacilities.find((f) => f.id === explicitId);
    if (isActiveCandidate(direct)) return direct;
  }

  const sameDistrict = allFacilities.find(
    (f) => f.districtId === closedRecord.districtId && isActiveCandidate(f),
  );
  if (sameDistrict) return sameDistrict;

  const sameState = allFacilities.find(
    (f) => f.stateId === closedRecord.stateId && isActiveCandidate(f),
  );
  if (sameState) return sameState;

  return (
    allFacilities.find((f) => f.recordType === 'mobile_unit' && isActiveCandidate(f)) || null
  );
}

/**
 * Detects overlapping jurisdictions in one district or across all districts.
 */
export function detectJurisdictionOverlaps(
  facilities = VETERINARY_FACILITIES,
  districtId = 'all',
) {
  const byDistrict = new Map();
  for (const f of facilities) {
    if (districtId !== 'all' && f.districtId !== districtId) continue;
    const key = f.districtId;
    if (!byDistrict.has(key)) byDistrict.set(key, []);
    byDistrict.get(key).push(f);
  }

  const overlaps = [];
  for (const [dId, records] of byDistrict.entries()) {
    const authorityMap = new Map();
    let flaggedOverlap = false;
    let emergencyRoutingNote = '';
    let routineRoutingNote = '';

    for (const r of records) {
      if (r.overlappingJurisdiction) flaggedOverlap = true;
      if (r.emergencyRoutingNote && !emergencyRoutingNote) {
        emergencyRoutingNote = r.emergencyRoutingNote;
      }
      if (r.routineRoutingNote && !routineRoutingNote) {
        routineRoutingNote = r.routineRoutingNote;
      }
      if (Array.isArray(r.jurisdictionAuthorities) && r.jurisdictionAuthorities.length > 0) {
        for (const auth of r.jurisdictionAuthorities) {
          if (!authorityMap.has(auth.id)) {
            authorityMap.set(auth.id, {
              id: auth.id,
              name: auth.name,
              role: auth.role || 'coordinating',
              scope: auth.scope || '',
            });
          } else if (auth.role === 'primary') {
            authorityMap.get(auth.id).role = 'primary';
          }
        }
      } else if (r.authorityId && !authorityMap.has(r.authorityId)) {
        authorityMap.set(r.authorityId, {
          id: r.authorityId,
          name: r.authorityName || r.authorityId,
          role: 'primary',
          scope: '',
        });
      }
    }

    const authorities = [...authorityMap.values()];
    if (flaggedOverlap || authorities.length >= 2) {
      const primaryAuthority =
        authorities.find((a) => a.role === 'primary') || authorities[0];
      const secondaryAuthorities = authorities.filter((a) => a.id !== primaryAuthority?.id);
      overlaps.push({
        hasOverlap: true,
        districtId: dId,
        districtName: DISTRICTS.find((d) => d.id === dId)?.name || dId,
        authorities,
        primaryAuthority,
        secondaryAuthorities,
        emergencyRoutingNote:
          emergencyRoutingNote ||
          'Use the primary veterinary emergency desk or 1962 MVU framework for acute illness or suspected outbreaks.',
        routineRoutingNote:
          routineRoutingNote ||
          'Verify municipal vs state/district responsibility before routine appointments or certificates.',
        recordIds: records.map((r) => r.id),
      });
    }
  }

  return overlaps;
}

/**
 * Resolves lane-separated routing (emergency_reporting vs routine_guidance)
 * while excluding closed facilities from active recommendations.
 */
export function resolveJurisdictionRouting({
  districtId,
  careLane = 'emergency_reporting',
  facilities = VETERINARY_FACILITIES,
  emergencyChannels = EMERGENCY_REPORTING_CHANNELS,
  routineChannels = ROUTINE_GUIDANCE_CHANNELS,
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
} = {}) {
  const overlaps = detectJurisdictionOverlaps(facilities, districtId);
  const districtFacilities = facilities.filter((f) => f.districtId === districtId);
  const activeRecommendations = districtFacilities.filter((f) => {
    const ev = evaluateAvailability(f, { sources, referenceDate });
    return !ev.isClosed && ev.showConfirmedAvailability && f.careLane === careLane;
  });
  const closedInDistrict = districtFacilities.filter((f) =>
    CLOSED_STATUSES.has(f.availabilityStatus),
  );

  const laneChannels = (
    careLane === 'emergency_reporting' ? emergencyChannels : routineChannels
  ).filter((c) => c.districtId === districtId || c.districtId === 'all_india');

  return {
    districtId,
    careLane,
    hasOverlap: overlaps.length > 0,
    overlapInfo: overlaps[0] || null,
    activeRecommendations,
    closedInDistrict,
    laneChannels,
  };
}

/**
 * Filters facility records by state, district, species, availability, overlap, and text query.
 */
export function filterFacilities(
  facilities = VETERINARY_FACILITIES,
  filters = {},
  { sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  const stateId = filters.stateId || 'all';
  const districtId = filters.districtId || 'all';
  const species = filters.species || 'all';
  const availability = filters.availability || 'all';
  const excludeClosed = Boolean(filters.excludeClosed);
  const query = String(filters.query || '').trim().toLowerCase();

  return facilities.filter((record) => {
    const ev = evaluateAvailability(record, { sources, referenceDate });
    if (excludeClosed && ev.isClosed) return false;
    if (stateId !== 'all' && record.stateId !== stateId) return false;
    if (districtId !== 'all' && record.districtId !== districtId) return false;
    if (species !== 'all' && !(record.speciesSupported || []).includes(species)) return false;

    if (availability === 'confirmed_only' && !ev.showConfirmedAvailability) return false;
    if (availability === 'closed_only' && !ev.isClosed) return false;
    if (
      availability === 'unconfirmed_or_stale' &&
      (ev.showConfirmedAvailability || ev.isClosed)
    ) {
      return false;
    }
    if (availability === 'overlapping_only' && !record.overlappingJurisdiction) {
      return false;
    }

    if (query) {
      const haystack = [
        record.name,
        record.authorityName,
        record.stateId,
        record.districtId,
        record.recordType,
        record.closureReason,
        record.emergencyRoutingNote,
        record.routineRoutingNote,
        ...(record.jurisdictionAuthorities || []).map((a) => `${a.name} ${a.scope}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

/**
 * Filters lane-specific channels (emergency or routine) with national fallback option.
 */
export function filterChannels(
  channels = [],
  filters = {},
  { includeNational = true, sources = OFFICIAL_SOURCES, referenceDate = DIRECTORY_META.referenceDate } = {},
) {
  const stateId = filters.stateId || 'all';
  const districtId = filters.districtId || 'all';
  const availability = filters.availability || 'all';
  const query = String(filters.query || '').trim().toLowerCase();

  return channels.filter((c) => {
    const isNational = c.stateId === 'national';
    if (stateId !== 'all' && c.stateId !== stateId && !(includeNational && isNational)) {
      return false;
    }
    if (
      districtId !== 'all' &&
      c.districtId !== districtId &&
      !(includeNational && c.districtId === 'all_india')
    ) {
      return false;
    }
    const ev = evaluateAvailability(c, { sources, referenceDate });
    if (availability === 'confirmed_only' && !ev.showConfirmedAvailability) return false;
    if (availability === 'closed_only' && !ev.isClosed) return false;
    if (
      availability === 'unconfirmed_or_stale' &&
      (ev.showConfirmedAvailability || ev.isClosed)
    ) {
      return false;
    }
    if (query) {
      const haystack = [
        c.title,
        c.authorityName,
        c.channelKind,
        c.reportingInstructions,
        ...(c.guidanceSteps || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function filterVaccinations(programs = VACCINATION_PROGRAMS, filters = {}) {
  const stateId = filters.stateId || 'all';
  const districtId = filters.districtId || 'all';
  const species = filters.species || 'all';
  const query = String(filters.query || '').trim().toLowerCase();

  return programs.filter((v) => {
    const isNational = v.stateId === 'national';
    if (stateId !== 'all' && v.stateId !== stateId && !isNational) return false;
    if (districtId !== 'all' && v.districtId !== districtId && v.districtId !== 'all_india') {
      return false;
    }
    if (species !== 'all' && !(v.speciesSupported || []).includes(species)) return false;
    if (query) {
      const haystack = [
        v.diseaseName,
        v.programme,
        v.scheduleSummary,
        v.localCampNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function buildOfflineContactCard({
  districtId = 'all',
  language = 'en',
  contacts = OFFLINE_CONTACTS,
  facilities = VETERINARY_FACILITIES,
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
} = {}) {
  const t = getUiText(language);
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const matching = contacts.filter(
    (c) =>
      districtId === 'all' ||
      c.districtId === districtId ||
      c.districtId === 'all_india',
  );

  const mapContact = (c) => ({
    ...c,
    phone: sanitizePlainText(c.phone || '', { max: 30, multiline: false }),
    note: sanitizePlainText(c.note || '', { max: 300 }),
    officialUrls: (c.sourceIds || [])
      .map((sid) => safeHttpUrl(sourceMap.get(sid)?.url || ''))
      .filter(Boolean),
  });

  const emergencyContacts = matching
    .filter((c) => c.careLane === 'emergency_reporting')
    .map(mapContact);
  const routineContacts = matching
    .filter((c) => c.careLane === 'routine_guidance')
    .map(mapContact);

  const overlaps = detectJurisdictionOverlaps(facilities, districtId);
  const closedFacilities = facilities
    .filter(
      (f) =>
        CLOSED_STATUSES.has(f.availabilityStatus) &&
        (districtId === 'all' || f.districtId === districtId),
    )
    .map((f) => ({
      id: f.id,
      name: f.name,
      status: f.availabilityStatus,
      reason: f.closureReason,
      fallback: getClosedFallback(f, facilities, { sources, referenceDate })?.name || null,
    }));

  const districtName =
    districtId === 'all'
      ? t.filters.allDistricts
      : DISTRICTS.find((d) => d.id === districtId)?.name || districtId;

  const lines = [
    `${t.title} — ${t.offline.heading}`,
    `District scope: ${districtName}`,
    `Reference date: ${referenceDate}`,
    '',
    `[${t.offline.emergencySection.toUpperCase()}]`,
    ...emergencyContacts.map(
      (c) =>
        `- ${c.title} | Phone: ${c.phone || 'Verify locally'} | ${c.note}${c.officialUrls[0] ? ` | ${c.officialUrls[0]}` : ''}`,
    ),
    '',
    `[${t.offline.routineSection.toUpperCase()}]`,
    ...routineContacts.map(
      (c) =>
        `- ${c.title} | Phone: ${c.phone || 'Portal/desk'} | ${c.note}${c.officialUrls[0] ? ` | ${c.officialUrls[0]}` : ''}`,
    ),
  ];

  if (closedFacilities.length > 0) {
    lines.push('', '[CLOSED / SUPERSEDED NOTICES — DO NOT VISIT FOR LIVE SERVICE]');
    for (const cf of closedFacilities) {
      lines.push(
        `- ${cf.name} (${cf.status}): ${cf.reason}${cf.fallback ? ` -> Fallback: ${cf.fallback}` : ''}`,
      );
    }
  }

  if (overlaps.length > 0) {
    lines.push('', '[OVERLAPPING JURISDICTION ROUTING]');
    for (const ov of overlaps) {
      lines.push(
        `- ${ov.districtName}: Emergency -> ${ov.emergencyRoutingNote} | Routine -> ${ov.routineRoutingNote}`,
      );
    }
  }

  return {
    districtName,
    referenceDate,
    emergencyContacts,
    routineContacts,
    closedFacilities,
    overlaps,
    plainText: lines.join('\n'),
  };
}

export function buildDirectorySummary({
  facilities = VETERINARY_FACILITIES,
  emergencyChannels = EMERGENCY_REPORTING_CHANNELS,
  routineChannels = ROUTINE_GUIDANCE_CHANNELS,
  vaccinationPrograms = VACCINATION_PROGRAMS,
  sources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
} = {}) {
  let confirmedAvailable = 0;
  let closedCount = 0;
  for (const f of facilities) {
    const ev = evaluateAvailability(f, { sources, referenceDate });
    if (ev.showConfirmedAvailability) confirmedAvailable += 1;
    if (ev.isClosed) closedCount += 1;
  }
  const overlappingDistricts = detectJurisdictionOverlaps(facilities, 'all').length;

  return {
    confirmedAvailable,
    closedCount,
    overlappingDistricts,
    emergencyChannelCount: emergencyChannels.length,
    routineChannelCount: routineChannels.length,
    vaccinationCount: vaccinationPrograms.length,
  };
}
