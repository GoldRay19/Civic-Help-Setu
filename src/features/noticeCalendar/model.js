import { safeHttpUrl } from '../../utils/safeContent';
import { parseAsOfTimestamp } from '../../services/publicNoticeArchiveService';

const authorities = new Map([
  ['nmpa', {
    issuer: 'New Mangalore Port Authority · Mechanical Engineering Department',
    jurisdiction: 'Agency · New Mangalore Port, Karnataka', host: 'newmangaloreport.gov.in',
    rule: null,
  }],
  ['jssh', {
    issuer: 'Janakpuri Super Speciality Hospital', jurisdiction: 'Institution · NCT of Delhi',
    host: 'health.delhi.gov.in', rule: 'hospital-receipt', reference: 'F.1(1401)/JSSH/Estt./Regular SR/2026/9733',
    explanation: 'Clause 9 moves application receipt to the next working day if the last receipt date is declared a holiday. It does not set a new interview date.',
  }],
  ['ayush', {
    issuer: 'Ministry of Ayush', jurisdiction: 'Central Government · Delhi holiday calendar',
    host: 'ayush.gov.in', rule: 'central-delhi', reference: 'Y-18011/5/2025-EP-III',
    explanation: 'Paragraph 2 allows 30 days from the Employment News advertisement. If day 30 is a Central Government holiday in Delhi, receipt moves to the next working day.',
  }],
]);
const text = v => typeof v === 'string' && !!v.trim();
function day(v) {
  return text(v) && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(parseAsOfTimestamp(v)) &&
    new Date(parseAsOfTimestamp(v)).toISOString().slice(0, 10) === v;
}
const dateTime = v => text(v) && day(v.slice(0, 10)) && /^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d$/.test(v);

export function buildCalendar(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid calendar');
  const ids = new Set();
  const urls = new Set();
  return rows.map(row => {
    const authority = authorities.get(row.scope);
    if (!authority || (authority.rule && authority.reference !== row.reference) || !text(row.reference) || !text(row.title) ||
        !Array.isArray(row.versions) || !row.versions.length) throw Error('Invalid notice');
    const id = row.scope + '/' + row.reference.trim().toUpperCase();
    if (ids.has(id)) throw Error('Duplicate notice');
    ids.add(id);
    const versions = [];
    for (const v of row.versions) {
      const url = new URL(safeHttpUrl(v.url));
      const key = url.origin + decodeURIComponent(url.pathname);
      if (urls.has(key) || v.version !== versions.length + 1) throw Error('Duplicate source or missing version');
      urls.add(key);
      const date = v.issued ?? v.effective;
      if (url.protocol !== 'https:' || url.host !== authority.host || url.username || url.password ||
          url.search || !url.pathname.endsWith('.pdf') || v.rule !== authority.rule ||
          ![v.source, v.note].every(text) || !day(date) ||
          !Number.isFinite(Date.parse(v.checked)) || new Date(v.checked).toISOString().replace('.000Z', 'Z') !== v.checked ||
          Date.parse(v.checked) > now || date > v.checked.slice(0, 10) ||
          !['verified', 'unverified', 'superseded', 'unavailable', 'incomplete', 'conflicting'].includes(v.status) ||
          [v.deadline, v.previous, v.opening].some(d => d != null && !dateTime(d)))
        throw Error('Invalid source or jurisdiction');
      const prior = versions.at(-1);
      const flags = new Set();
      if (v.status !== 'verified') flags.add(v.status);
      if (!v.deadline || !v.issued || (prior && !v.previous)) flags.add('incomplete');
      if (now - Date.parse(v.checked) >= 90 * 86400000) flags.add('stale');
      if ((prior && (prior.date > date || (v.previous && prior.deadline && prior.deadline !== v.previous))) ||
          (v.opening && v.deadline && v.opening < v.deadline) || (v.deadline && v.deadline.slice(0, 10) < date)) {
        flags.add('conflicting');
        if (prior) prior.flags.add('conflicting');
      } else if (prior && v.status === 'verified' && v.previous && v.deadline && prior.deadline === v.previous) {
        prior.flags.add('superseded');
      }
      let change = 'Published terms';
      if (v.previous && v.deadline) {
        if (v.previous === v.deadline) change = 'Unchanged deadline';
        else change = v.previous < v.deadline ? 'Extension' : 'Earlier deadline';
      }
      versions.push({ ...v, date, flags, change });
    }
    const last = versions.at(-1);
    const review = [...last.flags].some(flag => flag !== 'incomplete') || (versions.length > 1 && !last.previous);
    return { ...authority, id, title: row.title, reference: row.reference, versions,
      deadline: review ? null : last.deadline, review: review || last.flags.has('incomplete') };
  }).sort((a, b) => (a.deadline || 'z').localeCompare(b.deadline || 'z') || a.id.localeCompare(b.id));
}

export const tasks = [
  'Match the issuing office, notice number and event.',
  'Compare the original date with each amendment and check the applicable holiday clause.',
  'Keep a dated copy of any later holiday or closure order.',
  'Record the office response privately if clarification is needed.',
];

export function readDraft(raw) {
  const draft = JSON.parse(raw);
  if (!Array.isArray(draft) || draft.length !== tasks.length || draft.some(v => typeof v !== 'boolean'))
    throw Error('Invalid checklist');
  return draft;
}
