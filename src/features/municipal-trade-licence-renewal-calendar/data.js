export const FEATURE = {
  slug: "municipal-trade-licence-renewal-calendar",
  title: "Municipal trade licence renewal calendar",
  summary: "A practical, source-first workspace to prepare and verify municipal trade licence renewal calendar.",
  warning: "Do not store licence numbers, tax identifiers, bank details or private business records. Dates must be copied from current official notices.",
  groups: [
  "Authority and scope",
  "Calendar and requirements",
  "Renewal and follow-up",
  ],
  tasks: [
  { id: "task-1", group: "Authority and scope", label: "Identify the municipal authority responsible for the trade licence.", required: true },
  { id: "task-2", group: "Authority and scope", label: "Confirm the licence category and local jurisdiction covered by the notice.", required: true },
  { id: "task-3", group: "Authority and scope", label: "Locate the current official renewal calendar or licence portal.", required: true },
  { id: "task-4", group: "Authority and scope", label: "Record the published renewal opening and closing dates.", required: true },
  { id: "task-5", group: "Calendar and requirements", label: "Check whether dates differ by licence category or business type.", required: true },
  { id: "task-6", group: "Calendar and requirements", label: "Review late renewal, grace period and penalty rules only from official sources.", required: true },
  { id: "task-7", group: "Calendar and requirements", label: "List renewal documents explicitly required by the municipality.", required: true },
  { id: "task-8", group: "Calendar and requirements", label: "Confirm the official payment channel and receipt process.", required: true },
  { id: "task-9", group: "Renewal and follow-up", label: "Check whether inspection or verification is part of the published renewal workflow.", required: false },
  { id: "task-10", group: "Renewal and follow-up", label: "Record the official helpdesk for portal or renewal difficulties.", required: false },
  { id: "task-11", group: "Renewal and follow-up", label: "Check for amended calendars, extensions or superseding notices.", required: false },
  { id: "task-12", group: "Renewal and follow-up", label: "Keep a dated source record for each calendar entry.", required: false },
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
