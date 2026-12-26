import { safeHttpUrl } from '../../utils/safeContent';

const hosts = {
  India: ['www.fssai.gov.in'],
  Delhi: [
    'www.greentribunal.gov.in',
    'mcdonline.nic.in',
    'www.dpcc.delhigovt.nic.in',
  ],
  Maharashtra: [
    'www.greentribunal.gov.in',
    'kolhapur.gov.in',
    'www.mpcb.gov.in',
  ],
};
const kinds = [
  'Animal health',
  'Food safety',
  'Waste treatment',
  'Permission',
  'Inspection',
  'Operating notice',
  'Corrective follow-up',
];
const text = (v) => typeof v === 'string' && v.trim().length > 0;
export const day = (v) =>
  text(v) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
export function parse({ sources, facilities }, now = Date.now()) {
  const index = {};
  for (const [key, s] of Object.entries(sources)) {
    if (
      !Object.hasOwn(hosts, s.scope) ||
      !text(s.title) ||
      !text(s.checked) ||
      !Number.isFinite(Date.parse(s.checked)) ||
      new Date(s.checked).toISOString().replace('.000Z', 'Z') !== s.checked ||
      Date.parse(s.checked) > now ||
      [s.dated, s.published, s.effective].some((d) => d !== null && !day(d)) ||
      s.published > s.checked ||
      s.dated > s.checked
    )
      throw Error('Invalid source date or authority');
    const url = safeHttpUrl(s.url);
    const available =
      !!url &&
      hosts[s.scope].some((host) => url.startsWith('https://' + host + '/')) &&
      s.broken !== true;
    index[key] = {
      ...s,
      url: available ? url : null,
      stale: now - Date.parse(s.checked) > 90 * 86400000,
    };
  }
  if (
    !Array.isArray(facilities) ||
    new Set(facilities.map((f) => f.id)).size !== facilities.length
  )
    throw Error('Duplicate facility');
  const rows = facilities.map((f) => {
    if (
      ![f.id, f.authority, f.department, f.name].every(text) ||
      !['Delhi', 'Maharashtra'].includes(f.scope) ||
      [f.metadata, f.sanitation, f.environment].some(
        (k) => index[k]?.scope !== f.scope,
      ) ||
      !Array.isArray(f.years) ||
      !f.years.length ||
      !f.years.every(
        (y) =>
          Number.isInteger(y) &&
          y >= 1900 &&
          y <= new Date(now).getUTCFullYear(),
      ) ||
      !f.records.length
    )
      throw Error('Invalid jurisdiction or facility');
    const groups = new Map();
    for (const r of f.records) {
      const source = index[r.ref];
      if (
        !source ||
        source.scope !==
          (['Animal health', 'Food safety'].includes(r.kind)
            ? 'India'
            : f.scope) ||
        !kinds.includes(r.kind) ||
        ![r.id, r.en, r.hi].every(text) ||
        !Number.isInteger(r.version) ||
        r.version < 1 ||
        (r.date === null
          ? r.kind === 'Inspection'
          : !day(r.date) || r.date > source.checked)
      )
        throw Error('Invalid record');
      const list = groups.get(r.id) || [];
      if (list.some((old) => old.version === r.version || old.kind !== r.kind))
        throw Error('Conflicting revision');
      list.push(r);
      groups.set(r.id, list);
    }
    const records = Array.from(groups.values(), (list) => {
      const [latest, ...history] = list.sort((a, b) => b.version - a.version);
      return { ...latest, history };
    });
    const gaps = f.years.filter(
      (y) =>
        !records.some(
          (r) => r.kind === 'Inspection' && r.date.startsWith(y + '-'),
        ),
    );
    return { ...f, records, gaps };
  });
  return { sources: index, facilities: rows };
}
export function filter(rows, query) {
  return rows.filter((f) =>
    [f.name, f.authority, f.department, f.scope]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
}
