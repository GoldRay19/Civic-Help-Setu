export default [
  {
    path: 'air-stations',
    title: 'City air monitoring stations',
    summary:
      'Explore published readings, calibration notices and data completeness for Delhi stations.',
    load: () => import('../../features/airStations/Explorer.jsx'),
  },
];
