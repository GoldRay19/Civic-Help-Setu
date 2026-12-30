/**
 * Pure domain logic for freshness evaluation, jurisdiction-aware routing,
 * filtering, derived accountability KPIs, and safe plain-text/CSV export
 * generation (#6895).
 */

import {
  AUTHORITY_LEVELS,
  DATA_LAYERS,
  FRESHNESS_TIERS,
  isValidIsoDate,
  todayIsoDate,
} from './schema.js';
import {
  DOCUMENT_PREPARATION_CHECKLIST,
  JURISDICTION_PROFILES,
  OFFICIAL_PROCESS_STAGES,
  OFFICIAL_SOURCES,
  SAFE_ESCALATION_OPTIONS,
} from './catalog.js';

const MS_PER_DAY = 86_400_000;

function parseUtcMidnight(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Computes source freshness relative to referenceDate using tier-specific windows.
 */
export function evaluateSourceFreshness(source, referenceDate = todayIsoDate()) {
  const maxDays = FRESHNESS_TIERS[source?.freshnessTier] ?? 90;
  const safeRef = isValidIsoDate(referenceDate) ? referenceDate : todayIsoDate();

  if (!source || source.status === 'unavailable') {
    return {
      state: 'unavailable',
      label: 'Unavailable',
      ageDays: null,
      maxDays,
      isStale: true,
      needsAttention: true,
      reason:
        source?.availabilityNote ||
        'This external source or live feed is currently unavailable. Do not assume current status.',
    };
  }

  let ageDays = null;
  if (isValidIsoDate(source.lastVerifiedDate)) {
    const diffMs = parseUtcMidnight(safeRef) - parseUtcMidnight(source.lastVerifiedDate);
    ageDays = Math.max(0, Math.floor(diffMs / MS_PER_DAY));
  }

  const isExpired = ageDays !== null && ageDays > maxDays;

  if (source.status === 'conflicting') {
    return {
      state: 'conflicting',
      label: isExpired ? 'Conflicting & Outdated' : 'Conflicting',
      ageDays,
      maxDays,
      isStale: isExpired,
      needsAttention: true,
      reason:
        source.conflictingNotes ||
        'Multiple agencies may claim or disclaim responsibility for this asset. Verify written ownership.',
    };
  }

  if (source.status === 'outdated' || isExpired) {
    return {
      state: 'outdated',
      label: 'Outdated',
      ageDays,
      maxDays,
      isStale: true,
      needsAttention: true,
      reason: source.supersededBy
        ? `Verification overdue or superseded. ${source.supersededBy}`
        : `Last verified ${ageDays ?? '?'} days ago (exceeds ${maxDays}-day freshness window for ${source.freshnessTier}).`,
    };
  }

  if (ageDays === null) {
    return {
      state: 'missing_date',
      label: 'Date missing',
      ageDays: null,
      maxDays,
      isStale: true,
      needsAttention: true,
      reason: 'Last-verified date is missing; confirm directly on the official portal.',
    };
  }

  if (source.status === 'incomplete') {
    return {
      state: 'incomplete',
      label: 'Incomplete',
      ageDays,
      maxDays,
      isStale: false,
      needsAttention: true,
      reason:
        source.availabilityNote ||
        `Partial record — missing: ${(source.missingFields || []).join(', ') || 'local specifics'}.`,
    };
  }

  if (ageDays > Math.floor(maxDays * 0.75)) {
    return {
      state: 'aging',
      label: 'Aging (re-verify soon)',
      ageDays,
      maxDays,
      isStale: false,
      needsAttention: true,
      reason: `Verified ${ageDays} days ago; nearing the ${maxDays}-day re-verification threshold.`,
    };
  }

  return {
    state: 'fresh',
    label: 'Verified',
    ageDays,
    maxDays,
    isStale: false,
    needsAttention: false,
    reason: `Verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago (within ${maxDays}-day window).`,
  };
}

/**
 * Indexes sources by ID for fast lookup.
 */
export function indexSourcesById(sources = OFFICIAL_SOURCES) {
  const map = new Map();
  for (const source of sources) {
    if (source && source.id) {
      map.set(source.id, source);
    }
  }
  return map;
}

/**
 * Returns a source enriched with computed freshness metadata.
 */
export function enrichSourceWithFreshness(source, referenceDate = todayIsoDate()) {
  if (!source) return null;
  return {
    ...source,
    freshness: evaluateSourceFreshness(source, referenceDate),
  };
}

/**
 * Evaluates the guided workflow decision points and produces tailored authority
 * routing, preparation steps, process stage focus, official links, and warnings.
 */
export function resolveGuidedRoute(
  answers,
  sources = OFFICIAL_SOURCES,
  referenceDate = todayIsoDate(),
) {
  const safeAnswers = {
    immediateDanger: answers?.immediateDanger === 'yes' ? 'yes' : 'no',
    jurisdictionId: answers?.jurisdictionId || 'mh_mumbai_bmc',
    issueCategory: answers?.issueCategory || 'road_waterlogging',
    corridorType: answers?.corridorType || 'local_street',
    priorTicketStatus: answers?.priorTicketStatus || 'none',
  };

  const sourcesById = indexSourcesById(sources);
  const profile =
    JURISDICTION_PROFILES.find((p) => p.id === safeAnswers.jurisdictionId) ||
    JURISDICTION_PROFILES[JURISDICTION_PROFILES.length - 1];

  let primarySourceId = profile.primarySourceId;
  const overrideNotes = [];
  const extraIds = new Set(profile.escalationSourceIds);

  if (safeAnswers.corridorType === 'highway_railway') {
    primarySourceId = 'SRC-CEN-CORRIDOR-06';
    extraIds.add(profile.primarySourceId);
    extraIds.add('SRC-CEN-CPGRAMS-04');
    overrideNotes.push(
      'Because the hotspot is near a highway, underpass, or railway corridor, asset ownership is flagged as potentially overlapping with NHAI, Railways, or state PWD.',
    );
  } else if (safeAnswers.corridorType === 'major_canal') {
    extraIds.add('SRC-ST-MH-WRD-08');
    overrideNotes.push(
      'Major canals, rivers, or floodgates may fall under a state Water Resources / Irrigation department rather than municipal ward teams. (Non-Maharashtra portals are not preloaded here.)',
    );
  } else if (safeAnswers.corridorType === 'unsure') {
    extraIds.add('SRC-CEN-CORRIDOR-06');
    extraIds.add('SRC-ULB-MCD-14');
    overrideNotes.push(
      'Unsure corridor ownership: confirm public road signage or request written handoff details if your first complaint is returned.',
    );
  }

  if (safeAnswers.issueCategory === 'sewer_mix_overflow') {
    extraIds.add('SRC-ST-MPCB-10');
    overrideNotes.push(
      'Suspected sewage or industrial effluent mixing may involve a separate sewerage utility or State Pollution Control Board alongside stormwater drain teams.',
    );
  }
  if (safeAnswers.issueCategory === 'multi_ward_flooding') {
    extraIds.add('SRC-DIST-DDMA-11');
    extraIds.add('SRC-CEN-NDMA-01');
  }

  if (safeAnswers.priorTicketStatus === 'returned_jurisdiction') {
    overrideNotes.push(
      'Your ticket was returned for jurisdiction reasons. Request the written owning-agency name before re-filing to prevent repeat loops.',
    );
  } else if (safeAnswers.priorTicketStatus === 'closed_persists') {
    extraIds.add('SRC-CEN-RTI-05');
    overrideNotes.push(
      'When a ticket is closed while flooding continues, keep the prior reference privately and consider escalation or a targeted RTI for desilting/work-order records.',
    );
  } else if (safeAnswers.priorTicketStatus === 'open_delayed') {
    overrideNotes.push(
      'Track acknowledgement dates privately. Avoid fabricating SLA breaches without checking the active citizen charter directly on the official portal.',
    );
  }

  extraIds.delete(primarySourceId);

  const primarySource = enrichSourceWithFreshness(
    sourcesById.get(primarySourceId) || sources[0],
    referenceDate,
  );
  const additionalSources = Array.from(extraIds)
    .map((id) => enrichSourceWithFreshness(sourcesById.get(id), referenceDate))
    .filter(Boolean);

  const checklist = DOCUMENT_PREPARATION_CHECKLIST.filter(
    (item) =>
      item.categories.includes('all') ||
      item.categories.includes(safeAnswers.issueCategory),
  ).map((item) => ({
    ...item,
    source: enrichSourceWithFreshness(sourcesById.get(item.officialSourceId), referenceDate),
  }));

  const stageFocusCode = {
    none: 'LOCAL_PREP',
    open_delayed: 'ACKNOWLEDGED',
    returned_jurisdiction: 'JURISDICTION_RETURNED',
    closed_persists: 'CLOSED_UNVERIFIED',
  }[safeAnswers.priorTicketStatus];

  const stages = OFFICIAL_PROCESS_STAGES.map((stage) => ({
    ...stage,
    isCurrentFocus: stage.code === stageFocusCode,
    source: enrichSourceWithFreshness(sourcesById.get(stage.sourceId), referenceDate),
  }));

  const escalationOptions = SAFE_ESCALATION_OPTIONS.map((opt) => ({
    ...opt,
    source: enrichSourceWithFreshness(sourcesById.get(opt.sourceId), referenceDate),
  }));

  const completenessWarnings = [];
  if (primarySource && primarySource.freshness.needsAttention) {
    completenessWarnings.push(
      `${primarySource.title} is flagged "${primarySource.freshness.label}": ${primarySource.freshness.reason}`,
    );
  }
  if (primarySource?.missingFields?.length) {
    completenessWarnings.push(
      `Missing details in primary source: ${primarySource.missingFields.join(', ')}. Verify directly on the official portal.`,
    );
  }
  if (safeAnswers.immediateDanger === 'yes') {
    completenessWarnings.unshift(
      'Immediate safety concern reported: Civic Help Setu is NOT an emergency dispatch system. Move to safety and follow official local emergency services first.',
    );
  }

  return {
    answers: safeAnswers,
    emergencyBanner: safeAnswers.immediateDanger === 'yes',
    profile,
    primarySource,
    additionalSources,
    overrideNotes,
    checklist,
    stages,
    escalationOptions,
    completenessWarnings,
  };
}

/**
 * Filters official sources by query, authority level, and freshness/status state.
 */
export function filterOfficialSources({
  sources = OFFICIAL_SOURCES,
  query = '',
  authorityLevel = 'all',
  statusFilter = 'all',
  referenceDate = todayIsoDate(),
}) {
  const q = String(query || '').trim().toLowerCase();
  return sources
    .map((source) => enrichSourceWithFreshness(source, referenceDate))
    .filter((source) => {
      if (authorityLevel !== 'all' && source.authorityLevel !== authorityLevel) {
        return false;
      }
      if (statusFilter !== 'all') {
        if (statusFilter === 'needs_attention') {
          if (!source.freshness.needsAttention) return false;
        } else if (
          source.freshness.state !== statusFilter &&
          source.status !== statusFilter
        ) {
          return false;
        }
      }
      if (q) {
        const haystack = [
          source.id,
          source.title,
          source.issuingAuthority,
          source.authorityLevel,
          source.geography?.state,
          source.geography?.district,
          source.geography?.localBody,
          source.geography?.wardScope,
          source.ruleOrNoticeVersion,
          source.summary,
          source.conflictingNotes,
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
 * Filters illustrative hotspot accountability entries and attaches source freshness.
 */
export function filterHotspots({
  hotspots = [],
  sources = OFFICIAL_SOURCES,
  query = '',
  authorityLevel = 'all',
  state = 'all',
  dataQuality = 'all',
  referenceDate = todayIsoDate(),
}) {
  const sourcesById = indexSourcesById(sources);
  const q = String(query || '').trim().toLowerCase();

  return hotspots
    .map((item) => {
      const linkedSource = enrichSourceWithFreshness(
        sourcesById.get(item.sourceId),
        referenceDate,
      );
      return {
        ...item,
        source: linkedSource,
        effectiveQuality: linkedSource?.freshness?.state || item.dataQualityFlag,
      };
    })
    .filter((item) => {
      if (authorityLevel !== 'all' && item.authorityLevel !== authorityLevel) {
        return false;
      }
      if (state !== 'all' && item.state !== state) {
        return false;
      }
      if (dataQuality !== 'all') {
        if (
          item.effectiveQuality !== dataQuality &&
          item.dataQualityFlag !== dataQuality
        ) {
          return false;
        }
      }
      if (q) {
        const haystack = [
          item.id,
          item.title,
          item.state,
          item.wardArea,
          item.coarseLandmark,
          item.accountabilityGap,
          item.processStatus,
          item.source?.issuingAuthority,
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
 * Computes derived summary metrics — strictly labelled as non-official derived data.
 */
export function computeAccountabilitySummary({
  sources = OFFICIAL_SOURCES,
  hotspots = [],
  localDrafts = [],
  corrections = [],
  referenceDate = todayIsoDate(),
}) {
  const byFreshness = {
    fresh: 0,
    aging: 0,
    outdated: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    missing_date: 0,
  };
  const byAuthorityLevel = Object.fromEntries(AUTHORITY_LEVELS.map((lvl) => [lvl, 0]));

  for (const source of sources) {
    const f = evaluateSourceFreshness(source, referenceDate);
    if (Object.prototype.hasOwnProperty.call(byFreshness, f.state)) {
      byFreshness[f.state] += 1;
    }
    if (Object.prototype.hasOwnProperty.call(byAuthorityLevel, source.authorityLevel)) {
      byAuthorityLevel[source.authorityLevel] += 1;
    }
  }

  return {
    dataLayer: DATA_LAYERS.DERIVED,
    isOfficialFinding: false,
    referenceDate,
    totalSources: sources.length,
    byFreshness,
    needsAttentionCount:
      byFreshness.aging +
      byFreshness.outdated +
      byFreshness.incomplete +
      byFreshness.conflicting +
      byFreshness.unavailable +
      byFreshness.missing_date,
    byAuthorityLevel,
    sampleHotspotCount: hotspots.length,
    localDraftCount: localDrafts.length,
    queuedCorrectionCount: corrections.length,
  };
}

/**
 * Builds a plain-text redacted preparation summary for copy/download/print.
 * Never includes privateNotes or claims official submission.
 */
export function buildExportSummaryText({
  routeResult,
  checkedChecklistIds = [],
  draftProjection = null,
  referenceDate = todayIsoDate(),
}) {
  const lines = [
    'URBAN FLOODING HOTSPOT & DRAINAGE PREPARATION SUMMARY',
    'NOTICE: NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY.',
    'Civic Help Setu is an information and navigation aid only (not emergency dispatch).',
    `Generated (UTC date): ${referenceDate}`,
    '',
  ];

  if (routeResult?.profile) {
    lines.push(`Jurisdiction Profile: ${routeResult.profile.label}`);
    lines.push(`Authority Level: ${routeResult.profile.authorityLevel}`);
    lines.push(`RTI Distinction: ${routeResult.profile.rtiGuidance}`);
  }

  if (routeResult?.primarySource) {
    const src = routeResult.primarySource;
    lines.push('');
    lines.push('PRIMARY OFFICIAL SOURCE');
    lines.push(`- Issuing Authority: ${src.issuingAuthority}`);
    lines.push(`- Source URL: ${src.sourceUrl || 'Unavailable'}`);
    lines.push(`- Applicable Geography: ${src.geography?.state || 'Not specified'}${src.geography?.localBody ? ` / ${src.geography.localBody}` : ''}`);
    lines.push(`- Rule / Notice Version: ${src.ruleOrNoticeVersion}`);
    lines.push(`- Last Verified Date: ${src.lastVerifiedDate || 'Missing'}`);
    lines.push(`- Freshness Status: ${src.freshness?.label || src.status}`);
  }

  if (routeResult?.completenessWarnings?.length) {
    lines.push('');
    lines.push('SOURCE WARNINGS');
    for (const warning of routeResult.completenessWarnings) {
      lines.push(`- ${warning}`);
    }
  }

  if (routeResult?.checklist?.length) {
    const checkedSet = new Set(checkedChecklistIds);
    lines.push('');
    lines.push('PREPARATION CHECKLIST');
    for (const item of routeResult.checklist) {
      lines.push(`- [${checkedSet.has(item.id) ? 'x' : ' '}] ${item.title}`);
    }
  }

  if (draftProjection && draftProjection.visibility !== 'blocked_sensitive') {
    lines.push('');
    lines.push('REDACTED LOCAL OBSERVATION PREVIEW (LOCAL ONLY — NOT PUBLISHED)');
    lines.push(`- Title: ${draftProjection.title}`);
    lines.push(`- Area / Ward: ${draftProjection.wardArea}`);
    lines.push(`- Coarse Landmark: ${draftProjection.coarseLandmark}`);
    lines.push(`- Observed Date: ${draftProjection.observedDate}`);
    lines.push(`- Severity / Depth: ${draftProjection.severity} / ${draftProjection.waterDepthBand}`);
    lines.push(`- Summary: ${draftProjection.observationSummary}`);
    if (draftProjection.privateNotesExcluded) {
      lines.push('- Private notes excluded from this summary.');
    }
  }

  return lines.join('\n');
}

/**
 * Escapes CSV cell values and guards against spreadsheet formula injection.
 */
export function formatCsvCell(value) {
  const str = String(value ?? '');
  const trimmed = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = trimmed.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Builds a formula-safe CSV of official source provenance & freshness metadata.
 */
export function buildSafeSourceAuditCsv(sources = OFFICIAL_SOURCES, referenceDate = todayIsoDate()) {
  const headers = [
    'id',
    'title',
    'issuingAuthority',
    'authorityLevel',
    'state',
    'localBody',
    'ruleOrNoticeVersion',
    'lastVerifiedDate',
    'freshnessState',
    'sourceUrl',
  ];
  const rows = [headers.map(formatCsvCell).join(',')];
  for (const source of sources) {
    const freshness = evaluateSourceFreshness(source, referenceDate);
    rows.push(
      [
        source.id,
        source.title,
        source.issuingAuthority,
        source.authorityLevel,
        source.geography?.state || '',
        source.geography?.localBody || '',
        source.ruleOrNoticeVersion,
        source.lastVerifiedDate || '',
        freshness.state,
        source.sourceUrl || '',
      ]
        .map(formatCsvCell)
        .join(','),
    );
  }
  return rows.join('\n');
}
