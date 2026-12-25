/**
 * Pure domain logic for the Municipal Streetlight Outage Cluster and Repair Commitment
 * Monitoring Map (#5463).
 *
 * Covers:
 *   - Source freshness and conflict evaluation
 *   - Jurisdiction rule resolution and version comparison
 *   - Workflow stage transitions and status history updates
 *   - Privacy-safe observation clustering (never promotes unverified observations to official)
 *   - Accessible search & multi-facet filtering
 *   - Checklist and correction-draft export builders
 */
import {
  AGING_AFTER_DAYS,
  CHECKLIST_GROUPS,
  CORRECTION_REASONS,
  DEFAULT_REFERENCE_DATE,
  STALE_AFTER_DAYS,
  VALID_STAGE_TRANSITIONS,
  WORKFLOW_STAGES,
} from './catalog.js';
import { isSafeOfficialUrl, validateSafeText } from './privacy.js';

const STAGE_BY_ID = new Map(WORKFLOW_STAGES.map((stage) => [stage.id, stage]));
const REASON_BY_ID = new Map(CORRECTION_REASONS.map((reason) => [reason.id, reason]));

export function getStageMeta(stageId) {
  return STAGE_BY_ID.get(stageId) || { id: stageId, order: 0, label: 'Unknown status', summary: '', owner: 'Unknown' };
}

function daysBetween(olderIso, referenceIso) {
  const older = Date.parse(olderIso);
  const reference = Date.parse(referenceIso);
  if (!Number.isFinite(older) || !Number.isFinite(reference)) return null;
  return Math.max(0, Math.floor((reference - older) / (1000 * 60 * 60 * 24)));
}

/**
 * Evaluates source availability, conflict flags, and age against a reference ISO date.
 * Returns { status: 'fresh'|'aging'|'stale'|'conflicting'|'unavailable'|'unverified', ageDays, reason }.
 */
export function evaluateSourceFreshness(source, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!source) {
    return { status: 'unavailable', ageDays: null, reason: 'Source metadata is missing.' };
  }
  if (!isSafeOfficialUrl(source.url)) {
    return { status: 'unavailable', ageDays: null, reason: 'Official URL is missing or failed HTTPS safety check.' };
  }
  if (source.availability === 'unavailable') {
    return {
      status: 'unavailable',
      ageDays: daysBetween(source.lastVerifiedDate, referenceDate),
      reason: source.caveat || 'Official source feed is currently unavailable for verification.',
    };
  }
  if (source.conflictWith) {
    return {
      status: 'conflicting',
      ageDays: daysBetween(source.lastVerifiedDate, referenceDate),
      reason: source.conflictNote || 'Conflicting guidance detected across versions or portals.',
    };
  }
  const ageDays = daysBetween(source.lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return { status: 'unverified', ageDays: null, reason: 'Last-verified date is not available.' };
  }
  if (ageDays >= STALE_AFTER_DAYS) {
    return {
      status: 'stale',
      ageDays,
      reason: `Last verified ${ageDays} days ago (exceeds ${STALE_AFTER_DAYS}-day freshness window). Re-check directly.`,
    };
  }
  if (ageDays >= AGING_AFTER_DAYS) {
    return {
      status: 'aging',
      ageDays,
      reason: `Last verified ${ageDays} days ago. Confirm no newer circular has replaced this entry.`,
    };
  }
  return {
    status: 'fresh',
    ageDays,
    reason: `Last verified ${ageDays} days ago within the active review window.`,
  };
}

/**
 * Resolves a jurisdiction profile and selected version, defaulting to the active version.
 */
export function resolveJurisdictionRule(profiles, jurisdictionId, versionId = null) {
  const profile = profiles.find((p) => p.id === jurisdictionId) || profiles[0];
  if (!profile) return null;
  const targetVersion = versionId || profile.activeVersion;
  const rule = profile.versions.find((v) => v.version === targetVersion) || profile.versions[profile.versions.length - 1];
  const priorRule = profile.versions.find((v) => v.version !== rule.version) || null;
  return { profile, rule, priorRule };
}

/**
 * Compares two rule versions and lists field-level differences for transparent guidance review.
 */
export function compareRuleVersions(olderRule, newerRule) {
  if (!olderRule || !newerRule) return [];
  const diffs = [];
  if (olderRule.clusterThreshold !== newerRule.clusterThreshold) {
    diffs.push({
      field: 'Cluster threshold',
      from: `${olderRule.clusterThreshold} poles/reports`,
      to: `${newerRule.clusterThreshold} poles/reports`,
    });
  }
  if (olderRule.repeatWindowDays !== newerRule.repeatWindowDays) {
    diffs.push({
      field: 'Repeat-outage review window',
      from: `${olderRule.repeatWindowDays} days`,
      to: `${newerRule.repeatWindowDays} days`,
    });
  }
  if (olderRule.commitmentDisclosureMode !== newerRule.commitmentDisclosureMode) {
    diffs.push({
      field: 'Commitment disclosure mode',
      from: olderRule.commitmentDisclosureMode,
      to: newerRule.commitmentDisclosureMode,
    });
  }
  if (olderRule.requiresCriticalZoneTag !== newerRule.requiresCriticalZoneTag) {
    diffs.push({
      field: 'Critical-zone tagging',
      from: olderRule.requiresCriticalZoneTag ? 'Required' : 'Optional',
      to: newerRule.requiresCriticalZoneTag ? 'Required' : 'Optional',
    });
  }
  return diffs;
}

/**
 * Validates and executes a cluster workflow stage transition, appending an immutable history entry.
 * Unverified observation actions are never allowed to promote a cluster to official verified status.
 */
export function transitionClusterStage(cluster, nextStage, { layer = 'official', note = '', at = DEFAULT_REFERENCE_DATE } = {}) {
  if (!cluster) return { ok: false, error: 'Cluster record is required.' };
  if (layer !== 'official') {
    return {
      ok: false,
      error: 'Unverified resident observations and private notes cannot change official cluster status.',
    };
  }
  const allowed = VALID_STAGE_TRANSITIONS[cluster.stage] || [];
  if (!allowed.includes(nextStage)) {
    return {
      ok: false,
      error: `Cannot move from "${getStageMeta(cluster.stage).label}" to "${getStageMeta(nextStage).label}".`,
    };
  }
  const noteCheck = validateSafeText(note, { label: 'Transition note', required: true, maxLength: 300 });
  if (!noteCheck.ok) return { ok: false, error: noteCheck.error };

  const updated = {
    ...cluster,
    stage: nextStage,
    history: [
      ...(cluster.history || []),
      {
        at,
        layer: 'official',
        stage: nextStage,
        note: noteCheck.value,
      },
    ],
  };
  return { ok: true, cluster: updated };
}

/**
 * Groups resident observations by clusterId and computes unverified counts + rule threshold flags.
 * Strictly preserves `verified: false` so observations are never presented as official findings.
 */
export function enrichClusters(clusters, observations, sources, referenceDate = DEFAULT_REFERENCE_DATE, activeRule = null) {
  const sourceById = new Map((sources || []).map((s) => [s.id, s]));
  const obsByCluster = new Map();
  for (const obs of observations || []) {
    const key = obs.clusterId || 'unassigned';
    const existing = obsByCluster.get(key) || [];
    existing.push({ ...obs, sourceLayer: 'observation', verified: false });
    obsByCluster.set(key, existing);
  }
  const threshold = activeRule?.clusterThreshold ?? 3;
  return (clusters || []).map((cluster) => {
    const linkedObservations = obsByCluster.get(cluster.id) || [];
    const source = sourceById.get(cluster.officialSourceId) || null;
    const freshness = evaluateSourceFreshness(source, referenceDate);
    const meetsClusterThreshold =
      cluster.affectedPolesCount + linkedObservations.length >= threshold;
    return {
      ...cluster,
      stageMeta: getStageMeta(cluster.stage),
      source,
      freshness,
      unverifiedObservations: linkedObservations,
      unverifiedCount: linkedObservations.length,
      meetsClusterThreshold,
      hasWarning: freshness.status === 'stale' || freshness.status === 'conflicting' || freshness.status === 'unavailable',
    };
  });
}

/**
 * Filters enriched clusters by keyword query, jurisdiction, stage, critical zone, and freshness.
 */
export function filterClusters(enrichedClusters, filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const jurisdictionId = filters.jurisdictionId || 'all';
  const stage = filters.stage || 'all';
  const criticalZone = filters.criticalZone || 'all';
  const freshness = filters.freshness || 'all';

  return (enrichedClusters || []).filter((cluster) => {
    if (jurisdictionId !== 'all' && cluster.jurisdictionId !== jurisdictionId) return false;
    if (stage !== 'all' && cluster.stage !== stage) return false;
    if (criticalZone !== 'all' && cluster.criticalZone !== criticalZone) return false;
    if (freshness !== 'all' && cluster.freshness?.status !== freshness) return false;
    if (query) {
      const haystack = [
        cluster.id,
        cluster.title,
        cluster.ward,
        cluster.feeder,
        cluster.approxGrid,
        cluster.criticalZone,
        cluster.commitmentNote,
        cluster.stageMeta?.label,
        cluster.source?.title,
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
 * Validates and constructs a new unverified resident observation.
 */
export function createResidentObservation(input, { existingCount = 0, today = DEFAULT_REFERENCE_DATE } = {}) {
  const clusterId = String(input?.clusterId || '').trim();
  const wardCheck = validateSafeText(input?.ward, { label: 'Ward / Zone', required: true, maxLength: 60 });
  if (!wardCheck.ok) return { ok: false, error: wardCheck.error };

  const gridCheck = validateSafeText(input?.approxGrid, { label: 'Approximate sector / corridor', required: true, maxLength: 80 });
  if (!gridCheck.ok) return { ok: false, error: gridCheck.error };

  const noteCheck = validateSafeText(input?.note, { label: 'Observation note', required: true, maxLength: 320 });
  if (!noteCheck.ok) return { ok: false, error: noteCheck.error };

  const allowedStates = ['off', 'flickering', 'dim'];
  const lightState = allowedStates.includes(input?.lightState) ? input.lightState : null;
  if (!lightState) return { ok: false, error: 'Select a valid light condition: off, flickering, or dim.' };

  const observation = {
    id: `OBS-LOCAL-${existingCount + 1}`,
    clusterId: clusterId || 'unassigned',
    jurisdictionId: String(input?.jurisdictionId || 'ulb-standard'),
    ward: wardCheck.value,
    feeder: String(input?.feeder || 'Unknown feeder').trim().slice(0, 40) || 'Unknown feeder',
    approxGrid: gridCheck.value,
    lightState,
    observedAt: /^\d{4}-\d{2}-\d{2}$/.test(String(input?.observedAt || '')) ? input.observedAt : today,
    note: noteCheck.value,
    sourceLayer: 'observation',
    verified: false,
  };
  return { ok: true, observation };
}

/**
 * Validates and constructs a local correction / stale-source report draft.
 */
export function createCorrectionDraft(input, { existingCount = 0, today = DEFAULT_REFERENCE_DATE } = {}) {
  const reasonId = String(input?.reasonId || '').trim();
  if (!REASON_BY_ID.has(reasonId)) {
    return { ok: false, error: 'Select a valid correction or reporting reason.' };
  }
  const targetCheck = validateSafeText(input?.targetRef, { label: 'Source or cluster reference', required: true, maxLength: 100 });
  if (!targetCheck.ok) return { ok: false, error: targetCheck.error };

  const detailCheck = validateSafeText(input?.details, { label: 'Correction details', required: true, maxLength: 400 });
  if (!detailCheck.ok) return { ok: false, error: detailCheck.error };

  return {
    ok: true,
    draft: {
      id: `COR-${existingCount + 1}`,
      targetRef: targetCheck.value,
      reasonId,
      reasonLabel: REASON_BY_ID.get(reasonId).label,
      details: detailCheck.value,
      createdAt: today,
      status: 'draft_local_only',
    },
  };
}

/**
 * Builds a printable / exportable plain-text checklist and summary.
 * Contains explicit privacy & authority disclaimers and excludes raw sensitive inputs.
 */
export function buildChecklistExport({
  jurisdictionName = 'Unspecified jurisdiction',
  ruleVersion = 'v2.0',
  selectedCluster = null,
  checkedMap = {},
  privateNote = '',
  correctionDrafts = [],
} = {}) {
  const safeNote = validateSafeText(privateNote, { label: 'Private note', required: false, maxLength: 600 });
  const lines = [
    'MUNICIPAL STREETLIGHT OUTAGE CLUSTER & REPAIR COMMITMENT CHECKLIST',
    'Civic Help Setu — Personal Follow-up Preparation (NOT an official filing)',
    `Jurisdiction Profile: ${jurisdictionName} (Rule version: ${ruleVersion})`,
    '',
  ];

  if (selectedCluster) {
    lines.push(
      'SELECTED CLUSTER (ILLUSTRATIVE MONITORING RECORD)',
      `- ID: ${selectedCluster.id}`,
      `- Corridor: ${selectedCluster.title}`,
      `- Approximate location: ${selectedCluster.ward} · ${selectedCluster.approxGrid} · ${selectedCluster.feeder}`,
      `- Workflow status: ${selectedCluster.stageMeta?.label || selectedCluster.stage}`,
      `- Source freshness: ${selectedCluster.freshness?.status || 'unverified'}`,
      `- Unverified resident observations linked: ${selectedCluster.unverifiedCount ?? 0} (NOT official findings)`,
      ''
    );
  }

  lines.push('FOLLOW-UP CHECKLIST');
  for (const group of CHECKLIST_GROUPS) {
    lines.push(`[${group.heading}]`);
    for (const item of group.items) {
      lines.push(`${checkedMap[item.id] ? '[x]' : '[ ]'} ${item.text}`);
    }
    lines.push('');
  }

  lines.push('PRIVATE FOLLOW-UP NOTE (LOCAL ONLY)');
  lines.push(safeNote.ok ? safeNote.value || 'No private note recorded.' : '[Redacted: remove sensitive data before exporting.]');
  lines.push('');

  if (correctionDrafts.length > 0) {
    lines.push('SOURCE CORRECTION DRAFTS (LOCAL ONLY)');
    for (const draft of correctionDrafts) {
      lines.push(`- [${draft.id}] ${draft.targetRef} (${draft.reasonLabel}): ${draft.details}`);
    }
    lines.push('');
  }

  lines.push(
    'IMPORTANT NOTICE & PRIVACY REMINDER',
    '- Direct all official complaints, repair disputes, appeals, and RTI requests to the competent municipal authority.',
    '- Verify live deadlines, contacts, and rules on official government portals before acting.',
    '- Do not include passwords, OTPs, Aadhaar/PAN/passport numbers, phone numbers, or financial credentials.'
  );
  return lines.join('\n');
}

export function calculateChecklistProgress(checkedMap = {}) {
  const total = CHECKLIST_GROUPS.reduce((sum, group) => sum + group.items.length, 0);
  const completed = CHECKLIST_GROUPS.reduce(
    (sum, group) => sum + group.items.filter((item) => Boolean(checkedMap[item.id])).length,
    0
  );
  return { completed, total, percent: total === 0 ? 0 : Math.round((completed / total) * 100) };
}
