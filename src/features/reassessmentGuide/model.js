import { safeHttpUrl } from '../../utils/safeContent';
const hosts = {
  ndmc: ['ndmc.gov.in', 'www.ndmc.gov.in'],
  bmc: ['portal.mcgm.gov.in', 'www.mcgm.gov.in'],
};
const text = (v) => typeof v === 'string' && v.trim().length > 0;
export const day = (v) =>
  text(v) &&
  /^\d{4}-\d\d-\d\d$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().startsWith(v);
export const fy = (y) => y + '–' + String(y + 1).slice(-2);
export function parse(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid archive');
  const groups = new Map();
  for (const row of rows) {
    const { body, year, version, schedule } = row;
    if (
      !Object.hasOwn(hosts, body) ||
      !Number.isInteger(year) ||
      year < 2000 ||
      year > 2099 ||
      !Number.isInteger(version) ||
      version < 1 ||
      ![row.name, row.scope, row.unit].every(text) ||
      !row.channels.length
    )
      throw Error('Invalid annual record');
    function source(s) {
      if (
        !text(s.title) ||
        !text(s.checked) ||
        !Number.isFinite(Date.parse(s.checked)) ||
        new Date(s.checked).toISOString().replace('.000Z', 'Z') !== s.checked ||
        Date.parse(s.checked) > now ||
        ![s.published, s.effective].every((d) => d === null || day(d)) ||
        s.published > s.checked ||
        (s.url !== null &&
          !hosts[body].some((h) =>
            safeHttpUrl(s.url).startsWith('https://' + h + '/'),
          ))
      )
        throw Error('Invalid municipal source');
      return { ...s, stale: now - Date.parse(s.checked) > 90 * 86400000 };
    }
    function guidance(s) {
      if (!text(s.detail)) throw Error('Missing guidance');
      return source(s);
    }
    if (
      schedule !== null &&
      (body !== 'ndmc' ||
        schedule.effective !== year + '-04-01' ||
        schedule.until !== year + 1 + '-03-31' ||
        !Array.isArray(schedule.rates) ||
        schedule.rates.length !== 3 ||
        !schedule.rates.every((v) => Number.isInteger(v) && v >= 0 && v <= 100))
    )
      throw Error('Invalid bands');
    const key = body + year;
    const versions = groups.get(key) || [];
    if (versions.some((v) => v.version === version))
      throw Error('Conflicting versions');
    versions.push({
      ...row,
      channels: row.channels.map(guidance),
      schedule: schedule && source(schedule),
      rebate: row.rebate && guidance(row.rebate),
      due: row.due && guidance(row.due),
    });
    groups.set(key, versions);
  }
  return Array.from(groups.values(), (versions) => {
    const [current, ...prior] = versions.sort((a, b) => b.version - a.version);
    return { ...current, prior };
  });
}
export const available = (s) => Boolean(s?.url && !s.stale);
export const selectYear = (rows, body, year) =>
  rows.find((r) => r.body === body && r.year === year);
export function amount(raw) {
  return typeof raw === 'string' && /^(0|[1-9]\d{0,8})$/.test(raw)
    ? Number(raw)
    : null;
}
function tax(value, [a, b, c]) {
  return (
    (Math.min(value, 1000000) * a +
      Math.max(0, Math.min(value - 1000000, 1000000)) * b +
      Math.max(0, value - 2000000) * c) /
    100
  );
}
export function compare(row, oldValue, newValue, use, changed) {
  const before = amount(oldValue),
    after = amount(newValue);
  if (before === null || after === null) return null;
  const result = { difference: after - before };
  if (
    row.body !== 'ndmc' ||
    !available(row.schedule) ||
    use !== 'single' ||
    changed
  )
    return result;
  return {
    ...result,
    previous: tax(before, row.schedule.rates),
    revised: tax(after, row.schedule.rates),
  };
}
