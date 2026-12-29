export default [
  {
    path: 'public-school-infrastructure-grievance-authority-mapping',
    title: 'Public School Infrastructure Grievance & Authority Mapping Engine',
    summary:
      'Configurable citizen workflow for mapping unsafe school buildings, drinking water/toilet deficits, accessibility barriers, electrical hazards, and stalled repairs across state/central/local authorities with official source provenance, freshness tracking, split-agency conflict alerts, and strict separation of unverified community reports.',
    load: () =>
      import(
        '../../features/publicSchoolInfraGrievanceEngine/PublicSchoolInfraGrievanceEngine.jsx'
      ),
  },
];
