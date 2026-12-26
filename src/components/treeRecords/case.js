import { scanSensitiveConsultationInput } from '../../services/environmentalConsultationService';
import { guidance, topics } from './catalog.js';

export const stages = ['prepare', 'checking', 'contacted', 'followup', 'closed'];
export const results = ['unknown', 'found', 'failed', 'conflict'];
export const blank = { topic: 'permission', result: 'unknown', stage: 'prepare', observation: '', notes: '', date: '', done: [], history: [], reminder: '' };

function day(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function freshness(record, now = Date.now()) {
  if (!day(record.checked) || Date.parse(record.checked) > now) return 'unknown';
  return now - Date.parse(record.checked) >= 90 * 86400000 ? 'stale' : 'recent';
}

const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);

export function transition(data, patch) {
  const next = { ...data, ...patch };
  const { topic, stage, result } = next;
  if (topic !== data.topic || stage !== data.stage || result !== data.result) {
    next.history = [...data.history, { date: today(), topic, stage, result }].slice(-50);
  }
  return next;
}

function validStatus(entry) {
  return topics.includes(entry?.topic) && stages.includes(entry.stage) && results.includes(entry.result);
}

export function validCase(data) {
  return validStatus(data) && Object.keys(data).every(key => Object.hasOwn(blank, key)) &&
    (data.reminder === '' || day(data.reminder)) &&
    Array.isArray(data.history) && data.history.length <= 50 &&
    data.history.every(entry => validStatus(entry) && Object.keys(entry).length === 4 &&
      day(entry.date) && entry.date <= today()) &&
    (data.date === '' || (day(data.date) && data.date <= today())) &&
    Array.isArray(data.done) && new Set(data.done).size === data.done.length && data.done.every(i => [0, 1, 2].includes(i)) &&
    [data.notes, data.observation].every(text => typeof text === 'string' && text.length <= 800 &&
      !scanSensitiveConsultationInput(text).blocked && !/biometric|fingerprint|password|passcode|\b(?:otp|cvv|pin)\b|(?:\p{Nd}[ .-]*){10}/iu.test(text));
}

export function saveDraft(record, data) {
  if (!validCase(data)) throw Error('Invalid case');
  return JSON.stringify({ schema: 1, guidance: guidance[record.state].version, project: record.id, source: JSON.stringify(record), data });
}

export function restoreDraft(record, text) {
  const saved = JSON.parse(text);
  if (saved?.schema !== 1 || saved.project !== record.id || !validCase({ history: [], reminder: '', ...saved.data })) throw Error('Invalid case');
  const data = { ...blank, ...saved.data };
  const changed = saved.guidance !== guidance[record.state].version || saved.source !== JSON.stringify(record);
  return { changed, data: changed ? transition(data, { done: [], result: 'unknown', stage: 'checking' }) : data };
}

export function summary(record, data, tasks) {
  return ['Historical public record', record.name, record.district + ', ' + record.state, record.authority,
    record.source, record.url, record.index, record.period, 'Source checked ' + record.checked + ' · ' + freshness(record),
    'Publication and effective dates unverified', 'Guidance ' + guidance[record.state].version,
    ...guidance[record.state].steps,
    'Validity ' + (record.start || 'unknown') + ' to ' + (record.end || 'unknown'),
    'Removal figure ' + (record.trees ?? 'unknown'), record.permission,
    'Planting target ' + (record.plants ?? 'unknown'), record.planting, record.inspection, record.conflict || '',
    'Unverified citizen observation · no official submission or legal finding', data.topic, data.stage, data.result,
    ...tasks.map((task, i) => (data.done.includes(i) ? '[x] ' : '[ ] ') + task),
    'My follow-up reminder · ' + (data.reminder || 'unset'),
    'My recent status changes (IST)', ...data.history.map(h => [h.date, h.topic, h.stage, h.result].join(' · ')),
    data.observation ? (data.date || 'Observation date unknown') : '', data.observation].join('\n');
}
