export const FEATURE = {
  slug: "mental-health-public-service-referral-directory",
  title: "Mental health public service referral directory",
  summary: "A source-first public information workspace for mental health public service referral directory.",
  warning: "This directory is informational, not diagnosis, treatment or crisis care. Do not enter mental health histories or personal case notes. If someone is in immediate danger, contact local emergency services or an official crisis service directly.",
  groups: [
  "Authority and scope",
  "Service access",
  "Urgent support and privacy"
],
  tasks: [
    { id: "task-1", group: "Authority and scope", label: "Identify the state or district public health authority publishing the directory.", required: true },
    { id: "task-2", group: "Authority and scope", label: "Locate official government mental health service and referral information.", required: true },
    { id: "task-3", group: "Authority and scope", label: "Confirm the geographic jurisdiction and eligibility scope of each service.", required: true },
    { id: "task-4", group: "Authority and scope", label: "Record published service hours and contact channels exactly as stated.", required: true },
    { id: "task-5", group: "Service access", label: "Distinguish counselling, psychiatric, crisis and general health services by their official scope.", required: true },
    { id: "task-6", group: "Service access", label: "Check whether the authority lists telehealth or in-person access routes.", required: true },
    { id: "task-7", group: "Service access", label: "Record referral requirements only when stated by the provider.", required: true },
    { id: "task-8", group: "Service access", label: "Check language, disability access and privacy information published by the service.", required: true },
    { id: "task-9", group: "Urgent support and privacy", label: "Identify official urgent-help guidance and verify it against current government sources.", required: false },
    { id: "task-10", group: "Urgent support and privacy", label: "Mark unverified, unavailable or outdated contacts clearly.", required: false },
    { id: "task-11", group: "Urgent support and privacy", label: "Do not infer clinical suitability, diagnosis or treatment outcomes.", required: false },
    { id: "task-12", group: "Urgent support and privacy", label: "Record the source URL, publication date and last verification date.", required: false },
  ],
  sourceTypes: ['Government notice', 'Department portal', 'Official directory', 'Authority clarification'],
};
export const EMPTY_SOURCE = { authority:'', jurisdiction:'', title:'', url:'', publishedAt:'', verifiedAt:'', section:'', status:'unverified' };
