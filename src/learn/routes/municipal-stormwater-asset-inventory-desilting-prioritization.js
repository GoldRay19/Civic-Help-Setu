/**
 * @file municipal-stormwater-asset-inventory-desilting-prioritization.js
 * @description Auto-discovered Learn route entry for Issue #5794.
 */

export default [
  {
    path: 'municipal-stormwater-asset-inventory-desilting-prioritization',
    title: 'Municipal Stormwater Asset Inventory & Catchment Desilting Prioritization',
    summary:
      'Source-linked citizen transparency workspace for municipal stormwater assets, catchment-level desilting prioritization with missing-data protection, jurisdiction isolation, notice version diffs, privacy-safe local enquiry packets, and role-aware public info review.',
    load: () =>
      import(
        '../../features/municipalStormwaterDesiltingPrioritization/MunicipalStormwaterDesiltingPrioritization.jsx'
      ),
  },
];
