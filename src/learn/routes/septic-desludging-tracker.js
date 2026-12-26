export default [{
  path: 'septic-desludging-tracker',
  title: 'Septic-tank desludging and disposal receipt tracker',
  summary: 'Prepare for a municipal service visit, check operator listings and follow up on missing disposal evidence.',
  load: () => import('../../features/septicDesludging/Tracker.jsx'),
}];
