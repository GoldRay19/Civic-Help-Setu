export const FEATURE = {
  id: 'government-iti-duplicate-trade-certificate',
  title: "Government ITI Trade Certificate Duplicate Copy Application Checklist",
  summary: "A source-first citizen workspace for government iti trade certificate duplicate copy application checklist.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    {
      id: 'government-iti-duplicate-trade-certificate-1',
      label: "Identify the ITI, examining body or certificate-issuing authority.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-2',
      label: "Locate the current official duplicate certificate instructions.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-3',
      label: "Check which certificate type and examination period the notice covers.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-4',
      label: "Record the official application channel and current form version.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-5',
      label: "List documents explicitly required by the issuing authority.",
      group: "Application or service steps",
      required: true,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-6',
      label: "Separate required documents from optional supporting evidence.",
      group: "Application or service steps",
      required: true,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-7',
      label: "Record any prescribed fee only from an official dated source.",
      group: "Application or service steps",
      required: false,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-8',
      label: "Check whether a loss report or declaration is explicitly required.",
      group: "Application or service steps",
      required: false,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-9',
      label: "Identify the official payment and receipt procedure, if published.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-10',
      label: "Record the published submission and collection instructions.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-11',
      label: "Find the official contact for corrections or incomplete applications.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'government-iti-duplicate-trade-certificate-12',
      label: "Avoid storing roll numbers, identity scans or personal academic records.",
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
