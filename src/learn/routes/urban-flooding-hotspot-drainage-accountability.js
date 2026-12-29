/**
 * @file urban-flooding-hotspot-drainage-accountability.js
 * @description Auto-discovered Learn route entry for Issue #6875.
 */

export default [
  {
    path: 'urban-flooding-hotspot-drainage-accountability',
    title: 'Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard',
    summary:
      'Independent, jurisdiction-aware workflow for identifying responsible drainage authorities across central, state, district, and local bodies; checking source freshness; preparing safe, privacy-minimized records; and viewing an accountability dashboard with transparent data-gap indicators. Not a government portal or emergency dispatch system.',
    load: () =>
      import(
        '../../features/urbanFloodingHotspotAccountability/UrbanFloodingHotspotAccountability.jsx'
      ),
  },
];
