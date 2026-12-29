// Curated public metadata. Version numbers describe index snapshots, not issuer revisions.
// Source pages were checked on the recorded review date. No personal contacts are copied.
export const catalog = {
  jurisdictions: [
    { id: 'delhi', name: 'Delhi' },
    { id: 'chandigarh', name: 'Chandigarh' },
    { id: 'west-bengal', name: 'West Bengal' },
    { id: 'rajasthan', name: 'Rajasthan' },
  ],
  authorities: [
    { id: 'dpcc', name: 'Delhi Pollution Control Committee', jurisdictionId: 'delhi',
      publicationHosts: ['bjrmh.delhi.gov.in'] },
    { id: 'cpcc', name: 'Chandigarh Pollution Control Committee', jurisdictionId: 'chandigarh',
      publicationHosts: ['www.gmch.gov.in'] },
    { id: 'rspcb', name: 'Rajasthan State Pollution Control Board', jurisdictionId: 'rajasthan',
      publicationHosts: ['www.greentribunal.gov.in'] },
    { id: 'wbpcb-cpcb', name: 'WBPCB and CPCB joint inspection', jurisdictionId: 'west-bengal',
      publicationHosts: ['www.greentribunal.gov.in'] },
  ],
  facilities: [
    { id: 'bjrmh', name: 'Babu Jagjivan Ram Memorial Hospital', jurisdictionId: 'delhi', ownership: 'government' },
    { id: 'gmch', name: 'Government Medical College & Hospital, Chandigarh', jurisdictionId: 'chandigarh', ownership: 'government' },
    { id: 'maharana-bhupal', name: 'Maharana Bhupal Government Hospital', jurisdictionId: 'rajasthan', ownership: 'government' },
    { id: 'lady-dufferin', name: 'Lady Dufferin Victoria Hospital', jurisdictionId: 'west-bengal', ownership: 'government' },
  ],
};

const common = {
  schemaVersion: 1, version: 1, retrievedAt: '2026-12-29T07:18:31Z',
  reviewedOn: '2026-12-29', availability: 'available',
};

export const initialDocuments = [
  {
    ...common, id: 'bjrmh-auth-v1', seriesId: 'bjrmh-auth', authorityId: 'dpcc',
    facilityId: 'bjrmh', jurisdictionId: 'delhi', type: 'authorization',
    title: 'Biomedical waste authorization', reference: 'DPCC/7273374t',
    sourceUrl: 'https://bjrmh.delhi.gov.in/sites/default/files/bjrmh/our-services-files/bmw_reg_certificate_bjrmh.pdf',
    sourcePage: 1, publishedOn: null, effectiveFrom: null, effectiveTo: '2027-11-21',
  },
  {
    ...common, id: 'gmch-auth-v1', seriesId: 'gmch-auth', authorityId: 'cpcc',
    facilityId: 'gmch', jurisdictionId: 'chandigarh', type: 'authorization',
    title: 'Biomedical waste authorization renewal', reference: 'CPCC/BMW/116/2020/3908',
    sourceUrl: 'https://www.gmch.gov.in/sites/default/files/documents/authorisation%20under%20Bio-Medical%20Waste.PDF',
    sourcePage: 1, publishedOn: null, effectiveFrom: null, effectiveTo: '2022-08-31',
  },
  {
    ...common, id: 'mbgh-notice-v1', seriesId: 'mbgh-notice', authorityId: 'rspcb',
    facilityId: 'maharana-bhupal', jurisdictionId: 'rajasthan', type: 'corrective_notice',
    title: 'Show cause notice for intended refusal of authorization and consent',
    reference: 'RSPCB notice, NGT annexure',
    sourceUrl: 'https://www.greentribunal.gov.in/sites/default/files/news_updates/Report%20in%20O.A.%20No.74-2021%2011-11-2021.pdf',
    sourcePage: 21, publishedOn: null, effectiveFrom: null, effectiveTo: null,
  },
  {
    ...common, id: 'dufferin-inspection-v1', seriesId: 'dufferin-inspection', authorityId: 'wbpcb-cpcb',
    facilityId: 'lady-dufferin', jurisdictionId: 'west-bengal', type: 'inspection',
    title: 'Joint inspection report — Lady Dufferin Victoria Hospital', reference: 'NGT annexure, joint inspection',
    sourceUrl: 'https://www.greentribunal.gov.in/sites/default/files/news_updates/1755491774_pagenumber%20%281%29.pdf',
    sourcePage: 98, publishedOn: null, effectiveFrom: null, effectiveTo: null,
  },
];
