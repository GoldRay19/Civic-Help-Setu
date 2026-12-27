// These are source checks, not dates of government action.
const check = {
  version: 1,
  checked: '2026-12-27T06:25:00Z',
  published: null,
  effective: null,
  status: 'verified',
  reviewer: 'Directory editorial review',
};
export default [
  {
    id: 'goa-area',
    scope: 'area',
    versions: [
      {
        ...check,
        title: 'Existing well registration FAQ',
        authority: 'Goa Water Resources Department',
        url: 'https://goawrd.gov.in/mr/faq/i-have-got-existing-well-and-i-want-register-said-well-government-what-should-i-do',
        summary:
          'The FAQ directs existing well applicants in a scheduled area (an officially designated area) to the North or South Goa Ground Water Officer for their location, using Form I.',
        note: 'Ask the department to confirm the area and whether the specific public borewell is covered.',
      },
    ],
  },
  {
    id: 'goa-registration',
    scope: 'registration',
    versions: [
      {
        ...check,
        title: 'Registration of Well',
        authority: 'Goa Water Resources Department',
        url: 'https://goawrd.gov.in/services/registration-of-well',
        summary:
          'The online instructions list land records (Form I & XIV) and additional consent documents for non-owners. The department describes an application reference and site inspection updates by SMS.',
        note: 'The page shows a 29 September 2018 update. Confirm current requirements. For a public source, ask the managing body for a registration reference. Use the official service only if authorised. Registration does not establish water quality.',
      },
    ],
  },
  {
    id: 'jjm-labs',
    scope: 'lab',
    versions: [
      {
        ...check,
        title: 'Jal Jeevan Mission · Laboratories Information',
        authority:
          'Department of Drinking Water and Sanitation, Ministry of Jal Shakti',
        url: 'https://www.ejalshakti.gov.in/WQMIS/Main/location_lab',
        summary:
          'Select a state and district in the Water Quality Management Information System to find testing laboratories.',
        note: 'Confirm sample acceptance, collection method and test coverage with the laboratory before collection. A report relates to the sample tested.',
      },
    ],
  },
  {
    id: 'djb-sap-26',
    scope: 'tanker',
    versions: [
      {
        ...check,
        title: 'Delhi Jal Board · Summer Action Plan 2026, page 7',
        authority: 'Delhi Jal Board',
        url: 'https://delhijalboard.delhi.gov.in/sites/default/files/inline-files/sap_2026.pdf#page=7',
        summary:
          'The plan lists 1916 and 1800117118 for complaints including tanker services and water supply.',
        note: 'The plan is seasonal. Recheck the channel with the board before relying on it. Ask for a quality investigation and retain the acknowledgement privately.',
      },
    ],
  },
];
