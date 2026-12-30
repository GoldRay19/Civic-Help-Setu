/**
 * @file industrial-incident-advisory-hub.js
 * @description Auto-discovered Learn route entry for Issue #8033.
 */

export default [
  {
    path: 'industrial-incident-advisory-hub',
    title: 'Industrial Incident Public Advisory & Authority Contact Hub',
    summary:
      'Public information hub for dated industrial incident advisories, affected-area notice statuses (including withdrawn, conflicting, and stale alerts), official pollution-control and disaster authorities, and plain-language public safety guidance. Does not provide chemical handling, neutralisation, or site-entry instructions.',
    load: () =>
      import(
        '../../features/industrialIncidentAdvisoryHub/IndustrialIncidentAdvisoryHub.jsx'
      ),
  },
];
