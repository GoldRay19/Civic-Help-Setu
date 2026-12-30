export default [
  {
    path: 'fire-station-service-directory',
    title: '[NSOC26][level3][feature] Fire station coverage and public fire safety service directory',
    summary: 'Create a source-led directory workflow for public fire station details, fire safety education, inspection requests and official contact information.',
    load: () => import('../../features/fire-station-service-directory/FireStationServiceDirectory.jsx'),
  },
];
