export const FEATURE = {
  id: 'municipal-toilet-cleaning-roster',
  title: "Municipal Public Toilet Cleaning Roster and Complaint Contact Finder",
  summary: "A source-first citizen workspace for public toilet cleaning schedules, maintenance visibility and complaint contact discovery.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and facility scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'municipal-toilet-cleaning-roster-1', label: "Identify the municipal body responsible for the facility and ward.", group: "Authority and scope", required: true },
    { id: 'municipal-toilet-cleaning-roster-2', label: "Locate the official facility or sanitation service directory.", group: "Authority and scope", required: true },
    { id: 'municipal-toilet-cleaning-roster-3', label: "Record the published cleaning roster and its effective period, if available.", group: "Authority and scope", required: true },
    { id: 'municipal-toilet-cleaning-roster-4', label: "Check whether the notice distinguishes routine cleaning from deep cleaning.", group: "Authority and scope", required: true },
    { id: 'municipal-toilet-cleaning-roster-5', label: "Identify the official complaint channel and its published operating scope.", group: "Schedule and requirements", required: true },
    { id: 'municipal-toilet-cleaning-roster-6', label: "Record the jurisdiction and facility identifiers exactly as published.", group: "Schedule and requirements", required: true },
    { id: 'municipal-toilet-cleaning-roster-7', label: "Check whether the authority publishes complaint acknowledgement or tracking steps.", group: "Schedule and requirements", required: false },
    { id: 'municipal-toilet-cleaning-roster-8', label: "Capture accessibility, water and sanitation service information only when officially stated.", group: "Schedule and requirements", required: false },
    { id: 'municipal-toilet-cleaning-roster-9', label: "Review the notice date and any later correction or replacement.", group: "Contacts and source review", required: false },
    { id: 'municipal-toilet-cleaning-roster-10', label: "Separate official contact details from community-submitted observations.", group: "Contacts and source review", required: false },
    { id: 'municipal-toilet-cleaning-roster-11', label: "Record the source URL and page or section reference for each claim.", group: "Contacts and source review", required: false },
    { id: 'municipal-toilet-cleaning-roster-12', label: "Prepare a neutral complaint checklist without collecting unnecessary personal data.", group: "Contacts and source review", required: false },
  ],
  sourceFields: ['authority', 'jurisdiction', 'reference', 'url', 'publishedAt', 'verifiedAt', 'section'],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
