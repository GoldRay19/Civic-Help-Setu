const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const REQUIRED = ['service', 'category', 'jurisdiction', 'authority', 'source', 'verifiedAt', 'reviewBy'];
const VALID_STATUSES = ['draft', 'published', 'withdrawn', 'unavailable', 'unknown'];

export function isCalendarDate(value) {
  if (!DATE_RE.test(String(value || ''))) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function normalizeAuditText(value) {
  return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function inspectSourceUrl(value) {
  try {
    const parsed = new URL(String(value || ''));
    if (parsed.protocol !== 'https:') return { valid: false, reason: 'Use HTTPS for a directory source.' };
    if (parsed.username || parsed.password) return { valid: false, reason: 'URLs must not contain embedded credentials.' };
    if (parsed.hash) return { valid: true, warning: 'A URL fragment is present; confirm that the link points to a stable official page.' };
    return { valid: true, warning: 'HTTPS format is valid; a reviewer must still confirm source ownership.' };
  } catch {
    return { valid: false, reason: 'Enter a complete HTTPS URL.' };
  }
}

export function duplicateKey(record) {
  return [record.service, record.category, record.jurisdiction, record.authority, record.source]
    .map(normalizeAuditText).join('|');
}

export function auditDirectoryRecord(record, asOf = new Date().toISOString().slice(0, 10), options = {}) {
  const maxAgeDays = options.maxAgeDays ?? 30;
  const findings = [];
  const warnings = [];
  for (const key of REQUIRED) {
    if (!String(record[key] || '').trim()) findings.push({ code: 'missing-' + key, severity: record.status === 'published' ? 'error' : 'warning', message: 'Missing ' + key });
  }
  const source = inspectSourceUrl(record.source);
  if (!source.valid && record.source) findings.push({ code: 'invalid-source', severity: 'error', message: source.reason });
  else if (!source.valid) findings.push({ code: 'missing-source', severity: record.status === 'published' ? 'error' : 'warning', message: 'No source URL is recorded.' });
  else warnings.push({ code: 'source-owner-review', severity: 'info', message: source.warning });
  if (record.verifiedAt && !isCalendarDate(record.verifiedAt)) findings.push({ code: 'invalid-verified-date', severity: 'error', message: 'Last verified date is not a valid calendar date.' });
  if (record.reviewBy && !isCalendarDate(record.reviewBy)) findings.push({ code: 'invalid-review-date', severity: 'error', message: 'Next review date is not a valid calendar date.' });
  if (isCalendarDate(record.verifiedAt) && record.verifiedAt > asOf) findings.push({ code: 'future-verification', severity: 'error', message: 'Verification date is in the future.' });
  if (isCalendarDate(record.reviewBy) && record.reviewBy < asOf) findings.push({ code: 'review-overdue', severity: 'warning', message: 'Scheduled review date has passed.' });
  if (isCalendarDate(record.verifiedAt) && record.verifiedAt <= asOf) {
    const age = Math.floor((Date.parse(asOf + 'T00:00:00Z') - Date.parse(record.verifiedAt + 'T00:00:00Z')) / 86400000);
    if (age > maxAgeDays) findings.push({ code: 'stale-verification', severity: 'warning', message: 'Last verification is ' + age + ' days old.' });
  }
  if (!VALID_STATUSES.includes(record.status)) findings.push({ code: 'invalid-status', severity: 'error', message: 'Choose a supported publication status.' });
  if (record.status === 'published' && (!record.authority || !record.source || !record.verifiedAt)) findings.push({ code: 'incomplete-publication', severity: 'error', message: 'A published record needs an identified authority, source and verification date.' });
  return { ...record, findings, warnings, quality: findings.some((item) => item.severity === 'error') ? 'blocked' : findings.some((item) => item.severity === 'warning') ? 'needs-review' : 'reviewed' };
}

export function auditEmergencyDirectory(records, asOf = new Date().toISOString().slice(0, 10), options = {}) {
  const seen = new Map();
  return records.map((record) => {
    const result = auditDirectoryRecord(record, asOf, options);
    const key = duplicateKey(record);
    if (key.replace(/\|/g, '')) {
      if (seen.has(key)) result.findings.push({ code: 'possible-duplicate', severity: 'warning', message: 'Possible duplicate of record ' + seen.get(key) + '.' });
      else seen.set(key, record.id);
    }
    if (result.findings.some((item) => item.severity === 'error')) result.quality = 'blocked';
    else if (result.findings.some((item) => item.severity === 'warning')) result.quality = 'needs-review';
    return result;
  });
}

export function validateDirectoryDraft(record, existing = [], asOf = new Date().toISOString().slice(0, 10)) {
  const audited = auditDirectoryRecord(record, asOf);
  const errors = audited.findings.filter((item) => item.severity === 'error');
  const warnings = audited.findings.filter((item) => item.severity === 'warning');
  const duplicate = existing.find((item) => item.id !== record.id && duplicateKey(item) === duplicateKey(record));
  if (duplicate) warnings.push({ code: 'possible-duplicate', severity: 'warning', message: 'A record with the same service, jurisdiction, authority and source already exists.' });
  return { valid: errors.length === 0, errors, warnings };
}

export function summarizeAudit(records) {
  const audited = records;
  return {
    total: audited.length,
    blocked: audited.filter((item) => item.quality === 'blocked').length,
    needsReview: audited.filter((item) => item.quality === 'needs-review').length,
    reviewed: audited.filter((item) => item.quality === 'reviewed').length,
    duplicates: audited.filter((item) => item.findings.some((finding) => finding.code === 'possible-duplicate')).length,
    overdue: audited.filter((item) => item.findings.some((finding) => finding.code === 'review-overdue')).length,
    stale: audited.filter((item) => item.findings.some((finding) => finding.code === 'stale-verification')).length,
  };
}

export function filterAuditRecords(records, filters = {}) {
  const query = normalizeAuditText(filters.query);
  return records.filter((record) => {
    const textMatch = !query || [record.service, record.category, record.jurisdiction, record.authority, record.source, record.id].some((value) => normalizeAuditText(value).includes(query));
    const qualityMatch = !filters.quality || filters.quality === 'all' || record.quality === filters.quality;
    const categoryMatch = !filters.category || filters.category === 'all' || record.category === filters.category;
    const statusMatch = !filters.status || filters.status === 'all' || record.status === filters.status;
    return textMatch && qualityMatch && categoryMatch && statusMatch;
  });
}

export function csvCell(value) {
  const text = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
  return '"' + (/^[=+@\-\t]/.test(text) ? "'" + text : text) + '"';
}

export function buildAuditCsv(records) {
  const keys = ['id', 'service', 'category', 'jurisdiction', 'authority', 'source', 'verifiedAt', 'reviewBy', 'status', 'quality', 'findings'];
  return [keys.join(','), ...records.map((record) => keys.map((key) => csvCell(key === 'findings' ? record.findings.map((item) => item.message).join('; ') : record[key])).join(','))].join('\n');
}

export function buildAuditJson(records) {
  return JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), records }, null, 2);
}

export function parseAuditImport(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { return { valid: false, error: 'The selected file is not valid JSON.', records: [] }; }
  const records = Array.isArray(parsed) ? parsed : parsed?.records;
  if (!Array.isArray(records)) return { valid: false, error: 'Expected an array of records or an object with a records array.', records: [] };
  if (records.length > 500) return { valid: false, error: 'Import is limited to 500 records per file.', records: [] };
  const requiredShape = records.every((record) => record && typeof record === 'object' && !Array.isArray(record) && typeof record.id === 'string' && typeof record.service === 'string');
  if (!requiredShape) return { valid: false, error: 'Each imported record must have a string id and service name.', records: [] };
  return { valid: true, error: '', records: records.map((record) => ({ ...record, findings: undefined, quality: undefined })) };
}
