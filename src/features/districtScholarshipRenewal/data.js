export const FEATURE = {
  id: 'district-scholarship-renewal-portal-checklist',
  title: "District Scholarship Renewal Deadline and Official Portal Checklist",
  summary: "A source-first citizen workspace for district scholarship renewal deadline and official portal checklist.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'district-scholarship-renewal-portal-checklist-1', label: "Identify the scholarship scheme and responsible department.", group: "Authority and scope", required: true },
    { id: 'district-scholarship-renewal-portal-checklist-2', label: "Locate the official renewal notice for the relevant academic year.", group: "Authority and scope", required: true },
    { id: 'district-scholarship-renewal-portal-checklist-3', label: "Confirm the state, district and institution scope of the notice.", group: "Authority and scope", required: true },
    { id: 'district-scholarship-renewal-portal-checklist-4', label: "Record the renewal opening and closing dates exactly as published.", group: "Authority and scope", required: true },
    { id: 'district-scholarship-renewal-portal-checklist-5', label: "Check whether the authority has issued a deadline extension or correction.", group: "Service steps", required: true },
    { id: 'district-scholarship-renewal-portal-checklist-6', label: "List renewal documents explicitly required by the official portal.", group: "Service steps", required: true },
    { id: 'district-scholarship-renewal-portal-checklist-7', label: "Separate mandatory fields from optional supporting information.", group: "Service steps", required: false },
    { id: 'district-scholarship-renewal-portal-checklist-8', label: "Identify the official application portal and verify its domain.", group: "Service steps", required: false },
    { id: 'district-scholarship-renewal-portal-checklist-9', label: "Record the published helpdesk or grievance contact.", group: "Contacts and source review", required: false },
    { id: 'district-scholarship-renewal-portal-checklist-10', label: "Check whether institution verification is part of the stated workflow.", group: "Contacts and source review", required: false },
    { id: 'district-scholarship-renewal-portal-checklist-11', label: "Avoid recording student identifiers, bank details or uploaded documents.", group: "Contacts and source review", required: false },
    { id: 'district-scholarship-renewal-portal-checklist-12', label: "Keep a dated copy of the notice and its official source URL.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
