/**
 * @file panchayat-resolution-development-work-transparency-guide.js
 * @description Auto-discovered Learn route entry for Issue #7495.
 */

export default [
  {
    path: 'panchayat-resolution-development-work-transparency-guide',
    title: 'Panchayat Resolution and Local Development Work Transparency Portal Guide',
    summary:
      'Jurisdiction-aware civic guide and privacy-safe local tracker for Gram Sabha resolutions, GPDP development works, authority mapping, official portal freshness, record conflict checks, and strictly separated unverified community observations. Informational guide only — not an official government portal or audit verdict.',
    load: () =>
      import(
        '../../features/panchayatResolutionTransparencyGuide/PanchayatResolutionTransparencyGuide.jsx'
      ),
  },
];
