import { istDay, parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { authorities, documents, observationKinds, roadKinds, sourceStatus } from './catalog.js';

export const reviewAfterDays = 90;
const text = (v, max = 180) => typeof v === 'string' && v.trim().length > 0 && v.length <= max && !/[<>]/.test(v);
const dayOrNull = v => v === null || !!parseDay(v);
const code = v => typeof v === 'string' && /^[a-z0-9][a-z0-9._/-]{1,99}$/i.test(v);
const validAnyHttps = raw => {
  try { return validHttps(raw, new URL(raw).hostname.toLowerCase()); } catch { return false; }
};
const validHttps = (raw, host) => {
  try {
    const u = new URL(raw);
    const allowedHosts = Array.isArray(host) ? host : [host];
    return u.protocol === 'https:' && !u.username && !u.password && allowedHosts.includes(u.hostname.toLowerCase()) &&
      !u.port && !u.hash;
  } catch { return false; }
};

export function validDocument(d, { today = istDay(new Date()), official = false } = {}) {
  if (!d || !code(d.id) || !Number.isSafeInteger(d.version) || d.version < 1 ||
      d.previous !== (d.version === 1 ? null : d.version - 1) || !text(d.title, 260) ||
      !text(d.authorityName, 180) || !text(d.jurisdiction, 160) ||
      !roadKinds.includes(d.kind) || !dayOrNull(d.published) ||
      !dayOrNull(d.effectiveFrom) || !dayOrNull(d.effectiveTo) ||
      (d.published && d.published > today) || (d.effectiveFrom && d.effectiveTo && d.effectiveTo < d.effectiveFrom) ||
      !parseDay(d.checked) || d.checked > today || !parseDay(d.eventDate) || d.eventDate > today ||
      (d.checksum !== null && !/^sha256:[a-f0-9]{64}$/i.test(d.checksum))) return false;
  if (official) return Object.hasOwn(authorities, d.authorityId) &&
    validHttps(d.url, authorities[d.authorityId].host) &&
    d.provenance === 'official-catalogue';
  return text(d.authorityId, 180) && validAnyHttps(d.url) &&
    d.provenance === 'user-transcribed-public-source' && d.reviewState === 'unverified' &&
    typeof d.retrievedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(d.retrievedAt) && !Number.isNaN(Date.parse(d.retrievedAt));
}

export function validCatalogDocument(d) {
  const catalogKinds = ['maintenance-policy','technical-guide','programme-report','inspection','access-notice'];
  if (!d || !code(d.id) || !code(d.seriesId) || !Object.hasOwn(authorities, d.authority) || !catalogKinds.includes(d.kind)) return false;
  const authority = authorities[d.authority];
  return validHttps(d.url, authority.hosts) && text(d.title, 260) && text(d.summary, 800) &&
    parseDay(d.checked) && dayOrNull(d.published) && d.published !== undefined &&
    (!d.published || d.published <= d.checked) &&
    typeof d.retrievedAt === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(d.retrievedAt) && !Number.isNaN(Date.parse(d.retrievedAt)) &&
    Number.isSafeInteger(d.version) && d.version > 0 &&
    (d.version === 1 ? d.previous === null : code(d.previous) && d.previous !== d.id) &&
    Array.isArray(d.topics) && d.topics.length > 0 && d.topics.every(x => text(x, 60)) &&
    ['available','unavailable'].includes(d.availability) &&
    (d.checksum === null || /^sha256:[a-f0-9]{64}$/i.test(d.checksum));
}

export function validCatalogDocuments(rows) {
  if (!Array.isArray(rows) || !rows.every(validCatalogDocument)) return false;
  const byId = new Map(rows.map(row => [row.id, row]));
  const versions = new Set(rows.map(row => `${row.seriesId}:${row.version}`));
  if (byId.size !== rows.length || versions.size !== rows.length) return false;
  return rows.every(row => {
    if (row.version === 1) return row.previous === null;
    const previous = byId.get(row.previous);
    return previous?.seriesId === row.seriesId && previous.version === row.version - 1 &&
      previous.id !== row.id;
  });
}

export function assessSource(doc, today) {
  if (!validCatalogDocument(doc) || !parseDay(today)) return { status: 'unknown', ageDays: null };
  const checkedMs = Date.parse(doc.checked);
  const todayMs = Date.parse(today);
  if (checkedMs > todayMs) return { status: 'future', ageDays: null };
  const ageDays = Math.floor((todayMs - checkedMs) / 86400000);
  if (doc.availability === 'unavailable') return { status: 'unavailable', ageDays };
  return { status: ageDays > reviewAfterDays ? 'stale' : 'current', ageDays };
}

export function validRoadRecord(r, { today = istDay(new Date()) } = {}) {
  const groups = new Map();
  const docs = Array.isArray(r?.documents) ? r.documents : [];
  for (const d of docs) groups.set(d?.id, (groups.get(d?.id) || []).concat(d));
  const validHistory = [...groups.values()].every(items => items.sort((a, b) => a.version - b.version)
    .every((d, index, list) => validDocument(d, { today }) &&
      d.version === index + 1 && d.previous === (index ? index : null) &&
      d.checked >= (list[index - 1]?.checked || '0000-01-01')));
  return !!r && code(r.id) && code(r.segmentId) && text(r.name, 180) &&
    text(r.state, 100) && text(r.district, 100) && text(r.block, 100) &&
    text(r.ownerClaim, 180) && text(r.ownerSourceTitle, 260) &&
    validAnyHttps(r.ownerSourceUrl) &&
    parseDay(r.createdOn) && r.createdOn <= today && Number.isSafeInteger(r.version) && r.version > 0 &&
    Array.isArray(r.documents) && r.documents.length <= 100 && validHistory &&
    Array.isArray(r.observations) && r.observations.length <= 100 &&
    r.observations.every(o => validObservation(o, today)) &&
    r.provenance === 'user-transcribed-public-record' && r.publication === 'private-draft';
}

export function validObservation(o, today = istDay(new Date())) {
  return !!o && code(o.id) && observationKinds.includes(o.kind) && parseDay(o.observedOn) &&
    o.observedOn <= today && ['reported', 'follow-up', 'resolved-by-reporter'].includes(o.status) &&
    o.provenance === 'community-observation' && o.publication === 'private-unverified';
}

export function createDocument(input, id, today, version = 1) {
  if (!input || typeof input !== 'object' || !Number.isSafeInteger(version) || version < 1) return null;
  const requiredText = ['title', 'url', 'authorityId', 'authorityName', 'jurisdiction', 'kind', 'eventDate'];
  if (!requiredText.every(key => typeof input[key] === 'string') ||
      (input.retrievedAt !== undefined && typeof input.retrievedAt !== 'string') ||
      (input.checksum !== undefined && input.checksum !== null && typeof input.checksum !== 'string')) return null;
  const d = {
    id, version, previous: version === 1 ? null : version - 1, kind: input.kind, title: input.title.trim(),
    url: input.url.trim(), authorityId: input.authorityId.trim(), authorityName: input.authorityName.trim(),
    jurisdiction: input.jurisdiction.trim(), published: input.published || null,
    effectiveFrom: input.effectiveFrom || null, effectiveTo: input.effectiveTo || null,
    eventDate: input.eventDate, checked: today, checksum: input.checksum || null,
    retrievedAt: input.retrievedAt || `${today}T00:00:00.000Z`,
    provenance: 'user-transcribed-public-source', reviewState: 'unverified',
  };
  if (!validDocument(d, { today })) return null;
  return d;
}

export function orderTimeline(record) {
  return [...record.documents.map(d => ({ date: d.eventDate, kind: d.kind, title: d.title,
    status: 'user-transcribed-public-source', href: d.url, version: d.version,
    authority: d.authorityName, jurisdiction: d.jurisdiction, published: d.published,
    effectiveFrom: d.effectiveFrom, effectiveTo: d.effectiveTo, checked: d.checked,
    retrievedAt: d.retrievedAt, checksum: d.checksum })),
  ...record.observations.map(o => ({ date: o.observedOn, kind: o.kind, title: o.kind,
    status: 'community-observation · private/unverified', href: null, version: null }))]
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

export function visibleCatalog(rows, { query = '', kind = '', status = '' } = {}, today) {
  const q = query.trim().toLowerCase();
  return rows.filter(d => (!kind || d.kind === kind) &&
    (!status || assessSource(d, today).status === status) &&
    [d.title, d.summary, d.kind, d.authorityId, authorities[d.authority].name].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.title.localeCompare(b.title, 'en') || a.id.localeCompare(b.id));
}

export function citation(d) {
  return [d.title, authorities[d.authority].name, 'India', 'Published ' + (d.published || 'date unavailable'),
    'Retrieved ' + d.retrievedAt, 'Last checked ' + d.checked, 'Version ' + d.version,
    d.checksum || 'document checksum unavailable', d.url].join(' · ');
}

export { authorities, documents, observationKinds, roadKinds, sourceStatus };
