export default [
  {
    path: 'child-sponsorship-educational-continuity-navigator',
    title: 'Child Sponsorship and Educational Continuity Support Navigator',
    summary:
      'Guide caregivers facing family hardship to Mission Vatsalya / JJ Act Section 45 child-protection sponsorship and RTE / UDISE+ school continuity pathways—without duplicating merit scholarship catalogues—explaining district authorities (DCPU, CWC, SFCAC, BEO/DEO), referral documents, school re-entry steps, strict child-data privacy, and source-backed caveats.',
    load: () =>
      import('../../features/childSponsorshipNavigator/ChildSponsorshipNavigator.jsx'),
  },
];
