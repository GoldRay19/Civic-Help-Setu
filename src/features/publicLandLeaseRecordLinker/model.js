import { SOURCE_REVIEW_DAYS, SOURCE_DIRECTORY, RECORD_TYPES, RELATION_TYPES, OBSERVATION_TYPES } from './catalog.js';

export const BUNDLE_SCHEMA = 'civic-help-setu.public-land-lease-records';
export const BUNDLE_VERSION = 1;
export const MAX_IMPORT_BYTES = 1024 * 1024;
export const MAX_RECORDS = 5000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{2,63}$/;
const recordKinds = new Set(RECORD_TYPES.map(item => item.id));
const relationKinds = new Set(RELATION_TYPES.map(item => item.id));
const observationKinds = new Set(OBSERVATION_TYPES.map(item => item.id));
const newId = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.().replaceAll('-', '').slice(0, 16) || Math.random().toString(36).slice(2, 18)}`;

function slugPart(value, limit) {
  const label = String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let hash = 2166136261;
  for (const character of label) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  const suffix = (hash >>> 0).toString(36).slice(0, 6);
  const prefix = label.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, Math.max(4, limit - 7));
  return `${prefix || 'entity'}-${suffix}`;
}

export function normalizedIds(authority, jurisdiction) {
  authority = String(authority || '').trim();
  jurisdiction = String(jurisdiction || '').trim();
  const jurisdictionId = `jurisdiction-${slugPart(jurisdiction, 32)}`;
  return { jurisdictionId, authorityId: `authority-${slugPart(jurisdiction, 18)}-${slugPart(authority, 28)}` };
}

export function buildEntities(documents) {
  const jurisdictions = new Map();
  const authorities = new Map();
  for (const document of documents) {
    const ids = normalizedIds(document.authority, document.jurisdiction);
    jurisdictions.set(ids.jurisdictionId, { id: ids.jurisdictionId, label: document.jurisdiction.trim() });
    authorities.set(ids.authorityId, { id: ids.authorityId, name: document.authority.trim(), jurisdictionId: ids.jurisdictionId });
  }
  return {
    jurisdictions: [...jurisdictions.values()].sort((a, b) => a.id.localeCompare(b.id)),
    authorities: [...authorities.values()].sort((a, b) => a.id.localeCompare(b.id)),
  };
}

export function validDay(value) {
  if (typeof value !== 'string' || !DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isOfficialHttpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' && !url.username && !url.password &&
      (host.endsWith('.gov.in') || host === 'gov.in' || host.endsWith('.nic.in') || host === 'nic.in') &&
      !url.hash && url.href === value;
  } catch { return false; }
}

const hasControlCharacter = value => [...value].some(character => {
  const code = character.charCodeAt(0);
  return code < 32 || code === 127;
});
const plain = (value, max = 180) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= max && !/[<>]/.test(value) && !hasControlCharacter(value);
const containsSensitivePattern = value => /\b\d{10,}\b|\b(?:aadhaar|aadhar|pan number|bank account|account number)\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value);

export function validateDocument(document) {
  if (!document || typeof document !== 'object' || Array.isArray(document)) return 'Record must be an object.';
  const keys = ['id', 'version', 'previousVersion', 'kind', 'title', 'authorityId', 'authority', 'jurisdictionId', 'jurisdiction', 'sourceTitle', 'sourceUrl', 'published', 'effective', 'expires', 'checked', 'checksum', 'availability', 'enteredAt'];
  if (Object.keys(document).some(key => !keys.includes(key))) return 'Record contains unsupported fields.';
  if (!SLUG.test(document.id || '')) return 'Record identifier is invalid.';
  if (!Number.isSafeInteger(document.version) || document.version < 1 ||
      document.previousVersion !== (document.version === 1 ? null : document.version - 1)) return 'Version history is invalid.';
  if (!recordKinds.has(document.kind)) return 'Record type is missing or unsupported.';
  const ids = normalizedIds(document.authority, document.jurisdiction);
  if (document.authorityId !== ids.authorityId || document.jurisdictionId !== ids.jurisdictionId) return 'Authority or jurisdiction reference does not match its normalized entity.';
  for (const [key, max] of [['title', 180], ['authority', 140], ['jurisdiction', 140], ['sourceTitle', 180]]) {
    if (!plain(document[key], max)) return `${key} is required and must be plain text.`;
    if (containsSensitivePattern(document[key])) return 'Remove personal contact details and full identity or account numbers.';
  }
  if (!isOfficialHttpsUrl(document.sourceUrl)) return 'Use a secure official .gov.in or .nic.in source URL.';
  if (!validDay(document.checked) || !validDay(document.enteredAt)) return 'Source-check and entry dates must be valid calendar dates.';
  for (const value of [document.published, document.effective, document.expires]) {
    if (value !== null && !validDay(value)) return 'Publication, effective, and expiry dates must be valid dates or blank.';
  }
  if (document.published && document.published > document.checked) return 'Publication date cannot be after the source-check date.';
  if (document.effective && document.expires && document.expires < document.effective) return 'Expiry cannot be before the effective date.';
  if (!['available', 'unavailable'].includes(document.availability)) return 'Source availability is invalid.';
  if (document.checksum !== null && !/^[a-f0-9]{64}$/.test(document.checksum)) return 'Document checksum must be a 64-character SHA-256 value or blank.';
  return null;
}

export function validateRelation(relation, documents) {
  if (!relation || typeof relation !== 'object' || Array.isArray(relation) ||
      Object.keys(relation).sort().join(',') !== 'basis,fromId,id,kind,toId') return false;
  return SLUG.test(relation.id || '') && relation.fromId !== relation.toId &&
    documents.some(row => row.id === relation.fromId) && documents.some(row => row.id === relation.toId) &&
    relationKinds.has(relation.kind) && ['explicit', 'inferred'].includes(relation.basis);
}

export function sourceFreshness(source, today) {
  if (source?.availability !== 'available') return 'unavailable';
  if (!validDay(source?.checked) || !validDay(today)) return 'unknown';
  const age = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${source.checked}T00:00:00Z`)) / 86400000;
  if (age < 0) return 'conflict';
  return age > SOURCE_REVIEW_DAYS ? 'stale' : 'fresh';
}

export function assessRecord(document, today) {
  const freshness = sourceFreshness({ availability: document.availability, checked: document.checked }, today);
  return { ...document, freshness, verification: 'user-entered · not independently reviewed' };
}

export function filterRecords(documents, filters = {}) {
  const query = String(filters.query || '').trim().toLocaleLowerCase();
  return documents.filter(row => {
    if (filters.jurisdiction && row.jurisdiction !== filters.jurisdiction) return false;
    if (filters.authority && row.authority !== filters.authority) return false;
    if (filters.kind && row.kind !== filters.kind) return false;
    if (filters.freshness && row.freshness !== filters.freshness) return false;
    if (filters.basis && !filters.basisById?.[row.id]?.includes(filters.basis)) return false;
    const date = row.published || row.checked;
    if (filters.dateFrom && date < filters.dateFrom) return false;
    if (filters.dateTo && date > filters.dateTo) return false;
    if (query && ![row.title, row.authority, row.jurisdiction, row.sourceTitle, row.sourceUrl, row.kind]
      .join(' ').toLocaleLowerCase().includes(query)) return false;
    return true;
  }).sort((a, b) => String(b.published || b.checked).localeCompare(String(a.published || a.checked)) || a.id.localeCompare(b.id) || a.version - b.version);
}

export function duplicateDocument(document, existing) {
  return existing.find(row => row.id === document.id && row.version === document.version) ||
    existing.find(row => row.id !== document.id && row.sourceUrl === document.sourceUrl && row.kind === document.kind &&
      row.title.trim().toLowerCase() === document.title.trim().toLowerCase() && row.published === document.published) || null;
}

export function createDocument(input = {}, existing = [], now = new Date()) {
  const id = input.id || newId('lease-doc');
  const versions = existing.filter(row => row.id === id).sort((a, b) => b.version - a.version);
  const latest = versions[0];
  const document = {
    id,
    version: latest ? latest.version + 1 : 1,
    previousVersion: latest ? latest.version : null,
    kind: input.kind,
    title: typeof input.title === 'string' ? input.title.trim() : '',
    ...normalizedIds(input.authority, input.jurisdiction),
    authority: typeof input.authority === 'string' ? input.authority.trim() : '',
    jurisdiction: typeof input.jurisdiction === 'string' ? input.jurisdiction.trim() : '',
    sourceTitle: typeof input.sourceTitle === 'string' ? input.sourceTitle.trim() : '',
    sourceUrl: typeof input.sourceUrl === 'string' ? input.sourceUrl.trim() : '',
    published: input.published || null,
    effective: input.effective || null,
    expires: input.expires || null,
    checked: input.checked,
    checksum: typeof input.checksum === 'string' ? input.checksum.trim().toLowerCase() || null : null,
    availability: input.availability,
    enteredAt: now.toISOString().slice(0, 10),
  };
  const error = validateDocument(document);
  if (error) return { error };
  const duplicate = duplicateDocument(document, existing);
  if (duplicate) return { error: `Duplicate or conflicting entry found: ${duplicate.id}, version ${duplicate.version}.` };
  if (existing.length >= MAX_RECORDS) return { error: 'The local register reached its record limit.' };
  return { document };
}

export function addRelation(input, existing, allRelations) {
  const relation = { id: newId('relation'), ...input };
  if (!validateRelation(relation, existing)) return { error: 'Choose two different records and describe the relationship basis.' };
  if (allRelations.some(row => row.fromId === relation.fromId && row.toId === relation.toId && row.kind === relation.kind)) {
    return { error: 'That record relationship is already in this local register.' };
  }
  return { relation };
}

export function addObservation(type, on, observations) {
  if (!observationKinds.has(type) || !validDay(on)) return { error: 'Choose a category and a valid date.' };
  if (observations.some(row => row.type === type && row.on === on)) return { error: 'That category and date are already recorded.' };
  return { observation: { id: newId('observation'), type, on, status: 'unverified' } };
}

export function validateImportBundle(bundle, today) {
  if (!bundle || bundle.schema !== BUNDLE_SCHEMA || bundle.schemaVersion !== BUNDLE_VERSION ||
      !Array.isArray(bundle.documents) || !Array.isArray(bundle.relations) || !Array.isArray(bundle.observations) ||
      !Array.isArray(bundle.jurisdictions) || !Array.isArray(bundle.authorities) ||
      bundle.documents.length > MAX_RECORDS || bundle.relations.length > MAX_RECORDS || bundle.observations.length > MAX_RECORDS) {
    return { error: 'This is not a supported land lease record bundle.' };
  }
  const docs = bundle.documents;
  if (docs.some(row => validateDocument(row))) return { error: 'A document entry is invalid; nothing was imported.' };
  const pairs = new Set();
  for (const row of docs) {
    const key = `${row.id}:${row.version}`;
    if (pairs.has(key)) return { error: 'Duplicate record version found; nothing was imported.' };
    pairs.add(key);
  }
  for (const id of new Set(docs.map(row => row.id))) {
    const chain = docs.filter(row => row.id === id).sort((a, b) => a.version - b.version);
    if (chain.some((row, index) => row.version !== index + 1 || row.previousVersion !== (index ? index : null) ||
        row.authorityId !== chain[0].authorityId || row.jurisdictionId !== chain[0].jurisdictionId ||
        row.checked < (chain[index - 1]?.checked || '0000-00-00'))) {
      return { error: 'A version chain is incomplete or inconsistent; nothing was imported.' };
    }
  }
  const entities = buildEntities(docs);
  if (bundle.jurisdictions.some(row => !row || typeof row.id !== 'string' || typeof row.label !== 'string') ||
      bundle.authorities.some(row => !row || typeof row.id !== 'string' || typeof row.name !== 'string' || typeof row.jurisdictionId !== 'string')) {
    return { error: 'Authority or jurisdiction entity entries are invalid.' };
  }
  const jurisdictionRows = [...bundle.jurisdictions].sort((a, b) => a.id.localeCompare(b.id));
  const authorityRows = [...bundle.authorities].sort((a, b) => a.id.localeCompare(b.id));
  if (JSON.stringify(jurisdictionRows) !== JSON.stringify(entities.jurisdictions) ||
      JSON.stringify(authorityRows) !== JSON.stringify(entities.authorities)) {
    return { error: 'Authority or jurisdiction entity relationships are incomplete or inconsistent.' };
  }
  if (bundle.relations.some(row => !validateRelation(row, docs)) ||
      bundle.observations.some(row => !row || Object.keys(row).sort().join(',') !== 'id,on,status,type' ||
        !SLUG.test(row.id || '') || !observationKinds.has(row.type) || !validDay(row.on) || row.status !== 'unverified')) {
    return { error: 'A relationship or observation is invalid; nothing was imported.' };
  }
  const unique = new Set();
  const relationPairs = new Set();
  for (const relation of bundle.relations) {
    const pair = `${relation.fromId}:${relation.toId}:${relation.kind}`;
    if (unique.has(relation.id) || relationPairs.has(pair)) return { error: 'Duplicate relationship found.' };
    unique.add(relation.id);
    relationPairs.add(pair);
  }
  const observationIds = new Set();
  const observationKeys = new Set();
  for (const observation of bundle.observations) {
    const key = `${observation.type}:${observation.on}`;
    if (observationIds.has(observation.id) || observationKeys.has(key)) return { error: 'Duplicate local observation found.' };
    observationIds.add(observation.id);
    observationKeys.add(key);
  }
  return { data: { documents: docs.map(row => ({ ...row })), relations: bundle.relations.map(row => ({ ...row })), observations: bundle.observations.map(row => ({ ...row })), ...entities }, freshnessDay: today };
}

export function makeBundle(state) {
  return { schema: BUNDLE_SCHEMA, schemaVersion: BUNDLE_VERSION, exportedAt: new Date().toISOString(),
    disclaimer: 'User-organized source references only. No title, ownership, lease validity, unlawful occupation, or official outcome is determined.',
    documents: state.documents, relations: state.relations, observations: state.observations,
    ...buildEntities(state.documents) };
}

export { SOURCE_DIRECTORY };
