/**
 * @file rural-ration-shop-stock-disclosure-grievance-navigator.js
 * @description Auto-discovered Learn route entry for Issue #7858:
 * Rural ration shop stock disclosure and beneficiary grievance navigator.
 */

export default [
  {
    path: 'rural-ration-shop-stock-disclosure-grievance-navigator',
    title: 'Rural Ration Shop Stock Disclosure & Beneficiary Grievance Navigator',
    summary:
      'District-aware guide for checking fair-price-shop stock disclosures, identifying responsible supply offices, reviewing official-source freshness, and preparing a documented, privacy-safe complaint when entitlements are unavailable. Local aid only — no live stock feed or official filing.',
    load: () =>
      import(
        '../../features/ruralRationShopNavigator/RuralRationShopNavigator.jsx'
      ),
  },
];
