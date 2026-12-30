const PRIVATE_PATTERNS = [
  /\b\d{12}\b/,
  /\b(?:otp|password|passcode|pin)\b/i,
  /\b(?:patient|resident)\s*(?:name|id|record)\b/i,
  /\b(?:phone|mobile)\s*(?:number|no\.?)/i,
];
const UNSAFE_HANDLING = /\b(?:pick up|open the bag|sort biomedical|touch the waste|transport the waste|burn the waste|bury the waste)\b/i;
const clean = (value) => String(value ?? '').normalize('NFKC')
  .replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/<[^>]*>/g, ' ')
  .replace(/\s+/g, ' ').trim();
const normalise = (value) => clean(value).toLocaleLowerCase();

export function containsPrivateWasteData(value) {
  return PRIVATE_PATTERNS.some((pattern) => pattern.test(String(value || '')));
}
export function containsUnsafeHandlingAdvice(value) {
  return UNSAFE_HANDLING.test(String(value || ''));
}
export function validDate(value, asOf = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= asOf;
}
export function secureUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
export function validateEntry(values, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  const errors = {};
  for (const field of workflow.fields) {
    const value = clean(values[field.name]);
    if (field.required && !value) errors[field.name] = 'This field is required.';
    if (field.maxLength && value.length > field.maxLength) errors[field.name] = 'Keep this entry within ' + field.maxLength + ' characters.';
    if (containsPrivateWasteData(value)) errors[field.name] = 'Remove patient, resident, identity and credential details.';
    if (field.type === 'date' && value && !validDate(value, asOf)) errors[field.name] = 'Enter a valid date that is not in the future.';
    if (field.type === 'url' && value && !secureUrl(value)) errors[field.name] = 'Use an HTTPS source without embedded credentials.';
    if (field.type === 'select' && value && !field.options.includes(value)) errors[field.name] = 'Choose a listed option.';
  }
  if (values.publicSummary && containsUnsafeHandlingAdvice(values.publicSummary)) {
    errors.publicSummary = 'Do not instruct residents to handle, sort, move or dispose of waste.';
  }
  if (values.wasteStream === 'Biomedical waste' && values.operatorAuthorisation !== 'confirmed-by-authority') {
    errors.operatorAuthorisation = 'Biomedical waste collection must be handled only by an authority-confirmed authorised operator.';
  }
  if (values.status === 'collection-scheduled' && (!secureUrl(values.sourceUrl) || !values.authority)) {
    errors.status = 'A scheduled collection record needs an official source and confirmed authority.';
  }
  return errors;
}
export function findDuplicate(values, records, workflow) {
  const keys = workflow.duplicateKeys || [];
  const key = keys.map((field) => normalise(values[field])).join('|');
  return key.replace(/\|/g, '') ? records.find((record) => keys.map((field) => normalise(record[field])).join('|') === key) || null : null;
}
export function classifyRecord(record, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  if (record.status === 'withdrawn') return { state: 'withdrawn', label: 'Withdrawn notice — do not rely on this collection status' };
  if (record.wasteStream === 'Biomedical waste' && record.operatorAuthorisation !== 'confirmed-by-authority') {
    return { state: 'unverified', label: 'Authorised biomedical waste operator not confirmed' };
  }
  if (!secureUrl(record.sourceUrl) || !validDate(record.verifiedAt, asOf)) {
    return { state: 'unverified', label: 'Source or last-checked date is missing' };
  }
  const age = (Date.parse(asOf + 'T00:00:00Z') - Date.parse(record.verifiedAt + 'T00:00:00Z')) / 86400000;
  if (age > (workflow.maxAgeDays || 14)) return { state: 'stale', label: 'Collection notice is stale; re-check with the authority' };
  return { state: 'date-recorded', label: 'Date recorded; do not infer actual collection completion' };
}
export function canTransition(record, next, workflow) {
  const current = record.status || 'draft';
  if (!(workflow.transitions[current] || []).includes(next)) return { allowed: false, reason: 'This local waste-service status transition is not allowed.' };
  if (next === 'collection-scheduled' && (!secureUrl(record.sourceUrl) || !record.authority)) {
    return { allowed: false, reason: 'A scheduled collection needs a current authority source.' };
  }
  if (record.wasteStream === 'Biomedical waste' && record.operatorAuthorisation !== 'confirmed-by-authority') {
    return { allowed: false, reason: 'Do not mark biomedical collection as scheduled until the authorised operator is confirmed.' };
  }
  return { allowed: true, reason: 'Local status only; no collection is dispatched or confirmed.' };
}
export function createEntry(values, sequence, workflow) {
  return {
    ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, clean(value)])),
    localReference: 'LOCAL-WASTE-' + String(sequence).padStart(4, '0'),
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
    withdrawn: states.filter((state) => state === 'withdrawn').length,
    biomedicalUnconfirmed: records.filter((record) => record.wasteStream === 'Biomedical waste' && record.operatorAuthorisation !== 'confirmed-by-authority').length,
  };
}
export function buildDraft(record, workflow) {
  return [
    workflow.draftTitle,
    'Local reference: ' + record.localReference + ' (not a collection receipt)',
    'Area: ' + clean(record.serviceArea),
    'Waste stream: ' + clean(record.wasteStream),
    'Public collection point: ' + clean(record.collectionPoint),
    'Issue: ' + clean(record.issueType),
    'Authorised operator state: ' + clean(record.operatorAuthorisation),
    'Authority: ' + clean(record.authority),
    'Source: ' + clean(record.sourceUrl),
    'Last checked: ' + clean(record.verifiedAt),
    '',
    'Do not handle, open, sort, move or dispose of biomedical waste.',
    'Confirm the competent local authority and authorised collection operator.',
    'This note is local only and has not been submitted or scheduled.',
  ].join('\n');
}
export function buildExport(records, workflow) {
  const columns = workflow.exportFields || Object.keys(records[0] || {});
  const cell = (value) => {
    const text = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
    return '"' + (/^[=+@\-]/.test(text) ? "'" + text : text) + '"';
  };
  return [columns.join(','), ...records.map((record) => columns.map((key) => cell(record[key])).join(','))].join('\n');
}
