/**
 * @file engine.js
 * @description Deterministic civic routing (including unclear ownership),
 * approximate-location duplicate grouping, work-status staleness evaluation,
 * official-source freshness grading, and safe exports for Issue #8122.
 *
 * Zero network calls, zero fabricated SLAs, zero silent ownership guesses.
 */

import {
  FACILITY_CATEGORIES,
  FAULT_TYPES,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  OFFICIAL_STATUS_OPTIONS,
  OWNERSHIP_TIERS,
  TRACKER_META,
} from './sources.js';
import {
  escapeCsvCell,
  getSafeOfficialHref,
  redactTrackerText,
  stripUrlForSharing,
  toPublicSourceRecord,
} from './privacy.js';
import { isValidIsoDate, normalizeAssetRef } from './schema.js';

const DAY_MS = 86400000;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'near', 'next', 'road', 'street', 'lane', 'area',
  'from', 'with', 'that', 'this', 'side', 'outside', 'approach', 'gate',
  'ward', 'zone', 'stop', 'light', 'lights', 'pole', 'poles',
]);

export function getTodayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function daysBetweenIso(earlierIso, laterIso) {
  if (!isValidIsoDate(earlierIso) || !isValidIsoDate(laterIso)) return null;
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.floor((utc2 - utc1) / DAY_MS);
}

export function getJurisdictionById(id) {
  return (
    JURISDICTION_PROFILES.find((j) => j.id === id) ||
    JURISDICTION_PROFILES.find((j) => j.id === 'national_baseline')
  );
}

export function getFacilityById(id) {
  return (
    FACILITY_CATEGORIES.find((f) => f.id === id) ||
    FACILITY_CATEGORIES[0]
  );
}

export function getFaultById(id) {
  return FAULT_TYPES.find((f) => f.id === id) || FAULT_TYPES[0];
}

export function getOwnershipById(id) {
  return OWNERSHIP_TIERS.find((o) => o.id === id) || OWNERSHIP_TIERS[OWNERSHIP_TIERS.length - 1];
}

export function getStatusById(id) {
  return OFFICIAL_STATUS_OPTIONS.find((s) => s.id === id) || OFFICIAL_STATUS_OPTIONS[0];
}

/**
 * Evaluates official-source freshness honestly against referenceDate.
 * Never turns an `unavailable` or `conflicting` source into `verified`.
 */
export function evaluateSourceFreshness(source, referenceDate = TRACKER_META.defaultReferenceDate) {
  if (!source || typeof source !== 'object') {
    return { status: 'unavailable', ageDays: null, label: 'UNAVAILABLE', reason: 'Missing source record.' };
  }
  if (source.verificationStatus === 'unavailable' || !source.sourceUrl) {
    return {
      status: 'unavailable',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      label: 'UNAVAILABLE',
      reason: source.scopeNote || 'Live or verified source is currently unavailable.',
    };
  }
  if (source.verificationStatus === 'conflicting') {
    return {
      status: 'conflicting',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      label: 'CONFLICTING',
      reason: source.scopeNote || 'Multiple agencies or charters may apply; verify directly.',
    };
  }
  if (source.verificationStatus === 'incomplete') {
    return {
      status: 'incomplete',
      ageDays: daysBetweenIso(source.lastVerifiedDate, referenceDate),
      label: 'INCOMPLETE',
      reason: source.scopeNote || 'Coverage is partial; local details need confirmation.',
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedDate, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      status: 'stale',
      ageDays,
      label: 'UNVERIFIED DATE',
      reason: 'Last-verified date is missing or ahead of the reference date.',
    };
  }
  if (ageDays > TRACKER_META.sourceStaleThresholdDays) {
    return {
      status: 'stale',
      ageDays,
      label: 'STALE',
      reason: `Last verified ${ageDays} days ago (threshold: ${TRACKER_META.sourceStaleThresholdDays} days). Re-check the official portal before relying on it.`,
    };
  }
  if (ageDays > TRACKER_META.sourceAgingThresholdDays) {
    return {
      status: 'aging',
      ageDays,
      label: 'AGING',
      reason: `Last verified ${ageDays} days ago — confirm no recent portal change.`,
    };
  }
  return {
    status: 'verified',
    ageDays,
    label: 'VERIFIED',
    reason: `Last verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago.`,
  };
}

/**
 * Resolves responsible authority, uncertainty flags, escalation guidance, and
 * dated official sources — never inventing a deadline or guessing unclear
 * ownership.
 */
export function resolveRouting(input = {}, referenceDate = TRACKER_META.defaultReferenceDate) {
  const jurisdiction = getJurisdictionById(input.jurisdictionId);
  const facility = getFacilityById(input.facilityCategoryId);
  const fault = getFaultById(input.faultTypeId);
  const ownership = getOwnershipById(input.ownershipId);

  const ownershipUnclear =
    ownership.uncertain ||
    (facility.id === 'transit_stop' && ownership.id === 'municipal_ulb' && jurisdiction.splitOwnershipRisk === 'high') ||
    (jurisdiction.splitOwnershipRisk === 'high' && ownership.id === 'municipal_ulb');

  let primaryAuthority = ownership.authorityLabel;
  let primaryPortalUrl = getSafeOfficialHref(jurisdiction.officialPortalUrl);
  let primaryPortalLabel = `${jurisdiction.authorityName} official portal`;

  if (ownership.id === 'municipal_ulb') {
    primaryAuthority = jurisdiction.authorityName;
  } else if (ownership.id === 'transit_rail_authority') {
    primaryPortalUrl = 'https://railmadad.indianrailways.gov.in/';
    primaryPortalLabel = 'RailMadad (Indian Railways station complaints, helpline 139)';
  } else if (ownership.id === 'nhai_corridor') {
    primaryPortalUrl = 'https://nhai.gov.in/';
    primaryPortalLabel = 'NHAI official portal';
  } else if (ownership.id === 'shelter_ddma_nodal') {
    primaryPortalUrl = 'https://ndma.gov.in/';
    primaryPortalLabel = 'NDMA / coordinate locally with DDMA & shelter nodal officer';
  } else if (ownership.id === 'discom_utility') {
    primaryPortalUrl = 'https://powermin.gov.in/';
    primaryPortalLabel = 'Ministry of Power reference (confirm local DISCOM portal & 1912)';
  } else if (ownership.id === 'unknown_unclear') {
    primaryAuthority = 'Ownership unconfirmed — check likely agencies before escalating';
  }

  const candidateIds = new Set(jurisdiction.sourceIds);
  if (fault.lifeSafetyHazard) {
    candidateIds.add('src-erss-112');
    candidateIds.add('src-cea-safety');
  }
  if (facility.id === 'emergency_shelter' || facility.id === 'evacuation_corridor') {
    candidateIds.add('src-ndma-shelters');
    candidateIds.add('src-ndma-sachet');
  }
  if (facility.id === 'transit_stop' || ownership.id === 'transit_rail_authority') {
    candidateIds.add('src-railmadad');
  }
  if (ownership.id === 'nhai_corridor' || ownership.id === 'unknown_unclear') {
    candidateIds.add('src-nhai');
    candidateIds.add('src-morth');
  }
  if (jurisdiction.scope === 'incomplete') {
    candidateIds.add('src-unavailable-live-feed');
  }

  const sources = OFFICIAL_SOURCES.filter((s) => candidateIds.has(s.id)).map((s) => ({
    ...s,
    freshness: evaluateSourceFreshness(s, referenceDate),
  }));

  const ownershipVerificationSteps = ownershipUnclear
    ? [
        'Check any painted stencil code, agency logo, or km marker from a safe public spot.',
        'If near a railway platform or foot overbridge, confirm whether the fence boundary is Indian Railways (RailMadad / 139) or the municipal road.',
        'If on a flyover, arterial road, or highway service lane, check whether State PWD or NHAI maintains the main poles.',
        'For exposed wires, sparks, or leaning poles, report on 112 and the local DISCOM fault desk (1912 where active) immediately without waiting for ownership confirmation.',
      ]
    : [];

  return {
    jurisdiction,
    facility,
    fault,
    ownership,
    primaryAuthority,
    primaryPortalUrl,
    primaryPortalLabel,
    ownershipUnclear,
    ownershipVerificationSteps,
    lifeSafetyHazard: fault.lifeSafetyHazard,
    emergencyAction: fault.lifeSafetyHazard
      ? 'Keep clear of poles, cables, and standing water. Call 112 (ERSS) and your local electricity fault desk (1912 where available) right away. This app cannot dispatch crews.'
      : null,
    deadlinePolicy: {
      publishedRepairDeadline: jurisdiction.publishedRepairDeadline,
      note: jurisdiction.deadlineNote,
      sourceUrl: getSafeOfficialHref(jurisdiction.deadlineSourceUrl),
      verifiedDate: jurisdiction.deadlineVerifiedDate,
    },
    secondaryChannels: [
      {
        label: 'Emergency Response Support System (112)',
        url: 'https://112.gov.in/',
        note: 'Immediate safety risks only.',
      },
      {
        label: 'CPGRAMS (Administrative Escalation)',
        url: 'https://pgportal.gov.in/',
        note: 'Use only if primary local reporting stalls; forwarding to states varies.',
      },
      {
        label: 'National Portal of India — State/UT Directory',
        url: 'https://www.india.gov.in/official-website-states-and-union-territories',
        note: 'Locate unmapped ULB, PWD, SDMA, or DISCOM portals.',
      },
    ],
    sources,
    hasUnavailableSource: sources.some((s) => s.freshness.status === 'unavailable'),
    hasStaleSource: sources.some((s) => s.freshness.status === 'stale'),
    hasConflictingSource: sources.some((s) => s.freshness.status === 'conflicting'),
  };
}

function tokenizeLandmark(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function normalizeZone(zone = '') {
  return String(zone || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function tokenOverlapScore(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Evaluates match reason between two approximate-location reports inside the
 * same jurisdiction. Never merges across different jurisdictions.
 */
export function assessDuplicateMatch(reportA, reportB) {
  if (!reportA || !reportB) return { isMatch: false, reason: null, score: 0 };
  if (reportA.jurisdictionId !== reportB.jurisdictionId) {
    return { isMatch: false, reason: null, score: 0 };
  }

  const assetA = normalizeAssetRef(reportA.assetRef || '');
  const assetB = normalizeAssetRef(reportB.assetRef || '');
  if (assetA && assetB && assetA === assetB) {
    return { isMatch: true, reason: 'same_asset_id', score: 1 };
  }

  const zoneA = normalizeZone(reportA.coarseZone || '');
  const zoneB = normalizeZone(reportB.coarseZone || '');
  if (zoneA && zoneB && zoneA === zoneB) {
    const score = tokenOverlapScore(
      tokenizeLandmark(reportA.landmark),
      tokenizeLandmark(reportB.landmark)
    );
    if (score >= 0.4) {
      return { isMatch: true, reason: 'same_zone_and_landmark', score: Number(score.toFixed(2)) };
    }
    if (reportA.facilityCategoryId === reportB.facilityCategoryId && score >= 0.25) {
      return { isMatch: true, reason: 'same_facility_corridor', score: Number(score.toFixed(2)) };
    }
  }

  return { isMatch: false, reason: null, score: 0 };
}

/**
 * Groups repeated/nearby reports deterministically using connected components
 * so users can spot recurring outages locally without exposing private details.
 * Clearly labeled: local grouping only, NOT linked to municipal ticket merges.
 */
export function groupDuplicateReports(reports = [], referenceDate = TRACKER_META.defaultReferenceDate) {
  const validReports = Array.isArray(reports) ? reports.filter((r) => r && r.id) : [];
  const groups = [];

  for (const report of validReports) {
    let matchedGroup = null;
    let bestReason = null;
    let bestScore = 0;

    for (const group of groups) {
      for (const existing of group.reports) {
        const match = assessDuplicateMatch(existing, report);
        if (match.isMatch && match.score > bestScore) {
          matchedGroup = group;
          bestReason = match.reason;
          bestScore = match.score;
        }
      }
    }

    if (matchedGroup) {
      matchedGroup.reports.push(report);
      if (bestReason && !matchedGroup.matchReasons.includes(bestReason)) {
        matchedGroup.matchReasons.push(bestReason);
      }
    } else {
      const key = `${report.jurisdictionId}-${normalizeAssetRef(report.assetRef || '') || normalizeZone(report.coarseZone || '') || report.id}`;
      groups.push({
        groupId: `GRP-${groups.length + 1}-${key.slice(0, 18)}`,
        jurisdictionId: report.jurisdictionId,
        facilityCategoryId: report.facilityCategoryId,
        coarseZone: report.coarseZone,
        assetRef: normalizeAssetRef(report.assetRef || ''),
        matchReasons: [],
        reports: [report],
      });
    }
  }

  return groups
    .map((group) => {
      const observedDates = group.reports
        .map((r) => r.observedDate)
        .filter(isValidIsoDate)
        .sort();
      const hasHazard = group.reports.some((r) => getFaultById(r.faultTypeId).lifeSafetyHazard);
      const hasUnclearOwnership = group.reports.some((r) => r.ownershipId === 'unknown_unclear');
      const hasStaleStatus = group.reports.some(
        (r) => evaluateWorkStatusFreshness(r, referenceDate).state === 'stale'
      );
      const hasDemoOnly = group.reports.every((r) => r.dataKind === 'illustrative_demo');
      const isRepeated = group.reports.length > 1;
      const representative = group.reports[0];

      return {
        ...group,
        count: group.reports.length,
        isRepeated,
        earliestObserved: observedDates[0] || null,
        latestObserved: observedDates[observedDates.length - 1] || null,
        hasHazard,
        hasUnclearOwnership,
        hasStaleStatus,
        hasDemoOnly,
        landmarkPreview: representative.landmark,
        localGroupingNote: isRepeated
          ? `${group.reports.length} local reports appear related (${group.matchReasons.join(', ') || 'same corridor'}). Local grouping only — does not merge official agency tickets.`
          : 'Single report in this group so far.',
      };
    })
    .sort((a, b) => {
      if (a.hasHazard !== b.hasHazard) return a.hasHazard ? -1 : 1;
      if (b.count !== a.count) return b.count - a.count;
      return (b.latestObserved || '').localeCompare(a.latestObserved || '');
    });
}

/**
 * Flags stale self-reported work statuses using transparent follow-up review
 * thresholds. Never presents the threshold as a government repair deadline.
 */
export function evaluateWorkStatusFreshness(report, referenceDate = TRACKER_META.defaultReferenceDate) {
  const statusMeta = getStatusById(report?.officialStatusId);
  const facility = getFacilityById(report?.facilityCategoryId);
  const thresholdDays =
    TRACKER_META.workStatusReviewDays[facility.accessPriority] ||
    TRACKER_META.workStatusReviewDays.standard;

  if (statusMeta.kind === 'unavailable') {
    return {
      state: 'unavailable',
      daysSinceUpdate: null,
      thresholdDays,
      label: 'UNAVAILABLE',
      explanation: 'No live agency status feed is connected. Check directly on the official portal.',
      isPublishedDeadline: false,
    };
  }

  if (!statusMeta.staleEligible) {
    return {
      state: statusMeta.kind === 'local_draft' ? 'draft' : 'resolved_note',
      daysSinceUpdate: daysBetweenIso(report?.lastStatusUpdateDate || report?.observedDate, referenceDate),
      thresholdDays,
      label: statusMeta.badge,
      explanation: statusMeta.plainMeaning,
      isPublishedDeadline: false,
    };
  }

  const updateDate = report?.lastStatusUpdateDate || report?.observedDate;
  const daysSinceUpdate = daysBetweenIso(updateDate, referenceDate);

  if (daysSinceUpdate === null) {
    return {
      state: 'unverified_date',
      daysSinceUpdate: null,
      thresholdDays,
      label: 'DATE UNVERIFIED',
      explanation: 'Status update date is missing or invalid; verify directly on the agency portal.',
      isPublishedDeadline: false,
    };
  }

  if (daysSinceUpdate < 0) {
    return {
      state: 'unverified_date',
      daysSinceUpdate,
      thresholdDays,
      label: 'FUTURE DATE',
      explanation: 'Update date is after the reference date. Please review the recorded date.',
      isPublishedDeadline: false,
    };
  }

  if (daysSinceUpdate > thresholdDays) {
    return {
      state: 'stale',
      daysSinceUpdate,
      thresholdDays,
      label: 'STALE STATUS',
      explanation: `No recorded update for ${daysSinceUpdate} days (follow-up review reminder after ${thresholdDays} days for ${facility.shortLabel.toLowerCase()} — NOT a published government repair deadline).`,
      isPublishedDeadline: false,
    };
  }

  if (daysSinceUpdate >= Math.max(3, Math.floor(thresholdDays * 0.6))) {
    return {
      state: 'aging',
      daysSinceUpdate,
      thresholdDays,
      label: 'NEARING REVIEW',
      explanation: `Last recorded update was ${daysSinceUpdate} day${daysSinceUpdate === 1 ? '' : 's'} ago. Consider rechecking the official portal soon.`,
      isPublishedDeadline: false,
    };
  }

  return {
    state: 'current',
    daysSinceUpdate,
    thresholdDays,
    label: 'RECENT UPDATE',
    explanation: `Last recorded update was ${daysSinceUpdate} day${daysSinceUpdate === 1 ? '' : 's'} ago.`,
    isPublishedDeadline: false,
  };
}

export function findCandidateDuplicates(draft, existingReports = []) {
  if (!draft || !Array.isArray(existingReports)) return [];
  const matches = [];
  for (const record of existingReports) {
    const match = assessDuplicateMatch(draft, record);
    if (match.isMatch) {
      matches.push({ record, reason: match.reason, score: match.score });
    }
  }
  return matches.sort((a, b) => b.score - a.score);
}

export function buildPublicSourcesCsv(sources = OFFICIAL_SOURCES, referenceDate = TRACKER_META.defaultReferenceDate) {
  const headers = [
    'id',
    'title',
    'issuingAuthority',
    'tier',
    'jurisdictionLabel',
    'sourceUrl',
    'lastVerifiedDate',
    'computedFreshness',
    'deadlineClaim',
    'dataKind',
  ];
  const rows = sources
    .map((s) => {
      const pub = toPublicSourceRecord(s);
      if (!pub) return null;
      const fresh = evaluateSourceFreshness(s, referenceDate);
      return [
        pub.id,
        pub.title,
        pub.issuingAuthority,
        pub.tier,
        pub.jurisdictionLabel,
        pub.sourceUrl,
        pub.lastVerifiedDate,
        fresh.label,
        pub.deadlineClaim,
        pub.dataKind,
      ]
        .map(escapeCsvCell)
        .join(',');
    })
    .filter(Boolean);

  return [headers.join(','), ...rows].join('\n');
}

export function buildPrivatePacketJson(report, routing, referenceDate = TRACKER_META.defaultReferenceDate) {
  const freshness = evaluateWorkStatusFreshness(report, referenceDate);
  return JSON.stringify(
    {
      schemaVersion: TRACKER_META.schemaVersion,
      exportedAt: referenceDate,
      isPublicView: false,
      disclaimer:
        'Private local preparation record only. Not submitted to any government authority and not an official ticket or SLA guarantee.',
      report: {
        id: report.id,
        dataKind: report.dataKind || 'user_local_draft',
        jurisdictionId: report.jurisdictionId,
        facilityCategoryId: report.facilityCategoryId,
        faultTypeId: report.faultTypeId,
        ownershipId: report.ownershipId,
        coarseZone: report.coarseZone,
        landmark: redactTrackerText(report.landmark, { max: 160, multiline: false }),
        assetRef: report.assetRef,
        observedDate: report.observedDate,
        officialStatusId: report.officialStatusId,
        lastStatusUpdateDate: report.lastStatusUpdateDate,
        maskedRefHint: report.maskedRefHint || '',
        statusNote: redactTrackerText(report.statusNote || '', { max: 400, multiline: true }),
      },
      routing: {
        primaryAuthority: routing.primaryAuthority,
        primaryPortalUrl: routing.primaryPortalUrl ? stripUrlForSharing(routing.primaryPortalUrl) : '',
        ownershipUnclear: routing.ownershipUnclear,
        publishedRepairDeadline: routing.deadlinePolicy.publishedRepairDeadline,
        deadlineNote: routing.deadlinePolicy.note,
      },
      workStatusReview: freshness,
    },
    null,
    2
  );
}

export function buildPlainTextSummary(report, routing, referenceDate = TRACKER_META.defaultReferenceDate) {
  const status = getStatusById(report.officialStatusId);
  const fresh = evaluateWorkStatusFreshness(report, referenceDate);
  const lines = [
    'Emergency Public Lighting & Evacuation Access Report (Local Summary)',
    '====================================================================',
    `Data label: ${report.dataKind === 'illustrative_demo' ? 'Illustrative Demo' : 'LOCAL DRAFT — Not submitted to any authority'}`,
    `Jurisdiction: ${routing.jurisdiction.label}`,
    `Authority: ${routing.primaryAuthority}`,
    `Official portal: ${routing.primaryPortalUrl || 'Unavailable — verify on india.gov.in'}`,
    `Ownership unclear: ${routing.ownershipUnclear ? 'Yes — verify boundary before escalating' : 'No'}`,
    `Access/facility type: ${routing.facility.label}`,
    `Fault type: ${routing.fault.label}`,
    `Coarse zone: ${report.coarseZone}`,
    `Public landmark: ${redactTrackerText(report.landmark, { max: 160, multiline: false })}`,
    `Public pole/feeder stencil: ${report.assetRef || 'Not noted'}`,
    `Observed date: ${report.observedDate}`,
    `Status (self-reported): ${status.label}`,
    `Last status update date: ${report.lastStatusUpdateDate || 'Not recorded'}`,
    `Status review flag: ${fresh.label} — ${fresh.explanation}`,
    `Masked receipt hint: ${report.maskedRefHint || 'None'}`,
    `Published repair deadline: ${routing.deadlinePolicy.publishedRepairDeadline || 'None verified — do not assume an SLA.'}`,
    '',
    'Notes (redacted):',
    redactTrackerText(report.statusNote || 'None recorded.', { max: 400, multiline: true }),
    '',
    'Safety reminder: Keep clear of exposed wires, leaning poles, or standing water. Use 112 for immediate danger.',
  ];
  return lines.join('\n');
}
