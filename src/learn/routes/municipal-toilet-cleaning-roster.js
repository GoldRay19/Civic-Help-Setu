export default [
  {
    path: 'municipal-toilet-cleaning-roster',
    title: "Municipal Public Toilet Cleaning Roster and Complaint Contact Finder",
    summary: "A source-first citizen workspace for public toilet cleaning schedules, maintenance visibility and complaint contact discovery.",
    load: () => import('../../features/municipalToiletRoster/MunicipalToiletRosterWorkspace.jsx'),
  },
];
