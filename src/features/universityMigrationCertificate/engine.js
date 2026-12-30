const DAY = 86400000;
export function normalize(value) { return String(value ?? '').normalize('NFKC').trim().toLowerCase(); }
export function filterTasks(tasks, query = '', group = 'all') {
  const term = normalize(query);
  return tasks.filter((task) => (!term || normalize(task.label).includes(term) || normalize(task.group).includes(term)) && (group === 'all' || group === task.group));
}
export function validateSource(source) {
  const errors = [];
  for (const key of ['authority','jurisdiction','reference']) if (!String(source[key] || '').trim()) errors.push(key + ' is required.');
  try { const parsed = new URL(source.url); if (parsed.protocol !== 'https:' || parsed.username || parsed.password) errors.push('Source URL must use HTTPS and must not contain embedded credentials.'); } catch { errors.push('Enter a valid HTTPS source URL.'); }
  for (const key of ['publishedAt','verifiedAt']) if (source[key] && !Number.isFinite(Date.parse(source[key]))) errors.push(key + ' is not a valid date.');
  if (source.verifiedAt && Date.parse(source.verifiedAt) > Date.now()) errors.push('Verification date cannot be in the future.');
  return { valid: errors.length === 0, errors };
}
export function freshness(source, now = Date.now(), limitDays = 180) {
  if (!source || !source.url) return 'unverified';
  if (source.state === 'superseded') return 'superseded';
  const stamp = Date.parse(source.verifiedAt || '');
  if (!Number.isFinite(stamp) || stamp > now) return 'unverified';
  return now - stamp > limitDays * DAY ? 'stale' : 'current';
}
export function progress(tasks, checked) {
  const selected = new Set(checked), required = tasks.filter((task) => task.required);
  return { total: tasks.length, complete: tasks.filter((task) => selected.has(task.id)).length, required: required.length, requiredComplete: required.filter((task) => selected.has(task.id)).length };
}
export function csvCell(value) { const safe = String(value ?? '').replace(/^[=+@-]/, "'$&"); return '"' + safe.replace(/"/g, '""') + '"'; }
export function sourceCsv(sources) {
  const fields = ['authority','jurisdiction','reference','url','publishedAt','verifiedAt','section','state'];
  return [fields.join(','), ...sources.map((source) => fields.map((field) => csvCell(source[field])).join(','))].join('\n');
}
export function readDraft(storage, key) {
  try { const value = JSON.parse(storage?.getItem(key) || '{}'); return { checked: Array.isArray(value.checked) ? value.checked : [], sources: Array.isArray(value.sources) ? value.sources : [], notes: typeof value.notes === 'string' ? value.notes : '' }; }
  catch { return { checked: [], sources: [], notes: '' }; }
}
