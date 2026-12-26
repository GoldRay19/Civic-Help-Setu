export default [
  {
    path: 'municipal-park-closure-tracker',
    title: 'Public Municipal Park Facility Closure, Maintenance Contract & Restoration Accountability Tracker',
    summary:
      'Track municipal park closures, affected amenities, official reopening notices, maintenance contracts, work-order milestones vs completion notices, privacy-safe citizen accessibility observations, and outdated-record reporting — without inferring contractor breach from schedule variance alone.',
    load: () =>
      import(
        '../../features/municipalParkClosureTracker/MunicipalParkClosureTracker.jsx'
      ),
  },
  {
    path: 'municipal-park-closure-tracker/report-outdated',
    load: () =>
      import(
        '../../features/municipalParkClosureTracker/ReportOutdatedRoute.jsx'
      ),
  },
];
