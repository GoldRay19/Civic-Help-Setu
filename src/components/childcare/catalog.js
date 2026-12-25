const archive = 'https://ncpcr.gov.in/public/uploads/';
export const complaint = 'https://ncpcr.gov.in/index_ebaalnidan.php/main/complaint';

export const facilities = [
  {
    id: 'gu', name: 'Gauhati University Day Care Centre', state: 'Assam', district: 'Kamrup Metropolitan',
    authority: 'Gauhati University • Day Care Centre Committee',
    scope: 'Day care restricted to families of university teaching staff, officers, employees, research scholars and visiting faculty.',
    ages: null, capacity: 12, accessibility: null,
    source: 'https://web.gauhati.ac.in/daycare/', checked: '2026-12-24', published: null,
    publisher: 'Gauhati University • day care rules and contact', inspection: null,
  },
  {
    id: 'mechna', name: 'Mechna Anganwadi Centre', state: 'Kerala', district: 'Wayanad',
    authority: null, scope: 'Anganwadi centre recorded in a district visit report.',
    ages: null, capacity: null, accessibility: null,
    source: archive + '165699880162c3cb91cc3b7_ncpcr-campbench-report-held-on-12-07-2019-at-wayanad-kerala.pdf#page=5',
    publisher: 'NCPCR • Wayanad camp report, page 5', checked: '2026-12-24', published: '2019-07-12',
    inspection: {
      finding: 'The report described temporary premises with inadequate lighting and ventilation.',
      action: 'The Commission asked the authority to cover the well and arrange another source of drinking water.',
    },
  },
  {
    id: 'suraram', name: 'Suraram Anganwadi', state: 'Telangana', district: 'Bhadradri Kothagudem',
    authority: null, scope: 'Anganwadi centre recorded in a district visit report.',
    ages: null, capacity: null, accessibility: null,
    source: archive + '165699919462c3cd1a5b669_ncpcr-campbench-report-held-on-23-08-2019-at-khammam-telangana.pdf#page=6',
    publisher: 'NCPCR • camp report, page 6', checked: '2026-12-24', published: '2019-08-23',
    inspection: {
      finding: 'On 22 August 2019 inspectors reported a lack of age-appropriate learning materials and no toilet at the centre.',
      action: 'The report records that the Commission took up the matter.',
    },
  },
];

export const topics = {
  capacity: 'Recheck capacity information',
  access: 'Recheck accessibility information',
  service: 'Recheck service details',
  source: 'Review source link or correction',
};

export function validReport(body) {
  return Boolean(body && Object.keys(body).length === 2 &&
    facilities.some(item => item.id === body.site) &&
    typeof body.topic === 'string' && Object.hasOwn(topics, body.topic));
}

export function freshness(item, now = Date.now()) {
  const age = now - Date.parse(item.checked);
  if (!Number.isFinite(age) || age < 0 || age >= 90 * 86400000) return 'Source review due';
  return item.published ? 'Historical report • current conditions unknown' : 'Publication date unknown • confirm current terms';
}
