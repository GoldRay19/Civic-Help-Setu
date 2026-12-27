export default [
  {
    path: 'fisheries-landing-centre-directory',
    title: 'Fisheries Landing Centre Ice, Auction & Cold-Chain Facility Status Directory',
    summary:
      'Explore fisheries landing-centre facility statuses (ice access, auction halls, cold storage, sanitation, drinking water, accessibility), maintenance notices, stale or conflicting status alerts, multilingual labels, printable sheets, steward corrections with edit history, and routed issue reports.',
    load: () =>
      import(
        '../../features/fisheriesLandingCentreDirectory/FisheriesLandingCentreDirectory.jsx'
      ),
  },
];
