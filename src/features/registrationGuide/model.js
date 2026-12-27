import { safeHttpUrl } from '../../utils/safeContent';
const commonActions = [
  'Register search requested',
  'Registrar contacted',
  'Evidence list checked',
  'Receipt obtained',
  'Reply received',
];
function route(title, scopes, action, tasks) {
  return {
    title,
    scopes,
    actions: [...commonActions, action],
    tasks: [
      ...tasks,
      'Optional · Keep a dated copy of the office instructions privately.',
      'Optional · Retain the acknowledgement and reply privately.',
    ],
  };
}
export const paths = {
  search: route(
    'India · Unsure whether registered',
    ['act'],
    'Extract requested',
    [
      'Identify the local registration area where the event occurred.',
      'Ask the registrar to search the register and explain the result.',
      'If an entry exists, ask for an extract or correction. Otherwise confirm the delayed-entry route.',
    ],
  ),
  delay: route(
    'India · Delayed first registration',
    ['act', 'amendment'],
    'Permission enquired about',
    [
      'Confirm the event has no existing entry and check the local reporting period.',
      'Check the delay band with the registrar. Ask which event evidence, declaration or permission is required.',
      'Confirm the authorised decision maker, prescribed fee and official receipt process.',
    ],
  ),
  correction: route(
    'India · Correct an existing entry',
    ['act'],
    'Correction evidence compared',
    [
      'Identify the office holding the original register.',
      'Compare the disputed field with the original event report and earlier supporting evidence privately.',
      'Ask the registrar which proof is accepted under your state rules and how to request a corrected extract.',
    ],
  ),
  keralaDelay: route(
    'Kerala · Delayed first registration',
    ['local', 'act', 'amendment'],
    'Local office confirmed',
    [
      'Match the event location to its village council, municipality or corporation.',
      'Ask the front office to confirm the delay band and who can authorise the entry.',
      'Verify the local form, event evidence and any necessary order before submitting directly.',
    ],
  ),
  keralaCorrection: route(
    'Kerala · Correct an existing entry',
    ['secretary', 'act'],
    'Local correction requested',
    [
      'Locate the original register and identify its Local Registrar.',
      'Compare the entry with an earlier document. Ask whether a separate procedure applies to this field.',
      'Confirm the required proof, submission route and how to obtain an updated certificate.',
    ],
  ),
};
const scopes = {
  act: ['India · national framework', 'www.indiacode.nic.in'],
  amendment: ['India · delayed registration amendment', 'cgat.gov.in'],
  local: ['Kerala · local reporting offices', 'lsgd.kerala.gov.in'],
  secretary: ['Kerala · local register corrections', 'lsgd.kerala.gov.in'],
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
      if (!day(date) || !actions.includes(action) || unique.has(date + action))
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
