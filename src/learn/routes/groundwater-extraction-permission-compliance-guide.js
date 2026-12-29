export default [
  {
    path: 'groundwater-extraction-permission-compliance-guide',
    title: 'Groundwater Extraction Permission and Borewell Compliance Guide',
    summary:
      'Jurisdiction-aware workflow across central, state, district, and local-body groundwater authorities (CGWA Bhu-Neer, KGWA, GSDA, UPGWD, DJB, CMWSSB, WALTA, Kerala GWD), with source freshness, conflict handling, safety obligations, and privacy-minimized preparation checklists.',
    load: () =>
      import(
        '../../features/groundwaterExtractionComplianceGuide/GroundwaterExtractionComplianceGuide.jsx'
      ),
  },
];
