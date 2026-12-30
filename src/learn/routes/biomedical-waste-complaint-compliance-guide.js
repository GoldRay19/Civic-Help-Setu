export default [
  {
    path: 'biomedical-waste-complaint-compliance-guide',
    title: 'Biomedical Waste Public Complaint and Facility Compliance Guide',
    summary:
      'Jurisdiction-aware guide to biomedical waste segregation, facility compliance, and reporting suspected unsafe disposal. Maps State/UT PCB/PCC, health-department, municipal containment, and Armed Forces DGAFMS roles; minimizes patient data; links official sources; and keeps optional follow-up notes locally. Independent informational guide — not a government service.',
    load: () =>
      import(
        '../../features/biomedicalWasteComplaintGuide/BiomedicalWasteComplaintGuide.jsx'
      ),
  },
];
