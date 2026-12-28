import { safeHttpUrl } from '../../utils/safeContent';
export const features = {
  entrance: 'Entrance',
  toilet: 'Toilets',
  lift: 'Lifts',
  signage: 'Signage',
  counter: 'Service counters',
};
export const observations = [
  'Barrier observed',
  'Access appeared usable',
  'Could not check',
  'Reported to office',
  'Office replied',
  'Recheck needed',
];
const hosts = {
  upsc: ['www.mohua.gov.in', 'www.upsc.gov.in'],
  panaji: ['static.goavidhansabha.gov.in', 'gpp.goa.gov.in'],
  pwd: ['cdnbbsr.s3waas.gov.in', 'ddd.gov.in'],
};
const text = (x) => typeof x === 'string' && x.trim();
const dateValid = (x) =>
  text(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().slice(0, 10) === x;
function validateSource(s, host) {
  const url = safeHttpUrl(s?.url);
  if (
    !url ||
    new URL(url).origin !== 'https://' + host ||
    !text(s.title) ||
    !dateValid(s.checked) ||
    !['verified', 'unavailable', 'unverified'].includes(s.status)
  )
    throw Error('Invalid reference');
}
export function validate(data) {
  const { buildings, reporting } = data;
  if (
    !Array.isArray(buildings) ||
    !Array.isArray(reporting) ||
    reporting.length !== 2
  )
    throw Error('Invalid directory');
  const seen = new Set();
  for (const r of buildings) {
    if (
      !Object.hasOwn(hosts, r?.id) ||
      seen.has(r.id) ||
      ![r.area, r.name, r.kind, r.period, r.action, r.detail].every(text) ||
      !r.findings ||
      typeof r.findings !== 'object' ||
      Array.isArray(r.findings) ||
      Object.entries(r.findings).some(
        ([key, v]) => !Object.hasOwn(features, key) || !text(v),
      )
    )
      throw Error('Invalid building');
    seen.add(r.id);
    validateSource(r.report, hosts[r.id][0]);
    validateSource(r.contact, hosts[r.id][1]);
  }
  validateSource(reporting[0], 'sugamyabharat.gov.in');
  validateSource(reporting[1], 'divyangjan.depwd.gov.in');
  return data;
}
export function health(s, now = Date.now()) {
  if (s.status !== 'verified') return s.status;
  const age = now - Date.parse(s.checked);
  return age < 0 ? 'unverified' : age >= 90 * 86400000 ? 'stale' : 'checked';
}
export function check(entry, entries, now = Date.now()) {
  if (
    !Object.hasOwn(features, entry.feature) ||
    !observations.includes(entry.note)
  )
    return 'Select a facility and observation.';
  if (
    !dateValid(entry.date) ||
    entry.date > new Date(now + 330 * 60000).toISOString().slice(0, 10)
  )
    return 'Choose a valid date through today in India.';
  return entries.some(
    (e) =>
      e.date === entry.date &&
      e.feature === entry.feature &&
      e.note === entry.note,
  )
    ? 'Already recorded for this date.'
    : '';
}
