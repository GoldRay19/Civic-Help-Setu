/**
 * @file landslide-advisory-road-closure-tracker.js
 * @description Auto-discovered Learn route entry for Issue #8032.
 */

export default [
  {
    path: 'landslide-advisory-road-closure-tracker',
    title: 'Landslide Advisory & Road Closure Public Information Tracker',
    summary:
      'District-level, low-bandwidth public tracker consolidating sourced landslide advisories, road closures, control-room contacts, and relief guidance with stale-closure warnings, conflict detection, time-bounded local demo notices, and PII-minimized resident flags. No hazard predictions or unverified route suggestions.',
    load: () =>
      import('../../features/landslideAdvisoryTracker/LandslideAdvisoryTracker.jsx'),
  },
];
