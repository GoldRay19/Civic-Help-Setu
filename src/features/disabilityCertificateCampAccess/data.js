export const FEATURE = {
  id: 'district-disability-certificate-camp-access',
  title: "District Disability Certificate Camp Venue and Accessibility Information",
  summary: "A source-first citizen workspace for district disability certificate camp venue and accessibility information.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    {
      id: 'district-disability-certificate-camp-access-1',
      label: "Identify the district authority responsible for organising the camp.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'district-disability-certificate-camp-access-2',
      label: "Locate the official camp notice and confirm its publication date.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'district-disability-certificate-camp-access-3',
      label: "Record the venue address exactly as published by the authority.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'district-disability-certificate-camp-access-4',
      label: "Check whether the notice identifies a date, session or reporting window.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'district-disability-certificate-camp-access-5',
      label: "Record accessibility facilities explicitly confirmed in the notice.",
      group: "Application or service steps",
      required: true,
    },
    {
      id: 'district-disability-certificate-camp-access-6',
      label: "Check whether step-free access, accessible toilets or seating are described.",
      group: "Application or service steps",
      required: true,
    },
    {
      id: 'district-disability-certificate-camp-access-7',
      label: "Identify the official contact for venue or accessibility clarification.",
      group: "Application or service steps",
      required: false,
    },
    {
      id: 'district-disability-certificate-camp-access-8',
      label: "Record any published document checklist without assuming eligibility.",
      group: "Application or service steps",
      required: false,
    },
    {
      id: 'district-disability-certificate-camp-access-9',
      label: "Check whether the notice has been amended, moved or cancelled.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'district-disability-certificate-camp-access-10',
      label: "Separate confirmed venue details from community-submitted directions.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'district-disability-certificate-camp-access-11',
      label: "Avoid recording disability certificates, medical details or identity numbers.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'district-disability-certificate-camp-access-12',
      label: "Provide a source-linked checklist for confirming arrangements before travel.",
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
