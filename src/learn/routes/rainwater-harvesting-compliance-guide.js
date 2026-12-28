export default [{
  path: 'rainwater-harvesting-compliance-guide',
  title: 'Rainwater-Harvesting Compliance and Maintenance Guide',
  summary: 'Review sourced jurisdiction rules where available, follow routine maintenance checks and keep a private maintenance log.',
  load: () => import('../../features/nsoc26-3195-rainwater-compliance/RainwaterComplianceGuide.jsx'),
}];
