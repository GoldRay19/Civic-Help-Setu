export default [{
  path: 'industrial-hazard-incident-reporting',
  title: 'Industrial Hazard Incident Reporting and Public Safety Information Hub',
  summary: 'Find official safety information and prepare a privacy-safe industrial incident reporting checklist by jurisdiction.',
  load: () => import('../../features/industrialHazardSafetyHub/Workspace.jsx'),
}];
