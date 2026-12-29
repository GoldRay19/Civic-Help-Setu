export default [
  {
    path: 'municipal-trade-waste-bulk-waste-generator-compliance-navigator',
    title: 'Municipal Trade Waste and Bulk Waste Generator Compliance Navigator',
    summary:
      'City-aware civic workflow for Bulk Waste Generator (BWG) duties, SWM Rules 2026 vs local by-law distinctions, four-stream segregation evidence logs, authorised collection, fee/penalty source verification, and municipal inspections. Independent informational guide only — not a government service or live status checker.',
    load: () =>
      import(
        '../../features/municipalTradeBulkWasteComplianceNavigator/MunicipalTradeBulkWasteComplianceNavigator.jsx'
      ),
  },
];
