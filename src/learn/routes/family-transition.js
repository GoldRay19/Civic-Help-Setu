export default [
  {
    path: 'family-transition',
    title: 'Welfare benefits after a death · family transition navigator',
    summary:
      'Find family support and pension offices, prepare records and keep a private timeline of notices and follow-up.',
    load: () => import('../../features/familyTransition/Navigator.jsx'),
  },
];
