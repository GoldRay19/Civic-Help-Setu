export const FEATURE = {
  id: 'state-soil-health-card-collection-centres',
  title: "State Farmer Soil Health Card Collection Centre Directory",
  summary: "A source-first citizen workspace for state farmer soil health card collection centre directory.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'state-soil-health-card-collection-centres-1', label: "Identify the state agriculture department or soil health programme authority.", group: "Authority and scope", required: true },
    { id: 'state-soil-health-card-collection-centres-2', label: "Locate the official soil health card collection centre directory.", group: "Authority and scope", required: true },
    { id: 'state-soil-health-card-collection-centres-3', label: "Record district and block coverage exactly as published.", group: "Authority and scope", required: true },
    { id: 'state-soil-health-card-collection-centres-4', label: "Capture centre names and addresses from the official directory.", group: "Authority and scope", required: true },
    { id: 'state-soil-health-card-collection-centres-5', label: "Check the published collection or service hours, if available.", group: "Service steps", required: true },
    { id: 'state-soil-health-card-collection-centres-6', label: "Record any stated documents or reference details needed for collection.", group: "Service steps", required: true },
    { id: 'state-soil-health-card-collection-centres-7', label: "Identify the official channel for checking card or report readiness.", group: "Service steps", required: false },
    { id: 'state-soil-health-card-collection-centres-8', label: "Check whether the directory has a publication or revision date.", group: "Service steps", required: false },
    { id: 'state-soil-health-card-collection-centres-9', label: "Find the official contact for a centre location correction.", group: "Contacts and source review", required: false },
    { id: 'state-soil-health-card-collection-centres-10', label: "Separate official collection centres from private soil-testing providers.", group: "Contacts and source review", required: false },
    { id: 'state-soil-health-card-collection-centres-11', label: "Do not imply a card is ready or a centre has stock without confirmation.", group: "Contacts and source review", required: false },
    { id: 'state-soil-health-card-collection-centres-12', label: "Record official source URLs and last-verified dates.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
