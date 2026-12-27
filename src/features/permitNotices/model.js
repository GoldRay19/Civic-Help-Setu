import { safeHttpUrl } from '../../utils/safeContent';
const commonActions = [
  'Public record checked',
  'Condition compared',
  'Office contacted',
  'Receipt obtained',
  'Correction requested',
];
export const paths = {
  punjab: {
    actions: [...commonActions, 'Objection prepared'],
    title: 'Punjab · Check a proposed rule and invitation',
    scopes: ['amendment', 'archive'],
    tasks: [
      'Find the latest invitation and any correction. Keep its reference and publication date.',
      'Check the affected area, clause and proposed extraction conditions.',
      'Verify the recipient, submission method, format and closing time in that invitation. If missing, ask the authority before sending anything.',
      'Optional · Keep a redacted extract supporting your concern.',
      'Optional · Retain delivery proof and any reply.',
    ],
  },
  goa: {
    actions: [...commonActions, 'Appeal prepared'],
    title: 'Goa · Review a permit decision and appeal route',
    scopes: ['conditions', 'appeal'],
    tasks: [
      'Identify the issuing Ground Water Officer and dated decision or action.',
      'Compare the area, permitted use, volume, duration and later orders where recorded. Mark gaps for clarification.',
      'Confirm the current appeal procedure, timing and required evidence with the department.',
      'Optional · Retain a public extract of the affected condition.',
      'Optional · Keep a dated receipt privately.',
    ],
  },
};
const scopes = {
  amendment: ['Punjab · state authority notice', 'pwrda.punjab.gov.in'],
  archive: ['Punjab · historical draft', 'punjab.gov.in'],
  conditions: ['Goa · state legislation', 'goawrd.gov.in'],
  appeal: ['Goa · departmental appeal route', 'goawrd.gov.in'],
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
