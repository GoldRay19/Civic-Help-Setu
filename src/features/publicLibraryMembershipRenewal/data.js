export const FEATURE = {
  id: 'public-library-membership-renewal-guide',
  title: "Public Library Membership Renewal Fee and Document Guide",
  summary: "A source-first citizen workspace for public library membership renewal fee and document guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    {
      id: 'public-library-membership-renewal-guide-1',
      label: "Identify the public library authority and branch jurisdiction.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'public-library-membership-renewal-guide-2',
      label: "Locate the current official membership renewal instructions.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'public-library-membership-renewal-guide-3',
      label: "Record membership categories only where the authority defines them.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'public-library-membership-renewal-guide-4',
      label: "List documents explicitly required for the selected membership category.",
      group: "Authority and scope",
      required: true,
    },
    {
      id: 'public-library-membership-renewal-guide-5',
      label: "Separate mandatory documents from optional supporting material.",
      group: "Service details",
      required: true,
    },
    {
      id: 'public-library-membership-renewal-guide-6',
      label: "Record renewal fees only when an official dated fee schedule is available.",
      group: "Service details",
      required: true,
    },
    {
      id: 'public-library-membership-renewal-guide-7',
      label: "Check whether concessions or exemptions are published by the authority.",
      group: "Service details",
      required: false,
    },
    {
      id: 'public-library-membership-renewal-guide-8',
      label: "Identify the official payment method and receipt process, if stated.",
      group: "Service details",
      required: false,
    },
    {
      id: 'public-library-membership-renewal-guide-9',
      label: "Record renewal windows and late-renewal rules only when published.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'public-library-membership-renewal-guide-10',
      label: "Find the official branch contact for missing or disputed records.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'public-library-membership-renewal-guide-11',
      label: "Check for revised notices or changes to the membership policy.",
      group: "Contacts and source review",
      required: false,
    },
    {
      id: 'public-library-membership-renewal-guide-12',
      label: "Avoid storing member numbers, identity scans or private contact information.",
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
