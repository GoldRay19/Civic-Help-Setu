export const FEATURE = {
  slug: "property-tax-receipt-download-correction-guide",
  title: "Property tax receipt download and correction guide",
  summary: "A practical, source-first workspace to prepare and verify property tax receipt download and correction guide.",
  warning: "Do not enter property identifiers, owner names, payment references or full receipts here. This is a preparation checklist, not a municipal payment or record system.",
  groups: [
  "Authority and portal",
  "Receipt retrieval",
  "Correction and grievance",
  ],
  tasks: [
  { id: "task-1", group: "Authority and portal", label: "Identify the municipal corporation or local body that issued the property tax demand.", required: true },
  { id: "task-2", group: "Authority and portal", label: "Open the official property tax portal from the municipal authority website.", required: true },
  { id: "task-3", group: "Authority and portal", label: "Check whether the portal supports receipt download for the relevant assessment period.", required: true },
  { id: "task-4", group: "Authority and portal", label: "Locate the official payment history or receipt reprint instructions.", required: true },
  { id: "task-5", group: "Receipt retrieval", label: "Confirm the property identifier format without entering it into this workspace.", required: true },
  { id: "task-6", group: "Receipt retrieval", label: "Check whether the receipt correction process is separate from payment disputes.", required: true },
  { id: "task-7", group: "Receipt retrieval", label: "List the correction categories explicitly covered by an official notice.", required: true },
  { id: "task-8", group: "Receipt retrieval", label: "Identify the documents required for a name, address or assessment correction.", required: true },
  { id: "task-9", group: "Correction and grievance", label: "Record the official submission channel and acknowledgement process.", required: false },
  { id: "task-10", group: "Correction and grievance", label: "Check whether an amended receipt replaces or supplements the earlier receipt.", required: false },
  { id: "task-11", group: "Correction and grievance", label: "Record published correction timelines only when stated by the authority.", required: false },
  { id: "task-12", group: "Correction and grievance", label: "Use the official grievance channel for a missing or incorrect receipt.", required: false },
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
