export default [
  {
    path: 'air-pollution-grievance-routing',
    title: 'Air Pollution Grievance Evidence and Multi-Authority Routing System',
    summary:
      'Guided, jurisdiction-aware workflow for preparing privacy-safe air pollution evidence, inspecting official source freshness, and routing across local, district, regional, state, and central authorities.',
    load: () => import('../../features/airPollutionGrievanceRouting/Workspace.jsx'),
  },
];
