import { safeHttpUrl } from '../../utils/safeContent';

export const concepts = {
  name: 'Name',
  birth: 'Date of birth',
  address: 'Address',
};
const offices = {
  eci: [
    'Election Commission of India',
    'India · National elections registration',
    'voters.eci.gov.in',
    'cdn.s3waas.gov.in',
  ],
  uidai: [
    'Unique Identification Authority of India',
    'India · Agency-specific Aadhaar services',
    'old.uidai.gov.in',
    'uidai.gov.in',
  ],
};
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const validDate = (value) =>
  text(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().replace('.000Z', 'Z') === value;
function official(value, host) {
  if (!text(value) || !safeHttpUrl(value)) return false;
  const url = new URL(value);
  return url.origin === 'https://' + host && !url.username && !url.password;
}

export function registry(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid registry');
  const seen = new Set();
  const groups = new Map();
  for (const row of rows) {
    const {
      office,
      id,
      title,
      url,
      amendment,
      date,
      basis,
      checked,
      status,
      version,
      note,
      fields,
    } = row;
    if (!Object.hasOwn(offices, office)) throw Error('Unknown jurisdiction');
    const [authority, jurisdiction, host, archive] = offices[office];
    const key = office + '/' + id;
    if (
      ![id, title, basis, note].every(text) ||
      !/^[a-z0-9-]+$/.test(id) ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      ![
        'verified',
        'unverified',
        'unavailable',
        'conflicting',
        'incomplete',
        'superseded',
      ].includes(status) ||
      !official(url, host) ||
      !official(amendment, archive) ||
      !validDate(date + 'T00:00:00Z') ||
      !validDate(checked) ||
      Date.parse(date) > Date.parse(checked) ||
      Date.parse(checked) > now ||
      !Object.keys(fields).length ||
      Object.entries(fields).some(
        ([concept, pair]) =>
          !Object.hasOwn(concepts, concept) ||
          !Array.isArray(pair) ||
          pair.length !== 2 ||
          !pair.every(text),
      )
    )
      throw Error('Invalid source or field');
    const identity = new URL(url).pathname + ':' + office + ':' + version;
    const history = groups.get(key) || [];
    if (seen.has(identity) || history.some((item) => item.version === version))
      throw Error('Duplicate revision');
    seen.add(identity);
    history.push({ ...row, key, authority, jurisdiction });
    groups.set(key, history);
  }
  return Array.from(groups.values(), (history) => {
    history.sort((a, b) => b.version - a.version);
    const [latest, ...prior] = history;
    if (history.some((row, i) => i && row.checked > history[i - 1].checked))
      throw Error('Invalid revision order');
    const warnings = [];
    if (latest.status !== 'verified') warnings.push(latest.status);
    if (now - Date.parse(latest.checked) > 90 * 86400000)
      warnings.push('stale');
    if (Object.keys(latest.fields).length < Object.keys(concepts).length)
      warnings.push('incomplete');
    return { ...latest, prior, warnings: [...new Set(warnings)] };
  });
}
