export default [{
  path: 'polling-station-readiness-checklist',
  title: 'Polling-Station Facility Readiness and Accessibility Checklist',
  summary: 'Review source-backed facility notes, prepare an offline polling-day checklist and save non-identifying accessibility observations.',
  load: () => import('../../features/nsoc26-3184-polling-readiness/PollingReadinessChecklist.jsx'),
}];
