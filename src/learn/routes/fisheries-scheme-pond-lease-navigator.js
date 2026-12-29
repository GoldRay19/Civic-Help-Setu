export default [
  {
    path: 'fisheries-scheme-pond-lease-navigator',
    title: 'Fisheries Beneficiary Scheme Application & Pond Lease Notice Navigator',
    summary:
      'Plain-language guide to fisheries department schemes, indicative beneficiary checklists, illustrative pond or waterbody lease notices, application stages, official dated sources, and correction or appeal pathways across states and districts.',
    load: () =>
      import(
        '../../features/fisheriesSchemeLeaseNavigator/FisheriesSchemeLeaseNavigator.jsx'
      ),
  },
];
