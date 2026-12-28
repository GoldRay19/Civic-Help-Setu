import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';
import { STALE_VERIFICATION_DAYS } from '../../data/migrantWelfarePortabilityData.js';
import { safeOfficialPortalUrl } from '../../services/migrantWelfarePortabilityService.js';
import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { validReview } from '../../services/sourceReviewContract.js';
import { authorities, catalog, decisions } from './catalog.js';

export const areas = [...INDIAN_STATES_AND_UTS].sort();
export const validPair = (from, to) => areas.includes(from) && areas.includes(to) && from !== to;
export const sides = { national: 'Central guidance', origin: 'Leaving', destination: 'Moving to' };
export const types = ['Application', 'Notice', 'Update', 'Referral'];
const label = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 600 && !/[<>]/.test(value);
const code = value => label(value) && /^[a-z][a-z0-9-]{2,63}$/.test(value);

/** @typedef {{version:number, previous:number|null, published:string|null, checked:string,
 * title:string, url:string, status:'access'|'apply'|'confirm'|'update'|'transfer', text:string}} Snapshot
 * @typedef {{id:string, issuer:string, scheme:string, side:'national'|'origin'|'destination',
 * type:string, locality?:string, related?:string, task:string, versions:Snapshot[]}} Rule
 */

/** @param {Rule} row */
export function validRule(row) {
  if (!row || !code(row.id) || !Object.hasOwn(authorities, row.issuer) ||
    !Object.hasOwn(sides, row.side) || !types.includes(row.type) ||
    ![row.scheme, row.task].every(label) || (row.related !== undefined && !code(row.related)) ||
    !Array.isArray(row.versions) || !row.versions.length) return false;
  const [state, , host] = authorities[row.issuer];
  if ((row.side === 'national') !== (state === 'India') || (state !== 'India' && !areas.includes(state)) ||
    (row.locality !== undefined && (state === 'India' || !label(row.locality)))) return false;
  return row.versions.every((v, i) => {
    const previous = row.versions[i - 1];
    if (!v || v.version !== i + 1 || v.previous !== (previous?.version ?? null) ||
      !Object.hasOwn(decisions, v.status) || ![v.title, v.text, v.url].every(label) ||
      !parseDay(v.checked) || v.checked < previous?.checked ||
      (v.published !== null && (!parseDay(v.published) || v.published > v.checked ||
        (previous?.published && v.published < previous.published)))) return false;
    const link = safeOfficialPortalUrl(v.url);
    if (!link) return false;
    const url = new URL(link);
    return url.hostname === host && !url.port && !url.hash && url.pathname !== '/' &&
      [...url.searchParams.keys()].every(key => host === 'www.pib.gov.in' &&
        ['PRID', 'lang', 'reg'].includes(key) && /^\d+$/.test(url.searchParams.get(key)));
  });
}

export function ingest(rows) {
  const unique = new Map();
  const blocked = new Set();
  for (const row of rows) {
    if (!validRule(row) || (unique.has(row.id) && JSON.stringify(unique.get(row.id)) !== JSON.stringify(row))) {
      blocked.add(row?.id);
      continue;
    }
    unique.set(row.id, row);
  }
  const records = [];
  for (const row of unique.values()) {
    const seen = new Set();
    let item = row;
    while (item && !seen.has(item.id) && !blocked.has(item.id)) {
      seen.add(item.id);
      if (!item.related) break;
      item = unique.get(item.related);
    }
    if (!item || item.related || blocked.has(item.id)) {
      blocked.add(row.id);
      continue;
    }
    const [state, authority] = authorities[row.issuer];
    const source = row.versions.at(-1);
    records.push({ ...row, source, state, authority, jurisdiction: row.locality || state, version: source.version });
  }
  return { records, partial: blocked.size > 0 };
}

export const directory = ingest(catalog);

export function forMove(records, from, to) {
  if (!validPair(from, to)) return [];
  return records.filter(r => r.side === 'national' ||
    (r.side === 'origin' && r.state === from) || (r.side === 'destination' && r.state === to));
}

export function evaluate(record, review, today) {
  const valid = validReview(review, record);
  const checked = valid && review.checked || record.source.checked;
  const alerts = [];
  if (!valid) alerts.push('Review unavailable');
  if (!parseDay(today) || checked > today || checked < record.source.checked) alerts.push('Conflicting dates');
  if (Date.parse(today) - Date.parse(checked) > STALE_VERIFICATION_DAYS * 86400000) alerts.push('Stale source');
  if (valid && review.publication === 'withheld') alerts.push('Withheld for review');
  if (valid && review.pending.length) alerts.push(review.pending.includes('conflict') ?
    'Conflicting instructions reported · unverified' : 'Correction requested · unverified');
  return { ...record, checked, alerts, status: alerts.length ? 'confirm' : record.source.status };
}

export const defaults = { query: '', side: '', locality: '', authority: '', type: '', status: '', since: '', sort: 'scheme' };
export function filterRecords(rows, filters) {
  const term = filters.query.trim().toLowerCase();
  return rows.filter(r => ['side', 'locality', 'authority', 'type', 'status'].every(k => !filters[k] || r[k] === filters[k]) &&
    (!filters.since || (parseDay(filters.since) && r.source.published && r.source.published >= filters.since)) &&
    [r.scheme, r.state, r.locality, r.authority, r.source.title, decisions[r.status], r.source.text, r.task]
      .join(' ').toLowerCase().includes(term))
    .sort((a, b) => (filters.sort === 'checked' && b.checked.localeCompare(a.checked)) ||
      a.scheme.localeCompare(b.scheme, 'en') || a.id.localeCompare(b.id));
}

export function citation(r) {
  return [r.source.title, r.authority, r.jurisdiction, 'v' + r.version,
    'Published ' + (r.source.published || 'date unavailable'), 'Last checked ' + r.checked,
    ...r.alerts, r.source.url].join(' · ');
}
