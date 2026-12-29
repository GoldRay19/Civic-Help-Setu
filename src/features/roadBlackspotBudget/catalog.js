import { validDate } from '../roadSafetyAudit/catalog.js';

export const JURISDICTIONS = { 'IN-JK': 'Jammu and Kashmir', 'IN-KL': 'Kerala', 'IN-JH': 'Jharkhand', IN: 'India · national highways' };
export const AUTHORITIES = { nhai: 'National Highways Authority of India', morth: 'Ministry of Road Transport and Highways', 'jh-roads': 'Government of Jharkhand · Road Division Koderma' };
const HOSTS = { nhai: ['nhai.gov.in'], morth: ['www.pib.gov.in', 'morth.nic.in'], 'jh-roads': ['www.jharkhand.gov.in'] };
export const KINDS = { estimate: 'Tender estimate', sanction: 'Sanctioned amount', expenditure: 'Expenditure', 'financial-progress': 'Reported financial progress', outcome: 'Published outcome snapshot' };
export const REVIEW_REASONS = ['broken-source', 'conflicting-value', 'wrong-jurisdiction', 'outdated-record'];
export const REVIEW_STATES = ['pending', 'needs-clarification', 'reviewed', 'dismissed'];
export const STALE_DAYS = 90;
export const CHECKED = '2026-12-29';

export const PROJECTS = [
  { id: 'samba-package-5', jurisdiction: 'IN-JK', locality: 'Samba', name: 'NH-44 blackspot rectification · Package 5' },
  { id: 'trivandrum-package-7', jurisdiction: 'IN-KL', locality: 'PIU Trivandrum', name: 'Short-term blackspot rectification · Package 7' },
  { id: 'national-snapshot', jurisdiction: 'IN', locality: 'National highways', name: 'National rectification snapshot' },
  { id: 'koderma-road-division', jurisdiction: 'IN-JH', locality: 'Koderma', name: 'Temporary blackspot rectification · Road Division Koderma' },
];

export const SOURCES = [
  { id: 'samba-rfp', authority: 'nhai', jurisdiction: 'IN-JK', title: 'NHAI notice inviting bid, Samba Package 5',
    url: 'https://nhai.gov.in/nhai/sites/default/files/2020/RFP_111.pdf#page=4', published: '2021-04-16', checked: CHECKED, locator: 'Notice inviting bid, page 4' },
  { id: 'kerala-bid', authority: 'nhai', jurisdiction: 'IN-KL', title: 'NHAI financial bid proforma, Kerala Package 7',
    url: 'https://nhai.gov.in/nhai/sites/default/files/2020/Vol-2-Finacial-Bid_1.pdf#page=1', published: null, checked: CHECKED, locator: 'Page 1, estimated cost column' },
  { id: 'national-pib', authority: 'morth', jurisdiction: 'IN', title: 'MoRTH / PIB · Reduction in Number of Black Spots',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2110971&lang=2&reg=48', published: '2025-03-12', checked: CHECKED, locator: 'Written reply reported 12 March 2025' },
  { id: 'jh-koderma-progress', authority: 'jh-roads', jurisdiction: 'IN-JH', title: 'Jharkhand road works progress · February 2022',
    url: 'https://www.jharkhand.gov.in/Home/ViewDoc?id=D023DO00623032022113234382#page=67', published: null, checked: CHECKED,
    locator: 'Page 67, Road Division Koderma, row 17', period: 'February 2022' },
];

// Estimates are historical tender figures, never actual expenditure or sanctions.
export const RECORDS = [
  { id: 'samba-estimate-v1', projectId: 'samba-package-5', sourceId: 'samba-rfp', jurisdiction: 'IN-JK', kind: 'estimate',
    version: 1, supersedes: null, date: '2021-04-16', rupees: 921400000, counts: null },
  { id: 'trivandrum-estimate-v1', projectId: 'trivandrum-package-7', sourceId: 'kerala-bid', jurisdiction: 'IN-KL', kind: 'estimate',
    version: 1, supersedes: null, date: null, rupees: 31202324, counts: null },
  { id: 'national-outcome-v1', projectId: 'national-snapshot', sourceId: 'national-pib', jurisdiction: 'IN', kind: 'outcome',
    version: 1, supersedes: null, date: '2025-03-12', rupees: null, counts: { identified: 13795, longTermRectified: 5036 } },
  { id: 'koderma-sanction-v1', projectId: 'koderma-road-division', sourceId: 'jh-koderma-progress', jurisdiction: 'IN-JH', kind: 'sanction',
    version: 1, supersedes: null, date: '2021-10-08', rupees: 1000000, counts: null },
  { id: 'koderma-progress-v1', projectId: 'koderma-road-division', sourceId: 'jh-koderma-progress', jurisdiction: 'IN-JH', kind: 'financial-progress',
    version: 1, supersedes: null, date: null, rupees: 546400, counts: null },
  { id: 'koderma-outcome-v1', projectId: 'koderma-road-division', sourceId: 'jh-koderma-progress', jurisdiction: 'IN-JH', kind: 'outcome',
    version: 1, supersedes: null, date: null, rupees: null, counts: { physicalPercent: 100 } },
];

export function officialSourceUrl(source) {
  try {
    const url = new URL(source.url);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      HOSTS[source.authority]?.includes(url.hostname) ? url.href : '';
  } catch { return ''; }
}

const idOk = value => typeof value === 'string' && /^[a-z][a-z0-9-]{2,79}$/.test(value);
const amountOk = value => Number.isSafeInteger(value) && value >= 0;
const outcomeOk = counts => counts && (Object.hasOwn(counts, 'physicalPercent')
  ? amountOk(counts.physicalPercent) && counts.physicalPercent <= 100 && !Object.hasOwn(counts, 'identified') && !Object.hasOwn(counts, 'longTermRectified')
  : amountOk(counts.identified) && amountOk(counts.longTermRectified) && counts.longTermRectified <= counts.identified);
const labelOk = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 250;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Invalid rows are withheld. Conflicting rows remain visible only as disputed records.
export function indexCatalog({ projects = PROJECTS, sources = SOURCES, records = RECORDS } = {}) {
  const issues = [];
  const unique = (items, label) => {
    const map = new Map();
    const conflicts = new Set();
    for (const item of items) {
      if (!item || !idOk(item.id)) { issues.push('Invalid ' + label + ' ID'); continue; }
      if (map.has(item.id) && !same(map.get(item.id), item)) { conflicts.add(item.id); issues.push('Conflicting ' + label + ': ' + item.id); }
      else if (map.has(item.id)) issues.push('Duplicate ' + label + ': ' + item.id);
      else map.set(item.id, item);
    }
    return { map, conflicts };
  };
  const p = unique(projects, 'project');
  const s = unique(sources, 'source');
  const r = unique(records, 'record');
  const rows = [];
  for (const record of r.map.values()) {
    const project = p.map.get(record.projectId);
    const source = s.map.get(record.sourceId);
    const previous = r.map.get(record.supersedes);
    const valid = project && source && labelOk(project.name) && labelOk(project.locality) && labelOk(source.title) &&
      labelOk(source.locator) && !p.conflicts.has(project.id) && !s.conflicts.has(source.id) &&
      Object.hasOwn(JURISDICTIONS, record.jurisdiction) && project.jurisdiction === record.jurisdiction &&
      source.jurisdiction === record.jurisdiction && officialSourceUrl(source) &&
      validDate(source.checked) && (source.published == null || (validDate(source.published) && source.published <= source.checked)) &&
      (record.date == null || (validDate(record.date) && record.date <= source.checked)) && Object.hasOwn(KINDS, record.kind) &&
      Number.isSafeInteger(record.version) && record.version > 0 &&
      (record.version === 1 ? record.supersedes == null : previous && previous.projectId === record.projectId &&
        previous.kind === record.kind && previous.version === record.version - 1) &&
      (record.kind === 'outcome' ? record.rupees == null && outcomeOk(record.counts) :
        amountOk(record.rupees) && record.counts == null);
    if (!valid) { issues.push('Invalid record: ' + record.id); continue; }
    rows.push({ ...record, project, source, conflicting: r.conflicts.has(record.id) });
  }
  const keys = new Map();
  const successors = new Map();
  for (const row of rows) {
    const key = [row.projectId, row.kind, row.date || 'unknown', row.version].join('|');
    const group = keys.get(key) || [];
    group.push(row); keys.set(key, group);
    if (row.supersedes) {
      const versions = successors.get(row.supersedes) || [];
      versions.push(row); successors.set(row.supersedes, versions);
    }
  }
  for (const group of keys.values()) if (group.length > 1) {
    group.forEach(row => { row.conflicting = true; });
    issues.push('Conflicting record versions: ' + group.map(row => row.id).join(', '));
  }
  for (const [previousId, versions] of successors) {
    const previous = rows.find(row => row.id === previousId);
    if (previous) previous.superseded = true;
    if (versions.length > 1) {
      versions.forEach(row => { row.conflicting = true; });
      issues.push('Multiple versions supersede ' + previousId);
    }
  }
  return { rows: rows.sort((a, b) => a.id.localeCompare(b.id)), issues };
}

export function freshness(checked, today) {
  if (!validDate(checked) || !validDate(today) || checked > today) return 'unverified';
  return (Date.parse(today) - Date.parse(checked)) / 86400000 > STALE_DAYS ? 'stale' : 'dated';
}

export function filterRows(rows, { jurisdiction = '', locality = '', kind = '', query = '' } = {}) {
  const term = String(query).trim().toLowerCase();
  return rows.filter(row => (!jurisdiction || row.jurisdiction === jurisdiction) && (!locality || row.project.locality === locality) && (!kind || row.kind === kind) &&
    (!term || [row.project.name, row.project.locality, JURISDICTIONS[row.jurisdiction], KINDS[row.kind],
      AUTHORITIES[row.source.authority]].join(' ').toLowerCase().includes(term)))
    .sort((a, b) => a.project.name.localeCompare(b.project.name) || (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id));
}

export function formatRupees(value) {
  return amountOk(value) ? '₹' + new Intl.NumberFormat('en-IN').format(value) : 'Unavailable';
}
