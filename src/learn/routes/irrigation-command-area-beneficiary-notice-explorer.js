export default [
  {
    path: 'irrigation-command-area-beneficiary-notice-explorer',
    title: 'Public Water Irrigation Project Command Area & Beneficiary Notice Reconciliation Explorer',
    summary:
      'Links official irrigation project boundaries, published command-area map layers with source and scale, versioned rotation schedules, beneficiary notices, and grievance channels — preserving provenance, last-verified dates, and non-determination boundaries.',
    load: () =>
      import(
        '../../features/irrigationCommandAreaExplorer/IrrigationCommandAreaExplorer.jsx'
      ),
  },
];
