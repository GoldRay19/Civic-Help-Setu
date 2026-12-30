/**
 * Pure deterministic domain logic for Public Health Facility Continuity
 * Navigator (#8350).
 *
 * Guarantees:
 * - No DOM access, no network fetches, no patient data storage.
 * - Flags stale notices (>48h) and suppresses stale facilities from verified
 *   active referral recommendations.
 * - Never generates medical diagnosis or treatment advice.
 */

import {
  DEPARTMENT_LABELS,
  DEPARTMENT_STATUS_LABELS,
  DIRECTORY_META,
  EMERGENCY_CHANNELS,
  FACILITY_TYPE_LABELS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { safeOfficialUrl } from './privacy.js';
import { isValidIsoDate, isValidIsoTimestamp } from './schema.js';

const MS_PER_HOUR = 3600000;
const MS_PER_DAY = 86400000;
const EARTH_RADIUS_KM = 6371;

export function formatReadableTimestamp(isoTimestamp = '') {
  if (!isValidIsoTimestamp(isoTimestamp)) return 'Timestamp unavailable';
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(isoTimestamp);
  if (!match) return isoTimestamp;
  const tzMatch = /(Z|[+-]\d{2}:\d{2})$/.exec(isoTimestamp);
  const tzLabel = tzMatch && tzMatch[1] === '+05:30' ? 'IST' : (tzMatch?.[1] || 'UTC');
  return `${match[1]} ${match[2]} ${tzLabel}`;
}

export function evaluateSourceFreshness(
  isoDate,
  {
    referenceDate = DIRECTORY_META.referenceDate,
    agingAfterDays = DIRECTORY_META.sourceAgingAfterDays,
    staleAfterDays = DIRECTORY_META.sourceStaleAfterDays,
  } = {},
) {
  if (!isValidIsoDate(referenceDate) || !isValidIsoDate(isoDate)) {
    return { state: 'unknown', ageDays: null, label: 'Source date unavailable' };
  }
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  const [sy, sm, sd] = isoDate.split('-').map(Number);
  const ageDays = Math.max(
    0,
    Math.round((Date.UTC(ry, rm - 1, rd) - Date.UTC(sy, sm - 1, sd)) / MS_PER_DAY),
  );
  if (ageDays > staleAfterDays) {
    return { state: 'stale', ageDays, label: `Stale (${ageDays}d old — SLA ${staleAfterDays}d)` };
  }
  if (ageDays > agingAfterDays) {
    return { state: 'aging', ageDays, label: `Aging (${ageDays}d old)` };
  }
  return {
    state: 'fresh',
    ageDays,
    label: ageDays === 0 ? 'Verified today' : `Fresh (${ageDays}d old)`,
  };
}

export function evaluateNoticeFreshness(
  isoTimestamp,
  {
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    staleAfterHours = DIRECTORY_META.noticeStaleAfterHours,
  } = {},
) {
  if (!isoTimestamp) {
    return { state: 'missing', ageHours: null, isStale: true, label: 'Last-verified timestamp missing' };
  }
  if (!isValidIsoTimestamp(isoTimestamp) || !isValidIsoTimestamp(referenceTimestamp)) {
    return { state: 'invalid', ageHours: null, isStale: true, label: 'Invalid verification timestamp' };
  }
  const refMs = Date.parse(referenceTimestamp);
  const targetMs = Date.parse(isoTimestamp);
  const diffHours = (refMs - targetMs) / MS_PER_HOUR;
  if (diffHours < -1) {
    return {
      state: 'future_invalid',
      ageHours: Math.round(diffHours),
      isStale: true,
      label: 'Verification timestamp is in the future (unconfirmed)',
    };
  }
  const ageHours = Math.max(0, Math.round(diffHours));
  if (ageHours > staleAfterHours) {
    return {
      state: 'stale',
      ageHours,
      isStale: true,
      label: `Stale (${ageHours}h old — max ${staleAfterHours}h)`,
    };
  }
  if (ageHours > staleAfterHours / 2) {
    return {
      state: 'aging',
      ageHours,
      isStale: false,
      label: `Aging (${ageHours}h old)`,
    };
  }
  return {
    state: 'fresh',
    ageHours,
    isStale: false,
    label: ageHours <= 1 ? 'Verified recently' : `Fresh (${ageHours}h old)`,
  };
}

/**
 * Great-circle distance in kilometers between two lat/lng points.
 */
export function computeDistanceKm(a, b) {
  if (
    !a ||
    !b ||
    !Number.isFinite(a.lat) ||
    !Number.isFinite(a.lng) ||
    !Number.isFinite(b.lat) ||
    !Number.isFinite(b.lng)
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Math.round(EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}

/**
 * Overlays reviewer-verified publications onto baseline facility profiles
 * without mutating the input arrays.
 */
export function mergePublishedUpdates(facilities = [], publications = []) {
  const pubList = Array.isArray(publications) ? publications : [];
  if (pubList.length === 0) return facilities;

  const byFacility = new Map();
  pubList.forEach((pub) => {
    if (!pub || pub.reviewState !== 'verified_published' || !pub.facilityId) return;
    const list = byFacility.get(pub.facilityId) || [];
    list.push(pub);
    byFacility.set(pub.facilityId, list);
  });

  return facilities.map((facility) => {
    const pubs = byFacility.get(facility.id);
    if (!pubs || pubs.length === 0) return facility;

    const sorted = [...pubs].sort((a, b) => Date.parse(a.verifiedAt) - Date.parse(b.verifiedAt));
    const nextDepartments = { ...facility.departments };
    const nextDisruptions = [...(facility.disruptions || [])];
    let latestVerifiedAt = facility.lastVerifiedAt;
    let latestSourceLabel = facility.sourceLabel;

    sorted.forEach((pub) => {
      if (pub.departmentId && nextDepartments[pub.departmentId]) {
        nextDepartments[pub.departmentId] = {
          ...nextDepartments[pub.departmentId],
          status: pub.status,
          hours: pub.hours || nextDepartments[pub.departmentId].hours,
          note: pub.note || nextDepartments[pub.departmentId].note,
          lastVerifiedAt: pub.verifiedAt,
          sourceLabel: pub.sourceLabel || latestSourceLabel,
          sourceUrl: pub.sourceUrl ? safeOfficialUrl(pub.sourceUrl) : '',
          verificationState: 'verified',
          publishedBy: pub.publishedBy || 'authorised-reviewer',
        };
      }
      if (!latestVerifiedAt || Date.parse(pub.verifiedAt) >= Date.parse(latestVerifiedAt)) {
        latestVerifiedAt = pub.verifiedAt;
        latestSourceLabel = pub.sourceLabel || latestSourceLabel;
      }
      if (pub.status === 'suspended' || pub.status === 'reduced') {
        nextDisruptions.unshift({
          id: `pub-dis-${pub.id}`,
          departmentId: pub.departmentId,
          title: pub.disruptionTitle || `${DEPARTMENT_LABELS[pub.departmentId] || pub.departmentId}: ${DEPARTMENT_STATUS_LABELS[pub.status] || pub.status}`,
          summary: pub.note || 'Verified status change published by authorised reviewer.',
          severity: pub.status === 'suspended' ? 'high' : 'medium',
          issuedAt: pub.verifiedAt,
          lastVerifiedAt: pub.verifiedAt,
          expectedResumeNote: pub.expectedResumeNote || 'Confirm with facility before travelling',
          sourceId: pub.sourceId || facility.sourceId,
          sourceLabel: pub.sourceLabel || latestSourceLabel,
          sourceUrl: pub.sourceUrl ? safeOfficialUrl(pub.sourceUrl) : '',
          linkStatus: 'ok',
          conflicting: false,
        });
      }
    });

    return {
      ...facility,
      lastVerifiedAt: latestVerifiedAt,
      sourceLabel: latestSourceLabel,
      departments: nextDepartments,
      disruptions: nextDisruptions,
    };
  });
}

export function decorateFacility(
  facility,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = DIRECTORY_META.referenceDate,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    staleAfterHours = DIRECTORY_META.noticeStaleAfterHours,
  } = {},
) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const parentSource = sourceMap.get(facility.sourceId) || null;
  const parentSourceFreshness = evaluateSourceFreshness(parentSource?.lastVerifiedAt, {
    referenceDate,
  });
  const facilityFreshness = evaluateNoticeFreshness(facility.lastVerifiedAt, {
    referenceTimestamp,
    staleAfterHours,
  });

  const disruptions = (facility.disruptions || []).map((dis) => ({
    ...dis,
    freshness: evaluateNoticeFreshness(dis.lastVerifiedAt, {
      referenceTimestamp,
      staleAfterHours,
    }),
    sourceUrl: safeOfficialUrl(dis.sourceUrl || parentSource?.url || ''),
  }));

  const deptEntries = Object.entries(facility.departments || {});
  const hasSuspendedOrReduced = deptEntries.some(
    ([, d]) => d.status === 'suspended' || d.status === 'reduced',
  );
  const hasIncompleteInfo =
    deptEntries.some(([, d]) => d.status === 'unknown' || d.verificationState === 'incomplete') ||
    facilityFreshness.state === 'missing';
  const hasStaleNotice =
    facilityFreshness.isStale || disruptions.some((d) => d.freshness.isStale);
  const hasConflict = disruptions.some((d) => d.conflicting);
  const hasBrokenLink = disruptions.some(
    (d) => d.linkStatus === 'broken' || d.linkStatus === 'unavailable',
  );

  return {
    ...facility,
    sourceUrl: safeOfficialUrl(parentSource?.url || ''),
    parentSourceFreshness,
    freshness: facilityFreshness,
    disruptions,
    hasDisruption: hasSuspendedOrReduced || disruptions.length > 0,
    hasIncompleteInfo,
    hasStaleNotice,
    hasConflict,
    hasBrokenLink,
    parentSourceStale: parentSourceFreshness.state === 'stale',
  };
}

/**
 * Searches facilities by service, facility name/type/id, and locality/district/state.
 */
export function searchFacilities(
  facilities = [],
  filters = {},
  options = {},
) {
  const {
    query = '',
    serviceId = 'all',
    stateId = 'all',
    districtId = 'all',
    statusFilter = 'all',
  } = filters;

  const normalizedQuery = String(query || '').trim().toLowerCase();

  return facilities
    .map((facility) => decorateFacility(facility, options))
    .filter((facility) => {
      if (stateId !== 'all' && facility.stateId !== stateId) return false;
      if (districtId !== 'all' && facility.districtId !== districtId) return false;

      if (serviceId !== 'all') {
        const dept = facility.departments?.[serviceId];
        if (!dept) return false;
      }

      if (statusFilter === 'disrupted' && !facility.hasDisruption) return false;
      if (statusFilter === 'operational') {
        if (serviceId !== 'all') {
          if (facility.departments?.[serviceId]?.status !== 'operational') return false;
        } else if (facility.hasDisruption) {
          return false;
        }
      }
      if (statusFilter === 'incomplete' && !facility.hasIncompleteInfo) return false;
      if (statusFilter === 'stale' && !facility.hasStaleNotice) return false;

      if (normalizedQuery) {
        const deptText = Object.entries(facility.departments || {})
          .map(
            ([id, dept]) =>
              `${id} ${DEPARTMENT_LABELS[id] || ''} ${dept.status} ${dept.note || ''} ${dept.hours || ''}`,
          )
          .join(' ');
        const disruptionText = (facility.disruptions || [])
          .map((d) => `${d.title} ${d.summary}`)
          .join(' ');
        const haystack = [
          facility.id,
          facility.name,
          facility.facilityType,
          FACILITY_TYPE_LABELS[facility.facilityType] || '',
          facility.locality,
          facility.districtId,
          facility.stateId,
          facility.pincode,
          facility.sourceLabel,
          deptText,
          disruptionText,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      // Surface active disruption/operational clarity consistently
      const score = (item) => {
        if (serviceId !== 'all') {
          const st = item.departments?.[serviceId]?.status;
          if (st === 'operational' && !item.hasStaleNotice) return 0;
          if (st === 'reduced' && !item.hasStaleNotice) return 1;
          if (st === 'unknown') return 2;
          if (item.hasStaleNotice) return 3;
          return 4;
        }
        if (item.hasDisruption && !item.hasStaleNotice) return 0;
        if (item.hasConflict || item.hasStaleNotice) return 1;
        return 2;
      };
      return score(a) - score(b) || a.name.localeCompare(b.name);
    });
}

/**
 * Computes location-based verified alternatives for a requested service.
 * Stale notices (>48h) and suspended departments are suppressed from verified
 * active recommendations and surfaced transparently in excluded arrays.
 */
export function findReferralAlternatives(
  facilities = [],
  {
    originFacilityId = '',
    serviceId = 'opd',
    stateId = 'all',
    districtId = 'all',
    coordinates = null,
    maxResults = 5,
    referenceDate = DIRECTORY_META.referenceDate,
    referenceTimestamp = DIRECTORY_META.referenceTimestamp,
    staleAfterHours = DIRECTORY_META.noticeStaleAfterHours,
    sources = OFFICIAL_SOURCES,
  } = {},
) {
  const decorated = facilities.map((facility) =>
    decorateFacility(facility, {
      sources,
      referenceDate,
      referenceTimestamp,
      staleAfterHours,
    }),
  );

  const origin = originFacilityId
    ? decorated.find((f) => f.id === originFacilityId) || null
    : null;
  const effectiveCoords = coordinates || origin?.coordinates || null;
  const targetState = stateId !== 'all' ? stateId : (origin?.stateId || 'all');
  const targetDistrict = districtId !== 'all' ? districtId : (origin?.districtId || 'all');

  const alternatives = [];
  const excludedStale = [];
  const excludedSuspended = [];

  decorated.forEach((facility) => {
    if (origin && facility.id === origin.id) return;
    if (targetState !== 'all' && facility.stateId !== targetState) return;
    if (targetDistrict !== 'all' && facility.districtId !== targetDistrict) return;

    const dept = facility.departments?.[serviceId];
    if (!dept) return;

    const deptFreshness = evaluateNoticeFreshness(dept.lastVerifiedAt || facility.lastVerifiedAt, {
      referenceTimestamp,
      staleAfterHours,
    });
    const distanceKm = effectiveCoords
      ? computeDistanceKm(effectiveCoords, facility.coordinates)
      : null;

    if (dept.status === 'suspended') {
      excludedSuspended.push({
        facilityId: facility.id,
        facilityName: facility.name,
        locality: facility.locality,
        reason: 'Service is currently marked suspended.',
        lastVerifiedAt: dept.lastVerifiedAt || facility.lastVerifiedAt,
        sourceLabel: facility.sourceLabel,
      });
      return;
    }

    if (deptFreshness.isStale || facility.freshness.isStale) {
      excludedStale.push({
        facilityId: facility.id,
        facilityName: facility.name,
        locality: facility.locality,
        reason: deptFreshness.isStale ? deptFreshness.label : facility.freshness.label,
        lastVerifiedAt: dept.lastVerifiedAt || facility.lastVerifiedAt,
        sourceLabel: facility.sourceLabel,
      });
      return;
    }

    const isIncomplete = dept.status === 'unknown' || dept.verificationState === 'incomplete';
    alternatives.push({
      facilityId: facility.id,
      facilityName: facility.name,
      facilityType: facility.facilityType,
      locality: facility.locality,
      districtId: facility.districtId,
      stateId: facility.stateId,
      contactPhone: facility.contactPhone,
      serviceId,
      status: dept.status,
      hours: dept.hours,
      note: dept.note,
      distanceKm,
      sourceLabel: facility.sourceLabel,
      sourceUrl: dept.sourceUrl || facility.sourceUrl,
      lastVerifiedAt: dept.lastVerifiedAt || facility.lastVerifiedAt,
      freshness: deptFreshness,
      verificationState: dept.verificationState || 'verified',
      isIncomplete,
      uncertaintyNote: isIncomplete
        ? 'Information is incomplete — confirm directly with the facility or call 104 before travelling.'
        : dept.status === 'reduced'
          ? 'Operating on reduced hours or limited capacity — verify timing before visiting.'
          : '',
      dataKind: facility.dataKind,
      accessibilityFeatures: facility.accessibilityFeatures || [],
    });
  });

  alternatives.sort((a, b) => {
    const rank = (item) => {
      if (item.status === 'operational' && !item.isIncomplete) return 0;
      if (item.status === 'reduced') return 1;
      return 2;
    };
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
    return a.facilityName.localeCompare(b.facilityName);
  });

  const sliced = alternatives.slice(0, maxResults);
  const verifiedOperationalCount = sliced.filter(
    (a) => a.status === 'operational' && !a.isIncomplete,
  ).length;
  const hasIncompleteOrStale =
    excludedStale.length > 0 || sliced.some((a) => a.isIncomplete);

  let infoCompleteness = 'complete';
  let notice = 'Verified active alternatives listed with source and last-verified time. Confirm before travelling.';
  if (sliced.length === 0) {
    infoCompleteness = 'incomplete';
    notice = 'No non-stale verified alternative found in this district for the selected service. Information may be incomplete — call 104 or use 112/108 for emergencies.';
  } else if (verifiedOperationalCount === 0 || hasIncompleteOrStale) {
    infoCompleteness = 'partial';
    notice = 'Some local facility records are incomplete, reduced, or stale and withheld from verified active routing. Confirm directly before travelling.';
  }

  return {
    origin,
    serviceId,
    alternatives: sliced,
    excludedStale,
    excludedSuspended,
    infoCompleteness,
    notice,
    clinicalDisclaimer:
      'Service navigation only — no diagnosis, triage, or treatment recommendation is provided.',
  };
}

/**
 * Generates a structured plain-text printable facility contact & service checklist.
 */
export function buildPrintableChecklist(
  facility,
  alternatives = [],
  { referenceTimestamp = DIRECTORY_META.referenceTimestamp } = {},
) {
  if (!facility) return 'No facility selected.';
  const lines = [
    'PUBLIC HEALTH FACILITY SERVICE-CONTINUITY CHECKLIST',
    'Notice: No diagnosis or treatment advice. Emergencies: call 112 / 108.',
    `Prepared against reference time: ${formatReadableTimestamp(referenceTimestamp)}`,
    '--------------------------------------------------------------------',
    `Facility: ${facility.name} (${FACILITY_TYPE_LABELS[facility.facilityType] || facility.facilityType})`,
    `Locality: ${facility.locality}, ${facility.districtId}, ${facility.stateId} (${facility.pincode})`,
    `Operating hours: ${facility.operatingHours}`,
    `Public helpline / desk: ${facility.contactPhone}`,
    `Source: ${facility.sourceLabel}`,
    `Last verified: ${formatReadableTimestamp(facility.lastVerifiedAt)}`,
    `Record type: ${facility.dataKind}`,
    '',
    'DEPARTMENT STATUS:',
    ...Object.entries(facility.departments || {}).map(
      ([deptId, dept]) =>
        `- ${DEPARTMENT_LABELS[deptId] || deptId}: ${DEPARTMENT_STATUS_LABELS[dept.status] || dept.status} | ${dept.hours} | Verified: ${formatReadableTimestamp(dept.lastVerifiedAt || facility.lastVerifiedAt)}`,
    ),
    '',
    'VERIFIED ALTERNATIVES (Non-stale, non-suspended):',
    ...(alternatives.length > 0
      ? alternatives.map(
          (alt) =>
            `- ${alt.facilityName} (${alt.locality}${alt.distanceKm !== null ? `, ~${alt.distanceKm} km` : ''}) | ${DEPARTMENT_STATUS_LABELS[alt.status] || alt.status} | ${alt.hours} | Source: ${alt.sourceLabel} | Verified: ${formatReadableTimestamp(alt.lastVerifiedAt)}`,
        )
      : ['- No verified non-stale alternative listed. Call 104 or check official health portal.']),
    '',
    'RESIDENT PREPARATION CHECKLIST (Keep personal records off this tool):',
    '[ ] Confirm department hours by phone or official portal before leaving.',
    '[ ] Bring any existing paper prescription / referral slip directly to the facility (do not upload here).',
    '[ ] Bring a valid government photo ID if requested by the hospital desk.',
    '[ ] Carry drinking water and accessibility support needs if travelling with elders/children.',
    '',
    'OFFICIAL CHANNELS:',
    ...EMERGENCY_CHANNELS.map((ch) => `- ${ch.number}: ${ch.name}`),
  ];
  return lines.join('\n');
}
