export default [
  {
    path: 'district-college-faculty-vacancy-timeline',
    title: 'District Government College Faculty Vacancy & Recruitment Notice Timeline',
    summary:
      'Public notice timeline linking district government college faculty vacancies, reservation rosters, official corrigenda, application windows, and aggregate selection updates to their issuing authorities with provenance, checksums, source-health monitoring, and editorial review — excluding personal candidate data.',
    load: () =>
      import(
        '../../features/districtCollegeFacultyVacancyTimeline/DistrictCollegeFacultyVacancyTimeline.jsx'
      ),
  },
];
