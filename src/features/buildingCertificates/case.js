import { parseDay } from '../../services/issue2356ScholarshipAlertService.js';
import { stages, plan } from './catalog.js';
import { applicable, citation, flags } from './model.js';

export const checks = ['issuer', 'title', 'revision', 'portion', 'use'];
export const findings = ['unknownField', 'agrees', 'differs', 'limited'];
export const evidence = ['planCopy', 'amendment', 'completionCopy', 'occupancyCopy', 'registerEntry', 'replyCopy'];
export const actions = ['confirmOffice', 'lookup', 'requestRecord', 'clarifyScope', 'followUp'];
export const origins = ['privateNote', 'community', 'portal', 'ack', 'reply'];
export const outcomes = ['located', 'noResult', 'unavailable', 'partialRecord', 'mismatch', 'pending', 'clarification'];
export const initialCase = () => ({ stage: plan, checks: {}, ready: [], events: [], action: '' });

/** Entries are user descriptions, including when the user consulted an official site. */
export function revise(events, entry, today) {
  const { id, day, origin, stage, outcome } = entry;
  if (!parseDay(day) || day > today || !origins.includes(origin) || !stages.includes(stage) ||
    !outcomes.includes(outcome) || (id !== undefined && !events.some(e => e.id === id))) return null;
  const retained = events.filter(e => e.id !== id);
  if (retained.some(e => e.day === day && e.origin === origin && e.stage === stage && e.outcome === outcome)) return null;
  const nextId = id ?? Math.max(0, ...events.map(e => e.id)) + 1;
  return [...retained, { id: nextId, day, origin, stage, outcome }]
    .sort((a, b) => a.day.localeCompare(b.day) || a.id - b.id);
}

export function assess(draft, records, reviews, city, today) {
  const routes = applicable(records, city).filter(r => r.kind === 'municipal' && r.types.includes(draft.stage));
  const missing = !routes.length;
  const uncertain = routes.some(r => flags(r, reviews[r.id], today).length);
  const compared = draft.checks[draft.stage] || {};
  const responses = checks.map(key => compared[key] || 'unknownField');
  const issue = responses.some(v => v === 'differs' || v === 'limited');
  const gaps = checks.filter(key => !compared[key] || compared[key] === 'unknownField');
  const suggestion = missing || uncertain ? 'confirmOffice' : issue ? 'clarifyScope' :
    gaps.length ? 'lookup' : 'followUp';
  return { routes, missing, uncertain, issue, gaps, suggestion };
}

// Read a category list only. The file name and original contents are never retained.
export async function readList(file) {
  if (file?.type !== 'text/plain' || !/\.txt$/i.test(file.name) || file.size < 1 || file.size > 1024) {
    throw Error('Invalid inventory');
  }
  const data = await file.arrayBuffer();
  if (data.byteLength !== file.size) throw Error('Invalid size');
  const lines = new TextDecoder('utf-8', { fatal: true }).decode(data).replace(/\r?\n$/, '').split(/\r?\n/);
  if (!lines.every(k => evidence.includes(k))) throw Error('Unknown evidence');
  return [...new Set(lines)];
}

export function eventLine(row, t) {
  return [row.day, t(row.stage), t(row.origin), t(row.outcome)].join(' · ');
}

export function summary(draft, city, records, reviews, today, t) {
  const result = assess(draft, records, reviews, city, today);
  return [
    t('heading') + ' · ' + today, city || t('other'), t(draft.stage), t('limits'), t('own'),
    '', t('compare'), ...stages.filter(stage => stage === draft.stage || draft.checks[stage])
      .flatMap(stage => [t(stage), ...checks.map(key => t(key) + ' — ' + t(draft.checks[stage]?.[key] || 'unknownField'))]),
    ...(result.missing ? [t('gap')] : []), ...(result.uncertain ? [t('confirmOffice')] : []),
    ...(result.issue ? [t('scopeWarning')] : []),
    '', t('inventory'), ...evidence.map(key => (draft.ready.includes(key) ? '[x] ' : '[ ] ') + t(key)),
    '', t('timeline'), ...draft.events.map(row => eventLine(row, t)),
    ...(draft.events.length ? [] : [t('emptyLog')]),
    '', t('next'), t(draft.action || result.suggestion),
    '', t('references'), t('translations'),
    ...applicable(records, city).map(r => citation(r, reviews[r.id], today, t).text),
  ].join('\n');
}
