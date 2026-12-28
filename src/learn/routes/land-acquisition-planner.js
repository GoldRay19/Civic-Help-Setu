export default [{
  path: 'land-acquisition-planner',
  title: 'Land acquisition notices, awards and objections',
  summary: 'Find official sources, organise hearings, check award figures and prepare a private representation checklist.',
  load: () => import('../../features/landAcquisition/Planner.jsx'),
}];
