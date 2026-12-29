/**
 * @file municipal-building-permit-completion-certificate-navigator.js
 * @description Auto-discovered Learn route entry for Issue #7278.
 */

export default [
  {
    path: 'municipal-building-permit-completion-certificate-navigator',
    title: 'Municipal Building Permit and Completion Certificate Navigator',
    summary:
      'Independent, jurisdiction-aware citizen guide for building-plan approval, scrutiny remarks, revised drawings, inspection scheduling, professional certifications, official fee sources, and completion or occupancy certificates across Indian local bodies. Not a government portal; no filing or live status integration.',
    load: () =>
      import(
        '../../features/municipalBuildingPermitNavigator/MunicipalBuildingPermitNavigator.jsx'
      ),
  },
];
