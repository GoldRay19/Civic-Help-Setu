export default [
  {
    path: 'state-scholarship-renewal-attendance-workbench',
    title: 'State Scholarship Renewal, Attendance Exception & Institution Verification Workbench',
    summary:
      'Multi-scheme, jurisdiction-aware preparation workbench covering renewal deadlines, attendance exceptions, institution verification, bank validation, rejected/defective application correction, evidence checklists, and official escalation paths with source dates and privacy-safe notes.',
    load: () =>
      import(
        '../../features/stateScholarshipRenewalWorkbench/StateScholarshipRenewalWorkbench.jsx'
      ),
  },
];
