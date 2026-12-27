import { safeHttpUrl } from '../../utils/safeContent';
const commonActions = [
  'Input rules requested',
  'Observation recorded',
  'Office contacted',
  'Complaint acknowledgement received',
  'Correction requested',
];
const tasks = [
  'Confirm the facility, input list and operating date with the municipality.',
  'Check the sample date, origin and batch against the output in question.',
  'Describe the suspected material, date and general location. Ask the authority to investigate without assuming contamination.',
  'Optional · Keep a redacted receipt or batch label privately.',
  'Optional · Retain the official reply and complaint reference.',
];
export const paths = {
  dadumajra: {
    title: 'Dadumajra · Chandigarh',
    actions: [...commonActions, 'Plant report reviewed'],
    scopes: ['chInput', 'chTest', 'chComplaint'],
    tasks,
  },
  vageesa: {
    title: 'Vageesa Nagar · Chidambaram, Tamil Nadu',
    actions: [...commonActions, 'Municipal sample reviewed'],
    scopes: ['tnInput', 'tnTest', 'tnComplaint'],
    tasks,
  },
};
const scopes = {
  chInput: [
    'Chandigarh · Input and operating record',
    'mcchandigarh.gov.in',
    'Municipal',
  ],
  chTest: [
    'Chandigarh · Plant sample',
    'www.greentribunal.gov.in',
    'UT / NGT filing',
  ],
  chComplaint: [
    'Chandigarh · Pollution complaint',
    'cpcc.chd.gov.in',
    'UT committee',
  ],
  tnInput: [
    'Chidambaram · Input and operating record',
    'www.tnurbantree.tn.gov.in',
    'Municipal',
  ],
  tnTest: [
    'Chidambaram · Municipal sample only',
    'www.greentribunal.gov.in',
    'State / Lab report',
  ],
  tnComplaint: [
    'Tamil Nadu · Pollution complaint',
    'www.tnpcb.gov.in',
    'State board',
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
    const [jurisdiction, host, level] = scopes[scope];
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
        !text(v.checked) ||
        !day(v.checked.slice(0, 10)) ||
        !time(v.checked.slice(11, 16)) ||
        !/^.{10}T.{5}:[0-5]\dZ$/.test(v.checked)
      )
        throw Error('Invalid source');
      urls.set(url.href, id);
      const flags = new Set();
      if (scope.endsWith('Input')) {
        if (
          (v.inputCategory != null && !text(v.inputCategory)) ||
          (v.operatingStatus != null && !text(v.operatingStatus))
        )
          throw Error('Invalid input metadata');
      } else if (v.inputCategory != null || v.operatingStatus != null)
        throw Error('Unexpected input metadata');
      if (scope.endsWith('Test')) {
        if (
          !day(v.sampled) ||
          !Number.isFinite(v.ph) ||
          v.ph < 0 ||
          v.ph > 14 ||
          !url.pathname.includes(
            scope === 'chTest' ? 'CHANDIGARH' : 'TAMIL%20NADU',
          )
        )
          throw Error('Invalid sample');
        if (
          v.sampled > v.checked.slice(0, 10) ||
          (v.published && v.sampled > v.published)
        )
          flags.add('conflicting');
      } else if (v.sampled != null || v.ph != null)
        throw Error('Unexpected sample');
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
    return { id, scope, level, jurisdiction, history, latest: history.at(-1) };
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
