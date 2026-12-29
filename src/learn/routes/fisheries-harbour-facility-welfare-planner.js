/**
 * @file fisheries-harbour-facility-welfare-planner.js
 * @description Auto-discovered Learn route entry for Issue #7493.
 */

export default [
  {
    path: 'fisheries-harbour-facility-welfare-planner',
    title: 'Fisheries Harbour Facility Access and Welfare Service Planner',
    summary:
      'Configurable citizen planner for harbour facility access, welfare linkage, split Port Trust/Maritime Board vs Fisheries authority mapping, official source freshness tracking, conflict review, and strictly separated unverified community observations. Informational planning aid only — not a live berth or government portal.',
    load: () =>
      import(
        '../../features/fisheriesHarbourFacilityWelfarePlanner/FisheriesHarbourFacilityWelfarePlanner.jsx'
      ),
  },
];
