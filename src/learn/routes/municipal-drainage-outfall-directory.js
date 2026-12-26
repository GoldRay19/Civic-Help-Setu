export default [
  {
    path: 'municipal-drainage-outfall-directory',
    title: 'Municipal Drainage Project Outfall & Maintenance Responsibility Directory',
    summary:
      'Mapped responsibility directory connecting public drainage projects, outfalls, and cross-ward maintenance segments to managing agencies, published maintenance plans, source provenance, freshness checks, inferred-boundary labels, editorial review, and complaint channels — excluding sensitive infrastructure data.',
    load: () =>
      import('../../features/municipalDrainageOutfallDirectory/MunicipalDrainageOutfallDirectory.jsx'),
  },
];
