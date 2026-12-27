export const FEATURE = {
  id: 'senior-citizen-helpline-escalation-guide',
  title: "Government Senior Citizen Helpline Service Scope and Escalation Guide",
  summary: "A source-first citizen workspace for government senior citizen helpline service scope and escalation guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    {
      id: 'senior-citizen-helpline-escalation-guide-1',
      label: "Identify the government department responsible for the helpline.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-2',
      label: "Locate the official helpline number or contact page; do not rely on forwarded messages.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-3',
      label: "Record the published service hours and language options, if stated.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-4',
      label: "Check which categories of assistance are explicitly within the helpline scope.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-5',
      label: "Record any stated exclusions or services handled by another authority.",
      group: "Service details",
      required: true,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-6',
      label: "Identify the published process for registering a grievance or request.",
      group: "Service details",
      required: true,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-7',
      label: "Check whether an acknowledgement or reference number is issued.",
      group: "Service details",
      required: false,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-8',
      label: "Record the official escalation channel and its stated conditions.",
      group: "Service details",
      required: false,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-9',
      label: "Separate emergency response contacts from routine information helplines.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-10',
      label: "Check the jurisdiction and whether the service is state-wide or district-specific.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-11',
      label: "Record the source publication date and last-verified date.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'senior-citizen-helpline-escalation-guide-12',
      label: "Avoid storing caller names, phone numbers or health details in this workspace.",
      group: "Contacts and source review",
      required: false,
    },
  ],
};

export const EMPTY_SOURCE = {
  authority: '',
  jurisdiction: '',
  reference: '',
  url: '',
  publishedAt: '',
  verifiedAt: '',
  section: '',
  state: 'unverified',
};
