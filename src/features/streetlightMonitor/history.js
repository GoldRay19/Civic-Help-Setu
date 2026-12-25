import { inspectStringForPII } from '../../services/piiLeakageGuardService';
import { areas, validDate } from './catalog';

export const sites = ['NW', 'N', 'NE', 'W', 'Centre', 'E', 'SW', 'S', 'SE'];
export const categories = [
  'Light out',
  'Dark stretch',
  'Flickering or dim',
  'Streetlight pole repair',
];
export const events = [
  'Outage observed',
  'Complaint lodged',
  'Repair reported',
  'Official repair record checked',
  'Lighting observed working',
];
export const evidence = [
  'No evidence recorded',
  'Dated note',
  'Redacted photograph',
  'Complaint receipt',
  'Municipal status record',
  'Signed repair update',
];
export const impacts = [
  'Not recorded',
  'Crossing visibility',
  'Step-free route',
  'Bus stop access',
  'Tactile path',
  'Entrance or ramp',
];
export const defaultNote =
  'Please check the lighting at this location and confirm the repair status and applicable service time.';
export const validWard = (w) =>
  typeof w === 'string' && /^[A-Z0-9][A-Z0-9-]{0,7}$/.test(w) && !/[0-9]{5}/.test(w);
export const keyFor = (d) => [d.area, d.ward, d.site].join(':');
export const cleanNote = (text) =>
  typeof text === 'string' &&
  text.length <= 800 &&
  !/(@|\d{5}|\b(?:otp|password|aadhaar)\b)/i.test(text) &&
  inspectStringForPII(text).clean;
export const localTime = (now = Date.now()) =>
  new Date(now + 330 * 60000).toISOString().slice(0, 16);
export const entry = () => ({
  date: localTime(),
  kind: events[0],
  category: categories[0],
  proof: evidence[0],
  impact: impacts[0],
});
const instant = (s) => Date.parse(s + ':00+05:30');
export function validate(entries) {
  if (!Array.isArray(entries) || entries.length > 100)
    throw Error('Use up to 100 events per cell.');
  const seen = new Set();
  for (const e of entries) {
    if (
      !e ||
      Object.keys(e).length !== 5 ||
      typeof e.date !== 'string' ||
      !validDate(e.date.slice(0, 10)) ||
      !/^.{10}T([01]\d|2[0-3]):[0-5]\d$/.test(e.date) ||
      e.date > localTime() ||
      !events.includes(e.kind) ||
      !categories.includes(e.category) ||
      !evidence.includes(e.proof) ||
      !impacts.includes(e.impact)
    )
      throw Error('Check event details and time. Future events are not accepted.');
    if (
      e.kind === events[3] &&
      !['Municipal status record', 'Signed repair update'].includes(e.proof)
    )
      throw Error(
        'Select a municipal status record or signed update for this check. Otherwise choose Repair reported.',
      );
    const key = e.date + e.kind;
    if (seen.has(key)) throw Error('Event already recorded at this time. Edit the existing event.');
    seen.add(key);
  }
  return [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || events.indexOf(a.kind) - events.indexOf(b.kind),
  );
}
export function recover(data) {
  if (
    data?.version !== 1 ||
    typeof data.area !== 'string' ||
    !Object.hasOwn(areas, data.area) ||
    !validWard(data.ward) ||
    !sites.includes(data.site) ||
    !cleanNote(data.note) ||
    !data.entries?.length
  )
    throw Error('Invalid ward draft.');
  return {
    area: data.area,
    ward: data.ward,
    site: data.site,
    note: data.note,
    entries: validate(data.entries),
  };
}
export function followUp(entries, target = false, now = Date.now()) {
  const outages = entries.filter((e) => e.kind === events[0]);
  const days = new Set(outages.map((e) => e.date.slice(0, 10))).size;
  const last = outages.at(-1);
  const complaint = entries.findLast((e) => e.kind === events[1]);
  const record = entries.findLast((e) => e.kind === events[3]);
  const lit = entries.findLast((e) => e.kind === events[4]);
  const restored = [record, lit]
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  const repeat = !!restored && last?.date > restored.date;
  let state = last ? 'Outage' : 'Unchecked';
  let advice =
    days > 1
      ? 'Outage observed on multiple dates. Ask for a linked inspection.'
      : 'Use the city channel and retain the receipt privately.';
  if (complaint) {
    state = 'Reported';
    advice = 'Check the municipal status with your receipt.';
  }
  if (entries.some((e) => e.kind === events[2] && (!complaint || e.date >= complaint.date))) {
    state = 'Repair claimed';
    advice = 'Check the official status and lighting separately.';
  }
  if (restored && (!complaint || restored.date >= complaint.date)) {
    state = lit && (!record || lit.date >= record.date) ? 'Light seen' : 'Record checked';
    advice =
      state === 'Light seen'
        ? 'Lighting observed working. This is a resident observation.'
        : 'Municipal record checked by you. Confirm whether lighting has returned.';
  }
  if (repeat) {
    state = 'Repeat outage';
    advice =
      'Outage after a repair update or working light. Ask for reinspection and link the previous receipt.';
  }
  if (last && restored?.date === last.date) {
    state = 'Conflict';
    advice = 'Updates conflict at the same time. Confirm the sequence.';
  }
  let clock = 'No complaint time recorded.';
  if (complaint) {
    const documented = entries.find(
      (e) => e.kind === events[3] && e.category === complaint.category && e.date >= complaint.date,
    );
    const end = documented ? instant(documented.date) : now;
    const elapsed = Math.max(0, Math.floor((end - instant(complaint.date)) / 60000));
    clock =
      Math.floor(elapsed / 60) +
      ' h ' +
      (elapsed % 60) +
      ' min from latest complaint to ' +
      (documented ? 'recorded repair time' : 'now') +
      '. ';
    if (target && complaint.category === 'Streetlight pole repair') {
      clock +=
        'BMC 24-hour reference · ' +
        (elapsed > 1440
          ? 'interval exceeds reference'
          : elapsed === 1440
            ? 'reference reached'
            : 'within reference interval') +
        '. Confirm these times with the ward.';
    } else clock += 'No current repair target applied.';
    if (record && record.date >= complaint.date && !documented)
      clock += ' The repair category differs from the complaint. Check the records.';
    if (repeat && last.date > complaint.date)
      clock += ' This clock belongs to the earlier complaint.';
  }
  return { days, state, advice, clock };
}
export function summary(d, refs, result) {
  return [
    'Private streetlight log · unverified observations · ' + localTime().slice(0, 10),
    areas[d.area] + ' · Ward ' + d.ward + ' · ' + d.site,
    'All times IST · ' + result.days + ' outage observation days',
    ...d.entries.map((e) => [e.date, e.kind, e.category, e.impact, e.proof].join(' · ')),
    result.state,
    result.advice,
    result.clock,
    d.note,
    'Official references',
    ...refs,
    'No complaint was filed by Civic Help Setu.',
  ].join('\n');
}
