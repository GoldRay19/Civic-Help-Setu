/** Public metadata only. Dates are ISO calendar dates, timestamps include a timezone. */
export const DOCUMENT_TYPES = ['authorization', 'inspection', 'corrective_notice'];
export const REVIEW_REASONS = ['conflict', 'sensitive', 'legal_ambiguity', 'source_update'];
export const SCHEMA_VERSION = 1;

export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validTimestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)
    && validDate(value.slice(0, 10)) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);
}

// An authority's approved publication hosts are maintained by editors, never by a feed.
export function officialUrl(value, authority) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && authority?.publicationHosts?.includes(url.hostname) && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export function matchesJurisdiction(facility, authority) {
  return Boolean(facility && authority && facility.jurisdictionId === authority.jurisdictionId);
}

const fields = ['schemaVersion', 'id', 'seriesId', 'version', 'authorityId', 'facilityId',
  'jurisdictionId', 'type', 'title', 'reference', 'sourceUrl', 'publishedOn',
  'effectiveFrom', 'effectiveTo', 'retrievedAt', 'reviewedOn', 'availability', 'sourcePage', 'sourceDigest'];

export function validateDocument(doc, catalog) {
  const errors = [];
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return ['Invalid document'];
  if (Object.keys(doc).some((key) => !fields.includes(key))) errors.push('Unexpected fields');
  if (doc.schemaVersion !== SCHEMA_VERSION) errors.push('Unsupported schema');
  for (const key of ['id', 'seriesId', 'authorityId', 'facilityId', 'jurisdictionId']) {
    if (typeof doc[key] !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(doc[key])) errors.push('Invalid ' + key);
  }
  for (const key of ['title', 'reference']) {
    if (typeof doc[key] !== 'string' || !doc[key].trim() || doc[key].length > 200
      || Array.from(doc[key]).some((char) => char.charCodeAt(0) < 32)
      || /[<>]|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{10,12}\b/i.test(doc[key])) errors.push('Invalid ' + key);
  }
  if (doc.sourceDigest != null && (typeof doc.sourceDigest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(doc.sourceDigest))) errors.push('Invalid source digest');
  if (doc.sourcePage != null && (!Number.isSafeInteger(doc.sourcePage) || doc.sourcePage < 1)) errors.push('Invalid source page');
  if (!Number.isSafeInteger(doc.version) || doc.version < 1) errors.push('Invalid version');
  if (!DOCUMENT_TYPES.includes(doc.type)) errors.push('Invalid document type');
  const authority = catalog.authorities.find((a) => a.id === doc.authorityId);
  const facility = catalog.facilities.find((f) => f.id === doc.facilityId);
  if (!authority || !officialUrl(doc.sourceUrl, authority)) errors.push('Unapproved source');
  if (!matchesJurisdiction(facility, authority) || facility?.jurisdictionId !== doc.jurisdictionId
    || facility?.ownership !== 'government') errors.push('Jurisdiction or facility mismatch');
  for (const key of ['publishedOn', 'effectiveFrom', 'effectiveTo']) {
    if (doc[key] !== null && !validDate(doc[key])) errors.push('Invalid ' + key);
  }
  if (!validTimestamp(doc.retrievedAt) || !validDate(doc.reviewedOn)) errors.push('Invalid review or retrieval date');
  if (doc.effectiveFrom && doc.effectiveTo && doc.effectiveFrom > doc.effectiveTo) errors.push('Invalid period');
  if (doc.publishedOn && doc.publishedOn > (typeof doc.retrievedAt === 'string' ? doc.retrievedAt.slice(0, 10) : '')) errors.push('Publication after retrieval');
  if (doc.reviewedOn < (typeof doc.retrievedAt === 'string' ? doc.retrievedAt.slice(0, 10) : '')) errors.push('Review before retrieval');
  if (!['available', 'unavailable', 'withdrawn'].includes(doc.availability)) errors.push('Invalid availability');
  if (doc.type !== 'authorization' && (doc.effectiveFrom || doc.effectiveTo)) errors.push('Period only applies to authorizations');
  return errors;
}
