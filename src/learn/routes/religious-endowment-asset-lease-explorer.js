export default [
  {
    path: 'religious-endowment-asset-lease-explorer',
    title: 'Religious Endowment Asset Lease Notice & Beneficiary Service Explorer',
    summary:
      'Explore source-linked endowment asset lease notices, rule citations, tender amendments, withdrawn tenders, and separately documented public beneficiary services — with version diffs, missing-attachment flags, multilingual review status, provenance logs, and local query/objection preparation.',
    load: () =>
      import(
        '../../features/religiousEndowmentExplorer/ReligiousEndowmentExplorer.jsx'
      ),
  },
];
