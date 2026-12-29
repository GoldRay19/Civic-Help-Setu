/**
 * @file old-age-pension-life-certificate-payment-resolution.js
 * @description Auto-discovered Learn route entry for issue #7293.
 */

export default [
  {
    path: 'old-age-pension-life-certificate-payment-resolution',
    title: 'Old Age Pension Life Certificate and Payment Failure Resolution',
    summary:
      'Jurisdiction-aware guide for life-certificate submission channels, authentication failures, delayed credits, bank/NPCI/PFMS corrections, offline alternatives, verified grievance authorities, and local source maintenance.',
    load: () =>
      import(
        '../../features/oldAgePensionResolution/OldAgePensionResolution.jsx'
      ),
  },
];
