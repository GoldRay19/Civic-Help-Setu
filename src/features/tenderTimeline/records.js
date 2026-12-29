// Historical extracts. Versions index this collection, distinct from publisher numbering.
export const agencies = {
  imd: {
    name: 'India Meteorological Department · Central Purchase Unit',
    area: 'Central government', locality: 'New Delhi',
    directory: 'https://eprocure.gov.in/eprocure/app',
    hosts: ['eprocure.gov.in', 'internal.imd.gov.in'],
  },
  agriculture: {
    name: 'Directorate of Agriculture, Assam', area: 'Assam', locality: 'Guwahati',
    directory: 'https://diragri.assam.gov.in/', hosts: ['diragri.assam.gov.in'],
  },
  mmrda: {
    name: 'Mumbai Metropolitan Region Development Authority', area: 'Maharashtra',
    locality: 'Mumbai Metropolitan Region', directory: 'https://www.mmrda.maharashtra.gov.in/',
    hosts: ['www.mmrda.maharashtra.gov.in'],
  },
};

const dates = 'https://eprocure.gov.in/eprocure/app?component=%24DirectLink_0&page=ViewTenderDetails&service=direct&session=T&sp=SkJSYRx7FhCa1zoBSrX3UqA%3D%3D';
const minutes = 'https://eprocure.gov.in/eprocure/app?component=%24DirectLink_10&page=FrontEndTenderDetails&service=direct&session=T&sp=StPoDPRQRu59mutvoLjU7uA%3D%3D';
const checked = '2026-12-28';
const amendments = [
  ['2025-02-17 15:22', '2025-02-24 18:00', '2025-02-25 11:00'],
  ['2025-02-24 17:51', '2025-03-03 18:00', '2025-03-05 11:00'],
  ['2025-03-03 15:12', '2025-03-10 18:00', '2025-03-12 11:00'],
  ['2025-03-10 17:30', '2025-03-17 18:00', '2025-03-19 11:00'],
].map(([published, closing, opening], i) => ({
  id: 'imd-extension-' + (i + 1), type: 'extension', title: 'Date corrigendum ' + (i + 1),
  version: i < 3 ? i + 2 : 6, published, checked, url: dates,
  parent: i === 0 ? 'imd-original' : 'imd-extension-' + i,
  attachment: false, fields: { closing, opening },
}));

export const tenders = [
  {
    id: 'imd-radar', agency: 'imd', reference: '2025_IMD_845044_1',
    title: 'Doppler weather radars · CPU/53/1224/1550',
    events: [
      {
        id: 'imd-original', type: 'notice', version: 1, title: 'Original schedule • Details before corrigendum',
        published: '2025-01-23 17:00', checked, url: dates, attachment: false,
        fields: { closing: '2025-02-17 17:00', opening: '2025-02-19 11:00' },
      },
      ...amendments,
      {
        id: 'imd-minutes', version: 5, type: 'amendment', title: 'Modified pre-bid minutes',
        published: '2025-03-08 19:56', checked, url: minutes, attachment: false,
        related: 'imd-original', fields: { document: 'prebid.pdf' },
      },
      {
        id: 'imd-cancel', version: 7, type: 'cancellation', title: 'Tender cancellation',
        published: '2025-06-03 12:54', checked, related: 'imd-extension-4',
        url: 'https://internal.imd.gov.in/tenders/20250124_corr_308.pdf#page=1',
        attachment: false, fields: { reason: 'Administrative reasons' },
      },
    ],
  },
  {
    id: 'assam-millet', agency: 'agriculture', reference: 'AGRI/APART/Millet Mission/Seed/03/2022-23/6',
    title: 'Certified finger millet seed • request for quotations',
    events: [{
      id: 'assam-rfq', type: 'notice', title: 'Quotation notice and contact rules, pages 1 and 6',
      version: 1, issued: '2022-06-27', checked, attachment: true,
      url: 'https://diragri.assam.gov.in/sites/default/files/swf_utility_folder/departments/diragri_medhassu_in_oid_4/menu/right_menu/right_menu/certified_finger_millet_seed_supply_rfq_dtd._27-06-22_1.pdf',
      fields: { closing: '2022-07-11 15:00', opening: '2022-07-11 15:30' },
      blackout: {
        clause: 'Clause 12(a), page 6', from: 'Actual bid opening', until: 'Contract award',
        scope: 'Bidders are restricted from contacting the purchaser about their bids. The clause directs additional information to be given in writing.',
        caveat: 'Opening could move if the office was closed. Neither actual opening nor award is established here.',
      },
    }],
  },
  {
    id: 'metro-241', agency: 'mmrda', reference: '2024_MMRDA_1015127_1',
    title: 'Metro Line 5 • package CA-241',
    events: [{
      id: 'metro-award', type: 'award', title: 'Contract award notice', version: 1,
      issued: '2025-11-07', checked, attachment: false,
      url: 'https://www.mmrda.maharashtra.gov.in/en/tender-notice/contract-award-notice-package-ca-241-metro-line-5',
      fields: { document: 'Metro-PIU (system) • award notice' },
    }],
  },
];
