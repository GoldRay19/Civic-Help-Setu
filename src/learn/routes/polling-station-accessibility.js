export default [
  {
    path: 'polling-station-accessibility',
    title: 'Polling-Station Accessibility Checklist',
    summary:
      'ECI lookup links, assured minimum facilities, boundary-change warnings and privacy-safe accessibility observations.',
    load: () => import('../../features/nsoc26-3184-polling-station/PollingStationAccessibility.jsx'),
  },
];
