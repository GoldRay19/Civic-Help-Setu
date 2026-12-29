/**
 * @file street-vendor-cov-tvc-guide.js
 * @description Auto-discovered Learn route entry for Issue #7297.
 */

export default [
  {
    path: 'street-vendor-cov-tvc-guide',
    title: 'Street Vendor Certificate of Vending and Town Vending Committee Guide',
    summary:
      'Independent, jurisdiction-aware workflow for survey status checks, Certificate of Vending (CoV) applications, renewals, vending-zone rules, fee transparency, official TVC contact routes, grievance redressal, and administrator source maintenance. Not a government portal; no live status tracking or filing.',
    load: () =>
      import(
        '../../features/streetVendorCovTvcGuide/StreetVendorCovTvcGuide.jsx'
      ),
  },
];
