export const FEATURE = {
  id: 'municipal-stray-animal-sterilization-status',
  title: "Municipal Stray Animal Sterilization Request Status Information Guide",
  summary: "A source-first citizen workspace for municipal stray animal sterilization request status information guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    {
      id: 'municipal-stray-animal-sterilization-status-1',
      label: "Identify the municipal animal-welfare or veterinary authority responsible.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-2',
      label: "Locate the official sterilisation request or service information page.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-3',
      label: "Record the service area and ward coverage stated by the authority.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-4',
      label: "Check the official channel for submitting a service request.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-5',
      label: "Identify any public reference or acknowledgement process described.",
      group: "Application or service steps",
      required: true,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-6',
      label: "Record how residents can ask for a status update through official channels.",
      group: "Application or service steps",
      required: true,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-7',
      label: "Check whether the authority publishes service scope and exclusions.",
      group: "Application or service steps",
      required: false,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-8',
      label: "Find the official contact for urgent animal welfare concerns.",
      group: "Application or service steps",
      required: false,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-9',
      label: "Separate official programme updates from unverified community reports.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-10',
      label: "Do not publish exact locations that could expose animals to harm.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-11',
      label: "Avoid collecting reporter identity or sensitive household details.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'municipal-stray-animal-sterilization-status-12',
      label: "Record source dates and any published changes to the programme.",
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
