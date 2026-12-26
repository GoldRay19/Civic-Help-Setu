import { parseIsoDate } from './engine';
import { STALE_THRESHOLD_DAYS } from './catalog';

const scopes = new Map([
  ['nmpa', {
    authority: 'New Mangalore Port Authority · Mechanical Engineering Department',
    jurisdiction: 'Agency only · New Mangalore Port, Karnataka, India',
    origin: 'https://newmangaloreport.gov.in',
    directory: 'https://newmangaloreport.gov.in/index.php/tenders',
  }],
]);
const statuses = ['verified', 'unverified', 'unavailable', 'conflicting', 'incomplete', 'superseded'];
const nonempty = value => typeof value === 'string' && !!value.trim();
const validDay = value => {
  const parsed = parseIsoDate(value);
  return parsed !== null && new Date(parsed).toISOString().slice(0, 10) === value;
};
const validTime = value => nonempty(value) && validDay(value.slice(0, 10)) &&
  /^\d{4}-\d\d-\d\d ([01]\d|2[0-3]):[0-5]\d$/.test(value);

export function buildMonitor(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid index');
  const groups = new Map();
  const links = new Set();
  for (const row of rows) {
    const scope = scopes.get(row.scope);
    const url = new URL(row.url);
    url.hash = '';
    if (!scope || url.origin !== scope.origin || url.username || url.password || url.search ||
        !url.pathname.endsWith('.pdf') || !statuses.includes(row.status) ||
        ![row.subject, row.reference, row.review].every(nonempty) ||
        !Number.isSafeInteger(row.version) || row.version < 1 ||
        !validDay(row.enquiry) || !validDay(row.issued) || row.issued < row.enquiry ||
        !nonempty(row.checked) || !Number.isFinite(Date.parse(row.checked)) ||
        new Date(row.checked).toISOString() !== row.checked.replace(/Z$/, '.000Z') ||
        row.checked.slice(0, 10) < row.issued || Date.parse(row.checked) > now ||
        [row.previous, row.closing, row.opening].some(t => t != null && !validTime(t)))
      throw Error('Invalid authority or notice');
    const key = row.scope + '/' + row.reference.trim().toUpperCase();
    const group = groups.get(key) || { ...scope, key, subject: row.subject, enquiry: row.enquiry, versions: [] };
    if (group.subject !== row.subject || group.enquiry !== row.enquiry) throw Error('Tender mismatch');
    const link = decodeURIComponent(url.href);
    if (links.has(link) || group.versions.some(v => v.version === row.version)) throw Error('Duplicate amendment');
    links.add(link);
    group.versions.push({ ...row });
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    const versions = group.versions.sort((a, b) => a.version - b.version);
    versions.forEach((row, i) => {
      const prior = versions[i - 1];
      const flags = new Set(row.status === 'verified' ? [] : [row.status]);
      if (![row.previous, row.closing, row.opening].every(Boolean) || row.version !== i + 1)
        flags.add('incomplete');
      if ((prior && (prior.issued > row.issued || (prior.closing && row.previous && prior.closing !== row.previous))) ||
          (row.opening && row.closing && row.opening < row.closing)) flags.add('conflicting');
      if (now - Date.parse(row.checked) >= STALE_THRESHOLD_DAYS * 86400000) flags.add('stale');
      if (flags.has('conflicting') && prior) prior.flags.add('conflicting');
      if (!flags.size && prior?.closing && prior.closing === row.previous && row.version === prior.version + 1)
        prior.flags.add('superseded');
      row.flags = flags;
      row.change = 'Change unknown';
      if (row.previous && row.closing) {
        if (row.previous === row.closing) row.change = 'Closing unchanged';
        else row.change = row.closing > row.previous ? 'Deadline extended' : 'Earlier closing';
      }
    });
  }
  return [...groups.values()];
}

export const tasks = [
  'Match the tender reference, work and issuing office.',
  'Compare each previous and revised closing time with the signed notices.',
  'Check the agency portal for later changes and confirm the opening separately.',
  'Keep a dated copy of any clarification from the authority.',
];

export function draftKey(group) {
  return 'tender-monitor/v1/' + group.key + '/' + group.versions.map(v => v.version + '-' + v.checked).join('/');
}

export function restoreChecks(raw) {
  const checks = JSON.parse(raw);
  if (!Array.isArray(checks) || checks.some(i => !Number.isInteger(i) || i < 0 || i >= tasks.length) ||
      new Set(checks).size !== checks.length) throw Error('Invalid checklist');
  return checks;
}
