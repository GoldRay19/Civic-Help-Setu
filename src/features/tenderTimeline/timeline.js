import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { STALE_THRESHOLD_DAYS } from '../tenderClarificationHistory/catalog.js';
import { agencies } from './records.js';

export const kinds = {
  notice: 'Original notice', extension: 'Deadline extension • corrigendum',
  amendment: 'Amendment', corrigendum: 'Corrigendum', award: 'Award notice',
  cancellation: 'Cancellation', referral: 'Referral', update: 'Follow-up',
};
export const labels = {
  closing: 'Submission deadline', opening: 'Scheduled opening', document: 'Document',
  reason: 'Reason', scope: 'Scope', venue: 'Venue',
};
export const methodology = [
  'This is a selected historical index. Verify later notices by tender reference at the issuing authority.',
  'Order uses publication time where available, otherwise the issue date, then index version. Times are as printed, with no inferred time zone.',
  'Only explicit predecessor links are compared. Missing fields stay unknown. Index versions are local labels.',
  'A contact blackout appears only for a cited clause. A schedule cannot prove an actual opening, award or current restriction.',
  'Missing documents do not imply wrongdoing. Review source checks after ' + STALE_THRESHOLD_DAYS + ' days.',
];
const code = value => typeof value === 'string' && /^[a-z][a-z0-9-]{1,63}$/.test(value);
const text = value => typeof value === 'string' && value.trim() && value.length <= 400;
const stamp = value => text(value) && parseDay(value.slice(0, 10)) &&
  (value.length === 10 || /^.{10} ([01]\d|2[0-3]):[0-5]\d$/.test(value));
const when = event => event.published || event.issued;
const terminal = type => ['award', 'cancellation'].includes(type);

function validEvent(event, agency) {
  if (!code(event?.id) || !text(event.title) || !text(event.type) || !Object.hasOwn(kinds, event.type) ||
      !Number.isSafeInteger(event.version) || event.version < 1 ||
      !stamp(when(event)) || !parseDay(event.checked) || typeof event.attachment !== 'boolean' ||
      (event.issued != null && !parseDay(event.issued)) || (event.parent && event.related) ||
      [event.parent, event.related].some(link => link != null && !code(link)) ||
      !event.fields || !Object.keys(event.fields).length) return false;
  if (event.blackout && !['from', 'until', 'scope', 'clause', 'caveat'].every(k => text(event.blackout[k]))) return false;
  if (!Object.entries(event.fields).every(([key, value]) => Object.hasOwn(labels, key) &&
      (['opening', 'closing'].includes(key) ? stamp(value) : text(value)))) return false;
  try {
    const url = new URL(event.url);
    return url.protocol === 'https:' && agency.hosts.includes(url.hostname) && !url.port &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

export function buildTimeline(record, today) {
  if (!code(record?.id) || !text(record.reference) || !text(record.title) ||
      !Object.hasOwn(agencies, record.agency) || !Array.isArray(record.events) || !parseDay(today)) {
    throw new Error('Invalid tender or jurisdiction');
  }
  const office = agencies[record.agency];
  const indexed = new Map();
  const warnings = new Set();
  for (const event of record.events) {
    if (!validEvent(event, office)) {
      warnings.add('Invalid or unsourced entry withheld.');
      continue;
    }
    const prior = indexed.get(event.id);
    if (prior) {
      if (JSON.stringify(prior) !== JSON.stringify(event)) warnings.add('Conflicting copies of one notice.');
      else warnings.add('Duplicate notice collapsed.');
      continue;
    }
    indexed.set(event.id, event);
  }
  const events = [...indexed.values()].sort((a, b) =>
    when(a).localeCompare(when(b)) || a.version - b.version || a.id.localeCompare(b.id));
  const seen = new Map();
  let outcome = '';
  const rows = events.map((event, i) => {
    const flags = [];
    const date = when(event).slice(0, 10);
    const { closing, opening } = event.fields;
    if (date > event.checked || event.checked > today || (closing && opening && opening < closing) ||
        (closing && (closing.slice(0, 10) < date || (closing.length === 16 && closing < when(event))))) {
      flags.push('Inconsistent dates');
    }
    if (i && events[i - 1].version >= event.version) flags.push('Version order conflict');
    if (Date.parse(today) - Date.parse(event.checked) >= STALE_THRESHOLD_DAYS * 86400000) flags.push('Stale source');
    if (!event.attachment) flags.push('Attachment unavailable in this index');
    const linked = seen.get(event.parent || event.related);
    if ((event.parent || event.related || event.type === 'extension') && !linked) flags.push('Missing or later predecessor');
    const changes = [];
    if (linked && event.parent) {
      if (linked.revisedBy) warnings.add('Conflicting revisions of the same notice.');
      linked.revisedBy = event.version;
      for (const [key, after] of Object.entries(event.fields)) {
        const before = linked.fields[key];
        if (before && before !== after) changes.push({ key, before, after });
      }
      if (event.type === 'extension' && (!closing || !linked.fields.closing || closing <= linked.fields.closing)) {
        flags.push('Extension conflicts with earlier schedule');
      }
    }
    if (outcome && !['update', 'referral'].includes(event.type)) flags.push('Conflicting activity after outcome');
    if (terminal(event.type)) outcome = event.type;
    if (flags.some(f => /conflict|inconsistent|predecessor/i.test(f))) warnings.add('Conflicting records. Confirm with the authority.');
    const row = { ...event, date, flags, changes, linked: linked?.id };
    seen.set(event.id, row);
    return row;
  });
  if (!rows.some(r => r.type === 'notice')) warnings.add('Original notice unavailable.');
  if (!outcome) warnings.add('Award or cancellation unavailable.');
  const conflict = [...warnings].some(w => w.startsWith('Conflict'));
  const status = conflict ? 'Needs review' : outcome ? kinds[outcome] : 'Outcome unknown';
  return { ...record, events: rows, office, status, warnings: [...warnings], latest: rows.at(-1)?.date || '' };
}

export const emptyFilters = { query: '', agency: '', area: '', locality: '', type: '', status: '', from: '', until: '', sort: 'recent' };

export function search(records, filters) {
  const f = filters;
  const terms = f.query.trim().toLowerCase().split(/\s+/);
  return records.flatMap(record => {
    const { area, locality, name } = record.office;
    if ((f.agency && f.agency !== record.agency) || (f.area && f.area !== area) ||
        (f.locality && f.locality !== locality) || (f.status && f.status !== record.status)) return [];
    const hits = record.events.filter(e => {
      if ((f.type && e.type !== f.type) || (f.from && e.date < f.from) || (f.until && e.date > f.until)) return false;
      const words = [name, locality, area, record.title, record.reference, e.title, kinds[e.type],
        ...Object.values(e.fields), e.blackout && 'blackout contact restriction', e.type === 'extension' && 'extra time extended',
        e.type === 'notice' && 'nit invitation', e.type === 'corrigendum' && 'correction'].join(' ').toLowerCase();
      return terms.every(term => words.includes(term));
    });
    return hits.length ? [{ ...record, hits: hits.map(e => e.id) }] : [];
  }).sort((a, b) => (f.sort === 'title' ? a.title.localeCompare(b.title) :
    f.sort === 'oldest' ? a.latest.localeCompare(b.latest) : b.latest.localeCompare(a.latest)) || a.id.localeCompare(b.id));
}

export function exportReport(record, day) {
  return [
    'Public tender timeline • ' + day, record.reference, record.title,
    record.office.name, record.office.area, record.office.locality, record.office.directory,
    'Index status • ' + record.status, ...record.warnings,
    ...record.events.flatMap(e => [
      '', e.id + ' • v' + e.version + ' • ' + kinds[e.type] + ' • ' + e.title,
      e.published ? 'Published ' + e.published : 'Issued ' + e.issued + ' • publication time unavailable',
      e.url + ' • checked ' + e.checked, ...e.flags,
      e.revisedBy && 'Earlier version • revised by v' + e.revisedBy,
      e.linked && (e.parent ? 'Revises ' : 'Related to ') + e.linked,
      ...Object.entries(e.fields).map(([key, value]) => labels[key] + ' • ' + value),
      ...e.changes.map(c => labels[c.key] + ' changed from ' + c.before + ' to ' + c.after),
      e.blackout && 'Blackout • ' + [e.blackout.clause, e.blackout.from, e.blackout.until, e.blackout.scope, e.blackout.caveat].join(' • '),
    ]),
    '', 'Methodology', ...methodology, 'Private reminders, check marks and unverified reports excluded.',
  ].filter(Boolean).join('\n');
}
