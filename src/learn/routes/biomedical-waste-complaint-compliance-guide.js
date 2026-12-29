export default [
  {
    path: 'biomedical-waste-complaint-compliance-guide',
    title: 'Biomedical Waste Facility Complaint and Compliance Information Guide',
    summary:
      'Jurisdiction-aware reporting workflow for suspected biomedical waste mishandling under BMWM Rules, 2016 (as amended) and EPA 1986. Identifies competent SPCB/PCC authorities, protects patient identities, provides Schedule I checklists, links official portals, and keeps optional follow-up notes locally. Independent informational guide — not a government service.',
    load: () =>
      import(
        '../../features/biomedicalWasteComplaintGuide/BiomedicalWasteComplaintGuide.jsx'
      ),
  },
];
