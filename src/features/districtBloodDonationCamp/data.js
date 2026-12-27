export const FEATURE = {
  id: 'district-blood-donation-camp-directory',
  title: "District Blood Donation Camp Schedule and Eligibility Information Directory",
  summary: "A source-first citizen workspace for district blood donation camp schedules and source-verified donor eligibility information.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and facility scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'district-blood-donation-camp-directory-1', label: "Identify the district health authority or authorised blood service named by the source.", group: "Authority and scope", required: true },
    { id: 'district-blood-donation-camp-directory-2', label: "Locate the official camp calendar or published event notice.", group: "Authority and scope", required: true },
    { id: 'district-blood-donation-camp-directory-3', label: "Record the venue, date and operating hours exactly as published.", group: "Authority and scope", required: true },
    { id: 'district-blood-donation-camp-directory-4', label: "Check the notice publication date and whether the camp is still scheduled.", group: "Authority and scope", required: true },
    { id: 'district-blood-donation-camp-directory-5', label: "Verify donor eligibility information against the responsible health authority.", group: "Schedule and requirements", required: true },
    { id: 'district-blood-donation-camp-directory-6', label: "Do not infer medical suitability; direct personal questions to qualified health staff.", group: "Schedule and requirements", required: true },
    { id: 'district-blood-donation-camp-directory-7', label: "Record any published age, health or preparation guidance with its source reference.", group: "Schedule and requirements", required: false },
    { id: 'district-blood-donation-camp-directory-8', label: "Identify the official contact channel for schedule changes or cancellations.", group: "Schedule and requirements", required: false },
    { id: 'district-blood-donation-camp-directory-9', label: "Check whether registration is required and link only to the official channel.", group: "Contacts and source review", required: false },
    { id: 'district-blood-donation-camp-directory-10', label: "Separate confirmed notices from unverified community-submitted events.", group: "Contacts and source review", required: false },
    { id: 'district-blood-donation-camp-directory-11', label: "Record jurisdiction, publication date and last-checked date.", group: "Contacts and source review", required: false },
    { id: 'district-blood-donation-camp-directory-12', label: "Provide an accessible checklist for confirming the event before travel.", group: "Contacts and source review", required: false },
  ],
  sourceFields: ['authority', 'jurisdiction', 'reference', 'url', 'publishedAt', 'verifiedAt', 'section'],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
