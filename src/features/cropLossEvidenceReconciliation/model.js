import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';
import { istDay, parseDay } from '../../services/issue2356ScholarshipAlertService.js';

export const routes = ['insurance', 'relief'];
export const evidence = [
  ['enrolment', 'Insurance enrolment or relief application record', 'Check the applicable route; enrolment is not proof of a payable claim.'],
  ['notice', 'Loss notification or acknowledgement', 'Keep the date and acknowledgement privately, if available.'],
  ['assessment', 'Field assessment or inspection record', 'Request the assessment or its reference from the responsible office.'],
  ['crop', 'Crop and affected-area evidence', 'Keep supporting records privately. Do not enter precise coordinates.'],
  ['response', 'Written response or settlement statement', 'Compare the stated basis with the assessment and ask about differences.'],
  ['photos', 'Redacted supporting photographs (optional)', 'Keep originals privately. Avoid faces and location metadata.'],
];
export const evidenceStates = ['unknown', 'available', 'missing', 'different'];
export const comparisonFields = [
  ['crop', 'Crop or variety', 'Check the crop description in both records.'],
  ['area', 'Affected area', 'Check units and the area stated in each record.'],
  ['date', 'Loss date or period', 'Check whether the same event and period are described.'],
  ['cause', 'Recorded cause', 'Ask for clarification if descriptions differ. Do not infer a cause.'],
];
export const comparisonStates = ['unknown', 'consistent', 'different'];
export const events = ['notification', 'acknowledgement', 'assessment', 'response', 'follow-up'];
export const eventLabels = {
  notification: 'Loss notification', acknowledgement: 'Acknowledgement',
  assessment: 'Assessment received', response: 'Response received', 'follow-up': 'Follow-up or review request',
};
export const blankDraft = () => ({
  version: 1, state: '', district: '', municipality: '', route: '', checks: {}, events: {}, history: [], comparisons: {}, step: 0,
});
const districtName = value => typeof value === 'string' && /^[\p{L}][\p{L} .'-]{0,59}$/u.test(value);
const keysOnly = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).every(key => keys.includes(key));
const dayOrNull = value => value === null || !!parseDay(value);
const authorities = {
  'Ministry of Agriculture and Farmers Welfare': { state: 'India', hosts: ['www.pmfby.gov.in'] },
  'Maharashtra Revenue and Forest Department': { state: 'Maharashtra', hosts: ['rnr.maharashtra.gov.in'] },
};
export function validRecord(r) {
  try {
    const url = new URL(r.source.url);
    const authority = Object.hasOwn(authorities, r.authority) && authorities[r.authority];
    return /^[a-z][a-z0-9-]{0,79}$/.test(r.id) && Number.isSafeInteger(r.version) && r.version > 0 &&
      r.previousVersion === (r.version === 1 ? null : r.version - 1) &&
      !!authority && authority.state === r.state && authority.hosts.includes(url.hostname) && url.protocol === 'https:' &&
      !url.port && !url.username && !url.password && !url.search && !url.hash &&
      [r.title, r.authority, r.source.title, r.note].every(v => typeof v === 'string' &&
        v.trim().length > 0 && v.length <= 300 && !/[<>]/.test(v)) &&
      (r.state === 'India' || INDIAN_STATES_AND_UTS.includes(r.state)) &&
      (r.district === null || (r.state !== 'India' && districtName(r.district))) &&
      (r.municipality === null || (r.district && districtName(r.municipality))) &&
      r.jurisdiction === [r.state, r.district, r.municipality].filter(Boolean).join(' / ') &&
      routes.includes(r.route) && ['guidance', 'channel'].includes(r.kind) &&
      ['active', 'superseded', 'withdrawn', 'conflicting', 'incomplete'].includes(r.status) &&
      [r.effective, r.expires, r.source.published].every(dayOrNull) &&
      !!parseDay(r.source.checked) &&
      (!r.source.published || r.source.published <= r.source.checked) &&
      (!r.effective || !r.expires || r.effective <= r.expires);
  } catch { return false; }
}
export function validCatalogHistory(catalog) {
  if (!Array.isArray(catalog?.records) || !Array.isArray(catalog.archive)) return false;
  const all = [...catalog.archive, ...catalog.records];
  if (!all.every(validRecord) || new Set(all.map(r => r.id + ':' + r.version)).size !== all.length ||
      new Set(catalog.records.map(r => r.id)).size !== catalog.records.length) return false;
  return catalog.records.every(current => {
    const versions = all.filter(r => r.id === current.id).sort((a, b) => a.version - b.version);
    return versions.length === current.version && versions.at(-1) === current &&
      versions.every((r, i) => r.version === i + 1 && r.jurisdiction === current.jurisdiction &&
        r.route === current.route && r.authority === current.authority &&
        (!i || r.source.checked >= versions[i - 1].source.checked));
  }) && catalog.archive.every(r => catalog.records.some(current => current.id === r.id));
}
export function sourceState(r, review, today = istDay(new Date())) {
  if (!validRecord(r) || !parseDay(today)) return 'Incomplete';
  if (r.status !== 'active') return r.status;
  if (review?.publication === 'withheld') return 'Withheld for review';
  if (review?.pending?.includes('conflict')) return 'Reported conflict';
  if (review?.pending?.length) return 'Correction pending';
  const checked = review?.checked || r.source.checked;
  if (!parseDay(checked) || checked < r.source.checked || checked > today) return 'Conflicting dates';
  if (r.effective && r.effective > today) return 'Not effective yet';
  if (r.expires && r.expires < today) return 'Expired';
  return Date.parse(today) - Date.parse(checked) > 90 * 86400000 ? 'Stale' : 'Reference checked';
}
export function usableRecords(records) {
  if (!Array.isArray(records)) return [];
  const counts = new Map();
  for (const r of records) counts.set(r?.id, (counts.get(r?.id) || 0) + 1);
  return records.filter(r => validRecord(r) && counts.get(r.id) === 1);
}
export function searchRecords(records, filters = {}, page = 1, size = 5) {
  const query = String(filters.query || '').trim().toLowerCase();
  const matchesPlace = (actual, selected) => !actual || !selected || actual.toLowerCase() === selected.trim().toLowerCase();
  const rows = usableRecords(records).filter(r =>
    (!filters.state || r.state === 'India' || r.state === filters.state) &&
    matchesPlace(r.district, filters.district) && matchesPlace(r.municipality, filters.municipality) &&
    (!filters.route || r.route === filters.route) &&
    (!filters.kind || r.kind === filters.kind) &&
    [r.title, r.authority, r.jurisdiction, r.route, r.kind].join(' ').toLowerCase().includes(query));
  rows.sort((a, b) => (filters.sort === 'authority' ? a.authority.localeCompare(b.authority) : 0) ||
    a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  size = Number.isSafeInteger(size) && size > 0 ? size : 5;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(pages, Math.max(1, Number.isSafeInteger(page) ? page : 1));
  return { rows: rows.slice((current - 1) * size, current * size), count: rows.length, pages, current };
}
export function validateDraft(d, today = istDay(new Date())) {
  if (!keysOnly(d, ['version', 'state', 'district', 'municipality', 'route', 'checks', 'events', 'history', 'comparisons', 'step']) ||
      d.version !== 1 || !Number.isInteger(d.step) || d.step < 0 || d.step > 3 ||
      (d.state !== '' && !INDIAN_STATES_AND_UTS.includes(d.state)) ||
      (d.district !== '' && (!d.state || !districtName(d.district))) ||
      (d.municipality !== '' && (!d.district || !districtName(d.municipality))) ||
      (d.route !== '' && !routes.includes(d.route)) ||
      !keysOnly(d.comparisons, comparisonFields.map(f => f[0])) ||
      !Object.values(d.comparisons).every(v => comparisonStates.includes(v)) ||
      !keysOnly(d.checks, evidence.map(e => e[0])) ||
      !Object.values(d.checks).every(v => evidenceStates.includes(v)) ||
      !keysOnly(d.events, events) ||
      !Object.values(d.events).every(v => !!parseDay(v) && v <= today) ||
      !Array.isArray(d.history) || d.history.length > 100 ||
      !d.history.every(h => keysOnly(h, ['key', 'date', 'at']) && events.includes(h.key) &&
        (h.date === null || (!!parseDay(h.date) && h.date <= today)) &&
        typeof h.at === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(h.at) &&
        Number.isFinite(Date.parse(h.at)) && new Date(h.at).toISOString() === h.at)) return false;
  const dates = events.filter(k => d.events[k]).map(k => d.events[k]);
  const replay = {};
  for (const h of d.history) {
    if (h.date) replay[h.key] = h.date; else delete replay[h.key];
  }
  return events.every(k => replay[k] === d.events[k]) &&
    dates.every((date, i) => !i || date >= dates[i - 1]);
}
// Preserve corrections to user-entered dates without treating them as official events.
export function recordEvent(draft, key, date, now = new Date()) {
  if (!events.includes(key) || draft.history.length >= 100 ||
      (date && (!parseDay(date) || date > istDay(now)))) return null;
  if ((draft.events[key] || '') === (date || '')) return draft;
  const next = { ...draft.events };
  if (date) next[key] = date; else delete next[key];
  return { ...draft, events: next, history: [...draft.history, { key, date: date || null, at: now.toISOString() }] };
}
export function canAdvance(d, today) {
  return validateDraft(d, today) && (d.step !== 0 || (!!d.state && routes.includes(d.route)));
}
export function followUpPrompts(d) {
  const differences = comparisonFields.filter(([key]) => d.comparisons[key] === 'different')
    .map(([, label]) => 'Ask the responsible office to clarify ' + label.toLowerCase() + '.');
  const gaps = evidence.filter(([key]) => d.checks[key] === 'missing')
    .map(([, label]) => 'Check whether you can obtain: ' + label + '.');
  return [...differences, ...gaps, 'Confirm the applicable route and current requirements with the responsible authority.'];
}
export function draftSummary(d, records, reviews = {}) {
  if (!validateDraft(d) || !d.state || !routes.includes(d.route)) return '';
  const lines = [
    'Crop-loss evidence preparation · private user summary',
    'State: ' + d.state, 'District: ' + (d.district || 'Not entered'),
    'Municipality: ' + (d.municipality || 'Not entered'), 'Route: ' + d.route,
    'Assessment comparison (user observations):',
    ...comparisonFields.map(([key, label]) => label + ' — ' + (d.comparisons[key] || 'unknown')),
    'Evidence checklist (user-entered):',
    ...evidence.map(([key, label]) => label + ' — ' + (d.checks[key] || 'unknown')),
    'Recorded events (user-entered):',
    ...events.filter(key => d.events[key]).map(key => eventLabels[key] + ': ' + d.events[key]),
    'Local edit history (user-entered):',
    ...d.history.map(h => h.at + ' · ' + eventLabels[h.key] + ': ' + (h.date || 'Removed')),
    'Suggested questions and next steps:', ...followUpPrompts(d).map(s => '- ' + s),
    'Sources to check with the responsible authority:',
    ...searchRecords(records, { state: d.state, district: d.district, municipality: d.municipality, route: d.route }, 1,
      Math.max(1, records.length)).rows.filter(r => reviews[r.id]?.publication !== 'withheld')
      .map(r => r.source.title + ' | ' + r.source.url + ' | ' + r.authority + ' | ' + r.jurisdiction +
        ' | version ' + r.version + ' | published ' + (r.source.published || 'unavailable') +
        ' | effective ' + (r.effective || 'unavailable') + ' | checked ' + (reviews[r.id]?.checked || r.source.checked) +
        ' | ' + sourceState(r, reviews[r.id])),
    'This is not an official assessment, filing, or decision. Confirm current local rules directly.',
  ];
  return lines.join('\n');
}
