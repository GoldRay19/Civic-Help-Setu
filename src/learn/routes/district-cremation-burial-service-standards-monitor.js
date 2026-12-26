export default [
  {
    path: 'district-cremation-burial-service-standards-monitor',
    title: 'District public cremation & burial facility service standards disclosure monitor',
    summary:
      'Locate jurisdiction-specific official service standard disclosures, review source freshness and conflicts, understand status terminology, separate verified disclosures from unverified observations and private notes, submit correction reports, and export printable enquiry checklists — without replacing the responsible authority.',
    load: () =>
      import(
        '../../features/cremationBurialStandardsMonitor/CremationBurialStandardsMonitor.jsx'
      ),
  },
];
