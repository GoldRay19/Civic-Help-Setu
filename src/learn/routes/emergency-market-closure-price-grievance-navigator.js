/**
 * @file emergency-market-closure-price-grievance-navigator.js
 * @description Auto-discovered Learn route entry for Issue #8130.
 */

export default [
  {
    path: 'emergency-market-closure-price-grievance-navigator',
    title: 'Emergency Public Market Closure, Essential Goods & Price Grievance Navigator',
    summary:
      'Source-attributed directory of official market closure alert portals, authorized essential-goods distribution networks, consumer helplines (1915), Legal Metrology authorities, and official price monitoring portals. Separates unverified resident-reported price notes (kept strictly local) from verified notices, shows timestamps, and never promises stock availability or publishes unverified accusations.',
    load: () =>
      import(
        '../../features/emergencyMarketPriceGrievance8130/EmergencyMarketPriceGrievanceNavigator.jsx'
      ),
  },
];
