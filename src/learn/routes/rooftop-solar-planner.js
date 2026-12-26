export default [{
  path: 'rooftop-solar-planner',
  title: 'Rooftop solar application and settlement planner',
  summary: 'Follow your DISCOM’s application steps, record commissioning and compare energy units on the first bill.',
  load: () => import('../../features/solarSettlement/Planner.jsx'),
}];
