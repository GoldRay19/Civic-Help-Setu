/**
 * Pure domain logic for:
 * Wildlife Conflict Compensation and Forest Department Response Guide (#7320)
 *
 * Handles freshness evaluation, branching response triage, jurisdiction-aware routing,
 * evidence checklist generation, escalation planning, and redacted plain-text export.
 */
import {
  EVIDENCE_ITEMS,
  ESCALATION_STEPS,
  INCIDENT_TYPES,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  QUALITY_META,
  REFERENCE_DATE,
  STALE_AFTER_DAYS,
  URGENCY_LEVELS,
  ZONE_CONTEXTS,
} from './catalog.js';
import { redactSensitiveText, sanitizeOfficialUrl } from './privacy.js';
import { isValidIsoDate } from './schema.js';

function parseIsoUtc(dateStr) {
  if (!isValidIsoDate(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function daysBetweenIso(fromDate, toDate = REFERENCE_DATE) {
  const from = parseIsoUtc(fromDate);
  const to = parseIsoUtc(toDate);
  if (from === null || to === null) return null;
  return Math.floor((to - from) / 86400000);
}

export function buildSourceMap(sources = OFFICIAL_SOURCES) {
  const map = new Map();
  for (const src of sources) {
    if (src && src.id) {
      map.set(src.id, src);
    }
  }
  return map;
}

/**
 * Evaluates a source's effective status taking into account verification age (> STALE_AFTER_DAYS).
 * Never hides unavailable, conflicting, incomplete, or missing statuses behind "verified".
 */
export function evaluateSourceFreshness(source, referenceDate = REFERENCE_DATE, staleAfterDays = STALE_AFTER_DAYS) {
  if (!source || typeof source !== 'object') {
    return {
      effectiveStatus: 'missing',
      ageDays: null,
      isExpired: false,
      meta: QUALITY_META.missing,
      safeUrl: '',
    };
  }

  const ageDays = daysBetweenIso(source.lastVerifiedAt, referenceDate);
  const isExpired = typeof ageDays === 'number' && ageDays > staleAfterDays;
  const safeUrl = sanitizeOfficialUrl(source.url, { requireGovDomain: false });

  let effectiveStatus = source.status || 'missing';
  if (!safeUrl && effectiveStatus === 'verified') {
    effectiveStatus = 'unavailable';
  } else if (effectiveStatus === 'verified' && (ageDays === null || isExpired)) {
    effectiveStatus = 'stale';
  }

  return {
    effectiveStatus,
    ageDays,
    isExpired,
    meta: QUALITY_META[effectiveStatus] || QUALITY_META.missing,
    safeUrl,
  };
}

/**
 * Safety-first triage: prioritizes official emergency/wildlife responders before paperwork.
 */
export function resolveResponseTriage({
  urgencyId = 'post_incident_damage',
  incidentType = 'crop_damage',
  referenceDate = REFERENCE_DATE,
} = {}) {
  const incident = INCIDENT_TYPES.find((i) => i.id === incidentType) || INCIDENT_TYPES[0];
  const urgency =
    URGENCY_LEVELS.find((u) => u.id === urgencyId) ||
    URGENCY_LEVELS.find((u) => u.id === incident.defaultUrgency) ||
    URGENCY_LEVELS[0];

  const sourceMap = buildSourceMap();
  const leadSource = sourceMap.get(urgency.sourceId) || null;
  const incidentSource = sourceMap.get(incident.sourceId) || null;

  const isEmergency = urgency.id === 'immediate_danger' || incident.id === 'human_injury' || incident.id === 'human_fatality';
  const showPaperworkLaterBanner = isEmergency || urgency.id === 'animal_present_safe';

  return {
    urgency,
    incident,
    isEmergency,
    showPaperworkLaterBanner,
    primaryResponders: incident.primaryResponders,
    leadSource,
    leadSourceFreshness: evaluateSourceFreshness(leadSource, referenceDate),
    incidentSource,
    incidentSourceFreshness: evaluateSourceFreshness(incidentSource, referenceDate),
    overlapWarning: incident.overlapWarning,
    hasConflictWarning: Boolean(incident.hasConflictWarning),
    conflictDetail: incident.conflictDetail || '',
  };
}

/**
 * Jurisdiction-aware routing with transparent missing/stale/conflicting/unavailable handling.
 */
export function resolveJurisdictionRouting({
  jurisdictionId = 'maharashtra',
  incidentType = 'crop_damage',
  zoneContext = 'revenue_private',
  referenceDate = REFERENCE_DATE,
} = {}) {
  const jurisdiction = JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[JURISDICTIONS.length - 1];
  const incident = INCIDENT_TYPES.find((i) => i.id === incidentType) || INCIDENT_TYPES[0];
  const zone = ZONE_CONTEXTS.find((z) => z.id === zoneContext) || ZONE_CONTEXTS[0];
  const sourceMap = buildSourceMap();

  const primarySource = sourceMap.get(jurisdiction.primarySourceId) || null;
  const rtiSource = sourceMap.get(jurisdiction.rtiSourceId) || null;
  const legalAidSource = sourceMap.get(jurisdiction.legalAidSourceId) || null;
  const grievanceSource = sourceMap.get(jurisdiction.grievanceSourceId) || null;
  const secondarySources = (jurisdiction.secondarySourceIds || [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  const primaryFreshness = evaluateSourceFreshness(primarySource, referenceDate);

  // Derive transparent overall routing status without inventing certainty
  const statusFlags = [];
  if (jurisdiction.status === 'missing' || jurisdiction.id === 'other_unlisted') statusFlags.push('missing');
  if (jurisdiction.status === 'unavailable' || secondarySources.some((s) => evaluateSourceFreshness(s, referenceDate).effectiveStatus === 'unavailable')) {
    statusFlags.push('unavailable');
  }
  if (jurisdiction.status === 'conflicting' || incident.hasConflictWarning) statusFlags.push('conflicting');
  if (jurisdiction.status === 'stale' || primaryFreshness.effectiveStatus === 'stale') statusFlags.push('stale');
  if (jurisdiction.status === 'incomplete') statusFlags.push('incomplete');

  let overallStatus = 'verified';
  if (statusFlags.includes('missing')) overallStatus = 'missing';
  else if (statusFlags.includes('unavailable')) overallStatus = 'unavailable';
  else if (statusFlags.includes('conflicting')) overallStatus = 'conflicting';
  else if (statusFlags.includes('stale')) overallStatus = 'stale';
  else if (statusFlags.includes('incomplete')) overallStatus = 'incomplete';

  const cautions = [];
  if (jurisdiction.id === 'other_unlisted') {
    cautions.push('This state/UT is not yet bundled. Do not borrow fees, deadlines, or ex-gratia scales from another state.');
  }
  if (primaryFreshness.effectiveStatus === 'stale') {
    cautions.push('Primary state source verification is older than 90 days. Re-confirm circulars directly on the official portal.');
  }
  if (statusFlags.includes('unavailable')) {
    cautions.push('At least one linked state wildlife portal is flagged unavailable; prefer dated written office intimation.');
  }
  if (statusFlags.includes('conflicting')) {
    cautions.push('Overlapping relief or insurance schemes may apply. Obtain written clarification from the district office before relying on either scheme.');
  }
  if (zone.jurisdictionRisk === 'high') {
    cautions.push('Buffer/ESZ, Protected Area, or uncertain boundary: ask for written confirmation of the owning forest division.');
  }

  const feeSource = sourceMap.get(jurisdiction.feeInfo.sourceId) || primarySource;
  const deadlineSource = sourceMap.get(jurisdiction.deadlineInfo.sourceId) || primarySource;

  return {
    jurisdiction,
    incident,
    zone,
    overallStatus,
    overallMeta: QUALITY_META[overallStatus] || QUALITY_META.missing,
    primarySource,
    primaryFreshness,
    secondarySources: secondarySources.map((src) => ({
      source: src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    })),
    rtiSource,
    rtiFreshness: evaluateSourceFreshness(rtiSource, referenceDate),
    legalAidSource,
    legalAidFreshness: evaluateSourceFreshness(legalAidSource, referenceDate),
    grievanceSource,
    grievanceFreshness: evaluateSourceFreshness(grievanceSource, referenceDate),
    feeDetails: {
      ...jurisdiction.feeInfo,
      effectiveStatus:
        jurisdiction.feeInfo.status === 'verified' && evaluateSourceFreshness(feeSource, referenceDate).isExpired
          ? 'stale'
          : jurisdiction.feeInfo.status,
      source: feeSource,
    },
    deadlineDetails: {
      ...jurisdiction.deadlineInfo,
      effectiveStatus:
        jurisdiction.deadlineInfo.status === 'verified' && evaluateSourceFreshness(deadlineSource, referenceDate).isExpired
          ? 'stale'
          : jurisdiction.deadlineInfo.status,
      source: deadlineSource,
    },
    cautions,
    noLiveStatusNotice: 'No live government portal status or online claim submission integration.',
  };
}

/**
 * Assembles the evidence and document checklist tailored by incident branch and zone context.
 */
export function buildEvidenceChecklist({
  incidentType = 'crop_damage',
  zoneContext = 'revenue_private',
} = {}) {
  const sourceMap = buildSourceMap();
  return EVIDENCE_ITEMS.filter(
    (item) =>
      item.requiredFor.includes(incidentType) &&
      item.zones.includes(zoneContext)
  ).map((item) => ({
    ...item,
    source: sourceMap.get(item.sourceId) || null,
  }));
}

/**
 * Tailors escalation steps to the selected jurisdiction's verified state/central channels.
 */
export function buildEscalationPlan({
  jurisdictionId = 'maharashtra',
  referenceDate = REFERENCE_DATE,
} = {}) {
  const jurisdiction = JURISDICTIONS.find((j) => j.id === jurisdictionId) || JURISDICTIONS[JURISDICTIONS.length - 1];
  const sourceMap = buildSourceMap();

  return ESCALATION_STEPS.map((step) => {
    let sourceId = step.sourceId;
    if (step.channelType === 'rti') sourceId = jurisdiction.rtiSourceId;
    if (step.channelType === 'legal_aid') sourceId = jurisdiction.legalAidSourceId;
    if (step.channelType === 'grievance') sourceId = jurisdiction.grievanceSourceId;
    if (step.channelType === 'department') sourceId = jurisdiction.primarySourceId;
    const source = sourceMap.get(sourceId) || sourceMap.get(step.sourceId) || null;
    return {
      ...step,
      source,
      freshness: evaluateSourceFreshness(source, referenceDate),
    };
  });
}

/**
 * Computes source quality health summary across the entire bundled OFFICIAL_SOURCES list.
 */
export function computeSourceHealthSummary(sources = OFFICIAL_SOURCES, referenceDate = REFERENCE_DATE) {
  const counts = {
    total: sources.length,
    verified: 0,
    stale: 0,
    incomplete: 0,
    conflicting: 0,
    unavailable: 0,
    missing: 0,
  };
  for (const src of sources) {
    const { effectiveStatus } = evaluateSourceFreshness(src, referenceDate);
    if (Object.prototype.hasOwnProperty.call(counts, effectiveStatus)) {
      counts[effectiveStatus] += 1;
    } else {
      counts.missing += 1;
    }
  }
  return counts;
}

/**
 * Produces a redacted, plain-text preparation summary tagged as local_draft_unverified.
 */
export function formatRedactedExportText({ note, routing, checkedLabels = [] }) {
  const lines = [
    'Civic Help Setu — Wildlife Conflict Response & Preparation Note',
    'Record type: local_draft_unverified (NOT submitted to any government portal)',
    'Disclaimer: Independent informational guide only; no outcome or approval is guaranteed.',
    '---',
    `Jurisdiction: ${routing?.jurisdiction?.name || 'Unspecified'} (${routing?.jurisdiction?.code || 'N/A'})`,
    `Authority: ${routing?.jurisdiction?.primaryAuthority || 'Verify locally'}`,
    `Primary source status: ${routing?.overallMeta?.symbol || '[MISSING]'} ${routing?.overallMeta?.label || 'Unverified'}`,
    `Incident date: ${note?.incidentDate || 'Not entered'}`,
    `Incident type: ${routing?.incident?.label || note?.incidentType || 'Not specified'}`,
    `Zone context: ${routing?.zone?.label || note?.zoneContext || 'Not specified'}`,
    `Summary (redacted): ${redactSensitiveText(note?.summary || '')}`,
    `Next step (redacted): ${redactSensitiveText(note?.nextStep || '')}`,
  ];
  if (checkedLabels.length > 0) {
    lines.push('---');
    lines.push('Checklist items prepared locally:');
    for (const label of checkedLabels) {
      lines.push(`- [x] ${redactSensitiveText(label)}`);
    }
  }
  return lines.join('\n');
}
