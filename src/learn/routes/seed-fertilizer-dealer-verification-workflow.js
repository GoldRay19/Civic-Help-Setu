export default [
  {
    path: 'seed-fertilizer-dealer-verification-workflow',
    title: 'Seed & Fertilizer Dealer Licence Verification, Stock Disclosure & Complaint Workflow',
    summary:
      'Verify how seed and fertilizer dealers should display authorization (Form B / Form A2 / Form O) and daily stock/price boards, inspect packages and invoices (Form M / e-POS), prepare privacy-safe complaints for suspected adulteration or denied receipts, and follow official state and central escalation routes with dated .gov.in/.nic.in sources.',
    load: () =>
      import(
        '../../features/seedFertilizerDealerVerification/SeedFertilizerDealerVerification.jsx'
      ),
  },
];
