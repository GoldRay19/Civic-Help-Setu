import {
  ALLOWED_SOURCE_HOSTS,
  DEFAULT_REFERENCE_DATE,
  DEPARTMENT_DIRECTORY,
  ISSUE_CATEGORIES,
  LOCATION_PRECISION_LEVELS,
  OFFICIAL_CHANNELS,
  OWNERSHIP_STATES,
  STALE_DAYS,
} from './catalog.js';

const STOP_WORDS = new Set([
  'the',
  'and',
  'near',
  'at',
  'by',
  'of',
  'for',
  'in',
  'on',
  'public',
  'water',
  'handpump',
  'pump',
  'asset',
  'reference',
  'example',
]);

const MS_PER_DAY = 86400000;

export function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeAssetCode(value) {
  return String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .trim();
}

export function tokenize(value) {
  return normalizeText(value)
    .split(' ')
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function isValidIsoDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const parsed = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

export function isValidIsoTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return !Number.isNaN(ms) && new Date(ms).toISOString().replace('.000Z', 'Z') === value;
}

export function validateSourceUrl(rawUrl, allowedHosts = ALLOWED_SOURCE_HOSTS) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, reason: 'URL is required' };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Malformed URL' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS official source URLs are accepted' };
  }
  if (parsed.username || parsed.password || parsed.port) {
    return { valid: false, reason: 'URL must not include credentials or a custom port' };
  }
  if (Array.isArray(allowedHosts) && allowedHosts.length > 0 && !allowedHosts.includes(parsed.hostname)) {
    return { valid: false, reason: `Host ${parsed.hostname} is not in the allow-listed official portals` };
  }
  return { valid: true, url: parsed.toString(), hostname: parsed.hostname };
}

export function validateProvenanceRecord(record, today = DEFAULT_REFERENCE_DATE, options = {}) {
  const { allowUnlistedHost = false } = options;
  const errors = [];
  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Missing provenance object'] };
  }
  if (!record.recordId || typeof record.recordId !== 'string' || !/^[a-z0-9][a-z0-9_-]{2,79}$/i.test(record.recordId)) {
    errors.push('Invalid or missing recordId');
  }
  if (!record.sourceTitle || !String(record.sourceTitle).trim()) {
    errors.push('Missing sourceTitle');
  }
  if (!record.authority || !String(record.authority).trim()) {
    errors.push('Missing authority');
  }
  const allowedKinds = ['official-guideline', 'historical-assessment', 'illustrative-reference', 'resident-local-draft'];
  if (!allowedKinds.includes(record.sourceKind)) {
    errors.push('Invalid sourceKind');
  }
  if (record.sourceKind !== 'resident-local-draft') {
    const urlCheck = validateSourceUrl(record.sourceUrl, allowUnlistedHost ? [] : ALLOWED_SOURCE_HOSTS);
    if (!urlCheck.valid) errors.push(urlCheck.reason);
  } else if (record.sourceUrl) {
    const urlCheck = validateSourceUrl(record.sourceUrl, []);
    if (!urlCheck.valid) errors.push(urlCheck.reason);
  }
  if (!isValidIsoDay(today)) {
    errors.push('Invalid reference date');
  }
  const hasTimestamp = isValidIsoTimestamp(record.lastVerifiedAt);
  const hasDay = isValidIsoDay(record.lastVerifiedAt);
  if (!hasTimestamp && !hasDay) {
    errors.push('Invalid lastVerifiedAt timestamp');
  } else {
    const verifiedDay = String(record.lastVerifiedAt).slice(0, 10);
    if (isValidIsoDay(today) && verifiedDay > today) {
      errors.push('lastVerifiedAt cannot be in the future');
    }
    if (record.publishedDate !== null && record.publishedDate !== undefined) {
      if (!isValidIsoDay(record.publishedDate)) {
        errors.push('Invalid publishedDate');
      } else if (record.publishedDate > verifiedDay) {
        errors.push('publishedDate cannot be after lastVerifiedAt');
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function getProvenanceFreshness(record, today = DEFAULT_REFERENCE_DATE) {
  const validation = validateProvenanceRecord(record, today);
  if (!validation.valid) {
    return { status: 'incomplete', ageDays: null, isStale: true, isLive: false, errors: validation.errors };
  }
  if (record.verificationState === 'conflicting') {
    return { status: 'conflicting', ageDays: null, isStale: false, isLive: false, errors: [] };
  }
  const verifiedDay = String(record.lastVerifiedAt).slice(0, 10);
  const ageDays = Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${verifiedDay}T00:00:00Z`)) / MS_PER_DAY));
  const isStale = ageDays > STALE_DAYS;
  if (record.sourceKind === 'resident-local-draft') {
    return { status: 'local-only', ageDays, isStale, isLive: false, errors: [] };
  }
  if (record.sourceKind === 'historical-assessment') {
    return { status: isStale ? 'stale-historical' : 'historical', ageDays, isStale, isLive: false, errors: [] };
  }
  if (record.sourceKind === 'illustrative-reference') {
    return { status: isStale ? 'stale-reference' : 'unverified-reference', ageDays, isStale, isLive: false, errors: [] };
  }
  return { status: isStale ? 'stale' : 'verified', ageDays, isStale, isLive: false, errors: [] };
}

export function indexProvenanceAssets(assets, today = DEFAULT_REFERENCE_DATE) {
  const seenAssetIds = new Set();
  const seenRecordIds = new Set();
  const valid = [];
  const rejected = [];

  for (const asset of assets || []) {
    const provCheck = validateProvenanceRecord(asset?.provenance, today);
    const idOk = typeof asset?.id === 'string' && asset.id.trim().length > 0;
    const provId = asset?.provenance?.recordId;
    const dupAssetId = idOk && seenAssetIds.has(asset.id);
    const dupProvId = provId && seenRecordIds.has(provId);

    if (!idOk || dupAssetId || dupProvId || !provCheck.valid) {
      rejected.push({
        asset,
        reasons: [
          ...(!idOk ? ['Missing asset id'] : []),
          ...(dupAssetId ? ['Duplicate asset id'] : []),
          ...(dupProvId ? ['Duplicate provenance recordId'] : []),
          ...provCheck.errors,
        ],
      });
      continue;
    }
    seenAssetIds.add(asset.id);
    seenRecordIds.add(provId);
    valid.push({
      ...asset,
      provenanceFreshness: getProvenanceFreshness(asset.provenance, today),
    });
  }

  return { valid, rejected };
}

export function roundCoordinate(value, decimals) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function sanitizeLocation(coordinates, precisionId = 'block-village') {
  const level = LOCATION_PRECISION_LEVELS.find((item) => item.id === precisionId) || LOCATION_PRECISION_LEVELS[2];
  if (level.id === 'omit' || level.decimals === null) {
    return {
      precision: 'omit',
      approxAccuracy: level.approxAccuracy,
      coordinates: null,
      masked: Boolean(coordinates),
      note: 'Coordinates omitted; use public landmark and Gram Panchayat details only.',
    };
  }
  const lat = Number(coordinates?.lat);
  const lng = Number(coordinates?.lng);
  if (
    coordinates === null ||
    coordinates === undefined ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      precision: level.id,
      approxAccuracy: level.approxAccuracy,
      coordinates: null,
      masked: false,
      note: 'No valid coordinates supplied; landmark-only location retained.',
    };
  }
  const roundedLat = roundCoordinate(lat, level.decimals);
  const roundedLng = roundCoordinate(lng, level.decimals);
  const wasRounded = roundedLat !== lat || roundedLng !== lng;
  return {
    precision: level.id,
    approxAccuracy: level.approxAccuracy,
    coordinates: { lat: roundedLat, lng: roundedLng },
    masked: wasRounded,
    note: wasRounded
      ? `Coordinates rounded to ${level.decimals} decimal places for resident privacy.`
      : `Coordinates stored at ${level.label} precision.`,
  };
}

export function detectSensitiveText(rawText) {
  const text = String(rawText ?? '');
  const flags = [];
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) {
    flags.push({ type: 'aadhaar-like', message: 'Possible 12-digit ID/Aadhaar-like number detected' });
  }
  if (/(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/.test(text)) {
    flags.push({ type: 'phone', message: 'Possible 10-digit mobile number detected' });
  }
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text)) {
    flags.push({ type: 'email', message: 'Email address detected' });
  }
  if (/-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/.test(text)) {
    flags.push({ type: 'exact-coordinates', message: 'High-precision raw coordinates detected; use coarse precision instead' });
  }
  return flags;
}

export function redactSensitiveText(rawText) {
  return String(rawText ?? '')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED-ID]')
    .replace(/(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/g, '[REDACTED-PHONE]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED-EMAIL]')
    .replace(/-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/g, '[REDACTED-COORDS]');
}

export function haversineMeters(a, b) {
  if (!a || !b) return Infinity;
  const lat1 = Number(a.lat);
  const lng1 = Number(a.lng);
  const lat2 = Number(b.lat);
  const lng2 = Number(b.lng);
  if (![lat1, lng1, lat2, lng2].every(Number.isFinite)) return Infinity;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const earthRadiusM = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * s2 * s2;
  return 2 * earthRadiusM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function jaccardSimilarity(tokensA, tokensB) {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let overlap = 0;
  for (const token of setA) {
    if (setB.has(token)) overlap += 1;
  }
  return overlap / new Set([...setA, ...setB]).size;
}

/**
 * Finds likely duplicate assets using exact code, normalized name + jurisdiction,
 * token similarity inside the same Gram Panchayat/district, or close proximity.
 * Assets in different districts are not flagged solely by shared names (e.g., "Primary School Handpump").
 */
export function findDuplicateAssets(candidate, existingAssets = [], options = {}) {
  const { proximityMeters = 250, tokenThreshold = 0.5 } = options;
  if (!candidate || typeof candidate !== 'object') return [];

  const candCode = normalizeAssetCode(candidate.assetCode);
  const candState = normalizeText(candidate.state);
  const candDistrict = normalizeText(candidate.district);
  const candGp = normalizeText(candidate.gramPanchayat);
  const candName = normalizeText(candidate.name);
  const candTokens = tokenize(`${candidate.name || ''} ${candidate.landmark || ''}`);

  const matches = [];
  for (const existing of existingAssets) {
    if (!existing || (candidate.id && existing.id === candidate.id)) continue;

    const reasons = [];
    let score = 0;

    const exCode = normalizeAssetCode(existing.assetCode);
    if (candCode && exCode && candCode === exCode) {
      reasons.push('exact-asset-code');
      score = Math.max(score, 1.0);
    }

    const exState = normalizeText(existing.state);
    const exDistrict = normalizeText(existing.district);
    const exGp = normalizeText(existing.gramPanchayat);
    const exName = normalizeText(existing.name);

    const sameState = candState && exState && candState === exState;
    const sameDistrict = sameState && candDistrict && exDistrict && candDistrict === exDistrict;
    const sameGp = sameDistrict && candGp && exGp && candGp === exGp;

    if (sameDistrict && candName && exName && candName === exName) {
      reasons.push('same-name-and-district');
      score = Math.max(score, 0.92);
    }

    if (sameGp) {
      const exTokens = tokenize(`${existing.name || ''} ${existing.landmark || ''}`);
      const similarity = jaccardSimilarity(candTokens, exTokens);
      if (similarity >= tokenThreshold) {
        reasons.push('similar-landmark-in-same-gp');
        score = Math.max(score, Number((0.6 + similarity * 0.3).toFixed(2)));
      }
    }

    const distanceM = haversineMeters(candidate.coordinates, existing.coordinates);
    if (
      Number.isFinite(distanceM) &&
      distanceM <= proximityMeters &&
      (!candState || !exState || sameState) &&
      (!candidate.assetType || !existing.assetType || candidate.assetType === existing.assetType)
    ) {
      reasons.push('nearby-coordinates');
      score = Math.max(score, distanceM <= 50 ? 0.88 : 0.72);
    }

    if (reasons.length > 0) {
      matches.push({
        existingId: existing.id,
        existingCode: existing.assetCode,
        existingName: existing.name,
        district: existing.district,
        gramPanchayat: existing.gramPanchayat,
        distanceMeters: Number.isFinite(distanceM) ? Math.round(distanceM) : null,
        confidence: score >= 0.9 ? 'high' : 'possible',
        score,
        reasons,
        ownershipConflict:
          Boolean(candidate.primaryDepartmentId) &&
          Boolean(existing.primaryDepartmentId) &&
          candidate.primaryDepartmentId !== existing.primaryDepartmentId,
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score || String(a.existingId).localeCompare(String(b.existingId)));
}

/**
 * Reconciles a primary asset with a confirmed duplicate record without discarding provenance
 * or hiding conflicting custodian claims.
 */
export function mergeDuplicateAssets(primary, duplicate) {
  const owners = [primary?.primaryDepartmentId, duplicate?.primaryDepartmentId].filter(Boolean);
  const uniqueOwners = [...new Set(owners)];
  const candidateDepartmentIds = [
    ...new Set([
      ...(primary?.candidateDepartmentIds || []),
      ...(duplicate?.candidateDepartmentIds || []),
      ...uniqueOwners,
    ]),
  ];

  let ownershipState = primary?.ownershipState || 'uncertain';
  let primaryDepartmentId = primary?.primaryDepartmentId || null;
  if (uniqueOwners.length > 1) {
    ownershipState = 'disputed';
    primaryDepartmentId = null;
  } else if (primary?.ownershipState === 'disputed' || duplicate?.ownershipState === 'disputed') {
    ownershipState = 'disputed';
    primaryDepartmentId = null;
  } else if (uniqueOwners.length === 1 && primary?.ownershipState === 'confirmed' && duplicate?.ownershipState === 'confirmed') {
    ownershipState = 'confirmed';
    primaryDepartmentId = uniqueOwners[0];
  } else if (!primaryDepartmentId && uniqueOwners.length === 1 && duplicate?.ownershipState === 'confirmed') {
    ownershipState = 'uncertain';
    primaryDepartmentId = null;
  } else if (['uncertain', 'unassigned'].includes(duplicate?.ownershipState) && ownershipState !== 'confirmed') {
    ownershipState = duplicate.ownershipState;
  }

  const mergedFlags = [...new Set([...(primary?.activeIssueFlags || []), ...(duplicate?.activeIssueFlags || [])])];
  const mergedProvenanceHistory = [
    ...(primary?.provenanceHistory || (primary?.provenance ? [primary.provenance] : [])),
    ...(duplicate?.provenance ? [duplicate.provenance] : []),
  ];
  const mergedChannelIds = [...new Set([...(primary?.channelIds || []), ...(duplicate?.channelIds || [])])];

  return {
    ...primary,
    ownershipState,
    primaryDepartmentId,
    candidateDepartmentIds,
    activeIssueFlags: mergedFlags,
    channelIds: mergedChannelIds,
    mergedFromIds: [...new Set([...(primary?.mergedFromIds || []), duplicate?.id].filter(Boolean))],
    provenanceHistory: mergedProvenanceHistory,
  };
}

export function resolveOwnershipRouting(asset, channels = OFFICIAL_CHANNELS, departments = DEPARTMENT_DIRECTORY) {
  const deptById = new Map(departments.map((d) => [d.id, d]));
  const stateKey = Object.hasOwn(OWNERSHIP_STATES, asset?.ownershipState) ? asset.ownershipState : 'uncertain';
  const stateMeta = OWNERSHIP_STATES[stateKey];

  const primaryDept =
    stateKey === 'confirmed' && asset?.primaryDepartmentId ? deptById.get(asset.primaryDepartmentId) || null : null;

  const candidateIds =
    Array.isArray(asset?.candidateDepartmentIds) && asset.candidateDepartmentIds.length > 0
      ? asset.candidateDepartmentIds
      : ['dept-gp-vwsc', 'dept-phed-rwss', 'dept-block-dev'];

  const candidateDepartments = [...new Set(candidateIds)]
    .map((id) => deptById.get(id))
    .filter(Boolean);

  const effectiveRequiresConfirmation = stateMeta.requiresCustodyConfirmation || !primaryDept;

  const assetState = asset?.state || '';
  const matchedChannels = channels.filter((ch) => {
    if (Array.isArray(asset?.channelIds) && asset.channelIds.includes(ch.id)) return true;
    return ch.state === 'India' || (assetState && ch.state === assetState);
  });

  const custodyChecklist = effectiveRequiresConfirmation
    ? [
        'Ask the Gram Panchayat Secretary / VWSC whether this asset appears in the village handpump/water asset register.',
        'Ask the Block PHED / RWSS office to confirm whether maintenance rests with the department, contractor, or Panchayat.',
        'Retain written acknowledgement or meeting record of custody confirmation before closing or redirecting the complaint.',
      ]
    : [];

  return {
    ownershipState: effectiveRequiresConfirmation && stateKey === 'confirmed' ? 'uncertain' : stateKey,
    ownershipLabel: effectiveRequiresConfirmation && stateKey === 'confirmed' ? OWNERSHIP_STATES.uncertain.label : stateMeta.label,
    requiresCustodyConfirmation: effectiveRequiresConfirmation,
    primaryDepartment: primaryDept,
    candidateDepartments,
    recommendedAction: effectiveRequiresConfirmation
      ? 'Request written custody confirmation from the candidate departments alongside the repair request.'
      : `Route the repair request first to ${primaryDept.name}, keeping block/district escalation ready.`,
    custodyChecklist,
    channels: matchedChannels,
  };
}

export function buildDedupKey({ assetId, assetCode, category, state, district, landmark, observedDate }) {
  const parts = [
    normalizeAssetCode(assetId || assetCode) || 'manual',
    normalizeText(category || 'general'),
    normalizeText(state || 'na'),
    normalizeText(district || 'na'),
    normalizeText(landmark || 'na').slice(0, 40),
    String(observedDate || '').slice(0, 10) || 'undated',
  ];
  const joined = parts.join('|');
  let hash = 2166136261;
  for (let i = 0; i < joined.length; i += 1) {
    hash ^= joined.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `rwr-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function buildRepairReportText(report, routing) {
  const category = ISSUE_CATEGORIES.find((item) => item.id === report.category);
  const lines = [
    'PUBLIC HANDPUMP / RURAL DRINKING WATER REPAIR REQUEST (CITIZEN DRAFT)',
    '--------------------------------------------------------------------',
    `Local deduplication key: ${report.dedupKey}`,
    `Local tracking status: ${report.localStatus} (NOT transmitted to any authority)`,
    `Issue category: ${category ? category.label : report.category}`,
    `Date observed: ${report.observedDate || 'Not specified'}`,
    '',
    'Asset details:',
    `- Asset name: ${report.assetName || 'Not specified'}`,
    `- Asset code: ${report.assetCode || 'Not assigned / verify locally'}`,
    `- State / District: ${report.state || 'Verify state'} / ${report.district || 'Verify district'}`,
    `- Block / Gram Panchayat: ${report.block || 'Verify'} / ${report.gramPanchayat || 'Verify'}`,
    `- Public landmark: ${report.landmark || 'Not specified'}`,
    `- Location precision: ${report.location?.approxAccuracy || 'Landmark only'}`,
    ...(report.location?.coordinates
      ? [`- Coarse coordinates (rounded): ${report.location.coordinates.lat}, ${report.location.coordinates.lng}`]
      : ['- Coarse coordinates: Omitted for privacy']),
    '',
    'Department mapping & ownership:',
    `- Ownership status: ${routing.ownershipLabel}`,
    ...(routing.primaryDepartment
      ? [`- Primary custodian: ${routing.primaryDepartment.name}`]
      : [
          '- Primary custodian: Unconfirmed — custody clarification requested',
          `- Candidate departments: ${routing.candidateDepartments.map((d) => d.name).join('; ')}`,
        ]),
    `- Routing note: ${routing.recommendedAction}`,
    ...(routing.requiresCustodyConfirmation
      ? ['', 'Custody clarification requested:', ...routing.custodyChecklist.map((item) => `- ${item}`)]
      : []),
    '',
    'Factual observation (privacy-checked):',
    report.description || 'No description entered.',
    '',
    'Official channels to verify before external submission:',
    ...routing.channels.map((ch) => `- ${ch.title}: ${ch.url} (${ch.verificationState})`),
    '',
    'Disclaimer: Prepared offline/locally in Civic Help Setu. Verify current official channels before filing.',
  ];
  return lines.join('\n');
}

export function filterAssets(assets, { query = '', state = 'All', ownership = 'All', status = 'All', type = 'All' } = {}) {
  const q = normalizeText(query);
  return (assets || []).filter((asset) => {
    if (state !== 'All' && asset.state !== state) return false;
    if (ownership !== 'All' && asset.ownershipState !== ownership) return false;
    if (status !== 'All' && asset.publicStatus !== status) return false;
    if (type !== 'All' && asset.assetType !== type) return false;
    if (!q) return true;
    const haystack = normalizeText(
      [
        asset.assetCode,
        asset.name,
        asset.state,
        asset.district,
        asset.block,
        asset.gramPanchayat,
        asset.landmark,
        asset.ownershipNote,
      ].join(' ')
    );
    return haystack.includes(q);
  });
}
