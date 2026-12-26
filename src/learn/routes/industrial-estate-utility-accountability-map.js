export default [
  {
    path: 'industrial-estate-utility-accountability-map',
    title: 'Public Government Industrial Estate Common Utility Service & Maintenance Accountability Map',
    summary:
      'Estate-level responsibility map linking shared roads, drainage, street lighting, water mains, CETP/waste, fire safety, and common facilities to managing agencies, maintenance contracts, timestamped outage notices, complaint routes, provenance, and editorial review — with zero private business data collection.',
    load: () => import('../../features/industrialEstateUtilityMap/IndustrialEstateUtilityMap.jsx'),
  },
];
