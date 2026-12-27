export const FEATURE = {
  id: 'public-university-migration-certificate-checklist',
  title: "Public University Migration Certificate Application Checklist",
  summary: "A source-first citizen workspace for public university migration certificate application preparation and official document checklist.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'public-university-migration-certificate-checklist-1', label: "Identify the university and the issuing examination or registrar office.", group: "Authority and scope", required: true },
    { id: 'public-university-migration-certificate-checklist-2', label: "Locate the current official migration certificate instructions.", group: "Authority and scope", required: true },
    { id: 'public-university-migration-certificate-checklist-3', label: "Check the applicable student category and jurisdiction.", group: "Authority and scope", required: true },
    { id: 'public-university-migration-certificate-checklist-4', label: "Record the official application channel and current form version.", group: "Authority and scope", required: true },
    { id: 'public-university-migration-certificate-checklist-5', label: "List documents explicitly required by the university notice.", group: "Application or service steps", required: true },
    { id: 'public-university-migration-certificate-checklist-6', label: "Separate mandatory documents from optional supporting material.", group: "Application or service steps", required: true },
    { id: 'public-university-migration-certificate-checklist-7', label: "Record the fee only when published by the university with a date.", group: "Application or service steps", required: false },
    { id: 'public-university-migration-certificate-checklist-8', label: "Check whether clearance or no-dues steps are explicitly stated.", group: "Application or service steps", required: false },
    { id: 'public-university-migration-certificate-checklist-9', label: "Identify the official payment and receipt process, if published.", group: "Contacts and source review", required: false },
    { id: 'public-university-migration-certificate-checklist-10', label: "Record the published processing or collection instructions without estimating dates.", group: "Contacts and source review", required: false },
    { id: 'public-university-migration-certificate-checklist-11', label: "Find the official contact for incomplete applications or corrections.", group: "Contacts and source review", required: false },
    { id: 'public-university-migration-certificate-checklist-12', label: "Avoid storing roll numbers, identity documents or personal academic records.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
