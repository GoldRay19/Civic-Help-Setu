import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { maskParcelReference } from '../landSurveyBoundaryNotice/privacy.js';

export const stages = ['received', 'amended', 'representation', 'receipt', 'hearing', 'rescheduled', 'awardSeen', 'advice', 'reference'];
export const origins = ['personal', 'community', 'copy'];
export const documents = ['noticeCopy', 'map', 'hearingPaper', 'objection', 'proof', 'awardCopy', 'breakdown'];
export const nextSteps = ['checkOffice', 'prepare', 'checkHearing', 'seekAdvice', 'requestCopy'];
export const amounts = ['land', 'assets', 'other', 'adjustment', 'printed'];

export function reconcile(values) {
  const parts = {};
  for (const key of amounts) {
    const value = values[key];
    if (value === '' || value === undefined) continue;
    if (typeof value !== 'string' || !/^-?\d{1,11}(\.\d{1,2})?$/.test(value) ||
        (key !== 'adjustment' && value.startsWith('-'))) return { status: 'badAmount' };
    const [whole, fraction = ''] = value.replace('-', '').split('.');
    parts[key] = BigInt(whole + fraction.padEnd(2, '0')) * (value.startsWith('-') ? -1n : 1n);
  }
  if (Object.keys(parts).length !== amounts.length) return { status: 'incomplete' };
  const sum = parts.land + parts.assets + parts.other + parts.adjustment;
  const rupees = n => (n < 0n ? '-' : '') + '₹' + (n / 100n).toString().replace('-', '') + '.' +
    (n % 100n).toString().replace('-', '').padStart(2, '0');
  return { status: 'calculated', sum: rupees(sum), difference: rupees(sum - parts.printed) };
}

export function updateEvents(events, entry, sources) {
  const { id, stage, origin, day, parcel, source } = entry;
  if (!parseDay(day) || !stages.includes(stage) || !origins.includes(origin) ||
      typeof parcel !== 'string' || !/^[a-z0-9]{0,3}$/i.test(parcel) ||
      typeof source !== 'string' || (source && !sources.some(s => s.id === source)) ||
      (id != null && !events.some(e => e.id === id))) return null;
  const rest = events.filter(e => e.id !== id);
  const row = { stage, day, origin, parcel: parcel.toUpperCase(), source };
  if (rest.some(e => Object.keys(row).every(k => row[k] === e[k]))) return null;
  return [...rest, { ...row, id: id ?? Math.max(0, ...events.map(e => e.id)) + 1 }]
    .sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id);
}

// Only a short list of known category codes is retained. Never render the file or its name.
export async function readInventory(file) {
  if (file?.type !== 'text/plain' || !/\.txt$/i.test(file.name) || file.size < 1 || file.size > 1024) {
    throw Error('Invalid inventory');
  }
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength !== file.size) throw Error('Invalid size');
  const lines = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r?\n$/, '').split(/\r?\n/);
  if (!lines.every(line => documents.includes(line))) throw Error('Invalid category');
  return [...new Set(lines)];
}

export function eventText(row, sources, t) {
  const title = sources.find(r => r.id === row.source)?.title;
  return [row.day, t(row.stage), t(row.origin), row.parcel ? maskParcelReference(row.parcel) : t('noParcel'),
    title || t('noLink')].join(' · ');
}

export function buildSummary({ area, sources, events, ready, next, values, citations, day }, t) {
  const result = reconcile(values);
  return [
    t('title') + ' · ' + day, area || t('otherArea'), t('limit'),
    '', t('timeline'), t('personalOnly'),
    ...events.map(row => eventText(row, sources, t)),
    ...(events.length ? [] : [t('empty')]),
    '', t('inventory'), ...documents.map(k => (ready.includes(k) ? '[x] ' : '[ ] ') + t(k)),
    '', t('worksheet'), t('entered'), t('arithmetic'),
    sources.find(r => r.kind === 'award' && r.id === values.source)?.title || t('noLink'),
    t('awardDate') + ' — ' + (parseDay(values.day) || t('unknownValue')),
    ...amounts.map(k => t(k) + ' — ' + (result.status !== 'badAmount' && values[k] || t('unknownValue'))),
    result.sum ? t('sum') + ' ' + result.sum + ' · ' + t('difference') + ' ' + result.difference : t(result.status),
    '', t('next'), t(next), t('qualified'), '', t('references'), t('dateHelp'), ...citations,
  ].join('\n');
}
