export default [
  {
    path: 'labour-inspection-complaint-confidentiality-guide',
    title: 'Labour-Inspection Complaint Confidentiality and Follow-Up Guide',
    summary:
      'Route complaints by establishment type and State/Central jurisdiction, verify confirmed confidentiality vs anonymous-filing rules, prepare safe evidence checklists, and track docket numbers locally without promising anonymity or outcomes.',
    load: () => import('../../features/labourInspectionGuide/LabourInspectionGuide.jsx'),
  },
];
