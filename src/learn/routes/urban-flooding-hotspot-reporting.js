export default [
  {
    path: 'urban-flooding-hotspot-reporting',
    title: 'Urban Flooding Hotspot Reporting & Drainage Accountability Dashboard',
    summary:
      'Local-first geospatial waterlogging reporting wizard with depth ranges, obstruction tags, private EXIF-aware evidence validation, deduplicated ward trends, multi-state authority provenance, and transparent stale/incomplete/conflicting data handling.',
    load: () =>
      import(
        '../../features/urbanFloodingHotspotReporting/WaterloggingDashboard.jsx'
      ),
  },
];
