/**
 * @file women-shg-credit-subsidy-navigator.js
 * @description Auto-discovered Learn route entry for Issue #7296.
 */

export default [
  {
    path: 'women-shg-credit-subsidy-navigator',
    title: 'Women Self-Help Group Credit Linkage and Subsidy Navigator',
    summary:
      'Independent, state-aware guide to SHG formation, Panchasutra readiness, bank linkage, lender differences, training, DAY-NRLM & PMFME credit/subsidy rules, grievance channels, and local-staging source maintenance. Not a government portal; credit is not guaranteed and no live status tracking or applications are offered.',
    load: () =>
      import(
        '../../features/womenShgCreditSubsidyNavigator/WomenShgCreditSubsidyNavigator.jsx'
      ),
  },
];
