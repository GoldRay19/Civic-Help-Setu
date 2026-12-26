import { hasForbiddenQueuePII } from '../../services/civicOfficeQueueStatusBoardService';

export const nowIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 16);
function validDate(s) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function official(url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      /\.(nic|gov)\.in$/.test(u.hostname)
    );
  } catch {
    return false;
  }
}
export function validate(rows) {
  const seen = new Set();
  for (const r of rows) {
    if (
      !r ||
      seen.has(r.id) ||
      !Number.isInteger(r.version) ||
      r.version < 1 ||
      ![r.id, r.district, r.title, r.description, r.tip, r.office, r.jurisdiction, r.access].every(
        (x) => typeof x === 'string' && x.trim(),
      )
    )
      throw Error('Invalid directory');
    seen.add(r.id);
  }
  return rows;
}
export function sourceState(r, today, flag = '') {
  if (flag === 'Unavailable' || !official(r.url)) return 'Source unavailable';
  if (flag === 'Conflicting instructions' || r.conflict) return 'Conflicting information';
  if (
    !validDate(today) ||
    !validDate(r.checked) ||
    r.checked > today ||
    [r.published, r.effective, r.updated].some((v) => v != null && (!validDate(v) || v > today))
  )
    return 'Unverified dates';
  if (
    Date.parse(today) - Date.parse(r.checked) >= 90 * 86400000 ||
    Date.parse(today) - Date.parse(r.updated) >= 365 * 86400000
  )
    return 'Stale source';
  return 'Source checked';
}
export function citation(r, today, flag) {
  return [
    r.title,
    r.jurisdiction,
    'Guidance v' + r.version,
    official(r.url) ? r.url : 'URL unavailable',
    'Publication ' + (r.published || 'unavailable'),
    'Effective ' + (r.effective || 'unavailable'),
    'Page updated ' + (r.updated || 'unknown'),
    'Verified ' + (r.checked || 'unknown'),
    sourceState(r, today, flag),
  ].join(' · ');
}
export function search(rows, q, district, access) {
  const normal = (s) => s.toLowerCase().replace(/\./g, '');
  const words = normal(q).trim().split(/\s+/);
  return rows.filter(
    (r) =>
      (!district || r.district === district) &&
      (!access || r.access === access) &&
      words.every((w) =>
        normal([r.title, r.jurisdiction, r.office, r.access, r.description].join(' ')).includes(w),
      ),
  );
}
export function safeWords(s) {
  return (
    typeof s === 'string' &&
    s.length <= 180 &&
    !/[\p{N}@]/u.test(s) &&
    !hasForbiddenQueuePII(s) &&
    !/(password|otp|passcode|aadhaar|bank account|\bpin\b|cvv)/i.test(s)
  );
}
export const outcomes = [
  'Served',
  'Left without service',
  'Token unavailable',
  'Counter closed',
  'Cancelled',
  'Rescheduled',
];
export const barriers = [
  'None recorded',
  'Step-free access problem',
  'Seating unavailable',
  'Language support needed',
  'Token display or audio unavailable',
  'Booking portal inaccessible',
];
export const emptyVisit = () => ({
  date: '',
  slot: '',
  arrived: '',
  served: '',
  outcome: 'Served',
  barrier: barriers[0],
});
export const blank = () => ({ visits: [], events: [], held: [], note: '', flag: '', reminder: '' });
const minutes = (t) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) : null;
export function addVisit(d, input, now) {
  const { date, slot, arrived, served, outcome, barrier } = input;
  if (
    !validDate(date) ||
    date > now.slice(0, 10) ||
    !outcomes.includes(outcome) ||
    !barriers.includes(barrier)
  )
    throw Error('Choose a valid observation date up to today and an outcome.');
  const completed = outcome === 'Served';
  const cancelled = ['Cancelled', 'Rescheduled'].includes(outcome);
  if ((cancelled && !slot) || (!cancelled && !arrived) || (completed && !served))
    throw Error(
      'Enter the scheduled time for a changed booking, arrival for a visit and counter start for service.',
    );
  if (
    [slot, arrived, served].some((t) => t !== '' && minutes(t) === null) ||
    (!completed && served) ||
    [arrived, served].some((t) => t && date + 'T' + t > now) ||
    (completed && served < arrived)
  )
    throw Error(
      'Check the times. Counter start must be on the same day at or after arrival. Observed times cannot be in the future.',
    );
  const row = { date, slot, arrived, served, outcome, barrier };
  if (d.visits.some((v) => v.date === date && v.slot === slot && v.arrived === arrived))
    throw Error('This visit is already recorded. Remove the earlier entry to correct it.');
  return {
    ...d,
    visits: [...d.visits, row].sort((a, b) =>
      (a.date + (a.arrived || a.slot)).localeCompare(b.date + (b.arrived || b.slot)),
    ),
  };
}
export function metrics(visits) {
  const booked = visits.filter((v) => v.slot);
  const served = visits.filter((v) => v.served);
  const comparable = served.filter((v) => v.slot && v.arrived <= v.slot);
  const onTime = comparable.filter((v) => v.served <= v.slot);
  const wait = served.reduce((sum, v) => sum + minutes(v.served) - minutes(v.arrived), 0);
  return [
    booked.length +
      ' booked records · ' +
      booked.filter((v) => ['Cancelled', 'Rescheduled'].includes(v.outcome)).length +
      ' cancelled or rescheduled',
    comparable.length
      ? onTime.length + ' of ' + comparable.length + ' comparable visits started by the booked time'
      : 'No comparable appointment starts',
    served.length
      ? 'Mean wait for service · ' +
        (wait / served.length).toFixed(1) +
        ' minutes across ' +
        served.length +
        ' served visits'
      : 'No recorded service starts',
  ];
}
export function describe(v) {
  return [
    v.date,
    v.slot ? 'Booked ' + v.slot : 'No slot recorded',
    v.arrived ? 'Arrived ' + v.arrived : '',
    v.outcome,
    v.served
      ? 'Started ' + v.served + ' · Wait ' + (minutes(v.served) - minutes(v.arrived)) + ' min'
      : '',
    v.barrier,
  ]
    .filter(Boolean)
    .join(' · ');
}
export const steps = {
  Preparing: ['Centre contacted', 'Follow-up submitted'],
  'Centre contacted': ['Follow-up submitted', 'Notice received', 'Reply received'],
  'Follow-up submitted': ['Acknowledged', 'Notice received', 'Reply received', 'Reminder sent'],
  Acknowledged: ['Notice received', 'Reply received', 'Reminder sent'],
  'Notice received': ['Response supplied', 'Centre contacted', 'Reply received'],
  'Response supplied': ['Notice received', 'Reply received', 'Reminder sent'],
  'Reminder sent': ['Acknowledged', 'Notice received', 'Reply received', 'Reminder sent'],
  'Reply received': ['Further review requested', 'Closed by resident'],
  'Further review requested': ['Notice received', 'Reply received', 'Reminder sent'],
  'Closed by resident': ['Further review requested'],
};
export const stage = (d) => d.events.at(-1)?.label || 'Preparing';
export function log(d, label, date, today) {
  if (
    !steps[stage(d)].includes(label) ||
    !validDate(date) ||
    date > today ||
    date < (d.events.at(-1)?.date || '')
  )
    throw Error('Select an available event and a date from your last entry through today.');
  return { ...d, events: [...d.events, { label, date }] };
}
export function tasks(d) {
  const items = [
    'Check the current centre, service, opening notice and document list with the district.',
    'Keep the service application receipt or relevant correspondence privately.',
  ];
  if (d.visits.some((v) => v.slot))
    items.push('Keep the original slot confirmation and any cancellation or rescheduling notice.');
  if (d.visits.some((v) => v.barrier !== barriers[0]))
    items.push('Ask the centre about an accessible alternative and record the response.');
  if (d.visits.some((v) => v.outcome !== 'Served'))
    items.push('Ask for a new visit option and written clarification of the interruption.');
  if (d.events.some((e) => e.label === 'Notice received'))
    items.push(
      'Check the notice issuer, requested records and reply date directly with the office.',
    );
  return items;
}
export function summary(r, d, shared, today) {
  return [
    'District visit checklist · ' + today,
    r.office,
    'Centre ' + (d.centre || 1) + ' · personal label',
    'My observations · unverified · same-day times in IST',
    ...d.visits.map(describe),
    ...metrics(d.visits),
    'Start comparison includes served appointments with arrival by the booked time only. No live queue prediction or official finding.',
    'Personal follow-up · ' + stage(d),
    ...d.events.map((e) => e.date + ' · ' + e.label),
    d.reminder ? 'My reminder only · ' + d.reminder : '',
    'Preparation checklist',
    ...tasks(d).map((t) => (d.held.includes(t) ? '[x] ' : '[ ] ') + t),
    'Only the centre or department can confirm bookings and decide requests. Nothing filed here.',
    citation(r, today, d.flag),
    citation(shared, today),
  ]
    .filter(Boolean)
    .join('\n');
}
