export default [
  {
    path: 'slum-rehab-transit-rent-tracker',
    title: 'Slum Rehabilitation Transit Rent Payment & Notice Tracker',
    summary:
      'Track official notices, separated jurisdiction layers, source amendments, rehabilitation milestones, user-entered transit-rent logs, and grievance ownership with privacy redaction and printable summaries — never representing unofficial notes as official status.',
    load: () => import('../../features/slumRehabTransitRent/SlumRehabTransitRentTracker.jsx'),
  },
];
