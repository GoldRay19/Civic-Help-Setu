export default [
  {
    path: 'school-record-navigator',
    title: 'Government-School Transfer Certificate and Record Correction Navigator',
    summary:
      'School, block, district and board pathways for TC issue, duplicate certificates and student-record corrections.',
    load: () => import('../../features/nsoc26-3174-school-records/SchoolRecordNavigator.jsx'),
  },
];
