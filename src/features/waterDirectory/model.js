import { safeHttpUrl } from '../../utils/safeContent';
export const paths = {
  well: {
    title: 'Goa · Existing borewell registration',
    scopes: ['area', 'registration'],
    tasks: [
      'Identify the public source and responsible body.',
      'Confirm the scheduled area and applicable registration process.',
      'Ask the managing body for a public record or status reference.',
      'Optional · Keep a dated copy of the public record.',
      'Optional · Note any correction request privately.',
    ],
  },
  test: {
    title: 'India · Find a water testing laboratory',
    scopes: ['lab'],
    tasks: [
      'Find a laboratory serving the district.',
      'Confirm collection instructions and available tests.',
      'Match the report date and sample reference to the source.',
      'Optional · Retain a sample receipt.',
      'Optional · Ask the laboratory about unclear results.',
    ],
  },
  tanker: {
    title: 'Delhi Jal Board · Report a tanker quality concern',
    scopes: ['tanker'],
    tasks: [
      'Note the delivery date and general area privately.',
      'Describe what you observed without assuming contamination.',
      'Confirm the supplier and contact the board directly.',
      'Optional · Keep a redacted delivery slip.',
      'Optional · Keep the complaint reference and any test report.',
    ],
  },
};
const scopes = {
  area: ['Goa · state applicability', 'goawrd.gov.in'],
  registration: ['Goa · state service', 'goawrd.gov.in'],
  lab: ['India · national laboratory directory', 'www.ejalshakti.gov.in'],
  tanker: [
    'Delhi · Delhi Jal Board services only',
    'delhijalboard.delhi.gov.in',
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
export const actions = [
  'Public record checked',
  'Delivery observed',
  'Sample submitted',
  'Test report received',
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
export function restore(raw, key, tasks) {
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
    entries: timeline(d.entries),
  };
}
