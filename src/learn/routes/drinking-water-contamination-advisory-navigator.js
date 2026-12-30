/**
 * @file drinking-water-contamination-advisory-navigator.js
 * @description Auto-discovered Learn route entry for Issue #8094.
 */

export default [
  {
    path: 'drinking-water-contamination-advisory-navigator',
    title: 'Public Drinking Water Contamination Advisory & Testing Authority Navigator',
    summary:
      'Check official drinking-water advisory status and revision history, locate public testing laboratories and water-supply authority contacts, review complaint procedures, and report outdated or conflicting sources without unsupported health or treatment advice.',
    load: () =>
      import(
        '../../features/drinkingWaterContaminationAdvisoryNavigator/DrinkingWaterContaminationAdvisoryNavigator.jsx'
      ),
  },
];
