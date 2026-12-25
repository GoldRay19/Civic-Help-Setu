import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { areas, validDate, today } from './catalog';

export const sites = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (letter) => 'Site ' + letter);
export const categories = [
  'Sewer overflow',
  'Sewer backup',
  'Open manhole',
  'Suspected wastewater discharge',
  'Overflow near electrical hazard',
];
export const events = [
  'Observed',
  'Complaint lodged',
  'Acknowledgement received',
  'Inspection reported',
  'Closure reported',
  'Closure record checked',
  'No visible overflow',
];
export const evidence = [
  'No evidence recorded',
  'Dated note',
  'Redacted photograph',
  'Complaint receipt',
  'Municipal reply',
  'Closure record',
];
export const defaultNote =
  'Please inspect the reported location, confirm the responsible service and share the action taken.';
export function coarseTag(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    throw Error('Invalid location');
  return [Number(lat.toFixed(2)), Number(lon.toFixed(2))];
}
export function routeTopic(category, entries) {
  if (category === categories[3]) return 'Pollution';
  return entries.some((e) => e.kind === 'Complaint lodged' && e.category !== categories[3])
    ? 'Follow-up'
    : 'Report';
}
export const cleanNote = (text) =>
  typeof text === 'string' &&
  text.length <= 800 &&
  !/(@|\d{5}|\b(?:otp|password|aadhaar)\b)/i.test(text) &&
  inspectStringForPII(text).clean;
export const entry = () => ({
  date: today(),
  kind: events[0],
  category: categories[0],
  proof: evidence[0],
});
export function ordered(entries) {
  return [...entries].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      events.indexOf(a.kind) - events.indexOf(b.kind) ||
      categories.indexOf(a.category) - categories.indexOf(b.category),
  );
}
export function validate(entries) {
  if (!Array.isArray(entries) || entries.length > 100)
    throw Error('Use up to 100 events per site.');
  const keys = new Set();
  for (const item of entries) {
    if (
      !item ||
      Object.keys(item).length !== 4 ||
      !validDate(item.date) ||
      item.date > today() ||
      !events.includes(item.kind) ||
      !categories.includes(item.category) ||
      !evidence.includes(item.proof)
    )
      throw Error('Check event type, category, evidence and date. Future dates are not accepted.');
    if (
      item.kind === 'Closure record checked' &&
      !['Municipal reply', 'Closure record'].includes(item.proof)
    )
      throw Error(
        'Select the official reply or closure record you checked. Otherwise choose Closure reported.',
      );
    const key = [item.date, item.kind, item.category].join('|');
    if (keys.has(key))
      throw Error(
        'This event is already recorded. Edit the existing entry to change its evidence.',
      );
    keys.add(key);
  }
  return ordered(entries);
}
export function recover(data) {
  if (
    data?.version !== 1 ||
    typeof data.area !== 'string' ||
    !Object.hasOwn(areas, data.area) ||
    !sites.includes(data.site) ||
    !cleanNote(data.note) ||
    !Array.isArray(data.entries) ||
    !data.entries.length
  )
    throw Error('Invalid site draft.');
  const tag = data.tag ?? null;
  if (
    tag !== null &&
    (!Array.isArray(tag) || tag.length !== 2 || coarseTag(...tag).some((v, i) => v !== tag[i]))
  )
    throw Error('Only rounded locations are allowed.');
  return {
    tag,
    area: data.area,
    site: data.site,
    note: data.note,
    entries: validate(data.entries),
  };
}
export function followUp(entries) {
  const sorted = ordered(entries);
  const observations = sorted.filter((item) => item.kind === 'Observed');
  const days = new Set(observations.map((item) => item.date)).size;
  const last = observations.at(-1)?.date;
  const closure = sorted.findLast((e) =>
    ['Closure reported', 'Closure record checked'].includes(e.kind),
  );
  const clear = sorted.findLast((e) => e.kind === 'No visible overflow');
  const boundary = [closure?.date, clear?.date].filter(Boolean).sort().at(-1);
  let advice =
    'Record visible conditions from a safe place. Ask the responsible service to inspect.';
  if (sorted.some((e) => e.kind === 'Complaint lodged'))
    advice = 'Use the official reference privately to ask about action taken.';
  if (days > 1)
    advice = 'Repeated observations. Ask the authority to link the dates and check the cause.';
  if (closure)
    advice =
      closure.kind === 'Closure record checked'
        ? 'Closure document checked by you. Confirm current conditions separately.'
        : 'Closure reported. Request an action record before treating the report as resolved.';
  if (clear && (!closure || clear.date >= closure.date))
    advice =
      'No visible overflow on the latest check. This does not verify water quality or repair.';
  if (boundary && last > boundary)
    advice =
      'Repeat incident after reported closure or a clear observation. Request reinspection with the previous reference.';
  if (last && last === boundary)
    advice = 'Same-day records conflict. Confirm the sequence before drawing conclusions.';
  return { days, advice };
}
export function summary(draft, references) {
  const { days, advice } = followUp(draft.entries);
  return [
    'Private wastewater follow-up · unverified observations',
    areas[draft.area] + ' · ' + draft.site,
    'Prepared ' + today(),
    draft.tag ? 'Approximate location · ' + draft.tag.join(', ') : 'Location omitted',
    'Observation days · ' + days,
    ...ordered(draft.entries).map((e) => [e.date, e.category, e.kind, e.proof].join(' · ')),
    advice,
    draft.note,
    'Official references',
    ...references,
    'Nothing was filed by Civic Help Setu.',
  ].join('\n');
}
