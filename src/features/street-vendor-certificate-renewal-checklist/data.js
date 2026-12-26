export const FEATURE = {
  slug: "street-vendor-certificate-renewal-checklist",
  title: "Street vendor certificate renewal checklist",
  summary: "A practical, source-first workspace to prepare and verify street vendor certificate renewal checklist.",
  warning: "Do not enter vendor names, identity numbers, bank details, precise vending locations or other personal records. Confirm all renewal rules with the responsible local authority.",
  groups: [
  "Authority and eligibility",
  "Documents and process",
  "Renewal and appeal",
  ],
  tasks: [
  { id: "task-1", group: "Authority and eligibility", label: "Identify the Town Vending Committee or municipal authority responsible.", required: true },
  { id: "task-2", group: "Authority and eligibility", label: "Confirm the city, ward and vending zone covered by the certificate.", required: true },
  { id: "task-3", group: "Authority and eligibility", label: "Locate the current official certificate renewal notice or rules.", required: true },
  { id: "task-4", group: "Authority and eligibility", label: "Check the validity period and renewal window stated by the authority.", required: true },
  { id: "task-5", group: "Documents and process", label: "List documents explicitly required for renewal.", required: true },
  { id: "task-6", group: "Documents and process", label: "Separate mandatory evidence from optional supporting material.", required: true },
  { id: "task-7", group: "Documents and process", label: "Check whether a survey, verification or committee review is required.", required: true },
  { id: "task-8", group: "Documents and process", label: "Record published fees only from an official dated schedule.", required: true },
  { id: "task-9", group: "Renewal and appeal", label: "Identify the official submission and acknowledgement channel.", required: false },
  { id: "task-10", group: "Renewal and appeal", label: "Check the procedure for a returned, delayed or disputed renewal.", required: false },
  { id: "task-11", group: "Renewal and appeal", label: "Locate the official grievance or appeal route for certificate holders.", required: false },
  { id: "task-12", group: "Renewal and appeal", label: "Keep the source date and jurisdiction with each checklist item.", required: false },
  ],
  sourceTypes: ['Government notice', 'Department portal', 'Official directory', 'Authority clarification'],
};

export const EMPTY_SOURCE = {
  authority: '',
  jurisdiction: '',
  title: '',
  url: '',
  publishedAt: '',
  verifiedAt: '',
  section: '',
  status: 'unverified',
};
