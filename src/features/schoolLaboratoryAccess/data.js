export const FEATURE = {
  id: 'government-school-laboratory-access-guide',
  title: "Government School Laboratory Access and Practical Schedule Enquiry",
  summary: "A source-first citizen workspace for government school laboratory access arrangements and practical schedule enquiry.",
  disclaimer: 'This workspace organises public information and citizen preparation. It is not an official government channel and does not guarantee service availability or outcomes.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Apply only the jurisdiction and facility scope stated by the current issuing authority.',
  sourcePolicy: 'Authority-specific details must be supported by a current official notice, directory or clarification.',
  tasks: [
    { id: 'government-school-laboratory-access-guide-1', label: "Identify the school and education authority responsible for the published arrangement.", group: "Authority and scope", required: true },
    { id: 'government-school-laboratory-access-guide-2', label: "Locate the official school notice or timetable source.", group: "Authority and scope", required: true },
    { id: 'government-school-laboratory-access-guide-3', label: "Record the class, subject and practical-session scope stated in the notice.", group: "Authority and scope", required: true },
    { id: 'government-school-laboratory-access-guide-4', label: "Check the effective dates and any timetable revision notice.", group: "Authority and scope", required: true },
    { id: 'government-school-laboratory-access-guide-5', label: "Identify the official school contact channel for schedule clarification.", group: "Schedule and requirements", required: true },
    { id: 'government-school-laboratory-access-guide-6', label: "Record any stated access or supervision requirements without assuming local policy.", group: "Schedule and requirements", required: true },
    { id: 'government-school-laboratory-access-guide-7', label: "Distinguish student-facing schedule details from internal staff arrangements.", group: "Schedule and requirements", required: false },
    { id: 'government-school-laboratory-access-guide-8', label: "Check whether laboratory access changes during examinations or holidays.", group: "Schedule and requirements", required: false },
    { id: 'government-school-laboratory-access-guide-9', label: "Note accessibility arrangements only when confirmed by the school or authority.", group: "Contacts and source review", required: false },
    { id: 'government-school-laboratory-access-guide-10', label: "Avoid entering student names, roll numbers or individual academic records.", group: "Contacts and source review", required: false },
    { id: 'government-school-laboratory-access-guide-11', label: "Record source URL, publication date and last verification date.", group: "Contacts and source review", required: false },
    { id: 'government-school-laboratory-access-guide-12', label: "Prepare a short enquiry checklist for the school office.", group: "Contacts and source review", required: false },
  ],
  sourceFields: ['authority', 'jurisdiction', 'reference', 'url', 'publishedAt', 'verifiedAt', 'section'],
};
export const EMPTY_SOURCE = {
  authority: '', jurisdiction: '', reference: '', url: '',
  publishedAt: '', verifiedAt: '', section: '', state: 'unverified',
};
