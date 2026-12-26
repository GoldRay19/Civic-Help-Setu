export const areas = {
  IN: 'India',
  ML: 'Meghalaya',
  'ML-EKH': 'East Khasi Hills, Meghalaya',
  'ML-WGH': 'West Garo Hills, Meghalaya',
  'JK-J': 'Jammu division, J&K',
  'JK-J-J': 'Jammu district, J&K',
  'JK-J-S': 'Samba district, J&K',
};
export const districts = ['ML-EKH', 'ML-WGH', 'JK-J-J', 'JK-J-S'];
const hosts = [
  'mausam.imd.gov.in',
  'sachet.ndma.gov.in',
  'meghalaya.gov.in',
  'newsonair.gov.in',
];
export function day(s) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
export function parse(rows) {
  if (!Array.isArray(rows)) throw Error('Invalid index');
  const seen = new Map();
  for (const r of rows) {
    const u = new URL(r.url);
    const previous = seen.get(r.id);
    if (
      !r.id?.trim() ||
      !r.authority?.trim() ||
      !Object.hasOwn(areas, r.area) ||
      u.protocol !== 'https:' ||
      !hosts.includes(u.host) ||
      u.username ||
      u.password ||
      !['Closure', 'Reopening', 'Advisory', 'Warning system'].includes(
        r.kind,
      ) ||
      ![
        'issued',
        'corrected',
        'cancelled',
        'superseded',
        'conflicting',
        'unavailable',
      ].includes(r.status) ||
      ![r.published, r.effective].every((d) => d === null || day(d)) ||
      !day(r.checked.slice(0, 10)) ||
      !/^.{10}T\d\d:\d\d:\d\dZ$/.test(r.checked) ||
      !Number.isFinite(Date.parse(r.checked)) ||
      (r.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)) ||
      !Array.isArray(r.summary) ||
      r.summary.length !== 2 ||
      r.summary.some((t) => !t.trim()) ||
      r.version !== (previous?.version ?? 0) + 1 ||
      (previous &&
        (['area', 'kind', 'schoolId'].some((k) => previous[k] !== r[k]) ||
          previous.published > r.published))
    )
      throw Error('Check source and revisions');
    seen.set(r.id, r);
  }
  return [...seen.values()]
    .sort((a, b) => (b.published || '').localeCompare(a.published || ''))
    .map((r) => ({ ...r, history: rows.filter((x) => x.id === r.id) }));
}
export function matches(r, { district, authority, from, to }) {
  return (
    (!district ||
      r.area === 'IN' ||
      district === r.area ||
      district.startsWith(r.area + '-')) &&
    (!authority || r.history.some((v) => v.authority === authority)) &&
    r.history.some(
      (v) =>
        (!from && !to) ||
        (v.published &&
          (!from || v.published >= from) &&
          (!to || v.published <= to)),
    )
  );
}
export function stale(r, now = Date.now()) {
  const age = now - Date.parse(r.checked);
  return age < 0 || age >= 30 * 86400000;
}
