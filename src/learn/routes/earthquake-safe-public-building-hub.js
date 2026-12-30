/**
 * @file earthquake-safe-public-building-hub.js
 * @description Auto-discovered Learn route entry for Issue #8025.
 */

export default [
  {
    path: 'earthquake-safe-public-building-hub',
    title: 'Earthquake-Safe Public Building Information & Post-Event Reporting Hub',
    summary:
      'Official earthquake preparedness guidance, public building safety disclosure pointers, ownership-based municipal inspection routing, and a privacy-safe visible-damage report checklist with location precision controls and duplicate detection. Not a structural assessment and cannot certify any building as safe.',
    load: () =>
      import(
        '../../features/earthquakePublicBuildingHub/EarthquakePublicBuildingHub.jsx'
      ),
  },
];
