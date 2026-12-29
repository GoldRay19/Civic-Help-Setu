export default [
  {
    path: 'building-occupancy-fire-compliance-navigator',
    title: 'Building Occupancy and Fire Compliance Public-Record Navigator',
    summary:
      'Source-backed, jurisdiction-aware navigator for cross-checking Occupancy Certificates (OC/CC/Part-OC), Provisional and Final Fire Safety Certificates/NOCs, RERA disclosures, conflict review, audit history, and official authority routing. Informational only — does not certify compliance or submit government applications.',
    load: () =>
      import(
        '../../features/buildingOccupancyFireComplianceNavigator/BuildingOccupancyFireComplianceNavigator.jsx'
      ),
  },
];
