export default [{
  path: 'welfare-continuity',
  title: 'Welfare services after an interstate move',
  summary: 'Compare origin and destination guidance, prepare address updates and track enquiries privately.',
  load: () => import('../../features/welfareContinuity/Planner.jsx'),
}];
