/**
 * Pure domain logic for the Public Handpump & Rural Drinking Water Asset
 * Repair Tracker (#7812): freshness scoring, department ownership mapping
 * (including disputed/shared/unverified uncertainty handling), duplicate asset
 * detection, filtering/sorting, and privacy-safe offline repair packet prep.
 */

import {
  ASSET_STATUS_META,
  ASSET_TYPE_LABELS,
  CONDITION_META,
  OWNERSHIP_CERTAINTY_META,
  TRACKER_META,
  TRACKING_MILESTONE_LABELS,
} from './catalog.js';
import {
  coarsenCoordinates,
  maskDocketId,
  redactReportText,
  safeOfficialUrl,
} from './privacy.js';
import { isValidIsoDate } from './schema.js';

const STOP_WORDS = new Set([
  'the', 'and', 'near', 'for', 'old', 'new', 'list', 'demo', 'gp', 'public', 'water', 'point',
]);

function normalizeTokenText(value = '') {
  return String(value ?? '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRef(value = '') {
  return String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .trim();
}

function tokenSet(value = '') {
  return new Set(
    normalizeTokenText(value)
      .split(' ')
      .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok)),
  );
}

function jaccardSimilarity(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function sameCoarseGrid(locA, locB) {
  if (!locA || !locB) return false;
  if (
    typeof locA.approxLat !== 'number' ||
    typeof locA.approxLng !== 'number' ||
    typeof locB.approxLat !== 'number' ||
    typeof locB.approxLng !== 'number'
  ) {
    return false;
  }
  const latA = Math.round(locA.approxLat * 100) / 100;
  const lngA = Math.round(locA.approxLng * 100) / 100;
  const latB = Math.round(locB.approxLat * 100) / 100;
  const lngB = Math.round(locB.approxLng * 100) / 100;
  return latA === latB && lngA === lngB;
}

function computeChecksum(text = '') {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function daysBetweenIso(fromIso, toIso) {
  if (!isValidIsoDate(fromIso) || !isValidIsoDate(toIso)) return null;
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((toMs - fromMs) / 86400000);
}

/**
 * Evaluates verification freshness for an asset record or official source.
 */
export function evaluateFreshness(
  lastVerifiedAt,
  referenceDate = TRACKER_META.referenceDate,
  staleThresholdDays = TRACKER_META.staleThresholdDays,
) {
  if (!lastVerifiedAt || !isValidIsoDate(lastVerifiedAt)) {
    return { state: 'unknown', ageDays: null, label: 'Verification date unavailable', tone: 'warning' };
  }
  const ageDays = daysBetweenIso(lastVerifiedAt, referenceDate);
  if (ageDays === null || ageDays < 0) {
    return {
      state: 'future_or_unverified',
      ageDays,
      label: `Listed date ${lastVerifiedAt} (check clock/source)`,
      tone: 'warning',
    };
  }
  if (ageDays > staleThresholdDays) {
    return {
      state: 'stale',
      ageDays,
      label: `Stale (${ageDays}d old; re-verify)`,
      tone: 'warning',
    };
  }
  return {
    state: 'fresh',
    ageDays,
    label: `Checked ${ageDays}d ago (${lastVerifiedAt})`,
    tone: 'success',
  };
}

/**
 * Evaluates pair similarity between two asset records for duplicate detection.
 * Deliberately conservative about assetType and Gram Panchayat boundaries so
 * distinct nearby water points are not flagged falsely.
 */
export function compareAssetsForDuplicate(a, b) {
  if (!a || !b || a.id === b.id) return null;

  const refA = normalizeRef(a.externalRef);
  const refB = normalizeRef(b.externalRef);
  if (refA && refB && refA === refB) {
    return {
      confidence: 'high',
      reasonCode: 'exact_external_ref',
      reasonLabel: `Identical external asset reference (${a.externalRef})`,
    };
  }

  const sameJurisdiction =
    normalizeTokenText(a.stateId) === normalizeTokenText(b.stateId) &&
    normalizeTokenText(a.districtId) === normalizeTokenText(b.districtId) &&
    normalizeTokenText(a.gramPanchayat) === normalizeTokenText(b.gramPanchayat);

  if (!sameJurisdiction) return null;
  if (a.assetType !== b.assetType) return null;

  const baseNameA = normalizeTokenText(a.name);
  const baseNameB = normalizeTokenText(b.name);
  if (baseNameA && baseNameB && baseNameA === baseNameB) {
    return {
      confidence: 'high',
      reasonCode: 'normalized_name_and_type',
      reasonLabel: 'Same Gram Panchayat, asset type, and normalized landmark name',
    };
  }

  const aliasesA = new Set([baseNameA, ...(a.aliases || []).map(normalizeTokenText)].filter(Boolean));
  const aliasesB = new Set([baseNameB, ...(b.aliases || []).map(normalizeTokenText)].filter(Boolean));
  for (const alias of aliasesA) {
    if (aliasesB.has(alias)) {
      return {
        confidence: 'medium',
        reasonCode: 'shared_alias_in_gp',
        reasonLabel: `Shared alias "${alias}" for the same asset type and Gram Panchayat`,
      };
    }
  }

  const nameTokensA = tokenSet(`${a.name} ${a.hamletLabel || ''}`);
  const nameTokensB = tokenSet(`${b.name} ${b.hamletLabel || ''}`);
  const similarity = jaccardSimilarity(nameTokensA, nameTokensB);

  if (similarity >= 0.7) {
    return {
      confidence: 'medium',
      reasonCode: 'high_token_overlap',
      reasonLabel: 'High name/hamlet overlap for the same asset type and Gram Panchayat',
    };
  }

  if (sameCoarseGrid(a.location, b.location) && similarity >= 0.4) {
    return {
      confidence: 'low',
      reasonCode: 'coarse_grid_and_partial_overlap',
      reasonLabel: 'Same approximate GP grid, asset type, and partial landmark overlap',
    };
  }

  return null;
}

/**
 * Groups potentially duplicate directory records into review clusters WITHOUT
 * silently deleting or merging any entry.
 */
export function detectDuplicateAssets(assets = []) {
  const parent = new Map();
  const find = (x) => {
    if (!parent.has(x)) parent.set(x, x);
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root);
    let cur = x;
    while (parent.get(cur) !== root) {
      const next = parent.get(cur);
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const union = (x, y) => {
    const rx = find(x);
    const ry = find(y);
    if (rx !== ry) parent.set(ry, rx);
  };

  const pairMatches = [];
  for (let i = 0; i < assets.length; i += 1) {
    for (let j = i + 1; j < assets.length; j += 1) {
      const match = compareAssetsForDuplicate(assets[i], assets[j]);
      if (match) {
        union(assets[i].id, assets[j].id);
        pairMatches.push({
          assetAId: assets[i].id,
          assetBId: assets[j].id,
          ...match,
        });
      }
    }
  }

  const assetById = new Map(assets.map((a) => [a.id, a]));
  const clusterMap = new Map();
  for (const pm of pairMatches) {
    const root = find(pm.assetAId);
    if (!clusterMap.has(root)) {
      clusterMap.set(root, {
        clusterId: `dup-${root}`,
        memberIds: new Set(),
        reasons: [],
        highestConfidence: 'low',
      });
    }
    const cluster = clusterMap.get(root);
    cluster.memberIds.add(pm.assetAId);
    cluster.memberIds.add(pm.assetBId);
    cluster.reasons.push(pm);
    if (pm.confidence === 'high') cluster.highestConfidence = 'high';
    else if (pm.confidence === 'medium' && cluster.highestConfidence !== 'high') {
      cluster.highestConfidence = 'medium';
    }
  }

  const clusters = [];
  const assetToClusterId = new Map();
  for (const c of clusterMap.values()) {
    const memberIds = [...c.memberIds];
    const members = memberIds.map((id) => assetById.get(id)).filter(Boolean);
    for (const id of memberIds) {
      assetToClusterId.set(id, c.clusterId);
    }
    clusters.push({
      clusterId: c.clusterId,
      highestConfidence: c.highestConfidence,
      memberIds,
      members,
      reasons: c.reasons,
      reviewGuidance:
        'Verify the painted asset stencil ID, borewell depth, and Gram Panchayat asset register entry physically before merging or closing either record.',
    });
  }

  return { clusters, assetToClusterId };
}

/**
 * Checks whether an unlisted resident report candidate resembles an existing
 * directory asset, helping prevent duplicate complaints before saving offline.
 */
export function findPotentialDuplicatesForCandidate(candidate = {}, existingAssets = []) {
  const probe = {
    id: '__candidate__',
    externalRef: candidate.externalRef || '',
    name: candidate.assetName || '',
    aliases: [],
    assetType: candidate.assetType || 'handpump_mark_ii',
    stateId: candidate.stateId || '',
    districtId: candidate.districtId || '',
    gramPanchayat: candidate.gramPanchayat || '',
    hamletLabel: candidate.hamletLabel || '',
    location: coarsenCoordinates({
      lat: candidate.rawLat,
      lng: candidate.rawLng,
      precision: candidate.locationPrecision || 'gp_approx_2dp',
    }),
  };

  return existingAssets
    .map((asset) => {
      const match = compareAssetsForDuplicate(probe, asset);
      return match ? { asset, ...match } : null;
    })
    .filter(Boolean);
}

/**
 * Maps an asset to responsible departments, official repair channels, and
 * explicit uncertainty-handling steps whenever ownership is disputed, shared,
 * or unverified.
 */
export function resolveDepartmentMapping(asset, { departments = [], channels = [], sources = [] } = {}) {
  const deptMap = new Map(departments.map((d) => [d.id, d]));
  const sourceMap = new Map(sources.map((s) => [s.id, s]));

  const primaryDepartment = deptMap.get(asset?.primaryDepartmentId) || null;
  const secondaryDepartments = (asset?.secondaryDepartmentIds || [])
    .map((id) => deptMap.get(id))
    .filter(Boolean);

  const certainty = asset?.ownershipCertainty || 'unverified';
  const certaintyMeta = OWNERSHIP_CERTAINTY_META[certainty] || OWNERSHIP_CERTAINTY_META.unverified;
  const isUncertain = certainty !== 'confirmed';

  const uncertaintySteps = [];
  if (certainty === 'shared_overlap') {
    uncertaintySteps.push(
      'Send one dated written notice naming both the premises office (e.g., School/Anganwadi) and the Gram Panchayat/PHED technical desk.',
      'Do not wait for internal hand-off if water is suspected contaminated; request testing via District Water Testing Lab / JJM-WQMIS directly.',
    );
  } else if (certainty === 'disputed') {
    uncertaintySteps.push(
      'Do not accept verbal refusal based on boundary disputes; request a dated written acknowledgement.',
      'Submit copies simultaneously to neighbouring Gram Panchayat(s) and Block PHED/RWSS Sub-Division requesting joint ownership verification.',
      'If no written owner is assigned, escalate on CPGRAMS attaching the landmark description and dates approached.',
    );
  } else if (certainty === 'unverified') {
    uncertaintySteps.push(
      'Check for a painted stencil code on the handpump platform or ask the Gram Panchayat Secretary to verify the asset register entry.',
      'Use the nearest official Block PHED/RWSS desk as fallback while keeping the complaint copy offline.',
    );
  }

  const relevantChannels = channels.filter(
    (ch) => ch.stateId === 'all' || ch.stateId === asset?.stateId,
  );
  const citedSources = (asset?.sourceIds || [])
    .map((id) => sourceMap.get(id))
    .filter(Boolean);

  return {
    certainty,
    certaintyMeta,
    isUncertain,
    ownershipWarning: isUncertain ? certaintyMeta.guidance : '',
    uncertaintySteps,
    primaryDepartment,
    secondaryDepartments,
    recommendedChannels: relevantChannels,
    officialSources: citedSources,
  };
}

/**
 * Returns a safe display location string that never exposes raw precise coordinates.
 */
export function buildSafeLocationSummary(location = {}, precisionOverride = null) {
  const mode = precisionOverride || location?.precision || 'block_only';
  if (mode === 'block_only') {
    return coarsenCoordinates({ precision: 'block_only' });
  }
  return coarsenCoordinates({
    lat: location?.approxLat ?? location?.lat,
    lng: location?.approxLng ?? location?.lng,
    precision: mode,
  });
}

/**
 * Filters directory assets against UI filter criteria.
 */
export function filterAssets(
  assets = [],
  filters = {},
  { referenceDate = TRACKER_META.referenceDate, duplicateAssetIds = new Set() } = {},
) {
  const q = String(filters.query || '').trim().toLowerCase();

  return assets.filter((asset) => {
    if (filters.hideSuperseded && asset.status === 'decommissioned') return false;
    if (filters.stateId && filters.stateId !== 'all' && asset.stateId !== filters.stateId) {
      return false;
    }
    if (filters.assetType && filters.assetType !== 'all' && asset.assetType !== filters.assetType) {
      return false;
    }
    if (filters.status && filters.status !== 'all' && asset.status !== filters.status) {
      return false;
    }
    if (
      filters.ownershipCertainty &&
      filters.ownershipCertainty !== 'all' &&
      asset.ownershipCertainty !== filters.ownershipCertainty
    ) {
      return false;
    }
    if (filters.trackingAvailability === 'published' && asset.publicTrackingStatus === 'not_published') {
      return false;
    }
    if (filters.trackingAvailability === 'missing' && asset.publicTrackingStatus !== 'not_published') {
      return false;
    }
    if (filters.showOnlyDuplicates && !duplicateAssetIds.has(asset.id)) {
      return false;
    }
    if (filters.freshness && filters.freshness !== 'all') {
      const fr = evaluateFreshness(asset.lastVerifiedAt, referenceDate);
      if (filters.freshness === 'fresh' && fr.state !== 'fresh') return false;
      if (filters.freshness === 'stale' && fr.state !== 'stale') return false;
    }
    if (q) {
      const haystack = [
        asset.id,
        asset.externalRef,
        asset.name,
        ...(asset.aliases || []),
        asset.blockName,
        asset.gramPanchayat,
        asset.hamletLabel,
        asset.statusNote,
        ASSET_TYPE_LABELS[asset.assetType] || '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Sorts filtered asset records deterministically.
 */
export function sortAssets(
  assets = [],
  sortBy = 'severity',
  { referenceDate = TRACKER_META.referenceDate } = {},
) {
  const list = [...assets];
  if (sortBy === 'name') {
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }
  if (sortBy === 'recently_verified') {
    return list.sort((a, b) =>
      String(b.lastVerifiedAt || '').localeCompare(String(a.lastVerifiedAt || '')),
    );
  }
  if (sortBy === 'ownership_risk') {
    const rank = { disputed: 0, unverified: 1, shared_overlap: 2, confirmed: 3 };
    return list.sort(
      (a, b) =>
        (rank[a.ownershipCertainty] ?? 9) - (rank[b.ownershipCertainty] ?? 9) ||
        a.name.localeCompare(b.name),
    );
  }
  // Default: highest safety/repair severity first, then fresher entries
  return list.sort((a, b) => {
    const pA = ASSET_STATUS_META[a.status]?.priority ?? 9;
    const pB = ASSET_STATUS_META[b.status]?.priority ?? 9;
    if (pA !== pB) return pA - pB;
    const dA = evaluateFreshness(a.lastVerifiedAt, referenceDate).ageDays ?? 9999;
    const dB = evaluateFreshness(b.lastVerifiedAt, referenceDate).ageDays ?? 9999;
    return dA - dB;
  });
}

/**
 * Computes summary audit counters for the directory header strip.
 */
export function buildDatasetAudit(
  assets = [],
  sources = [],
  referenceDate = TRACKER_META.referenceDate,
) {
  const dup = detectDuplicateAssets(assets);
  const urgentCount = assets.filter((a) =>
    ['suspected_contamination', 'unsafe_structural', 'non_functional'].includes(a.status),
  ).length;
  const uncertainOwnershipCount = assets.filter((a) => a.ownershipCertainty !== 'confirmed').length;
  const trackingAvailableCount = assets.filter(
    (a) => a.publicTrackingStatus && a.publicTrackingStatus !== 'not_published',
  ).length;
  const staleSourceCount = sources.filter(
    (s) => evaluateFreshness(s.lastVerifiedAt, referenceDate).state === 'stale',
  ).length;

  return {
    totalAssets: assets.length,
    urgentCount,
    uncertainOwnershipCount,
    duplicateClusterCount: dup.clusters.length,
    duplicateAssetCount: dup.assetToClusterId.size,
    trackingAvailableCount,
    staleSourceCount,
    demoRecordCount: assets.filter((a) => a.dataKind === 'illustrative_demo').length,
  };
}

/**
 * Builds a privacy-minimized, provenance-stamped local repair report packet
 * ready to save offline or copy into an official filing channel.
 */
export function buildRepairReportPacket({
  draft = {},
  asset = null,
  mapping = null,
  duplicateMatches = [],
  existingClusterId = '',
  nowIso = new Date().toISOString(),
} = {}) {
  const safeLocation =
    draft.assetMode === 'existing' && asset
      ? coarsenCoordinates({
          lat: draft.rawLat !== '' && draft.rawLat != null ? draft.rawLat : asset.location?.approxLat,
          lng: draft.rawLng !== '' && draft.rawLng != null ? draft.rawLng : asset.location?.approxLng,
          precision: draft.locationPrecision || asset.location?.precision || 'gp_approx_2dp',
        })
      : coarsenCoordinates({
          lat: draft.rawLat,
          lng: draft.rawLng,
          precision: draft.locationPrecision || 'gp_approx_2dp',
        });

  const condition = CONDITION_META[draft.condition] ? draft.condition : 'non_functional';
  const packetCore = {
    id: draft.id || `rwrt-${Date.now()}`,
    createdAt: String(nowIso).slice(0, 40),
    assetMode: draft.assetMode === 'unlisted' ? 'unlisted' : 'existing',
    assetId: asset ? asset.id : '',
    assetName: redactReportText(
      asset ? asset.name : draft.assetName || 'Unlisted rural water asset',
      { max: 160, multiline: false },
    ),
    assetType: asset ? asset.assetType : draft.assetType || 'handpump_mark_ii',
    gramPanchayat: redactReportText(
      asset ? asset.gramPanchayat : draft.gramPanchayat || '',
      { max: 120, multiline: false },
    ),
    blockName: redactReportText(
      asset ? asset.blockName : draft.blockName || '',
      { max: 120, multiline: false },
    ),
    condition,
    observedDate: isValidIsoDate(draft.observedDate) ? draft.observedDate : '',
    affectedHouseholdsBand: redactReportText(draft.affectedHouseholdsBand || 'unspecified', {
      max: 40,
      multiline: false,
    }),
    summary: redactReportText(draft.summary || '', { max: 1200, multiline: true }),
    evidenceUrl: safeOfficialUrl(draft.evidenceUrl || ''),
    docketRefMasked: maskDocketId(draft.docketRef || ''),
    trackingMilestone: draft.docketRef ? 'docket_logged' : 'reported_locally',
    location: safeLocation,
    ownershipCertainty: asset ? asset.ownershipCertainty : 'unverified',
    primaryDepartmentName: mapping?.primaryDepartment?.name || 'Gram Panchayat / VWSC & Block PHED/RWSS',
    ownershipWarning:
      mapping?.ownershipWarning ||
      (asset ? '' : 'Unlisted asset ownership not verified; verify asset register with Gram Panchayat.'),
    duplicateWarning:
      existingClusterId
        ? `Linked directory record belongs to duplicate review cluster ${existingClusterId}; verify physical stencil ID before filing duplicate tickets.`
        : duplicateMatches.length > 0
          ? `Resembles ${duplicateMatches.length} existing directory record(s); check before creating a separate entry.`
          : '',
    provenance: {
      issueNumber: TRACKER_META.issueNumber,
      assetDataKind: asset ? asset.dataKind : 'resident_offline_draft',
      referenceDate: TRACKER_META.referenceDate,
      sourceIds: asset?.sourceIds ? [...asset.sourceIds] : ['src-jjm-wqms-framework'],
    },
    submissionState: 'NOT_SUBMITTED_LOCAL_ONLY',
  };

  const checksum = computeChecksum(JSON.stringify(packetCore));
  return { ...packetCore, checksum };
}

/**
 * Formats a plain-text requisition memo suitable for offline printing or copying
 * to a Gram Panchayat register, Block PHED office, or CPGRAMS form.
 */
export function formatPrintableReportMemo(packet = {}) {
  const condLabel = CONDITION_META[packet.condition]?.label || packet.condition || 'Unspecified';
  const typeLabel = ASSET_TYPE_LABELS[packet.assetType] || packet.assetType || 'Water asset';
  const milestoneLabel =
    TRACKING_MILESTONE_LABELS[packet.trackingMilestone] || packet.trackingMilestone || 'Reported locally';
  const lines = [
    'PUBLIC DRINKING WATER ASSET REPAIR PREPARATION MEMO',
    'Status: LOCAL DRAFT ONLY (NOT SUBMITTED BY CIVIC HELP SETU)',
    `Integrity checksum: ${packet.checksum || 'pending'}`,
    '',
    `Asset: ${packet.assetName || 'Unnamed asset'} (${typeLabel})`,
    `Asset ID / Kind: ${packet.assetId || 'unlisted'} | ${packet.provenance?.assetDataKind || 'resident_offline_draft'}`,
    `Location: ${packet.gramPanchayat || 'Unspecified GP'}, Block ${packet.blockName || 'Unspecified Block'}`,
    `Safe Coordinates: ${packet.location?.label || 'Omitted'}`,
    `Condition: ${condLabel}`,
    `Observed Date: ${packet.observedDate || 'Not specified'}`,
    `Affected Households (band): ${packet.affectedHouseholdsBand || 'unspecified'}`,
    `Responsible Department: ${packet.primaryDepartmentName || 'Verify with GP/PHED'}`,
    `Ownership Certainty: ${OWNERSHIP_CERTAINTY_META[packet.ownershipCertainty]?.label || 'Unverified'}`,
    `Local Tracking Milestone: ${milestoneLabel}`,
  ];
  if (packet.docketRefMasked) {
    lines.push(`Official Docket Reference (masked): ${packet.docketRefMasked}`);
  }
  if (packet.ownershipWarning) {
    lines.push(`Ownership Note: ${packet.ownershipWarning}`);
  }
  if (packet.duplicateWarning) {
    lines.push(`Duplicate Review Note: ${packet.duplicateWarning}`);
  }
  lines.push('', 'Issue Summary (privacy-redacted):', packet.summary || '(none)');
  if (packet.evidenceUrl) {
    lines.push('', `Supporting Public URL: ${packet.evidenceUrl}`);
  }
  lines.push(
    '',
    'Safety Reminder:',
    CONDITION_META[packet.condition]?.safetyNote ||
      'Confirm repair and water safety with the responsible local water authority.',
  );
  return lines.join('\n');
}
