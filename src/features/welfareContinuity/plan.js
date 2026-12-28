import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { citation, forMove, validPair } from './model.js';
import { decisions } from './catalog.js';

export const tasks = {
  address: 'Check where your address needs updating and what proof the office accepts.',
  papers: 'Check the document list with the office. Keep originals and copies private.',
  pending: 'Check pending applications and keep any earlier acknowledgement.',
  route: 'Confirm the current procedure and whether any new application is needed.',
};
export const steps = {
  preparing: ['Confirm the route', ['asked']],
  asked: ['Enquiry made', ['reply', 'followUp']],
  followUp: ['Follow-up made', ['reply', 'followUp']],
  reply: ['Reply received', ['followUp', 'done']],
  done: ['Planning complete', ['asked']],
};
export const next = {
  preparing: 'Check the source, then ask the office about your move.',
  asked: 'Keep the acknowledgement and record a reply or follow-up.',
  followUp: 'Record the next response or another follow-up.',
  reply: 'Review the reply. Follow up on gaps or finish the checklist.',
  done: 'Reopen the enquiry if your circumstances or the source change.',
};
export const newItem = row => ({ id: row.id, version: row.version, checked: [], events: [], reminder: '' });
export const stage = item => item.events.at(-1)?.kind || 'preparing';
export function advance(item, kind, date, today) {
  if (!steps[stage(item)][1].includes(kind) || !parseDay(date) || date > today ||
      date < item.events.at(-1)?.date || item.events.length >= 30 ||
      item.events.some(e => e.date === date && e.kind === kind) ||
      (kind === 'done' && !Object.keys(tasks).every(k => item.checked.includes(k)))) return null;
  return { ...item, events: [...item.events, { kind, date }] };
}

export function printText(from, to, items, records, day) {
  return ['Welfare move plan · ' + day, from + ' → ' + to,
    'Private notes and personal reminders. No government submission or eligibility decision.',
    ...items.flatMap(item => {
      const row = records.find(r => r.id === item.id);
      return ['', row.scheme, decisions[row.status], ...Object.entries(tasks).map(([code, label]) =>
        (item.checked.includes(code) ? '[x] ' : '[ ] ') + label),
      row.alerts.length ? 'Check current guidance with the authority.' : row.task,
      'My history', ...item.events.map(e => e.date + ' · ' + steps[e.kind][0]),
      'My reminder · ' + (item.reminder || 'None'), next[stage(item)], citation(row)];
    })].join('\n');
}

export function pack(from, to, items, records) {
  return JSON.stringify({ schema: 1, from, to, items: items.map(item => ({
    ...item, reference: citation(records.find(r => r.id === item.id)),
  })) }, null, 2);
}

const exact = (obj, keys) => obj && typeof obj === 'object' && Object.keys(obj).sort().join() === keys;
function invalid() { throw Error('Invalid private plan'); }

// Replay the allowed transitions. Never trust file-supplied guidance or URLs.
export async function restore(file, records, today) {
  if (file?.type !== 'application/json' || !/\.json$/i.test(file.name) || file.size < 1 || file.size > 65536) invalid();
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength !== file.size) invalid();
  const obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (!exact(obj, 'from,items,schema,to') || obj.schema !== 1 || !validPair(obj.from, obj.to) ||
    !Array.isArray(obj.items) || !obj.items.length) invalid();
  const rows = forMove(records, obj.from, obj.to);
  const seen = new Set();
  const items = obj.items.map(source => {
    if (!exact(source, 'checked,events,id,reference,reminder,version') || seen.has(source.id) ||
        typeof source.reference !== 'string' || source.reference.length > 2048 ||
        !Array.isArray(source.checked) || !source.checked.every(k => typeof k === 'string' && Object.hasOwn(tasks, k)) ||
        source.checked.length !== new Set(source.checked).size || !Array.isArray(source.events) ||
        (source.reminder !== '' && !parseDay(source.reminder))) invalid();
    const row = rows.find(r => r.id === source.id);
    if (!row || row.version !== source.version) throw Error('Outdated rule');
    seen.add(source.id);
    // A previously closed enquiry may have reopened before the user revised the checklist.
    let item = { ...newItem(row), checked: Object.keys(tasks), reminder: source.reminder };
    for (const event of source.events) {
      if (!exact(event, 'date,kind')) invalid();
      item = advance(item, event.kind, event.date, today);
      if (!item) invalid();
    }
    if (stage(item) === 'done' && source.checked.length !== Object.keys(tasks).length) invalid();
    return { ...item, checked: source.checked };
  });
  return { from: obj.from, to: obj.to, items };
}
