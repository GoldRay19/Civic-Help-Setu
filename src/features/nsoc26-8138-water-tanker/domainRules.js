const SENSITIVE_PATTERNS = [
  /\b\d{12}\b/,
  /\b(?:otp|one[- ]time password|password|passcode|pin)\b/i,
  /\b(?:bank account|account number|ifsc)\b/i,
  /\b(?:phone|mobile)\s*(?:number|no\.?)/i,
];
const DAY = 86400000;
const clean = (value) => String(value ?? '').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const normalized = (value) => clean(value).toLocaleLowerCase();
export function validDate(value, allowFuture = true, asOf = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && (allowFuture || value <= asOf);
}
export function validTime(value) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
}
export function validHttpsSource(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}
export function hasSensitiveSupplyData(value) {
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(String(value || '')));
}
export function validateEntry(values, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  const errors = {};
  for (const field of workflow.fields) {
    const value = clean(values[field.name]);
    if (field.required && !value) errors[field.name] = 'This field is required.';
    if (field.maxLength && value.length > field.maxLength) errors[field.name] = 'Keep this entry within ' + field.maxLength + ' characters.';
    if (hasSensitiveSupplyData(value)) errors[field.name] = 'Remove phone numbers, identity numbers and credentials.';
    if (field.type === 'date' && value && !validDate(value, field.allowFuture !== false, asOf)) errors[field.name] = 'Enter a valid calendar date.';
    if (field.type === 'time' && value && !validTime(value)) errors[field.name] = 'Enter a time in 24-hour HH:MM format.';
    if (field.type === 'url' && value && !validHttpsSource(value)) errors[field.name] = 'Use an HTTPS source without embedded credentials.';
    if (field.type === 'select' && value && !field.options.includes(value)) errors[field.name] = 'Choose a listed option.';
  }
  if (validTime(values.windowStart) && validTime(values.windowEnd) && values.windowStart >= values.windowEnd) {
    errors.windowEnd = 'The end of the published window must be later than its start.';
  }
  if (values.status === 'published' && !validHttpsSource(values.sourceUrl)) {
    errors.sourceUrl = 'A published schedule requires an HTTPS source; the source still needs human verification.';
  }
  return errors;
}
export function scheduleKey(record) {
  return [record.serviceArea, record.ward, record.provider, record.servicePoint, record.scheduledDate]
    .map(normalized).join('|');
}
export function findDuplicate(values, records) {
  const key = scheduleKey(values);
  if (!key.replace(/\|/g, '')) return null;
  return records.find((record) => scheduleKey(record) === key) || null;
}
export function windowsOverlap(first, second) {
  if (!validTime(first.windowStart) || !validTime(first.windowEnd) || !validTime(second.windowStart) || !validTime(second.windowEnd)) return false;
  return first.windowStart < second.windowEnd && second.windowStart < first.windowEnd;
}
export function findScheduleConflicts(records) {
  const conflicts = [];
  for (let i = 0; i < records.length; i += 1) {
    for (let j = i + 1; j < records.length; j += 1) {
      const a = records[i];
      const b = records[j];
      const samePoint = normalized(a.serviceArea) === normalized(b.serviceArea) &&
        normalized(a.servicePoint) === normalized(b.servicePoint) &&
        a.scheduledDate === b.scheduledDate;
      if (samePoint && windowsOverlap(a, b)) conflicts.push({ first: a, second: b, reason: 'Overlapping published windows at the same point and date' });
    }
  }
  return conflicts;
}
export function classifyRecord(record, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  if (record.status === 'cancelled' || record.status === 'superseded') return { state: record.status, label: record.status + ' — do not rely on this schedule' };
  if (!validHttpsSource(record.sourceUrl)) return { state: 'unverified', label: 'Source unavailable or not a valid HTTPS URL' };
  if (!validDate(record.verifiedAt, false, asOf)) return { state: 'unverified', label: 'No valid last-checked date recorded' };
  const age = Math.floor((Date.parse(asOf + 'T00:00:00Z') - Date.parse(record.verifiedAt + 'T00:00:00Z')) / DAY);
  const maxAge = workflow.maxAgeDays || 7;
  if (age > maxAge) return { state: 'stale', label: 'Schedule source is stale (' + age + ' days since checked)' };
  if (record.status === 'changed') return { state: 'changed', label: 'Changed schedule — confirm the latest window' };
  if (record.status === 'unverified' || record.status === 'draft') return { state: 'unverified', label: 'Not an authority-confirmed public schedule' };
  return { state: 'date-recorded', label: 'Last-checked date recorded; confirm with the water authority' };
}
export function canTransition(record, nextStatus, workflow) {
  const current = record.status || 'draft';
  const allowed = workflow.transitions[current] || [];
  if (!allowed.includes(nextStatus)) return { allowed: false, reason: 'This schedule status transition is not permitted by the local workflow.' };
  if (nextStatus === 'published' && !validHttpsSource(record.sourceUrl)) return { allowed: false, reason: 'A schedule cannot be marked published without an HTTPS source. Human authority verification is still required.' };
  return { allowed: true, reason: 'Local status change only; it does not update an authority schedule.' };
}
export function createEntry(values, sequence, workflow) {
  return {
    ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, clean(value)])),
    localReference: 'LOCAL-WATER-' + String(sequence).padStart(4, '0'),
    createdAt: new Date().toISOString(),
    status: values.status || workflow.initialStatus || 'draft',
    localOnly: true,
  };
}
export function summarize(records, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  const states = records.map((record) => classifyRecord(record, workflow, asOf).state);
  return {
    total: records.length,
    stale: states.filter((state) => state === 'stale').length,
    unverified: states.filter((state) => state === 'unverified').length,
    conflicts: findScheduleConflicts(records).length,
  };
}
export function buildDraft(record, workflow) {
  const lines = [
    workflow.draftTitle,
    'Local reference: ' + record.localReference + ' (not an authority receipt)',
    'Locality: ' + clean(record.serviceArea),
    'Ward: ' + clean(record.ward),
    'Provider: ' + clean(record.provider),
    'Public distribution point: ' + clean(record.servicePoint),
    'Scheduled date: ' + clean(record.scheduledDate),
    'Published window: ' + clean(record.windowStart) + '–' + clean(record.windowEnd),
    'Schedule reference: ' + (clean(record.scheduleReference) || 'Not supplied'),
    'Source URL: ' + (clean(record.sourceUrl) || 'Not supplied'),
    'Last checked: ' + (clean(record.verifiedAt) || 'Not recorded'),
    '',
    'Before sharing: confirm the schedule and missed-service reporting route with the responsible local water authority.',
    'No tanker location, vehicle movement, delivery guarantee or live availability is provided.',
    'This note remains local to the page session and has not been submitted.',
  ];
  return lines.join('\n');
}
export function buildExport(records) {
  const columns = ['localReference','serviceArea','ward','provider','servicePoint','scheduledDate','windowStart','windowEnd','scheduleReference','sourceUrl','verifiedAt','status'];
  const cell = (value) => {
    const text = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
    return '"' + (/^[=+@\-]/.test(text) ? "'" + text : text) + '"';
  };
  return [columns.join(','), ...records.map((record) => columns.map((key) => cell(record[key])).join(','))].join('\n');
}
