export default [{
  path: 'vehicle-rc-change-journey-planner',
  title: 'Vehicle Ownership Transfer and RC Correction Journey Planner',
  summary: 'Choose a vehicle registration transaction, prepare an RTO checklist and keep private status and receipt references.',
  load: () => import('../../features/nsoc26-3154-vehicle-journey/VehicleRcJourneyPlanner.jsx'),
}];
