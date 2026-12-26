import { safeHttpUrl } from '../../utils/safeContent';

const series = new Map([
  ['cpi', 'All India Consumer Price Index (CPI)'],
  ['infrastructure', 'Review Report on Infrastructure Sector Performance'],
]);
export const issuer = 'Ministry of Statistics and Programme Implementation (MoSPI)';
export const jurisdiction = 'India · National releases only';
const statuses = ['verified', 'unverified', 'incomplete', 'conflicting', 'unavailable', 'superseded'];
const text = value => typeof value === 'string' && !!value.trim();
const day = value => text(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

function validateSources(items, calendar, now) {
  const seen = new Set();
  return items.map((item, i) => {
    const url = new URL(safeHttpUrl(item.url));
    url.hash = '';
    const date = calendar ? item.effective : item.published;
    const previous = items[i - 1];
    if (url.origin !== 'https://mospi.gov.in' || url.username || url.password ||
        !url.pathname.startsWith('/sites/default/files/') || !url.pathname.endsWith('.pdf') || url.search ||
        !text(item.title) || !text(item.note) || !statuses.includes(item.status) ||
        !day(date) || !Number.isFinite(Date.parse(item.checked)) ||
        new Date(item.checked).toISOString().replace('.000Z', 'Z') !== item.checked ||
        item.checked.slice(0, 10) < date || Date.parse(item.checked) > now ||
        (calendar && (!day(item.expected) || !Number.isSafeInteger(item.page) || item.page < 1)) ||
        (!calendar && !['provisional', 'revised', 'final'].includes(item.edition)) ||
        (previous && date < (calendar ? previous.effective : previous.published)))
      throw Error('Invalid source metadata');
    const key = decodeURIComponent(url.href) + '/' + date;
    if (seen.has(key)) throw Error('Duplicate source version');
    seen.add(key);
    const flags = new Set();
    if (item.status !== 'verified') flags.add(item.status);
    if (now - Date.parse(item.checked) >= 90 * 86400000) flags.add('stale');
    return { ...item, flags };
  });
}

export function indexReleases(rows, now = Date.now()) {
  if (!Array.isArray(rows)) throw Error('Invalid catalogue');
  const seen = new Set();
  const today = new Date(now + 19800000).toISOString().slice(0, 10);
  return rows.map(row => {
    if (!series.has(row.dataset) || row.scope !== 'in-mospi' || !text(row.period) ||
        !day(row.period + '-01') || !Array.isArray(row.schedule) || !row.schedule.length ||
        !Array.isArray(row.publications)) throw Error('Invalid dataset or jurisdiction');
    const id = [row.scope, row.dataset, row.period].join('/');
    if (seen.has(id)) throw Error('Duplicate reporting period');
    seen.add(id);
    const schedule = validateSources(row.schedule, true, now);
    const publications = validateSources(row.publications, false, now);
    for (const versions of [schedule, publications]) {
      versions.forEach((item, i) => {
        if (!i) return;
        const prior = versions[i - 1];
        if (item.effective ? item.effective === prior.effective :
          (item.published === prior.published || (prior.edition === 'final' && item.edition === 'provisional'))) {
          prior.flags.add('conflicting');
          item.flags.add('conflicting');
        } else if (!item.flags.size) prior.flags.add('superseded');
      });
    }
    const expected = schedule.at(-1).expected;
    const needsReview = [...schedule, ...publications].some(item =>
      [...item.flags].some(flag => flag !== 'superseded')) ||
      [schedule.at(-1), publications.at(-1)].some(item => item?.flags.has('superseded'));
    const missing = !publications.length && today > expected;
    let result = 'Scheduled · no link indexed yet';
    if (needsReview) result = 'Source review required';
    else if (missing) result = 'Missing from index · check publisher';
    else if (publications.length) {
      const first = publications[0].published;
      result = first === expected ? 'First release dated as scheduled' :
        first < expected ? 'First release dated before schedule' : 'First release dated after schedule';
    }
    return { id, name: series.get(row.dataset), period: row.period, expected, result,
      followUp: missing || needsReview, schedule, publications };
  }).sort((a, b) => a.expected.localeCompare(b.expected) || a.id.localeCompare(b.id));
}

export const tasks = [
  'Match the series, reporting month and responsible ministry.',
  'Check the schedule and look for revised dates or a matching publication.',
  'Keep a dated copy of the source for follow-up.',
  'Ask the publisher for clarification if a link remains missing.',
];

export function draftKey(record) {
  return 'release-review/v1/' + record.id + '/' +
    [...record.schedule, ...record.publications].map(s => [s.expected || s.published, s.checked].join(':')).join('/');
}

export function readDraft(raw) {
  const checks = JSON.parse(raw);
  if (!Array.isArray(checks) || checks.length !== tasks.length || !checks.every(c => typeof c === 'boolean'))
    throw Error('Invalid review');
  return checks;
}
