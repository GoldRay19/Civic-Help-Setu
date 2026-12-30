const PRIVATE_PATTERNS = [
  /\b\d{10}\b/,
  /\b\d{12}\b/,
  /\b(?:otp|password|passcode|pin)\b/i,
  /\b(?:worker|employee)\s*(?:name|id|number)\b/i,
  /\b(?:phone|mobile)\s*(?:number|no\.?)/i,
];
const clean = (value) => String(value ?? '').normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const norm = (value) => clean(value).toLocaleLowerCase();

export function containsWorkerPersonalData(value) {
  return PRIVATE_PATTERNS.some((pattern) => pattern.test(String(value || '')));
}
export function isValidDate(value, asOf = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= asOf;
}
export function isHttpsSource(value) {
  try { const url = new URL(String(value || '')); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
}
export function suggestSupportRoute(issueCategory) {
  const category = norm(issueCategory);
  if (category.includes('wage') || category.includes('relief')) return ['Labour department', 'Municipal contract authority'];
  if (category.includes('protective') || category.includes('unsafe')) return ['Occupational safety authority', 'Municipal sanitation department'];
  if (category.includes('service')) return ['Municipal sanitation department', 'District administration'];
  return ['Competent labour or municipal authority — confirm locally'];
}
export function validateEntry(values, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  const errors = {};
  for (const field of workflow.fields) {
    const value = clean(values[field.name]);
    if (field.required && !value) errors[field.name] = 'This field is required.';
    if (field.maxLength && value.length > field.maxLength) errors[field.name] = 'Keep this entry within ' + field.maxLength + ' characters.';
    if (containsWorkerPersonalData(value)) errors[field.name] = 'Remove worker names, phone numbers, identity details and credentials.';
    if (field.type === 'date' && value && !isValidDate(value, asOf)) errors[field.name] = 'Enter a valid date that is not in the future.';
    if (field.type === 'url' && value && !isHttpsSource(value)) errors[field.name] = 'Use an HTTPS source without embedded credentials.';
    if (field.type === 'select' && value && !field.options.includes(value)) errors[field.name] = 'Choose a listed option.';
  }
  if (values.publicSummary && /\b(?:worker name|mobile number|employee id|home address)\b/i.test(values.publicSummary)) {
    errors.publicSummary = 'Keep the summary non-identifying; do not include a worker identity or private contact.';
  }
  if (values.proposedAction && /\b(?:enter the tank|enter sewer|climb into|handle chemicals|remove waste manually)\b/i.test(values.proposedAction)) {
    errors.proposedAction = 'Do not include hazardous work instructions. Use an official safety support route.';
  }
  if (values.status === 'published' && !isHttpsSource(values.sourceUrl)) errors.sourceUrl = 'A published directory item requires a reviewed HTTPS source.';
  return errors;
}
export function duplicateKey(record, workflow) {
  return (workflow.duplicateKeys || []).map((key) => norm(record[key])).join('|');
}
export function findDuplicate(values, records, workflow) {
  const key = duplicateKey(values, workflow);
  return key.replace(/\|/g, '') ? records.find((record) => duplicateKey(record, workflow) === key) || null : null;
}
export function classifyRecord(record, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  if (record.status === 'closed') return { state: 'closed', label: 'Closed locally — not an official case outcome' };
  if (!isHttpsSource(record.sourceUrl) || !isValidDate(record.verifiedAt, asOf)) return { state: 'unverified', label: 'Source or review date not verified' };
  const age = (Date.parse(asOf + 'T00:00:00Z') - Date.parse(record.verifiedAt + 'T00:00:00Z')) / 86400000;
  if (age > (workflow.maxAgeDays || 30)) return { state: 'stale', label: 'Support information may be stale' };
  return { state: 'date-recorded', label: 'Last-checked date recorded; confirm with the responsible authority' };
}
export function canTransition(record, next, workflow) {
  const current = record.status || 'draft';
  if (!(workflow.transitions[current] || []).includes(next)) return { allowed: false, reason: 'This local support-workflow transition is not allowed.' };
  if (next === 'published' && (!isHttpsSource(record.sourceUrl) || !record.reportingRoute)) return { allowed: false, reason: 'A public route needs an HTTPS source and a named authority category; verify both.' };
  return { allowed: true, reason: 'Local status only; no worker complaint has been submitted.' };
}
export function createEntry(values, sequence, workflow) {
  return { ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, clean(value)])), localReference: 'LOCAL-SAN-' + String(sequence).padStart(4, '0'), createdAt: new Date().toISOString(), status: values.status || workflow.initialStatus || 'draft', localOnly: true };
}
export function summarize(records, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  const states = records.map((record) => classifyRecord(record, workflow, asOf).state);
  return { total: records.length, stale: states.filter((state) => state === 'stale').length, unverified: states.filter((state) => state === 'unverified').length, closed: states.filter((state) => state === 'closed').length };
}
export function buildDraft(record, workflow) {
  return [workflow.draftTitle, 'Local reference: ' + record.localReference + ' (not an official complaint receipt)', 'Area: ' + clean(record.serviceArea), 'Issue category: ' + clean(record.issueCategory), 'Affected public service: ' + clean(record.affectedService), 'Suggested authority category: ' + clean(record.reportingRoute), 'Observation date: ' + clean(record.observedDate), 'Source: ' + clean(record.sourceUrl), '', 'Do not include worker names, phone numbers, identity details or private addresses.', 'Do not approach hazardous waste, confined spaces or dangerous work areas.', 'This is a local preparation note only; it has not been submitted or acknowledged.'].join('\n');
}
export function buildExport(records, workflow) {
  const columns = workflow.exportFields || Object.keys(records[0] || {});
  const cell = (value) => { const text = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/"/g, '""'); return '"' + (/^[=+@\-]/.test(text) ? "'" + text : text) + '"'; };
  return [columns.join(','), ...records.map((record) => columns.map((key) => cell(record[key])).join(','))].join('\n');
}
