/**
 * Pure domain logic for the Critical Public Infrastructure Emergency Outage
 * Escalation Planner (#8048).
 *
 * Covers:
 * - Source freshness & unavailable-source evaluation
 * - Authority routing (municipal / utility / district), cross-agency handoffs,
 *   and incomplete-jurisdiction safe fallbacks
 * - Official-timeline-only guard (no invented SLAs or contacts)
 * - Duplicate report detection (category + jurisdiction + facility window or
 *   masked reference match)
 * - Evidence checklist progress, local-only packet builder & printable brief
 */

import {
  AUTHORITY_TIERS,
  INFRASTRUCTURE_CATEGORIES,
  JURISDICTION_RECORDS,
  OFFICIAL_SOURCES,
  PLANNER_META,
} from './catalog.js';
import { maskReferenceId, redactUserText, safeOfficialUrl } from './privacy.js';
import { getMissingJurisdictionFields, isValidIsoDate } from './schema.js';

const MS_PER_DAY = 86_400_000;

function toUtcMs(isoDate) {
  if (!isValidIsoDate(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Signed day count from `fromIso` to `toIso`. Returns null for invalid dates.
 */
export function daysBetweenIso(fromIso, toIso) {
  const start = toUtcMs(fromIso);
  const end = toUtcMs(toIso);
  if (start === null || end === null) return null;
  return Math.round((end - start) / MS_PER_DAY);
}

/**
 * Evaluates freshness and availability of an official source record.
 */
export function evaluateSourceFreshness(
  source = {},
  referenceDate = PLANNER_META.referenceDate,
  staleThresholdDays = PLANNER_META.staleSourceDays,
) {
  if (source.sourceStatus === 'unavailable') {
    return {
      state: 'unavailable',
      ageDays: daysBetweenIso(source.lastVerified, referenceDate),
      label: 'Source unavailable',
      note: 'This source or live feed is currently unreachable. Use the verified fallback official portals instead.',
    };
  }

  const ageDays = daysBetweenIso(source.lastVerified, referenceDate);
  if (ageDays === null) {
    return {
      state: 'invalid_date',
      ageDays: null,
      label: 'Invalid date',
      note: 'Verification date is missing or invalid. Do not rely on this entry until re-verified.',
    };
  }

  if (source.sourceStatus === 'stale' || ageDays > staleThresholdDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d old)`,
      note: `Last verified ${ageDays} days ago (exceeds ${staleThresholdDays}-day limit). Re-check the live official portal.`,
    };
  }

  return {
    state: 'fresh',
    ageDays,
    label: ageDays <= 0 ? 'Verified today' : `Verified (${ageDays}d ago)`,
    note: `Last verified on ${source.lastVerified}.`,
  };
}

function getTierAuthorityLabel(tierId, jurisdiction) {
  if (!jurisdiction) return '';
  if (tierId === 'municipal') return jurisdiction.localBody || '';
  if (tierId === 'utility') return jurisdiction.utilityZone || '';
  if (tierId === 'district') return jurisdiction.districtAuthority || '';
  return '';
}

/**
 * Resolves responsible authority, cross-agency handoffs, incomplete
 * jurisdiction fallbacks, source freshness warnings, and verified official
 * timelines (never inventing unverified SLAs or contacts).
 */
export function resolveAuthorityRouting({
  categoryId,
  subCauseId,
  jurisdictionId,
  categories = INFRASTRUCTURE_CATEGORIES,
  jurisdictions = JURISDICTION_RECORDS,
  sources = OFFICIAL_SOURCES,
  referenceDate = PLANNER_META.referenceDate,
} = {}) {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const jurisdictionMap = new Map(jurisdictions.map((j) => [j.id, j]));
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  const tierMap = new Map(AUTHORITY_TIERS.map((t) => [t.id, t]));

  const category = categoryMap.get(categoryId) || categories[0] || null;
  const subCause =
    (category?.subCauses || []).find((sc) => sc.id === subCauseId) ||
    category?.subCauses?.[0] ||
    null;
  const jurisdiction = jurisdictionMap.get(jurisdictionId) || null;

  const fallbackSourceIds = ['india-states', 'cpgrams', 'sachet'];
  const fallbackSources = fallbackSourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => ({
      id: s.id,
      title: s.title,
      url: safeOfficialUrl(s.url),
      jurisdiction: s.jurisdiction,
      lastVerified: s.lastVerified,
    }));

  if (!category || !subCause) {
    return {
      routingStatus: 'incomplete_jurisdiction',
      crossAgency: false,
      category: null,
      subCause: null,
      jurisdiction,
      missingFields: ['category', 'subCause'],
      primaryAuthority: null,
      supportingAuthorities: [],
      handoffTrigger: 'Select a valid infrastructure category and outage cause to resolve routing.',
      handoffSteps: [],
      linkedSources: [],
      sourceHealth: { hasStale: false, hasUnavailable: false, staleSources: [], unavailableSources: [] },
      noticeFreshness: { state: 'invalid_date', ageDays: null },
      verifiedTimelines: [],
      hasVerifiedRepairTimeline: false,
      timelineUncertaintyNote:
        'No verified timeline can be displayed until a valid category and jurisdiction are selected.',
      fallbackSources,
    };
  }

  const combinedSourceIds = Array.from(
    new Set([...(category.sourceIds || []), ...(jurisdiction?.sourceIds || [])]),
  );
  const linkedSources = combinedSourceIds
    .map((id) => sourceMap.get(id))
    .filter(Boolean)
    .map((s) => ({
      ...s,
      url: safeOfficialUrl(s.url),
      freshness: evaluateSourceFreshness(s, referenceDate),
    }));

  const staleSources = linkedSources.filter((s) => s.freshness.state === 'stale' || s.freshness.state === 'invalid_date');
  const unavailableSources = linkedSources.filter((s) => s.freshness.state === 'unavailable');

  const noticeAge = jurisdiction ? daysBetweenIso(jurisdiction.lastVerified, referenceDate) : null;
  const noticeFreshness = !jurisdiction
    ? { state: 'invalid_date', ageDays: null }
    : jurisdiction.recordStatus === 'unavailable'
      ? { state: 'unavailable', ageDays: noticeAge }
      : noticeAge === null
        ? { state: 'invalid_date', ageDays: null }
        : jurisdiction.recordStatus === 'stale' || noticeAge > PLANNER_META.staleNoticeDays
          ? { state: 'stale', ageDays: noticeAge }
          : { state: 'fresh', ageDays: noticeAge };

  // Only expose official timelines when explicitly backed by a fresh, available official source.
  const verifiedTimelines = linkedSources
    .filter(
      (s) =>
        s.hasVerifiedTimeline &&
        s.officialTimelineLabel &&
        s.freshness.state === 'fresh',
    )
    .map((s) => ({
      sourceId: s.id,
      title: s.title,
      url: s.url,
      jurisdiction: s.jurisdiction,
      lastVerified: s.lastVerified,
      timelineLabel: s.officialTimelineLabel,
    }));

  const timelineUncertaintyNote =
    'No single national emergency repair-hour SLA is published here for evacuation lighting, relief-site toilets, or damaged access ramps. Check your state/municipal citizen charter or SERC Standards of Performance before escalating.';

  const missingFields = jurisdiction
    ? getMissingJurisdictionFields(jurisdiction)
    : ['state', 'district', 'localBody', 'utilityZone', 'districtAuthority'];

  if (
    !jurisdiction ||
    jurisdiction.recordStatus === 'incomplete' ||
    missingFields.length > 0
  ) {
    return {
      routingStatus: 'incomplete_jurisdiction',
      crossAgency: false,
      category,
      subCause,
      jurisdiction,
      missingFields,
      primaryAuthority: null,
      supportingAuthorities: [],
      handoffTrigger:
        'Jurisdiction record is incomplete. Civic Help Setu will not invent a local desk, phone number, or repair deadline. Look up your district/ULB/utility via the official fallback directories below.',
      handoffSteps: [
        `Identify the missing jurisdiction details (${missingFields.join(', ')}).`,
        'Open the National Portal of India State & UT directory to locate the official municipal, utility, or DDMA portal.',
        'Keep your masked local reference and evidence checklist ready before contacting the verified official portal.',
      ],
      linkedSources,
      sourceHealth: {
        hasStale: staleSources.length > 0 || noticeFreshness.state === 'stale',
        hasUnavailable: unavailableSources.length > 0 || noticeFreshness.state === 'unavailable',
        staleSources,
        unavailableSources,
      },
      noticeFreshness,
      verifiedTimelines,
      hasVerifiedRepairTimeline: false,
      timelineUncertaintyNote,
      fallbackSources,
    };
  }

  const primaryTierMeta = tierMap.get(subCause.primaryTier);
  const primaryAuthority = {
    tierId: subCause.primaryTier,
    tierLabel: primaryTierMeta?.label || subCause.primaryTier,
    shortLabel: primaryTierMeta?.shortLabel || subCause.primaryTier,
    authorityName: getTierAuthorityLabel(subCause.primaryTier, jurisdiction),
    scope: primaryTierMeta?.scope || '',
  };

  const supportingAuthorities = (subCause.supportingTiers || [])
    .filter((tid) => tid !== subCause.primaryTier)
    .map((tid) => {
      const meta = tierMap.get(tid);
      return {
        tierId: tid,
        tierLabel: meta?.label || tid,
        shortLabel: meta?.shortLabel || tid,
        authorityName: getTierAuthorityLabel(tid, jurisdiction),
        scope: meta?.scope || '',
      };
    });

  return {
    routingStatus: subCause.crossAgency ? 'cross_agency' : 'resolved',
    crossAgency: Boolean(subCause.crossAgency),
    category,
    subCause,
    jurisdiction,
    missingFields: [],
    primaryAuthority,
    supportingAuthorities,
    handoffTrigger: subCause.handoffTrigger,
    handoffSteps: subCause.handoffSteps || [],
    linkedSources,
    sourceHealth: {
      hasStale: staleSources.length > 0 || noticeFreshness.state === 'stale',
      hasUnavailable: unavailableSources.length > 0 || noticeFreshness.state === 'unavailable',
      staleSources,
      unavailableSources,
    },
    noticeFreshness,
    verifiedTimelines,
    hasVerifiedRepairTimeline: false,
    timelineUncertaintyNote,
    fallbackSources,
  };
}

function normalizeLabel(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Checks whether a candidate outage report resembles an existing local report
 * (same category + jurisdiction + overlapping generic facility label within the
 * duplicate window, OR matching masked reference code suffix).
 */
export function detectDuplicateReports(
  candidate = {},
  existingReports = [],
  { duplicateWindowHours = PLANNER_META.duplicateWindowHours } = {},
) {
  const normFacility = normalizeLabel(candidate.facilityLabel);
  const candidateMasked = candidate.referenceId
    ? maskReferenceId(candidate.referenceId)
    : candidate.referenceIdMasked || '';
  const windowDays = Math.max(1, Math.ceil(duplicateWindowHours / 24));

  const matches = [];
  const reasonSet = new Set();

  for (const existing of existingReports) {
    if (!existing || existing.id === candidate.id) continue;
    const reasons = [];

    if (
      candidateMasked &&
      candidateMasked !== '••••' &&
      existing.referenceIdMasked &&
      existing.referenceIdMasked === candidateMasked
    ) {
      reasons.push('Matching masked reference suffix');
    }

    const sameCategory = candidate.categoryId && existing.categoryId === candidate.categoryId;
    const sameJurisdiction =
      candidate.jurisdictionId && existing.jurisdictionId === candidate.jurisdictionId;
    const existingFacility = normalizeLabel(existing.facilityLabel);

    const facilityOverlap =
      normFacility.length >= 4 &&
      existingFacility.length >= 4 &&
      (normFacility === existingFacility ||
        (normFacility.length >= 6 && existingFacility.includes(normFacility)) ||
        (existingFacility.length >= 6 && normFacility.includes(existingFacility)));

    if (sameCategory && sameJurisdiction && facilityOverlap) {
      const dayDiff = daysBetweenIso(existing.observedDate, candidate.observedDate);
      if (dayDiff === null || Math.abs(dayDiff) <= windowDays) {
        reasons.push(
          `Same category, jurisdiction, and location within ${duplicateWindowHours}-hour window`,
        );
      }
    }

    if (reasons.length > 0) {
      for (const r of reasons) reasonSet.add(r);
      matches.push({
        id: existing.id,
        facilityLabel: existing.facilityLabel,
        observedDate: existing.observedDate,
        referenceIdMasked: existing.referenceIdMasked,
        status: existing.status,
        reasons,
      });
    }
  }

  return {
    isPotentialDuplicate: matches.length > 0,
    matches,
    matchReasons: Array.from(reasonSet),
  };
}

/**
 * Computes completion progress for a category's evidence checklist.
 */
export function buildChecklistProgress(category, checkedIds = []) {
  const items = category?.evidenceChecklist || [];
  const checkedSet = new Set(checkedIds);
  const requiredItems = items.filter((item) => item.required);
  const completedRequired = requiredItems.filter((item) => checkedSet.has(item.id)).length;
  const completedTotal = items.filter((item) => checkedSet.has(item.id)).length;
  return {
    total: items.length,
    completedTotal,
    requiredTotal: requiredItems.length,
    completedRequired,
    allRequiredComplete: completedRequired === requiredItems.length,
  };
}

function computeSimpleChecksum(text = '') {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

/**
 * Builds a privacy-redacted local-only outage reference packet.
 */
export function buildOutagePacket(formState = {}, routing = null, { linkedDuplicateOf = '' } = {}) {
  const facilityLabel = redactUserText(formState.facilityLabel || '', { max: 160, multiline: false });
  const summary = redactUserText(formState.summary || '', { max: 1200, multiline: true });
  const referenceIdMasked = maskReferenceId(formState.referenceId || '');
  const evidenceUrl = safeOfficialUrl(formState.evidenceUrl || '');
  const createdAt = new Date().toISOString();
  const payloadForHash = [
    formState.categoryId || '',
    formState.subCauseId || '',
    formState.jurisdictionId || '',
    facilityLabel,
    formState.observedDate || '',
    String(formState.outageHours || ''),
    referenceIdMasked,
    summary,
  ].join('|');
  const checksum = computeSimpleChecksum(payloadForHash);

  return {
    id: `out-${checksum.toLowerCase()}-${Date.now().toString(36).slice(-4)}`,
    createdAt,
    categoryId: routing?.category?.id || formState.categoryId || '',
    categoryLabel: routing?.category?.label || '',
    subCauseId: routing?.subCause?.id || formState.subCauseId || '',
    jurisdictionId: routing?.jurisdiction?.id || formState.jurisdictionId || '',
    jurisdictionLabel: routing?.jurisdiction?.label || '',
    facilityLabel,
    observedDate: String(formState.observedDate || '').slice(0, 10),
    outageHours: Number(formState.outageHours) || 1,
    primaryAuthorityLabel: routing?.primaryAuthority
      ? `${routing.primaryAuthority.tierLabel}: ${routing.primaryAuthority.authorityName}`
      : 'Incomplete jurisdiction — verify official state/UT portal',
    crossAgency: Boolean(routing?.crossAgency),
    routingStatus: routing?.routingStatus || 'incomplete_jurisdiction',
    referenceIdMasked,
    linkedDuplicateOf: redactUserText(linkedDuplicateOf || '', { max: 64, multiline: false }),
    summary,
    evidenceUrl,
    checkedEvidenceIds: Array.isArray(formState.checkedEvidenceIds)
      ? [...formState.checkedEvidenceIds]
      : [],
    checksum,
    status: formState.referenceId ? 'logged_externally' : 'draft_local',
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };
}

/**
 * Generates a plain-text low-bandwidth printable brief (safe to copy offline).
 */
export function buildPrintableBrief(packet = {}, routing = null) {
  const lines = [
    'Civic Help Setu — Critical Infrastructure Outage Escalation Brief',
    'Status: LOCAL PLANNING DRAFT (NOT SUBMITTED TO ANY AUTHORITY)',
    `Integrity Check: ${packet.checksum || 'N/A'}`,
    `Category: ${packet.categoryLabel || routing?.category?.label || 'Not specified'}`,
    `Jurisdiction: ${packet.jurisdictionLabel || routing?.jurisdiction?.label || 'Incomplete'}`,
    `Location (generic): ${packet.facilityLabel || 'Not specified'}`,
    `Observed Date: ${packet.observedDate || 'Not specified'} (${packet.outageHours || 0} hours)`,
    `Masked Reference: ${packet.referenceIdMasked || 'None recorded'}`,
    `Primary Authority: ${packet.primaryAuthorityLabel || 'Verify via official state/UT directory'}`,
  ];

  if (routing?.crossAgency && routing.supportingAuthorities?.length > 0) {
    lines.push(
      `Cross-Agency Partners: ${routing.supportingAuthorities
        .map((a) => `${a.shortLabel} (${a.authorityName})`)
        .join('; ')}`,
    );
  }

  if (packet.linkedDuplicateOf) {
    lines.push(`Linked Duplicate Report ID: ${packet.linkedDuplicateOf}`);
  }

  lines.push(`Summary (redacted): ${packet.summary || 'None'}`);

  if (routing?.verifiedTimelines?.length > 0) {
    lines.push(
      `Verified Administrative Timeline: ${routing.verifiedTimelines
        .map((t) => `${t.title}: ${t.timelineLabel}`)
        .join(' | ')}`,
    );
  } else {
    lines.push(
      'Official Timeline: No single verified emergency repair-hour SLA published in this reference.',
    );
  }

  lines.push(
    'Reminder: For immediate danger, contact emergency services (112) or follow official SACHET alerts.',
  );
  return lines.join('\n');
}

/**
 * Filters jurisdiction coverage records for the Coverage Explorer tab.
 */
export function filterJurisdictions(
  jurisdictions = JURISDICTION_RECORDS,
  { query = '', status = 'all' } = {},
) {
  const normQuery = normalizeLabel(query);
  return jurisdictions.filter((record) => {
    if (status !== 'all') {
      const missing = getMissingJurisdictionFields(record);
      const effectiveStatus =
        missing.length > 0 ? 'incomplete' : record.recordStatus || 'verified';
      if (effectiveStatus !== status) return false;
    }
    if (!normQuery) return true;
    const haystack = normalizeLabel(
      `${record.label} ${record.state} ${record.district} ${record.localBody} ${record.utilityZone} ${record.districtAuthority} ${record.notes}`,
    );
    return haystack.includes(normQuery);
  });
}

/**
 * Summarizes dataset health metrics across sources and jurisdiction records.
 */
export function buildDatasetAudit(
  jurisdictions = JURISDICTION_RECORDS,
  sources = OFFICIAL_SOURCES,
  referenceDate = PLANNER_META.referenceDate,
) {
  let verifiedSources = 0;
  let staleSources = 0;
  let unavailableSources = 0;

  for (const s of sources) {
    const f = evaluateSourceFreshness(s, referenceDate);
    if (f.state === 'fresh') verifiedSources += 1;
    else if (f.state === 'unavailable') unavailableSources += 1;
    else staleSources += 1;
  }

  let incompleteJurisdictions = 0;
  let staleJurisdictions = 0;
  let unavailableJurisdictions = 0;

  for (const j of jurisdictions) {
    const missing = getMissingJurisdictionFields(j);
    if (j.recordStatus === 'incomplete' || missing.length > 0) incompleteJurisdictions += 1;
    else if (j.recordStatus === 'unavailable') unavailableJurisdictions += 1;
    else {
      const age = daysBetweenIso(j.lastVerified, referenceDate);
      if (j.recordStatus === 'stale' || (age !== null && age > PLANNER_META.staleNoticeDays)) {
        staleJurisdictions += 1;
      }
    }
  }

  return {
    totalSources: sources.length,
    verifiedSources,
    staleSources,
    unavailableSources,
    totalJurisdictions: jurisdictions.length,
    incompleteJurisdictions,
    staleJurisdictions,
    unavailableJurisdictions,
  };
}
