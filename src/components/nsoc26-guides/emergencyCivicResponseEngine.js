const SENSITIVE = [
  /\b\d{12}\b/,
  /\b(?:otp|one[- ]time password)\b/i,
  /\b(?:password|passcode|pin)\b/i,
  /\b(?:bank account|account number|ifsc)\b/i,
];
export function normalizeIncidentText(value) {
  return String(value || '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}
export function detectIncidentSensitiveData(value) {
  return SENSITIVE.some((pattern) => pattern.test(String(value || '')));
}
export function isIncidentHttpsUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}
export function isIncidentDate(value, allowFuture = false, asOf = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && (allowFuture || value <= asOf);
}
export function validateIncidentFields(fields, values, options = {}) {
  const errors = {};
  for (const field of fields) {
    const value = String(values[field.name] || '').trim();
    if (field.required && !value) errors[field.name] = 'This field is required.';
    if (field.maxLength && value.length > field.maxLength) errors[field.name] = 'Keep this entry within ' + field.maxLength + ' characters.';
    if (detectIncidentSensitiveData(value)) errors[field.name] = 'Remove sensitive identifiers or credentials.';
    if (field.type === 'date' && value && !isIncidentDate(value, Boolean(field.allowFuture))) errors[field.name] = 'Enter a valid date.';
    if (field.type === 'url' && value && !isIncidentHttpsUrl(value)) errors[field.name] = 'Use an HTTPS source without embedded credentials.';
    if (field.type === 'select' && value && !field.options.includes(value)) errors[field.name] = 'Choose one of the listed options.';
  }
  if (options.requireSource && !isIncidentHttpsUrl(values.sourceUrl)) errors.sourceUrl = 'A valid HTTPS source is required.';
  return errors;
}
export function makeLocalIncidentReference(issueId, now = Date.now()) {
  return 'LOCAL-' + String(issueId) + '-' + Number(now).toString(36).toUpperCase();
}
export function incidentDuplicateKey(values) {
  return [values.category || values.hazardType || values.incidentType || values.serviceNeed || values.concernType, values.area || values.locality, values.observedDate || values.scheduleDate, values.description]
    .map(normalizeIncidentText).join('|');
}
export function findPossibleIncidentDuplicate(candidate, previous) {
  const key = incidentDuplicateKey(candidate);
  if (!key.replace(/\|/g, '')) return null;
  return previous.find((item) => incidentDuplicateKey(item) === key) || null;
}
export function classifySourceFreshness(verifiedAt, asOf = new Date().toISOString().slice(0, 10), maxAgeDays = 30) {
  if (!verifiedAt) return { state: 'unknown', label: 'No last-checked date recorded' };
  if (!isIncidentDate(verifiedAt, true, asOf)) return { state: 'invalid', label: 'Last-checked date is invalid' };
  if (verifiedAt > asOf) return { state: 'invalid', label: 'Last-checked date is in the future' };
  const age = Math.floor((Date.parse(asOf + 'T00:00:00Z') - Date.parse(verifiedAt + 'T00:00:00Z')) / 86400000);
  return age > maxAgeDays ? { state: 'stale', label: 'Information may be stale (' + age + ' days since checked)' } : { state: 'recent', label: 'Last-checked date recorded; confirm with the authority' };
}
export function validateNoticeRecord(fields, values) {
  const errors = validateIncidentFields(fields, values);
  if (!values.sourceUrl || !isIncidentHttpsUrl(values.sourceUrl)) errors.sourceUrl = 'A current official HTTPS source is required.';
  return errors;
}
export function buildLocalIncidentPacket(config, values, checklist, reference, duplicate = false) {
  const lines = [
    config.title,
    'Local preparation reference: ' + reference,
    'Created: ' + new Date().toISOString(),
    '',
    ...config.reportFields.map((field) => field.label + ': ' + (String(values[field.name] || '').trim() || 'Not supplied')),
    '',
    'Preparation checklist:',
    ...config.checklistGroups.flatMap((group) => [group.title, ...group.items.map((item, index) => (checklist.includes(group.id + ':' + index) ? '[x] ' : '[ ] ') + item)]),
    '',
    duplicate ? 'Possible duplicate: a similar report exists in this page session. Review before creating another local draft.' : 'No matching report was found in the current page session.',
    '',
    'This is a local preparation record only. It has not been transmitted, assigned to an authority, inspected or acknowledged. Use the responsible authority’s current official channel.',
  ];
  return lines.join('\n');
}
export function getWorkspaceAvailability(config) {
  if (config.feedError) return { state: 'error', label: 'The authority source could not be reached. Re-check the official source directly.' };\n  if (config.liveFeedConnected !== true) return { state: 'unavailable', label: 'No live authority feed is connected. Do not infer current service status.' };
  if (!Array.isArray(config.notices) || config.notices.length === 0) return { state: 'empty', label: 'The connected source returned no notices.' };
  return { state: 'available', label: 'Source records are available; check each source date and status.' };
}
export function buildLocalExport(records) {
  return JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), records }, null, 2);
}
