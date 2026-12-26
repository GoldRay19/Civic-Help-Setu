import { safeHttpUrl } from '../../../utils/safeContent';

const offices = {
  kargil: {
    authority: 'Administration of Union Territory of Ladakh',
    scope: 'District · Kargil, Ladakh',
    host: 'ladakh.gov.in',
    link: 'https://grievance.ladakh.gov.in/',
    action: 'Ladakh grievance portal · Report a district market concern',
  },
  djb: {
    authority: 'Delhi Jal Board',
    scope: 'Water agency · Delhi',
    host: 'delhijalboard.delhi.gov.in',
    link: 'https://delhijalboard.delhi.gov.in/sites/default/files/inline-files/sap_2026.pdf#page=7',
    action:
      'Delhi Jal Board · Check water complaint instructions on page 7 (PDF)',
  },
  fssai: {
    authority: 'Food Safety and Standards Authority of India',
    scope: 'National · India',
    host: 'fssai.gov.in',
    link: 'https://foscos.fssai.gov.in/consumergrievance/general-information',
    action: 'Food Safety Connect · Check a licence or raise a food concern',
  },
};
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const valid = (v) =>
  text(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().replace('.000Z', 'Z') === v;
export function indexRecords(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid index');
  const groups = new Map(),
    sources = new Map();
  for (const r of rows) {
    const {
      id,
      office,
      title,
      url,
      version,
      date,
      basis,
      checked,
      status,
      summary,
      note,
    } = r;
    if (!Object.hasOwn(offices, office)) throw Error('Unknown jurisdiction');
    const owner = offices[office];
    if (
      ![id, title, url, summary, note].every(text) ||
      !/^[a-z0-9-]+$/.test(id) ||
      !safeHttpUrl(url).startsWith('https://' + owner.host + '/') ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      !['Published', 'Report dated'].includes(basis) ||
      !valid(date + 'T00:00:00Z') ||
      !valid(checked) ||
      Date.parse(date) > Date.parse(checked) ||
      Date.parse(checked) > now ||
      ![
        'verified',
        'unverified',
        'unavailable',
        'conflicting',
        'incomplete',
        'superseded',
      ].includes(status)
    )
      throw Error('Invalid market source');
    const previous = groups.get(id) || [];
    const key = safeHttpUrl(url).split('#')[0] + '|' + date;
    if (
      (sources.has(key) && sources.get(key) !== id) ||
      previous.some((p) => p.version === version || p.office !== office)
    )
      throw Error('Duplicate or mismatched source');
    sources.set(key, id);
    previous.push({ ...r, ...owner });
    groups.set(id, previous);
  }
  return Array.from(groups.values(), (versions) => {
    versions.sort((a, b) => b.version - a.version);
    if (versions.some((r, i) => i && r.checked > versions[i - 1].checked))
      throw Error('Invalid review order');
    const [latest, ...prior] = versions;
    const flags = latest.status === 'verified' ? [] : [latest.status];
    if (now - Date.parse(latest.checked) > 90 * 86400000) flags.push('stale');
    return { ...latest, flags, prior };
  });
}
