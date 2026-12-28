export default [{
  path: 'procurement-blackout-timeline',
  title: 'Procurement blackout periods and tender amendments',
  summary: 'Trace deadlines, bidder contact restrictions and outcomes using dated public sources.',
  load: () => import('../../features/tenderTimeline/Explorer.jsx'),
}];
