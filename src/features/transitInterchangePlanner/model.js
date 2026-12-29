import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { validReview } from '../../services/sourceReviewContract.js';

export const IMPORT_SCHEMA_VERSION = 1;
export const MAX_IMPORT_BYTES = 1024 * 1024;
export const MAX_RECORDS = 5000;
export const SOURCE_REVIEW_DAYS = 90;
export const OUTAGE_REVIEW_HOURS = 12;
const ID = /^[a-z0-9][a-z0-9._-]{1,79}$/i;
const label = (value, max = 240) => typeof value === 'string' && value.trim().length > 0 && value.length <= max && !/[<>]/.test(value);
const maybeLabel = (value, max = 240) => value === null || value === undefined || (typeof value === 'string' && value.length <= max && !/[<>]/.test(value));
const id = value => typeof value === 'string' && ID.test(value);
const day = value => value === null || value === undefined || (typeof value === 'string' && parseDay(value));
const instant = value => value === null || value === undefined || day(value) ||
  (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value)));
const list = value => Array.isArray(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const unique = rows => new Set(rows).size === rows.length;
const keysOnly = (value, allowed) => object(value) && Object.keys(value).every(key => allowed.includes(key));

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && value.length <= 2048;
  } catch {
    return false;
  }
}

function validJurisdiction(value) {
  return keysOnly(value, ['country', 'state', 'district', 'locality']) &&
    label(value.country, 80) && maybeLabel(value.state, 80) && maybeLabel(value.district, 100) && maybeLabel(value.locality, 120);
}

function validVersion(row) {
  return id(row.id) && Number.isSafeInteger(row.version) && row.version > 0 &&
    row.previousVersion === (row.version === 1 ? null : row.version - 1);
}

function validateVersionChains(rows, kind, errors) {
  const groups = new Map();
  for (const row of rows) {
    const key = row.id + ':' + row.version;
    if (groups.has(key)) errors.push('Duplicate ' + kind + ' version: ' + key);
    groups.set(key, row);
  }
  const ids = [...new Set(rows.map(row => row.id))];
  for (const rowId of ids) {
    const history = rows.filter(row => row.id === rowId).sort((a, b) => a.version - b.version);
    const scopeFields = {
      sources: ['authorityId'], stations: ['authorityId', 'jurisdiction'], assets: ['authorityId', 'stationId', 'type'],
      transfers: ['authorityId', 'fromStationId', 'toStationId'], notices: ['authorityId', 'assetId'],
    }[kind] || [];
    history.forEach((row, index) => {
      if (row.version !== index + 1 || row.previousVersion !== (index ? history[index - 1].version : null)) {
        errors.push('Incomplete ' + kind + ' version history: ' + rowId);
      }
      if (index && scopeFields.some(field => JSON.stringify(row[field]) !== JSON.stringify(history[0][field]))) {
        errors.push('Changed identity or jurisdiction in ' + kind + ' history: ' + rowId);
      }
    });
  }
}

function validSource(row) {
  return keysOnly(row, ['id', 'title', 'url', 'authorityId', 'jurisdiction', 'publishedAt', 'effectiveFrom', 'effectiveUntil', 'lastVerifiedAt', 'retrievedAt', 'version', 'previousVersion', 'reviewStatus']) &&
    validVersion(row) && label(row.title) && httpsUrl(row.url) && id(row.authorityId) && validJurisdiction(row.jurisdiction) &&
    day(row.publishedAt) && day(row.effectiveFrom) && day(row.effectiveUntil) && day(row.lastVerifiedAt) && day(row.retrievedAt) &&
    (row.reviewStatus === undefined || ['verified', 'unverified', 'conflicted', 'unavailable'].includes(row.reviewStatus)) &&
    (row.effectiveFrom == null || row.effectiveUntil == null || row.effectiveUntil >= row.effectiveFrom);
}

function validAuthority(row) {
  return keysOnly(row, ['id', 'name', 'jurisdiction', 'sourceIds']) && id(row.id) && label(row.name) &&
    validJurisdiction(row.jurisdiction) && list(row.sourceIds) && row.sourceIds.every(id);
}

function validStation(row) {
  const statuses = ['step-free', 'stairs', 'unknown'];
  return keysOnly(row, ['id', 'version', 'previousVersion', 'authorityId', 'name', 'jurisdiction', 'sourceId', 'lastVerifiedAt', 'access']) &&
    validVersion(row) && id(row.authorityId) && label(row.name) && validJurisdiction(row.jurisdiction) && id(row.sourceId) && day(row.lastVerifiedAt) &&
    keysOnly(row.access, ['stepFree', 'boarding', 'wayfinding', 'information']) &&
    ['stepFree', 'boarding', 'wayfinding', 'information'].every(field => statuses.includes(row.access[field]));
}

function validAsset(row) {
  return keysOnly(row, ['id', 'version', 'previousVersion', 'authorityId', 'stationId', 'type', 'status', 'lastVerifiedAt', 'sourceId']) &&
    validVersion(row) && id(row.authorityId) && id(row.stationId) && ['lift', 'ramp', 'bridge', 'boarding-point', 'other'].includes(row.type) &&
    ['operational', 'outage', 'unknown'].includes(row.status) && instant(row.lastVerifiedAt) && id(row.sourceId);
}

function validTransfer(row) {
  return keysOnly(row, ['id', 'version', 'previousVersion', 'authorityId', 'fromStationId', 'toStationId', 'stepFreeStatus', 'description', 'requiredAssetIds', 'sourceId', 'lastVerifiedAt']) &&
    validVersion(row) && id(row.authorityId) && id(row.fromStationId) && id(row.toStationId) && row.fromStationId !== row.toStationId &&
    ['step-free', 'stairs', 'unknown'].includes(row.stepFreeStatus) && label(row.description, 500) && list(row.requiredAssetIds) &&
    row.requiredAssetIds.every(id) && unique(row.requiredAssetIds) && id(row.sourceId) && day(row.lastVerifiedAt);
}

function validNotice(row) {
  return keysOnly(row, ['id', 'version', 'previousVersion', 'authorityId', 'assetId', 'status', 'title', 'publishedAt', 'effectiveFrom', 'effectiveUntil', 'lastVerifiedAt', 'sourceId']) &&
    validVersion(row) && id(row.authorityId) && id(row.assetId) && ['outage', 'resolved', 'unknown'].includes(row.status) &&
    label(row.title) && day(row.publishedAt) && day(row.effectiveFrom) && day(row.effectiveUntil) && instant(row.lastVerifiedAt) && id(row.sourceId) &&
    (row.effectiveFrom == null || row.effectiveUntil == null || row.effectiveUntil >= row.effectiveFrom);
}

/** Validates the versioned, source-linked import contract before any record is displayed. */
export function validateDataset(dataset) {
  const errors = [];
  if (!keysOnly(dataset, ['schemaVersion', 'datasetId', 'retrievedAt', 'authorities', 'sources', 'stations', 'assets', 'transfers', 'notices']) ||
      dataset.schemaVersion !== IMPORT_SCHEMA_VERSION || !id(dataset.datasetId) || !day(dataset.retrievedAt)) {
    return { valid: false, errors: ['Unsupported or malformed dataset header'] };
  }
  const collections = ['authorities', 'sources', 'stations', 'assets', 'transfers', 'notices'];
  if (!collections.every(key => list(dataset[key]))) return { valid: false, errors: ['All schema collections must be arrays'] };
  const total = collections.reduce((sum, key) => sum + dataset[key].length, 0);
  if (total > MAX_RECORDS) errors.push('Dataset exceeds the ' + MAX_RECORDS + ' record limit');
  if (!dataset.authorities.every(validAuthority)) errors.push('Invalid authority record');
  if (!dataset.sources.every(validSource)) errors.push('Invalid source record');
  if (!dataset.stations.every(validStation)) errors.push('Invalid station record');
  if (!dataset.assets.every(validAsset)) errors.push('Invalid lift or accessibility asset record');
  if (!dataset.transfers.every(validTransfer)) errors.push('Invalid transfer-path record');
  if (!dataset.notices.every(validNotice)) errors.push('Invalid notice record');
  if (errors.length) return { valid: false, errors };
  for (const key of collections) {
    const ids = dataset[key].map(row => row.id);
    if (key === 'authorities' && !unique(ids)) errors.push('Duplicate stable IDs in ' + key);
    if (['sources', 'stations', 'assets', 'transfers', 'notices'].includes(key)) validateVersionChains(dataset[key], key, errors);
  }
  const authorityIds = new Set(dataset.authorities.map(row => row.id));
  const sourceIds = new Set(dataset.sources.map(row => row.id));
  const stationIds = new Set(dataset.stations.map(row => row.id));
  const assetIds = new Set(dataset.assets.map(row => row.id));
  const authorityById = new Map(dataset.authorities.map(row => [row.id, row]));
  for (const source of dataset.sources) if (!authorityIds.has(source.authorityId)) errors.push('Source has unknown authority: ' + source.id);
  for (const authority of dataset.authorities) {
    if (authority.sourceIds.some(sourceId => !sourceIds.has(sourceId))) errors.push('Authority has unknown source: ' + authority.id);
  }
  for (const station of dataset.stations) {
    if (!authorityIds.has(station.authorityId) || !sourceIds.has(station.sourceId)) errors.push('Station has unknown authority or source: ' + station.id);
    const authority = authorityById.get(station.authorityId);
    const source = dataset.sources.find(item => item.id === station.sourceId);
    if (authority && (authority.jurisdiction.country !== station.jurisdiction.country ||
      (authority.jurisdiction.state && station.jurisdiction.state && authority.jurisdiction.state !== station.jurisdiction.state))) {
      errors.push('Station jurisdiction conflicts with authority: ' + station.id);
    }
    if (source && source.authorityId !== station.authorityId) errors.push('Station source authority conflicts: ' + station.id);
  }
  for (const asset of dataset.assets) {
    if (!authorityIds.has(asset.authorityId) || !stationIds.has(asset.stationId) || !sourceIds.has(asset.sourceId)) errors.push('Asset has an unknown relationship: ' + asset.id);
    const station = latestById(dataset.stations).find(item => item.id === asset.stationId);
    const source = dataset.sources.find(item => item.id === asset.sourceId);
    if (station && station.authorityId !== asset.authorityId) errors.push('Asset authority conflicts with its station: ' + asset.id);
    if (source && source.authorityId !== asset.authorityId) errors.push('Asset source authority conflicts: ' + asset.id);
  }
  for (const transfer of dataset.transfers) {
    if (!authorityIds.has(transfer.authorityId) || !stationIds.has(transfer.fromStationId) || !stationIds.has(transfer.toStationId) ||
        !sourceIds.has(transfer.sourceId) || transfer.requiredAssetIds.some(assetId => !assetIds.has(assetId))) errors.push('Transfer has an unknown relationship: ' + transfer.id);
  }
  for (const notice of dataset.notices) {
    if (!authorityIds.has(notice.authorityId) || !assetIds.has(notice.assetId) || !sourceIds.has(notice.sourceId)) errors.push('Notice has an unknown relationship: ' + notice.id);
  }
  return { valid: errors.length === 0, errors, dataset: errors.length ? null : dataset };
}

export function parseDatasetJSON(text) {
  if (typeof text !== 'string') return { valid: false, errors: ['Select a JSON text file'] };
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) return { valid: false, errors: ['Import is larger than 1 MB'] };
  let dataset;
  try { dataset = JSON.parse(text); } catch { return { valid: false, errors: ['The selected file is not valid JSON'] }; }
  const result = validateDataset(dataset);
  if (!result.valid) return result;
  // A user-supplied file cannot assert that Civic Help Setu has reviewed its sources.
  return { ...result, dataset: { ...dataset, sources: dataset.sources.map(source => ({ ...source, reviewStatus: 'unverified' })) } };
}

export function latestById(rows = []) {
  const latest = new Map();
  for (const row of rows) {
    const current = latest.get(row.id);
    if (!current || row.version > current.version) latest.set(row.id, row);
  }
  return [...latest.values()].sort((a, b) => a.name?.localeCompare(b.name || '', 'en') || a.id.localeCompare(b.id, 'en'));
}

export function sourceAge(source, today) {
  if (!source || !parseDay(source.lastVerifiedAt) || !parseDay(today) || source.lastVerifiedAt > today) return 'unknown';
  return Date.parse(today) - Date.parse(source.lastVerifiedAt) > SOURCE_REVIEW_DAYS * 86400000 ? 'stale' : 'current';
}

export function assessOfficialSource(record, review, today) {
  const source = record?.source || {};
  const checked = validReview(review, record) && review.checked ? review.checked : source.checked;
  const alerts = [];
  if (source.availability !== 'available') alerts.push('Source unavailable');
  if (!parseDay(checked) || checked > today || (source.published && source.published > today)) alerts.push('Source date unavailable or conflicting');
  if (source.expires && source.expires < today) alerts.push('Source expired');
  if (parseDay(checked) && Date.parse(today) - Date.parse(checked) > SOURCE_REVIEW_DAYS * 86400000) alerts.push('Source review stale');
  if (!validReview(review, record)) alerts.push('Editorial review unavailable');
  if (validReview(review, record) && review.publication === 'withheld') alerts.push('Withheld by editors');
  if (validReview(review, record) && review.pending.length) alerts.push('Correction pending · ' + review.pending.join(', '));
  return { checked, alerts, pending: validReview(review, record) ? review.pending : [], review: validReview(review, record) ? review : null };
}

function outageFreshness(value, now) {
  if (typeof value !== 'string' || !value.includes('T')) return 'unknown';
  const checked = Date.parse(value);
  const current = new Date(now).getTime();
  if (!Number.isFinite(checked) || checked > current) return 'unknown';
  return current - checked > OUTAGE_REVIEW_HOURS * 3600000 ? 'stale' : 'current';
}

function currentNotice(asset, notices, today) {
  const versions = latestById(notices.filter(notice => notice.assetId === asset.id));
  const candidates = versions.filter(notice => (!notice.effectiveFrom || notice.effectiveFrom <= today) && (!notice.effectiveUntil || notice.effectiveUntil >= today));
  return candidates.sort((a, b) => (b.effectiveFrom || '').localeCompare(a.effectiveFrom || '') || b.version - a.version)[0] || null;
}

export function assetStatus(asset, notices = [], today, now = new Date(), sources = null) {
  if (!asset) return { status: 'unknown', freshness: 'unknown', notice: null };
  const freshness = outageFreshness(asset.lastVerifiedAt, now);
  const notice = currentNotice(asset, notices, today);
  const noticeFreshness = notice ? outageFreshness(notice.lastVerifiedAt, now) : freshness;
  const assetSourceFreshness = sources ? sourceAge(sources.find(source => source.id === asset.sourceId), today) : 'current';
  const noticeSourceFreshness = notice && sources ? sourceAge(sources.find(source => source.id === notice.sourceId), today) : 'current';
  if (assetSourceFreshness !== 'current' || noticeSourceFreshness !== 'current') {
    return { status: 'unknown', freshness: 'stale', notice };
  }
  if (notice?.status === 'outage' && noticeFreshness === 'current') return { status: 'outage', freshness, notice };
  if (notice?.status === 'resolved' && noticeFreshness === 'current') return { status: 'operational', freshness, notice };
  if (freshness !== 'current' || notice && noticeFreshness !== 'current') {
    return { status: 'unknown', freshness: freshness === 'stale' || noticeFreshness === 'stale' ? 'stale' : 'unknown', notice };
  }
  return { status: asset.status === 'operational' ? 'operational' : asset.status === 'outage' ? 'outage' : 'unknown', freshness, notice };
}

function sourceFor(dataset, idValue) {
  return dataset.sources.find(item => item.id === idValue);
}

export function filterStations(dataset, filters = {}) {
  if (!dataset) return [];
  const term = String(filters.query || '').trim().toLocaleLowerCase();
  const authorities = new Map(dataset.authorities.map(item => [item.id, item]));
  return latestById(dataset.stations).filter(station => {
    const authority = authorities.get(station.authorityId);
    const source = sourceFor(dataset, station.sourceId);
    const assetRows = latestById(dataset.assets.filter(item => item.stationId === station.id && item.type === 'lift'));
    const statuses = assetRows.map(asset => assetStatus(asset, dataset.notices, filters.today || '', filters.now || new Date(), dataset.sources));
    if (filters.state && station.jurisdiction.state !== filters.state) return false;
    if (filters.district && station.jurisdiction.district !== filters.district) return false;
    if (filters.authority && station.authorityId !== filters.authority) return false;
    const liftMatch = filters.liftStatus === 'unknown'
      ? assetRows.length === 0 || statuses.some(item => item.status === 'unknown')
      : statuses.some(item => item.status === filters.liftStatus);
    if (filters.liftStatus && !liftMatch) return false;
    if (filters.freshness && sourceAge(source, filters.today) !== filters.freshness) return false;
    return !term || [station.name, station.jurisdiction.state, station.jurisdiction.district, station.jurisdiction.locality,
      authority?.name, ...assetRows.map(asset => asset.type)].filter(Boolean).join(' ').toLocaleLowerCase().includes(term);
  }).sort((a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id, 'en'));
}

function describeTransfer(dataset, transfer, today, now) {
  const assets = transfer.requiredAssetIds.map(assetId => latestById(dataset.assets).find(asset => asset.id === assetId));
  const statuses = assets.map(asset => assetStatus(asset, dataset.notices, today, now, dataset.sources));
  const source = sourceFor(dataset, transfer.sourceId);
  const fresh = sourceAge(source, today) === 'current' && sourceAge({ lastVerifiedAt: transfer.lastVerifiedAt }, today) === 'current' &&
    assets.every(asset => asset && sourceAge(sourceFor(dataset, asset.sourceId), today) === 'current');
  const constraint = transfer.stepFreeStatus === 'stairs' || statuses.some(item => item.status === 'outage');
  const unknown = transfer.stepFreeStatus === 'unknown' || statuses.some(item => item.status === 'unknown') || !fresh;
  return { transfer, assets, statuses, fresh, constraint, unknown };
}

export function findJourneys(dataset, fromId, toId, today, { maxHops = 12, maxRoutes = 20, maxExpansions = 50000, now = new Date() } = {}) {
  if (!dataset || !dataset.stations.some(row => row.id === fromId) || !dataset.stations.some(row => row.id === toId) || fromId === toId) return [];
  const stations = new Map(latestById(dataset.stations).map(row => [row.id, row]));
  const transfers = latestById(dataset.transfers);
  const outgoing = new Map();
  for (const transfer of transfers) {
    if (!outgoing.has(transfer.fromStationId)) outgoing.set(transfer.fromStationId, []);
    outgoing.get(transfer.fromStationId).push(transfer);
  }
  const found = [];
  let expansions = 0;
  let hitHopLimit = false;
  const visit = (at, stationPath, transferPath, seen) => {
    if (found.length >= maxRoutes || transferPath.length > maxHops || expansions >= maxExpansions) return;
    if (at === toId) {
      const parts = transferPath.map(item => describeTransfer(dataset, item, today, now));
      const stationConditions = stationPath.map(stationId => {
        const station = stations.get(stationId);
        const source = sourceFor(dataset, station?.sourceId);
        return { station, source, fresh: sourceAge(source, today) === 'current' && sourceAge({ lastVerifiedAt: station?.lastVerifiedAt }, today) === 'current' };
      });
      const hasConstraint = parts.some(item => item.constraint) || stationConditions.some(item => item.station?.access.stepFree === 'stairs');
      const hasUnknown = parts.some(item => item.unknown) || stationConditions.some(item => !item.fresh || item.station?.access.stepFree === 'unknown');
      const unverified = parts.some(item => sourceFor(dataset, item.transfer.sourceId)?.reviewStatus !== 'verified') ||
        parts.some(item => item.assets.some(asset => sourceFor(dataset, asset?.sourceId)?.reviewStatus !== 'verified')) ||
        parts.some(item => item.statuses.some(status => status.notice && sourceFor(dataset, status.notice.sourceId)?.reviewStatus !== 'verified')) ||
        stationConditions.some(item => item.source?.reviewStatus !== 'verified');
      const status = unverified
        ? (hasConstraint ? 'unverified-constraint' : hasUnknown ? 'unverified-unknown' : 'unverified')
        : (hasConstraint ? 'constraint' : hasUnknown ? 'unknown' : 'verified');
      found.push({ stations: stationConditions.map(item => item.station), stationConditions, parts, status,
        constrained: hasConstraint, unresolved: hasUnknown, unverified });
      return;
    }
    for (const edge of (outgoing.get(at) || []).sort((a, b) => a.id.localeCompare(b.id, 'en'))) {
      if (transferPath.length >= maxHops) {
        if (!seen.has(edge.toStationId)) hitHopLimit = true;
        continue;
      }
      expansions += 1;
      if (seen.has(edge.toStationId)) continue;
      const nextSeen = new Set(seen);
      nextSeen.add(edge.toStationId);
      visit(edge.toStationId, [...stationPath, edge.toStationId], [...transferPath, edge], nextSeen);
    }
  };
  visit(fromId, [fromId], [], new Set([fromId]));
  found.sort((a, b) => a.stations.length - b.stations.length ||
    a.stations.map(row => row.id).join('|').localeCompare(b.stations.map(row => row.id).join('|'), 'en'));
  found.truncated = expansions >= maxExpansions || found.length >= maxRoutes || hitHopLimit;
  return found;
}

export function exportJourneySummary(journeys, { fromName, toName, exportedAt, dataset }) {
  const lines = ['Public transit accessibility journey notes', 'Prepared: ' + exportedAt,
    'Journey: ' + fromName + ' → ' + toName, '',
    'This is a source-linked planning aid. It is not live service information or a guarantee of access. Confirm lift and interchange status with the operator before travel.'];
  if (journeys.truncated) lines.push('', 'The planner search limit was reached. More paths may exist; this list is incomplete.');
  if (!journeys.length) lines.push('', 'No linked path is present in the selected dataset. This is not proof that no service or accessible path exists.');
  journeys.forEach((journey, index) => {
    lines.push('', 'Option ' + (index + 1) + ' · data state: ' + journey.status,
      journey.stations.map(station => station.name).join(' → '));
    journey.stations.forEach(station => {
      const source = sourceFor(dataset || { sources: [] }, station.sourceId);
      lines.push('  Station record last verified: ' + (station.lastVerifiedAt || 'unknown'));
      if (source) lines.push('  Station source: ' + source.title + ' · ' + source.url + ' · published ' + (source.publishedAt || 'unknown') + ' · retrieved ' + (source.retrievedAt || 'unknown') + ' · checked ' + (source.lastVerifiedAt || 'unknown'));
    });
    journey.parts.forEach((part, partIndex) => {
      const source = sourceFor(dataset || { sources: [] }, part.transfer.sourceId);
      lines.push('  Transfer ' + (partIndex + 1) + ': ' + part.transfer.description + ' · step-free: ' + part.transfer.stepFreeStatus + ' · record checked ' + (part.transfer.lastVerifiedAt || 'unknown') + ' · transfer source verified: ' + (part.fresh ? 'within review window' : 'stale or unknown'));
      if (source) lines.push('  Transfer source: ' + source.title + ' · ' + source.url + ' · published ' + (source.publishedAt || 'unknown') + ' · retrieved ' + (source.retrievedAt || 'unknown') + ' · checked ' + (source.lastVerifiedAt || 'unknown'));
      part.assets.forEach((asset, assetIndex) => {
        lines.push('  Required ' + (asset?.type || 'asset') + ': ' + (asset?.id || 'record unavailable') + ' · status: ' + (part.statuses[assetIndex]?.status || 'unknown') + ' · record checked ' + (asset?.lastVerifiedAt || 'unknown'));
        const assetSource = sourceFor(dataset || { sources: [] }, asset?.sourceId);
        if (assetSource) lines.push('  Asset source: ' + assetSource.title + ' · ' + assetSource.url + ' · last verified ' + (assetSource.lastVerifiedAt || 'unknown'));
        const notice = part.statuses[assetIndex]?.notice;
        if (notice) {
          const noticeSource = sourceFor(dataset || { sources: [] }, notice.sourceId);
          lines.push('  Related notice: ' + notice.title + ' · ' + notice.status + ' · effective ' + (notice.effectiveFrom || 'unknown') + ' to ' + (notice.effectiveUntil || 'not stated') + ' · checked ' + (notice.lastVerifiedAt || 'unknown'));
          if (noticeSource) lines.push('  Notice source: ' + noticeSource.title + ' · ' + noticeSource.url + ' · last verified ' + (noticeSource.lastVerifiedAt || 'unknown'));
        }
      });
    });
  });
  return lines.join('\n');
}

export function blankDatasetTemplate(today = '2026-12-28') {
  return JSON.stringify({ schemaVersion: 1, datasetId: 'operator-network-v1', retrievedAt: today, authorities: [], sources: [], stations: [], assets: [], transfers: [], notices: [] }, null, 2);
}
