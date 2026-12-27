export default [
  {
    path: 'cooperative-society-election-navigator',
    title: 'Cooperative Society Election Notice & Voter Roll Correction Navigator',
    summary:
      'Browse cooperative election notices by registrar jurisdiction and society type, separate draft and final voter list dates, track amendments and Election Officer changes, distinguish statutory rules from society bylaws, and prepare local privacy-safe correction checklists.',
    load: () =>
      import(
        '../../features/cooperativeSocietyElectionNavigator/CooperativeSocietyElectionNavigator.jsx'
      ),
  },
];
