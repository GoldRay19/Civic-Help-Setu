import { getSourceFreshnessStatus } from '../../services/bocwBenefitReconciliationService.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

const kerala = 'Kerala Labour Welfare Fund Board';
const goa = 'Office of the Commissioner, Labour & Employment, Government of Goa';

// Publication and commencement dates are distinct from the date of our page check.
function page(jurisdiction, authority, title, url, guidance, updated = null) {
  return { jurisdiction, authority, title, url, guidance, published: null, effective: null,
    updated, checked: '2026-12-26', available: true };
}

export const sources = {
  enrolment: page('Kerala', kerala, 'Establishment Enrollment', 'https://labourwelfarefund.in/registration',
    'This form is for an establishment. Ask the employer to check the establishment name and district before seeking a worker record correction.'),
  fund: page('Kerala', kerala, 'About us — contribution to the fund', 'https://labourwelfarefund.in/about_us',
    'The board describes employer and employee contributions. Ask payroll to check which establishment and contribution period were recorded.'),
  faq: page('Kerala', kerala, 'Frequently asked questions', 'https://labourwelfarefund.in/faq',
    'The FAQ describes establishment coverage and district offices for benefit applications. Confirm the current form and submission method with the office.'),
  districts: page('Kerala', kerala, 'Contact us — district offices', 'https://labourwelfarefund.in/contact_us',
    'Find the inspector listed for the relevant district. Ask which office can confirm registration or investigate a missing contribution.'),
  grants: page('Kerala', kerala, 'Benefits — application forms', 'https://labourwelfarefund.in/site/application_scheme',
    'The application list includes high school and higher education grants. Match the form to the scheme named on your application or decision.'),
  portals: page('Goa', goa, 'About Welfare Board', 'https://labour.goa.gov.in/labour-welfare-board/',
    'The department lists separate Worker and Contribution portals. The employer submits half-yearly contributions. Ask payroll which period its remittance covers.'),
  charter: page('Goa', goa, 'Citizen Charter', 'https://labour.goa.gov.in/citizen-charter/',
    'Look under Goa Labour Welfare Board for schemes such as scholarships and assistance with spectacles. The construction worker board has a separate list. Use the office directory to confirm where to request a correction.'),
  service: page('India', 'Department of Administrative Reforms and Public Grievances', 'CPGRAMS — public grievances',
    'https://pgportal.gov.in/', 'For a service delivery issue, first check the department and exclusions on CPGRAMS. After closure, a poor feedback rating enables an appeal on that portal. This process does not decide a board benefit appeal.', '2026-12-24'),
};

export const jurisdictions = {
  Kerala: {
    board: kerala, host: 'labourwelfarefund.in',
    registration: ['enrolment', 'districts'], contribution: ['fund', 'faq', 'districts'], benefit: ['grants', 'faq', 'districts'],
    conflict: 'The contribution rates in the board overview and FAQ disagree. Ask the district office for the dated circular covering your period before relying on a rate.',
  },
  Goa: {
    board: 'Goa Labour Welfare Board', host: 'labour.goa.gov.in',
    registration: ['portals', 'charter'], contribution: ['portals', 'charter'], benefit: ['charter', 'portals'],
  },
};

export function dateOK(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function checkSource(record, scope, today) {
  const url = safeHttpUrl(record?.url);
  const host = scope === 'India' ? 'pgportal.gov.in' : jurisdictions[scope]?.host;
  if (!host || record?.available !== true || typeof record.title !== 'string' || !record.title.trim() ||
      typeof record.authority !== 'string' || !record.authority.trim() ||
      record.jurisdiction !== scope || !url || new URL(url).origin !== 'https://' + host ||
      /[?#]/.test(url)) return 'Unavailable or outside the selected jurisdiction';
  if (!dateOK(today) || !dateOK(record.checked) || record.checked > today ||
      [record.published, record.effective, record.updated].some(d => d != null && !dateOK(d)) ||
      record.published > record.checked || record.updated > record.checked || record.effective > today) {
    return 'Dates need confirmation';
  }
  return getSourceFreshnessStatus(record.checked, today).needsHumanReview ? 'Stale — recheck with the authority' : '';
}

export function references(plan, today, catalogue = sources) {
  if (!Object.hasOwn(jurisdictions, plan.state)) return [];
  const profile = jurisdictions[plan.state];
  return [...profile[plan.topic], 'service'].map(id => {
    const record = catalogue[id];
    const scope = id === 'service' ? 'India' : plan.state;
    const warning = checkSource(record, scope, today);
    if (warning && !warning.startsWith('Stale')) return { id, warning, jurisdiction: scope };
    return { id, ...record, warning };
  });
}

export function provenance(ref) {
  if (!ref.url) return ref.jurisdiction + ' · ' + ref.warning + '. Confirm the current source with the board.';
  return [ref.authority, ref.jurisdiction, 'Published ' + (ref.published || 'unknown'),
    'Effective ' + (ref.effective || 'unknown'), ref.updated && 'Page updated ' + ref.updated,
    'Last verified ' + ref.checked, ref.warning].filter(Boolean).join(' · ');
}
