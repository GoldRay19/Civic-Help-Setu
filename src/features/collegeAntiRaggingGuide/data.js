export const FEATURE = {
  id: 'government-college-anti-ragging-reporting-guide',
  title: "Government College Anti-Ragging Committee Contact and Reporting Guide",
  summary: "A source-first citizen workspace for government college anti-ragging committee contact and reporting guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'government-college-anti-ragging-reporting-guide-1', label: "Identify the institution and official anti-ragging committee named by the college.", group: "Authority and scope", required: true },
    { id: 'government-college-anti-ragging-reporting-guide-2', label: "Locate the current official committee contact page or notice.", group: "Authority and scope", required: true },
    { id: 'government-college-anti-ragging-reporting-guide-3', label: "Record committee roles and contact channels only as published.", group: "Authority and scope", required: true },
    { id: 'government-college-anti-ragging-reporting-guide-4', label: "Check whether the institution links to national or state reporting channels.", group: "Authority and scope", required: true },
    { id: 'government-college-anti-ragging-reporting-guide-5', label: "Identify the official procedure for submitting a concern or complaint.", group: "Reporting or request steps", required: true },
    { id: 'government-college-anti-ragging-reporting-guide-6', label: "Record published acknowledgement and follow-up instructions.", group: "Reporting or request steps", required: true },
    { id: 'government-college-anti-ragging-reporting-guide-7', label: "Separate emergency safety contacts from routine reporting channels.", group: "Reporting or request steps", required: false },
    { id: 'government-college-anti-ragging-reporting-guide-8', label: "Check whether the policy identifies confidentiality or support arrangements.", group: "Reporting or request steps", required: false },
    { id: 'government-college-anti-ragging-reporting-guide-9', label: "Do not record student names, allegations or sensitive incident narratives.", group: "Contacts and source review", required: false },
    { id: 'government-college-anti-ragging-reporting-guide-10', label: "Record publication date and last verification date for contact information.", group: "Contacts and source review", required: false },
    { id: 'government-college-anti-ragging-reporting-guide-11', label: "Check whether any contact details have been superseded by a later notice.", group: "Contacts and source review", required: false },
    { id: 'government-college-anti-ragging-reporting-guide-12', label: "Provide a safe, source-linked reporting preparation checklist.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
