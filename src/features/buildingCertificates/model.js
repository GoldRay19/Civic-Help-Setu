import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { authorities, catalog, stages } from './catalog.js';

const label = s => typeof s === 'string' && s.trim().length > 0 && s.length <= 600 && !/[<>]/.test(s);
const date = d => !!parseDay(d);
export const reasons = ['broken', 'changed', 'conflict', 'appeal'];
export const reviewDays = 90;

export function validSource(r) {
  if (!r || !Object.hasOwn(authorities, r.issuer)) return false;
  const scope = authorities[r.issuer];
  const s = r.source;
  if (['jurisdiction', 'state', 'kind', 'authority'].some(key => r[key] !== scope[key]) ||
      !label(r.id) || !/^[a-z][a-z0-9-]{2,63}$/.test(r.id) ||
      !Number.isSafeInteger(r.version) || r.version < 1 ||
      !Array.isArray(r.types) || !r.types.length || !r.types.every(type => stages.includes(type)) ||
      new Set(r.types).size !== r.types.length || ![s?.title, s?.url, r.en, r.hi].every(label) ||
      !date(s.checked) || (s.published !== null && (!date(s.published) || s.published > s.checked))) return false;
  try {
    const url = new URL(s.url);
    return url.origin === 'https://' + scope.host && !url.username && !url.password && !url.search &&
      url.pathname !== '/' && (!url.hash || /^#page=[1-9]\d*$/.test(url.hash));
  } catch { return false; }
}

// Exact repeats are harmless. Two competing definitions of a stable ID require editorial review.
export function ingest(rows) {
  const byId = new Map();
  const blocked = new Set();
  for (const row of rows) {
    if (!validSource(row) || (byId.has(row.id) && JSON.stringify(byId.get(row.id)) !== JSON.stringify(row))) {
      blocked.add(row?.id);
    } else byId.set(row.id, row);
  }
  return { records: [...byId.values()].filter(r => !blocked.has(r.id)), partial: blocked.size > 0 };
}

export const directory = ingest(catalog);

export function validReview(value, record) {
  return value?.id === record.id && value.version === record.version &&
    Number.isSafeInteger(value.revision) && value.revision >= 0 &&
    ['listed', 'withheld'].includes(value.publication) &&
    (value.checked === null ? value.publication === 'withheld' : date(value.checked)) &&
    Array.isArray(value.pending) && value.pending.every(code => reasons.includes(code)) &&
    new Set(value.pending).size === value.pending.length;
}

export function validCommand(body, record) {
  if (!record || !body || Object.keys(body).sort().join() !== 'action,id,reason,revision,version' ||
      body.id !== record.id || body.version !== record.version ||
      !Number.isSafeInteger(body.revision) || body.revision < 0) return false;
  return body.action === 'publish' ? body.reason === 'verified' :
    ['submit', 'withhold'].includes(body.action) && reasons.includes(body.reason);
}

export function flags(r, review, today) {
  if (!validSource(r)) return ['invalid'];
  const valid = validReview(review, r);
  const checked = valid && review.checked || r.source.checked;
  const issues = [];
  if (!valid) issues.push('unknown');
  if (!date(today) || checked > today || checked < r.source.checked) issues.push('dates');
  if (Date.parse(today) - Date.parse(checked) > reviewDays * 86400000) issues.push('stale');
  if (valid && review.publication === 'withheld') issues.push('withheld');
  if (valid && review.pending.length) issues.push('unverified', ...review.pending);
  return issues;
}

export function applicable(records, city) {
  return records.filter(r => r.kind !== 'municipal' || r.jurisdiction === city);
}

function verificationDate(r, review) {
  return validReview(review, r) && review.checked ? review.checked : r.source.checked;
}

export function matches(records, { query, type, kind, sort }, reviews = {}) {
  const term = query.trim().toLowerCase();
  return records.filter(r => (!type || r.types.includes(type)) && (!kind || r.kind === kind) &&
    [r.source.title, r.authority, r.state, r.jurisdiction, r.en, r.hi].join(' ').toLowerCase().includes(term))
    .sort((a, b) => (sort === 'checked' &&
      verificationDate(b, reviews[b.id]).localeCompare(verificationDate(a, reviews[a.id]))) ||
      a.source.title.localeCompare(b.source.title, 'en') || a.id.localeCompare(b.id));
}

export function citation(record, review, day, t) {
  const s = record.source;
  const alerts = flags(record, review, day);
  const status = alerts.length ? alerts.map(t).join(' · ') : t(review.revision ? 'listed' : 'curated');
  const meta = [
    record.authority, record.jurisdiction, record.state !== record.jurisdiction && record.state,
    'v' + record.version, t('published') + ' ' + (s.published || t('missing')),
    t('checked') + ' ' + verificationDate(record, review),
  ].filter(Boolean).join(' · ');
  return { meta, status, text: [s.title, meta, status, s.url].join('\n') };
}
