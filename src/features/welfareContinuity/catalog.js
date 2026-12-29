// Only editorial records. No applicant, application or household identifiers.
export const authorities = {
  food: ['India', 'Department of Food and Public Distribution', 'www.pib.gov.in'],
  labour: ['India', 'Ministry of Labour and Employment', 'www.eshram.gov.in'],
  lpg: ['India', 'Ministry of Petroleum and Natural Gas · PMUY', 'www.pmuy.gov.in'],
  delhiFood: ['Delhi', 'Department of Food Supplies and Consumer Affairs, Delhi', 'fsd.delhi.gov.in'],
  delhiPension: ['Delhi', 'Department of Social Welfare, Delhi', 'socialwelfare.delhi.gov.in'],
  maharashtra: ['Maharashtra', 'Social Justice and Special Assistance Department, Maharashtra', 'sjsa.maharashtra.gov.in'],
  mumbai: ['Maharashtra', 'Mumbai Suburban District Administration', 'mumbaisuburban.gov.in'],
};

export const decisions = {
  access: 'Portable access described',
  update: 'Address update route · continuity unconfirmed',
  transfer: 'Transfer request described',
  apply: 'Fresh application route · continuity unconfirmed',
  confirm: 'Confirm with the authority',
};

const foodPage = 'https://fsd.delhi.gov.in/fs/ration-card';
const pensionPage = 'https://socialwelfare.delhi.gov.in/social/financial-assistance-welfare-scheme-details-and-notifications-etc';

// A version is an editorial snapshot. A later clarification need not repeal the earlier publication.
export const catalog = [
  {
    id: 'nfsa-access', scheme: 'One Nation One Ration Card (ONORC) · NFSA foodgrains',
    issuer: 'food', side: 'national', type: 'Notice',
    versions: [
      { version: 1, previous: null, status: 'access', checked: '2026-12-28', published: '2022-06-21',
        title: 'Assam joins ONORC · rollout across all states and UTs',
        url: 'https://www.pib.gov.in/PressReleseDetailm.aspx?PRID=1835960&lang=2&reg=48',
        text: 'The department announced nationwide coverage when Assam joined the programme.' },
      { version: 2, previous: 1, status: 'access', checked: '2026-12-28', published: '2022-12-07',
        title: 'ONORC nationwide portability · Lok Sabha reply',
        url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1881527&lang=2&reg=3',
        text: 'Existing NFSA beneficiaries can use their ration card at an enabled fair price shop across states, subject to authentication. This describes foodgrain access, not a change of home registration.' },
    ],
    task: 'Ask the destination fair price shop about ONORC access using your existing card.',
  },
  {
    id: 'eshram-address', scheme: 'e-Shram · worker registration', issuer: 'labour', side: 'national', type: 'Update',
    versions: [{ version: 1, previous: null, status: 'update', checked: '2026-12-28', published: null,
      title: 'e-Shram FAQs · update particulars', url: 'https://www.eshram.gov.in/faqs',
      text: 'Workers can update a current address on e-Shram or at a Common Service Centre. The FAQ does not establish the transfer of any linked benefit.' }],
    task: 'Check the current address on the official worker profile and ask about linked schemes separately.',
  },
  {
    id: 'pmuy-move', scheme: 'Pradhan Mantri Ujjwala Yojana (PMUY) · cooking gas', issuer: 'lpg',
    side: 'national', type: 'Referral',
    versions: [{ version: 1, previous: null, status: 'transfer', checked: '2026-12-28', published: null,
      title: 'PMUY FAQs · questions 24–25', url: 'https://www.pmuy.gov.in/faq.html',
      text: 'For an existing connection and a whole-family interstate move, the FAQ directs the customer to give a request letter and identity proof to the attached distributor. Ask separately about a split household.' }],
    task: 'Confirm the connection transfer process with your current LPG distributor before moving.',
  },
  {
    id: 'delhi-card-origin', scheme: 'Delhi ration card · leaving Delhi', issuer: 'delhiFood',
    side: 'origin', type: 'Referral', related: 'nfsa-access',
    versions: [{ version: 1, previous: null, status: 'confirm', checked: '2026-12-28', published: null,
      title: 'Ration Card · question 22', url: foodPage,
      text: 'Delhi describes an optional surrender enquiry through e-District or the circle office for families leaving Delhi. Confirm consequences before making a change. An ONORC visit alone is no instruction to surrender a card.' }],
    task: 'Ask the Delhi circle office whether any change is needed in your situation.',
  },
  {
    id: 'delhi-card-new', scheme: 'Delhi NFS ration card · new application', issuer: 'delhiFood',
    side: 'destination', type: 'Application', related: 'nfsa-access',
    versions: [{ version: 1, previous: null, status: 'apply', checked: '2026-12-28', published: null,
      title: 'Ration Card · question 7', url: foodPage,
      text: 'Delhi lists e-District and the ration office for new applications. The listing does not say that moving to Delhi requires a new application.' }],
    task: 'Check whether the Delhi new-card process applies before changing an existing registration.',
  },
  {
    id: 'delhi-card-update', scheme: 'Delhi NFS ration card · address change', issuer: 'delhiFood',
    side: 'destination', type: 'Update', related: 'delhi-card-new',
    versions: [{ version: 1, previous: null, status: 'update', checked: '2026-12-28', published: null,
      title: 'Ration Card · change of address', url: foodPage,
      text: 'For a Delhi card, check e-District or the circle office. The office route lists a card copy, proof of the new address and an electricity bill copy. Check whether this route fits your record.' }],
    task: 'Confirm which address evidence the Delhi circle office accepts for your card.',
  },
  {
    id: 'delhi-pension-out', scheme: 'Delhi Old Age Assistance · leaving Delhi', issuer: 'delhiPension',
    side: 'origin', type: 'Referral',
    versions: [{ version: 1, previous: null, status: 'confirm', checked: '2026-12-28', published: null,
      title: 'Financial assistance schemes · Old Age Assistance', url: pensionPage,
      text: 'Delhi identifies the District Social Welfare Officer as the authority for verification, sanction and payment. Confirm the effect of moving directly with that office.' }],
    task: 'Ask the original district office for written guidance about the move and pending payments.',
  },
  {
    id: 'mh-pension', scheme: 'Indira Gandhi National Old Age Pension Scheme (IGNOAPS)', issuer: 'maharashtra',
    side: 'destination', type: 'Application',
    versions: [{ version: 1, previous: null, status: 'apply', checked: '2026-12-28', published: null,
      title: 'Maharashtra · IGNOAPS application offices',
      url: 'https://sjsa.maharashtra.gov.in/en/scheme/indira-gandhi-national-old-age-pension-scheme/',
      text: 'Maharashtra lists the Collector, Tehsildar scheme branch and Talathi offices for applications. Interstate continuity and any need to reapply remain unconfirmed.' }],
    task: 'Ask the receiving office how to handle an existing pension or a pending decision.',
  },
  {
    id: 'mh-pension-mumbai', scheme: 'IGNOAPS · Mumbai Suburban enquiry', issuer: 'mumbai',
    side: 'destination', locality: 'Mumbai Suburban', type: 'Referral', related: 'mh-pension',
    versions: [{ version: 1, previous: null, status: 'confirm', checked: '2026-12-28', published: null,
      title: 'Sanjay Gandhi Yojana · Indira Gandhi National Old Age Pension Scheme',
      url: 'https://mumbaisuburban.gov.in/en/sanjay-gandhi-yojana/',
      text: 'For Mumbai Suburban only, the district lists the Sanjay Gandhi Yojana Tahsildar for the relevant taluka as the pension contact.' }],
    task: 'If moving to Mumbai Suburban, check the taluka office for your new area.',
  },
];
