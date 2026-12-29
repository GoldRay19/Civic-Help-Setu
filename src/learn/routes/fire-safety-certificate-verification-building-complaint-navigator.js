export default [
  {
    path: 'fire-safety-certificate-verification-building-complaint-navigator',
    title: 'Fire Safety Certificate Verification and Building Complaint Navigator',
    summary:
      'Emergency-first, jurisdiction-aware navigator for checking applicable fire safety certification, understanding renewal and inspection pathways, reviewing evidence checklists, and preparing factual hazard complaints for competent authorities.',
    load: () =>
      import(
        '../../features/fireSafetyBuildingComplaintNavigator/FireSafetyBuildingComplaintNavigator.jsx'
      ),
  },
];
