import { safeHttpUrl } from '../../utils/safeContent';
const scopes = {
  goa: ['Goa · state notice', 'dip.goa.gov.in'],
  service: ['Goa · district office lookup', 'dpg.goa.gov.in'],
  complaint: ['Goa · state grievance channel', 'cmhelpline.dpg.goa.gov.in'],
};
const text = (x) => typeof x === 'string' && !!x.trim();
const day = (x) =>
  text(x) &&
  /^\d{4}-\d\d-\d\d$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().startsWith(x);
const time = (x) => text(x) && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
export function review(rows, now = Date.now()) {
  const used = new Set(),
    ids = new Set(),
    urls = new Map();
  return rows.map(({ id, scope, versions }) => {
    if (
      used.has(scope) ||
      !Object.hasOwn(scopes, scope) ||
      !text(id) ||
      ids.has(id) ||
      !Array.isArray(versions) ||
      !versions.length
    )
      throw Error('Invalid or duplicate record');
    used.add(scope);
    ids.add(id);
    const [jurisdiction, host] = scopes[scope];
    const history = versions.map((v, i) => {
      const url = new URL(safeHttpUrl(v.url));
      url.hash = '';
      if (
        url.origin !== 'https://' + host ||
        url.username ||
        url.password ||
        (urls.has(url.href) && urls.get(url.href) !== id) ||
        v.version !== i + 1 ||
        ![v.title, v.authority, v.summary, v.note, v.reviewer].every(text) ||
        ![
          'verified',
          'incomplete',
          'superseded',
          'conflicting',
          'unavailable',
          'unverified',
        ].includes(v.status) ||
        ![v.published, v.effective].every((x) => x === null || day(x)) ||
        !day(v.checked.slice(0, 10)) ||
        !time(v.checked.slice(11, 16)) ||
        !/^.{10}T.{5}:[0-5]\dZ$/.test(v.checked)
      )
        throw Error('Invalid source');
      urls.set(url.href, id);
      const flags = new Set();
      if (v.status !== 'verified') flags.add(v.status);
      if (i < versions.length - 1) flags.add('superseded');
      if (
        v.checked < versions[i - 1]?.checked ||
        v.published > v.checked.slice(0, 10) ||
        Date.parse(v.checked) > now
      )
        flags.add('conflicting');
      if (now - Date.parse(v.checked) >= 30 * 86400000) flags.add('stale');
      const windows = v.windows ?? [];
      if (!Array.isArray(windows) || (scope !== 'goa' && windows.length))
        throw Error('Wrong jurisdiction');
      if (!v.published || !v.effective || (scope === 'goa' && !windows.length))
        flags.add('incomplete');
      windows.forEach(({ label, from, to, start, end }, j) => {
        if (
          !text(label) ||
          !day(from) ||
          !day(to) ||
          !time(start) ||
          !(time(end) || end === '24:00')
        )
          throw Error('Invalid interval');
        if (
          from > to ||
          start >= end ||
          from <= windows[j - 1]?.to ||
          from < v.effective
        )
          flags.add('conflicting');
      });
      return { ...v, windows, flags: [...flags] };
    });
    return { id, scope, jurisdiction, history, latest: history.at(-1) };
  });
}
export function compare(record, date, clock) {
  if (!day(date) || !time(clock))
    return 'Enter an event date and time in India.';
  if (record?.scope !== 'goa' || record.latest.flags.length)
    return 'Comparison unavailable. Check the latest state notice directly.';
  const match = record.latest.windows.find(
    (w) => w.from <= date && date <= w.to && w.start <= clock && clock < w.end,
  );
  return match
    ? 'Listed time for ' + match.label + '. Verify the individual permission.'
    : 'Outside the listed windows. Check for other orders with the local office.';
}
export const tasks = [
  'Check the latest state notice and local amendments.',
  'Compare the venue, occasion and hours with the written permission.',
  'Confirm unclear conditions with the issuing office.',
  'Optional · Keep a dated observation privately.',
  'Optional · Keep a complaint receipt privately.',
];
export const actions = [
  'Notice reviewed',
  'Office contacted',
  'Complaint acknowledged',
  'Correction requested',
];
export function timeline(entries) {
  if (!Array.isArray(entries) || entries.length > 30) throw Error();
  const unique = new Set();
  return entries
    .map(({ date, action }) => {
      if (!day(date) || !actions.includes(action) || unique.has(date + action))
        throw Error();
      unique.add(date + action);
      return { date, action };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function restore(raw, key) {
  const d = JSON.parse(raw);
  if (
    d.key !== key ||
    !Array.isArray(d.checks) ||
    d.checks.length !== tasks.length ||
    d.checks.some((x) => typeof x !== 'boolean') ||
    (d.date !== '' && !day(d.date)) ||
    (d.clock !== '' && !time(d.clock))
  )
    throw Error();
  return {
    date: d.date,
    clock: d.clock,
    checks: d.checks,
    entries: timeline(d.entries),
  };
}
