export default [
  {
    path: 'district-seed-distribution-centre-directory',
    title: "District Agricultural Seed Distribution Centre and Seasonal Notice Directory",
    summary: "A source-first citizen workspace for district agricultural seed distribution centres, seasonal notices and official availability updates.",
    load: () => import('../../features/districtSeedDistribution/DistrictSeedDistributionWorkspace.jsx'),
  },
];
