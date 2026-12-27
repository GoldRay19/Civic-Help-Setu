const review = {
  version: 1,
  checked: '2026-12-27T06:31:00Z',
  published: null,
  effective: null,
  status: 'verified',
  reviewer: 'Editorial source check',
};
const punjab = 'Punjab Water Regulation and Development Authority';
export default [
  {
    id: 'pb-proposal-8',
    scope: 'amendment',
    versions: [
      {
        ...review,
        authority: punjab,
        title:
          'Proposed amendment 8 · Groundwater Extraction and Conservation Directions',
        published: '2026-07-30',
        url: 'https://pwrda.punjab.gov.in/',
        summary:
          'The authority lists an eighth proposal under Amendments. It identifies 1 February 2023 as the start of the original Directions. That date does not establish when a proposal takes effect.',
        note: 'Open Amendments and check for a final order or correction. No current invitation or closing date is confirmed here.',
      },
    ],
  },
  {
    id: 'pb-draft-2020',
    scope: 'archive',
    versions: [
      {
        ...review,
        authority: punjab,
        title: 'Historical consultation · 2020 draft guidelines, section 1.3',
        url: 'https://punjab.gov.in/wp-content/uploads/2020/11/GUIDELINES-GROUNDWATER-12-Nov-.pdf#page=6',
        summary:
          'This draft invited comments by email or post to the authority and specified an objection format in Annexure 1.',
        note: 'Historical example only. Do not reuse its address, fees, form or dates. Find a fresh invitation from the authority.',
      },
    ],
  },
  {
    id: 'goa-act',
    scope: 'conditions',
    versions: [
      {
        ...review,
        authority: 'Goa Department of Law and Judiciary',
        title:
          'Goa Ground Water Regulation Act, 2002 · notification 7/2/2002-LA',
        url: 'https://goawrd.gov.in/sites/default/files/The%20Goa%20Ground%20Water%20Regulation%20Act%2C%202002.pdf',
        summary:
          'The Act describes conditions for wells in water scarcity areas. The Ground Water Officer can restrict extraction for a specified period by written order in the public interest. Section 20 describes appeals against decisions or actions of that officer.',
        note: 'The notification is dated 29 January 2002. Check applicable amendments, the area designation and any later restrictions with the officer.',
      },
    ],
  },
  {
    id: 'goa-rules',
    scope: 'appeal',
    versions: [
      {
        ...review,
        authority: 'Goa Department of Water Resources',
        title: 'Goa Ground Water Regulation Rules, 2003 · appellate authority',
        url: 'https://goawrd.gov.in/sites/default/files/The%20Goa%20Ground%20Water%20Regulation%20Rules%2C%202003.pdf#page=3',
        summary:
          'The rules identify the Chief Engineer, Department of Water Resources, for an appeal against a Ground Water Officer decision or action. They refer to section 20 of the Act for timing.',
        note: 'An appeal challenges a decision. A public objection responds to a consultation. Verify who may appeal, the date that starts the period, fees and delivery method with the office before filing.',
      },
    ],
  },
];
