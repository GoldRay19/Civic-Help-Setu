const checked = '2026-12-27T06:06:00Z';
const initial = {
  version: 1,
  checked,
  reviewer: 'Archive editor',
  published: null,
  effective: null,
  status: 'verified',
};
export default [
  {
    id: 'ndmc-list',
    scope: 'delhi',
    title: 'NDMC heritage list and public consultation',
    versions: [
      {
        ...initial,
        url: 'https://www.ndmc.gov.in/public_notice/19_notified_heritage_list_ndmc.pdf#page=1',
        published: '2009-10-01',
        status: 'historical',
        summary:
          'The notification records a public invitation for objections and suggestions on 8 June 2005. It describes 147 proposed sites and a subsequent list of 141. That consultation is historical.',
        note: 'Use Annexure A as a starting point. Ask the council for later changes and any fresh consultation.',
      },
    ],
  },
  {
    id: 'repair',
    scope: 'committee',
    title: 'Repair proposals and conservation review',
    versions: [
      {
        ...initial,
        url: 'https://hccdelhi.in/u/HowToSubmitProposal',
        summary:
          'For proposals within its remit, the Heritage Conservation Committee (HCC) describes online referral through the relevant local body. The formal proposal section links its document list under “annexure”.',
        note: 'Confirm the current attachment list directly. The linked annexure could not be independently retrieved.',
      },
    ],
  },
  {
    id: 'evidence-example',
    scope: 'committee',
    title: 'Case-specific evidence · HCC meeting 147',
    versions: [
      {
        ...initial,
        url: 'https://hccdelhi.in/Upload/Link%20Page/Minutes%20of%20Meetings/663140633567527.pdf#page=6',
        status: 'historical',
        summary:
          'On 18 September 2024 the committee requested current photographs of proposed repair areas and views of the front and rear of the building in one case.',
        note: 'Page 6 illustrates a case-specific request. Ask which views are required for your proposal. Keep any evidence private.',
      },
    ],
  },
  {
    id: 'minutes',
    scope: 'committee',
    title: 'Repair records · HCC meeting 155',
    versions: [
      {
        ...initial,
        url: 'https://hccdelhi.in/Upload/Link%20Page/Minutes%20of%20Meetings/872398914196828.pdf#page=4',
        status: 'historical',
        summary:
          'In a repair case discussed on 11 June 2025, the committee advised the council and left permission to NDMC. Meeting minutes record discussion and recommendations.',
        note: 'Page 4 is an example. Request the actual permission and conditions for the structure in question.',
      },
    ],
  },
  {
    id: 'council',
    scope: 'ndmc',
    title: 'Building plans and civic complaints',
    versions: [
      {
        ...initial,
        url: 'https://onlineservices.ndmc.gov.in/auth/',
        summary:
          'New Delhi Municipal Council (NDMC) lists building plan services and the NDMC 311 app for civic complaints.',
        note: 'For a concern in the NDMC area, describe visible work neutrally. Ask for the correct department and keep the receipt. A civic complaint is separate from a formal objection.',
      },
    ],
  },
  {
    id: 'nma-channel',
    scope: 'national',
    title: 'Protected monument areas · filing changes',
    versions: [
      {
        ...initial,
        url: 'https://www.nma.gov.in/showfile.php?lang=1&level=1&lid=1821&ls_id=1500&nma_type=0#page=1',
        published: '2025-06-25',
        effective: '2025-07-01',
        summary:
          'The memorandum introduced online submission through the National Monuments Authority’s NOAPS portal for covered work, with an exception for areas lacking approved colour-coded zonal maps.',
        note: 'Earlier instructions changed in September. Read both memoranda.',
      },
      {
        ...initial,
        version: 2,
        url: 'https://nma.gov.in/showfile.php?lang=1&level=1&lid=1975&ls_id=1594&nma_type=0#page=1',
        published: '2025-09-17',
        summary:
          'The later memorandum also allows offline applications for repair and renovation of existing buildings in the prohibited area of protected monuments and sites until further instructions.',
        note: 'The change concerns the filing channel only. Confirm the boundary and latest instructions with the authority.',
      },
    ],
  },
];
