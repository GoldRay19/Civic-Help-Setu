export const DOMESTIC_WORKER_SOURCE_CHECKED_AT = '2026-12-28';

export const INDIA_STATES_AND_UTS = Object.freeze([
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
]);

const STATE_STATUS_OVERRIDES = Object.freeze({
  'Maharashtra': {
    status: 'registration-portal-published',
    statusLabel: 'Dedicated board and online registration route published',
    summary: 'The Maharashtra Domestic Workers Welfare Board Act, 2008 and State Labour Department portal identify a State board and an online registration process. The current portal displays eligibility and benefit information.',
    registrationUrl: 'https://mahakamgar.maharashtra.gov.in/Site/1757/Domestic-Workers',
    sources: [
      { title: 'Maharashtra Labour Department — Domestic Workers', url: 'https://mahakamgar.maharashtra.gov.in/Site/1757/Domestic-Workers' },
      { title: 'Maharashtra State Domestic Workers Welfare Board — establishment notification', url: 'https://labour.maharashtra.gov.in/en/labour/publication/gr/notification-dated-23082011-domestic-workers-welfare-board-rules-act-2008' },
      { title: 'Maharashtra Domestic Workers Welfare Board Act, 2008', url: 'https://old-lj.maharashtra.gov.in/Site/Upload/Acts/Mah_Act_No_1_of_2009_13-03-2026.pdf' },
    ],
    caution: 'The current portal and older Rules contain differing contribution / fee descriptions. Do not rely on an amount copied from an old document; confirm the current fee, contribution and application route with the Board before payment.',
  },
  'Tamil Nadu': {
    status: 'registration-portal-published',
    statusLabel: 'Dedicated board and online registration route published',
    summary: 'Tamil Nadu has a Domestic Workers Social Security and Welfare Scheme and a Domestic Workers Welfare Board. The current Unorganised Workers Welfare Boards portal lists Domestic Work as an occupation and exposes new-member registration.',
    registrationUrl: 'https://www.tnuwwb.tn.gov.in/',
    sources: [
      { title: 'Tamil Nadu Unorganised Workers Welfare Boards — registration portal', url: 'https://www.tnuwwb.tn.gov.in/applications/register' },
      { title: 'Tamil Nadu Domestic Workers Social Security and Welfare Scheme', url: 'https://www.tnlegalservices.tn.gov.in/welfare_schemes_GOs/12.%20No.II%282%29%20LE%20515%20%28d-4%29%2020008.pdf' },
      { title: 'Tamil Nadu Labour Department — Citizens Charter / Domestic Workers Welfare Board', url: 'https://www.labour.tn.gov.in/pdf/Citizens-Charter-2022.pdf' },
    ],
    caution: 'The portal is live and lists domestic work, but current eligibility, documents, fee, renewal, benefits and district intake must be confirmed in the latest portal instructions or with the Assistant Commissioner of Labour (Social Security Scheme).',
  },
  'Chhattisgarh': {
    status: 'welfare-schemes-listed',
    statusLabel: 'Domestic-worker-related welfare schemes listed; registration route needs confirmation',
    summary: 'A Chhattisgarh district-government Labour Department page lists schemes for domestic women workers under unorganised-worker welfare. This does not by itself confirm current district registration intake or every benefit’s availability.',
    registrationUrl: 'https://manendragarh-chirmiri-bharatpur.cg.gov.in/en/labour-department/',
    sources: [
      { title: 'Chhattisgarh district government — Labour Department schemes', url: 'https://manendragarh-chirmiri-bharatpur.cg.gov.in/en/labour-department/' },
    ],
    caution: 'Contact the District Labour Office / State Social Security Board to confirm whether new domestic-worker registrations are being accepted, the applicable board, documents, fees and current benefit conditions.',
  },
  'Kerala': {
    status: 'no-dedicated-route-verified',
    statusLabel: 'No dedicated operational registration route verified by this guide',
    summary: 'The Kerala Law Reforms Commission hosts a Domestic Workers (Regulation and Welfare) Bill, 2021. A Bill document is not proof that an Act commenced or that a Board / registration service is operational. The Labour Commissionerate welfare-board list reviewed does not list a dedicated domestic-worker board.',
    registrationUrl: 'https://lc.kerala.gov.in/en/welfare',
    sources: [
      { title: 'Kerala Law Reforms Commission — Domestic Workers (Regulation and Welfare) Bill, 2021', url: 'https://www.lawreformscommission.kerala.gov.in/images/pdf/domestic_workersbill.pdf' },
      { title: 'Kerala Labour Commissionerate — Welfare Boards list', url: 'https://lc.kerala.gov.in/en/welfare' },
    ],
    caution: 'Do not rely on the 2021 Bill as enacted law. Confirm the latest legal position and any district / general unorganised-worker service with the Kerala Labour Commissionerate.',
  },
});

export const DOMESTIC_WORKER_STATES = Object.freeze(
  INDIA_STATES_AND_UTS.map((name) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name,
    ...(STATE_STATUS_OVERRIDES[name] || {
      status: 'not-verified',
      statusLabel: 'Dedicated domestic-worker mechanism not verified by this guide',
      summary: 'This guide has not verified a current dedicated domestic-worker welfare board, scheme or registration portal for this State / UT. This is not a finding that no scheme exists.',
      registrationUrl: 'https://igod.gov.in/',
      sources: [{ title: 'Integrated Government Online Directory — select the State / UT Labour Department', url: 'https://igod.gov.in/' }],
      caution: 'Use the official government directory to locate the State / UT Labour Department, then ask the District Labour Officer about domestic-worker registration and social-security schemes. Confirm whether a general unorganised-worker board accepts domestic workers.',
    }),
  }))
);

export const DOMESTIC_WORKER_OFFICIAL_SOURCES = Object.freeze([
  {
    checkedAt: DOMESTIC_WORKER_SOURCE_CHECKED_AT,
    id: 'eshram-portal',
    title: 'e-Shram — National Database of Unorganised Workers',
    url: 'https://eshram.gov.in/',
    summary: 'Central registration portal. Domestic workers are included in the intended unorganised-worker database; e-Shram registration is separate from State welfare-board membership.',
  },
  {
    checkedAt: DOMESTIC_WORKER_SOURCE_CHECKED_AT,
    id: 'eshram-objectives',
    title: 'e-Shram — objectives and eligibility',
    url: 'https://www.eshram.gov.in/e-shram-objectives',
    summary: 'Lists domestic workers among the target occupations and explains the age / social-security eligibility conditions and documents required.',
  },
  {
    checkedAt: DOMESTIC_WORKER_SOURCE_CHECKED_AT,
    id: 'eshram-faq',
    title: 'e-Shram — official FAQs',
    url: 'https://www.eshram.gov.in/faqs',
    summary: 'Explains free registration, CSC assisted registration, current service scope, eligibility, UAN and helpdesk.',
  },
  {
    checkedAt: DOMESTIC_WORKER_SOURCE_CHECKED_AT,
    id: 'eshram-helpdesk',
    title: 'e-Shram — helpdesk and grievance support',
    url: 'https://eshram.gov.in/helpdesk',
    summary: 'National helpdesk 14434 / 18008896811, available 9:00 a.m. to 6:00 p.m. daily, including Sundays.',
  },
  {
    checkedAt: DOMESTIC_WORKER_SOURCE_CHECKED_AT,
    id: 'social-security-code',
    title: 'Code on Social Security, 2020 — commencement notification',
    url: 'https://www.labour.gov.in/sites/default/files/e-_noti-ss.pdf',
    summary: 'Gazette notification S.O. 5319(E), 21 November 2025, bringing the listed provisions of the Code into force.',
  },
  {
    checkedAt: DOMESTIC_WORKER_SOURCE_CHECKED_AT,
    id: 'social-security-code-text',
    title: 'Code on Social Security, 2020 — official text',
    url: 'https://labour.gov.in/sites/default/files/ss_code_gazette.pdf',
    summary: 'Central social-security framework; State schemes, rules, eligibility and operational access must still be checked with the relevant government.',
  },
  {
    checkedAt: DOMESTIC_WORKER_SOURCE_CHECKED_AT,
    id: 'government-directory',
    title: 'Integrated Government Online Directory (IGOD)',
    url: 'https://igod.gov.in/',
    summary: 'Official directory for locating State / UT government departments and district-level offices.',
  },
]);

export const WORKER_REGISTRATION_PREPARATION = Object.freeze([
  'Confirm whether you need central e-Shram registration, a State domestic-worker welfare-board registration, or both. They are different services.',
  'Use the official e-Shram portal or a Common Service Centre / State Seva Kendra for assisted registration; the national portal states that registration is free.',
  'Check the current eligibility rules before starting. The e-Shram portal describes eligibility for unorganised workers aged 16 years or older who are not covered by EPFO / ESIC or a Government-funded NPS arrangement.',
  'The e-Shram portal lists Aadhaar, an Aadhaar-linked mobile number and bank account details as registration inputs. Enter these only on the official portal or an authorised assisted-registration channel, never in this guide.',
  'For a State welfare board, check the State-specific age, residence, work proof, contribution, renewal and benefit rules; do not assume the e-Shram card automatically enrolls you in a State board.',
  'Ask for an official acknowledgement and keep the registration number / card privately. Do not share it with an unverified agent or employer.',
]);

export const WORK_AGREEMENT_CHECKLIST = Object.freeze([
  'Write down the household tasks agreed with the employer and any tasks that are outside the agreed role.',
  'Record the agreed working days, start / finish times, breaks and weekly rest arrangement.',
  'Record the wage amount, payment frequency, payment method and any agreed overtime / extra-work payment.',
  'Record leave arrangements, holidays, notice period and how either party can end the arrangement.',
  'For live-in work, record accommodation, meals, privacy, rest periods and the worker’s ability to leave the premises freely.',
  'Keep a private record of wage payments and any changes to the agreed terms.',
  'Do not surrender original identity documents, bank cards, ATM PINs, passwords or control of a mobile phone.',
]);

export const WELFARE_BENEFIT_CATEGORIES = Object.freeze([
  { id: 'accident', title: 'Accident / injury assistance', description: 'Some State welfare-board schemes list accident assistance. Eligibility and claim documents are State-specific.' },
  { id: 'medical', title: 'Medical assistance', description: 'Some State schemes provide medical support for registered members or dependants subject to conditions.' },
  { id: 'maternity', title: 'Maternity assistance', description: 'Where a State board publishes maternity benefits, check current eligibility, limits and claim deadlines.' },
  { id: 'education', title: 'Children’s education assistance', description: 'Some State boards list education support for children of registered workers.' },
  { id: 'funeral', title: 'Funeral / death assistance', description: 'Some State boards list assistance to eligible legal heirs; confirm nomination and documentation requirements.' },
  { id: 'pension', title: 'Pension / old-age support', description: 'Do not assume a domestic-worker-specific pension exists; check the relevant State board and current central schemes.' },
]);

export function getDomesticWorkerState(stateId) {
  return DOMESTIC_WORKER_STATES.find((state) => state.id === stateId) || null;
}

export function filterDomesticWorkerStates(query, status = '') {
  const term = String(query || '').trim().toLowerCase();
  return DOMESTIC_WORKER_STATES.filter((state) => {
    if (status && state.status !== status) return false;
    return !term || [state.name, state.statusLabel, state.summary].join(' ').toLowerCase().includes(term);
  });
}

export function getStateStatusSummary() {
  return DOMESTIC_WORKER_STATES.reduce((summary, state) => {
    summary[state.status] = (summary[state.status] || 0) + 1;
    return summary;
  }, {});
}

export function getEshramBoundaryNotice() {
  return 'e-Shram is a central database / registration channel for unorganised workers, including domestic workers. Registration alone does not guarantee a cash payment or automatic membership in a State domestic-worker welfare board. Check each scheme’s eligibility and enrolment separately.';
}

export function getStateSchemeBoundaryNotice() {
  return 'State board registration, contribution, renewal, residence / age criteria and benefits differ. A State portal listing is evidence that a route is published, not a guarantee that a specific worker qualifies or that every benefit is currently funded.';
}

export function getWorkerSafetyNotice() {
  return 'A domestic worker should not be forced to surrender identity documents, bank cards, PINs or passwords, or be prevented from leaving the workplace. For immediate danger, contact local emergency services; for labour and welfare matters, use the State Labour Department / District Labour Officer.';
}

export function getRegistrationPrivacyNotice() {
  return 'This guide does not collect Aadhaar, bank account, UAN, mobile number, home address, employer identity, identity documents or registration credentials. Complete registration only through the official portal or authorised CSC / SSK.';
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateNonIdentifyingLabourQuery(input) {
  const errors = [];
  const stateId = String(input?.stateId || '').trim();
  const issueType = String(input?.issueType || '').trim();
  const details = String(input?.details || '').trim();
  const date = String(input?.date || '').trim();
  const state = getDomesticWorkerState(stateId);
  const sensitive = [
    /\b(?:aadhaar|uan|epic|bank account|account number|ifsc|mobile number|phone number|employer name|worker name|home address|full address|password|otp)\b/i,
    /\b\d{10,12}\b/,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    /\b[A-Z]{4}0[A-Z0-9]{6}\b/i,
  ];
  if (!state) errors.push('Choose a State / UT.');
  if (!['registration', 'renewal', 'benefit-claim', 'delayed-payment', 'workplace-safety', 'wage-dispute', 'other'].includes(issueType)) errors.push('Choose a supported labour / welfare query type.');
  if (!isValidDate(date)) errors.push('Enter a valid query date.');
  if (details.length < 10 || details.length > 500) errors.push('Describe the issue in 10 to 500 characters.');
  if (sensitive.some((pattern) => pattern.test(details))) errors.push('Remove worker / employer identity, Aadhaar, UAN, bank, phone and address details.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    draft: {
      id: 'domestic-worker-query-' + Date.now(),
      stateId,
      issueType,
      date,
      details,
      status: 'draft-not-submitted',
      notice: 'This non-identifying query draft has not been sent. Submit through the official State Labour Department / District Labour Officer channel.',
    },
  };
}

export function getStateSourceFreshness(source, now = Date.now()) {
  if (!source?.url || !source?.checkedAt) return { status: 'unknown', label: 'Source check date unavailable' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'unknown', label: 'Source check date invalid' };
  if (now - checked > 365 * 86400000) return { status: 'stale', label: 'Recheck current State notice' };
  return { status: 'recent', label: 'Official source checked recently; confirm current intake' };
}
