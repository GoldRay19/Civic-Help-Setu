// Only official source portals are listed here. No station or lift state is preloaded.
// Publication dates come from the cited government page; lastVerifiedAt records this review.
export const officialSources = Object.freeze([
  Object.freeze({
    id: 'depwd-rail-station-accessibility-guidelines', version: 1, state: 'India', jurisdiction: 'India',
    authority: 'Department of Empowerment of Persons with Disabilities · Ministry of Social Justice and Empowerment',
    scope: 'National reference listing for Ministry of Railways guidance on accessible railway stations. It is not an operator station inventory.',
    source: Object.freeze({
      title: 'Standards and guidelines notified under the Rights of Persons with Disabilities Rules 2017',
      url: 'https://depwd.gov.in/en/document-category/standards-guidelines-notified-under-the-rights-of-persons-with-disabilities-rules-2017/',
      published: '2024-03-08', effective: null, expires: null, checked: '2026-12-28', availability: 'available',
    }),
  }),
  Object.freeze({
    id: 'depwd-universal-accessibility-guidelines-2021', version: 1, state: 'India', jurisdiction: 'India',
    authority: 'Department of Empowerment of Persons with Disabilities · Ministry of Social Justice and Empowerment',
    scope: 'Official listing for the Harmonised Guidelines and Standards for Universal Accessibility in India 2021. Check mode-specific and local implementation before relying on it.',
    source: Object.freeze({
      title: 'Harmonised Guidelines and Standards for Universal Accessibility in India 2021',
      url: 'https://depwd.gov.in/en/document/harmonised-guidelines-standards-for-universal-accessibility-in-india-2021/',
      published: '2023-06-05', effective: null, expires: null, checked: '2026-12-28', availability: 'available',
    }),
  }),
  Object.freeze({
    id: 'dmrc-station-facility-and-line-status', version: 1, state: 'Delhi', jurisdiction: 'Delhi · DMRC network',
    authority: 'Delhi Metro Rail Corporation',
    scope: 'Operator portal example for Delhi Metro station facilities and line information. Live availability must be checked with DMRC; this record contains no station or lift status.',
    contactLabel: 'DMRC public helpline 155370',
    contactUrl: 'https://new.delhimetrorail.com/',
    source: Object.freeze({
      title: 'Delhi Metro Rail Corporation official passenger portal',
      url: 'https://new.delhimetrorail.com/',
      published: null, effective: null, expires: null, checked: '2026-12-28', availability: 'available',
    }),
  }),
  Object.freeze({
    id: 'indian-railways-railmadad', version: 1, state: 'India', jurisdiction: 'India · Indian Railways only',
    authority: 'Ministry of Railways · Indian Railways',
    scope: 'Rail passenger station-complaint channel. Do not use this as a contact or complaint route for metro, bus, or another operator.',
    contactLabel: 'RailMadad and Indian Railways public helpline 139',
    contactUrl: 'https://indianrailways.gov.in/connect/grievance-redressal',
    source: Object.freeze({
      title: 'RailMadad · Railway passenger grievance service',
      url: 'https://railmadad.indianrailways.gov.in/madad/final/home.jsp',
      published: null, effective: null, expires: null, checked: '2026-12-28', availability: 'available',
    }),
  }),
]);

export const sourceReasons = Object.freeze({
  broken: 'Source link unavailable',
  changed: 'Source content changed',
  conflict: 'Conflicting source information',
  appeal: 'Request another editorial review',
});

export const sourceReviewPolicy = Object.freeze({
  reviewDays: 90,
  collection: 'transitInterchangeSourceReviews',
  dataOwner: 'Civic Help Setu maintainers; issuing operators remain owners of their records',
});

export function sourceRecord(id) {
  return officialSources.find(record => record.id === id) || null;
}
