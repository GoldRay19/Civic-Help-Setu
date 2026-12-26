import { istDay, parseDay, MAX_VERIFICATION_AGE_DAYS } from '../../services/issue2356ScholarshipAlertService.js';

export const today = () => istDay(new Date());
export const reasons = {
  broken: 'Source link unavailable',
  changed: 'Source content changed',
  conflict: 'Conflicting instructions',
  format: 'Format or expiry needs review',
};
const authorities = {
  'New Delhi Municipal Council': ['New Delhi', 'Delhi', 'online.ndmc.gov.in'],
  'Greater Hyderabad Municipal Corporation': ['Hyderabad', 'Telangana', 'ghmc.gov.in', 'www.ghmc.gov.in'],
};
const code = value => typeof value === 'string' && /^[a-z][a-z0-9-]{0,59}$/.test(value);
const label = value => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= 300 && !/[<>]/.test(value);

export function validChecklist(record) {
  const place = record && Object.hasOwn(authorities, record.authority) && authorities[record.authority];
  if (!place || record.jurisdiction !== place[0] || record.state !== place[1] ||
      !code(record.id) || !label(record.title) || !label(record.note) ||
      !['new', 'renewal', 'copy'].includes(record.type) ||
      !Number.isSafeInteger(record.version) || record.version < 1) return false;
  const items = record.items;
  return Array.isArray(items) && items.length > 0 && items.length <= 60 &&
    items.every(i => code(i?.id) && [i.title, i.format, i.expiry].every(label)) &&
    new Set(items.map(i => i.id)).size === items.length;
}

export function usableRecords(records) {
  const ids = new Map();
  for (const item of records) ids.set(item?.id, (ids.get(item?.id) || 0) + 1);
  return records.filter(item => validChecklist(item) && ids.get(item.id) === 1);
}

export function safeLink(record) {
  try {
    const url = new URL(record.source.url);
    const hosts = authorities[record.authority].slice(2);
    return label(record.source.title) && url.protocol === 'https:' && !url.port && !url.username && !url.password &&
      !url.search && hosts.includes(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

/** @typedef {{id:string,version:number,revision:number,publication:'listed'|'withheld',
 * checked:string|null,pending:string[]}} Review
 * @typedef {{id:string,version:number,revision:number,action:'submit'|'publish'|'withhold',reason:string}} Command
 */
export function validReview(value, record) {
  return value?.id === record.id && value.version === record.version &&
    Number.isSafeInteger(value.revision) && value.revision >= 0 &&
    ['listed', 'withheld'].includes(value.publication) &&
    (value.checked === null || !!parseDay(value.checked)) &&
    Array.isArray(value.pending) && value.pending.every(key => typeof key === 'string' && Object.hasOwn(reasons, key)) &&
    new Set(value.pending).size === value.pending.length;
}

export function sourceStatus(record, review, day) {
  const source = record?.source;
  if (!safeLink(record) || !label(source?.title) || !parseDay(source.checked)) return 'Missing source';
  if ([source.published, source.effective, source.expires].some(d => d !== null && !parseDay(d)) ||
      source.checked > day || source.published > day || (source.effective && source.expires && source.effective > source.expires)) {
    return 'Conflicting dates';
  }
  if (source.expires && source.expires < day) return 'Expired';
  if (source.effective && source.effective > day) return 'Not effective yet';
  if (!validReview(review, record)) return 'Unverified';
  if (review.publication === 'withheld') return 'Withheld for review';
  if (review.checked > day || review.checked < source.checked) return 'Conflicting dates';
  if (!review.checked) return 'Unverified';
  if (Date.parse(day) - Date.parse(review.checked) > MAX_VERIFICATION_AGE_DAYS * 86400000) return 'Stale source';
  if (review.pending.includes('conflict')) return 'Reported conflict • unverified';
  if (review.pending.length) return 'Correction submitted • unverified';
  return 'Official source checked';
}

export function validCommand(cmd, record) {
  if (!record || !cmd || Object.keys(cmd).sort().join() !== 'action,id,reason,revision,version' ||
      cmd.id !== record.id || cmd.version !== record.version ||
      !Number.isSafeInteger(cmd.revision) || cmd.revision < 0 || typeof cmd.reason !== 'string') return false;
  if (cmd.action === 'publish') return cmd.reason === 'verified';
  return ['submit', 'withhold'].includes(cmd.action) && Object.hasOwn(reasons, cmd.reason);
}

export function pageOf(records, filters, page, size = 4) {
  const query = filters.query.trim().toLowerCase();
  const matches = records.filter(r => (!filters.city || r.jurisdiction === filters.city) &&
    (!filters.type || filters.type === r.type) &&
    [r.title, r.authority, r.jurisdiction, ...r.items.map(i => i.title)].join(' ').toLowerCase().includes(query));
  matches.sort((a, b) => (filters.sort === 'city' && a.jurisdiction.localeCompare(b.jurisdiction)) ||
    a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { current, pages, count: matches.length, rows: matches.slice((current - 1) * size, current * size) };
}
