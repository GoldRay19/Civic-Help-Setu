export const FEATURE = {
  id: 'government-school-transfer-certificate-checklist',
  title: "Government School Transfer Certificate Required Document Checklist",
  summary: "A source-first citizen workspace for government school transfer certificate required document checklist.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'government-school-transfer-certificate-checklist-1', label: "Identify the school and education authority responsible for issuing the certificate.", group: "Authority and scope", required: true },
    { id: 'government-school-transfer-certificate-checklist-2', label: "Locate the current official transfer certificate instructions.", group: "Authority and scope", required: true },
    { id: 'government-school-transfer-certificate-checklist-3', label: "Check whether the instructions differ by school board or jurisdiction.", group: "Authority and scope", required: true },
    { id: 'government-school-transfer-certificate-checklist-4', label: "Record the official application channel and office contact.", group: "Authority and scope", required: true },
    { id: 'government-school-transfer-certificate-checklist-5', label: "List documents explicitly required by the school or education authority.", group: "Service steps", required: true },
    { id: 'government-school-transfer-certificate-checklist-6', label: "Separate mandatory documents from optional supporting records.", group: "Service steps", required: true },
    { id: 'government-school-transfer-certificate-checklist-7', label: "Check whether parent or guardian authorisation is explicitly required.", group: "Service steps", required: false },
    { id: 'government-school-transfer-certificate-checklist-8', label: "Record fees only if an official dated notice publishes them.", group: "Service steps", required: false },
    { id: 'government-school-transfer-certificate-checklist-9', label: "Identify any stated no-dues or library clearance steps.", group: "Contacts and source review", required: false },
    { id: 'government-school-transfer-certificate-checklist-10', label: "Record the official correction or appeal channel for disputed details.", group: "Contacts and source review", required: false },
    { id: 'government-school-transfer-certificate-checklist-11', label: "Avoid storing student names, roll numbers or personal academic records.", group: "Contacts and source review", required: false },
    { id: 'government-school-transfer-certificate-checklist-12', label: "Keep a copy of the official notice and its publication date.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
