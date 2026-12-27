export const FEATURE = {
  id: 'municipal-cremation-grievance-guide',
  title: "Municipal Public Cremation Facility Grievance Acknowledgement Guide",
  summary: "A source-first citizen workspace for municipal public cremation facility grievance acknowledgement and escalation information.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'municipal-cremation-grievance-guide-1', label: "Identify the municipal authority responsible for the facility.", group: "Authority and scope", required: true },
    { id: 'municipal-cremation-grievance-guide-2', label: "Locate the official grievance or public feedback channel.", group: "Authority and scope", required: true },
    { id: 'municipal-cremation-grievance-guide-3', label: "Record the facility name and jurisdiction as published by the authority.", group: "Authority and scope", required: true },
    { id: 'municipal-cremation-grievance-guide-4', label: "Check the published service scope and any stated exclusions.", group: "Authority and scope", required: true },
    { id: 'municipal-cremation-grievance-guide-5', label: "Find the official method for receiving a complaint acknowledgement.", group: "Application or service steps", required: true },
    { id: 'municipal-cremation-grievance-guide-6', label: "Record the reference number process only if described by the authority.", group: "Application or service steps", required: true },
    { id: 'municipal-cremation-grievance-guide-7', label: "Identify published escalation stages and the responsible office.", group: "Application or service steps", required: false },
    { id: 'municipal-cremation-grievance-guide-8', label: "Check whether the authority provides an official status-tracking channel.", group: "Application or service steps", required: false },
    { id: 'municipal-cremation-grievance-guide-9', label: "Separate urgent public-safety contacts from routine service complaints.", group: "Contacts and source review", required: false },
    { id: 'municipal-cremation-grievance-guide-10', label: "Avoid recording names or sensitive details about bereaved families.", group: "Contacts and source review", required: false },
    { id: 'municipal-cremation-grievance-guide-11', label: "Capture source dates and any notice revision or replacement.", group: "Contacts and source review", required: false },
    { id: 'municipal-cremation-grievance-guide-12', label: "Prepare a neutral grievance checklist with official references.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
