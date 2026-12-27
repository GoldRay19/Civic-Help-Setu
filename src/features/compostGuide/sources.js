const check = {
  version: 1,
  checked: '2026-12-27T06:42:00Z',
  published: null,
  effective: null,
  status: 'verified',
  reviewer: 'Directory editorial review',
};
export default [
  {
    id: 'chd-budget',
    scope: 'chInput',
    versions: [
      {
        ...check,
        authority: 'Municipal Corporation Chandigarh',
        title: 'Municipal budget 2025–26 · solid waste management',
        url: 'https://mcchandigarh.gov.in/upload/mediafiles/638887164963304549budget%202025-2026.pdf#page=74',
        summary:
          'The budget describes wet waste processing at the Dadumajra composting plant, rated for 300 tonnes per day. It reported about 200 tonnes processed daily at that time.',
        inputCategory:
          'Biodegradable wet waste (source-level category only; item-by-item acceptance and public drop-off are unconfirmed).',
        operatingStatus:
          'Historical budget figure · about 200 tonnes/day processed against 300 tonnes/day design capacity (current opening status unconfirmed).',
        note: 'Capacity is a design figure. Ask the corporation about accepted items, packaging and delivery arrangements before travelling.',
      },
    ],
  },
  {
    id: 'chd-quality',
    scope: 'chTest',
    versions: [
      {
        ...check,
        authority:
          'Chandigarh Administration · filing hosted by the National Green Tribunal',
        title: 'Dadumajra compost test · Annexure D, page 28',
        url: 'https://www.greentribunal.gov.in/sites/default/files/news_updates/AFFIDAVIT%20BY%20CHANDIGARH%20ADMINISTRATION%20IN%20OA%20NO.%20606%20of%202018%20%28COMPLIANCE%20OF%20MSW%20MGT%20RULES%2C%202016%20AND%20OTHER%20ENVIRONMENTAL%20ISSUES%29.pdf#page=28',
        published: '2024-04-30',
        sampled: '2024-04-25',
        ph: 7.42,
        summary:
          'The test identifies the 300 tonne per day wet waste plant at Dadu Majra. The report date refers to the laboratory issue date.',
        note: 'Use the original report for methods and other parameters. Confirm unclear scanned values with the issuer.',
      },
    ],
  },
  {
    id: 'chd-complaint',
    scope: 'chComplaint',
    versions: [
      {
        ...check,
        authority: 'Chandigarh Pollution Control Committee',
        title: 'Register a pollution complaint',
        url: 'https://cpcc.chd.gov.in/Complaints/RegisterComplaint',
        summary:
          'For suspected environmental pollution in Chandigarh, open the committee form. It asks for contact information, a complaint description and a visual code.',
        note: 'Review disclosure requirements before entering details on the external site.',
      },
    ],
  },
  {
    id: 'tn-input',
    scope: 'tnInput',
    versions: [
      {
        ...check,
        authority: 'Chidambaram Municipality',
        title: 'Municipal wet waste processing table',
        url: 'https://www.tnurbantree.tn.gov.in/chidambaram/solid-waste-management/',
        summary:
          'The municipality lists biodegradable wet waste received at the Vageesa Nagar micro-composting centre. The table records past quantities without confirming current intake.',
        inputCategory:
          'Biodegradable wet waste recorded for the Vageesa Nagar micro-composting centre (item-by-item acceptance and public drop-off are unconfirmed).',
        operatingStatus:
          'Past quantities only in the municipal table (current intake and opening status unconfirmed).',
        note: 'Confirm the current collection route and whether residents may bring materials directly.',
      },
    ],
  },
  {
    id: 'tn-quality',
    scope: 'tnTest',
    versions: [
      {
        ...check,
        authority:
          'Tamil Nadu Municipal Administration and Water Supply Department · Annamalai University laboratory report',
        title: 'Chidambaram municipal compost sample · page 194',
        url: 'https://www.greentribunal.gov.in/sites/default/files/news_updates/STATUS%20REPORT%20BY%20PS%20TO%20MUNICIPAL%20ADMINISTRATION%20AND%20WATER%20SUPPLY%20DEPARTMENT%20IN%20OA%20NO.%20606%20of%202018%20FOR%20GOVT.%20OF%20TAMIL%20NADU%20%28COMPLIANCE%20OF%20MSW%20MGT%20RULES%2C%202016%20AND%20OTHER%20ENVIRONMENTAL%20ISSUES%29.pdf#page=194',
        sampled: '2025-06-02',
        ph: 7.2,
        summary:
          'The sample is identified only at municipality level. Its connection to Vageesa Nagar is unverified.',
        note: 'Request a facility and batch reference before comparing results.',
      },
    ],
  },
  {
    id: 'tn-complaint',
    scope: 'tnComplaint',
    versions: [
      {
        ...check,
        authority: 'Tamil Nadu Pollution Control Board',
        title: 'Pollution complaint help desk',
        url: 'https://www.tnpcb.gov.in/helpdesk.php',
        summary:
          'For environmental pollution in Tamil Nadu, use the complaint telephone number or email under Submit Complaints Online on the board’s help desk.',
        note: 'Use the pollution complaints channel rather than technical support for portal users.',
      },
    ],
  },
];
