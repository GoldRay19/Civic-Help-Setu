/**
 * @file lightning-severe-storm-directory.js
 * @description Auto-discovered Learn route entry for Issue #8098.
 */

export default [
  {
    path: 'lightning-severe-storm-directory',
    title: 'Lightning and severe storm public safety advisory directory',
    summary:
      'Verified directory of official lightning, thunderstorm, hail, and severe-weather guidance, district disaster-management portals, and shelter safety criteria with expiry checks and low-bandwidth access. Not a live forecast.',
    load: () =>
      import(
        '../../features/lightningSevereStormDirectory/LightningSevereStormDirectory.jsx'
      ),
  },
];
