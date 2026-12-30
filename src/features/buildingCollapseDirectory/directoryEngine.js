/**
 * @file directoryEngine.js
 * @description Pure domain logic for Issue #8036:
 * - Staleness evaluation for rapidly changing relief desks and temporary shelters
 * - Duplicate listing detection (exact ID, phone, URL, fuzzy name, cross-tier official vs lead)
 * - Filtering, sorting, and separate confirmed-vs-lead summaries
 * - Low-bandwidth plain-text, CSV (CWE-1236 safe), and JSON contact-sheet generators
 */

import {
  CATEGORY_LABEL_MAP,
  CATALOG_VERSION,
  STALENESS_THRESHOLDS_DAYS,
  isValidIsoDate,
  normalizeReferenceDate,
} from './schema.js';
import { escapeCsvCell, toSafeExportRecord } from './privacy.js';
import { SAFETY_AND_PRIVACY_RULES } from './catalog.js';

const SHARED_ROUTING_SHORTCODES = new Set(['112', '1070', '1077', '108', '101', '1098', '181']);

const STOP_WORDS = new Set([
  'the',
  'of',
  'and',
  'for',
  'in',
  'at',
  'to',
  'a',
  'an',
  'on',
  'via',
  'india',
  'official',
  'portal',
  'desk',
  'room',
  'control',
  'helpline',
  'service',
  'services',
  'relief',
  'emergency',
  'center',
  'centre',
]);

function utcDateMs(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Evaluates freshness and staleness of a directory record or community lead.
 *
 * @param {object} record
 * @param {string|Date} [referenceDate]
 * @returns {{
 *   status: 'fresh'|'aging'|'stale'|'unavailable'|'unverified_date',
 *   label: string,
 *   ageDays: number|null,
 *   isStale: boolean,
 *   isAging: boolean,
 *   isUnavailable: boolean,
 *   thresholdDays: { aging: number, stale: number }|null,
 *   reason: string
 * }}
 */
export function evaluateRecordFreshness(record, referenceDate) {
  const refDate = normalizeReferenceDate(referenceDate);

  if (!record || typeof record !== 'object') {
    return {
      status: 'unavailable',
      label: 'Unavailable record',
      ageDays: null,
      isStale: false,
      isAging: false,
      isUnavailable: true,
      thresholdDays: null,
      reason: 'Record payload is missing or invalid.',
    };
  }

  const thresholdKey =
    record.tier === 'community_lead'
      ? 'community_lead'
      : record.verificationStatus === 'outdated'
        ? 'historical_reference'
        : STALENESS_THRESHOLDS_DAYS[record.category]
          ? record.category
          : 'relief_desk';
  const threshold = STALENESS_THRESHOLDS_DAYS[thresholdKey];

  if (record.locationStatus === 'relocated') {
    return {
      status: 'stale',
      label: 'Relocated — old site inactive',
      ageDays: isValidIsoDate(record.lastVerifiedDate)
        ? Math.round((utcDateMs(refDate) - utcDateMs(record.lastVerifiedDate)) / 86400000)
        : null,
      isStale: true,
      isAging: false,
      isUnavailable: false,
      thresholdDays: threshold,
      reason: 'This relief location was marked relocated. Confirm the new site before travelling.',
    };
  }

  if (record.locationStatus === 'closed') {
    return {
      status: 'stale',
      label: 'Closed — do not travel',
      ageDays: isValidIsoDate(record.lastVerifiedDate)
        ? Math.round((utcDateMs(refDate) - utcDateMs(record.lastVerifiedDate)) / 86400000)
        : null,
      isStale: true,
      isAging: false,
      isUnavailable: false,
      thresholdDays: threshold,
      reason: 'This relief desk or shelter is marked closed or inactive.',
    };
  }

  if (record.verificationStatus === 'unavailable' || record.locationStatus === 'not_indexed_live') {
    return {
      status: 'unavailable',
      label: 'Live source unavailable',
      ageDays: null,
      isStale: false,
      isAging: false,
      isUnavailable: true,
      thresholdDays: threshold,
      reason: 'No verified live feed or HTTPS official URL is available. Confirm directly via 112, 1070, or 1077.',
    };
  }

  if (!record.lastVerifiedDate || !isValidIsoDate(record.lastVerifiedDate)) {
    return {
      status: 'unverified_date',
      label: 'Verification date missing',
      ageDays: null,
      isStale: true,
      isAging: false,
      isUnavailable: true,
      thresholdDays: threshold,
      reason: 'No valid last-verified date is recorded. Do not rely on this entry without confirming.',
    };
  }

  const ageDays = Math.round((utcDateMs(refDate) - utcDateMs(record.lastVerifiedDate)) / 86400000);

  if (ageDays < 0) {
    return {
      status: 'unverified_date',
      label: 'Invalid future date',
      ageDays,
      isStale: true,
      isAging: false,
      isUnavailable: true,
      thresholdDays: threshold,
      reason: `Recorded date (${record.lastVerifiedDate}) is after reference date (${refDate}).`,
    };
  }

  if (record.verificationStatus === 'outdated') {
    return {
      status: 'stale',
      label: `Outdated reference (${ageDays}d old)`,
      ageDays,
      isStale: true,
      isAging: false,
      isUnavailable: false,
      thresholdDays: threshold,
      reason: 'Marked superseded/outdated. Retained visibly so older brochures are not mistaken for current rules.',
    };
  }

  if (ageDays > threshold.stale) {
    return {
      status: 'stale',
      label: `Stale (${ageDays}d old — threshold ${threshold.stale}d)`,
      ageDays,
      isStale: true,
      isAging: false,
      isUnavailable: false,
      thresholdDays: threshold,
      reason: `Last checked ${ageDays} day${ageDays === 1 ? '' : 's'} ago, past the ${threshold.stale}-day threshold for ${record.tier === 'community_lead' ? 'community leads' : (CATEGORY_LABEL_MAP[record.category] || 'this category').toLowerCase()}.`,
    };
  }

  if (ageDays > threshold.aging) {
    return {
      status: 'aging',
      label: `Aging (${ageDays}d old — re-verify soon)`,
      ageDays,
      isStale: false,
      isAging: true,
      isUnavailable: false,
      thresholdDays: threshold,
      reason: `Last checked ${ageDays} day${ageDays === 1 ? '' : 's'} ago; approaching the ${threshold.stale}-day staleness threshold.`,
    };
  }

  return {
    status: 'fresh',
    label: ageDays === 0 ? 'Checked today' : `Fresh (${ageDays}d old)`,
    ageDays,
    isStale: false,
    isAging: false,
    isUnavailable: false,
    thresholdDays: threshold,
    reason: `Within the ${threshold.aging}-day re-verification window.`,
  };
}

/**
 * Normalizes a name string for duplicate detection.
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeNameKey(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token))
    .join(' ');
}

function normalizePhoneKey(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length > 5 && digits.startsWith('0')) return digits.replace(/^0+/, '');
  return digits;
}

function normalizeUrlKey(value) {
  if (!value || typeof value !== 'string') return '';
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${host}${path}`;
  } catch {
    return '';
  }
}

function tokenJaccard(a, b) {
  const setA = new Set(a.split(' ').filter(Boolean));
  const setB = new Set(b.split(' ').filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function statesOverlap(a, b) {
  const sa = Array.isArray(a?.stateCodes) && a.stateCodes.length ? a.stateCodes : ['OTHER'];
  const sb = Array.isArray(b?.stateCodes) && b.stateCodes.length ? b.stateCodes : ['OTHER'];
  if (sa.includes('ALL') || sb.includes('ALL')) return true;
  return sa.some((code) => sb.includes(code));
}

function isLeadRecord(record) {
  return record?.tier === 'community_lead' || record?.isUserSubmitted === true;
}

/**
 * Detects duplicate or overlapping listings across official records and community leads.
 * - Exact duplicate ID
 * - Exact normalized non-shortcode phone match
 * - Exact normalized name + category + overlapping jurisdiction
 * - Fuzzy name token similarity (>= 0.75) within same category & overlapping jurisdiction
 * - Cross-tier match (community lead duplicating an official service)
 * - Exact URL + same category when both entries share similar normalized names or lead-vs-official
 *
 * @param {Array<object>} records
 * @returns {{
 *   groups: Array<{
 *     id: string,
 *     primaryId: string,
 *     duplicateIds: string[],
 *     matchReasons: string[],
 *     isCrossTier: boolean
 *   }>,
 *   flagsByRecordId: Record<string, {
 *     isDuplicate: boolean,
 *     isCrossTier: boolean,
 *     matches: Array<{ withId: string, withName: string, withTier: string, reasons: string[], isCrossTier: boolean }>
 *   }>,
 *   duplicatePairCount: number
 * }}
 */
export function detectDuplicateListings(records = []) {
  const list = Array.isArray(records) ? records.filter((r) => r && typeof r === 'object') : [];
  const flagsByRecordId = {};
  const groups = [];
  let duplicatePairCount = 0;

  const ensureFlag = (id) => {
    if (!flagsByRecordId[id]) {
      flagsByRecordId[id] = { isDuplicate: false, isCrossTier: false, matches: [] };
    }
    return flagsByRecordId[id];
  };

  for (let i = 0; i < list.length; i += 1) {
    const a = list[i];
    const nameA = normalizeNameKey(a.name);
    const urlA = normalizeUrlKey(a.sourceUrl);
    const phonesA = (Array.isArray(a.phones) ? a.phones : [])
      .map(normalizePhoneKey)
      .filter((p) => p && !SHARED_ROUTING_SHORTCODES.has(p));

    for (let j = i + 1; j < list.length; j += 1) {
      const b = list[j];
      const reasons = [];
      const crossTier = isLeadRecord(a) !== isLeadRecord(b);

      if (a.id && b.id && a.id === b.id) {
        reasons.push('Exact duplicate record ID');
      }

      const phonesB = (Array.isArray(b.phones) ? b.phones : [])
        .map(normalizePhoneKey)
        .filter((p) => p && !SHARED_ROUTING_SHORTCODES.has(p));
      const sharedPhone = phonesA.find((p) => phonesB.includes(p));
      if (sharedPhone) {
        reasons.push(`Matching phone number (${sharedPhone})`);
      }

      const nameB = normalizeNameKey(b.name);
      const sameCategory = a.category === b.category;
      const overlapState = statesOverlap(a, b);
      const similarity = tokenJaccard(nameA, nameB);

      if (sameCategory && overlapState && nameA && nameB && nameA === nameB) {
        reasons.push('Identical normalized name in same category and jurisdiction');
      } else if (sameCategory && overlapState && similarity >= 0.75) {
        reasons.push(`Similar listing name (${Math.round(similarity * 100)}% token overlap)`);
      }

      const urlB = normalizeUrlKey(b.sourceUrl);
      if (urlA && urlB && urlA === urlB && sameCategory && (crossTier || similarity >= 0.5)) {
        reasons.push('Same source URL and category');
      }

      if (reasons.length > 0) {
        duplicatePairCount += 1;
        const primary = isLeadRecord(a) && !isLeadRecord(b) ? b : a;
        const duplicate = primary === a ? b : a;
        const keyA = a.id || `idx-${i}`;
        const keyB = b.id || `idx-${j}`;

        groups.push({
          id: `dup-${primary.id || i}-${duplicate.id || j}`,
          primaryId: primary.id || '',
          duplicateIds: [duplicate.id || ''],
          matchReasons: reasons,
          isCrossTier: crossTier,
        });

        const flagA = ensureFlag(keyA);
        flagA.isDuplicate = true;
        flagA.isCrossTier = flagA.isCrossTier || crossTier;
        flagA.matches.push({
          withId: keyB,
          withName: String(b.name || 'Unnamed listing'),
          withTier: b.tier || 'unknown',
          reasons,
          isCrossTier: crossTier,
        });

        const flagB = ensureFlag(keyB);
        flagB.isDuplicate = true;
        flagB.isCrossTier = flagB.isCrossTier || crossTier;
        flagB.matches.push({
          withId: keyA,
          withName: String(a.name || 'Unnamed listing'),
          withTier: a.tier || 'unknown',
          reasons,
          isCrossTier: crossTier,
        });
      }
    }
  }

  return { groups, flagsByRecordId, duplicatePairCount };
}

/**
 * Enriches records with freshness evaluation and duplicate flags without mutating inputs.
 *
 * @param {Array<object>} officialRecords
 * @param {Array<object>} communityLeads
 * @param {{ referenceDate?: string|Date }} [options]
 */
export function buildDirectoryViewModel(
  officialRecords = [],
  communityLeads = [],
  { referenceDate } = {}
) {
  const refDate = normalizeReferenceDate(referenceDate);
  const officialList = Array.isArray(officialRecords) ? officialRecords : [];
  const leadList = Array.isArray(communityLeads) ? communityLeads : [];
  const duplicateReport = detectDuplicateListings([...officialList, ...leadList]);

  const enrich = (record) => {
    const freshness = evaluateRecordFreshness(record, refDate);
    const duplicate = duplicateReport.flagsByRecordId[record.id] || {
      isDuplicate: false,
      isCrossTier: false,
      matches: [],
    };
    const exportWarningParts = [];
    if (freshness.isStale) exportWarningParts.push(`STALE: ${freshness.label}`);
    if (freshness.isUnavailable) exportWarningParts.push('UNAVAILABLE SOURCE — confirm locally');
    if (duplicate.isDuplicate) exportWarningParts.push('POSSIBLE DUPLICATE — verify before relying');

    return {
      ...record,
      freshness,
      duplicate,
      exportWarning: exportWarningParts.join(' | '),
    };
  };

  const official = officialList.map(enrich);
  const leads = leadList.map(enrich);

  const summary = {
    officialConfirmedCount: official.filter((r) => r.tier === 'official_confirmed').length,
    officialRoutingCount: official.filter((r) => r.tier === 'official_routing_guidance').length,
    officialTotalCount: official.length,
    staleOfficialCount: official.filter((r) => r.freshness.isStale).length,
    unavailableOfficialCount: official.filter((r) => r.freshness.isUnavailable).length,
    communityLeadCount: leads.length,
    staleLeadCount: leads.filter((r) => r.freshness.isStale).length,
    duplicateConflictCount: duplicateReport.duplicatePairCount,
    referenceDate: refDate,
  };

  return {
    official,
    leads,
    duplicateReport,
    summary,
  };
}

/**
 * Filters enriched records by category, state code, freshness status, and text query.
 * @param {Array<object>} records
 * @param {{ category?: string, stateCode?: string, freshness?: string, query?: string }} [filters]
 * @returns {Array<object>}
 */
export function filterDirectoryRecords(records = [], filters = {}) {
  const {
    category = 'all',
    stateCode = 'ALL',
    freshness = 'all',
    query = '',
  } = filters;
  const q = String(query ?? '').trim().toLowerCase();

  return records.filter((record) => {
    if (category && category !== 'all' && record.category !== category) {
      return false;
    }

    if (stateCode && stateCode !== 'ALL') {
      const codes = Array.isArray(record.stateCodes) ? record.stateCodes : ['ALL'];
      const matchesState = codes.includes('ALL') || codes.includes(stateCode);
      if (!matchesState) return false;
    }

    if (freshness === 'fresh' && record.freshness?.status !== 'fresh') {
      return false;
    }
    if (
      freshness === 'aging_or_stale' &&
      record.freshness?.status !== 'aging' &&
      record.freshness?.status !== 'stale'
    ) {
      return false;
    }
    if (
      freshness === 'unavailable' &&
      !record.freshness?.isUnavailable &&
      record.verificationStatus !== 'unavailable'
    ) {
      return false;
    }

    if (q) {
      const haystack = [
        record.name,
        record.serviceDescription,
        record.jurisdiction,
        record.areaHint,
        record.issuingAuthority,
        record.sourceLabel,
        CATEGORY_LABEL_MAP[record.category],
        ...(Array.isArray(record.phones) ? record.phones : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Builds a low-bandwidth, offline-friendly plain-text contact sheet (.txt).
 */
export function buildPlainTextContactSheet({
  officialRecords = [],
  communityLeads = [],
  includeCommunityLeads = false,
  referenceDate,
  catalogVersion = CATALOG_VERSION,
} = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const safeOfficial = officialRecords
    .map((r) => toSafeExportRecord(r, { allowCommunityLeads: false }))
    .filter(Boolean);
  const safeLeads = includeCommunityLeads
    ? communityLeads
        .map((r) => toSafeExportRecord(r, { allowCommunityLeads: true }))
        .filter(Boolean)
    : [];

  const lines = [
    'BUILDING COLLAPSE PUBLIC ASSISTANCE & RELIEF COORDINATION — CONTACT SHEET',
    `Source: Civic Help Setu (independent info aid, NOT a government service)`,
    `Catalog version: ${catalogVersion} | Prepared on: ${refDate}`,
    '',
    'IMMEDIATE EMERGENCY NUMBERS (PAN-INDIA):',
    '  112   - ERSS All-in-One (Police, Fire, Ambulance, Rescue)',
    '  108   - Emergency Medical & Ambulance (where active)',
    '  101   - Fire & Rescue (being integrated into 112)',
    '  1070  - State Disaster Control Room (SDMA / SEOC)',
    '  1077  - District Disaster Control Room (DDMA / DEOC)',
    '  1098  - Child Helpline (Mission Vatsalya)',
    '  181   - Women Helpline',
    '  14567 - Elder Line (8 AM - 8 PM)',
    '  14416 - Tele-MANAS Mental Health Support (24x7)',
    '',
    'SAFETY & PRIVACY RULES:',
    ...SAFETY_AND_PRIVACY_RULES.map((rule) => `  - ${rule.title}: ${rule.detail}`),
    '',
    `CONFIRMED OFFICIAL SERVICES & ROUTING GUIDANCE (${safeOfficial.length}):`,
    '----------------------------------------------------------------',
  ];

  for (const item of safeOfficial) {
    lines.push(`${item.name}`);
    lines.push(`  Tier: ${item.tier} | Category: ${CATEGORY_LABEL_MAP[item.category] || item.category}`);
    lines.push(`  Jurisdiction: ${item.jurisdiction}`);
    lines.push(`  Authority: ${item.issuingAuthority}`);
    lines.push(`  Phone(s): ${item.phones.length ? item.phones.join(', ') : 'None listed — confirm locally'}`);
    if (item.email) lines.push(`  Email: ${item.email}`);
    lines.push(`  Source URL: ${item.sourceUrl}`);
    lines.push(`  Last Verified: ${item.lastVerifiedDate} | Status: ${item.freshnessStatus} / ${item.locationStatus}`);
    if (item.warning) lines.push(`  WARNING: ${item.warning}`);
    lines.push('');
  }

  if (includeCommunityLeads) {
    lines.push(`UNVERIFIED COMMUNITY-SUBMITTED LEADS (${safeLeads.length}) — NOT OFFICIAL:`);
    lines.push('----------------------------------------------------------------');
    if (safeLeads.length === 0) {
      lines.push('  (No local community leads included.)');
    } else {
      for (const lead of safeLeads) {
        lines.push(`${lead.name}`);
        lines.push(`  Category: ${CATEGORY_LABEL_MAP[lead.category] || lead.category} | Jurisdiction: ${lead.jurisdiction}`);
        lines.push(`  Phone(s): ${lead.phones.length ? lead.phones.join(', ') : 'None provided'}`);
        lines.push(`  Source URL: ${lead.sourceUrl}`);
        lines.push(`  Last Checked: ${lead.lastVerifiedDate} | Status: ${lead.freshnessStatus} / ${lead.locationStatus}`);
        if (lead.warning) lines.push(`  WARNING: ${lead.warning}`);
        lines.push(`  Note: Confirm directly with 112 / 1070 / 1077 before travelling.`);
        lines.push('');
      }
    }
  } else {
    lines.push('NOTE: Community-submitted unverified leads are excluded from this sheet by default.');
  }

  return lines.join('\n');
}

/**
 * Builds a CWE-1236 formula-injection-safe CSV contact sheet.
 */
export function buildCsvContactSheet({
  officialRecords = [],
  communityLeads = [],
  includeCommunityLeads = false,
} = {}) {
  const headers = [
    'id',
    'tier',
    'category',
    'name',
    'issuing_authority',
    'jurisdiction',
    'phones',
    'email',
    'source_url',
    'last_verified_date',
    'freshness_status',
    'location_status',
    'verification_status',
    'warning',
  ];

  const rows = [
    ...officialRecords.map((r) => toSafeExportRecord(r, { allowCommunityLeads: false })),
    ...(includeCommunityLeads
      ? communityLeads.map((r) => toSafeExportRecord(r, { allowCommunityLeads: true }))
      : []),
  ].filter(Boolean);

  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.tier,
        row.category,
        row.name,
        row.issuingAuthority,
        row.jurisdiction,
        row.phones.join(' | '),
        row.email,
        row.sourceUrl,
        row.lastVerifiedDate,
        row.freshnessStatus,
        row.locationStatus,
        row.verificationStatus,
        row.warning,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

/**
 * Builds a privacy-safe JSON metadata snapshot.
 */
export function buildJsonContactSheet({
  officialRecords = [],
  communityLeads = [],
  includeCommunityLeads = false,
  referenceDate,
  catalogVersion = CATALOG_VERSION,
} = {}) {
  const refDate = normalizeReferenceDate(referenceDate);
  const official = officialRecords
    .map((r) => toSafeExportRecord(r, { allowCommunityLeads: false }))
    .filter(Boolean);
  const leads = includeCommunityLeads
    ? communityLeads
        .map((r) => toSafeExportRecord(r, { allowCommunityLeads: true }))
        .filter(Boolean)
    : [];

  return JSON.stringify(
    {
      schema: 'civic-help-setu.building-collapse-directory.v1',
      catalogVersion,
      preparedOn: refDate,
      isGovernmentService: false,
      includesUnverifiedCommunityLeads: Boolean(includeCommunityLeads),
      notice:
        'Verify active shelters, relief desks, and hospital availability directly via 112, 1070, or 1077. Never publish victim identities or unverified casualty counts.',
      officialRecords: official,
      communityLeads: leads,
    },
    null,
    2
  );
}
