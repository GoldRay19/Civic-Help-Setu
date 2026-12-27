export function day(s) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().startsWith(s)
  );
}
const validAmount = (v) => Number.isFinite(v) && v >= 0;
export function parse({ markets, rows, sources }) {
  if (
    !Array.isArray(rows) ||
    !['auction', 'extension', 'rules', 'terms'].every((k) =>
      Object.hasOwn(sources, k),
    )
  )
    throw Error('Invalid dataset');
  for (const source of Object.values(sources)) {
    const u = new URL(source.url);
    if (
      !['https://indianspices.com', 'https://www.indianspices.com'].includes(
        u.origin,
      ) ||
      u.username ||
      u.password ||
      !source.title.trim() ||
      !source.authority.trim() ||
      !source.jurisdiction.trim() ||
      source.published > source.checked ||
      !day(source.checked) ||
      ![source.published, source.effective].every((d) => d === null || day(d))
    )
      throw Error('Invalid citation');
  }
  const names = new Set();
  for (const m of Object.values(markets)) {
    const id = (m.name.trim() + ':' + m.district.trim()).toLowerCase();
    if (
      names.has(id) ||
      ![m.name, m.district, m.commodity, m.contact, m.days].every((t) =>
        t.trim(),
      ) ||
      !['small', 'large'].includes(m.dataset) ||
      !m.links.includes(m.dataset) ||
      m.links.some((k) => !Object.hasOwn(sources, k))
    )
      throw Error('Duplicate or incomplete market');
    names.add(id);
  }
  const latest = new Map();
  for (const row of rows) {
    const m = markets[row.market];
    const id = JSON.stringify([row.market, row.date, row.grade, row.basis]);
    const prior = latest.get(id);
    if (
      !m ||
      m.dataset !== row.source ||
      !m.links.includes(row.source) ||
      (row.expected != null &&
        (!day(row.expected) || row.expected < row.date)) ||
      !day(row.date) ||
      row.unit !== 'INR/kg' ||
      !row.basis.trim() ||
      !(
        row.grade === null ||
        (row.grade.trim() && row.grade === row.grade.trim())
      ) ||
      !day(row.updated.slice(0, 10)) ||
      !Number.isFinite(Date.parse(row.updated)) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(row.updated) ||
      row.date > row.updated.slice(0, 10) ||
      row.date > sources[row.source].checked ||
      ![
        'published',
        'corrected',
        'conflicting',
        'unavailable',
        'superseded',
      ].includes(row.status) ||
      row.version !== (prior?.version ?? 0) + 1 ||
      (prior && prior.updated > row.updated) ||
      ![row.price, row.arrived, row.sold].every(
        (v) => v === null || validAmount(v),
      ) ||
      (row.arrived !== null && row.sold > row.arrived)
    )
      throw Error('Check market record');
    latest.set(id, {
      ...row,
      ...m,
      id,
      history: [...(prior?.history ?? []), row],
    });
  }
  return {
    sources,
    rows: [...latest.values()].sort(
      (a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name),
    ),
  };
}
export function filter(rows, criteria) {
  return rows.filter((r) =>
    Object.entries(criteria).every(([k, v]) => !v || r[k] === v),
  );
}
export function comparable(a, b) {
  return (
    a.market !== b.market &&
    !!a.grade &&
    ['date', 'commodity', 'grade', 'unit', 'basis'].every(
      (k) => a[k] === b[k],
    ) &&
    [a, b].every(
      (r) =>
        validAmount(r.price) && ['published', 'corrected'].includes(r.status),
    )
  );
}
export function age(
  row,
  today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10),
) {
  return row.date < today
    ? 'Historical · stale for current pricing'
    : row.date === today
      ? 'Dated report · verify before trading'
      : 'Future date · verify';
}
export function csv(rows, sources) {
  const cell = (v) =>
    '"' +
    String(v ?? 'Unreported')
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  return [
    'Market,District,Date,Commodity,Type,Basis,INR per kg,Arrived kg,Sold kg,Status,Period,Version,Updated,Source,Published,Effective,Verified',
    ...rows.map((r) => {
      const s = sources[r.source];
      return [
        r.name,
        r.district,
        r.date,
        r.commodity,
        r.grade,
        r.basis,
        r.price,
        r.arrived,
        r.sold,
        r.status,
        age(r),
        r.version,
        r.updated,
        s.url,
        s.published,
        s.effective,
        s.checked,
      ]
        .map(cell)
        .join(',');
    }),
  ].join('\r\n');
}

export function disclosure(row, source) {
  if (row.expected && (source.published ?? source.checked) > row.expected) {
    return source.published
      ? 'Published after expected date'
      : 'Publication unconfirmed after expected date';
  }
  return source.published
    ? 'Publication recorded'
    : 'Publication date missing · delay unknown';
}
