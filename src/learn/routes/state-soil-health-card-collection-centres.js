export default [
  {
    path: 'state-soil-health-card-collection-centres',
    title: "State Farmer Soil Health Card Collection Centre Directory",
    summary: "A source-first citizen workspace for state farmer soil health card collection centre directory.",
    load: () => import('../../features/soilHealthCardCollectionCentres/CitizenServiceWorkspace.jsx'),
  },
];
