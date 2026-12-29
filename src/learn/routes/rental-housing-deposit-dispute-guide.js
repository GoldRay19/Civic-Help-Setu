/**
 * @file rental-housing-deposit-dispute-guide.js
 * @description Auto-discovered Learn route entry for Issue #7312.
 */

export default [
  {
    path: 'rental-housing-deposit-dispute-guide',
    title: 'Rental Housing Deposit Dispute and Tenant Grievance Guide',
    summary:
      'Independent, state-aware workflow for documenting deposit deductions, reviewing tenancy terms, comparing state-law differences, locating Rent Authority or mediation routes, and preparing a privacy-safe grievance draft with dated official sources.',
    load: () =>
      import(
        '../../features/rentalHousingDepositDisputeGuide/RentalHousingDepositDisputeGuide.jsx'
      ),
  },
];
