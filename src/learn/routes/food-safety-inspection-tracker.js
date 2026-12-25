export default [
  {
    path: 'food-safety-inspection-tracker',
    title: 'Public food safety inspection notice tracker',
    summary:
      'Browse official food safety portals by jurisdiction, track compliance process stages, and prepare a private enquiry checklist.',
    load: () => import('../../features/foodInspectionTracker/TrackerWorkspace.jsx'),
  },
];
