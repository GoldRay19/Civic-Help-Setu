export default [
  {
    path: 'district-blood-bank-licence-directory',
    title: 'District Blood Bank Licence, Component Availability and Voluntary Donation Directory',
    summary:
      'Source-first directory of blood centres with Form 28-C licence verification references, licensed component capabilities, operating details, official e-RaktKosh availability links, data freshness indicators, voluntary donation guidance, and a privacy-safe incorrect-listing report workflow.',
    load: () =>
      import('../../features/districtBloodBankDirectory/DistrictBloodBankDirectory.jsx'),
  },
];
