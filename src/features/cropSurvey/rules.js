const verified = '2026-12-27';
export const national = {
  title: 'PMFBY operational guidelines · §§21.5, 21.6 and 39.4.14',
  authority: 'Ministry of Agriculture and Farmers Welfare',
  jurisdiction: 'India',
  url: 'https://krishi.maharashtra.gov.in/Site/Upload/GR/OG%20titled%20as%20Operational%20Guidelines%20Kharif%2023%20for%20the%20implementation%20of%20PMFBY%20and%20RWBCIS%20From%20Kharif%202023%20onwards-reg%20%282%29.pdf',
  published: '2024-11-06',
  effective: 'Kharif 2023 onwards',
  verified,
  version: 'Kharif 2023',
};
const base = {
  scheme: 'PMFBY',
  jurisdiction: 'Odisha',
  authority: 'Odisha Cooperation Department',
  version: 1,
  verified,
  status: 'reviewed',
  hours: 72,
  districts: { Mayurbhanj: 'AIC of India Ltd', Ganjam: 'Reliance GIC Ltd' },
  evidence: [
    'Enrolment receipt and notified insurance unit checked',
    'Weather event, date, time and affected area recorded privately',
    'If enrolled without a crop loan, check land or tenancy evidence and the self-declaration in place of a sowing certificate',
  ],
};
export default [
  {
    ...base,
    season: 'Kharif 2025',
    years: [2025],
    effective: 'Kharif 2025',
    published: '2025-07-10',
    title: 'Odisha Kharif implementation resolution',
    url: 'https://revenue.odisha.gov.in/sites/default/files/2025-07/7325_1.pdf',
    crops: ['Paddy', 'Groundnut', 'Maize'],
  },
  {
    ...base,
    season: 'Rabi 2025–26',
    years: [2025, 2026],
    effective: 'Rabi 2025–26',
    published: '2025-11-18',
    title: 'Odisha Rabi implementation resolution',
    url: 'https://agri.odisha.gov.in/sites/default/files/2025-11/13407_0.pdf',
    crops: ['Paddy', 'Groundnut', 'Mustard'],
  },
];
