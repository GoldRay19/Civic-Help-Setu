export const WATER_REPORT_SCHEMA_VERSION = 1;
export const SOURCE_REVIEW_DAYS = 90;
export const MAX_IMPORT_BYTES = 1_000_000;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/;
const TEXT = (value, max = 240) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const OPTIONAL_TEXT = (value, max = 240) => value == null || (typeof value === 'string' && value.length <= max);
const validDate = value => value == null || (typeof value === 'string' && DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value);
const validTimestamp = value => typeof value === 'string' && TIMESTAMP.test(value) && !Number.isNaN(Date.parse(value));
const safeUrl = value => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && value.length <= 2048;
  } catch { return false; }
};

export function validateReport(record) {
  const errors = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) return ['Report must be an object.'];
  const allowed = ['id', 'version', 'previousVersion', 'jurisdiction', 'laboratory', 'sampling', 'report', 'notices', 'recordOrigin'];
  if (Object.keys(record).some(key => !allowed.includes(key))) errors.push('Report contains unsupported fields.');
  if (!ID.test(record.id || '') || !Number.isSafeInteger(record.version) || record.version < 1) errors.push('Stable report ID and positive version are required.');
  if (record.previousVersion !== (record.version === 1 ? null : record.version - 1)) errors.push('Version history must point to the preceding version.');
  const jurisdiction = record.jurisdiction || {};
  if (!TEXT(jurisdiction.country, 80) || !TEXT(jurisdiction.state, 100) || !TEXT(jurisdiction.district, 100) ||
    !OPTIONAL_TEXT(jurisdiction.block, 100) || !OPTIONAL_TEXT(jurisdiction.ward, 100) || !OPTIONAL_TEXT(jurisdiction.supplyZone, 120)) {
    errors.push('Country, state/UT, and district are required; finer coverage may be left unknown.');
  }
  if (Object.keys(jurisdiction).some(key => !['country', 'state', 'district', 'block', 'ward', 'supplyZone'].includes(key))) errors.push('Jurisdiction contains unsupported fields.');
  const lab = record.laboratory || {};
  if (!TEXT(lab.name, 160) || !TEXT(lab.responsibleAuthority, 160) || Object.keys(lab).some(key => !['name', 'responsibleAuthority'].includes(key))) errors.push('Laboratory name and responsible authority are required.');
  const sampling = record.sampling || {};
  if (!ID.test(sampling.id || '') || !validDate(sampling.date) || !sampling.date || !TEXT(sampling.sampleType, 80) ||
    Object.keys(sampling).some(key => !['id', 'date', 'sampleType'].includes(key))) errors.push('Sampling ID, collection date, and sample type are required.');
  const report = record.report || {};
  if (!ID.test(report.id || '') || !validDate(report.reportDate) || !report.reportDate || !Array.isArray(report.parameters) ||
    Object.keys(report).some(key => !['id', 'reportDate', 'parameters', 'source'].includes(key))) errors.push('Report ID, report date, and a parameter list are required.');
  const source = report.source || {};
  if (!TEXT(source.title, 240) || !TEXT(source.authority, 160) || !safeUrl(source.url) ||
    !validDate(source.publicationDate) || !validDate(source.lastVerifiedDate) || !source.lastVerifiedDate ||
    !validTimestamp(source.retrievedAt) || !OPTIONAL_TEXT(source.checksum, 128) ||
    Object.keys(source).some(key => !['title', 'authority', 'url', 'publicationDate', 'lastVerifiedDate', 'retrievedAt', 'checksum'].includes(key))) {
    errors.push('A dated source, authority, HTTPS URL, retrieval date, and last-verified date are required.');
  }
  if (source.publicationDate && source.publicationDate > source.lastVerifiedDate) errors.push('Source publication date cannot follow its verification date.');
  if (!Array.isArray(report.parameters)) return errors;
  const seen = new Set();
  report.parameters.forEach((parameter, index) => {
    const key = `${parameter?.code || ''}:${parameter?.name || ''}`.toLowerCase();
    if (!parameter || typeof parameter !== 'object' || Array.isArray(parameter) ||
      Object.keys(parameter).some(name => !['code', 'name', 'value', 'unit', 'method'].includes(name)) ||
      !ID.test(parameter.code || '') || !TEXT(parameter.name, 120) ||
      !(parameter.value === null || (typeof parameter.value === 'string' && parameter.value.length <= 64)) ||
      !OPTIONAL_TEXT(parameter.unit, 40) || !OPTIONAL_TEXT(parameter.method, 120)) {
      errors.push(`Parameter ${index + 1} has invalid or unsupported fields.`);
      return;
    }
    if (seen.has(key)) errors.push(`Duplicate parameter in report: ${parameter.name}.`);
    seen.add(key);
  });
  if (record.notices != null && !Array.isArray(record.notices)) errors.push('Related public notices must be an array.');
  for (const notice of record.notices || []) {
    if (!notice || typeof notice !== 'object' || Array.isArray(notice) ||
      Object.keys(notice).some(key => !['id', 'title', 'authority', 'publishedDate', 'url', 'status', 'relatedReportId'].includes(key)) ||
      !ID.test(notice.id || '') || !TEXT(notice.title, 240) || !TEXT(notice.authority, 160) ||
      !validDate(notice.publishedDate) || !notice.publishedDate || !safeUrl(notice.url) ||
      !['published', 'superseded', 'withdrawn', 'unavailable'].includes(notice.status) ||
      notice.relatedReportId !== report.id) errors.push('Related notice is incomplete or does not point to this report.');
  }
  if (record.recordOrigin !== 'user-transcribed') errors.push('Imported reports must remain labelled as user-transcribed.');
  return errors;
}

export function ingestReports(payload, today = new Date().toISOString().slice(0, 10)) {
  const rows = Array.isArray(payload) ? payload : payload?.schemaVersion === WATER_REPORT_SCHEMA_VERSION ? payload.records : null;
  if (!Array.isArray(rows)) return { records: [], issues: [{ id: 'import', code: 'invalid-container', message: 'Expected a version 1 JSON object with a records array.' }] };
  if (rows.length > 5000) return { records: [], issues: [{ id: 'import', code: 'too-many-records', message: 'Import is limited to 5,000 report versions.' }] };
  const accepted = new Map();
  const issues = [];
  const conflicted = new Set();
  for (const row of rows) {
    const errors = validateReport(row);
    if (errors.length) {
      issues.push({ id: typeof row?.id === 'string' ? row.id : 'invalid', code: 'invalid-record', message: errors.join(' ') });
      continue;
    }
    if (row.report.reportDate > today || row.sampling.date > today || row.report.source.lastVerifiedDate > today || row.report.source.retrievedAt.slice(0, 10) > today) {
      issues.push({ id: row.id, code: 'future-date', message: 'A report or source date is later than today.' });
      continue;
    }
    const key = `${row.id}@${row.version}`;
    if (conflicted.has(key)) continue;
    const canonical = JSON.stringify(row);
    if (accepted.has(key)) {
      if (accepted.get(key).canonical !== canonical) {
        accepted.delete(key);
        conflicted.add(key);
        issues.push({ id: row.id, code: 'conflicting-duplicate', message: `Conflicting copies of version ${row.version}; held for review.` });
      }
      continue;
    }
    accepted.set(key, { record: structuredClone(row), canonical });
  }
  const versions = [...accepted.values()].map(item => item.record).sort((a, b) => a.id.localeCompare(b.id, 'en') || a.version - b.version);
  const reportReferences = new Map();
  const conflictingSeries = new Set();
  for (const record of versions) {
    const reference = `${record.report.id}@${record.version}`;
    const prior = reportReferences.get(reference);
    if (prior && prior.id !== record.id) {
      conflictingSeries.add(prior.id);
      conflictingSeries.add(record.id);
      issues.push({ id: record.id, code: 'duplicate-report-reference', message: `Report reference ${record.report.id} is linked to more than one series.` });
    } else reportReferences.set(reference, record);
  }
  const versionKeys = new Set(versions.map(row => `${row.id}@${row.version}`));
  for (const record of versions) {
    if (record.report.reportDate < record.sampling.date) {
      issues.push({ id: record.id, code: 'inconsistent-dates', message: 'Report date precedes its sample collection date; confirm the transcription.' });
    }
    if (record.version > 1 && !versionKeys.has(`${record.id}@${record.version - 1}`)) {
      issues.push({ id: record.id, code: 'missing-version', message: `Version ${record.version} has no preceding version in this import.` });
    }
  }
  const scopes = new Map();
  for (const record of versions) {
    const scope = `${record.jurisdiction.state}\u0000${record.jurisdiction.district}`;
    const previous = scopes.get(record.id);
    if (previous && previous !== scope) issues.push({ id: record.id, code: 'jurisdiction-conflict', message: 'Versions point to different state/district scopes; check for ID reuse.' });
    else scopes.set(record.id, scope);
  }
  return { records: versions.filter(record => !conflictingSeries.has(record.id)), issues };
}

export function sourceFreshness(source, today = new Date().toISOString().slice(0, 10), reviewedDate = null) {
  const checked = reviewedDate || source?.lastVerifiedDate;
  if (!validDate(checked) || !checked || checked > today) return 'unverified';
  const age = Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${checked}T00:00:00Z`)) / 86400000);
  return age > SOURCE_REVIEW_DAYS ? 'stale' : 'reviewed-recently';
}

export function filterReports(records, filters = {}) {
  const term = String(filters.query || '').trim().toLocaleLowerCase();
  const match = value => String(value || '').toLocaleLowerCase().includes(term);
  return records.filter(record => {
    const text = [record.id, record.jurisdiction.state, record.jurisdiction.district, record.jurisdiction.block,
      record.jurisdiction.ward, record.jurisdiction.supplyZone, record.laboratory.name, record.laboratory.responsibleAuthority,
      record.sampling.sampleType, record.report.id, record.report.source.title,
      ...record.report.parameters.flatMap(parameter => [parameter.code, parameter.name, parameter.unit, parameter.method, parameter.value])].join(' ');
    return (!term || match(text)) && (!filters.state || record.jurisdiction.state === filters.state) &&
      (!filters.district || record.jurisdiction.district === filters.district) &&
      (!filters.ward || record.jurisdiction.ward === filters.ward) &&
      (!filters.zone || record.jurisdiction.supplyZone === filters.zone) &&
      (!filters.laboratory || record.laboratory.name === filters.laboratory) &&
      (!filters.parameter || record.report.parameters.some(parameter => parameter.name === filters.parameter));
  }).sort((a, b) => b.sampling.date.localeCompare(a.sampling.date) || a.id.localeCompare(b.id, 'en') || a.version - b.version);
}

export function validateObservation(value, today = new Date().toISOString().slice(0, 10)) {
  const errors = [];
  if (!value || typeof value !== 'object' || Object.keys(value).some(key => !['state', 'district', 'ward', 'date', 'category', 'note'].includes(key))) return ['Observation contains unsupported fields.'];
  if (!TEXT(value.state, 100) || !TEXT(value.district, 100) || !OPTIONAL_TEXT(value.ward, 100)) errors.push('Choose a state/UT and district; ward is optional.');
  if (!validDate(value.date) || !value.date || value.date > today) errors.push('Enter a valid observation date no later than today.');
  if (!['appearance', 'taste-or-odour', 'supply-interruption', 'public-notice', 'other'].includes(value.category)) errors.push('Choose a listed observation category.');
  if (!TEXT(value.note, 280) || /\b(?:\d{4}[ -]?\d{4}[ -]?\d{4}|[6-9]\d{9}|[A-Z]{5}\d{4}[A-Z])\b/i.test(value.note || '') || /\b(?:house|door|flat)\s*(?:no\.?|number|#)?\s*[a-z0-9-]+/i.test(value.note || '') || /\b(?:otp|password|passcode)\b/i.test(value.note || '')) errors.push('Use a short factual note without personal identifiers, home addresses, credentials, or health details.');
  return errors;
}

export function sourceReviewStatus(record, review, today) {
  if (record?.availability === 'unavailable') return 'unavailable';
  if (!review) return 'review-unavailable';
  if (review.publication === 'withheld') return 'withheld';
  if (review.pending?.length) return 'reported-for-review';
  return sourceFreshness(record.source, today, review.checked);
}
