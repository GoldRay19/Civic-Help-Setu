import { safeHttpUrl } from '../../utils/safeContent';
export const parameters = {
  ph: 'pH (unitless)',
  conductivity: 'Electrical conductivity (µS/cm)',
};
const text = (v) => typeof v === 'string' && v.trim().length > 0;
export const day = (v) =>
  text(v) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
const unique = (arr) => Array.isArray(arr) && new Set(arr).size === arr.length;
export function validate(data, now = Date.now()) {
  const { lakes, sources } = data;
  const known = (id) => text(id) && Object.hasOwn(sources, id);
  if (!known('grievance') || !unique(lakes.map((l) => l.id)))
    throw Error('Duplicate or missing records');
  for (const [key, s] of Object.entries(sources)) {
    if (
      !text(s.title) ||
      !text(s.checked) ||
      !Number.isFinite(Date.parse(s.checked)) ||
      new Date(s.checked).toISOString().replace('.000Z', 'Z') !== s.checked ||
      Date.parse(s.checked) > now ||
      (s.date !== null && (!day(s.date) || s.date > s.checked)) ||
      (s.url !== null &&
        (key === 'grievance'
          ? s.url !== 'https://ipgrs.karnataka.gov.in/'
          : !safeHttpUrl(s.url).startsWith(
              'https://www.greentribunal.gov.in/',
            )))
    )
      throw Error('Invalid citation');
  }
  for (const l of lakes) {
    if (
      ![l.id, l.name, l.reference, l.basin].every(text) ||
      !known(l.source) ||
      l.jurisdiction !== 'Bengaluru, Karnataka' ||
      l.authority !== 'Bangalore Development Authority' ||
      !unique(l.periods) ||
      !l.periods.every((p) => day(p + '-01'))
    )
      throw Error('Invalid jurisdiction or period');
    if (
      !unique(l.points.map((p) => p.point + '|' + p.start)) ||
      l.points.some(
        (p) =>
          !known(p.source) ||
          !text(p.point) ||
          !day(p.start) ||
          !day(p.end) ||
          p.start > p.end ||
          !l.periods.includes(p.start.slice(0, 7)) ||
          !Object.keys(p.values).length ||
          Object.entries(p.values).some(
            ([key, v]) =>
              !Object.hasOwn(parameters, key) ||
              !Number.isFinite(v) ||
              v < 0 ||
              (key === 'ph' && v > 14),
          ),
      )
    )
      throw Error('Invalid sample');
    if (
      l.phases.some(
        (p) =>
          !day(p.date) || !known(p.source) || !text(p.title) || !text(p.detail),
      )
    )
      throw Error('Invalid phase');
    if (
      !unique(l.documents.map((d) => d.kind + ':' + d.version)) ||
      l.documents.some(
        (d) =>
          ![
            'Notice',
            'Response',
            'Target',
            'Approved plan',
            'Completion',
            'Tender',
            'Work order',
          ].includes(d.kind) ||
          !Number.isInteger(d.version) ||
          d.version < 1 ||
          !day(d.date) ||
          !known(d.source) ||
          !text(d.detail),
      )
    )
      throw Error('Conflicting versions');
  }
  return data;
}
export function matches(lakes, q) {
  const terms = q.toLowerCase().trim().split(/\s+/);
  return lakes.filter((l) =>
    terms.every((t) =>
      [l.name, l.authority, l.basin, l.reference, l.jurisdiction]
        .join(' ')
        .toLowerCase()
        .includes(t),
    ),
  );
}
export function missing(l) {
  return l.periods.filter(
    (period) => !l.points.some((p) => p.start.startsWith(period)),
  );
}
export function csv(l, sources) {
  const rows = [
    [
      'Lake',
      'Point',
      'From',
      'To',
      'Lab',
      'Parameter and unit',
      'Result',
      'Source',
      'Checked',
    ],
  ];
  for (const p of l.points)
    for (const [key, value] of Object.entries(p.values))
      rows.push([
        l.name,
        p.point,
        p.start,
        p.end,
        p.lab || 'Unavailable',
        parameters[key],
        value,
        sources[p.source].url || 'Unavailable',
        sources[p.source].checked,
      ]);
  return rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[=+@-]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n');
}
