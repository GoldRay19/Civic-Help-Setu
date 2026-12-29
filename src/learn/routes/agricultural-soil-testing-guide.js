export default [
  {
    path: 'agricultural-soil-testing-guide',
    title: 'Agricultural Soil Testing Sample Submission & Result Interpretation Guide',
    summary:
      'Step-by-step composite soil sampling planner, multi-state laboratory route directory, privacy-safe sample tracker, non-prescriptive Soil Health Card result interpreter, regional extension contacts, and dated official government source audit.',
    load: () =>
      import(
        '../../features/agriculturalSoilTestingGuide/AgriculturalSoilTestingGuide.jsx'
      ),
  },
];
