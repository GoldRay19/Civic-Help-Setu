import { safeHttpUrl } from '../../utils/safeContent';
const domains = {
  'Tamil Nadu': [
    'chengalpattu.nic.in',
    'stationeryprinting.tn.gov.in',
    'www.tnurbantree.tn.gov.in',
  ],
  Maharashtra: ['palghar.gov.in'],
};
const validDate = (value) =>
  typeof value === 'string' &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const text = (value) => typeof value === 'string' && value.trim();
export function validate(rows) {
  if (!Array.isArray(rows)) throw Error('Invalid directory');
  for (const r of rows) {
    if (
      !Object.hasOwn(domains, r?.state) ||
      ![r.previous, r.district].every(text) ||
      !Array.isArray(r.history) ||
      !r.history.length ||
      !Array.isArray(r.offices) ||
      !r.offices.length ||
      r.offices.some((o) => ![o?.place, o?.service, o?.tip].every(text)) ||
      r.history.some((h) => !validDate(h?.date) || h.date > h.checked)
    )
      throw Error('Incomplete district');
    for (const s of [...r.history, ...r.offices, r.fallback]) {
      const url = safeHttpUrl(s?.url);
      if (
        !url ||
        !domains[r.state].some(
          (host) => new URL(url).origin === 'https://' + host,
        ) ||
        !text(s.title) ||
        !validDate(s.checked) ||
        !['verified', 'unavailable', 'unverified'].includes(s.status)
      )
        throw Error('Invalid reference');
    }
  }
  return rows;
}
export function status(s, now = Date.now()) {
  if (s.status !== 'verified') return s.status;
  const age = now - Date.parse(s.checked);
  return age < 0 ? 'unverified' : age >= 90 * 86400000 ? 'stale' : 'checked';
}
export function search(rows, query, state, service) {
  const words = query.trim().toLowerCase().split(/\s+/);
  return rows
    .map((r) => ({
      ...r,
      offices: r.offices.filter((o) => {
        const fields = [
          r.state,
          r.previous,
          r.district,
          o.place,
          o.service,
          o.title,
          o.tip,
        ]
          .join(' ')
          .toLowerCase();
        return (
          (!service || o.service === service) &&
          words.every((w) => fields.includes(w))
        );
      }),
    }))
    .filter((r) => (!state || r.state === state) && r.offices.length);
}
