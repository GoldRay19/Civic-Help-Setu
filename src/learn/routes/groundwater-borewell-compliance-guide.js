export default [
  {
    path: 'groundwater-borewell-compliance-guide',
    title: 'Groundwater Extraction Permission and Borewell Compliance Guide',
    summary:
      'Jurisdiction-aware guide covering central, state, district, and local-body authorities, source freshness, conflict checks, private preparation checklists, status explainers, and safe escalation options.',
    load: () =>
      import(
        '../../features/groundwaterBorewellComplianceGuide/GroundwaterBorewellComplianceGuide.jsx'
      ),
  },
];
