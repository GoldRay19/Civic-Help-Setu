/**
 * @file industrial-area-hazard-coordination.js
 * @description Auto-discovered Learn route entry for Issue #8351.
 */

export default [
  {
    path: 'industrial-area-hazard-coordination',
    title: 'Industrial-Area Public Hazard Advisory & Agency Referral Platform',
    summary:
      'Report environmental and infrastructure concerns around industrial areas with configurable jurisdiction routing, moderation, duplicate linking, attributed official advisories, escalation tracking, and privacy-preserving aggregate trends.',
    load: () =>
      import(
        '../../features/industrialAreaHazardCoordination/IndustrialAreaHazardCoordination.jsx'
      ),
  },
];
