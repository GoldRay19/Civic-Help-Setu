import { safeHttpUrl } from '../../utils/safeContent';
const hosts = {
  Maharashtra: [
    'aaplesarkar.mahaonline.gov.in',
    'lj.maharashtra.gov.in',
    'pune.gov.in',
  ],
  Odisha: [
    'ortpsa.odisha.gov.in',
    'edistrict.odisha.gov.in',
    'khordha.odisha.gov.in',
  ],
};
const text = (value) => typeof value === 'string' && value.trim();
export function validate(rows) {
  if (!Array.isArray(rows)) throw Error('Missing records');
  const seen = new Set();
  for (const row of rows) {
    if (
      !Object.hasOwn(hosts, row?.state) ||
      !['Income', 'Residence'].includes(row.group) ||
      ![
        row.department,
        row.name,
        row.timeline,
        row.officer,
        row.first,
        row.next,
        row.remedy,
        row.documents,
      ].every(text) ||
      !Array.isArray(row.references) ||
      !row.references.length
    )
      throw Error('Incomplete service');
    const key = row.state + row.group;
    if (seen.has(key)) throw Error('Duplicate service');
    seen.add(key);
    for (const ref of row.references) {
      const url = safeHttpUrl(ref?.url);
      if (
        !url ||
        !hosts[row.state].some(
          (host) => new URL(url).origin === 'https://' + host,
        ) ||
        !text(ref.title) ||
        !['verified', 'unavailable', 'unverified'].includes(ref.status) ||
        !Number.isFinite(Date.parse(ref.checked)) ||
        new Date(ref.checked).toISOString().slice(0, 10) !== ref.checked
      )
        throw Error('Invalid source');
    }
  }
  return rows;
}
export function health(ref, now = Date.now()) {
  if (ref.status !== 'verified') return ref.status;
  const age = now - Date.parse(ref.checked);
  return age < 0 ? 'unverified' : age >= 90 * 86400000 ? 'stale' : 'checked';
}
