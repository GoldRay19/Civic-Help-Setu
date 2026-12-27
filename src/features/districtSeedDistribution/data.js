export const FEATURE = {
  id: 'district-seed-distribution-centre-directory',
  title: "District Agricultural Seed Distribution Centre and Seasonal Notice Directory",
  summary: "A source-first citizen workspace for district agricultural seed distribution centres, seasonal notices and official availability updates.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'district-seed-distribution-centre-directory-1', label: "Identify the district agriculture department or authorised distribution body.", group: "Authority and scope", required: true },
    { id: 'district-seed-distribution-centre-directory-2', label: "Locate the official seed distribution notice or seasonal calendar.", group: "Authority and scope", required: true },
    { id: 'district-seed-distribution-centre-directory-3', label: "Record centre names and locations exactly as officially published.", group: "Authority and scope", required: true },
    { id: 'district-seed-distribution-centre-directory-4', label: "Check the crop season and geographic coverage of each notice.", group: "Authority and scope", required: true },
    { id: 'district-seed-distribution-centre-directory-5', label: "Record seed variety details only when listed by the authority.", group: "Application or service steps", required: true },
    { id: 'district-seed-distribution-centre-directory-6', label: "Check whether eligibility or farmer registration conditions are stated.", group: "Application or service steps", required: true },
    { id: 'district-seed-distribution-centre-directory-7', label: "Record any published distribution dates and centre operating hours.", group: "Application or service steps", required: false },
    { id: 'district-seed-distribution-centre-directory-8', label: "Identify official stock or availability update channels, if published.", group: "Application or service steps", required: false },
    { id: 'district-seed-distribution-centre-directory-9', label: "Check whether the notice has been amended or superseded.", group: "Contacts and source review", required: false },
    { id: 'district-seed-distribution-centre-directory-10', label: "Find the official contact for centre or schedule clarification.", group: "Contacts and source review", required: false },
    { id: 'district-seed-distribution-centre-directory-11', label: "Separate official distribution notices from private seller advertisements.", group: "Contacts and source review", required: false },
    { id: 'district-seed-distribution-centre-directory-12', label: "Avoid assuming stock availability or guaranteed allocation.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
