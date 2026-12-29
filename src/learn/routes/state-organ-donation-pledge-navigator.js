export default [
  {
    path: 'state-organ-donation-pledge-navigator',
    title: 'State Organ Donation Pledge Registration and Family Communication Navigator',
    summary:
      'Informational, privacy-first workflow explaining official Indian organ and tissue donation pledge registration (NOTTO/SOTTO/ROTTO, Form 7, Form 2 driving licence distinction), identity requirements, record updates and withdrawal, and family communication considerations (Form 8/Form 10) with dated official government sources. Does not submit applications or make medical eligibility decisions.',
    load: () =>
      import(
        '../../features/stateOrganDonationPledgeNavigator/StateOrganDonationPledgeNavigator.jsx'
      ),
  },
];
