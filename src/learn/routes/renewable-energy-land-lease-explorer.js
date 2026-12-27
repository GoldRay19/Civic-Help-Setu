export default [
  {
    path: 'renewable-energy-land-lease-explorer',
    title: 'Renewable Energy Project Land Lease & Local Benefit Disclosure Explorer',
    summary:
      'Inspect official renewable-energy land notices, parcel tenure categories, disclosed-only lease terms, published community benefit commitments, missing or superseded records, unit-consistent comparisons, consultation checklists, and printable briefings without exposing private landowner details.',
    load: () =>
      import(
        '../../features/renewableEnergyLandLeaseExplorer/RenewableEnergyExplorer.jsx'
      ),
  },
];
