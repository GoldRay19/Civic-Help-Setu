export default [
  {
    path: 'ferry-timetable-seasonal-suspension',
    title: 'Public Ferry Service Safety Notice & Seasonal Timetable Verification',
    summary:
      'Verify official ferry authorities, seasonal schedules, safety notices, accessibility details, jurisdiction rules, and source freshness with a printable checklist.',
    load: () =>
      import('../../features/5569-ferry-timetable-seasonal-suspension/Workspace.jsx'),
  },
];
