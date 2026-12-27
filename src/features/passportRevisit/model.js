import { safeHttpUrl } from '../../utils/safeContent';
function route(title, scope, event, first, second, third) {
  return {
    title,
    scopes: [scope, 'help'],
    actions: [
      'Notice checked',
      'Office contacted',
      event,
      'Acknowledgement received',
      'Clarification received',
      'Follow-up requested',
    ],
    tasks: [
      first,
      second,
      third,
      'Optional · Keep a private copy of your communication and receipt.',
      'Optional · Record a follow-up date after contacting the office.',
    ],
  };
}
export const paths = {
  missed: route(
    'Missed police visit',
    'police',
    'Revisit requested',
    'Check the visit notice and compare its date with your own record.',
    'Verify the assigned police office through official correspondence. Ask how to request another visit.',
    'Confirm any new visit directly with that office. A passport centre booking does not confirm a police visit.',
  ),
  incomplete: route(
    'Pending or incomplete report',
    'police',
    'Missing evidence supplied',
    'Compare the latest official status with any request for information. Pending alone does not explain the cause.',
    'Ask the Passport Office which office needs a response and whether a document or address detail is missing.',
    'Prepare only the evidence requested in the notice and confirm the official delivery channel.',
  ),
  adverse: route(
    'Report marked adverse',
    'police',
    'Re-verification requested',
    'Check that the official status explicitly says adverse. Do not infer it from delay.',
    'Ask the Passport Office for the reason and compare it with your records.',
    'Confirm what clarification is needed and whether to request re-verification.',
  ),
  appointment: route(
    'Change a passport centre appointment',
    'booking',
    'Appointment changed on portal',
    'Check your existing centre, date and booking receipt privately.',
    'Review the current change options on Passport Seva. Do not assume a new slot is available.',
    'Check for an updated confirmation and compare the date and centre before travelling.',
  ),
};
const scopes = {
  police: [
    'India · Passport Office verification guidance',
    'www.passportindia.gov.in',
    '/psp/faqPoliceVerification',
  ],
  booking: [
    'India · Passport Seva centre bookings',
    'www.passportindia.gov.in',
    '/psp/FaqFeePayment',
  ],
  help: [
    'India · Passport Seva grievance service',
    'www.passportindia.gov.in',
    '/psp/RegisterFeedbackGrievance',
  ],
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
    const [jurisdiction, host, pathname] = scopes[scope];
    const history = versions.map((v, i) => {
      const url = new URL(safeHttpUrl(v.url));
      url.hash = '';
      if (
        url.origin !== 'https://' + host ||
        url.pathname !== pathname ||
        url.search ||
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
        (v.published && versions[i - 1]?.published > v.published) ||
        v.published > v.checked.slice(0, 10) ||
        Date.parse(v.checked) > now
      )
        flags.add('conflicting');
      if (now - Date.parse(v.checked) >= 30 * 86400000) flags.add('stale');
      if (!v.published || !v.effective) flags.add('dates incomplete');
      return { ...v, flags: [...flags] };
    });
    return { id, scope, jurisdiction, history, latest: history.at(-1) };
  });
}
export function selectRecords(records, path) {
  return paths[path].scopes
    .map((scope) => records.find((r) => r.scope === scope))
    .filter(Boolean);
}
export function timeline(entries, actions) {
  if (!Array.isArray(entries) || entries.length > 30) throw Error();
  const unique = new Set();
  return entries
    .map(({ date, action }) => {
      if (
        !day(date) ||
        date > new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10) ||
        !actions.includes(action) ||
        unique.has(date + action)
      )
        throw Error();
      unique.add(date + action);
      return { date, action };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function restore(raw, key, { tasks, actions }) {
  const d = JSON.parse(raw);
  if (
    d.key !== key ||
    !Array.isArray(d.checks) ||
    d.checks.length !== tasks.length ||
    d.checks.some((x) => typeof x !== 'boolean')
  )
    throw Error();
  return {
    checks: d.checks,
    entries: timeline(d.entries, actions),
  };
}
