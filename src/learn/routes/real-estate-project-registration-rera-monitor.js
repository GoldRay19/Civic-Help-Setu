export default [
  {
    path: 'real-estate-project-registration-rera-monitor',
    title: 'Real Estate Project Registration and Quarterly Disclosure Monitor',
    summary:
      'State-aware RERA navigator for verifying project registrations, checking quarterly disclosures, distinguishing missing data from legal non-compliance, tracking completion updates, and preparing privacy-safe complaints with official source provenance.',
    load: () =>
      import(
        '../../features/realEstateReraMonitor/RealEstateReraMonitor.jsx'
      ),
  },
];
