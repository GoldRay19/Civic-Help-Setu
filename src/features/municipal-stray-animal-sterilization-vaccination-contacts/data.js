export const FEATURE = {
  slug: "municipal-stray-animal-sterilization-vaccination-contacts",
  title: "Municipal stray animal sterilization and vaccination contact guide",
  summary: "A practical, source-first workspace to prepare and verify municipal stray animal sterilization and vaccination contact guide.",
  warning: "This guide is not veterinary advice or an emergency dispatch system. Do not approach, restrain, medicate or transport an animal based on this checklist; follow official veterinary guidance.",
  groups: [
  "Authority and coverage",
  "Service request",
  "Safety and follow-up",
  ],
  tasks: [
  { id: "task-1", group: "Authority and coverage", label: "Identify the municipal veterinary or animal welfare department responsible.", required: true },
  { id: "task-2", group: "Authority and coverage", label: "Locate the official sterilisation and vaccination service information page.", required: true },
  { id: "task-3", group: "Authority and coverage", label: "Confirm the ward or geographic coverage of the published service.", required: true },
  { id: "task-4", group: "Authority and coverage", label: "Record official request channels and published service hours.", required: true },
  { id: "task-5", group: "Service request", label: "Check whether the authority lists an authorised animal welfare partner.", required: true },
  { id: "task-6", group: "Service request", label: "Separate municipal services from private veterinary or NGO services.", required: true },
  { id: "task-7", group: "Service request", label: "Record the official procedure for reporting an injured or sick community animal.", required: true },
  { id: "task-8", group: "Service request", label: "Check published guidance for safe distance and non-interference.", required: true },
  { id: "task-9", group: "Safety and follow-up", label: "Identify the official follow-up or complaint contact for missed requests.", required: false },
  { id: "task-10", group: "Safety and follow-up", label: "Record service limitations only when stated by the authority.", required: false },
  { id: "task-11", group: "Safety and follow-up", label: "Check the notice date and whether contact details remain current.", required: false },
  { id: "task-12", group: "Safety and follow-up", label: "Do not publish exact locations of vulnerable animals or sensitive feeder information.", required: false },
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
