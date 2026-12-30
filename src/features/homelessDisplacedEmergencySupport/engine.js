/**
 * Pure domain logic for the Homeless and Displaced Resident Emergency Support
 * Navigator (#8044): freshness & stale detection, duplicate-location detection,
 * district coverage-gap analysis, filtering, sorting, access-rule scoping, and
 * privacy-redacted local issue reports.
 *
 * No DOM access, no network fetches, no live-submission claims.
 */

import {
  DISTRICTS,
  NAVIGATOR_META,
  OFFICIAL_SOURCES,
  SERVICE_CATEGORIES,
} from './catalog.js';
import { maskReferenceId, redactReportText, safeOfficialUrl } from './privacy.js';
import { isValidIsoDate, isValidIsoTimestamp } from './schema.js';

const MS_PER_HOUR = 3600000;
const MS_PER_DAY = 86400000;

function parseUtcDate(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function normalizeToken(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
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
 * Evaluates freshness of an ISO YYYY-MM-DD date relative to `referenceDate`.
 */
export function evaluateDateFreshness(
  isoDate,
  {
    referenceDate = NAVIGATOR_META.referenceDate,
    agingAfterDays = NAVIGATOR_META.facilityAgingAfterDays,
    staleAfterDays = NAVIGATOR_META.facilityStaleAfterDays,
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
      label: `Aging (${ageDays}d ago — confirm before travel)`,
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
 * Evaluates freshness of an ISO-8601 UTC availability timestamp in hours.
 */
export function evaluateAvailabilityFreshness(
  isoTimestamp,
  {
    referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
    agingAfterHours = NAVIGATOR_META.availabilityAgingAfterHours,
    staleAfterHours = NAVIGATOR_META.availabilityStaleAfterHours,
  } = {},
) {
  if (!isValidIsoTimestamp(isoTimestamp) || !isValidIsoTimestamp(referenceTimestamp)) {
    return {
      state: 'unknown',
      ageHours: null,
      label: 'Availability timestamp unavailable',
      availabilityUpdatedAt: '',
    };
  }

  const refMs = Date.parse(referenceTimestamp);
  const tsMs = Date.parse(isoTimestamp);
  const ageHours = Math.max(0, Math.round((refMs - tsMs) / MS_PER_HOUR));

  if (ageHours > staleAfterHours) {
    return {
      state: 'stale',
      ageHours,
      label: `Stale update (${ageHours}h ago — older than ${staleAfterHours}h window)`,
      availabilityUpdatedAt: isoTimestamp,
    };
  }
  if (ageHours > agingAfterHours) {
    return {
      state: 'aging',
      ageHours,
      label: `Aging update (${ageHours}h ago — confirm before travel)`,
      availabilityUpdatedAt: isoTimestamp,
    };
  }
  return {
    state: 'fresh',
    ageHours,
    label: ageHours === 0 ? 'Updated <1h ago' : `Updated ${ageHours}h ago`,
    availabilityUpdatedAt: isoTimestamp,
  };
}

/**
 * Combined freshness summary for a service listing, propagating stale
 * availability timestamps, stale verification dates, and stale linked sources.
 */
export function getServiceFreshness(
  service,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = NAVIGATOR_META.referenceDate,
    referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
  } = {},
) {
  const dateFreshness = evaluateDateFreshness(service?.lastVerifiedAt, {
    referenceDate,
    agingAfterDays: NAVIGATOR_META.facilityAgingAfterDays,
    staleAfterDays: NAVIGATOR_META.facilityStaleAfterDays,
  });
  const availability = evaluateAvailabilityFreshness(service?.availabilityUpdatedAt, {
    referenceTimestamp,
    agingAfterHours: NAVIGATOR_META.availabilityAgingAfterHours,
    staleAfterHours: NAVIGATOR_META.availabilityStaleAfterHours,
  });

  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const staleSourceTitles = [];

  for (const sid of service?.sourceIds || []) {
    const source = sourceMap.get(sid);
    if (!source) continue;
    const sf = evaluateDateFreshness(source.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((source.freshnessSlaDays || NAVIGATOR_META.policyStaleAfterDays) / 2),
      staleAfterDays: source.freshnessSlaDays || NAVIGATOR_META.policyStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') {
      staleSourceTitles.push(source.title);
    }
  }

  const isStale =
    service?.status === 'stale' ||
    dateFreshness.state === 'stale' ||
    dateFreshness.state === 'unknown' ||
    availability.state === 'stale' ||
    staleSourceTitles.length > 0;

  return {
    ...dateFreshness,
    availability,
    staleSourceCount: staleSourceTitles.length,
    staleSourceTitles,
    isStale,
    needsAttention:
      isStale ||
      ['incomplete', 'unavailable', 'closed_reported'].includes(service?.status),
  };
}

/**
 * Returns only published access rules with source attribution. Never invents
 * eligibility or proof requirements.
 */
export function buildAccessRuleDisplay(service, sources = OFFICIAL_SOURCES) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const ruleText = String(service?.publishedAccessRule || '').trim();
  if (!ruleText) {
    return {
      published: false,
      text: 'Access rules are not published for this listing. Confirm directly on site or through the official portal. No ID or proof is required merely to browse.',
      sourceTitle: '',
      sourceUrl: '',
      lastVerifiedAt: '',
    };
  }
  const source = sourceMap.get(service.accessRuleSourceId);
  return {
    published: true,
    text: ruleText,
    sourceTitle: source?.title || 'Official source linked below',
    sourceUrl: safeOfficialUrl(source?.url || ''),
    lastVerifiedAt: source?.lastVerifiedAt || '',
  };
}

/**
 * Detects potential duplicate shelters or support facilities without silently
 * dropping either record. Groups by explicit `canonicalLocationKey` or by
 * normalized `(districtId, category, name)` / `(districtId, category, wardLabel)`.
 */
export function detectDuplicateLocations(services = []) {
  const groups = new Map();

  for (const svc of services) {
    if (!svc || typeof svc !== 'object') continue;
    const key = svc.canonicalLocationKey
      ? `key:${normalizeToken(svc.canonicalLocationKey)}`
      : `sig:${normalizeToken(svc.districtId)}:${normalizeToken(svc.category)}:${normalizeToken(svc.name)}`;

    if (!groups.has(key)) {
      groups.set(key, {
        clusterKey: key,
        districtId: svc.districtId || '',
        category: svc.category || '',
        wardLabel: svc.wardLabel || '',
        reason: svc.canonicalLocationKey
          ? 'Shared physical location key across multiple notices'
          : 'Matching normalized district, category, and facility name',
        records: [],
      });
    }
    groups.get(key).records.push(svc);
  }

  // Secondary check: same district + category + exact normalized wardLabel with no canonicalKey collision
  const byWardAndName = new Map();
  for (const svc of services) {
    if (!svc?.name || !svc?.districtId || !svc?.category) continue;
    const nameKey = `name:${normalizeToken(svc.districtId)}:${normalizeToken(svc.category)}:${normalizeToken(svc.name)}`;
    if (!byWardAndName.has(nameKey)) byWardAndName.set(nameKey, []);
    byWardAndName.get(nameKey).push(svc);
  }
  for (const [nameKey, records] of byWardAndName.entries()) {
    if (records.length > 1 && !groups.has(nameKey)) {
      const ids = new Set(records.map((r) => r.id));
      const alreadyCovered = [...groups.values()].some(
        (g) => g.records.length > 1 && records.every((r) => g.records.some((x) => x.id === r.id)),
      );
      if (!alreadyCovered && ids.size > 1) {
        groups.set(nameKey, {
          clusterKey: nameKey,
          districtId: records[0].districtId,
          category: records[0].category,
          wardLabel: records[0].wardLabel || '',
          reason: 'Matching normalized district, category, and facility name',
          records,
        });
      }
    }
  }

  const clusters = [...groups.values()].filter((g) => g.records.length > 1);
  const duplicateServiceIds = new Set(
    clusters.flatMap((c) => c.records.map((r) => r.id)),
  );

  return {
    clusters,
    duplicateServiceIds,
    duplicateClusterCount: clusters.length,
  };
}

/**
 * Evaluates district coverage across all required emergency support categories.
 * Flags missing categories (`gap` when 0 listings exist, `partial` when some
 * categories are missing, `covered` when every category has at least one listing).
 */
export function analyzeDistrictCoverage(
  services = [],
  districts = DISTRICTS,
  categories = SERVICE_CATEGORIES,
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = NAVIGATOR_META.referenceDate,
    referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
  } = {},
) {
  return districts.map((district) => {
    const districtServices = services.filter((s) => s.districtId === district.id);
    const byCategory = {};
    const missingCategories = [];
    const staleOnlyCategories = [];

    for (const cat of categories) {
      const matches = districtServices.filter((s) => s.category === cat.id);
      const usableMatches = matches.filter(
        (s) => s.status !== 'closed_reported' && s.status !== 'unavailable',
      );
      const currentMatches = usableMatches.filter((s) => {
        const f = getServiceFreshness(s, { sources, referenceDate, referenceTimestamp });
        return !f.isStale;
      });

      byCategory[cat.id] = {
        total: matches.length,
        usable: usableMatches.length,
        current: currentMatches.length,
      };

      if (usableMatches.length === 0) {
        missingCategories.push(cat);
      } else if (currentMatches.length === 0) {
        staleOnlyCategories.push(cat);
      }
    }

    let coverageStatus = 'covered';
    if (districtServices.length === 0 || missingCategories.length === categories.length) {
      coverageStatus = 'gap';
    } else if (missingCategories.length > 0 || staleOnlyCategories.length > 0) {
      coverageStatus = 'partial';
    }

    return {
      district,
      totalListings: districtServices.length,
      byCategory,
      missingCategories,
      staleOnlyCategories,
      coverageStatus,
    };
  });
}

/**
 * Filters support services by query, jurisdiction, category, status, freshness,
 * accessibility flags, duplicates-only, and published access rule availability.
 */
export function filterServices(
  services = [],
  filters = {},
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = NAVIGATOR_META.referenceDate,
    referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
    duplicateServiceIds = null,
  } = {},
) {
  const query = String(filters.query || '').trim().toLowerCase();
  const stateId = filters.stateId || 'all';
  const districtId = filters.districtId || 'all';
  const category = filters.category || 'all';
  const status = filters.status || 'all';
  const freshnessFilter = filters.freshness || 'all';
  const requireRamp = Boolean(filters.requireRamp);
  const requireAccessibleToilet = Boolean(filters.requireAccessibleToilet);
  const requireWater = Boolean(filters.requireWater);
  const requireWomenFamilyZone = Boolean(filters.requireWomenFamilyZone);
  const duplicatesOnly = Boolean(filters.duplicatesOnly);

  const dupIds = duplicateServiceIds || detectDuplicateLocations(services).duplicateServiceIds;

  return services.filter((svc) => {
    if (stateId !== 'all' && svc.stateId !== stateId) return false;
    if (districtId !== 'all' && svc.districtId !== districtId) return false;
    if (category !== 'all' && svc.category !== category) return false;
    if (status !== 'all' && svc.status !== status) return false;
    if (duplicatesOnly && !dupIds.has(svc.id)) return false;

    if (requireRamp && svc.accessibility?.stepFreeRamp !== 'yes') return false;
    if (requireAccessibleToilet && svc.accessibility?.accessibleToilet !== 'yes') return false;
    if (requireWater && svc.facilities?.drinkingWater !== 'yes') return false;
    if (requireWomenFamilyZone && svc.accessibility?.womenAndFamilyZone !== 'yes') return false;

    if (freshnessFilter !== 'all') {
      const f = getServiceFreshness(svc, { sources, referenceDate, referenceTimestamp });
      if (freshnessFilter === 'fresh' && f.isStale) return false;
      if (freshnessFilter === 'stale' && !f.isStale) return false;
      if (freshnessFilter === 'needs_attention' && !f.needsAttention) return false;
    }

    if (query) {
      const haystack = [
        svc.name,
        svc.wardLabel,
        svc.category,
        svc.districtId,
        svc.stateId,
        svc.operatorLabel,
        svc.publishedAccessRule,
        svc.availabilityNote,
        svc.accessibility?.notes,
        svc.facilities?.notes,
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
 * Deterministic sorting prioritising usable active listings first.
 */
export function sortServices(
  services = [],
  sortBy = 'status_priority',
  {
    sources = OFFICIAL_SOURCES,
    referenceDate = NAVIGATOR_META.referenceDate,
    referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
  } = {},
) {
  const rank = {
    active: 1,
    incomplete: 2,
    stale: 3,
    unavailable: 4,
    closed_reported: 5,
  };
  const copy = [...services];
  copy.sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'freshness') {
      const fa = getServiceFreshness(a, { sources, referenceDate, referenceTimestamp });
      const fb = getServiceFreshness(b, { sources, referenceDate, referenceTimestamp });
      return (fa.ageDays ?? 99999) - (fb.ageDays ?? 99999) || a.name.localeCompare(b.name);
    }
    const ra = rank[a.status] ?? 9;
    const rb = rank[b.status] ?? 9;
    return ra - rb || a.name.localeCompare(b.name);
  });
  return copy;
}

/**
 * Dataset-level integrity & status audit metrics for banners and tests.
 */
export function buildDatasetAudit(
  services = [],
  sources = OFFICIAL_SOURCES,
  districts = DISTRICTS,
  {
    referenceDate = NAVIGATOR_META.referenceDate,
    referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
  } = {},
) {
  const duplicates = detectDuplicateLocations(services);
  const coverage = analyzeDistrictCoverage(services, districts, SERVICE_CATEGORIES, {
    sources,
    referenceDate,
    referenceTimestamp,
  });

  let staleServiceCount = 0;
  let unavailableServiceCount = 0;
  let closedReportedCount = 0;
  let staleSourceCount = 0;

  for (const svc of services) {
    const f = getServiceFreshness(svc, { sources, referenceDate, referenceTimestamp });
    if (f.isStale) staleServiceCount += 1;
    if (svc.status === 'unavailable') unavailableServiceCount += 1;
    if (svc.status === 'closed_reported') closedReportedCount += 1;
  }

  for (const src of sources) {
    const sf = evaluateDateFreshness(src.lastVerifiedAt, {
      referenceDate,
      agingAfterDays: Math.floor((src.freshnessSlaDays || NAVIGATOR_META.policyStaleAfterDays) / 2),
      staleAfterDays: src.freshnessSlaDays || NAVIGATOR_META.policyStaleAfterDays,
    });
    if (sf.state === 'stale' || sf.state === 'unknown') staleSourceCount += 1;
  }

  return {
    totalServices: services.length,
    totalSources: sources.length,
    staleServiceCount,
    unavailableServiceCount,
    closedReportedCount,
    staleSourceCount,
    duplicateClusterCount: duplicates.duplicateClusterCount,
    duplicateClusters: duplicates.clusters,
    duplicateServiceIds: duplicates.duplicateServiceIds,
    coverage,
    coverageGapDistrictCount: coverage.filter((c) => c.coverageStatus !== 'covered').length,
    zeroListingDistrictCount: coverage.filter((c) => c.coverageStatus === 'gap').length,
  };
}

/**
 * Builds a privacy-redacted local report packet for inaccessible or closed
 * locations. Explicitly never claims submission to a government server.
 */
export function buildIssueReportPacket(draft = {}, service = null, sources = OFFICIAL_SOURCES) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const handoffIds = new Set(['cpgrams-main', 'sachet-ndma', ...(service?.sourceIds || [])]);
  const recommendedOfficialChannels = [...handoffIds]
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => ({
      title: s.title,
      jurisdiction: s.jurisdiction,
      url: safeOfficialUrl(s.url),
    }));

  const payload = {
    packetType: 'LOCAL_SUPPORT_LOCATION_REPORT_DRAFT',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
    generatedAt: NAVIGATOR_META.referenceDate,
    serviceId: service?.id || draft.serviceId || '',
    serviceName: service?.name || 'Unspecified location',
    districtId: service?.districtId || '',
    issueType: redactReportText(draft.issueType || '', { max: 60, multiline: false }),
    observedDate: draft.observedDate || NAVIGATOR_META.referenceDate,
    referenceIdMasked: maskReferenceId(draft.referenceId || ''),
    description: redactReportText(draft.description || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(draft.evidenceUrl || ''),
    recommendedOfficialChannels,
    disclaimer:
      'Prepared locally in your browser with automatic personal-data redaction. Civic Help Setu has NOT transmitted or verified this report.',
  };

  return {
    ...payload,
    checksum: fnv1aChecksum(JSON.stringify(payload)),
  };
}

/**
 * Generates a compact plain-text brief suitable for SMS/print/low-bandwidth copy.
 */
export function buildPlainTextSummary(
  service,
  sources = OFFICIAL_SOURCES,
  {
    referenceDate = NAVIGATOR_META.referenceDate,
    referenceTimestamp = NAVIGATOR_META.referenceTimestamp,
  } = {},
) {
  const freshness = getServiceFreshness(service, { sources, referenceDate, referenceTimestamp });
  const accessRule = buildAccessRuleDisplay(service, sources);
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const lines = [
    `Service: ${service.name}`,
    `Category: ${service.category}`,
    `District: ${service.districtId} (${service.wardLabel})`,
    `Data provenance: Illustrative sample listing (not live status)`,
    `Last verified: ${service.lastVerifiedAt || 'Unavailable'} (${freshness.label})`,
    `Availability updated: ${service.availabilityUpdatedAt || 'Unavailable'} (${freshness.availability.label})`,
    `Access rule: ${accessRule.text}`,
    `Accessibility: ramp=${service.accessibility?.stepFreeRamp || 'not_published'}, accessible toilet=${service.accessibility?.accessibleToilet || 'not_published'}, women/family zone=${service.accessibility?.womenAndFamilyZone || 'not_published'}`,
    `Facilities: water=${service.facilities?.drinkingWater || 'not_published'}, toilets=${service.facilities?.sanitationToilets || 'not_published'}, meals=${service.facilities?.cookedMeals || 'not_published'}, document desk=${service.facilities?.documentDesk || 'not_published'}`,
    'Official sources:',
    ...(service.sourceIds || []).map((id) => {
      const s = sourceMap.get(id);
      return s
        ? `- ${s.title} (${s.jurisdiction}, verified ${s.lastVerifiedAt}): ${safeOfficialUrl(s.url)}`
        : `- ${id}`;
    }),
    'Reminder: No ID or proof is required merely to browse. Confirm live opening status through official portals.',
  ];
  return lines.join('\n');
}
