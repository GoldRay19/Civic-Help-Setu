export default [
  {
    path: 'vehicle-rc-journey-planner',
    title: 'Vehicle Ownership Transfer and Registration-Certificate Correction Journey Planner',
    summary:
      'State-aware VAHAN guidance for sale, inheritance, address changes, hypothecation closure, duplicate RC and receipt tracking.',
    load: () => import('../../features/nsoc26-3154-vehicle-rc/VehicleRCJourneyPlanner.jsx'),
  },
];
