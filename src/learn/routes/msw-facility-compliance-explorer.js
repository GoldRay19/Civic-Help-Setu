export default [
  {
    path: 'msw-facility-compliance-explorer',
    title: 'Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer',
    summary:
      'Explore municipal solid waste processing facility capacity (normalized units with planned vs measured separation), operating notices, environmental monitoring, and corrective actions with dated primary sources and strict separation of unverified observations.',
    load: () =>
      import(
        '../../features/mswFacilityComplianceExplorer/MswFacilityComplianceExplorer.jsx'
      ),
  },
];
