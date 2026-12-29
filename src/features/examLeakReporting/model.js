import { isValidIsoDate } from '../stateExamSupportGuide/schema.js';

export const VERSION = 1;
export const BODIES = { nta: 'National Testing Agency', cbse: 'CBSE', state: 'State examination board or commission', other: 'Other / unknown authority' };
export const STATES = {
  national: 'Central / national examination', up: 'Uttar Pradesh',
  ...Object.fromEntries(['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
    'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa',
    'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala',
    'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
    'Tripura', 'Uttarakhand', 'West Bengal'].map(s => [s.toLowerCase().replaceAll(' ', '-'), s])),
  other: 'Other state or territory', unknown: 'Jurisdiction unknown',
};
export const OBSERVATIONS = { message: 'Unsolicited message', publicPost: 'Public post', verbal: 'Verbal information', other: 'Other / uncertain' };
export const CHECKS = {
  stop: 'Stop viewing and do not forward or request the material.',
  context: 'Record the time and broad channel without copying questions or identifying people.',
  preserve: 'Keep an existing original message unchanged if safe and lawful. Ask the authority how to preserve it.',
  route: 'Check the examination authority and its published reporting instructions.',
  report: 'Report the concern privately through the appropriate official channel.',
  receipt: 'Keep a redacted acknowledgement and record any follow-up.'
};
export const REASONS = { stale: 'Source appears outdated', unavailable: 'Source unavailable', conflict: 'Sources conflict', correction: 'Other source correction' };
export const SOURCES = [
  { id: 'central-act-2024', version: 1, schemaVersion: 1, title: 'Public Examinations (Prevention of Unfair Means) Act, 2024',
    authority: 'Parliament of India / India Code', scope: 'national', body: 'all', kind: 'legal',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/20100/1/a2024-01.pdf',
    publishedOn: '2024-02-12', dateKind: 'enactment', verifiedOn: '2026-08-09', refreshDays: 180, status: 'reference' },
  { id: 'up-act-2024', version: 1, schemaVersion: 1, title: 'Uttar Pradesh Public Examination (Prevention of Unfair Means) Act, 2024',
    authority: 'Government of Uttar Pradesh / India Code', scope: 'up', body: 'state', kind: 'legal',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/21000/1/8of2024_english.pdf',
    publishedOn: '2024-08-06', dateKind: 'gazette', verifiedOn: '2026-08-09', refreshDays: 180, status: 'reference' },
  { id: 'cbse-regional-directory', version: 1, schemaVersion: 1, title: 'CBSE regional offices directory',
    authority: 'Central Board of Secondary Education', scope: 'national', body: 'cbse', kind: 'directory',
    url: 'https://www.cbse.gov.in/cbsenew/RO.html', publishedOn: '', dateKind: 'unknown',
    verifiedOn: '2026-08-09', refreshDays: 30, status: 'undated' },
  { id: 'cybercrime-faq', version: 1, schemaVersion: 1, title: 'National Cyber Crime Reporting Portal FAQ',
    authority: 'Ministry of Home Affairs', scope: 'national', body: 'all', kind: 'directory',
    url: 'https://cybercrime.gov.in/Webform/FAQ.aspx', publishedOn: '', dateKind: 'unknown',
    verifiedOn: '2026-08-09', refreshDays: 30, status: 'undated' },
];
export function isoToday(now = Date.now()) { return new Date(now).toISOString().slice(0, 10); }
export function officialUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const u = new URL(value), h = u.hostname.toLowerCase();
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.search
      && (h.endsWith('.gov.in') || h.endsWith('.nic.in') || h === 'www.nta.ac.in' || h === 'nta.ac.in');
  } catch { return false; }
}
export function sourceState(s, date = isoToday()) {
  if (!s || !s.url) return 'missing';
  if (['conflicting', 'unavailable', 'retired'].includes(s.status)) return s.status;
  if (!isValidIsoDate(s.verifiedOn) || s.verifiedOn > date) return 'unverified';
  const age = (Date.parse(date) - Date.parse(s.verifiedOn)) / 86400000;
  if (!Number.isFinite(age) || !Number.isInteger(s.refreshDays) || age > s.refreshDays) return 'stale';
  if (!isValidIsoDate(s.publishedOn)) return 'undated';
  return s.status === 'reference' ? 'reference' : 'unverified';
}
export function validateSource(s, date = isoToday()) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return ['Source required.'];
  const errors = [];
  if (!/^[a-z0-9][a-z0-9-]{2,79}$/.test(s.id || '') || s.schemaVersion !== 1 || !Number.isInteger(s.version) || s.version < 1) errors.push('Invalid ID or version.');
  if (['title', 'authority'].some(k => !safeText(s[k]) || !s[k].trim() || s[k].length > 160)) errors.push('Invalid source title or authority.');
  if (!officialUrl(s.url)) errors.push('Use an official HTTPS URL without query parameters.');
  if (!Object.hasOwn(STATES, s.scope) || s.scope === 'unknown' || !(s.body === 'all' || Object.hasOwn(BODIES, s.body))) errors.push('Invalid jurisdiction or authority reference.');
  if (!['legal', 'directory', 'guidance'].includes(s.kind) || !['reference', 'undated', 'conflicting', 'unavailable', 'retired', 'unverified'].includes(s.status)) errors.push('Invalid source type or status.');
  if (!isValidIsoDate(s.verifiedOn) || s.verifiedOn > date || (s.publishedOn && (!isValidIsoDate(s.publishedOn) || s.publishedOn > s.verifiedOn))) errors.push('Invalid provenance dates.');
  if (typeof s.publishedOn !== 'string') errors.push('Publication date must be a date or an empty string.');
  if (!['enactment', 'gazette', 'publication', 'unknown'].includes(s.dateKind) || (!s.publishedOn && s.dateKind !== 'unknown')) errors.push('Invalid date type.');
  if (s.status === 'reference' && (!s.publishedOn || s.dateKind === 'unknown')) errors.push('Reference requires a dated source.');
  if (!Number.isInteger(s.refreshDays) || s.refreshDays < 1 || s.refreshDays > 365) errors.push('Invalid refresh interval.');
  return errors;
}
export function searchSources(sources, filters = {}, date = isoToday()) {
  const { query = '', scope = '', body = '', kind = '', state = '' } = filters;
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return sources.filter(s => (!scope || s.scope === scope) && (!body || s.body === 'all' || s.body === body)
    && (!kind || s.kind === kind) && (!state || sourceState(s, date) === state)
    && words.every(w => [s.title, s.authority, s.scope, s.kind].join(' ').toLowerCase().includes(w)))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}
export function routeFor(body, scope, sources = []) {
  if (!Object.hasOwn(BODIES, body) || !Object.hasOwn(STATES, scope)) return null;
  if ((['nta', 'cbse'].includes(body) && scope !== 'national') || (body === 'state' && scope === 'national')) return { uncertain: true, office: 'Confirm the examination authority and jurisdiction', links: [] };
  const local = sources.filter(s => s.kind === 'directory' && s.scope === scope && s.body === body && s.status !== 'retired');
  if (local.length > 1 || local.some(s => s.status === 'conflicting')) return {
    uncertain: true, office: 'Conflicting directory references. Confirm with the examination authority', links: [],
  };
  if (local.length === 1 && sourceState(local[0]) === 'reference') return {
    office: local[0].authority + ' published directory', links: [local[0].url], uncertain: true,
  };
  if (body === 'nta') return { office: 'NTA examination-specific notice or contact channel', links: ['https://www.nta.ac.in/'], uncertain: true };
  if (body === 'cbse') return { office: 'CBSE regional office listed for the school or examination', links: ['https://www.cbse.gov.in/cbsenew/RO.html'] };
  return { office: 'The examination board or commission named in the official notice', links: [], uncertain: true };
}
export function emptyDraft() {
  return { schemaVersion: 1, body: 'other', scope: 'unknown', observation: 'other', observedOn: '', checked: [], summary: '' };
}
export function safeText(value) {
  return typeof value === 'string' && value.length <= 4000
    && !/@|https?:|\b\d{6,}\b|\b(?:password|otp|aadhaar|passport|roll\s*(?:no|number)|answer\s*key|question\s*\d+)\b/i.test(value);
}
export function validateDraft(d, date = isoToday()) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return ['Invalid draft.'];
  const errors = [];
  if (d.schemaVersion !== 1 || !Object.hasOwn(BODIES, d.body) || !Object.hasOwn(STATES, d.scope) || !Object.hasOwn(OBSERVATIONS, d.observation)) errors.push('Invalid selection.');
  if (typeof d.observedOn !== 'string') errors.push('Invalid observation date.');
  if (d.observedOn && (!isValidIsoDate(d.observedOn) || d.observedOn > date)) errors.push('Enter a valid past observation date.');
  if (!Array.isArray(d.checked) || d.checked.length > Object.keys(CHECKS).length || new Set(d.checked).size !== d.checked.length || d.checked.some(k => !Object.hasOwn(CHECKS, k))) errors.push('Invalid checklist.');
  if (!safeText(d.summary)) errors.push('Remove links, identifiers and examination content from the summary.');
  return errors;
}
export function cleanDraft(d) {
  return { schemaVersion: 1, body: d.body, scope: d.scope, observation: d.observation, observedOn: d.observedOn || '', checked: [...d.checked], summary: d.summary };
}
export function makeSummary(d, date = isoToday(), sources = []) {
  const route = routeFor(d.body, d.scope, sources);
  return ['Private preparation summary · ' + date, 'Unverified observation: ' + OBSERVATIONS[d.observation],
    'Observed on: ' + (d.observedOn || 'Unknown'), 'Authority: ' + BODIES[d.body], 'Jurisdiction: ' + STATES[d.scope],
    'Suggested channel: ' + route.office, 'No report has been submitted.',
    'Checklist:', ...Object.entries(CHECKS).map(([id, label]) => (d.checked.includes(id) ? '[x] ' : '[ ] ') + label),
    'General guidance only. Do not include alleged paper contents or personal details.'].join('\n');
}
export function citationText(sources, date = isoToday()) {
  return ['Official reference links · ' + date, ...sources.map(s => s.title + ' · ' + s.authority + ' · ' + STATES[s.scope]
    + ' · ' + (s.publishedOn || 'Publication date unavailable') + ' · checked ' + s.verifiedOn
    + ' · ' + sourceState(s, date) + '\n' + s.url)].join('\n');
}
