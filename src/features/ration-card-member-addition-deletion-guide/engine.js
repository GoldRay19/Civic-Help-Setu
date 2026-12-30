const DAY_MS = 24 * 60 * 60 * 1000;

export function normalize(value) {
  return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase();
}

export function filterTasks(tasks, query = '', group = 'all') {
  const term = normalize(query);
  return tasks.filter((task) => {
    const textMatch = !term
      || normalize(task.label).includes(term)
      || normalize(task.group).includes(term);
    return textMatch && (group === 'all' || task.group === group);
  });
}

export function getProgress(tasks, checkedIds = []) {
  const checked = new Set(checkedIds);
  const requiredTasks = tasks.filter((task) => task.required);
  const complete = tasks.filter((task) => checked.has(task.id)).length;
  const requiredComplete = requiredTasks.filter((task) => checked.has(task.id)).length;
  return {
    total: tasks.length,
    complete,
    percent: tasks.length ? Math.round((complete / tasks.length) * 100) : 0,
    required: requiredTasks.length,
    requiredComplete,
  };
}

export function validateSource(source) {
  const errors = [];
  for (const field of ['authority', 'jurisdiction', 'title']) {
    if (!String(source[field] || '').trim()) errors.push(field + ' is required.');
  }
  try {
    const parsed = new URL(source.url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) errors.push('Use an HTTPS source URL without embedded credentials.');
  } catch {
    errors.push('Enter a valid HTTPS source URL.');
  }
  for (const field of ['publishedAt', 'verifiedAt']) {
    if (source[field] && !Number.isFinite(Date.parse(source[field]))) {
      errors.push(field + ' must be a valid date.');
    }
  }
  if (source.verifiedAt && Date.parse(source.verifiedAt) > Date.now()) {
    errors.push('Verification date cannot be in the future.');
  }
  return { valid: errors.length === 0, errors };
}

export function sourceFreshness(source, now = Date.now(), maxAgeDays = 180) {
  if (!source || !source.url) return 'unverified';
  if (source.status === 'superseded') return 'superseded';
  const verified = Date.parse(source.verifiedAt || '');
  if (!Number.isFinite(verified) || verified > now) return 'unverified';
  return now - verified > maxAgeDays * DAY_MS ? 'stale' : 'current';
}

export function summarizeSources(sources, now = Date.now()) {
  return sources.reduce((summary, source) => {
    summary[sourceFreshness(source, now)] += 1;
    return summary;
  }, { current: 0, stale: 0, unverified: 0, superseded: 0 });
}

export function readDraft(storage, key) {
  try {
    const parsed = JSON.parse(storage?.getItem(key) || '{}');
    return {
      checked: Array.isArray(parsed.checked) ? parsed.checked : [],
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
    };
  } catch {
    return { checked: [], sources: [], notes: '' };
  }
}

export function csvCell(value) {
  const safe = String(value ?? '').replace(/^[=+@-]/, "'$&");
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function sourcesToCsv(sources) {
  const fields = ['authority', 'jurisdiction', 'title', 'url', 'publishedAt', 'verifiedAt', 'section', 'status'];
  return [
    fields.join(','),
    ...sources.map((source) => fields.map((field) => csvCell(source[field])).join(',')),
  ].join('\n');
}

export function buildPreparationSummary(feature, draft) {
  const progress = getProgress(feature.tasks, draft.checked);
  const sourceSummary = summarizeSources(draft.sources);
  return [
    feature.title,
    '='.repeat(feature.title.length),
    '',
    'Checklist progress: ' + progress.complete + '/' + progress.total,
    'Required checks complete: ' + progress.requiredComplete + '/' + progress.required,
    'Sources: ' + draft.sources.length,
    'Current sources: ' + sourceSummary.current,
    'Stale sources: ' + sourceSummary.stale,
    'Unverified sources: ' + sourceSummary.unverified,
    'Superseded sources: ' + sourceSummary.superseded,
    '',
    'Completed checks:',
    ...feature.tasks.filter((task) => draft.checked.includes(task.id)).map((task) => '- ' + task.label),
    '',
    'Editorial notes:',
    draft.notes || 'None recorded.',
    '',
    feature.warning,
    'This file is a personal preparation summary, not an official record or confirmation.',
  ].join('\n');
}
