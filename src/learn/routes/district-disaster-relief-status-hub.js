export default [
  {
    path: 'district-disaster-relief-status-hub',
    title: 'District disaster relief application status and document hub',
    summary:
      'Organize disaster relief or damage-compensation follow-ups offline, separate government aid from insurance, spot missing or inconsistent records, and track inspections, notices, and grievances.',
    load: () => import('../../features/disasterReliefStatusHub/Navigator.jsx'),
  },
];
