export const regions = {
  delhi: {
    city: 'Delhi',
    district: 'All Delhi districts',
    authority: 'Delhi Disaster Management Authority',
    host: 'ddma.delhi.gov.in',
  },
  od: {
    city: 'Dhenkanal',
    district: 'Dhenkanal, Odisha',
    authority: 'Dhenkanal district administration',
    host: 'dhenkanal.odisha.gov.in',
  },
  jammu: {
    city: 'Jammu',
    district: 'Jammu, J&K',
    authority: 'Jammu Municipal Corporation',
    host: 'jmc.jk.gov.in',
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
  if (!Array.isArray(rows)) throw Error('Invalid index');
  const seen = new Set();
  for (const r of rows) {
    const region = regions[r.region];
    if (
      !region ||
      !r.id?.trim() ||
      seen.has(r.id) ||
      !r.ward.trim() ||
      !['Plan', 'Cooling station'].includes(r.kind) ||
      !Array.isArray(r.history) ||
      !r.history.length
    )
      throw Error('Invalid record');
    seen.add(r.id);
    let last = '';
    for (const v of r.history) {
      const u = new URL(v.url);
      if (
        [v.phase, v.survey].some(
          (link) => link !== undefined && new URL(link).origin !== u.origin,
        ) ||
        u.protocol !== 'https:' ||
        u.host !== region.host ||
        u.username ||
        u.password ||
        !day(v.checked) ||
        v.checked < last ||
        ![v.published, v.start, v.end].every((d) => d === null || day(d)) ||
        v.published > v.checked ||
        (v.end && (!v.start || v.start > v.end)) ||
        ![
          'published',
          'amended',
          'cancelled',
          'conflict',
          'unavailable',
        ].includes(v.state) ||
        !v.title.trim() ||
        !Array.isArray(v.summary) ||
        v.summary.length !== 2 ||
        v.summary.some((t) => !t.trim()) ||
        (r.kind === 'Cooling station' &&
          (v.designated !== true ||
            ['hours', 'access', 'water'].some(
              (k) => v[k] !== null && !v[k]?.trim(),
            )))
      )
        throw Error('Invalid source');
      last = v.checked;
    }
  }
  return rows;
}
export function matches(r, filters) {
  return Object.entries(filters).every(
    ([key, value]) => !value || (regions[r.region][key] ?? r[key]) === value,
  );
}
export function flags(
  kind,
  v,
  today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10),
) {
  const days = (Date.parse(today) - Date.parse(v.checked)) / 86400000;
  const warnings = [];
  if (['conflict', 'cancelled', 'unavailable'].includes(v.state))
    warnings.push(
      {
        conflict: 'Conflicting records',
        cancelled: 'Service cancelled',
        unavailable: 'Source unavailable',
      }[v.state],
    );
  if (days < 0 || days >= (kind === 'Plan' ? 90 : 7))
    warnings.push('Stale — verify again');
  if (v.start && today < v.start) warnings.push('Future period');
  if (v.end && today > v.end) warnings.push('Period ended');
  if (!v.start || !v.end) warnings.push('Operating period unconfirmed');
  return warnings;
}
