import { isAuditDateStale } from '../../services/accessibilityPlannerService';
import { safeHttpUrl } from '../../utils/safeContent';

const offices = new Map([
  ['vadodara-court', { scope: 'vadodara', authority: 'District Court Vadodara', jurisdiction: 'District · Vadodara, Gujarat', host: 'vadodara.dcourts.gov.in' }],
  ['ask-akshardham', { scope: 'uidai', authority: 'Unique Identification Authority of India (UIDAI)', jurisdiction: 'National agency · Delhi location', host: 'uidai.gov.in' }],
]);

export const stages = [
  ['entrance', 'Entrance', 'Which public entrance has a step-free route today?'],
  ['assistance', 'Assistance', 'Where can I request help on arrival?'],
  ['lift', 'Lift and floor access', 'Is the lift working, or can staff arrange ground-floor service?'],
  ['queue', 'Queue', 'How are tokens called, and is seated waiting available?'],
  ['counter', 'Service counter', 'Which counter handles this service and what documents does it require?'],
];
export const answers = ['To check', 'Asked the office', 'Office replied', 'Need another arrangement'];
const text = value => typeof value === 'string' && !!value.trim();
const day = value => text(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

export function buildDirectory(rows, now = new Date()) {
  if (!Array.isArray(rows)) throw Error('Invalid directory');
  const seen = new Set();
  return rows.map(row => {
    const office = offices.get(row.id);
    if (!office || office.scope !== row.scope || !text(row.name) || !text(row.address) ||
        !Array.isArray(row.versions) || !row.versions.length) throw Error('Invalid office');
    if (seen.has(row.id)) throw Error('Duplicate office');
    seen.add(row.id);
    const sources = new Set();
    const route = new Map();
    let counters;
    const history = row.versions.map((v, i) => {
      const url = new URL(safeHttpUrl(v.url));
      const key = url.origin + url.pathname + v.date;
      if (sources.has(key) || v.version !== i + 1) throw Error('Duplicate or missing version');
      sources.add(key);
      if (url.protocol !== 'https:' || url.host !== office.host || url.username || url.password || url.search ||
          ![v.title, v.dateLabel, v.note].every(text) || !day(v.date) ||
          !Number.isFinite(Date.parse(v.checked)) || new Date(v.checked).toISOString().replace('.000Z', 'Z') !== v.checked ||
          v.checked.slice(0, 10) < v.date || Date.parse(v.checked) > now.getTime() ||
          (i && row.versions[i - 1].date > v.date) ||
          !['verified', 'unverified', 'incomplete', 'unavailable', 'conflicting', 'superseded'].includes(v.status) ||
          !v.facts || typeof v.facts !== 'object' || Array.isArray(v.facts)) throw Error('Invalid source');
      const flags = new Set();
      if (v.status !== 'verified') flags.add(v.status);
      if (isAuditDateStale(v.checked, now)) flags.add('stale source check');
      if (isAuditDateStale(v.date, now)) flags.add('historical guidance');
      const source = { ...v, flags, replaced: [] };
      for (const [kind, fact] of Object.entries(v.facts)) {
        if (!stages.some(([id]) => id === kind) || !text(fact)) throw Error('Invalid stage');
        const prior = route.get(kind);
        if (prior && prior.date === v.date && prior.facts[kind] !== fact) {
          flags.add('conflicting');
          prior.flags.add('conflicting');
        } else if (prior && v.status === 'verified') prior.replaced.push(kind);
        if (v.status !== 'superseded') route.set(kind, source);
      }
      if (v.counters !== undefined) {
        if (!Array.isArray(v.counters) || !v.counters.length || !v.facts.counter ||
            v.counters.some(pair => !Array.isArray(pair) || pair.length !== 2 || !pair.every(text)) ||
            new Set(v.counters.map(pair => pair[0])).size !== v.counters.length) throw Error('Invalid counters');
      }
      if (v.facts.counter && v.status !== 'superseded') counters = v.counters;
      return source;
    });
    return { ...office, id: row.id, name: row.name, address: row.address, history, route,
      counters: counters || [['General enquiry', 'Counter and floor unconfirmed']] };
  });
}

export function readDraft(raw) {
  const data = JSON.parse(raw);
  if (!Array.isArray(data) || data.length !== stages.length ||
      data.some(n => !Number.isInteger(n) || !answers[n])) throw Error('Invalid answers');
  return data;
}
