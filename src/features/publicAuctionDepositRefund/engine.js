const DAY_MS = 24 * 60 * 60 * 1000;

export function normalizeText(value) {
  return String(value ?? '').normalize('NFKC').trim().toLowerCase();
}

export function filterTasks(tasks, query = '', group = 'all') {
  const needle = normalizeText(query);
  return tasks.filter((task) => {
    const matchesQuery = !needle
      || normalizeText(task.label).includes(needle)
      || normalizeText(task.group).includes(needle);
    const matchesGroup = group === 'all' || task.group === group;
    return matchesQuery && matchesGroup;
  });
}

export function validateSource(source) {
  const errors = [];
  if (!String(source.authority || '').trim()) errors.push('Authority name is required.');
  if (!String(source.jurisdiction || '').trim()) errors.push('Jurisdiction is required.');
  if (!String(source.noticeReference || '').trim()) errors.push('Notice reference is required.');
  try {
    const url = new URL(source.url);
    if (url.protocol !== 'https:') errors.push('Use an HTTPS official-source URL.');
  } catch {
    errors.push('Enter a valid HTTPS source URL.');
  }
  if (source.publishedAt && Number.isNaN(Date.parse(source.publishedAt))) {
    errors.push('Publication date is invalid.');
  }
  if (source.verifiedAt && Number.isNaN(Date.parse(source.verifiedAt))) {
    errors.push('Verification date is invalid.');
  }
  return { valid: errors.length === 0, errors };
}

export function sourceFreshness(source, now = Date.now(), maxAgeDays = 180) {
  if (!source?.url) return 'unverified';
  if (source.state === 'superseded') return 'superseded';
  if (!source.verifiedAt) return 'unverified';
  const verified = Date.parse(source.verifiedAt);
  if (!Number.isFinite(verified) || verified > now) return 'unverified';
  return now - verified > maxAgeDays * DAY_MS ? 'stale' : 'current';
}

export function summarizeChecklist(tasks, checkedIds = []) {
  const checked = new Set(checkedIds);
  const required = tasks.filter((task) => task.required);
  const completedRequired = required.filter((task) => checked.has(task.id)).length;
  return {
    total: tasks.length,
    completed: tasks.filter((task) => checked.has(task.id)).length,
    required: required.length,
    completedRequired,
    readyForReview: required.length > 0 && completedRequired === required.length,
  };
}

export function csvCell(value) {
  const safe = String(value ?? '').replace(/^[=+@-]/, "'$&");
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function buildSourceCsv(sources) {
  const columns = ['authority', 'jurisdiction', 'noticeReference', 'url', 'publishedAt', 'verifiedAt', 'pageReference', 'state'];
  return [
    columns.join(','),
    ...sources.map((source) => columns.map((key) => csvCell(source[key])).join(',')),
  ].join('\n');
}

export function safeReadDraft(storage, key) {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return { sources: [], checked: [], notes: '' };
    const value = JSON.parse(raw);
    return {
      sources: Array.isArray(value.sources) ? value.sources : [],
      checked: Array.isArray(value.checked) ? value.checked : [],
      notes: typeof value.notes === 'string' ? value.notes : '',
    };
  } catch {
    return { sources: [], checked: [], notes: '' };
  }
}
