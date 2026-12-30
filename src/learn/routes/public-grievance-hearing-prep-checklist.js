export default [
  {
    path: 'public-grievance-hearing-prep-checklist',
    title: 'Government Office Public Grievance Hearing Preparation Checklist',
    summary:
      'Prepare chronology, masked reference numbers, supporting records, and plain-language questions for public grievance hearings, with authoritative source links, last-verified dates, and accessible printable output.',
    load: () =>
      import(
        '../../features/publicGrievanceHearingChecklist/PublicGrievanceHearingChecklist.jsx'
      ),
  },
];
