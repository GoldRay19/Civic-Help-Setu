export default [
  {
    path: 'informal-worker-eshram-profile-correction-benefit-discovery',
    title: 'Informal Worker e-Shram Profile Correction and Benefit Discovery',
    summary:
      'Independent, jurisdiction-aware workflow covering e-Shram registration support, profile correction, mobile/OTP recovery, bank/IFSC & NPCI DBT seeding checks, and separate scheme discovery. Clarifies that registration alone does not guarantee benefits, protects identity data with zero-transmission opt-in local storage, cites official HTTPS .gov.in/.nic.in sources with freshness disclosures, and includes a local Administrator Maintenance Console.',
    load: () =>
      import(
        '../../features/informalWorkerEShramHub/InformalWorkerEShramHub.jsx'
      ),
  },
];
