/**
 * @file crop-procurement-token-payment-tracker.js
 * @description Auto-discovered Learn route entry for Issue #7815.
 */

export default [
  {
    path: 'crop-procurement-token-payment-tracker',
    title: 'Crop Procurement Centre Token & Payment Delay Tracker',
    summary:
      'Reference workflow for farmers covering official procurement centre registration, token or appointment tracking (including cancellations), quality and weighment records, payment mismatch and delay checks, receipt checklists, unavailable-portal fallback steps, and grievance escalation. Does not claim real-time procurement status.',
    load: () =>
      import(
        '../../features/cropProcurementTokenPaymentTracker/CropProcurementTokenPaymentTracker.jsx'
      ),
  },
];
