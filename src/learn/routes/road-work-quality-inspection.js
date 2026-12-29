export default [{
  path: 'road-work-quality-inspection',
  title: 'Public road work quality inspection and defect liability follow-up',
  summary: 'Identify the maintaining office, check defect period records and prepare a request for inspection or reinspection.',
  load: () => import('../../features/roadWorkInspection/RoadWorkInspection.jsx'),
}];
