export default [{
  path: 'rural-road-maintenance-monitor',
  title: 'District rural road maintenance contract and seasonal access monitor',
  summary: 'Link published rural road contracts, maintenance schedules, inspection reports and access notices with source dates and private observations.',
  load: () => import('../../features/ruralRoadMaintenance/Workspace.jsx'),
}];
