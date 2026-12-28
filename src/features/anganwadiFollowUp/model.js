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
    return 'Select a service and observation.';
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
import { safeHttpUrl } from '../../utils/safeContent';
export const features = {
  ration: 'Take-home ration',
  meal: 'Cooked meal or snack',
  preschool: 'Preschool activity',
  health: 'Nutrition day',
  centre: 'Centre opening',
};
export const observations = [
  'Service missed',
  'Supply interrupted',
  'Schedule changed',
  'Asked supervisor',
  'Complaint acknowledged',
  'Reply received',
  'Service resumed',
];
const hosts = {
  lucknow: ['balvikasup.gov.in', 'lucknow.nic.in', 'www.jansunwai.up.nic.in'],
  khordha: [
    'wcd.odisha.gov.in',
    'khordha.odisha.gov.in',
    'janasunani.odisha.gov.in',
  ],
};
const text = (x) => typeof x === 'string' && x.trim();
const dateValid = (x) =>
  text(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().slice(0, 10) === x;
function validateSources(list, allowed) {
  if (!Array.isArray(list) || !list.length) throw Error('Missing sources');
  for (const s of list) {
    const url = safeHttpUrl(s?.url);
    if (
      !url ||
      !allowed.some((h) => new URL(url).origin === 'https://' + h) ||
      !text(s.title) ||
      !text(s.summary) ||
      !dateValid(s.checked) ||
      !['verified', 'unavailable', 'unverified'].includes(s.status)
    )
      throw Error('Invalid source');
  }
}
export function validate(data) {
  validateSources(data.national, ['www.pib.gov.in', 'nhm.gov.in']);
  if (!Array.isArray(data.districts)) throw Error('Missing districts');
  const seen = new Set();
  for (const d of data.districts) {
    if (
      !Object.hasOwn(hosts, d?.id) ||
      !text(d.name) ||
      !text(d.area) ||
      seen.has(d.id)
    )
      throw Error('Invalid district');
    seen.add(d.id);
    validateSources(d.local, hosts[d.id]);
    validateSources(d.channels, hosts[d.id]);
  }
  return data;
}
