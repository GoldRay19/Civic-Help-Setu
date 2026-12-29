import { authorities, documents, disclosures } from './catalog.js';

export const SCHEMA_VERSION = 1;
export const REVIEW_INTERVAL_DAYS = 180;
export const OUTCOME_STATES = ['published', 'unverified', 'conflicting', 'unavailable', 'retired'];
const DAY = 86400000;

function officialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      (url.hostname.endsWith('.gov.in') || url.hostname.endsWith('.nic.in'));
  } catch { return false; }
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function validTimestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);
}

export function validateCatalog(catalog) {
  const errors = [];
  for (const key of ['authorities', 'documents', 'disclosures']) {
    if (!Array.isArray(catalog?.[key])) return ['Missing catalog collection: ' + key];
    const ids = new Set();
    for (const item of catalog[key]) {
      if (!item?.id || ids.has(item.id)) errors.push('Missing or duplicate ID in ' + key);
      ids.add(item?.id);
    }
  }
  if (errors.length) return errors;
  const authoritiesById = new Map(catalog.authorities.map((a) => [a.id, a]));
  const authorityIds = new Set(authoritiesById.keys());
  const docs = new Map(catalog.documents.map((d) => [d.id, d]));
  for (const a of catalog.authorities) {
    if (!a.name || !a.state || !a.locality || !officialUrl(a.jurisdictionSource) || !['national', 'state', 'district', 'municipal', 'institution'].includes(a.level)) errors.push('Invalid authority: ' + a.id);
  }
  for (const d of catalog.documents) {
    if (!d.title || !authorityIds.has(d.authorityId) || !officialUrl(d.url) ||
      !validDate(d.reviewedAt) || !validTimestamp(d.retrievedAt) ||
      d.reviewedAt > d.retrievedAt.slice(0, 10) || (d.publicationDate !== null && !validDate(d.publicationDate)) ||
      (d.pageUpdated != null && !validDate(d.pageUpdated)) || !Number.isSafeInteger(d.version) || d.version < 1) errors.push('Invalid document: ' + d.id);
    if ((d.effectiveFrom != null && !validDate(d.effectiveFrom)) || (d.effectiveTo != null && !validDate(d.effectiveTo)) ||
      (d.effectiveFrom && d.effectiveTo && d.effectiveFrom > d.effectiveTo)) errors.push('Invalid effective period: ' + d.id);
    if (officialUrl(d.url) && new URL(d.url).hostname !== authoritiesById.get(d.authorityId)?.sourceHost) errors.push('Source authority mismatch: ' + d.id);
  }
  for (const r of catalog.disclosures) {
    const doc = docs.get(r.documentId);
    const counts = [r.admitted, r.completed, r.placed, r.denominator];
    if (!authorityIds.has(r.authorityId) || !doc || doc.authorityId !== r.authorityId ||
      !r.course || !/^\d{4}-\d{2}$/.test(r.period) || !r.methodology ||
      !Number.isSafeInteger(r.version) || r.version < 1 || !OUTCOME_STATES.includes(r.status) ||
      counts.some((n) => n !== null && (!Number.isSafeInteger(n) || n < 0)) ||
      (r.reportedPercent !== null && (!Number.isFinite(r.reportedPercent) || r.reportedPercent < 0)) ||
      (r.denominator !== null && !r.denominatorLabel)) errors.push('Invalid disclosure: ' + r.id);
  }
  return errors;
}

export function ingestCatalog(catalog) {
  const errors = validateCatalog(catalog);
  if (errors.length) throw new Error(errors.join('; '));
  const groups = new Map();
  const keyFor = (r) => [r.authorityId, r.course.toLowerCase(), r.period].join('|');
  for (const record of catalog.disclosures) {
    const key = keyFor(record);
    groups.set(key, (groups.get(key) || 0) + 1);
  }
  return catalog.disclosures.map((record) => groups.get(keyFor(record)) > 1
    ? { ...record, status: 'conflicting' } : record);
}

// Refreshes retain the latest version of each stable ID. Same-version changes require review.
export function mergeSourceUpdates(previous, incoming) {
  const records = new Map(previous.map((r) => [r.id, r]));
  const conflicts = [];
  for (const record of incoming) {
    const existing = records.get(record.id);
    if (!existing) records.set(record.id, record);
    else {
      const comparison = compareVersions(existing, record);
      if (comparison === 'newer') records.set(record.id, record);
      if (comparison === 'conflicting') conflicts.push(record.id);
    }
  }
  return { records: [...records.values()], conflicts: [...new Set(conflicts)] };
}

export function compareVersions(previous, next) {
  if (!previous || !next || previous.id !== next.id) return 'different_record';
  if (next.version < previous.version) return 'older';
  if (next.version > previous.version) return 'newer';
  return JSON.stringify(previous) === JSON.stringify(next) ? 'unchanged' : 'conflicting';
}

export function matchesJurisdiction(authority, filters) {
  return Boolean(authority) && (!filters.state || authority.state === filters.state) &&
    (!filters.district || authority.district === filters.district) &&
    (!filters.locality || authority.locality === filters.locality);
}

export function recordState(record, document, now = Date.now()) {
  if (!document) return 'unavailable';
  if (record.status !== 'published') return record.status;
  const checked = Date.parse(document.reviewedAt);
  if (!Number.isFinite(checked) || checked > now) return 'unverified';
  return now - checked > REVIEW_INTERVAL_DAYS * DAY ? 'stale' : 'published';
}

export function canCompare(a, b) {
  return Boolean(a && b && a.state === 'published' && b.state === 'published' &&
    a.denominator !== null && b.denominator !== null && a.denominator > 0 && b.denominator > 0 &&
    a.denominatorLabel && a.denominatorLabel === b.denominatorLabel && a.period === b.period &&
    a.course.toLowerCase() === b.course.toLowerCase() && a.methodology === b.methodology && a.placed !== null && b.placed !== null &&
    a.placed <= a.denominator && b.placed <= b.denominator);
}

export function reviewReasons(record) {
  const reasons = [];
  if (record.state !== 'published') reasons.push('Source state: ' + record.state);
  if (record.denominator == null || !record.denominatorLabel) reasons.push('Placement denominator not disclosed');
  if (record.completed == null) reasons.push('Completion count not disclosed');
  if (record.placed != null && record.denominator != null && record.placed > record.denominator) reasons.push('Placed count exceeds the displayed denominator');
  if (record.reportedPercent > 100) reasons.push('Published percentage exceeds 100%');
  return reasons;
}

export function explore(filters = {}, now = Date.now(), catalog = { authorities, documents, disclosures }) {
  const providers = new Map(catalog.authorities.map((a) => [a.id, a]));
  const sources = new Map(catalog.documents.map((d) => [d.id, d]));
  const query = (filters.query || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  return ingestCatalog(catalog).map((r) => {
    const authority = providers.get(r.authorityId);
    const document = sources.get(r.documentId);
    return { ...r, authority, document, state: recordState(r, document, now) };
  }).filter((r) => matchesJurisdiction(r.authority, filters) &&
    (!filters.status || r.state === filters.status) && (!filters.period || r.period === filters.period) &&
    query.every((word) => [r.id, r.course, r.period, r.authority.name, r.authority.state, r.authority.district, r.authority.locality, r.methodology].join(' ').toLowerCase().includes(word)))
    .sort((a, b) => b.period.localeCompare(a.period) || a.authority.name.localeCompare(b.authority.name) || a.id.localeCompare(b.id));
}

export function evidenceBundle(records, observation = '') {
  return ['Training centre outcome disclosure evidence', 'Prepared for review. No ranking or certification is provided.', '',
    ...records.map((r) => [r.authority.name + ' · ' + r.course + ' · ' + r.period,
      'Record ' + r.id + ' v' + r.version + ' · ' + r.state,
      'Published placement: ' + (r.reportedPercent ?? 'Not disclosed') + (r.reportedPercent == null ? '' : '%'),
      'Placed: ' + (r.placed ?? 'Not disclosed') + ' · Denominator: ' + (r.denominator ?? 'Not disclosed') + ' (' + (r.denominatorLabel || 'definition unavailable') + ')',
      'Methodology: ' + r.methodology, 'Source: ' + r.document.title + ' · ' + r.document.url,
      'Publication: ' + (r.document.publicationDate || 'Not stated') + ' · Page updated: ' + (r.document.pageUpdated || 'Not stated'),
      'Reviewed: ' + r.document.reviewedAt + ' · Retrieved: ' + r.document.retrievedAt].join('\n')),
    '', 'Private observation (unverified): ' + (observation || 'None')].join('\n\n');
}
