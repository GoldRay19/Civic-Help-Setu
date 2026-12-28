export default [{
  path: 'government-school-record-correction-navigator',
  title: 'Government-School Transfer and Student-Record Correction Navigator',
  summary: 'Separate transfer, duplicate, spelling, date and migration pathways, then keep a parent-held application chronology.',
  load: () => import('../../features/nsoc26-3174-school-records/SchoolRecordsNavigator.jsx'),
}];
