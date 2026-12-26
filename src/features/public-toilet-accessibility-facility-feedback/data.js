export const FEATURE = {
  slug: "public-toilet-accessibility-facility-feedback",
  title: "Public toilet accessibility and facility feedback form",
  summary: "A practical, source-first workspace to prepare and verify public toilet accessibility and facility feedback form.",
  warning: "Do not upload photographs containing identifiable people or private information. This is a feedback preparation tool, not an inspection certification.",
  groups: [
  "Facility and standards",
  "Accessibility and hygiene",
  "Feedback and evidence",
  ],
  tasks: [
  { id: "task-1", group: "Facility and standards", label: "Identify the public toilet facility and managing authority using public-facing information only.", required: true },
  { id: "task-2", group: "Facility and standards", label: "Confirm whether the authority publishes an accessibility standard or facility checklist.", required: true },
  { id: "task-3", group: "Facility and standards", label: "Review step-free access and accessible entrance information.", required: true },
  { id: "task-4", group: "Facility and standards", label: "Check published details for accessible cubicles and fixtures.", required: true },
  { id: "task-5", group: "Accessibility and hygiene", label: "Review handwashing, water and hygiene facilities described by the operator.", required: true },
  { id: "task-6", group: "Accessibility and hygiene", label: "Locate the published cleaning or maintenance schedule, if available.", required: true },
  { id: "task-7", group: "Accessibility and hygiene", label: "Check whether operating hours and user charges are displayed officially.", required: true },
  { id: "task-8", group: "Accessibility and hygiene", label: "Identify the municipal feedback or maintenance complaint channel.", required: true },
  { id: "task-9", group: "Feedback and evidence", label: "Record the date and type of any direct observation separately from official claims.", required: false },
  { id: "task-10", group: "Feedback and evidence", label: "Avoid making accessibility compliance claims without an applicable standard.", required: false },
  { id: "task-11", group: "Feedback and evidence", label: "Check whether the authority publishes an acknowledgement or tracking process.", required: false },
  { id: "task-12", group: "Feedback and evidence", label: "Keep the feedback neutral, factual and free of personal information.", required: false },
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
