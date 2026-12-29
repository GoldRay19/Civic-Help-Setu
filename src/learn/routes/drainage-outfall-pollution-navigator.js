/**
 * @file drainage-outfall-pollution-navigator.js
 * @description Auto-discovered Learn route entry for Issue #6446:
 * Public Drainage Outfall Pollution Complaint and Inter-Agency Escalation Navigator.
 */

export default [
  {
    path: 'drainage-outfall-pollution-navigator',
    title: 'Public Drainage Outfall Pollution Complaint & Escalation Navigator',
    summary:
      'Guided, privacy-conscious workflow for documenting polluted outfalls, blocked discharge points, and recurring contamination with safe evidence guidance, municipal and pollution-control authority routing, escalation dependencies, and dated official status links. Not a government portal; no live complaint filing or status tracking.',
    load: () =>
      import(
        '../../features/drainageOutfallPollutionNavigator/DrainageOutfallPollutionNavigator.jsx'
      ),
  },
];
