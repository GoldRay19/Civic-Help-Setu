export default [
  {
    path: 'government-hostel-safety-grievance-portal-guide',
    title: 'Government Hostel Safety and Grievance Escalation Portal Guide',
    summary:
      'Reusable civic-service workflow covering government hostel admission, allotment, facilities, safety complaints, fee disputes, and confidential escalation across institution variants and jurisdictions. Includes official portal links, last-verified dates, transparent missing/conflicting/expired disclosures, document checklists, citizen correction reporting, and a local administrator maintenance console. Independent informational aid only — not affiliated with any government authority.',
    load: () =>
      import(
        '../../features/governmentHostelSafetyGrievancePortal/GovernmentHostelSafetyGrievancePortalGuide.jsx'
      ),
  },
];
