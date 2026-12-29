/**
 * @file wetland-waterbody-encroachment-reporting.js
 * @description Auto-discovered Learn route entry for Issue #7318.
 */

export default [
  {
    path: 'wetland-waterbody-encroachment-reporting',
    title: 'Wetland and Waterbody Encroachment Reporting Workflow',
    summary:
      'Independent, jurisdiction-aware guide for identifying wetland and waterbody authorities, checking authoritative maps while preserving uncertainty, documenting suspected encroachment safely, and following official complaint and escalation procedures. Not a government portal; no live filing or status tracking.',
    load: () =>
      import(
        '../../features/wetlandWaterbodyEncroachmentReporting/WetlandWaterbodyEncroachmentReporting.jsx'
      ),
  },
];
