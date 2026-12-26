export const services = [
  'Blankets',
  'Warm clothing',
  'Drinking water',
  'Toilets',
  'Step-free entrance',
  'Accessible toilet',
  'Lift',
  'Mobility assistance',
];
export const authorities = {
  delhi: {
    name: 'Delhi Urban Shelter Improvement Board',
    districts: ['North Delhi', 'Central Delhi'],
    checked: '2026-12-26',
    phone: '14461',
    label: 'Shelter outreach and complaints',
    url: 'https://delhishelterboard.in/main/wp-content/uploads/2026/11/D-636-Winter-Action-Plan-2026-27.pdf',
    edition: 'Winter action plan 2026–27',
  },
  chd: {
    name: 'Municipal Corporation Chandigarh',
    districts: ['Chandigarh'],
    checked: '2026-12-26',
    phone: '0172-2787200',
    label: 'Municipal complaints and feedback',
    url: 'https://www.chdpr.gov.in/cadmin/uploads/filemanagers/Main_Directory_2026_-_Full_Combined_Dir.pdf#page=85',
    edition: 'Chandigarh directory 2026, page 85',
  },
};
export function day(s) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
export function parse(rows) {
  if (!Array.isArray(rows)) throw Error('Invalid directory');
  const ids = new Set(),
    places = new Set();
  for (const r of rows) {
    const place = r.district + ':' + r.name.trim().toLowerCase();
    if (
      !r.id?.trim() ||
      ids.has(r.id) ||
      places.has(place) ||
      !r.name.trim() ||
      !r.hi.trim() ||
      !authorities[r.owner]?.districts.includes(r.district) ||
      !r.history?.length ||
      (r.capacity !== null && (!Number.isInteger(r.capacity) || r.capacity < 1))
    )
      throw Error('Invalid or duplicate shelter');
    ids.add(r.id);
    places.add(place);
    let last = '';
    for (const n of r.history) {
      const u = new URL(n.url);
      if (
        u.protocol !== 'https:' ||
        u.username ||
        u.password ||
        u.host !==
          (r.owner === 'chd' ? 'chdpr.gov.in' : 'delhishelterboard.in') ||
        !day(n.checked) ||
        n.checked < last ||
        ![n.published, n.start, n.end].every((d) => d === null || day(d)) ||
        n.published > n.checked ||
        (n.end && (!n.start || n.end < n.start)) ||
        ![
          'review',
          'opening',
          'extension',
          'closure',
          'conflict',
          'unavailable',
        ].includes(n.type) ||
        (['opening', 'extension', 'closure'].includes(n.type) && !n.start) ||
        (n.features !== undefined &&
          (!Array.isArray(n.features) ||
            n.features.some((f) => !services.includes(f)))) ||
        !n.note.trim()
      )
        throw Error('Invalid notice');
      last = n.checked;
    }
  }
  return rows;
}
export function filter(rows, owner, district) {
  return rows.filter(
    (r) =>
      (!owner || r.owner === owner) && (!district || r.district === district),
  );
}
export function stale(
  checked,
  today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10),
) {
  return (
    !day(checked) ||
    today < checked ||
    Date.parse(today) - Date.parse(checked) >= 7 * 86400000
  );
}
export function status(
  n,
  today = new Date(Date.now() + 19800000).toISOString().slice(0, 10),
) {
  if (n.type === 'unavailable') return 'Source unavailable';
  if (n.type === 'conflict') return 'Conflicting information — verify directly';
  if (stale(n.checked, today)) return 'Stale — check again before travel';
  if (!n.start) return 'Opening dates unconfirmed';
  if (today < n.start) return 'Future notice';
  if (n.end && today > n.end) return 'Published period ended';
  if (n.type === 'closure') return 'Closure notice in effect';
  if (!n.end) return 'End date unconfirmed';
  return 'Within published period — confirm admission';
}
