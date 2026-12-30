/**
 * @file building-collapse-public-assistance-directory.js
 * @description Auto-discovered Learn route entry for Issue #8036.
 */

export default [
  {
    path: 'building-collapse-public-assistance-directory',
    title: 'Building Collapse Public Assistance & Relief Coordination Directory',
    summary:
      'Accessible, low-bandwidth directory of official emergency control rooms, public hospitals, relief desks, temporary shelter guidance, and family assistance channels for building-collapse incidents. Separates confirmed official services from unverified community-submitted leads, flags duplicate and stale entries, protects victim privacy, and provides downloadable contact sheets.',
    load: () =>
      import(
        '../../features/buildingCollapseDirectory/BuildingCollapseDirectory.jsx'
      ),
  },
];
