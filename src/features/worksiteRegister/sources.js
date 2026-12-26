import { DEFAULT_STALENESS_DAYS } from '../../data/publicWorksTrackerData.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

export const areas = ['Delhi', 'Maharashtra', 'Other state or UT'];
export const works = ['Road or footpath', 'Water or drainage', 'Public building', 'Other infrastructure'];
export const offices = ['Local body', 'State or UT department', 'Central department', 'Unsure'];

// Page updates and our review dates do not establish the effective date of any rule.
const directory = [
  {
    jurisdiction: 'Delhi', work: 'Road or footpath', office: 'State or UT department',
    title: 'Roads with PWD', authority: 'Public Works Department, Government of NCT of Delhi',
    url: 'https://pwd.delhi.gov.in/pwd/roads-pwd', updated: '2026-12-21', checked: '2026-12-26',
    guidance: 'Check the road list before directing a correction to Delhi PWD. If the road is missing, confirm the maintaining agency from the project notice.',
  },
  {
    jurisdiction: 'Delhi', office: 'State or UT department',
    title: 'Delhi PWD office, works and complaint links', authority: 'Public Works Department, Government of NCT of Delhi',
    url: 'https://pwd.delhi.gov.in/pwd/latest-events', updated: '2026-12-21', checked: '2026-12-26',
    guidance: 'For a Delhi PWD work, use Locate Office or Works (Projects) Details to check the division. The directory also lists PWD SEWA and complaint status.',
  },
  {
    jurisdiction: 'Maharashtra', title: 'Aaple Sarkar grievance portal',
    authority: 'Government of Maharashtra', url: 'https://grievances.maharashtra.gov.in/en/',
    updated: '2026-12-26', checked: '2026-12-26',
    guidance: 'Check that the office appears in the portal. Use the district category for local office issues. For an existing grievance, review the tracking, reminder and escalation options there.',
  },
  {
    jurisdiction: 'India', office: 'Central department', title: 'CPGRAMS',
    authority: 'Department of Administrative Reforms and Public Grievances',
    url: 'https://pgportal.gov.in/', updated: '2026-12-24', checked: '2026-12-26',
    guidance: 'For service delivery grievances, check the exclusions and department before reporting. After closure, a poor feedback rating enables the appeal option. Use a separate channel for RTI requests.',
  },
];

export function routesFor(site) {
  if (site.office === 'Unsure') return [];
  return directory.filter(route =>
    (route.office ? route.office === site.office : site.office !== 'Central department') &&
    (route.jurisdiction === 'India' || route.jurisdiction === site.area) &&
    (!route.work || route.work === site.work));
}

export function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
}

export function governmentLink(value) {
  const url = safeHttpUrl(value);
  if (!url || url.length > 500 || /[?#%\\\s]/.test(value)) return '';
  const { protocol, hostname, port } = new URL(url);
  return protocol === 'https:' && !port && /\.(gov|nic)\.in$/.test(hostname) ? url : '';
}

export function sourceDetails(source, today) {
  const flags = [];
  if (!source.url || source.availability === 'Unavailable') flags.push('Unavailable');
  if (source.availability === 'Conflicting') flags.push('Conflicting information');
  if (!validDate(source.checked) || source.checked > today) flags.push('Check date unknown');
  else if (Date.parse(today) - Date.parse(source.checked) > DEFAULT_STALENESS_DAYS * 86400000) flags.push('Stale source');
  if (source.effective > today) flags.push('Future effective date');
  return [
    source.authority, source.jurisdiction,
    'Published ' + (source.published || 'unknown'), 'Effective ' + (source.effective || 'unknown'),
    source.updated && 'Page updated ' + source.updated,
    'Last checked ' + (source.checked || 'unknown'),
    flags.length && flags.join(' · ') + ' — confirm with the issuing office',
  ].filter(Boolean).join(' · ');
}
