const DAY_MS = 24 * 60 * 60 * 1000;

export function normalize(value) {
  return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase();
}

export function filterTasks(tasks, query = '', group = 'all') {
  const term = normalize(query);
  return tasks.filter((task) => {
    const matchesText = !term
      || normalize(task.label).includes(term)
      || normalize(task.group).includes(term);
    const matchesGroup = group === 'all' || task.group === group;
    return matchesText && matchesGroup;
  });
}

export function getProgress(tasks, checkedIds = []) {
  const checked = new Set(checkedIds);
  const complete = tasks.filter((task) => checked.has(task.id)).length;
  const requiredTasks = tasks.filter((task) => task.required);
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
    if (!String(source[field] || '').trim()) {
      errors.push(field + ' is required.');
    }
  }

  try {
    const url = new URL(source.url);
    if (url.protocol !== 'https:' || url.username || url.password) {
      errors.push('Use a valid HTTPS URL without embedded credentials.');
    }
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
  if (!source?.url || source.status === 'unverified') return 'unverified';
  if (source.status === 'superseded') return 'superseded';

  const verifiedAt = Date.parse(source.verifiedAt || '');
  if (!Number.isFinite(verifiedAt) || verifiedAt > now) return 'unverified';

  return now - verifiedAt > maxAgeDays * DAY_MS ? 'stale' : 'current';
}

export function summarizeSources(sources, now = Date.now()) {
  return sources.reduce((summary, source) => {
    summary[sourceFreshness(source, now)] += 1;
    return summary;
  }, { current: 0, stale: 0, unverified: 0, superseded: 0 });
}

export function readDraft(storage, key) {
  const fallback = { checked: [], sources: [], notes: '' };

  try {
    const saved = JSON.parse(storage?.getItem(key) || '{}');
    return {
      checked: Array.isArray(saved.checked) ? saved.checked : [],
      sources: Array.isArray(saved.sources) ? saved.sources : [],
      notes: typeof saved.notes === 'string' ? saved.notes : '',
    };
  } catch {
    return fallback;
  }
}

export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function sourcesToCsv(sources) {
  const fields = [
    'authority',
    'jurisdiction',
    'title',
    'url',
    'publishedAt',
    'verifiedAt',
    'section',
    'status',
  ];
  const rows = sources.map((source) => fields.map((field) => csvCell(source[field])).join(','));
  return [fields.join(','), ...rows].join('\n');
}

export function buildPreparationSummary(feature, draft) {
  const progress = getProgress(feature.tasks, draft.checked);
  const sources = summarizeSources(draft.sources);
  const completed = feature.tasks
    .filter((task) => draft.checked.includes(task.id))
    .map((task) => '- ' + task.label);

  return [
    feature.title,
    '='.repeat(feature.title.length),
    '',
    'Checklist: ' + progress.complete + '/' + progress.total,
    'Required: ' + progress.requiredComplete + '/' + progress.required,
    'Sources: ' + draft.sources.length
      + ' (current ' + sources.current
      + ', stale ' + sources.stale
      + ', unverified ' + sources.unverified
      + ', superseded ' + sources.superseded + ')',
    '',
    'Completed items:',
    ...(completed.length ? completed : ['- None recorded.']),
    '',
    'Notes:',
    draft.notes || 'None recorded.',
    '',
    feature.warning,
    'Personal preparation record only; not an official confirmation.',
  ].join('\n');
}
