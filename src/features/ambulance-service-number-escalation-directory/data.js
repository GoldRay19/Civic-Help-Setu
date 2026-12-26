export const FEATURE = {
  slug: "ambulance-service-number-escalation-directory",
  title: "Ambulance service number and escalation directory",
  summary: "A source-first public information workspace for ambulance service number and escalation directory.",
  warning: "This directory is not an emergency dispatch service and does not call an ambulance. In an emergency, contact the official emergency number for your location immediately; do not wait to use this guide.",
  groups: [
  "Authority and coverage",
  "Emergency contacts",
  "Escalation and verification"
],
  tasks: [
    { id: "task-1", group: "Authority and coverage", label: "Identify the state emergency medical services authority.", required: true },
    { id: "task-2", group: "Authority and coverage", label: "Locate the official ambulance contact number publication.", required: true },
    { id: "task-3", group: "Authority and coverage", label: "Confirm the geographic coverage and service limitations of each number.", required: true },
    { id: "task-4", group: "Authority and coverage", label: "Distinguish emergency ambulance access from non-emergency transport services.", required: true },
    { id: "task-5", group: "Emergency contacts", label: "Record escalation contacts only when published by the authority.", required: true },
    { id: "task-6", group: "Emergency contacts", label: "Check whether the authority publishes language or accessibility support.", required: true },
    { id: "task-7", group: "Emergency contacts", label: "Verify the notice date and check for updated numbers or service changes.", required: true },
    { id: "task-8", group: "Emergency contacts", label: "Record official complaint channels for non-urgent service concerns.", required: true },
    { id: "task-9", group: "Escalation and verification", label: "Do not publish personal patient details or ambulance trip records.", required: false },
    { id: "task-10", group: "Escalation and verification", label: "Do not assume a listed number is available in every district or network.", required: false },
    { id: "task-11", group: "Escalation and verification", label: "Keep emergency instructions separate from directory maintenance notes.", required: false },
    { id: "task-12", group: "Escalation and verification", label: "Direct users to official emergency channels rather than this workspace.", required: false },
  ],
  sourceTypes: ['Government notice', 'Department portal', 'Official directory', 'Authority clarification'],
};
export const EMPTY_SOURCE = { authority:'', jurisdiction:'', title:'', url:'', publishedAt:'', verifiedAt:'', section:'', status:'unverified' };
