export default [
  {
    path: 'air-stations',
    title: 'Air Monitoring Station Data Provenance Explorer',
    summary:
      'Explore Delhi station metadata, historical pollutant readings, source timestamps, station changes and official CPCB AQI health context. Missing or stale timestamps remain explicit, and no current reading is inferred.',
    load: () => import('../../features/airStations/Explorer.jsx'),
  },
];
