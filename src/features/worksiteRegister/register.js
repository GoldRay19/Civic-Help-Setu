import { detectSensitiveOrCredentialInput } from '../../services/publicWorksTrackerService.js';
import { sanitizePlainText } from '../../utils/safeContent.js';
import { areas, offices, works, governmentLink, validDate, routesFor, sourceDetails } from './sources.js';

export const types = {
  notice: 'Notice or public record reference', visit: 'My site observation',
  community: 'Community observation', private: 'Private note',
  sent: 'Enquiry sent', ack: 'Acknowledgement received', response: 'Response received',
  follow: 'Follow-up sent', closed: 'Closure recorded',
};
export const documents = ['Site board or public notice', 'Work order or amendment', 'Inspection or progress report', 'Completion notice'];
export const evidence = ['Dated observation', 'Public document excerpt', 'Redacted photo reference', 'Access or signage concern'];
export const availability = ['Accessible when checked', 'Unavailable', 'Conflicting'];
export const checklist = [
  'Confirm the worksite, public notice and responsible office',
  'Compare the published scope with dated observations',
  'Index evidence by date and document or page reference',
  'Separate unverified reports and remove personal details',
  'Check the official channel and prepare a specific question',
  'Keep a copy of any enquiry and acknowledgement separately',
];

function ensure(condition, message) {
  if (!condition) throw new Error(message);
}

function choice(value, allowed) {
  ensure(allowed.includes(value), 'Choose a listed option.');
  return value;
}

export function plain(value, max = 120) {
  ensure(typeof value === 'string' && value.trim() && value.length <= max, 'Enter a short description in each required field.');
  const text = value.trim().normalize('NFKC');
  const risk = detectSensitiveOrCredentialInput(text);
  ensure(text.length <= max && !risk.blocked && !risk.requiresHumanReview &&
    !/(?:\p{Nd}[ .-]*){10}|[a-z]{5}\d{4}[a-z]\b|\b(?:otp|password|pin code|aadhaar|passcode|login|secret|token)\b|https?:\/\//iu.test(text)
    && sanitizePlainText(text, { multiline: false }) === text.replace(/\s+/g, ' '),
  'Use plain text. Remove credentials, identity numbers, contact details, links and sensitive claims.');
  return text.replace(/\s+/g, ' ');
}

export function createRegister(input) {
  const area = choice(input.area, areas);
  return {
    version: 1, area, state: area === 'Other state or UT' ? plain(input.state, 60) : area,
    district: plain(input.district, 80), site: plain(input.site), work: choice(input.work, works),
    office: choice(input.office, offices), question: input.question ? plain(input.question, 300) : '', entries: [], checks: [],
  };
}

const next = {
  start: ['sent'], sent: ['ack', 'response', 'follow'], ack: ['response', 'follow'],
  response: ['follow', 'closed'], follow: ['ack', 'response', 'follow'], closed: ['follow'],
};
export function stageOf(data) {
  return data.entries.findLast(entry => Object.hasOwn(next, entry.kind))?.kind || 'start';
}
export function optionsFor(data) {
  return ['notice', 'visit', 'community', 'private', ...next[stageOf(data)]];
}

export function append(data, input, today) {
  const kind = choice(input.kind, optionsFor(data));
  ensure(data.entries.length < 250, 'This register is full. Export a copy before starting another.');
  ensure(validDate(input.date) && input.date <= today, 'Choose a valid record date up to today.');
  const entry = { kind, date: input.date, note: plain(input.note, 400) };
  if (input.notice && kind !== 'private') {
    ensure(data.entries.some(e => e.kind === 'notice' && e.id === input.notice), 'Choose a notice already recorded here.');
    entry.notice = input.notice;
  }
  if (kind === 'notice') {
    entry.category = choice(input.category, documents);
    entry.title = plain(input.title);
    entry.authority = plain(input.authority);
    entry.jurisdiction = data.district + ', ' + data.state;
    entry.availability = choice(input.availability, availability);
    entry.url = input.url ? governmentLink(input.url) : '';
    ensure(entry.url || (!input.url && entry.availability === 'Unavailable'),
      'Use a public HTTPS gov.in or nic.in URL without personal details, query or fragment. Select Unavailable if the link is missing.');
    if (entry.url) plain(entry.url.slice(8), 500);
    entry.checked = input.checked || '';
    entry.published = input.published || '';
    entry.effective = input.effective || '';
    ensure([entry.checked, entry.published, entry.effective].every(d => d === '' || validDate(d)) &&
      entry.checked <= today && entry.published <= (entry.checked || today), 'Check the publication and verification dates.');
  } else if (kind !== 'private') {
    if (kind === 'visit' || kind === 'community') entry.category = choice(input.category, evidence);
    if (Object.hasOwn(next, kind)) {
      const previous = data.entries.findLast(e => Object.hasOwn(next, e.kind));
      ensure(!previous || entry.date >= previous.date, 'Use a date on or after the preceding enquiry update.');
      entry.office = plain(input.office);
      if (input.reference) entry.reference = plain(input.reference, 32);
    }
  }
  const duplicate = data.entries.some(e => Object.keys(e).length === Object.keys(entry).length + 1 &&
    Object.keys(entry).every(k => e[k] === entry[k]));
  ensure(!duplicate, 'This entry is already recorded.');
  entry.id = 'R' + (data.entries.length + 1);
  return { ...data, entries: [...data.entries, entry] };
}

// A portable copy contains only validated public references and user-reported events.
// Rebuild links after removing private notes so that references survive a round trip.
export function portable(data, today) {
  let copy = createRegister(data);
  const ids = new Map();
  for (const entry of data.entries) {
    if (entry.kind === 'private') continue;
    copy = append(copy, { ...entry, notice: ids.get(entry.notice) }, today);
    ids.set(entry.id, copy.entries.at(-1).id);
  }
  return { ...copy, checks: checklist.filter(label => data.checks.includes(label)) };
}

export function restore(text, today) {
  try {
    ensure(text.length <= 2000000, 'File too large');
    const saved = JSON.parse(text);
    ensure(saved.version === 1 && Array.isArray(saved.entries) && saved.entries.length <= 250 &&
      Array.isArray(saved.checks) && saved.checks.every(item => checklist.includes(item)), 'Unsupported file');
    let data = createRegister(saved);
    for (const entry of saved.entries) {
      ensure(entry.kind !== 'private', 'Private entry');
      data = append(data, entry, today);
      ensure(data.entries.at(-1).id === entry.id, 'Broken reference');
    }
    return { ...data, checks: [...new Set(saved.checks)] };
  } catch {
    throw new Error('This copy could not be opened. Choose an unchanged register JSON file or start a new one.');
  }
}

export function describe(entry, today) {
  const origin = entry.kind === 'notice' ? 'User-entered reference, verify independently' : 'User-reported, unverified';
  return [entry.id, entry.date, types[entry.kind], origin, entry.category, entry.title, entry.note,
    entry.notice && 'Related notice ' + entry.notice, entry.office, entry.reference,
    entry.kind === 'notice' && sourceDetails(entry, today), entry.url].filter(Boolean).join(' · ');
}

export function summary(data, today) {
  const current = stageOf(data);
  const question = current === 'start'
    ? 'Please confirm the responsible office, current scope and any published inspection record for this work.'
    : 'Please confirm the status of the earlier enquiry and any corrections or inspection updates.';
  return [
    'Resident worksite register — prepared ' + today,
    [data.site, data.work, data.district, data.state, data.office].join(' · '),
    'Only the competent public authority can determine findings. No submission is made here.',
    '', 'Draft for review', 'Regarding ' + data.site + ' in ' + data.district + ', ' + data.state + '.',
    data.question || question, 'Please clarify any differences between the notice and the observations below.',
    '', 'Evidence and correspondence in entry order',
    ...data.entries.filter(e => e.kind !== 'private').map(e => describe(e, today)),
    '', 'Preparation checklist', ...checklist.map(label => (data.checks.includes(label) ? '[x] ' : '[ ] ') + label),
    '', 'Official references — confirm applicability',
    ...routesFor(data).map(ref => [ref.title, ref.url, sourceDetails(ref, today)].join(' · ')),
  ].join('\n');
}
