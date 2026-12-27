import { safeHttpUrl } from '../../utils/safeContent';
const commonActions = [
  'Public record checked',
  'Zone compared',
  'Office contacted',
  'Receipt obtained',
  'Correction requested',
];
export const paths = {
  mcd: {
    title: 'MCD · Missing survey entry',
    actions: [...commonActions, 'Omission query prepared'],
    scopes: ['missed', 'scheme'],
    tasks: [
      'Confirm the market and ward fall under MCD. Check the local survey date and zone map.',
      'Compare the survey acknowledgement privately. Identify whether the entry is missing or incorrect.',
      'Confirm the applicable portal or committee hearing, evidence list and closing date with MCD.',
      'Optional · Retain a redacted notice or survey receipt.',
      'Optional · Keep the response and correction reference.',
    ],
  },
  ndmc: {
    title: 'NDMC · Survey objection and committee review',
    actions: [...commonActions, 'Hearing details requested'],
    scopes: ['survey', 'minutes', 'scheme'],
    tasks: [
      'Match the NDMC zone, survey year and published list version.',
      'Write down the disputed field, correction requested and supporting record privately.',
      'Ask the committee for its current hearing notice, delivery instructions and acknowledgement process.',
      'Optional · Keep a redacted copy of your own entry.',
      'Optional · Compare the corrected list with the committee decision.',
    ],
  },
  allotment: {
    title: 'NDMC · Check a draw or allotment list',
    actions: [...commonActions, 'Order requested'],
    scopes: ['draw', 'scheme'],
    tasks: [
      'Match the market, zone and category on the latest signed list.',
      'Identify the stage. A waiting list records pending entries. A draw selects among applicants. Check separately for a final site order.',
      'Confirm the space reference, conditions and any review route with the issuing office.',
      'Optional · Retain the published draw reference privately.',
      'Optional · Save an acknowledgement of any discrepancy report.',
    ],
  },
};
const scopes = {
  missed: ['Delhi · MCD survey service', 'mcdonline.nic.in'],
  scheme: ['Delhi · territory-wide scheme', 'mcdonline.nic.in'],
  survey: ['New Delhi · NDMC survey', 'ndmc.gov.in'],
  minutes: ['New Delhi · NDMC committee', 'www.ndmc.gov.in'],
  draw: ['New Delhi · NDMC draw history', 'www.ndmc.gov.in'],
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
