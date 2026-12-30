const PRIVATE_PATTERNS = [
  /\b\d{12}\b/,
  /\b(?:otp|password|passcode|pin)\b/i,
  /\b(?:phone|mobile)\s*(?:number|no\.?)/i,
  /\bpatient\s*(?:name|id|record)\b/i,
];

const clean = (value) => String(value ?? '')
  .normalize('NFKC')
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const normalise = (value) => clean(value).toLocaleLowerCase();

export function isValidDate(value, allowFuture = true, asOf = new Date().toISOString().slice(0, 10)) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value &&
    (allowFuture || value <= asOf);
}

export function isSecureSource(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function containsPrivateData(value) {
  return PRIVATE_PATTERNS.some((pattern) => pattern.test(String(value || '')));
}

export function containsSafetyVerdict(value) {
  return /\b(?:safe|unsafe|fit for consumption|unfit for consumption|contaminated|poisoned)\b/i
    .test(String(value || ''));
}

export function validateEntry(values, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  const errors = {};
  for (const field of workflow.fields) {
    const value = clean(values[field.name]);
    if (field.required && !value) errors[field.name] = 'This field is required.';
    if (field.maxLength && value.length > field.maxLength) {
      errors[field.name] = 'Keep this entry within ' + field.maxLength + ' characters.';
    }
    if (containsPrivateData(value)) {
      errors[field.name] = 'Remove personal, patient or credential information.';
    }
    if (field.type === 'date' && value && !isValidDate(value, field.allowFuture !== false, asOf)) {
      errors[field.name] = 'Enter a valid calendar date.';
    }
    if (field.type === 'url' && value && !isSecureSource(value)) {
      errors[field.name] = 'Use an HTTPS source without embedded credentials.';
    }
    if (field.type === 'select' && value && !field.options.includes(value)) {
      errors[field.name] = 'Choose a listed option.';
    }
  }

  if (values.publicSummary && containsSafetyVerdict(values.publicSummary)) {
    errors.publicSummary = 'Do not independently label food safe, unsafe or contaminated; quote the authority notice neutrally.';
  }
  if (values.noticeStatus && ['safe', 'unsafe', 'contaminated'].includes(normalise(values.noticeStatus))) {
    errors.noticeStatus = 'Only record the issuing authority notice status; do not create a food-safety verdict.';
  }
  if (values.status === 'published' && !isSecureSource(values.sourceUrl)) {
    errors.sourceUrl = 'A published record needs an HTTPS source and human authority review.';
  }
  return errors;
}

export function duplicateKey(record, workflow) {
  return (workflow.duplicateKeys || []).map((key) => normalise(record[key])).join('|');
}

export function findDuplicate(values, records, workflow) {
  const key = duplicateKey(values, workflow);
  if (!key.replace(/\|/g, '')) return null;
  return records.find((record) => duplicateKey(record, workflow) === key) || null;
}

export function findConflictingNotices(records, workflow) {
  const groups = new Map();
  for (const record of records) {
    const key = (workflow.conflictKeys || []).map((field) => normalise(record[field])).join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [...groups.values()]
    .filter((group) => new Set(group.map((record) => record.noticeStatus)).size > 1)
    .map((group) => ({
      records: group,
      reason: 'Conflicting authority-reported notice statuses require human review.',
    }));
}

export function classifyRecord(record, workflow, asOf = new Date().toISOString().slice(0, 10)) {
  if (record.status === 'withdrawn' || record.noticeStatus === 'withdrawn') {
    return { state: 'withdrawn', label: 'Withdrawn notice — do not treat as current' };
  }
  if (record.status === 'corrected' || record.noticeStatus === 'corrected') {
    return { state: 'corrected', label: 'Correction recorded — compare the latest authority notice' };
  }
  if (!isSecureSource(record.sourceUrl) || !isValidDate(record.verifiedAt, false, asOf)) {
    return { state: 'unverified', label: 'Source or last-checked date is unverified' };
  }
  const age = (Date.parse(asOf + 'T00:00:00Z') - Date.parse(record.verifiedAt + 'T00:00:00Z')) / 86400000;
  if (age > (workflow.maxAgeDays || 14)) {
    return { state: 'stale', label: 'Notice source is stale; re-check with the issuing authority' };
  }
  return {
    state: 'date-recorded',
    label: 'Date recorded; only the issuing authority can confirm inspection findings',
  };
}

export function canTransition(record, next, workflow) {
  const current = record.status || 'draft';
  if (!(workflow.transitions[current] || []).includes(next)) {
    return { allowed: false, reason: 'This local review transition is not allowed.' };
  }
  if (next === 'published' && (!isSecureSource(record.sourceUrl) || !record.authority)) {
    return {
      allowed: false,
      reason: 'A published notice needs a named issuing authority and an HTTPS source; verify both independently.',
    };
  }
  return { allowed: true, reason: 'Local review status only; it does not publish an official notice.' };
}

export function createEntry(values, sequence, workflow) {
  return {
    ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, clean(value)])),
    localReference: 'LOCAL-FOOD-' + String(sequence).padStart(4, '0'),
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
    conflicts: findConflictingNotices(records, workflow).length,
    withdrawn: states.filter((state) => state === 'withdrawn').length,
  };
}

export function buildDraft(record, workflow) {
  return [
    workflow.draftTitle,
    'Local reference: ' + record.localReference + ' (not an official inspection or complaint number)',
    'Notice: ' + clean(record.noticeTitle),
    'Issuing authority: ' + clean(record.authority),
    'Affected area: ' + clean(record.affectedArea),
    'Facility type: ' + clean(record.facilityType),
    'Notice date: ' + clean(record.noticeDate),
    'Notice status: ' + clean(record.noticeStatus),
    'Source: ' + clean(record.sourceUrl),
    'Last checked: ' + clean(record.verifiedAt),
    '',
    'Do not infer that food is safe or unsafe. Follow only current instructions from the competent food-safety authority.',
    'This preparation note is local only and has not been submitted or verified by an authority.',
  ].join('\n');
}

export function buildExport(records, workflow) {
  const columns = workflow.exportFields || Object.keys(records[0] || {});
  const cell = (value) => {
    const text = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/"/g, '""');
    return '"' + (/^[=+@\-]/.test(text) ? "'" + text : text) + '"';
  };
  return [
    columns.join(','),
    ...records.map((record) => columns.map((key) => cell(record[key])).join(',')),
  ].join('\n');
}
