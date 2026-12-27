const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function normalize(value) {
  return String(value ?? '').normalize('NFKC').trim().toLowerCase();
}

export function filterTasks(tasks, query = '', group = 'all') {
  const term = normalize(query);
  return tasks.filter((task) => {
    const matchesText = !term
      || normalize(task.label).includes(term)
      || normalize(task.group).includes(term);
    return matchesText && (group === 'all' || task.group === group);
  });
}

export function validateSource(source) {
  const errors = [];
  ['authority', 'jurisdiction', 'reference'].forEach((field) => {
    if (!String(source[field] || '').trim()) errors.push(field + ' is required.');
  });
  try {
    if (new URL(source.url).protocol !== 'https:') errors.push('Source URL must use HTTPS.');
  } catch {
    errors.push('Enter a valid HTTPS source URL.');
  }
  ['publishedAt', 'verifiedAt'].forEach((field) => {
    if (source[field] && !Number.isFinite(Date.parse(source[field]))) errors.push(field + ' is invalid.');
  });
  return { valid: errors.length === 0, errors };
}

export function freshness(source, now = Date.now(), limitDays = 180) {
  if (!source || !source.url) return 'unverified';
  if (source.state === 'superseded') return 'superseded';
  const stamp = Date.parse(source.verifiedAt || '');
  if (!Number.isFinite(stamp) || stamp > now) return 'unverified';
  return now - stamp > limitDays * DAY_IN_MS ? 'stale' : 'current';
}

export function progress(tasks, checkedIds = []) {
  const checked = new Set(checkedIds);
  const required = tasks.filter((task) => task.required);
  return {
    total: tasks.length,
    complete: tasks.filter((task) => checked.has(task.id)).length,
    required: required.length,
    requiredComplete: required.filter((task) => checked.has(task.id)).length,
  };
}

export function csvCell(value) {
  const safe = String(value ?? '').replace(/^[=+@-]/, "'$&");
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function sourceCsv(sources) {
  const fields = ['authority', 'jurisdiction', 'reference', 'url', 'publishedAt', 'verifiedAt', 'section', 'state'];
  return [
    fields.join(','),
    ...sources.map((source) => fields.map((field) => csvCell(source[field])).join(',')),
  ].join('\n');
}

export function readDraft(storage, key) {
  try {
    const value = JSON.parse(storage?.getItem(key) || '{}');
    return {
      checked: Array.isArray(value.checked) ? value.checked : [],
      sources: Array.isArray(value.sources) ? value.sources : [],
      notes: typeof value.notes === 'string' ? value.notes : '',
    };
  } catch {
    return { checked: [], sources: [], notes: '' };
  }
}
