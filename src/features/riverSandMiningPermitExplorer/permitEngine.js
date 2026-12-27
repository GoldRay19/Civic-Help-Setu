import { escapeCsvCell, sanitizePublicPermitRecord } from './privacy.js';
import {
  AREA_TOLERANCE_RATIO,
  DATA_LAYERS,
  DEFAULT_STALE_AFTER_DAYS,
  MINERAL_LABELS,
  NOTICE_TYPE_LABELS,
  STATUS_LABELS,
  daysBetween,
  parseIsoDate,
  parsePublishedArea,
} from './schemas.js';

const NON_ACTIVE_OVERLAP_STATUSES = new Set(['cancelled', 'expired']);
const SEVERITY_RANK = { critical: 0, warning: 1, info: 2 };

export function evaluateAreaConsistency(permit) {
  const headline = parsePublishedArea(permit.publishedAreaText);
  const comparisons = [];
  const flags = [];

  if (permit.scheduleAreaText) {
    comparisons.push({ source: 'boundary_schedule', parsed: parsePublishedArea(permit.scheduleAreaText) });
  }
  if (permit.mapAreaText) {
    comparisons.push({ source: 'map_sheet', parsed: parsePublishedArea(permit.mapAreaText) });
  }

  if (headline.error && !headline.stateDependent) {
    flags.push({
      code: 'INCONSISTENT_AREA_UNIT',
      severity: 'warning',
      title: 'Published area could not be parsed cleanly',
      description: `Headline area "${permit.publishedAreaText}" requires human review (${headline.error}).`,
      recommendedAction: 'Check the original lease deed and record exact numeric unit.',
      documentRef: permit.sourceDocumentRef || permit.id,
    });
  } else if (headline.stateDependent) {
    flags.push({
      code: 'INCONSISTENT_AREA_UNIT',
      severity: 'warning',
      title: 'State-dependent area unit requires manual verification',
      description: `Published area "${permit.publishedAreaText}" uses "${headline.rawUnit}", which varies by state and is not auto-converted.`,
      recommendedAction: 'Verify the district-specific conversion factor in the official revenue schedule.',
      documentRef: permit.sourceDocumentRef || permit.id,
    });
  }

  for (const item of comparisons) {
    const other = item.parsed;
    if (other.stateDependent) {
      flags.push({
        code: 'INCONSISTENT_AREA_UNIT',
        severity: 'warning',
        title: `Mixed or state-dependent unit in ${item.source.replace(/_/g, ' ')}`,
        description: `Headline lists "${permit.publishedAreaText}" while ${item.source.replace(/_/g, ' ')} lists "${other.raw}". Regional units like "${other.rawUnit}" are not auto-converted.`,
        recommendedAction: 'Confirm exact area equivalence with the issuing District Mining Office.',
        documentRef: `${permit.id} / ${item.source}`,
      });
      continue;
    }

    if (headline.hectares !== null && other.hectares !== null) {
      const baseline = Math.max(headline.hectares, other.hectares);
      const diff = Math.abs(headline.hectares - other.hectares);
      const ratio = baseline > 0 ? diff / baseline : 0;
      if (ratio > AREA_TOLERANCE_RATIO) {
        flags.push({
          code: 'INCONSISTENT_AREA_UNIT',
          severity: 'critical',
          title: `Area discrepancy between headline and ${item.source.replace(/_/g, ' ')}`,
          description: `Headline area "${permit.publishedAreaText}" (~${headline.hectares.toFixed(2)} ha) differs from ${item.source.replace(/_/g, ' ')} "${other.raw}" (~${other.hectares.toFixed(2)} ha) by ${(ratio * 100).toFixed(1)}%.`,
          recommendedAction: 'Flag for human editorial review against the signed boundary map and lease schedule.',
          documentRef: `${permit.id} / ${item.source}`,
        });
      }
    } else if (other.error) {
      flags.push({
        code: 'INCONSISTENT_AREA_UNIT',
        severity: 'warning',
        title: `Unparsed area text in ${item.source.replace(/_/g, ' ')}`,
        description: `Area "${other.raw}" could not be validated against "${permit.publishedAreaText}".`,
        recommendedAction: 'Review the source document text manually.',
        documentRef: `${permit.id} / ${item.source}`,
      });
    }
  }

  return { headline, comparisons, flags };
}

export function checkBoundingBoxOverlap(boxA, boxB) {
  if (!boxA || !boxB) return { overlaps: false, overlapBox: null };
  const minLat = Math.max(boxA.minLat, boxB.minLat);
  const maxLat = Math.min(boxA.maxLat, boxB.maxLat);
  const minLng = Math.max(boxA.minLng, boxB.minLng);
  const maxLng = Math.min(boxA.maxLng, boxB.maxLng);

  // Strictly positive intersection area (touching borders do not count as lease overlap)
  if (minLat < maxLat && minLng < maxLng) {
    return {
      overlaps: true,
      overlapBox: { minLat, maxLat, minLng, maxLng },
    };
  }
  return { overlaps: false, overlapBox: null };
}

export function checkDateWindowOverlap(aStart, aEnd, bStart, bEnd) {
  const sA = parseIsoDate(aStart);
  const eA = parseIsoDate(aEnd);
  const sB = parseIsoDate(bStart);
  const eB = parseIsoDate(bEnd);
  if (!sA || !eA || !sB || !eB) return false;
  return sA <= eB && sB <= eA;
}

export function detectOverlappingLeases(permits = []) {
  const overlaps = [];
  for (let i = 0; i < permits.length; i += 1) {
    const a = permits[i];
    if (NON_ACTIVE_OVERLAP_STATUSES.has(a.status)) continue;
    for (let j = i + 1; j < permits.length; j += 1) {
      const b = permits[j];
      if (NON_ACTIVE_OVERLAP_STATUSES.has(b.status)) continue;
      if (a.stateCode !== b.stateCode) continue;
      if (!checkDateWindowOverlap(a.effectiveStart, a.effectiveEnd, b.effectiveStart, b.effectiveEnd)) {
        continue;
      }

      const bboxCheck = checkBoundingBoxOverlap(a.boundary?.bbox, b.boundary?.bbox);
      const riverMatch =
        a.boundary?.riverName &&
        b.boundary?.riverName &&
        a.boundary.riverName.trim().toLowerCase() === b.boundary.riverName.trim().toLowerCase();
      const surveyA = new Set(
        (a.boundary?.surveyNumbers || []).map((s) => String(s).trim().toLowerCase())
      );
      const sharedSurveys = riverMatch
        ? (b.boundary?.surveyNumbers || []).filter((s) =>
            surveyA.has(String(s).trim().toLowerCase())
          )
        : [];

      if (bboxCheck.overlaps || sharedSurveys.length > 0) {
        overlaps.push({
          permitIds: [a.id, b.id],
          district: a.district,
          riverName: a.boundary?.riverName || b.boundary?.riverName || 'Not specified',
          reason:
            bboxCheck.overlaps && sharedSurveys.length > 0
              ? 'Bounding box and survey/khasra parcels both overlap during an intersecting permit window.'
              : bboxCheck.overlaps
                ? 'Published bounding coordinates overlap during an intersecting permit window.'
                : 'Same river stretch shares survey/khasra numbers during an intersecting permit window.',
          sharedSurveys,
          bboxOverlaps: bboxCheck.overlaps,
        });
      }
    }
  }
  return overlaps;
}

export function buildOfficialNoticeTimeline(permit) {
  const notices = Array.isArray(permit?.notices) ? [...permit.notices] : [];
  notices.sort((a, b) => {
    const effA = a.effectiveDate || a.publicationDate || '';
    const effB = b.effectiveDate || b.publicationDate || '';
    if (effA !== effB) return effA.localeCompare(effB);
    const pubA = a.publicationDate || '';
    const pubB = b.publicationDate || '';
    if (pubA !== pubB) return pubA.localeCompare(pubB);
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  const supersededIds = new Set();
  notices.forEach((notice) => {
    if (notice.supersedesNoticeId) {
      supersededIds.add(notice.supersedesNoticeId);
    }
  });

  return notices.map((notice) => ({
    ...notice,
    layer: DATA_LAYERS.OFFICIAL,
    noticeTypeLabel: NOTICE_TYPE_LABELS[notice.noticeType] || notice.noticeType,
    isSuperseded: Boolean(notice.supersededByNoticeId) || supersededIds.has(notice.id),
  }));
}

export function computeBoundaryDiff(permit) {
  const timeline = buildOfficialNoticeTimeline(permit);
  const original =
    timeline.find((n) => n.noticeType === 'original_grant' && n.boundarySnapshot) ||
    timeline.find((n) => n.boundarySnapshot);
  const revisions = timeline.filter(
    (n) =>
      n.id !== original?.id &&
      n.boundarySnapshot &&
      (n.noticeType === 'boundary_change' ||
        n.noticeType === 'amendment' ||
        n.noticeType === 'corrigendum' ||
        n.noticeType === 'renewal')
  );

  if (!original || revisions.length === 0) {
    return {
      hasChanges: false,
      originalNoticeId: original?.id || null,
      latestNoticeId: original?.id || null,
      changes: [],
    };
  }

  const latest = revisions[revisions.length - 1];
  const prev = original.boundarySnapshot;
  const next = latest.boundarySnapshot;
  const changes = [];

  if (prev.areaText !== next.areaText) {
    changes.push({
      field: 'Published Area',
      before: prev.areaText || 'Not published',
      after: next.areaText || 'Not published',
    });
  }
  if (prev.periodText !== next.periodText) {
    changes.push({
      field: 'Permitted Period',
      before: prev.periodText || 'Not published',
      after: next.periodText || 'Not published',
    });
  }

  const prevSurveys = new Set(prev.surveyNumbers || []);
  const nextSurveys = new Set(next.surveyNumbers || []);
  const addedSurveys = [...nextSurveys].filter((s) => !prevSurveys.has(s));
  const removedSurveys = [...prevSurveys].filter((s) => !nextSurveys.has(s));
  if (addedSurveys.length > 0 || removedSurveys.length > 0) {
    changes.push({
      field: 'Survey / Khasra Numbers',
      before: (prev.surveyNumbers || []).join(', ') || 'None listed',
      after: (next.surveyNumbers || []).join(', ') || 'None listed',
    });
  }

  const prevPillars = JSON.stringify(prev.pillars || []);
  const nextPillars = JSON.stringify(next.pillars || []);
  if (prevPillars !== nextPillars) {
    changes.push({
      field: 'Boundary Pillar Coordinates',
      before: `${(prev.pillars || []).length} pillar(s) in ${original.referenceNumber || original.id}`,
      after: `${(next.pillars || []).length} pillar(s) in ${latest.referenceNumber || latest.id}`,
    });
  }

  return {
    hasChanges: changes.length > 0,
    originalNoticeId: original.id,
    originalReference: original.referenceNumber || original.id,
    originalEffectiveDate: original.effectiveDate,
    latestNoticeId: latest.id,
    latestReference: latest.referenceNumber || latest.id,
    latestEffectiveDate: latest.effectiveDate,
    changes,
    beforeSnapshot: prev,
    afterSnapshot: next,
  };
}

export function evaluatePermitFlags(
  permit,
  allPermits = [],
  referenceDate = '2026-12-26',
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  precomputedOverlaps = null
) {
  const flags = [];
  const pushFlag = (flag) => {
    flags.push({
      id: `${permit.id}:${flag.code}:${flags.length + 1}`,
      layer: DATA_LAYERS.DERIVED_FLAG,
      permitId: permit.id,
      district: permit.district,
      leaseName: permit.leaseName,
      ...flag,
    });
  };

  // 1. Missing map / unavailable source checks
  const mapDocs = (permit.documents || []).filter((doc) => doc.kind === 'boundary_map');
  if (mapDocs.length === 0 || mapDocs.every((doc) => doc.availability === 'missing')) {
    pushFlag({
      code: 'MISSING_MAP',
      severity: 'critical',
      title: 'Boundary map missing from published disclosure',
      description: 'No accessible government boundary map sheet is attached to this permit record.',
      recommendedAction: 'Request the signed lease map sheet from the issuing authority or inspect district office records.',
      documentRef: permit.id,
    });
  }

  const unavailableDocs = (permit.documents || []).filter(
    (doc) => doc.availability === 'unavailable'
  );
  if (unavailableDocs.length > 0 || permit.sourceStatus === 'unavailable') {
    pushFlag({
      code: 'UNAVAILABLE_SOURCE',
      severity: 'warning',
      title: 'Official source document currently unavailable',
      description:
        unavailableDocs.length > 0
          ? `${unavailableDocs.map((d) => d.title).join(', ')} could not be retrieved from the published portal.`
          : 'Primary official permit disclosure URL is marked unavailable.',
      recommendedAction: 'Retry later, check archival gazette notices, or verify at the District Mining Office.',
      documentRef: unavailableDocs[0]?.referenceNumber || permit.id,
    });
  }

  // 2. Area unit & discrepancy checks
  const areaResult = evaluateAreaConsistency(permit);
  areaResult.flags.forEach((f) => pushFlag(f));

  // 3. Invalid or expired period check
  const periodDays = daysBetween(permit.effectiveStart, permit.effectiveEnd);
  if (periodDays !== null && periodDays < 0) {
    pushFlag({
      code: 'INVALID_PERIOD',
      severity: 'critical',
      title: 'Published end date precedes start date',
      description: `Effective dates (${permit.effectiveStart} to ${permit.effectiveEnd}) are inverted and require human review.`,
      recommendedAction: 'Compare against the original grant deed PDF.',
      documentRef: permit.id,
    });
  } else if (
    permit.effectiveEnd &&
    parseIsoDate(referenceDate) &&
    daysBetween(permit.effectiveEnd, referenceDate) > 0 &&
    permit.status !== 'expired' &&
    permit.status !== 'cancelled'
  ) {
    pushFlag({
      code: 'EXPIRED_PERIOD',
      severity: 'warning',
      title: 'Permit period has passed without an updated expiry/renewal notice',
      description: `Published end date ${permit.effectiveEnd} is before reference date ${referenceDate}, while status is still marked "${STATUS_LABELS[permit.status] || permit.status}".`,
      recommendedAction: 'Verify whether a renewal, extension, or expiry notice has been published.',
      documentRef: permit.id,
    });
  }

  // 4. Cancelled / suspended notices
  if (permit.status === 'cancelled') {
    pushFlag({
      code: 'CANCELLED_PERMIT',
      severity: 'info',
      title: 'Permit cancelled by official notice',
      description: 'Retained for public audit history and excluded from active lease overlap alerts.',
      recommendedAction: 'Review the cancellation notice link in the notice timeline.',
      documentRef: permit.notices?.find((n) => n.noticeType === 'cancellation')?.referenceNumber || permit.id,
    });
  } else if (permit.status === 'suspended') {
    pushFlag({
      code: 'SUSPENDED_PERMIT',
      severity: 'warning',
      title: 'Permit currently suspended',
      description: 'An official suspension order is active on this record.',
      recommendedAction: 'Check the notice timeline for suspension scope and any subsequent revocation/restoration notice.',
      documentRef: permit.notices?.find((n) => n.noticeType === 'suspension')?.referenceNumber || permit.id,
    });
  }

  // 5. Changed boundary across notices
  const diff = computeBoundaryDiff(permit);
  if (diff.hasChanges) {
    pushFlag({
      code: 'CHANGED_BOUNDARY',
      severity: 'warning',
      title: 'Boundary or lease terms changed by later notice',
      description: `${diff.changes.map((c) => c.field).join(', ')} updated between ${diff.originalReference} and ${diff.latestReference}.`,
      recommendedAction: 'Use the latest non-superseded boundary schedule and confirm older maps are archived.',
      documentRef: diff.latestReference,
    });
  }

  // 6. Superseded notices indicator
  const timeline = buildOfficialNoticeTimeline(permit);
  const supersededCount = timeline.filter((n) => n.isSuperseded).length;
  if (supersededCount > 0) {
    pushFlag({
      code: 'SUPERSEDED_RECORD',
      severity: 'info',
      title: `${supersededCount} superseded notice(s) retained for audit trail`,
      description: 'Older grant or amendment notices are preserved alongside the current effective record.',
      recommendedAction: 'Always cite the active (non-superseded) notice reference.',
      documentRef: permit.id,
    });
  }

  // 7. Stale verification date
  const verifiedAge = daysBetween(permit.lastVerifiedDate, referenceDate);
  if (verifiedAge === null || verifiedAge > staleAfterDays || permit.sourceStatus === 'stale') {
    pushFlag({
      code: 'STALE_VERIFICATION',
      severity: 'warning',
      title: 'Last-verified date is stale',
      description:
        verifiedAge === null
          ? 'No valid last-verified date is recorded for this permit.'
          : `Last verified ${verifiedAge} day(s) ago (threshold: ${staleAfterDays} days).`,
      recommendedAction: 'Re-check the official portal URL and update verification metadata after editorial review.',
      documentRef: permit.id,
    });
  }

  // 8. Overlapping leases
  const overlaps = precomputedOverlaps || detectOverlappingLeases(allPermits);
  overlaps
    .filter((o) => o.permitIds.includes(permit.id))
    .forEach((overlap) => {
      const peerId = overlap.permitIds.find((id) => id !== permit.id);
      pushFlag({
        code: 'OVERLAPPING_LEASE',
        severity: 'critical',
        title: `Possible lease overlap with ${peerId}`,
        description: overlap.reason,
        recommendedAction: 'Compare published pillar coordinates and survey/khasra schedules of both permits side by side.',
        documentRef: `${permit.id} ↔ ${peerId}`,
      });
    });

  return flags;
}

export function buildAllPermitFlags(
  permits = [],
  referenceDate = '2026-12-26',
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS
) {
  const overlaps = detectOverlappingLeases(permits);
  const byPermitId = {};
  const queue = [];

  permits.forEach((permit) => {
    const permitFlags = evaluatePermitFlags(
      permit,
      permits,
      referenceDate,
      staleAfterDays,
      overlaps
    );
    byPermitId[permit.id] = permitFlags;
    queue.push(...permitFlags);
  });

  queue.sort((a, b) => {
    const rankDiff = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return a.permitId.localeCompare(b.permitId);
  });

  return { byPermitId, queue, overlaps };
}

export function buildFacetOptions(permits = []) {
  const uniqueSorted = (values) =>
    [...new Set(values.filter((v) => typeof v === 'string' && v.trim()))].sort((a, b) =>
      a.localeCompare(b)
    );

  return {
    districts: uniqueSorted(permits.map((p) => p.district)),
    jurisdictions: uniqueSorted(permits.map((p) => p.jurisdiction)),
    mineralTypes: uniqueSorted(permits.map((p) => p.mineralType)),
    authorities: uniqueSorted(permits.map((p) => p.issuingAuthority)),
    statuses: uniqueSorted(permits.map((p) => p.status)),
  };
}

export function filterPermits(permits = [], filters = {}, flagsByPermitId = {}) {
  const query = (filters.query || '').trim().toLowerCase();
  return permits.filter((permit) => {
    if (filters.district && permit.district !== filters.district) return false;
    if (filters.jurisdiction && permit.jurisdiction !== filters.jurisdiction) return false;
    if (filters.mineralType && permit.mineralType !== filters.mineralType) return false;
    if (filters.authority && permit.issuingAuthority !== filters.authority) return false;
    if (filters.status && permit.status !== filters.status) return false;

    const pFlags = flagsByPermitId[permit.id] || [];
    if (filters.flagCode && !pFlags.some((f) => f.code === filters.flagCode)) return false;
    if (
      filters.onlyNeedsReview &&
      !pFlags.some((f) => f.severity === 'critical' || f.severity === 'warning')
    ) {
      return false;
    }

    if (query) {
      const haystack = [
        permit.id,
        permit.leaseName,
        permit.district,
        permit.jurisdiction,
        permit.issuingAuthority,
        MINERAL_LABELS[permit.mineralType] || permit.mineralType,
        permit.boundary?.riverName,
        permit.boundary?.reachDescription,
        ...(permit.boundary?.surveyNumbers || []),
        permit.publishedPeriodText,
        permit.publishedAreaText,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function formatAccessibleBoundaryText(permit) {
  const b = permit.boundary || {};
  const bounds = b.cardinalBounds || {};
  const pillarLines =
    Array.isArray(b.pillars) && b.pillars.length > 0
      ? b.pillars
          .map((p) => `${p.label}: lat ${p.lat}, lng ${p.lng}${p.note ? ` (${p.note})` : ''}`)
          .join('; ')
      : 'No pillar coordinates published in this extract.';

  const surveyText =
    Array.isArray(b.surveyNumbers) && b.surveyNumbers.length > 0
      ? b.surveyNumbers.join(', ')
      : 'Not specified';

  return [
    `Permit ${permit.id} — ${permit.leaseName} (${permit.district}, ${permit.jurisdiction}).`,
    `River / stretch: ${b.riverName || 'Not specified'}, ${b.bank || 'bank not specified'}. ${b.reachDescription || ''}`.trim(),
    `Published area (verbatim): ${permit.publishedAreaText}. Published period (verbatim): ${permit.publishedPeriodText}.`,
    `Survey / Khasra references: ${surveyText}.`,
    `Cardinal boundaries — North: ${bounds.north || 'Not published'}; East: ${bounds.east || 'Not published'}; South: ${bounds.south || 'Not published'}; West: ${bounds.west || 'Not published'}.`,
    `Pillar coordinates: ${pillarLines}`,
  ].join(' ');
}

export function formatPrintableCitation(permit, flags = [], referenceDate = '2026-12-26') {
  const timeline = buildOfficialNoticeTimeline(permit);
  const activeNotice = [...timeline].reverse().find((n) => !n.isSuperseded);
  const reviewFlagsSummary =
    flags.length > 0
      ? flags.map((f) => `[${f.severity.toUpperCase()}] ${f.title}`).join('; ')
      : 'None raised in automated checks.';

  return [
    'OFFICIAL PERMIT DISCLOSURE SUMMARY CITATION',
    '------------------------------------------------------------',
    `Permit ID: ${permit.id}`,
    `Lease Name: ${permit.leaseName}`,
    `Jurisdiction: ${permit.jurisdiction} | District: ${permit.district}`,
    `Mineral Type: ${MINERAL_LABELS[permit.mineralType] || permit.mineralType}`,
    `Issuing Authority: ${permit.issuingAuthority}`,
    `Status (per official notices): ${STATUS_LABELS[permit.status] || permit.status}`,
    `Published Period (verbatim): ${permit.publishedPeriodText}`,
    `Published Area (verbatim): ${permit.publishedAreaText}`,
    `Survey / Khasra Ref: ${(permit.boundary?.surveyNumbers || []).join(', ') || 'Not specified'}`,
    `Latest Non-Superseded Notice: ${activeNotice ? `${activeNotice.referenceNumber} (${activeNotice.noticeTypeLabel}, eff. ${activeNotice.effectiveDate})` : 'Not specified'}`,
    `Official Source URL: ${permit.sourceUrl}`,
    `Publication Date: ${permit.publicationDate || 'Not published'} | Effective Date: ${permit.effectiveStart || 'Not published'} | Last Verified: ${permit.lastVerifiedDate || 'Not recorded'}`,
    `Citation Generated (Ref. Date): ${referenceDate}`,
    `Automated Review Flags: ${reviewFlagsSummary}`,
    'Data Note: Unverified citizen observations are excluded from this citation. Always verify against the original government document before filing complaints or legal proceedings.',
  ].join('\n');
}

export function exportPermitsToCsv(permits = [], flagsByPermitId = {}) {
  const headers = [
    'Permit ID',
    'Lease Name',
    'Jurisdiction',
    'District',
    'Mineral Type',
    'Issuing Authority',
    'Status',
    'Published Period (Verbatim)',
    'Published Area (Verbatim)',
    'Effective Start',
    'Effective End',
    'Publication Date',
    'Last Verified Date',
    'Source Status',
    'Official Source URL',
    'Review Flags',
  ];
  const rows = permits.map((permit) => {
    const clean = sanitizePublicPermitRecord(permit);
    const flagCodes = (flagsByPermitId[clean.id] || []).map((f) => f.code).join(' | ');
    return [
      clean.id,
      clean.leaseName,
      clean.jurisdiction,
      clean.district,
      MINERAL_LABELS[clean.mineralType] || clean.mineralType,
      clean.issuingAuthority,
      STATUS_LABELS[clean.status] || clean.status,
      clean.publishedPeriodText,
      clean.publishedAreaText,
      clean.effectiveStart || '',
      clean.effectiveEnd || '',
      clean.publicationDate || '',
      clean.lastVerifiedDate || '',
      clean.sourceStatus || '',
      clean.sourceUrl || '',
      flagCodes,
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function exportPermitsToRedactedJson(permits = [], flagsByPermitId = {}, referenceDate = '2026-12-26') {
  const payload = {
    schemaVersion: '1.0.0',
    exportedAtReferenceDate: referenceDate,
    layer: DATA_LAYERS.OFFICIAL,
    note: 'Citizen observations and prohibited sensitive fields are excluded from this export.',
    records: permits.map((permit) => ({
      ...sanitizePublicPermitRecord(permit),
      derivedFlags: flagsByPermitId[permit.id] || [],
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function buildDashboardSummary(permits = [], flagQueue = [], observations = [], overlaps = []) {
  return {
    totalPermits: permits.length,
    activeCount: permits.filter((p) => p.status === 'active' || p.status === 'renewed' || p.status === 'amended').length,
    criticalFlags: flagQueue.filter((f) => f.severity === 'critical').length,
    warningFlags: flagQueue.filter((f) => f.severity === 'warning').length,
    overlapPairs: overlaps.length,
    unverifiedObservations: observations.length,
  };
}
