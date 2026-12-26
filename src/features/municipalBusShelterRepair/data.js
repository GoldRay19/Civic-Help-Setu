export const FEATURE = {
  id: 'municipal-bus-shelter-repair-guide',
  title: "Municipal Public Bus Shelter Repair Request Guide",
  summary: "A source-first citizen workspace for municipal bus shelter repair reporting, public contact discovery and request preparation.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'municipal-bus-shelter-repair-guide-1', label: "Identify the municipal or transport authority responsible for the shelter.", group: "Authority and scope", required: true },
    { id: 'municipal-bus-shelter-repair-guide-2', label: "Locate the official public-works or transit maintenance request channel.", group: "Authority and scope", required: true },
    { id: 'municipal-bus-shelter-repair-guide-3', label: "Record the shelter location using a public stop or facility identifier where available.", group: "Authority and scope", required: true },
    { id: 'municipal-bus-shelter-repair-guide-4', label: "Check whether the authority publishes a repair request form or service category.", group: "Authority and scope", required: true },
    { id: 'municipal-bus-shelter-repair-guide-5', label: "Describe the visible issue neutrally without speculating about its cause.", group: "Schedule and requirements", required: true },
    { id: 'municipal-bus-shelter-repair-guide-6', label: "Identify any published urgent safety contact and its stated scope.", group: "Schedule and requirements", required: true },
    { id: 'municipal-bus-shelter-repair-guide-7', label: "Record the official acknowledgement or tracking process if documented.", group: "Schedule and requirements", required: false },
    { id: 'municipal-bus-shelter-repair-guide-8', label: "Check whether the notice identifies the responsible ward or maintenance division.", group: "Schedule and requirements", required: false },
    { id: 'municipal-bus-shelter-repair-guide-9', label: "Separate official repair updates from unverified community observations.", group: "Contacts and source review", required: false },
    { id: 'municipal-bus-shelter-repair-guide-10', label: "Avoid publishing precise personal details or unsafe infrastructure access instructions.", group: "Contacts and source review", required: false },
    { id: 'municipal-bus-shelter-repair-guide-11', label: "Record the official source URL and last-verified date.", group: "Contacts and source review", required: false },
    { id: 'municipal-bus-shelter-repair-guide-12', label: "Prepare a concise request checklist for the responsible authority.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
