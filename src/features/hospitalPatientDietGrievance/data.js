export const FEATURE = {
  id: 'government-hospital-patient-diet-grievance-guide',
  title: "Government Hospital Patient Diet Complaint and Grievance Contact Guide",
  summary: "A source-first citizen workspace for government hospital patient diet complaint and grievance contact guide.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and service scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'government-hospital-patient-diet-grievance-guide-1', label: "Identify the hospital administration or public health authority responsible.", group: "Authority and scope", required: true },
    { id: 'government-hospital-patient-diet-grievance-guide-2', label: "Locate the official patient grievance or feedback channel.", group: "Authority and scope", required: true },
    { id: 'government-hospital-patient-diet-grievance-guide-3', label: "Record the service scope of the diet or meal complaint channel.", group: "Authority and scope", required: true },
    { id: 'government-hospital-patient-diet-grievance-guide-4', label: "Identify the hospital-level contact for routine service concerns.", group: "Authority and scope", required: true },
    { id: 'government-hospital-patient-diet-grievance-guide-5', label: "Check whether the authority publishes a grievance acknowledgement process.", group: "Service steps", required: true },
    { id: 'government-hospital-patient-diet-grievance-guide-6', label: "Record escalation contacts only when published by the authority.", group: "Service steps", required: true },
    { id: 'government-hospital-patient-diet-grievance-guide-7', label: "Separate urgent medical concerns from routine meal-service complaints.", group: "Service steps", required: false },
    { id: 'government-hospital-patient-diet-grievance-guide-8', label: "Avoid recording patient names, diagnoses, room numbers or treatment details.", group: "Service steps", required: false },
    { id: 'government-hospital-patient-diet-grievance-guide-9', label: "Check whether the notice specifies ward or facility jurisdiction.", group: "Contacts and source review", required: false },
    { id: 'government-hospital-patient-diet-grievance-guide-10', label: "Record the official source URL and publication or verification date.", group: "Contacts and source review", required: false },
    { id: 'government-hospital-patient-diet-grievance-guide-11', label: "Do not infer food safety findings from an individual complaint.", group: "Contacts and source review", required: false },
    { id: 'government-hospital-patient-diet-grievance-guide-12', label: "Prepare a neutral complaint checklist without disclosing patient information.", group: "Contacts and source review", required: false },
  ],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
