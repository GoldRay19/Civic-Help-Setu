import {
  DASHBOARD_SCHEMA_VERSION,
  DEFAULT_REFERENCE_DATE,
  RECORD_TYPES,
  RESTORATION_STALE_AFTER_HOURS,
  SERVICE_TYPES,
  STATUS_TYPES,
} from './catalog.js';

const SAFE_HOST = /(?:^|\.)(?:gov\.in|nic\.in|gov)$/i;
const PII_PATTERNS = [
  /\b\d{12}\b/g,
  /\b\d{4}[ -]\d{4}[ -]\d{4}\b/g,
  /\b\d{10}\b/g,
  /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
  /\b(?:otp|password|account number)\s*[:#-]?\s*\S+/gi,
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
];

export function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isReferenceStale(lastVerifiedDate, referenceDate = DEFAULT_REFERENCE_DATE, thresholdDays = 30) {
  if (!validDate(lastVerifiedDate) || !validDate(referenceDate)) return true;
  const ageDays = Math.floor((Date.parse(`${referenceDate}T00:00:00Z`) - Date.parse(`${lastVerifiedDate}T00:00:00Z`)) / 86400000);
  return ageDays < 0 || ageDays > thresholdDays;
}

function validTimestamp(value) {
  return validDate(value) || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/.test(value) && Number.isFinite(Date.parse(value)));
}

export function redactText(value, max = 180) {
  let text = String(value ?? '');
  for (let code = 0; code <= 31; code += 1) text = text.replaceAll(String.fromCharCode(code), ' ');
  text = text.replaceAll(String.fromCharCode(127), ' ').trim().slice(0, max);
  for (const pattern of PII_PATTERNS) text = text.replace(pattern, '[redacted]');
  return text;
}

export function safeOfficialUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' || url.username || url.password || !SAFE_HOST.test(url.hostname)) return '';
    url.hash = '';
    if (url.search) return '';
    return url.toString();
  } catch {
    return '';
  }
}

export function validateRestorationRecord(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: ['Record must be an object.'] };
  const id = String(input.id || '').trim();
  const scopeId = redactText(input.scopeId, 80);
  const seriesId = redactText(input.seriesId, 80);
  const state = redactText(input.jurisdiction?.state, 80);
  const district = redactText(input.jurisdiction?.district, 80);
  const serviceId = String(input.serviceId || '');
  const status = String(input.status || '');
  const recordType = String(input.recordType || '');
  const authority = redactText(input.authority?.name, 120);
  const sourceUrl = safeOfficialUrl(input.source?.url);
  const publishedAt = String(input.source?.publishedAt || '');
  const effectiveAt = String(input.source?.effectiveAt || '');
  const lastVerifiedAt = String(input.source?.lastVerifiedAt || '');

  if (!/^[a-z][a-z0-9._:-]{2,79}$/i.test(id) || redactText(id, 80) !== id) errors.push('A stable, non-identifying record ID beginning with a letter is required.');
  if (!/^[a-z][a-z0-9._:-]{2,79}$/i.test(scopeId) || scopeId !== String(input.scopeId || '').trim()) errors.push('Use a non-identifying incident group ID beginning with a letter; personal data is removed or rejected.');
  if (!/^[a-z][a-z0-9._:-]{2,79}$/i.test(seriesId) || seriesId !== String(input.seriesId || '').trim()) errors.push('Use a non-identifying notice series ID beginning with a letter.');
  if (!state || !district) errors.push('State and district are both required to keep jurisdiction records separate.');
  if (!SERVICE_TYPES.some((service) => service.id === serviceId)) errors.push('Choose a supported public service category.');
  if (!STATUS_TYPES.some((item) => item.id === status)) errors.push('Choose a status label.');
  if (!RECORD_TYPES.some((item) => item.id === recordType)) errors.push('Choose a record type.');
  if (!authority) errors.push('Issuing authority or observation source is required.');
  if (input.source?.url && !sourceUrl) errors.push('A supplied source URL must be a safe HTTPS government URL without query parameters.');
  if (recordType === 'official-notice' && !sourceUrl) errors.push('Official source must be an HTTPS government URL ending in gov.in, nic.in or gov.');
  if (!validDate(publishedAt)) errors.push('Source publication date must be a real YYYY-MM-DD date.');
  if (!validDate(effectiveAt)) errors.push('Source effective date must be a real YYYY-MM-DD date.');
  if (!validTimestamp(lastVerifiedAt)) errors.push('Last-verified date must be a valid YYYY-MM-DD date or ISO timestamp.');
  if (validDate(publishedAt) && validDate(effectiveAt) && effectiveAt < publishedAt) errors.push('Effective date cannot precede the publication date.');
  if (validTimestamp(lastVerifiedAt) && Date.parse(lastVerifiedAt.length === 10 ? `${lastVerifiedAt}T00:00:00Z` : lastVerifiedAt) > Date.now() + 86400000) errors.push('Last-verified date cannot be in the future.');
  if (!Number.isSafeInteger(input.version) || input.version < 1) errors.push('Version must be a positive whole number.');
  if (input.supersedesId && !/^[a-z0-9][a-z0-9._:-]{2,79}$/i.test(String(input.supersedesId))) errors.push('Superseded record reference is malformed.');
  if (input.supersedesId && redactText(input.supersedesId, 80) !== String(input.supersedesId)) errors.push('Superseded record reference cannot contain personal data.');
  if (input.source?.availabilityStatus && !['not-checked', 'reported-unavailable'].includes(input.source.availabilityStatus)) errors.push('Source access status is not supported.');

  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    errors: [],
    record: {
      schemaVersion: DASHBOARD_SCHEMA_VERSION,
      id,
      scopeId,
      seriesId,
      version: input.version,
      supersedesId: input.supersedesId ? String(input.supersedesId) : null,
      jurisdiction: { country: 'IN', state, district, ward: redactText(input.jurisdiction?.ward, 80) || null },
      serviceId,
      status,
      recordType,
      authority: { name: authority, level: redactText(input.authority?.level, 40) || 'unspecified' },
      source: {
        url: sourceUrl,
        title: redactText(input.source?.title, 160),
        publishedAt,
        effectiveAt,
        lastVerifiedAt,
        retrievedAt: redactText(input.source?.retrievedAt, 40) || lastVerifiedAt,
        availabilityStatus: input.source?.availabilityStatus || 'not-checked',
      },
      reviewState: 'unverified',
      enteredAt: redactText(input.enteredAt, 40) || lastVerifiedAt,
    },
  };
}

export function validateDependency(input, records = []) {
  const errors = [];
  if (!input || typeof input !== 'object') return { valid: false, errors: ['Dependency must be an object.'] };
  const id = String(input.id || '').trim();
  const scopeId = redactText(input.scopeId, 80);
  const fromServiceId = String(input.fromServiceId || '');
  const toServiceId = String(input.toServiceId || '');
  if (!/^[a-z][a-z0-9._:-]{2,79}$/i.test(id) || redactText(id, 80) !== id) errors.push('Dependency ID is invalid or contains personal data.');
  if (!/^[a-z][a-z0-9._:-]{2,79}$/i.test(scopeId) || scopeId !== String(input.scopeId || '').trim()) errors.push('Use a non-identifying incident group ID beginning with a letter.');
  if (!SERVICE_TYPES.some((service) => service.id === fromServiceId) || !SERVICE_TYPES.some((service) => service.id === toServiceId) || fromServiceId === toServiceId) errors.push('Choose two different service categories.');
  const state = redactText(input.jurisdiction?.state, 80);
  const district = redactText(input.jurisdiction?.district, 80);
  if (!records.some((record) => record.scopeId === scopeId && record.jurisdiction.state === state && record.jurisdiction.district === district)) errors.push('Dependency must reference an existing notice or incident group in the same jurisdiction.');
  if (!state || !district) errors.push('State and district are required for a dependency.');
  const sourceUrl = safeOfficialUrl(input.source?.url);
  const official = input.relationshipType === 'official-source-linked';
  if (input.source?.url && !sourceUrl) errors.push('A supplied source URL must be a safe HTTPS government URL without query parameters.');
  if (official && !sourceUrl) errors.push('An official dependency relationship requires an HTTPS government source.');
  if (official && !redactText(input.source?.title, 160)) errors.push('An official dependency relationship needs a source title.');
  if (official && !redactText(input.authority?.name, 120)) errors.push('An official dependency relationship needs an issuing authority.');
  if (official && (!validDate(input.source?.publishedAt) || !validDate(input.source?.effectiveAt) || !validTimestamp(input.source?.lastVerifiedAt))) errors.push('An official dependency relationship needs valid publication, effective and last-verified dates.');
  if (official && validDate(input.source?.publishedAt) && validDate(input.source?.effectiveAt) && input.source.effectiveAt < input.source.publishedAt) errors.push('Dependency effective date cannot precede its publication date.');
  if (input.relationshipType && !['official-source-linked', 'working-hypothesis'].includes(input.relationshipType)) errors.push('Relationship type is not supported.');
  return errors.length ? { valid: false, errors } : {
    valid: true,
    errors: [],
    dependency: {
      schemaVersion: DASHBOARD_SCHEMA_VERSION,
      id,
      scopeId,
      jurisdiction: { country: 'IN', state: redactText(input.jurisdiction.state, 80), district: redactText(input.jurisdiction.district, 80) },
      fromServiceId,
      toServiceId,
      relationshipType: input.relationshipType || 'working-hypothesis',
      sourceUrl: official ? sourceUrl : null,
      source: official ? {
        title: redactText(input.source.title, 160),
        authority: redactText(input.authority.name, 120),
        publishedAt: input.source.publishedAt,
        effectiveAt: input.source.effectiveAt,
        lastVerifiedAt: input.source.lastVerifiedAt,
      } : null,
      reviewState: 'unverified',
      enteredAt: new Date().toISOString(),
    },
  };
}

export function validateAuditEntry(input) {
  const actions = ['version-added-unverified', 'dependency-added-unverified', 'bundle-imported'];
  if (!input || !actions.includes(input.action) || !validTimestamp(input.at)) return { valid: false, error: 'Audit event has an unsupported action or invalid timestamp.' };
  const recordId = input.recordId ? String(input.recordId) : null;
  if (recordId && (!/^[a-z][a-z0-9._:-]{2,79}$/i.test(recordId) || redactText(recordId, 80) !== recordId)) return { valid: false, error: 'Audit event ID is malformed or contains personal data.' };
  return { valid: true, entry: { action: input.action, recordId, at: input.at } };
}

export function evaluateRecord(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const lastVerified = record?.source?.lastVerifiedAt;
  const reference = referenceDate.length === 10 ? `${referenceDate}T23:59:59Z` : referenceDate;
  const checked = lastVerified?.length === 10 ? `${lastVerified}T00:00:00Z` : lastVerified;
  const ageHours = validTimestamp(lastVerified) && validTimestamp(referenceDate)
    ? (Date.parse(reference) - Date.parse(checked)) / 3600000
    : null;
  const ageDays = ageHours === null ? null : Math.floor(ageHours / 24);
  const stale = ageHours === null || ageHours > RESTORATION_STALE_AFTER_HOURS || ageHours < 0;
  return {
    record,
    ageDays,
    ageHours,
    stale,
    sourceHealth: stale ? 'stale-or-date-unknown' : 'date-within-freshness-window',
    officialSource: record?.recordType === 'official-notice',
    unverified: record?.reviewState !== 'reviewed',
    currentVersion: true,
  };
}

export function ingestVersions(existing = [], incoming = []) {
  const accepted = [...existing];
  const added = [];
  const ignoredDuplicates = [];
  const errors = [];
  for (const raw of incoming) {
    const result = validateRestorationRecord(raw);
    if (!result.valid) {
      errors.push({ id: redactText(raw?.id, 80) || 'unknown', errors: result.errors });
      continue;
    }
    const next = result.record;
    const sameKey = accepted.find((item) => item.id === next.id && item.version === next.version);
    if (sameKey) {
      if (JSON.stringify(sameKey) === JSON.stringify(next)) ignoredDuplicates.push(next.id);
      else errors.push({ id: next.id, errors: ['A record with this stable ID and version already exists with different content. It was not overwritten.'] });
      continue;
    }
    const latest = accepted.filter((item) => item.seriesId === next.seriesId && item.jurisdiction.state === next.jurisdiction.state && item.jurisdiction.district === next.jurisdiction.district).sort((a, b) => b.version - a.version)[0];
    if (latest && (next.version !== latest.version + 1 || next.supersedesId !== latest.id)) {
      errors.push({ id: next.id, errors: ['A new version must increase by one and point to the previous record; history is never replaced.'] });
      continue;
    }
    if (latest && (latest.scopeId !== next.scopeId || latest.serviceId !== next.serviceId)) {
      errors.push({ id: next.id, errors: ['A notice series cannot change its incident group or service category. Start a new series instead.'] });
      continue;
    }
    if (!latest && (next.version !== 1 || next.supersedesId)) {
      errors.push({ id: next.id, errors: ['The first record version must be version 1 and cannot supersede another version.'] });
      continue;
    }
    accepted.push(next);
    added.push(next);
  }
  return { records: accepted, added, ignoredDuplicates, errors };
}

export function filterRecords(records = [], filters = {}) {
  const query = String(filters.query || '').trim().toLowerCase();
  const selected = records.filter((record) => {
    const text = [record.jurisdiction?.state, record.jurisdiction?.district, record.jurisdiction?.ward, record.authority?.name, record.source?.title, record.source?.url, record.scopeId, record.serviceId, record.status].join(' ').toLowerCase();
    return (!query || text.includes(query)) &&
      (!filters.state || record.jurisdiction?.state === filters.state) &&
      (!filters.district || record.jurisdiction?.district === filters.district) &&
      (!filters.serviceId || record.serviceId === filters.serviceId) &&
      (!filters.status || record.status === filters.status) &&
      (!filters.recordType || record.recordType === filters.recordType) &&
      (!filters.fromDate || (validDate(filters.fromDate) && record.source?.publishedAt >= filters.fromDate)) &&
      (!filters.toDate || (validDate(filters.toDate) && record.source?.publishedAt <= filters.toDate));
  });
  return selected.sort((a, b) => a.jurisdiction.state.localeCompare(b.jurisdiction.state) || a.jurisdiction.district.localeCompare(b.jurisdiction.district) || a.scopeId.localeCompare(b.scopeId) || a.serviceId.localeCompare(b.serviceId) || a.version - b.version || a.id.localeCompare(b.id));
}

export function groupTimeline(records = []) {
  const groups = new Map();
  for (const record of records) {
    const key = [record.jurisdiction?.state, record.jurisdiction?.district, record.scopeId].join('::');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [...groups.entries()].map(([key, versions]) => ({
    key,
    jurisdiction: { state: versions[0].jurisdiction.state, district: versions[0].jurisdiction.district },
    scopeId: versions[0].scopeId,
    versions: versions.sort((a, b) => a.version - b.version || a.id.localeCompare(b.id)),
  })).sort((a, b) => a.jurisdiction.state.localeCompare(b.jurisdiction.state) || a.jurisdiction.district.localeCompare(b.jurisdiction.district) || a.scopeId.localeCompare(b.scopeId));
}

export function deriveReviewQueue(records = [], dependencies = [], referenceDate = DEFAULT_REFERENCE_DATE) {
  const entries = records.map((record) => {
    const evaluation = evaluateRecord(record, referenceDate);
    const sameScope = records.filter((other) => other.id !== record.id && other.scopeId === record.scopeId && other.serviceId === record.serviceId && other.jurisdiction.state === record.jurisdiction.state && other.jurisdiction.district === record.jurisdiction.district);
    const statuses = new Set([record, ...sameScope].map((item) => item.status));
    const reasons = [];
    if (evaluation.stale) reasons.push('stale or missing freshness date');
    if (statuses.size > 1) reasons.push('status disagreement within the same jurisdiction and incident group');
    if (record.reviewState !== 'reviewed') reasons.push('not editorially reviewed');
    if (record.source.availabilityStatus === 'reported-unavailable') reasons.push('source link reported unavailable; confirm manually');
    if (reasons.length) return { id: record.id, jurisdiction: record.jurisdiction, serviceId: record.serviceId, reasons, sourceUrl: record.source.url };
    return null;
  }).filter(Boolean);
  for (const dependency of dependencies) {
    if (dependency.relationshipType !== 'official-source-linked' || !dependency.sourceUrl) {
      entries.push({ id: `dependency:${dependency.id}`, jurisdiction: dependency.jurisdiction, serviceId: dependency.fromServiceId, reasons: ['dependency is a working hypothesis and has no official source'], sourceUrl: null });
    } else if (dependency.reviewState !== 'reviewed') {
      const stale = evaluateRecord({ source: { lastVerifiedAt: dependency.source?.lastVerifiedAt } }, referenceDate).stale;
      entries.push({ id: `dependency:${dependency.id}`, jurisdiction: dependency.jurisdiction, serviceId: dependency.fromServiceId, reasons: [
        'officially sourced relationship is not editorially reviewed',
        ...(stale ? ['relationship source is stale or its freshness date is invalid'] : []),
      ], sourceUrl: dependency.sourceUrl });
    }
  }
  return entries.sort((a, b) => `${a.jurisdiction.state}|${a.jurisdiction.district}|${a.id}`.localeCompare(`${b.jurisdiction.state}|${b.jurisdiction.district}|${b.id}`));
}

export function compareStatusSources(records = []) {
  const groups = new Map();
  for (const record of records) {
    const key = `${record.jurisdiction.state}::${record.jurisdiction.district}::${record.scopeId}::${record.serviceId}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [...groups.entries()].flatMap(([key, group]) => {
    const statuses = [...new Set(group.map((record) => record.status))];
    return statuses.length > 1 ? [{ key, statuses, recordIds: group.map((record) => record.id) }] : [];
  });
}

export function buildExportBundle(state, exportedAt = new Date().toISOString()) {
  const reviewQueue = deriveReviewQueue(state.records || [], state.dependencies || [], exportedAt.slice(0, 10));
  return {
    schemaVersion: DASHBOARD_SCHEMA_VERSION,
    exportedAt,
    records: state.records || [],
    dependencies: state.dependencies || [],
    observations: state.observations || [],
    audit: state.audit || [],
    reviewQueue,
    methodology: {
      freshnessHours: RESTORATION_STALE_AFTER_HOURS,
      statusesAreSourceReportedOnly: true,
      reviewState: 'User-entered records are unverified until an authorized editor reviews them.',
      dependencyRule: 'Dependency links are descriptive or user-entered hypotheses. They do not predict or confirm restoration.',
      privacy: 'Workspace data is stored in this browser only. Review exported content before sharing.',
      sourceAvailability: 'Unavailable-link state is user-reported and not independently probed.',
    },
  };
}
