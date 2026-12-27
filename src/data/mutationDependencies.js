// Entries are editorial summaries. Append revisions in review order.
const review = { version: 1, published: null, effective: null, verified: '2026-12-27', status: 'reviewed' };
export default [
  {
    ...review, id: 'as-services', jurisdiction: 'Assam',
    authority: 'Government of Assam', title: 'Mission Basundhara services',
    url: 'https://basundhara.assam.gov.in/services',
    overview: 'Jamabandi means the record of rights here. For a recorded name, area or remarks error, check Legacy Data Updation. Confirm current service access with the Circle Office.',
    cases: {
      inheritance: 'Prepare the death certificate and applicable relationship evidence. The list includes next-of-kin evidence, a relationship affidavit or court probate for a will. Include consent if other next of kin opt out.',
      sale: 'For mutation after deed registration, the service lists a deed copy and a copy of the Deputy Commissioner’s no-objection certificate.',
      partition: 'The undisputed partition service lists a Jamabandi copy. Confirm the separate route if shares are contested.',
      clerical: 'For an area correction check the Jamabandi copy and up-to-date land revenue receipt against the service list.',
    },
  },
  {
    ...review, id:'as-copy',jurisdiction:'Assam',authority:'Assam Revenue and Disaster Management Department',
    title:'Revenue memoranda · certified copies, p. 3',
    url:'https://dlrs.assam.gov.in/sites/default/files/swf_utility_folder/departments/dlar_revenue_uneecopscloud_com_oid_68/menu/document/Revenue%20%26%20DM%20O.M.s.pdf#page=3',
    overview:'Ask the Circle Office serving the parcel about a certified Jamabandi or Chitha copy. Confirm the current application method before visiting.',
    cases:{},
  },
  {
    ...review,id:'dl-south',jurisdiction:'Delhi',authority:'District Magistrate, South Delhi',
    title:'Services · agricultural land in South Delhi only',
    url:'https://dmsouth.delhi.gov.in/services-offered/',
    overview:'For South Delhi agricultural land only, address the area Tehsildar where the land lies. Ask for Form CA-I for a certified Khatauni or Jamabandi copy. Ask separately about demarcation for boundary issues.',
    notice:'The district describes a public proclamation inviting objections. Read the closing date on that notice and confirm the submission channel with the Tehsildar. Contested mutations go to the Revenue Assistant (SDM).',
    cases:{
      inheritance:'Attach copies supporting succession, including a will where applicable. Confirm the evidence for your circumstances.',
      gift:'Use a copy of the gift deed supporting the change.',
      sale:'Use a copy of the sale deed supporting the change.',
    },
  },
]
