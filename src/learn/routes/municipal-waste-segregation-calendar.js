export default [
  {
    path: 'municipal-waste-segregation-calendar',
    title: "Municipal Household Waste Segregation Collection Calendar Finder",
    summary: "A source-first citizen workspace for municipal household waste segregation collection calendar finder.",
    load: () => import('../../features/municipalWasteCalendar/MunicipalWasteCalendarWorkspace.jsx'),
  },
];
